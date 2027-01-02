// A fight no player character stands in goes on by itself, and stops when nobody does a thing (#226): soldiers against greenskins on a
// map with no character on it. Through the engine's own run of a reply's lines. Run: node --test tools/test/alone.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { F, W, actor, said, world } from "./small-fight.mjs";
const N = await import("../../dm-kit/voice/foundry-module/malus-narrator/npc.js");
const A = await import("../../dm-kit/voice/foundry-module/malus-narrator/alone.js");
const { QUIET_ROUNDS, aloneWords } = await import("../../dm-kit/voice/foundry-module/malus-narrator/blows-engine.js");

// at: {who: [column, row]}, squares of 2 yards; who stands on the tracker in this order
const YARD = { "Soldier 1": [0, 0], "Greenskin 1": [25, 0], "Soldier 2": [0, 2], "Greenskin 2": [27, 0] };
function field({ at = YARD, foes = Object.keys(at).filter((n) => /^Greenskin/.test(n)), pcs = [], dice = [20, 94, 20, 94, 20, 94] } = {}) {
  const a = Object.fromEntries(Object.keys(at).map((n) => [n, actor(n, pcs.includes(n) ? { type: "character", owner: "p1" } : {})]));
  world(Object.values(a), { at, foes, dice });
  if (pcs.length) W.game.users.push({ id: "p1", name: "Player One", isGM: false, active: true, targets: new Set() });
  W.game.canvas = { scene: W.scene };
  N.initNPC();
  W.table = [];      // what went to the DM's digest, no turn with it
  globalThis.DMHelperWatch = { say: (text) => W.table.push(text) };
  globalThis.MalusHands = { turnOver: () => false, noTurn: () => false };
  // Foundry tells of each step of the tracker
  globalThis.MalusCombat = { line: async (cmd) => {
    if (cmd === "next") { await W.combat.nextTurn(); for (const fn of W.hooks.updateCombat ?? []) await fn(W.combat, { turn: W.combat.turn }, {}, "gm"); }
    return null;
  } };
  globalThis.MalusNPC.deeds.turned(W.combat);   // (Foundry tells of a fight's start too)
  return a;
}
const run = (...lines) => F.playOrders({ text: "", orders: lines.map((line) => ({ k: line.match(/> (\w+)/)[1].toLowerCase(), line })) }, "tutorial", true, { beat: 0, wait: 300 });
const now = () => W.combat.combatant.name;
const step = (name) => { const td = W.tok(name); td.x += 100; for (const fn of W.hooks.updateToken ?? []) fn(td, { x: td.x }, {}, "gm"); };
const turns = () => said().filter((l) => /turn: play it/.test(l));

test("a turn with no blow: the DM goes on with the next fighter, and hears that it waits for nobody", async () => {
  field();
  await run("> Combat: next");
  assert.equal(now(), "Greenskin 1");
  assert.equal(said().length, 1);
  assert.match(said()[0], /It is Greenskin 1's turn: play it\./);
  assert.match(said()[0], /No player character is in this fight, so nobody is waited for: play the turns on/);
  await run("> Combat: next");
  assert.match(said()[1], /It is Soldier 2's turn: play it\./, "the side nobody set hostile too");
});

test("... and a reply whose last line is a walk, after the tracker went on", async () => {
  field();
  globalThis.MalusNPC.runLine = async () => "ok, 8 yards";
  await run("> Combat: next", "> Move: Greenskin 1 to Soldier 1, run");
  assert.equal(said().length, 1);
  assert.match(said()[0], /It is Greenskin 1's turn/);
});

test("both sides get a turn sheet, with the nearest three of the other side and how far", () => {
  field({ at: { ...YARD, "Greenskin 3": [29, 0], "Greenskin 4": [31, 0] } });
  const sheets = N.sheetsFor(W.combat, { from: 0 });
  assert.deepEqual(sheets.map((s) => s.trim().split(":")[0]), ["Soldier 1", "Greenskin 1", "Soldier 2", "Greenskin 2", "Greenskin 3", "Greenskin 4"]);
  assert.match(sheets[0], /Reaches: Greenskin 1 48 yd \(not this Turn\), Greenskin 2 52 [^,.]*, Greenskin 3 56 [^,.]*\./);
  assert.match(sheets[1], /Reaches: Soldier 1 48 yd[^,.]*, Soldier 2 /);
  assert.doesNotMatch(sheets[1], /Greenskin 2/);
});

test("one whole Round in which nobody moves, strikes or casts: one line for the table, no more turns for the DM", async () => {
  field();
  await run("> Combat: next"); await run("> Combat: next"); await run("> Combat: next");
  assert.equal(turns().length, 3);
  W.cards.length = 0;
  await run("> Combat: next");
  assert.equal(now(), "Soldier 1");
  assert.equal(turns().length, 3, "no fourth turn");
  assert.equal(W.cards.length, 1);
  assert.match(W.cards[0], /The fight stands still: nobody has moved, struck or cast a spell for a whole Round\./);
  assert.match(W.table.at(-1), /code gives you no more turns in it by itself/);
  await run("> Combat: next");
  assert.equal(turns().length, 4, "somebody spoke and the DM played on: another Round is theirs");
});

test("a Round of running counts as something done, and so does a blow", async () => {
  field();
  for (let i = 0; i < 12; i++) { if (i % 4 === 1) step(now()); await run("> Combat: next"); }
  assert.equal(turns().length, 12);
  const d = A.createDeeds(), c = W.combat, all = [...W.scene.tokens];
  const go = async (n) => { for (let i = 0; i < n; i++) { await c.nextTurn(); d.turned(c); } };
  d.turned(c);
  await go(3); d.did(c, { blow: true }); await go(3);
  assert.equal(d.ranOut(c, all), null);
  await go(2);
  assert.equal(d.ranOut(c, all), "idle");
  assert.equal(d.ranOut(c, all), null, "the count starts again");
});

test("running and never a blow: it stops too, after so many Rounds", async () => {
  field();
  const d = A.createDeeds(), c = W.combat, all = [...W.scene.tokens];
  d.turned(c);
  const from = c.round;
  while (!d.ranOut(c, all)) { d.did(c); await c.nextTurn(); d.turned(c); assert.ok(c.round < from + 50); }
  assert.equal(c.round, from + QUIET_ROUNDS);
});

test("what a walk came to goes with the next fighter's turn, in one prompt", async () => {
  field();
  globalThis.MalusNPC.runLine = async () => "failed: [Move] Soldier 1 walked 16 yards toward Greenskin 1 and stopped 32 yards short, by the gate: its Run is 16 yd (Core p. 165).";
  await run("> Move: Soldier 1 to Greenskin 1, run", "> Combat: next");
  assert.equal(said().length, 1);
  assert.match(said()[0], /It is Greenskin 1's turn: play it\..* Since your last reply: Soldier 1 walked 16 yards toward Greenskin 1.*nobody is waited for.*Turn sheets/s);
});

test("one side alone is no fight to go on with (#138)", async () => {
  field({ at: { "Greenskin 1": [0, 0], "Greenskin 2": [2, 0] }, foes: ["Greenskin 1", "Greenskin 2"] });
  await run("> Combat: next");
  assert.deepEqual(said(), []);
});

test("both sides set hostile, and nobody's character anywhere: one kind against the other", async () => {
  field({ foes: Object.keys(YARD) });
  const f = A.aloneFight(W.combat);
  assert.equal(f.against(W.tok("Soldier 1"), W.tok("Greenskin 1")), true);
  assert.equal(f.against(W.tok("Soldier 1"), W.tok("Soldier 2")), false);
});

test("the fight is won: nobody is told to play the winners against each other, though they are of two kinds", async () => {
  const a = field({ at: { "Soldier 1": [0, 0], "Goblin 1": [1, 0], "Orc Boss": [0, 1] }, foes: ["Goblin 1", "Orc Boss"] });
  assert.equal(A.aloneFight(W.combat).fighters.length, 3);
  a["Soldier 1"].system.status.wounds.value = 0;
  W.combat.turns[0].defeated = true;
  assert.equal(A.aloneFight(W.combat), null);
  await run("> Combat: next");
  assert.deepEqual(said(), []);
});

test("a character who stands in it changes nothing: the DM is woken for a foe's turn, a player's is waited for", async () => {
  field({ at: { Gundrik: [0, 0], ...YARD }, pcs: ["Gundrik"] });
  assert.equal(A.aloneFight(W.combat), null);
  assert.equal(aloneWords(null), "");
  await run("> Combat: next");
  assert.match(said()[0], /It is Soldier 1's turn: play it\./);
  assert.doesNotMatch(said()[0], /nobody is waited for/);
  W.combat.turn = W.combat.turns.length - 1;
  await run("> Combat: next");
  assert.equal(now(), "Gundrik");
  assert.equal(said().length, 1);
  assert.deepEqual(N.sheetsFor(W.combat, { from: 1 }).map((s) => s.trim().split(":")[0]), ["Greenskin 1", "Greenskin 2"]);
  assert.match(N.sheetsFor(W.combat, { from: 1 })[0], /Reaches: Gundrik/);
  for (let i = 0; i < 4; i++) { W.combat.turn = 1; await run("> Combat: next"); }
  assert.equal(W.table.length, 0, "and no count ends it");
});

test("... and so does one awake at 0 Wounds, who still has their turn (Core p. 172)", () => {
  const a = field({ at: { Gundrik: [0, 0], ...YARD }, pcs: ["Gundrik"] });
  a.Gundrik.system.status.wounds.value = 0;
  a.Gundrik.conds.add("prone");
  assert.equal(A.aloneFight(W.combat), null);
  const sheets = N.sheetsFor(W.combat, { from: 1 });
  assert.deepEqual(sheets.map((s) => s.trim().split(":")[0]), ["Greenskin 1", "Greenskin 2"]);
  assert.match(sheets[0], /Reaches: Gundrik/);
});

test("the only character lies Unconscious: the others fight on, but a player is at the table", async () => {
  const a = field({ at: { Gundrik: [0, 0], ...YARD }, pcs: ["Gundrik"] });
  a.Gundrik.system.status.wounds.value = 0;
  a.Gundrik.conds.add("unconscious");
  const f = A.aloneFight(W.combat);
  assert.equal(f.pcs, true);
  assert.equal(f.fighters.length, 4);
  assert.equal(aloneWords(f), "");
  await run("> Combat: next");
  assert.match(said()[0], /It is Soldier 1's turn/);
});
