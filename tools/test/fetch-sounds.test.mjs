// Tests for tools/fetch-sounds.mjs (background sounds #174, Build 1): what is to do for each file, and the level that
// puts a file in the loudness band. The download itself is the PC step's.   node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const F = await import(pathToFileURL(path.join(ROOT, "tools/fetch-sounds.mjs")).href);
const DATA = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/sound-beds.json"), "utf8"));

test("each file's state: there by hand, to fetch, right, another file, not picked", () => {
  const data = { files: { "a/have.ogg": { have: "2026-11-14" }, "a/gone.ogg": { have: "2026-11-14" }, "b/new.ogg": { url: "https://x/y.ogg", sha256: "aa" },
    "b/right.ogg": { url: "https://x/z.ogg", sha256: "bb" }, "b/other.ogg": { url: "https://x/w.ogg", sha256: "cc" }, "c/later.ogg": { wanted: "a bell" } } };
  const on = { "a/have.ogg": "11", "b/right.ogg": "bb", "b/other.ogg": "dd" };
  const r = Object.fromEntries(F.rows(data, (f) => on[f] ?? null).map((x) => [x.file, x]));
  assert.deepEqual([r["a/have.ogg"].ok, r["a/gone.ogg"].ok, r["b/new.ogg"].fetch, r["b/right.ogg"].ok, r["b/other.ogg"].ok, r["c/later.ogg"].ok], [true, false, true, true, false, false]);
  assert.match(r["b/other.ogg"].state, /another file/);
  assert.equal(r["c/later.ogg"].state, "not picked yet");
});

test("the level that puts a file in the band, and what a level makes of a file", () => {
  assert.equal(F.levelFor(-20), 0.32);                      // -30 wanted: 10 dB down
  assert.equal(F.levelFor(-30), 1);
  assert.equal(F.levelFor(-40), 1);                         // too quiet a file: full level, never louder than it is
  assert.equal(F.playedDb(-20, 0.5), -26);
  const p = F.playedDb(-18, F.levelFor(-18));
  assert.ok(p >= F.BAND[0] && p <= F.BAND[1]);
});

test("every file a layer, a small sound or a named sound uses has a level to measure it by", () => {
  const levels = F.levelsOf(DATA);
  for (const f of Object.keys(DATA.files)) assert.ok(levels[f] > 0, f);
});
