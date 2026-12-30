// Tests for an airship or a War Balloon in a fight, in Foundry (airship journeys #148, Build 2; brief
// project-files/briefs/airship-journeys.md): malus-narrator/air-fight.js through mount.js, sky.js and air.js, against the
// small Foundry (small-foundry.mjs). The rules alone are air-fight-engine.test.mjs; the real Foundry is the PC step's
// (dm-kit/build-test/mounts/test-air-fight.mjs).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { actor, scene, token, combat, fire, wait, reset, given, rolled, dice, handlers, said, load } from "./small-foundry.mjs";

const V = globalThis.MalusVehicle, air = globalThis.MalusSky.journey, F = air.fight;
const hurts = [];
globalThis.MalusFight = { hurt: async (td, words) => { hurts.push(`${td.name}: ${words}`); return { text: `${td.name} hurt.` }; } };
const gundrik = actor("Gundrik Gimlisnev", { type: "character", owners: ["u1"], species: "Dwarf", skills: { "Sail (Skycraft)": 5 } });
const lambert = actor("Lambert Georgroch", { type: "character", owners: ["u2"] });
const engineer = actor("Dwarf Engineer", { skills: { "Sail (Skycraft)": 10 } });
let n = 0;
function craft(sheet = "Airship (Medium)", { coal = 0, wounds = 20 } = {}) {
  const a = actor(`Skyship ${++n}`, { type: "vehicle", vehicle: { move: 6 }, status: { carries: { value: 120, max: 120 }, wounds: { value: wounds, max: 20 } }, flags: { malusSky: { sheet, owner: gundrik.id } } });
  if (coal) a.items.push({ id: `coal${n}`, name: "Coal", type: "trapping", system: { encumbrance: { value: coal }, quantity: { value: 1 } }, async update(p) { for (const [k, v] of Object.entries(p)) { const [, key] = k.split("."); this.system[key].value = v; } } });
  return a;
}
const flag = (a) => air.stateOf(a);
const coal = (a) => air.coalOn(a);
const wounds = (a) => a.system.status.wounds.value;
const throws = (...d) => V.test.throws(d);
const set = (a, more) => a.update({ "flags.world.malusAir": { up: true, feet: 100, power: "steam", at: 0, ...more } });
// a map with her on it, in the air, and people aboard her
function onMap(a, people = []) {
  const f = scene(`Sky ${n}`); canvas.scene = f; game.scenes.active = f;
  const c = token(f, a, 1000, 1000, { elevation: 34 });
  const tds = people.map((p, i) => { const t = token(f, p, 1000 + 100 * i, 1000, { elevation: 34 }); t.flags.world = { malusAboard: { craft: c.id, dx: 0, dy: 0 } }; return t; });
  return { f, c, tds };
}
const answer = async (ok, who) => { const g = given.filter((x) => !who || x.who === who).at(-1); return handlers.air_sail({ entry: { data: g.data }, actor: game.actors.find((a) => a.name === g.who), result: { ok, sl: ok ? 1 : -1 } }); };
beforeEach(() => { reset(); for (let i = game.actors.length - 1; i >= 0; i--) if (game.actors[i].type === "vehicle") game.actors.splice(i, 1); hurts.length = 0; V.test.table({ dice: [] }); game.scenes.active = null; game.combats.length = 0; for (const s of game.scenes) s.tokens.length = 0; });

test("which craft: airships and the War Balloon, never a gyrocopter or a cart", () => {
  assert.equal(F.takes(craft()), true);
  assert.equal(F.takes(craft("War Balloon")), true);
  assert.equal(F.takes(craft("Gyrocopter")), false);
  assert.equal(F.takes(gundrik), false);
});

test("where a hit lands: the DM's word, else what the map shows, else the side", () => {
  const a = craft(), { f, c } = onMap(a), foe = token(f, engineer, 1600, 1000);
  assert.deepEqual(F.hitPart(a, { roll: 5, from: "front", attacker: foe }), { part: "hull", from: "front", d100: 50 });
  assert.deepEqual(F.hitPart(a, { roll: 5, attacker: foe }), { part: "balloon", from: "side", d100: 50 });   // she has not moved: no heading
  c._source._movementHistory = [{ x: 800, y: 1000 }, { x: 1000, y: 1000 }];                                    // she moved east, at the foe
  assert.equal(F.hitPart(a, { roll: 5, attacker: foe }).from, "front");
  foe._source.x = foe.x = 200;
  assert.deepEqual(F.hitPart(a, { roll: 5, attacker: foe }), { part: "engine", from: "rear", d100: 50 });
  assert.match(F.told(a, F.hitPart(a, { roll: 5, attacker: foe })), /^It strikes Skyship \d+'s engine \(the dice reversed, 50, from the rear\)\.$/);
  foe.flags.world = { malusAboard: { craft: c.id } };                                                           // a blow from her own deck
  assert.equal(F.hitPart(a, { roll: 5, attacker: foe }).from, "side");
});

test("a Critical on the Engine and the Hull is kept on her sheet's flag and told with how to mend it", async () => {
  const a = craft("Airship (Medium)", { coal: 30 });
  await set(a);
  const engine = await F.critical(a, { part: "engine" });
  assert.match(engine, /^A Critical on Skyship \d+'s Engine \(1 now\): she is a quarter slower for each, and every Sail Test is -1 SL/);
  assert.match(engine, /Trade \(Engineering\), Difficult, mending Skyship \d+, engine/);
  assert.match(await F.critical(a, { part: "hull" }), /Hull \(1 now\): her cargo spills, 1 Enc a Round until it is mended/);
  assert.deepEqual([flag(a).crits.engine, flag(a).crits.hull], [1, 1]);
});

test("a Critical with no part known rolls the location chart in the open, on the side column", async () => {
  const a = craft();
  await set(a);
  throws(75);
  const line = await F.critical(a, {});
  assert.match(line, /^It strikes Skyship \d+'s hull \(1d100 = 75, from the side\)\. A Critical on Skyship \d+'s Hull/);
  assert.equal(flag(a).crits.hull, 1);
});

test("a Deck Critical on a map: everyone aboard gets the splinter Test, a PC's owed, an NPC's rolled", async () => {
  const a = craft();
  await set(a);
  onMap(a, [gundrik, engineer]);
  dice.push({ ok: false, sl: -2 });
  const line = await F.critical(a, { part: "deck" });
  assert.match(line, /Deck: splinters fly\. Gundrik owes a Challenging \(\+0\) Athletics Test on the deck/);
  assert.match(line, /Dwarf Engineer is struck by splinters: Dwarf Engineer hurt\./);
  assert.deepEqual(hurts, ["Dwarf Engineer: 5, roll, splinters"]);
  assert.equal(given.at(-1).who, "Gundrik Gimlisnev");
  assert.match(await answer(true), /Gundrik keeps clear of the splinters/);
});

test("a Balloon Critical lowers her ceiling and her token; the fourth brings her down", async () => {
  const a = craft();
  const { c } = onMap(a);
  await c.update({ elevation: 600 });   // 1,800 feet
  await set(a, { feet: 1800 });
  assert.match(await F.critical(a, { part: "balloon" }), /Balloon \(1 now\): she can reach no more than 1,500 feet, and sinks to it/);
  assert.equal(c._source.elevation, 500);
  await a.update({ "flags.world.malusAir.crits": { balloon: 3 } });
  assert.match(await F.critical(a, { part: "balloon" }), /Balloon \(4 now\): she can hold no height and sinks to the ground/);
  assert.deepEqual([c._source.elevation, flag(a).up, flag(a).down], [0, false, "sunk"]);
});

test("every hit once her Wounds are 0 is a Critical", () => {
  const a = craft();
  assert.equal(F.atZero(a, 0), true);
  assert.equal(F.atZero(a, 3), false);
  assert.equal(F.atZero(craft("Gyrocopter"), 0), false);
});

test("a flaming hit on the Hull with coal aboard starts a fire as strong as the Wounds it cost; no Ablaze Condition is left on her", async () => {
  const a = craft("Airship (Medium)", { coal: 30 });
  await set(a);
  assert.equal(await F.hit(a, { part: "deck", lost: 5, flaming: true }), "");
  assert.equal(await F.hit(a, { part: "hull", lost: 5, flaming: false }), "");
  const line = await F.hit(a, { part: "hull", lost: 5, flaming: true, what: "Flaming Bolt" });
  assert.match(line, /^Flaming Bolt sets the coal in Skyship \d+'s hull alight: 5 Ablaze\./);
  await wait();
  assert.equal(flag(a).fires.hull, 5);
  assert.equal(!!a.hasCondition("ablaze"), false);   // on the tracker the system's own Ablaze would burn her twice
  const dry = craft();
  await set(dry);
  assert.match(await F.hit(dry, { part: "hull", lost: 5, flaming: true }), /has no coal in her hull to catch/);
  assert.equal(flag(dry).fires.hull, 0);
});

test("a Round's end in a fight: the fire takes her Wounds and her coal, then the Fire Intensity d10s; a holed hull spills", async () => {
  const a = craft("Airship (Medium)", { coal: 30 });
  await set(a, { fires: { hull: 4 }, crits: { hull: 1 } });
  const { f, c } = onMap(a), fight = combat(f, [c]);
  throws(6, 3);   // Intense Burn, by 3
  fight.round = 2;
  await fire("updateCombat", fight, { round: 2 });
  await wait();
  const line = said.join("\n");
  assert.match(line, /Skyship \d+ burns: 4 Wounds off her \(16 of 20\), 4 Enc of coal gone \(26 left\)\./);
  assert.match(line, /Fire Intensity, hull \(6\): it burns hotter by 3, 7 Ablaze now\./);
  assert.match(line, /holed hull spills 1 Enc this Round: 1 of coal \(25 left\)/);
  assert.deepEqual([wounds(a), coal(a), flag(a).fires.hull], [16, 25, 7]);
  said.length = 0;
  await fire("updateCombat", fight, { round: 2 });   // the same Round is counted once
  await wait();
  assert.equal(said.length, 0);
  throws(9, 5);   // it spreads to the deck with 5
  fight.round = 3;
  await fire("updateCombat", fight, { round: 3 });
  await wait();
  assert.match(said.join("\n"), /spreads to the deck with 5 Ablaze: 5 Ablaze on the deck now/);
  assert.deepEqual([wounds(a), flag(a).fires.deck], [9, 5]);
  throws(1, 9, 2, 6);   // the hull's dies out; the deck's (2 - 1 = 1) dies down by 6
  fight.round = 4;
  await fire("updateCombat", fight, { round: 4 });
  await wait();
  assert.match(said.join("\n"), /is at 0 Wounds: every hit on her from now on is a Critical/);
  assert.deepEqual([wounds(a), flag(a).fires.hull, flag(a).fires.deck, !!a.hasCondition("ablaze")], [0, 0, 0, false]);
});

test("the canister: 2d10 off the blaze on a passed Test, then empty; a failed one keeps it full; a reroll of a passed one changes nothing", async () => {
  const a = craft("Airship (Medium)", { coal: 30 });
  await set(a, { fires: { hull: 15 } });
  const by = (o) => F.work({ who: "Gundrik", id: gundrik.id, op: "canister", vehicle: "", space: "campaign", ...o });
  assert.match(await by({ ok: false }), /could not bring the canister to bear.*still full \(2 canisters\)/);
  throws(11);
  assert.match(await by({ ok: true, again: true }), /empties a canister on the fire in Skyship \d+'s hull \(2d10 = 11\): 4 Ablaze left\. 1 canister left\./);
  assert.match(await by({ ok: true, again: true }), /first Test already did its work/);
  throws(9);
  assert.match(await by({ ok: true }), /\(2d10 = 9\): it is out\. 0 canisters left\./);
  assert.deepEqual([flag(a).fires.hull, flag(a).kit.canisters], [0, 0]);
  await a.update({ "flags.world.malusAir.fires": { hull: 3 } });
  assert.match(await by({ ok: true }), /has no canister left/);
});

test("the cloths: 1d10 off, six uses in all; two fires must be named; a balloon fire needs the climb first", async () => {
  const a = craft("Airship (Medium)", { coal: 30 });
  await set(a, { fires: { hull: 8, balloon: 3 }, crew: [gundrik.id] });
  const by = (o) => F.work({ who: "Gundrik", id: gundrik.id, op: "cloth", vehicle: "", space: "campaign", ok: true, ...o });
  assert.match(await by(), /More than one fire burns aboard Skyship \d+ \(hull 8, balloon 3\): name it/);
  throws(5);
  assert.match(await by({ notes: ["the cloth", "hull"] }), /damp cloth \(1d10 = 5\): 3 Ablaze left\. The cloths are good for 5 more uses\./);   // "> Test for" cuts the reason at its commas
  assert.match(await by({ vehicle: "balloon" }), /Gundrik is not up in Skyship \d+'s rigging/);
  assert.match(await F.work({ who: "Gundrik", id: gundrik.id, op: "rigging", ok: true, space: "campaign" }), /Gundrik is up in Skyship \d+'s rigging/);
  throws(7);
  assert.match(await by({ vehicle: "balloon" }), /fire in Skyship \d+'s balloon with a damp cloth \(1d10 = 7\): it is out/);
  assert.deepEqual([flag(a).fires.balloon, flag(a).rigging.length, flag(a).kit.used], [0, 0, 2]);
  assert.match(await F.work({ who: "Lambert", id: lambert.id, op: "cloth", ok: true, space: "sandbox" }), /No airship or War Balloon here is meant/);
  assert.equal(await F.work({ who: "Lambert", id: lambert.id, op: "rigging", ok: true, space: "campaign" }), "");   // a climb by someone on no airship: a ship's rigging, not hers
});

test("an evasive manoeuvre burns 1 Enc that Round, passed or failed, and not again on a reroll", async () => {
  const a = craft("Airship (Medium)", { coal: 2 });
  await set(a, { pilot: gundrik.id });
  const by = (o) => F.work({ who: "Gundrik", id: gundrik.id, op: "evasive", space: "campaign", ...o });
  assert.match(await by({ ok: false }), /An evasive manoeuvre forces Skyship \d+'s engine: 1 Enc of coal burned this Round, 1 left\./);
  assert.match(await by({ ok: true, again: true }), /first Test already did its work/);
  assert.equal(coal(a), 1);
  assert.match(await by({ ok: true }), /1 Enc of coal burned this Round, 0 left\..*is out of coal/);
  assert.match(await by({ ok: true }), /has no coal to force her engine with/);
  assert.equal(flag(a).power, "fins");
  assert.equal(await F.work({ who: "Lambert", id: lambert.id, op: "evasive", ok: true, space: "campaign" }), "");   // a cart's driver says "evasive" too
});

test("a Blast on her deck: an NPC's Dodge is rolled at the Blast's size, a PC's is owed and its harm waits for the roll", async () => {
  const a = craft();
  await set(a);
  const { f, c, tds } = onMap(a, [gundrik, engineer]), ashore = token(f, lambert, 1000, 1200);
  assert.equal(await F.deckDodge({ td: ashore, craft: c.id, rating: 3, amount: 9 }), null);   // not aboard her
  dice.push({ ok: true, sl: 1 });
  assert.deepEqual(await F.deckDodge({ td: tds[1], craft: c.id, rating: 5, amount: 9 }), { dodge: "spared", how: "a Difficult (-10)" });
  assert.match(rolled.at(-1), /Dwarf Engineer: Dodge difficult/);
  dice.push({ ok: false, sl: -1 });
  assert.deepEqual(await F.deckDodge({ td: tds[1], craft: c.id, rating: 1, amount: 9 }), { dodge: "failed", how: "an Average (+20)" });
  assert.deepEqual(await F.deckDodge({ td: tds[0], craft: c.id, rating: 3, amount: 9 }), { dodge: "owed", how: "a Challenging (+0)" });
  assert.deepEqual([given.at(-1).skill, given.at(-1).difficulty], ["Dodge", "challenging"]);
  assert.match(await answer(true), /Gundrik throws themselves clear of the Blast/);
  assert.equal(hurts.length, 0);
  assert.match(await answer(false), /Gundrik could not get clear of the Blast on the deck: Gundrik Gimlisnev hurt\./);
  assert.deepEqual(hurts, ["Gundrik Gimlisnev: 9, roll, the Blast"]);
});

test("a crash: everyone aboard takes Dexterity; an NPC who fails falls 20 yards, a PC's fall waits for their player's choice", async () => {
  const a = craft();
  await set(a);
  onMap(a, [gundrik, lambert, engineer]);
  dice.push({ ok: false, sl: -1 });
  const line = await F.crash(a.name, { space: "campaign" });
  assert.match(line, /^ok: Skyship \d+ strikes: everyone aboard takes a Challenging \(\+0\) Dexterity Test or goes overboard, a fall of 20 yards/);
  assert.match(line, /Gundrik owes the Dexterity Test.*Lambert owes the Dexterity Test.*Dwarf Engineer goes overboard: Dwarf Engineer hurt\./);
  assert.deepEqual(hurts, ["Dwarf Engineer: fall of 20 yards"]);
  assert.deepEqual([given.at(-1).characteristic, given.at(-1).difficulty], ["Dexterity", "challenging"]);
  assert.match(await answer(true, "Gundrik Gimlisnev"), /^Gundrik keeps aboard\.$/);
  const fell = await answer(false, "Lambert Georgroch");
  assert.match(fell, /Lambert failed and goes overboard\. Their player chooses, never you: the fall \("> Damage: Lambert Georgroch, fall of 20 yards"\), or a Fate point.*"> Do: fate Lambert Georgroch, missed".*"> Roll for Lambert: 2d10/);
  assert.deepEqual(hurts, ["Dwarf Engineer: fall of 20 yards"]);   // code moved and hurt no PC
  assert.deepEqual([flag(a).up, flag(a).down], [false, "crashed"]);
  assert.match(await F.crash(a.name, { space: "campaign" }), /^refused: Skyship \d+ is not in the air/);
});

test("a crash is only for one in the air, and no airship means the line is the land vehicles'", async () => {
  const a = craft();
  assert.match(await F.crash(a.name, { space: "campaign" }), /^refused: Skyship \d+ is not in the air/);
  assert.equal(await F.crash("Light Wagon", { space: "campaign" }), null);
});

test("a crash on a journey with no map asks the party the last call put aboard, and her crew", async () => {
  const a = craft("Airship (Medium)", { coal: 30 });
  await set(a, { wind: { strength: "light", direction: "tail", at: Math.floor(game.time.worldTime / 3600 / 6) } });
  await air.stage(a.name, { pcs: [gundrik, lambert], space: "campaign", driver: "Gundrik" });
  assert.deepEqual(flag(a).party, [gundrik.id, lambert.id]);
  const line = await F.crash(a.name, { space: "campaign" });
  assert.match(line, /Gundrik owes the Dexterity Test.*Lambert owes the Dexterity Test/);
});

test("the DM's own words in a travel call: a fire set and put out, a Critical, Rounds with no fight on", async () => {
  const a = craft("Airship (Medium)", { coal: 30 });
  await set(a);
  const by = async (o) => (await air.stage(a.name, { pcs: [gundrik], space: "campaign", driver: "Gundrik", ...o })).join("\n");
  assert.match(await by({ fire: "deck 3" }), /Skyship \d+'s deck burns: 3 Ablaze\./);
  await wait();
  assert.equal(flag(a).fires.deck, 3);
  throws(3);   // 3 - 1 = 2: steady
  assert.match(await by({ rounds: 1 }), /burns: 3 Wounds off her \(17 of 20\)\.[^]*Fire Intensity, deck \(3 - 1 = 2\): it holds at 3 Ablaze\.[^]*1 Round counted/);
  assert.match(await by({ fire: "deck 0" }), /The fire in Skyship \d+'s deck is out\./);
  assert.equal(flag(a).fires.deck, 0);
  assert.match(await by({ fire: "engine 2" }), /Say where and how strong/);
  assert.match(await by({ crit: "engine" }), /A Critical on Skyship \d+'s Engine \(1 now\)/);
  assert.match(await by({ crit: "wings" }), /Say which part/);
  assert.equal(flag(a).crits.engine, 1);
});

test("the DM's Ablaze Condition on her starts the fire in the hull where her coal is, and the Condition comes off again", async () => {
  const a = craft("Airship (Medium)", { coal: 30 });
  await set(a);
  await a.addCondition("ablaze", 3);
  await wait();
  assert.equal(flag(a).fires.hull, 3);
  assert.match(said.join("\n"), /sets? the coal in Skyship \d+'s hull alight: 3 Ablaze/);
  assert.equal(!!a.hasCondition("ablaze"), false);
});

test("the fight's own words: where it came from, 0 Wounds on an airship, a test line's reason", async () => {
  const VE = await load("vehicle-engine.js"), VD = await load("vehicle-drive.js");
  assert.deepEqual(VE.vehicleWord("from the front"), { part: "from the front" });
  assert.deepEqual(VE.vehicleWord("from behind"), { part: "from behind" });
  assert.deepEqual(VE.vehicleWord("moving"), { moving: true });
  assert.equal(VE.vehicleWord("from the bandit"), null);
  assert.deepEqual(VE.vehicleDown({ name: "Skyship", book: "dwarfs", air: true }).down, false);
  assert.match(VE.vehicleDown({ name: "Skyship", book: "dwarfs", air: true }).text, /every hit on her from now on is a Critical/);
  assert.equal(VE.vehicleDown({ name: "Gyrocopter", book: "dwarfs" }).down, true);
  assert.deepEqual(VD.workOn("the canister, deck"), { op: "canister", what: "deck" });
  assert.deepEqual(VD.workOn("mending the Skyship, engine"), { op: "mend", what: "Skyship, engine" });
  assert.equal(VD.workOn("good light"), null);
});

test("a fight's save leaves her pilot and crew as the journeys set them; the last coal burned in a fight puts her on her fins", async () => {
  const a = craft("Airship (Medium)", { coal: 2 });
  await set(a, { pilot: gundrik.id, crew: [], fires: { hull: 3 } });
  const { f, c } = onMap(a, [engineer]), fight = combat(f, [c]);   // an NPC with Sail stands on her token; the PC pilot has none
  throws(3);
  fight.round = 2;
  await fire("updateCombat", fight, { round: 2 });
  await wait();
  assert.deepEqual([flag(a).pilot, flag(a).crew], [gundrik.id, []]);
  assert.match(said.join("\n"), /2 Enc of coal gone \(0 left\)\.[^]*is out of coal/);
  assert.deepEqual([coal(a), flag(a).power], [0, "fins"]);
});

test("two Blasts on her deck owe a PC two Dodges, each with its own harm", async () => {
  const a = craft();
  await set(a);
  const { c, tds } = onMap(a, [gundrik]);
  await F.deckDodge({ td: tds[0], craft: c.id, rating: 5, amount: 9 });
  await F.deckDodge({ td: tds[0], craft: c.id, rating: 3, amount: 6 });
  const mine = given.filter((g) => g.who === "Gundrik Gimlisnev").slice(-2);
  assert.notEqual(mine[0].why, mine[1].why);
  assert.deepEqual(mine.map((g) => g.data.amount), [9, 6]);
});

test("on a map she answers to her sheet's name too, when her token wears another (the PC test's first run, 2026-12-30)", () => {
  const a = craft(), { c } = onMap(a);
  c.name = "Airship (Medium) (1)";
  assert.equal(air.takes(a.name, "campaign"), true);
  assert.equal(air.takes(a.name, "campaign", true), true);
  assert.equal(air.takes("Airship (Medium) (1)", "campaign"), true);
  assert.equal(air.takes("no such craft", "campaign"), false);
});

test("the DM's book-keeping (coal, a fire, Rounds) asks no pilot's skill; a flight still does (the PC test's second run, 2026-12-30)", async () => {
  const a = craft(); onMap(a, [lambert]);
  await set(a, {});
  const say = async (o) => (await air.stage(a.name, { pcs: [lambert], space: "campaign", driver: "Lambert", ...o })).join("\n");
  assert.doesNotMatch(await say({ coal: 30 }), /no advances in Sail/);
  assert.equal(air.coalOn(a), 30);
  assert.doesNotMatch(await say({ fire: "deck 3" }), /no advances in Sail/);
  assert.equal(air.stateOf(a).fires.deck, 3);
  throws(5, 5, 5);
  assert.doesNotMatch(await say({ rounds: 1 }), /no advances in Sail/);
  assert.match(await say({ hours: 1, power: "fins" }), /no advances in Sail/);
});
