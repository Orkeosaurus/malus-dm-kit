// Tests for food and water (issue #80, 2026-12-04; brief project-files/briefs/food-and-water.md): the engine
// (malus-narrator/food-engine.js) on made-up people. Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
// The real check is the PC step (the brief's "How to check it worked", dm-kit/build-test/food/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const E = await import(pathToFileURL(path.join(MOD, "food-engine.js")).href);

const S = 86400, H = 3600;
const dawnAt = (n) => n * S + 6 * H;
const day = (st, n, o = {}) => E.dawn(st, { k: dawnAt(n), S, have: 0, water: "free", need: 0.5, cap: 0, stock: 0, ...o });
// run n dawns from day 1 with the same inputs, rolling every test as `ok`; returns each dawn's result
function run(n, o = {}, ok = false, st0 = null) {
  let st = st0, out = [];
  for (let i = 1; i <= n; i++) {
    const r = day(st, i, typeof o === "function" ? o(i) : o);
    st = r.st;
    const res = [];
    for (const t of r.due) { st = E.addWait(st, t, dawnAt(i)); const x = E.result(st, t.need, { ok }); st = x.st; res.push(x); }
    out.push({ ...r, st, res });
  }
  return out;
}

// ---------- the data file ----------
test("food-items.json parses, and every entry is food (days) or water (gallons)", () => {
  const f = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/food-items.json"), "utf8"));
  assert.ok(Array.isArray(f.items) && f.items.length >= 5);
  for (const x of f.items) assert.ok(x.name && ((x.food > 0) !== (x.water > 0)), JSON.stringify(x));
  assert.equal(f.items.find((x) => x.name === "Waterskin").water, 1, "a waterskin holds a gallon (Core p. 301)");
});
test("item names: rations, groceries, waterskins, barrels; anything else is not food", () => {
  assert.deepEqual(E.itemKind("Rations"), { food: 1 });
  // the real names (the PC step's probe, 2026-12-04): Core, a PC's sheet, Sea of Claws with its curly apostrophe
  for (const n of ["Rations, 1 day", "Rations (1 day)", "Day’s Ration of Hard Tack", "Day's Ration of Preserves", "Day’s Ration of Fermented Cabbage Broth"]) assert.deepEqual(E.itemKind(n), { food: 1 }, n);
  assert.equal(E.itemKind("Blessing of Recuperation"), null);
  assert.deepEqual(E.itemKind("rations"), { food: 1 });
  assert.deepEqual(E.itemKind("Ration"), { food: 1 });
  assert.deepEqual(E.itemKind("Food, groceries/day"), { food: 1 });
  assert.deepEqual(E.itemKind("Waterskin"), { water: 1 });
  assert.deepEqual(E.itemKind("Barrel of Fresh Water"), { water: 32 });
  assert.equal(E.itemKind("Lantern"), null);
  assert.equal(E.itemKind("Hand Weapon"), null);
  const sh = E.sheetFood([{ id: "a", name: "Rations", qty: 3 }, { id: "b", name: "Waterskin", qty: 2 }, { id: "c", name: "Rope", qty: 1 }]);
  assert.equal(sh.food, 3);
  assert.equal(sh.water, 2);
  assert.equal(E.pickRation(sh).id, "a");
});

// ---------- dawns ----------
test("a day runs dawn to dawn: the dawns at 06:00 inside a stretch, the end counted, the start not", () => {
  assert.deepEqual(E.dawnsIn(dawnAt(1) - H, dawnAt(3)), [dawnAt(1), dawnAt(2), dawnAt(3)]);
  assert.deepEqual(E.dawnsIn(dawnAt(1), dawnAt(1) + 23 * H), []);
  assert.deepEqual(E.dawnsIn(dawnAt(1) + 1, dawnAt(2) + 1), [dawnAt(2)]);
  assert.deepEqual(E.dawnsIn(5, 5), []);
});
test("the first dawn after switching on counts only after 12 hours of counting (a reading)", () => {
  const sp = E.normSpace({ on: true, since: dawnAt(1) - 6 * H });
  assert.equal(E.counts(sp, dawnAt(1)), false);
  assert.equal(E.counts(sp, dawnAt(2)), true);
  assert.equal(E.counts(E.normSpace({ on: true, since: dawnAt(1) - 13 * H }), dawnAt(1)), true);
  assert.equal(E.counts(E.normSpace({ on: false }), dawnAt(1)), false);
});

// ---------- food ----------
test("a fed day: one day's food comes off the sheet; nothing is counted", () => {
  const r = day(null, 1, { have: 3 });
  assert.equal(r.take.food, 1);
  assert.equal(r.ate, true);
  assert.equal(r.st.noFood, 0);
  assert.deepEqual(r.due, []);
});
test("skip: that day nothing comes off and it is a day without food", () => {
  const r = day({ skip: { at: dawnAt(1) - 3 * H } }, 1, { have: 3 });
  assert.equal(r.take.food, 0);
  assert.equal(r.ate, false);
  assert.equal(r.st.noFood, 1);
  assert.equal(r.st.skip, null, "a skip is one day");
  assert.equal(day(r.st, 2, { have: 3 }).take.food, 1);
});
test("a skip given for another day does nothing on this one", () => {
  const r = day({ skip: { at: dawnAt(1) - 30 * H } }, 1, { have: 3 });
  assert.equal(r.take.food, 1);
});
test("no food: a test every second day, Challenging, then Difficult (-10)", () => {
  const rs = run(4);
  assert.deepEqual(rs.map((r) => r.due.length), [0, 1, 0, 1]);
  assert.equal(rs[1].due[0].diff, "challenging");
  assert.equal(rs[1].due[0].need, "food");
  assert.equal(rs[3].due[0].diff, "difficult");
});
test("a first failed food test puts Starvation 1 on; the second puts Starvation 2+ on in its place, with the damage", () => {
  const rs = run(4);
  assert.equal(rs[1].res[0].add, "starvation1");
  assert.equal(rs[1].res[0].damage, false);
  assert.equal(rs[3].res[0].add, "starvation2");
  assert.deepEqual(rs[3].res[0].remove, ["starvation1"]);
  assert.equal(rs[3].res[0].damage, true);
});
test("each later fail costs the damage again; the penalty does not deepen", () => {
  const rs = run(6);
  assert.equal(rs[5].res[0].add, "starvation2");
  assert.equal(rs[5].res[0].damage, true);
  assert.equal(rs[5].st.fails.food, 3);
});
test("a passed test changes nothing but the count; the next fail is still the first", () => {
  let st = run(2, {}, true).at(-1).st;
  assert.equal(st.fails.food, 0);
  const r = day(st, 3); st = r.st;
  const r4 = day(st, 4);
  assert.equal(r4.due[0].diff, "difficult");
  st = E.addWait(r4.st, r4.due[0], dawnAt(4));
  assert.equal(E.result(st, "food", { ok: false }).add, "starvation1");
});
test("the difficulty stops at Very Hard (-30): the fifth and sixth tests in a row are both Very Hard", () => {
  const rs = run(6, { water: "scarce", cap: 0, have: 5 }, true);
  const diffs = rs.flatMap((r) => r.due.filter((t) => t.need === "water").map((t) => t.diff));
  assert.deepEqual(diffs, ["challenging", "difficult", "hard", "vhard", "vhard", "vhard"]);
});
test("Stone Soup: one ration lasts two days, and the test falls every third day", () => {
  const a = day(null, 1, { have: 1, stoneSoup: true });
  assert.equal(a.take.food, 1);
  assert.equal(a.st.half, true);
  const b = day(a.st, 2, { have: 0, stoneSoup: true });
  assert.equal(b.take.food, 0);
  assert.equal(b.ate, true);
  const rs = run(3, { stoneSoup: true });
  assert.deepEqual(rs.map((r) => r.due.length), [0, 0, 1]);
});
test("foraged or covered (fed): nothing comes off, and that day counts as fed", () => {
  const r = day({ fed: { at: dawnAt(1) - 5 * H, why: "foraged", water: false } }, 1, { have: 3 });
  assert.equal(r.take.food, 0);
  assert.equal(r.ate, true);
  assert.equal(r.st.fed, null);
});
test("fed or skip said at the very dawn a pass stopped on covers the next dawn", () => {
  const f = day({ fed: { at: dawnAt(0), why: "an inn" } }, 1, { have: 3 });
  assert.equal(f.take.food, 0);
  assert.equal(f.how.food, "fed");
  const s = day({ skip: { at: dawnAt(0) } }, 1, { have: 3 });
  assert.equal(s.how.food, "skipped");
});

// ---------- water ----------
test("water free: nothing is drunk off a sheet, the skins stay full", () => {
  const r = day({ skins: 0.5 }, 1, { have: 1, water: "free", cap: 1 });
  assert.equal(r.take.skins, 0);
  assert.equal(r.st.skins, null);
  assert.equal(r.drank, true);
});
test("water scarce: half a gallon a day, so a full waterskin lasts two days; then a test each day", () => {
  const o = { have: 9, water: "scarce", need: 0.5, cap: 1 };
  const rs = run(5, o);
  assert.deepEqual(rs.map((r) => r.drank), [true, true, false, false, false]);
  assert.equal(rs[0].take.skins, 0.5);
  assert.deepEqual(rs.map((r) => r.due.length), [0, 0, 1, 1, 1]);
  assert.equal(rs[2].res[0].add, "thirst1");
  assert.equal(rs[3].res[0].add, "thirst2");
  assert.deepEqual(rs[3].res[0].remove, ["thirst1"]);
  assert.equal(rs[3].res[0].damage, true);
});
test("heat doubles what is drunk, a crew drinks a gallon (the space's numbers)", () => {
  assert.equal(E.waterNeed(E.normSpace({})), 0.5);
  assert.equal(E.waterNeed(E.normSpace({ heat: true })), 1);
  assert.equal(E.waterNeed(E.normSpace({ crew: true })), 1);
  assert.equal(E.waterNeed(E.normSpace({ crew: true, heat: true })), 2);
  const r = day(null, 1, { water: "scarce", need: 1, cap: 1, have: 1 });
  assert.equal(r.st.skins, 0);
});
test("the party's water stock covers what the skins do not", () => {
  const r = day({ skins: 0.25 }, 1, { water: "scarce", need: 0.5, cap: 1, stock: 32, have: 1 });
  assert.equal(r.take.skins, 0.25);
  assert.equal(r.take.stock, 0.25);
  assert.equal(r.drank, true);
});
test("found water (fill with days) covers those dawns only", () => {
  const st = { waterFor: { at: dawnAt(1) - H, until: dawnAt(2) }, skins: 0 };
  const o = { water: "scarce", need: 0.5, cap: 1, have: 9 };
  const a = day(st, 1, o), b = day(a.st, 2, o), c = day(b.st, 3, o);
  assert.deepEqual([a.drank, b.drank, c.drank], [true, true, false]);
});

// ---------- how it ends ----------
test("a full day of food and water: every penalty lifts and every count goes back to nothing", () => {
  let st = run(4).at(-1).st;
  assert.equal(st.fails.food, 2);
  const r = day(st, 5, { have: 2 });
  assert.equal(r.ended, true);
  assert.deepEqual(r.st.fails, { food: 0, water: 0 });
  assert.equal(r.st.noFood, 0);
  const rs = run(2, {}, false, r.st);
  assert.equal(rs[1].due[0].diff, "challenging", "a day fed and then hungry again starts from the beginning");
});
test("eating again stops the tests, but the penalties stay until a full day of food and water", () => {
  const o = { water: "scarce", need: 0.5, cap: 0 };
  let st = run(2, o).at(-1).st;                       // hungry and thirsty two days: Starvation 1 and Thirst 2+
  const r = day(st, 3, { ...o, have: 2 });            // food again, still no water
  assert.equal(r.ended, false);
  assert.equal(r.st.noFood, 0);
  assert.equal(r.st.fails.food, 1, "the penalty stays");
  assert.equal(r.st.noWater, 3);
});

// ---------- folded tests (a hand on the calendar) ----------
test("a jump of several days folds a need's tests into one, at the last day's difficulty", () => {
  let st = null;
  for (let i = 1; i <= 4; i++) { const r = day(st, i, { water: "scarce", cap: 0, have: 9 }); st = r.st; for (const t of r.due) st = E.addWait(st, t, dawnAt(i)); }
  assert.equal(st.wait.length, 1);
  assert.equal(st.wait[0].diff, "vhard");
  assert.equal(st.wait[0].folded, 3);
  assert.match(E.testText(st.wait[0]), /4 tests folded into one/);
});

// ---------- foraging ----------
test("foraging feeds 1 + SL, hunting 2 + 2 per SL; a failure feeds nobody", () => {
  assert.equal(E.forageFeeds("forage", 1).n, 2);
  assert.equal(E.forageFeeds("hunt", 1).n, 4);
  assert.equal(E.forageFeeds("camp", 0).n, 1);
  assert.equal(E.forageFeeds("forage", -1).n, 0);
  assert.match(E.forageFeeds("camp", -2).text, /Fatigued/);
  assert.equal(E.forageFeeds("forage").ok, false);
});

// ---------- what players see ----------
test("the strip: food and water days, amber at one day left, red when going without, hidden while off", () => {
  assert.equal(E.strip(null, { on: false, food: 3 }), null);
  assert.deepEqual(E.strip(null, { on: true, food: 3, water: "free" }), { text: "Food 3 days · Water fine", tone: "ok" });
  assert.equal(E.strip(null, { on: true, food: 1, water: "free" }).tone, "amber");
  assert.equal(E.strip(null, { on: true, food: 3, water: "scarce", cap: 1, need: 0.5 }).text, "Food 3 days · Water 2 days");
  const red = E.strip({ noFood: 1 }, { on: true, food: 0, water: "free" });
  assert.equal(red.tone, "red");
  assert.equal(red.text, "No food, day 1 · Water fine · test at dawn");
  assert.match(E.strip({ noWater: 1, wait: [{ need: "water", diff: "challenging" }] }, { on: true, food: 2, water: "scarce", cap: 0 }).text, /Endurance test waiting/);
});
test("the dawn lines say what was eaten and drunk and what waits; the due line names the no-healing rule", () => {
  const r = day(null, 1, { have: 3, water: "scarce", cap: 1, need: 0.5 });
  const line = E.playerLine("Ada", r, { food: 2, water: 1 });
  assert.match(line, /^Dawn: Ada ate a day's food and drank half a gallon\. Food left: 2 days, water left: 1 day\.$/);
  assert.match(E.dawnBits(r, { left: { food: 2, water: 1 } }).join("; "), /ate a day's food \(2 days left\)/);
  assert.equal(E.dueText({ noFood: 3 }), "without food (day 3): no natural healing of Wounds, no Fatigue recovery (Core p. 181)");
  assert.equal(E.dueText(null), "");
});
test("the DM's result line: effect, damage, already done", () => {
  const st = E.addWait(null, { need: "water", diff: "difficult", n: 2, day: 2 }, 0);
  const one = E.result(E.norm({ ...st, fails: { water: 1, food: 0 } }), "water", { ok: false });
  const line = E.resultLine("Ada", "water", { ok: false, sl: -2, what: "the second day without water" }, one, { lost: 4, die: 7, tb: 3, after: 7 });
  assert.match(line, /^\[Food and water, from the DM Helper: Ada failed Endurance \(-2 SL\) against thirst/);
  assert.match(line, /Thirst 2\+ is on in place of Thirst 1/);
  assert.match(line, /4 Wounds lost .* 7 left/);
  assert.match(line, /don't apply any of it again\.\]$/);
  assert.equal(E.woundsLost(2, 4), 1, "at least 1 Wound");
  assert.equal(E.woundsLost(9, 3), 6);
});

// ---------- fair warning ----------
test("travel warns who carries too little for the days ahead, hirelings and animals counted", () => {
  const sp = E.normSpace({ on: true, water: "scarce", grazing: false });
  const lines = E.shortfall([
    { who: "Ada", food: 5, eaters: 1, cap: 4 },
    { who: "Bo", food: 3, eaters: 2, cap: 1 },
    { who: "Horse", food: 0, eaters: 1, animal: true },
  ], 5, sp);
  assert.equal(lines.length, 2, lines.join("\n"));
  assert.ok(!/Ada/.test(lines.join("\n")), "Ada carries enough");
  assert.match(lines.join("\n"), /Bo is short of food .*has 3 days, needs 10 days; water: carries a gallon, needs 2.5 gallons/);
  assert.match(lines.join("\n"), /Horse is short of food/);
  assert.equal(E.shortfall([{ who: "Horse", food: 0, eaters: 1, animal: true }], 5, E.normSpace({ on: true })).length, 0, "grazing feeds animals");
});

// ---------- campaign-neutral ----------
test("the engine names no person, place or plot", () => {
  const src = readFileSync(path.join(MOD, "food-engine.js"), "utf8");
  for (const w of ["Gundrik", "Miri", "Lambert", "Weissbruck", "Night of Blood"]) assert.ok(!src.includes(w), w);
});

// ---------- the Do lines and the Sandbox check ----------
test("every food op a Do line may run is fired by the Sandbox check, or named in its notFired with the reason", () => {
  const ops = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/hand/do.json"), "utf8")).macros["DM Helper"].food.ops;
  const C = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/sandbox/check.json"), "utf8"));
  const fired = new Set(C.lines.filter((l) => l.macro === "DM Helper" && l.args?.action === "food").map((l) => l.args.op));
  const skipped = C.notFired?.["DM Helper"] ?? {};
  assert.ok(ops.length >= 11);
  for (const op of ops) assert.ok(fired.has(op) || skipped[`food ${op}`], `food ${op} is neither fired nor in notFired`);
  const src = readFileSync(path.join(MOD, "food.js"), "utf8");
  for (const op of ops) assert.ok(src.includes(`case "${op}":`), `food.js answers op ${op}`);
});

test("the DM's onerous going for the animals is kept on the space (mounts #111: food {op: care})", () => {
  assert.equal(E.normSpace({}).care, null);
  assert.equal(E.normSpace({ care: "challenging", careWhy: "poor grazing" }).care, "challenging");
  assert.equal(E.normSpace({ care: "very hard" }).care, null, "only Average or Challenging (Up in Arms)");
});
