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
  }
  assert.ok(/our own words/.test(REAL.about));
});
