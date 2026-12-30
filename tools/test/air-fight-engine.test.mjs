// Tests for an airship or a War Balloon in a fight, the pure rules (airship journeys #148, Build 2; brief
// project-files/briefs/airship-journeys.md): malus-narrator/air-fight-engine.js. In Foundry: air-fight.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as F from "../../dm-kit/voice/foundry-module/malus-narrator/air-fight-engine.js";
import { journeyOf } from "../../dm-kit/voice/foundry-module/malus-narrator/sky-engine.js";

test("airships and the War Balloon fight by these pages; a gyrocopter keeps its own rule", () => {
  assert.equal(F.fightsBy(journeyOf({ names: "Airship (Medium)" })), true);
  assert.equal(F.fightsBy(journeyOf({ names: "Airship (Large)" })), true);
  assert.equal(F.fightsBy(journeyOf({ names: "War Balloon" })), true);
  assert.equal(F.fightsBy(journeyOf({ names: "Gyrocopter" })), false);
  assert.equal(F.fightsBy(null), false);
});

test("the attack's dice reversed", () => {
  assert.deepEqual([37, 5, 50, 100, 1, 99, 10].map(F.reversed), [73, 50, 5, 100, 10, 99, 1]);
});

test("a hit lands on the column for where it came from: front, side and rear", () => {
  // reversed 05 -> 50: the first row; 15 -> 51: the Deck; 16 -> 61: the third row; 17 -> 71: the last
  assert.deepEqual([5, 15, 16, 17].map((roll) => F.hitAt({ roll, said: "front" }).part), ["hull", "deck", "engine", "balloon"]);
  assert.deepEqual([5, 15, 16, 17].map((roll) => F.hitAt({ roll, said: "side" }).part), ["balloon", "deck", "engine", "hull"]);
  assert.deepEqual([5, 15, 16, 17].map((roll) => F.hitAt({ roll, said: "rear" }).part), ["engine", "deck", "hull", "balloon"]);
  assert.deepEqual(F.hitAt({ roll: 37 }), { part: "hull", from: "side", d100: 73 });   // nobody said, the map shows nothing: the side
  assert.equal(F.hitAt({ roll: 5, said: "front", seen: "rear" }).from, "front");          // the DM's word before the map
  assert.equal(F.hitAt({ roll: 5, seen: "rear" }).from, "rear");
});

test("the DM's word for where it came from", () => {
  assert.equal(F.fromWord("from the front"), "front");
  assert.equal(F.fromWord("from ahead"), "front");
  assert.equal(F.fromWord("from the side"), "side");
  assert.equal(F.fromWord("from below"), "side");
  assert.equal(F.fromWord("from behind"), "rear");
  assert.equal(F.fromWord("from the stern"), "rear");
  assert.equal(F.fromWord("moving"), null);
  assert.equal(F.fromWord("called shot at the wheels"), null);
});

test("what the map shows: her heading is the last leg she moved; within 45 degrees of it is the front", () => {
  const path = [{ x: 0, y: 0 }, { x: 100, y: 0 }], craft = { x: 100, y: 0 };   // she moved east
  assert.equal(F.cameFrom({ path, craft, attacker: { x: 500, y: 0 } }), "front");
  assert.equal(F.cameFrom({ path, craft, attacker: { x: 500, y: 300 } }), "front");
  assert.equal(F.cameFrom({ path, craft, attacker: { x: 100, y: 400 } }), "side");
  assert.equal(F.cameFrom({ path, craft, attacker: { x: -300, y: -100 } }), "rear");
  assert.equal(F.cameFrom({ path: [{ x: 0, y: 0 }], craft, attacker: { x: 500, y: 0 } }), null);   // she has not moved: no heading
  assert.equal(F.cameFrom({ path: [{ x: 0, y: 0 }, { x: 0, y: 0 }], craft, attacker: { x: 5, y: 0 } }), null);
  assert.equal(F.cameFrom({ path, craft, attacker: craft }), null);
});

test("a flaming hit on the hull with coal aboard starts a fire as strong as the Wounds it cost her", () => {
  assert.equal(F.kindles({ part: "hull", flaming: true, coal: 90, lost: 6 }), 6);
  assert.equal(F.kindles({ part: "hull", flaming: true, coal: 0, lost: 6 }), 0);
  assert.equal(F.kindles({ part: "hull", flaming: false, coal: 90, lost: 6 }), 0);
  assert.equal(F.kindles({ part: "deck", flaming: true, coal: 90, lost: 6 }), 0);
  assert.equal(F.kindles({ part: "hull", flaming: true, coal: 90, lost: 0 }), 0);
});

test("a Round's end: every fire takes its Ablaze off her Wounds, the hull's fire alone eats coal", () => {
  assert.deepEqual(F.burns({ hull: 5, deck: 2, balloon: 1 }), { wounds: 8, coal: 5 });
  assert.deepEqual(F.burns({ deck: 3 }), { wounds: 3, coal: 0 });
  assert.deepEqual(F.burns({}), { wounds: 0, coal: 0 });
});

test("the Fire Intensity table for a hull fire", () => {
  const fires = { hull: 6, deck: 0, balloon: 0 };
  assert.deepEqual(F.intensity(fires, "hull", 1, 4), { fires: { hull: 2, deck: 0, balloon: 0 }, what: "dies", n: 1 });
  assert.equal(F.intensity(fires, "hull", 1, 9).fires.hull, 0);
  for (const d of [2, 3, 4]) assert.deepEqual(F.intensity(fires, "hull", d, 0), { fires, what: "steady", n: d });
  for (const d of [5, 8]) assert.deepEqual(F.intensity(fires, "hull", d, 3), { fires: { hull: 9, deck: 0, balloon: 0 }, what: "grows", n: d });
  for (const d of [9, 10]) assert.deepEqual(F.intensity(fires, "hull", d, 7), { fires: { hull: 6, deck: 7, balloon: 0 }, what: "spreads", n: d, to: "deck" });
  assert.deepEqual([1, 2, 4, 5, 8, 9, 10].map((d) => F.needsMore("hull", d)), [true, false, false, true, true, true, true]);
});

test("a deck or balloon fire rolls at -1; a deck fire that spreads adds one Ablaze to the hull", () => {
  const fires = { hull: 0, deck: 4, balloon: 3 };
  assert.equal(F.intensity(fires, "deck", 2, 3).what, "dies");                  // 2 - 1 = 1
  assert.equal(F.intensity(fires, "deck", 5, 0).what, "steady");                // 5 - 1 = 4
  assert.equal(F.intensity(fires, "deck", 9, 2).what, "grows");                 // 9 - 1 = 8
  assert.deepEqual(F.intensity(fires, "deck", 10, 0), { fires: { hull: 1, deck: 4, balloon: 3 }, what: "spreads", n: 9, to: "hull" });
  assert.deepEqual(F.intensity(fires, "balloon", 10, 6), { fires: { hull: 0, deck: 10, balloon: 3 }, what: "spreads", n: 9, to: "deck" });
  assert.equal(F.needsMore("deck", 10), false);   // one Ablaze to the hull: no die
  assert.equal(F.needsMore("balloon", 10), true);
  assert.equal(F.needsMore("deck", 2), true);
  assert.deepEqual(F.FIRE_PARTS, ["hull", "deck", "balloon"]);   // none at the engine
});

test("firefighting: the blaze beaten down, the cloths' three uses each, which fire is meant", () => {
  assert.deepEqual(F.quench({ hull: 9, deck: 2 }, "hull", 12), { hull: 0, deck: 2, balloon: 0 });
  assert.deepEqual(F.quench({ hull: 9 }, "hull", 4), { hull: 5, deck: 0, balloon: 0 });
  assert.equal(F.clothsLeft({ cloths: 2, used: 0 }), 6);
  assert.equal(F.clothsLeft({ cloths: 2, used: 5 }), 1);
  assert.equal(F.clothsLeft({ cloths: 2, used: 7 }), 0);
  assert.equal(F.fireMeant({ hull: 3 }, ""), "hull");
  assert.equal(F.fireMeant({ hull: 3, deck: 1 }, ""), null);
  assert.equal(F.fireMeant({ hull: 3, deck: 1 }, ", deck"), "deck");
  assert.equal(F.fireMeant({}, ""), null);
});

test("a Blast on the deck: the Dodge by the Blast's size", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 8].map(F.dodgeFor), ["average", "average", "challenging", "challenging", "difficult", "difficult"]);
});

test("a test line's reason aboard her: the canister, the cloth, the rigging, an evasive manoeuvre", () => {
  assert.deepEqual(F.workOn("the canister"), { op: "canister", what: "" });
  assert.deepEqual(F.workOn("the canister, deck"), { op: "canister", what: "deck" });
  assert.deepEqual(F.workOn("a pressure canister on the Skyhammer's hull"), { op: "canister", what: "on the Skyhammer's hull" });
  assert.deepEqual(F.workOn("the cloth"), { op: "cloth", what: "" });
  assert.deepEqual(F.workOn("the damp cloth, balloon"), { op: "cloth", what: "balloon" });
  assert.deepEqual(F.workOn("climbing the rigging"), { op: "rigging", what: "" });
  assert.deepEqual(F.workOn("evasive"), { op: "evasive", what: "" });
  assert.deepEqual(F.workOn("an evasive manoeuvre, Skyhammer"), { op: "evasive", what: "Skyhammer" });
  for (const no of ["wiping the blade with a cloth", "mending the Skyhammer, engine", "good lantern light", "", "he is evasive"]) assert.equal(F.workOn(no), null);
});

test("the DM's lines name the craft and the Tests, never a place or a person", () => {
  assert.match(F.S.at("Skyhammer", { part: "hull", from: "front", d100: 50 }), /^It strikes Skyhammer's hull \(the dice reversed, 50, from the front\)\.$/);
  assert.match(F.S.crit.hull("Skyhammer", 2, true), /Skyhammer's Hull \(2 now\): her cargo spills, 2 Enc a Round, counted by code/);
  assert.match(F.S.crit.balloon("Skyhammer", 4, true), /Skyhammer's Balloon \(4 now\): she can hold no height and sinks to the ground/);
  assert.match(F.S.kindled("Skyhammer", 6, "a flaming bolt"), /^A flaming bolt sets the coal in Skyhammer's hull alight: 6 Ablaze\./);
  assert.match(F.S.fireRoll("deck", 10, F.intensity({ deck: 4 }, "deck", 10, 0), 0), /Fire Intensity, deck \(10 - 1 = 9\): it holds at 4 Ablaze and spreads to the hull, one Ablaze more there: 1 Ablaze on the hull now\./);
  assert.match(F.S.fireRoll("hull", 1, F.intensity({ hull: 4 }, "hull", 1, 9), 9), /it dies down by 9: out\./);
  assert.match(F.S.crashPC("Gundrik", "Gundrik Gimlisnev"), /Their player chooses, never you: the fall \("> Damage: Gundrik Gimlisnev, fall of 20 yards"\), or a Fate point/);
});
