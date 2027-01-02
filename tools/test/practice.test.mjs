// Tests for practice nights' pure half (practice-engine.js) and practice seats in party.js (practice players,
// issue #100 Build 1). The night's brain and the scenario lint are tested in dm-kit/panel/test_practice.py.
// Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
globalThis.Hooks = { on() {}, once() {} };
const E = await import(pathToFileURL(path.join(MOD, "practice-engine.js")).href);
const P = await import(pathToFileURL(path.join(MOD, "party.js")).href);

test("plain and seenLine: one line of what the window shows", () => {
  assert.equal(E.plain("<p>Hello&nbsp;<b>there</b></p><p>you</p>"), "Hello there you");
  assert.equal(E.seenLine({ speaker: "DM", content: "<p>Roll Dodge</p>" }), "DM: Roll Dodge");
  assert.equal(E.seenLine({ speaker: "DM", content: "x", whisper: true }), "(private to you) DM: x");
  assert.equal(E.seenLine({ speaker: "Bo", content: "x", mine: true }), "(you) Bo: x");
  assert.equal(E.seenLine({ speaker: "DM", content: "" }), null);
});

test("chatLine types each text action as a player would", () => {
  assert.equal(E.chatLine({ say: "We charge!" }), "We charge!");
  assert.equal(E.chatLine({ me: "ducks" }), "/me ducks");
  assert.equal(E.chatLine({ ooc: "brb" }), "(brb)");
  assert.equal(E.chatLine({ whisper: "I pocket it" }), "/w gm I pocket it");
  assert.equal(E.chatLine({ rules: "can I dodge?" }), "/rules can I dodge?");
  assert.equal(E.chatLine({ roll: "Dodge" }), null);
});

test("moveBy and besideOf", () => {
  assert.deepEqual(E.moveBy(100, 100, 4, "east", 100, 2), { x: 300, y: 100 });
  assert.deepEqual(E.moveBy(100, 100, 2, "north", 100, 2), { x: 100, y: 0 });
  assert.equal(E.moveBy(0, 0, 2, "up", 100, 2), null);
  assert.deepEqual(E.besideOf(0, 0, 500, 500, 100), { x: 400, y: 400 });
  assert.deepEqual(E.besideOf(500, 500, 500, 500, 100), { x: 600, y: 500 });
});

test("#116: moveResult reads where a stand-in's token stopped against where it was sent", () => {
  const was = { x: 100, y: 100 }, dest = { x: 100, y: 400 };   // 6 yards south on a 100 px, 2 yd grid
  assert.equal(E.moveResult(was, { x: 100, y: 400 }, dest, 100, 2), "moved");
  assert.equal(E.moveResult(was, { x: 100, y: 100 }, dest, 100, 2), null);   // did not move: the caller says why
  assert.equal(E.moveResult(was, { x: 100, y: 300 }, dest, 100, 2), "moved 4 of 6 yards, then stopped");
  assert.equal(E.moveResult(was, was, was, 100, 2), "moved");               // sent nowhere, stands
});

test("pickButton, fightButton and pickName", () => {
  const ls = ["Roll Dodge", "Roll Melee (Basic)", "Defend with Dodge", "Hit him, take it now", "Deflect it with your shield"];
  assert.equal(E.pickButton(ls, ""), 0);
  assert.equal(E.pickButton(ls, "melee"), 1);
  assert.equal(E.pickButton(ls, "Athletics"), -1);
  assert.equal(E.fightButton(ls, { defend: "Dodge" }), 2);
  assert.equal(E.fightButton(ls, { hit: "take" }), 3);
  assert.equal(E.fightButton(ls, { hit: "deflect" }), 4);
  assert.equal(E.fightButton(ls, { hit: "other" }), -1);
  // the night 2026-12-29_2257: two weapons in hand, and the stand-in named the skill it was told to name (#138)
  const armed = ["Defend with Dodge (30)", "Defend with Dagger (42)", "Defend with Hand Weapon (52)", "Don't defend"];
  for (const defend of ["Melee (Basic)", "melee", "Parry", "Defend with Melee (Basic)", "parry with my best"]) assert.equal(E.fightButton(armed, { defend }), 2, defend);
  assert.equal(E.fightButton(armed, { defend: "Dagger" }), 1);
  assert.equal(E.fightButton(["Defend with Dodge (30)", "Don't defend"], { defend: "Melee (Basic)" }), -1, "no weapon in hand: it is told its buttons");
  assert.equal(E.fightButton(["Roll Melee (Basic)", "Defend with Fist (30)"], { defend: "Melee (Basic)" }), 1, "a defence, never the test's button");
  assert.equal(E.pickName(["Goblin Archer", "Snotling"], "the snotling"), 1);
  assert.equal(E.pickName(["Goblin Archer", "Snotling"], "archer"), 0);
  assert.equal(E.pickName(["Goblin Archer"], ""), -1);
  assert.ok(E.SPEND.reroll.test("Fortune: Reroll") && E.SPEND.sl.test("Fortune: +1 SL"));
});

test("#110 follow-up: sheetAttack reads a stand-in's attack from the sheet as a weapon and a foe, on its own turn only", () => {
  const ws = [{ name: "Dagger", ranged: false }, { name: "Hand Weapon", ranged: false }, { name: "Shortbow", ranged: true }];
  const mine = { ownTurn: true, defending: false };
  // night 2026-12-15_2354's words: the weapon named, the foe after "on"
  assert.deepEqual(E.sheetAttack("Melee (Basic) attack on Goblin 1 with Hand Weapon", ws, mine), { i: 1, on: "Goblin 1" });
  assert.deepEqual(E.sheetAttack("attack the goblin archer", ws, mine), { i: 0, on: "goblin archer" });   // the first melee weapon
  assert.deepEqual(E.sheetAttack("shoot at Goblin 2", ws, mine), { i: 2, on: "Goblin 2" });   // a shot: the first ranged one
  assert.deepEqual(E.sheetAttack("Ranged (Bow)", ws, mine), { i: 2, on: "" });
  // the Skill named as if it were the weapon, and nothing in hand (practice night, 2027-01-01, #223)
  assert.deepEqual(E.sheetAttack("attack with Melee (Basic) at Goblin", [], { ...mine, unarmed: true }), { i: -1, on: "Goblin" });
  assert.equal(E.sheetAttack("attack with Pistol at Goblin", [], { ...mine, unarmed: true }), null);
  assert.match(E.noSuchWeapon("attack with Pistol at Goblin", [{ name: "Dagger" }]), /^you hold nothing for "attack with Pistol at Goblin" \(in hand: Dagger\)\. Bare hands always work: roll "Unarmed at <foe>"$/);
  assert.equal(E.noSuchWeapon("Percepton", []), null);
  assert.deepEqual(E.sheetAttack("shoot the troll", ws, mine), { i: 2, on: "troll" });
  assert.deepEqual(E.sheetAttack("Melee (Basic)", ws, mine), { i: 0, on: "" });
  assert.deepEqual(E.sheetAttack("Shortbow at the bandit", ws, mine), { i: 2, on: "bandit" });
  assert.deepEqual(E.sheetAttack("swing at Goblin 1 with my dagger", ws, mine), { i: 0, on: "Goblin 1" });
  // a kind the words ask for that no weapon in hand is: the skill (null); a shield is picked last
  assert.equal(E.sheetAttack("shoot the troll", ws.slice(0, 2), mine), null);
  assert.equal(E.sheetAttack("swing at the troll", ws.slice(2), mine), null);
  assert.deepEqual(E.sheetAttack("attack the troll", ws.slice(2), mine), { i: 0, on: "troll" });   // "attack" takes any kind
  const shielded = [{ name: "Shield", ranged: false, shield: true }, { name: "Hand Weapon", ranged: false }];
  assert.deepEqual(E.sheetAttack("attack Goblin 1", shielded, mine), { i: 1, on: "Goblin 1" });
  assert.deepEqual(E.sheetAttack("Melee (Basic)", shielded.slice(0, 1), mine), { i: 0, on: "" });   // only a shield: the shield
  assert.deepEqual(E.sheetAttack("bash Goblin 1 with the Shield", shielded, mine), { i: 0, on: "Goblin 1" });   // named: that one
  // bare hands (i -1: the system's Unarmed item), night 2354's Lambert, who has no weapon: Brawling asked for, or a melee
  // attack with no melee weapon in hand; a knuckleduster in hand is the Brawling weapon; a shot is never fists
  const bare = { ...mine, unarmed: true };
  assert.deepEqual(E.sheetAttack("Melee (Brawling)", [], bare), { i: -1, on: "" });
  assert.deepEqual(E.sheetAttack("Melee (Basic)", [], bare), { i: -1, on: "" });
  assert.deepEqual(E.sheetAttack("attack Goblin 1", [], bare), { i: -1, on: "Goblin 1" });
  assert.deepEqual(E.sheetAttack("Melee (Brawling) attack on Goblin 1", ws, bare), { i: -1, on: "Goblin 1" });   // not the dagger
  assert.deepEqual(E.sheetAttack("punch the goblin archer", ws, bare), { i: -1, on: "goblin archer" });
  assert.deepEqual(E.sheetAttack("swing at the troll", ws.slice(2), bare), { i: -1, on: "troll" });   // only a bow in hand
  assert.deepEqual(E.sheetAttack("Melee (Brawling)", [...ws, { name: "Knuckledusters", ranged: false, brawling: true }], bare), { i: 3, on: "" });
  assert.equal(E.sheetAttack("Ranged (Bow)", [], bare), null);
  assert.equal(E.sheetAttack("Melee (Brawling)", ws, mine), null);   // no Unarmed item to roll: the skill as ever
  assert.equal(E.sheetAttack("Perception", [], bare), null);
  // the code review's three: a grapple is its player's call; a weapon named that is not in hand is never fists; the
  // foe's own words say nothing of the weapon
  assert.equal(E.sheetAttack("Melee (Brawling) to grapple Goblin 1", [], bare), null);
  assert.equal(E.sheetAttack("wrestle Goblin 1 down, Melee (Brawling)", ws, bare), null);
  assert.equal(E.sheetAttack("attack on Goblin 1 with Shortbow", [], bare), null);
  assert.equal(E.sheetAttack("attack on Goblin 1 with Longbow", ws.slice(0, 2), bare), null);   // no fists, no dagger
  assert.equal(E.sheetAttack("Melee (Basic) attack on Goblin 1 with Hand Weapon", [], bare), null);
  assert.deepEqual(E.sheetAttack("attack Goblin 1 with my bare hands", [], bare), { i: -1, on: "Goblin 1" });
  assert.deepEqual(E.sheetAttack("attack the unarmed guard", ws, bare), { i: 0, on: "unarmed guard" });
  assert.deepEqual(E.sheetAttack("shoot the unarmed cultist", ws, bare), { i: 2, on: "unarmed cultist" });
  assert.deepEqual(E.sheetAttack("attack the Dagger thug with Hand Weapon", ws, bare), { i: 1, on: "Dagger thug" });
  assert.deepEqual(E.sheetAttack("attack roll, Melee (Brawling)", ws, bare), { i: -1, on: "" });
  // not an attack, not its turn, a defence waiting, or no weapon: the skill as ever (null)
  assert.equal(E.sheetAttack("Perception", ws, mine), null);
  assert.equal(E.sheetAttack("Melee (Basic) attack on Goblin 1", ws, { ownTurn: false, defending: false }), null);
  assert.equal(E.sheetAttack("Melee (Basic)", ws, { ownTurn: true, defending: true }), null);
  assert.equal(E.sheetAttack("attack Goblin 1", [], mine), null);
  assert.equal(E.sheetAttack("", ws, mine), null);
});

const coll = (list) => Object.assign(list, { get: (id) => list.find((x) => x.id === id) });
function actor(id, name, flags = {}, owners = []) {
  return { id, name, type: "character", flags: { world: flags }, getFlag: (s, k) => flags[k],
    testUserPermission: (u) => owners.includes(u.id) };
}
function world() {
  const real = actor("real", "Miri Starling", {}, ["s"]);
  const copy = actor("copy", "Miri (Tutorial)", { tutorialCopy: true, tutorialOf: "real", sandbox: true }, ["s", "bo"]);
  const gm = { id: "gm", name: "Gamemaster", isGM: true, active: true };
  const sable = { id: "s", name: "Sable", isGM: false, active: false, character: real };
  const bo = { id: "bo", name: "Bo", isGM: false, active: true, character: copy, getFlag: (s, k) => (k === "practice" ? true : undefined) };
  const odd = { id: "x", name: "Ed", isGM: false, active: true, character: copy, getFlag: () => undefined };
  globalThis.game = { user: gm, users: coll([gm, sable, bo, odd]), actors: coll([real, copy]), settings: { get: () => "" } };
  return { real, copy, gm, sable, bo, odd };
}

test("a seated practice login plays the PC its copy stands for; any other login with a copy does not", () => {
  const w = world();
  assert.equal(P.isPracticeUser(w.bo), true);
  assert.equal(P.practiceSeatOf(w.bo).id, "real");
  assert.equal(P.pcOf(w.bo).id, "real");
  assert.equal(P.practiceSeatOf(w.odd), null);
  assert.equal(P.pcOf(w.odd), null, "a plain login whose character is a copy owns no PC");
  assert.equal(P.pcOf(w.sable).id, "real", "the real player keeps their PC");
});

test("resolve sends a PC's name to its seated practice login, and to the player once the seat is given back", () => {
  const w = world();
  const r = P.resolve("Miri");
  assert.equal(r.user.id, "bo");
  assert.equal(r.label, "Bo (Miri)");
  w.bo.character = null;
  assert.equal(P.resolve("Miri").user.id, "s");
  w.bo.character = w.copy; w.bo.active = false;
  assert.equal(P.resolve("Miri").user.id, "s", "an inactive practice login is no seat");
});

import fs from "node:fs";
const PR = path.join(ROOT, "dm-kit/practice");
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));

test("every test card line has a practice scenario or a notPracticed entry with its reason", () => {
  const card = read(path.join(ROOT, "dm-kit/sandbox/test-card.json"));
  const notp = read(path.join(PR, "not-practiced.json")).notPracticed;
  const scen = fs.readdirSync(path.join(PR, "scenarios")).filter((f) => f.endsWith(".json")).map((f) => read(path.join(PR, "scenarios", f)));
  const used = new Set(scen.map((s) => s.card));
  for (const g of card.groups) for (const l of g.lines) {
    assert.ok(used.has(l.id) || (typeof notp[l.id] === "string" && notp[l.id].length > 5), `test card line ${l.id}: no scenario and no reason`);
  }
  const ids = new Set(card.groups.flatMap((g) => g.lines.map((l) => l.id)));
  for (const s of scen) {
    // a free session (Build 3) plays no line of the card: it brings its own opening line and what to expect
    if (s.kind === "session" && s.card === null) assert.ok(s.say && s.expect, `scenario ${s.id}: no say or expect`);
    else assert.ok(ids.has(s.card), `scenario ${s.id}: card ${s.card} is not a test card line`);
    for (const k of ["id", "kind", "party", "types", "traps", "ends", "checks", "must_see", "covers"]) assert.ok(k in s, `scenario ${s.id}: no ${k}`);
  }
});

test("Build 3: every taste card marks every kind of play, and the scenes on its list are there", () => {
  const kinds = read(path.join(ROOT, "dm-kit/panel/tastes-config.json")).kinds?.map((k) => k.id)
    ?? ["fights", "mystery", "talking", "schemes", "exploring", "trade", "horror", "story"];
  const dir = path.join(PR, "tastes");
  const cards = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => read(path.join(dir, f)));
  assert.ok(cards.length >= 10);
  for (const c of cards) {
    assert.deepEqual(Object.keys(c.marks).sort(), [...kinds].sort(), `taste card ${c.id}`);
    assert.ok(Object.values(c.marks).every((m) => ["love", "fine", "less"].includes(m)), `taste card ${c.id}: a mark`);
    assert.ok(Object.values(c.marks).includes("love") && c.line, `taste card ${c.id}: loves nothing or has no line`);
  }
  const have = new Set(fs.readdirSync(path.join(PR, "scenarios")).map((f) => f.replace(/\.json$/, "")));
  for (const id of ["shop", "hire", "payday", "opposed", "extended", "assistance", "whisper", "fortune", "handout", "travel",
    "chase", "carried-light", "hidden", "language", "session"]) assert.ok(have.has(id), `no scenario ${id}`);
});

test("Build 3: the My tastes form has the practice tick box, off by default, and a stand-in's own form has none", async () => {
  const T = await import(pathToFileURL(path.join(MOD, "tastes.js")).href);
  const kinds = [{ id: "fights", name: "Fights" }];
  assert.deepEqual(T.formModel(kinds, { marks: {} }, "mine").practice, { on: false });
  assert.deepEqual(T.formModel(kinds, { marks: {}, practice_ok: true }, "mine").practice, { on: true });
  assert.equal(T.formModel(kinds, { marks: {}, stand_in: true }, "quiz").practice, null);
  assert.equal("practice_ok" in T.formAnswer(kinds, {}, "", ""), false, "a form without the box sends nothing of it");
  assert.equal(T.formAnswer(kinds, {}, "", "", true).practice_ok, true);
  assert.equal(T.formAnswer(kinds, {}, "", "", false).practice_ok, false);
  assert.match(T.PRACTICE_TICK, /practice players play with my tastes/);
});

// the fight banner as a stand-in sees it (dm-kit/practice/banner.mjs): a fight stood 26 minutes on a turn nobody told of
const B = await import(pathToFileURL(path.join(ROOT, "dm-kit/practice/banner.mjs")).href);
const PACE = await import(pathToFileURL(path.join(ROOT, "dm-kit/practice/pace.mjs")).href);
const bannerIn = (el) => new Function("document", `return ${B.FIGHT}`)({ querySelector: () => el });
const banner = (round, now, mine, hidden = false) => ({ hidden, classList: { contains: (c) => c === "mc-mine" && mine },
  querySelector: (s) => ({ textContent: s === ".mc-round" ? ` ${round} ` : now }) });

test("the banner is read as the window shows it, and is nothing with no fight", () => {
  assert.deepEqual(bannerIn(banner("Round 2", "Hero · your turn", true)), { round: "Round 2", now: "Hero · your turn", mine: true });
  assert.equal(bannerIn(banner("Round 2", "Hero", false, true)), null);
  assert.equal(bannerIn(null), null);
  assert.equal(B.bannerNote(null), "");
});

test("a stand-in is told once when its turn comes, and again the next Round", () => {
  const foe = { round: "Round 1", now: "Goblin 2's turn", mine: false }, me = { round: "Round 1", now: "Hero · your turn", mine: true };
  assert.equal(B.turnCame(null, foe), null);
  assert.match(B.turnCame(foe, me), /Round 1, Hero · your turn/);
  assert.equal(B.turnCame(me, me), null);
  assert.match(B.turnCame(me, { ...me, round: "Round 2" }), /Round 2/);
  assert.equal(B.turnCame(me, null), null);
});

test("the prompt's note names whose turn it is, and only the one whose turn it is hears the fight waits", () => {
  assert.match(B.bannerNote({ round: "Round 1", now: "Goblin 2's turn", mine: false }), /Goblin 2's turn\.$/);
  assert.match(B.bannerNote({ round: "Round 1", now: "Hero · your turn", mine: true }), /waits for you.*"end": true/);
});

test("#204: a hit that lands in seconds hurries the one it lands on, once", () => {
  const button = "Hit, left leg: take it now";
  assert.ok(PACE.hurried(["(private to you) DM Helper: A hit is about to land on Hero: 9 damage before armour and Toughness, to the body. It lands in 15 seconds or when you take it."]));
  assert.ok(PACE.hurried([], ["Defend with Dodge (30)", button], []));
  assert.equal(PACE.hurried([], [button], [button]), false, "the same button once");
  assert.equal(PACE.hurried(["DM: The orc swings at you."], ["Defend with Dodge (30)"], []), false);
  assert.equal(PACE.hurried(undefined, undefined, undefined), false);
});

test("#138: a stand-in that only used its hands goes on at its own pace; words, dice and a wait wait for the table", () => {
  for (const a of [{ move: { to: "Troll" } }, { target: "Troll" }, { look: true }, { sheet: true }, { open: "notice" }, { door: "barn" }])
    assert.equal(PACE.goesOn(a, 0), true, JSON.stringify(a));
  for (const a of [{ say: "Hold!" }, { me: "spits" }, { roll: "Dodge" }, { defend: "Dodge" }, { end: true }, { wait: 30 }, null])
    assert.equal(PACE.goesOn(a, 0), false, JSON.stringify(a));
  assert.equal(PACE.goesOn({ look: true }, PACE.HANDS_IN_A_ROW), false, "not for ever on its hands alone");
  assert.equal(PACE.handsNow({ move: "east" }, 1), 2);
  assert.equal(PACE.handsNow({ move: "east" }, 1, true), 1, "a refused step is no act");
  assert.equal(PACE.handsNow({ say: "Ho!" }, 2), 0);
});

test("aFight: a fight is seen when it begins, out of an open round counter too, and when it ends (#235)", () => {
  const seen = new Map(), C = (o) => ({ id: "c1", ...o });
  assert.equal(E.aFight(seen, C({}), false), null, "only a round counter");
  assert.equal(E.aFight(seen, C({}), false), null);
  assert.equal(E.aFight(seen, C({}), true), "on", "a \"> Combat: start\" on the counter's encounter");
  assert.equal(E.aFight(seen, C({}), true), null, "once");
  assert.equal(E.aFight(seen, C({}), false), "off", "the fight is over, the counter goes on");
  assert.equal(E.aFight(seen, C({ id: "c2" }), true), "on");
});
