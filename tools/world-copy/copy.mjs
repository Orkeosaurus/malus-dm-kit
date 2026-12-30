// The world copied while Foundry runs, and each copy proved by opening it (review item 22; Dustin's five answers
// 2026-12-28; brief project-files/briefs/game-night-safety.md). Until this the world was copied only when Start Malus
// ran, so a disk fault or a crash four hours into a night cost the night.
//
// A copy is the world's database (data\, one LevelDB folder per kind of document) and world.json: what play changes.
// Foundry is writing while it is copied, so a copy counts only once every database in it has been opened the way
// LevelDB opens it and every document read back (leveldb.mjs). One that does not open is copied again, three tries in
// all; a copy never gets its final name before it is proved. It knows nothing of one campaign; a copy's name is the one
// Start Malus gives its own (malus-<date>_<time>), which Check Malus and the weekly copy read.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, statfsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { openDocuments, readManifest } from "./leveldb.mjs";

export const EVERY_MIN = 30, KEEP = 8, KEEP_DAYS = 5, TRIES = 3;
export const COPY = /^malus-\d{4}-\d{2}-\d{2}_\d{6}$/;
const SKIP = new Set(["LOCK", "LOG", "LOG.old"]);          // the lock and LevelDB's own diary: not needed to open it
const pad = (n) => String(n).padStart(2, "0");
export const stamp = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
// When a copy was made, from its name (a moved folder loses its dates; Check Malus reads names the same way).
export function madeAt(name) {
  const m = /(\d{4})-(\d\d)-(\d\d)_(\d\d)(\d\d)(\d\d)/.exec(name);
  return m ? +new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : 0;
}

function files(dir, rel = "") {
  const out = [];
  for (const e of readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...files(dir, r));
    else if (e.isFile() && !SKIP.has(e.name)) out.push(r);
  }
  return out;
}

// What the world's database looks like now: a change to any file changes `hash`. Sizes are read from each file itself,
// since Windows is slow to update a folder's listing for a file that is still open.
export function signature(world) {
  const list = files(world, "data").sort(), h = createHash("sha1");
  let bytes = 0;
  for (const r of ["world.json", ...list]) {
    const s = statSync(path.join(world, r));
    bytes += s.size;
    h.update(`${r}|${s.size}|${Math.floor(s.mtimeMs)}\n`);
  }
  return { files: list.length + 1, bytes, hash: h.digest("hex") };
}

// Is a copy due? `last` is the newest proved copy ({ at, hash }) or null.
export function due({ sig, last, now, everyMin = EVERY_MIN }) {
  if (!last) return { copy: true };
  if (last.hash === sig.hash) return { why: "the world has not changed since the last copy" };
  const min = (now - last.at) / 60000;
  // two minutes of give: the task that starts this runs every 15 minutes, never to the second
  if (min >= 0 && min < everyMin - 2) return { why: `the last copy is ${Math.round(min)} min old` };
  return { copy: true };
}

// The copies that may go: all but the newest `keep` and the last one of each of the newest `days` days.
export function prune(names, keep = KEEP, days = KEEP_DAYS) {
  const all = names.filter((n) => COPY.test(n)).sort().reverse(), lastOfDay = new Map();
  for (const n of all) if (!lastOfDay.has(n.slice(6, 16))) lastOfDay.set(n.slice(6, 16), n);
  const kept = new Set([...all.slice(0, keep), ...[...lastOfDay.values()].slice(0, days)]);
  return all.filter((n) => !kept.has(n));
}

// One database folder opened as LevelDB opens it, every document read. Besides what leveldb.mjs checks, a copy must
// hold the very journal its MANIFEST counts on: one taken while LevelDB moved that journal into a table would lack it,
// and the table too.
function proveDb(dir) {
  const m = readManifest(dir);
  if (!readdirSync(dir).some((n) => /^\d+\.log$/.test(n) && parseInt(n, 10) === m.log)) {
    throw new Error(`the journal ${m.manifest} counts on (${String(m.log).padStart(6, "0")}.log) is not there`);
  }
  return openDocuments(dir);
}

// Proof that a copy opens: { ok, docs, collections: { actors: 212, ... }, torn: [...], problems: [...] }.
export function prove(copy) {
  const problems = [], collections = {}, torn = [];
  try {
    const w = JSON.parse(readFileSync(path.join(copy, "world.json"), "utf8"));
    if (!w || typeof w !== "object" || !w.id) problems.push("world.json names no world");
  } catch (e) { problems.push(`world.json: ${e.code === "ENOENT" ? "not there" : "not readable JSON"}`); }
  const data = path.join(copy, "data");
  const dbs = existsSync(data) ? readdirSync(data, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : [];
  for (const name of dbs) {
    const dir = path.join(data, name);
    if (!readdirSync(dir).length) continue;                       // a kind of document this world has never held
    try {
      const r = proveDb(dir);
      collections[name] = r.docs;
      if (r.torn) torn.push(name);
    } catch (e) { problems.push(`${name}: ${e.message}`); }
  }
  if (!Object.keys(collections).length && !problems.length) problems.push("no database in data\\");
  const docs = Object.values(collections).reduce((a, b) => a + b, 0);
  return { ok: !problems.length, docs, collections, torn, problems };
}

// One database folder copied: what names the rest first (CURRENT, MANIFEST), then the tables, the journal last, so the
// journal is never older than the tables. Then a look back: if LevelDB wrote a new MANIFEST line meanwhile, the copy
// may be of two moments, and it throws so the folder is copied again.
function copyDb(from, to, copyFile) {
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  const order = (n) => (/\.(ldb|sst)$/.test(n) ? 1 : /\.log$/.test(n) ? 2 : 0);
  const names = readdirSync(from, { withFileTypes: true }).filter((e) => e.isFile() && !SKIP.has(e.name)).map((e) => e.name)
    .sort((a, b) => order(a) - order(b) || (a < b ? -1 : 1));
  for (const n of names) copyFile(path.join(from, n), path.join(to, n));
  if (!names.includes("CURRENT")) return;
  const cur = readFileSync(path.join(to, "CURRENT"), "utf8"), man = cur.trim();
  const moved = readFileSync(path.join(from, "CURRENT"), "utf8") !== cur
    || !existsSync(path.join(from, man)) || statSync(path.join(from, man)).size !== statSync(path.join(to, man)).size;
  if (moved) throw new Error("the database was reorganised while it was copied");
}

// The world's database copied to `dest` and proved, each database folder up to `tries` times. Returns prove()'s answer
// plus { tries } (the most any folder needed). `dest` must not exist.
export function copyWorld(world, dest, { tries = TRIES, copyFile = copyFileSync } = {}) {
  mkdirSync(path.join(dest, "data"), { recursive: true });
  copyFile(path.join(world, "world.json"), path.join(dest, "world.json"));
  let most = 1;
  const stuck = [];
  for (const e of readdirSync(path.join(world, "data"), { withFileTypes: true })) {
    const from = path.join(world, "data", e.name), to = path.join(dest, "data", e.name);
    if (!e.isDirectory()) { if (e.isFile() && !SKIP.has(e.name)) copyFile(from, to); continue; }
    for (let t = 1; t <= tries; t++) {
      most = Math.max(most, t);
      try {
        copyDb(from, to, copyFile);
        if (readdirSync(to).length) proveDb(to);
        break;
      } catch (err) {                                       // copied again; the last try's reason is kept
        if (t === tries) stuck.push(`${e.name}: ${err.message}`);
      }
    }
  }
  const r = prove(dest);
  // a folder whose last try still failed never passes, even if what that try left happens to open
  const problems = [...r.problems, ...stuck.filter((s) => !r.problems.some((p) => p.startsWith(`${s.split(":")[0]}:`)))];
  return { ...r, ok: !problems.length, problems, tries: most };
}

// Windows can hold a new folder for a moment (a virus scan, the search index): a rename gets a few tries.
function rename(from, to) {
  for (let t = 1; ; t++) {
    try { return renameSync(from, to); }
    catch (e) { if (t === 5 || !["EPERM", "EBUSY", "EACCES"].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400); }
  }
}
// When anything was last written in a half-made copy: the newest date among it and its database folders.
function touched(part) {
  const dirs = [part, path.join(part, "data")];
  if (existsSync(dirs[1])) for (const e of readdirSync(dirs[1], { withFileTypes: true })) if (e.isDirectory()) dirs.push(path.join(dirs[1], e.name));
  return Math.max(...dirs.filter((d) => existsSync(d)).map((d) => statSync(d).mtimeMs));
}

const readJson = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };
export const proved = (backups) => (existsSync(backups) ? readdirSync(backups).filter((n) => COPY.test(n) && readJson(path.join(backups, n, "copy.json"))?.ok).sort() : []);

// One run of the job. Returns { state: "idle" | "copied" | "fail", ... }; `words` is its one line for the log.
//   idle    nothing due (or another run is at work)
//   copied  a new proved copy stands in `backups` under its final name; `pruned` names the old ones removed
//   fail    no copy could be made or proved; the older proved copies are untouched
export function playCopy({ world, backups, now = Date.now(), everyMin = EVERY_MIN, keep = KEEP, days = KEEP_DAYS, tries = TRIES,
  free = (p) => { const s = statfsSync(p); return s.bavail * s.bsize; }, copyFile = copyFileSync, force = false }) {
  const say = (r) => ({ ...r, words: r.state === "copied"
    ? `copied ${r.name}: ${r.docs} documents in ${Object.keys(r.collections).length} databases opened${r.tries > 1 ? `, on try ${r.tries}` : ""}${r.pruned.length ? `; removed ${r.pruned.join(", ")}` : ""}`
    : `${r.state}: ${r.why}` });
  if (!existsSync(path.join(world, "data")) || !existsSync(path.join(world, "world.json"))) return say({ state: "fail", why: `no world at ${world}` });
  if (!existsSync(path.dirname(backups))) return say({ state: "fail", why: `${path.dirname(backups)} is not there` });
  mkdirSync(backups, { recursive: true });
  const at = (n) => path.join(backups, n);
  for (const n of readdirSync(backups).filter((x) => x.endsWith(".part"))) {
    if (now - touched(at(n)) < 10 * 60000) return say({ state: "idle", why: "another copy is being made" });
    rmSync(at(n), { recursive: true, force: true });                             // a run that was cut off
  }
  let sig;
  try { sig = signature(world); } catch (e) { return say({ state: "fail", why: `the world could not be read: ${e.message}` }); }
  const good = proved(backups), newest = good.at(-1);
  const last = newest ? { at: madeAt(newest), hash: readJson(path.join(at(newest), "copy.json")).source?.hash } : null;
  const d = force ? { copy: true } : due({ sig, last, now, everyMin });
  if (!d.copy) return say({ state: "idle", why: d.why });
  if (free(backups) < 3 * sig.bytes + (1 << 28)) return say({ state: "fail", why: `too little room on ${path.parse(backups).root} for a copy` });
  const name = `malus-${stamp(new Date(now))}`, part = at(`${name}.part`);
  if (existsSync(at(name))) return say({ state: "idle", why: `${name} is already there` });
  let r;
  try { r = copyWorld(world, part, { tries, copyFile }); }
  catch (e) { r = { ok: false, problems: [e.message], tries }; }
  if (!r.ok) {
    // kept for a look, one at most, under a name nothing takes for a copy
    for (const n of readdirSync(backups).filter((x) => x.endsWith(".failed"))) rmSync(at(n), { recursive: true, force: true });
    try { rename(part, at(`${name}.failed`)); } catch { rmSync(part, { recursive: true, force: true }); }
    return say({ state: "fail", name, why: `the copy would not open after ${r.tries} tries (${r.problems.slice(0, 3).join("; ")})`, problems: r.problems });
  }
  writeFileSync(path.join(part, "copy.json"), JSON.stringify({ ok: true, made: new Date(now).toISOString(), source: sig, docs: r.docs,
    collections: r.collections, torn: r.torn, tries: r.tries }, null, 1));
  rename(part, at(name));
  const pruned = prune(proved(backups), keep, days);
  for (const n of pruned) rmSync(at(n), { recursive: true, force: true });
  return say({ state: "copied", name, docs: r.docs, collections: r.collections, torn: r.torn, tries: r.tries, pruned });
}
