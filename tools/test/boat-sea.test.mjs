// Tests for small boats at sea on a battle map (sailing #132, Build 3; brief project-files/briefs/sailing.md, "the map half"):
// malus-narrator/boat-sea.js through boat.js, vehicle.js and vehicle-wreck.js, against the small Foundry (small-foundry.mjs), and
// what sail-engine.js says of a map. The voyage itself is sail-foundry.test.mjs; the river, boat-foundry.test.mjs. The real Foundry
// is the PC step's (dm-kit/build-test/sailing/test-sea-map.mjs).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { actor, scene, token, combat, click, drag, as, reset, wait, said, given, rolled, dice, handlers, load, gm, dustin, riki } from "./small-foundry.mjs";

const ML = await load("move-limit.js");
ML.initMoveLimit();
const S = await load("sail-engine.js"), T = await load("sail-table.js");
const V = globalThis.MalusVehicle, Boat = globalThis.MalusBoat;
globalThis.MalusFight = { hurt: async (td, words) => ({ text: `${td.name} hurt: ${words}.` }) };
const withSkill = (a, name, total) => a.items.push({ id: `${a.id}${name}`, name, type: "skill", system: { advances: { value: 5 }, total: { value: total } } });
const miri = actor("Miri Starling", { type: "character", owners: ["u1"], skills: { Sail: 5, Row: 5 } });
const tom = actor("Tom Landsman", { type: "character", owners: ["u2"] });
withSkill(miri, "Lore (Oceans)", 36);
// open water, sixty squares by forty; an island in the middle where a test wants one
const WATER = [[[0, 0], [6000, 0], [6000, 4000], [0, 4000]]], ROUND_AN_ISLAND = [[[0, 0], [2000, 0], [2000, 1000], [3000, 1000], [3000, 0], [6000, 0], [6000, 4000], [0, 4000]]];
const seaMap = (name, water = WATER) => { const f = scene(name, { water }); f.dimensions.sceneRect = { x: 0, y: 0, width: 6000, height: 4000 }; canvas.scene = f; game.scenes.active = f; return f; };
const SHEETS = { "Fishing Skiff": [3, 8, 20, 40], "Row Boat": [2, 5, 10, 35] };
function boat(name, sheet = "Fishing Skiff", { voyage = null, man = 1 } = {}) {
  const [w, h, wounds, t] = SHEETS[sheet], spec = Boat.engine.boatOf(sheet), a = actor(name, { type: "vehicle", vehicle: { type: "water", move: 0 }, proto: { width: w, height: h }, status: { carries: { value: 120, max: 120 }, encumbrance: { current: 0 }, wounds: { value: wounds, max: wounds } },
    flags: { malusVehicle: { sheet } } });
  a.system.characteristics = { t: { value: t, bonus: Math.floor(t / 10) } };
  a.system.details.move = { sail: { value: spec.sail?.move ?? null }, oars: { value: spec.oars?.move ?? null } };
  a.system.details.man = { value: man };
  if (voyage) a.flags.world.malusVoyage = { boat: name, to: "Far Haven", heading: "east", how: "sail", wind: "west", weather: { rain: "none", heat: "mild", sight: "clear", wind: "light" }, aboard: [], strait: null, snagged: false, last: null, ...voyage };
  return a;
}
const wounds = (v) => v.actor.system.status.wounds.value;
const weather = (wind, more = {}) => ({ rain: "none", heat: "mild", sight: "clear", wind, ...more });
async function under(name, { voyage = {}, water, how = "btiller", at = [500, 1500], hand = miri, user = dustin, sheet } = {}) {
  const f = seaMap(name, water), v = token(f, boat(`${name} skiff`, sheet, { voyage }), at[0], at[1]), m = token(f, hand, at[0], at[1]);
  await globalThis.MalusAboard.board(m, v);
  await click(user, hand, how, v);
  return { f, v, m };
}
beforeEach(() => {
  reset(); game.combats.length = 0; game.time.worldTime = 0;
  for (const s of game.scenes) s.tokens.length = 0;
  for (const a of [...game.actors]) if (a.type === "vehicle") game.actors.splice(game.actors.indexOf(a), 1);
  V.test.table({ dice: [] });
});

test("the map's own rules: which way she went, how far off a hazard lay, how two boats lie", () => {
  assert.deepEqual([[0, 0, 10, 3], [0, 0, -3, -10], [0, 0, 0, 9], [5, 0, 0, 1]].map(([x, y, a, b]) => S.wayTo({ x, y }, { x: a, y: b })), ["east", "north", "south", "west"]);
  assert.equal(S.wayTo({ x: 1, y: 1 }, { x: 1, y: 1 }), null);
  assert.deepEqual([200, 100, 76, 60, 31, 30, 29, 10, 2].map(S.avoidAt), ["easy", "easy", "easy", "average", "average", "difficult", "difficult", "difficult", "difficult"]);
  const lie = (face, struck, from = { x: 0, y: 0 }) => S.lieOf({ face, struck, from, at: { x: 0, y: 0 }, length: 8 });
  assert.deepEqual([lie("e", "w"), lie("e", "e"), lie("e", "n"), lie("e", "n", { x: 0, y: 3 }), lie("n", "e", { x: -2, y: 0 })], ["head on", "stern", "amidships", null, "amidships"]);
});

test("a boat made with the river's numbers can put to sea, and makes the Sea of Claws' Move there", () => {
  const a = boat("Bought Skiff");
  assert.equal(T.findBoat("Bought Skiff", "campaign"), a, "a skiff of a shop is a boat");
  assert.equal(T.hullOf(a, "sail").base, 6, "on a river the Death on the Reik Companion's");
  assert.deepEqual([T.hullOf(a, "sail", {}).base, T.hullOf(a, "oars", {}).base], [3, 3], "at sea her own");
  a.system.details.move.sail.value = 0;
  assert.equal(T.hullOf(a, "sail", {}).base, 0, "a Critical that took her sail counts there too");
  const cart = actor("Coach", { type: "vehicle", vehicle: { type: "land" }, flags: { malusVehicle: { sheet: "Coach" } } });
  assert.equal(T.findBoat("Coach", "campaign"), null);
  game.actors.splice(game.actors.indexOf(cart), 1);
});

test("at half her Toughness of water a boat loses a Move and an SL, on a voyage and in a chase", () => {
  const a = boat("Sodden", "Fishing Skiff", { voyage: {} });
  a.flags.world.malusBoat = { holes: [2], fill: 19 };
  assert.deepEqual([T.hullOf(a, "sail").m, T.hullOf(a, "sail").handling], [3, 0]);
  a.flags.world.malusBoat.fill = 20;
  assert.deepEqual([T.hullOf(a, "sail").m, T.hullOf(a, "sail").handling], [2, -1]);
});

test("at sea she makes the sea's yards: her last Test, and the wind by the way she is dragged", async () => {
  const { f, v, m } = await under("Wind", { voyage: { last: { sl: 2, push: 0 }, weather: weather("near") } });
  assert.deepEqual(V.pacesOf(v), { walk: 8 }, "Move 3 and good speed");
  assert.match(V.paceWords(v), /^Wind skiff: 8 yards a Round at sea \(9\.5 yards before the wind, 5 yards against it\)$/);
  combat(f, [m]);
  assert.equal(await drag(dustin, v, { x: 1000, y: 1500 }), false, "ten yards before a wind that gives her 9.5");
  assert.notEqual(await drag(dustin, v, { x: 900, y: 1500 }), false, "eight are fine");
  assert.equal(await drag(dustin, v, { x: 600, y: 1500 }), false, "and nothing is left to beat back with");
  assert.equal(given.length, 0, "nothing lay in her way");
});

test("no wind, a storm, a Strong Gale across her, and nobody with Sail: each says why, and the oars still go", async () => {
  const { v } = await under("Calm", { voyage: { weather: weather("doldrums") } }), voyage = v.actor.flags.world.malusVoyage;
  assert.equal(await drag(dustin, v, { x: 900, y: 1500 }), false);
  assert.match(V.test.refused().at(-1).line, /does not move under sail: there is no wind at all/);
  voyage.weather.wind = "storm";
  assert.equal(await drag(dustin, v, { x: 900, y: 1500 }), false);
  assert.match(V.test.refused().at(-1).line, /battened down in this storm/);
  voyage.weather.wind = "strong";
  assert.equal(await drag(dustin, v, { x: 500, y: 1100 }), false);
  assert.match(V.test.refused().at(-1).line, /cannot carry sail across a Strong Gale from the west or into it/);
  assert.notEqual(await drag(dustin, v, { x: 900, y: 1500 }), false, "before it she runs");
  const t = await under("Landsman", { hand: tom, user: riki });
  assert.equal(await drag(riki, t.v, { x: 900, y: 1500 }), false);
  assert.match(V.test.refused().at(-1).line, /Tom has no Sail, and nobody without it steers a sailing boat at sea/);
  const o = await under("Rower", { hand: tom, user: riki, how: "boars", sheet: "Row Boat" });
  assert.notEqual(await drag(riki, o.v, { x: 900, y: 1500 }), false, "anyone may row");
});

test("with nothing left of her Move against the wind she does not go that way, and says so", async () => {
  const { v } = await under("Sodden", { voyage: { last: { sl: -3, push: 0 }, weather: weather("near") } });
  v.actor.flags.world.malusBoat = { fill: 20 };
  assert.match(V.paceWords(v), /no way against it/);
  assert.equal(await drag(dustin, v, { x: 400, y: 1500 }), false);
  assert.match(V.test.refused().at(-1).line, /makes no way against a Near Gale from the west/);
});

test("steered round an island she owes a Manoeuvre Test by how far off it lay; failed, she strikes the shore", async () => {
  const { v } = await under("Island", { water: ROUND_AN_ISLAND, at: [900, 400], voyage: { weather: weather("strong") , wind: "west" } });
  v.actor.flags.world.malusVoyage.weather.wind = "light";
  await drag(dustin, v, { x: 900, y: 1500 }, { x: 3600, y: 1500 }, { x: 3600, y: 400 });
  assert.equal(given.length, 1, said.join(" | "));
  const g = given[0];
  assert.deepEqual([g.who, g.skill, g.asker, g.difficulty, g.modifier, g.slBonus], ["Miri Starling", "Sail", "boat_avoid", "difficult", 3, 1], "Lore (Oceans) 36 is 3, Man is an SL");
  assert.match(said.join(" "), /Miri steers Island skiff round the shore, \d+ yards off as she began: a Manoeuvre Test in their player's window/);
  V.test.table({ dice: [80] });
  const line = await handlers.boat_avoid({ entry: g, actor: miri, result: { ok: false, sl: -2 } });
  assert.match(line, /Miri cannot keep Island skiff off the shore \(-2 SL\): she strikes it on her way round\. .*takes 13 Damage/);
  assert.equal(wounds(v), 20 - (13 - 4), "Rating 10 and her Move 3, less her Toughness Bonus");
  assert.equal(Boat.stateOf(v.actor).aground, false);
  V.test.table({ dice: [40] });
  assert.match(await handlers.boat_avoid({ entry: g, actor: miri, result: { ok: false, sl: -1 } }), /Aground on 01-40: 40\. .*is hard aground/);
  assert.equal(Boat.stateOf(v.actor).aground, true);
  assert.equal(wounds(v), 2, "the second blow's nine, and no river's twelve on top");
  assert.match(await handlers.boat_avoid({ entry: g, actor: miri, result: { ok: true, sl: 1 } }), /Miri takes Island skiff clear of the shore/);
});

test("a boat in the way counts the same, a straight course asks for nothing, and a river asks nobody", async () => {
  const { f, v } = await under("Traffic");
  token(f, boat("Moored Skiff"), 2000, 1400);
  await drag(dustin, v, { x: 500, y: 2600 }, { x: 3400, y: 2600 }, { x: 3400, y: 1500 });
  assert.equal(given.length, 1, said.join(" | "));
  assert.equal(given[0].data.by.name, "Moored Skiff");
  const line = await handlers.boat_avoid({ entry: given[0], actor: miri, result: { ok: false, sl: -1 } });
  assert.match(line, /off Moored Skiff .*Moored Skiff takes \d+ Damage.*Traffic skiff takes \d+ Damage/);
  await drag(dustin, v, { x: 4000, y: 1500 });
  assert.equal(given.length, 1);
  const r = seaMap("River"), b = token(r, boat("River Skiff"), 500, 1500), m = token(r, miri, 500, 1500);
  game.actors.splice(game.actors.indexOf(v.actor), 1);           // nobody of this table is at sea any more
  await globalThis.MalusAboard.board(m, b);
  await click(dustin, miri, "btiller", b);
  token(r, boat("Moored Two"), 2000, 1400);
  await drag(dustin, b, { x: 500, y: 2600 }, { x: 3400, y: 2600 }, { x: 3400, y: 1500 });
  assert.equal(given.length, 1, "a river goes by its own rules");
  assert.deepEqual(V.pacesOf(b), { walk: 12 });
});

test("the way is judged by how she lay as she began: she may come up again behind it and end turned", async () => {
  const { f, v } = await under("Turned", { at: [1000, 2000] });
  await V.test.turn(f.id, v.id, "e");
  await v.update({ x: 1000, y: 2000 }, { malusStack: true, malusMount: true, malusAboard: true, animate: false });
  const other = token(f, boat("Long Skiff"), 2400, 2000);
  await V.test.turn(f.id, other.id, "e");
  await other.update({ x: 2400, y: 2000 }, { malusStack: true, malusMount: true, malusAboard: true, animate: false });
  await drag(dustin, v, { x: 1000, y: 2800 }, { x: 4000, y: 2800 }, { x: 4000, y: 2000 });
  assert.equal(V.faceOf(v), "n");
  assert.equal(given.length, 1, said.join(" | "));
  assert.deepEqual([given[0].data.by.name, given[0].data.by.yards], ["Long Skiff", 12]);
});

test("running into a boat at sea is the sea's sum: amidships twice over, each tiller's Test, and hers goes by the same wind", async () => {
  const { f, v } = await under("Rammer", { at: [500, 1200] });
  const pirate = actor("Reaver", { skills: { Sail: 10 } }), w = token(f, boat("Black Skiff"), 1300, 1200), p = token(f, pirate, 1300, 1200);
  await globalThis.MalusAboard.crew(f.id, w.id, [p.id]);
  assert.deepEqual(V.pacesOf(w), { walk: 6 }, "no voyage of her own: the sea's Move and wind, her usual speed");
  as(dustin); dustin.targets = new Set([{ document: w }]);
  await click(dustin, miri, "vram", v, { with: w.id });
  dustin.targets = new Set();
  await wait(60);
  const g = given.find((x) => x.asker === "vehicle_ram");
  assert.ok(g, said.join(" | "));
  assert.equal(g.slBonus, 1, "Man, on a Manoeuvre Test");
  const line = await handlers.vehicle_ram({ entry: g, actor: miri, result: { ok: true, sl: 2 } });
  assert.match(line, /run into each other\. It is amidships\. Black Skiff takes 22 Damage.*Rammer skiff takes 11 Damage/, "Toughness 4 and Wounds 2 a side, two SL worse, her Move 3; twice that amidships");
});
