// Tests for magic's pure half (issue #93 Build 1; brief project-files/briefs/magic-and-prayers.md, "How to check it
// worked", cloud part): the three lines' grammar and refusals, the overcast spend (each column once, in the order
// written, channelled never, the Winds of Magic table steps), an NPC's boon, the armour penalty (most armoured
// location, Metal and Beasts), the tables a card names, touch and an effect's own test, and the answer's wording.
// The real check is dm-kit/build-test/magic/ in the PC step.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/magic-engine.js")).href);

// the system's default Winds of Magic overcast table (config.overCastTable)
const TABLE = {
  range: [{ cost: 1 }, { cost: 4 }, { cost: 16 }],
  target: [{ cost: 1 }, { cost: 4 }, { cost: 16 }],
  AoE: [{ cost: 3 }, { cost: 18 }],
  duration: [{ cost: 2 }, { cost: 6 }],
  damage: [{ cost: 1 }, { cost: 1 }, { cost: 1 }, { cost: 2 }, { cost: 3 }, { cost: 5 }, { cost: 8 }],
  other: [{ cost: 2 }, { cost: 2 }],
};

test("the three lines: caster, head, modifiers, overcast, boon, willing", () => {
  const a = E.parseMagicLine("> Cast: Cult Magus, Dart on Miri");
  assert.equal(a.kind, "cast"); assert.equal(a.caster, "Cult Magus"); assert.equal(a.head, "Dart on Miri");
  assert.equal(a.modifier, 0); assert.equal(a.overcast, null); assert.equal(a.error, undefined);
  const b = E.parseMagicLine("> Cast: Cult Magus, Blast on Miri and Gundrik, -10 the smoke, overcast damage, targets");
  assert.equal(b.modifier, -10); assert.deepEqual(b.notes, ["the smoke"]); assert.deepEqual(b.overcast, ["damage", "target"]);
  const c = E.parseMagicLine("> **Channel:** Cult Magus, Blast");
  assert.equal(c.kind, "channel"); assert.equal(c.head, "Blast");
  const d = E.parseMagicLine("> Pray: Father Dietrich, Blessing of Healing on Lambert");
  assert.equal(d.kind, "pray"); assert.equal(d.head, "Blessing of Healing on Lambert");
  const e = E.parseMagicLine("> Cast: Hag, Curse on Miri, +1 SL the moon, boon total power, unwilling");
  assert.equal(e.sl, 1); assert.equal(e.boon, "power"); assert.equal(e.willing, false);
  const f = E.parseMagicLine("> Cast: Hag, Dart on Miri, Gundrik, −10 rain");   // a second target after a comma, a long dash
  assert.deepEqual(f.more, ["Gundrik"]); assert.equal(f.modifier, -10);
  assert.equal(E.parseMagicLine("> Attack: Orc, Miri"), null);
});

test("refusals in the grammar", () => {
  assert.match(E.parseMagicLine("> Cast: Cult Magus").error, /write it as "> Cast: <caster>, <spell> on <target>"/);
  assert.match(E.parseMagicLine("> Cast: Magus, Dart on Miri, overcast colour").error, /overcast columns are range, targets/);
  assert.match(E.parseMagicLine("> Cast: Magus, Dart on Miri, boon luck").error, /boons are Critical Wound/);
  assert.match(E.parseMagicLine("> Channel: Magus, Blast, overcast damage").error, /belong to "> Cast:"/);
  assert.match(E.parseMagicLine("> Pray: Priest, Blessing, boon power").error, /belong to "> Cast:"/);
});

test("each column once, in the order written", () => {
  const a = E.parseMagicLine("> Cast: Magus, Blast on Miri, overcast damage, range, damage");
  assert.deepEqual(a.overcast, ["damage", "range"]);
});

test("the spell on the sheet: whole head first, then each ' on ', longest first", () => {
  const names = ["Dart", "Blast", "Mantle of Power on High", "Blessing of Healing"];
  assert.deepEqual(E.splitHead("Dart on Miri and Gundrik", names), { name: "Dart", targets: ["Miri", "Gundrik"] });
  assert.deepEqual(E.splitHead("Mantle of Power on High on Miri", names), { name: "Mantle of Power on High", targets: ["Miri"] });
  assert.deepEqual(E.splitHead("Blessing of Healing", names), { name: "Blessing of Healing", targets: [] });
  const no = E.splitHead("Fireball on Miri", names);
  assert.equal(no.name, null); assert.equal(no.asked, "Fireball");
  assert.equal(E.findOnSheet(["Bolt", "Bolt of Doom"], "bolt"), "Bolt");
  assert.equal(E.findOnSheet(["Bolt of Doom", "Bolt of Fire"], "bolt"), null, "two that start alike: not a guess");
  assert.equal(E.findOnSheet(["The Amber Spear"], "amber spear"), "The Amber Spear");
});

test("armour penalty: most armoured location, Metal ignores metal, Beasts leather", () => {
  const mail = [{ loc: "body", layers: [{ value: 2, type: "mail" }, { value: 1, type: "softLeather" }] },
    { loc: "head", layers: [{ value: 1, type: "softLeather" }] }];
  const a = E.armourPenalty({ locations: mail, lores: ["Fire"] });
  assert.equal(a.sl, -3); assert.equal(a.loc, "body"); assert.match(a.note, /^-3 SL for armour \(3 Armour Points on the body\)/);
  const m = E.armourPenalty({ locations: mail, lores: ["Metal"] });
  assert.equal(m.sl, -1); assert.match(m.note, /metal armour does not count/);
  const b = E.armourPenalty({ locations: mail, lores: ["Beasts"] });
  assert.equal(b.sl, -2); assert.match(b.note, /leather armour does not count/);
  const metalOnly = E.armourPenalty({ locations: [{ loc: "body", layers: [{ value: 2, type: "plate" }] }], lores: ["Metal"] });
  assert.equal(metalOnly.sl, -0); assert.match(metalOnly.note, /^no armour penalty/);
  assert.equal(E.armourPenalty({ locations: [] }).note, "");
});

test("overcast: steps by the Winds of Magic table, as far as the spare SL goes", () => {
  const usage = { damage: { count: 0 }, target: { count: 0, AoE: false }, range: { count: 0 } };
  const p = E.overcastPlan({ available: 3, usage, table: TABLE, columns: ["damage", "target"] });
  assert.deepEqual(p.spend.map((s) => [s.column, s.cost]), [["damage", 1], ["target", 1]]);
  assert.equal(p.left, 1);
  assert.match(E.overcastText(p, 3), /^Overcast: damage \(1 SL\) and targets \(1 SL\) bought from 3 spare SL, 1 left\.$/);
  // a column already raised costs its next step; an area costs the AoE row
  const q = E.overcastPlan({ available: 3, usage: { duration: { count: 1 }, target: { count: 0, AoE: true } }, table: TABLE, columns: ["duration", "target"] });
  assert.deepEqual(q.spend, [{ column: "target", word: "area", cost: 3 }]); assert.equal(q.left, 0);
  assert.match(E.overcastText(q, 3), /^Overcast: area \(3 SL\) bought from 3 spare SL\. Not bought: duration: costs 6 SL, 3 spare\.$/);
  const r = E.overcastPlan({ available: 3, usage: { target: { count: 0, AoE: true } }, table: TABLE, columns: ["target"] });
  assert.deepEqual(r.spend, [{ column: "target", word: "area", cost: 3 }]);
  // a column the spell has not got, and the table's end
  const s = E.overcastPlan({ available: 5, usage: { damage: { count: 7 } }, table: TABLE, columns: ["range", "damage"] });
  assert.deepEqual(s.skipped.map((x) => x.why), ["the spell has none to raise", "no further step on the table"]);
});

test("overcast: zero spare, none named, channelled never", () => {
  const usage = { damage: { count: 0 } };
  const z = E.overcastPlan({ available: 0, usage, table: TABLE, columns: ["damage"] });
  assert.equal(E.overcastText(z, 0), "Overcast: nothing spare to spend.");
  const n = E.overcastPlan({ available: 2, usage, table: TABLE, columns: null });
  assert.deepEqual(n.spend, []); assert.equal(E.overcastText(n, 2), "2 SL spare, none spent (the line named no overcast).");
  const c = E.overcastPlan({ available: 4, usage, table: TABLE, columns: ["damage"], channelled: true });
  assert.deepEqual(c.spend, []); assert.match(E.overcastText(c, 4), /^No overcast: channelled power cannot overcast/);
});

test("an NPC's boon on a Critical Casting", () => {
  assert.equal(E.boonFor({ damaging: true }), "wound");
  assert.equal(E.boonFor({ damaging: false }), "unstoppable");
  assert.equal(E.boonFor({ damaging: true, named: "unstoppable" }), "unstoppable");
  assert.equal(E.boonFor({ damaging: false, named: "wound" }), "unstoppable", "no damage: no wound to make");
  assert.equal(E.boonFor({ damaging: true, named: "power" }), "power");
  assert.equal(E.boonFor({ damaging: true, totalPower: true }), "power");
});

test("the tables a card names", () => {
  assert.deepEqual(E.tablesToRoll({ minormis: true }).roll.map((t) => t.key), ["minormis"]);
  assert.deepEqual(E.tablesToRoll({ minormis: true, majormis: true }).roll.map((t) => t.key), ["majormis"]);
  assert.deepEqual(E.tablesToRoll({ wrath: true, wrathModifier: 10 }).roll, [{ key: "wrath", label: "Wrath of the Gods", modifier: 10 }]);
  const n = E.tablesToRoll({ nullminormis: true });
  assert.deepEqual(n.roll, []); assert.deepEqual(n.nulled, ["Minor Miscast"]);
  assert.deepEqual(E.tablesToRoll({}).roll, []);
});

test("touch: an Opposed Test only on an unwilling target in a fight", () => {
  assert.equal(E.isTouch("Touch"), true); assert.equal(E.isTouch("Willpower yards"), false);
  assert.equal(E.isSelf("You"), true); assert.equal(E.isSelf("1"), false);
  assert.equal(E.touchNeedsTest({ touch: true, inFight: true, casterSide: -1, targetSide: 1 }), true);
  assert.equal(E.touchNeedsTest({ touch: true, inFight: true, casterSide: 1, targetSide: 1 }), false);
  assert.equal(E.touchNeedsTest({ touch: true, inFight: true, casterSide: 1, targetSide: 1, willing: false }), true);
  assert.equal(E.touchNeedsTest({ touch: true, inFight: true, casterSide: -1, targetSide: 1, willing: true }), false);
  assert.equal(E.touchNeedsTest({ touch: true, inFight: false, casterSide: -1, targetSide: 1 }), false);
  assert.equal(E.touchNeedsTest({ touch: true, inFight: true, same: true, willing: false }), false);
});

test("an effect's own test", () => {
  assert.equal(E.avoidSpec(null), null);
  assert.equal(E.avoidSpec({ value: "none" }), null);
  assert.equal(E.avoidSpec({ value: "custom", prevention: false, skill: "Cool" }), null);
  assert.deepEqual(E.avoidSpec({ value: "script", prevention: true }), { system: true });
  assert.deepEqual(E.avoidSpec({ value: "custom", prevention: true, skill: "Endurance", difficulty: "hard" }),
    { skill: "Endurance", difficulty: "hard", reversed: false, opposed: false });
  assert.deepEqual(E.avoidSpec({ value: "custom", prevention: true, characteristic: "wp" }),
    { characteristic: "wp", difficulty: "challenging", reversed: false, opposed: false });
  assert.equal(E.avoided({ succeeded: true }), true);
  assert.equal(E.avoided({ succeeded: false }), false);
  assert.equal(E.avoided({ succeeded: true, reversed: true }), false);
  assert.equal(E.avoided({ opposed: true, sl: 2, casterSl: 1 }), true);
  assert.equal(E.avoided({ opposed: true, sl: 1, casterSl: 1 }), false);
});

test("the answer: a damaging cast, a failed cast with its miscast, a channel, a prayer", () => {
  const hit = E.answerLine({ kind: "cast", caster: "Cult Magus", spell: "Dart", test: { roll: 23, target: 55, sl: 3 }, cn: 0,
    outcome: "cast", mods: ["-1 SL for armour (1 Armour Point on the body)"], overcast: "2 SL spare, none spent (the line named no overcast).",
    damaging: true, targets: [{ name: "Miri", damage: { amount: 5, loc: "body", before: 12, after: 9 } }] });
  assert.ok(hit.startsWith(E.TAG));
  assert.match(hit, /Cult Magus cast Dart: 23 against 55, \+3 SL \(-1 SL for armour \(1 Armour Point on the body\)\), Casting Number 0\. It is cast\./);
  assert.match(hit, /Miri: 5 damage, body: Wounds 12 -> 9\./);
  assert.doesNotMatch(hit, /No scripted effect/);
  const miss = E.answerLine({ kind: "cast", caster: "Cult Magus", spell: "Blast", test: { roll: 44, target: 40, sl: 0 }, cn: 4,
    outcome: "failed", tables: [{ label: "Minor Miscast", roll: 37, name: "Witchsign", text: "A mark appears." }], targets: [{ name: "Miri" }] });
  assert.match(miss, /The casting failed: nothing happens\. Minor Miscast, rolled in the open: rolled 37: Witchsign\. A mark appears\. Apply what it says/);
  assert.doesNotMatch(miss, /Miri:/, "a failed cast lands on nobody");
  const ch = E.answerLine({ kind: "channel", caster: "Cult Magus", spell: "Blast", test: { roll: 20, target: 50, sl: 3 }, held: { sl: 5, cn: 4 } });
  assert.match(ch, /channelled for Blast: 20 against 50, \+3 SL\. Power held: 5 of 4 SL, enough to cast\./);
  const pr = E.answerLine({ kind: "pray", caster: "Father Dietrich", spell: "Blessing of Healing", test: { roll: 88, target: 45, sl: -4 },
    outcome: "refused", tables: [{ label: "Wrath of the Gods", roll: 52, modifier: 10, name: "Fickle", text: "x" }], sin: 1 });
  assert.match(pr, /The prayer is refused: nothing happens\. Wrath of the Gods, rolled in the open: rolled 52 \+10: Fickle\. x/);
  assert.match(pr, /Sin is 1 now\./);
  const base = { kind: "cast", caster: "M", spell: "Burning Touch", test: { roll: 1, target: 50, sl: 4 }, cn: 2, outcome: "cast" };
  assert.match(E.answerLine({ ...base, targets: [{ name: "Miri", touch: { waiting: true, pc: true } }] }), /Miri: the touch waits on their defence \(their player picks and rolls it\)/);
  assert.match(E.answerLine({ ...base, targets: [{ name: "Otto", touch: { waiting: true, pc: false } }] }), /Otto: the touch waits on their defence \(still being settled\)/);
  assert.deepEqual(E.targetsIn("Gundrik and Otto, the Bandit"), ["Gundrik", "Otto", "Bandit"]);
  const zero = E.answerLine({ ...base, spell: "Dart", targets: [{ name: "Otto", damage: { amount: 3, loc: "body", before: 3, after: 0, crits: [],
    notes: ["Otto is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172)."] } }], round: 1 });
  assert.match(zero, /\(Core p\. 172\)\. No scripted/, "a fight note's full stop is not doubled");
});

test("the answer: unscripted, no target, effects resisted, owed, touch missed, crits, round", () => {
  const u = E.answerLine({ kind: "cast", caster: "M", spell: "Shroud", test: { roll: 1, target: 50, sl: 4 }, cn: 2, outcome: "cast" });
  assert.match(u, /No scripted effect: apply it by the spell's text\./);
  const nt = E.answerLine({ kind: "cast", caster: "M", spell: "Ward", test: { roll: 1, target: 50, sl: 4 }, cn: 2, outcome: "cast", scripted: true });
  assert.match(nt, /No target was named/);
  const e = E.answerLine({ kind: "cast", caster: "M", spell: "Curse", test: { roll: 10, target: 50, sl: 4 }, cn: 2, outcome: "cast", scripted: true,
    critical: true, boon: "unstoppable", round: 3, next: "Miri",
    targets: [
      { name: "Miri", effects: [{ name: "Curse", state: "owed", test: "Challenging (+0) Cool Test" }] },
      { name: "Bandit", effects: [{ name: "Curse", state: "resisted", test: "31 against 40, +1 SL" }] },
      { name: "Gundrik", touch: { won: false, text: "Brawling 2 SL against 3" } },
      { name: "Orc", damage: { amount: 6, loc: "head", before: 10, after: 4, crits: [{ loc: "head", roll: 41, name: "Black Eye", wounds: 1 }] } },
    ] });
  assert.match(e, /A Critical Casting: Unstoppable Force \(it cannot be dispelled\)\./);
  assert.match(e, /Miri: Curse waits on their Challenging \(\+0\) Cool Test, owed in their player's window/);
  assert.match(e, /Bandit: resisted Curse \(31 against 40, \+1 SL\)\./);
  assert.match(e, /Gundrik: the touch missed \(Brawling 2 SL against 3\): nothing lands\./);
  assert.match(e, /Orc: 6 damage, head: Wounds 10 -> 4; Critical Wound, head \(rolled 41\): Black Eye, 1 Wounds\./);
  assert.match(e, /Round 3\. Next: Miri's turn\.$/);
  const err = E.answerLine({ kind: "cast", caster: "M", spell: "Dart", test: { roll: 1, target: 50, sl: 4 }, cn: 0, outcome: "cast", damaging: true,
    targets: [{ name: "Miri", damage: { amount: 5, loc: "body", error: "no Wounds" } }] });
  assert.match(err, /damage not applied \(no Wounds\): write "> Damage: Miri, 5, body"/);
});

test("Malignant Influence: the flag, a Dark caster never ticked", () => {
  assert.equal(E.ticksInfluence({ flag: { on: true }, lores: ["Fire"] }), true);
  assert.equal(E.ticksInfluence({ flag: { on: true }, lores: ["Necromancy"] }), false);
  assert.equal(E.ticksInfluence({ flag: { on: true }, winds: ["Dhar"] }), false);
  assert.equal(E.ticksInfluence({ flag: null, lores: ["Fire"] }), false);
  assert.equal(E.influenceWords({ on: true, why: "a warpstone shard" }), "Malignant Influence here (a warpstone shard): a failed cast or channel is a Minor Miscast");
  assert.equal(E.influenceWords(null), "");
});

test("a refusal names what did nothing", () => {
  assert.equal(E.refusedLine("> Cast: M, Fireball", "x"), `${E.TAG} "> Cast: M, Fireball" did nothing: x`);
});
