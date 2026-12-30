// Tests for ships in a sea fight with their hulls (sailing #132, Build 3; brief project-files/briefs/sailing.md, "the map half"):
// malus-narrator/sail-boats.js, sail.js, ship.js and ship-guns.js with the real boat-wreck.js, against the small Foundry
// (small-foundry.mjs). A chase's steps and the Rounds of a fight burn ships and fill them, a crew bails, a ship is boarded with a
// deck map for a marker, and one that goes down ends what she was in. The voyage alone is sail-foundry.test.mjs, the crew alone
// ship-foundry.test.mjs; the real Foundry is the PC step's (dm-kit/build-test/sailing/test-sea-map.mjs).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Coll, actor, scene, token, combat, fire, reset, wait, said, handlers, load } from "./small-foundry.mjs";

globalThis.Roll = class { constructor(f) { this.f = String(f); } async evaluate() { this.total = /d/.test(this.f) ? 5 : Number(this.f); return this; } };
globalThis.MalusFight = { hurt: async (who, words) => ({ text: `${who.name} hurt: ${words}.` }) };
const clocks = new Map();
globalThis.clockDatabase = { values: () => [...clocks.values()], addClock: async (c) => clocks.set(c.name, { id: c.name, ...c }), update: async (c) => Object.assign(clocks.get(c.id), c), delete: async (id) => clocks.delete(id) };
const journal = { name: "DM Helper", flags: {}, getFlag(s, k) { return this.flags[s]?.[k]; }, async setFlag(s, k, v) { (this.flags[s] ??= {})[k] = structuredClone(v); } };
game.journal = Object.assign(Coll.from([journal]), { getName: (n) => (n === "DM Helper" ? journal : null) });
let npc = [];
const PASS = { roll: 21, target: 45, sl: 2, ok: true };
Object.assign(globalThis.MalusTests, { playerAway: () => false, owed: () => [], dropOwed: async () => [], rollNPC: async () => ({ state: "rolled", result: npc.length ? npc.shift() : PASS }) });
const E = await load("sail-engine.js"), { initSail } = await load("sail.js"), api = initSail(), V = globalThis.MalusVehicle, Boat = globalThis.MalusBoat;
const act = (a) => api.act("campaign", a, { now: 9 * 3600, S: 86400, sph: 3600, off: 0, season: "summer", pcs: [] });
const sheet = (name, { t = 40, w = 90, sail = 7, flags = {} } = {}) => {
  const a = actor(name, { type: "vehicle", vehicle: { type: "water" }, proto: { width: 5, height: 3 }, flags, status: { wounds: { value: w, max: w }, carries: { value: 1000, max: 1000 }, encumbrance: { current: 0 } } });
  a.system.characteristics = { t: { value: t, bonus: Math.floor(t / 10) } };
  a.system.details.move = { sail: { value: sail, crew: 20 }, oars: { value: null } };
  return a;
};
let n = 0;
async function two({ t = 40 } = {}) {   // two crewed ships of our own names
  n += 1;
  const ours = sheet(`Wave Cog ${n}`, { t }), theirs = sheet(`Reaver ${n}`, { t });
  for (const b of [ours, theirs]) assert.doesNotMatch(await act({ op: "crew", boat: b.name, crew: [{ name: "Sailor", n: 20, skill: 45 }], party: false }), /Refused/);
  return { ours, theirs };
}
const wounds = (a) => a.system.status.wounds.value, state = (a) => Boat.stateOf(a);
const die = (...list) => V.test.table({ dice: list });
beforeEach(() => { reset(); npc = []; clocks.clear(); journal.flags = {}; game.combats.length = 0; game.scenes.length = 0; game.scenes.active = null; game.actors.length = 0; game.time.worldTime = 0; die(); api.test.dice = []; });
const chaseOf = (o, more = {}) => act({ op: "chase", quarry: o.ours.name, pursuer: o.theirs.name, distance: 40, water: "open", ...more });

test("a chase's step is ten Rounds of water in a holed ship, and warns before she sinks", async () => {
  const o = await two();
  assert.match(await act({ op: "hull", boat: o.ours.name, hole: 2 }), /is holed and fills/);
  npc = [PASS, PASS, PASS, PASS, PASS, PASS];
  const line = await chaseOf(o);
  assert.match(line, /Each step is ten Rounds/);
  assert.match(line, /After 10 Rounds .*\nWave Cog \d+ is half full \(20 of 40\)/s);
  assert.equal(state(o.ours).fill, 20);
  assert.deepEqual([api.hullOf(o.ours, "sail").m, api.hullOf(o.ours, "sail").handling], [6, -1], "she sits heavily in the water");
  const last = await act({ op: "chase" });
  assert.match(last, /is going down \(39 of 40\)/);
  assert.match(last, /the next Round\.|is the next Round/, "from here every Round is played");
  const gone = await act({ op: "chase" });
  assert.match(gone, /After 21 Rounds the chase is over: Wave Cog \d+ went down/);
  assert.equal(state(o.ours).sunk, true);
  assert.match(await act({ op: "chase" }), /Refused: a chase needs/);
  assert.match(await act({ op: "board", by: o.theirs.name, into: o.ours.name }), /Refused: Wave Cog \d+ has gone down/);
});

test("while a ship burns a chase goes a Round at a time; the fire is set, beaten down and put out by the DM's word", async () => {
  const o = await two();
  assert.match(await act({ op: "hull", boat: o.theirs.name, fire: 3 }), /burns: 3 Ablaze in the hull/);
  die(5, 1, 6, 1);   // Fire Intensity: it burns on; and again
  const line = await chaseOf(o);
  assert.match(line, /Each step is a Round, for a ship burns or is going down/);
  assert.match(line, /After 1 Round .*\nThe fire takes 3 Wounds from Reaver/s);
  assert.equal(wounds(o.theirs), 87);
  assert.match(await act({ op: "hull", boat: o.theirs.name, fire: -99 }), /The fire on Reaver \d+ is out/);
  assert.match(await act({ op: "hull", boat: o.theirs.name, fire: 0 }), /does not burn/);
  assert.match(await act({ op: "chase" }), /is the next ten Rounds/);
  assert.match(await act({ op: "round" }), /Refused: a chase is on and counts its own Rounds/);
  assert.match(await act({ op: "hull", boat: o.theirs.name, fire: "much" }), /Refused: fire is 0/);
});

test("outside a chase op round counts them, for the ships named or at sea; with nothing hurt it says what goes by the Round", async () => {
  const o = await two();
  assert.match(await act({ op: "round" }), /Refused: nothing at sea goes by the Round now: no ship burns or fills/);
  assert.match(await act({ op: "round", boat: "Nobody's" }), /Refused: no boat's sheet of this table is called "Nobody's"/);
  await act({ op: "hull", boat: o.ours.name, hole: 3 });
  assert.match(await act({ op: "round", boat: [o.ours.name, o.theirs.name], rounds: 4 }), /^4 Rounds on\. Wave Cog \d+ has shipped 12 of 40\.$/);
  game.time.worldTime = 60;
  await fire("updateWorldTime");
  await wait();
  assert.equal(state(o.ours).fill, 12, "the forty seconds the fight took are not counted again by the clock");
  game.time.worldTime = 120;
  await fire("updateWorldTime");
  await wait();
  assert.equal(state(o.ours).fill, 13);
});

test("Rounds counted at once stop where a ship is warned, and the one that sinks her is counted on its own", async () => {
  const o = await two();
  await act({ op: "hull", boat: o.ours.name, hole: 9 });
  await act({ op: "hull", boat: o.theirs.name, hole: 1 });
  assert.match(await act({ op: "round", boat: [o.ours.name, o.theirs.name], rounds: 10 }), /^4 Rounds on of the 10, for a ship burns or is about to go down: stop here\. Wave Cog \d+ is going down \(36 of 40\)/);
  assert.deepEqual([state(o.ours).sunk, state(o.theirs).fill], [false, 4]);
  assert.match(await act({ op: "round", boat: [o.ours.name, o.theirs.name], rounds: 3 }), /^1 Round on of the 3.*Wave Cog \d+ goes down/);
  assert.deepEqual([state(o.ours).sunk, state(o.theirs).fill], [true, 5]);
});

test("the clock does not count again the water a chase or a fight on a map has counted, however many Rounds it took", async () => {
  const o = await two({ t: 90 });
  await act({ op: "hull", boat: o.ours.name, hole: 1 });
  await chaseOf(o, { distance: 90, water: 1000, reach: 1 });
  for (let i = 0; i < 4; i++) await act({ op: "chase" });
  assert.equal(state(o.ours).fill, 50);
  await act({ op: "chase", end: true });
  const pass = async (minutes) => { game.time.worldTime += 60 * minutes; await fire("updateWorldTime"); await wait(); return state(o.ours).fill; };
  assert.equal(await pass(8), 50, "fifty Rounds are five hundred seconds");
  assert.equal(await pass(2), 51);
  const deck = scene("Her deck"), hand = token(deck, actor("Corsair"), 700, 500);
  game.scenes.active = deck;
  o.ours.prototypeToken = { name: "Wave Cog" };   // the book's name, as a ship renamed on her sheet keeps it
  const m = await Boat.moor(deck.id, o.ours, { x: 500, y: 500 });
  assert.equal(deck.tokens.get(m.id).name, o.ours.name, "her marker goes by her sheet's name");
  assert.ok(m.line.includes(o.ours.name), m.line);
  const c = combat(deck, [hand]);
  for (let r = 2; r <= 13; r++) { c.round = r; await fire("updateCombat", c, { round: r }); await wait(); }
  assert.equal(state(o.ours).fill, 63);
  game.combats.length = 0;
  assert.equal(await pass(2), 63);
});

test("a new hole: how long she has, in minutes and in Rounds, with the water already in her", async () => {
  const o = await two({ t: 65 });
  assert.match(await act({ op: "hull", boat: o.theirs.name, hole: 1 }), /goes down in 65 minutes, or in 65 Rounds of a chase or a fight, unless/);
  await act({ op: "round", boat: o.theirs.name, rounds: 5 });
  assert.match(await act({ op: "hull", boat: o.theirs.name, hole: 9 }), /goes down in 60 minutes, or in 6 Rounds of/);
  assert.match(await act({ op: "hull", boat: o.theirs.name, hole: 70 }), /or in 2 Rounds of/, "nobody goes down unwarned");
  await act({ op: "round", boat: o.theirs.name });
  assert.equal(state(o.theirs).sunk, false);
  await act({ op: "round", boat: o.theirs.name });
  assert.equal(state(o.theirs).sunk, true, "the second Round, as the DM was told");
});

test("half full, a ship goes slower in the chase she is in", async () => {
  const o = await two();
  for (const b of [o.ours, o.theirs]) b.system.details.move.sail.value = 10;
  npc = Array(20).fill(PASS);
  await act({ op: "hull", boat: o.ours.name, hole: 2 });
  assert.match(await chaseOf(o), /After 10 Rounds they are 400 yards apart/);   // by the Move she had as they began this step
  assert.match(await act({ op: "chase" }), /After 20 Rounds they are 300 yards apart/, "20 of 40 in her: Move 9 against 10, ten Rounds");
});

test("a ship whose rigging goes in a chase makes no way from then on, and none starts one under sail", async () => {
  const o = await two();
  npc = Array(20).fill(PASS);
  assert.match(await chaseOf(o, { distance: 60 }), /After 10 Rounds they are 600 yards apart/);
  o.ours.flags.world.malusBoat = { torn: true };
  assert.match(await act({ op: "chase" }), /After 20 Rounds they are 400 yards apart/);
  await act({ op: "chase", end: true });
  assert.match(await chaseOf(o), /Refused: Wave Cog \d+ makes no way under sail: her sail and rigging are gone/);
});

test("Rounds are counted one at a time while a ship burns, and her hands' bailing burns no ten Rounds of her away", async () => {
  const o = await two();
  await act({ op: "hull", boat: o.ours.name, fire: 3, hole: 1 });
  die(5, 1, 5, 1);
  assert.match(await act({ op: "round", boat: o.ours.name, rounds: 10 }), /^1 Round on of the 10, for a ship burns or is about to go down: stop here/);
  assert.equal(wounds(o.ours), 87);
  api.test.dice = [3];
  assert.match(await act({ op: "bail", boat: o.ours.name, hands: 1 }), /1 hands? of .* bail/);
  assert.equal(wounds(o.ours), 87);
  assert.match(await act({ op: "bail", boat: o.ours.name, hands: 1 }), /Refused: the hands of .* are bailing already: 10 Rounds to go/);
});

test("with her steering broken a ship's Helm rolls at -30, and nobody else of her crew", async () => {
  const o = await two();
  o.ours.flags.world.malusBoat = { rudderless: true };
  api.test.dice = [40, 40, 40, 40];
  const [ours, theirs] = (await chaseOf(o)).split("\n").slice(1);
  assert.match(ours, /Deckhand \+2 .*Helm -1:/, "40 against 65, and against 35");
  assert.match(theirs, /Deckhand \+2 .*Helm \+2:/);
});

test("a boarding holds two ships together until one is gone: no chase of theirs, and nobody lies alongside a wreck", async () => {
  const o = await two();
  await act({ op: "board", by: o.theirs.name, into: o.ours.name });
  assert.match(await chaseOf(o), /Refused: .* lies alongside .*: \{op: "board", end: "<why>"\} first/);
  o.theirs.flags.world.malusBoat = { sunk: true };
  assert.equal(api.line("campaign"), "");
  assert.equal(api.alongside(o.ours), null);
  assert.match(await act({ op: "board", end: true }), /Refused: no ship is being boarded/);
  const o2 = await two();
  assert.match(await act({ op: "board", by: o2.theirs.name, into: o.ours.name }), /lies alongside/);
});

test("who fights on the other ship's deck does not go down with their own", async () => {
  const o = await two(), tom = actor("Tom Deckhand", { type: "character", owners: ["u1"] }), ann = actor("Ann Below", { type: "character", owners: ["u2"] });
  o.ours.flags.world.malusVoyage = { boat: o.ours.name, aboard: [tom.id, ann.id], heading: "east", wind: "west", how: "sail", weather: { rain: "none", heat: "mild", sight: "clear", wind: "light" } };
  const deck = scene("Their deck");
  game.scenes.active = deck;
  await Boat.moor(deck.id, o.theirs, { x: 500, y: 500 });
  token(deck, tom, 700, 500);
  await act({ op: "board", by: o.ours.name, into: o.theirs.name });
  o.ours.flags.world.malusBoat = { holes: [30], fill: 39, warned: true };
  const line = await act({ op: "round" });
  assert.match(line, /goes down/);
  assert.match(line, /Ann/);
  assert.doesNotMatch(line, /Tom/, "they stand on the other ship");
  const o2 = await two(), deck2 = scene("Her deck now");
  game.scenes.active = deck2;
  await Boat.moor(deck2.id, o2.theirs, { x: 500, y: 500 });
  token(deck2, tom, 700, 500);
  await act({ op: "board", by: o.theirs.name, into: o2.theirs.name });
  o2.theirs.flags.world.malusBoat = { holes: [30], fill: 39, warned: true };
  assert.match(await act({ op: "round", boat: o2.theirs.name }), /goes down\. In the water: Tom/, "who stands on the deck of the one that sinks is in the water with her");
});

test("a crew bails: ten Rounds of it, a Strength Test a hand, each positive SL out of her; in a chase not again before ten more", async () => {
  const o = await two({ t: 60 });
  assert.match(await act({ op: "bail", boat: o.ours.name, hands: 5 }), /Refused: Wave Cog \d+ ships no water/);
  await act({ op: "hull", boat: o.ours.name, hole: 2 });
  assert.match(await act({ op: "bail", boat: o.ours.name }), /Refused: how many of her 20 hands bail\? hands: N\. Someone with a name bails by their own test line/);
  api.test.dice = [3, 12, 28, 60, 97];   // Strength 30: a sure pass, 2 SL, 1 SL, and two failures
  assert.match(await act({ op: "bail", boat: o.ours.name, hands: 5 }), /has shipped 20 of 60\. 5 hands of Wave Cog \d+ bail for ten Rounds: 3 of 5 Strength Tests passed, 6 out of her: 14 of 60 in her/);
  await chaseOf(o);
  assert.equal(state(o.ours).fill, 34);
  api.test.dice = [3];
  assert.match(await act({ op: "bail", boat: o.ours.name, hands: 1 }), /3 out of her: 31 of 60/, "ten Rounds of the chase later");
  assert.match(await act({ op: "bail", boat: o.ours.name, hands: 1 }), /Refused: the hands of Wave Cog \d+ are bailing already: 10 Rounds to go/);
});

test("someone with a name bails by the DM's test line, and a Fortune reroll takes the place of the first roll", async () => {
  const o = await two();
  o.ours.flags.world.malusBoat = { holes: [1], fill: 20 };
  const tom = actor("Tom", { type: "character", owners: ["u1"] });
  const mend = (x) => V.mend({ who: "Tom Hand", id: tom.id, op: "bail", vehicle: o.ours.name, ...x });
  assert.match(await mend({ ok: true, sl: 1 }), /Tom bails 1 out of Wave Cog \d+: 19 of 40/);
  assert.match(await mend({ ok: true, sl: 4, again: true }), /Tom bails 4 out of Wave Cog \d+: 16 of 40/);
});

test("guns fired from a ship half full let 1 more in", async () => {
  const o = await two();
  o.ours.flags.world.malusBoat = { holes: [1], fill: 25 };
  assert.match(await Boat.ports(o.ours), /Her gun ports were open to fire, so Wave Cog \d+ ships 1 more\. .*26 of 40/);
  o.ours.flags.world.malusBoat.fill = 5;
  assert.equal(await Boat.ports(o.ours), "");
});

test("each ship has the ready deck of her kind, by her own name or her sheet's in the book", () => {
  const of = (...names) => E.deckOf(...names);
  for (const n of ["Greatship", "a galleon of Marienburg"]) assert.equal(of(n), "ship-galleon", n);
  for (const n of ["Wargalley", "War Galley"]) assert.equal(of(n), "ship-galley", n);
  for (const [n, id] of [["Norse Longship", "ship-longship"], ["Arabyan Xebec", "ship-tartane"], ["Knarr", "deck-knarr"], ["Cog", "deck-cog"], ["Wolfship", "deck-wolfship"],
    ["Bretonnian Galleon", "deck-bretonnian-galleon"], ["Cathayan Gem Ship", "deck-cathayan-gem-ship"], ["Ironclad", "deck-ironclad"], ["Steam Barge", "deck-steam-barge"],
    ["Nautilus Submersible", "deck-nautilus"], ["Vampire Coast Galleon", "deck-vampire-coast-galleon"], ["Warp Raider", "deck-skaven-warp-raider"], ["The Skull, an Orc Hulk", "deck-orc-hulk"]]) assert.equal(of(n), id, n);
  for (const n of ["The Grey Gull", "The Cogwheel", "Reaver", ""]) assert.equal(of(n), "river-barge", n);
  assert.equal(of("The Grey Gull", "Wolfship"), "deck-wolfship", "renamed, she keeps her deck");
  assert.equal(of("Reaver", undefined), "river-barge");
  const maps = JSON.parse(readFileSync(new URL("../../dm-kit/foundry/map-catalogue.json", import.meta.url), "utf8")).maps.map((m) => m.id);
  for (const id of ["ship-galleon", "ship-galley", "ship-longship", "ship-tartane", "river-barge"]) assert.ok(maps.includes(id), id);
});

test("alongside, she is boarded: both crews told, the ready deck of her kind, her own linked sheet as its marker of one square", async () => {
  const o = await two();
  assert.match(await act({ op: "board" }), /Refused: sail board needs by and into/);
  const line = await act({ op: "board", by: o.theirs.name, into: o.ours.name });
  assert.match(line, /Reaver \d+ lies alongside Wave Cog \d+.*Reaver \d+: 20 hands \(20 Sailor\); Wave Cog \d+: 20 hands \(20 Sailor\)\. The deck: open \{place: "<her deck>", map: "deck-cog", boat: "Wave Cog \d+"\}/);
  assert.match(api.line("campaign"), /At sea, Reaver \d+ lies alongside Wave Cog \d+, boarded/);
  assert.match(await act({ op: "board", by: o.ours.name, into: o.theirs.name }), /Refused: Reaver \d+ lies alongside/);
  const deck = scene("Her deck");
  game.scenes.active = deck;
  const got = await Boat.moor(deck.id, o.ours, { x: 500, y: 500 }), v = deck.tokens.get(got.id);
  assert.match(got.line, /"Her deck" stands for the deck of Wave Cog \d+: tell it as hers.*steered by sail/);
  assert.deepEqual([v.width, v.height, v.actorLink, V.isDeck(v), V.isBoat(v)], [1, 1, true, true, false]);
  await v.update({ width: 5, height: 3 });   // the system writes a sheet's size back to its tokens
  assert.deepEqual([v.width, v.height], [1, 1]);
  assert.equal((await Boat.moor(deck.id, o.ours, { x: 0, y: 0 })).id, v.id, "she has one marker");
  // the fight's Rounds on her deck are both ships'
  const hand = token(deck, actor("Corsair"), 700, 500), c = combat(deck, [hand]);
  await act({ op: "hull", boat: o.ours.name, hole: 2 });
  await act({ op: "hull", boat: o.theirs.name, hole: 1 });
  assert.match(await act({ op: "round" }), /Refused: the fight on the map counts their Rounds/);
  c.round = 2;
  await fire("updateCombat", c, { round: 2 });
  await wait();
  assert.deepEqual([state(o.ours).fill, state(o.theirs).fill], [2, 1]);
  game.time.worldTime = 60;
  await fire("updateWorldTime");
  await wait();
  assert.deepEqual([state(o.ours).fill, state(o.theirs).fill], [2, 1], "and no minute of the clock on top");
  assert.match(await act({ op: "board", end: "they cut the ropes" }), /are clear of each other: they cut the ropes/);
  assert.match(await act({ op: "board", end: true }), /Refused: no ship is being boarded/);
});

test("the tiller of a ship on a deck map is her voyage's; a skycraft or a cart is no deck", async () => {
  const o = await two(), deck = scene("Deck"), got = await Boat.moor(deck.id, o.ours, { x: 500, y: 500 }), v = deck.tokens.get(got.id), mate = token(deck, actor("Mate"), 600, 500);
  assert.deepEqual(globalThis.MalusMount.rowFor?.(mate.actor, deck)?.buttons?.map((b) => b.op) ?? [], []);
  assert.equal(await globalThis.MalusAboard.crew(deck.id, v.id, [mate.id]).then(() => globalThis.MalusAboard.driverOf(v)?.id ?? null), null, "nobody has her in hand from here");
  const flyer = actor("Gyrocopter", { type: "vehicle", vehicle: { type: "air" } });
  assert.match((await Boat.moor(deck.id, flyer, { x: 0, y: 0 })).error, /not a boat with a map of her own/);
});

test("a ship that went down at sea ends her voyage with it; aground on a map is aground at sea, until she is pulled free", async () => {
  const sea = { boat: "", to: "Far Haven", heading: "east", how: "sail", wind: "west", wcode: 0, day: 2, left: 12, made: 30, aboard: [], hand: { id: null, name: "Hans", target: 45 }, hands: [], after: [], first: [], rough: [], until: 0, at: 0, st: null, run: null,
    clk: { S: 86400, sph: 3600, off: 0 }, weather: { rain: "none", heat: "mild", sight: "clear", wind: "light" }, think: { left: 12 } };
  const b = sheet("Lost Cog"), put = (flags) => { b.flags.world.malusVoyage = { ...structuredClone(sea), boat: b.name }; b.flags.world.malusBoat = flags; };
  put({ sunk: true });
  assert.match(await act({ op: "shift" }), /Refused: Lost Cog has gone down: sail \{op: "in"/);
  assert.match(await act({ op: "in" }), /^Lost Cog's voyage is over: she went down after 2 days and 30 miles, 12 miles short of Far Haven\./);
  assert.equal(b.flags.world.malusVoyage, undefined);
  put({ aground: true });
  assert.match(await act({ op: "shift" }), /Refused: Lost Cog is aground/);
  assert.match(await act({ op: "hull", aground: false }), /Lost Cog is no longer aground/);
  assert.equal(state(b).aground, false);
});
