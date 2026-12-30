// What a roll's modifiers may add up to (rules audit #156, #157): different Conditions do not stack (Core p. 167), and
// each side of the rest is held at -30 and +60 (Core p. 162, Combining Difficulties) with Advantage outside it (Dustin,
// 2026-12-29). The numbers are the book's; the system's half is written from WFRP4e 10.1.2 as read.
// Run: node --test tools/test/limits.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { cardLines, holdModifiers, moreAfter, worth } from "../../dm-kit/voice/foundry-module/malus-narrator/limits-engine.js";

const FATIGUED = { name: "Fatigued", label: "Penalty to all Tests (Fatigued)" }, PRONE = { name: "Prone", label: "Tests related to movement of any kind" };
const ENTANGLED = { name: "Entangled", label: "Tests related to movement of any kind" }, POISONED = { name: "Poisoned", label: "Poisoned" };
const L = (label, n) => ({ label, n });
const sum = (lines) => lines.reduce((s, x) => s + x.n, 0);
const hold = (lines, more = {}) => holdModifiers({ modifier: sum(lines), lines, ...more });

test("the card's list of modifiers is read back: the system's lines and code's own, only the modifiers", () => {
  const html = "<p>&#8226; Penalty to all Tests (Fatigued) (-20 Modifier)</p><p>&#8226; Advantage (+10 Modifier)</p><p>&#8226; Unbalanced (-1 SL Bonus)</p><p>&#8226; Some note</p>• Outnumbering 2 to 1 (+20 Modifier)<br>• Offhand (Core p. 162) (-20 Modifier)<br>";
  assert.deepEqual(cardLines(html), [L("Penalty to all Tests (Fatigued)", -20), L("Advantage", 10), L("Outnumbering 2 to 1", 20), L("Offhand (Core p. 162)", -20)]);
  assert.deepEqual(cardLines(""), []);
  assert.deepEqual(cardLines(undefined), []);
});

test("the book's example: Fatigued and Prone are -20, not -30 (Core p. 167)", () => {
  const h = hold([L(FATIGUED.label, -10), L(PRONE.label, -20)], { conditions: [FATIGUED, PRONE] });
  assert.equal(h.add, 10);
  assert.deepEqual(h.together, { names: ["Fatigued", "Prone"], n: 10 });
  assert.equal(h.low, 0);
});

test("the same Condition stacks: Fatigued 2 with Poisoned 1 is -20", () => {
  assert.equal(hold([L(FATIGUED.label, -20), L(POISONED.label, -10)], { conditions: [FATIGUED, POISONED] }).add, 10);
  assert.equal(hold([L(FATIGUED.label, -20)], { conditions: [FATIGUED] }).add, 0, "one Condition alone is left as it is");
});

test("Entangled and Prone share the system's words and are still two Conditions", () => {
  const h = hold([L(ENTANGLED.label, -10), L(PRONE.label, -20)], { conditions: [ENTANGLED, PRONE] });
  assert.deepEqual(h.together, { names: ["Entangled", "Prone"], n: 10 });
});

test("a penalty that is no Condition stays beside the worst Condition", () => {
  assert.equal(hold([L(FATIGUED.label, -10), L("Offhand", -20)], { conditions: [FATIGUED] }).add, 0);
});

test("penalties together stop at -30: a called shot in the fog is Very Hard, not -40 (the book's example, Core p. 162)", () => {
  const h = hold([L("Called Shot", -20)], { difficulty: -20 });
  assert.equal(h.low, 10);
  assert.equal(h.add, 10);
});

test("bonuses together stop at +60: Point Blank at an Enormous target is not +80", () => {
  const h = hold([L("Range - Point Blank", 40), L("Shooting at an Enormous target", 40)]);
  assert.equal(h.high, -20);
  assert.equal(h.add, -20);
});

test("each side is held before the two are added: -30 with +20 is -10 (Core p. 162)", () => {
  assert.equal(hold([L("Target Prone", 20)], { difficulty: -30 }).add, 0);
  const h = hold([L("Deep snow", -30), L("Darkness", -20), L("Target Prone", 20)]);
  assert.equal(h.add, 20, "-50 is held at -30, then +20: -10 in all");
});

test("Advantage goes on top of the limit (Dustin, 2026-12-29), a held second strike's too", () => {
  assert.equal(hold([L("Advantage", 40), L("Outnumbering 3 to 1", 40), L("Charging", 20)]).add, 0, "+60 and +40 for 4 Advantage");
  assert.equal(hold([L("Advantage", 40), L("Outnumbering 3 to 1", 40), L("Range", 40)]).add, -20);
  assert.equal(hold([L("Advantage", 30), L("Dual Wielder: the first strike's Advantage, only if both hit (Core p. 136)", -10)], { difficulty: -30 }).add, 0, "taking Advantage back is no penalty");
  assert.equal(hold([L("Shooting in the dark", -40), L("Advantage", 10)]).add, 10, "-30 and then +10, not -30 in all");
});

test("a Talent by which a penalty is none, or half of one, takes it back and is no bonus (Core p. 132)", () => {
  assert.equal(hold([L("Offhand", -20), L("Ambidextrous", 20), L("Called Shot", -20)]).add, 0, "the off hand costs nothing: -20 in all");
  assert.equal(hold([L("Offhand", -20), L("Ambidextrous", 10), L("Called Shot", -20)]).add, 0, "-10 and -20: -30 in all");
  assert.equal(hold([L("Range - Extreme", -30), L("Sniper", 15), L("Cover", -20)]).add, 5, "half of Extreme (Core p. 145): -35 is held at -30");
});

test("one number with a bonus and a penalty in it is counted on both sides", () => {
  const own = "Initial", minus = -30;
  // a free attack's +20 with -30 for the dark, by one who is Fatigued: -40 is held at -30, then +20
  assert.equal(hold([L(FATIGUED.label, -10), L(own, -10)], { conditions: [FATIGUED], own, minus }).add, 10);
  assert.equal(hold([L(FATIGUED.label, -10)], { conditions: [FATIGUED], own, minus: -20 }).add, 0, "+20 and -20 leave no line: -30 and +20");
  assert.equal(holdModifiers({ modifier: -20, lines: [L("Cover", -10)], own, minus }).add, 10, "put on after the dialog, on no line");
  assert.equal(hold([L(own, -30)], { own, minus }).add, 0);
});

test("a penalty that comes once the roll is made counts inside the same limit", () => {
  const full = hold([L("Cover", -30), L("Target Prone", 20)]), near = hold([L("Cover", -20)]);
  assert.equal(moreAfter(full, -10), 0);
  assert.equal(moreAfter(near, -10), -10);
  assert.equal(moreAfter(near, -20), -10);
});

test("what is on no line counts too: the rest of the modifier", () => {
  assert.equal(holdModifiers({ modifier: -40, lines: [L("Long range", -20)] }).add, 10);
});

test("what one modifier is still worth once the limit cut it", () => {
  const h = hold([L("Long range", -10), L("Moved", -10), L("Target engaged in melee", -20)]);
  assert.equal(h.add, 10);
  assert.equal(worth(h, -20), -10, "without the melee the shot is at -20, with it at -30");
  assert.equal(worth(h, -10), 0);
  const g = hold([L("Range", 40), L("Size", 40)]);
  assert.equal(worth(g, 40), 20);
  assert.equal(worth(hold([L("Size", 20)]), 20), 20, "nothing cut: all of it");
});

// ---------------------------------------------------------------- on the system's rolls (limits.js)
globalThis.game = { i18n: { localize: (k) => k }, wfrp4e: { config: {}, rolls: {} } };
const { holdRoll, patchRolls } = await import("../../dm-kit/voice/foundry-module/malus-narrator/limits.js");
const { limitWords } = await import("../../dm-kit/voice/foundry-module/malus-narrator/limits-engine.js");
// the system's order (10.1.2): scripts before the roll, the target worked out from the number and what counts, the result
class TestWFRP {
  constructor({ base = 40, modifier = 0, difficulty = 0, lines = [], actor = { effects: [] }, options = {}, target } = {}) {
    this.actor = actor; this.base = base; this.result = {};
    this.preData = { testModifier: modifier || sum(lines), testDifficulty: difficulty, options, ...(target ? { target } : {}) };
    this.context = { breakdown: { modifier: this.preData.testModifier, modifiersBreakdown: lines.map((x) => `<p>&#8226; ${x.label} (${x.n >= 0 ? "+" : ""}${x.n} Modifier)</p>`).join("") } };
  }
  get targetModifiers() { return this.preData.testModifier + this.preData.testDifficulty + (this.preData.postOpposedModifiers?.target || 0); }
  async runPreEffects() { if (this.late) this.preData.testModifier += this.late; }
  async rollDices() { this.result.roll = 50; }
  computeResult() { this.result.target = this.preData.target ?? this.base + this.targetModifiers; }
  async roll() { await this.runPreEffects(); await this.rollDices(); this.computeResult(); return this; }
}
const condition = (name, label, more = []) => ({ name, isCondition: true, scripts: [{ trigger: "dialog", options: {}, Label: label }, ...more] });
const tired = { effects: [condition("Fatigued", FATIGUED.label), condition("Prone", PRONE.label, [{ trigger: "dialog", options: { targeter: true }, Label: "Bonus to melee attacks" }]), { name: "Frenzy", scripts: [] }] };

test("every roll is held as it is made: Fatigued and Prone cost a Dodge 20, and the card and the DM are told", async () => {
  game.wfrp4e.rolls.TestWFRP = TestWFRP;
  assert.equal(patchRolls(), true);
  assert.equal(patchRolls(), false, "wrapped once");
  const t = await new TestWFRP({ base: 40, actor: tired, lines: [L(FATIGUED.label, -10), L(PRONE.label, -20)] }).roll();
  assert.equal(t.result.target, 20);
  assert.equal(t.result.roll, 50, "the system still rolls its dice");
  assert.equal(t.context.breakdown.modifier, -20);
  assert.match(t.context.breakdown.modifiersBreakdown, /&#8226; Fatigued and Prone do not stack \(Core p\. 167\) \(\+10 Modifier\)/);
  assert.equal(limitWords(t), "Fatigued and Prone do not stack: only the highest penalty counts, +10 put back (Core p. 167)");
});

test("the limit on a roll: +80 is +60, on the card and in the words; a roll inside it says nothing", async () => {
  const t = await new TestWFRP({ base: 30, lines: [L("Range - Point Blank", 40), L("Size", 40)], options: { sizeModifier: 40 } }).roll();
  assert.equal(t.result.target, 90);
  assert.match(t.context.breakdown.modifiersBreakdown, /Bonuses together: \+60 at most \(Core p\. 162\) \(-20 Modifier\)/);
  assert.equal(limitWords(t), "bonuses together are held at +60, -20 (Core p. 162)");
  const p = await new TestWFRP({ base: 50, difficulty: -30, lines: [L("Darkness", -20)] }).roll();
  assert.equal(p.result.target, 20);
  assert.equal(limitWords(p), "penalties together are held at -30, +20 (Core p. 162)");
  const plain = await new TestWFRP({ lines: [L("Advantage", 10)] }).roll();
  assert.equal(plain.result.target, 50);
  assert.equal(limitWords(plain), "");
  assert.doesNotMatch(plain.context.breakdown.modifiersBreakdown, /Core/);
});

test("a reroll of the same test is not held twice; what a script adds before the roll is counted", async () => {
  const t = new TestWFRP({ base: 50, lines: [L("Darkness", -20), L("Cover", -20)] });
  await t.roll();
  assert.equal(t.result.target, 20);
  await t.roll();
  assert.equal(t.result.target, 20);
  const s = new TestWFRP({ base: 50, lines: [L("Darkness", -20)] });
  s.late = -20;
  assert.equal((await s.roll()).result.target, 20);
});

test("a cast's or a prayer's number was worked out by the dialog already: it is put right too", async () => {
  const t = await new TestWFRP({ actor: tired, lines: [L(FATIGUED.label, -10), L(PRONE.label, -20)], target: 25 }).roll();
  assert.equal(t.result.target, 35);
});

test("what the system reads back after the roll is what the modifier was still worth", async () => {
  const shot = await new TestWFRP({ base: 60, lines: [L("Long range", -10), L("Moved", -10), L("Target engaged in melee", -20)], options: { engagedModifier: -20 } }).roll();
  assert.equal(shot.result.target, 30);
  assert.equal(shot.preData.options.engagedModifier, -10, "a 35 would have hit without the melee, a 45 would not");
  assert.deepEqual([shot.preData.options.malusLimits.low, shot.preData.options.malusLimits.lowAstray], [10, 0], "a stray shot's -20 is inside the limit");
  const group = { bonus: 60, n: 13 };
  const big = await new TestWFRP({ base: 20, lines: [L("Initial", 60), L("Size", 20)], options: { sizeModifier: 20, malusGroup: group } }).roll();
  assert.equal(big.preData.options.sizeModifier, 0, "the group alone makes +60");
  assert.equal(big.preData.options.malusGroup.bonus, 40);
  assert.equal(group.bonus, 60, "the shot's own facts are not changed");
});

test("the DM's line gave a bonus and a penalty in one number: its penalties are told by the roll's options", async () => {
  const t = await new TestWFRP({ base: 50, actor: tired, lines: [L(FATIGUED.label, -10), L("WH.Dialog.Initial", -10)], options: { malusMinus: -30 } }).roll();
  assert.equal(t.result.target, 40, "-30 and +20");
});

test("a longer weapon's -10, which the system adds when the two rolls meet, is inside the limit too (Core p. 162)", async () => {
  const meet = (t) => { t.preData.postOpposedModifiers = { target: -10, SL: 0 }; t.computeResult(); return t.result.target; };
  assert.equal(meet(await new TestWFRP({ base: 50, lines: [L("Cover", -20), L("Darkness", -20)] }).roll()), 20);
  assert.equal(meet(await new TestWFRP({ base: 50, lines: [L("Cover", -20)] }).roll()), 20);
  assert.equal(meet(await new TestWFRP({ base: 50 }).roll()), 40);
});

test("left alone: an undefended blow's stand-in, a stray shot, a test with nothing to read", () => {
  const t = new TestWFRP({ lines: [L("Cover", -40)] });
  t.context.unopposed = true;
  assert.equal(holdRoll(t), null);
  const s = new TestWFRP({ lines: [L("Cover", -40)], target: 12 });
  s.context.edited = true;   // its number is the first shot's
  assert.equal(holdRoll(s), null);
  assert.equal(s.preData.target, 12);
  assert.equal(holdRoll(null), null);
  assert.equal(holdRoll({}), null);
});
