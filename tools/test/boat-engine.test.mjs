// Tests for river boats, the pure half (driven vehicles #131, Build 3): malus-narrator/boat-engine.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/boat-engine.js";
import * as V from "../../dm-kit/voice/foundry-module/malus-narrator/vehicle-drive.js";

const S = 100;
const box = (x, y, w, h) => ({ x: x * S, y: y * S, w: w * S, h: h * S });
const [coracle, row, skiff, barge, large, patrol] = E.BOATS;

test("the six boats by name, on a sheet and in a shop", () => {
  assert.deepEqual(E.BOATS.map((b) => b.name), ["Coracle", "Row Boat", "Fishing Skiff", "Typical Barge", "Large Barge", "Patrol Boat"]);
  for (const [name, is] of [["Rowboat", row], ["Anna's Row Boat", row], ["Rowboat 2", row], ["Skiff", skiff], ["Barge", barge], ["Large Barge", large], ["River Patrol Boat", patrol], ["Coracle", coracle]]) assert.equal(E.boatOf(name), is, name);
  for (const name of ["Steam Barge", "Longship", "Gunboat", "Bargeman", "Arrowboat", "Light Wagon", ""]) assert.equal(E.boatOf(name), null, name);
  assert.equal(E.boatNamed("a rowing boat"), row);
  assert.equal(E.boatNamed("Fishing Skiffs"), skiff);
  assert.equal(E.boatNamed("toy rowboat"), null, "a shop's by its whole name");
});

test("the river book's numbers go on the sheet, the patrol boat's too", () => {
  // Death on the Reik Companion p. 33: price, Carries, Move, T, Wounds
  const facts = (b) => [b.gc, b.carries, (b.sail ?? b.oars).move, b.t, b.wounds];
  assert.deepEqual([row, skiff, barge, large, patrol].map(facts), [[6, 60, 4, 35, 10], [45, 120, 6, 40, 20], [225, 300, 8, 45, 60], [445, 500, 6, 45, 90], [655, 80, 9, 60, 120]]);
  assert.equal(patrol.ap, 1);
  assert.deepEqual(facts(coracle), [2, 5, 3, 25, 10], "Sea of Claws");
  const n = E.numbersOf(barge);
  assert.deepEqual([n.characteristics.t.initial, n.status.wounds.max, n.status.carries.max, n.details.price.gc, n.details.move.sail.value], [45, 60, 300, 225, 8]);
  // the patrol boat's own sheet stores 75, 125 and 390, and its Armoured and Sturdy make them 120, 80 and 655
  assert.deepEqual(E.numbersOf(patrol), { characteristics: { t: { initial: 60, advances: 0, modifier: 0 } }, details: { move: { sail: { value: 9 } } }, status: { wounds: { value: 120 } } });
  assert.deepEqual([row.w, row.l], [2, 5], "ten yards long, a third as wide");
  assert.deepEqual(E.BOATS.filter((b) => b.deck), [barge, large, patrol]);
});

test("water: every square of the boat, a hole in the river is no river", () => {
  const river = E.waterIn([{ name: "the river", poly: [{ x: 0, y: 200 }, { x: 2000, y: 200 }, { x: 2000, y: 800 }, { x: 0, y: 800 }] }, { name: "a cart", poly: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }] }]);
  assert.equal(river.length, 1);
  assert.equal(E.afloat(box(3, 3, 5, 2), river, S), true);
  assert.equal(E.afloat(box(3, 1, 5, 2), river, S), false, "half of her on the bank");
  assert.equal(E.afloat(box(3, 1, 5, 2), [], S), true, "a map with none marked says nothing");
  assert.equal(E.wet(box(3, 3, 1, 1), river, S), true);
  assert.equal(E.wet(box(3, 0, 1, 1), river, S), false);
  // as the ready barge map draws it: round the map and in to the deck and back
  const ring = [[[0, 0], [1000, 0], [1000, 1000], [0, 1000], [0, 500], [300, 500], [300, 700], [700, 700], [700, 300], [300, 300], [300, 500], [0, 500]]];
  assert.equal(E.afloat(box(1, 1, 1, 1), ring, S), true);
  assert.equal(E.afloat(box(4, 4, 1, 1), ring, S), false, "the deck");
});

test("the current: the way a word names, and what it does to a move", () => {
  assert.equal(E.currentOf("south"), "s");
  assert.equal(E.currentOf("North-East"), "ne");
  assert.equal(E.currentOf("to the west"), "w");
  assert.equal(E.currentOf("none"), null);
  const go = (dx, dy, c) => E.currentAlong({ x: 0, y: 0 }, { x: dx, y: dy }, c);
  assert.equal(go(0, 500, "s"), 1.3);
  assert.equal(go(0, -500, "s"), 0.7);
  assert.equal(go(500, 0, "s"), 1, "across it");
  assert.equal(go(500, 500, "se"), 1.3);
  assert.equal(go(0, 500, null), 1, "still water");
});

test("the wind table's fifteen cells", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(E.strengthAt), ["calm", "calm", "light", "light", "bracing", "bracing", "strong", "strong", "very strong", "very strong"]);
  assert.deepEqual([1, 3, 4, 7, 8, 10].map(E.directionAt), ["tail", "tail", "side", "side", "head", "head"]);
  const cells = {}; for (const s of E.STRENGTHS) for (const d of E.SIDES) { const w = E.windAt(s, d); cells[`${s} ${d}`] = [E.sailed(w, true).pct, E.sailed(w, false).pct, w.needs]; }
  assert.deepEqual(cells, {
    "calm tail": [0, 0, null], "calm side": [0, 0, null], "calm head": [0, 0, null],
    "light tail": [5, 5, null], "light side": [0, 0, null], "light head": [-5, -5, null],
    "bracing tail": [10, 10, null], "bracing side": [5, 0, "tack"], "bracing head": [-10, -10, null],
    "strong tail": [20, 20, null], "strong side": [10, 0, "tack"], "strong head": [-20, -20, null],
    "very strong tail": [25, 25, null], "very strong side": [0, 0, "strike"], "very strong head": [-25, 0, "save"],
  });
  assert.equal(E.windAt("calm", "tail").handling, -10);
  assert.equal(E.sailed(E.windAt("calm", "side"), true).drift, true);
  const side = E.windAt("very strong", "side"), head = E.windAt("very strong", "head");
  assert.deepEqual(E.sailed(side, true), { pct: 0, drift: true, torn: false, keels: false, struck: true });
  assert.deepEqual(E.sailed(side, false), { pct: 0, drift: true, torn: true, keels: true, struck: false });
  assert.deepEqual(E.sailed(head, false), { pct: 0, drift: true, torn: true, keels: false, struck: false });
});

test("the wind changes a step on a 1, calm only to light, very strong only to strong", () => {
  assert.equal(E.windShift("bracing", 2, 1), "bracing");
  assert.equal(E.windShift("bracing", 1, 5), "light");
  assert.equal(E.windShift("bracing", 1, 6), "strong");
  assert.equal(E.windShift("calm", 1, 1), "light");
  assert.equal(E.windShift("very strong", 1, 10), "strong");
});

test("the miles of a Stage: her Move, the river, the wind, the day, the water in her", () => {
  assert.equal(E.milesAnHour({ move: 8, river: "down" }), 10.4, "Core: a barge some 30% quicker down the river");
  assert.equal(E.milesAnHour({ move: 8, river: "up" }), 5.6);
  assert.equal(E.milesAnHour({ move: 8, river: "down", pct: 20 }), 12);
  assert.equal(E.milesAnHour({ move: 8, river: "up", pct: -20 }), 4);
  assert.equal(E.milesAnHour({ move: 8, river: "down", drift: true }), 2, "a quarter of her speed");
  assert.equal(E.milesAnHour({ move: 8, river: "up", drift: true }), 0);
  assert.equal(E.milesAnHour({ move: 8, day: 0.75 }), 6);
  assert.equal(E.milesAnHour({ move: 8, turns: 10 }), 7.2);
  assert.equal(E.hoursOf(52, 10.4), 5);
  assert.deepEqual([E.riverOf("downstream"), E.riverOf("up"), E.riverOf("")], ["down", "up", null]);
  assert.equal(E.publicBarge("barge"), true);
  assert.equal(E.publicBarge("a hired barge"), true);
  assert.equal(E.publicBarge("Anna's Barge"), false);
});

test("a day with nobody who can sail", () => {
  assert.equal(E.dayShare({ ok: true, sl: 0 }), 1);
  assert.equal(E.dayShare({ ok: false, sl: -5 }), 0.75);
  assert.equal(E.dayShare({ ok: false, sl: -6 }), 0.5);
  assert.equal(E.dayShare({ ok: false, sl: -1, roll: 44 }), 0.5, "a Fumble is an Astounding Failure (table rule 11-28)");
});

test("a Boat Handling Test: the skill, the wind, the load, how she handles, Lore, the other rowers", () => {
  const rowing = E.handling({ how: "oars", man: 2, load: -1, lore: true, helpers: 3, cap: 2, wind: { strength: "calm", direction: "tail" } });
  assert.deepEqual([rowing.skill, rowing.modifier, rowing.slBonus], ["Row", 20, 2], "two helpers at most count here; the wind is for sails");
  const sailing = E.handling({ how: "sail", wind: { strength: "calm", direction: "tail" }, state: E.stateOf({ fill: 2 }) });
  assert.deepEqual([sailing.skill, sailing.modifier, sailing.slBonus], ["Sail", -30, 0]);
  assert.equal(E.handling({ how: "sail", state: E.stateOf({ torn: true }) }).modifier, -20);
  assert.equal(E.handling({ how: "sail", state: E.stateOf({ torn: true, rudderless: true }) }).modifier, -30, "the worse of the two");
  assert.equal(E.handling({ how: "sail", trained: false }).characteristic, "Agility", "nobody with Sail");
  assert.equal(E.handling({ how: "oars", trained: false }).skill, "Row", "anyone may row");
});

test("her load: the crew her sheet counts weighs nothing, everyone past it 6", () => {
  const load = (goods, people, spec) => V.loadOf({ goods, people: E.weighing(people, spec), carries: spec.carries });
  assert.deepEqual(load(48, 4, row), { load: 60, carries: 60, room: 0, penalty: 0 });
  assert.equal(load(60, 4, row).penalty, -2);
  assert.equal(load(0, 1, coracle).penalty, 0);
});

test("the pace on a map, and why she stays where she is", () => {
  const st = E.stateOf();
  assert.deepEqual(E.paceOf({ spec: row, how: "oars", state: st }), { walk: 8 });
  assert.deepEqual(E.paceOf({ spec: skiff, how: "sail", state: st }), { walk: 12 });
  assert.deepEqual(E.paceOf({ spec: skiff, how: "oars", state: st, hands: 1 }), {}, "her oars take two");
  assert.deepEqual(E.paceOf({ spec: skiff, how: "oars", state: st, hands: 2 }), { walk: 6 });
  assert.deepEqual(E.paceOf({ spec: barge, how: "sail", state: st }), {}, "a deck map moves nowhere");
  for (const s of [{ aground: true }, { sunk: true }, { oarless: true }]) assert.deepEqual(E.paceOf({ spec: row, how: "oars", state: E.stateOf(s) }), {});
  assert.deepEqual(E.paceOf({ spec: row, how: "oars", state: E.stateOf({ torn: true }) }), { walk: 8 }, "no sail to lose");
  assert.match(E.whyStill({ spec: skiff, how: null, state: st, name: "The skiff" }), /Take the tiller or Take the oars/);
});

test("hazards: what each does, and which a boat can meet", () => {
  assert.deepEqual(E.HAZARDS.debris.hits, [10, 10]);
  assert.deepEqual([E.HAZARDS.rocks.hits, E.HAZARDS.rocks.ground, E.HAZARDS.rocks.holed], [[15], 20, 50]);
  assert.deepEqual([E.HAZARDS.shallows.hits, E.HAZARDS.shallows.ground, E.HAZARDS.shallows.holed], [[5], 40, undefined]);
  assert.deepEqual(E.hazardsFor(row), ["debris", "rocks", "shallows", "oars"]);
  assert.deepEqual(E.hazardsFor(barge), ["debris", "rocks", "shallows", "boom", "rigging", "tiller"]);
  assert.equal(E.hazardOf("a floating log"), "debris");
  assert.equal(E.hazardOf("the sandbank"), "shallows");
  assert.equal(E.hazardOf("a dragon"), null);
  assert.deepEqual([E.happens(20, 20), E.happens(21, 20), E.happens(100, 50), E.happens(1, undefined)], [true, false, false, false]);
  assert.deepEqual([0, 1, 3].map(E.righting), [0, -5, -15]);
});

test("the holed count: a minute at a time, a Round's sum of Ratings in a fight, none aground or patched", () => {
  const st = E.stateOf({ holes: [3, 1] });
  assert.equal(E.shipsBy(st, true), 4);
  assert.equal(E.shipsBy(st, false), 1);
  assert.equal(E.shipsBy(E.stateOf({ holes: [3], aground: true }), true), 0);
  assert.equal(E.shipsBy(E.stateOf({}), true), 0);
  assert.equal(E.turnsIn(E.stateOf({ holes: [3, 1], fill: 8, rate: 4 })), 2, "two Rounds of it");
  assert.equal(E.turnsIn(E.stateOf({ fill: 5 })), 5);
  assert.equal(E.shipsBy(E.stateOf({ heeled: true }), true), 1, "past righting: the next count takes her down, hole or none");
  assert.equal(E.shipsBy(E.stateOf({ heeled: true, sunk: true }), true), 0);
  assert.equal(E.bailed(9, { ok: true, sl: 3 }), 6);
  assert.equal(E.bailed(2, { ok: true, sl: 3 }), 0);
  assert.equal(E.bailed(9, { ok: false, sl: -2 }), 9);
});

test("where a hit lands, by the boat's own column", () => {
  assert.deepEqual([5, 15, 30, 50, 70, 100].map((n) => E.partAt(n, row)), ["crew", "oars", "hull", "hull", "fixtures", "cargo"]);
  assert.deepEqual([5, 15, 30, 50].map((n) => E.partAt(n, barge)), ["crew", "rigging", "hull", "hull"]);
  assert.deepEqual([15, 30, 50].map((n) => E.partAt(n, skiff)), ["rigging", "oars", "hull"]);
  assert.deepEqual(["the mast", "her rudder", "the hold", "timbers"].map(E.partOf), ["rigging", "steering", "cargo", "hull"]);
});

test("a Critical: what fits the vessel, its Ratings read from its own words, what it leaves broken", () => {
  assert.equal(E.fits("Lost Cannon", barge), false);
  assert.equal(E.fits("Ruined Keel", row), false);
  assert.equal(E.fits("Shattered Oars", row), true);
  assert.equal(E.fits("Splintered Mast", barge), true);
  assert.equal(E.ratingIn("<p>The ship suffers <b>Holed (4)</b> and Splinters 2.</p>", "Holed"), 4);
  assert.equal(E.ratingIn("<p>The ship suffers Holed (4) and Splinters 2.</p>", "Splinters"), 2);
  assert.equal(E.ratingIn("nothing of it", "Holed"), 0);
  assert.equal(E.breaks("Ruined Rigging", "rigging"), "torn");
  assert.equal(E.breaks("Torn Ropes", "rigging"), null);
  assert.equal(E.breaks("Shattered Oars", "oars"), "oarless");
  assert.equal(E.breaks("Shattered Rudder", "hull"), "rudderless");
  assert.equal(E.smallArms({ group: "bow" }), true);
  assert.equal(E.smallArms({ group: "bow", fire: true }), false);
  assert.equal(E.smallArms({ group: "engineering" }), false);
});

test("fire: it dies down, holds, grows, or spreads to a part that does not burn", () => {
  assert.deepEqual(E.burnt({ hull: 3 }, "hull", 1, 5), { fires: {}, what: "dies" });
  assert.deepEqual(E.burnt({ hull: 3 }, "hull", 4), { fires: { hull: 3 }, what: "steady" });
  assert.deepEqual(E.burnt({ hull: 3 }, "hull", 5, 4), { fires: { hull: 7 }, what: "grows" });
  assert.deepEqual(E.burnt({ hull: 3 }, "hull", 9, 4, "cargo"), { fires: { hull: 3, cargo: 4 }, what: "spreads" });
  assert.deepEqual(E.burnt({ hull: 3 }, "hull", 10, 4, "crew"), { fires: { hull: 7 }, what: "grows" });
  assert.equal(E.ablazeIn({ hull: 3, cargo: 4 }), 7);
});

test("the panel's buttons for a boat", () => {
  const ops = (v) => E.buttons({ id: "b", name: "The boat", ways: ["sail", "oars"], landing: true, ...v }).map((b) => b.op);
  assert.deepEqual(ops({ aboard: true, reins: null }), ["btiller", "boars"]);
  assert.deepEqual(ops({ aboard: true, reins: null, broken: { torn: true } }), ["boars"]);
  assert.deepEqual(ops({ aboard: true, reins: "me", how: "oars" }), ["letgo"]);
  assert.deepEqual(ops({ aboard: true, reins: "other", how: "oars", oarsLeft: 1 }), ["brow"]);
  assert.deepEqual(ops({ aboard: true, reins: "other", how: "oars", oarsLeft: 1, rowing: true }), ["brest"]);
  assert.deepEqual(ops({ aboard: true, reins: "other", how: "sail", landing: false, water: true }), ["bjump", "bbail"]);
  assert.deepEqual(ops({ beside: true, aground: true }), ["bpull", "bhaul"]);
  assert.deepEqual(ops({ beside: true, aground: true, hauling: true }), ["bpull"]);
  assert.deepEqual(ops({ beside: true }), []);
});

test("what a Test is for tells the work: patching her, or pulling her off", () => {
  assert.deepEqual(E.workOn("patching the Otter"), { op: "patch", what: "Otter" });
  assert.deepEqual(E.workOn("Difficult, patching up Gundrik's Row Boat."), { op: "patch", what: "Gundrik's Row Boat" });
  assert.deepEqual(E.workOn("pulling the Otter off the rocks"), { op: "pull", what: "Otter" });
  assert.equal(E.workOn("mending the cart"), null);
  assert.equal(E.workOn(undefined), null);
  assert.deepEqual(["Otter on the slipway", "Otter in dry dock", "Otter, hauled out", "Otter"].map(E.dryWord), [true, true, true, false].map((dry) => ({ what: "Otter", dry })));
});

test("a patch that gives costs 1d10 less 4, and never mends her", () => {
  assert.deepEqual([1, 4, 5, 10].map(E.patchCosts), [0, 0, 1, 6]);
});

test("a fire that is out leaves her state, and old flags or none read as a sound boat", () => {
  assert.deepEqual(E.stateOf({ fires: { hull: 0, sail: 2 } }).fires, { sail: 2 });
  const none = E.stateOf(undefined);
  assert.deepEqual([none.holes, none.fill, none.warned, none.sunk, none.fires], [[], 0, false, false, {}]);
});

test("her pace on a map is worded with the river's share, and her quickest way is the one a chase counts", () => {
  assert.equal(E.B.pace("Otter", 8, "s"), "Otter: 8 yards a Round (10.4 with the river, 5.6 against it)");
  assert.equal(E.B.pace("Otter", 8, null), "Otter: 8 yards a Round");
  assert.deepEqual(["Row Boat", "Fishing Skiff", "Patrol Boat"].map((n) => E.paceMost(E.BOATS.find((b) => b.name === n))), [4, 6, 9]);
});

test("a boat's own badge shows no heading: it is never turned nor drawn larger, whichever way she faces", () => {
  const badge = V.pictureAt("modules/some-boats/ship.webp", "none");
  for (const face of ["n", "e", "s", "w"]) assert.deepEqual(V.artFor(row, face, badge), { rotation: 0, scale: 1, x: 0.5, y: 0.5 }, face);
  const kept = V.stateOf({ art: "none" }).art;   // as her marker's own record is read back
  assert.equal(V.artFor(row, "e", V.pictureAt("modules/some-boats/ship.webp", kept)).rotation, 0);
  assert.deepEqual([V.stateOf({ art: "s" }).art, V.stateOf({}).art, V.stateOf({ art: "upwards" }).art], ["s", "n", "n"]);
  assert.equal(V.artFor(row, "e", V.pictureAt("my-boat.webp", "n")).rotation, 90, "one somebody chose, drawn from above, is turned");
});
