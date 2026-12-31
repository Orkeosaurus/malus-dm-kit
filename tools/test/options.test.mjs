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
  misfire: { kind: "misfire", pc: "Miri", weapon: "Handgun", damage: 17, loc: "right arm", seconds: 30,
    test: { roll: 88, target: 43, sl: -4, messageId: "a1", canReroll: true, canAddSL: true } },
  scatter: { kind: "scatter", pc: "Miri", weapon: "Bomb", rating: 5, seconds: 30,
    test: { roll: 71, target: 43, sl: -3, messageId: "a2", canReroll: true, canAddSL: true } },
  furious: { kind: "furious", pc: "Miri", pays: ["advantage", "move"] },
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
  for (const [k, m] of Object.entries(MOMENTS)) if (k !== "furious") assert.equal(O.compose([m], NONE, "all"), null, k);
  assert.ok(O.compose([MOMENTS.furious], NONE, "all"), "a Furious Assault is paid with no point");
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
  assert.equal(O.compose([{ ...MOMENTS.crit, crit: { ...MOMENTS.crit.crit, penalty: false } }], ALL), null);
});

test("Build 2: the two timed Resolve uses are buttons where rounds are counted, else told", () => {
  const crit = O.compose([MOMENTS.crit], ALL);
  assert.match(text(crit), /^Resolve 1: ignore every Critical Wound's penalties until the start of next round\.$/m);
  assert.deepEqual(O.buttonsOf(crit), [{ action: "resolve-crit", label: "Spend 1 Resolve: ignore Critical Wound penalties until the start of next round" }]);
  const psych = O.compose([MOMENTS.psych], ALL);
  assert.match(text(psych), /^Resolve 1: immune to Psychology until the end of next round\.$/m);
  assert.deepEqual(O.buttonsOf(psych).map((b) => b.action), ["resolve-psych"]);
  assert.equal(O.buttonsOf(psych)[0].label, "Spend 1 Resolve: immune to Psychology until the end of next round");
  // no rounds counted where the PC stands: the words of Build 1, no button
  const away = { ...ALL, timed: false };
  assert.match(text(O.compose([MOMENTS.crit], away)), /until the start of next round\. Tell the DM\./);
  assert.match(text(O.compose([MOMENTS.psych], away)), /until the end of next round\. Tell the DM\./);
  assert.equal(O.buttonsOf(O.compose([MOMENTS.psych], away)).length, 0);
  // already running, or immune by a trait: no Resolve line for it (Resilience stays at a failed Psychology test)
  assert.ok(!keys(O.compose([MOMENTS.psych], { ...ALL, marks: { psych: true } })).includes("resolve-psych"));
  assert.ok(!keys(O.compose([MOMENTS.psych], { ...ALL, immune: true })).includes("resolve-psych"));
  assert.equal(O.compose([MOMENTS.crit], { ...ALL, marks: { crit: true } }), null);
  assert.ok(O.compose([MOMENTS.crit], { ...ALL, marks: { psych: true } }), "one use running does not stop the other");
});

test("Build 2: a Broken brings the immunity line too, after its own drop (the brief: \"At a Psychology test or a Broken\")", () => {
  const broken = O.compose([{ kind: "condition", pc: "Miri", conditions: [{ key: "broken", name: "Broken", level: 3 }] }], { ...ALL, resolve: 2 });
  assert.deepEqual(keys(broken), ["resolve-broken", "resolve-psych"]);
  assert.deepEqual(O.buttonsOf(broken).map((b) => b.label), ["Spend 1 Resolve: drop one Broken", "Spend 1 Resolve: immune to Psychology until the end of next round"]);
  assert.ok(!keys(O.compose([MOMENTS.condition], ALL)).includes("resolve-psych"), "not for another Condition");
  assert.ok(!keys(O.compose([{ kind: "condition", pc: "Miri", conditions: [{ key: "broken", level: 1 }] }], { ...ALL, immune: true })).includes("resolve-psych"));
});

test("never a Dark Deal, never advice, every full note ends on the player's choice, no button for Fate or Resilience", () => {
  for (const m of Object.values(MOMENTS)) {
    const n = O.compose([m], ALL);
    const t = text(n);
    assert.doesNotMatch(t, /dark deal/i);
    assert.doesNotMatch(t, /\byou should\b|\bbest\b|\brecommend/i);
    if (n.full) assert.equal(n.end, "Your choice. None of it is needed.");
    for (const b of O.buttonsOf(n)) assert.ok(["reroll", "addsl", "resolve", "resolve-psych", "resolve-crit", "furious"].includes(b.action));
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

test("a melee hit with Furious Assault (#179): one line, a button for each way to pay that is there", () => {
  const n = O.compose([MOMENTS.furious], NONE);
  assert.equal(n.head, "Miri hit in close combat: Furious Assault (Core p. 138) allows one extra attack now, once a Round.");
  assert.deepEqual(n.lines.map((l) => l.text), ["Point at any foe in reach (hover over it and press T), then pick what it costs: 1 Advantage, or the Move (Miri then goes nowhere until their next Turn)."]);
  assert.deepEqual(O.buttonsOf(n), [{ action: "furious", pay: "advantage", label: "Furious Assault: 1 Advantage" }, { action: "furious", pay: "move", label: "Furious Assault: the Move" }]);
  const adv = O.compose([{ ...MOMENTS.furious, pays: ["advantage"] }], NONE);
  assert.match(adv.lines[0].text, /press T\)\. It costs 1 Advantage\.$/);
  assert.deepEqual(O.buttonsOf(adv).map((b) => b.pay), ["advantage"]);
  const move = O.compose([{ ...MOMENTS.furious, pays: ["move"] }], NONE);
  assert.match(move.lines[0].text, /press T\)\. It costs the Move: Miri then goes nowhere until their next Turn\.$/);
  assert.equal(O.compose([{ ...MOMENTS.furious, pays: [] }], ALL), null, "nothing to pay with: no note");
  const b = O.buttonsOf(n)[1];
  assert.equal(O.stillPossible(b, { furious: ["advantage", "move"] }), true);
  assert.equal(O.stillPossible(b, { furious: ["advantage"] }), false, "a step taken since");
  assert.equal(O.stillPossible(b, {}), false, "made, or the Turn has passed");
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
  // Build 2: a timed use while a point is held, rounds are counted where the PC stands, and it is not running yet
  const timed = { resolve: 1, timed: true, marks: {}, immune: false, crits: 2 };
  assert.equal(O.stillPossible({ action: "resolve-psych" }, timed), true);
  assert.equal(O.stillPossible({ action: "resolve-psych" }, { ...timed, resolve: 0 }), false);
  assert.equal(O.stillPossible({ action: "resolve-psych" }, { ...timed, timed: false }), false, "no rounds counted where they stand");
  assert.equal(O.stillPossible({ action: "resolve-psych" }, { ...timed, marks: { psych: true } }), false, "a second click, or already immune");
  assert.equal(O.stillPossible({ action: "resolve-psych" }, { ...timed, immune: true }), false, "Immunity to Psychology already");
  assert.equal(O.stillPossible({ action: "resolve-crit" }, timed), true);
  assert.equal(O.stillPossible({ action: "resolve-crit" }, { ...timed, crits: 0 }), false, "no Critical Wound on the sheet");
  assert.equal(O.stillPossible({ action: "resolve-crit" }, { ...timed, marks: { crit: true } }), false);
  assert.equal(O.stillPossible({ action: "resolve-crit" }, { ...timed, marks: { psych: true } }), true);
});

test("Build 2: the rounds a timed spend covers, and when it ends (Core p. 171)", () => {
  // immune until the END of next round: spent in round 3, it covers rounds 3 and 4 and ends with round 4's end
  assert.equal(O.timedUntil("psych", 3), 4);
  // penalties ignored until the START of next round: spent in round 3, it ends with round 3's end
  assert.equal(O.timedUntil("crit", 3), 3);
  // no encounter yet: the round counter opens at round 1
  assert.equal(O.timedUntil("psych", null), 2);
  assert.equal(O.timedUntil("crit", 0), 1);
  assert.equal(O.timedEnds(4, 3), false);
  assert.equal(O.timedEnds(4, 4), true);
  assert.equal(O.timedEnds(4, 6), true, "a round moved by hand past it");
  assert.equal(O.timedEnds(null, 9), false);
  assert.equal(O.markName("psych", 4), "Resolve: immune to Psychology to the end of round 4");
  assert.equal(O.markName("crit", 3), "Resolve: Critical Wound penalties ignored to the start of round 4");
});

test("Build 2: a timed spend's table line and DM fact", () => {
  const p = O.timedSpent({ pc: "Miri", use: "psych", until: 4, resolveLeft: 1, fears: ["the Troll"], traits: ["Hatred (Greenskins)"],
    dropped: ["Cool for Fear 2 (the Troll)"] });
  assert.equal(p.table, "Miri spends a Resolve point: immune to Psychology until the end of round 4.");
  assert.equal(p.dm, "[Spend, from the DM Helper: Miri spent 1 Resolve (1 left): immune to Psychology until the end of round 4 " +
    "(Core p. 171). Code holds off Miri's Fear of the Troll until then (no -1 SL, no Cool Test to go closer, no round-end test), " +
    "dropped the owed Cool for Fear 2 (the Troll), and skips Miri in any Fear or Terror that starts. Hatred (Greenskins) is off " +
    "until then too: yours to play. Done by code: change nothing.]");
  const bare = O.timedSpent({ pc: "Miri", use: "psych", until: 2, resolveLeft: 0 });
  assert.equal(bare.dm, "[Spend, from the DM Helper: Miri spent 1 Resolve (0 left): immune to Psychology until the end of round 2 " +
    "(Core p. 171). Code skips Miri in any Fear or Terror that starts. Done by code: change nothing.]");
  const c = O.timedSpent({ pc: "Miri", use: "crit", until: 3, resolveLeft: 2, crits: { off: ["Broken Arm", "Torn Muscles"], words: ["Cracked Ribs"] } });
  assert.equal(c.table, "Miri spends a Resolve point: Critical Wound penalties are ignored until the start of round 4.");
  assert.equal(c.dm, "[Spend, from the DM Helper: Miri spent 1 Resolve (2 left): every Critical Wound's penalties are ignored " +
    "until the start of round 4 (Core p. 171). Code switched off what Broken Arm and Torn Muscles add and puts it back then. " +
    "What Cracked Ribs says only in words is yours to waive until then. " +
    "Done by code: change nothing.]");
  // #107: a wound whose effect also does more than modify keeps it on, and only its modifiers are switched off
  const held = O.timedSpent({ pc: "Miri", use: "crit", until: 3, resolveLeft: 2, crits: { off: ["Broken Arm"], held: ["Bleeding Hand", "Cleft Hand"], words: ["Bleeding Hand"] } });
  assert.equal(held.dm, "[Spend, from the DM Helper: Miri spent 1 Resolve (2 left): every Critical Wound's penalties are ignored " +
    "until the start of round 4 (Core p. 171). Code switched off what Broken Arm adds and puts it back then. " +
    "Code switched off only the modifiers of Bleeding Hand and Cleft Hand (the rest still works) and puts those back then. " +
    "What Bleeding Hand says only in words is yours to waive until then. Done by code: change nothing.]");
  const one = O.timedSpent({ pc: "Miri", use: "crit", until: 3, resolveLeft: 2, crits: { held: ["Bleeding Hand"], words: ["Bleeding Hand"] } });
  assert.match(one.dm, /round 4 \(Core p\. 171\)\. Code switched off only the modifiers of Bleeding Hand \(the rest still works\) and puts those back then\. What/);
  const two = O.timedSpent({ pc: "Miri", use: "crit", until: 1, resolveLeft: 0, crits: { off: [], words: ["Broken Arm", "Cracked Ribs"] } });
  assert.match(two.dm, /round 2 \(Core p\. 171\)\. What Broken Arm and Cracked Ribs say only in words is yours to waive until then\. Done/);
  assert.doesNotMatch(p.dm + c.dm + held.dm + O.timedEnded({ use: "psych" }), /\b(she|he|her|his|him|they|them|their)\b/i, "no pronouns: the name");
});

test("Build 2: the words when a timed spend ends", () => {
  assert.equal(O.timedEnded({ use: "psych", fears: ["the Troll"] }),
    "is no longer immune to Psychology (the Resolve spend ended): the Fear of the Troll is back; a creature that still causes Fear or Terror is yours to start by a line");
  assert.equal(O.timedEnded({ use: "psych" }),
    "is no longer immune to Psychology (the Resolve spend ended): a creature that still causes Fear or Terror is yours to start by a line");
  assert.equal(O.timedEnded({ use: "crit" }), "has Critical Wound penalties again (the Resolve spend ended)");
  assert.equal(O.timedEnded({ use: "crit", why: "the encounter ended" }), "has Critical Wound penalties again (the Resolve spend ended with the encounter)");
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

test("a PC's misfire (#119): what lands and when, a reroll of the shot only (+1 SL leaves the Fumble), Resilience", () => {
  const n = O.compose([MOMENTS.misfire], ALL, "matters");
  assert.match(n.head, /^Miri's Handgun misfired \(Core p\. 160\): it explodes in the hand, 17 damage before armour and Toughness to the right arm, and the Handgun is destroyed\. It lands in 30 seconds\./);
  const f = n.lines.find((l) => l.key === "fortune");
  assert.match(f.text, /^Fortune 2: reroll the shot \(you pass on 43 or less\); the new roll stands in its place\.$/);
  assert.deepEqual(f.buttons, [{ action: "reroll", messageId: "a1", label: "Reroll the shot" }]);
  assert.ok(keys(n).includes("resilience"), "Resilience chooses the die");
  assert.ok(!keys(n).includes("fate"));
  const used = O.compose([{ ...MOMENTS.misfire, test: { ...MOMENTS.misfire.test, canReroll: false } }], ALL);
  assert.deepEqual(keys(used), ["resilience"], "rerolled once already: no Fortune line");
  assert.deepEqual(keys(O.compose([{ ...MOMENTS.misfire, test: null }], ALL)), ["resilience"]);
  assert.match(O.compose([{ ...MOMENTS.misfire, damage: null }], ALL).head, /in the hand, the weapon's Damage plus the units die before armour and Toughness/, "no number on the card: never \"?\"");
});

test("a held Incendiary hit (#121): its Ablaze, no damage of its own; +1 SL only when it turns the hit aside", () => {
  const inc = { ...MOMENTS.hit, hit: { ...MOMENTS.hit.hit, damage: 3, ablaze: 3, weapon: "Incendiary", crit: false, dear: false } };
  const n = O.compose([inc], ALL);
  assert.match(n.head, /^A hit is about to land on Miri: 3 Ablaze from the Incendiary, which does no damage of its own\. It lands in 30 seconds/);
  assert.doesNotMatch(text(n), /takes 1 off the damage/);
  assert.deepEqual(n.lines.find((l) => l.key === "fortune").buttons.map((b) => b.action), ["reroll"], "+1 SL that cannot turn it aside changes nothing");
  const stuck = O.compose([{ ...inc, hit: { ...inc.hit, def: { ...inc.hit.def, failed: false, sl: 1 } } }], ALL);
  assert.deepEqual(stuck.lines.map((l) => [l.key, l.text, l.buttons]), [["fortune", "Fortune 2: +1 SL on your defence would not turn this hit aside.", undefined]],
    "nothing to spend: said, for the button and the DM's line point here");
  const aside = O.compose([{ ...inc, hit: { ...inc.hit, atkSL: 0, atkTarget: 30, def: { ...inc.hit.def, sl: -1 } } }], ALL);
  assert.match(text(aside), /\+1 SL on your defence turns this hit aside/);
  const crit = O.compose([{ ...inc, hit: { ...inc.hit, crit: true } }], ALL);
  assert.match(crit.head, /3 Ablaze from the Incendiary, which does no damage of its own, and a Critical to the head\./);
});

test("heldFacts: the note gets every fact of the held hit, an Incendiary's Ablaze too (#121)", () => {
  const def = { failed: true, sl: -1, target: 38, messageId: "d1", canReroll: true, canAddSL: true };
  const h = { handlerId: "h1", actorUuid: "Actor.m", damage: 3, loc: "body", crit: false, dear: false, until: 1030400, atkSL: 2, atkTarget: 45, extended: false };
  assert.deepEqual(O.heldFacts(h, def, 1000000), { damage: 3, loc: "body", crit: false, dear: false, seconds: 30, atkSL: 2, atkTarget: 45, def });
  assert.equal(O.heldFacts(h, null, 2000000).seconds, 0, "never below 0");
  const fire = O.heldFacts({ ...h, ablaze: 3, weapon: "Incendiary" }, def, 1000000);
  assert.match(O.compose([{ kind: "hit", pc: "Miri", hit: fire }], ALL).head, /: 3 Ablaze from the Incendiary, which does no damage of its own\./);
});

test("a PC's missed Bomb (#120, #121): it scatters and goes off where it lands, a reroll of the throw, Resilience", () => {
  const n = O.compose([MOMENTS.scatter], ALL, "matters");
  assert.equal(n.head, "Miri's Bomb missed: it scatters (Core p. 163) and its Blast goes off where it lands, hitting everyone within 5 yards. It lands in 30 seconds.");
  const f = n.lines.find((l) => l.key === "fortune");
  assert.match(f.text, /^Fortune 2: reroll the throw \(you pass on 43 or less\); the new roll stands in its place\.$/);
  assert.deepEqual(f.buttons, [{ action: "reroll", messageId: "a2", label: "Reroll the throw" }], "+1 SL cannot make a failed throw hit: a reroll only");
  assert.ok(keys(n).includes("resilience"));
  assert.deepEqual(keys(O.compose([{ ...MOMENTS.scatter, test: { ...MOMENTS.scatter.test, canReroll: false } }], ALL)), ["resilience"], "rerolled once already");
  assert.doesNotMatch(O.compose([{ ...MOMENTS.scatter, rating: null }], ALL).head, /hitting everyone/, "no rating known: no number made up");
});
