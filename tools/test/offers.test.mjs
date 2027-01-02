// Tests for malus-narrator/offers.js (thread "Add ready checks and emotes, fix roll claiming", 2026-11-20; brief
// project-files/briefs/ready-check-bubbles-rolls.md, part C): a test the DM offers is for the PC it names, an
// unnamed one is read from its paragraph, and a roll clears only the roller's own share.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const O = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/offers.js")).href);

const PCS = ["Miri Starling", "Gundrik Gimlisnev", "Lambert Georgroch"];
const MIRI = "Miri Starling", GUNDRIK = "Gundrik Gimlisnev", LAMBERT = "Lambert Georgroch";

// the same reading of "> Test" lines as panel.js parseTests, enough of it for who gets the button
function offers(text, pcs = PCS) {
  const lines = text.split("\n"), out = [];
  for (const [i, line] of lines.entries()) {
    const m = line.trim().match(/^>\s*\**\s*Test(?:\s+for\s+([^:*]+?))?\s*\**\s*:\s*\**\s*(.+)$/i);
    if (!m) continue;
    const name = m[2].replace(/\*+/g, "").split(/\s*[,;]\s*(?![^()]*\))/)[0].trim();
    out.push(O.claim({ who: m[1]?.trim() ?? "", name }, O.paragraphOf(lines, i), pcs));
  }
  return out;
}
const who = (list) => PCS.filter((p) => list.some((t) => O.offerFor(t, p))).map((p) => p.split(" ")[0]);

test("a named test reaches only that PC", () => {
  const t = offers("Miri, the alley is dark.\n> Test for Miri: Perception, Hard (-20)");
  assert.deepEqual(who(t), ["Miri"]);
});

test("a full name and a sandbox copy both count as the PC", () => {
  const t = offers("> Test for Miri Starling: Cool, Challenging");
  assert.ok(O.offerFor(t[0], "Miri (Tutorial)"));
  assert.ok(O.offerFor(t[0], MIRI));
  assert.ok(!O.offerFor(t[0], "Lambert (Tutorial)"));
});

test("two names reach both and nobody else", () => {
  for (const line of ["> Test for Miri and Lambert: Perception, Average", "> Test for Miri, Lambert: Perception, Average",
    "> Test for Miri & Lambert: Perception, Average"])
    assert.deepEqual(who(offers(line)), ["Miri", "Lambert"], line);
});

test("a test for everyone reaches every PC", () => {
  for (const w of ["everyone", "all", "each", "the party", "Everybody", "all of you"])
    assert.deepEqual(who(offers(`> Test for ${w}: Cool, Challenging`)), ["Miri", "Gundrik", "Lambert"], w);
});

test("an unnamed test goes to the one PC its paragraph names", () => {
  const t = offers("Gundrik, the fence's eyes slide to your purse. Make a Challenging Intuition test.\n> Test: Intuition, Challenging");
  assert.deepEqual(who(t), ["Gundrik"]);
  assert.ok(t[0].guessed);
});

test("an unnamed test standing on its own line after the paragraph reads that paragraph", () => {
  const t = offers("The rope creaks. Lambert, you're the one closest to the edge.\n\n> Test: Athletics, Average (+20)");
  assert.deepEqual(who(t), ["Lambert"]);
});

test("an unnamed test stays open to all on a group word, two names or none", () => {
  for (const para of ["Everyone hears the bell. Make a Perception test.", "Miri and Gundrik both hear it.",
    "A bell rings somewhere below.", "All of you feel the cold. Lambert shivers first."])
    assert.deepEqual(who(offers(`${para}\n> Test: Perception, Average`)), ["Miri", "Gundrik", "Lambert"], para);
});

test("a name in another paragraph or an earlier rules line does not count", () => {
  const t = offers("Miri slips away to the stables.\n\nThe door bangs open. Make a Cool test.\n> Test: Cool, Challenging");
  assert.deepEqual(who(t), ["Miri", "Gundrik", "Lambert"]);
});

test("a PC's name inside a longer word does not count", () => {
  const t = offers("Lamberta the cook glares. Make a Cool test.\n> Test: Cool, Challenging", ["Lambert Georgroch", "Miri Starling"]);
  assert.ok(t[0].everyone);
});

test("a roll by another PC leaves your offer of the same test", () => {
  let t = offers("> Test for Miri: Perception, Hard");
  t = O.markRolled(t, "Lambert rolled Perception: 23 against 40, +1 SL, Success.");
  assert.deepEqual(who(t), ["Miri"]);
  t = O.markRolled(t, "Miri rolled Perception: 50 against 40, -1 SL, Failure.");
  assert.equal(t.length, 0);
});

test("on a shared test each PC's roll clears only their own button", () => {
  let t = offers("> Test for everyone: Cool, Challenging");
  t = O.markRolled(t, "Gundrik rolled Cool: 12 against 45, +3 SL, Success.");
  assert.deepEqual(who(t), ["Miri", "Lambert"]);
  let two = offers("> Test for Miri and Lambert: Perception, Average");
  two = O.markRolled(two, "Miri rolled Perception: 12 against 45, +3 SL, Success.");
  assert.deepEqual(who(two), ["Lambert"]);
  two = O.markRolled(two, "Lambert rolled Perception: 99 against 45, -5 SL, Failure.");
  assert.equal(two.length, 0);
});

test("a roll of a different test clears nothing", () => {
  let t = offers("> Test for Miri: Perception, Hard");
  t = O.markRolled(t, "Miri rolled Athletics: 23 against 40, +1 SL, Success.");
  assert.deepEqual(who(t), ["Miri"]);
});

test("a roll entry that is not a roll changes nothing", () => {
  const t = offers("> Test for Miri: Perception, Hard");
  assert.equal(O.markRolled(t, "Combat started").length, 1);
});

test("an offer with no claim yet still reads its for part", () => {
  assert.ok(O.offerFor({ who: "Miri", name: "Cool" }, MIRI));
  assert.ok(!O.offerFor({ who: "Miri", name: "Cool" }, GUNDRIK));
  assert.ok(O.offerFor({ who: "", name: "Cool" }, LAMBERT));
});

test("namesIn splits the for part", () => {
  assert.deepEqual(O.namesIn("Miri or Gundrik"), { everyone: false, names: ["miri", "gundrik"] });
  assert.deepEqual(O.namesIn(""), { everyone: false, names: [] });
  assert.equal(O.namesIn("each of you").everyone, true);
});

test("no PC played here gets nothing", () => {
  assert.ok(!O.offerFor(offers("> Test: Cool, Challenging")[0], undefined));
});

// ---------- the roll desk's fields (issue #54) ----------
test("a roll's fields: what the dice gave and the offer it answers (issue #54)", () => {
  const t = offers("> Test for Miri and Lambert: Perception, Hard (-20)");
  t[0].line = "> Test for Miri and Lambert: Perception, Hard (-20)";
  const text = "Miri rolled Perception Test: 23 against 30, +1 SL, Success.";
  const offer = O.offerOf(t, text);
  assert.equal(offer, t[0]);
  const f = O.rollFields({ actor: MIRI, skill: "Perception", result: { roll: 23, target: 30, SL: "+1", outcome: "success" }, offer });
  assert.deepEqual(f, { src: "test", actor: MIRI, skill: "Perception", sl: 1, success: true, critical: false, fumble: false,
    reroll: false, roll: 23, target: 30,
    offer: { asked: true, line: "> Test for Miri and Lambert: Perception, Hard (-20)", names: ["miri", "lambert"], everyone: false,
      left: ["lambert"] } });
  const fail = O.rollFields({ actor: LAMBERT, skill: "Perception", result: { roll: 88, target: 30, SL: "-6", outcome: "failure",
    fumble: "Fumble" }, offer: null });
  assert.equal(fail.success, false);
  assert.equal(fail.sl, -6);
  assert.equal(fail.fumble, true);
  assert.deepEqual(fail.offer, { asked: false });
});

test("a double outside an attack counts when the world has Core p. 152's optional rule on (Dustin, 2026-11-28)", () => {
  assert.equal(O.doubleOf({ roll: 33, target: 45 }), "critical");
  assert.equal(O.doubleOf({ roll: 55, target: 45 }), "fumble");
  assert.equal(O.doubleOf({ roll: 99, target: 120 }), "fumble");        // 99 and 100 always fumble, as the system has it
  assert.equal(O.doubleOf({ roll: 100, target: 120 }), "fumble");
  assert.equal(O.doubleOf({ roll: 34, target: 45 }), "");
  assert.equal(O.doubleOf({ roll: 33, target: 45, hitloc: { description: "Body" } }), "");   // an attack: the system's flags
  assert.equal(O.doubleOf({}), "");
  const on = O.rollFields({ actor: MIRI, skill: "Perception", result: { roll: 33, target: 45, SL: "+1", outcome: "success",
    description: "Astounding Success" }, offer: null, allTests: true });
  assert.equal(on.critical, true);
  assert.equal(on.fumble, false);
  const off = O.rollFields({ actor: MIRI, skill: "Perception", result: { roll: 33, target: 45, SL: "+1", outcome: "success" }, offer: null });
  assert.equal(off.critical, false);
  const fum = O.rollFields({ actor: MIRI, skill: "Perception", result: { roll: 77, target: 45, SL: "-3", outcome: "failure" }, offer: null, allTests: true });
  assert.equal(fum.fumble, true);
  const atk = O.rollFields({ actor: MIRI, skill: "Melee (Basic)", result: { roll: 44, target: 45, SL: "+0", outcome: "success",
    critical: "Critical", hitloc: { description: "Head" } }, offer: null, allTests: true });
  assert.equal(atk.critical, true);
});

test("no offer for a roll the PC was not asked for, has already made, or of an attack", () => {
  const t = offers("> Test for Lambert: Perception\n> Test for Miri: Attack on Bandit 2");
  t[1].on = "Bandit 2";
  assert.equal(O.offerOf(t, "Miri rolled Perception: 23 against 30, +1 SL, Success."), null);
  assert.equal(O.offerOf(t, "Miri rolled Attack: 23 against 30, +1 SL, Success."), null);
  O.markRolled(t, "Lambert rolled Perception: 23 against 30, +1 SL, Success.");
  assert.equal(O.offerOf(t, "Lambert rolled Perception: 41 against 30, -1 SL, Failure."), null);   // a reroll: the bridge knows it
  const all = offers("Everyone listens.\n> Test for everyone: Perception");
  assert.deepEqual(O.leftOf(all[0], MIRI), []);                                                     // the bridge knows who is here
});

test("a reply that reads a roll at the DM's difficulty asks for no new one (dm-kit/CLAUDE.md, 2026-12-02)", () => {
  const reading = "Fresh ruts in soft mud make tracking this Average, so Brida's Track roll counts at that.\n\n" +
    "> Read at Average (+20): 47 against 62, +2 SL, Success.\n\nThe ruts swing east.";
  assert.equal(O.READ_AT.test(reading), true);
  assert.equal(O.READ_AT.test("> **Read at Hard (-20):** 35 against 21, -1 SL, Failure."), true);
  assert.equal(O.READ_AT.test("  >Read at Challenging: 23 against 45, +2 SL, Success."), true);
  assert.equal(O.READ_AT.test("Make an Average Track test.\n> Test for Brida: Track, Average (+20)"), false);
  assert.equal(O.READ_AT.test("She read at the window: an Average Perception test."), false);   // not a line of its own
});

// ---------- a called test stays open (#116, brief project-files/briefs/practice-slips-dec18.md, A) ----------
// 2026-12-18: the DM called Lambert's Haggle, answered Miri first, and that reply took Lambert's button away; his roll
// then matched no line, so code never rolled the other side of the Opposed Test.
const T0 = 1797651406000;   // 22:36:46 that night, in ms
const at = (list, ms) => list.map((t) => Object.assign(t, { seen: ms }));

test("a reply that calls no test for my PC leaves my open test standing (#116)", () => {
  const haggle = at(offers("> Test for Lambert: Haggle, Challenging, against Wilma Rook's Haggle"), T0);
  haggle[0].at = 1797651406.6;
  const kept = O.keepOpen(haggle, [], { me: "Lambert (Tutorial)", now: T0 + 11000 });
  assert.equal(kept.length, 1);
  assert.equal(kept[0].name, "Haggle");
  assert.equal(kept[0].at, 1797651406.6);                     // the Opposed Test's key stays the same
  assert.equal(O.offerOf(kept, "Lambert rolled Haggle Test: 74 against 32, -4 SL, Impressive Failure."), kept[0]);
});

test("a reply with a test for another PC keeps mine and adds theirs (#116)", () => {
  const mine = at(offers("> Test for Lambert: Haggle, Challenging"), T0);
  const theirs = at(offers("> Test for Miri: Athletics, Challenging"), T0 + 60000);
  const kept = O.keepOpen(mine, theirs, { me: LAMBERT, now: T0 + 60000 });
  assert.deepEqual(kept.map((t) => t.name), ["Haggle", "Athletics"]);
  assert.deepEqual(who(kept), ["Miri", "Lambert"]);
});

test("a newer test for my PC replaces my open one (#116)", () => {
  const old = at(offers("> Test for Lambert: Haggle, Challenging"), T0);
  const fresh = at(offers("> Test for Lambert: Charm, Average"), T0 + 30000);
  assert.deepEqual(O.keepOpen(old, fresh, { me: LAMBERT, now: T0 + 30000 }).map((t) => t.name), ["Charm"]);
  const all = at(offers("Everyone listens.\n> Test for everyone: Perception"), T0 + 30000);
  assert.deepEqual(O.keepOpen(old, all, { me: LAMBERT, now: T0 + 30000 }).map((t) => t.name), ["Perception"]);
});

test("a test I already rolled, one for another PC, an attack, or one 30 minutes old is not carried (#116)", () => {
  const rolled = O.markRolled(at(offers("> Test for Lambert and Miri: Perception"), T0), "Lambert rolled Perception: 23 against 40, +1 SL, Success.");
  assert.deepEqual(O.keepOpen(rolled, [], { me: LAMBERT, now: T0 + 1000 }), []);
  assert.equal(O.keepOpen(rolled, [], { me: MIRI, now: T0 + 1000 }).length, 1);          // Miri's share still waits
  assert.deepEqual(O.keepOpen(at(offers("> Test for Miri: Cool"), T0), [], { me: LAMBERT, now: T0 + 1000 }), []);
  const attack = at(offers("> Test for Lambert: Attack on Bandit 2, Challenging"), T0);
  attack[0].on = "Bandit 2";
  assert.deepEqual(O.keepOpen(attack, [], { me: LAMBERT, now: T0 + 1000 }), []);       // an attack belongs to its turn
  const old = at(offers("> Test for Lambert: Haggle"), T0);
  assert.equal(O.keepOpen(old, [], { me: LAMBERT, now: T0 + O.KEEP_MS }).length, 1);
  assert.deepEqual(O.keepOpen(old, [], { me: LAMBERT, now: T0 + O.KEEP_MS + 1 }), []);
  assert.deepEqual(O.keepOpen(old, [], { me: undefined, now: T0 + 1000 }), []);          // no PC played in this window
  assert.equal(O.keepOpen(old, [], { me: LAMBERT, now: T0 + 1000 })[0].carried, true);
});

test("a follow-on part of a reply adds its tests; one that calls a test for my PC ends my carried one (#116)", () => {
  const haggle = at(offers("> Test for Lambert: Haggle, Challenging"), T0);
  const carried = O.keepOpen(haggle, [], { me: LAMBERT, now: T0 + 5000 });            // a reply to Miri: still open
  const early = at(offers("> Test for Miri: Athletics"), T0 + 5000);
  const withEarly = O.keepOpen(carried, early, { me: LAMBERT, now: T0 + 5000 });
  const miri = at(offers("> Test for Miri: Cool"), T0 + 6000);
  assert.deepEqual(O.keepOpen(withEarly, miri, { me: LAMBERT, now: T0 + 6000, follows: true }).map((t) => t.name),
    ["Haggle", "Athletics", "Cool"]);                                                 // a follow-on adds, as before
  const mine = at(offers("> Test for Lambert: Charm"), T0 + 6000);
  assert.deepEqual(O.keepOpen(withEarly, mine, { me: LAMBERT, now: T0 + 6000, follows: true }).map((t) => t.name),
    ["Athletics", "Charm"]);                                                          // the reply's own early test stays
});

test("a carried test ends 30 minutes after its reply, with no new reply to end it (#116)", () => {
  const carried = O.keepOpen(at(offers("> Test for Lambert: Haggle"), T0), [], { me: LAMBERT, now: T0 + 1000 });
  const fresh = at(offers("> Test for Miri: Cool"), T0 + 1000);
  const list = [...carried, ...fresh];
  assert.deepEqual(O.dropStale(list, T0 + O.KEEP_MS).map((t) => t.name), ["Haggle", "Cool"]);
  assert.deepEqual(O.dropStale(list, T0 + O.KEEP_MS + 1).map((t) => t.name), ["Cool"]);   // only a carried one goes
});

// Fourth campaign rehearsal, 2026-12-27: a rule told about the foes gave every player a gold button.
test("a button is read only from a sentence that asks for the test", () => {
  const pcs = ["Ysolde Brandt", "Marten"];
  for (const s of ["The wolves flee on a failed Challenging Willpower test once both riders are down.", "If it fails a Hard Cool test it runs.",
    "After a passed Average Climb test the thief is over the wall.",
    "The wolves must make a Challenging Willpower test or flee.", "The troll rolls a Hard Cool test."]) assert.equal(O.asksTest(s, pcs), false, s);
  for (const s of ["Make a Challenging (+0) Climb test.", "That is an Average Perception test.", "Ysolde must pass a Hard Cool test or drop the rope.",
    "Roll a Hard Climb test: on a failed test you slip.", "You need a Hard Cool test; on a failed one you run.", "Perception, Average (+20).",
    "Everyone must pass a Hard Cool test.", "Marten and Ysolde must each pass a Hard Cool test.", "Marten, pass a Hard Cool test or drop the rope.",
    "Climbing it takes a Hard Climb test."]) assert.equal(O.asksTest(s, pcs), true, s);
});

// ---------- a test that waits already, and a player's name (fifth practice night, 2027-01-02, #231) ----------
const PLAYERS = { Ansel: "Lambert", Bo: "Gundrik", Cleo: "Miri" };
const BREAK = "Ansel, a Difficult (-10) Endurance Test is open in your window. Ansel, roll the Endurance Test.";

test("a player's name stands for their character: the button is in nobody else's window", () => {
  const t = O.claim({ who: "", name: "Endurance" }, BREAK, PCS, PLAYERS);
  assert.deepEqual(who([t]), ["Lambert"]);
  assert.deepEqual(who([O.claim({ who: "Bo", name: "Cool" }, "", PCS, PLAYERS)]), ["Gundrik"]);          // "> Test for Bo: Cool"
  assert.deepEqual(who([O.claim({ who: "Ansel and Cleo", name: "Cool" }, "", PCS, PLAYERS)]), ["Miri", "Lambert"]);
  assert.deepEqual(who([O.claim({ who: "", name: "Cool" }, "Ansel, what does Lambert do?", PCS, PLAYERS)]), ["Lambert"]);   // both names, one PC
  assert.equal(O.asPCs("Bob and the anselm stay. Bo's hand, Ansel.", PLAYERS), "Bob and the anselm stay. Gundrik's hand, Lambert.");
  assert.equal(O.asPCs("Lambert waits.", { Lambert: "Miri" }, PCS), "Lambert waits.");                   // a player called as a character is
  assert.equal(O.asPCs("Ansel waits.", undefined), "Ansel waits.");
});

const WINDOW = { test: "Endurance", difficulty: "difficult", title: "Endurance Test - Clean Break" };
test("words about a test that waits already lead to it, and make no roll of their own", () => {
  const prose = { name: "Endurance", difficulty: "difficult", read: true };
  assert.equal(O.waitsFor(prose, [WINDOW]), WINDOW);
  assert.equal(O.waitsFor({ ...prose, difficulty: "challenging" }, [WINDOW]), WINDOW);                   // misread from the words: still that one
  assert.equal(O.waitsFor({ ...prose, name: "Cool" }, [WINDOW]), null);
  const line = { name: "Endurance", difficulty: "difficult", modifier: 0, line: "> Test for Lambert: Endurance, Difficult" };
  assert.equal(O.waitsFor(line, [WINDOW]), WINDOW);
  assert.equal(O.waitsFor({ ...line, difficulty: "hard" }, [WINDOW]), null);                             // another test by the same skill
  for (const more of [{ on: "Orc 1" }, { against: { who: "Orc 1" } }, { extended: 5 }, { heal: { on: "Miri" } }, { modifier: 10 }])
    assert.equal(O.waitsFor({ ...line, ...more }, [WINDOW]), null, JSON.stringify(more));
  assert.equal(O.waitsFor({ name: "Stealth", read: true }, [{ test: "Stealth (Rural)", difficulty: "hard" }])?.test, "Stealth (Rural)");
  assert.equal(O.waitsFor(prose, []), null);
});

test("words that come after the rule's own test was rolled make no button either", () => {
  const rolls = O.ruleRoll([], "Lambert rolled Endurance Test - Clean Break: 75 against 25, -5 SL, Impressive Failure.", T0);
  const prose = { name: "Endurance", difficulty: "difficult", read: true, seen: T0 + 3000 };
  assert.equal(O.rolledAlready(prose, rolls, LAMBERT), true);
  assert.equal(O.rolledAlready(prose, rolls, GUNDRIK), false);
  assert.equal(O.rolledAlready({ ...prose, seen: T0 + 60000 }, rolls, LAMBERT), false);                  // a new matter by then
  assert.equal(O.rolledAlready({ ...prose, read: false }, rolls, LAMBERT), false);                       // the DM's own "> Test:" line counts
  assert.equal(O.rolledAlready({ ...prose, name: "Cool" }, rolls, LAMBERT), false);
  assert.deepEqual(O.ruleRoll([], "Lambert rolled Endurance Test: 70 against 35, -4 SL.", T0), []);      // a plain test, by no rule
});

test("a rule's own test rolled takes the DM's words about it along: no button comes back after the roll", () => {
  const offer = (who, name, more = {}) => ({ names: [who], name, difficulty: "difficult", read: true, done: [], ...more });
  const mine = offer(LAMBERT, "Endurance"), cool = offer(LAMBERT, "Cool"), other = offer(GUNDRIK, "Endurance");
  const both = { ...offer(LAMBERT, "Endurance"), names: [LAMBERT, GUNDRIK] };
  const r = O.ruleRolled([mine, cool, other, both], [], { who: LAMBERT, rolled: { test: "Endurance", difficulty: "difficult" }, at: T0 });
  assert.deepEqual(r.offers, [cool, other, both]);                                                       // Gundrik still has his of the shared one
  assert.deepEqual(both.done, ["lambert"]);
  assert.equal(O.rolledAlready({ name: "Endurance", read: true, seen: T0 + 3000 }, r.rolls, LAMBERT), true);   // words told while the dice fell
  const extra = offer(LAMBERT, "Endurance", { read: false, line: "> Test for Lambert: Endurance, Hard", difficulty: "hard", modifier: 0 });
  assert.deepEqual(O.ruleRolled([extra], [], { who: LAMBERT, rolled: { test: "Endurance", difficulty: "difficult" }, at: T0 }).offers, [extra]);   // the DM's other test stays
});

// 2027-01-02 08:04:06 (#235): "> Roll for Lambert: 1d3, which ally the misfire catches", and the DM's next lines came a second later
test("keepRolls: a die the DM gave me stands until it is rolled, another comes for me, or half an hour is gone", () => {
  const roll = (who, seen, label = "x") => ({ who, formula: "1d3", label, seen });
  const mine = [roll("Lambert", 1000), roll("Gundrik", 1000)], o = { me: "Lambert (Tutorial)", now: 2000 };
  assert.deepEqual(O.keepRolls(mine, [], o), [mine[0]]);
  const other = roll("Gundrik", 2000), again = roll("Lambert", 2000, "the road's luck");
  assert.deepEqual(O.keepRolls(mine, [other], o), [mine[0], other]);
  assert.deepEqual(O.keepRolls(mine, [again], o), [again]);
  assert.deepEqual(O.keepRolls(mine, [again], { ...o, follows: true }), [...mine, again], "the rest of the same reply adds to it");
  assert.deepEqual(O.keepRolls(mine, [], { ...o, now: 1001 + O.KEEP_MS }), []);
  assert.deepEqual(O.keepRolls(mine, [], { me: null, now: 2000 }), []);
});
