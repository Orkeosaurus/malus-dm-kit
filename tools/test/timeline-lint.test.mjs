// Tests for the world timeline's lint (tools/timeline/lint.mjs) and the real data file it checks,
// dm-kit/foundry/timeline.json (thread "Build the living world timeline"). Brief: project-files/briefs/world-timeline.md,
// section 2, step 6. The faults below are made up; the last test runs the lint on the real file.
// Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lint } from "../timeline/lint.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const REAL = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/timeline.json"), "utf8"));

const ev = (id, when, more = {}) => ({ id, when, order: 0, where: { name: "Aldorf" }, size: 2, tags: ["war"],
  what: `made-up ${id} happened.`, say: `they say ${id}.`, adventure: null, src: [{ book: "Made-up Book", ref: "p. 1", tier: 1 }], ...more });
const data = (events, pillars = []) => ({
  version: 1, calendar: REAL.calendar, reach: { 1: 50, 2: 150, 3: 600, 4: 1500, 5: null }, miles_per_px: 0.1965,
  places: { Aldorf: { at: [13495, 8140], aliases: ["Old Aldorf"] }, Port: { at: [12320, 7400] } },
  regions: { "The March": { at: [14030, 6825], miles: 40 } },
  far: { "Far Isle": { gate: "Port", days: 30 } },
  pillars, events,
});
const faults = (d) => lint(d).errors;
const has = (errs, re) => assert.ok(errs.some((e) => re.test(e)), `expected ${re} in:\n${errs.join("\n")}`);

test("a clean made-up timeline passes", () => {
  const d = data([
    ev("e-2512-a", { y: 2512 }),
    ev("e-2513-b", { y: 2513, season: "winter", part: "early" }, { where: { region: "The March", name: "a farm" }, needs: ["e-2512-a", "p-x"] }),
    ev("e-2514-c", { y: 2514, m: 3, d: 12 }, { where: { far: "Far Isle" }, ends: ["p-x"] }),
    ev("e-2515-d", { y: 2515, fest: "geheimnistag" }, { where: { sky: true }, end: true }),
    ev("e-2516-e", { y: 2516 }, { where: { name: "Old Aldorf" } }),
  ], [{ id: "p-x", name: "A made-up thing", kind: "thing", stat: null }]);
  assert.deepEqual(faults(d), []);
});

test("ids: the shape, and each used once", () => {
  const errs = faults(data([ev("e-2512-a", { y: 2512 }), ev("e-2512-a", { y: 2512 }), ev("wrong", { y: 2512 })]));
  has(errs, /e-2512-a: id used twice/);
  has(errs, /wrong: id is not e-<year>-<words>/);
});

test("every date reads on the calendar", () => {
  const errs = faults(data([
    ev("e-2512-a", { y: 2512.5 }), ev("e-2512-b", { y: 2512, m: 13 }), ev("e-2512-c", { y: 2512, m: 1, d: 33 }),
    ev("e-2512-d", { y: 2512, season: "monsoon" }), ev("e-2512-e", { y: 2512, fest: "no such day" }), ev("e-2512-f", { y: 2512, y2: 2510 }),
  ]));
  has(errs, /e-2512-a: when.y is not a whole year/);
  has(errs, /e-2512-b: when.m 13 is not a month/);
  has(errs, /e-2512-c: when.d 33 is not a day of month 1/);        // the first month has 32 days
  has(errs, /e-2512-d: when.season monsoon/);
  has(errs, /e-2512-e: when does not read/);
  has(errs, /e-2512-f: when.y2/);
});

test("every record has a source with book and reference, tier 1 to 4", () => {
  const errs = faults(data([ev("e-2512-a", { y: 2512 }, { src: [] }), ev("e-2512-b", { y: 2512 }, { src: [{ book: "X" }] }),
    ev("e-2512-c", { y: 2512 }, { src: [{ book: "A wiki", ref: "a page", tier: 4 }] }),
    ev("e-2512-d", { y: 2512 }, { src: [{ book: "A blog", ref: "a post", tier: 5 }] })]));
  has(errs, /e-2512-a: no source/);
  has(errs, /e-2512-b: a source needs book and ref/);
  has(errs, /e-2512-d: a source's tier 5 is not 1 to 4/);
  assert.ok(!errs.some((e) => e.includes("e-2512-c")));
});

test("where is a place, a region, a far land, a point or the sky", () => {
  const errs = faults(data([
    ev("e-2512-a", { y: 2512 }, { where: { name: "Nowhere" } }), ev("e-2512-b", { y: 2512 }, { where: { region: "No March" } }),
    ev("e-2512-c", { y: 2512 }, { where: { far: "No Isle" } }), ev("e-2512-d", { y: 2512 }, { where: { at: [1] } }),
    ev("e-2512-e", { y: 2512 }, { where: {} }), ev("e-2512-f", { y: 2512 }, { where: { at: [100, 200] } }),
  ]));
  has(errs, /e-2512-a: place Nowhere/); has(errs, /e-2512-b: region No March/); has(errs, /e-2512-c: far land No Isle/);
  has(errs, /e-2512-d: where.at/); has(errs, /e-2512-e: where names nothing/);
  assert.ok(!errs.some((e) => e.includes("e-2512-f")));
});

test("the length limits: what 300, say 160, signs 200", () => {
  const errs = faults(data([ev("e-2512-a", { y: 2512 }, { what: "x".repeat(301), say: "y".repeat(161), signs: "z".repeat(201) })]));
  has(errs, /what is 301 characters, over 300/); has(errs, /say is 161 characters, over 160/); has(errs, /signs is 201 characters, over 200/);
});

test("links: needs, any and ends exist; no loops; nothing dated before what it needs; one end", () => {
  const errs = faults(data([
    ev("e-2512-a", { y: 2512 }, { needs: ["e-2512-b"] }), ev("e-2512-b", { y: 2512 }, { needs: ["e-2512-a"] }),
    ev("e-2512-c", { y: 2512 }, { any: ["e-9999-gone"], ends: ["e-2512-a"] }),
    ev("e-2510-d", { y: 2510 }, { needs: ["e-2512-c"] }),
    ev("e-2513-e", { y: 2513 }, { end: true }), ev("e-2514-f", { y: 2514 }, { end: true }),
  ]));
  has(errs, /a loop: e-2512-a -> e-2512-b -> e-2512-a/);
  has(errs, /e-2512-c: any names e-9999-gone, which does not exist/);
  has(errs, /e-2512-c: ends names e-2512-a, which is not a pillar/);
  has(errs, /e-2510-d: dated before e-2512-c, which it needs/);
  has(errs, /2 records end the world/);
});

// the branching timeline (#45; brief project-files/briefs/branching-timeline.md, "Design" section 1)
const lean = (on, more = {}) => ({ on, strength: "medium", effect: "smaller", because: "the same made-up lord rides in both.", src: { book: "Made-up Book", ref: "p. 2" }, ...more });

test("leans and an alternative: a clean made-up set passes, and is counted", () => {
  const d = data([ev("e-2512-a", { y: 2512 }), ev("e-2513-b", { y: 2513 }, { needs: ["e-2512-a"], leans: [lean("p-x"), lean("e-2512-c", { strength: "strong", effect: "later", days: 40 })] }),
    ev("e-2512-c", { y: 2512 }, { leans: [lean("e-2512-a", { strength: "loose", effect: "stops" })] }), ev("e-2513-d", { y: 2513 }, { instead: "e-2513-b" })],
  [{ id: "p-x", name: "A made-up thing", kind: "thing", stat: null }]);
  assert.deepEqual(faults(d), []);
  const { counts } = lint(d);
  assert.deepEqual(counts.leans, { total: 3, strong: 1, medium: 1, loose: 1, smaller: 1, later: 1, stops: 1 });
  assert.equal(counts.alternatives, 1);
});

test("leans: each fault is named", () => {
  const one = (l, more = {}) => faults(data([ev("e-2512-a", { y: 2512 }), ev("e-2513-b", { y: 2513 }, { leans: [l], ...more }), ev("e-2520-z", { y: 2520 })],
    [{ id: "p-x", name: "A made-up thing", kind: "thing", stat: null }]));
  has(faults(data([ev("e-2513-b", { y: 2513 }, { leans: "e-2512-a" })])), /e-2513-b: leans is not a list/);
  has(one(lean("e-9999-gone")), /e-2513-b: leans names e-9999-gone, which does not exist/);
  has(one(lean("e-2513-b")), /e-2513-b: leans names itself/);
  has(one(lean("e-2512-a", { strength: "huge" })), /lean on e-2512-a: strength huge is not one of loose, medium, strong/);
  has(one(lean("e-2512-a", { effect: "bigger" })), /lean on e-2512-a: effect bigger is not one of stops, later, smaller/);
  has(one(lean("e-2512-a", { days: 9 })), /lean on e-2512-a: days only goes with later/);
  for (const days of [0, -3, 1.5, "9"]) has(one(lean("e-2512-a", { effect: "later", days })), /lean on e-2512-a: days is not a whole number above 0/);
  has(one(lean("e-2512-a", { because: " " })), /lean on e-2512-a: no because/);
  has(one(lean("e-2512-a", { because: "x".repeat(121) })), /lean on e-2512-a: because is 121 characters, over 120/);
  has(one(lean("e-2512-a", { src: { book: "X" } })), /lean on e-2512-a: src needs book and ref/);
  has(one(lean("e-2512-a", { strength: "strong", effect: "stops" })), /lean on e-2512-a: a strong lean that stops is a strict need/);
  has(one(lean("e-2512-a", { why: "x" })), /lean on e-2512-a: unknown field why/);
  has(one(lean("e-2512-a"), { needs: ["e-2512-a"] }), /both needs and leans on e-2512-a/);
  has(one(lean("p-x"), { any: ["p-x", "e-2512-a"] }), /both needs and leans on p-x/);
  has(one(lean("e-2520-z")), /e-2513-b: dated before e-2520-z, which it leans on/);
  has(faults(data([ev("e-2512-a", { y: 2512 }), ev("e-2513-b", { y: 2513 }, { leans: [lean("e-2512-a"), lean("e-2512-a", { strength: "loose" })] })])), /leans on e-2512-a twice/);
  has(faults(data([ev("e-2512-a", { y: 2512 }, { leans: [lean("e-2512-b")] }), ev("e-2512-b", { y: 2512 }, { needs: ["e-2512-a"] })])), /a loop: e-2512-a -> e-2512-b -> e-2512-a/);
});

test("alternatives: the event it stands in for exists, a book says so, one each, and never the end", () => {
  const errs = faults(data([ev("e-2512-a", { y: 2512 }), ev("e-2512-b", { y: 2512 }, { instead: "e-2512-a" }), ev("e-2512-c", { y: 2512 }, { instead: "e-2512-a" }),
    ev("e-2512-d", { y: 2512 }, { instead: "e-9999-gone" }), ev("e-2512-e", { y: 2512 }, { instead: "e-2512-e" }),
    ev("e-2512-f", { y: 2512 }, { instead: "e-2512-b", src: [{ book: "A wiki", ref: "a page", tier: 4 }] }), ev("e-2512-g", { y: 2512 }, { instead: "e-2512-d", end: true }),
    ev("e-2512-h", { y: 2512 }, { instead: "e-2512-f", needs: ["e-2512-f"] })]));
  has(errs, /e-2512-c: instead names e-2512-a, which already has the alternative e-2512-b/);
  has(errs, /e-2512-d: instead names e-9999-gone, which is not an event/);
  has(errs, /e-2512-e: instead names itself/);
  has(errs, /e-2512-f: an alternative needs a source of tier 1 to 3/);
  has(errs, /e-2512-g: an alternative is not the end record/);
  has(errs, /e-2512-h: both stands in for e-2512-f and needs or leans on it/);
  // what an event leans on may not itself stand in for that event
  has(faults(data([ev("e-2512-a", { y: 2512 }, { leans: [lean("e-2512-b")] }), ev("e-2512-b", { y: 2512 }, { instead: "e-2512-a" })])), /a loop: e-2512-a -> e-2512-b -> e-2512-a/);
});

// the holy days (#191; brief project-files/briefs/holy-days.md)
const holy = (id, more = {}) => ({ id, name: "Bell Day", when: { m: 9, d: 20 }, who: ["baker"], done: "bells are rung", src: [{ book: "Made-up Book", ref: "p. 1" }], ...more });
const feasts = (...holyDays) => ({ ...data([ev("e-2512-a", { y: 2512 })], [{ id: "p-x", name: "A made-up lord", kind: "person", stat: null }]), holyFolk: { baker: "Bakers" }, holyDays });

test("holy days: a clean made-up set passes, and is counted", () => {
  const { errors, counts } = lint(feasts(holy("h-a"), holy("h-b", { when: { fest: "hexensnacht" }, days: 3, join: "many others", where: { name: "Old Aldorf" }, miles: 12, needs: ["p-x"] }),
    holy("h-c", { where: { region: "The March" } })));
  assert.deepEqual(errors, []);
  assert.equal(counts.holyDays, 3);
});

test("holy days: each fault is named", () => {
  const one = (more) => faults(feasts(holy("h-a", more)));
  has(faults(feasts(holy("h-a"), holy("h-a"))), /holy day h-a: id used twice/);
  has(faults(feasts(holy("bell"))), /holy day bell: id is not h-<words>/);
  has(one({ name: "" }), /h-a: no name/);
  has(one({ done: " " }), /h-a: no done/);
  has(one({ why: "x" }), /h-a: unknown field why/);
  for (const when of [{ m: 9 }, { y: 2512, m: 9, d: 2 }, { season: "spring" }, undefined]) has(one({ when }), /h-a: when is not \{m, d\} or \{fest\}/);
  has(one({ when: { m: 9, d: 34 } }), /h-a: when.d 34 is not a day of month 9/);
  has(one({ when: { fest: "no such day" } }), /h-a: when does not read/);
  for (const days of [0, 1, 2.5]) has(one({ days }), /h-a: days is not a whole number above 1/);
  has(one({ who: [] }), /h-a: who is not a list/);
  has(one({ who: ["smith"] }), /h-a: who names smith, which is not in holyFolk/);
  has(one({ where: { name: "Nowhere" } }), /h-a: where is not a place or a region/);
  has(one({ where: { region: "No March" } }), /h-a: where is not a place or a region/);
  has(one({ miles: "far" }), /h-a: miles is not a number/);
  has(one({ where: { name: "Old Aldorf" } }), /h-a: a named place needs miles/);
  has(one({ needs: ["p-nobody"] }), /h-a: needs is not a list of pillars/);
  has(one({ src: [] }), /h-a: no source with book and ref/);
  has(one({ done: "x".repeat(200) }), /h-a: its line does not fit in 240 characters/);
});

test("the real timeline passes the lint", () => {
  const { errors, counts } = lint(REAL);
  assert.deepEqual(errors, []);
  assert.ok(counts.events > 300, `only ${counts.events} events`);
});

test("the real timeline: news needs what folk say, and no book markup or quotes slipped in", () => {
  for (const e of REAL.events) {
    if (e.when.y >= 2500) assert.ok(e.say, `${e.id} has no say`);
    for (const k of ["what", "say", "signs"]) {
      const t = e[k] ?? "";
      assert.ok(!/\[\[|\]\]/.test(t), `${e.id} ${k} carries the finder's date marks`);
      assert.ok(!/["“”]/.test(t), `${e.id} ${k} carries a quotation mark`);
    }
    for (const l of e.leans ?? []) assert.ok(!/["“”]|\[\[|\]\]/.test(l.because), `${e.id}: a lean's because carries a quotation or date mark`);
  }
  assert.ok(/our own words/.test(REAL.about));
});
