// Moves backup folders to another drive: copy, compare every file, and only then take the original away.
// Used by move-backups.mjs. No Foundry and no fixed paths here, so tools/test/backup-move.test.mjs runs it on its own.
import { createHash } from "node:crypto";
import { closeSync, copyFileSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, rmSync, utimesSync } from "node:fs";
import path from "node:path";

export function sha(file) {
  const h = createHash("sha256"), fd = openSync(file, "r"), buf = Buffer.alloc(1 << 20);
  try { for (let n; (n = readSync(fd, buf, 0, buf.length, null)) > 0;) h.update(buf.subarray(0, n)); } finally { closeSync(fd); }
  return h.digest("hex");
}

// Everything under dir, as paths relative to it. Links are named, never followed.
export function survey(dir) {
  const out = { files: [], dirs: [], links: [], bytes: 0 };
  const walk = (rel) => {
    for (const e of readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = path.join(rel, e.name), st = lstatSync(path.join(dir, r));
      if (st.isSymbolicLink()) out.links.push(r);
      else if (st.isDirectory()) { out.dirs.push(r); walk(r); }
      else { out.files.push({ rel: r, bytes: st.size }); out.bytes += st.size; }
    }
  };
  walk("");
  return out;
}

// The files that are missing from `to` or differ there.
export function compare(from, to, files) {
  return files.filter(({ rel, bytes }) => {
    const b = path.join(to, rel);
    return !existsSync(b) || lstatSync(b).size !== bytes || sha(path.join(from, rel)) !== sha(b);
  }).map((f) => f.rel);
}

// The world copies in a Backups folder. Whatever else is there (a module's old copy, Foundry's own backups) stays.
const SETS = ["malus-world", "malus-world-builds", "malus-world-change"];   // their dated copies move one by one
const EARLY = /^(pre|malus-pre|malus-before)-.*\d{4}-\d{2}-\d{2}$/;
export function plan(root, to) {
  const jobs = [], left = [];
  for (const e of existsSync(root) ? readdirSync(root, { withFileTypes: true }) : []) {
    const from = path.join(root, e.name);
    if (!e.isDirectory()) left.push(e.name);
    else if (EARLY.test(e.name)) jobs.push([from, path.join(to, "older", e.name)]);
    else if (!SETS.includes(e.name)) left.push(e.name);
    else for (const b of readdirSync(from, { withFileTypes: true })) {
      if (b.isDirectory()) jobs.push([path.join(from, b.name), path.join(to, e.name, b.name)]);
      else left.push(path.join(e.name, b.name));
    }
  }
  return { jobs, left };
}

// One folder. Returns { state, why?, files, bytes }: "moved"; "kept", the original was not touched; or "copied", the
// copy is whole but the original could not all be taken away (a second run finishes it).
export function moveFolder(from, to, { remove = rmSync } = {}) {
  const s = survey(from);
  const kept = (why) => ({ state: "kept", why, files: s.files.length, bytes: s.bytes });
  if (s.links.length) return kept(`it holds a link (${s.links[0]}), which is never deleted through`);
  mkdirSync(to, { recursive: true });
  for (const d of s.dirs) mkdirSync(path.join(to, d), { recursive: true });
  for (const { rel } of s.files) {
    const a = path.join(from, rel), b = path.join(to, rel), st = lstatSync(a);
    if (existsSync(b) && lstatSync(b).size === st.size && sha(a) === sha(b)) continue;   // a run cut short carries on
    copyFileSync(a, b);
    utimesSync(b, st.atime, st.mtime);
  }
  const bad = compare(from, to, s.files);
  if (bad.length) return kept(`${bad.length} file(s) differ after the copy (${bad.slice(0, 3).join(", ")})`);
  const now = survey(from);
  if (now.files.length !== s.files.length || now.bytes !== s.bytes) return kept("it changed while it was being copied");
  try { remove(from, { recursive: true, force: true }); } catch (e) {
    return { state: "copied", why: `the original could not all be taken away: ${e.message}`, files: s.files.length, bytes: s.bytes };
  }
  return { state: "moved", files: s.files.length, bytes: s.bytes };
}
