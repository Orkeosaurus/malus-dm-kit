// The turn sheet says who an NPC is Engaged with, right after the blow and on its next Turn (#133). The whole way through:
// a player's blow on the fight engine (small-fight.mjs), the Engaged record npc.js keeps, the sheet under the DM's result
// line. The four ways it went wrong in the December fights each have a test. The PC step reads the same sheets in Foundry
// (dm-kit/build-test/engaged/test-turn-sheet.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { F, W, actor, said, world } from "./small-fight.mjs";
const N = await import("../../dm-kit/voice/foundry-module/malus-narrator/npc.js");

// a wall as Foundry 14's own movement test sees it (clockwise-sweep.mjs, read on the PC 2026-12-25): one whose line the walk
// starts on is left out, one the walk only touches at its end counts
const cross = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
function walls(...lines) {
  const stops = ([x1, y1, x2, y2], from, to) => {
    const a = { x: x1, y: y1 }, b = { x: x2, y: y2 };
    return cross(a, b, from) !== 0 && cross(a, b, from) * cross(a, b, to) <= 0 && cross(from, to, a) * cross(from, to, b) <= 0;
  };
  globalThis.CONFIG = { Canvas: { polygonBackends: { move: { testCollision: (from, to) => lines.some((w) => stops(w, from, to)) } } } };
}
// Gundrik on the third square of the row, a bandit where the test puts it; the tracker is at Gundrik's Turn, the bandit is next
function meet(bandit, { dice = [94, 20], gundrik = [2, 0] } = {}) {
  delete globalThis.CONFIG;
  const g = actor("Gundrik", { type: "character", owner: "p1" }), b = actor("Bandit");
  world([g, b], { at: { Gundrik: gundrik, Bandit: bandit }, foes: ["Bandit"], dice });
  W.game.users.push({ id: "p1", name: "Player One", isGM: false, active: true, targets: new Set() });
  W.game.canvas = { scene: W.scene };
  N.initNPC();
  return { g, b };
}
async function swing(who) {                        // a player's own roll at the bandit
  const n = said().length;
  await (await who.setupWeapon(who.itemTypes.weapon[0], { targets: [W.tok("Bandit")] })).roll();
  for (let i = 0; i < 60 && said().length === n; i++) await new Promise((r) => setTimeout(r, 50));
  return said().at(-1);
}
const sheet = () => N.sheetsFor(W.combat, { from: 1 })[0];

test("the result that carries a blow names who the foe is Engaged with, and so does its next Turn", async () => {
  const { g } = meet([3, 0]);
  assert.match(sheet(), /Engaged with: nobody\. Reaches: Gundrik 0 yd \(in reach\)\./, "standing beside a foe is not Engaged");
  const s = await swing(g);
  assert.match(s, /Gundrik attacked Bandit/);
  assert.match(s, /\nBandit: .*Engaged with: Gundrik\. Reaches: Gundrik 0 yd \(in reach\)\./);
  Object.assign(W.combat, { round: 3 });
  assert.match(sheet(), /Engaged with: Gundrik\./, "the Round after still counts (Core p. 159)");
});

test("Stinking Drunk, everything wobbling (#182): a foe's sheet and the PC's own Turn say a Move or an Action, not both", () => {
  const { g, b } = meet([3, 0]), flag = { fails: 3, stink: { owed: false, die: 5, key: "wobble" } };
  const drunk = (x, f) => { const was = x.getFlag; x.getFlag = (s, k) => (k === "malusDrunk" ? f : was?.call(x, s, k)); };
  drunk(b, flag);
  assert.match(sheet(), /Stinking Drunk: a Move or an Action this Turn, not both \(p\. 121\)\./);
  assert.deepEqual(N.sheetsFor(W.combat, { from: 0 }), [], "a sober PC's Turn has no line");
  drunk(g, flag);
  const own = N.sheetsFor(W.combat, { from: 0 });
  assert.equal(own.length, 1); assert.match(own[0], /^Gundrik is Stinking Drunk: a Move or an Action on their Turn, not both/);
  assert.match(N.sheetsFor(W.combat, { from: 1 }).at(-1), /^Gundrik is Stinking Drunk/, "with the foes' sheets, as their Turn is next");
  drunk(b, { ...flag, stink: { owed: false, die: 1, key: "courage" } });
  assert.doesNotMatch(sheet(), /Stinking Drunk/);
});

test("a record that is never answered does not keep the result from the DM", async () => {
  const { g } = meet([3, 0]);
  W.combat.setFlag = () => new Promise(() => {});
  const s = await swing(g);
  assert.match(s, /Gundrik attacked Bandit/);
  assert.match(s, /Engaged with: nobody/, "the sheet says what is on record");
});

test("a miss rerolled while its blow is being noted is told again, as the hit it became", async () => {
  const { g, b } = meet([3, 0], { dice: [60] });     // the bandit's defence, which fails
  const write = W.combat.setFlag;
  W.combat.setFlag = async function (...a) { await new Promise((r) => setTimeout(r, 150)); return write.apply(this, a); };
  const t = await g.setupWeapon(g.itemTypes.weapon[0], { targets: [W.tok("Bandit")] });
  t.preData.roll = 94;
  await t.roll();
  await new Promise((r) => setTimeout(r, 60));     // the miss is settled up to its note, no line yet
  assert.equal(said().length, 0);
  const again = W.rolled;
  W.rolled = async () => {};                       // the reroll: the same test, a new result on the same attack
  t.preData.roll = 12;
  await t.roll();
  W.rolled = again;
  await W.game.messages.contents.find((m) => m.type === "handler").system.opposedHandler.computeOpposeResult();
  for (let i = 0; i < 40 && said().length < 2; i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal(said().length, 2, said().join("\n"));
  assert.equal(W.applied.length, 1, `the harm of the hit, once: ${said().join("\n")}`);
  assert.ok(b.system.status.wounds.value < 12);
  assert.match(said()[1], /Engaged with: Gundrik\./);
});

// The table's window, covered, draws no walk to its end: td.x stays one move behind td._source
test("in a window nobody sees, the sheet and the record go by where the tokens stand, not where they are drawn", async () => {
  const { g } = meet([3, 0]);
  const b = W.tok("Bandit");
  b.x = 900;                                       // drawn where it came from
  b._source = { x: 300, y: 0, width: 1, height: 1, elevation: 0 };
  assert.match(await swing(g), /Engaged with: Gundrik\. Reaches: Gundrik 0 yd \(in reach\)\./);
  Object.assign(b, { x: 300, _source: { x: 900, y: 0, width: 1, height: 1, elevation: 0 } });   // gone, and drawn beside Gundrik still
  assert.match(sheet(), /Engaged with: nobody\. Reaches: Gundrik 12 yd /);
});

test("a fighter in a doorway is walled off from nobody: the sheet reads the same from both sides", async () => {
  const { g } = meet([3, 1], { gundrik: [2, 0] });
  walls([200, 50, 300, 50]);                         // a shut door on the line Gundrik's middle stands on; the bandit is off it
  const G = W.tok("Gundrik"), B = W.tok("Bandit");
  assert.deepEqual([N.inReach(G, B), N.inReach(B, G)], [true, true]);
  assert.match(await swing(g), /Engaged with: Gundrik\. Reaches: Gundrik 0 yd \(in reach\)\./);
  walls([200, 50, 300, 50], [350, 100, 350, 200]);   // each of them in a doorway of their own
  assert.deepEqual([N.inReach(G, B), N.inReach(B, G)], [true, true]);
});

test("a wall between two neighbours: neither Engaged nor in reach, and the sheet says why", async () => {
  const { g } = meet([3, 0]);
  walls([300, -100, 300, 200]);
  assert.match(await swing(g), /Engaged with: nobody\. Reaches: Gundrik 0 yd \(a wall between\)\./);
  delete globalThis.CONFIG;
  W.tok("Bandit").elevation = 4;
  assert.match(sheet(), /Engaged with: nobody\. Reaches: Gundrik 0 yd \(one of them is in the air\)\./);
});

test("in reach on a square map is a neighbouring square, for Engaged and for the sheet; one empty square between is a step", async () => {
  meet([4, 0]);
  await N.noteMelee(W.tok("Gundrik"), W.tok("Bandit"), 2, W.combat);
  assert.match(sheet(), /Engaged with: nobody\. Reaches: Gundrik 2 yd \(walk, or charge\)\./);
  W.tok("Bandit").x = 340;                         // pushed a little off the square beside
  assert.match(sheet(), /Engaged with: Gundrik\. Reaches: Gundrik 0 yd \(in reach\)\./);
  W.scene.grid.type = 0;                           // a gridless map: 2 yards between the edges is in reach (Core p. 159)
  W.tok("Bandit").x = 400;
  assert.match(sheet(), /Engaged with: Gundrik\. Reaches: Gundrik 0 yd \(in reach\)\./);
});

test("a PC who walks out of the foe's reach is told to the DM at that move, in a window nobody sees too", async () => {
  const { g } = meet([3, 0]);
  const G = W.tok("Gundrik"), told = [];
  G._source = { x: 200, y: 0, width: 1, height: 1, elevation: 0 };
  globalThis.DMHelperWatch = { say: (line) => told.push(line) };
  try {
    await swing(g);
    G._source = { ...G._source, x: 0 };            // G.x still says 200: the walk is not drawn
    for (const fn of W.hooks.updateToken) fn(G, { x: 0 }, {}, "p1");
    assert.equal(told.length, 1);
    assert.match(told[0], /Gundrik.* moved out of Bandit's reach while Engaged with it/);
  } finally { delete globalThis.DMHelperWatch; }
});

// ---- a foe's melee attack goes only as far as it reaches (#197, the second practice night: a goblin 9.5 yards short hit twice)
const foeLine = async (line) => { const n = said().length; const r = await F.npcAttack(F.parseAttackLine(line), "tutorial"); for (let i = 0; i < 60 && said().length === n && !r?.preData; i++) await new Promise((q) => setTimeout(q, 50)); return said().slice(n).join("\n"); };
const rolled = () => W.game.messages.contents.filter((m) => m.type === "test").length;

test("a foe's melee attack out of reach is refused with the yards and what it can still move; nothing is rolled, no turn taken, no Action spent (#197)", async () => {
  const { b } = meet([8, 0]);                                    // six squares off: 12 yards, 10 of them between
  await W.combat.nextTurn();                                     // the bandit's own Turn
  b.system.details.move = { value: 4 };
  await N.addMoved(W.tok("Bandit"), 6, "run");
  const s = await foeLine("> Attack: Bandit on Gundrik, charge");
  assert.match(s, /"> Attack: Bandit on Gundrik" did nothing: Gundrik is 12 yards off, out of reach of a melee attack\. Bandit has moved 6 yards this Turn and can still go 10 yards \(2 yards at a Walk\): "> Move:" it up to them/);
  assert.deepEqual([rolled(), b.system.status.advantage.value, F.secondAction(F.parseAttackLine("> Attack: Bandit on Gundrik"), W.scene)], [0, 0, null]);
  await N.addMoved(W.tok("Bandit"), 10, "run");
  assert.match(await foeLine("> Attack: Bandit on Gundrik"), /can go no further this Turn: it does not reach them now, so tell no blow\./);
  // by the stored place: a covered window still draws it where it began
  Object.assign(W.tok("Bandit"), { _source: { x: 300, y: 0, width: 1, height: 1, elevation: 0 } });
  await foeLine("> Attack: Bandit on Gundrik");
  assert.equal(rolled(), 1, "beside him it strikes");
});

test("a shot, a free attack and a blow the DM says goes over what stands between are not held to it (#197)", async () => {
  meet([8, 0]);
  await foeLine("> Attack: Bandit on Gundrik, free");            // at one who left its reach (Core p. 165)
  assert.equal(rolled(), 1);
  meet([3, 0]);
  walls([300, -50, 300, 150]);
  assert.match(await foeLine("> Attack: Bandit on Gundrik"), /a wall, a gate or a shut door stands between Bandit and Gundrik: no melee attack through it\. If the blow can go over or through it, write the line again with ", over"\./);
  assert.equal(rolled(), 0);
  await foeLine("> Attack: Bandit on Gundrik, over the fence");
  assert.equal(rolled(), 1);
  meet([8, 0]);
  assert.match(await foeLine("> Attack: Bandit on Gundrik, over"), /12 yards off/, "the word bridges no distance");
  meet([3, 0]);
  W.tok("Bandit").elevation = 4;
  assert.match(await foeLine("> Attack: Bandit on Gundrik"), /one of Bandit and Gundrik is in the air and the other is not/);
});
