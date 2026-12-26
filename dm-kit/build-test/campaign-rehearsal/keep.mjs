// What the rehearsal saves before the evening and puts back after it (brief project-files/briefs/campaign-rehearsal.md,
// decisions 1 and 2). No fixed paths and no Foundry here: tools/test/campaign-rehearsal.test.mjs runs it.
//
//   save(root, keep)       a folder's files written down, and copied to <keep>\before\<name>, each compared by SHA-256
//   putBack(root, keep)    new files move to <keep>\played\<name>; a changed or missing one comes back from the copy
//   toCopy / toOriginal    the world: the real folder steps aside by a rename and a copy plays in its place, and back
//
// root: {name, path, skip(rel), copies(rel, bytes), stays(rel, how)}: skip leaves something out altogether; copies false only
// watches a file (a change to it cannot be put back, and is said: lost); stays leaves what the evening did to it, how being
// "added", "changed" or "gone". A result's why names no file, since a file's name can hold the story; detail does.
// Every path relative to a root is written with "/". A link is never followed, copied or taken away.
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmdirSync, rmSync, unlinkSync, utimesSync, writeFileSync } from "node:fs";
import path from "node:path";
import { copyOver, look, manifestOf } from "../off-c/relocate.mjs";
import { sha } from "../world-backups/mover.mjs";

export const TITLE_MARK = "(REHEARSAL COPY: do not play)";
const slash = (r) => r.split(path.sep).join("/");
const no = () => false, yes = () => true;
const first = (l, n = 3) => l.slice(0, n).join(", ") + (l.length > n ? ` and ${l.length - n} more` : "");

function survey(root) {
  const skip = root.skip ?? no, s = look(root.path, (r) => skip(slash(r)));
  return { files: s.files.map((f) => ({ ...f, rel: slash(f.rel) })), dirs: s.dirs.map(slash), links: s.links.map((l) => slash(l.rel)), bytes: s.bytes };
}
// a file as a manifest knows it; a time that differs alone is settled by its SHA-256
const same = (f, file) => { const st = lstatSync(file); return st.size === f.bytes && (Math.round(st.mtimeMs) === f.mtime || (!!f.sha && sha(file) === f.sha)); };

function carry(from, to) {
  const part = `${to}.part`, st = lstatSync(from);                          // whole or not there: a power cut leaves no half file
  mkdirSync(path.dirname(to), { recursive: true });
  copyFileSync(from, part);
  if (sha(from) !== sha(part)) throw Object.assign(new Error("a file differs after its copy"), { detail: from });
  utimesSync(part, st.atime, new Date(st.mtimeMs));
  renameSync(part, to);
}

// ---------- the records ----------
const places = (root, keep) => ({ before: path.join(keep, "before", root.name), played: path.join(keep, "played", root.name), list: path.join(keep, "before", `${root.name}.json`) });

// -> { ok, why?, detail?, files, copied, bytes }. copied(): called between the copy and the second look (the tests' late writer).
export function save(root, keep, { copied = () => {} } = {}) {
  if (!existsSync(root.path)) return { ok: false, why: `${root.path} is not there` };
  const at = places(root, keep), s = survey(root), copies = root.copies ?? yes;
  let n = 0, bytes = 0;
  for (const f of s.files) {
    if (!copies(f.rel, f.bytes)) continue;
    const from = path.join(root.path, f.rel), to = path.join(at.before, f.rel);
    carry(from, to);
    f.sha = sha(to); n++; bytes += f.bytes;
  }
  copied();
  const now = survey(root), was = new Map(s.files.map((f) => [f.rel, f]));
  const moved = [...now.files.filter((f) => { const w = was.get(f.rel); return !w || w.bytes !== f.bytes || w.mtime !== f.mtime; }).map((f) => f.rel),
    ...s.files.filter((f) => !now.files.some((x) => x.rel === f.rel)).map((f) => f.rel)];
  if (moved.length) return { ok: false, why: `something wrote to ${root.name} while it was saved`, detail: first(moved) };
  mkdirSync(path.dirname(at.list), { recursive: true });
  writeFileSync(at.list, JSON.stringify({ path: root.path, at: new Date().toISOString(), files: s.files, dirs: s.dirs, links: s.links }));
  return { ok: true, files: s.files.length, copied: n, bytes };
}

// What the evening did to a root: { added, changed, gone, links }, relative paths.
export function changes(root, keep) {
  const m = JSON.parse(readFileSync(places(root, keep).list, "utf8")), now = survey(root);
  const was = new Map(m.files.map((f) => [f.rel, f])), is = new Set(now.files.map((f) => f.rel));
  return { m, now, added: now.files.map((f) => f.rel).filter((r) => !was.has(r)),
    changed: now.files.map((f) => f.rel).filter((r) => was.has(r) && !same(was.get(r), path.join(root.path, r))),
    gone: m.files.map((f) => f.rel).filter((r) => !is.has(r)),
    links: [...now.links.filter((l) => !m.links.includes(l)), ...m.links.filter((l) => !now.links.includes(l))] };
}

// -> { ok, why?, detail?, added, changed, gone, stayed, lost, stuck }. lost: changed or gone, and only watched, so there is
// nothing to put back. stuck: it should be as before and is not; only that makes the answer not ok.
export function putBack(root, keep) {
  const at = places(root, keep), out = { ok: false, added: [], changed: [], gone: [], stayed: [], lost: [], stuck: [] };
  if (!existsSync(at.list)) return { ...out, why: `${root.name} was never saved` };
  const stays = root.stays ?? no, c = changes(root, keep), was = new Map(c.m.files.map((f) => [f.rel, f]));
  const here = (r) => path.join(root.path, r), copy = (r) => path.join(at.before, r);
  for (const r of c.added) {
    if (stays(r, "added")) { out.stayed.push(r); continue; }
    carry(here(r), path.join(at.played, r));
    unlinkSync(here(r));
    out.added.push(r);
  }
  for (const r of [...c.changed, ...c.gone]) {
    const gone = !existsSync(here(r));
    if (stays(r, gone ? "gone" : "changed")) { out.stayed.push(r); continue; }
    if (!was.get(r).sha) { out.lost.push(r); continue; }
    if (!gone) carry(here(r), path.join(at.played, r));
    carry(copy(r), here(r));
    out[gone ? "gone" : "changed"].push(r);
  }
  out.stuck.push(...c.links);
  for (const d of c.now.dirs.filter((d) => !c.m.dirs.includes(d)).sort((a, b) => b.length - a.length))
    try { rmdirSync(here(d)); } catch { /* it still holds something: said below */ }
  const left = changes(root, keep), known = new Set([...out.stayed, ...out.lost]);
  out.stuck.push(...[...left.added, ...left.changed, ...left.gone].filter((r) => !known.has(r)));
  out.ok = !out.stuck.length;
  if (!out.ok) out.why = `${out.stuck.length} could not be put back`;
  out.detail = first([...out.stuck, ...out.lost], 20);
  return out;
}

// ---------- the world ----------
const spots = (aside) => ({ original: path.join(aside, "original"), copy: path.join(aside, "copy"), played: path.join(aside, "played") });

// The world backed up (every file compared), then a copy of it at its place and the original aside on the same drive.
// step(name) is called after each step (the tests' power cut). -> { ok, why?, detail?, files, bytes }
export function toCopy(world, aside, backup, { step = () => {}, rename = renameSync } = {}) {
  const s = spots(aside);
  if (existsSync(s.original)) return { ok: false, why: `${s.original} is there from an open rehearsal: put it back first` };
  if (look(world).links.length) return { ok: false, why: "the world holds a link: the copy would lead to the live folder behind it" };
  const b = copyOver(world, backup);
  if (!b.ok) return { ok: false, why: "the world backup failed", detail: b.why };
  const c = copyOver(world, s.copy);
  rmSync(manifestOf(s.copy), { force: true });
  if (!c.ok) return { ok: false, why: "the copy to play on failed", detail: c.why };
  const file = path.join(s.copy, "world.json"), w = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, JSON.stringify({ ...w, title: `${w.title} ${TITLE_MARK}` }, null, 2));
  step("copied");
  try { rename(world, s.original); } catch (e) { return { ok: false, why: `a program still holds the world (${e.code ?? e.message})` }; }
  step("aside");
  try { rename(s.copy, world); } catch (e) { rename(s.original, world); return { ok: false, why: `the copy could not take its place (${e.code ?? e.message})` }; }
  return { ok: true, files: b.files, bytes: b.bytes };
}

// The original back at its place, from wherever the swap stood. Nothing is deleted: the played world stays in aside.
export function toOriginal(world, aside, { rename = renameSync } = {}) {
  const s = spots(aside);
  if (!existsSync(s.original)) return existsSync(world) ? { ok: true, already: true } : { ok: false, why: `neither ${world} nor ${s.original} is there` };
  try {
    if (existsSync(world)) {
      let to = s.played;
      for (let n = 2; existsSync(to); n++) to = `${s.played}-${n}`;
      rename(world, to);
    }
    rename(s.original, world);
  } catch (e) { return { ok: false, why: `a program still holds the world (${e.code ?? e.message})` }; }
  return { ok: true };
}

// Is this the world the backup was made of, file for file? The backup's list holds each file's SHA-256.
export function sameWorld(world, backup) {
  const m = JSON.parse(readFileSync(manifestOf(backup), "utf8")), was = new Map(m.files.map((f) => [slash(f.rel), f.sha]));
  const now = look(world).files.map((f) => slash(f.rel));
  const differ = [...now.filter((r) => !was.has(r) || sha(path.join(world, r)) !== was.get(r)), ...[...was.keys()].filter((r) => !now.includes(r))];
  return differ.length ? { ok: false, differ } : { ok: true, files: now.length };
}
