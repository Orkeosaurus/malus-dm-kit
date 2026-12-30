// A copy of the players' taste notes and spotlight sheets (dm-kit/players/), which git no longer holds: session zero
// tells each player their note is kept on the host's PC (review item 26; small fixes build, 2026-12-28). Never opens,
// prints or changes a note's text; never deletes anything; never writes over a note that is there.
//   node dm-kit/build-test/player-notes/keep-notes.mjs aside    copies them to <Malus Backups>\player-notes\<date_time>
//   node dm-kit/build-test/player-notes/keep-notes.mjs back     puts back each note missing from dm-kit/players, from the newest copy
//   node dm-kit/build-test/player-notes/keep-notes.mjs check    how many notes are there, and whether git holds or would take one
// The PC step that takes in the commit which stopped tracking them runs aside, then the sync (git removes the files it
// tracked), then back, then check. Any later build may run aside before it touches the folder.
// Test: tools/test/keep-notes.test.mjs.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// On the PC dm-kit is a link to the live folder, which has no .git above it: the kit's files are found from this file,
// git is asked in the folder the command was started in (the clone's top, as every PC step runs it).
const SELF = fileURLToPath(import.meta.url);
const KIT = path.resolve(path.dirname(SELF), "../..");
const STAMP = /^\d{4}-\d{2}-\d{2}_\d{6}$/;

// the same files tools/check-commit.sh refuses and .gitignore names; rel is inside dm-kit/players
export function isNote(rel) {
  const r = String(rel).replace(/\\/g, "/");
  if (!/^(practice\/)?([^/]+\.md|spotlight-[^/]*\.json)$/i.test(r)) return false;
  return !/(^|\/)(README|_template)\.md$/i.test(r);
}
export function listNotes(players) {
  if (!existsSync(players)) return [];
  return readdirSync(players, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
    .map((e) => path.relative(players, path.join(e.parentPath ?? e.path, e.name)).replace(/\\/g, "/")).filter(isNote).sort();
}
const copy = (from, to) => { mkdirSync(path.dirname(to), { recursive: true }); copyFileSync(from, to); };

export function aside(players, store, stamp) {
  const files = listNotes(players);
  if (!files.length) return { dir: null, files };
  const dir = path.join(store, stamp);
  if (existsSync(dir)) throw new Error(`${dir} is already there: nothing was copied`);
  for (const f of files) copy(path.join(players, f), path.join(dir, f));
  return { dir, files };
}
export function newest(store) {
  const all = existsSync(store) ? readdirSync(store).filter((n) => STAMP.test(n)).sort() : [];
  return all.length ? path.join(store, all.at(-1)) : null;
}
export function back(players, store) {
  const from = newest(store);
  if (!from) throw new Error(`there is no copy in ${store}: nothing was put back`);
  const put = [], kept = [];
  for (const f of listNotes(from)) {
    if (existsSync(path.join(players, f))) { kept.push(f); continue; }
    copy(path.join(from, f), path.join(players, f));
    put.push(f);
  }
  return { from, put, kept };
}

// ---------- the command ----------
const stampNow = (d = new Date()) => { const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
function storeDir() {
  const cfg = JSON.parse(readFileSync(path.join(KIT, "panel", "check-config.json"), "utf8"));
  if (!cfg.backups) throw new Error("panel/check-config.json names no backups folder");
  return path.join(path.dirname(cfg.backups), "player-notes");      // beside the world backups, which Start Malus prunes by name
}
function git(args) {
  const r = spawnSync("git", args, { cwd: process.cwd(), encoding: "utf8", windowsHide: true });
  return r.status === 0 ? r.stdout.split(/\r?\n/).filter(Boolean) : null;
}
function main(op) {
  const players = path.join(KIT, "players");
  if (op === "aside") {
    const out = aside(players, storeDir(), stampNow());
    console.log(out.dir ? `${out.files.length} notes and sheets copied to ${out.dir}` : "no notes or sheets yet: nothing to copy");
  } else if (op === "back") {
    const out = back(players, storeDir());
    console.log(`from ${out.from}: ${out.put.length} put back, ${out.kept.length} already there and left as they are`);
  } else if (op === "check") {
    const here = listNotes(players);
    if (!existsSync(path.join(process.cwd(), "dm-kit", "players"))) { console.log("FAIL: start it in the clone's top folder"); process.exitCode = 1; return; }
    const tracked = git(["ls-files", "--", "dm-kit/players"])?.map((f) => f.replace(/^dm-kit\/players\//, "")).filter(isNote);
    const loose = git(["ls-files", "--others", "--exclude-standard", "--", "dm-kit/players"])?.map((f) => f.replace(/^dm-kit\/players\//, "")).filter(isNote);
    console.log(`${here.length} notes and sheets in dm-kit/players`);
    if (!tracked || !loose) { console.log("FAIL: git did not answer"); process.exitCode = 1; return; }
    console.log(tracked.length ? `FAIL: git still holds ${tracked.length} of them` : "ok: git holds none of them");
    console.log(loose.length ? `FAIL: git would take ${loose.length} of them at the next commit (.gitignore)` : "ok: git would take none of them");
    if (tracked.length || loose.length) process.exitCode = 1;
  } else {
    console.log("usage: node dm-kit/build-test/player-notes/keep-notes.mjs aside | back | check");
    process.exitCode = 2;
  }
}
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(SELF)) {
  try { main(process.argv[2]); } catch (e) { console.log(`FAIL: ${e.message}`); process.exitCode = 1; }
}
