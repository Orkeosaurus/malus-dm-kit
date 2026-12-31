// Tests for summoned creatures, the pure half (issue #176, brief project-files/briefs/summoning.md): malus-narrator/
// summon-engine.js: each row's count at several SL (one extra batch at most), which creature, the ends by Round, hour, day
// and sunrise, the control test, the bodies, one turn for a group, the names a line may use, the words.
// Run: node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/summon-engine.js")).href);
const { endsNow } = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/area-engine.js")).href);

const C = { sl: 3, wpb: 4, ib: 3, fb: 5 };
const n = (spell, c = C, bought = 0) => E.countOf(E.rowOf(spell), c, bought).all;

test("the table: found by name, a book's other spelling and a curly quote too; a spell that calls nobody is not in it", () => {
  for (const s of ["Raise Dead", "Reanimate", "Vanhel’s Call", "Vanhel's Call", "Manifest Lesser Daemon", "Creeping Menace", "Shadowsteed", "Summon Mount", "King of the Wild", "Howl of the Wolf",
    "Conjuration of the Bloody Hidesman", "Conjuration of the Jack O' Cinders", "Conjuration of the Incarnate Elemental of Death", "Materialise the Living Swamp", "Create Construct", "Invocate Daemon", "Create Familiar"]) assert.ok(!!E.rowOf(s), s);
  for (const s of ["Dart", "Flock of Doom", "Awakening of the Wood", "constructor", "toString", ""]) assert.equal(E.rowOf(s), null, s);
});

test("how many: SL+1 Skeletons, WP Bonus + SL bodies, one extra batch at most", () => {
  assert.equal(n("Raise Dead"), 4);
  assert.equal(n("Raise Dead", C, 1), 7);
  assert.equal(n("Raise Dead", C, 3), 7, "bought three times, counted once");
  assert.equal(E.countOf(E.rowOf("Raise Dead"), C, 2).capped, true);
  assert.equal(n("Raise Dead", { ...C, sl: 0 }), 1);
  assert.equal(n("Raise Dead", { ...C, sl: 0 }, 1), 1, "SL more of nothing");
  assert.equal(n("Raise Dead", { ...C, sl: -2 }), 1, "a Critical Casting below 0 SL still raises one");
  assert.equal(n("Raise Dead", { ...C, sl: 9 }), 10);
  assert.equal(n("Reanimate"), 7);
  assert.equal(n("Reanimate", C, 1), 14);
  assert.equal(n("Vanhel's Call"), 3);
  assert.equal(n("Vanhel's Call", C, 1), 6);
  assert.equal(n("Manifest Lesser Daemon", C, 4), 1);
  assert.equal(n("Creeping Menace", { ...C, targets: 3 }), 3);
});

test("which creature: the only one, a pick, a name in the line's own words, no owned sheet", () => {
  const D = E.rowOf("Manifest Lesser Daemon"), owned = ["Bloodletter of Khorne", "Daemonette of Slaanesh"];
  assert.deepEqual(E.creatureOf(E.rowOf("Raise Dead"), { owned: ["Skeleton"] }), { name: "Skeleton" });
  assert.deepEqual(E.creatureOf(D, { owned }), { pick: owned });
  assert.deepEqual(E.creatureOf(D, { owned, named: "a bloodletter" }), { name: "Bloodletter of Khorne" });
  assert.match(E.creatureOf(D, { owned, named: "Plaguebearer" }).error, /no owned sheet "Plaguebearer"/);
  assert.deepEqual(E.creatureOf(E.rowOf("King of the Wild"), { owned: ["Wolf", "Bear"], named: "the Stag" }), { name: "Stag", unknown: true }, "an animal of the DM's own naming is looked for");
  assert.deepEqual(E.creatureOf(E.rowOf("Summon Mount"), { owned: ["Boar"] }), { pick: ["Boar"] }, "the DM's pick, even of one");
  assert.match(E.creatureOf(D, { owned: [] }).error, /no owned sheet for it/);
});

test("the next sunrise is the next 06:00", () => {
  const H = 3600, D = 86400;
  assert.equal(E.nextSunrise({ now: 10 * D + 22 * H, into: 22 * H, day: D }), 11 * D + 6 * H);
  assert.equal(E.nextSunrise({ now: 10 * D + 2 * H, into: 2 * H, day: D }), 10 * D + 6 * H);
  assert.equal(E.nextSunrise({ now: 10 * D + 6 * H, into: 6 * H, day: D }), 11 * D + 6 * H, "cast at sunrise: until the next one");
  assert.equal(E.nextSunrise({ now: 500, into: 23 * H, day: D }), 500 + 7 * H, "a calendar whose midnight is off the count's");
});

test("when it ends: Rounds on the tracker or the clock, hours, days, sunrise, never", () => {
  const clock = { now: 1000, into: 1000, day: 86400 }, combat = { id: "c1", round: 3 };
  assert.deepEqual(E.endsOf(E.rowOf("Manifest Lesser Daemon"), C, { clock, combat }), { combat: "c1", last: 6 });
  assert.equal(E.endsOf(E.rowOf("Howl of the Wolf"), C, { clock }).time, 1000 + 50);
  assert.equal(E.endsOf(E.rowOf("Howl of the Wolf"), C, { clock, bought: 10 }).time, 1000 + 100, "an overcast bought more Rounds");
  assert.equal(E.endsOf(E.rowOf("Summon Mount"), C, { clock }).time, 1000 + 4 * 3600);
  assert.equal(E.endsOf(E.rowOf("Materialize the Living Swamp"), C, { clock }).time, 1000 + 4 * 86400);
  assert.equal(E.endsOf(E.rowOf("Raise Dead"), C, { clock }).time, 6 * 3600);
  assert.equal(E.endsOf(E.rowOf("Create Construct"), C, { clock }), null);
  const e = E.endsOf(E.rowOf("Manifest Lesser Daemon"), C, { clock, combat });
  assert.equal(endsNow(e, { combat: { id: "c1", round: 6 }, done: 5 }).over, false);
  assert.equal(endsNow(e, { combat: { id: "c1", round: 7 }, done: 6 }).over, true);
  assert.equal(endsNow({ time: 500, sunrise: true }, { worldTime: 499, combat }).over, false, "sunrise is never turned into Rounds");
  assert.equal(endsNow({ time: 500, sunrise: true }, { worldTime: 500 }).over, true);
  assert.equal(E.endWords({ time: 5, sunrise: true }), "until sunrise");
  assert.equal(E.endWords(null), "until destroyed");
  assert.equal(E.doubled({ time: 1000 + 200 }, 1000).time, 1400);
});

test("a Minor Elemental is a kind of Create Construct: Small, Magical, for days, to be controlled", () => {
  const r = E.rowOf("Create Construct", "Minor Elemental");
  assert.equal(r.one, "Minor Elemental"); assert.equal(r.ends.kind, "days"); assert.equal(r.control.vs, "s");
  assert.equal(E.rowOf("Create Construct").control, undefined);
});

test("the control test: the higher SL, then the higher number tested; a dead heat controls nothing", () => {
  assert.equal(E.controlWon({ sl: 2, target: 40 }, { sl: 1, target: 60 }), true);
  assert.equal(E.controlWon({ sl: -1, target: 40 }, { sl: -3, target: 60 }), true);
  assert.equal(E.controlWon({ sl: 1, target: 40 }, { sl: 1, target: 60 }), false);
  assert.equal(E.controlWon({ sl: 1, target: 61 }, { sl: 1, target: 60 }), true);
  assert.equal(E.controlWon({ sl: 1, target: 60 }, { sl: 1, target: 60 }), false);
});

test("the bodies: the nearest dead with flesh or bones, never one given its rites, a dead PC only on the DM's word", () => {
  const b = (id, yards, o = {}) => ({ id, name: id, yards, dead: true, kind: "flesh", ...o });
  const all = [b("far", 60), b("two", 9), b("one", 3), b("blessed", 1, { rites: true }), b("alive", 1, { dead: false }), b("daemon", 1, { kind: null }), b("Miri", 2, { pc: true })];
  const r = E.bodiesFor(all, 2, 40);
  assert.deepEqual(r.take.map((x) => x.id), ["one", "two"]);
  assert.deepEqual(r.pcs, ["Miri"]);
  assert.equal(E.bodiesFor(all, 5, 40).left, 3);
  assert.deepEqual(E.bodiesFor([b("Miri", 2, { pc: true, allowed: true })], 5, 40).take.map((x) => x.id), ["Miri"]);
  assert.equal(E.bodyKind({ name: "Bandit" }), "flesh");
  assert.equal(E.bodyKind({ name: "Skeleton 3" }), "bones");
  assert.equal(E.bodyKind({ name: "Pink Horror", traits: ["Daemonic (8)"] }), null);
  assert.equal(E.bodyKind({ name: "Rats", traits: ["Swarm"] }), null);
  assert.equal(E.bodyKind({ name: "Old Ghost" }), null);
});

test("one turn for a group: the first of its lines that stands is the turn, the others are passed over", () => {
  const L = (id, o = {}) => ({ id, group: id.startsWith("s") ? "g1" : null, from: null, out: false, ...o });
  const past = (lines, o) => [...E.passedOver(lines, o)];
  const order = [L("miri"), L("s1"), L("s2"), L("bandit"), L("s3")];
  assert.deepEqual(past(order), ["s2", "s3"]);
  assert.deepEqual(past([L("miri"), L("s1", { out: true }), L("s2"), L("s3")]), ["s3"], "its first is down: the next one leads");
  assert.deepEqual(past(order, { turned: (g) => g === "g1" }), ["s1", "s2", "s3"], "it had its turn, and the one that led it fell since");
  const late = order.map((l) => ({ ...l, from: l.group ? 3 : null }));
  assert.deepEqual(past(late, { round: 2 }), ["s1", "s2", "s3"], "raised at the end of Round 2, they act from Round 3");
  assert.deepEqual(past(late, { round: 3 }), ["s2", "s3"]);
});

test("the sheet a spell makes of an owned one, and what a player's button lets them pick", () => {
  assert.equal(E.sheetFor(E.rowOf("Raise Dead"), "Skeleton"), null);
  assert.deepEqual(E.sheetFor(E.rowOf("Creeping Menace"), "Giant Rat"), { name: "Giant Rat Swarm", traits: [["Swarm", ""]], lacks: [], dark: [] });
  const steed = E.sheetFor(E.rowOf("Shadowsteed"), "Riding Horse");
  assert.deepEqual([steed.name, steed.lacks, steed.dark.length], ["Shadowsteed", ["Skittish"], 8]);
  assert.equal(E.sheetFor(E.rowOf("Howl of the Wolf"), "Wolf").name, "White Wolf");
  assert.deepEqual(E.optionsFor(E.rowOf("Raise Dead")), []);
  assert.deepEqual(E.optionsFor(E.rowOf("Manifest Lesser Daemon"), ["Chaos Fury"]), [{ key: "Chaos Fury", label: "Chaos Fury" }]);
  assert.deepEqual(E.optionsFor(E.rowOf("Vanhel's Call")).map((x) => x.key), ["move", "action"]);
  assert.deepEqual(E.optionsFor(E.rowOf("King of the Wild"), ["Wolf", "Bear"]), [], "the DM's pick, not theirs");
});

test("the names a line may use for a group", () => {
  assert.deepEqual(E.groupNamed("the Skeletons of Cult Magus"), { what: "Skeletons", caster: "Cult Magus" });
  assert.deepEqual(E.groupNamed("nine Skeletons of Cult Magus"), { what: "Skeletons", caster: "Cult Magus" });
  assert.deepEqual(E.groupNamed("Cult Magus’s Skeletons"), { what: "Skeletons", caster: "Cult Magus" });
  assert.equal(E.groupNamed("Bandit 2"), null);
  const rec = { creatures: ["Zombie", "Skeleton"], undead: true, spell: "Reanimate" };
  for (const w of ["Zombies", "skeleton", "Undead", "creatures"]) assert.ok(E.answersTo(rec, w), w);
  assert.ok(!E.answersTo(rec, "Wolves"));
  assert.ok(E.answersTo({ creatures: ["White Wolf"] }, "White Wolves"));
});

test("the words: what came, whose, the state's line, the end, a group's blows in one line", () => {
  assert.equal(E.groupWord(9, "Skeleton"), "nine Skeletons");
  assert.equal(E.groupWord(14, "Zombie"), "14 Zombies");
  assert.equal(E.groupWord(2, "White Wolf"), "two White Wolves");
  const rec = { caster: "Cult Magus", spell: "Raise Dead", creatures: ["Skeleton"], tokens: [1, 2, 3], hold: "full", undead: true, leaves: "remains", ends: { time: 9, sunrise: true } };
  assert.equal(E.statusLine(rec, 3), "Three Skeletons of Cult Magus, until sunrise");
  assert.equal(E.statusLine({ ...rec, players: ["u1"] }, 1), "One Skeleton of Cult Magus, until sunrise, moved and rolled by their player");
  assert.equal(E.statusLine({ state: "animal", caster: "Miri", spell: "King of the Wild" }), 'Miri\'s King of the Wild waits for you: "> Do: summon animal Miri, <creature>"');
  assert.equal(E.cameText({ n: 4, one: "Skeleton", where: "8 yards across at the well", until: "until sunrise", rising: true }), "Four Skeletons rise at the end of this Round 8 yards across at the well, Prone, until sunrise.");
  assert.match(E.cameText({ n: 1, one: "White Wolf", until: "for 5 Rounds", short: 0 }), /^One White Wolf is here now, for 5 Rounds\.$/);
  assert.equal(E.endedText(rec, 3, "the sun is up"), "Raise Dead (Cult Magus) is over: the sun is up. Three Skeletons fall and stay as remains.");
  assert.equal(E.endedText({ ...rec, leaves: null, creatures: ["White Wolf"] }, 1, "it has run its time"), "Raise Dead (Cult Magus) is over: it has run its time. One White Wolf is gone.");
  const text = E.blowsText({ whose: "The Skeletons of Cult Magus", target: "Bandit", tail: "Round 2.", blows: [{ name: "Skeleton 1", hit: true, part: "body", lost: 3, before: 12, after: 9 },
    { name: "Skeleton 2", hit: false }, { name: "Skeleton 3", hit: true, part: "head", lost: 5, before: 9, after: 4, why: "a Critical", text: "Critical Wound, head." }] });
  assert.match(E.blowsText({ whose: "The Skeletons", target: "Bandit", blows: [{ name: "A", hit: true, lost: 8, before: 12, after: 4 }, { name: "B", hit: true, lost: 10, before: 4, after: 0 }] }), /12 Wounds lost in all, Bandit's Wounds 12 -> 0/, "never more than they had");
  assert.equal(text, "The Skeletons of Cult Magus strike at Bandit: 3 blows, 2 hits (Skeleton 1: body, 3 Wounds; Skeleton 3: head, 5 Wounds). 8 Wounds lost in all, Bandit's Wounds 12 -> 4. Critical Wound, head. Round 2.");
  assert.equal(E.buttonLabel({ spell: "Raise Dead", row: E.rowOf("Raise Dead"), count: 4 }), "Raise Dead: click where they rise (4)");
  assert.equal(E.buttonLabel({ spell: "Creeping Menace", row: E.rowOf("Creeping Menace"), kind: "Giant Rat", targets: ["Bandit"] }), "Creeping Menace: Giant Rats on Bandit");
});

test("a caster's sheet on demand: which Lore a name asks for", () => {
  assert.equal(E.casterLore("Necromancer"), "necromancy");
  assert.equal(E.casterLore("daemonologist"), "daemonology");
  assert.equal(E.casterLore("Spellcaster (Shadow)"), "shadow");
  assert.equal(E.casterLore("Bandit"), null);
});
