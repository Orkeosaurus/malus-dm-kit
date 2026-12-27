// Tests for river boats in Foundry (driven vehicles #131, Build 3; brief project-files/briefs/driven-vehicles.md, "River boats"):
// malus-narrator/boat.js, boat-wreck.js and boat-river.js through mount.js, vehicle.js and aboard.js, against the small Foundry
// (small-foundry.mjs). Harm to people is the fight engine's (fight.test.mjs): here a stand-in writes down who was hurt and how. The
// rules alone are boat-engine.test.mjs. The real Foundry is the PC step's (dm-kit/build-test/vehicles/test-boats.mjs).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { actor, scene, token, combat, click, drag, ops, as, reset, wait, fire, said, whispers, given, rolled, dice, handlers, load, gm, dustin, riki } from "./small-foundry.mjs";

const ML = await load("move-limit.js");
ML.initMoveLimit();
const V = globalThis.MalusVehicle, Boat = globalThis.MalusBoat, E = Boat.engine;
const hurts = [];
globalThis.MalusFight = { hurt: async (td, words) => { hurts.push(`${td.name}: ${words}`); return { text: `${td.name} hurt.` }; } };
const gundrik = actor("Gundrik Gimlisnev", { type: "character", owners: ["u1"], species: "Dwarf", skills: { Row: 5, Swim: 5 }, move: 3 });
const lambert = actor("Lambert Georgroch", { type: "character", owners: ["u2"] });
for (const a of [gundrik, lambert]) a.system.characteristics = { ...a.system.characteristics, t: { value: 30, bonus: 1 } };
// a river sixteen squares wide, running south, dry ground west of x 1000 and east of x 2600
const WATER = [[[1000, 0], [2600, 0], [2600, 4000], [1000, 4000]]];
const river = (name, more = {}) => { const f = scene(name, { water: WATER, current: "s", ...more }); canvas.scene = f; game.scenes.active = f; return f; };
const SHEETS = { "Row Boat": [2, 5, 10, 35], "Fishing Skiff": [3, 8, 20, 40], "Typical Barge": [1, 1, 60, 45], "Patrol Boat": [1, 1, 120, 60] };
const boat = (name, sheet = "Row Boat", { owner = null } = {}) => {
  const [w, h, wounds, t] = SHEETS[sheet];
  const a = actor(name, { type: "vehicle", vehicle: { type: "water", move: 0 }, proto: { width: w, height: h }, owners: owner ? ["u1"] : [], status: { carries: { value: 60, max: 60 }, wounds: { value: wounds, max: wounds } },
    flags: { malusVehicle: { sheet, ...(owner ? { owner: owner.id, state: "with", space: "campaign" } : {}) } } });
  a.system.characteristics = { t: { value: t, bonus: Math.floor(t / 10) } };
  return a;
};
const state = (v) => Boat.stateOf(v.actor);
const wounds = (v) => v.actor.system.status.wounds.value;
const at = (t) => [t.x, t.y];
const inWater = (t) => t.flags.world?.malusSwim ?? null;
const aboard = (t) => t.flags.world?.malusAboard?.craft ?? null;
const rolls = (...n) => V.test.throws(n);
const newRound = async (c, round) => { c.round = round; c.turn = 0; await fire("updateCombat", c, { round, turn: 0 }); await wait(60); };
beforeEach(() => { reset(); hurts.length = 0; game.combats.length = 0; game.time.worldTime = 0; for (const s of game.scenes) s.tokens.length = 0; V.test.table({ dice: [] }); });
// a row boat by the west bank with two people in her, the first at her oars
async function rowedOut(name, folk = [gundrik, lambert]) {
  const f = river(name), v = token(f, boat(`${name} boat`), 1000, 1000), tds = folk.map((a, i) => token(f, a, 900, 1000 + 100 * i));
  for (const t of tds) await globalThis.MalusAboard.board(t, v);
  await click(dustin, gundrik, "boars", v);
  return { f, v, g: tds[0], l: tds[1] };
}

test("a row boat: Board, Take the oars, one more rows; she goes on water alone, further down the river than up it", async () => {
  const f = river("Ford"), v = token(f, boat("Otter"), 1000, 1000), g = token(f, gundrik, 900, 1000), l = token(f, lambert, 900, 1200);
  assert.ok(ops(gundrik, f).includes("getin"));
  await click(dustin, gundrik, "getin", v); await click(riki, lambert, "getin", v);
  assert.deepEqual([aboard(g), aboard(l)], [v.id, v.id]);
  assert.equal(await drag(dustin, v, { x: 1000, y: 1200 }), false, "nobody has her in hand");
  assert.match(V.test.refused().at(-1).line, /Nobody has Otter in hand: someone aboard presses Take the oars/);
  await click(dustin, gundrik, "boars", v);
  assert.match(said.at(-1), /^Gundrik took the oars of Otter\.$/);
  assert.ok(ops(lambert, f).includes("brow"));
  await click(riki, lambert, "brow", v);
  assert.match(said.at(-1), /Lambert took an oar of Otter \(2 at the oars\)/);
  assert.ok(ops(lambert, f).includes("brest"));
  await drag(dustin, v, { x: 1400, y: 1000 });
  assert.deepEqual([at(v), v.width, v.height], [[1300, 1200], 5, 2], "off the bank she comes round: her middle went 400, her ends hung over it");
  assert.ok(g.x >= 1300 && g.x < 1800, "they sit in her still");
  assert.equal(await drag(dustin, v, { x: 600, y: 1000 }), false);
  assert.match(V.test.refused().at(-1).line, /Otter has no way there: that is dry land/);
  const c = combat(f, [g, l]);
  assert.deepEqual(V.pacesOf(v), { walk: 8 });
  assert.equal(await drag(dustin, v, { x: 1300, y: 1800 }), false, "twelve yards down the river are over 8 x 1.3");
  assert.notEqual(await drag(dustin, v, { x: 1300, y: 1700 }), false, "ten yards are not");
  assert.ok(c.started);
});

test("against the river she makes less, and a Round of rowing without Row owes one Test", async () => {
  const f = river("Rapids"), v = token(f, boat("Pike"), 1500, 2000), l = token(f, lambert, 1500, 2000);
  await globalThis.MalusAboard.board(l, v);
  await click(riki, lambert, "boars", v);
  assert.match(said.at(-1), /took the oars of Pike \(no advances in Row/);
  combat(f, [l]);
  assert.equal(await drag(riki, v, { x: 1500, y: 1700 }), false, "six yards up a river that leaves her 5.6");
  await drag(riki, v, { x: 1500, y: 1900 });
  assert.deepEqual(at(v), [1500, 1900]);
  assert.equal(given.length, 1);
  assert.deepEqual([given[0].who, given[0].skill, given[0].asker], ["Lambert Georgroch", "Row", "boat_handling"]);
  await drag(riki, v, { x: 1500, y: 1800 });
  assert.equal(given.length, 1, "one a Round");
  assert.match(await handlers.boat_handling({ entry: given[0], actor: lambert, result: { ok: false, sl: -2 } }), /Lambert failed the Boat Handling Test \(-2 SL\) on Pike.*travel \{hazard/);
});

test("cast on land she lies on the nearest water, and her NPC crew has the oars; the DM moves her, never a player's boat", async () => {
  const f = river("Landing"), v = token(f, boat("Ferry"), 500, 1000), crew = [token(f, actor("Boatman", { skills: { Row: 10 } }), 500, 1000), token(f, actor("Mate"), 500, 1100)];
  const r = await V.team(f.id, v.id, []);
  assert.ok(!r.error, r.error);
  assert.match(r.line, /Ferry: 16 yards a Round|Ferry: 8 yards a Round/);
  assert.ok(v.x >= 1000, `on the water: ${at(v)}`);
  assert.match((await globalThis.MalusAboard.crew(f.id, v.id, crew.map((t) => t.id))).line, /Aboard Ferry: Boatman and Mate \(Boatman has her in hand\)/);
  assert.equal(Boat.rigOn(v).how, "oars");
  assert.equal(Boat.rigOn(v).rowers.length, 1, "her own hands row");
  assert.equal(V.npcDrives(v), true);
  await globalThis.MalusAboard.letGo(v);
  assert.match(await V.moveLine(f, { who: "Ferry", to: "the bend" }, async () => "ok"), /nobody has Ferry in hand/);
});

test("getting off is for dry ground; a jump is a Swim Test, and someone who cannot swim drowns a Wound a Round", async () => {
  const { f, v, g, l } = await rowedOut("Deep");
  assert.ok(!ops(lambert, f).includes("bjump"), "the bank is beside her");
  await drag(dustin, v, { x: 1700, y: 1000 });
  assert.ok(ops(lambert, f).includes("bjump") && !ops(lambert, f).includes("getoff"), ops(lambert, f).join());
  assert.equal(await drag(riki, l, { x: 700, y: 1000 }), false, "nor over the water by a drag");
  const c = combat(f, [g, l]);
  await click(riki, lambert, "bjump", v);
  assert.match(said.at(-1), /Lambert jumped off Deep boat into the water\. Lambert is in the water and cannot swim: 1 Round on the breath they took, then 1 Wound each Round/);
  assert.deepEqual([aboard(l), inWater(l).under], [null, true]);
  assert.ok(whispers.some((w) => /you cannot swim/.test(w.content)));
  await newRound(c, 2);
  assert.deepEqual([hurts, inWater(l).air], [[], 0], "a breath taken in time lasts a Round for each Toughness Bonus");
  await newRound(c, 3);
  assert.deepEqual(hurts, ["Lambert Georgroch: 1, ignores armour and toughness, drowning"]);
  await click(dustin, gundrik, "bjump", v);
  assert.deepEqual([given.at(-1).skill, given.at(-1).asker, inWater(g).under], ["Swim", "boat_swim", false]);
  assert.match(await handlers.boat_swim({ entry: given.at(-1), actor: gundrik, result: { ok: false, sl: -3 } }), /Gundrik goes under \(-3 SL\): 1 Round on the breath they took/);
  assert.equal(inWater(g).under, true);
  await l.update({ x: 600, y: 1000 }); await wait();
  assert.equal(inWater(l), null, "on dry ground");
  assert.match(said.at(-1), /Lambert is out of the water/);
});

test("holed in a fight she fills each Round, everyone is warned once, and then she goes down with two in the water", async () => {
  const { f, v, g, l } = await rowedOut("Sinking"), c = combat(f, [g, l]);
  assert.match(await Boat.hole(v.actor, 20), /Sinking boat is holed and fills: each Round adds to the clock/);
  await newRound(c, 2);
  assert.deepEqual([state(v).fill, state(v).warned], [20, true]);
  assert.match(said.at(-1), /is going down \(20 of 35\): at this Round's end/);
  assert.equal(whispers.filter((w) => /Jump in the water/.test(w.content)).length, 2, "both players are told to jump");
  assert.equal(E.handling({ how: "oars", state: state(v) }).modifier, -10, "a turn of water");
  await newRound(c, 3);
  assert.equal(state(v).sunk, true);
  assert.deepEqual([v.hidden, aboard(g), aboard(l)], [true, null, null]);
  assert.match(said.join("\n"), /Sinking boat goes down\. In the water: Gundrik and Lambert/);
  assert.deepEqual([inWater(g).under, inWater(l).under], [false, true]);
  assert.equal(inWater(l).air, 1, "warned, their breath is whole: this Round's end takes none of it");
  for (const t of [g, l]) assert.ok(Boat.waterOn(f).length && t.x >= 1000 && t.x < 2600, `${t.name} is in the river`);
  assert.notDeepEqual(at(g), at(l));
});

test("out of a fight a minute a point by the world's clock, stopped one short however long the DM lets pass; bailing and a patch", async () => {
  const { v } = await rowedOut("Leak");
  await Boat.hole(v.actor, 1);
  game.time.worldTime = 180; await Boat.minutes();
  assert.equal(state(v).fill, 3);
  await click(dustin, gundrik, "bbail", v);
  assert.deepEqual([given.at(-1).characteristic, given.at(-1).asker], ["Strength", "boat_bail"]);
  await handlers.boat_bail({ entry: given.at(-1), actor: gundrik, result: { ok: true, sl: 2 } });
  assert.equal(state(v).fill, 1);
  await click(dustin, gundrik, "bbail", v);
  assert.match(said.at(-1), /Gundrik is bailing already: a minute/);
  v.actor.system.status.wounds.value = 4;
  rolls(5);
  const line = await V.mend({ who: "Lambert Georgroch", id: "x", op: "patch", vehicle: "Leak boat", skill: "Trade (Boatbuilding)", ok: true, sl: 1 });
  assert.match(line, /Lambert patched Leak boat in 20 minutes.*5 Wounds back, 9 of 10/);
  assert.deepEqual([state(v).holes, state(v).fill, state(v).patched], [[], 21, true]);
  await Boat.hole(v.actor, 1);
  game.time.worldTime += 86400; await Boat.minutes();
  assert.deepEqual([state(v).fill, state(v).sunk], [34, false], "a day passed at once does not drown them unasked");
  assert.match(said.at(-1), /going down \(34 of 35\): within the minute/);
  game.time.worldTime += 60; await Boat.minutes();
  assert.equal(state(v).sunk, true);
});

test("rocks: Damage, aground on 01-20, holed on 01-50; aground she takes no water and goes nowhere till she is pulled off", async () => {
  const { v } = await rowedOut("Rocks");
  rolls(10, 40);
  const [line] = await Boat.river.hazard("Rocks boat", { hazard: "rocks", pcs: [gundrik, lambert] });
  assert.match(line, /Rocks boat and rocks: Rocks boat takes 15 Damage to her hull.*Aground on 01-20: 10\..*is hard aground.*Holed on 01-50: 40\..*is holed/);
  assert.deepEqual([state(v).aground, state(v).holes], [true, [1]]);
  assert.equal(E.shipsBy(state(v), false), 0);
  assert.match(Boat.stuck(v), /is aground/);
  await click(riki, lambert, "bpull", v);
  assert.equal(given.at(-1).asker, "boat_pull");
  assert.match(await handlers.boat_pull({ entry: given.at(-1), actor: lambert, result: { ok: true, sl: 1 } }), /Lambert hauls Rocks boat free.*Her hole is still open/);
  assert.equal(state(v).aground, false);
  assert.deepEqual((await Boat.river.hazard("Rocks boat", { hazard: "boom", pcs: [] }))[0], 'hazard for Rocks boat: "debris", "rocks", "shallows", "oars".', "she has no sail");
});

test("a hit finds a part: someone aboard, or her hull with a Critical drawn from the owned tables and put on her sheet", async () => {
  const { v } = await rowedOut("Struck");
  rolls(5, 2);
  assert.match(await Boat.hit(v.actor, { damage: 9, why: "a bolt" }), /It strikes Lambert instead/);
  assert.deepEqual(hurts, ["Lambert Georgroch: 9, roll, a bolt"]);
  assert.equal(wounds(v), 10);
  rolls(50);
  assert.match(await Boat.hit(v.actor, { damage: 7 }), /takes 7 Damage to her hull, 4 Wounds: 6 of 10 left/);
  const cracked = { name: "Sprung plank", toObject: () => ({ name: "Sprung plank", type: "critical", system: { description: { value: "<p>Splinters (1), Holed (2)</p>" } } }) };
  cracked.system = cracked.toObject().system;
  game.tables = { getName: (n) => (n === "Critical Hits - Hull" ? { name: n, formula: "1d10", results: [{ range: [1, 3], name: "Loose anchor", documentUuid: "x.1" }, { range: [4, 10], name: "Sprung plank", documentUuid: "x.2" }] } : null) };
  globalThis.fromUuid = async (u) => (u === "x.2" ? cracked : null);
  try {
    rolls(7, 1);
    const line = await Boat.critical(v.actor, { loc: "hull" });
    assert.match(line, /A Critical on Struck boat, hull: Sprung plank\. It is on her sheet.*Splinters \(1\).*is holed/);
    assert.ok(v.actor.items.some((i) => i.name === "Sprung plank"));
    assert.deepEqual([state(v).holes, hurts.at(-1)], [[2], "Gundrik Gimlisnev: 9, roll, splinters"]);
    rolls(3);
    assert.match(await Boat.critical(v.actor, { loc: "hull" }), /she has nothing there that breaks/, "a row boat has no anchor");
  } finally { delete game.tables; delete globalThis.fromUuid; }
  assert.match(await Boat.critical(v.actor, { loc: "steering" }), /Her steering is broken/);
  assert.equal(state(v).rudderless, true);
});

test("a Critical that takes her oars or her sail: only one with no other way left drifts", async () => {
  const row = (name) => ({ name, formula: "1d10", results: [{ range: [1, 10], name }] });
  game.tables = { getName: (n) => ({ "Critical Hits - Oars": { ...row("Shattered Oars"), name: n }, "Critical Hits - Rigging": { ...row("Mast Shattered"), name: n } })[n] ?? null };
  try {
    const { v } = await rowedOut("Oarless");
    rolls(5);
    assert.match(await Boat.critical(v.actor, { loc: "oars" }), /Her oars are gone: Oarless boat only drifts/, "a row boat");
    const ship = { ...v.actor, name: "Wolf of the Sea", system: { ...v.actor.system, details: { move: { sail: { value: 7 }, oars: { value: 4 } } } }, flags: { world: {} } };
    const has = async (loc, re) => { rolls(5); assert.match(await Boat.critical(ship, { loc }), re, loc); };
    await has("oars", /Her oars are gone: .* has only her sail until she has others/);
    await has("rigging", /Her sail and rigging are gone: .* only drifts until she is rigged again/);
  } finally { delete game.tables; }
});

test("a shot: small arms trouble the timbers little, but may strike someone aboard; a big gun keeps the part it found", async () => {
  const { v } = await rowedOut("Shot");
  rolls(3, 1);
  assert.match((await Boat.shot(v.actor, { damage: 8, what: "Bow", small: true })).text, /strikes Gundrik instead/);
  rolls(60);
  assert.match((await Boat.shot(v.actor, { damage: 8, what: "Bow", small: true })).text, /Bow does the timbers of Shot boat no harm/);
  rolls(12);
  assert.deepEqual(await Boat.shot(v.actor, { damage: 20, what: "Cannon", small: false }), { part: "oars" });
  assert.equal(wounds(v), 10);
});

test("fire: a Wound a Round for each Ablaze, each part's own d10, out when it dies", async () => {
  const { f, v, g, l } = await rowedOut("Burning"), c = combat(f, [g, l]);
  assert.match(await Boat.ablaze(v.actor, 2, "hull"), /Burning boat burns: 2 Ablaze in the hull/);
  assert.ok(v.actor.statuses.has("ablaze"));
  rolls(6, 3);                                                       // it grows by 3
  await newRound(c, 2);
  assert.deepEqual([wounds(v), state(v).fires], [8, { hull: 5 }]);
  rolls(1, 9);                                                       // it dies down by 9
  await newRound(c, 3);
  assert.deepEqual([wounds(v), state(v).fires, v.actor.statuses.has("ablaze")], [3, {}, false]);
  await Boat.ablaze(v.actor, 1, "hull");
  await fire("deleteActiveEffect", { parent: v.actor, statuses: new Set(["ablaze"]) }); await wait();
  assert.deepEqual([state(v).fires, said.at(-1)], [{}, "The fire on Burning boat is out."], "put out by hand");
});

test("a barge is her own deck: a marker at the tiller, taken by whoever stands beside it and left when they walk off", async () => {
  const f = scene("Barge deck"); canvas.scene = f; game.scenes.active = f;
  const a = boat("Berta", "Typical Barge"), r = await Boat.moor(f.id, a, { x: 1500, y: 1500 });
  assert.match(r.line, /"Barge deck" is the deck of Berta: the marker at the tiller is the boat herself/);
  const v = f.tokens.get(r.id), g = token(f, gundrik, 1400, 1500), l = token(f, lambert, 600, 600);
  assert.equal((await Boat.moor(f.id, a, { x: 0, y: 0 })).id, v.id, "one marker");
  assert.ok(ops(gundrik, f).includes("btiller") && !ops(gundrik, f).includes("getin"), ops(gundrik, f).join());
  assert.ok(!ops(lambert, f).includes("btiller"));
  await click(dustin, gundrik, "btiller", v);
  assert.match(said.at(-1), /Gundrik took the tiller of Berta \(no Sail/);
  assert.equal(await drag(dustin, v, { x: 1700, y: 1500 }), false);
  assert.match(V.test.refused().at(-1).line, /The marker of Berta stays at her tiller/);
  assert.equal(Boat.aboard(v).length, 2, "all on the deck are aboard");
  assert.deepEqual(Boat.asked("Lambert", f).who, "Gundrik", "whoever steers makes her Test");
  await drag(dustin, g, { x: 900, y: 1500 });
  assert.match(said.at(-1), /Gundrik let go of Berta/);
  assert.equal(globalThis.MalusAboard.driverOf(v), null);
  assert.match(await V.moveLine(f, { who: "Berta", to: "x" }, async () => "ok") ?? "none", /none/, "nor does the DM move her");
  assert.equal(l.x, 600);
});

test("a Boat Handling line finds the person, the skill and what counts", async () => {
  const { f, v } = await rowedOut("Handled");
  await click(riki, lambert, "brow", v);
  await Boat.critical(v.actor, { loc: "steering" });
  const b = Boat.asked("Lambert", f);
  assert.deepEqual([b.who, b.name, b.modifier], ["Gundrik", "Row", -30], "Lambert has no Row, so he helps nobody");
  assert.match(b.notes.join("; "), /-30 for her broken steering.*Gundrik makes it for Handled boat/);
  assert.equal(Boat.asked("Riki", f), null);
});

test("two boats meet: the driver's Tests, and each hull takes the other's rating and the Move of the one that came", async () => {
  const { f, v, g, l } = await rowedOut("Ram", [gundrik]);
  assert.equal(l, undefined);
  const x = token(f, boat("Smuggler"), 1000, 400), rower = token(f, actor("Rower", { skills: { Row: 5 } }), 1000, 400);
  await globalThis.MalusAboard.crew(f.id, x.id, [rower.id]);
  const c = combat(f, [rower, g]);
  await fire("updateCombat", c, { turn: 0 });
  dice.push({ ok: true, sl: 2 });
  v.x = v._source.x = 1000; v.y = v._source.y = 1000;
  await V.wreck.ramLine(x, v).then((r) => assert.ok(!r.error || /not in the path/.test(r.error), r.error));
  assert.ok(rolled.every((s) => !/Drive/.test(s)), "no Drive on the water");
});

test("a Stage on the river: the wind in the open, the Test, the miles; a very strong side wind unanswered takes the rig and heels her", async () => {
  const f = river("Reach"), v = token(f, boat("Swift", "Fishing Skiff"), 1500, 1000), s = token(f, actor("Skipper", { skills: { Sail: 10 } }), 1500, 1000);
  await globalThis.MalusAboard.crew(f.id, v.id, [s.id]);
  assert.equal(Boat.rigOn(v).how, "sail");
  assert.ok(Boat.river.takes("Swift") && Boat.river.takes("barge") && !Boat.river.takes("coach"));
  assert.match(Boat.river.plan("barge", { river: "down", miles: 40 }).line, /By a hired barge \(Move 8.*10\.4 miles an hour down the river, so 40 miles take 3\.8 hours/);
  assert.match(Boat.river.plan("Swift", { river: "up", miles: 21, pcs: [gundrik] }).line, /By Swift, under sail: Move 6, 4\.2 miles an hour up the river.*about 5 hours.*Skipper has her in hand/);
  dice.push({ ok: true, sl: 1 }); rolls(5, 5);                       // bracing, from the side
  let line = (await Boat.river.stage("Swift", { river: "down", hours: 10, stage: 1, pcs: [gundrik] })).join(" ");
  assert.match(line, /The wind: a bracing side wind\..*Swift makes 8\.1 miles an hour, 81 miles in 10 hours under way \(\+30% for the river, \+5% for the wind, tacked\)\. Skipper brings Swift safely/);
  dice.push({ ok: false, sl: -2 }); rolls(3, 9);                     // no change, now from ahead
  line = (await Boat.river.stage("Swift", { river: "down", hours: 10, stage: 2, pcs: [gundrik] })).join(" ");
  assert.match(line, /a bracing head wind.*failed the Test \(-2 SL\).*travel \{hazard: "debris" \| "rocks"/);
  dice.push({ ok: true, sl: 0 }); rolls(1, 1);                       // a calm: she drifts
  line = (await Boat.river.stage("Swift", { river: "down", hours: 10, stage: 1, pcs: [gundrik] })).join(" ");
  assert.match(line, /a calm.*only drifts, 1\.5 miles an hour, 15 miles/);
  dice.push({ ok: false, sl: -1 }, { ok: false, sl: -1 }, { ok: true, sl: 1 }); rolls(10, 5);
  line = (await Boat.river.stage("Swift", { river: "down", hours: 10, stage: 1, pcs: [gundrik] })).join(" ");
  assert.match(line, /The wind tears the sail and rigging off Swift.*heels over.*cannot right Swift.*brings Swift upright/);
  assert.equal(state(v).torn, true);
  assert.match((await Boat.river.stage("Swift", { river: "down", hours: 10, stage: 2, pcs: [gundrik] })).join(" "), /Swift needs 2 at her oars, and has 1: ask the players who rows/, "a skiff has oars too; code puts no player's character to them");
  assert.match((await Boat.river.stage("Swift", { river: "down", hours: 10, stage: 2, pcs: [gundrik], driver: "Skipper, Gundrik" })).join(" "), /She is rowed.*Gundrik handles Swift this Stage and owes/);
});

test("past righting nobody goes down unasked: each player aboard is told to jump, and the next minute takes her", async () => {
  const { v, g, l } = await rowedOut("Keeling"), before = whispers.length;
  dice.push(...Array(3).fill({ ok: false, sl: -1 }));
  const s = token(v.parent, actor("Bargee", { skills: { Row: 30 } }), 1000, 1000);
  await globalThis.MalusAboard.letGo(v); await globalThis.MalusAboard.crew(v.parent.id, v.id, [s.id]);
  const W = await load("boat-wreck.js"), line = await W.keel(Boat.rigOn(v));
  assert.match(line, /heels over.*(?:cannot right.*){3}is past righting and goes down within the minute\. Each player aboard is told to jump now/);
  assert.deepEqual([state(v).sunk, state(v).heeled, aboard(l)], [false, true, v.id]);
  assert.equal(whispers.slice(before).filter((w) => /Jump in the water/.test(w.content)).length, 2);
  assert.match((await Boat.river.stage("Keeling boat", { river: "down", hours: 5, stage: 2, pcs: [] })).join(), /is past righting/);
  game.time.worldTime += 60; await Boat.minutes();
  assert.deepEqual([state(v).sunk, aboard(g), aboard(l), inWater(l).under], [true, null, null, true]);
});

test("holed on a journey, with no token of theirs aboard, the travellers are warned by the clock and named as she goes down", async () => {
  river("Far away");
  const a = boat("Wanderer", "Row Boat", { owner: gundrik });
  a.flags.world.malusVehicle.driver = gundrik.id;
  rolls(90, 10);
  assert.match((await Boat.river.hazard("Wanderer", { hazard: "rocks", pcs: [gundrik, lambert] }))[0], /is holed/);
  game.time.worldTime += 7200; await Boat.minutes();
  assert.match(said.at(-1), /Wanderer is going down \(34 of 35\): within the minute\. Each player aboard is told .*stop here and ask each what they do/);
  assert.equal(whispers.filter((w) => /say now that you jump/.test(w.content)).length, 2);
  game.time.worldTime += 60; await Boat.minutes();
  assert.match(said.at(-1), /Wanderer goes down\. In the water: Gundrik and Lambert/);
  assert.equal(given.at(-1).asker, "boat_swim");
  a.flags.world.malusVehicle.owner = null; a.name = "gone";
});

test("a boat that went down does not come along to the next map, and a barge's marker stays where her deck was opened", async () => {
  const sunk = boat("Gundrik's Wreck", "Row Boat", { owner: gundrik }), barge = boat("Gundrik's Barge", "Typical Barge", { owner: gundrik });
  sunk.flags.world.malusBoat = { sunk: true };
  const f = river("Barge at the quay"), m = await Boat.moor(f.id, barge, { x: 1500, y: 1500 }), g = token(f, gundrik, 900, 1000), v = f.tokens.get(m.id);
  await V.arrive(g);
  assert.deepEqual(at(v), [1500, 1500], "her marker is at the tiller still");
  assert.ok(!f.tokens.some((t) => t.actorId === sunk.id));
  assert.ok(!ops(gundrik, f).includes("vbring"), ops(gundrik, f).join());
  assert.match((await Boat.moor(f.id, Object.assign(boat("Old hulk", "Typical Barge"), {}), { x: 0, y: 0 })).line, /is the deck of Old hulk/);
  const next = river("Downstream"), g2 = token(next, gundrik, 900, 1000);
  await V.arrive(g2);
  assert.ok(!next.tokens.some((t) => t.actorId === barge.id || t.actorId === sunk.id));
  for (const a of [sunk, barge]) { a.flags.world.malusVehicle.owner = null; a.name = "gone"; }
});

test("pulling her off: a PC helps by their own button alone, the DM's friendly hands by themselves, a foe never", async () => {
  const { f, v } = await rowedOut("Mud");
  gundrik.system.characteristics.s = { value: 40, bonus: 4 };
  token(f, actor("Bargehand"), 900, 1200).disposition = 0;
  token(f, actor("Cutthroat"), 900, 1300).disposition = -1;
  await v.actor.update({ "flags.world.malusBoat": { aground: true } });
  const carried = Boat.rigOn(v).load.load;
  await click(dustin, gundrik, "bpull", v);
  assert.equal(given.at(-1).modifier, 10 - carried, "the hand on the bank alone: nobody said that Lambert pulls");
  await click(riki, lambert, "bhaul", v);
  assert.match(said.at(-1), /Lambert stands ready to help pull Mud boat off/);
  assert.ok(!ops(lambert, f).includes("bhaul") && ops(lambert, f).includes("bpull"));
  await click(dustin, gundrik, "bpull", v);
  assert.equal(given.at(-1).modifier, 20 - carried);
  await handlers.boat_pull({ entry: given.at(-1), actor: gundrik, result: { ok: true, sl: 1 } });
  assert.deepEqual([state(v).aground, state(v).haulers], [false, []]);
});

test("a barge is cover for those on her deck, from off it alone", async () => {
  const f = river("Broadside"), a = boat("Berthold", "Patrol Boat"), m = await Boat.moor(f.id, a, { x: 700, y: 700 }), g = token(f, gundrik, 600, 700), swimmer = token(f, actor("Marsh thing"), 1500, 700), mate = token(f, actor("Warden"), 500, 700);
  const cover = globalThis.MalusVehicle.wreck.coverFor;
  assert.deepEqual([cover(g, swimmer)?.mod, cover(g, swimmer)?.v.id, cover(g, mate), cover(swimmer, g)], [-20, m.id, null, null]);
  const { v, g: rower } = await rowedOut("Low");
  assert.equal(v.parent.name === "Low" && cover(rower, null), null, "a row boat hides nobody");
});

test("a player's Stage is owed in their window, and its result words the miles", async () => {
  const a = boat("Gundrik's Row Boat", "Row Boat", { owner: gundrik });
  river("Elsewhere");
  a.flags.world.malusVehicle.driver = gundrik.id;
  const line = (await Boat.river.stage("Gundrik's Row Boat", { river: "up", hours: 5, stage: 1, pcs: [gundrik, lambert] })).join(" ");
  assert.match(line, /She is rowed.*Gundrik handles Gundrik's Row Boat this Stage and owes a Challenging \(\+0\) Boat Handling Test/);
  assert.equal(given.at(-1).skill, "Row");
  assert.match(await handlers.boat_stage({ entry: given.at(-1), actor: gundrik, result: { ok: true, sl: 1 } }), /makes 2\.8 miles an hour, 14 miles in 5 hours under way \(-30% for the river\)\. Gundrik brings/);
  a.flags.world.malusVehicle.owner = null; a.name = "gone";
});

test("an owned boat comes along where there is water, and is moored where there is none", async () => {
  const a = boat("Gundrik's Coracle", "Row Boat", { owner: gundrik });
  const dry = scene("Field"); canvas.scene = dry; game.scenes.active = dry;
  let g = token(dry, gundrik, 500, 500);
  await V.arrive(g);
  assert.equal(a.flags.world.malusVehicle.state, "left");
  assert.match(said.at(-1), /Gundrik's Coracle \(Gundrik's\) is moored at the nearest bank: this map has no water/);
  const f = river("Quay"); g = token(f, gundrik, 900, 1000);
  assert.ok(ops(gundrik, f).includes("vbring"), ops(gundrik, f).join());
  await click(dustin, gundrik, "vbring", a);
  const v = f.tokens.find((t) => t.actorId === a.id);
  assert.ok(v && v.x >= 1000 && v.x < 2600, "on the water beside them");
});

test("the boom: a Dodge, or it strikes and may sweep someone over the side, unready and into the river", async () => {
  const f = river("Boom"), v = token(f, boat("Heron", "Fishing Skiff"), 1500, 1000), l = token(f, lambert, 1500, 1000);
  await globalThis.MalusAboard.board(l, v);
  rolls(1);
  assert.match((await Boat.river.hazard("Heron", { hazard: "boom", pcs: [lambert] }))[0], /Heron and .*boom.*The boom swings at Lambert: a Challenging \(\+0\) Dodge/);
  assert.match(await handlers.boat_boom({ entry: given.at(-1), actor: lambert, result: { ok: false, sl: -1 } }), /The boom catches Lambert\. .*owes a Challenging \(\+0\) Athletics Test/);
  assert.match(hurts.at(-1), /^Lambert Georgroch: \d+, roll, the boom$/);
  assert.match(await handlers.boat_keep({ entry: given.at(-1), actor: lambert, result: { ok: false, sl: -1 } }), /Lambert is swept off Heron\. Lambert is in the water and cannot swim: caught unready/);
  assert.deepEqual([aboard(l), inWater(l).under, inWater(l).air], [null, true, 0]);
});

test("bought: the Death on the Reik Companion's price and numbers on the Sea of Claws sheet, on the water beside its buyer; its broken parts mended before its Wounds; sold", async () => {
  const src = { name: "Rowboat", type: "vehicle", img: "rowboat.webp", items: [], flags: {}, prototypeToken: { width: 1, height: 1, texture: { src: "rowboat.webp" } }, system: { status: { carries: { value: 1 }, wounds: { value: 0, max: 5 } }, characteristics: { t: { value: 5 } }, details: {} } };
  const barge = { ...structuredClone(src), name: "Barge" };
  game.packs.set("wfrp4e-soc.actors", { getIndex: async () => [{ _id: "r1", name: "Rowboat", type: "vehicle", system: { details: {} } }, { _id: "b1", name: "Barge", type: "vehicle", system: { details: {} } }], getDocument: async (id) => ({ toObject: () => structuredClone(id === "b1" ? barge : src) }) });
  assert.deepEqual(await V.sheetFor("row boat"), { pack: "wfrp4e-soc.actors", id: "r1", name: "Row Boat", gc: 6, enc: 0, rarity: "common", from: Boat.PACK_TITLE ?? (await V.sheetFor("row boat")).from });
  const f = river("Boatyard"), made = [], create = Actor.create; token(f, gundrik, 900, 1000);
  Actor.create = async (d) => { made.push(structuredClone(d)); return create(d); };
  const a = await V.paid({ vehicle: { pack: "wfrp4e-soc.actors", id: "r1", name: "Row Boat" }, actor: gundrik.id });
  assert.equal(a.name, "Gundrik's Row Boat");
  Actor.create = create;
  const { system: sys, items, prototypeToken: pt } = made[0];
  assert.deepEqual([sys.status.wounds.max, sys.characteristics.t.initial, sys.status.carries.max, items.map((i) => i.type), pt.texture.src, [pt.width, pt.height]], [10, 35, 60, ["vehicleRole"], V.engine.PICTURES["Row Boat"].img, [2, 5]]);
  const v = f.tokens.find((t) => t.actorId === a.id);
  assert.ok(v && v.x >= 1000 && Math.max(v.width, v.height) === 5, "on the river");
  assert.match(said.at(-1), /Gundrik.*'s Row Boat is theirs: "Gundrik's Row Boat" was made from the/);
  await Boat.critical(a, { loc: "steering" });
  await a.update({ "system.status.wounds.value": 3 });
  const mend = (where = "") => V.mend({ who: "Gundrik Gimlisnev", id: `m${Math.random()}`, op: "mend", vehicle: a.name + where, skill: "Trade (Boatbuilding)", ok: true, sl: 2 });
  globalThis.Roll = class { async evaluate() { this.total = 4; return this; } async toMessage() {} };
  await Boat.hole(a, 1);
  assert.match(await mend(), /Gundrik mended the steering of Gundrik's Row Boat in 4 hours.*Pass the time/);
  assert.deepEqual([Boat.stateOf(a).rudderless, a.system.status.wounds.value], [false, 3]);
  assert.match(await mend(), /cannot mend the hull of Gundrik's Row Boat in the water.*nothing changed/);
  assert.deepEqual([Boat.stateOf(a).holes, a.system.status.wounds.value], [[1], 3]);
  assert.match(await mend(" on the slipway"), /mended the hull of Gundrik's Row Boat/);
  assert.match(await mend(" on the slipway"), /mended Gundrik's Row Boat in 4 hours: 4 Wounds back, 7 of 10/, "1d10 Wounds, whatever the SL");
  assert.deepEqual([Boat.stateOf(a).holes, a.system.status.wounds.value], [[], 7]);
  const b = await V.paid({ vehicle: { pack: "wfrp4e-soc.actors", id: "b1", name: "Typical Barge" }, actor: gundrik.id });
  assert.ok(!f.tokens.some((t) => t.actorId === b.id), "a barge is no token on another map");
  assert.match(said.at(-1), /She is a map of her own: open \{place, map: "river-barge", boat: "Gundrik's Typical Barge"\}/);
  assert.equal(V.forSale(gundrik, "typical barge").gc, 225);
  await V.sold(gundrik, a.id); await V.sold(gundrik, b.id);
  assert.ok(!f.tokens.some((t) => t.actorId === a.id && !t.hidden), "put away with her sheet");
});

test("each of the DM's boats keeps its own Wounds: a new token is not linked to the book's sheet, and one that went down is no other's fate", async () => {
  const sheet = (a) => { a.toObject = () => structuredClone({ name: a.name, type: a.type, flags: a.flags, system: a.system, prototypeToken: { actorLink: true }, items: [{ type: "vehicleRole" }] }); return a; };
  const old = sheet(boat("Skiff", "Fishing Skiff"));
  delete old.flags.world.malusVehicle; old.system.details.move = { sail: { value: 3 } }; old.system.status.wounds = { value: 14, max: 14 };
  await V.redress(old);
  assert.deepEqual([old.prototypeToken.actorLink, old.prototypeToken.width, old.system.details.move.sail.value, old.system.status.wounds.max, old.flags.world.malusVehicle.sheet], [false, 3, 6, 20, "Fishing Skiff"], "an older sheet gets DotR's numbers too");
  await old.update({ "system.status.wounds.value": 0, "flags.world.malusBoat": { sunk: true } });
  await V.redress(old);
  assert.deepEqual([Boat.stateOf(old).sunk, old.system.status.wounds.value], [false, 20], "cast again, she is the next skiff");
  const own = boat("Gundrik's Wreck", "Row Boat", { owner: gundrik });
  own.flags.world.malusBoat = { sunk: true };
  await V.redress(own);
  assert.equal(Boat.stateOf(own).sunk, true, "a player's own stays down");
  const f = scene("Two decks"), links = [], make = f.createEmbeddedDocuments; canvas.scene = f; game.scenes.active = f;
  f.createEmbeddedDocuments = function (kind, list) { links.push(...list.map((d) => d.actorLink)); return make.call(this, kind, list); };
  await Boat.moor(f.id, boat("Barge", "Typical Barge"), { x: 500, y: 500 });
  await Boat.moor(f.id, boat("Gundrik's Barge", "Typical Barge", { owner: gundrik }), { x: 900, y: 500 });
  assert.deepEqual(links, [false, true]);
});

test("a small boat wears her picture drawn from above and turns with it; one cast while they all wore the badge gets it, one somebody chose stays, and a deck's marker keeps the badge", async (t) => {
  const PICS = V.engine.PICTURES, had = PICS["Row Boat"], BADGE = "modules/wfrp4e-soc/assets/tokens/rowboat.webp";
  const pic = PICS["Row Boat"] = { img: "assets/a-row-boat.webp", points: "s", at: [2, 4], wide: 0.8, long: 0.9, mid: 0.48 };
  t.after(() => { if (had) PICS["Row Boat"] = had; else delete PICS["Row Boat"]; });
  const spec = V.engine.vehicleOf("Row Boat") ?? E.boatNamed("Row Boat"), art = V.engine.artFor(spec, "n", pic);
  const sheet = (name, kind, src, art) => {
    const a = boat(name, kind);
    a.img = BADGE; a.prototypeToken = { width: 2, height: 5, rotation: 0, texture: { src } }; a.flags.world.malusVehicle.art = art;
    a.toObject = () => structuredClone({ name: a.name, type: a.type, img: a.img, flags: a.flags, system: a.system, prototypeToken: a.prototypeToken, items: [{ type: "vehicleRole" }] });
    return a;
  };
  const worn = (a) => { const { src, scaleX, anchorY } = a.prototypeToken.texture; return [src, a.prototypeToken.rotation, scaleX, anchorY, a.flags.world.malusVehicle.art]; };
  const old = sheet("Heron", "Row Boat", BADGE, "none");
  old.system.status.wounds.value = 4;
  await V.redress(old);
  assert.deepEqual(worn(old), [pic.img, 180, art.scale, 0.48, "s"], "her bow points down the picture, so facing north it is turned about");
  assert.deepEqual([old.img, old.system.status.wounds.value, old.prototypeToken.width], [BADGE, 4, 2], "her sheet's own picture, her Wounds and her squares are left alone");
  const chosen = sheet("Swan", "Row Boat", "worlds/malus/swan.webp", "n");
  await V.redress(chosen);
  assert.equal(chosen.prototypeToken.texture.src, "worlds/malus/swan.webp");
  const barge = sheet("Barge", "Typical Barge", BADGE, "none");
  await V.redress(barge);
  assert.equal(barge.prototypeToken.texture.src, BADGE);
  const made = V.dress({ name: "Row Boat", type: "vehicle", img: BADGE, prototypeToken: { texture: { src: BADGE } } });
  assert.deepEqual([made.img, made.prototypeToken.texture.src, made.prototypeToken.texture.fit, made.flags.world.malusVehicle.art], [BADGE, pic.img, "contain", "s"]);
});

test("each small boat's picture: her hull lies inside her squares and is as long or as wide as they are, whichever way she faces; a barge has none", () => {
  for (const spec of E.BOATS) {
    const pic = V.engine.PICTURES[spec.name];
    assert.equal(!!pic, !spec.deck, spec.name);
    if (!pic) continue;
    assert.match(pic.img, /^assets\/fa-free\/!Core_Settlements\/Vehicles\/Boats\/\w+\.webp$/);
    const hulls = ["n", "e", "s", "w"].map((face) => {
      const art = V.engine.artFor(spec, face, pic), z = V.engine.sizeFor(spec, face), size = Math.min(z.width / pic.at[0], z.height / pic.at[1]) * art.scale;
      return [size * pic.at[0] * pic.wide, size * pic.at[1] * pic.long].map((n) => Math.round(n * 50) / 50);
    });
    for (const h of hulls) assert.deepEqual(h, hulls[0], `${spec.name}: the same size whichever way she faces`);
    const [w, l] = hulls[0];
    assert.ok(w <= spec.w + 0.05 && l <= spec.l + 0.05 && (w >= spec.w - 0.05 || l >= spec.l - 0.05), `${spec.name}: ${w} by ${l} in ${spec.w} by ${spec.l}`);
  }
});

test("told to go to somebody ashore, a boat comes alongside, and that is no failure; land in mid-river still is", async () => {
  const f = river("Alongside"), v = token(f, boat("Otter"), 1000, 1000), s = token(f, actor("Bargee", { skills: { Row: 30 } }), 900, 1000);
  await globalThis.MalusAboard.crew(f.id, v.id, [s.id]);
  const way = (x) => ({ path: [{ x: 1100, y: 1250 }, { x, y: 1250 }], yards: Math.abs(x - 1100) / 50, doors: [] });
  const by = V.planMove(v, way(2750), {});
  assert.deepEqual([by.ok, by.short, by.notes], [true, 0, ["as near as the water lets her come"]], "her bow at the bank");
  assert.ok(by.path.at(-1).x + 250 <= 2600);
  const far = V.planMove(v, way(3500), {});
  assert.ok(far.ok && far.short > 14, "the goal is far beyond the bank");
  assert.match(far.notes[0], /dry land/);
});

test("she keeps her own name in the Tests that follow, on a journey too", async () => {
  river("Far from any map");
  const a = boat("Skiff", "Fishing Skiff", { owner: gundrik }), W = await load("boat-wreck.js");
  a.token = { parent: game.scenes.active, name: "Swiftwater", actor: a, flags: {} };
  await handlers.boat_right({ entry: { data: { boat: a.uuid, people: [gundrik.uuid], failed: 0 } }, actor: gundrik, result: { ok: false, sl: -1 } });
  assert.match(given.at(-1).why ?? "", /righting her/);
  assert.equal(given.at(-1).why.includes("Swiftwater"), true, given.at(-1).why);
  a.flags.world.malusVehicle.owner = null; a.name = "gone"; void W;
});
