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

test("difficultyKey, charKey, isAttack, skillOn", () => {
  assert.equal(E.difficultyKey(""), "challenging");
  assert.equal(E.difficultyKey("Average (+20)"), "average");
  assert.equal(E.difficultyKey("very easy"), "veasy");
  assert.equal(E.difficultyKey("soft"), null);
  assert.equal(E.charKey("Weapon Skill"), "ws"); assert.equal(E.charKey("Cool"), null);
  assert.ok(E.isAttack("Attack")); assert.ok(E.isAttack("Melee (Basic)")); assert.ok(E.isAttack("ranged (bow) test"));
  assert.ok(!E.isAttack("Cool")); assert.ok(!E.isAttack("Dodge"));
  assert.equal(E.skillOn(["Cool", "Melee (Basic)"], "cool test"), "Cool");
  assert.equal(E.skillOn(["Lore (Reikland)"], "Lore"), "Lore (Reikland)");
  assert.equal(E.skillOn(["Lore (Reikland)", "Lore (Law)"], "Lore"), null, "two specialisations: not picked");
  assert.equal(E.skillOn(["Cool"], "Charm"), null);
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
  assert.equal(E.fortuneLine([]), null);
  assert.match(E.fortuneLine([{ name: "Lambert", max: 3 }], true), /joined after the session's start\): Lambert 3\./);
  const s = { id: "rc1", at: 1000, done: ["aM"] };
  assert.deepEqual(E.lateJoiners(s, ["aM", "aG"], 2000), ["aG"]);
  assert.deepEqual(E.lateJoiners(s, ["aM", "aG"], 1000 + 13 * 3600000), [], "a session's record stands twelve hours");
  assert.deepEqual(E.lateJoiners(null, ["aG"], 2000), []);
  assert.ok(E.isSessionStart("the session starts")); assert.ok(!E.isSessionStart("back from the break"));
});
