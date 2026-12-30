// Areas that stand on the map, on a mocked Foundry (issue #178 Build 1): the ring, who walks in and out, the end of a
// Round, a wall walked through, a random vortex, the comet, moved by its caster, Dome and Arrow Shield, the end.
import test from "node:test";
import assert from "node:assert/strict";
import * as A from "./area-table.mjs";
import { field, spell, effect, cast, passed, failed, last, settled, at } from "./area-table.mjs";
import * as S from "../../dm-kit/voice/foundry-module/malus-narrator/area-lasting.js";

const line = async (w, text, r = {}) => { A.NEXT.push(cast(r)); await w.M.line(text, "tutorial"); return last(); };
const walk = async (w, id, x, y) => { await w.tok(id).update(at(x, y)); await settled(S.L); };
const round = async (w, n) => { w.combat.round = n + 1; w.ends(n); await settled(S.L); };
const told = () => S.L.lines.at(-1)?.text ?? "";
const fresh = async () => { const w = await field(); S.L.moveMs = 0; S.primed(); return w; };

test("an area that lasts is a ring: its effect is on whoever is inside, off when they leave, on who walks in, gone at its end", async () => {
  const w = await fresh();
  w.learn(w.magus, spell("Smoke", { target: "AoE (8 yards)", duration: "2 Rounds", areas: [effect("In the smoke", { type: "area" })] }));
  const said = await line(w, "> Cast: Cult Magus, Smoke on Goblin");
  assert.equal(w.scene.regions.length, 1);
  assert.deepEqual(w.scene.regions[0].shapes.map((s) => [s.type, s.x, s.y, s.radius]), [["circle", 1000, 500, 200]]);
  assert.match(said, /Goblin: In the smoke is on them/);
  assert.match(said, /stands on the map as a ring everyone sees \(2 rounds\)/i);
  assert.equal(w.goblin.effects.length, 1); assert.equal(w.orc.effects.length, 1);
  assert.equal(w.goblin.effects[0].flags["malus-narrator"].area, w.scene.regions[0].id);
  await walk(w, "tG", 60, 60);
  assert.equal(w.goblin.effects.length, 0);
  await walk(w, "tL", 21, 10);
  assert.equal(w.lambert.effects.length, 1);
  assert.match(told(), /Lambert came into it: In the smoke is on them/);
  await walk(w, "tL", 22, 10);
  assert.equal(w.lambert.effects.length, 1, "a step inside puts nothing on again");
  await round(w, 2);
  assert.equal(w.scene.regions.length, 1, "it was cast in Round 2: that is its first");
  await round(w, 3);
  assert.equal(w.scene.regions.length, 0);
  assert.equal(w.lambert.effects.length + w.orc.effects.length, 0);
  assert.match(told(), /Smoke \(Cult Magus\) is over: it has run its time/);
});

test("Flock of Doom: Blinded while they stand in it, hurt at each Round's end, once; moved by its caster's Test", async () => {
  const w = await fresh();
  w.learn(w.magus, spell("Flock of Doom", { damage: 4, target: "AoE (8 yards)", duration: "Willpower Bonus Rounds", areas: [effect("Crows", { type: "area" })] }));
  await line(w, "> Cast: Cult Magus, Flock of Doom on Lambert", { damage: 7 });
  assert.equal(A.HITS.length, 0, "nothing at the cast itself");
  assert.ok(w.lambert.conds.blinded && w.anna.conds.blinded);
  delete w.lambert.conds.blinded;                       // the system wears it off at the Round's end
  await round(w, 2);
  assert.deepEqual(A.HITS.map((h) => [h.on, h.amount]), [["Lambert", 7], ["Sister Anna", 7]]);
  assert.ok(w.lambert.conds.blinded, "held while they stand in it");
  await walk(w, "tA", 70, 70);
  assert.equal(w.anna.conds.blinded, undefined);
  A.TESTS.push(failed(), passed());
  assert.match(await w.M.area({ op: "move", who: "Cult Magus", spell: "Flock of Doom", to: "Goblin" }), /^ok: Average .*Charm Animal Test.*It stays where it is/);
  const out = await w.M.area({ op: "move", who: "Cult Magus", spell: "Flock of Doom", to: "Goblin" });
  assert.match(out, /^ok: .*is moved\. In it now: Goblin and Orc/);
  assert.equal(w.lambert.conds.blinded, undefined);
  assert.ok(w.goblin.conds.blinded);
  assert.match(await w.M.area({ op: "move", who: "Cult Magus", spell: "Flock of Doom", to: "Skeleton" }), /^refused: that is \d+ yards out of its range/);
});

test("Firewall: whoever walks through it burns, once a turn; one pushed over it by code too", async () => {
  const w = await fresh();
  w.learn(w.magus, spell("Firewall", { damage: 5, duration: "Willpower Bonus Rounds", areas: [effect("x", { type: "area" })] }));
  game.macros = { getName: () => ({ execute: async () => JSON.stringify({ x: 1500, y: 500, name: "the gap" }) }) };
  await line(w, "> Cast: Cult Magus, Firewall at the gap", { damage: 8 });
  assert.equal(A.HITS.length, 0);
  assert.equal(w.scene.regions[0].shapes[0].type, "polygon");
  await walk(w, "tL", 25, 10);
  assert.deepEqual(A.HITS.map((h) => [h.on, h.amount]), [["Lambert", 8]]);
  assert.equal(w.lambert.conds.ablaze, 1);
  await walk(w, "tL", 40, 10);
  assert.equal(A.HITS.length, 1, "the same turn");
  w.combat.turn = 1;
  await walk(w, "tL", 25, 10);
  assert.equal(A.HITS.length, 2);
  await walk(w, "tA", 43, 30);
  assert.equal(A.HITS.length, 2, "past its end");
});

test("Mystic Mist: a Test for whoever moves in it, its Conditions last as long as it does, and a dispel stuns", async () => {
  const w = await fresh();
  w.learn(w.magus, spell("Mystic Mist", { target: "AoE (8 yards)", duration: "Willpower Bonus Rounds" , areas: [effect("Mist", { type: "area" })] }));
  await line(w, "> Cast: Cult Magus, Mystic Mist on Goblin");
  assert.ok(w.goblin.conds.deafened && w.orc.conds.fatigued);
  A.TESTS.push(failed());
  await walk(w, "tG", 21, 10);
  assert.equal(w.goblin.conds.prone, 1);
  A.TESTS.push(passed());
  w.combat.turn = 1;
  await walk(w, "tG", 60, 60);
  assert.ok(w.goblin.conds.deafened, "kept for as long as the spell lasts");
  A.TESTS.push(failed());
  const out = await w.M.area({ op: "end", who: "Cult Magus", dispelled: true });
  assert.match(out, /^ok: Mystic Mist \(Cult Magus\) is over: it was dispelled\. Orc: .*Stunned/);
  assert.equal(w.goblin.conds.deafened, undefined);
  assert.equal(w.scene.regions.length, 0);
});

test("a random vortex: its first way by the caster's Test, then the table at the end of their turn; a 1 ends it", async () => {
  const w = await fresh();
  w.learn(w.magus, spell("Magma Storm", { damage: 6, target: "AoE (4 yards)", range: "Special", duration: "Willpower Bonus Rounds" }));
  w.magus.items.at(-1).system.range.vortex = true;
  A.TESTS.push(passed()); A.DICE.push(12);
  let said = await line(w, "> Cast: Cult Magus, Magma Storm towards Goblin", { damage: 9 });
  assert.match(said, /A random vortex, 4 yards across, beside Cult Magus, sent towards Goblin/);
  assert.match(said, /it goes 12 yards the way the caster sent it\. On its way: Goblin/);
  assert.deepEqual(A.HITS.map((h) => h.on), ["Goblin", "Orc"]);
  assert.equal(w.goblin.conds.ablaze, 2);
  const turn = async (r) => { w.combat.round = r + 1; for (const f of A.HOOKS.combatTurnChange) f(w.combat, { round: r, combatantId: "cbC", tokenId: "tC" }); await settled(S.L); };
  const x0 = w.rec().shape.at.x;
  await turn(2);
  assert.equal(w.rec().shape.at.x, x0, "it went in the Round it was made");
  A.DICE.push(4, 18);
  await turn(3);
  assert.equal(w.rec().shape.at.x, x0 + 18 * 50);
  assert.match(told(), /its vortex roll was 4: 18 yards east\. On its way: Orc/);
  await round(w, 3);
  assert.equal(w.rec().shape.at.x, x0 + 18 * 50, "not again at the Round's end");
  A.DICE.push(1);
  await turn(4);
  assert.equal(w.scene.regions.length, 0);
  assert.match(told(), /blows itself out/);
});

test("the comet waits a Round, then strays by the caster's failed Test and lands on whoever is there then", async () => {
  const w = await fresh();
  w.learn(w.magus, spell("Comet of Casandora", { damage: 10, target: "AoE (8 yards)", lore: "heavens" }));
  const said = await line(w, "> Cast: Cult Magus, Comet of Casandora on Lambert", { damage: 14 });
  assert.match(said, /Its mark is on the map.*Nothing lands yet/);
  assert.equal(A.HITS.length, 0);
  assert.match(S.statusParts(w.scene)[0], /Comet of Casandora.*comes down in/);
  await walk(w, "tA", 70, 70);
  await round(w, 2);
  assert.equal(A.HITS.length, 0);
  await w.tok("tO").update(at(40, 2));                 // 8 yards north of where it was called
  A.TESTS.push(failed(-2)); A.DICE.push(1);           // 2 SL times Initiative Bonus 4: 8 yards, north
  await round(w, 3);
  assert.deepEqual(A.HITS.map((h) => [h.on, h.amount]), [["Orc", 14]]);
  assert.match(told(), /it strays 8 yards north/);
  assert.equal(w.scene.regions.length, 0);
});

test("a player's comet: their Test is owed, then where it lands is their click, no further than it lets them", async () => {
  const w = await fresh();
  const comet = w.learn(w.lambert, spell("Comet of Casandora", { damage: 10, target: "AoE (8 yards)" }));
  A.castCard(w.lambert, comet, { damage: 14 });
  await A.PC.onCard(game.messages.at(-1));
  A.asPlayer();
  const [b] = globalThis.MalusMagic.offers();
  assert.match(b.label, /Comet of Casandora: click where it lands/);
  A.asTable();
  const id = game.messages.at(-1).id;
  await A.PC.onOp({ op: "apply", id, point: { x: 21.5 * 50, y: 500 }, from: "uR" });
  assert.equal(w.rec().waits, "comet");
  await round(w, 2); await round(w, 3);
  assert.equal(w.rec().waits, "test");
  const owed = A.GIVEN.at(-1);
  assert.equal(owed.data.kind, "comet");
  assert.match(await A.HANDLERS["area-test"]({ entry: { data: owed.data }, result: passed(1) }), /may move it up to 3 yards: their click/);
  A.asPlayer();
  const click = globalThis.MalusMagic.offers().find((o) => /where it comes down/.test(o.label));
  assert.ok(click);
  A.asTable();
  const q = { op: "area", kind: "comet", sceneId: "s1", areaId: w.scene.regions[0].id, from: "uR" };
  assert.match((await A.PC.onOp({ ...q, point: { x: 40 * 50, y: 500 } })).text, /Out of reach/);
  assert.match((await A.PC.onOp({ ...q, from: "uS", point: { x: 22 * 50, y: 500 } })).text, /not your spell/);
  assert.deepEqual(await A.PC.onOp({ ...q, point: { x: 23.5 * 50, y: 500 } }), {});
  assert.deepEqual(A.HITS.map((h) => h.on).sort(), ["Goblin", "Orc"]);
  assert.equal(w.scene.regions.length, 0);
});

test("Dome and Arrow Shield answer their own box: a ward for shots from outside, an arrow stopped, a bullet not", async () => {
  const w = await fresh();
  const boxed = (name) => effect(name, { type: "area", scripts: [{ trigger: "preTakeDamage", script: "ask the table" }] });
  w.learn(w.magus, spell("Dome", { range: "You", target: "AoE (8 yards)", duration: "Willpower Bonus Rounds", areas: [boxed("Dome")] }));
  w.learn(w.magus, spell("Arrow Shield", { range: "You", target: "AoE (8 yards)", duration: "Willpower Bonus Rounds", areas: [boxed("Arrow Shield")] }));
  await line(w, "> Cast: Cult Magus, Dome");
  const dome = w.magus.effects.at(-1);
  assert.match(dome.system.scriptData[0].script, /MalusMagic\?\.areas\?\.ward/);
  const bow = { name: "Bow", type: "weapon", system: { isRanged: true, weaponGroup: { value: "bow" } }, ammo: { name: "Arrow" } }, gun = { name: "Pistol", type: "weapon", system: { isRanged: true, weaponGroup: { value: "blackpowder" } }, ammo: { name: "Bullet and Powder" } };
  const from = (id, item) => ({ sourceItem: item, opposedTest: { attackerTest: { item, context: { speaker: { token: id } } } } });
  let a = from("tL", bow); w.M.areas.ward(dome, a); assert.equal(a.ward, 6);
  a = from("tC", bow); w.M.areas.ward(dome, a); assert.equal(a.ward, undefined, "from inside it");
  a = from("tL", { name: "Sword", type: "weapon", system: {} }); w.M.areas.ward(dome, a); assert.equal(a.ward, undefined);
  await line(w, "> Cast: Cult Magus, Arrow Shield");
  const shield = w.magus.effects.at(-1);
  a = from("tL", bow); w.M.areas.ward(shield, a); assert.match(a.abort, /destroyed/);
  a = from("tL", gun); w.M.areas.ward(shield, a); assert.equal(a.abort, undefined);
  assert.match(told(), /Pistol came through it/);
});

test("no fight: the round counter is opened for what falls due each Round, the clock ends it, and the state names it", async () => {
  const w = await fresh();
  w.combat.started = false; game.combats.length = 0;
  w.learn(w.magus, spell("Earthblood", { target: "AoE (8 yards)", range: "You", duration: "Willpower Bonus Rounds", areas: [effect("x", { type: "area" })] }));
  w.learn(w.magus, spell("Smoke", { target: "AoE (8 yards)", duration: "10 Minutes", areas: [effect("In the smoke", { type: "area" })] }));
  const said = await line(w, "> Cast: Cult Magus, Smoke on Goblin");
  assert.deepEqual(A.COUNTER, []);
  assert.match(S.statusParts(w.scene)[0], /^Area: Cult Magus's Smoke, 8 yards across, .*in it Goblin and Orc$/);
  assert.match(said, /10 minutes/);
  game.time.worldTime += 599; for (const f of A.HOOKS.updateWorldTime) f(); await settled(S.L);
  assert.equal(w.scene.regions.length, 1);
  game.time.worldTime += 2; for (const f of A.HOOKS.updateWorldTime) f(); await settled(S.L);
  assert.equal(w.scene.regions.length, 0);
  assert.match(await line(w, "> Cast: Cult Magus, Earthblood"), /code opened the round counter/);
  assert.deepEqual(A.COUNTER, ["start"]);
  await w.scene.regions[0].delete(); await settled(S.L);
  assert.deepEqual(A.COUNTER, ["start", "end"], "taken off the map by hand ends it, and the counter it opened");
});

test("a line for an area that is not there says what is", async () => {
  const w = await fresh();
  assert.match(await w.M.area({ op: "end", who: "Cult Magus" }), /^failed: Cult Magus has no area on this map/);
  w.learn(w.magus, spell("Smoke", { target: "AoE (8 yards)", duration: "2 Rounds", areas: [effect("In the smoke", { type: "area" })] }));
  await line(w, "> Cast: Cult Magus, Smoke on Goblin");
  assert.match(await w.M.area({ op: "end", who: "Goblin" }), /there: Cult Magus's Smoke/);
  assert.match(await w.M.area({ op: "move", who: "Cult Magus", to: "Orc" }), /^refused: Smoke does not move by its caster's will/);
  assert.match(await w.M.area({ op: "end", who: "Cult Magus" }), /^ok: Smoke \(Cult Magus\) is over: ended by the DM/);
});
