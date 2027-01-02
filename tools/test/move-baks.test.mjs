// The old .bak copies go to the backups disk (dm-kit/build-test/old-baks; project review 2027-01-02): moved, never deleted.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { find, isBak, moveFile, run } from "../../dm-kit/build-test/old-baks/baks.mjs";

function kit() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "baks-")), dm = path.join(dir, "Malus DM"), to = path.join(dir, "backups");
  for (const d of ["panel", "voice/foundry-module/malus-narrator", ".git", "node_modules/x", "elsewhere"]) mkdirSync(path.join(dm, d), { recursive: true });
  const put = (rel, text = rel) => writeFileSync(path.join(dm, rel), text);
  put("CLAUDE.md", "the guide");
  put("CLAUDE.md.pre-fight.bak", "an old guide");
  put("CLAUDE.md.bak-2026-11-16");
  put("panel/bridge.py.pre-vn.bak");
  put("panel/bridge.py");
  put("panel/bakery.md");
  put("voice/foundry-module/malus-narrator/panel.js.pre-video.bak");
  put(".git/x.bak");
  put("node_modules/x/y.bak");
  put("elsewhere/z.bak");
  try { symlinkSync(path.join(dm, "elsewhere"), path.join(dm, "link"), "junction"); } catch { /* no links here: nothing to skip */ }
  return { dm, to };
}
const OLD = ["CLAUDE.md.bak-2026-11-16", "CLAUDE.md.pre-fight.bak", "elsewhere/z.bak", "panel/bridge.py.pre-vn.bak",
  "voice/foundry-module/malus-narrator/panel.js.pre-video.bak"].map((p) => path.normalize(p));

test("what counts as an old copy", () => {
  for (const n of ["CLAUDE.md.pre-fight.bak", "CLAUDE.md.bak-2026-11-16", "x.BAK", "scene-maker.js.orig.bak"]) assert.ok(isBak(n), n);
  for (const n of ["CLAUDE.md", "bakery.md", "x.bak.md", "backup.json", "notes.bak2"]) assert.ok(!isBak(n), n);
});

test("the old copies are found, never in .git, node_modules or through a link", () => {
  const { dm } = kit();
  assert.deepEqual(find(dm), OLD);
});

test("without --move nothing changes", () => {
  const { dm, to } = kit();
  const r = run({ "dm-kit": dm }, to, { day: "2027-01-02" });
  assert.equal(r.moved.length, 5);
  assert.ok(!existsSync(to));
  assert.deepEqual(find(dm), OLD);
});

test("moved: each at the same path under the day's folder, its words the same, the kit's own files untouched, a list kept", () => {
  const { dm, to } = kit();
  const r = run({ "dm-kit": dm, "rules-clerk": path.join(dm, "no-such-folder") }, to, { move: true, day: "2027-01-02" });
  assert.equal(r.moved.length, 5);
  assert.deepEqual(find(dm), []);
  const dest = path.join(to, "2027-01-02", "dm-kit");
  assert.equal(readFileSync(path.join(dest, "CLAUDE.md.pre-fight.bak"), "utf8"), "an old guide");
  assert.ok(existsSync(path.join(dest, "voice", "foundry-module", "malus-narrator", "panel.js.pre-video.bak")));
  assert.equal(readFileSync(path.join(dm, "CLAUDE.md"), "utf8"), "the guide");
  assert.ok(existsSync(path.join(dm, "panel", "bridge.py")) && existsSync(path.join(dm, "panel", "bakery.md")));
  assert.ok(existsSync(path.join(dm, ".git", "x.bak")) && existsSync(path.join(dm, "node_modules", "x", "y.bak")));
  assert.equal(readFileSync(path.join(to, "2027-01-02", "moved.txt"), "utf8").trim().split("\n").length, 5);
  assert.deepEqual(run({ "dm-kit": dm }, to, { move: true, day: "2027-01-02" }).moved, [], "a second run finds none");
});

test("nothing is written over: a file already at its new place stays, and so does the one in the kit", () => {
  const { dm, to } = kit();
  const there = path.join(to, "2027-01-02", "dm-kit", "CLAUDE.md.pre-fight.bak");
  mkdirSync(path.dirname(there), { recursive: true });
  writeFileSync(there, "an earlier move");
  const r = run({ "dm-kit": dm }, to, { move: true, day: "2027-01-02" });
  assert.deepEqual(r.skipped, [path.join("dm-kit", "CLAUDE.md.pre-fight.bak")]);
  assert.equal(readFileSync(there, "utf8"), "an earlier move");
  assert.equal(readFileSync(path.join(dm, "CLAUDE.md.pre-fight.bak"), "utf8"), "an old guide");
  assert.equal(moveFile(path.join(dm, "CLAUDE.md.pre-fight.bak"), there), "there already");
});
