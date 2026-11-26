// Tests for malus-narrator/papers-view.js: what each window decides about a paper (issue #28 Build 1).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { toTell, whereLine, coverText, receiveText, first } = await import(
  pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/papers-view.js")).href);

const PARTY = ["Miri Starling", "Gundrik Gimlisnev", "Lambert Georgroch"];

test("a reader is told once for each time the paper goes up to them; an old file's names are not", () => {
  const readers = [{ pc: "Miri", t: 10 }, { pc: "Lambert", t: 12 }, { pc: "Gundrik", t: 0 }];
  assert.deepEqual(toTell(readers, {}).map((r) => r.pc), ["Miri", "Lambert"]);
  assert.deepEqual(toTell(readers, { Miri: 10 }).map((r) => r.pc), ["Lambert"]);
  assert.deepEqual(toTell(readers, { Miri: 10, Lambert: 12 }), []);
  assert.deepEqual(toTell([{ pc: "Miri", t: 20 }], { Miri: 10 }).map((r) => r.pc), ["Miri"], "handed again");
});

test("where the paper is, for each viewer", () => {
  assert.equal(whereLine({ holder: "Miri", held: true }, "Miri Starling"), "In your hands");
  assert.equal(whereLine({ holder: "Miri", held: true }, "Lambert"), "In Miri's hands");
  assert.equal(whereLine({ holder: "Miri", held: true }, null), "In Miri's hands");
  assert.equal(whereLine({ holder: null, held: true, gone: "burned in the grate" }, "Miri"),
    "No longer in the party's hands: burned in the grate");
  assert.equal(whereLine({ holder: null, held: false, gone: null }, "Miri"), null, "a bill on a wall says nothing");
});

test("the Gamemaster window covers another PC's paper", () => {
  const base = { gm: true, claude: false, gmPC: "Gundrik Gimlisnev", party: PARTY };
  assert.equal(coverText({ ...base, readers: ["Miri"] }), "For Miri only.");
  assert.equal(coverText({ ...base, readers: ["Miri", "Lambert"] }), "For Miri and Lambert only.");
  assert.equal(coverText({ ...base, readers: ["Miri", "Gundrik"] }), null, "the PC played here read it");
  assert.equal(coverText({ ...base, gmPC: null, readers: ["Miri", "Gundrik", "Lambert"] }), null, "the whole party read it");
  assert.equal(coverText({ ...base, readers: ["Miri"], all: true }), null, "a recap");
  assert.equal(coverText({ ...base, readers: ["Miri"], claude: true }), null, "the hidden Claude login");
  assert.equal(coverText({ ...base, gm: false, readers: ["Miri"] }), null, "a player login has its own ownership");
  assert.equal(coverText({ ...base, readers: ["Miri"], notPaper: true }), null);
});

test("the private line and first names", () => {
  assert.equal(receiveText("handed by the DM", "A letter"), "You receive: A letter");
  assert.equal(receiveText("shown by the DM", "A letter"), "You are shown: A letter");
  assert.equal(first("Miri Starling (Tutorial)"), "Miri");
});
