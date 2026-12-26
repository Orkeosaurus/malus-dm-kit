// Moves one folder to another drive and leaves a link (an NTFS junction) where it was, so every program, script and
// note that names the old path still finds it. Used by off-c.mjs. No fixed paths here: tools/test/off-c.test.mjs runs it.
//
//   copyOver   copy, compare every file by SHA-256, write down what was copied; the original is not touched
//   swap       the original steps aside (<from>.old), a link takes its place; put back at once if the link does not work
//   undo       the link goes, the original steps back
//   clear      the original goes, and only while it is still exactly what was copied
//
// A link inside the folder is never followed: it is made again in the copy with the same target (or, when it points
// inside the folder that moves, at the same place in the copy). A folder is deleted only after every link in it has
// been taken out by itself, so nothing is ever deleted through a link.
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, unlinkSync, utimesSync, writeFileSync, copyFileSync } from "node:fs";
import path from "node:path";
import { sha } from "../world-backups/mover.mjs";

export const asideOf = (from) => `${from}.old`;
export const manifestOf = (to) => `${to}.moved.json`;
const there = (p) => { try { lstatSync(p); return true; } catch { return false; } };
const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };
const bare = (t) => String(t).replace(/^\\\\\?\\/, "").replace(/(?<=[^:\\/])[\\/]+$/, "");

// Everything under dir, relative to it: files with size and time, folders, and links with where they point.
// skip(rel) true leaves a file or folder out (a cache a program makes again by itself).
export function look(dir, skip = () => false) {
  const out = { files: [], dirs: [], links: [], skipped: [], bytes: 0 };
  const walk = (rel) => {
    for (const e of readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = path.join(rel, e.name), p = path.join(dir, r);
      if (skip(r)) { out.skipped.push(r); continue; }
      const st = lstatSync(p);
      if (st.isSymbolicLink()) out.links.push({ rel: r, target: bare(readlinkSync(p)) });
      else if (st.isDirectory()) { out.dirs.push(r); walk(r); }
      else { out.files.push({ rel: r, bytes: st.size, mtime: Math.round(st.mtimeMs) }); out.bytes += st.size; }
    }
  };
  walk("");
  return out;
}

// What differs between two looks at the same folder (paths, first few), or [] when nothing does.
export function changed(before, after) {
  const key = (f) => `${f.bytes} ${f.mtime}`, b = new Map(before.files.map((f) => [f.rel, key(f)])), a = new Map(after.files.map((f) => [f.rel, key(f)]));
  const lb = new Map(before.links.map((l) => [l.rel, l.target])), la = new Map(after.links.map((l) => [l.rel, l.target]));
  const out = [];
  for (const [r, k] of a) if (b.get(r) !== k) out.push(r);
  for (const r of b.keys()) if (!a.has(r)) out.push(r);
  for (const [r, t] of la) if (lb.get(r) !== t) out.push(r);
  for (const r of lb.keys()) if (!la.has(r)) out.push(r);
  return out;
}

// -> { ok, why?, files, bytes, links }
export function copyOver(from, to, { skip, now = new Date() } = {}) {
  if (!there(from)) return { ok: false, why: "it is not there" };
  if (isLink(from)) return { ok: false, why: "it is a link already" };
  if (there(asideOf(from))) return { ok: false, why: `${asideOf(from)} is there from an earlier move` };
  const ours = there(manifestOf(to)) && readManifest(to).from === from;       // a whole copy of this folder, made before
  const s = look(from, skip);
  mkdirSync(to, { recursive: true });
  for (const d of s.dirs) mkdirSync(path.join(to, d), { recursive: true });
  for (const f of s.files) {
    const a = path.join(from, f.rel), b = path.join(to, f.rel);
    f.sha = sha(a);
    if (!(there(b) && lstatSync(b).size === f.bytes && sha(b) === f.sha)) {                      // a run cut short carries on
      if (there(b)) chmodSync(b, 0o666);                                                         // git's own files are read-only
      copyFileSync(a, b);
    }
    const st = lstatSync(a);
    utimesSync(b, st.atime, st.mtime);
  }
  for (const l of s.links) {
    const b = path.join(to, l.rel);
    if (isLink(b)) unlinkSync(b);
    symlinkSync(inside(l.target, from) ? path.join(to, path.relative(from, l.target)) : l.target, b, "junction");
  }
  const bad = s.files.filter((f) => { const b = path.join(to, f.rel); return !there(b) || lstatSync(b).size !== f.bytes || sha(b) !== f.sha; }).map((f) => f.rel);
  const sum = { files: s.files.length, bytes: s.bytes, links: s.links.length, skipped: s.skipped };
  if (bad.length) return { ok: false, why: `${bad.length} file(s) differ after the copy (${bad.slice(0, 3).join(", ")})`, ...sum };
  const moved = changed(s, look(from, skip));
  if (moved.length) return { ok: false, why: `something wrote to it during the copy (${moved.slice(0, 3).join(", ")})`, ...sum };
  if (ours) for (const r of extras(s, look(to))) {                           // gone from the original since: gone from the copy
    const b = path.join(to, r);
    if (isLink(b)) unlinkSync(b); else { chmodSync(b, 0o666); rmSync(b); }
  }
  const extra = extras(s, look(to));
  if (extra.length) return { ok: false, why: `the new place already held other files (${extra.slice(0, 3).join(", ")})`, ...sum };
  writeFileSync(manifestOf(to), JSON.stringify({ from, to, at: now.toISOString(), ...s }));
  return { ok: true, ...sum };
}
const inside = (p, dir) => { const r = path.relative(dir, p); return r !== "" && !r.startsWith("..") && !path.isAbsolute(r); };
const extras = (s, t) => { const known = new Set([...s.files, ...s.links].map((x) => x.rel)); return [...t.files, ...t.links].map((x) => x.rel).filter((r) => !known.has(r)); };

const readManifest = (to) => JSON.parse(readFileSync(manifestOf(to), "utf8"));
const skipOf = (m) => { const s = new Set(m.skipped); return (r) => s.has(r); };

// -> { ok, why? }. Windows refuses the rename while a program holds the folder; then nothing has changed.
// leaveLink false: nothing takes its place (an old duplicate that only has to leave the drive).
export function swap(from, to, { link = (target, at) => symlinkSync(target, at, "junction"), leaveLink = true } = {}) {
  if (isLink(from)) return { ok: false, why: "it is a link already" };
  if (!there(manifestOf(to))) return { ok: false, why: "no whole copy yet" };
  if (there(asideOf(from))) return { ok: false, why: `${asideOf(from)} is there from an earlier move` };
  const m = readManifest(to);
  const diff = changed(m, look(from, skipOf(m)));
  if (diff.length) return { ok: false, why: `it changed since the copy (${diff.slice(0, 3).join(", ")}): copy again` };
  try { renameSync(from, asideOf(from)); } catch (e) { return { ok: false, why: `a program still holds it (${e.code ?? e.message})` }; }
  if (!leaveLink) return { ok: true };
  try {
    link(to, from);
    if (!isLink(from) || realpathSync(from) !== realpathSync(to)) throw new Error("the link does not lead to the new place");
  } catch (e) {
    if (isLink(from)) unlinkSync(from);
    renameSync(asideOf(from), from);
    return { ok: false, why: `the link could not be made (${e.message}); it is back as it was` };
  }
  return { ok: true };
}

export function undo(from) {
  if (!there(asideOf(from))) return { ok: false, why: `${asideOf(from)} is gone, so there is nothing to put back` };
  if (isLink(from)) unlinkSync(from);
  else if (there(from)) return { ok: false, why: `${from} is a real folder` };
  renameSync(asideOf(from), from);
  return { ok: true };
}

// Deletes the original that stepped aside. Refuses unless the link works and the original is still what was copied.
export function clear(from, to, { remove = rmSync, leaveLink = true } = {}) {
  const old = asideOf(from);
  if (!there(old)) return { ok: true, already: true, bytes: 0 };
  if (isLink(old)) return { ok: false, why: `${old} is a link` };
  if (leaveLink && (!isLink(from) || realpathSync(from) !== realpathSync(to))) return { ok: false, why: `${from} does not lead to ${to}` };
  if (!there(to) || !there(manifestOf(to))) return { ok: false, why: `there is no whole copy at ${to}` };
  const m = readManifest(to), diff = changed(m, look(old, skipOf(m)));
  if (diff.length) return { ok: false, why: `it holds something that was not copied (${diff.slice(0, 3).join(", ")})` };
  for (const l of look(old).links) unlinkSync(path.join(old, l.rel));        // each link by itself, never through it
  if (look(old).links.length) return { ok: false, why: "a link in it could not be taken out" };
  for (const f of look(old).files) { const p = path.join(old, f.rel); if (!(lstatSync(p).mode & 0o200)) chmodSync(p, 0o666); }
  try { remove(old, { recursive: true, force: true }); } catch (e) { return { ok: false, why: `it could not all be taken away: ${e.message}` }; }
  return existsSync(old) ? { ok: false, why: "some of it is still there" } : { ok: true, bytes: m.bytes };
}

export function state(from, to) {
  if (isLink(from)) return bare(readlinkSync(from)) === bare(to) ? (there(asideOf(from)) ? "linked, the original is beside it" : "moved") : `a link to ${bare(readlinkSync(from))}`;
  if (!there(from)) return there(manifestOf(to)) ? (there(asideOf(from)) ? "copied, the original is still beside it" : "moved") : "not there";
  return there(manifestOf(to)) ? "copied, not swapped" : "on its old drive";
}
