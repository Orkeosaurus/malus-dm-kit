// Tests for the Foundry half of skycraft and flying (mounts and skycraft #111, Build 3; brief
// project-files/briefs/mounts.md, "Skycraft"): malus-narrator/sky.js, through mount.js, against Foundry mocks. Boarding,
// the pilot's take-off and landing tests, the carry, the passengers list, coal, the steam gun, a Critical, the Flight
// shot, the DM's Move and Do lines, a crew cast aboard and a craft bought. The real Foundry is the PC step's
// (dm-kit/build-test/mounts/test-skycraft.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { actor, scene, token, click, ops, as, reset, wait, id, fire, said, whispers, given, rolled, dice, handlers, gm, dustin, riki, mount as MM, load, combat } from "./small-foundry.mjs";

const sky = globalThis.MalusSky;
const H = 3600;

const gundrik = actor("Gundrik Gimlisnev", { type: "character", owners: ["u1"], species: "Dwarf", skills: { "Sail (Skycraft)": 5 } });
const lambert = actor("Lambert Georgroch", { type: "character", owners: ["u2"], species: "Human" });
const gyroA = actor("Gyrocopter", { type: "vehicle", vehicle: { move: 20 } });

test("a Dwarf with Sail (Skycraft) boards a landed gyrocopter beside him and takes its controls", async () => {
  reset();
  const f = scene("Crag top"); canvas.scene = f;
  const g = token(f, gundrik, 1000, 1000), c = token(f, gyroA, 1100, 1000);
  assert.deepEqual(ops(gundrik, f), ["board"]);
  const line = await click(dustin, gundrik, "board", c);
  assert.match(line, /climbs aboard Gyrocopter/);
  assert.equal(g.flags.world.malusAboard.craft, c.id);
  assert.deepEqual([g.x, g.y], [1100, 1000], "on the craft's square");
  assert.equal(c.flags.world.malusSky.pilot, g.id);
  assert.equal(c.flags.wfrp4e.hidePassengers, true, "the system's own passenger icons are not drawn over ours");
  assert.deepEqual(gyroA.system.passengers.list.map((p) => p.id), [gundrik.id], "the vehicle sheet can pick him");
  assert.match(said.at(-1), /Gundrik boarded Gyrocopter and took its controls/);
  assert.equal(gyroA.ownership.u1, 3, "the controls lent: his player may drag the DM's craft");
  assert.deepEqual(c.flags.world.malusSky.lent, { u1: 0 }, "what he had before (none, by default), kept to give back; never inherit");
  assert.equal(gyroA.ownership.u2, undefined, "nobody else's");
  assert.deepEqual(ops(gundrik, f), ["takeoff", "alight"]);
  assert.deepEqual(ops(lambert, f), [], "Lambert is on no map here");
  const l = token(f, lambert, 1200, 1000);
  assert.deepEqual(ops(lambert, f), [], "a gyrocopter seats one pilot: no Board for a second");
  f.tokens.splice(f.tokens.indexOf(l), 1);
});

test("take-off: an owed Average Sail (Skycraft) test; a pass lifts the craft, him with it, and primes 8 hours of coal", async () => {
  reset();
  const f = game.scenes.find((s) => s.name === "Crag top"), c = f.tokens.find((t) => t.actorId === gyroA.id), g = f.tokens.find((t) => t.actorId === gundrik.id);
  assert.match(await click(dustin, gundrik, "takeoff", c, { value: "high" }), /A height is a number of yards/);
  await click(dustin, gundrik, "takeoff", c, { value: "20" });
  assert.deepEqual([given[0].skill, given[0].difficulty, given[0].asker], ["Sail (Skycraft)", "average", "sky_takeoff"]);
  assert.match(said.at(-1), /owes an Average \(\+20\) Sail \(Skycraft\) Test to take off/);
  game.time.worldTime = 1000;
  const fail = await handlers.sky_takeoff({ entry: { data: given[0].data }, result: { ok: false, sl: -2 } });
  assert.match(fail, /stays on the ground.*no test/);
  assert.equal(c.elevation, 0);
  const ok = await handlers.sky_takeoff({ entry: { data: given[0].data }, result: { ok: true, sl: 1 } });
  await wait();
  assert.match(ok, /Gundrik took off in Gyrocopter: 20 yards up, coal for 8 hours from now/);
  assert.equal(c.elevation, 20);
  assert.equal(g.elevation, 20, "carried up with it");
  assert.equal(c.flags.world.malusSky.coal.at, 1000);
  assert.deepEqual(ops(gundrik, f), ["land", "height", "burst"]);
});

test("in the air: the craft carries him wherever it is moved; he cannot step off it", async () => {
  reset();
  const f = game.scenes.find((s) => s.name === "Crag top"), c = f.tokens.find((t) => t.actorId === gyroA.id), g = f.tokens.find((t) => t.actorId === gundrik.id);
  as(dustin);
  await c.move([{ x: 1600, y: 1400 }], { method: "dragging" });
  as(gm);
  await c.update({ x: 1600, y: 1400 }, {});   // the table's window sees the move
  await wait();
  assert.deepEqual([g.x, g.y, g.elevation], [1600, 1400, 20]);
  as(dustin);
  assert.equal(await g.move([{ x: 1800, y: 1400 }], { method: "dragging" }), false, "refused in his own window");
  as(gm);
  assert.match(said.join(" "), /in the air: it must land before anyone gets on or off/);
});

test("a GM window's tool does not fly a craft a PC pilots (Rule Zero); the Gamemaster's own drag does", async () => {
  reset();
  const f = game.scenes.find((s) => s.name === "Crag top"), c = f.tokens.find((t) => t.actorId === gyroA.id);
  as(gm);
  assert.equal(await c.move([{ x: 2000, y: 1400 }], { method: "api" }), false);
  assert.match(said.at(-1), /only their player flies it \(Rule Zero\)/);
  assert.equal(await c.move([{ x: 1700, y: 1400 }], { method: "dragging" }), true);
  await wait();
});

test("the Flight trait: a shot at the craft counts one band further; his own shot is -20", async () => {
  const f = game.scenes.find((s) => s.name === "Crag top"), c = f.tokens.find((t) => t.actorId === gyroA.id), g = f.tokens.find((t) => t.actorId === gundrik.id);
  const archer = actor("Goblin Archer"), a = token(f, archer, 1700, 1000);   // 4 squares south = 8 yd... measured centre to centre
  const BANDS = { pb: { range: [0, 6], modifier: 40 }, short: { range: [6, 30], modifier: 20 }, normal: { range: [30, 60], modifier: 0 },
    long: { range: [60, 120], modifier: -20 }, extreme: { range: [120, 180], modifier: -40 } };
  let r = sky.shotMods({ context: { speaker: { scene: f.id, token: a.id }, targets: [{ scene: f.id, token: c.id }] }, item: { system: { range: { bands: BANDS } } }, actor: archer });
  assert.deepEqual(r.mods.map((m) => [m.n, m.from, m.to]), [[-20, "short", "normal"]]);
  r = sky.shotMods({ context: { speaker: { scene: f.id, token: g.id }, targets: [{ scene: f.id, token: a.id }] }, item: { system: { range: { bands: BANDS } } }, actor: gundrik });
  assert.deepEqual(r.mods.map((m) => m.n), [-20], "carried aboard a flying craft: shooting while flying");
  r = sky.shotMods({ context: { speaker: { scene: f.id, token: a.id }, targets: [{ scene: f.id, token: a.id }] }, item: { system: { range: { bands: BANDS } } }, actor: archer });
  assert.equal(r, null, "nobody in it flies");
  Object.assign(a, { x: 3900, y: 3900 });   // a covered window draws it where it was: the range is from where it stands
  r = sky.shotMods({ context: { speaker: { scene: f.id, token: a.id }, targets: [{ scene: f.id, token: c.id }] }, item: { system: { range: { bands: BANDS } } }, actor: archer });
  assert.deepEqual(r.mods.map((m) => m.from), ["short"]);
  f.tokens.splice(f.tokens.indexOf(a), 1);
});

test("coal: an hour left and out are told once each; the steam gun's second shot makes it 4 hours", async () => {
  reset();
  const f = game.scenes.find((s) => s.name === "Crag top"), c = f.tokens.find((t) => t.actorId === gyroA.id);
  await fire("wfrp4e:rollTest", { item: { name: "Steam Gun" }, options: { vehicle: { scene: f.id, token: c.id, actor: gyroA.id } }, actor: gundrik });
  await wait();
  assert.equal(c.flags.world.malusSky.coal.shots, 1);
  assert.ok(!said.some((l) => /fired more than once/.test(l)), "one shot keeps the 8 hours");
  await fire("wfrp4e:rollTest", { item: { name: "Steam Gun" }, options: { vehicle: { scene: f.id, token: c.id, actor: gyroA.id } }, actor: gundrik });
  await wait();
  assert.match(said.join(" "), /steam gun has fired more than once this flight: its coal lasts 4 hours from take-off, not 8 \(Dwarfs\): 4 h left/);
  game.time.worldTime = 1000 + 3.5 * H;
  await fire("updateWorldTime", game.time.worldTime);
  await wait();
  assert.match(said.at(-1), /about an hour of coal left/);
  assert.match(whispers.at(-1).content, /about an hour of coal left/, "and to its pilot's player");
  await fire("updateWorldTime", game.time.worldTime + 60);
  assert.equal(said.filter((l) => /about an hour/.test(l)).length, 1);
  game.time.worldTime = 1000 + 4 * H;
  await fire("updateWorldTime", game.time.worldTime);
  await wait();
  assert.match(said.at(-1), /out of coal: it must come down now/);
});

test("a Critical on a craft in the air: the DM rules the drop", async () => {
  reset();
  await fire("createItem", { type: "critical", parent: gyroA });
  assert.match(said.at(-1), /A Critical on Gyrocopter while it flies 20 yards up: .*drops suddenly/);
});

test("landing: an owed Average test; a pass brings it and him down, coal cleared; then he gets off beside it", async () => {
  reset();
  const f = game.scenes.find((s) => s.name === "Crag top"), c = f.tokens.find((t) => t.actorId === gyroA.id), g = f.tokens.find((t) => t.actorId === gundrik.id);
  await click(dustin, gundrik, "land", c);
  assert.equal(given[0].asker, "sky_land");
  const line = await handlers.sky_land({ entry: { data: given[0].data }, result: { ok: true, sl: 2 } });
  await wait();
  assert.match(line, /Gundrik landed Gyrocopter/);
  assert.deepEqual([c.elevation, g.elevation], [0, 0]);
  assert.equal(c.flags.world.malusSky.coal, undefined);
  await click(dustin, gundrik, "alight", c);
  assert.equal(g.flags.world.malusAboard, undefined);
  assert.ok(Math.abs(g.x - c.x) + Math.abs(g.y - c.y) >= 100, "a free square beside it");
  assert.equal(c.flags.world.malusSky.pilot, undefined, "the controls let go");
  assert.equal(gyroA.ownership.u1, 0, "the lent ownership taken back, as None (inherit loops on a token's own sheet)");
  assert.equal(c.flags.world.malusSky.lent, undefined);
  assert.deepEqual(gyroA.system.passengers.list, []);
  assert.match(said.at(-1), /Gundrik got off Gyrocopter/);
});

test("a copy without Sail (Skycraft) boards as a passenger and gets no Take off button", async () => {
  reset();
  const f = scene("Meadow"); canvas.scene = f;
  const balloonA = actor("War Balloon", { type: "vehicle", vehicle: { move: 4 }, proto: { width: 2, height: 2 } });
  const b = token(f, balloonA, 1000, 1000), l = token(f, lambert, 900, 1000);
  await click(riki, lambert, "board", b);
  assert.equal(l.flags.world.malusAboard.craft, b.id);
  assert.equal(b.flags?.world?.malusSky?.pilot, undefined);
  assert.deepEqual(ops(lambert, f), ["alight"]);
  assert.match(said.at(-1), /Lambert boarded War Balloon\.$/);
});

test("the DM's NPC crew: cast aboard, a take-off by the NPC pilot's rolled test, a PC passenger carried, the landing", async () => {
  reset();
  const f = game.scenes.find((s) => s.name === "Meadow"), b = f.tokens.find((t) => t.name === "War Balloon"), l = f.tokens.find((t) => t.actorId === lambert.id);
  const eng = actor("Dwarf Engineer", { skills: { "Sail (Skycraft)": 10 } }), e = token(f, eng, 1000, 1000);
  const r = await globalThis.MalusAboard.crew(f.id, b.id, [e.id]);
  assert.match(r.line, /Aboard War Balloon: Dwarf Engineer \(Dwarf Engineer its pilot\)/);
  const walk = async () => { await b.update({ x: 2000, y: 1000 }, {}); return "ok"; };
  let ans = await sky.moveLine(f, { who: "War Balloon", to: "the ridge", how: { up: 30 } }, walk);
  await wait();
  assert.equal(rolled.at(-1), "Dwarf Engineer: Sail (Skycraft) average");
  assert.match(ans, /^ok: Dwarf Engineer took off in War Balloon: 30 yards up, coal for 7 days from now/);
  assert.deepEqual([b.x, b.elevation, l.elevation, e.elevation], [2000, 30, 30, 30], "both aboard went along");
  assert.equal(l.x - b.x, -100 + 100, "Lambert keeps his spot aboard");
  dice.push({ ok: false, sl: -1 });
  ans = await sky.moveLine(f, { who: "War Balloon", to: "here", how: { land: true } }, walk);
  assert.match(ans, /failed the landing Test for War Balloon: it is still in the air/);
  assert.equal(b.elevation, 30);
  ans = await sky.moveLine(f, { who: "War Balloon", to: "here", how: { land: true, noTest: true } }, walk);
  await wait();
  assert.match(ans, /^ok: Dwarf Engineer landed War Balloon/);
  assert.deepEqual([b.elevation, l.elevation], [0, 0]);
  assert.equal(await sky.moveLine(f, { who: "War Balloon", to: "the ridge", how: {} }, walk), null, "a plain move is Scene Maker's");
  assert.match(await sky.moveLine(f, { who: "Lambert Georgroch", to: "the ridge", how: {} }, walk), /aboard War Balloon: the craft moves/);
});

test("Rule Zero: the DM's line never flies a craft a PC pilots; a flier without Flight is refused", async () => {
  reset();
  const f = game.scenes.find((s) => s.name === "Crag top"), c = f.tokens.find((t) => t.actorId === gyroA.id); canvas.scene = f;
  assert.match(await click(dustin, gundrik, "board", c), /^$|board/i);
  assert.equal(c.flags.world.malusSky.pilot, f.tokens.find((t) => t.actorId === gundrik.id).id);
  const r = await sky.moveLine(f, { who: "Gyrocopter", to: "the gate", how: { up: 10 } }, async () => "ok");
  assert.match(r, /^refused: \[Move\] Gundrik pilots Gyrocopter: only their player flies it \(Rule Zero\)/);
  const orc = actor("Orc"); token(f, orc, 400, 400);
  assert.match(await sky.moveLine(f, { who: "Orc", to: "here", how: { up: 10 } }, async () => "ok"), /no Flight trait and is no skycraft/);
});

test("a flying mount: Fly and Land on its rider's panel; the rider goes up and down with it", async () => {
  reset();
  const f = scene("Ridge"); canvas.scene = f;
  const griffon = actor("Gundrik's Griffon", { type: "creature", owners: ["u1"], traits: ["Flight (12)", "Bite"], flags: { malusMount: { owner: gundrik.id, state: "ridden", carer: "owner" } } });
  griffon.system.details.size.value = "lrg";
  const m = token(f, griffon, 1000, 1000), g = token(f, gundrik, 1000, 1000);
  await gundrik.update({ "system.status.mount.id": griffon.id, "system.status.mount.mounted": true });
  g.flags.wfrp4e = { mount: m.id };
  assert.ok(ops(gundrik, f).includes("flyup"));
  await click(dustin, gundrik, "flyup", m, { value: "15" });
  assert.deepEqual([m.elevation, g.elevation], [15, 15]);
  assert.match(said.at(-1), /Gundrik's Griffon is 15 yards up, its rider with it/);
  assert.ok(ops(gundrik, f).includes("flydown"));
  as(dustin);
  assert.match(await MM.press(gundrik, "dismount", { animal: griffon.id }), /in the air: Land it first/);
  as(gm);
  await click(dustin, gundrik, "flydown", m);
  assert.deepEqual([m.elevation, g.elevation], [0, 0]);
  await gundrik.update({ "system.status.mount.mounted": false });
});

test("the DM's line for a mounted NPC: by either's name the pair goes up, charges and comes down; a PC's flier never by a line (#214)", async () => {
  reset();
  const f = scene("Pass"); canvas.scene = f;
  const griffon = actor("Griffon", { type: "creature", traits: ["Flight (60)"] }), knight = actor("Knight"), man = actor("Lambert Foe");
  const m = token(f, griffon, 1000, 1000), k = token(f, knight, 1000, 1000), foe = token(f, man, 3000, 1000);
  knight.system.status.mount = { id: griffon.id, mounted: true, isToken: false }; k.flags.wfrp4e = { mount: m.id };
  const walks = [], line = (who, to, how = {}) => sky.moveLine(f, { who, to, how }, async (more) => { walks.push(more); return "ok"; });
  assert.match(await line("Knight", "here", { up: 20 }), /^ok: Griffon is 20 yards up, its rider with it/);
  assert.deepEqual([m.elevation, k.elevation], [20, 20]);
  await line("Knight", "Lambert", { charge: true });
  assert.deepEqual([m.elevation, k.elevation], [0, 0], "a Charge by air ends landed, named by its rider");
  assert.deepEqual(walks, [{ lands: true }], "its walk looks for ground nobody stands on");
  await line("Griffon", "here", { up: 12 }); await line("Griffon", "here", { land: true });
  assert.deepEqual([m.elevation, k.elevation], [0, 0]);
  await line("Griffon", "here", { up: 12 }); await griffon.addCondition("unconscious");
  assert.match(await line("Griffon", "here", { land: true }), /^refused: \[Move\] Griffon is in the air and cannot fly \(Unconscious\): how far it falls is your "> Do: falls Griffon/);
  assert.deepEqual([m.elevation, k.elevation], [12, 12]);
  assert.match(await line("Knight", "Lambert", { up: 5, charge: true }), /^refused: .*ends landed/);
  assert.equal(foe.elevation, 0);
  // a PC on theirs
  const peg = actor("Lambert's Pegasus", { type: "creature", owners: ["u2"], traits: ["Flight (80)"], flags: { malusMount: { owner: lambert.id, state: "ridden", carer: "owner" } } });
  const p = token(f, peg, 2000, 2000), l = token(f, lambert, 2000, 2000);
  await lambert.update({ "system.status.mount.id": peg.id, "system.status.mount.mounted": true }); l.flags.wfrp4e = { mount: p.id };
  for (const who of ["Lambert's Pegasus", "Lambert Georgroch"]) assert.match(await line(who, "here", { up: 10 }), /^refused: \[Move\] Lambert goes up and comes down by their player's own hand/);
  // what cannot fly has no Land to press: how far it falls is the DM's
  await click(riki, lambert, "flyup", p, { value: "15" });
  await peg.addCondition("prone");
  assert.match(await click(riki, lambert, "flydown", p), /Lambert's Pegasus cannot fly now \(Prone\): how far it falls is the DM's to say/);
  assert.match(await click(riki, lambert, "flyheight", p, { value: "1" }), /how far it falls is the DM's/);
  assert.deepEqual([p.elevation, l.elevation], [15, 15]);
  await lambert.update({ "system.status.mount.mounted": false });
});

test("a player's own drag of a flier in the air: walls are out of its way outdoors, never on the ground or indoors (#214)", async () => {
  reset();
  const seen = [];
  class Tok { constructor(d) { this.document = d; } _getDragConstrainOptions() { return { ignoreWalls: false, ignoreCost: false }; }
    constrainMovementPath(path, o) { seen.push(["constrain", path.length, o]); return [path, false]; } findMovementPath(path, o) { seen.push(["find", path.length, o]); return path; } }
  class WTok extends Tok {}
  assert.equal(sky.noWallsUp(WTok), true);
  assert.equal(sky.noWallsUp(WTok), false, "once");
  const f = scene("Crag"), cave = scene("Cave", { underground: true });
  const eagle = actor("Eagle", { type: "creature", traits: ["Flight (100)"] }), man = actor("Man", { type: "npc" });
  const e = token(f, eagle, 0, 0), m = token(f, man, 200, 0), c = token(cave, eagle, 0, 0);
  const drag = (d) => new WTok(d)._getDragConstrainOptions().ignoreWalls, cut = (d, o) => { new WTok(d).constrainMovementPath([1, 2], o); return seen.at(-1)[2]; };
  assert.deepEqual([drag(e), cut(e)], [false, undefined], "on the ground");
  for (const t of [e, m, c]) await t.update({ elevation: 10 });
  assert.deepEqual([drag(e), cut(e), cut(e, { ignoreCost: false, history: 3 })], [true, { ignoreWalls: true }, { ignoreCost: false, history: 3, ignoreWalls: true }]);
  assert.equal(new WTok(e).constrainMovementPath([1])[1], false, "its answer is Foundry's own");
  new WTok(e).findMovementPath([1, 2, 3], {}); assert.deepEqual(seen.at(-1), ["find", 3, { ignoreWalls: true }]);
  assert.deepEqual([drag(m), cut(m), drag(c), cut(c)], [false, undefined, false, undefined], "somebody who cannot fly; a flier underground");
  assert.equal(new Tok(e)._getDragConstrainOptions().ignoreWalls, false, "the class above is left as it is");
});

test("bought: only a Dwarf; paid, the craft is made from the Dwarfs sheet, his, beside him on a map outdoors", async () => {
  reset();
  const src = { toObject: () => ({ name: "Gyrocopter", type: "vehicle", prototypeToken: { width: 1, height: 1 }, flags: {} }) };
  game.packs.set("wfrp4e-dwarfs.actors", { getIndex: async () => [{ _id: "d1", name: "Gyrocopter", type: "vehicle", system: { vehicleType: "air", details: { price: { gc: 0 } } } }],
    getDocument: async () => src });
  const s = await sky.sheetFor("gyrocopter");
  assert.deepEqual([s.id, s.gc], ["d1", 250], "the book's price where the sheet has none");
  assert.equal(await sky.sheetFor("Steam Barge"), null);
  assert.ok(sky.isDwarf(gundrik));
  assert.ok(!sky.isDwarf(lambert));
  const f = scene("Market road"); game.scenes.active = f;
  token(f, gundrik, 500, 500);
  const craft = await sky.paid({ sky: { pack: "wfrp4e-dwarfs.actors", id: "d1", name: "Gyrocopter" }, actor: gundrik.id });
  assert.equal(craft.name, "Gundrik's Gyrocopter");
  assert.equal(craft.flags.world.malusSky.owner, gundrik.id);
  assert.ok(craft.testUserPermission(dustin), "his player owns it");
  assert.ok(f.tokens.some((t) => t.actorId === craft.id), "it stands beside him");
  assert.match(said.at(-1), /Gundrik's Gyrocopter is theirs.*It stands beside Gundrik/);
});

// ---------- #118: a craft's own weapon, from the Dwarfs items pack ----------
const ITEMS = [{ _id: "w1", name: "Steam Gun", type: "weapon" }, { _id: "w2", name: "Clattergun", type: "weapon" }, { _id: "w3", name: "Aerial Bomb", type: "weapon" }];
game.packs.set("wfrp4e-dwarfs.items", { getIndex: async () => ITEMS,
  getDocument: async (i) => { const e = ITEMS.find((x) => x._id === i); return e && { toObject: () => ({ _id: e._id, name: e.name, type: e.type, system: { weaponGroup: { value: "engineering" } } }) }; } });

test("a cast Gyrocopter gets the book's Steam Gun on its sheet, once; a War Balloon and a non-craft none", async () => {
  reset();
  const f = scene("Gun field");
  const gyro = actor("Gyrocopter", { type: "vehicle", vehicle: { move: 20 } }), t = token(f, gyro, 1000, 1000, { name: "zz NPC Gyrocopter" });
  gyro.createEmbeddedDocuments = async (kind, list) => { for (const d of list) gyro.items.push({ id: id("i"), ...d }); return list; };
  Object.defineProperty(gyro, "itemTypes", { get() { return { skill: [], trait: [], weapon: gyro.items.filter((i) => i.type === "weapon") }; } });
  const r = await sky.arm(f.id, t.id);
  assert.deepEqual(r.added, ["Steam Gun"]);
  assert.match(r.line, /^zz NPC Gyrocopter carries its Steam Gun \(Dwarfs\)/);
  assert.deepEqual([...gyro.items].map((i) => [i.name, i._id]), [["Steam Gun", undefined]], "the pack's item, a new id");
  assert.deepEqual((await sky.arm(f.id, t.id)).added, [], "a second cast of the same sheet adds nothing");
  const bal = actor("War Balloon", { type: "vehicle", vehicle: { move: 4 } }), b = token(f, bal, 2000, 1000);
  assert.deepEqual((await sky.arm(f.id, b.id)).added, []);
  const orc = actor("Orc"), o = token(f, orc, 3000, 1000);
  assert.equal(await sky.arm(f.id, o.id), null, "not a craft");
  assert.deepEqual(await sky.test.arms("Gyrobomber"), ["Clattergun"]);
  assert.equal(sky.vehicleNames(t), "Gyrocopter / Gyrocopter", "its sheet's names, not the DM's name for the token");
  const named = actor("War Balloon", { type: "vehicle", vehicle: { move: 4 } }), n = token(f, named, 2500, 1000, { name: "Gyrocopter Hunter" });
  named.createEmbeddedDocuments = gyro.createEmbeddedDocuments;
  assert.deepEqual((await sky.arm(f.id, n.id)).added, [], "a War Balloon the DM calls \"Gyrocopter Hunter\" gets no Steam Gun");
  const cart = actor("Cart", { type: "vehicle", vehicle: { move: 4 } }), c = token(f, cart, 3500, 1000, { name: "the Monitor" });
  assert.equal(sky.vehicleNames(c), "Cart / Cart", "a cart the DM calls \"the Monitor\" is no Dwarfs ironclad");
});

test("bought: the Gyrocopter is made with its Steam Gun, and the DM is told", async () => {
  reset();
  const made = [];
  const create = Actor.create;
  Actor.create = async (d) => { made.push(d); return create(d); };
  const f = scene("Gun road"); game.scenes.active = f;
  token(f, gundrik, 500, 500);
  await sky.paid({ sky: { pack: "wfrp4e-dwarfs.actors", id: "d1", name: "Gyrocopter" }, actor: gundrik.id });
  Actor.create = create;
  assert.deepEqual((made[0].items ?? []).map((i) => i.name), ["Steam Gun"]);
  assert.match(said.at(-1), /is theirs.*Gundrik's Gyrocopter carries its Steam Gun \(Dwarfs\)/);
});

// ---------- #129's PC step: the Dwarfs pack's craft are stored at 0 Wounds, and a craft at 0 is a wreck ----------
test("a vehicle newly made from its book sheet starts at its full Wounds when the sheet stores 0; any other number stays", async () => {
  reset();
  const at = (value, max, type = "vehicle") => { const a = actor("Gyrocopter", { type, vehicle: { move: 20 } }); a.system.status.wounds = { value, max }; return a; };
  const zero = at(0, 10), hurt = at(4, 10), none = at(0, 0), orc = at(0, 12, "npc");
  assert.equal(await sky.whole(zero), true);
  assert.equal(zero.system.status.wounds.value, 10);
  assert.equal(await sky.whole(hurt), false);
  assert.equal(hurt.system.status.wounds.value, 4);
  assert.equal(await sky.whole(none), false, "a sheet with no Wounds at all is left as it is");
  assert.equal(await sky.whole(orc), false, "only a vehicle");
  assert.equal(orc.system.status.wounds.value, 0);
});

test("bought: the craft is handed over whole, not at the 0 Wounds its pack stores", async () => {
  reset();
  const create = Actor.create;
  let craft = null;
  Actor.create = async (d) => { craft = await create(d); craft.system.status.wounds = { value: 0, max: 10 }; return craft; };
  const f = scene("Whole road"); game.scenes.active = f;
  token(f, gundrik, 500, 500);
  await sky.paid({ sky: { pack: "wfrp4e-dwarfs.actors", id: "d1", name: "Gyrocopter" }, actor: gundrik.id });
  Actor.create = create;
  assert.equal(craft.system.status.wounds.value, 10);
});

// Furious Assault may be paid with the Move (#179): getting on or off a mount uses it, and needs no mark of its own, for the
// token is moved to the seat or to the ground beside it, and those yards stand on its path of the Round
test("in a fight, getting on a mount and getting off it each leave the Move used", async () => {
  reset();
  const ML = await load("move-limit.js");
  const f = scene("Paddock"); canvas.scene = f;
  const pony = actor("Lambert's Pony", { type: "creature", owners: ["u2"], size: "avg", flags: { malusMount: { owner: lambert.id, state: "led", carer: "owner" } } });
  const m = token(f, pony, 1100, 1000), l = token(f, lambert, 1000, 1000), c = combat(f, [l]);
  assert.equal(ML.whole(l), true);
  await click(riki, lambert, "mount", pony);
  assert.equal(l.flags.wfrp4e.mount, m.id);
  assert.equal(ML.whole(l), false, "got on");
  l._source._movementHistory = [];                       // his next Turn starts
  assert.equal(ML.whole(l), true);
  await click(riki, lambert, "dismount", pony);
  assert.equal(ML.whole(l), false, "got off");
  c.started = false;
});
