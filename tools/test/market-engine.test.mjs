// Tests for prices that move (issue #215, brief project-files/briefs/moving-prices.md): the pure rules
// (malus-narrator/market-engine.js) over the real lists (dm-kit/foundry/market.json), and the inn's bill, the keep, the
// tolls and Altdorf's market in shop-engine.js. Run: node --test tools/test/*.test.mjs
// The place, the marks' store and the shop's own answers: market.test.mjs. The real check: dm-kit/build-test/moving-prices/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const M = await import(MOD("market-engine.js")), E = await import(MOD("shop-engine.js"));
const DATA = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/market.json"), "utf8"));
const NEVER = [...DATA.rooms, ...DATA.stables];
const mark = (a, day = 100) => M.newMark(a, day).mark;

test("the Events table's two price events, by their numbers alone", () => {
  for (const n of [49, 50, 51, 52]) assert.equal(M.eventKind(n), "crop", String(n));
  for (const n of [41, 42, 43, 44]) assert.equal(M.eventKind(n), "weather", String(n));
  for (const n of [1, 40, 45, 48, 53, 100]) assert.equal(M.eventKind(n), null, String(n));
});

test("a mark: each kind's own numbers, and what is refused", () => {
  assert.deepEqual(mark({ kind: "crop" }), { kind: "crop", what: "food", by: 100, why: "the harvest failed here", day: 100, until: null });
  assert.equal(mark({ kind: "Weather" }).by, 20);
  assert.deepEqual([mark({ kind: "fair" }).what, mark({ kind: "fair" }).until, mark({ kind: "fair", days: 2 }).until], ["goods", 103, 102]);
  assert.equal(mark({ kind: "crop", why: "  blight on the rye " }).why, "blight on the rye");
  assert.deepEqual(mark({ kind: "dear", what: "goods", by: 50, why: "the road is cut", days: 4 }), { kind: "dear", what: "goods", by: 50, why: "the road is cut", day: 100, until: 104 });
  assert.equal(mark({ kind: "dear", what: "food", by: 100, why: "a siege" }).until, null);
  for (const a of [{ what: "food", by: 50 }, { by: 50, why: "x" }, { what: "wine", by: 50, why: "x" }]) assert.match(M.newMark({ kind: "dear", ...a }, 1).error, /dear needs what/);
  for (const by of [9, 101, 200, "much", undefined]) assert.match(M.newMark({ kind: "dear", what: "food", why: "x", by }, 1).error, /10 to 100 per cent/, String(by));
  assert.match(M.newMark({ kind: "siege" }).error, /^kind is/);
  for (const days of [0, -1, "x", 1.5]) assert.match(M.newMark({ kind: "fair", days }, 1).error, /^days is/, String(days));
  assert.match(M.newMark({ kind: "crop", days: 3 }, 1).error, /until the next adventure ends/);
});

test("what is food: every listed name, however it is typed; rooms and stabling are never touched; the rest is goods", () => {
  for (const n of DATA.food) assert.equal(M.classOf(n, DATA), "food", n);
  for (const n of NEVER) assert.equal(M.classOf(n, DATA), null, n);
  assert.equal(M.classOf("bugman's xxxxxx ale, PINT", DATA), "food", "a straight apostrophe and capitals");
  assert.equal(M.classOf("Sword", DATA), "goods");
  const crop = [mark({ kind: "crop" })], fair = [mark({ kind: "fair" })];
  for (const n of DATA.food) assert.equal(M.raise(24, M.highest(crop, M.classOf(n, DATA))), 48, n);
  for (const n of [...NEVER, "Sword"]) assert.equal(M.raise(24, M.highest(crop, M.classOf(n, DATA))), 24, n);
  for (const n of NEVER) assert.equal(M.highest(fair, M.classOf(n, DATA)), null, `${n} at a fair`);
  assert.equal(M.raise(240, M.highest(fair, "goods")), 480);
  assert.equal(M.raise(24, M.highest(fair, "food")), 48, "a fair is all goods, food too");
});

test("what counts towards a PC's keep: a bed, food and drink, not a stable", () => {
  for (const n of [...DATA.food, ...DATA.rooms]) assert.ok(M.isKeep(n, DATA), n);
  for (const n of [...DATA.stables, "Sword"]) assert.ok(!M.isKeep(n, DATA), n);
  assert.ok(!M.isKeep("Rations, 1 day", null));
});

test("the highest alone counts, so nothing is ever above double", () => {
  const list = [mark({ kind: "weather" }), mark({ kind: "crop" }), mark({ kind: "fair" }), M.PEDLAR, M.DOUBLE];
  assert.equal(M.raise(10, M.highest(list, "food")), 20);
  assert.deepEqual(M.highest([mark({ kind: "weather" }), M.PEDLAR], "food").by, 20);
  assert.equal(M.highest([mark({ kind: "weather" }), M.PEDLAR], "goods").why, "a pedlar's price");
  assert.equal(M.raise(5, M.highest([mark({ kind: "weather" })], "food")), 6);
  assert.equal(M.highest([], "food"), null);
  assert.equal(M.raise(7, null), 7);
});

test("one mark of a kind in a place, and how long each holds", () => {
  const at = (a, place) => ({ ...mark(a), place });
  assert.ok(M.sameMark(at({ kind: "crop" }, "Ubersreik"), at({ kind: "crop" }, "ubersreik")));
  assert.ok(!M.sameMark(at({ kind: "crop" }, "Ubersreik"), at({ kind: "crop" }, "Bögenhafen")));
  assert.ok(M.sameMark(at({ kind: "crop" }, "Bögenhafen"), at({ kind: "crop" }, "Bogenhafen")));
  assert.ok(!M.sameMark(at({ kind: "dear", what: "food", by: 20, why: "x" }, "A"), at({ kind: "dear", what: "goods", by: 20, why: "x" }, "A")));
  const fair = mark({ kind: "fair", days: 2 }), crop = mark({ kind: "crop" });
  assert.deepEqual(M.live([fair, crop], 101), [fair, crop]);
  assert.deepEqual(M.live([fair, crop], 102), [crop]);
});

test("a town's own rule, by any name the place goes by", () => {
  assert.equal(M.townRule(DATA, ["The Drunken Hart", "altdorf"]).exotic, 10);
  assert.equal(M.townRule(DATA, ["Middenheim"]).leg, 12);
  assert.equal(M.townRule(DATA, ["Ubersreik", null]), null);
  assert.equal(M.townRule(null, ["Altdorf"]), null);
});

// ---------- shop-engine.js: the three bills, and Altdorf's market ----------
test("an inn's bill: Core p. 302's prices at all three qualities, the mark on meals and drink only", () => {
  const a = { room: "private", nights: 3, meals: 6, ales: 4, stables: 1 }, up = { by: 100, why: "x" };
  const usual = E.innBill(a);
  assert.deepEqual([usual.bp, usual.living, usual.nights, usual.up], [360 + 72 + 12 + 30, 360 + 72 + 12, 3, false]);
  assert.equal(usual.what, "3 nights in a private room, 6 meals, 4 ales, stabling for an animal");
  assert.equal(E.innBill({ ...a, quality: "poor" }).bp, 180 + 36 + 6 + 30, "half, and the stable as it is");
  const fine = E.innBill({ ...a, quality: "fine" });
  assert.deepEqual([fine.bp, fine.what], [720 + 144 + 24 + 30, "3 nights in a private room, 6 meals, 4 ales, stabling for an animal at a fine inn"]);
  const dear = E.innBill(a, up);
  assert.deepEqual([dear.bp, dear.up], [360 + 144 + 24 + 30, true]);
  assert.deepEqual(dear.parts, ["3 nights in a private room 1 GC 10/-", "6 meals 12/-, listed 6/-", "4 ales 2/-, listed 1/-", "stabling for an animal 2/6"]);
  assert.deepEqual([E.innBill({ room: "private", nights: 3 }, up).bp, E.innBill({ room: "private", nights: 3 }, up).up], [360, false], "a room alone costs what it did");
  assert.equal(E.innBill({ room: "common", nights: 7, meals: "2 a day", ales: "3 per day" }).bp, 7 * (10 + 24 + 9), "the plain inn day, 43d, for a week");
  assert.equal(E.innBill({ ales: 3, quality: "poor" }).bp, 5, "rounded once, on the line");
  assert.equal(E.innBill({ stables: 2, nights: 2 }).living, 0);
  for (const bad of [{ room: "attic" }, { room: "common", quality: "grand" }, { meals: "lots" }, { meals: -2 }, {}]) assert.ok(E.innBill(bad).error, JSON.stringify(bad));
});

test("the week's keep: nothing paid, part, all; a payment counts once; nights paid ahead carry on", () => {
  const silver4 = { tier: "Silver", standing: 4 }, k = (o) => E.keepOf({ status: silver4, days: 7, today: 107, ...o });
  assert.deepEqual(k({}), { days: 7, need: 168, paid: 0, due: 168, used: {} });
  assert.equal(E.keepOf({ status: { tier: "Gold", standing: 1 }, days: 7, today: 107 }).due, 840);
  assert.equal(E.keepOf({ status: { tier: "Brass", standing: 2 }, days: 7, today: 107 }).due, 7);
  assert.equal(E.keepOf({ status: { tier: "Brass", standing: 0 }, days: 7, today: 107 }).due, 0);
  assert.deepEqual(k({ paid: [{ id: "a", bp: 100, day: 101 }] }), { days: 7, need: 168, paid: 100, due: 68, used: { a: 100 } });
  assert.equal(k({ paid: [{ id: "a", bp: 100, day: 100 }, { id: "b", bp: 90, day: 107 }] }).due, 0, "arrival day and today both count");
  assert.equal(k({ paid: [{ id: "a", bp: 100, day: 99 }] }).due, 168, "the week before does not");
  assert.equal(k({ paid: [{ id: "a", bp: 100, day: 101, used: 100 }] }).due, 168, "counted once already");
  const late = { id: "a", bp: 100, day: 99, late: true };
  assert.deepEqual([k({ paid: [late] }).due, k({ paid: [late] }).used.a], [68, 100], "a card still unpaid at the last count, paid since");
  // two weeks' inn paid on the day of arrival
  const inn = { id: "i", bp: 400, day: 100, nights: 14 }, one = k({ paid: [inn] });
  assert.deepEqual([one.due, one.used.i], [0, 168]);
  const two = E.keepOf({ status: silver4, days: 7, today: 114, last: 107, paid: [{ ...inn, used: one.used.i }] });
  assert.deepEqual([two.due, two.used.i], [0, 400]);
  assert.equal(k({ last: 300 }).due, 168, "the calendar went back");
  // asked again the same day, and after three days
  assert.equal(k({ last: 107 }).days, 0);
  assert.deepEqual([E.keepOf({ status: silver4, days: 7, today: 110, last: 107 }).days, E.keepOf({ status: silver4, days: 7, today: 110, last: 107 }).due], [3, 72]);
});

test("which plain bills are for a bed, food or drink", () => {
  for (const w of ["a week at the inn", "a private room", "a round of ales", "supper", "Board and lodging"]) assert.ok(E.isLiving(w), w);
  for (const w of ["a healer's fee", "a fine for the brawl at the tavern", "stabling at the Red Boar inn", "passage on board the barge", "a broken bed", "a licence from the innkeepers' guild", "a fine", "20 miles inside a coach", "a toll", "a salesman's licence", ""]) assert.ok(!E.isLiving(w), w);
});

test("a journey's tolls: people, animals, towns, a town's own price", () => {
  const t = E.tolls({ miles: 60, people: 3, towns: 1 });
  assert.deepEqual([t.bp, t.what], [3 * 6 * 2, "tolls for 3 people"]);
  assert.deepEqual(t.parts, ["2 gates on 60 miles of road, 6 legs at 2d: 2/-", "the town's gate, 6 legs at 2d: 1/-"]);
  assert.equal(E.tolls({ miles: 60, people: 1, animals: 2, rate: 4 }).bp, 2 * 10 * 4);
  assert.equal(E.tolls({ miles: 59, people: 1 }).bp, 4, "one gate short of 60 miles");
  const leg = (n) => (n === "Middenheim" ? 12 : null);
  const midd = E.tolls({ miles: 30, people: 3, towns: ["Middenheim", "Ubersreik"] }, leg);
  assert.equal(midd.bp, 12 + 72 + 12);
  assert.match(midd.parts.join("; "), /Middenheim's gate, 6 legs at 1\/-: 6\/-; Ubersreik's gate, 6 legs at 2d: 1\/-/);
  assert.equal(E.tolls({ miles: 0, people: 1, towns: "Middenheim" }, leg).bp, 24);
  assert.equal(E.tolls({ miles: 30, people: 3, towns: "none" }).bp, 12, "no town is no gate");
  assert.match(E.tolls({ miles: 20, people: 3 }).error, /^no gate on 20 miles/);
  for (const bad of [{ miles: 60 }, { miles: -5, people: 1 }, { miles: 60, people: 1.5 }]) assert.match(E.tolls(bad).error, /^give miles/, JSON.stringify(bad));
  for (const rate of [0, 5, "x"]) assert.match(E.tolls({ miles: 60, people: 1, rate }).error, /^rate/, String(rate));
});

test("Altdorf's market: an Exotic thing on 10, a fail that stands one day", () => {
  assert.deepEqual(E.chanceOf(null, "city", "exotic", 0, 10), { base: 10, chance: 10, stock: null, auto: null });
  assert.equal(E.chanceOf(null, "city", "exotic", 20, 10).chance, 30);
  assert.equal(E.chanceOf(null, "city", "exotic").auto, "out", "anywhere else");
  assert.equal(E.chanceOf(null, "city", "rare", 0, 10).chance, 45);
  const fail = { day: 100, size: "city", inStock: false };
  assert.ok(E.stands(fail, 100, true) && !E.stands(fail, 101, true) && E.stands(fail, 101));
  assert.ok(E.stands({ ...fail, inStock: true }, 106, true));
  assert.match(E.stockResult({ item: "Pistol", rarity: "rare", size: "city", chance: 45, roll: 80, daily: "Altdorf's own rule" }).text, /Not in stock\. They may try again tomorrow \(Altdorf's own rule\)\.$/);
});
