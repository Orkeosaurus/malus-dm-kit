// Tests for the spend reminders (issue #99 Build 1, brief project-files/briefs/spend-reminders.md): the pure
// options-engine.js (what a note says, at which level, with which buttons) and fight.js's longer wait. Run anywhere with
// Node 18+:  node --test tools/test/
// The real check is dm-kit/build-test/spend-reminders/ in the PC step (WFRP4e 10.1.2 in Foundry).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const O = await import(MOD("options-engine.js"));
const F = await import(MOD("fight.js"));

const ALL = { fortune: 2, resolve: 1, resilience: 1, fate: 1 };
const NONE = { fortune: 0, resolve: 0, resilience: 0, fate: 0 };
const failTest = { roll: 62, target: 43, sl: -2, messageId: "m1", canReroll: true, canAddSL: true };
const text = (n) => (n ? [n.head, ...n.lines.map((l) => l.text), n.end].join("\n") : "");
const keys = (n) => (n ? n.lines.map((l) => l.key) : []);

const MOMENTS = {
  fail: { kind: "fail", pc: "Miri", test: failTest },
  hit: { kind: "hit", pc: "Miri", hit: { damage: 9, loc: "Head", crit: true, dear: true, seconds: 30, atkSL: 2, atkTarget: 45,
    def: { failed: true, sl: -1, target: 38, messageId: "d1", canReroll: true, canAddSL: true } } },
  condition: { kind: "condition", pc: "Miri", conditions: [{ key: "stunned", name: "Stunned", level: 1 }] },
  crit: { kind: "crit", pc: "Miri", crit: { name: "Broken Nose", loc: "Head", penalty: true } },
  psych: { kind: "psych", pc: "Miri", what: "Fear" },
  death: { kind: "death", pc: "Miri", why: "a Critical Wound is Death" },
  marked: { kind: "marked", pc: "Miri", test: failTest },
  fight: { kind: "fight", pc: "Miri" },
};

test("levels: each moment at each level gives its note, or nothing", () => {
  for (const [k, m] of Object.entries(MOMENTS)) {
    assert.equal(O.compose([m], ALL, "off"), null, `${k} at Off`);
    assert.ok(O.compose([m], ALL, "all"), `${k} at All`);
    if (k === "fail" || k === "fight") assert.equal(O.compose([m], ALL, "matters"), null, `${k} is not a moment that matters`);
    else assert.ok(O.compose([m], ALL, "matters"), `${k} matters`);
  }
  assert.equal(O.compose([MOMENTS.fail], ALL, "all").full, false, "an ordinary failure gets the short note");
  assert.equal(O.compose([MOMENTS.hit], ALL, "all").full, true);
});

test("the old mute becomes Off; a level picked wins", () => {
  assert.equal(O.levelOf({ oldMute: true }), "off");
  assert.equal(O.levelOf({ oldMute: false }), "all");
  assert.equal(O.levelOf({}), "all");
  assert.equal(O.levelOf({ level: "matters", oldMute: true }), "matters");
  assert.equal(O.levelOf({ level: "nonsense" }), "all");
});

test("a pool at zero gives no line; nothing held gives no note", () => {
  for (const [k, m] of Object.entries(MOMENTS)) assert.equal(O.compose([m], NONE, "all"), null, k);
  assert.equal(O.compose([MOMENTS.fail], { ...ALL, fortune: 0 }, "all"), null, "Resolve does nothing for a failed roll");
  assert.equal(O.compose([MOMENTS.condition], { ...ALL, resolve: 0 }, "all"), null, "Resolve 0: no Resolve line, no note");
  assert.ok(!keys(O.compose([MOMENTS.death], { ...ALL, fate: 0 })).includes("fate"));
});

test("the short note: one line, the reroll's number and +1 SL", () => {
  const n = O.compose([MOMENTS.fail], ALL);
  assert.equal(n.lines.length, 1);
  assert.equal(n.lines[0].text, "Failed, 62 against 43. Fortune 2: [Reroll] (you pass on 43 or less) [+1 SL].");
  assert.deepEqual(n.lines[0].buttons.map((b) => b.action), ["reroll", "addsl"]);
  const used = O.compose([{ ...MOMENTS.fail, test: { ...failTest, canReroll: false } }], ALL);
  assert.deepEqual(used.lines[0].buttons.map((b) => b.action), ["addsl"], "a button the system would refuse is not drawn");
  assert.equal(O.compose([{ ...MOMENTS.fail, test: { ...failTest, canReroll: false, canAddSL: false } }], ALL), null);
});

test("the reroll's number at targets 3, 43 and 99 (01-05 always pass, 96-00 always fail)", () => {
  assert.equal(O.passOn(3), 5);
  assert.equal(O.passOn(43), 43);
  assert.equal(O.passOn(99), 95);
  assert.match(text(O.compose([{ ...MOMENTS.fail, test: { ...failTest, target: 3 } }], ALL)), /pass on 05 or less/);
});

test("+1 SL on a held hit: turns it aside at a loss by 1 SL with the tie in the defender's favour, else 1 off", () => {
  assert.equal(O.plusOneOnDefence({ atkSL: 0, defSL: -1, atkTarget: 40, defTarget: 40 }), "aside", "equal targets: the defender");
  assert.equal(O.plusOneOnDefence({ atkSL: 0, defSL: -1, atkTarget: 50, defTarget: 40 }), "less", "a higher attacker target wins the tie");
  assert.equal(O.plusOneOnDefence({ atkSL: 0, defSL: -1, atkTarget: 30, defTarget: 40 }), "aside");
  assert.equal(O.plusOneOnDefence({ atkSL: 3, defSL: 0, atkTarget: 30, defTarget: 40 }), "less");
  const aside = O.compose([{ ...MOMENTS.hit, hit: { ...MOMENTS.hit.hit, atkSL: 0, atkTarget: 30, def: { ...MOMENTS.hit.hit.def, sl: -1 } } }], ALL);
  assert.match(text(aside), /turns this hit aside/);
  assert.match(text(O.compose([MOMENTS.hit], ALL)), /takes 1 off the damage/);
});

test("the held hit: names the hit, a passed defence that lost gets no reroll, Resilience only when dear", () => {
  const n = O.compose([MOMENTS.hit], ALL);
  assert.match(n.head, /^A hit is about to land on Miri: 9 damage before armour and Toughness, to the head, a Critical\. It lands in 30 seconds/);
  assert.deepEqual(n.lines.find((l) => l.key === "fortune").buttons.map((b) => b.action), ["reroll", "addsl"]);
  const passed = O.compose([{ ...MOMENTS.hit, hit: { ...MOMENTS.hit.hit, def: { ...MOMENTS.hit.hit.def, failed: false, sl: 1 } } }], ALL);
  assert.deepEqual(passed.lines.find((l) => l.key === "fortune").buttons.map((b) => b.action), ["addsl"]);
  assert.doesNotMatch(text(passed), /reroll your defence/);
  const cheap = O.compose([{ ...MOMENTS.hit, hit: { ...MOMENTS.hit.hit, crit: false, dear: false } }], ALL);
  assert.ok(!keys(cheap).includes("resilience"));
  assert.ok(keys(n).includes("resilience"));
  const noDef = O.compose([{ ...MOMENTS.hit, hit: { ...MOMENTS.hit.hit, def: null } }], ALL);
  assert.deepEqual(keys(noDef), ["resilience"], "no defence roll: no Fortune line");
});

test("Fate only at a death and at a costly failure the DM marked deadly; Resilience never at 1, 3, 4 or 8", () => {
  for (const [k, m] of Object.entries(MOMENTS)) {
    const ks = keys(O.compose([m], ALL));
    if (k === "death") assert.ok(ks.includes("fate"));
    else assert.ok(!ks.includes("fate"), `no Fate at ${k}`);
    if (["fail", "condition", "crit", "fight"].includes(k)) assert.ok(!ks.includes("resilience"), `no Resilience at ${k}`);
  }
  assert.ok(keys(O.compose([{ ...MOMENTS.marked, deadly: true }], ALL)).includes("fate"));
  assert.match(text(O.compose([MOMENTS.death], ALL)), /Die Another Day: alive, out of this encounter\. How Did That Miss\?/);
});

test("Resolve: a button per Condition, Prone's Wound, Unconscious's warning, the timed uses only told", () => {
  const n = O.compose([{ kind: "condition", pc: "Miri", conditions: [{ key: "stunned", name: "Stunned", level: 2 }, { key: "prone", name: "Prone", level: 1 }] }], ALL);
  assert.equal(n.head, "Miri now has Stunned (2) and Prone.");
  assert.deepEqual(O.buttonsOf(n).map((b) => b.label), ["Spend 1 Resolve: drop one Stunned", "Spend 1 Resolve: drop one Prone"]);
  assert.match(text(n), /drop one Prone and regain 1 Wound/);
  assert.match(text(O.compose([{ kind: "condition", pc: "Miri", conditions: [{ key: "unconscious", name: "Unconscious" }] }], ALL)), /comes back at the round's end/);
  const crit = O.compose([MOMENTS.crit], ALL);
  assert.match(text(crit), /ignore every Critical Wound's penalties until the start of next round\. Tell the DM\./);
  assert.equal(O.buttonsOf(crit).length, 0, "the timed uses have no button in Build 1");
  assert.equal(O.compose([{ ...MOMENTS.crit, crit: { ...MOMENTS.crit.crit, penalty: false } }], ALL), null);
  assert.match(text(O.compose([MOMENTS.psych], ALL)), /immune to Psychology until the end of next round\. Tell the DM\./);
});

test("never a Dark Deal, never advice, every full note ends on the player's choice, no button for Fate or Resilience", () => {
  for (const m of Object.values(MOMENTS)) {
    const n = O.compose([m], ALL);
    const t = text(n);
    assert.doesNotMatch(t, /dark deal/i);
    assert.doesNotMatch(t, /\byou should\b|\bbest\b|\brecommend/i);
    if (n.full) assert.equal(n.end, "Your choice. None of it is needed.");
    for (const b of O.buttonsOf(n)) assert.ok(["reroll", "addsl", "resolve"].includes(b.action));
  }
});

test("three moments inside two seconds make one note", () => {
  const n = O.compose([MOMENTS.crit,
    { kind: "condition", pc: "Miri", conditions: [{ key: "bleeding", name: "Bleeding" }] },
    { kind: "condition", pc: "Miri", conditions: [{ key: "prone", name: "Prone" }] }], ALL);
  assert.equal(n.full, true);
  assert.deepEqual(keys(n), ["resolve-crit", "resolve-bleeding", "resolve-prone"]);
  assert.match(n.head, /^A Critical Wound lands on Miri: Broken Nose, head\. Miri now has Bleeding\. Miri now has Prone\.$/);
  const twice = O.compose([MOMENTS.condition, MOMENTS.condition], ALL);
  assert.equal(twice.lines.length, 1, "the same line once");
  assert.equal(O.MERGE_MS, 2000);
});

test("the first fight's one line: Fortune's third use", () => {
  assert.equal(text(O.compose([MOMENTS.fight], ALL)).trim(), "Fortune 2: at the start of any round you may spend one to act when you choose. Tell the DM.");
});

test("a button is still possible only while the sheet and the roll allow it", () => {
  const sheet = { fortune: 1, resolve: 1, conditions: { stunned: 1 } };
  const t = { failed: true, fortuneUsed: { reroll: false, SL: false } };
  assert.equal(O.stillPossible({ action: "reroll" }, sheet, t), true);
  assert.equal(O.stillPossible({ action: "reroll" }, sheet, { ...t, fortuneUsed: { reroll: true } }), false);
  assert.equal(O.stillPossible({ action: "reroll" }, sheet, { ...t, failed: false }), false);
  assert.equal(O.stillPossible({ action: "addsl" }, sheet, { ...t, failed: false }), true);
  assert.equal(O.stillPossible({ action: "addsl" }, { ...sheet, fortune: 0 }, t), false);
  assert.equal(O.stillPossible({ action: "reroll" }, sheet, null), false, "the roll is gone");
  assert.equal(O.stillPossible({ action: "resolve", condition: "stunned" }, sheet), true);
  assert.equal(O.stillPossible({ action: "resolve", condition: "stunned" }, { ...sheet, resolve: 0 }), false);
  assert.equal(O.stillPossible({ action: "resolve", condition: "prone" }, sheet), false);
  assert.equal(O.stillPossible({ action: "fate" }, sheet), false);
});

test("a Resolve spend: the table's line and the DM's fact", () => {
  const r = O.resolveSpent({ pc: "Miri", condition: { key: "stunned", name: "Stunned" }, left: 0, resolveLeft: 1 });
  assert.equal(r.table, "Miri spends a Resolve point: one Stunned drops.");
  assert.equal(r.dm, "[Spend, from the DM Helper: Miri spent 1 Resolve (1 left) and dropped one Stunned (none left). Done by code: change nothing.]");
  const u = O.resolveSpent({ pc: "Miri", condition: { key: "unconscious", name: "Unconscious" }, left: 0, resolveLeft: 0 });
  assert.match(u.dm, /comes back at the round's end if its cause is still there: that is yours to apply/);
  assert.match(O.resolveSpent({ pc: "Miri", condition: { key: "prone", name: "Prone" }, left: 0, resolveLeft: 0 }).table, /1 Wound comes back/);
});

test("the DM's > Do: options answer: what was shown, or nothing held", () => {
  assert.match(O.markedAnswer({ pc: "Miri", pools: ALL }), /^ok: Miri's player is shown the full note \(Fortune 2, Resilience 1\)/);
  assert.match(O.markedAnswer({ pc: "Miri", pools: ALL, deadly: true }), /Fate 1/);
  assert.equal(O.markedAnswer({ pc: "Miri", pools: NONE }), "ok: Miri holds nothing to spend here: no need to wait for a spend");
  assert.match(O.markedAnswer({ pc: "Miri", pools: { fortune: 2 }, hasTest: false }), /holds nothing/, "Fortune with no failed test to spend it on");
});

test("Give me a moment: the held hit's wait becomes 2 minutes from the click, once", () => {
  const r = { until: 1000 + F.DEAR_MS };
  assert.equal(F.MOMENT_MS, 120000);
  assert.equal(F.longerWait(r, 5000), 5000 + 120000);
  assert.equal(r.extended, true);
  assert.equal(r.until, 125000);
  assert.equal(F.longerWait(r, 9000), null, "once per hit");
  assert.equal(F.longerWait({ until: 1, applied: true }, 9000), null, "a hit already landed");
  assert.equal(F.longerWait(null, 9000), null);
});
