// Tests for the Book of Grudges' pure part (malus-narrator/grudges-engine.js; brief project-files/briefs/book-of-grudges.md):
// reading and writing the Dwarf module's own Grudges without losing a field, pencil notes and what goes in ink (three to
// start, one free a session, each more a Fortune), settling and passing on, naming a culprit, what a Psychology Test's
// result means, the XP a dead dwarf leaves, and the DM's lines. The rules: Dwarf Player's Guide "Grudges", Core p. 190.
// Run: node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/grudges-engine.js")).href);

// what the Dwarf module keeps on the sheet: fields we know, and some we do not
const SHEET = [
  { offence: "Cheated at dice", perpetrator: "Otto Kleist", blood: false, resolved: false, odd: { deep: [1, 2] } },
  { offence: "Burned the forge", perpetrator: "Snikrat", blood: true, resolved: false },
  { offence: "Called me a stunty", perpetrator: "a ferryman", blood: false, resolved: true },
];
const book = (grudges = SHEET, extra = {}) => structuredClone({ grudges, extra });
const NOW = 1_800_000_000_000, HOUR = 3600000;
const ctx = (o = {}) => ({ session: "s1", now: NOW, fortune: 3, date: "12 Vorhexen 2511", ...o });
const jotted = (raw, o) => E.jot(raw, { offence: "Spilled my ale", culprit: "Willi", payment: "an apology", ...o }, { date: "12 Vorhexen 2511" });

test("reads the module's own entries in their order; a hole in the list keeps its place", () => {
  const r = E.readBook(book([...SHEET, null, { offence: "", perpetrator: "" }]));
  assert.deepEqual(r.entries.map((e) => [e.i, e.offence, e.culprit, e.blood, e.settled]), [
    [0, "Cheated at dice", "Otto Kleist", false, false], [1, "Burned the forge", "Snikrat", true, false],
    [2, "Called me a stunty", "a ferryman", false, true]]);
  assert.deepEqual(r.open.map((e) => e.i), [0, 1]);
  assert.deepEqual(E.readBook({ grudges: undefined, extra: undefined }).entries, []);
});

test("a note goes in pencil and changes nothing in the book; an empty one is refused; it can be rubbed out", () => {
  const raw = jotted(book());
  assert.deepEqual(raw.grudges, SHEET);
  const [n] = E.readBook(raw).notes;
  assert.deepEqual([n.offence, n.culprit, n.date], ["Spilled my ale", "Willi", "12 Vorhexen 2511"]);
  assert.match(E.jot(book(), { offence: "  ", culprit: "Willi" }).error, /what was done/i);
  assert.deepEqual(E.readBook(E.rubOut(raw, n.id)).notes, []);
  const again = E.readBook(E.jot(raw, { ...n, culprit: "Willi the cooper" }, { id: n.id, date: "later" })).notes;
  assert.deepEqual([again.length, again[0].culprit, again[0].date], [1, "Willi the cooper", "12 Vorhexen 2511"], "a note can be written over; its day stays");
});

test("ink asks for the whole entry: who did it and what would settle it; a Blood Grudge's price is the death", () => {
  let raw = jotted(book(), { culprit: "", payment: "" });
  const [n] = E.readBook(raw).notes;
  assert.deepEqual(E.missing(n), ["who did it", "what would settle it"]);
  assert.match(E.ink(raw, [n.id], ctx()).error, /Spilled my ale.*who did it and what would settle it/);
  raw = E.jot(raw, { ...n, culprit: "Snikrat", blood: true }, { id: n.id });
  assert.deepEqual(E.missing(E.readBook(raw).notes[0]), []);
  assert.equal(E.ink(raw, [n.id], ctx()).cost, 0);
});

test("ink: three to start free, one of them a Blood Grudge at most", () => {
  let raw = book([]);
  for (const o of [{ blood: true }, { offence: "B", blood: true }, { offence: "C" }]) raw = jotted(raw, o);
  const [a, b, c] = E.readBook(raw).notes;
  const q = E.quote(raw, [a.id, b.id, c.id], ctx());
  assert.deepEqual(q.plan.map((p) => p.how), ["starting", "free", "starting"], "the second Blood one is the session's own");
  const r = E.ink(raw, [a.id, b.id, c.id], ctx());
  assert.equal(r.cost, 0);
  assert.equal(E.readBook(r.raw).entries.length, 3);
  assert.deepEqual(E.readBook(r.raw).notes, []);
});

test("ink: one new Grudge a session is free, each more costs 1 Fortune, never more than the character has", () => {
  let raw = book();
  for (const offence of ["A", "B", "C", "D", "F"]) raw = jotted(raw, { offence });
  const id = E.readBook(raw).notes.map((n) => n.id);
  const r = E.ink(raw, [id[0], id[1]], ctx());
  assert.deepEqual([r.cost, E.readBook(r.raw).owed], [1, 1]);
  assert.deepEqual(r.raw.grudges.slice(0, 3), SHEET, "what was there is untouched, the unknown field too");
  assert.deepEqual(r.raw.grudges[3], { offence: "A", perpetrator: "Willi", restitution: "an apology", date: "12 Vorhexen 2511", blood: false, resolved: false });
  const later = E.quote(r.raw, [id[2]], ctx({ now: NOW + HOUR }));
  assert.equal(later.cost, 1, "the free one is gone for this session");
  assert.match(E.ink(r.raw, [id[2], id[3], id[4]], ctx()).error, /3 Fortune.*one Grudge/s, "1 owed and 3 more are over 3");
  assert.equal(E.quote(r.raw, [id[2]], ctx({ session: "s2" })).cost, 0, "a new session has its own free one");
  assert.equal(E.quote(r.raw, [id[2]], ctx({ now: NOW + 13 * HOUR })).cost, 0, "and so has the next evening with no ready check");
});

test("ink: the book fills to three for nothing, in one go or in two; a longer one has only the night's free one", () => {
  let raw = book([]);
  for (const o of [{ blood: true }, { offence: "B", blood: true }, { offence: "C" }, { offence: "D" }]) raw = jotted(raw, o);
  const id = E.readBook(raw).notes.map((n) => n.id);
  assert.deepEqual(E.quote(raw, id, ctx()).plan.map((p) => p.how), ["starting", "free", "starting", "fortune"]);
  const two = E.ink(raw, id.slice(0, 2), ctx()).raw;
  assert.deepEqual(E.quote(two, id.slice(2), ctx()).plan.map((p) => p.how), ["starting", "fortune"]);
});

test("settled: struck with the date and what was paid, the XP it earns still to give; never removed", () => {
  const raw = E.settle(book(), 0, { paid: "gave the coin back twice over" }, ctx()).raw;
  assert.deepEqual(raw.grudges[0], { ...SHEET[0], resolved: true });
  const [e] = E.readBook(raw).entries;
  assert.deepEqual([e.settled, e.settledDate, e.paid, e.xpDue], [true, "12 Vorhexen 2511", "gave the coin back twice over", 25]);
  assert.equal(E.readBook(E.settle(book(), 1, { paid: "my axe" }, ctx()).raw).entries[1].xpDue, 50);
  assert.match(E.settle(book(), 1, { paid: "" }, ctx()).error, /who slew/i, "a Blood Grudge says by whose hand");
  assert.match(E.settle(book(), 0, { paid: "" }, ctx()).error, /what was paid/i);
  assert.match(E.settle(book(), 2, { paid: "x" }, ctx()).error, /already/i);
  assert.equal(E.readBook(book()).entries[2].xpDue, 0, "one settled on the Dwarf sheet before this book is not owed XP by us");
});

test("a culprit who dies unpaid passes the Grudge on; the date and the rest stay", () => {
  let raw = jotted(book([]), { payment: "a new barrel" });
  raw = E.ink(raw, [E.readBook(raw).notes[0].id], ctx()).raw;
  raw = E.passOn(raw, 0, "Hilda, his daughter").raw;
  const [e] = E.readBook(raw).entries;
  assert.deepEqual([e.culprit, e.payment, e.date, e.from], ["Hilda, his daughter", "a new barrel", "12 Vorhexen 2511", "Willi"]);
  assert.match(E.passOn(raw, 0, " ").error, /who/i);
});

test("the module's sheet rewrites the list from its form: our dates and payments are found again", () => {
  let raw = E.settle(book(), 0, { paid: "coin" }, ctx()).raw;
  raw = jotted(raw, { payment: "a new barrel" });
  raw = E.ink(raw, [E.readBook(raw).notes[0].id], ctx()).raw;
  // only the fields its form has, and one culprit reworded there
  raw.grudges = raw.grudges.map(({ offence, perpetrator, blood, resolved }) => ({ offence, perpetrator, blood, resolved }));
  raw.grudges[3].perpetrator = "Willi the cooper";
  const r = E.readBook(raw).entries;
  assert.deepEqual([r[0].paid, r[0].settledDate], ["coin", "12 Vorhexen 2511"]);
  assert.deepEqual([r[3].culprit, r[3].payment, r[3].date], ["Willi the cooper", "a new barrel", "12 Vorhexen 2511"]);
});

test("the XP for a settled Grudge is marked given by the award's own reason", () => {
  let raw = E.settle(book(), 0, { paid: "coin" }, ctx()).raw;
  raw = E.settle(raw, 1, { paid: "my axe" }, ctx()).raw;
  assert.equal(E.markXp(raw, "the session, good: fun"), null, "another award marks nothing");
  const one = E.markXp(raw, "a Blood Grudge settled: Snikrat");
  assert.deepEqual(E.readBook(one).entries.map((e) => e.xpDue), [25, 0, 0]);
  assert.deepEqual(E.readBook(E.markXp(one, "a Grudge settled")).entries.map((e) => e.xpDue), [0, 0, 0], "no name, one left: that one");
  assert.equal(E.markXp(raw, "a Grudge settled"), null, "no name and two left: no guess");
  assert.deepEqual(E.readBook(E.markXp(raw, "a Grudge settled: Otto")).entries.map((e) => e.xpDue), [0, 50, 0], "as short as on the DM's own line");
  assert.equal(E.markXp(one, "a Grudge settled: Marta"), null, "a name that is not the one left");
  assert.equal(E.markXp(one, "a Party Grudge settled: the Silver Shakes"), null, "a Party Grudge is not in the book");
  // two against the same one, a Grudge and a Blood Grudge: the award says which
  let both = book([{ offence: "a", perpetrator: "Otto" }, { offence: "b", perpetrator: "Otto", blood: true }]);
  for (const i of [0, 1]) both = E.settle(both, i, { paid: "x" }, ctx()).raw;
  assert.deepEqual(E.readBook(E.markXp(both, "a Blood Grudge settled: Otto")).entries.map((e) => e.xpDue), [25, 0]);
  assert.deepEqual(E.readBook(E.markXp(both, "a Grudge settled: Otto")).entries.map((e) => e.xpDue), [0, 50]);
});

test("naming a culprit: exact, first name, inside a longer entry; more than one is asked back", () => {
  const open = E.readBook(book([...SHEET, { offence: "x", perpetrator: "a goblin from the Red Eye tribe" }, { offence: "y", perpetrator: "Otto Schmied" }])).open;
  assert.equal(E.culprit(open, "Snikrat").hit.i, 1);
  assert.equal(E.culprit(open, "otto kleist").hit.i, 0);
  assert.equal(E.culprit(open, "the Red Eye tribe").hit.i, 3);
  assert.match(E.culprit(open, "Otto").error, /2 .*Otto Kleist.*Otto Schmied/);
  assert.match(E.culprit(open, "Marta").error, /no open Grudge against "Marta".*Snikrat/);
  assert.match(E.culprit([], "Marta").error, /none/);
  const twice = E.readBook(book([{ offence: "a", perpetrator: "Otto" }, { offence: "b", perpetrator: "Otto", blood: true }, { offence: "c", perpetrator: "Hilda's brother" }])).open;
  assert.equal(E.culprit(twice, "Otto").hit.i, 1, "two against one and the same: the Blood Grudge, for its Hatred");
  assert.equal(E.known(twice, "Otto").i, 1);
  assert.match(E.culprit(twice, "Hilda").error, /no open Grudge/, "her brother is not her");
  assert.equal(E.known(twice, "Hilda"), null);
});

test("who on the map is in the book: a token's name whole, its number and a bare common word left out", () => {
  const open = E.readBook(book([...SHEET, { offence: "x", perpetrator: "a goblin from the Red Eye tribe" }])).open;
  assert.equal(E.known(open, "Snikrat 2").i, 1);
  assert.equal(E.known(open, "Otto Kleist").i, 0);
  assert.equal(E.known(open, "Otto").i, 0);
  assert.equal(E.known(open, "Goblin 3").i, 3);
  assert.equal(E.known(open, "Red"), null, "part of a name of something else");
  assert.equal(E.known(open, "a"), null);
  assert.equal(E.known(open, "Ott"), null);
});

test("the Psychology Test's result in the book's terms: Animosity, and Hatred for a Blood Grudge (Core p. 190)", () => {
  const out = (blood, ok) => E.outcome({ name: "Gundrik Gimlisnev", culprit: "Otto", blood, ok });
  for (const [blood, ok] of [[false, true], [true, true], [false, false], [true, false]]) assert.match(out(blood, ok), /never quote or name the book/i, "the others at the table do not read it");
  assert.match(out(false, true), /-20 .*Fellowship Tests toward Otto/);
  assert.match(out(false, false), /Animosity.*\+1 SL.*socially or mentally.*Stunned or Unconscious/s);
  assert.doesNotMatch(out(true, true), /-20/, "the penalty is Animosity's");
  assert.match(out(true, false), /Hatred.*\+1 SL on combat Tests.*Fear and Intimidate.*not Terror.*Unconscious/s);
  for (const t of [out(false, false), out(true, false)]) assert.match(t, /their player says/i, "Rule Zero");
});

test("a dead dwarf's legacy: half the XP earned in play, less 25 an open Grudge and 50 a Blood one", () => {
  const log = [{ amount: 50, reason: "Character Creation: random species", type: "total" }, { amount: 500, reason: "the session, good", type: "total" },
    { amount: 130, reason: "an Ambition", type: "total" }, { amount: 200, reason: "Melee advance", type: "spent" }, { amount: -10, reason: "a slip", type: "total" }];
  const l = E.legacy({ log, total: 670, book: book() });
  assert.deepEqual([l.earned, l.open, l.blood, l.less, l.xp], [620, 1, 1, 75, 235]);
  assert.equal(E.legacy({ log: [{ amount: 100, reason: "x", type: "total" }], total: 100, book: book() }).xp, 0, "never below nothing");
  assert.equal(E.legacy({ log: [{ amount: 75, reason: "x", type: "total" }], total: 75, book: book([]) }).xp, 35, "half of 75, down to the card's step of 5");
  assert.equal(E.legacy({ log: [{ amount: 175, reason: "Borin's legacy (Dwarf book, Unresolved Grudges)", type: "total" }, { amount: 100, reason: "x", type: "total" }], total: 275, book: book([]) }).earned, 100,
    "what the dead left this one was not earned in play");
  const bare = E.legacy({ log: [], total: 100, book: book([]) });
  assert.deepEqual([bare.earned, bare.unlogged, bare.xp], [0, 100, 0], "the system logs every XP but character creation's: with no log, none was earned in play");
  assert.deepEqual(E.legacyRows("Thorin", "Gundrik", 235), ["> Do: xp Thorin, +235, Gundrik's legacy (Dwarf book, Unresolved Grudges)"]);
  assert.deepEqual(E.legacyRows("Thorin", "Gundrik", 1400).map((x) => x.match(/\+(\d+), .*?(, part \d)?$/).slice(1)), [["1000", ", part 1"], ["400", ", part 2"]],
    "the card takes 1000 a row");
});

test("kin take the open Grudges over, whole and at no cost; the settled stay with the dead", () => {
  const r = E.inherit(book([{ offence: "mine", perpetrator: "Z" }]), book());
  assert.deepEqual(r.grudges.map((g) => g.offence), ["mine", "Cheated at dice", "Burned the forge"]);
  assert.deepEqual(r.grudges[1].odd, { deep: [1, 2] });
  assert.equal(E.readBook(r).owed, 0);
  assert.equal(E.inherit(r, book()).grudges.length, 3, "twice changes nothing");
});

test("the DM's status line: what is open, who it is against, what would settle it; settled ones waiting for XP", () => {
  assert.equal(E.statusLine([{ name: "Gundrik Gimlisnev", book: book([]) }]), null);
  let raw = jotted(book([]), { payment: "a new barrel" });
  raw = E.ink(raw, [E.readBook(raw).notes[0].id], ctx()).raw;
  raw = E.settle({ ...raw, grudges: [...raw.grudges, ...SHEET] }, 1, { paid: "coin" }, ctx()).raw;
  const t = E.statusLine([{ name: "Gundrik Gimlisnev", book: raw }]);
  assert.match(t, /^Book of Grudges \(yours alone\): Gundrik bears 2: against Willi, "Spilled my ale" \(settled by: a new barrel\); against Snikrat, "Burned the forge" \(Blood Grudge\)\./);
  assert.match(t, /Settled, XP not given yet: against Otto Kleist \(25\)\./);
  assert.match(t, /never quote or name the book/i, "the DM has it before the first reply, not only with a Test");
  assert.equal(t.includes("\n"), false);
});

test("what changed in a book, told to the DM once: a new Grudge, one settled, one passed on; pencil is not told", () => {
  const before = book();
  const tell = (after) => E.changes("Gundrik Gimlisnev", before, after);
  assert.deepEqual(tell(book()), []);
  assert.deepEqual(tell(jotted(book())), [], "pencil is the player's own");
  let raw = jotted(book());
  raw = E.ink(raw, [E.readBook(raw).notes[0].id], ctx()).raw;
  assert.deepEqual(tell(raw).length, 1);
  assert.match(tell(raw)[0], /Gundrik's player wrote a new Grudge: against Willi, "Spilled my ale" \(settled by: an apology\)/);
  assert.match(tell(E.settle(book(), 1, { paid: "my axe" }, ctx()).raw)[0], /settled the Blood Grudge against Snikrat, "Burned the forge": my axe\. Propose its 50 XP at the night's end/);
  assert.match(tell(E.passOn(book(), 0, "Hilda").raw)[0], /passed on from Otto Kleist to Hilda/);
  // reworded on the Dwarf sheet: a name written later, a spelling put right
  const reworded = (perpetrator) => book([{ ...SHEET[0], perpetrator }, ...SHEET.slice(1)]);
  assert.match(tell(reworded("Otto Kleiste"))[0], /"Cheated at dice" is now against Otto Kleiste \(it said Otto Kleist\)/);
  assert.match(E.changes("Gundrik", reworded(""), book())[0], /"Cheated at dice" is now against Otto Kleist \(it said nobody named\)/);
});
