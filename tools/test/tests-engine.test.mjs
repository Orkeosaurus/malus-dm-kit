// Tests for the test engine's pure half (issue #90 Build 1, brief project-files/briefs/tests-by-code.md):
// malus-narrator/tests-engine.js: who rolls, the owed list (add, find, drop), the player's button and the DM's lines,
// a plain d100 against a number, Fortune at a session's start. Run anywhere with Node 18+: node --test tools/test/
// The Foundry half is tools/test/tests-foundry.test.mjs; the real check is dm-kit/build-test/tests-by-code/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/tests-engine.js")).href);

const miri = { id: "aM", uuid: "Actor.aM", name: "Miri Starling (Tutorial)" };
const gun = { id: "aG", uuid: "Actor.aG", name: "Gundrik Gimlisnev" };
const fear = (over = {}) => E.cleanSpec({ skill: "Cool", why: "Fear 2: the troll", asker: "fear", scope: "combat:c1", ...over });
const entry = (id, actor, spec) => E.entryOf({ id, actor, spec, space: "sandbox", at: 5 });

test("whoRolls: an NPC by code, a PC in their player's window, an away PC by nobody", () => {
  assert.equal(E.whoRolls({ pc: false, window: null }), "npc");
  assert.equal(E.whoRolls({ pc: false, window: "u1" }), "npc", "a hireling a player owns is still rolled by code");
  assert.equal(E.whoRolls({ pc: true, window: "u1" }), "player");
  assert.equal(E.whoRolls({ pc: true, window: null }), "away");
});

test("cleanSpec: one thing to roll, the system's difficulty keys, a characteristic by name", () => {
  const s = fear();
  assert.equal(s.skill, "Cool"); assert.equal(s.difficulty, "challenging"); assert.equal(s.modifier, 0);
  assert.equal(s.asker, "fear"); assert.equal(s.scope, "combat:c1"); assert.equal(s.turn, true); assert.equal(s.hidden, false);
  assert.equal(E.cleanSpec({ skill: "Willpower", difficulty: "Very Hard (-30)" }).characteristic, "wp");
  assert.equal(E.cleanSpec({ skill: "Willpower", difficulty: "Very Hard (-30)" }).difficulty, "vhard");
  assert.equal(E.cleanSpec({ characteristic: "t", mod: -10 }).modifier, -10);
  assert.equal(E.cleanSpec({ target: 35 }).target, 35);
  assert.equal(E.cleanSpec({ extended: "it1", turn: false }).turn, false);
  assert.match(E.cleanSpec({}).error, /one of/);
  assert.match(E.cleanSpec({ skill: "Cool", target: 35 }).error, /one of/);
  assert.match(E.cleanSpec({ skill: "Cool", difficulty: "frosty" }).error, /not a difficulty/);
  assert.match(E.cleanSpec({ target: 0 }).error, /1 to 200/);
  assert.match(E.cleanSpec({ characteristic: "luck" }).error, /not a characteristic/);
});

test("cleanSpec and entryOf: a rule's own options for the system's test (Corruption #92), only the known ones", () => {
  const s = E.cleanSpec({ skill: "Endurance", why: "Corruption (Minor): the shard", asker: "corruption", options: { corruption: "Minor", evil: 1 } });
  assert.deepEqual(s.options, { corruption: "minor" }, "a strength the system knows, lower case; nothing else rides");
  assert.deepEqual(E.cleanSpec({ skill: "Endurance", options: { mutate: true } }).options, { mutate: true });
  assert.equal(E.cleanSpec({ skill: "Endurance" }).options, undefined, "none given: none kept");
  assert.equal(E.cleanSpec({ skill: "Endurance", options: { corruption: "dire" } }).options, undefined);
  const e = JSON.parse(JSON.stringify(entry("o9", gun, s)));
  assert.deepEqual(e.test.options, { corruption: "minor" }, "kept on the owed entry, so the gold button opens the same test");
  assert.equal(entry("o8", gun, fear()).test.options, undefined);
});

test("difficultyKey, charKey, isAttack, pickSkill", () => {
  assert.equal(E.difficultyKey(""), "challenging");
  assert.equal(E.difficultyKey("Average (+20)"), "average");
  assert.equal(E.difficultyKey("very easy"), "veasy");
  assert.equal(E.difficultyKey("soft"), null);
  assert.equal(E.charKey("Weapon Skill"), "ws"); assert.equal(E.charKey("Cool"), null);
  assert.ok(E.isAttack("Attack")); assert.ok(E.isAttack("Melee (Basic)")); assert.ok(E.isAttack("ranged (bow) test"));
  assert.ok(!E.isAttack("Cool")); assert.ok(!E.isAttack("Dodge"));
  const on = (names, want) => E.pickSkill(names.map((n) => (Array.isArray(n) ? { name: n[0], advances: n[1] } : { name: n })), want);
  assert.deepEqual(on(["Cool", "Melee (Basic)"], "cool test"), { name: "Cool" });
  assert.deepEqual(on(["Lore (Reikland)"], "Lore"), { name: "Lore (Reikland)" });
  assert.deepEqual(on(["Lore (Reikland)", "Lore (Law)"], "Lore"), { many: ["Lore (Reikland)", "Lore (Law)"] }, "two kinds: the DM says which (#220)");
  assert.deepEqual(on(["Cool"], "Charm"), {});
  const sheet = [["Stealth", 0], ["Stealth (Underground)", 0], ["Stealth (Rural)", 20], ["Stealth (Urban)", 30], ["Ride (Horse)", 0]];
  assert.deepEqual(on(sheet, "Stealth"), { many: ["Stealth (Urban)", "Stealth (Rural)"] }, "the plain one of the sheet is no answer");
  assert.deepEqual(on(sheet.slice(0, 3), "stealth"), { name: "Stealth (Rural)" }, "the one kind with advances");
  assert.deepEqual(on(sheet.slice(0, 2), "Stealth"), { name: "Stealth" });
  assert.deepEqual(on(sheet, "Stealth (Rural)"), { name: "Stealth (Rural)" });
  assert.deepEqual(on(sheet, "Ride"), { name: "Ride (Horse)" });
  assert.match(E.whichLine({ line: "> Test for Gundrik: Stealth,  hidden", who: [{ name: "Gundrik (Tutorial)", many: ["Stealth (Urban)", "Stealth (Rural)"] }] }),
    /^\[Test, from the DM Helper\.\] "> Test for Gundrik: Stealth, hidden" does not say which: Gundrik has Stealth \(Urban\) and Stealth \(Rural\)\. Nobody has rolled it\./);
});

test("lineDifficulty: the difficulty a Test line names, never a reason that only opens with such a word (#162)", () => {
  // the DM's difficulty, by itself or with its number, wherever it stands
  assert.deepEqual(E.lineDifficulty(["Hard (-20)", "+10 good lantern light"]), { difficulty: "hard", at: 0 });
  assert.deepEqual(E.lineDifficulty(["the strongroom lock", "Very Hard"]), { difficulty: "vhard", at: 1 });
  assert.deepEqual(E.lineDifficulty(["Average (+20) in this light"]), { difficulty: "average", at: 0 });
  // a reason beside it changes nothing: the roll keeps the difficulty the DM gave
  for (const why of ["hard to see through the fog", "difficult ground", "easy pickings", "average light", "hard rain", "Hardy folk"]) {
    assert.deepEqual(E.lineDifficulty(["Challenging", why]), { difficulty: "challenging", at: 0 }, why);
    assert.deepEqual(E.lineDifficulty([why, "Easy (+40)"]), { difficulty: "easy", at: 1 }, why);
  }
  // no difficulty by itself: a part that opens with one is read as it, as before
  assert.deepEqual(E.lineDifficulty(["hard because of the dark"]), { difficulty: "hard", at: 0 });
  assert.deepEqual(E.lineDifficulty(["a slick roof", "very hard in this rain"]), { difficulty: "vhard", at: 1 });
  // none at all: the book's default, and no part is taken
  assert.deepEqual(E.lineDifficulty(["a crumbling bank and a quick current", "+10 a rope"]), { difficulty: "challenging", at: -1 });
  assert.deepEqual(E.lineDifficulty(["Hardy folk", "easygoing"]), { difficulty: "challenging", at: -1 });
  assert.deepEqual(E.lineDifficulty([]), { difficulty: "challenging", at: -1 });
  // two by themselves: the last one written stands (as the panel always read them)
  assert.deepEqual(E.lineDifficulty(["Hard", "Average (+20)"]), { difficulty: "average", at: 1 });
});

test("the owed list: add once, find, drop, and it is plain data (it survives a reload as JSON)", () => {
  let list = [];
  let r = E.addOwed(list, entry("o1", miri, fear()));
  assert.equal(r.added, true); list = r.list;
  r = E.addOwed(list, entry("o2", miri, fear()));
  assert.equal(r.added, false, "the same test for the same reason from the same rule is owed once");
  assert.equal(r.entry.id, "o1");
  list = E.addOwed(list, entry("o3", gun, fear({ why: "Fear 2: the troll" }))).list;
  list = E.addOwed(list, entry("o4", miri, E.cleanSpec({ skill: "Endurance", difficulty: "hard", why: "Thirst", asker: "food" }))).list;
  assert.equal(list.length, 3);
  list = JSON.parse(JSON.stringify(list));
  assert.deepEqual(E.findOwed(list, { actorId: "aM" }).map((e) => e.id), ["o1", "o4"]);
  assert.deepEqual(E.findOwed(list, { scope: "combat:c1" }).map((e) => e.id), ["o1", "o3"]);
  assert.deepEqual(E.findOwed(list, { actorId: "aM", test: "cool" }).map((e) => e.id), ["o1"]);
  assert.deepEqual(E.findOwed(list, { actorId: "aM", test: "fear" }).map((e) => e.id), ["o1"], "by the reason too");
  assert.deepEqual(E.findOwed(list, { space: "campaign" }), []);
  assert.deepEqual(E.dropOwed(list, {}).dropped, [], "a question that names nothing drops nothing");
  const d = E.dropOwed(list, { scope: "combat:c1" });
  assert.deepEqual(d.dropped.map((e) => e.id), ["o1", "o3"]);
  assert.deepEqual(d.list.map((e) => e.id), ["o4"]);
  assert.deepEqual(E.dropOwed(list, { id: "o4" }).list.map((e) => e.id), ["o1", "o3"]);
});

test("what the player and the DM read", () => {
  const e = entry("o1", miri, fear());
  assert.equal(E.label(e), "Cool, Fear 2: the troll");
  assert.equal(E.label(entry("o4", miri, E.cleanSpec({ skill: "Endurance", difficulty: "hard", mod: 10, why: "Thirst" }))), "Endurance, Hard (-20), +10, Thirst");
  assert.equal(E.owedText(e), "Cool for Fear 2 (the troll)");
  assert.equal(E.owedLine([]), null);
  assert.match(E.owedLine([e, entry("o3", gun, fear())]), /Miri, Cool for Fear 2 \(the troll\); Gundrik, Cool for Fear 2 \(the troll\) \(not rolled/);
  assert.match(E.owedLine([e]), /^Owed: Miri, Cool for Fear 2 \(the troll\) \(not rolled yet/);
  const res = E.resultOf({ roll: 27, target: 41, SL: "+1", succeeded: true, outcome: "Success" });
  assert.deepEqual(res, { roll: 27, target: 41, sl: 1, ok: true, outcome: "Success", title: "" });
  const line = E.resultLine({ entry: e, result: res });
  assert.match(line, /Miri's Cool for Fear 2 \(the troll\): 27 against 41, \+1 SL, passed\. No rule's code took the result/);
  assert.match(E.resultLine({ entry: e, result: res, handled: true, extra: "Miri is no longer afraid." }), /passed\. Miri is no longer afraid\. Already done by code/);
  assert.match(E.dropLine([e], "the fight is over"), /the fight is over: Miri's Cool for Fear 2 \(the troll\)\./);
  assert.equal(E.dropLine([], "x"), null);
  assert.equal(E.dropAnswer("Miri Starling", []), "ok: Miri owed no such test");
  assert.equal(E.dropAnswer("Miri", [e]), "ok: dropped Miri's Cool for Fear 2 (the troll)");
  assert.equal(E.npcAnswer({ name: "Orc Boss", test: "Cool", result: res }), "Orc Boss Cool 41: rolled 27, +1 SL, Success (rolled in the open)");
  assert.match(E.npcAnswer({ name: "Orc Boss", test: "Cool", result: res, hidden: true }), /hidden/);
  assert.equal(E.testName({ characteristic: "wp" }), "Willpower");
  assert.equal(E.testName({ target: 35 }), "d100 against 35");
});

test("d100Result: Core p. 150, with 01-05 and 96-00", () => {
  assert.deepEqual(E.d100Result(27, 41), { roll: 27, target: 41, sl: 2, ok: true, outcome: "Success", title: "" });
  assert.equal(E.d100Result(41, 41).sl, 0); assert.equal(E.d100Result(41, 41).ok, true);
  assert.equal(E.d100Result(42, 41).ok, false); assert.equal(E.d100Result(42, 41).sl, 0);
  assert.equal(E.d100Result(77, 35).sl, -4);
  assert.deepEqual([E.d100Result(3, 2).ok, E.d100Result(3, 2).sl], [true, 1], "01-05 always passes, by at least +1");
  assert.deepEqual([E.d100Result(97, 120).ok, E.d100Result(97, 120).sl], [false, -1], "96-00 always fails, by at least -1");
  assert.deepEqual([E.d100Result(100, 35).ok, E.d100Result(100, 35).sl], [false, -7]);
});

test("Fortune at a session's start: Fate plus Luck, the line, who joined late", () => {
  assert.equal(E.fortuneMax({ fate: 3 }), 3);
  assert.equal(E.fortuneMax({ fate: 2, luck: 1 }), 3);
  assert.equal(E.fortuneMax({ fate: 2, luck: 1, max: 4 }), 4, "the system's own maximum where it keeps one");
  assert.equal(E.fortuneMax({ fate: 2, luck: 1, max: 0 }), 3);
  assert.equal(E.fortuneLine([{ name: "Miri Starling", max: 3 }, { name: "Gundrik (Tutorial)", max: 2 }]), "Fortune reset by code: Miri 3, Gundrik 2.");
  assert.equal(E.fortuneLine([{ name: "Gundrik", max: 1, owed: 1 }]), "Fortune reset by code: Gundrik 1 (1 less, for extra Grudges).", "the Book of Grudges");
  assert.equal(E.fortuneLine([]), null);
  assert.match(E.fortuneLine([{ name: "Lambert", max: 3 }], true), /joined after the session's start\): Lambert 3\./);
  const s = { id: "rc1", at: 1000, done: ["aM"] };
  assert.deepEqual(E.lateJoiners(s, ["aM", "aG"], 2000), ["aG"]);
  assert.deepEqual(E.lateJoiners(s, ["aM", "aG"], 1000 + 13 * 3600000), [], "a session's record stands twelve hours");
  assert.deepEqual(E.lateJoiners(null, ["aG"], 2000), []);
  assert.ok(E.isSessionStart("the session starts")); assert.ok(!E.isSessionStart("back from the break"));
});

// ---------------------------------------------------------------- Build 2 (issue #90): Opposed, Extended, the unseen roll
test("lineEnds: against an NPC's test, a bare number, the other side's difficulty, hidden; the rest left to the panel", () => {
  let x = E.lineEnds(["Challenging", "against Sergeant Holst's Cool"]);
  assert.deepEqual(x.against, { who: "Sergeant Holst", test: "Cool" });
  assert.deepEqual(x.rest, ["Challenging"]);
  assert.equal(x.hidden, false);
  x = E.lineEnds(["Hard (-20)", "against the watchman’s Perception test", "Average for them", "hidden"]);
  assert.deepEqual(x.against, { who: "the watchman", test: "Perception" });
  assert.deepEqual(x.them, { difficulty: "average", modifier: 0 });
  assert.equal(x.hidden, true);
  assert.deepEqual(x.rest, ["Hard (-20)"]);
  assert.deepEqual(E.lineEnds(["against 45"]).against, { target: 45 });
  assert.deepEqual(E.lineEnds(["against the guards' Perception"]).against, { who: "the guards", test: "Perception" });
  assert.deepEqual(E.lineEnds(["against Gundrik's Weapon Skill", "-10 for them"]).them, { difficulty: null, modifier: -10 });
  assert.deepEqual(E.lineEnds(["Very Hard (-30) for them", "against Orc's Cool"]).them, { difficulty: "vhard", modifier: 0 });
  assert.equal(E.lineEnds(["against the odds"]).against, null, "no possessive and no number: a note, left alone");
  assert.deepEqual(E.lineEnds(["against the odds"]).rest, ["against the odds"]);
  assert.equal(E.lineEnds(["+10 good lantern light"]).against, null);
  assert.deepEqual(E.lineEnds(["+10 good lantern light"]).rest, ["+10 good lantern light"]);
});

test("lineEnds: extended N and the name after it; a second plain part stays a note", () => {
  let x = E.lineEnds(["Hard (-20)", "extended 5", "the strongroom lock"]);
  assert.equal(x.extended, 5); assert.equal(x.xname, "the strongroom lock");
  assert.deepEqual(x.rest, ["Hard (-20)"]);
  x = E.lineEnds(["extended 3 SL", "+10 good picks", "the iron gate"]);
  assert.equal(x.extended, 3); assert.equal(x.xname, "the iron gate");
  assert.deepEqual(x.rest, ["+10 good picks"]);
  x = E.lineEnds(["the iron gate", "extended 4"]);
  assert.equal(x.xname, "the iron gate", "a plain part before it names it when none comes after");
  assert.equal(E.lineEnds(["extended 4"]).xname, null);
  assert.equal(E.lineEnds(["extended 0"]).extended, null, "0 SL is no Extended Test");
  assert.deepEqual(E.lineEnds(["extended 0"]).rest, ["extended 0"]);
  assert.equal(E.lineEnds(["extended 99"]).extended, null);
});

test("opposedOutcome: Core p. 153, the higher SL wins even when both failed, by the difference", () => {
  const a = { name: "Gundrik Gimlisnev", test: "Charm", sl: 1, ok: true, roll: 40, target: 52, value: 52 };
  const b = { name: "Sergeant Holst", test: "Cool", sl: -1, ok: false, roll: 55, target: 46, value: 46 };
  let o = E.opposedOutcome(a, b);
  assert.deepEqual([o.winner, o.by, o.why], ["a", 2, "sl"]);
  o = E.opposedOutcome({ ...a, sl: -1, ok: false }, { ...b, sl: -3 });
  assert.deepEqual([o.winner, o.by], ["a", 2], "-1 SL beats -3 SL");
  o = E.opposedOutcome({ ...a, sl: 0 }, { ...b, sl: 2, ok: true });
  assert.deepEqual([o.winner, o.by], ["b", 2]);
});

test("opposedOutcome: equal SL goes to the higher Skill or Characteristic tested, then a stalemate", () => {
  const a = { name: "Miri", test: "Stealth", sl: 1, ok: true, roll: 30, target: 45, value: 45 };
  const b = { name: "the watchman", test: "Perception", sl: 1, ok: true, roll: 20, target: 35, value: 35 };
  let o = E.opposedOutcome(a, b);
  assert.deepEqual([o.winner, o.by, o.why], ["a", 0, "skill"]);
  o = E.opposedOutcome(a, { ...b, value: 45 });
  assert.deepEqual([o.winner, o.why], [null, "stalemate"]);
  o = E.opposedOutcome({ ...a, value: undefined }, { ...b, value: undefined });
  assert.equal(o.winner, "a", "no values: the targets are compared");
});

test("opposedOutcome: Size in an Opposed Strength Test (Core p. 341)", () => {
  const a = { name: "Gundrik", test: "Strength", sl: -2, ok: false, roll: 70, target: 40, value: 40 };
  const b = { name: "Ogre", test: "Strength", sl: 3, ok: true, roll: 20, target: 55, value: 55 };
  let o = E.opposedOutcome(a, b, { size: { a: "avg", b: "lrg" } });
  assert.deepEqual([o.winner, o.why], ["b", "size"], "one step larger and no Critical: the larger wins");
  o = E.opposedOutcome({ ...a, sl: 3, ok: true, roll: 33 }, { ...b, sl: 1 }, { size: { a: "avg", b: "lrg" } });
  assert.deepEqual([o.winner, o.why], ["a", "sl"], "the smaller rolled a Critical: the SL decide");
  o = E.opposedOutcome({ ...a, sl: 5, ok: true, roll: 11 }, b, { size: { a: "sml", b: "lrg" } });
  assert.deepEqual([o.winner, o.why], ["b", "size"], "two steps larger wins outright, a Critical or not");
  o = E.opposedOutcome(a, b, { size: { a: "avg", b: "avg" } });
  assert.equal(o.why, "sl", "the same Size: the dice");
  assert.equal(E.sizeStep("enor") - E.sizeStep("avg"), 2);
});

test("opposedText: one line the DM reads, the other side's roll and the outcome", () => {
  const a = { name: "Gundrik Gimlisnev", test: "Charm", sl: 1, ok: true, roll: 40, target: 52, value: 52 };
  const b = { name: "Sergeant Holst", test: "Cool", sl: -1, ok: false, roll: 55, target: 46, value: 46, outcome: "Failure" };
  const t = E.opposedText({ a, b, out: E.opposedOutcome(a, b), byCode: true });
  assert.match(t, /^\[Opposed Test, Core p\. 153: code rolled Sergeant Holst's Cool 46: rolled 55, -1 SL, Failure \(in the open\)\. Gundrik wins by 2 SL \(\+1 against -1\)\./);
  // a hidden side: who won, and none of its numbers (#219)
  const unseen = (x) => E.opposedText({ a, b: { ...b, ...x }, out: E.opposedOutcome(a, { ...b, ...x }), byCode: true, hidden: true });
  assert.match(unseen({}), /^\[Opposed Test, Core p\. 153: code rolled Sergeant Holst's Cool \(hidden: the Claude login's alone: you hear who won, never by what numbers\)\. Gundrik wins, clearly\. Tell/);
  assert.match(unseen({ sl: 7, ok: true }), /Sergeant Holst wins, by far\./);
  assert.match(unseen({ sl: 1, ok: true }), /A tie, and Gundrik wins it on the higher skill\./);
  assert.match(unseen({ bare: true, target: 45, sl: 2 }), /code rolled a d100 for the other side \(hidden/);
  for (const x of [{}, { sl: 7 }, { sl: 1 }, { bare: true, target: 45, sl: 2 }, { roll: 11, critical: true, ok: true }]) assert.doesNotMatch(unseen(x).replace(/Core p\. 153|a d100/g, ""), /\d/);
  const tie = E.opposedText({ a, b: { ...b, sl: 1, ok: true }, out: E.opposedOutcome(a, { ...b, sl: 1, ok: true }), byCode: true });
  assert.match(tie, /Equal SL \(\+1\): Gundrik wins on the higher Charm \(52 against 46\)/);
  const st = E.opposedText({ a, b: { ...b, sl: 1, value: 52 }, out: E.opposedOutcome(a, { ...b, sl: 1, value: 52 }) });
  assert.match(st, /a stalemate: rule that nothing happens, or both roll again, and say which/);
  const pcs = E.opposedText({ a, b: { ...b, name: "Miri Starling (Tutorial)" }, out: E.opposedOutcome(a, { ...b, name: "Miri" }) });
  assert.match(pcs, /Gundrik.s Charm \+1 SL against Miri.s Cool -1 SL\. Gundrik wins by 2 SL/);
  const sz = E.opposedOutcome({ ...a, test: "Strength" }, { ...b, test: "Strength" }, { size: { a: "avg", b: "enor" } });
  assert.match(E.opposedText({ a: { ...a, test: "Strength" }, b: { ...b, test: "Strength" }, out: sz, byCode: true }), /Size \(Core p\. 341\): Sergeant Holst is 2 Size steps larger: wins outright, whatever the dice/);
});

test("extendedAfter: the system's running total, a fail takes off, never below 0 (Core p. 154)", () => {
  assert.deepEqual(E.extendedAfter({ current: 0, target: 5, sl: 2, ok: true }), { total: 2, done: false });
  assert.deepEqual(E.extendedAfter({ current: 2, target: 5, sl: -1, ok: false }), { total: 1, done: false });
  assert.deepEqual(E.extendedAfter({ current: 1, target: 5, sl: -3, ok: false }), { total: 0, done: false }, "never below 0");
  assert.deepEqual(E.extendedAfter({ current: 1, target: 5, sl: 4, ok: true }), { total: 5, done: true });
  assert.deepEqual(E.extendedAfter({ current: 2, target: 5, sl: -1, ok: false, failingDecreases: false }), { total: 2, done: false });
});

test("extendedItem and extendedText: the system's item, the DM's line, the player's button", () => {
  const it = E.extendedItem({ name: "the strongroom lock", test: "Pick Lock", target: 5, difficulty: "hard", modifier: -10 });
  assert.equal(it.name, "The strongroom lock"); assert.equal(it.type, "extendedTest");
  assert.deepEqual(it.system.SL, { current: 0, target: 5 });
  assert.equal(it.system.test.value, "Pick Lock"); assert.equal(it.system.difficulty.value, "hard");
  assert.equal(it.system.completion.value, "remove");
  assert.equal(it.system.failingDecreases.value, true); assert.equal(it.system.negativePossible.value, false);
  assert.deepEqual(it.flags["malus-narrator"].extended, { name: "the strongroom lock", test: "Pick Lock", modifier: -10, slBonus: 0 });
  assert.equal(E.extendedItem({ test: "Pick Lock", target: 3 }).name, "Pick Lock", "no name: the test's");
  assert.equal(E.extendedText({ test: "Pick Lock", name: "the strongroom lock", sl: 2, total: 2, target: 5 }), "Extended Test, Pick Lock, the strongroom lock: +2 SL, 2 of 5.");
  assert.equal(E.extendedText({ test: "Pick Lock", name: "Pick Lock", sl: -1, total: 1, target: 5 }), "Extended Test, Pick Lock: -1 SL, 1 of 5.");
  assert.match(E.extendedText({ test: "Pick Lock", name: "x", sl: 3, total: 5, target: 5, done: true }), /5 of 5: done, it is off the sheet\.$/);
  assert.ok(E.sameExtended("The Strongroom Lock", "the strongroom lock"));
  assert.ok(E.sameExtended("strongroom lock", "The strongroom lock"));
  assert.ok(!E.sameExtended("the gate", "the strongroom lock"));
});

test("the unseen roll: the allow-list, a talent whose text says the GM rolls, cost: false, who", () => {
  const allow = { tests: ["Perception", "Intuition"], talents: [{ name: "Sixth Sense", test: "Intuition" }, { name: "Nose for Trouble", test: "Intuition" }] };
  assert.deepEqual(E.unseenTest("perception test", allow), { test: "Perception", talent: null });
  assert.deepEqual(E.unseenTest("Sixth Sense", allow), { test: "Intuition", talent: "Sixth Sense" });
  assert.match(E.unseenTest("Endurance", allow).error, /only for noticing something hidden: Perception, Intuition, Sixth Sense, Nose for Trouble/);
  assert.match(E.unseenTest("", allow).error, /needs test/);
  assert.equal(E.noticeRefusal({ cost: false }), null);
  assert.match(E.noticeRefusal({}), /cost: false/);
  assert.match(E.noticeRefusal({ cost: true }), /never for a test whose failing costs/);
  assert.deepEqual(E.whoList("everyone"), { everyone: true, names: [] });
  assert.deepEqual(E.whoList("Miri and Gundrik"), { everyone: false, names: ["Miri", "Gundrik"] });
  assert.deepEqual(E.whoList(["Miri", "Lambert"]), { everyone: false, names: ["Miri", "Lambert"] });
  const res = (roll, ok, sl) => ({ roll, target: 45, sl, ok, outcome: ok ? "Success" : "Failure", title: "" });
  const t = E.noticeAnswer({ test: "Perception", why: "the tripwire", rows: [{ name: "Miri Starling", result: res(34, true, 1) },
    { name: "Gundrik", result: res(78, false, -3) }, { name: "Lambert", state: "away" }, { name: "Zed", why: "no PC by that name" }] });
  assert.match(t, /^Unseen Perception, the tripwire \(the Claude login's alone: no player saw a die\): Miri 34 against 45, \+1 SL, passed; Gundrik 78 against 45, -3 SL, failed; Lambert: away, not rolled; Zed: no PC by that name\./);
  assert.match(t, /Tell each only what their PC notices/);
});

test("a rule's window for a PC (#94): its title's effect, the test it asks for, and the DM's lines", () => {
  assert.deepEqual(E.ruleTitle("Endurance Test - Spite"), { head: "Endurance Test", tail: "Spite" });
  assert.deepEqual(E.ruleTitle("Endurance Test \u2014 Spider Venom Arrow"), { head: "Endurance Test", tail: "Spider Venom Arrow" });
  assert.equal(E.ruleTitle("Endurance Test"), null);
  assert.equal(E.ruleEffect("Endurance Test - spite", ["Venom", "Spite"]), "Spite");
  assert.equal(E.ruleEffect("Weapon Test - Hand Weapon", ["Venom", "Spite"]), null);
  const spec = E.ruleSpec("Endurance Test - Spite", { difficulty: "difficult" }, "Spite");
  assert.equal(spec.skill, "Endurance"); assert.equal(spec.difficulty, "difficult"); assert.equal(spec.asker, "rule");
  assert.equal(spec.why, "resisting Spite");
  assert.equal(E.ruleSpec("Toughness Test - Bite", {}, "Bite").difficulty, "challenging", "a window that names none is Challenging");
  assert.equal(E.cleanSpec(spec).error, undefined);
  assert.match(E.ruleAwayLine("Miri Starling", spec), /Miri's Endurance for resisting Spite was not rolled: their player is not in the game/);
  const entry = E.entryOf({ id: "1", actor: { id: "a", name: "Miri Starling" }, spec: E.cleanSpec(spec) });
  assert.match(E.ruleResultLine({ entry, result: { roll: 20, target: 40, sl: 2, ok: true } }), /passed\. Resisted: Spite gives them nothing/);
  assert.match(E.ruleResultLine({ entry, result: { roll: 90, target: 40, sl: -5, ok: false } }), /failed\. Not resisted, and this roll put nothing on by code/);
});

test("an Astounding Failure: -6 SL or worse, or a Fumble (a failed double, 99 or 100) whatever its SL (Core p. 153, table rule 11-28)", () => {
  assert.equal(E.astounding({ ok: false, sl: -6, roll: 87 }), true);
  assert.equal(E.astounding({ ok: false, sl: -5, roll: 87 }), false);
  assert.equal(E.astounding({ ok: false, sl: -1, roll: 55 }), true);
  assert.equal(E.astounding({ ok: false, sl: 0, roll: 99 }), true);
  assert.equal(E.astounding({ ok: false, sl: 0, roll: 100 }), true);
  assert.equal(E.astounding({ ok: true, sl: 1, roll: 33 }), false, "a double that passes is a Critical");
  assert.equal(E.astounding({ ok: false, sl: -2 }), false, "a result with no dice on it goes by its SL");
  assert.equal(E.astounding(null), false);
  assert.equal(E.failWords({ ok: false, sl: -2, roll: 61 }), "-2 SL");
  assert.equal(E.failWords({ ok: false, sl: -1, roll: 55 }), "-1 SL, a Fumble on 55: an Astounding Failure");
  assert.equal(E.failWords({ ok: false, sl: 0, roll: 41 }), "0 SL", "a roll just over");
  assert.equal(E.failWords({ ok: false, sl: -7, roll: 97 }), "-7 SL", "the SL says it by itself");
});
