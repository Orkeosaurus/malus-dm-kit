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
  // hands.js: may this turn be left? and has a PC further on none to wait for (its own test: hands.test.mjs)
  const laidOut = (cb) => ["unconscious", "surprised"].some((k) => cb.actor.conds.has(k));
  globalThis.MalusHands = { turnOver: () => { W.asked++; return over; }, laidOut, noTurn: (cb) => !!W.away?.includes(cb.name) || laidOut(cb) };
  W.away = [];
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
  assert.deepEqual(said().filter((l) => /turn: play it|It is Troll/.test(l)), []);   // (the blow of the test before may land here)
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

// Second practice night, 2026-12-30 (#203): "> Attack: Road thief 2" was played while the tracker stood on Road thief 1, and the
// same line on its real turn was refused.
test("a foe's attack before its turn: the tracker goes on when all before it are done, else the DM hears whose turn comes first", async () => {
  yard({ order: ["Troll", "Wolf", "Gundrik", "Lambert"] });
  await run("> Attack: Wolf on Gundrik", "> Combat: next");
  assert.equal(now(), "Troll");
  assert.match(said().at(-1), /"> Attack: Wolf on Gundrik" did nothing: Troll's turn comes first, and it has not acted this Round: play it, or pass it with "> Combat: next"\. Tell no blow of Wolf's yet\..*", extra"/);
  assert.match(said().at(-1), /not played and are dropped/);
  await run("> Attack: Troll on Gundrik");
  await run("> Attack: Wolf on Gundrik");
  assert.equal(now(), "Wolf", "the DM left \"> Combat: next\" out after the Troll's blow");
  assert.doesNotMatch(said().at(-1), /did nothing/);
});

test("... one that can do nothing, or has only moved, is done too; a player's turn is waited for", async () => {
  let a = yard({ order: ["Troll", "Wolf", "Gundrik"] });
  a.Troll.conds.add("surprised");
  await run("> Attack: Wolf on Gundrik");
  assert.equal(now(), "Wolf");
  yard({ order: ["Troll", "Wolf", "Gundrik"] });
  const npc = globalThis.MalusNPC;
  globalThis.MalusNPC = { ...npc, moveLeft: (td) => ({ moved: td.name === "Troll" ? 6 : 0 }) };
  try { await run("> Attack: Wolf on Gundrik"); } finally { globalThis.MalusNPC = npc; }
  assert.equal(now(), "Wolf");
  yard({ order: ["Gundrik", "Troll", "Wolf"], over: false });
  await run("> Attack: Troll on Gundrik");
  assert.equal(now(), "Gundrik");
  assert.match(said().at(-1), /did nothing: Gundrik's turn comes first, and only their player ends it: wait for them/);
  yard({ order: ["Gundrik", "Troll", "Lambert", "Wolf"] });
  await run("> Attack: Wolf on Gundrik");
  assert.equal(now(), "Gundrik", "nothing moves while somebody is still to come");
  assert.match(said().at(-1), /Troll's turn comes first/);
  await run("> Attack: Wolf on Gundrik, extra");
  assert.doesNotMatch(said().at(-1), /comes first/);
  a = yard({ order: ["Gundrik", "Lambert", "Troll"] });
  a.Gundrik.conds.add("surprised"); a.Lambert.conds.add("surprised");
  await run("> Attack: Troll on Gundrik");
  assert.equal(now(), "Troll", "an ambush: the Surprised have no Action to wait for");
});

test("... a PC awake at 0 Wounds still has their turn (Core p. 172); one whose player is away has none", async () => {
  let a = yard({ order: ["Gundrik", "Troll"], over: false });
  a.Gundrik.system.status.wounds.value = 0;
  await run("> Attack: Troll on Lambert");
  assert.equal(now(), "Gundrik");
  assert.match(said().at(-1), /Gundrik's turn comes first/);
  a = yard({ order: ["Troll", "Gundrik", "Wolf"] });
  a.Gundrik.system.status.wounds.value = 0;
  a.Troll.conds.add("surprised");
  await run("> Attack: Wolf on Lambert");
  assert.equal(now(), "Troll", "he stands between them, and is not passed over");
  yard({ order: ["Troll", "Lambert", "Wolf"] }).Troll.conds.add("surprised");
  W.away = ["Lambert"];
  await run("> Attack: Wolf on Gundrik");
  assert.equal(now(), "Wolf", "nobody is waited for who cannot answer");
});

test("... a new Round whose order an Oops! has changed: the tracker stops at the first who has a turn (#199)", async () => {
  yard({ order: ["Troll", "Lambert", "Wolf", "Gundrik"] });
  const c = W.combat, round = c.round;
  await c.update({ turn: 3 });
  await c.turns[0].setFlag("malus-narrator", "oops", { last: round + 1 });
  globalThis.MalusHands.turnOver = (x) => x.combatant.name === "Gundrik";
  await run("> Attack: Troll on Gundrik");
  assert.deepEqual([c.round, now(), c.turns.at(-1).name], [round + 1, "Lambert", "Troll"]);
  assert.match(said().at(-1), /Lambert's turn comes first/);
  yard({ order: ["Troll", "Lambert", "Wolf", "Gundrik"] });
  const d = W.combat;
  await d.update({ turn: 3 });
  await d.turns[0].setFlag("malus-narrator", "oops", { last: d.round + 1 });
  globalThis.MalusHands.turnOver = (x) => x.combatant.name === "Gundrik";
  await attack("> Attack: Troll on Gundrik");
  assert.equal(now(), "Lambert", "nor does a blow played by itself take everybody's turn");
});

// Fourth campaign rehearsal, 2026-12-27: the DM had closed the session, and the run written before it played on and killed a PC.
test("once the table asks to stop, what an earlier reply still has to play is dropped, and the DM hears it", async () => {
  const fetch = globalThis.fetch;
  const asked = async (stopAt) => {
    globalThis.fetch = async () => ({ json: async () => ({ count: 0, history: [], stopAt }) });
    try { await F.pollDM(); } finally { globalThis.fetch = fetch; }
  };
  const run = (began, ...lines) => F.playOrders({ text: "", began, orders: lines.map((line) => ({ k: line.match(/> (\w+)/)[1].toLowerCase(), line })) }, "tutorial", true, { beat: 0, wait: 300 });
  yard({ order: ["Troll", "Gundrik", "Lambert"] });
  await asked(100);
  await run(90, "> Attack: Troll on Gundrik", "> Combat: next");
  assert.equal(now(), "Troll");
  assert.equal(said().length, 1);
  assert.match(said()[0], /The fight stands still on Troll's turn, and the tracker keeps it so for next time\. The table asked to stop, so these lines of yours were not played.*: > Attack: Troll on Gundrik \| > Combat: next$/);
  await run(110, "> Combat: next");                     // written after it: play goes on
  assert.equal(now(), "Gundrik");
  // asked while an attack is under way: it is settled, the rest is not played
  yard({ order: ["Troll", "Wolf", "Gundrik", "Lambert"] });
  await asked(0);
  const line = globalThis.MalusCombat.line;
  globalThis.MalusCombat.line = async (cmd) => { await asked(200); return line(cmd); };
  await run(150, "> Combat: next", "> Attack: Wolf on Gundrik", "> Combat: next");
  assert.equal(now(), "Wolf");
  assert.match(said().at(-1), /stands still on Wolf's turn, .*> Attack: Wolf on Gundrik \| > Combat: next$/);
  yard({ order: ["Troll", "Wolf", "Gundrik", "Lambert"] });
  await run(150, "> Combat: next");
  assert.deepEqual(said().length, 1, "dropped");
  await asked(0);
});

test("a walk that ends at the foe's Run was made: the run goes on, and the DM hears it once at the end", async () => {
  const short = "failed: [Move] Troll walked 16 yards toward Gundrik and stopped 12 yards short, by the gate: its Run is 16 yd (Core p. 165).";
  yard({ order: ["Troll", "Wolf", "Gundrik", "Lambert"] });
  globalThis.MalusNPC = { ...(globalThis.MalusNPC ?? {}), runLine: async () => short };
  await run("> Move: Troll to Gundrik, run", "> Combat: next", "> Move: Wolf to Gundrik, run", "> Combat: next");
  assert.equal(now(), "Gundrik");
  assert.equal(said().length, 1);
  assert.match(said()[0], /Troll walked 16 yards toward Gundrik and stopped 12 yards short/);
  assert.doesNotMatch(said()[0], /did nothing|run stopped/);
  // its own attack is next: it has not the reach, so the run stops there
  yard({ order: ["Troll", "Wolf", "Gundrik", "Lambert"] });
  await run("> Move: Troll to Gundrik, run", "> Attack: Troll on Gundrik", "> Combat: next");
  assert.equal(now(), "Troll");
  assert.match(said()[0], /"> Move: Troll to Gundrik, run" fell short: Troll walked 16 yards.*The run stopped here/s);
  // (another foe's attack is none of its business)
  yard({ order: ["Troll", "Wolf", "Gundrik", "Lambert"] });
  await run("> Move: Troll to Gundrik, run", "> Combat: next", "> Combat: next");
  assert.equal(now(), "Gundrik");
  // stopped by a wall: a failure as ever
  yard({ order: ["Troll", "Wolf", "Gundrik", "Lambert"] });
  globalThis.MalusNPC.runLine = async () => "failed: [Move] Troll walked 2 yards toward Gundrik and stopped 5 yards short, by the gate: Troll has no room that way.";
  await run("> Move: Troll to Gundrik", "> Combat: next");
  assert.match(said()[0], /did nothing: \[Move\] Troll walked 2 yards/);
  delete globalThis.MalusNPC.runLine;
});

// Fifth practice night, 2027-01-02 (#234): two lines in one second were two turns, and the second wrote the first's lines again.
test("the bridge hears up to which reply the fight lines are played, before the line that answers them", async () => {
  const states = [], order = [];
  globalThis.MalusHand = { state: async () => { states.push(F.playedUpTo.tutorial); order.push("state"); }, flush: async () => {} };
  const fetch = globalThis.fetch;
  try {
    const t = F.playedUpTo.tutorial + 10;
    const reply = (t, ...lines) => F.playOrders({ text: "", t, orders: lines.map((line) => ({ k: line.match(/> (\w+)/)[1].toLowerCase(), line })) }, "tutorial", true, { beat: 0, wait: 300 });
    yard({ order: ["Troll", "Wolf", "Gundrik", "Lambert"] });
    globalThis.MalusFight.quiet = false;
    globalThis.fetch = async (url) => { if (String(url).endsWith("/say")) order.push("say"); return { json: async () => ({}) }; };
    let during = null;
    const line = globalThis.MalusCombat.line;
    globalThis.MalusCombat.line = async (cmd) => { during = F.playedUpTo.tutorial; return line(cmd); };
    await reply(t, "> Combat: next");                       // it ends on a foe's turn: the DM is told
    assert.ok(during < t, "while they play they are not done");
    assert.equal(F.playedUpTo.tutorial, t);
    assert.deepEqual(states, [t]);
    assert.deepEqual(order, ["state", "say"]);
    order.length = 0;                                       // a run that stops: what it names as dropped is no longer under way
    globalThis.MalusCombat.line = async () => "\"> Combat: next\" was refused: it is still Wolf's turn.";
    await reply(t + 5, "> Combat: next", "> Combat: next");
    assert.deepEqual(order.slice(0, 2), ["state", "say"]);
    assert.equal(F.playedUpTo.tutorial, t + 5);
    await reply(t + 2, "> Combat: next");
    assert.equal(F.playedUpTo.tutorial, t + 5, "never back");
  } finally { globalThis.fetch = fetch; delete globalThis.MalusHand; }
});

test("after a blow code told, the tracker goes past a player who lies Unconscious, to the one whose turn it is (#235)", async () => {
  const { Lambert } = yard({ order: ["Gundrik", "Lambert", "Troll"] });
  Lambert.conds.add("unconscious");
  const blow = { routine: true, attacker: { pc: true, tokenId: "t-Gundrik" } };
  await F.afterBlow("tutorial", blow, { blow: "told" }, W.scene);
  assert.equal(now(), "Troll");
  assert.match(said().at(-1), /It is Troll's turn: play it/);
});
test("... but not past one whose player is only out of the game for now: a window loaded again loses no turn", async () => {
  yard({ order: ["Gundrik", "Lambert", "Troll"] });
  W.away = ["Lambert"];
  await F.afterBlow("tutorial", { routine: true, attacker: { pc: true, tokenId: "t-Gundrik" } }, { blow: "told" }, W.scene);
  assert.equal(now(), "Lambert");
});
