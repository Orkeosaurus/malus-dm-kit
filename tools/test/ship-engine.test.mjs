// Tests for the pure half of big ships with a crew (sailing #132, Build 2; brief project-files/briefs/sailing.md):
// dm-kit/voice/foundry-module/malus-narrator/ship-engine.js. The expected numbers are the Sea of Claws' own ("Sailing Larger
// Vessels", "Extended Voyages", "Artillery Pieces").
// Run anywhere with Node 18+:  node --test tools/test/ship-engine.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../../dm-kit/voice/foundry-module/malus-narrator/ship-engine.js";

// ---------------------------------------------------------------- jobs aboard and Crew Tests
const PC = (id, ...roles) => ({ id, name: id, roles, pc: true });
const NPC = (id, ...roles) => ({ id, name: id, roles, pc: false });
const roll = (list) => list.map((r) => `${r.role}:${r.id ?? "crew"}${r.harder ? `+${r.harder}` : ""}`).sort();

test("the kinds of Crew Test ask for the book's own jobs", () => {
  const jobs = (k) => S.TESTS[k].roles.slice().sort().join(" ");
  assert.equal(jobs("progress"), "captain chantyman deckhand helm navigator");
  assert.equal(jobs("chase"), jobs("progress"));
  assert.equal(jobs("manoeuvre"), jobs("progress"));
  assert.equal(jobs("maintenance"), jobs("progress"));
  assert.equal(jobs("perception"), "chantyman deckhand helm lookout navigator");
  assert.equal(jobs("navigation"), "captain deckhand helm lookout navigator");
  assert.equal(jobs("batten"), "captain chantyman deckhand helm lookout");
  assert.equal(jobs("pests"), jobs("batten"));
  assert.equal(jobs("hard"), "chantyman cook deckhand navigator surgeon");
  assert.equal(jobs("fire"), "captain chantyman deckhand gunner helm");
  for (const t of Object.values(S.TESTS)) for (const r of t.roles) assert.ok(S.ROLES[r], r);
});

test("the DM's words name a kind of test, the module's own names among them", () => {
  for (const [k, t] of Object.entries(S.TESTS)) {
    assert.equal(S.testOf(t.name), k, t.name);
    assert.equal(S.testOf(k), k, k);
  }
  assert.equal(S.testOf("Manoeuvre"), "manoeuvre");
  assert.equal(S.testOf("maneuver"), "manoeuvre");
  assert.equal(S.testOf("a broadside"), "fire");
  assert.equal(S.testOf("rats"), "pests");
  assert.equal(S.testOf("dance"), null);
  assert.equal(S.roleOf("Chantyman"), "chantyman");
  assert.equal(S.roleOf("bosun"), null);
});

test("who rolls: a player for everyone at their job, the crew for the jobs nobody has", () => {
  const people = [PC("ada", "captain"), PC("bo", "helm"), NPC("old Nan", "navigator")];
  assert.deepEqual(roll(S.whoRolls("manoeuvre", { people, crew: true })), ["captain:ada", "chantyman:crew", "deckhand:crew", "helm:bo", "navigator:old Nan"]);
  assert.deepEqual(roll(S.whoRolls("manoeuvre", { people })), ["captain:ada", "helm:bo", "navigator:old Nan"], "no nameless hands aboard");
  assert.deepEqual(roll(S.whoRolls("manoeuvre", { people, crew: ["deckhand"] })), ["captain:ada", "deckhand:crew", "helm:bo", "navigator:old Nan"], "no singer among them");
  assert.deepEqual(S.whoRolls("dance", { people }), []);
});

test("two players at one job both roll; an NPC beside a player only when noteworthy, and one NPC a job", () => {
  const two = [PC("ada", "deckhand"), PC("bo", "deckhand"), NPC("nan", "deckhand")];
  assert.deepEqual(roll(S.whoRolls("batten", { people: two })), ["deckhand:ada", "deckhand:bo"]);
  assert.deepEqual(roll(S.whoRolls("batten", { people: [PC("ada", "deckhand"), { ...NPC("nan", "deckhand"), worthy: true }] })), ["deckhand:ada", "deckhand:nan"]);
  assert.deepEqual(roll(S.whoRolls("batten", { people: [NPC("nan", "deckhand"), NPC("jon", "deckhand")] })), ["deckhand:nan"]);
});

test("two jobs in one test: both rolls two steps harder, but only when both are asked for", () => {
  const people = [PC("ada", "captain", "helm"), PC("bo", "lookout", "surgeon")];
  assert.deepEqual(roll(S.whoRolls("manoeuvre", { people })), ["captain:ada+2", "helm:ada+2"]);
  assert.deepEqual(roll(S.whoRolls("batten", { people })), ["captain:ada+2", "helm:ada+2", "lookout:bo"]);
  assert.equal(S.harder("challenging", 2), "hard");
  assert.equal(S.harder("hard", 2), "vhard", "nothing is harder than Very Hard");
  assert.equal(S.harder("average"), "challenging");
});

test("a player whose job is not needed may lend a hand, and only by their own choice", () => {
  const cook = PC("bo", "cook");
  assert.deepEqual(S.whoRolls("manoeuvre", { people: [cook] }), []);
  assert.deepEqual(roll(S.whoRolls("manoeuvre", { people: [{ ...cook, hand: true }] })), ["deckhand:bo"]);
  assert.deepEqual(roll(S.whoRolls("hard", { people: [{ ...cook, hand: true }] })), ["cook:bo"], "their own job comes first");
  assert.deepEqual(S.whoRolls("manoeuvre", { people: [{ ...NPC("nan", "cook"), hand: true }] }), []);
});

test("short hands: a small crew misses anyone, a big one each whole tenth", () => {
  const s = (have, need) => S.shortHanded({ have, need });
  assert.deepEqual(s(4, 4), { sl: 0, bare: false });
  assert.deepEqual(s(6, 4), { sl: 0, bare: false });
  assert.deepEqual(s(3, 4), { sl: -2, bare: true });
  assert.deepEqual(s(1, 4), { sl: -2, bare: true });
  assert.deepEqual(s(28, 30), { sl: 0, bare: false }, "under a tenth of a big crew is not missed");
  assert.deepEqual(s(27, 30), { sl: -2, bare: true });
  assert.deepEqual(s(24, 30), { sl: -4, bare: true });
  assert.deepEqual(s(5, 0), { sl: 0, bare: false });
});

test("the sum: every SL, the vital job twice, then what else bears on it", () => {
  const rolls = [{ role: "captain", name: "ada", sl: 2 }, { role: "helm", name: "bo", sl: 3 }, { role: "deckhand", name: "crew", sl: -4 }];
  const plain = S.crewSum(rolls);
  assert.deepEqual([plain.total, plain.ok, plain.even], [1, true, false]);
  const vital = S.crewSum(rolls, { vital: "helm", adds: [{ why: "Morale", sl: -1 }, { why: "nothing", sl: 0 }] });
  assert.equal(vital.total, 3);
  assert.deepEqual(vital.parts.map((p) => [p.name, p.counts, p.double]), [["ada", 2, false], ["bo", 6, true], ["crew", -4, false]]);
  assert.deepEqual(vital.adds, [{ why: "Morale", sl: -1 }]);
  assert.equal(S.crewSum(rolls, { vital: "deckhand" }).total, -3, "a vital job done badly counts double too");
});

test("a sum of nothing is the DM's to call, and a crew short of hands does no better than barely", () => {
  const even = S.crewSum([{ role: "helm", name: "bo", sl: 1 }, { role: "captain", name: "ada", sl: -1 }]);
  assert.deepEqual([even.total, even.ok, even.even], [0, false, true]);
  const bare = S.crewSum([{ role: "helm", name: "bo", sl: 9 }], { adds: [{ why: "short hands", sl: -2 }], bare: true });
  assert.deepEqual([bare.total, bare.ok, bare.held], [1, true, true]);
  const poor = S.crewSum([{ role: "helm", name: "bo", sl: -3 }], { adds: [{ why: "short hands", sl: -2 }], bare: true });
  assert.deepEqual([poor.total, poor.held], [-5, false]);
});

// ---------------------------------------------------------------- Morale
test("what Morale does, band by band", () => {
  const b = (n) => { const x = S.moraleBand(n); return [x.captain, x.crew, x.leave]; };
  assert.deepEqual(b(101), [2, 1, 0]);
  assert.deepEqual(b(100), [1, 0, 0]);
  assert.deepEqual(b(76), [1, 0, 0]);
  assert.deepEqual(b(S.MORALE_START), [0, 0, 4]);
  assert.deepEqual(b(51), [0, 0, 4]);
  assert.deepEqual(b(50), [-1, -1, 16]);
  assert.deepEqual(b(11), [-1, -1, 16]);
  assert.equal(S.moraleBand(11).silent, false);
  assert.deepEqual([S.moraleBand(10).silent, S.moraleBand(-20).crew], [true, -1], "the book has no row for 10 or less");
});

test("no Morale for a crew that is mostly the players, or zealots", () => {
  assert.equal(S.hasMorale({ crew: 12, pcs: 3 }), true);
  assert.equal(S.hasMorale({ crew: 2, pcs: 3 }), false);
  assert.equal(S.hasMorale({ crew: 12, pcs: 3, zealous: true }), false);
});

test("the week's reckoning rolls each thing's own dice, in order", () => {
  const keys = ["regular pay", "starving", "generous pay"];
  assert.equal(S.moraleDice(keys), 7);
  const r = S.reckon(75, keys, [4, 1, 2, 3, 4, 10, 9]);
  assert.deepEqual(r.parts, [{ key: "regular pay", n: 4 }, { key: "starving", n: -10 }, { key: "generous pay", n: 19 }]);
  assert.equal(r.morale, 88);
  assert.equal(S.moraleKey("Good Omen"), "good omen");
  assert.equal(S.moraleKey("sunshine"), null);
});

test("the number of dice for each thing is the book's", () => {
  const by = (n) => Object.keys(S.MORALE).filter((k) => S.MORALE[k] === n).length;
  assert.deepEqual([2, 1, -1, -2, -3, -4].map(by), [2, 7, 7, 10, 2, 1]);
});

test("officers to crew: only the worst that is true", () => {
  const o = (officers, crew) => S.officersKey({ officers, crew });
  assert.equal(o(2, 20), "officer to every ten");
  assert.equal(o(1, 20), null);
  assert.equal(o(1, 30), null, "one to thirty is enough");
  assert.equal(o(1, 31), "under an officer to thirty");
  assert.equal(o(1, 50), "under an officer to thirty");
  assert.equal(o(1, 51), "under an officer to fifty");
  assert.equal(o(0, 4), "under an officer to fifty");
  assert.equal(o(0, 0), null);
});

test("what code sees of a week by itself", () => {
  assert.deepEqual(S.weekFacts({ officers: 2, crew: 20, need: 25, food: "tack", sinceport: 8 }), ["officer to every ten", "hard tack only", "short hands", "a week from port"]);
  assert.deepEqual(S.weekFacts({ officers: 1, crew: 20, need: 20, sinceport: 7 }), []);
  assert.deepEqual(S.weekFacts({ officers: 1, crew: 20, need: 20, food: "good" }), ["good food"]);
  for (const k of S.weekFacts({ officers: 0, crew: 90, need: 99, food: "starving", sinceport: 9 })) assert.ok(S.MORALE[k], k);
});

// ---------------------------------------------------------------- Manann's Mood
const mood = (...did) => did.reduce((m, [key, ...dice]) => S.moodAdd(m, key, dice).mood, null);

test("what pleases or angers Manann, by the book's numbers", () => {
  const n = (key, ...dice) => S.moodAdd(null, key, dice).n;
  assert.equal(n("Stromfels' folk thwarted", 3, 4, 5), 12);
  assert.equal(n("large sacrifice", 6, 7), 18);
  assert.equal(n("medium sacrifice", 6), 11);
  assert.equal(n("small sacrifice"), 5);
  assert.equal(n("sinful priest aboard"), -10);
  assert.equal(n("another god invoked", 4), -9);
  assert.equal(n("albatross killed", 4, 6), -15);
  assert.equal(n("dark powers invoked", 1, 2, 3, 4, 5), -15);
  assert.equal(n("waning moon"), -5);
  assert.deepEqual(S.MOOD_WORDS.map(S.moodDice).reduce((a, b) => a + b, 0), 28, "dice in the whole list");
  assert.equal(S.moodKey("Hat Overboard"), "hat overboard");
  assert.equal(S.moodKey("a nice tune"), null);
});

test("each counts once, and sacrifices do not add up", () => {
  const once = S.moodAdd(mood(["hat overboard"]), "hat overboard");
  assert.deepEqual([once.again, once.n, S.moodTotal(once.mood)], [true, 0, -5]);
  const more = S.moodAdd(mood(["small sacrifice"]), "large sacrifice", [1, 1]);
  assert.deepEqual([more.again, S.moodTotal(more.mood)], [false, 7], "the better one stands alone");
  const less = S.moodAdd(mood(["large sacrifice", 9, 9]), "small sacrifice");
  assert.deepEqual([less.again, S.moodTotal(less.mood)], [true, 23]);
});

test("a priest's sins and the moon count as they now stand", () => {
  assert.equal(S.moodTotal(mood(["sinless priest aboard", 8], ["priest with few sins aboard"])), 5);
  assert.equal(S.moodTotal(mood(["full moon", 7], ["waning moon"])), -5);
  assert.equal(S.moodTotal(mood(["waning moon"], ["hat overboard"], ["small sacrifice"])), -5);
});

test("the events may move it too, and a list is never changed in place", () => {
  const m = mood(["small sacrifice"]), after = S.moodShift(m, -12);
  assert.deepEqual([S.moodTotal(m), S.moodTotal(after)], [5, -7]);
  assert.equal(S.moodTotal(S.moodAdd(after, "born at sea").mood), -2);
  assert.equal(S.moodTotal(null), 0);
  assert.deepEqual([-7, 0, 22].map(S.portShift), [-1, 0, 1]);
});

test("what the date and the hold say as she puts out", () => {
  assert.deepEqual(S.moodSetOut({ festag: true, day: 13, moon: "waning", sins: 0, bananas: true }), ["sailed on a Festag", "sailed on the 13th", "waning moon", "sinless priest aboard", "bananas aboard"]);
  assert.deepEqual(S.moodSetOut({ day: 4, moon: "new", sins: 5 }), [], "four or five sins say nothing either way");
  assert.deepEqual(S.moodSetOut({ sins: 3 }), ["priest with few sins aboard"]);
  assert.deepEqual(S.moodSetOut({ sins: 6 }), ["sinful priest aboard"]);
  for (const k of [...S.moodSetOut({ festag: true, day: 13, moon: "full", sins: 9, bananas: true })]) assert.ok(S.moodKey(k), k);
});

test("the days to the next event leave out the days ashore: the book's own example", () => {
  const first = S.toEvent({ next: 7, gone: 0 }, 4);
  assert.deepEqual([first.sailed, first.due], [4, false]);
  const then = S.toEvent(first.count, 5);
  assert.deepEqual([then.sailed, then.due], [3, true], "three more days at sea");
  assert.deepEqual(S.toEvent({ next: 7, gone: 7 }, 2), { sailed: 0, due: true, count: { next: 7, gone: 7 } });
});

// ---------------------------------------------------------------- days under way
test("a day's miles: 18 a point of Move, half when she lies to, a tenth for each SL", () => {
  assert.deepEqual([1, 4, 8, 12].map((m) => S.dayMiles({ m })), [18, 72, 144, 216]);
  assert.equal(S.dayMiles({ m: 4, night: false }), 36);
  assert.equal(S.dayMiles({ m: 4, sl: 3 }), 93.5);
  assert.equal(S.dayMiles({ m: 4, sl: -2 }), 57.5);
  assert.equal(S.dayMiles({ m: 4, sl: -12 }), 0, "never backwards");
  assert.equal(S.dayMiles({ m: 4, pct: 25 }), 90);
});

test("stores: a gallon and a ration a head a day, and what runs short", () => {
  const full = S.eat({ water: 4 * S.BARREL, tack: 100, preserves: 100, broth: 40 }, { heads: 10, days: 5 });
  assert.deepEqual(full, { stores: { water: 78, tack: 75, preserves: 75, broth: 0 }, days: 5, dry: false, hungry: false, food: "basic", broth: false });
  assert.equal(S.eat({ water: 100, tack: 50, broth: 20 }, { heads: 10, days: 2 }).broth, true);
  assert.equal(S.eat({ water: 100, tack: 50 }, { heads: 10, days: 2 }).food, "tack");
  const heat = S.eat({ water: 50, tack: 100 }, { heads: 10, days: 3, heat: true });
  assert.deepEqual([heat.days, heat.dry, heat.stores.water], [2, true, 0]);
  const last = S.eat({ water: 100, tack: 12, preserves: 3 }, { heads: 10, days: 2 });
  assert.deepEqual([last.days, last.hungry, last.stores.tack + last.stores.preserves], [1, true, 0]);
  assert.equal(S.eat({ water: 100, tack: 2, preserves: 30 }, { heads: 10, days: 3 }).hungry, false, "no tack left: preserves for all");
  assert.equal(S.eat({}, { heads: 0, days: 3 }).days, 3);
});

test("how long the stores last, and which goes first", () => {
  assert.deepEqual(S.lasts({ water: 128, tack: 100, preserves: 60 }, { heads: 10 }), { days: 12, what: "water" });
  assert.deepEqual(S.lasts({ water: 320, tack: 60, preserves: 60 }, { heads: 10 }), { days: 12, what: "food" });
  assert.deepEqual(S.lasts({ water: 128, tack: 100, preserves: 60 }, { heads: 10, heat: true }), { days: 6, what: "water" });
  assert.equal(S.lasts({}, { heads: 0 }).what, null);
});

test("scurvy: a month without fresh food, easier on cabbage broth", () => {
  assert.deepEqual([S.MONTH - 1, S.MONTH].map(S.scurvyDue), [false, true]);
  assert.deepEqual([true, false].map(S.scurvyTest), ["easy", "challenging"]);
});

test("a whole voyage in one roll", () => {
  assert.equal(S.quickRoll(6, { weeks: 2, mood: 34, sl: 1 }), 8);
  assert.equal(S.quickRoll(6, { weeks: 2, mood: -15, sl: -3 }), 0);
  const cost = (n) => Object.values(S.quickCost(n));
  assert.deepEqual([-3, 0].map(cost), [[50, 75, 75, 3], [50, 75, 75, 3]]);
  assert.deepEqual([1, 2].map(cost), [[20, 50, 50, 2], [20, 50, 50, 2]]);
  assert.deepEqual([3, 5].map(cost), [[10, 25, 25, 1], [10, 25, 25, 1]]);
  assert.deepEqual([6, 9].map(cost), [[0, 10, 0, 0], [0, 10, 0, 0]]);
  assert.deepEqual([10, 14].map(cost), [[0, 0, 0, 0], [0, 0, 0, 0]]);
});

// ---------------------------------------------------------------- the guns
test("which guns bear on the enemy", () => {
  const guns = [{ name: "a", facing: "port" }, { name: "b", facing: "starboard" }, { name: "swivel", facing: "any" }];
  assert.deepEqual(S.bears(guns, "port").map((g) => g.name), ["a", "swivel"]);
  assert.deepEqual(["Prow", "aft", "larboard", "right", "turret", "mast"].map(S.facingOf), ["bow", "stern", "port", "starboard", "any", null]);
});

test("a gun short of hands: slow, then wild, then dangerous", () => {
  const g = (need, have) => { const c = S.gunCrew(need, have); return [c.none, c.slow, c.imprecise, c.dangerous]; };
  assert.deepEqual(g(4, 4), [false, false, false, false]);
  assert.deepEqual(g(4, 3), [false, true, false, false]);
  assert.deepEqual(g(4, 2), [false, true, true, false]);
  assert.deepEqual(g(4, 1), [false, true, true, true]);
  assert.deepEqual(g(2, 1), [false, true, false, false]);
  assert.deepEqual(g(3, 0), [true, false, false, false], "nobody at it");
});

test("range counts by the gun's own reach, and what it fires shortens it", () => {
  assert.deepEqual([5, 20, 50, 51, 100, 101, 150, 151].map((y) => S.gunBand(y, 50)), [40, 20, 0, -10, -10, -30, -30, null]);
  assert.equal(S.gunBand(10, 0), null, "a gun with no reach");
  assert.deepEqual(["Mortar", "Swivel Gun", "Ballista", "Cannon (small)", "Organ Gun"].map((g) => S.loadOf(g)), ["bomb", "bullets", "bolt", "ball", "own"]);
  assert.deepEqual([["Cannon (small)", "grapeshot"], ["Swivel Gun", "small shot"], ["Mortar", "incendiary"], ["Swivel Gun", "grapeshot"]].map(([g, w]) => S.loadOf(g, w)), ["grape", "small", "incendiary", "bullets"], "a gun only takes its own shot");
  assert.equal(S.shotOf("custard"), null);
  assert.deepEqual([S.firesShot("Cannon (small)", "bomb"), S.firesShot("Mortar", "bomb")], [false, true]);
});

test("a shot named in more words is the kind those words mean: the rarer word wins", () => {
  // "incendiary bomb" is the mortar's Incendiary, never its Bomb; "a round of grapeshot" sweeps the deck, it is no ball
  for (const [gun, word, want] of [["Mortar", "incendiary bomb", "incendiary"], ["Mortar", "incendiary bombs", "incendiary"], ["Mortar", "fire bomb", "incendiary"],
    ["Mortar", "Bomb", "bomb"], ["Cannon", "a round of grapeshot", "grape"], ["Great Cannon", "grapeshot rounds", "grape"], ["Cannon", "Grapeshot and Powder", "grape"],
    ["Cannon", "round shot", "ball"], ["Cannon", "Ball and Powder", "ball"], ["Swivel Gun", "a round of small shot", "small"], ["Swivel Gun", "Small Shot and Powder", "small"],
    ["Swivel Gun", "Bullets and Powder", "bullets"], ["Ballista", "bolts", "bolt"]]) {
    assert.equal(S.shotOf(word), want, word);
    assert.equal(S.loadOf(gun, word), want, `${gun}: ${word}`);
  }
});

test("the shot brings its own Qualities: a ball bursts and strikes harder, small shot spreads, a bolt impales", () => {
  const lay = (name, o, more = {}) => S.layGuns([{ at: 0, name, range: 50, damage: 14, need: 2, powder: true, ...more }], { yards: 40, ...o }).shots[0];
  assert.deepEqual([lay("Cannon (medium)", {})].map((x) => [x.shot, x.blast, x.impact, x.impale, x.dangerous, x.hits]), [["ball", 2, true, false, true, 1]]);
  const grape = lay("Cannon (medium)", { shot: "grape", yards: 10 });
  assert.deepEqual([grape.damage, grape.hits, grape.impact], [9, 6, false], "one, and the five nearest");
  assert.deepEqual([lay("Cannon (medium)", { shot: "grape", yards: 1 })].map((x) => [x.damage, x.hits]), [[14, 1]], "point blank: all of it in one");
  assert.deepEqual([lay("Cannon (medium)", { shot: "grape", yards: 37 })].map((x) => [x.damage, x.hits]), [[4, 6]], "at the end of its reach it is spent");
  assert.deepEqual([lay("Swivel Gun", {})].map((x) => [x.shot, x.damage, x.hits, x.impale]), [["bullets", 15, 4, true]]);
  assert.deepEqual([lay("Mortar", {}, { damage: 0 })].map((x) => [x.damage, x.blast, x.dangerous]), [[12, 5, true]], "the bomb is dangerous, the mortar is not");
  assert.deepEqual([S.units(37), S.units(40)], [7, 10]);
  assert.deepEqual([S.isCrit(40), S.isCrit(40, true), S.isCrit(44)], [false, true, true]);
});

test("a ballista is Accurate in trained hands; anyone else may shoot it, without its Qualities", () => {
  const g = [{ at: 0, name: "Ballista", range: 100, damage: 12, need: 2, powder: false }];
  assert.deepEqual([S.layGuns(g, { yards: 80 }), S.layGuns(g, { yards: 80, plain: true })].map((l) => [l.best, l.shots[0].impale]), [[10, true], [0, false]]);
  assert.deepEqual(S.gunSkills(g), ["Ranged (Crossbow)"]);
  assert.deepEqual(S.gunSkills([]), ["Ranged (Blackpowder)", "Ranged (Engineering)"]);
  assert.equal(S.gunSkills([...g, { powder: true }]).length, 3);
});

test("a short crew that gives a gun a Flaw it has already shoots worse still", () => {
  const lay = (name) => S.layGuns([{ at: 0, name, range: 150, damage: 16, need: 4, powder: true }], { yards: 100, hands: 1 }).shots[0];
  assert.deepEqual([lay("Cannon (large)").adj, lay("Organ Gun").adj], [-2, -1]);
  assert.deepEqual([lay("Organ Gun").dangerous, S.layGuns([{ at: 0, name: "Organ Gun", range: 150, need: 4 }], { yards: 100 }).shots[0].dangerous], [true, false]);
});

test("a broadside is laid by its best gun; the others lose SL for their own reach and a short crew", () => {
  const guns = [{ at: 0, name: "Cannon (large)", range: 150, damage: 16, need: 4, powder: true }, { at: 1, name: "Cannon (small)", range: 50, damage: 10, need: 2, powder: true }, { at: 2, name: "Swivel Gun", range: 30, damage: 14, need: 1, powder: true }];
  const l = S.layGuns(guns, { yards: 100 });
  assert.deepEqual([l.best, l.far, l.shots.map((x) => [x.gun, x.adj, x.damage])], [0, 1, [[0, 0, 16], [1, -1, 10]]]);
  const short = S.layGuns(guns.slice(0, 2), { yards: 100, hands: 2 });
  assert.deepEqual(short.shots.map((x) => [x.adj, x.crew.slow]), [[-1, true], [-1, false]], "two hands: the large gun is slow and wild, the small one has its two");
  assert.equal(S.layGuns(guns, { yards: 100, hands: 0 }).shots.length, 0);
  assert.deepEqual(S.layGuns(guns.slice(0, 1), { yards: 30, shot: "grapeshot" }).shots.map((x) => [x.shot, x.damage, x.mod]), [["grape", 11, 0]], "a quarter of its reach");
  assert.deepEqual(S.layGuns(guns.slice(1), { yards: 10, shot: "grapeshot" }).shots.map((x) => x.shot), ["grape", "bullets"], "a gun that does not take the named shot fires its own");
});

test("where a hit lands, by how she is rigged", () => {
  const at = (o) => [9, 10, 20, 21, 40, 41, 65, 66, 84, 85, 100].map((d) => S.partOf(d, o)).join(" ");
  assert.equal(at({}), "crew rigging rigging hull hull hull hull fixtures fixtures cargo cargo");
  assert.equal(at({ rigged: false, oared: true }), "crew oars oars hull hull hull hull fixtures fixtures cargo cargo");
  assert.equal(at({ rigged: true, oared: true }), "crew rigging rigging oars oars hull hull fixtures fixtures cargo cargo");
  assert.equal(at({ rigged: false }), "crew hull hull hull hull hull hull fixtures fixtures cargo cargo", "a steamship has neither sails nor oars to hit");
  assert.equal(at({ rigged: false, sealed: true }), "hull hull hull hull hull hull hull fixtures fixtures cargo cargo", "nobody is exposed on a sealed one");
});

test("a gun bursts on a failed even double, a dangerous one on a failed even roll with a 9 in it too", () => {
  const b = (roll, more = {}) => S.bursts({ roll, ok: false, powder: true, ...more });
  assert.deepEqual([88, 100, 77, 90].map((r) => b(r)), [true, true, false, false]);
  assert.deepEqual([90, 96, 97].map((r) => b(r, { dangerous: true })), [true, true, false]);
  assert.equal(b(88, { ok: true }), false);
  assert.equal(b(88, { powder: false }), false, "a ballista never does");
});

test("too much iron on one side slows and unsteadies her, unless ballast answers it", () => {
  const n = (enc, more) => S.gunTrim([{ facing: "port", enc }, { facing: "starboard", enc: 10 }, { facing: "any", enc: 900 }], 100, more).m;
  assert.deepEqual([25, 26, 50, 51].map((e) => n(e)), [0, -1, -1, -2]);
  assert.equal(n(80, { ballast: true }), 0);
  assert.deepEqual(S.gunTrim([{ facing: "port", enc: 60 }], 100), { m: -2, man: -2, handling: -2 });
});

// ---------------------------------------------------------------- Endeavours at sea
test("training the crew: the book's own example, and no further than the teacher", () => {
  const lead = { ok: true, sl: 5 }, skill = { ok: true, sl: 0 };
  assert.deepEqual(S.trainCrew({ lead, skill, own: 9, had: 0, heads: 30 }), { advances: 5, pence: 60 * 12 });
  assert.equal(S.trainCrew({ lead, skill, own: 9, had: 5, heads: 30 }).advances, 9);
  assert.equal(S.trainCrew({ lead, skill, own: 9, had: 9, heads: 30 }), null);
  assert.equal(S.trainCrew({ lead, skill: { ok: false, sl: -1 }, own: 9, heads: 30 }), null);
});

test("a trade on the way: 200 crowns come back as 220", () => {
  assert.equal(Math.round(S.trade(200, 10)), 220);
  assert.equal(S.trade(200, 16), 240);
  assert.equal(S.trade(200, 9), 100);
  assert.equal(S.trade(200, 5), 100);
  assert.equal(S.trade(200, 4), 0);
});

test("ship parts for a repair: two for each five Wounds", () => {
  assert.deepEqual([0, 1, 5, 6, 20].map(S.partsFor), [0, 2, 2, 4, 8]);
});
