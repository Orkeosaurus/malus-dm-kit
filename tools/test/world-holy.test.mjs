// Tests for the holy days (#191, thread "Build holy days"): the festivals in the world timeline's data and the lines
// world-engine.js's days() gives for them. Brief: project-files/briefs/holy-days.md, "How to check it worked", in the cloud.
// The first half runs on a made-up list, the second on the real one (dm-kit/foundry/timeline.json), its dates written
// out here a second time from project-files/research/holy-days.md.
// Run anywhere with Node 18+:  node --test tools/test/world-holy.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const W = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/world-engine.js")).href);
const REAL = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/timeline.json"), "utf8"));
const cal = W.plainCalendar({ months: REAL.calendar.months });
const ALT = REAL.places.Altdorf.at, MID = REAL.places.Middenheim.at;

const src = [{ book: "Made-up Book", ref: "p. 1" }];
const base = (holyDays, extra = {}) => ({
  version: 1, miles_per_px: 0.1965, reach: { 1: 50, 2: 150, 3: 600, 4: 1500, 5: null },
  places: { Aldorf: { at: ALT }, Mittelberg: { at: MID } }, regions: { "The March": { at: MID, miles: 40 } }, far: {}, pillars: [], events: [],
  holyFolk: { everyone: "everyone", baker: "Bakers", Sea: "sailors (the Sea)" }, holyDays, ...extra,
});
const PIE = { id: "h-pie", name: "Pie Week", when: { m: 9, d: 1 }, days: 8, who: ["baker"], join: "many others join in", done: "baking and eating", src };
const BELL = { id: "h-bell", name: "Bell Day", when: { m: 9, d: 20 }, who: ["Sea", "everyone"], done: "bells are rung", src };
const holy = (r) => r.lines.filter((l) => l.startsWith("Holy day"));
// one day at a time, as `pass {days: 1}` does: {day number: [its holy day lines]}, and the state at the end
function walk(data, from, to, party, state = W.newWorld({ seed: "x", start: from })) {
  const got = new Map();
  for (let t = from + 1; t <= to; t++) {
    const r = W.days(data, state, cal, t - 1, t, party);
    state = r.state;
    if (holy(r).length) got.set(t, holy(r));
  }
  return { got, state };
}

test("a holy day is told three days off and on its first day, and not between, after or again", () => {
  const d = cal.day(2513, 9, 1), { got, state } = walk(base([PIE]), d - 10, d + 20, ALT);
  assert.deepEqual([...got], [
    [d - 3, ["Holy day, in 3 days: Pie Week (1 to 8 Brauzeit; Bakers, many others join in): baking and eating. [Made-up Book p. 1]"]],
    [d, ["Holy day, today, day 1 of 8: Pie Week (1 to 8 Brauzeit; Bakers, many others join in): baking and eating. Still talked of the day after it ends. [Made-up Book p. 1]"]],
  ]);
  assert.equal(walk(base([PIE]), d - 10, d + 20, ALT, state).got.size, 0, "the clock set back and run again tells nothing twice");
  const next = cal.day(2514, 9, 1);
  assert.deepEqual([...walk(base([PIE]), d + 20, next + 1, ALT, state).got.keys()], [next - 3, next], "the next year's is told");
});

test("one day long: who keeps it in the words of the data, and talked of tomorrow", () => {
  const d = cal.day(2513, 9, 20), { got } = walk(base([BELL]), d - 1, d, ALT);
  assert.deepEqual(got.get(d), ["Holy day, today: Bell Day (20 Brauzeit; sailors (the Sea), everyone): bells are rung. Still talked of tomorrow. [Made-up Book p. 1]"]);
});

test("a stretch of several days gives one line for a holy day, as it stands at the stretch's end", () => {
  const d = cal.day(2513, 9, 20), run = (from, to) => holy(W.days(base([BELL]), W.newWorld({ seed: "x", start: from }), cal, from, to, ALT));
  assert.match(run(d - 6, d - 1).join("|"), /^Holy day, in 1 day: Bell Day [^|]*$/);
  assert.match(run(d - 6, d).join("|"), /^Holy day, today: Bell Day [^|]*$/);
  assert.match(run(d - 6, d + 1).join("|"), /^Holy day, yesterday: Bell Day [^|]* Still talked of today\. [^|]*$/);
  assert.deepEqual(run(d - 3, d + 2), ["Holy days gone by in these 5 days: Bell Day."], "no longer talked of: by name only");
  assert.deepEqual(run(d, d + 5), [], "one that was over before the stretch began is not told");
  // told once on the way, it is never told as coming again when the clock is set back
  const r = W.days(base([BELL]), W.newWorld({ seed: "x", start: d - 6 }), cal, d - 6, d, ALT);
  assert.deepEqual(holy(W.days(base([BELL]), r.state, cal, d - 5, d - 3, ALT)), []);
});

test("one that is under way when the world begins is told once, with the day it is on", () => {
  const d = cal.day(2513, 9, 1), { got } = walk(base([PIE]), d + 2, d + 12, ALT);
  assert.deepEqual([...got.keys()], [d + 3]);
  assert.match(got.get(d + 3)[0], /^Holy day, today, day 4 of 8: Pie Week /);
});

test("a long pass over several: the last two days' worth in full, the others by name", () => {
  const names = ["One", "Two", "Three"].map((n, k) => ({ ...BELL, id: `h-${n.toLowerCase()}`, name: `Feast ${n}`, when: { m: 9, d: 5 + 10 * k } }));
  const data = base([...names, { ...BELL, id: "h-four", name: "Feast Four", when: { m: 9, d: 27 } }]);
  const from = cal.day(2513, 9, 1), to = cal.day(2513, 9, 26);
  const r = W.days(data, W.newWorld({ seed: "x", start: from }), cal, from, to, ALT), got = holy(r);
  assert.match(got[0], /^Holy day, yesterday: Feast Three \(25 Brauzeit; /);
  assert.match(got[1], /^Holy day, in 1 day: Feast Four /);
  assert.equal(got[2], "Holy days gone by in these 25 days: Feast One; Feast Two.");
  assert.equal(got.length, 3);
  assert.equal(walk(data, from, to, ALT, r.state).got.size, 0, "those by name are told too");
  const many = base([...Array(12)].map((_, k) => ({ ...BELL, id: `h-n${k}`, name: `Feast ${k}`, when: { m: 9, d: 2 + k } })));
  assert.deepEqual(holy(W.days(many, W.newWorld({ seed: "x", start: from }), cal, from, from + 390, ALT)),
    [`Holy days gone by in these 390 days: ${[...Array(12)].map((_, k) => `Feast ${k}`).join("; ")}.`], "every one is named, and once");
});

test("one place's own day is told near it only, and never with no place set; the others are told anywhere", () => {
  const own = { ...BELL, id: "h-own", name: "Founding of Mittelberg", where: { name: "Mittelberg" }, miles: 12 };
  const march = { ...BELL, id: "h-march", name: "March Day", where: { region: "The March" } };
  const d = cal.day(2513, 9, 20), names = (party) => (walk(base([BELL, own, march]), d - 1, d, party).got.get(d) ?? []).map((l) => l.match(/: ([^(]+) \(/)[1]);
  const east = (m) => [MID[0] + m / 0.1965, MID[1]];
  assert.deepEqual(names(MID), ["Bell Day", "Founding of Mittelberg", "March Day"]);
  assert.deepEqual(names(east(11)), ["Bell Day", "Founding of Mittelberg", "March Day"]);
  assert.deepEqual(names(east(30)), ["Bell Day", "March Day"]);
  assert.deepEqual(names(ALT), ["Bell Day"]);
  assert.deepEqual(names(null), ["Bell Day"]);
});

test("a day that hangs on a person is kept only while that person is there", () => {
  const lord = { ...BELL, needs: ["p-lord"] }, d = cal.day(2513, 9, 20);
  const data = base([lord], { pillars: [{ id: "p-lord", name: "A lord", kind: "person" }] });
  const told = (dt, st = {}) => walk(dt, d - 1, d, ALT, { ...W.newWorld({ seed: "x", start: d - 1 }), ...st }).got.size;
  assert.equal(told(data), 1);
  assert.equal(told(data, { gone: { "p-lord": { day: d - 9, why: "x" } } }), 0);
  const dies = { id: "e-2513-dies", when: { y: 2513, m: 9, d: 2 }, where: { name: "Aldorf" }, size: 1, what: "x", say: "x", ends: ["p-lord"], src };
  assert.equal(told({ ...data, events: [dies] }), 0);
});

test("a holy day takes none of the day's three news places", () => {
  const d = cal.day(2513, 9, 20);
  const news = [1, 2, 3, 4].map((k) => ({ id: `e-2513-${k}`, when: { y: 2513, m: 9, d: 20 }, where: { at: [ALT[0] + 100, ALT[1]] }, size: 1, what: `w${k}`, say: `s${k}`, src: [{ ...src[0], tier: 1 }] }));
  const at = W.days(base([BELL], { events: news }), W.newWorld({ seed: "x", start: d }), cal, d, d + 1, ALT);
  const on = W.days(base([{ ...BELL, when: { m: 9, d: 21 } }], { events: news }), W.newWorld({ seed: "x", start: d }), cal, d, d + 1, ALT);
  const count = (r) => r.lines.filter((l) => l.startsWith("World news")).length;
  assert.equal(count(at), 3);
  assert.equal(count(on), 3);
  assert.equal(holy(on).length, 1);
});

test("with a line that is told comes one on how to play it, once for them all, and none with names alone", () => {
  const d = cal.day(2513, 9, 20), two = base([BELL, { ...BELL, id: "h-two", name: "Second Bell" }]);
  const run = (from, to) => W.days(two, W.newWorld({ seed: "x", start: from }), cal, from, to, ALT).lines;
  for (const lines of [run(d - 4, d - 3), run(d - 1, d)]) {
    assert.equal(lines.length, 3);
    assert.equal(lines[2], W.HOLY_PLAY);
  }
  assert.deepEqual(run(d - 2, d - 1).slice(2), [W.HOLY_PLAY]);
  assert.deepEqual(run(d - 3, d + 4), ["Holy days gone by in these 7 days: Bell Day; Second Bell."]);
  assert.ok(W.HOLY_PLAY.length <= W.LINE_MAX);
});

test("a new party is told again; the world's date stays", () => {
  const d = cal.day(2513, 9, 20), { state } = walk(base([BELL]), d - 5, d - 2, ALT);
  const r = W.ask(base([BELL]), state, cal, d - 2, ALT, { op: "newparty" });
  assert.equal(walk(base([BELL]), d - 2, d - 1, ALT, r.state).got.size, 1);
});

// ---------- the real list ----------
// [first day, days, name as it begins in the line, where]: from project-files/research/holy-days.md, by hand
const M = { nachexen: 1, pflugzeit: 3, sigmarzeit: 4, vorgeheim: 6, nachgeheim: 7, erntezeit: 8, brauzeit: 9, vorhexen: 12 };
const LIST = [
  ["hexenstag", 1, "Hexenstag"], ["hexenstag", 1, "Smednir's day"],
  [[M.nachexen, 1], 1, "Year Blessing"], [[M.nachexen, 1], 1, "Jahrsegen", "Middenheim"],
  ["mitterfruhl", 1, "Mitterfruhl"], ["mitterfruhl", 1, "Materfran"], ["mitterfruhl", 1, "Kampagnenstart", "Middenheim"], ["mitterfruhl", 1, "Manhavok's plays", "Stirland"],
  [[M.pflugzeit, 33], 1, "Barrel Making"],
  [[M.sigmarzeit, 1], 1, "Annexation Day", "Middenheim"],
  [[M.sigmarzeit, 28], 1, "Sigmarday"], [[M.sigmarzeit, 28], 1, "Sigmartag", "Middenheim"],
  ["sonnstill", 1, "Sonnstill"], ["sonnstill", 1, "Zhomerstikul"], ["sonnstill", 1, "Arturtag", "Middenheim"],
  [[M.vorgeheim, 33], 1, "Geheimnisnacht"], [[M.vorgeheim, 33], 1, "First Quaff"],
  [[M.nachgeheim, 25], 3, "Königezeit", "Middenheim"],
  [[M.erntezeit, 1], 8, "Pie Week"],
  ["mittherbst", 1, "Mittherbst"], ["mittherbst", 1, "Materhazt"], ["mittherbst", 1, "Endeder Kampagne", "Middenheim"],
  [[M.brauzeit, 33], 1, "Second Breech"],
  ["mondstille", 1, "Mondstille"], ["mondstille", 1, "Hochwinter", "Middenheim"],
  [[M.vorhexen, 33], 1, "Hexensnacht"], [[M.vorhexen, 33], 1, "Keg End"],
];
const first = (y, at) => (Array.isArray(at) ? cal.day(y, ...at) : cal.fest(y, at));
// what each day of the walk must tell: {day: ["in 3 days <name>" or "today <name>"]}
function wanted(from, to, where) {
  const want = {};
  const put = (d, s) => { if (d > from && d <= to) (want[d] ??= []).push(s); };
  for (let y = 2511; y <= 2515; y++) for (const [at, , name, own] of LIST) {
    if (own && own !== where) continue;
    put(first(y, at) - 3, `in 3 days ${name}`);
    put(first(y, at), `today ${name}`);
  }
  for (const k of Object.keys(want)) want[k].sort();
  return want;
}
function told(got) {
  const out = {};
  for (const [d, lines] of got) out[d] = lines.map((l) => {
    const name = l.replace(/^Holy day, [^:]+: /, ""), own = LIST.map((x) => x[2]).filter((n) => name.startsWith(n)).sort((a, b) => b.length - a.length)[0];
    return `${/^Holy day, (in 3 days|today)/.exec(l)?.[1]} ${own}`;
  }).sort();
  return out;
}

for (const [label, spot, where] of [["a town in the Empire", ALT, null], ["Middenheim", MID, "Middenheim"], ["Stirland", REAL.regions.Stirland.at, "Stirland"]]) {
  test(`the real list: each day gives its line on the right days and no other, in ${label}, over two turns of the year`, () => {
    const from = cal.day(2512, 9, 20), to = cal.day(2514, 9, 20);
    const { got } = walk({ ...REAL, events: [], pillars: REAL.pillars }, from, to, spot);
    assert.deepEqual(told(got), wanted(from, to, where));
  });
}

test("the real list: every line fits whole, with its book and page, and the brief's own example reads as the brief has it", () => {
  const d = cal.day(2513, M.erntezeit, 1), pie = walk({ ...REAL, events: [] }, d - 4, d - 3, ALT).got.get(d - 3);
  assert.deepEqual(pie, ["Holy day, in 3 days: Pie Week (1 to 8 Erntezeit; Halflings, many humans join in): baking and eating. [2e p. 174; Core p. 154]"]);
  assert.equal(REAL.holyDays.length, LIST.length);
  for (const h of REAL.holyDays) for (const k of [-3, 0, (h.days ?? 1) - 1, h.days ?? 1]) {
    const a = W.windowOf({ ...h.when, y: 2513 }, cal)[0], l = W.holyLine(h, REAL, cal, a, a + k);
    assert.ok(l.length <= W.LINE_MAX && !l.includes("…"), `${h.id}: ${l.length} characters: ${l}`);
    assert.match(l, /\[[^\]]+ (p\.|pp\.|page) [^\]]+\]$/);
  }
});

test("the real list: on the two nights of both moons folk stay in after dark, and the line says why", () => {
  for (const n of ["Hexensnacht", "Geheimnisnacht"]) {
    const h = REAL.holyDays.find((x) => x.name.startsWith(n));
    assert.match(h.done, /both moons full/);
    assert.match(h.done, /stay in after dark/);
  }
});

test("the real list: where the books differ on Sigmar's day, Core's date is used and the line says so", () => {
  const h = REAL.holyDays.find((x) => x.name.startsWith("Sigmarday"));
  assert.deepEqual(h.when, { m: M.sigmarzeit, d: 28 });
  assert.match(h.done, /18 Sigmarzeit/);
});

test("the timeline's list is the source file's, as build-timeline.py --holy writes it", () => {
  const list = JSON.parse(readFileSync(path.join(ROOT, "tools/timeline/holy-days.json"), "utf8"));
  assert.deepEqual(REAL.holyFolk, list.folk);
  assert.deepEqual(REAL.holyDays, list.days);
});
