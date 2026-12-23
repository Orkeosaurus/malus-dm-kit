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

const KEEP = 2, DAYS = 7;           // Check Malus calls a copy late two days after DAYS (check_malus.py `offsite_state`)
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP = /^malus-\d{4}-\d{2}-\d{2}_\d{6}$/, ZIP = /^malus-\d{4}-\d{2}-\d{2}_\d{6}\.zip$/, LEFTOVER = /^malus-.*\.\d+\.(tmp|part\.zip)$/;
const names = (dir, re) => (existsSync(dir) ? readdirSync(dir).filter((n) => re.test(n)).sort() : []);

// What to do, from the names: { copy: <backup name> } or { why }. good = the backups Start Malus finished without an
// error. A newest backup it has not called good may still be being written, so nothing older goes in its place.
export function due(good, newest, zips, lastMs, now, force = false) {
  if (!newest) return { why: "there is no world backup yet" };
  if (zips.includes(`${newest}.zip`)) return { why: `${newest} is already there` };
  if (!force && lastMs && now - lastMs < DAYS * 86400000) return { why: "the last copy is under a week old" };
  if (!good.has(newest)) return { why: `Start Malus has not called ${newest} good` };
  return { copy: newest };
}

// Start Malus writes "backup ok: <folder>" once the whole copy is made, "backup had errors" when it is not.
export const goodBackups = (log) => new Set([...log.matchAll(/ backup ok: .*?([^\\/\r\n]+)\r?$/gm)].map((m) => m[1]));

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

// OneDrive's side of a zip. "Free up space" (attrib +U) has it empty its copy on C:, which it does only once the file is
// safe online. So a zip that takes no room on the disk is one that uploaded; Check Malus reads the same.
const ONEDRIVE = {
  uploaded: (file) => { const s = statSync(file); return s.size > 0 && s.blocks === 0; },
  free: (file) => spawnSync("attrib.exe", ["+U", "-P", file], { windowsHide: true }),
};

// Zips it on J: first and copies it in under a .tmp name, which OneDrive leaves alone, so only a whole zip ever uploads.
export function weeklyCopy({ backups, offsite, log, gameOn, now = Date.now(), force = false, zip = zipFolder, cloud = ONEDRIVE }) {
  if (!existsSync(path.dirname(offsite))) return { state: "fail", why: `${path.dirname(offsite)} is not there` };
  const at = (n) => path.join(offsite, n), zips = names(offsite, ZIP);
  for (const n of zips) if (!cloud.uploaded(at(n))) cloud.free(at(n));     // asked again each run, in case one was missed
  const lastMs = zips.length ? Math.max(...zips.map((n) => statSync(at(n)).mtimeMs)) : 0;
  const d = due(goodBackups(existsSync(log) ? readFileSync(log, "utf8") : ""), names(backups, BACKUP).at(-1), zips, lastMs, now, force);
  if (!d.copy) return { state: "idle", why: d.why };
  const game = gameOn();                                     // an upload would slow the players' connection
  if (game !== "off") return { state: "idle", why: `game check says ${game}` };
  const file = `${d.copy}.zip`, tmp = `${file}.${process.pid}.tmp`, stage = path.dirname(backups);
  const local = path.join(stage, `${d.copy}.${process.pid}.part.zip`);           // tar picks the format by the ending
  for (const dir of [stage, offsite]) for (const n of names(dir, LEFTOVER)) {     // from a run that was cut off
    if (now - statSync(path.join(dir, n)).mtimeMs > 3600000) rmSync(path.join(dir, n));
  }
  try {
    zip(path.join(backups, d.copy), local);
    mkdirSync(offsite, { recursive: true });
    copyFileSync(local, at(tmp));
    renameSync(at(tmp), at(file));
  } finally { rmSync(local, { force: true }); rmSync(at(tmp), { force: true }); }
  cloud.free(at(file));
  const all = names(offsite, ZIP).reverse(), safe = all.find((n) => cloud.uploaded(at(n)));
  const old = all.slice(KEEP).filter((n) => n !== safe);     // the newest one that uploaded always stays
  for (const n of old) rmSync(at(n));
  return { state: "copied", name: file, bytes: statSync(at(file)).size, pruned: old };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const force = process.argv.includes("--now"), panel = path.join(REPO, "dm-kit", "panel");
  let r;
  try {
    const c = JSON.parse(readFileSync(path.join(panel, "check-config.json"), "utf8"));
    const gameOn = () => spawnSync(process.execPath, [path.join(REPO, "tools", "game-on.mjs")], { encoding: "utf8", windowsHide: true, timeout: 60000 }).stdout?.trim() || "unknown";
    r = weeklyCopy({ backups: c.backups, offsite: c.offsite, log: path.join(panel, "logs", "start-malus.log"), force, gameOn });
  } catch (e) { r = { state: "fail", why: e.message }; }
  const line = r.state === "copied" ? `copied ${r.name}, ${(r.bytes / 1e6).toFixed(0)} MB${r.pruned.length ? `; removed ${r.pruned.join(", ")}` : ""}` : `${r.state}: ${r.why}`;
  console.log(line);
  if (r.state !== "idle") try {
    appendFileSync(path.join(process.env.LOCALAPPDATA, "MalusRepoSync", "weekly-copy.log"), `${new Date().toISOString()} ${line}\n`);
  } catch { /* Check Malus shows the copy's age either way */ }
  process.exitCode = r.state === "fail" ? 1 : 0;
}
