// The DM and the combat tracker stay on the same turn (issue #138). In the practice night of 2026-12-25 the DM wrote the
// troll's attack while the tracker still stood on the PC who had just rolled: its "> Combat: next" after the blow then only
// reached the troll, nobody told the DM, and for twelve minutes it asked players for turns that were not theirs (their End
// my turn button was not there). Two things keep them together: a foe's attack written straight after a PC's done turn moves
// the tracker onto that foe, and a run of lines that ends on a foe's turn says so.
import { test } from "node:test";
import assert from "node:assert/strict";
import { F, W, actor, said, world } from "./small-fight.mjs";

function yard({ over = true, order = ["Gundrik", "Troll", "Lambert"] } = {}) {
  const pc = (n, u) => actor(n, { type: "character", owner: u });
  const a = { Gundrik: pc("Gundrik", "p1"), Lambert: pc("Lambert", "p2"), Troll: actor("Troll"), Wolf: actor("Wolf") };
  world(order.map((n) => a[n]), { at: { Gundrik: [0, 0], Troll: [1, 0], Lambert: [2, 0], Wolf: [3, 0] }, foes: ["Troll", "Wolf"], dice: [20, 94, 20, 94] });
  W.game.users.push(...["p1", "p2"].map((id) => ({ id, name: id, isGM: false, active: true, targets: new Set() })));
  W.asked = 0;
  globalThis.MalusHands = { turnOver: () => { W.asked++; return over; } };   // hands.js: may this turn be left?
  globalThis.MalusCombat = { line: async (cmd) => { if (cmd === "next") await W.combat.nextTurn(); return null; } };
  return a;
}
const now = () => W.combat.combatant.name;
const attack = (line) => F.npcAttack(F.parseAttackLine(line), "tutorial");
const run = (...lines) => F.playOrders({ text: "", orders: lines.map((line) => ({ k: line.match(/> (\w+)/)[1].toLowerCase(), line })) }, "tutorial", true, { beat: 0, wait: 300 });

test("a foe's attack right after a PC's done turn is on the foe's own turn", async () => {
  yard();
  await attack("> Attack: Troll on Gundrik");
  assert.equal(now(), "Troll");
});

test("a PC whose player has not finished keeps their turn", async () => {
  yard({ over: false });
  await attack("> Attack: Troll on Gundrik");
  assert.equal(now(), "Gundrik");
});

test("a free attack, a foe further down the order and a foe's own turn move nothing", async () => {
  yard();
  await attack("> Attack: Troll on Gundrik, free");
  assert.equal(now(), "Gundrik");
  yard({ order: ["Gundrik", "Troll", "Wolf"] });
  await attack("> Attack: Wolf on Gundrik");
  assert.equal(now(), "Gundrik", "the troll would be passed over");
  yard({ order: ["Troll", "Wolf", "Gundrik"] });
  await attack("> Attack: Wolf on Gundrik");
  assert.equal(now(), "Troll", "one foe's turn is not ended by another's attack");
  assert.equal(W.asked, 0);
});

test("a run that ends on a foe's turn tells the DM whose it is", async () => {
  yard();
  await run("> Combat: next");
  assert.equal(now(), "Troll");
  assert.equal(said().length, 1);
  assert.match(said()[0], /Round 2\. It is Troll's turn: play it\./);
  assert.doesNotMatch(said()[0], /Code told the blows/);
});

test("a last line that moved no turn wakes nobody: the foe whose turn it is may have acted", async () => {
  yard({ order: ["Troll", "Gundrik", "Lambert"] });
  await run("> Combat: remove Wolf");
  assert.equal(now(), "Troll");
  assert.deepEqual(said(), []);
});

test("a run that ends on a PC's turn says nothing", async () => {
  yard({ order: ["Troll", "Gundrik", "Lambert"] });
  await run("> Combat: next");
  assert.equal(now(), "Gundrik");
  assert.deepEqual(said(), []);
});

test("a foe that struck before the tracker came to it is not told to play its turn again", async () => {
  yard({ over: false });
  await attack("> Attack: Troll on Gundrik");
  assert.equal(now(), "Gundrik", "their player is not done");
  await run("> Combat: next");
  assert.equal(now(), "Troll");
  assert.match(said().at(-1), /Troll's turn, and its Action this Round is made: no second one\. End the turn with "> Combat: next"/);
  for (let i = 0; i < 3; i++) await W.combat.nextTurn();
  await run("> Combat: remove Nobody");
  assert.equal(now(), "Troll");
  await W.combat.nextTurn(); await W.combat.nextTurn();
  await run("> Combat: next");
  assert.match(said().at(-1), /It is Troll's turn: play it\./, "a new Round, a new Action");
});

test("struck while the Round's last fighter still acts, it has had the next Round's Action", async () => {
  yard({ over: false, order: ["Troll", "Lambert"] });
  await W.combat.nextTurn();
  await attack("> Attack: Troll on Lambert");
  assert.equal(now(), "Lambert");
  await run("> Combat: next");
  assert.equal(W.combat.round, 3);
  assert.match(said().at(-1), /Troll's turn, and its Action this Round is made/);
});

test("a free attack costs no Action", async () => {
  yard({ over: false });
  await attack("> Attack: Troll on Gundrik, free");
  await run("> Combat: next");
  assert.match(said().at(-1), /It is Troll's turn: play it\./);
});

test("with nobody of the party standing, a moved tracker alone wakes nobody", async () => {
  const a = yard({ order: ["Gundrik", "Troll", "Wolf"] });
  a.Gundrik.system.status.wounds.value = 0;
  await run("> Combat: next");
  assert.equal(now(), "Troll");
  assert.deepEqual(said(), []);
});

// Issue #141: in the campaign rehearsal of 2026-12-26 both foes of a fight struck twice in one Round.
test("a foe's second attack in one Round is refused, and the DM hears how its turn ends", async () => {
  yard({ order: ["Troll", "Gundrik", "Lambert"] });
  await run("> Attack: Troll on Gundrik, free");
  await run("> Attack: Troll on Gundrik");
  assert.doesNotMatch(said().at(-1), /did nothing/);
  await run("> Attack: Troll on Lambert", "> Combat: next");
  assert.equal(now(), "Troll", "the run stopped at the refused line");
  assert.match(said().at(-1), /"> Attack: Troll on Lambert" did nothing: Troll's Action this Round is made.*ends with "> Combat: next".*", extra"/);
  assert.match(said().at(-1), /not played and are dropped \(write the rest again\): > Combat: next/);
  await run("> Combat: next");
  assert.equal(now(), "Gundrik");
  const before = said().length;
  await run("> Attack: Troll on Gundrik");
  assert.match(said().at(-1), /did nothing: Troll's Action this Round is made/, "its turn has gone by");
  assert.equal(said().length, before + 1);
  for (let i = 0; i < 2; i++) await W.combat.nextTurn();
  await run("> Attack: Troll on Gundrik");
  assert.doesNotMatch(said().at(-1), /Action this Round is made/, "a new Round, a new Action");
});

test("a foe that strikes late, its turn gone by, has had its Action too", async () => {
  yard({ order: ["Troll", "Gundrik", "Lambert"] });
  await run("> Combat: next");
  await run("> Attack: Troll on Gundrik");
  assert.doesNotMatch(said().at(-1), /did nothing/);
  await run("> Attack: Troll on Gundrik");
  assert.match(said().at(-1), /did nothing: Troll's Action this Round is made/);
});

test("a Deathblow still open is no second Action", async () => {
  const a = yard({ order: ["Troll", "Gundrik", "Lambert"] });
  await run("> Attack: Troll on Gundrik");
  const id = (n) => W.combat.turns.find((t) => t.name === n).tokenId, line = F.parseAttackLine("> Attack: Troll on Lambert");
  assert.equal(F.secondAction(line, W.game.scenes.active), "Troll");
  a.Gundrik.system.status.wounds.value = 0;
  a.Troll.system.characteristics.ws.bonus = 3;
  F.deathblow({ scene: W.game.scenes.active, atk: a.Troll, def: a.Gundrik, attackerTokenId: id("Troll"), defenderTokenId: id("Gundrik"),
    f: { winner: "attacker", attacker: "Troll", defender: "Gundrik", hit: { before: a.Gundrik.system.status.wounds.max } } });
  assert.equal(F.secondAction(line, W.game.scenes.active), null);
  assert.equal(F.secondAction(F.parseAttackLine("> Attack: Troll on Gundrik"), W.game.scenes.active), "Troll", "never the same one twice");
});

test("a free attack, one a rule gives it, and the PCs' own are no second Action", async () => {
  yard({ order: ["Troll", "Gundrik", "Lambert"] });
  await run("> Attack: Troll on Gundrik");
  await run("> Attack: Troll on Gundrik, free");
  await run("> Attack: Troll on Gundrik, extra");
  assert.ok(!said().some((l) => /Action this Round is made, and it has only the one/.test(l)));
});
