// The memory test's own tidy hands (brief project-files/briefs/campaign-memory.md, Build 1): a record steps aside whole
// and comes back whole, what must stay in place is copied and mended from its copy, and nothing is ever deleted. Plain files and folders only, so the cloud's node tests prove it
// (tools/test/memory-test.test.mjs). The folders stand on one drive: a move is a rename.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// Every file under `dir`'s `names` (files or folders): relative path with "/" -> SHA-256 of its bytes.
export function listing(dir, names) {
  const out = new Map();
  const walk = (rel) => {
    const p = path.join(dir, rel);
    let st;
    try { st = fs.statSync(p); } catch { return; }
    if (st.isDirectory()) for (const n of fs.readdirSync(p).sort()) walk(`${rel}/${n}`);
    else out.set(rel, crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex"));
  };
  for (const n of names) walk(n);
  return out;
}

// Two listings side by side: {same, missing: [in a, not in b], extra: [in b, not in a], changed: [...]}.
export function compare(a, b) {
  const missing = [...a.keys()].filter((k) => !b.has(k)), extra = [...b.keys()].filter((k) => !a.has(k));
  const changed = [...a.keys()].filter((k) => b.has(k) && b.get(k) !== a.get(k));
  return { same: !missing.length && !extra.length && !changed.length, missing, extra, changed };
}

// A rename that waits out a file another program holds for a moment (Windows: EPERM, EBUSY, EACCES).
function move(from, to, tries = 6) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  for (let i = 0; ; i++) {
    try { fs.renameSync(from, to); return; } catch (e) {
      if (i >= tries || !["EPERM", "EBUSY", "EACCES"].includes(e?.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500 * (i + 1));
    }
  }
}

// Move each of `names` that is in `from` into `to` (made when missing). Refuses, before anything moves, when one of
// them is already in `to`: nothing is ever written over. -> the names that moved.
export function stepAside(from, to, names) {
  const there = names.filter((n) => fs.existsSync(path.join(from, n)));
  const taken = there.filter((n) => fs.existsSync(path.join(to, n)));
  if (taken.length) throw new Error(`${taken.join(", ")} already in ${to}: nothing is moved over another file`);
  fs.mkdirSync(to, { recursive: true });
  for (const n of there) move(path.join(from, n), path.join(to, n));
  return there;
}

// The way back. `was` names what stepAside() moved (the run's state file keeps it); the other `names` are the test's
// own. One name at a time: what stands in `live` under it now (the test's record, with what the DM wrote into it)
// moves to `played`, then what `kept` holds under it returns. A name already back is left alone, so a call cut off
// part-way (a power cut) is finished by the next one, and a call after that moves nothing.
// -> {played: [...], back: [...]}
export function putBack(live, kept, played, names, was) {
  const out = { played: [], back: [] };
  for (const n of names) {
    const mine = was.includes(n), waiting = mine && fs.existsSync(path.join(kept, n));
    if (mine && !waiting) continue;                                     // the sandbox's own, back already
    if (fs.existsSync(path.join(live, n))) { stepAside(live, played, [n]); out.played.push(n); }
    if (waiting) { stepAside(kept, live, [n]); out.back.push(n); }
  }
  return out;
}

// For what must stay where it is while the test runs (a paper's file, the handover note): a copy of each of `names`
// goes to `to`. Refuses when `to` holds one already.
export function copyAside(live, to, names) {
  const there = names.filter((n) => fs.existsSync(path.join(live, n)));
  const taken = there.filter((n) => fs.existsSync(path.join(to, n)));
  if (taken.length) throw new Error(`${taken.join(", ")} already in ${to}: nothing is copied over another file`);
  fs.mkdirSync(to, { recursive: true });
  for (const n of there) fs.cpSync(path.join(live, n), path.join(to, n), { recursive: true });
  return there;
}

// After the test: each file of `names` that `before` (a listing() from before the test) holds and that is changed or
// gone now comes back from its copy; the changed one moves to `played` first. A file that is new stays where it is.
// -> {mended: [...], extra: [...]}
export function copyBack(live, copies, played, before, names) {
  const now = listing(live, names), mended = [];
  for (const [rel, hash] of before) {
    if (!names.some((n) => rel === n || rel.startsWith(`${n}/`)) || now.get(rel) === hash) continue;
    if (now.has(rel)) move(path.join(live, rel), path.join(played, rel));
    fs.mkdirSync(path.dirname(path.join(live, rel)), { recursive: true });
    fs.copyFileSync(path.join(copies, rel), path.join(live, rel));
    mended.push(rel);
  }
  return { mended, extra: [...now.keys()].filter((k) => !before.has(k)) };
}
