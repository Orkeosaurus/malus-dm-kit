// The weekly copy of the world off the PC (Dustin, 2026-12-23: "OneDrive, by itself"; brief
// project-files/briefs/backups-off-c.md). Once a week it zips Start Malus's newest world backup into the OneDrive folder
// and keeps two. The scheduled task "Malus repo sync" starts it every 15 minutes (tools\sync-hidden.vbs); a run with
// nothing due ends at once. Folders: dm-kit/panel/check-config.json `backups` and `offsite`; Check Malus reads the same.
//   node tools/weekly-copy.mjs          when a copy is due and no game is on
//   node tools/weekly-copy.mjs --now    now, if the newest backup is not there yet
import { spawnSync } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const KEEP = 2, DAYS = 7;
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP = /^malus-\d{4}-\d{2}-\d{2}_\d{6}$/, ZIP = /^malus-\d{4}-\d{2}-\d{2}_\d{6}\.zip$/;
const names = (dir, re) => (existsSync(dir) ? readdirSync(dir).filter((n) => re.test(n)).sort() : []);

// When a backup was made, from its name (this PC's own time).
const madeAt = (name) => {
  const [y, mo, d, h, mi, sec] = name.match(/(\d{4})-(\d\d)-(\d\d)_(\d\d)(\d\d)(\d\d)/).slice(1).map(Number);
  return +new Date(y, mo - 1, d, h, mi, sec);
};

// What to do, from the names alone: { copy: <backup name> } or { why }. A backup under 10 minutes old may still be
// being written by Start Malus, so it waits for the next run.
export function due(backups, zips, lastMs, now, force = false) {
  const newest = backups.filter((n) => now - madeAt(n) > 600000).at(-1);
  if (!newest) return { why: "there is no world backup yet" };
  if (zips.includes(`${newest}.zip`)) return { why: `${newest} is already there` };
  if (!force && lastMs && now - lastMs < DAYS * 86400000) return { why: "the last copy is under a week old" };
  return { copy: newest };
}

const filesIn = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;
// Windows' own tar.exe writes zip files; Git's does not, so it is named in full.
const TAR = path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe");
export function zipFolder(dir, zip, run = (args) => spawnSync(TAR, args, { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 26 })) {
  const fail = (r) => new Error((r.stderr || r.error?.message || `tar ended with ${r.status}`).trim().slice(0, 300));
  const made = run(["-a", "-c", "-f", zip, "-C", path.dirname(dir), path.basename(dir)]);
  if (made.status !== 0) throw fail(made);
  const list = run(["-t", "-f", zip]);                      // read it back before it counts
  if (list.status !== 0) throw fail(list);
  const inside = list.stdout.split(/\r?\n/).filter((l) => l && !l.endsWith("/")).length, want = filesIn(dir);
  if (inside !== want) throw new Error(`the zip holds ${inside} files, the backup ${want}`);
}

// "Free up space" in OneDrive's own words: it empties its copy on C: only once the file is safe online. So an emptied
// zip is also the proof that it uploaded, and Check Malus reads that (check_malus.py `offsite_state`).
const onlineOnly = (file) => spawnSync("attrib.exe", ["+U", "-P", file], { windowsHide: true });

// Zips it beside the backups first, so OneDrive never sees half a file, then prunes to KEEP.
export function weeklyCopy({ backups, offsite, now = Date.now(), force = false, zip = zipFolder, gameOn = () => "off", free = onlineOnly }) {
  if (!existsSync(path.dirname(offsite))) return { state: "fail", why: `${path.dirname(offsite)} is not there` };
  const zips = names(offsite, ZIP);
  const lastMs = zips.length ? Math.max(...zips.map((n) => statSync(path.join(offsite, n)).mtimeMs)) : 0;
  const d = due(names(backups, BACKUP), zips, lastMs, now, force);
  if (!d.copy) return { state: "idle", why: d.why };
  const game = gameOn();                                     // an upload would slow the players' connection
  if (game !== "off") return { state: "idle", why: `game check says ${game}` };
  const tmp = path.join(path.dirname(backups), "weekly-copy.part.zip"), to = path.join(offsite, `${d.copy}.zip`), part = `${to}.part`;
  rmSync(tmp, { force: true });
  zip(path.join(backups, d.copy), tmp);
  mkdirSync(offsite, { recursive: true });
  copyFileSync(tmp, part);
  renameSync(part, to);
  const bytes = statSync(to).size;
  free(to);
  rmSync(tmp, { force: true });
  const old = names(offsite, ZIP).reverse().slice(KEEP);
  for (const n of old) rmSync(path.join(offsite, n));
  return { state: "copied", name: `${d.copy}.zip`, bytes, pruned: old };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const force = process.argv.includes("--now");
  let r;
  try {
    const c = JSON.parse(readFileSync(path.join(REPO, "dm-kit", "panel", "check-config.json"), "utf8"));
    const gameOn = () => spawnSync(process.execPath, [path.join(REPO, "tools", "game-on.mjs")], { encoding: "utf8", windowsHide: true, timeout: 60000 }).stdout?.trim() || "unknown";
    r = weeklyCopy({ backups: c.backups, offsite: c.offsite, force, gameOn });
  } catch (e) { r = { state: "fail", why: e.message }; }
  const line = r.state === "copied" ? `copied ${r.name}, ${(r.bytes / 1e6).toFixed(0)} MB${r.pruned.length ? `; removed ${r.pruned.join(", ")}` : ""}` : `${r.state}: ${r.why}`;
  console.log(line);
  if (r.state !== "idle") try {
    appendFileSync(path.join(process.env.LOCALAPPDATA, "MalusRepoSync", "weekly-copy.log"), `${new Date().toISOString()} ${line}\n`);
  } catch { /* Check Malus shows the copy's age either way */ }
  process.exitCode = r.state === "fail" ? 1 : 0;
}
