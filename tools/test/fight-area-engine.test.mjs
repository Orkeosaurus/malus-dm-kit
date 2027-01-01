// Creatures and guns that hit more than one, the pure parts (fight-area-engine.js, issue #178 Build 2).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/fight-area-engine.js";

const trait = (name) => ({ type: "trait", name });
// a map of 50 px a yard, a square of 2 yards (100 px)
const tok = (id, col, row, o = {}) => ({ id, name: o.name ?? id, x: col * 100, y: row * 100, w: o.w ?? 1, h: o.h ?? o.w ?? 1, size: 100, elevation: 0, ...o });

test("which trait it is, and what the DM's words ask for", () => {
  assert.equal(E.traitKind(trait("Breath (Fire)")), "breath");
  assert.equal(E.traitKind(trait("Vomit")), "vomit");
  assert.equal(E.traitKind(trait("Ghostly Howl")), "howl");
  assert.equal(E.traitKind(trait("Corrosive Blood")), "blood");
  assert.equal(E.traitKind(trait("Bite")), null);
  assert.equal(E.traitKind({ type: "weapon", name: "Breath" }), null);
  for (const [w, k] of [["Breath", "breath"], ["breathes fire", "breath"], ["ghostly howl", "howl"], ["Vomit", "vomit"], ["whirlwind", "whirlwind"], ["Whirlwind of Death", "whirlwind"], ["Sword", null], [null, null]]) assert.equal(E.askedKind(w), k, w);
});

test("the sorts of Breath the DM may name on a > Do: line (do_lines.py) are the ones code knows", () => {
  const py = readFileSync(new URL("../../dm-kit/panel/do_lines.py", import.meta.url), "utf8"), list = py.match(/def _breath[\s\S]*?kind not in \(([^)]*)\)/)[1];
  assert.deepEqual([...list.matchAll(/"(\w+)"/g)].map((m) => m[1]).sort(), [...E.TYPE_NAMES].sort());
});

test("Bite, Tail and Tongue cost 1 Advantage; Tentacles, Horns and Weapon do not", () => {
  for (const n of ["Bite", "Tail Attack", "Tongue Attack (6)"]) assert.ok(E.isPaidBlow(trait(n)), n);
  for (const n of ["Tentacles", "Horns (Feature)", "Weapon", "Biting Cold"]) assert.ok(!E.isPaidBlow(trait(n)), n);
  assert.ok(!E.isPaidBlow({ type: "weapon", name: "Bite" }));
});

test("what each costs", () => {
  assert.deepEqual(E.priceOf("breath", 5), { need: 2, spend: 2 });
  assert.deepEqual(E.priceOf("vomit", 3), { need: 3, spend: 3 });
  assert.deepEqual(E.priceOf("howl", 5), { need: 2, spend: 5 });
  assert.deepEqual(E.priceOf("howl", 0), { need: 2, spend: 2 });
  assert.deepEqual(E.priceOf("bite", 1), { need: 1, spend: 1 });
  assert.match(E.shortWords({ who: "The Dragon", what: "Breath", need: 2, have: 1 }), /The Dragon has 1 Advantage and Breath takes 2\./);
  assert.match(E.shortWords({ who: "The Banshee", what: "Ghostly Howl", need: 2, have: 0 }), /takes all it has, 2 at the least\./);
});

test("a Breath's type: the sheet, then the brackets, then the DM's line, else it is asked for", () => {
  assert.deepEqual(E.breathType({ flag: "fire", name: "Breath", said: "cold" }), { type: "fire" });
  assert.deepEqual(E.breathType({ flag: "none", name: "Breath (Cold)" }), { type: "cold" });
  assert.deepEqual(E.breathType({ flag: "various", name: "Breath (Various)", said: "Breath, a gout of flame" }), { type: "fire" });
  assert.deepEqual(E.breathType({ flag: null, name: "Breath", said: "poison" }), { type: "poison" });
  assert.deepEqual(E.breathType({ flag: "warpfire", name: "Breath (Warpfire)" }), { own: true });
  assert.deepEqual(E.breathType({ flag: "fire", name: "Breath (Brimstone Fire)" }), { own: true });
  assert.deepEqual(E.breathType({ flag: "none", name: "Breath" }), { ask: true });
  assert.match(E.askType("The Dragon", "> Attack: Dragon on Lambert, Breath"), /Breath, fire" \(fire, cold, corrosion, electricity, poison, smoke\)/);
});

test("what a type does", () => {
  assert.deepEqual(E.typeEffect("cold", 4), { cond: "stunned", n: 1 });
  assert.deepEqual(E.typeEffect("cold", 11), { cond: "stunned", n: 2 });
  assert.deepEqual(E.typeEffect("fire", 0), { cond: "ablaze", n: 1 });
  assert.deepEqual(E.typeEffect("corrosion", 3), { gear: true });
  assert.equal(E.typeEffect("smoke", 9), null);
  assert.deepEqual(["fire", "electricity", "poison", "cold", "corrosion", "smoke"].filter(E.pastArmour), ["fire", "electricity", "poison"]);
});

test("a Breath takes in everyone around its target and on the way to it, never the creature", () => {
  const from = tok("dragon", 0, 0, { w: 2 }), target = tok("a", 8, 0);
  const tokens = [from, target, tok("way", 4, 0), tok("beside", 8, 1), tok("far", 8, 5), tok("behind", 9, 0), tok("off", 4, 3), tok("ghost", 8, 1, { hidden: true, name: "Ghost" })];
  const breath = E.spewed({ from, target, r: 4, between: true, tokens });
  assert.deepEqual(breath.hit.toSorted(), ["a", "behind", "beside", "way"]);
  assert.equal(breath.hit[0], "a");
  assert.deepEqual(breath.hidden, ["Ghost"]);
  assert.deepEqual(E.spewed({ from, target, r: 4, tokens }).hit.toSorted(), ["a", "behind", "beside"]);
  const walled = E.spewed({ from, target, r: 4, tokens, blocked: (a, b) => b.x > 900 });
  assert.deepEqual(walled.sheltered, ["behind"]);
});

test("reach: Breath by Toughness and Strength, Vomit by Toughness, a Howl by Initiative", () => {
  assert.deepEqual(E.reachOf("breath", { sb: 6, tb: 7 }), { range: 27, r: 6 });
  assert.deepEqual(E.reachOf("vomit", { tb: 5 }), { range: 5, r: 2 });
  assert.deepEqual(E.reachOf("howl", { i: 30 }), { range: 0, r: 30 });
  // a big creature's reach is from the side of it that faces them
  assert.equal(E.nearestYards(tok("d", 0, 0, { w: 3 }), tok("a", 4, 2), 50), 4);
});

test("Spread: none more at Point Blank, else up to its rating, none farther than that from another", () => {
  const first = tok("a", 10, 0), tokens = [tok("b", 11, 0), tok("c", 9, 0), tok("d", 12, 0), tok("e", 10, 1), first];
  const next = (rating, band) => E.nextTargets({ first, tokens, rating, band, pxPerYard: 50 });
  assert.deepEqual(next(3, "pb"), []);
  assert.deepEqual(next(3, "short"), ["b", "e"]);              // c is 4 yards from b: too far apart
  assert.deepEqual(next(1, "long"), []);                       // nobody within a yard
  assert.deepEqual(next(5, "extreme"), ["b", "c", "e"]);        // d is 6 yards from c
  assert.deepEqual(next(0, "short"), []);
  assert.equal(E.spreadRating({ properties: { qualities: { spread: { value: "3" } } } }), 3);
  assert.equal(E.spreadRating({ system: { properties: { qualities: {} } } }), 0);
});

test("the band by the item's own, with no gap between two of them", () => {
  const bands = { pb: { range: [0, 2] }, short: { range: [3, 10] }, normal: { range: [11, 20] }, long: { range: [21, 40] }, extreme: { range: [41, 60] } };
  assert.deepEqual([1, 2.4, 3, 20.5, 60, 61].map((y) => E.bandOf(bands, y)), ["pb", "short", "short", "long", "extreme", null]);
});

test("a Tongue's reach is in its name", () => {
  assert.equal(E.tongueRange("Tongue Attack (12)"), 12);
  assert.equal(E.tongueRange("Tongue Attack (Range)"), null);
});

test("the words", () => {
  assert.equal(E.spewHead({ kind: "breath", type: "fire", attacker: "Dragon", target: "Lambert", name: "Breath (Fire)", spent: 2 }), "Dragon breathed fire at Lambert (Breath (Fire), for 2 Advantage)");
  assert.equal(E.spewHead({ kind: "vomit", attacker: "Troll", target: "Lambert", name: "Vomit", spent: 3 }), "Troll vomited at Lambert (Vomit, for 3 Advantage)");
  assert.equal(E.besides({ spared: ["Wyrm"], type: "fire", hidden: ["Spy"] }), "Untouched, for they breathe fire themselves: Wyrm. Hidden in it, no player was told, left to you: Spy.");
});
