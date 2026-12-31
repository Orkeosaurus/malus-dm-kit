// Tests for Psychology's pure half (issue #91; brief project-files/briefs/psychology.md, "How to check it worked"):
// the list of starts (traits, Size by side, a neutral token, trait against Size, Terror over Fear), who is skipped,
// one Fear for a kind at the highest rating, Broken from a failed Terror, nearer or not, the party's side, hidden and
// held tokens, the warning's words, Broken's limit line, one sting for two Terrors, nothing for a Fear, the line read.
// The real check is dm-kit/build-test/psychology/ in the PC step.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/psych-engine.js")).href);

const tok = (id, more = {}) => ({ id, name: more.name ?? id, kind: more.kind ?? `actor:${id}`, side: 1, size: 3, fear: 0, terror: 0,
  hidden: false, held: false, down: false, pc: false, away: false, immune: null, afraid: [], overcame: [], fearless: [], inTracker: true, ...more });
const pc = (id, more = {}) => tok(id, { pc: true, player: `${id}'s player`, ...more });
const foe = (id, more = {}) => tok(id, { side: -1, ...more });
const party = () => [pc("Miri"), pc("Gundrik"), pc("Lambert")];
const one = (starts) => { assert.equal(starts.length, 1, JSON.stringify(starts)); return starts[0]; };

// ---------------------------------------------------------------- the list
test("a Fear trait on a hostile creature: the whole of the party's side tests, once", () => {
  const s = one(E.listStarts([...party(), foe("Troll", { fear: 2 })], { fight: true }));
  assert.deepEqual({ kind: s.kind, rating: s.rating, why: s.why, sourceName: s.sourceName }, { kind: "fear", rating: 2, why: "trait", sourceName: "Troll" });
  assert.deepEqual(s.victims, ["Miri", "Gundrik", "Lambert"]);
});

test("Size (Core p. 341): one step smaller is Fear 1, two or more is Terror at the number of steps", () => {
  assert.deepEqual(E.sizeCause(1), { kind: "fear", rating: 1, why: "size" });
  assert.deepEqual(E.sizeCause(2), { kind: "terror", rating: 2, why: "size" });
  assert.deepEqual(E.sizeCause(3), { kind: "terror", rating: 3, why: "size" });
  assert.equal(E.sizeCause(0), null);
  assert.equal(E.sizeCause(-1), null);
  const s = one(E.listStarts([...party(), foe("Ogre", { size: 4 })], { fight: true }));
  assert.deepEqual([s.kind, s.rating, s.why], ["fear", 1, "size"]);
});

test("a Swarm frightens nobody by its Size and is frightened by nobody's (Core p. 342, errata); its own trait still counts", () => {
  assert.deepEqual(E.listStarts([...party(), foe("Rats", { size: 5, swarm: true })], { fight: true }), []);
  assert.deepEqual(E.listStarts([pc("Ogre", { size: 4 }), foe("Rats", { size: 1, swarm: true })], { fight: true }), []);
  assert.equal(E.causesFact(foe("Rats", { size: 5, swarm: true }), party()), "");
  assert.equal(one(E.listStarts([...party(), foe("Rats", { size: 5, swarm: true, fear: 1 })], { fight: true })).why, "trait");
});

test("Size starts something only between unlike sides, and a neutral token starts nothing", () => {
  assert.deepEqual(E.listStarts([...party(), tok("Ox", { side: 0, size: 5 })], { fight: true }), [], "a neutral large token");
  assert.deepEqual(E.listStarts([...party(), tok("Big hireling", { size: 4 })], { fight: true }), [], "nobody tests for a friend");
  assert.deepEqual(E.listStarts([foe("Goblin"), foe("Troll", { size: 4, fear: 2 })], { fight: true }), [], "foe against foe");
  assert.deepEqual(E.listStarts([...party(), tok("Wolf", { side: 0, fear: 2 })], { fight: true }), [], "a neutral token's trait waits for the DM's line");
});

test("foes test when the party's side causes it, in a fight, those in the tracker (his follow-up answer 3)", () => {
  const all = [pc("Miri"), tok("Ogre hireling", { size: 4 }), foe("Goblin 1", { kind: "goblin" }), foe("Goblin 2", { kind: "goblin", inTracker: false })];
  const s = one(E.listStarts(all, { fight: true }));
  assert.deepEqual([s.sourceName, s.kind, s.rating, s.victims], ["Ogre hireling", "fear", 1, ["Goblin 1"]]);
  assert.deepEqual(E.listStarts(all, { fight: false }), [], "outside a fight the DM starts it by a line");
});

test("a trait wins over Size when its rating is not lower; else the higher rating; Terror wins over Fear", () => {
  const f = (a, b) => E.best(a, b);
  const T = (kind, rating) => ({ kind, rating, why: "trait" }), S = (kind, rating) => ({ kind, rating, why: "size" });
  assert.equal(f(T("fear", 1), S("fear", 1)).why, "trait");
  assert.equal(f(T("terror", 2), S("terror", 3)).why, "size");
  assert.equal(f(T("fear", 3), S("terror", 2)).kind, "terror");
  assert.equal(f(T("terror", 1), S("fear", 1)).kind, "terror");
  assert.deepEqual(E.traitCause({ fear: 3, terror: 2 }), { kind: "terror", rating: 2, why: "trait" }, "Terror over Fear from one creature");
  const s = one(E.listStarts([pc("Miri"), foe("Giant", { size: 6, fear: 1 })], { fight: true }));
  assert.deepEqual([s.kind, s.rating, s.why], ["terror", 3, "size"]);
});

test("several creatures of one kind are one Fear at the highest rating; different kinds are separate", () => {
  const gobs = [1, 2, 3].map((n) => foe(`Goblin ${n}`, { kind: "goblin", fear: n === 2 ? 3 : 1 }));
  const s = one(E.listStarts([pc("Miri"), ...gobs], { fight: true }));
  assert.deepEqual([s.rating, s.sourceName, s.victims], [3, "Goblin 2", ["Miri"]]);
  const two = E.listStarts([pc("Miri"), foe("Troll", { fear: 2 }), foe("Wight", { terror: 2 })], { fight: true });
  assert.deepEqual(two.map((x) => `${x.kind} ${x.sourceName}`), ["terror Wight", "fear Troll"], "Terror first");
});

test("victims of different sizes get the cause their own size gives", () => {
  const starts = E.listStarts([pc("Miri"), pc("Pip", { size: 2 }), foe("Ogre", { size: 4 })], { fight: true });
  assert.deepEqual(starts.map((s) => [s.kind, s.rating, s.victims]), [["terror", 2, ["Pip"]], ["fear", 1, ["Miri"]]]);
});

test("a hidden and a held token start nothing; the party's side tests whether or not it is in the tracker", () => {
  assert.deepEqual(E.listStarts([...party(), foe("Wight", { terror: 3, hidden: true })], { fight: true }), []);
  assert.deepEqual(E.listStarts([...party(), foe("Priest", { terror: 2, held: true })], { fight: true }), []);
  const s = one(E.listStarts([pc("Miri", { inTracker: false }), foe("Troll", { fear: 2 })], { fight: true }));
  assert.deepEqual(s.victims, ["Miri"]);
});

test("the party's side: PCs, hirelings and friendly tokens; a neutral one is left out", () => {
  const all = [pc("Miri"), tok("Hans the porter"), tok("Friendly priest"), tok("Pedlar", { side: 0 }), foe("Troll", { fear: 2 })];
  assert.deepEqual(E.partySide(all).map((t) => t.id), ["Miri", "Hans the porter", "Friendly priest"]);
  assert.deepEqual(one(E.listStarts(all, { fight: true })).victims, ["Miri", "Hans the porter", "Friendly priest"]);
});

test("a joiner or a token shown starts only its own; a second creature of the same kind starts no second Fear", () => {
  const miri = pc("Miri", { afraid: ["goblin"] }), lam = pc("Lambert", { overcame: ["goblin"] });
  const all = [miri, lam, foe("Goblin 1", { kind: "goblin", fear: 1 }), foe("Goblin 2", { kind: "goblin", fear: 1 }), foe("Troll", { fear: 2 })];
  assert.deepEqual(E.listStarts(all, { fight: true, sources: ["Goblin 2"] }), [], "afraid of it now, or overcame it this encounter");
  assert.deepEqual(one(E.listStarts(all, { fight: true, sources: ["Troll"] })).victims, ["Miri", "Lambert"]);
});

// ---------------------------------------------------------------- who is skipped
test("who is skipped: immune, away (named, not tested), down; Fearless is named, not applied", () => {
  const all = [pc("Miri", { immune: "Immunity to Psychology" }), pc("Gundrik", { fearless: ["Fearless (Greenskins)"] }), pc("Lambert", { away: true }),
    pc("Sleeper", { down: true }), foe("Troll", { fear: 2 })];
  const s = one(E.listStarts(all, { fight: true }));
  assert.deepEqual(s.victims, ["Gundrik"]);
  assert.deepEqual(s.away, ["Lambert"]);
  assert.deepEqual(s.immune, [{ id: "Miri", why: "Immunity to Psychology" }]);
  assert.deepEqual(s.fearless, [{ id: "Gundrik", words: "Fearless (Greenskins)" }]);
});

test("the one place 'immune now' is asked: a Resolve mark lasts to the end of its round", () => {
  assert.equal(E.immuneNow({ immune: null }), null);
  assert.equal(E.immuneNow({ immuneUntil: 3 }, 3), "immune until the end of round 3 (Resolve)");
  assert.equal(E.immuneNow({ immuneUntil: 3 }, 4), null);
  assert.equal(E.victimAct({ immuneUntil: 3 }, "troll", 2).act, "immune");
});

// ---------------------------------------------------------------- the DM's line
test("a line's start: the party's side by default, exactly the named ones with 'on', free words with no token", () => {
  const all = [pc("Miri"), pc("Lambert"), tok("Pedlar", { side: 0 }), foe("Goblin 1"), foe("Ogre", { size: 4 })];
  const s = E.lineStart({ kind: "terror", rating: 3, sourceName: "the thing in the well", tokens: all });
  assert.deepEqual([s.kind, s.rating, s.sourceId, s.sourceName, s.victims], ["terror", 3, null, "the thing in the well", ["Miri", "Lambert"]]);
  const on = E.lineStart({ kind: "fear", rating: 1, source: all[4], tokens: all, victims: [all[3]] });
  assert.deepEqual([on.sourceId, on.sourceKind, on.victims], ["Ogre", "actor:Ogre", ["Goblin 1"]]);
});

test("the line read again: start, hold and free; a bad rating or difficulty is an error", () => {
  assert.deepEqual(E.readLine({ op: "start", kind: "Fear", rating: 2, source: "Troll" }),
    { op: "start", kind: "fear", rating: 2, source: "Troll", on: null, difficulty: "challenging", modifier: 0, reason: "" });
  assert.deepEqual(E.readLine({ kind: "terror", rating: "3", source: "the thing in the well", on: ["Miri", "Lambert"], difficulty: "hard", modifier: -10, reason: "it is chained" }),
    { op: "start", kind: "terror", rating: 3, source: "the thing in the well", on: ["Miri", "Lambert"], difficulty: "hard", modifier: -10, reason: "it is chained" });
  assert.deepEqual(E.readLine({ op: "hold", source: "Priest" }), { op: "hold", source: "Priest" });
  assert.deepEqual(E.readLine({ op: "free", source: "Priest" }), { op: "free", source: "Priest" });
  for (const bad of [{ op: "hold" }, { kind: "fear", rating: 0, source: "x" }, { kind: "dread", rating: 1, source: "x" }, { kind: "fear", rating: 2 },
    { kind: "fear", rating: 2, source: "x", difficulty: "tricky" }]) assert.ok(E.readLine(bad).error, JSON.stringify(bad));
});

// ---------------------------------------------------------------- the numbers
test("Broken from a failed Terror: the rating plus the SL below 0; a pass gives none", () => {
  assert.equal(E.brokenFromTerror(3, { ok: false, sl: -2 }), 5);
  assert.equal(E.brokenFromTerror(3, { ok: false, sl: 0 }), 3);
  assert.equal(E.brokenFromTerror(3, { ok: false, sl: 1 }), 3, "a failed roll with a talent's SL");
  assert.equal(E.brokenFromTerror(3, { ok: true, sl: 2 }), 0);
});

test("nearer or not: the move ended closer to the other token", () => {
  const b = (x, y) => ({ x, y, w: 100, h: 100 });
  assert.equal(E.nearer(b(0, 0), b(100, 0), b(500, 0)), true);
  assert.equal(E.nearer(b(100, 0), b(0, 0), b(500, 0)), false);
  assert.equal(E.nearer(b(0, 0), b(0, 100), b(500, 0)), false, "sideways, a little farther");
  assert.equal(E.nearer(b(0, 0), b(0, 0), b(500, 0)), false, "no move");
});

test("the -1 SL: ours only for another creature of the feared kind, never on top of the system's", () => {
  const fears = [{ kind: "goblin", name: "Goblin 1" }];
  assert.equal(E.slAgainst(fears, { kind: "goblin", name: "Goblin 1" }), 0, "the system takes it for the named one");
  assert.equal(E.slAgainst(fears, { kind: "goblin", name: "Goblin 2" }), -1);
  assert.equal(E.slAgainst(fears, { kind: "troll", name: "Troll" }), 0);
  assert.equal(E.slAgainst(fears, { kind: "goblin", name: "Goblin 1" }, { systemTakes: false }), -1, "the probe says the system does not");
  assert.equal(E.slAgainst([], { kind: "goblin", name: "Goblin 1" }), 0);
});

// ---------------------------------------------------------------- the words
test("the warning's words for a Fear and for a Terror: the name, the rating, what a fail costs", () => {
  assert.equal(E.warning({ kind: "fear", rating: 2, name: "Troll" }),
    "Troll causes Fear 2: an Extended Cool Test to 2 SL. Until then, -1 SL against it and a Cool Test to go closer.");
  assert.equal(E.warning({ kind: "terror", rating: 3, name: "the thing in the well" }),
    "The thing in the well causes Terror 3: one Cool Test. A fail is Broken 3, more for each SL below 0. Then Fear 3.");
});

test("Broken's limit line: the book's terms, the PC's player named, an NPC the DM's to move", () => {
  assert.equal(E.brokenLimit({ name: "Miri", n: 5, pc: true, player: "Sable" }),
    "Miri: Broken 5. Their Move and Action go to getting away from the enemy and into hiding; -10 to any test that is not running or hiding. How they run or hide is Sable's to say.");
  assert.match(E.brokenLimit({ name: "Goblin 1", n: 1 }), /^Goblin 1: Broken 1\. .* How it flees is yours to move \("> Move: Goblin 1 \.\.\., flee"\)\.$/);
});

test("a start's line to the DM, and the fight-start part", () => {
  const s = { kind: "fear", rating: 2, why: "trait", sourceName: "Troll", away: ["L"], immune: [{ id: "G", why: "Immunity to Psychology" }], fearless: [{ id: "M", words: "Fearless (Trolls)" }] };
  const line = E.startLine(s, [{ id: "M", state: "owed" }, { id: "S", state: "owed" }], { M: "Miri", S: "Sable's PC", L: "Lambert", G: "Gundrik" });
  assert.equal(line, 'Fear 2, Troll: Miri and Sable\'s PC tests Cool; Lambert not tested (no player of theirs in the game); Gundrik is immune (Immunity to Psychology); Miri has Fearless (Trolls) ("> Do: owed drop Miri" if it covers this).'.replace("tests Cool", "test Cool"));
  const t = { kind: "terror", rating: 2, why: "size", sourceName: "Giant", away: [], immune: [], fearless: [] };
  const tl = E.startLine(t, [{ id: "g1", state: "rolled", broken: 3 }, { id: "g2", state: "rolled", ok: true }], { g1: "Goblin 1", g2: "Goblin 2" });
  assert.equal(tl, "Terror 2, Giant (Size): Goblin 1 broke (Broken 3); Goblin 2 held.");
  assert.equal(E.combatPart([line, tl]), ` Fear and Terror, started by code: ${line} ${tl}`);
  assert.equal(E.combatPart([]), "");
});

test("the fact the helper's answers carry: the trait, and Size naming who is smaller", () => {
  const party = [{ name: "Miri", size: 3 }, { name: "Lambert", size: 3 }, { name: "Pip", size: 2 }];
  assert.equal(E.causesFact({ terror: 3, size: 3 }, party), "Causes Terror 3 (trait)");
  assert.equal(E.causesFact({ size: 4 }, party), "Causes Fear 1 in Miri and Lambert if it turns on them (Size); causes Terror 2 in Pip if it turns on them (Size)");
  assert.equal(E.causesFact({ fear: 1, size: 4 }, party), "Causes Fear 1 (trait); causes Terror 2 in Pip if it turns on them (Size)");
  assert.equal(E.causesFact({ size: 3 }, party), "Causes Fear 1 in Pip if it turns on them (Size)", "an Average creature and a Small PC");
  assert.equal(E.causesFact({ size: 3 }, party.slice(0, 2)), "");
});

// ---------------------------------------------------------------- Terror's drama
test("one sting for two Terrors, an effect on each creature with a token, nothing for a Fear, once an encounter", () => {
  const starts = [{ kind: "terror", sourceKind: "wight", sourceId: "w1" }, { kind: "terror", sourceKind: "giant", sourceId: "g1" },
    { kind: "terror", sourceKind: "words:the thing in the well", sourceId: null }, { kind: "fear", sourceKind: "troll", sourceId: "t1" }];
  const d = E.drama(starts);
  assert.equal(d.sting, true);
  assert.deepEqual(d.tokens, ["w1", "g1"], "none for free words, none for the Fear");
  assert.deepEqual(E.drama([{ kind: "fear", sourceKind: "troll", sourceId: "t1" }]), { sting: false, tokens: [], met: [] });
  assert.deepEqual(E.drama(starts.slice(0, 1), d.met), { sting: false, tokens: [], met: [] }, "met already this encounter");
});

test("the encounter's memory: who overcame which kind, which Terrors showed", () => {
  let m = E.emptyMemory();
  m = E.remember(m, { overcame: { who: "Miri", kind: "troll" } });
  m = E.remember(m, { overcame: { who: "Miri", kind: "troll" }, met: ["wight"] });
  assert.deepEqual(m, { overcame: { Miri: ["troll"] }, met: ["wight"], warned: [] });
  // Foundry splits a flag's key at its dots: an actor's uuid goes in without them
  assert.deepEqual(E.remember(null, { overcame: { who: "Actor.ab1", kind: "troll" } }).overcame, { "Actor-ab1": ["troll"] });
});

test("a nerve tested by a blow or a shot: 1 Broken, and more by the SL only for one who fled (Core pp. 165, 297)", () => {
  assert.equal(E.brokenFromNerve("fled", { ok: false, sl: -3 }), 4, "1, and 1 more for each SL below 0");
  assert.equal(E.brokenFromNerve("fled", { ok: false, sl: 0 }), 1);
  assert.equal(E.brokenFromNerve("powder", { ok: false, sl: -3 }), 1);
  assert.equal(E.brokenFromNerve("powder", { ok: true, sl: 0 }), 0);
  assert.deepEqual([E.NERVES.fled.difficulty, E.NERVES.powder.difficulty], ["challenging", "average"]);
});
