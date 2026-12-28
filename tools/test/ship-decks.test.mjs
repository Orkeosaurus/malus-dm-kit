// The ships' decks (brief project-files/briefs/sailing.md, "A deck for every ship", 2026-12-28): tools/marks/ship_decks.py makes a ready map
// of a drawing by what tools/marks/ship-decks.json says of it. The catalogue holds what it writes, no mark is wrong, and every ship the
// module draws has a deck of hers or one of the four free ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { entryFor, layout, lintMarks, pictureScene } from "../marks/try-marks.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), MOD = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const CAT = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/map-catalogue.json"), "utf8")).maps, SPEC = JSON.parse(readFileSync(path.join(ROOT, "tools/marks/ship-decks.json"), "utf8"));
const E = await import(path.join(MOD, "sail-engine.js")), Ship = await import(path.join(MOD, "ship-token.js"));
const decks = CAT.filter((m) => m.id.startsWith("deck-"));

test("the catalogue has every deck as the tool writes it from ship-decks.json", () => {
  const r = spawnSync("python3", ["-c", "import json,sys; sys.path.insert(0,'tools/marks'); import ship_decks as D; print(json.dumps([D.entry(k,s) for k,s in D.read().items() if s.get('cut')], ensure_ascii=False))"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(decks, JSON.parse(r.stdout), "run: python3 tools/marks/ship_decks.py write");
  assert.deepEqual(decks.map((d) => d.id), Object.keys(SPEC).map((k) => `deck-${k}`), "each was drawn");
});

test("no mark of a deck is wrong, and she can be boarded over either side and entered below", () => {
  for (const d of decks) {
    const e = entryFor(d.id);
    assert.deepEqual(lintMarks(pictureScene(e), e).problems, [], d.id);
    assert.ok(["over the port side", "over the starboard side"].every((n) => e.ways_in.some((w) => w.name === n)), d.id);
    const own = SPEC[d.id.slice(5)];
    if ((own.of ? SPEC[own.of] : own).low) assert.ok(e.ways_in.some((w) => w.name === "down below"), d.id);
  }
});

test("every ship drawn from above has a deck in the catalogue, as long as she is", () => {
  const FREE = { Longship: "ship-longship", Greatship: "ship-galleon", Wargalley: "ship-galley", "Arabyan Xebec": "ship-tartane" };
  for (const s of Ship.SHIPS) {
    const id = E.deckOf(s.sheet), e = CAT.find((m) => m.id === id);
    assert.ok(e, `${s.sheet}: ${id} is no map`);
    assert.equal(id, FREE[s.sheet] ?? `deck-${path.basename(s.pic.img, ".webp")}`, s.sheet);
    if (!FREE[s.sheet]) assert.equal(SPEC[id.slice(5)].yards, s.yards, s.sheet);
  }
});
