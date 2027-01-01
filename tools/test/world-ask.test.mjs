// Tests for what the DM asks the world timeline, malus-narrator/world-engine.js's ask, statusText and calendar
// anchoring (world timeline Build 1, engine half, thread "Build the living world timeline", #30).
// Brief: project-files/briefs/world-timeline.md, "Design" section 4 (the `world` action) and "How to check it worked".
// A made-up timeline on the Imperial calendar's shape, with two real world-sheet points 280 miles apart.
// Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const W = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/world-engine.js")).href);

const M = (name, days, fest = false) => ({ name, days, fest });
const MONTHS = [
  M("Hexenstag", 1, true), M("Nachexen", 32), M("Jahrdrung", 33), M("Mitterfruhl", 1, true), M("Pflugzeit", 33),
  M("Sigmarzeit", 33), M("Sommerzeit", 33), M("Sonnstill", 1, true), M("Vorgeheim", 33), M("Geheimnistag", 1, true),
  M("Nachgeheim", 32), M("Erntezeit", 33), M("Mittherbst", 1, true), M("Brauzeit", 33), M("Kaldezeit", 33),
  M("Ulriczeit", 33), M("Mondstille", 1, true), M("Vorhexen", 33)];
const cal = W.plainCalendar({ months: MONTHS });
const ALT = [13495, 8140], MID = [14030, 6825];
const base = (events, extra = {}) => ({
  version: 1, miles_per_px: 0.1965, calendar: { months: MONTHS },
  reach: { 1: 50, 2: 150, 3: 600, 4: 1500, 5: null },
  places: { Aldorf: { at: ALT }, Mittelberg: { at: MID, aliases: ["Mittel Rock"] } },
  regions: { "The March": { at: MID, miles: 40 } },
  far: {}, pillars: [], events, ...extra,
});
const ev = (id, when, where, more = {}) => ({ id, when, where, size: 2, what: `made-up ${id} happened.`, say: `they say ${id}.`,
  src: [{ book: "Made-up Book", ref: "p. 1", tier: 1 }], ...more });
const day = (y, m, d) => cal.day(y, m, d);
const D0 = day(2512, 9, 12);           // 12 Brauzeit 2512, the campaign's start

test("the calendar is anchored to the game's own day numbers by the first day of one year", () => {
  const first = 1004321;
  const c = W.anchoredCalendar({ months: MONTHS }, 2512, first);
  assert.equal(c.start(2512), first);
  assert.equal(c.start(2513), first + 400);
  assert.equal(c.day(2512, 9, 12), first + (D0 - cal.start(2512)));
  assert.deepEqual(c.ymd(c.day(2512, 9, 12)), { y: 2512, m: 9, d: 12 });
  assert.equal(W.dateName(c, c.day(2512, 9, 12)), W.dateName(cal, D0));
  assert.equal(W.windowOf({ y: 2519 }, c)[0], first + 7 * 400);
});

test("dates in words: a month day, and a festival day by its name", () => {
  assert.equal(W.dateName(cal, D0), "12 Brauzeit 2512");
  assert.equal(W.dateName(cal, cal.fest(2512, "mitterfruhl")), "Mitterfruhl 2512");
  assert.equal(W.dateName(cal, cal.start(2513)), "Hexenstag 2513");
});

test("a new world: a seed, the day it started and the data's version", () => {
  const st = W.newWorld({ seed: "abc", start: D0, version: 3 });
  assert.deepEqual(st, { v: 3, seed: "abc", start: D0, averted: {}, gone: {}, delayed: {}, weakened: {}, done: [], told: [], heard: [], warned: [], holy: [], ended: null, tests: [] });
});

test("ask news: what is known at the party's spot from the last 90 days, with which the party has heard", () => {
  const data = base([ev("e-1", { y: 2512, m: 9, d: 13 }, { name: "Aldorf" }), ev("e-2", { y: 2512, m: 9, d: 14 }, { name: "Aldorf" }, { size: 3 })]);
  const st = { ...W.newWorld({ seed: "x", start: D0 }), heard: ["e-1"] };
  const r = W.ask(data, st, cal, D0 + 5, ALT, { op: "news" });
  const lines = r.text.split("\n");
  assert.match(lines[0], /^World news known here from the last 90 days: 2 \(1 not yet heard\)\.$/);
  assert.match(lines[1], /^World news \(e-2, 3 days old, from here\): People say: "they say e-2\." GM truth: made-up e-2 happened\./);
  assert.match(lines[2], /^\(heard\) World news \(e-1,/);
  // at a named place instead (an alias works); far off, nothing has reached it yet
  const far = W.ask(data, st, cal, D0 + 2, ALT, { op: "news", at: "Mittel Rock" });
  assert.match(far.text, /^No world news has reached Mittelberg from the last 90 days\.$/);
  // no party spot and no place asked: say what is needed
  assert.match(W.ask(data, st, cal, D0 + 5, null, { op: "news" }).text, /needs the party's place on the travel maps/);
  assert.match(W.ask(data, st, cal, D0 + 5, ALT, { op: "news", at: "Nowhere" }).text, /no place called "Nowhere"/);
});

test("ask heard: marks the news heard, says what is left, and names ids it does not know", () => {
  const data = base([ev("e-1", { y: 2512, m: 9, d: 13 }, { name: "Aldorf" }), ev("e-2", { y: 2512, m: 9, d: 14 }, { name: "Aldorf" })]);
  const st = W.newWorld({ seed: "x", start: D0 });
  const r = W.ask(data, st, cal, D0 + 5, ALT, { op: "heard", ids: ["e-1", "e-zz"] });
  assert.deepEqual(r.state.heard, ["e-1"]);
  assert.match(r.text, /^Marked heard: e-1\. Not in the timeline: e-zz\. News here not yet heard: 1\.$/);
  assert.equal(W.unheard(data, r.state, cal, D0 + 5, ALT), 1);
  const again = W.ask(data, r.state, cal, D0 + 5, ALT, { op: "heard", ids: "e-1, e-2" });   // a string of ids works too
  assert.deepEqual(again.state.heard, ["e-1", "e-2"]);
  assert.equal(st.heard.length, 0, "the state given is never changed in place");
});

test("ask history: by place, by year, by a word; each line with its source; how many more", () => {
  const data = base([
    ev("e-a", { y: 1100 }, { name: "Aldorf" }), ev("e-b", { y: 1200 }, { name: "Aldorf" }), ev("e-c", { y: 1300 }, { name: "Mittelberg" }),
    ev("e-adv", { y: 1250 }, { name: "Aldorf" }, { adventure: "A Made-up Adventure" }),
  ]);
  const st = W.newWorld({ seed: "x", start: D0 });
  const h = W.ask(data, st, cal, D0, ALT, { op: "history", place: "Aldorf" });
  assert.equal(h.text, "The past at Aldorf (2):\n1200 (e-b): made-up e-b happened. [Made-up Book p. 1]\n1100 (e-a): made-up e-a happened. [Made-up Book p. 1]");
  const one = W.ask(data, st, cal, D0, ALT, { op: "history", place: "Aldorf", max: 1 });
  assert.match(one.text, /\n1 more: ask with year or about to narrow it\.$/);
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "history", year: 1300 }).text, /^The past in 1300 \(1\):\n1300 \(e-c\)/);
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "history", year: 1000, y2: 1150 }).text, /^The past from 1000 to 1150 \(1\):/);
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "history", about: "e-c" }).text, /^The past about "e-c" \(1\):/);
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "history" }).text, /^History needs a place, a year or a word/);
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "history", year: 900 }).text, /^Nothing in the timeline in 900\.$/);
});

test("a long line is cut in its words, never in its source: it still ends with the book and page", () => {
  const long = { book: "A Made-up Book With A Very Long Title Indeed, Volume the Second, Being the Companion", ref: "pp. 120-121, sidebar" };
  const e = ev("e-long", { y: 1100 }, { name: "Aldorf" }, { what: "word ".repeat(80), say: "say ".repeat(60), src: [{ ...long, tier: 1 }] });
  const data = base([e]);
  const st = W.newWorld({ seed: "x", start: D0 });
  const h = W.ask(data, st, cal, D0, ALT, { op: "history", place: "Aldorf" }).text.split("\n")[1];
  assert.ok(h.length <= 240 && h.endsWith("pp. 120-121, sidebar]"), h);
  const n = W.newsLine(e, D0, D0 + 2, data, ALT);
  assert.ok(n.length <= 240 && n.endsWith("pp. 120-121, sidebar]"), n);
});

test("ask history and about: what happened since this world began is the past only once its news reached the party", () => {
  const data = base([ev("e-old", { y: 2400 }, { name: "Aldorf" }), ev("e-new", { y: 2512, m: 9, d: 14 }, { name: "Aldorf" })]);
  const st = W.newWorld({ seed: "x", start: D0 });
  const h = W.ask(data, st, cal, D0 + 5, ALT, { op: "history", place: "Aldorf" }).text;
  assert.match(h, /^The past at Aldorf \(1\):\n2400 \(e-old\)/);
  assert.match(W.ask(data, st, cal, D0 + 5, ALT, { op: "about", id: "e-new" }).text, /\nHas happened, but its news has not reached the party; its day stays hidden\./);
  const told = { ...st, told: ["e-new"] };
  assert.match(W.ask(data, told, cal, D0 + 5, ALT, { op: "history", place: "Aldorf" }).text, /^The past at Aldorf \(2\):\n2512 \(e-new\)/);
  assert.match(W.ask(data, told, cal, D0 + 5, ALT, { op: "about", id: "e-new" }).text, /\nHas happened, on 14 Brauzeit 2512\./);
});

test("ask: a max below one reads as one; a test event must fall within 400 days", () => {
  const data = base([ev("e-a", { y: 1100 }, { name: "Aldorf" }), ev("e-b", { y: 1200 }, { name: "Aldorf" })]);
  const st = W.newWorld({ seed: "x", start: D0 });
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "history", place: "Aldorf", max: -3 }).text, /^The past at Aldorf \(2\):\n1200 \(e-b\)[^\n]*\n1 more:/);
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "test", in: 401 }, { sandbox: true }).text, /^world test needs in: 1 to 400 days ahead/);
});

test("ask about: one record in full for the DM; a future event's day stays hidden", () => {
  const data = base([
    ev("e-past", { y: 2400, season: "spring" }, { name: "Aldorf" }, { tags: ["battle"], signs: "crows." }),
    ev("e-next", { y: 2520 }, { name: "Mittelberg" }, { needs: ["e-past"], also: [{ when: { y: 2521 }, book: "A Novel", ref: "ch. 2", tier: 3 }] }),
    ev("e-adv", { y: 2513 }, { name: "Aldorf" }, { adventure: "A Made-up Adventure" }),
  ]);
  const st = W.newWorld({ seed: "x", start: D0 });
  const past = W.ask(data, st, cal, D0, ALT, { op: "about", id: "e-past" }).text;
  assert.match(past, /^e-past: spring 2400, at Aldorf, size 2 \(its news goes about 150 miles\), tags battle\./);
  assert.match(past, /\nGM truth: made-up e-past happened\.\nPeople say: "they say e-past\."\nSigns: crows\./);
  assert.match(past, /\nHas happened \(before this world began, by the book\)\./);
  assert.match(past, /\nSources: Made-up Book p\. 1 \(tier 1\)\.$/);
  const next = W.ask(data, st, cal, D0, ALT, { op: "about", id: "e-next" }).text;
  assert.match(next, /\nNeeds: e-past\./);
  assert.match(next, /\nStill to come: in the plan; its day stays hidden\./);
  assert.match(next, /\nOther dates: 2521 \(A Novel ch\. 2, tier 3\)\./);
  assert.ok(!/\d+ Brauzeit|\b2520\b.*day/.test(next.split("\n").slice(1).join("\n")), "no rolled day for a future event");
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "about", id: "e-adv" }).text, /\nWaits for the party: the plot of A Made-up Adventure\./);
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "about", id: "e-zz" }).text, /^No event e-zz in the timeline\./);
});

test("ask test: a made-up event in the sandbox only, a day ahead and some miles off; it comes and is told once", () => {
  const data = base([]);
  const st = W.newWorld({ seed: "x", start: D0 });
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "test", what: "a test raid." }, { sandbox: false }).text, /^Refused: test events go in the sandbox only/);
  const r = W.ask(data, st, cal, D0, ALT, { op: "test", what: "a test raid.", say: "raiders!", signs: "smoke.", in: 1, at: { miles: 20, dir: "north" } }, { sandbox: true });
  assert.match(r.text, /^Added test event e-test-1 on 13 Brauzeit 2512, 20 miles north of the party/);
  assert.equal(r.state.tests.length, 1);
  const e = r.state.tests[0];
  assert.deepEqual(e.when, { y: 2512, m: 9, d: 13 });
  assert.equal(Math.round(W.miles(data, ALT, e.where.at)), 20);
  assert.ok(e.where.at[1] < ALT[1], "north is up the sheet");
  // the engine sees it through withTests: a coming line now, news a day after it happens
  const T = W.withTests(data, r.state);
  assert.equal(T.events.length, 1);
  const d1 = W.days(T, r.state, cal, D0 - 1, D0, ALT);
  assert.ok(d1.lines.some((l) => l.startsWith("World, coming in 1 day, 20 miles north (e-test-1): a test raid. Signs: smoke.")), d1.lines.join(" | "));
  const d2 = W.days(T, d1.state, cal, D0, D0 + 2, ALT);
  assert.equal(d2.lines.filter((l) => l.startsWith("World news (e-test-1")).length, 1);
  const d3 = W.days(T, d2.state, cal, D0 + 2, D0 + 9, ALT);
  assert.equal(d3.lines.filter((l) => l.includes("e-test-1")).length, 0, "told once");
  // a second one at a named place; then clear
  const r2 = W.ask(data, r.state, cal, D0, ALT, { op: "test", what: "far news.", size: 3, in: 2, at: "Mittelberg" }, { sandbox: true });
  assert.match(r2.text, /^Added test event e-test-2 on 14 Brauzeit 2512 at Mittelberg/);
  const c = W.ask(data, r2.state, cal, D0, ALT, { op: "test", clear: true }, { sandbox: true });
  assert.equal(c.state.tests.length, 0);
  assert.match(c.text, /^Removed 2 test events\.$/);
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "test", what: "x", in: 0 }, { sandbox: true }).text, /in: 1 to 400 days/);
});

test("ask test (check 8): a test pillar, test events that need it or end the world; gone, restore, the end once, clear", () => {
  const data = base([]);
  const sb = { sandbox: true };
  let st = W.newWorld({ seed: "x", start: D0 });
  let r = W.ask(data, st, cal, D0, ALT, { op: "test", pillar: "Testo the made-up" }, sb);
  assert.match(r.text, /^Added test pillar p-test-1 \(Testo the made-up\)/);
  r = W.ask(data, r.state, cal, D0, ALT, { op: "test", what: "Testo's raid.", in: 3, needs: ["p-test-1"] }, sb);
  assert.match(r.text, /^Added test event e-test-1/);
  assert.match(W.ask(data, r.state, cal, D0, ALT, { op: "test", what: "x", needs: ["p-nobody"] }, sb).text, /needs names p-nobody, not a pillar or test event here\. Nothing was added\./);
  const g = W.ask(data, r.state, cal, D0, ALT, { op: "gone", what: "Testo the made-up", why: "a test" }, sb);
  assert.match(g.text, /No longer happens \(1\): e-test-1/);
  assert.ok(!W.plan(W.withTests(data, g.state), g.state, cal).happens.has("e-test-1"));
  const back = W.ask(data, g.state, cal, D0, ALT, { op: "restore", what: "p-test-1" }, sb);
  assert.match(back.text, /Happens again \(1\): e-test-1/);
  r = W.ask(data, back.state, cal, D0, ALT, { op: "test", what: "the made-up end.", in: 1, at: { sky: true }, end: true }, sb);
  assert.equal(r.state.tests.at(-1).end, true);
  const T = W.withTests(data, r.state);
  const d1 = W.days(T, r.state, cal, D0, D0 + 1, ALT);
  assert.equal(d1.lines.filter((l) => l.startsWith("World: the world has ended (e-test-2)")).length, 1, d1.lines.join(" | "));
  const d2 = W.days(T, d1.state, cal, D0 + 1, D0 + 5, ALT);
  assert.equal(d2.lines.filter((l) => l.includes("has ended")).length, 0, "the end line comes once");
  assert.match(W.statusText(data, d2.state, cal, D0 + 5, ALT), /^World: the world ended on/);
  const c = W.ask(data, { ...d2.state, gone: { "p-test-1": D0 } }, cal, D0 + 5, ALT, { op: "test", clear: true }, sb);
  assert.match(c.text, /^Removed 2 test events and 1 test pillar\.$/);
  assert.equal(c.state.ended, null);
  assert.deepEqual(c.state.gone, {});
  assert.deepEqual(c.state.testPillars, []);
  // a test id an earlier run left in gone, averted or delayed goes too; the timeline's own entries stay
  const left = { ...c.state, gone: { "p-test-7": D0, "p-real": D0 }, averted: { "e-test-3": { day: D0 } }, delayed: { "e-test-4": { days: 2 } } };
  const c2 = W.ask(data, left, cal, D0 + 5, ALT, { op: "test", clear: true }, sb);
  assert.deepEqual(Object.keys(c2.state.gone), ["p-real"]);
  assert.deepEqual(c2.state.averted, {});
  assert.deepEqual(c2.state.delayed, {});
});

test("ask: an unknown op lists the ops, the chain's among them", () => {
  const st = W.newWorld({ seed: "x", start: D0 });
  assert.match(W.ask(base([]), st, cal, D0, ALT, { op: "zz" }).text, /^world ops: news \{at\?\} \| sheet \{at\?, ids\?, max\?, min\?, masthead\?\} \| heard \{ids\} \| history/);
  assert.match(W.ask(base([]), st, cal, D0, ALT, {}).text, /gone \{what, why\} \| avert \{id, why\} \| delay \{id, days, why\} \| weaken \{id, why\} \| restore \{what\}/);
});

// Build 2: the chain. A made-up warlord, his rising, his war, and the end that needs the war.
const chain = () => base([
  ev("e-2513-rise", { y: 2513 }, { name: "Mittelberg" }, { needs: ["p-lord"], names: ["Grimbold"] }),
  ev("e-2514-war", { y: 2514 }, { name: "Aldorf" }, { needs: ["e-2513-rise", "p-lord"], state: { tag: "war", region: "The March", days: 120 } }),
  ev("e-2515-end", { y: 2515, season: "autumn" }, { sky: true }, { needs: ["e-2514-war"], end: true, size: 5 }),
], { pillars: [{ id: "p-lord", name: "Grimbold the made-up", aliases: ["Grimbold"], kind: "person", stat: null }] });

test("ask gone: a pillar the party removed cancels what needs it, for GM eyes, with its why; restore brings it back", () => {
  const data = chain(), st = W.newWorld({ seed: "x", start: D0 });
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "gone", what: "Grimbold" }).text, /needs why/);
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "gone", what: "nobody", why: "x" }).text, /no pillar "nobody"/);
  const r = W.ask(data, st, cal, D0, ALT, { op: "gone", what: "grimbold", why: "the party hanged him at Aldorf" });
  assert.match(r.text, /^Gone from 12 Brauzeit 2512: Grimbold the made-up \(p-lord\)\. Why: the party hanged him at Aldorf\./);
  assert.match(r.text, /No longer happens \(3\): e-2513-rise .*e-2514-war .*e-2515-end/);
  assert.deepEqual(r.state.gone["p-lord"], { day: D0, why: "the party hanged him at Aldorf" });
  assert.ok(!W.plan(data, r.state, cal).happens.has("e-2515-end"));
  assert.match(W.ask(data, r.state, cal, D0, ALT, { op: "gone", what: "p-lord", why: "again" }).text, /already gone/);
  const back = W.ask(data, r.state, cal, D0 + 1, ALT, { op: "restore", what: "Grimbold" });
  assert.match(back.text, /^Restored: Grimbold the made-up \(p-lord\) \(it was gone\)\./);
  assert.match(back.text, /Happens again \(3\)/);
  assert.ok(W.plan(data, back.state, cal).happens.has("e-2515-end"));
  assert.match(W.ask(data, back.state, cal, D0, ALT, { op: "restore", what: "p-lord" }).text, /is not gone, averted, delayed or weakened/);
});

test("ask avert and delay: an event and what needs it; never what already happened; restore undoes either", () => {
  const data = chain(), st = W.newWorld({ seed: "x", start: D0 });
  const a = W.ask(data, st, cal, D0, ALT, { op: "avert", id: "e-2514-war", why: "the party burned the war chest" });
  assert.match(a.text, /^Averted on 12 Brauzeit 2512: e-2514-war\. Why: the party burned the war chest\./);
  assert.match(a.text, /No longer happens \(2\): e-2514-war .*e-2515-end/);
  assert.ok(W.plan(data, a.state, cal).happens.has("e-2513-rise"));
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "avert", id: "e-zz", why: "x" }).text, /no event e-zz/);
  const before = W.plan(data, st, cal);
  const d = W.ask(data, st, cal, D0, ALT, { op: "delay", id: "e-2513-rise", days: 100, why: "the party stole his banner" });
  assert.match(d.text, /Delayed on 12 Brauzeit 2512: e-2513-rise by 100 days \(100 in all\), and everything that needs it/);
  assert.match(d.text, /Moved \(\d\): e-2513-rise \+100 days/);
  const after = W.plan(data, d.state, cal);
  assert.equal(after.days["e-2513-rise"], before.days["e-2513-rise"] + 100);
  assert.ok(after.days["e-2515-end"] >= before.days["e-2515-end"] + 100);
  assert.equal(d.state.delayed["e-2513-rise"].days, 100);
  const d2 = W.ask(data, d.state, cal, D0, ALT, { op: "delay", id: "e-2513-rise", days: 20, why: "more" });
  assert.equal(d2.state.delayed["e-2513-rise"].days, 120);
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "delay", id: "e-2513-rise", days: 0, why: "x" }).text, /needs days/);
  // what already happened in this world is never undone
  const later = before.days["e-2513-rise"] + 1;
  const ran = W.days(data, st, cal, D0, later, ALT).state;
  assert.match(W.ask(data, ran, cal, later, ALT, { op: "avert", id: "e-2513-rise", why: "x" }).text, /has already happened in this world/);
  const r = W.ask(data, a.state, cal, D0, ALT, { op: "restore", what: "e-2514-war" });
  assert.match(r.text, /\(it was averted\)/);
});

test("ask who: where the books place a figure, gone or not, and where their numbers come from", () => {
  const data = chain(), st = W.newWorld({ seed: "x", start: D0 });
  const t = W.ask(data, st, cal, D0, ALT, { op: "who", name: "Grimbold" }).text;
  assert.match(t, /^Grimbold the made-up \(p-lord, a person\): alive and at large/);
  assert.match(t, /Next placed by the books: 2513, at Mittelberg \(e-2513-rise\); its day stays hidden\./);
  assert.match(t, /No owned 4e stat block: use the nearest owned 4e profile/);
  const g = W.ask(data, st, cal, D0, ALT, { op: "gone", what: "p-lord", why: "slain" }).state;
  assert.match(W.ask(data, g, cal, D0, ALT, { op: "who", name: "p-lord" }).text, /gone in this world, marked by the DM on 12 Brauzeit 2512 \(slain\)/);
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "who", name: "Nobody" }).text, /No figure called "Nobody"/);
});

test("ask newparty clears what the party heard; reset needs Dustin's words and puts the world back to the books", () => {
  const data = chain();
  const st = { ...W.newWorld({ seed: "x", start: D0 }), heard: ["e-2513-rise"], told: ["e-2513-rise"], gone: { "p-lord": { day: D0, why: "x" } } };
  const n = W.ask(data, st, cal, D0, ALT, { op: "newparty" });
  assert.deepEqual([n.state.heard, n.state.told, n.state.warned], [[], [], []]);
  assert.ok("p-lord" in n.state.gone, "the world itself carries on");
  assert.match(W.ask(data, st, cal, D0, ALT, { op: "reset" }).text, /Only on Dustin's word/);
  const r = W.ask(data, st, cal, D0 + 5, ALT, { op: "reset", confirm: "Back to the books" }, { seed: "new" });
  assert.equal(r.state.seed, "new");
  assert.equal(r.state.start, D0 + 5);
  assert.deepEqual([r.state.gone, r.state.heard], [{}, []]);
});

test("region states: named once when they begin where the party is, and in the status line while they last", () => {
  const data = chain(), st = W.newWorld({ seed: "x", start: D0 });
  const P = W.plan(data, st, cal), d = P.days["e-2514-war"];
  const r = W.days(data, st, cal, d - 1, d + 2, MID);
  const lines = r.lines.filter((l) => l.startsWith("World, here: The March is under war"));
  assert.equal(lines.length, 1);
  assert.match(lines[0], /\(e-2514-war\), since .*about 120 days more by the book/);
  assert.equal(W.days(data, r.state, cal, d + 2, d + 4, MID).lines.filter((l) => l.startsWith("World, here")).length, 0);
  assert.match(W.statusText(data, r.state, cal, d + 3, MID), /The March: war \(e-2514-war\)/);
  assert.equal(W.statesAt(data, st, cal, d + 3, ALT).length, 0, "Aldorf is outside the March");
  assert.equal(W.statesAt(data, st, cal, d + 200, MID).length, 0, "it ends after its days");
});

test("ask today: the date by the timeline's calendar, the events and the day the world began", () => {
  const data = base([ev("e-1", { y: 1100 }, { name: "Aldorf" })]);
  const r = W.ask(data, W.newWorld({ seed: "x", start: D0 - 3 }), cal, D0, ALT, { op: "today" });
  assert.equal(r.text, "World timeline: 12 Brauzeit 2512 by its calendar; 1 event; this world began on 9 Brauzeit 2512.");
});

test("the status line: news here not yet heard, or that the party's place is needed, or the end", () => {
  const data = base([ev("e-1", { y: 2512, m: 9, d: 13 }, { name: "Aldorf" })]);
  const st = W.newWorld({ seed: "x", start: D0 });
  assert.equal(W.statusText(data, st, cal, D0 + 3, ALT), "World: 1 news item here not yet heard by the party (world {op: \"news\"}).");
  assert.equal(W.statusText(data, { ...st, heard: ["e-1"] }, cal, D0 + 3, ALT), "World: no news here the party has not heard.");
  assert.match(W.statusText(data, st, cal, D0 + 3, null), /^World: news reaches the party only once its place is set on the travel maps/);
  assert.equal(W.statusText(data, { ...st, ended: D0 + 1 }, cal, D0 + 3, ALT), "World: the world ended on 13 Brauzeit 2512 (the timeline's end record).");
});

test("the party's spot: the middle of the largest group of PCs on the world sheet", () => {
  const a = [1000, 1000], b = [1010, 1000], c = [3000, 3000];
  assert.deepEqual(W.partySpot([a, b, c], 0.1965), [1005, 1000]);
  assert.deepEqual(W.partySpot([c], 0.1965), c);
  assert.equal(W.partySpot([], 0.1965), null);
  // two alone: the first PC's spot (the order the travel state gives)
  assert.deepEqual(W.partySpot([a, c], 0.1965), a);
});

// ---------- newssheets (world timeline Build 3) ----------
test("ask sheet: a broadsheet of the news known here, in what people say only, biggest first, size 2 and up", () => {
  const data = base([
    ev("e-small", { y: 2512, m: 9, d: 13 }, { name: "Aldorf" }, { size: 1, say: "They say the miller's dog went missing." }),
    ev("e-war", { y: 2512, m: 9, d: 13 }, { name: "Aldorf" }, { size: 3, say: "They say the count marches north, and the roads are full of soldiers.", what: "SECRET GM TRUTH." }),
    ev("e-fair", { y: 2512, m: 9, d: 14 }, { name: "Aldorf" }, { size: 2, say: "People say that the autumn fair is cancelled" }),
  ]);
  const st = W.newWorld({ seed: "x", start: D0 });
  const r = W.ask(data, st, cal, D0 + 5, ALT, { op: "sheet", masthead: "The Aldorf Crier" });
  const lines = r.text.split("\n");
  assert.match(lines[0], /^A newssheet from the news known here \(2 items: e-war, e-fair\)/);
  assert.equal(lines[1], "[handout news-2512-9-17]");
  const end = lines.indexOf("[/handout]");
  const paper = JSON.parse(lines.slice(2, end).join("\n"));
  assert.deepEqual(paper, { title: "The Aldorf Crier, 17 Brauzeit 2512", style: "broadsheet", masthead: "The Aldorf Crier",
    dateline: "17 Brauzeit 2512", headline: "THE COUNT MARCHES NORTH",
    text: "The count marches north, and the roads are full of soldiers.\n\nThe autumn fair is cancelled." });
  assert.ok(!r.text.includes("SECRET"), "never the GM truth");
  assert.equal(lines[end + 1], "> Handout shown to <who>: news-2512-9-17");
  assert.equal(lines[end + 2], 'Then: > Do: DM Helper world {"op": "heard", "ids": ["e-war","e-fair"]}');
  assert.deepEqual(r.state, st, "making a sheet changes nothing: heard is the DM's line once it is handed out");
  // min 1 takes the local news; max cuts; ids picks
  assert.match(W.ask(data, st, cal, D0 + 5, ALT, { op: "sheet", min: 1 }).text, /\(3 items: e-war, e-fair, e-small\)/);
  assert.match(W.ask(data, st, cal, D0 + 5, ALT, { op: "sheet", max: 1 }).text, /\(1 item: e-war\)/);
  assert.match(W.ask(data, st, cal, D0 + 5, ALT, { op: "sheet", ids: ["e-small"] }).text, /\(1 item: e-small\)[\s\S]*"masthead": "The News-Sheet"/);
});

test("ask sheet: nothing to print, an id not known here, no place", () => {
  const data = base([ev("e-small", { y: 2512, m: 9, d: 13 }, { name: "Aldorf" }, { size: 1 })]);
  const st = W.newWorld({ seed: "x", start: D0 });
  assert.match(W.ask(data, st, cal, D0 + 5, ALT, { op: "sheet" }).text, /^World sheet: no news of size 2 or more has reached here/);
  assert.match(W.ask(data, st, cal, D0 + 5, ALT, { op: "sheet", ids: "e-nope" }).text, /^World sheet: e-nope is not news known here now/);
  assert.match(W.ask(data, st, cal, D0 + 5, null, { op: "sheet" }).text, /^World sheet needs the party's place/);
  assert.match(W.ask(data, st, cal, D0 + 5, null, { op: "sheet", at: "Aldorf", min: 1 }).text, /^A newssheet from the news known at Aldorf \(1 item/);
});

test("printed says: the 'They say' is dropped and the sentence closed", () => {
  assert.equal(W.printedSay("They say the bridge fell"), "The bridge fell.");
  assert.equal(W.printedSay("people say that grain is dear!"), "Grain is dear!");
  assert.equal(W.printedSay("A comet was seen."), "A comet was seen.");
});
