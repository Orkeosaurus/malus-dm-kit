// Tests for the branching timeline, malus-narrator/world-engine.js's plan with leans and ripples, and what the DM's marks
// answer (branching timeline #45, thread "Build the branching timeline").
// Brief: project-files/briefs/branching-timeline.md, "How to check it worked", in the cloud. Made-up chains on the
// Imperial calendar's shape, with two real world-sheet points 280 miles apart.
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
  M("Sigmarzeit", 33), M("Sonnstill", 1, true), M("Sommerzeit", 33), M("Vorgeheim", 33), M("Geheimnistag", 1, true),
  M("Nachgeheim", 32), M("Erntezeit", 33), M("Mittherbst", 1, true), M("Brauzeit", 33), M("Kaldezeit", 33),
  M("Mondstille", 1, true), M("Ulriczeit", 33), M("Vorhexen", 33)];
const cal = W.plainCalendar({ months: MONTHS });
const ALT = [13495, 8140], MID = [14030, 6825];
const base = (events, extra = {}) => ({
  version: 1, miles_per_px: 0.1965, calendar: { months: MONTHS },
  reach: { 1: 50, 2: 150, 3: 600, 4: 1500, 5: null },
  places: { Aldorf: { at: ALT }, Mittelberg: { at: MID } },
  regions: { "The March": { at: MID, miles: 40 } },
  far: {}, pillars: [], events, ...extra,
});
const ev = (id, when, more = {}) => ({ id, when, where: { name: "Mittelberg" }, size: 3, what: `made-up ${id} happened.`,
  say: `they say ${id}.`, src: [{ book: "Made-up Book", ref: "p. 1", tier: 1 }], ...more });
const lean = (on, strength, effect, more = {}) => ({ on, strength, effect, because: "a made-up tie.", src: { book: "Made-up Book", ref: "p. 2" }, ...more });
const day = (y, m, d) => cal.day(y, m, d);
const D0 = day(2512, 9, 12);           // 12 Brauzeit 2512, the campaign's start
const world = (seed = "x", more = {}) => ({ ...W.newWorld({ seed, start: D0 }), ...more });
const mark = (d = D0) => ({ day: d, why: "made-up" });
const plan = (data, st) => W.plan(data, st, cal);
// a seed whose roll for `id` leaning on `on` is one of `wanted` (0, 1 or 2): loose carries on 0, medium on 0 and 1
const rollOf = (seed, id, on) => W.hash(`${seed}|ripple|${id}|${on}`) % 3;
const seedWith = (id, on, wanted) => { for (let k = 0; ; k++) if (wanted.includes(rollOf(`s${k}`, id, on))) return `s${k}`; };

test("a strong lean on an averted event always carries: the event that leans is one size smaller, at step 1", () => {
  const data = base([ev("e-a", { y: 2513 }), ev("e-b", { y: 2514 }, { leans: [lean("e-a", "strong", "smaller")] })]);
  const book = plan(data, world());
  assert.equal(book.size["e-b"], 3);
  assert.deepEqual(book.changed, {});
  const P = plan(data, world("x", { averted: { "e-a": mark() } }));
  assert.ok(P.happens.has("e-b"));
  assert.equal(P.size["e-b"], 2);
  assert.equal(P.days["e-b"], book.days["e-b"]);
  assert.deepEqual(P.changed["e-b"].smaller, { by: "e-a", step: 1, through: "strong", on: "e-a", day: D0 });
  assert.equal(P.changed["e-a"].stopped.step, 0);
});

test("the odds: over 3,000 worlds a strong lean always carries, a medium one 2 in 3, a loose one 1 in 3", () => {
  const data = base([ev("e-a", { y: 2513 }), ...["strong", "medium", "loose"].map((s) => ev(`e-${s}`, { y: 2514 }, { leans: [lean("e-a", s, "smaller")] }))]);
  const n = { strong: 0, medium: 0, loose: 0 };
  for (let k = 0; k < 3000; k++) {
    const P = plan(data, world(`seed ${k}`, { averted: { "e-a": mark() } }));
    for (const s of Object.keys(n)) if (P.changed[`e-${s}`]) n[s]++;
  }
  assert.equal(n.strong, 3000);
  assert.ok(Math.abs(n.medium / 3000 - 2 / 3) < 0.03, `medium ${n.medium / 3000}`);
  assert.ok(Math.abs(n.loose / 3000 - 1 / 3) < 0.03, `loose ${n.loose / 3000}`);
});

test("a stop: what strictly needs an event a ripple stopped does not happen either, at the same step", () => {
  const data = base([ev("e-a", { y: 2513 }), ev("e-b", { y: 2514 }, { leans: [lean("e-a", "medium", "stops")] }),
    ev("e-c", { y: 2515 }, { needs: ["e-b"] }), ev("e-d", { y: 2516 }, { any: ["e-c"] })]);
  const seed = seedWith("e-b", "e-a", [0, 1]);
  const P = plan(data, world(seed, { averted: { "e-a": mark() } }));
  assert.deepEqual([...P.happens], []);
  assert.deepEqual(P.changed["e-b"].stopped, { by: "e-a", step: 1, through: "medium", on: "e-a", day: D0 });
  assert.deepEqual(P.changed["e-c"].stopped, { by: "e-a", step: 1, through: "needs", on: "e-b", day: D0 });
  assert.deepEqual(P.changed["e-d"].stopped, { by: "e-a", step: 1, through: "needs", on: "e-c", day: D0 });
  assert.match(P.why["e-b"], /e-a/);
  // the same world where the roll does not carry runs by the book, but for the mark itself
  const Q = plan(data, world(seedWith("e-b", "e-a", [2]), { averted: { "e-a": mark() } }));
  assert.deepEqual([...Q.happens].sort(), ["e-b", "e-c", "e-d"]);
  assert.deepEqual(Object.keys(Q.changed), ["e-a"]);
});

test("a pillar gone fires the leans on it; a strict need still cancels all the way down at step 0", () => {
  const data = base([ev("e-a", { y: 2513 }, { needs: ["p-lord"] }), ev("e-b", { y: 2514 }, { leans: [lean("p-lord", "strong", "stops")] }),
    ev("e-c", { y: 2515 }, { needs: ["e-a"] }), ev("e-d", { y: 2516 }, { leans: [lean("e-c", "strong", "smaller")] })],
  { pillars: [{ id: "p-lord", name: "A made-up lord", kind: "person" }] });
  const P = plan(data, world("x", { gone: { "p-lord": mark() } }));
  assert.deepEqual([...P.happens], ["e-d"]);
  assert.equal(P.changed["e-c"].stopped.step, 0, "strict needs are not steps");
  assert.deepEqual(P.changed["e-b"].stopped, { by: "p-lord", step: 1, through: "strong", on: "p-lord", day: D0 });
  assert.deepEqual(P.changed["e-d"].smaller, { by: "p-lord", step: 1, through: "strong", on: "e-c", day: D0 });
});

test("the second step rolls one strength lower and never stops an event; nothing changes at step 3", () => {
  const data = base([ev("e-a", { y: 2513 }), ev("e-b", { y: 2514 }, { leans: [lean("e-a", "strong", "stops")] }),
    ev("e-strong", { y: 2515 }, { leans: [lean("e-b", "strong", "stops")] }), ev("e-medium", { y: 2515 }, { leans: [lean("e-b", "medium", "smaller")] }),
    ev("e-loose", { y: 2515 }, { leans: [lean("e-b", "loose", "smaller")] }), ev("e-third", { y: 2516 }, { leans: [lean("e-strong", "strong", "smaller")] })]);
  const n = { "e-strong": 0, "e-medium": 0, "e-loose": 0 };
  for (let k = 0; k < 1500; k++) {
    const P = plan(data, world(`t${k}`, { averted: { "e-a": mark() } }));
    for (const id of Object.keys(n)) {
      assert.ok(P.happens.has(id), "never stopped at the second step");
      if (P.changed[id]) { n[id]++; assert.equal(P.changed[id].smaller.step, 2); }
    }
    assert.equal(P.changed["e-third"], undefined);
  }
  assert.ok(Math.abs(n["e-strong"] / 1500 - 2 / 3) < 0.04, `strong as medium ${n["e-strong"] / 1500}`);
  assert.ok(Math.abs(n["e-medium"] / 1500 - 1 / 3) < 0.04, `medium as loose ${n["e-medium"] / 1500}`);
  assert.equal(n["e-loose"], 0, "loose never");
});

test("weakened: one size smaller; its leans roll one strength lower and stops becomes smaller, only once lower at step 2", () => {
  const data = base([ev("e-a", { y: 2513 }), ev("e-need", { y: 2514 }, { needs: ["e-a"] }), ev("e-b", { y: 2514 }, { leans: [lean("e-a", "strong", "stops")] }),
    ev("e-loose", { y: 2514 }, { leans: [lean("e-a", "loose", "smaller")] }), ev("e-c", { y: 2515 }, { leans: [lean("e-b", "strong", "smaller")] })]);
  const seen = { b: 0, c: 0 };
  for (let k = 0; k < 600; k++) {
    const seed = `w${k}`, P = plan(data, world(seed, { weakened: { "e-a": mark() } }));
    assert.equal(P.happens.size, 5, "a weakened event stops nothing");
    assert.equal(P.size["e-a"], 2);
    assert.deepEqual(P.changed["e-a"].smaller, { by: "e-a", step: 0, through: "mark", on: "e-a", day: D0 });
    assert.equal(P.changed["e-need"], undefined, "what strictly needs it still has it");
    assert.equal(P.changed["e-loose"], undefined, "a loose tie never carries one strength lower");
    assert.equal(!!P.changed["e-b"], rollOf(seed, "e-b", "e-a") <= 1, "strong as medium");
    if (P.changed["e-b"]) seen.b++;
    // e-b is smaller at step 1: a strong lean on it is lowered once, to medium, not twice
    assert.equal(!!P.changed["e-c"], !!P.changed["e-b"] && rollOf(seed, "e-c", "e-b") <= 1);
    if (P.changed["e-c"]) seen.c++;
  }
  assert.ok(seen.b > 0 && seen.c > 0);
});

test("smaller is one size down at most, however many causes, and never below 1", () => {
  const data = base([ev("e-a", { y: 2513 }), ev("e-a2", { y: 2513 }), ev("e-b", { y: 2514 }, { leans: [lean("e-a", "strong", "smaller"), lean("e-a2", "strong", "smaller")] }),
    ev("e-small", { y: 2514 }, { size: 1, leans: [lean("e-a", "strong", "smaller")] })]);
  const P = plan(data, world("x", { averted: { "e-a": mark(), "e-a2": mark() } }));
  assert.equal(P.size["e-b"], 2);
  assert.equal(P.size["e-small"], 1);
  assert.ok(P.changed["e-small"].smaller, "still smaller: its region's state is halved");
});

test("later: the lean's own days, or a season's 100; what strictly needs the event moves with it, what leans on it does not", () => {
  const data = base([ev("e-a", { y: 2513 }), ev("e-b", { y: 2514 }, { leans: [lean("e-a", "strong", "later")] }),
    ev("e-long", { y: 2514 }, { leans: [lean("p-x", "strong", "later", { days: 30 }), lean("e-a", "strong", "later", { days: 400 })] }),
    ev("e-c", { y: 2515 }, { needs: ["e-b"] }), ev("e-d", { y: 2516 }, { leans: [lean("e-b", "strong", "stops"), lean("e-c", "strong", "smaller")] })],
  { pillars: [{ id: "p-x", name: "A made-up thing", kind: "thing" }] });
  const book = plan(data, world()), P = plan(data, world("x", { averted: { "e-a": mark() }, gone: { "p-x": mark() } }));
  assert.equal(P.days["e-b"], book.days["e-b"] + 100);
  assert.deepEqual(P.changed["e-b"], { later: { by: "e-a", step: 1, through: "strong", on: "e-a", day: D0, days: 100 } });
  assert.equal(P.size["e-b"], 3, "a later event keeps its size");
  assert.equal(P.days["e-long"], book.days["e-long"] + 400, "the largest number of days");
  assert.equal(P.days["e-c"], book.days["e-c"] + 100);
  assert.deepEqual(P.changed["e-c"].later, { by: "e-a", step: 1, through: "needs", on: "e-b", day: D0, days: 100 });
  assert.equal(P.changed["e-d"], undefined, "a ripple's move in time alone fires no lean");
  assert.equal(P.days["e-d"], book.days["e-d"]);
});

test("a delay alone, by the DM's mark, fires no lean either; what needs the event moves with it at step 0", () => {
  const data = base([ev("e-a", { y: 2513 }), ev("e-b", { y: 2514 }, { leans: [lean("e-a", "strong", "stops")] }), ev("e-c", { y: 2515 }, { needs: ["e-a"] })]);
  const P = plan(data, world("x", { delayed: { "e-a": { ...mark(), days: 600 } } }));
  assert.equal(P.happens.size, 3);
  assert.equal(P.changed["e-b"], undefined);
  assert.deepEqual(P.changed["e-a"].later, { by: "e-a", step: 0, through: "mark", on: "e-a", day: D0, days: 600 });
  assert.deepEqual(P.changed["e-c"].later, { by: "e-a", step: 0, through: "needs", on: "e-a", day: D0, days: 600 });
});

test("the strongest effect wins where several leans carry: stopped, then later, then smaller", () => {
  const three = (a, b, c) => [lean("e-1", "strong", a), lean("e-2", "strong", b), ...(c ? [lean("e-3", "strong", c)] : [])];
  const data = base([ev("e-1", { y: 2513 }), ev("e-2", { y: 2513 }), ev("e-3", { y: 2513 }),
    ev("e-b", { y: 2514 }, { leans: three("smaller", "later", "stops") }), ev("e-c", { y: 2514 }, { leans: three("smaller", "later") })]);
  const P = plan(data, world("x", { averted: { "e-1": mark(), "e-2": mark(), "e-3": mark() } }));
  assert.deepEqual(Object.keys(P.changed["e-b"]), ["stopped"]);
  assert.deepEqual(Object.keys(P.changed["e-c"]), ["later"]);
  assert.equal(P.size["e-c"], 3);
});

test("an event a ripple stops moves nothing: what could do without it keeps its day", () => {
  const data = base([ev("e-a", { y: 2513 }), ev("e-b", { y: 2514, m: 2, d: 2 }, { leans: [lean("e-a", "medium", "stops"), lean("e-a", "strong", "later")] }),
    ev("e-c", { y: 2514, m: 2, d: 4 }), ev("e-d", { y: 2515, m: 2, d: 2 }, { any: ["e-b", "e-c"] })]);
  const P = plan(data, world(seedWith("e-b", "e-a", [0, 1]), { averted: { "e-a": mark() } }));
  assert.deepEqual(Object.keys(P.changed), ["e-a", "e-b"]);
  assert.equal(P.days["e-d"], day(2515, 2, 2));
});

test("a move can break a chain: an event moved past the end of what it needs stops, and so on, three passes deep", () => {
  // e-b, moved by a ripple, comes after p-1 has ended; that stops it, which moves e-d past the end of p-2; e-e needs e-d
  const data = base([ev("e-a", { y: 2513 }),
    ev("e-b", { y: 2514 }, { needs: ["p-1"], leans: [lean("e-a", "strong", "later", { days: 500 })] }), ev("e-end1", { y: 2515, m: 1, d: 5 }, { ends: ["p-1"] }),
    ev("e-d", { y: 2516 }, { needs: ["p-2"], leans: [lean("e-b", "strong", "later", { days: 500 })] }), ev("e-end2", { y: 2517, m: 1, d: 5 }, { ends: ["p-2"] }),
    ev("e-e", { y: 2518 }, { needs: ["e-d"] }), ev("e-f", { y: 2519 }, { leans: [lean("e-e", "strong", "smaller")] })],
  { pillars: [{ id: "p-1", name: "One", kind: "person" }, { id: "p-2", name: "Two", kind: "person" }] });
  const seed = seedWith("e-d", "e-b", [0, 1]);
  assert.equal(plan(data, world(seed)).happens.size, 7, "by the book all of it happens");
  const P = plan(data, world(seed, { averted: { "e-a": mark() } }));
  assert.deepEqual([...P.happens].sort(), ["e-end1", "e-end2", "e-f"]);
  assert.deepEqual(P.changed["e-b"].stopped, { by: "e-a", step: 1, through: "needs", on: "p-1", day: D0 });
  assert.equal(P.changed["e-d"].stopped.step, 2);
  assert.deepEqual(P.changed["e-e"].stopped, { by: "e-a", step: 2, through: "needs", on: "e-d", day: D0 });
  assert.equal(P.changed["e-f"], undefined, "nothing leans further than step 2");
});

test("one world, one answer: the same marks give the same plan in any order, and again after they are taken back", () => {
  const ids = ["e-a", "e-b", "e-c", "e-d", "e-e", "e-f"];
  const data = base(ids.map((id, k) => ev(id, { y: 2513 + k }, { leans: ids.slice(0, k).map((on, i) => lean(on, ["strong", "medium", "loose"][(i + k) % 3], ["smaller", "later", "stops"][(i * k) % 3])) })));
  const same = (P) => JSON.stringify([P.days, [...P.happens], P.size, P.changed]);
  for (let k = 0; k < 40; k++) {
    const seed = `o${k}`;
    const one = plan(data, world(seed, { averted: { "e-a": mark() }, weakened: { "e-b": mark(D0 + 3) } }));
    const two = plan(data, world(seed, { weakened: { "e-b": mark(D0 + 3) }, averted: { "e-a": mark() } }));
    assert.equal(same(one), same(two));
    assert.equal(same(plan(data, world(seed))), same(plan(data, world(seed, { averted: {}, weakened: {} }))));
  }
});

test("safe from ripples: what has happened, what came before the world began, an adventure's own events", () => {
  const data = base([ev("e-past", { y: 2512, m: 9, d: 1 }, { leans: [lean("p-x", "strong", "stops")] }),
    ev("e-done", { y: 2512, m: 9, d: 20 }, { leans: [lean("p-x", "strong", "stops")] }), ev("e-same", { y: 2512, m: 9, d: 22 }, { leans: [lean("p-x", "strong", "smaller")] }),
    ev("e-next", { y: 2512, m: 9, d: 23 }, { leans: [lean("p-x", "strong", "stops")] }),
    ev("e-adv", { y: 2513 }, { adventure: "A Made-up Adventure", leans: [lean("p-x", "strong", "stops")] })],
  { pillars: [{ id: "p-x", name: "A made-up thing", kind: "thing" }] });
  // marked on the 22nd: what came on the 20th and on that day has happened, and the next day's event has not
  const P = plan(data, world("x", { done: ["e-done", "e-same"], gone: { "p-x": mark(day(2512, 9, 22)) } }));
  assert.deepEqual([...P.happens].sort(), ["e-done", "e-past", "e-same"]);
  assert.deepEqual(Object.keys(P.changed), ["e-next"]);
  assert.equal(P.size["e-same"], 3);
  // a mark with no day (an old one) leaves what has happened alone too
  assert.deepEqual(Object.keys(plan(data, world("x", { done: ["e-done", "e-same"], gone: { "p-x": {} } })).changed), ["e-next"]);
});

test("an event that happened smaller, or later, because of an earlier mark stays so once it has happened", () => {
  const data = base([ev("e-a", { y: 2512, m: 9, d: 20 }), ev("e-b", { y: 2512, m: 9, d: 25 }, { leans: [lean("e-a", "strong", "smaller")] }),
    ev("e-c", { y: 2512, m: 9, d: 26 }, { leans: [lean("e-a", "strong", "later", { days: 5 })] })]);
  const st = world("x", { averted: { "e-a": mark() } });
  const before = plan(data, st), after = plan(data, { ...st, done: ["e-b", "e-c"] });
  assert.equal(before.size["e-b"], 2);
  assert.equal(after.size["e-b"], 2);
  assert.equal(after.days["e-c"], day(2512, 9, 31));
});

test("the end record: a ripple moves it but never stops it or makes it smaller; its strict needs still do", () => {
  const data = (effect, more = {}) => base([ev("e-a", { y: 2513 }), ev("e-end", { y: 2528, season: "autumn" }, { where: { sky: true }, size: 5, end: true, leans: [lean("e-a", "strong", effect)], ...more })]);
  const st = world("x", { averted: { "e-a": mark() } });
  for (const effect of ["stops", "smaller"]) {
    const P = plan(data(effect), st);
    assert.ok(P.happens.has("e-end"));
    assert.equal(P.size["e-end"], 5);
    assert.equal(P.changed["e-end"], undefined);
  }
  assert.equal(plan(data("later"), st).changed["e-end"].later.days, 100);
  assert.ok(!plan(data("later", { needs: ["e-a"] }), st).happens.has("e-end"));
  assert.equal(plan(data("later"), world("x", { weakened: { "e-end": mark() } })).size["e-end"], 5);
});

test("held up, then averted: what leans on the event changes though its own day comes before the day the other was held up to", () => {
  const data = base([ev("e-a", { y: 2513 }, { needs: ["p-x"] }), ev("e-b", { y: 2514 }, { leans: [lean("e-a", "strong", "stops")] })],
    { pillars: [{ id: "p-x", name: "A made-up thing", kind: "thing" }] });
  const held = { delayed: { "e-a": { ...mark(), days: 2000 } } };
  assert.ok(plan(data, world("x", held)).happens.has("e-b"));
  assert.ok(!plan(data, world("x", { ...held, averted: { "e-a": mark(D0 + 5) } })).happens.has("e-b"));
  assert.ok(!plan(data, world("x", { ...held, gone: { "p-x": mark(D0 + 5) } })).happens.has("e-b"));
});

test("a marked event is as its mark has it: a ripple changes it no further", () => {
  const data = base([ev("e-a", { y: 2513 }), ev("e-b", { y: 2514 }, { leans: [lean("e-a", "strong", "stops")] })]);
  const P = plan(data, world("x", { averted: { "e-a": mark() }, weakened: { "e-b": mark() } }));
  assert.ok(P.happens.has("e-b"));
  assert.equal(P.changed["e-b"].smaller.step, 0);
});

test("an event comes after what it leans on, whatever the hidden days rolled", () => {
  const data = base([ev("e-a", { y: 2514 }, { order: 2 }), ev("e-b", { y: 2514 }, { order: 1, leans: [lean("e-a", "strong", "stops")] })]);
  for (let k = 0; k < 30; k++) {
    const P = plan(data, world(`f${k}`));
    assert.ok(P.days["e-b"] > P.days["e-a"]);
    assert.ok(!plan(data, world(`f${k}`, { averted: { "e-a": mark() } })).happens.has("e-b"));
  }
});

test("an event that lost two needs carries the step of the one furthest from its mark", () => {
  const data = base([ev("e-a", { y: 2513 }), ev("e-b", { y: 2514 }, { leans: [lean("e-a", "strong", "stops")] }),
    ev("e-c", { y: 2515 }, { needs: ["e-a", "e-b"] }), ev("e-d", { y: 2515 }, { needs: ["e-b", "e-a"] }), ev("e-e", { y: 2516 }, { needs: ["e-c"] })]);
  const P = plan(data, world("x", { averted: { "e-a": mark() } }));
  for (const id of ["e-c", "e-d"]) assert.deepEqual(P.changed[id].stopped, { by: "e-a", step: 1, through: "needs", on: "e-b", day: D0 });
  assert.equal(P.changed["e-e"].stopped.step, 1);
});

test("an event that needs two events held up moves by both, and its cause is the one that moved it most", () => {
  const data = base([ev("e-a", { y: 2513 }), ev("e-b", { y: 2513 }), ev("e-c", { y: 2515 }, { needs: ["e-a", "e-b"] })]);
  const P = plan(data, world("x", { delayed: { "e-a": { ...mark(), days: 30 }, "e-b": { ...mark(), days: 200 } } }));
  assert.deepEqual(P.changed["e-c"].later, { by: "e-b", step: 0, through: "needs", on: "e-b", day: D0, days: 230 });
});

test("a pillar ended sooner, by an event the party brought on: what still needed it stops, and the mark is behind it", () => {
  const data = base([ev("e-ride", { y: 2515 }, { needs: ["p-lord"] }), ev("e-death", { y: 2517, m: 1, d: 5 }, { ends: ["p-lord"] })],
    { pillars: [{ id: "p-lord", name: "A made-up lord", kind: "person" }] });
  const P = plan(data, world("x", { delayed: { "e-death": { ...mark(), days: -1300 } } }));
  assert.deepEqual(P.changed["e-ride"].stopped, { by: "e-death", step: 0, through: "needs", on: "p-lord", day: D0 });
});

test("an event that has happened stays, though a tie written into the data later would have stopped it", () => {
  const data = base([ev("e-a", { y: 2512, m: 9, d: 20 }), ev("e-b", { y: 2512, m: 9, d: 25 }, { leans: [lean("e-a", "strong", "stops")] })]);
  const st = world("x", { averted: { "e-a": mark() } });
  assert.ok(!plan(data, st).happens.has("e-b"));
  assert.ok(plan(data, { ...st, done: ["e-b"] }).happens.has("e-b"));
});

// ---------- alternatives: what a book says happens instead ----------
const alternative = (more = {}) => base([ev("e-war", { y: 2514 }, { needs: ["p-lord"], ends: ["p-lord"] }), ev("e-peace", { y: 2514 }, { instead: "e-war", ...more }),
  ev("e-after", { y: 2515 }, { needs: ["e-peace"] }), ev("e-near", { y: 2515 }, { leans: [lean("e-peace", "strong", "smaller")] })],
{ pillars: [{ id: "p-lord", name: "A made-up lord", kind: "person" }] });

test("an alternative happens only when the event it stands in for does not; what needs it follows it", () => {
  const data = alternative(), book = plan(data, world());
  assert.deepEqual([...book.happens].sort(), ["e-near", "e-war"]);
  assert.match(book.why["e-peace"], /only if e-war does not/);
  assert.deepEqual([book.changed, book.standing], [{}, {}], "an alternative that waits changes nothing");
  const P = plan(data, world("x", { averted: { "e-war": mark() } }));
  assert.deepEqual([...P.happens].sort(), ["e-after", "e-near", "e-peace"]);
  assert.deepEqual(P.standing, { "e-peace": { by: "e-war", step: 0, through: "instead", on: "e-war", day: D0 },
    "e-after": { by: "e-war", step: 0, through: "needs", on: "e-peace", day: D0 } });
  assert.deepEqual(Object.keys(P.changed), ["e-war"], "what happens instead is no change to a record of the books");
  // a mark that only holds the event up, or hurts it, brings no alternative
  for (const st of [{ delayed: { "e-war": { ...mark(), days: 90 } } }, { weakened: { "e-war": mark() } }]) {
    assert.ok(!plan(data, world("x", st)).happens.has("e-peace"));
  }
});

test("an alternative of a book's own that needs something still needs it, and may be averted in its turn", () => {
  const data = alternative({ needs: ["p-lord"] });
  assert.ok(plan(data, world("x", { averted: { "e-war": mark() } })).happens.has("e-peace"));
  const gone = plan(data, world("x", { gone: { "p-lord": mark() } }));
  assert.deepEqual([...gone.happens], ["e-near"]);
  // neither the books nor this world has it then: no difference, nothing that leans on it changes, and nothing stands in
  assert.deepEqual([Object.keys(gone.changed), gone.standing], [["e-war"], {}]);
  const P = plan(alternative(), world("x", { averted: { "e-war": mark(), "e-peace": mark(D0 + 9) } }));
  assert.deepEqual([...P.happens], ["e-near"]);
  assert.equal(P.changed["e-peace"].stopped.through, "mark");
  assert.deepEqual(P.changed["e-near"].smaller, { by: "e-peace", step: 1, through: "strong", on: "e-peace", day: D0 + 9 });
  const held = plan(alternative(), world("x", { averted: { "e-war": mark(cal.day(2514, 12, 20)) }, delayed: { "e-peace": { ...mark(), days: 90 } } }));
  assert.equal(held.changed["e-peace"].later.days, 90);
});

test("an alternative never comes on or before the day of the mark that calls it up", () => {
  const data = alternative(), late = cal.day(2514, 12, 20);
  for (let k = 0; k < 40; k++) {
    const seed = `i${k}`, own = plan(data, world(seed)).days["e-peace"];
    const P = plan(data, world(seed, { averted: { "e-war": mark(late) } }));
    assert.equal(P.days["e-peace"], Math.max(own, late + 1));
  }
});

test("an alternative moves nobody else's hidden day, and one whose event came before this world never stands", () => {
  const list = [ev("e-one", { y: 2514 }), ev("e-two", { y: 2514 }), ev("e-war", { y: 2514 })];
  for (let k = 0; k < 40; k++) {
    const a = plan(base(list), world(`h${k}`)).days, b = plan(base([...list, ev("e-peace", { y: 2514 }, { instead: "e-war" })]), world(`h${k}`)).days;
    for (const e of list) assert.equal(a[e.id], b[e.id]);
  }
  const old = base([ev("e-war", { y: 2400 }), ev("e-peace", { y: 2400 }, { instead: "e-war" }), ev("e-adv", { y: 2513 }, { adventure: "A Made-up Adventure" }), ev("e-other", { y: 2513 }, { instead: "e-adv" })]);
  assert.deepEqual([...plan(old, world()).happens], ["e-war"]);
  assert.deepEqual([...plan(old, world("x", { averted: { "e-war": mark() } })).happens], ["e-war"]);
});

test("an alternative that has happened stays, whatever is taken back, and the event it stood in for never comes after it", () => {
  const data = alternative(), P = plan(data, world("x", { done: ["e-peace"] }));
  assert.deepEqual([...P.happens].sort(), ["e-after", "e-near", "e-peace"]);
  assert.equal(P.why["e-war"], "e-peace has happened in its place");
  // with another mark in the world it is no difference that mark made
  const more = plan(data, world("x", { done: ["e-peace"], weakened: { "e-after": mark() } }));
  assert.ok(!more.happens.has("e-war"));
  assert.deepEqual(Object.keys(more.changed), ["e-after"]);
  // what has happened itself stays, whichever came first
  assert.ok(plan(data, world("x", { done: ["e-war", "e-peace"] })).happens.has("e-war"));
});

test("what needs an alternative is changed like any event: hurt, held up, stopped, and by the ripples that reach it", () => {
  const data = alternative();
  data.events.push(ev("e-off", { y: 2513 }), ev("e-song", { y: 2516 }, { needs: ["e-after"], leans: [lean("e-off", "strong", "smaller")] }));
  const P = (more) => plan(data, world("x", { averted: { "e-war": mark(), ...more.averted }, weakened: more.weakened ?? {}, delayed: more.delayed ?? {} }));
  assert.equal(P({}).changed["e-song"], undefined);
  assert.deepEqual(P({ averted: { "e-off": mark() } }).changed["e-song"], { smaller: { by: "e-off", step: 1, through: "strong", on: "e-off", day: D0 } });
  assert.equal(P({ weakened: { "e-after": mark() } }).changed["e-after"].smaller.through, "mark");
  assert.equal(P({ delayed: { "e-after": { ...mark(), days: 40 } } }).changed["e-song"].later.days, 40);
  const no = P({ averted: { "e-after": mark() } });
  assert.deepEqual([no.changed["e-after"].stopped.through, no.changed["e-song"]], ["mark", undefined], "what the books never had is no difference");
  assert.equal(plan(data, world("x", { averted: { "e-after": mark() } })).changed["e-after"], undefined, "nor is a mark on what does not happen");
});

test("an alternative may have its own, called up when the first lacks what it needs", () => {
  const data = alternative({ needs: ["p-lord"] });
  data.events.push(ev("e-truce", { y: 2515 }, { instead: "e-peace" }));
  const P = plan(data, world("x", { gone: { "p-lord": mark() } }));
  assert.deepEqual([...P.happens].sort(), ["e-near", "e-truce"]);
  assert.deepEqual([Object.keys(P.changed), Object.keys(P.standing)], [["e-war"], ["e-truce"]]);
  assert.deepEqual([...plan(data, world()).happens].sort(), ["e-near", "e-war"], "and not while the first only waits");
});

test("a pillar an alternative ends sooner than the books do is gone early: needs fail and leans fire, with the way there", () => {
  const data = base([ev("e-war", { y: 2514 }), ev("e-peace", { y: 2514 }, { instead: "e-war", ends: ["p-lord"] }),
    ev("e-ride", { y: 2516 }, { needs: ["p-lord"] }), ev("e-fair", { y: 2516 }, { leans: [lean("p-lord", "strong", "smaller")] }),
    ev("e-death", { y: 2517 }, { ends: ["p-lord"] }), ev("e-wake", { y: 2518 }, { leans: [lean("p-lord", "strong", "smaller")] })],
  { pillars: [{ id: "p-lord", name: "A made-up lord", kind: "person" }] });
  const P = plan(data, world("x", { averted: { "e-war": mark() } }));
  assert.deepEqual(P.changed["e-ride"].stopped, { by: "e-war", step: 0, through: "needs", on: "p-lord", day: D0 });
  assert.deepEqual(P.changed["e-fair"].smaller, { by: "e-war", step: 1, through: "strong", on: "p-lord", day: D0 });
  assert.equal(P.changed["e-wake"], undefined, "gone by then in the books too");
});

test("whatever differs from the books is in `changed`, with a cause that goes back to a mark (400 made-up worlds)", () => {
  const pick = (list, n) => list[W.hash(`${n}`) % list.length];
  const stood = { instead: 0, needs: 0, none: 0 };
  for (let k = 0; k < 400; k++) {
    const list = [];
    for (let i = 0; i < 9; i++) {
      const id = `e-${i}`, n = `${k}|${i}`, more = {};
      const past = list.filter((e) => !e.instead).map((e) => e.id), all = list.map((e) => e.id), any = (t) => W.hash(`${n}|${t}`) % 3 === 0;
      if (i > 0 && any("needs")) more.needs = [pick([...all, "p-1", "p-2"], `${n}|n`)];
      if (i > 1 && any("any")) more.any = [pick(all, `${n}|a1`), pick([...all, "p-2"], `${n}|a2`)];
      if (i > 0 && any("leans")) more.leans = [pick(past, `${n}|l1`), pick(["p-1", "p-2"], `${n}|l2`)].map((on, j) => lean(on, pick(["strong", "medium", "loose"], `${n}|s${j}`), pick(["smaller", "later", "stops"], `${n}|e${j}`)));
      if (any("ends")) more.ends = [pick(["p-1", "p-2"], `${n}|p`)];
      if (i > 2 && any("instead") && !more.needs) more.instead = pick(past, `${n}|i`);
      list.push(ev(id, { y: 2513 + Math.floor(i / 2) }, more));
    }
    const data = base(list, { pillars: [{ id: "p-1", name: "One", kind: "person" }, { id: "p-2", name: "Two", kind: "person" }] });
    const st = world(`z${k}`, { [pick(["averted", "weakened", "delayed"], `${k}|m`)]: { [pick(["e-0", "e-1", "e-2"], `${k}|t`)]: { ...mark(), days: pick([-60, 90, 400], `${k}|d`) } },
      gone: k % 2 ? { "p-1": mark(D0 + 200) } : {} });
    const marked = new Set([...Object.keys(st.averted), ...Object.keys(st.delayed), ...Object.keys(st.weakened), ...Object.keys(st.gone)]);
    const book = plan(data, world(`z${k}`)), P = plan(data, st), again = plan(data, st);
    assert.equal(JSON.stringify(P.changed), JSON.stringify(again.changed));
    for (const id of book.happens) {
      const c = P.changed[id] ?? {}, at = `world ${k}, ${id}`;
      assert.equal(!P.happens.has(id), !!c.stopped, at);
      if (c.stopped) continue;
      assert.equal(P.days[id] !== book.days[id], !!c.later, at);
      assert.equal(P.size[id] !== book.size[id], !!c.smaller, at);
    }
    for (const c of Object.values(P.changed)) for (const t of Object.values(c)) {
      assert.ok(marked.has(t.by), `world ${k}: ${t.by}`);
      assert.ok(t.step >= 0 && t.step <= 2);
    }
    // what happens here and not by the books: an alternative or what needs one, and as open to change as any other
    for (const id of P.happens) {
      if (book.happens.has(id)) continue;
      const t = P.standing[id], at = `world ${k}, ${id}`;
      assert.equal(P.size[id] !== book.size[id], !!P.changed[id]?.smaller, at);
      if (t) assert.ok(marked.has(t.by) && (t.through === "instead" ? !P.happens.has(t.on) : P.happens.has(t.on)), at);
      stood[t?.through ?? "none"] += 1;
    }
    for (const id of Object.keys(P.standing)) assert.ok(P.happens.has(id) && !book.happens.has(id), `world ${k}, ${id}`);
  }
  assert.ok(stood.instead > 10 && stood.needs > 3, JSON.stringify(stood));
});

// ---------- what the party hears and finds: a smaller event, an alternative, an event that never was ----------
test("a smaller event's news reaches as far as its new size does, its region's state runs half as long, and its words stay", () => {
  const data = base([ev("e-a", { y: 2512, m: 9, d: 20 }), ev("e-b", { y: 2512, m: 9, d: 25 }, { size: 3, state: { region: "The March", tag: "war", days: 31 }, leans: [lean("e-a", "strong", "smaller")] })]);
  const st = world("x", { averted: { "e-a": mark() } }), at = day(2512, 9, 25), today = at + 20;
  const far = (state) => W.newsAt(data, state, cal, today, ALT).map((n) => n.line), near = (state) => W.newsAt(data, state, cal, today, MID).map((n) => n.line);
  assert.equal(far(world()).filter((l) => /e-b/.test(l)).length, 1, "size 3 carries 280 miles");
  assert.deepEqual(far(st), [], "size 2 does not");
  assert.equal(near(st).length, 1);
  assert.equal(near(st)[0], near(world()).find((l) => /e-b/.test(l)), "told with the same words");
  const heard = (state, party) => W.days(data, state, cal, D0, today, party).lines.join("\n");
  assert.match(heard(world(), ALT), /e-b/);
  assert.doesNotMatch(heard(st, ALT), /e-b/);
  const until = (state) => W.statesAt(data, state, cal, at, MID).map((x) => x.to - at + 1);
  assert.deepEqual([until(world()), until(st)], [[31], [16]], "half, rounded up");
  assert.deepEqual(W.statesAt(data, st, cal, at + 16, MID), []);
});

test("a newssheet prints by the size an event has in this world", () => {
  const data = base([ev("e-a", { y: 2512, m: 9, d: 20 }), ev("e-b", { y: 2512, m: 9, d: 25 }, { size: 2, leans: [lean("e-a", "strong", "smaller")] })]);
  const sheet = (state) => W.newssheet(data, state, cal, day(2512, 9, 30), MID);
  assert.deepEqual(sheet(world()).ids, ["e-a", "e-b"]);
  assert.match(sheet(world("x", { averted: { "e-a": mark() } })).error, /no news of size 2/);
});

test("an anniversary is of what this world has seen: not of an averted event, an alternative that waits, or a day it was moved from", () => {
  const next = day(2513, 9, 25), past = ev("e-old", { y: 2400, m: 9, d: 25 }), then = ev("e-b", { y: 2512, m: 9, d: 25 });
  const anni = (events, more = {}) => W.days(base(events), world("x", more), cal, next - 1, next, MID).lines.filter((l) => /^On this day/.test(l)).join();
  assert.match(anni([past]), /e-old/);
  assert.equal(anni([ev("e-real", { y: 2400, m: 9, d: 24 }), { ...past, instead: "e-real" }]), "", "an alternative that waits");
  assert.match(anni([then], { done: ["e-b"], told: ["e-b"] }), /e-b/);
  assert.match(anni([then], { done: ["e-b"] }), /e-b/, "whether or not its news reached the party, as before the ripples");
  assert.equal(anni([then], { averted: { "e-b": mark() } }), "");
  assert.equal(anni([then], { delayed: { "e-b": { ...mark(), days: 30 } }, done: ["e-b"], told: ["e-b"] }), "", "it came on another day here");
});

// ---------- what the DM is told: the marks' answers, `changed`, `about`, the status count ----------
const said = (data, st, args, today = D0, ctx = {}) => W.ask(data, st, cal, today, ALT, args, ctx);
const tied = () => base([ev("e-war", { y: 2513 }, { needs: ["p-lord"] }), ev("e-siege", { y: 2514 }, { needs: ["e-war"] }),
  ev("e-fair", { y: 2514 }, { state: { region: "The March", tag: "unrest", days: 9 }, leans: [lean("e-war", "strong", "smaller")] }),
  ev("e-march", { y: 2514 }, { leans: [lean("e-war", "strong", "later", { days: 400 })] }), ev("e-peace", { y: 2513 }, { instead: "e-war" }),
  ev("e-song", { y: 2515 }, { needs: ["e-peace"] }), ev("e-wake", { y: 2516 }, { leans: [lean("e-fair", "strong", "smaller")] }), ev("e-far", { y: 2516 })],
{ pillars: [{ id: "p-lord", name: "A made-up lord", kind: "person" }] });
const carried = seedWith("e-wake", "e-fair", [0, 1]);

test("a mark's answer: what stops, stands in, moves and shrinks because of it, each with how it got there, in eight lines at most", () => {
  const data = tied(), a = said(data, world(carried), { op: "avert", id: "e-war", why: "they burned the bridge" });
  const lines = a.text.split("\n");
  assert.ok(lines.length <= 8, a.text);
  assert.match(lines[0], /^Averted on 12 Brauzeit 2512: e-war\. Why: they burned the bridge\. For GM eyes:$/);
  assert.equal(lines[1], "No longer happens (2): e-war (2513, Mittelberg), marked; e-siege (2514, Mittelberg), needs e-war.");
  assert.equal(lines[2], "Happens instead (2): e-peace (2513, Mittelberg), stands in for e-war; e-song (2515, Mittelberg), needs e-peace.");
  assert.equal(lines[3], "Moved (1): e-march +400 days, a strong tie to e-war.");
  assert.equal(lines[4], "Smaller (2): e-fair (2514, Mittelberg), a strong tie to e-war; e-wake (2516, Mittelberg), a strong tie to e-fair, second step.");
  assert.match(lines[5], /^Tell what happens instead as its record has it; nothing else takes the place of what no longer happens\.$/);
  assert.equal(lines.length, 6);
  const back = said(data, a.state, { op: "restore", what: "e-war" });
  assert.match(back.text, /^Restored: e-war \(it was averted\)\. For GM eyes:\nNo longer happens \(2\): e-peace \(2513, Mittelberg\); e-song \(2515, Mittelberg\)\.\nHappens again \(2\): e-war .*; e-siege .*\.\nMoved \(1\): e-march -400 days\.\nBack to full size \(2\): e-fair .*; e-wake /);
  assert.deepEqual(back.state, world(carried), "the world is as it was");
  assert.equal(said(data, back.state, { op: "avert", id: "e-war", why: "they burned the bridge" }).text, a.text, "and the same mark gives the same answer");
});

test("a mark's answer lists eight names a kind at most, and says when nothing changes", () => {
  const data = base([ev("e-war", { y: 2513 }), ...Array.from({ length: 11 }, (_, k) => ev(`e-n${k}`, { y: 2514 }, { needs: ["e-war"] })), ev("e-far", { y: 2515 }, { size: 2 })]);
  assert.match(said(data, world(), { op: "avert", id: "e-war", why: "x" }).text, /No longer happens \(12\): .*; and 4 more\.\nNothing replaces what no longer happens: play what follows as ordinary story\.$/);
  const gone = said(tied(), world("x", { averted: { "e-war": mark() } }), { op: "gone", what: "p-lord", why: "x" });
  assert.match(gone.text, /Nothing still to come changes\.$/);
});

test("weaken: an event the party hurt goes ahead one size smaller; it needs its why, and is refused where it means nothing", () => {
  const data = tied(), r = said(data, world(), { op: "weaken", id: "e-war", why: "they poisoned the wells" });
  assert.match(r.text, /^Weakened on 12 Brauzeit 2512: e-war, which still happens, one size smaller\. Why: they poisoned the wells\. For GM eyes:\nSmaller \(\d\): e-war \(2513, Mittelberg\), marked/);
  assert.doesNotMatch(r.text, /No longer|instead|Nothing replaces/);
  assert.deepEqual(r.state.weakened, { "e-war": { day: D0, why: "they poisoned the wells" } });
  assert.equal(plan(data, r.state).size["e-war"], 2);
  const no = (args, pattern, d = data, st = world(), today = D0) => {
    const x = said(d, st, { op: "weaken", why: "x", ...args }, today);
    assert.match(x.text, pattern);
    assert.match(x.text, /Nothing was changed\./);
    assert.deepEqual(x.state, st);
  };
  no({ id: "e-war", why: " " }, /needs why/);
  no({ id: "e-zz" }, /no event e-zz/);
  no({ id: "e-war" }, /already weakened/, data, r.state);
  no({ id: "e-war" }, /already happened/, data, world("x", { done: ["e-war"] }), day(2514, 5, 1));
  // it would say that the event still happens
  no({ id: "e-peace" }, /does not happen in this world as things stand \(happens only if e-war does not\)/);
  no({ id: "e-siege" }, /does not happen in this world as things stand \(needs e-war\)/, data, world("x", { averted: { "e-war": mark() } }));
  const other = base([ev("e-adv", { y: 2513 }, { adventure: "A Made-up Adventure" }), ev("e-end", { y: 2520 }, { end: true })]);
  no({ id: "e-adv" }, /waits for the party/, other);
  no({ id: "e-end" }, /the end record/, other);
  assert.match(said(data, r.state, { op: "restore", what: "e-war" }).text, /^Restored: e-war \(it was weakened\)\..*\nBack to full size \(\d\): e-war/);
  assert.match(said(data, world(), { op: "restore", what: "e-war" }).text, /is not gone, averted, delayed or weakened/);
});

test("avert once: a second avert keeps the first one's day, so what followed from it stays as it was", () => {
  const st = said(tied(), world(), { op: "avert", id: "e-war", why: "x" }).state;
  const again = said(tied(), st, { op: "avert", id: "e-war", why: "y" }, D0 + 9);
  assert.match(again.text, /already averted in this world\. Nothing was changed\./);
  assert.deepEqual(again.state, st);
});

test("a mark taken back late tells only of what is still to come, not of days gone by", () => {
  const data = base([ev("e-a", { y: 2512, m: 9, d: 20 }), ev("e-b", { y: 2512, m: 9, d: 25 }, { leans: [lean("e-a", "strong", "smaller")] }),
    ev("e-c", { y: 2512, m: 9, d: 28 }, { leans: [lean("e-a", "strong", "stops")] }), ev("e-d", { y: 2513 }, { leans: [lean("e-a", "strong", "smaller")] })]);
  const st = said(data, world(), { op: "avert", id: "e-a", why: "x" }).state;
  const back = (today) => said(data, st, { op: "restore", what: "e-a" }, today).text.split("\n").slice(1);
  assert.deepEqual(back(day(2512, 9, 30)), ["Back to full size (1): e-d (2513, Mittelberg)."]);
  assert.deepEqual(back(day(2514, 1, 5)), ["Nothing still to come changes."]);
});

test("changed: nothing in a world by the books; else a line for each mark, the newest first, with its day, its why and what it did", () => {
  const data = tied();
  assert.equal(said(data, world(), { op: "changed" }).text, "Nothing in this world differs from the books.");
  const st = world(carried, { averted: { "e-war": { day: D0, why: "they burned the bridge" } }, weakened: { "e-far": { day: D0 + 4, why: "a lost banner" } } });
  assert.deepEqual(said(data, st, { op: "changed" }, D0 + 5).text.split("\n"), [
    "2 marks; 6 events differ from the books. For GM eyes:",
    "e-far weakened on 16 Brauzeit 2512 (a lost banner). Smaller: e-far.",
    "e-war averted on 12 Brauzeit 2512 (they burned the bridge). Does not happen: e-war, e-siege. Instead: e-peace, e-song. Later or sooner: e-march +400 days. Smaller: e-fair, e-wake.",
  ]);
  // an alternative that lacks what it needs itself is in neither list
  const own = said(alternative({ needs: ["p-lord"] }), world("x", { gone: { "p-lord": { day: D0, why: "a duel" } } }), { op: "changed" }).text;
  assert.equal(own, "1 mark; 1 event differs from the books. For GM eyes:\nA made-up lord (p-lord) gone on 12 Brauzeit 2512 (a duel). Does not happen: e-war.");
  // a mark that changes nothing still shows, a pillar is named, and a delay says how long
  const more = world("x", { gone: { "p-lord": { day: D0, why: "a duel" } }, averted: { "e-war": { day: D0 + 1, why: "to be sure" } }, delayed: { "e-far": { days: 30, day: D0 + 2, why: "a flood" } } });
  const t = said(data, more, { op: "changed" }).text;
  assert.match(t, /\ne-far delayed by 30 days on 14 Brauzeit 2512 \(a flood\)\. Later or sooner: e-far \+30 days\.\n/);
  assert.match(t, /\ne-war averted on 13 Brauzeit 2512 \(to be sure\)\. Does not happen: e-war, e-siege\./);
  assert.match(t, /\nA made-up lord \(p-lord\) gone on 12 Brauzeit 2512 \(a duel\)\. No event differs by it\.$/);
  // one mark that did much is told in full: names are cut only when many marks share the room
  const wide = base([ev("e-m0", { y: 2513 }), ...Array.from({ length: 14 }, (_, k) => ev(`e-n${k}`, { y: 2514 }, { needs: ["e-m0"] }))]);
  assert.match(said(wide, world("x", { averted: { "e-m0": { day: D0, why: "x" } } }), { op: "changed" }).text, /Does not happen: e-m0(, e-n\d+){14}\.$/);
  // an event that ran smaller is still a difference once its day is past, and the answer never runs past twelve lines
  const many = base(Array.from({ length: 20 }, (_, k) => ev(`e-m${k}`, { y: 2513 })));
  const told = (n) => said(many, world("x", { averted: Object.fromEntries(many.events.slice(0, n).map((e, k) => [e.id, { day: D0 + k, why: "x" }])) }), { op: "changed" }, day(2515, 1, 1)).text.split("\n");
  assert.deepEqual([told(11).length, told(12).length], [12, 12]);
  assert.match(told(11)[11], /^e-m0 averted/);
  const all = told(20);
  assert.equal(all.length, 12);
  assert.match(all[0], /^20 marks; 20 events differ/);
  assert.match(all[1], /^e-m19 averted/);
  assert.match(all[11], /^10 older marks not shown: e-m9, .*e-m2, and 2 more\.$/);
});

test("about: its size here, what it leans on and why, what leans on it, what stands in for it, and how this world changed it", () => {
  const data = tied(), st = world(carried, { averted: { "e-war": mark() } });
  const about = (id, s = st) => said(data, s, { op: "about", id }).text;
  assert.match(about("e-fair"), /^e-fair: 2514, at Mittelberg, size 2 \(its news goes about 150 miles\), size 3 in the books\./);
  assert.match(about("e-fair", world()), /^e-fair: 2514, at Mittelberg, size 3 \(its news goes about 600 miles\)\./);
  assert.match(about("e-fair"), /\nLeaves: unrest in The March for 5 days\./);
  assert.match(about("e-fair"), /\nLeans on: e-war \(strong, smaller: a made-up tie\)\.\nLeaned on by: e-wake\.\n/);
  assert.match(about("e-fair"), /\nChanged in this world: smaller, a strong tie to e-war \(the mark on e-war\)\./);
  assert.match(about("e-march"), /\nLeans on: e-war \(strong, later by 400 days: a made-up tie\)\./);
  assert.match(about("e-march"), /\nChanged in this world: 400 days later, a strong tie to e-war \(the mark on e-war\)\./);
  assert.match(about("e-far", world("x", { delayed: { "e-far": { ...mark(), days: -40 } } })), /\nChanged in this world: 40 days sooner, marked \(the mark on e-far\)\./);
  assert.match(about("e-siege"), /\nWill not happen as things stand: needs e-war \(the mark on e-war\)\./);
  assert.doesNotMatch(about("e-war", world()), /e-peace/, "no look ahead: what the books have instead shows once it does not happen");
  assert.match(about("e-war"), /\nWill not happen as things stand: averted \(the mark on e-war\)\.\nThe books have e-peace instead\./);
  assert.match(about("e-war"), /\nLeaned on by: e-fair, e-march\./);
  assert.match(about("e-peace", world()), /\nStands in for: e-war, and happens only if that does not\./);
  assert.doesNotMatch(about("e-far"), /Lean|Changed|instead/);
});

test("status counts what the party changed, only when something is; newparty and reset say weakened too", () => {
  const data = tied(), st = world(carried, { averted: { "e-war": mark() } });
  const line = (s, at) => W.statusText(data, s, cal, D0, at);
  assert.doesNotMatch(line(world(), ALT), /Changed/);
  assert.match(line(st, ALT), / Changed by the party: 5\.$/);
  assert.match(line(st, null), /^World: news reaches the party only once .* Changed by the party: 5\.$/);
  assert.match(said(data, st, { op: "newparty" }).text, /gone, averted, delayed or weakened/);
  const r = said(data, world("x", { weakened: { "e-war": mark() } }), { op: "reset", confirm: "back to the books" }, D0, { seed: "new" });
  assert.match(r.text, /gone, averted, delayed or weakened/);
  assert.deepEqual(r.state.weakened, {});
});

test("the past and a figure's last place give the year an event came in this world, not the year of the books", () => {
  const data = base([ev("e-b", { y: 2512, m: 9, d: 25 }, { names: ["Grimbold"] })]);
  const st = world("x", { delayed: { "e-b": { ...mark(), days: 300 } }, done: ["e-b"], told: ["e-b"] }), today = day(2514, 1, 1);
  assert.match(said(data, st, { op: "history", year: 2513 }, today).text, /\n2513 \(e-b\): /);
  assert.match(said(data, st, { op: "history", year: 2512 }, today).text, /^Nothing in the timeline in 2512/);
  assert.match(said(data, st, { op: "who", name: "Grimbold" }, today).text, /Last placed: 2513, /);
});

test("the sandbox's test events can lean on one another and stand in for one another; clear takes their marks too", () => {
  const data = base([]), sb = { sandbox: true };
  const add = (st, args) => said(data, st, { op: "test", ...args }, D0, sb);
  let r = add(world(), { in: 3 });
  r = add(r.state, { in: 6, leans: [{ on: "e-test-1", strength: "strong", effect: "smaller" }] });
  r = add(r.state, { in: 9, leans: [{ on: "e-test-1", strength: "strong", effect: "later", days: 20 }] });
  r = add(r.state, { in: 4, instead: "e-test-1" });
  assert.match(r.text, /^Added test event e-test-4 /);
  const a = said(data, r.state, { op: "avert", id: "e-test-1", why: "a test" }, D0, sb);
  assert.match(a.text, /No longer happens \(1\): e-test-1 .*\nHappens instead \(1\): e-test-4 .*\nMoved \(1\): e-test-3 \+20 days, a strong tie to e-test-1\.\nSmaller \(1\): e-test-2 /);
  for (const [bad, pattern] of [[{ on: "e-zz", strength: "strong", effect: "smaller" }, /leans names e-zz/], [{ on: "e-test-1", strength: "huge", effect: "smaller" }, /strong, medium, loose/],
    [{ on: "e-test-1", strength: "strong", effect: "bigger" }, /smaller, later, stops/]]) {
    const x = add(r.state, { in: 5, leans: [bad] });
    assert.match(x.text, pattern);
    assert.deepEqual(x.state, r.state, "nothing was added");
  }
  assert.match(add(r.state, { in: 5, instead: "e-zz" }).text, /instead names e-zz/);
  const w = said(data, a.state, { op: "weaken", id: "e-test-2", why: "a test" }, D0, sb);
  const c = said(data, w.state, { op: "test", clear: true }, D0, sb);
  assert.deepEqual([c.state.averted, c.state.weakened, c.state.tests], [{}, {}, []]);
});

test("the world action's help names weaken and changed", () => {
  assert.match(said(base([]), world(), {}).text, /\| delay \{id, days, why\} \| weaken \{id, why\} \| restore \{what\} \| changed \| who \{name\}/);
});
