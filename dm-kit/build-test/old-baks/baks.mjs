// The old ".bak" copies in the DM's and the rules clerk's folders go to the backups disk (project review 2027-01-02,
// finding 12): about 140 of them from mid-November, 33 of them old versions of the guide, lie where the DM's own file
// searches can land on them. Git holds every version since 2026-11-18, and the hook keeps .bak files out of it, so
// nothing reads them. They are MOVED, never deleted (CLAUDE.md: "Move folders aside; delete nothing").
// This file finds and moves; move-baks.mjs beside it is what the PC step runs. Tests: tools/test/move-baks.test.mjs.
//
// A name counts when it ends in .bak or .bak-<something> (CLAUDE.md.pre-fight.bak, CLAUDE.md.bak-2026-11-16).
// Never followed or touched: .git, node_modules, any link. A file that is already at its new place is left where it is
// and named; nothing is ever written over.
import { appendFileSync, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync } from "node:fs";
import path from "node:path";

export const TO = "J:\\Malus Backups\\old-bak-copies";
export const isBak = (name) => /\.bak(-[\w.-]+)?$/i.test(name);
const SKIP = new Set([".git", "node_modules"]);

// The .bak files under root, as paths relative to it, sorted. Links are never followed.
export function find(root) {
  const out = [];
  const walk = (dir, rel) => {
    for (const name of readdirSync(dir).sort()) {
      const full = path.join(dir, name), st = lstatSync(full);
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) { if (!SKIP.has(name)) walk(full, path.join(rel, name)); }
      else if (st.isFile() && isBak(name)) out.push(path.join(rel, name));
    }
  };
  walk(root, "");
  return out;
}

// One file to its new place, whole: a rename on the same disk, else a copy that is read back before the original goes.
// -> "moved" | "there already" (nothing touched)
export function moveFile(from, to) {
  if (existsSync(to)) return "there already";
  mkdirSync(path.dirname(to), { recursive: true });
  try { renameSync(from, to); return "moved"; } catch (e) { if (e.code !== "EXDEV") throw e; }
  copyFileSync(from, to);
  if (!readFileSync(to).equals(readFileSync(from))) { unlinkSync(to); throw new Error(`the copy of ${from} did not read back the same`); }
  unlinkSync(from);
  return "moved";
}

// roots: { "dm-kit": <folder>, ... }. -> { moved: [...], skipped: [...], dest }, the paths as "<label>/<relative>".
export function run(roots, toRoot, { move = false, day = new Date().toISOString().slice(0, 10), say = () => {} } = {}) {
  const dest = path.join(toRoot, day), moved = [], skipped = [];
  for (const [label, root] of Object.entries(roots)) {
    if (!existsSync(root)) { say(`INFO ${label}: ${root} is not there`); continue; }
    for (const rel of find(root)) {
      const name = path.join(label, rel), to = path.join(dest, name);
      if (!move) { moved.push(name); continue; }
      const how = moveFile(path.join(root, rel), to);
      (how === "moved" ? moved : skipped).push(name);
      if (how === "moved") appendFileSync(path.join(dest, "moved.txt"), `${path.join(root, rel)}\n`);
      else say(`INFO left where it is, a file of that name is at its new place already: ${name}`);
    }
  }
  return { moved, skipped, dest };
}
