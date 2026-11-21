// Tests for the world timeline's engine, malus-narrator/world-engine.js (thread "Build the living world timeline").
// Brief: project-files/briefs/world-timeline.md, "How to check it worked", in the cloud. A made-up timeline on the
// Imperial calendar's shape (400 days, six festival days), with two real world-sheet points 280 miles apart.
// Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const W = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/world-engine.js")).href);

const M = (name, days, fest = false) => ({ name, days, fest });
const cal = W.plainCalendar({ months: [
  M("Hexenstag", 1, true), M("Nachexen", 32), M("Jahrdrung", 33), M("Mitterfruhl", 1, true), M("Pflugzeit", 33),
  M("Sigmarzeit", 33), M("Sonnstill", 1, true), M("Sommerzeit", 33), M("Vorgeheim", 33), M("Geheimnistag", 1, true),
  M("Nachgeheim", 32), M("Erntezeit", 33), M("Mittherbst", 1, true), M("Brauzeit", 33), M("Kaldezeit", 33),
  M("Mondstille", 1, true), M("Ulriczeit", 33), M("Vorhexen", 33)] });
const ALT = [13495, 8140], MID = [14030, 6825];
const base = (events, extra = {}) => ({
  version: 1, miles_per_px: 0.1965,
  reach: { 1: 50, 2: 150, 3: 600, 4: 1500, 5: null },
  places: { Aldorf: { at: ALT }, Mittelberg: { at: MID }, "Near Mill": { at: [ALT[0] + 100, ALT[1]] } },
  regions: { "The March": { at: MID, miles: 40 } },
  far: { "Far Isle": { gate: "Aldorf", days: 30 } },
  pillars: [], events, ...extra,
});
const ev = (id, when, where, more = {}) => ({ id, when, where, size: 2, what: `made-up ${id} happened.`, say: `they say ${id}.`,
  src: [{ book: "Made-up Book", ref: "p. 1", tier: 1 }], ...more });
const day = (y, m, d) => cal.day(y, m, d);

test("the calendar shape: 400 days, festival days between months", () => {
  assert.equal(cal.yearDays(), 400);
  assert.equal(cal.day(2512, 1, 1), cal.start(2512) + 1);
  assert.equal(cal.fest(2512, "mitterfruhl"), cal.day(2512, 2, 33) + 1);
  assert.deepEqual(cal.ymd(cal.day(2512, 9, 12)), { y: 2512, m: 9, d: 12 });
});

test("windows: each season runs from its festival to the day before the next season's", () => {
  assert.deepEqual(W.windowOf({ y: 2523, season: "spring" }, cal), [cal.fest(2523, "mitterfruhl"), cal.fest(2523, "sonnstill") - 1]);
  assert.deepEqual(W.windowOf({ y: 2523, season: "summer" }, cal), [cal.fest(2523, "sonnstill"), cal.fest(2523, "mittherbst") - 1]);
  assert.deepEqual(W.windowOf({ y: 2523, season: "autumn" }, cal), [cal.fest(2523, "mittherbst"), cal.fest(2523, "mondstille") - 1]);
  // winter of Y begins in Y and runs across the year's end
  const [a, b] = W.windowOf({ y: 2523, season: "winter" }, cal);
  assert.equal(a, cal.fest(2523, "mondstille"));
  assert.equal(b, cal.fest(2524, "mitterfruhl") - 1);
  assert.ok(cal.ymd(b).y === 2524);
  // unless the record says it is the winter at the start of the year
  assert.deepEqual(W.windowOf({ y: 2524, season: "winter", part: "start of year" }, cal), [a, b]);
});

test("windows: thirds, months, festivals, a year alone and a range", () => {
  const [a, b] = W.windowOf({ y: 2525, season: "summer" }, cal);
  const e = W.windowOf({ y: 2525, season: "summer", part: "early" }, cal);
  const m = W.windowOf({ y: 2525, season: "summer", part: "mid" }, cal);
  const l = W.windowOf({ y: 2525, season: "summer", part: "late" }, cal);
  assert.equal(e[0], a); assert.equal(l[1], b);
  assert.equal(m[0], e[1] + 1); assert.equal(l[0], m[1] + 1);
  assert.deepEqual(W.windowOf({ y: 2512, m: 9 }, cal), [day(2512, 9, 1), day(2512, 9, 33)]);
  assert.deepEqual(W.windowOf({ y: 2512, m: 9, d: 12 }, cal), [day(2512, 9, 12), day(2512, 9, 12)]);
  assert.deepEqual(W.windowOf({ y: 2512, fest: "geheimnisnacht" }, cal), [cal.fest(2512, "geheimnistag") - 1, cal.fest(2512, "geheimnistag") - 1]);
  assert.deepEqual(W.windowOf({ y: 2519 }, cal), [cal.start(2519), cal.start(2520) - 1]);
  assert.deepEqual(W.windowOf({ y: 2516, y2: 2517 }, cal), [cal.start(2516), cal.start(2517) - 1]);
  const late = W.windowOf({ y: 2512, part: "late" }, cal);
  assert.ok(late[0] > cal.start(2512) + 260 && late[1] === cal.start(2513) - 1);
});

test("the hidden day: the same seed gives the same day, inside the window", () => {
  const data = base([ev("e-a", { y: 2519 }, { name: "Aldorf" })]);
  const one = W.rolledDays(data, { seed: "abc" }, cal).day["e-a"];
  assert.equal(W.rolledDays(data, { seed: "abc" }, cal).day["e-a"], one);
  assert.ok(one >= cal.start(2519) && one < cal.start(2520));
  const others = new Set(["s1", "s2", "s3", "s4", "s5"].map((s) => W.rolledDays(data, { seed: s }, cal).day["e-a"]));
  assert.ok(others.size > 1, "another world rolls another day");
});

test("the hidden day: events sharing a window keep the book's order; nothing on or before what it needs", () => {
  const evs = [0, 1, 2, 3, 4].map((k) => ev(`e-${k}`, { y: 2520, season: "spring" }, { name: "Aldorf" }, { order: 4 - k }));
  for (const seed of ["a", "b", "c", "d"]) {
    const d = W.rolledDays(base(evs), { seed }, cal).day;
    const byOrder = [...evs].sort((x, y) => x.order - y.order).map((e) => d[e.id]);
    assert.deepEqual(byOrder, [...byOrder].sort((x, y) => x - y), `seed ${seed}`);
  }
  const data = base([ev("e-first", { y: 2520, m: 5, d: 20 }, { name: "Aldorf" }),
    ev("e-then", { y: 2520, m: 5 }, { name: "Aldorf" }, { needs: ["e-first"] })]);
  for (const seed of ["a", "b", "c", "d", "e", "f"]) {
    const P = W.plan(data, { seed }, cal);
    assert.ok(P.days["e-then"] > P.days["e-first"]);
    assert.ok(P.happens.has("e-then"));
  }
});

test("news: Altdorf to Middenheim is about 280 miles and takes six days at 48 miles a day", () => {
  assert.equal(Math.round(W.miles(base([]), ALT, MID)), 279);
  const d0 = day(2512, 9, 12);
  const data = base([ev("e-mid", { y: 2512, m: 9, d: 13 }, { name: "Mittelberg" }, { size: 3 })]);
  const st = { seed: "x", start: d0 };
  const r5 = W.days(data, st, cal, d0, d0 + 6, ALT);           // it happens on d0+1; six days later is d0+7
  assert.equal(r5.lines.filter((l) => l.startsWith("World news")).length, 0);
  const r6 = W.days(data, r5.state, cal, d0 + 6, d0 + 7, ALT);
  const news = r6.lines.filter((l) => l.startsWith("World news"));
  assert.equal(news.length, 1);
  assert.match(news[0], /e-mid, 6 days old, from 279 miles north\)/);
  assert.match(news[0], /People say: "they say e-mid\."/);
  assert.match(news[0], /GM truth: made-up e-mid happened\./);
  assert.ok(news[0].length <= 240);
  // told once: never again
  const r7 = W.days(data, r6.state, cal, d0 + 7, d0 + 20, ALT);
  assert.equal(r7.lines.filter((l) => l.includes("e-mid")).length, 0);
});

test("news: reach stops it, the sky is seen at once, far lands only at the biggest sizes", () => {
  const d0 = day(2512, 9, 12);
  const data = base([
    ev("e-small", { y: 2512, m: 9, d: 13 }, { name: "Mittelberg" }, { size: 1 }),
    ev("e-sky", { y: 2512, m: 9, d: 13 }, { sky: true }, { size: 4 }),
    ev("e-far3", { y: 2512, m: 9, d: 13 }, { far: "Far Isle" }, { size: 3 }),
    ev("e-far4", { y: 2512, m: 9, d: 13 }, { far: "Far Isle" }, { size: 4 }),
  ]);
  const r = W.days(data, { seed: "x", start: d0 }, cal, d0, d0 + 2, ALT);
  assert.ok(r.lines.some((l) => l.includes("e-sky") && l.includes("in the sky")));
  assert.ok(!r.lines.some((l) => l.includes("e-small")));
  const later = W.days(data, r.state, cal, d0 + 2, d0 + 40, ALT);
  assert.ok(!later.lines.some((l) => l.includes("e-small")), "a local event 280 miles off never reaches");
  assert.ok(!later.lines.some((l) => l.includes("e-far3")));
  assert.ok(later.lines.some((l) => l.includes("e-far4")), "size 4 from a far land arrives after its sea days");
});

test("news: at most three lines a day, biggest first; the rest are held and come after", () => {
  const d0 = day(2512, 9, 12);
  const evs = [1, 2, 3, 4, 5].map((k) => ev(`e-${k}`, { y: 2512, m: 9, d: 13 }, { name: "Near Mill" }, { size: k <= 2 ? 3 : 2 }));
  const party = [ALT[0] + 100 + 30 / 0.1965, ALT[1]];           // 30 miles from the mill: word takes a day
  const r = W.days(base(evs), { seed: "x", start: d0 }, cal, d0, d0 + 2, party);
  const news = r.lines.filter((l) => l.startsWith("World news"));
  assert.equal(news.length, 3);
  assert.ok(news[0].includes("e-1") || news[0].includes("e-2"));
  assert.ok(news[1].includes("e-1") || news[1].includes("e-2"));
  assert.equal(r.held, 2);
  assert.ok(r.lines.some((l) => /2 more news items held/.test(l)));
  const next = W.days(base(evs), r.state, cal, d0 + 2, d0 + 3, party);
  assert.equal(next.lines.filter((l) => l.startsWith("World news")).length, 2);
});

test("news: a stretch of more than seven days gives one summary of at most twelve lines", () => {
  const d0 = day(2512, 9, 1);
  const evs = Array.from({ length: 20 }, (_, k) => ev(`e-${k}`, { y: 2512, m: 9, d: 2 + k }, { name: "Near Mill" }));
  const r = W.days(base(evs), { seed: "x", start: d0 }, cal, d0, d0 + 30, [ALT[0] + 600, ALT[1]]);
  assert.match(r.lines[0], /^World, 30 days in short: 12 lines, 8 more held/);
  assert.equal(r.lines.length, 13);
  const asked = W.newsAt(base(evs), r.state, cal, d0 + 30, [ALT[0] + 600, ALT[1]]);
  assert.equal(asked.length, 8);
});

test("coming: within three days and a day's travel, once, with the book's signs; then 'today, here'", () => {
  const d0 = day(2512, 9, 12);
  const data = base([ev("e-raid", { y: 2512, m: 9, d: 14 }, { name: "Near Mill" }, { signs: "smoke on the hills." })]);
  const party = [ALT[0] + 100 + 20 / 0.1965, ALT[1]];              // 20 miles east of the mill
  const r = W.days(data, { seed: "x", start: d0 }, cal, d0, d0 + 1, party);
  const coming = r.lines.filter((l) => l.startsWith("World, coming"));
  assert.equal(coming.length, 1);
  assert.match(coming[0], /coming in 1 day, 20 miles west at Near Mill/);
  assert.match(coming[0], /Signs: smoke on the hills\./);
  const again = W.days(data, r.state, cal, d0 + 1, d0 + 3, party);        // it happens on d0 + 2, word comes a day later
  assert.ok(!again.lines.some((l) => l.startsWith("World, coming")));
  assert.ok(again.lines.some((l) => l.includes("e-raid") && l.startsWith("World news")));
  const here = W.days(data, { seed: "x", start: d0 }, cal, d0, d0 + 3, [ALT[0] + 100, ALT[1]]);
  assert.ok(here.lines.some((l) => l.startsWith("World, today, here (e-raid)")));
});

test("anniversaries: a day-exact past event of size 3 on its date, at most one a day, last of the day's lines", () => {
  const d0 = day(2512, 9, 10);
  const data = base([
    ev("e-old", { y: 2302, m: 9, d: 12 }, { name: "Mittelberg" }, { size: 3 }),
    ev("e-old2", { y: 2400, m: 9, d: 12 }, { name: "Mittelberg" }, { size: 4 }),
    ev("e-small", { y: 2300, m: 9, d: 13 }, { name: "Mittelberg" }, { size: 1 }),
    ev("e-now", { y: 2512, m: 9, d: 11 }, { name: "Near Mill" }),
  ]);
  const r = W.days(data, { seed: "x", start: d0 }, cal, d0, d0 + 4, [ALT[0] + 100 + 30 / 0.1965, ALT[1]]);
  const on = r.lines.filter((l) => l.startsWith("On this day"));
  assert.equal(on.length, 1);
  assert.match(on[0], /^On this day in (2302|2400): made-up e-old2? happened\./);
  const i = r.lines.findIndex((l) => l.startsWith("On this day"));
  assert.ok(r.lines.slice(0, i).some((l) => l.includes("e-now")), "the anniversary comes last in its day");
});

test("history: by place (within 30 miles, then wider), by year or range, by a word", () => {
  const data = base([
    ev("e-a", { y: 1100 }, { name: "Aldorf" }),
    ev("e-b", { y: 1200 }, { name: "Near Mill" }),
    ev("e-c", { y: 1300 }, { name: "Mittelberg" }, { names: ["Duke Made-up"] }),
    ev("e-d", { y: 1400 }, { region: "The March" }),
    ev("e-adv", { y: 1250 }, { name: "Aldorf" }, { adventure: "A Made-up Adventure" }),
  ]);
  const today = day(2512, 9, 12);
  const st = { seed: "x", start: today };
  const h = W.history(data, st, cal, today, { place: "Aldorf" });
  assert.equal(h.lines.length, 2);
  assert.match(h.lines[0], /^1200 \(e-b\): made-up e-b happened\. \[Made-up Book p\. 1\]$/);
  assert.ok(!h.lines.some((l) => l.includes("e-adv")), "an adventure's plot waits for the party");
  const wide = W.history(data, st, cal, today, { at: [MID[0] + 500, MID[1]] });
  assert.match(wide.note, /within 60/);            // the region's edge is 58 miles off
  assert.equal(W.history(data, st, cal, today, { year: 1250, y2: 1350 }).lines.length, 1);
  assert.equal(W.history(data, st, cal, today, { about: "duke made-up" }).lines[0].includes("e-c"), true);
  assert.match(W.history(data, st, cal, today, { place: "Nowhere" }).note, /no place called Nowhere/);
});

test("the plan: gone and avert cancel what depends on them, restore brings it back, a delay moves the chain", () => {
  const data = base([
    ev("e-rise", { y: 2516 }, { name: "Mittelberg" }, { needs: ["p-lord"] }),
    ev("e-war", { y: 2518 }, { name: "Mittelberg" }, { needs: ["e-rise", "p-lord"] }),
    ev("e-end", { y: 2528, season: "autumn" }, { sky: true }, { needs: ["e-war"], end: true, size: 5 }),
    ev("e-other", { y: 2518 }, { name: "Aldorf" }, { any: ["e-war", "e-rise"] }),
  ], { pillars: [{ id: "p-lord", name: "A made-up warlord", kind: "person" }] });
  const st = { seed: "x", start: day(2512, 9, 12) };
  const all = W.plan(data, st, cal);
  assert.ok(["e-rise", "e-war", "e-end", "e-other"].every((id) => all.happens.has(id)));
  const gone = W.plan(data, { ...st, gone: { "p-lord": day(2515, 1, 1) } }, cal);
  assert.ok(!gone.happens.has("e-rise") && !gone.happens.has("e-war") && !gone.happens.has("e-end") && !gone.happens.has("e-other"));
  assert.match(gone.why["e-war"], /needs/);
  const averted = W.plan(data, { ...st, averted: { "e-war": { why: "made-up" } } }, cal);
  assert.ok(averted.happens.has("e-rise") && !averted.happens.has("e-war") && !averted.happens.has("e-end"));
  assert.ok(averted.happens.has("e-other"), "any: one of them is enough");
  const late = W.plan(data, { ...st, delayed: { "e-war": 400 } }, cal);
  assert.equal(late.days["e-war"], all.days["e-war"] + 400);
  assert.ok(late.days["e-end"] >= all.days["e-end"] + 400);
  // what already happened in a running world is never undone
  const kept = W.plan(data, { ...st, done: ["e-rise"], gone: { "p-lord": day(2517, 1, 1) } }, cal);
  assert.ok(kept.happens.has("e-rise") && !kept.happens.has("e-war"));
});

test("the end comes once, and the world state says so", () => {
  const data = base([ev("e-end", { y: 2513, m: 1, d: 5 }, { sky: true }, { end: true, size: 5 })]);
  const d0 = day(2513, 1, 1);
  const r = W.days(data, { seed: "x", start: d0 }, cal, d0, d0 + 10, ALT);
  assert.equal(r.lines.filter((l) => l.startsWith("World: the world has ended")).length, 1);
  assert.equal(r.state.ended, day(2513, 1, 5));
  const again = W.days(data, r.state, cal, d0 + 10, d0 + 20, ALT);
  assert.equal(again.lines.filter((l) => l.startsWith("World: the world has ended")).length, 0);
});

test("events before the world started happened by the book and are never news", () => {
  const d0 = day(2512, 9, 12);
  const data = base([ev("e-past", { y: 2512, m: 9, d: 1 }, { name: "Aldorf" }, { needs: ["e-never"] }),
    ev("e-never", { y: 2600 }, { name: "Aldorf" })]);
  const P = W.plan(data, { seed: "x", start: d0 }, cal);
  assert.ok(P.happens.has("e-past"));
  const r = W.days(data, { seed: "x", start: d0 }, cal, d0, d0 + 5, ALT);
  assert.equal(r.lines.length, 0);
  assert.equal(W.unheard(data, r.state, cal, d0 + 5, ALT), 0);
});

test("heard: news the party has heard is marked, and the unheard count drops", () => {
  const d0 = day(2512, 9, 12);
  const data = base([ev("e-1", { y: 2512, m: 9, d: 13 }, { name: "Aldorf" }), ev("e-2", { y: 2512, m: 9, d: 14 }, { name: "Aldorf" })]);
  const r = W.days(data, { seed: "x", start: d0 }, cal, d0, d0 + 5, ALT);
  assert.equal(W.unheard(data, r.state, cal, d0 + 5, ALT), 2);
  const st = { ...r.state, heard: ["e-1"] };
  assert.equal(W.unheard(data, st, cal, d0 + 5, ALT), 1);
  assert.ok(W.newsAt(data, st, cal, d0 + 5, ALT).some((n) => n.id === "e-1" && n.line.startsWith("(heard) ")));
});
