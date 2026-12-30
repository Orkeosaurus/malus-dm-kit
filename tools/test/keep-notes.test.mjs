// Tests for the copy of the players' taste notes (dm-kit/build-test/player-notes/keep-notes.mjs), small fixes build,
// 2026-12-28 (review item 26). The notes left git, so the PC step that takes that commit in sets them aside first and
// puts them back after. Run anywhere with Node 20+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { isNote, listNotes, aside, back, newest } from "../../dm-kit/build-test/player-notes/keep-notes.mjs";

function folders(t) {
  const dir = mkdtempSync(path.join(tmpdir(), "keep-notes-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const players = path.join(dir, "players"), store = path.join(dir, "store");
  const put = (rel, body) => { mkdirSync(path.dirname(path.join(players, rel)), { recursive: true }); writeFileSync(path.join(players, rel), body); };
  put("README.md", "readme"); put("_template.md", "shape"); put("practice/README.md", "readme");
  put("ana.md", "ana's"); put("spotlight-campaign.json", "{}"); put("practice/bo.md", "bo's"); put("practice/spotlight-tutorial.json", "{}");
  return { players, store, put };
}

test("a note is a player's file or a spotlight sheet, never the folder's README or template", () => {
  for (const f of ["ana.md", "practice/bo.md", "spotlight-campaign.json", "practice/spotlight-tutorial.json"]) assert.ok(isNote(f), f);
  for (const f of ["README.md", "_template.md", "practice/README.md", "ana.md.tmp", "other/ana.md", "notes.txt"]) assert.ok(!isNote(f), f);
  assert.ok(isNote("practice\\bo.md"), "a Windows path");
});

test("aside copies every note and nothing else, and changes nothing in the folder", (t) => {
  const f = folders(t);
  const out = aside(f.players, f.store, "2026-12-30_120000");
  assert.deepEqual(out.files, ["ana.md", "practice/bo.md", "practice/spotlight-tutorial.json", "spotlight-campaign.json"]);
  assert.equal(readFileSync(path.join(out.dir, "practice/bo.md"), "utf8"), "bo's");
  assert.ok(!existsSync(path.join(out.dir, "README.md")));
  assert.deepEqual(listNotes(f.players), out.files);
  assert.throws(() => aside(f.players, f.store, "2026-12-30_120000"), /already/);
});

test("back puts the missing notes back from the newest copy and never writes over one that is there", (t) => {
  const f = folders(t);
  aside(f.players, f.store, "2026-12-29_090000");
  f.put("ana.md", "ana's, newer");
  aside(f.players, f.store, "2026-12-30_120000");
  assert.equal(path.basename(newest(f.store)), "2026-12-30_120000");
  rmSync(path.join(f.players, "ana.md")); rmSync(path.join(f.players, "practice/bo.md"));
  f.put("spotlight-campaign.json", "{\"changed\": 1}");
  const out = back(f.players, f.store);
  assert.deepEqual(out.put, ["ana.md", "practice/bo.md"]);
  assert.deepEqual(out.kept, ["practice/spotlight-tutorial.json", "spotlight-campaign.json"]);
  assert.equal(readFileSync(path.join(f.players, "ana.md"), "utf8"), "ana's, newer");
  assert.equal(readFileSync(path.join(f.players, "spotlight-campaign.json"), "utf8"), "{\"changed\": 1}");
});

test("with no copy, back says so and touches nothing; with no notes, aside makes no folder", (t) => {
  const f = folders(t);
  assert.throws(() => back(f.players, f.store), /no copy/);
  const empty = path.join(f.store, "..", "none");
  mkdirSync(empty);
  assert.deepEqual(aside(empty, f.store, "2026-12-30_120000"), { dir: null, files: [] });
  assert.equal(newest(f.store), null);
});
