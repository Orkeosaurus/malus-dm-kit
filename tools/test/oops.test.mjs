// The Oops! table (Core p. 160) by code: which result a number gives (#198), and what one costs in a Round to come, kept on
// the tracker (#199). oops-engine.js by itself, then the whole way through the fight engine on small-fight.mjs. The real one:
// dm-kit/build-test/second-night/ in the PC step. Run: node --test tools/test/oops.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { F, W, actor, said, strike, world } from "./small-fight.mjs";
const E = await import("../../dm-kit/voice/foundry-module/malus-narrator/oops-engine.js");
const N = await import("../../dm-kit/voice/foundry-module/malus-narrator/npc.js");
const T = await import("../../dm-kit/voice/foundry-module/malus-narrator/turn-check.js");

// ---------- which result (#198)
test("a number gives the result the book has there, all seven rows to their ends", () => {
  const ends = { hurt: [1, 20], last: [21, 40], minus: [41, 60], move: [61, 70], action: [71, 80], muscle: [81, 90], ally: [91, 100] };
  for (const [id, [from, to]] of Object.entries(ends)) assert.deepEqual([E.resultOf(from).id, E.resultOf(to).id], [id, id]);
  assert.equal(E.resultOf("?"), null);
  assert.equal(E.resultOf(0), null);
});
test("the table's own words stand when they are that number's; Foundry's misplaced rows give ours", () => {
  const jars = "Your melee weapon jars badly. Next round, you will act last regardless of Initiative order.";
  assert.deepEqual(E.wordsFor(30, jars), { id: "last", text: jars, own: false });
  const w = E.wordsFor(49, jars);        // the night of 12-30: a 49 read as the 21 to 40 row
  assert.equal(w.id, "minus");
  assert.match(w.text, /^The manoeuvre leaves them out of position .* next Round is at -10\.$/);
  assert.equal(E.wordsFor(19, "Next round, your Action suffers a penalty of -10.").id, "hurt");
  assert.deepEqual(E.wordsFor("?", "no die"), { id: null, text: "no die", own: false });
});

// ---------- when it is due
test("the next Round's costs are the next Round's; a Move or an Action still to come this Round is the one that is lost", () => {
  const at = (id, o) => E.dueRound(id, { round: 2, ...o });
  assert.deepEqual([at("last", { place: "later" }), at("minus", { place: "now" })], [3, 3]);
  assert.deepEqual([at("action", { place: "now", acted: true }), at("action", { place: "later" }), at("action", { place: "past" })], [3, 2, 3]);
  assert.deepEqual([at("move", { place: "now" }), at("move", { place: "now", moved: true }), at("move", { place: "later" })], [2, 3, 2]);
  assert.equal(at("hurt", {}), null);
  assert.deepEqual(E.keepDue({ last: 5, was: 40 }, "last", 3), { last: 5, was: 40 });
});

// ---------- the order
const T3 = (o = {}) => [{ id: "a", initiative: 50 }, { id: "f", initiative: 45, due: { last: 3 } }, { id: "l", initiative: 40 }].map((t) => ({ ...t, ...(o[t.id] ?? {}) }));
test("who acts last goes below everyone at the Round's start, and gets their own place back at the next", () => {
  assert.deepEqual(E.orderStep({ round: 2, turns: T3() }), [], "not due yet");
  const on = E.orderStep({ round: 3, turns: T3() });
  assert.deepEqual(on, [{ id: "f", initiative: 39, due: { last: 3, was: 45, at: 3 } }]);
  const low = [{ id: "a", initiative: 50 }, { id: "l", initiative: 40 }, { id: "f", initiative: 39, due: on[0].due }];
  assert.deepEqual(E.orderStep({ round: 3, turns: low }), [], "once");
  assert.deepEqual(E.orderStep({ round: 4, turns: low }), [{ id: "f", initiative: 45, due: { last: 3, was: null, at: 3 } }]);
  assert.deepEqual(E.orderStep({ round: 3, at: 1, turns: T3() }), [], "never once somebody has acted");
  assert.equal(E.orderStep({ round: 3, at: 1, turns: T3({ a: { out: true } }) }).length, 1, "the fallen first in the order have no turn");
});
test("two who act last keep their order; one who does so twice running keeps their own Initiative in mind", () => {
  const two = E.orderStep({ round: 3, turns: T3({ a: { due: { last: 3 } } }) });
  assert.deepEqual(two.map((x) => [x.id, x.initiative]), [["a", 39], ["f", 38]]);
  const again = E.orderStep({ round: 4, turns: [{ id: "a", initiative: 50 }, { id: "f", initiative: 39, due: { last: 4, was: 45, at: 3 } }] });
  assert.deepEqual(again, [{ id: "f", initiative: 49, due: { last: 4, was: 45, at: 4 } }]);
  assert.deepEqual(E.orderStep({ round: 3, turns: [{ id: "f", initiative: 45, due: { last: 3 } }] }), [{ id: "f", due: { last: 3, at: 3 } }], "alone");
});

// ---------- the whole way: three fighters, Gundrik first
function yard(dice) {
  const g = actor("Gundrik", { type: "character", owner: "p1", ws: 45 }), b = actor("Bandit"), l = actor("Lambert", { type: "character", owner: "p2" });
  world([g, b, l], { at: { Gundrik: [0, 0], Bandit: [1, 0], Lambert: [2, 0] }, foes: ["Bandit"], dice });
  W.game.users.push(...["p1", "p2"].map((id) => ({ id, name: id, isGM: false, active: true, targets: new Set() })));
  N.initNPC();
  return { g, b, l };
}
async function swing(who, at) {
  const n = said().length;
  await (await who.setupWeapon(who.itemTypes.weapon[0], { targets: [W.tok(at)] })).roll();
  for (let i = 0; i < 60 && said().length === n; i++) await new Promise((r) => setTimeout(r, 50));
  return said().at(-1);
}
const order = () => W.combat.turns.map((t) => t.name);
const step = async (n = 1) => { for (let i = 0; i < n; i++) { await W.combat.nextTurn(); await globalThis.MalusFight.orderSet(W.combat); } };

test("acting last is kept by code: told so, the order put right at the Round's start and back at the next (#199)", async () => {
  const { g } = yard([99, 90, 30]);                 // his fumble, the bandit's defence, the Oops!
  const s = await swing(g, "Bandit");
  assert.match(s, /Gundrik fumbled\. Oops!, rolled 30: .*they act last in the next Round.* \(Round 3: Gundrik acts last: code keeps that, so tell it and do nothing for it; the weapon's 1 Damage is yours to note\)\./);
  assert.ok(W.cards.some((c) => /<b>Oops!<\/b>.*<em>Round 3: Gundrik acts last\.<\/em>/.test(c)), "the table sees it");
  assert.deepEqual(order(), ["Gundrik", "Bandit", "Lambert"]);
  await step(3);
  assert.deepEqual([W.combat.round, order(), W.combat.combatant.name], [3, ["Bandit", "Lambert", "Gundrik"], "Bandit"]);
  await step(3);
  assert.deepEqual([W.combat.round, order(), W.combat.combatant.name], [4, ["Gundrik", "Bandit", "Lambert"], "Gundrik"]);
});

test("-10 on the next Round's Action: on the attack of their own Turn, never on a defence, gone the Round after (#199)", async () => {
  const { g, b } = yard([99, 90, 49]);
  await swing(g, "Bandit");
  const set = async (who, at, o = {}) => { const t = await who.setupWeapon(who.itemTypes.weapon[0], { targets: [W.tok(at)] }); Object.assign(t.context, o); F.afterSetup(t); return t.preData.testModifier; };
  assert.equal(await set(g, "Bandit"), 0, "not this Round's");
  await step(3);
  assert.equal(await set(g, "Bandit"), -10);
  assert.equal(await set(g, "Bandit", { defending: true }), 0);
  assert.match(T.report(T.factsOf(W.combat, { isPC: (a) => a.type === "character", playersAt: () => [] })).oops, /By an Oops! \(Core p\. 160\): -10 on this Round's Action \(code takes it off an attack/);
  await step(1);
  assert.equal(await set(g, "Bandit"), 0, "only on their own Turn");
  assert.equal(await set(b, "Gundrik"), 0);
  await step(2);
  assert.equal(await set(g, "Bandit"), 0);
});

test("a failed double on a Dodge is a Fumble too, though the system marks none (second practice night, #203)", async () => {
  const { g, b } = yard([20, 88, 30]);
  b.itemTypes.skill.push({ id: "s-Dodge", type: "skill", name: "Dodge", system: { total: { value: 60 }, advances: { value: 10 } } });
  const s = await swing(g, "Bandit");
  assert.match(s, /Dodge/);
  assert.match(s, /Bandit fumbled\. Oops!, rolled 30:/);
  W.dice.push(20, 77, 95);
  b.itemTypes.skill.at(-1).system.total.value = 80;
  await step(3);
  assert.doesNotMatch(await swing(g, "Bandit"), /fumbled/, "a double that passes is none");
});

test("a lost Action: the foe's attack that Round is refused with the reason, and the sheet says so (#199)", async () => {
  const { g } = yard([44, 99, 75]);                 // the bandit fumbles its defence on Gundrik's Turn: its Action is still to come
  const s = await swing(g, "Bandit");
  assert.match(s, /Bandit fumbled\. Oops!, rolled 75: .*\(Round 2: Bandit has no Action: code keeps that/);
  await step();
  assert.equal(F.secondAction(F.parseAttackLine("> Attack: Bandit on Gundrik"), W.scene), "Bandit");
  assert.match(N.sheetsFor(W.combat, { from: 1 })[0], /An Oops!: its Action this Round is lost \(p\. 160\)\./);
  const n = said().length;
  await F.playOrders({ text: "", orders: [{ k: "attack", line: "> Attack: Bandit on Gundrik" }] }, "tutorial", true, { beat: 0, wait: 300 });
  assert.match(said()[n], /did nothing: Bandit lost this Round's Action to an Oops! \(Core p\. 160\)\. Tell no blow\./);
  await step(3);
  assert.equal(F.secondAction(F.parseAttackLine("> Attack: Bandit on Gundrik"), W.scene), null, "the Round after it acts again");
});

test("a lost Move: nothing left to walk, for a foe and for a player's own token (#199)", async () => {
  const { g } = yard([44, 99, 65]);
  g.system.details.move = { value: 4 };
  await swing(g, "Bandit");
  assert.deepEqual([N.allowanceFor(W.tok("Bandit")).move, N.moveLeft(W.tok("Bandit")).run], ["none", 0]);
  assert.match(N.sheetsFor(W.combat, { from: 1 })[0], /No Move\. An Oops!: its Move this Round is lost \(p\. 160\)\./);
  await step(3);
  assert.equal(N.allowanceFor(W.tok("Bandit")).move, "normal");
  assert.equal(N.allowanceFor(W.tok("Gundrik")).move, "normal");
});

test("what is the DM's stays the DM's: a Wound, a Torn Muscle, an ally hit; and outside a fight nothing is kept (#199)", async () => {
  const { g } = yard([99, 90, 12]);
  assert.match(await swing(g, "Bandit"), /rolled 12: They catch themselves and lose 1 Wound.* \(not applied: play it; Wounds it costs are a "> Damage:" line\)\./);
  const torn = yard([99, 90, 85]);
  assert.match(await swing(torn.g, "Bandit"), /rolled 85: .*\(not applied: play it; it costs no Wounds, so no "> Damage:" line for it: the torn muscle is all it gives\)\./, "(#211)");
  assert.equal(E.dueOf(W.combat.combatant), null);
  assert.equal(E.dueWords({ last: 3 }, 2), "");
});

// ---------- a Fumble that Fortune takes back (fifth practice night, #235: his -10 stayed though the reroll was no Fumble)
const again = async (roll, how, ...dice) => {
  const n = said().length;
  W.dice.push(...dice);
  await roll.useFortune(how);
  for (let i = 0; i < 60 && said().length === n; i++) await new Promise((r) => setTimeout(r, 50));
  return said().at(-1);
};
const attackBy = async (who, at) => {
  const n = said().length, roll = await who.setupWeapon(who.itemTypes.weapon[0], { targets: [W.tok(at)] });
  await roll.roll();
  for (let i = 0; i < 60 && said().length === n; i++) await new Promise((r) => setTimeout(r, 50));
  return roll;
};
const fighter = (name) => W.combat.turns.find((t) => t.name === name);

test("a reroll takes back what code kept for the Fumble, and the line says so (#235)", async () => {
  const { g } = yard([99, 90, 49]);
  const roll = await attackBy(g, "Bandit");
  assert.equal(E.isDue(E.dueOf(fighter("Gundrik")), "minus", 3), true);
  const s = await again(roll, "reroll", 40, 90);
  assert.doesNotMatch(s, /fumbled/);
  assert.match(s, /Gundrik's Fumble no longer stands, and its Oops! \(rolled 49\) with it: code has taken back "Round 3: Gundrik's Action is at -10"\./);
  assert.equal(E.isDue(E.dueOf(fighter("Gundrik")), "minus", 3), false);
  assert.ok(W.cards.some((c) => /The Oops! no longer stands.*Round 3: Gundrik's Action is at -10/.test(c)), "the table sees it");
});
test("what the DM was to play of it is for the DM to take back; a reroll that fumbles too has its own Oops!", async () => {
  const { g } = yard([99, 90, 12]);
  let s = await again(await attackBy(g, "Bandit"), "reroll", 40, 90);
  assert.match(s, /its Oops! \(rolled 12\) with it: take back what you told or noted of it\./);
  const two = yard([99, 90, 49]);
  s = await again(await attackBy(two.g, "Bandit"), "reroll", 88, 90, 75);
  assert.match(s, /Oops!, rolled 75:/);
  assert.match(s, /its Oops! \(rolled 49\) with it/);
  const due = E.dueOf(fighter("Gundrik"));
  assert.deepEqual([E.isDue(due, "minus", 3), E.isDue(due, "action", 3)], [false, true]);
});
test("a Fumble told once is not rolled for again: +1 SL keeps the dice, and the other side's reroll is not its own (#235)", async () => {
  const { g } = yard([99, 90, 49, 90]);
  const s = await again(await attackBy(g, "Bandit"), "addSL");
  assert.doesNotMatch(s, /Oops!/);
  assert.equal(E.isDue(E.dueOf(fighter("Gundrik")), "minus", 3), true);
});
test("an ally hit comes with its numbers and the line that gives its die to a player (#235)", async () => {
  const { g } = yard([99, 90, 95]);
  const s = await attackBy(g, "Bandit").then(() => said().at(-1));
  assert.match(s, /Oops!, rolled 95: .*\(not applied: play it in your next reply, before anything else\. Who is hit is a die's to say, a player's best: "> Roll for <PC>: 1d2, who it hits", with who is which, of those of Gundrik's own side in range\. The hit is at \+9 SL: "> Damage: <who>, 16"\. Nobody in range: "> Damage: Gundrik, 16" and "> Do: condition Gundrik, Stunned"\)\./);
});
