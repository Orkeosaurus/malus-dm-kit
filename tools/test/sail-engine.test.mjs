// Tests for the pure half of small boats at sea (sailing #132, Build 1; brief project-files/briefs/sailing.md):
// dm-kit/voice/foundry-module/malus-narrator/sail-engine.js. The expected numbers are the Sea of Claws' own ("Seafaring").
// Run anywhere with Node 18+:  node --test tools/test/sail-engine.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/sail-engine.js";

// ---------------------------------------------------------------- speed
test("a boat's miles by its Move are the book's table, for a shift under sail, at the oars and for an hour", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((m) => E.milesFor(m, 8)), [0, 6.5, 12, 18.5, 24, 30.5, 36, 42.5, 48, 54.5, 60]);
  assert.deepEqual([1, 3, 4, 8, 10].map((m) => E.milesFor(m, 2)), [1.5, 5, 6, 12, 15]);
  assert.deepEqual([1, 3, 4, 8, 10].map((m) => E.milesFor(m, 1)), [1, 2.5, 3, 6, 7.5]);
  assert.equal(E.milesFor(12, 8), 72, "past the table, six miles a point");
  assert.equal(E.milesFor(4.5, 8), 27.5, "between two rows, to the nearest half mile");
  assert.equal(E.milesFor(4, 4), 12, "any other stretch, its share of the shift");
  assert.equal(E.milesFor(-1, 8), 0);
  assert.equal(E.yardsFor(3), 6);
  assert.equal(E.yardsFor(8), 16);
});

test("how far she gets by the SL of the Boat Handling Test", () => {
  const m = (sl) => E.speedFor({ m: 6, sl });
  assert.deepEqual([6, 4, 3, 1, 0, -2, -3, -4, -5, -9].map(m), [8, 8, 7, 7, 6, 6, 5, 5, 3, 3]);
  assert.equal(E.speedFor({ m: 4, sl: 0, pct: 25 }), 5, "the wind's share comes before the rest");
  assert.equal(E.speedFor({ m: 4, sl: 2, pct: 25, push: 1 }), 7);
  assert.equal(E.speedFor({ m: 1, sl: -4 }), 0, "never backwards");
});

test("the book's own example: a skiff of Move 3 in choppy water, +1 SL, makes 24 miles in the shift", () => {
  const c = E.handling({ wind: "fresh" });
  assert.deepEqual([c.seas, c.difficulty, c.every], ["choppy", "challenging", "shift"]);
  const leg = E.leg({ m: 3, how: "sail", wind: "light", rel: "tail", sl: 1, hours: 8 });
  assert.equal(leg.m, 4);
  assert.equal(leg.miles, 24);
});

test("pushing it: a hard Sail or Row Test for a point of Move, two only at the oars", () => {
  assert.equal(E.pushTest("sail", 1), "vhard");
  assert.equal(E.pushTest("sail", 2), null);
  assert.equal(E.pushTest("oars", 1), "hard");
  assert.equal(E.pushTest("oars", 2), "vhard");
  assert.equal(E.pushTest("engine", 1), null, "the book has no row for an engine");
  assert.equal(E.shiftHours("sail"), 8);
  assert.equal(E.shiftHours("oars"), 2);
  assert.equal(E.enduranceFor(false), "average");
  assert.equal(E.enduranceFor(true), "difficult");
});

test("who steers by what: each way of moving a boat has its own Boat Handling skill", () => {
  assert.equal(E.handlingSkill("sail"), "Sail");
  assert.equal(E.handlingSkill("oars"), "Row");
  assert.equal(E.handlingSkill("engine"), "Trade (Engineer)");
  assert.equal(E.handlingSkill("engine", { dwarf: true }), "Sail", "a Dwarf ship by its own book");
  assert.equal(E.handlingSkill("beast"), "Animal Training");
  assert.equal(E.oceanBonus(36), 3, "Lore (Oceans) 36: +3, the first digit");
  assert.equal(E.oceanBonus(0), 0);
});

// ---------------------------------------------------------------- the weather
test("the day's weather in four parts, by the season", () => {
  const w = (n, o) => E.weatherOf({ rain: n, heat: n, sight: n, wind: n }, o);
  assert.deepEqual(w(1), { rain: "none", heat: "sweltering", sight: "clear", wind: "doldrums" });
  assert.deepEqual(w(9), { rain: "light", heat: "chilly", sight: "foggy", wind: "storm" });
  assert.deepEqual(w(10), { rain: "heavy", heat: "chilly", sight: "thick", wind: "near" });
  assert.deepEqual(w(10, { season: "winter" }), { rain: "none", heat: "bitter", sight: "clear", wind: "doldrums" });
  assert.deepEqual(w(8, { season: "spring" }), { rain: "heavy", heat: "chilly", sight: "thick", wind: "near" });
  assert.deepEqual(w(7, { season: "autumn" }), w(9));
  assert.deepEqual(w(3, { warm: true }), { rain: "none", heat: "sweltering", sight: "clear", wind: "fresh" }, "a warm sea: 2 off heat and sight alone");
  assert.deepEqual(w(1, { warm: true }), w(1), "never under the table's first row");
});

test("the wind's direction: from the west more often than not", () => {
  assert.deepEqual([1, 6, 7, 8, 9, 10].map((d) => E.windFrom(d)), ["west", "west", "north", "south", "west", "east"]);
  assert.equal(E.windFrom(3, "south"), "south", "another ocean's prevailing wind");
});

test("the wind's change: one step on a 1, never past the ends", () => {
  assert.equal(E.windChange("fresh", 2, true), "fresh");
  assert.equal(E.windChange("fresh", 1, true), "near");
  assert.equal(E.windChange("fresh", 1, false), "light");
  assert.equal(E.windChange("doldrums", 1, false), "light", "the doldrums change only to a light breeze");
  assert.equal(E.windChange("storm", 1, true), "strong", "a violent storm only to a strong gale");
});

test("tail, side and head wind for each heading, port or starboard", () => {
  const t = (h, w) => { const r = E.windOn(h, w); return r.side ? `${r.rel} ${r.side}` : r.rel; };
  assert.deepEqual(["north", "south", "east", "west"].map((w) => t("north", w)), ["head", "tail", "side starboard", "side port"]);
  assert.deepEqual(["north", "south", "east", "west"].map((w) => t("south", w)), ["tail", "head", "side port", "side starboard"]);
  assert.deepEqual(["north", "south", "east", "west"].map((w) => t("east", w)), ["side port", "side starboard", "head", "tail"]);
  assert.deepEqual(["north", "south", "east", "west"].map((w) => t("west", w)), ["side starboard", "side port", "tail", "head"]);
});

test("what the wind does to her speed: every cell of the book's table, sails and others apart", () => {
  const cell = (wind, rel, how) => { const e = E.windEffect(wind, rel, how); return e.becalmed ? "becalmed" : e.batten ? "batten" : `${e.tack ? "tack " : ""}${e.pct}`; };
  const row = (wind, how) => ["tail", "side", "head"].map((rel) => cell(wind, rel, how));
  assert.deepEqual(row("doldrums", "sail"), ["becalmed", "becalmed", "becalmed"]);
  assert.deepEqual(row("light", "sail"), ["0", "0", "-10"]);
  assert.deepEqual(row("fresh", "sail"), ["10", "tack 10", "-25"]);
  assert.deepEqual(row("near", "sail"), ["25", "tack 25", "-50"]);
  assert.deepEqual(row("strong", "sail"), ["25", "batten", "batten"]);
  assert.deepEqual(row("storm", "sail"), ["batten", "batten", "batten"]);
  assert.deepEqual(row("doldrums", "oars"), ["0", "0", "0"], "no wind does not stop the oars");
  assert.deepEqual(row("light", "oars"), ["0", "0", "0"]);
  assert.deepEqual(row("fresh", "oars"), ["0", "0", "0"]);
  assert.deepEqual(row("near", "oars"), ["0", "0", "-10"]);
  assert.deepEqual(row("strong", "oars"), ["10", "-5", "-25"]);
  assert.deepEqual(row("storm", "oars"), ["batten", "batten", "batten"]);
});

test("how hard and how often she is handled: from the weather, or the DM's word", () => {
  const h = (o) => { const c = E.handling(o); return `${c.seas}, ${c.difficulty}, ${c.every}`; };
  assert.equal(h({ wind: "doldrums" }), "calm, average, shift");
  assert.equal(h({ wind: "light" }), "calm, average, shift");
  assert.equal(h({ wind: "near" }), "choppy, challenging, shift");
  assert.equal(h({ wind: "strong" }), "gale, difficult, hour");
  assert.equal(h({ wind: "storm" }), "gale, difficult, hour");
  assert.equal(h({ wind: "light", seas: "rocks" }), "rocks, difficult, hour");
  assert.equal(h({ wind: "light", sight: "thick", seas: "rocks" }), "rocks, hard, hour");
  assert.equal(h({ wind: "light", sight: "misty", seas: "rocks" }), "rocks, difficult, hour", "mist is no heavy fog");
  assert.equal(h({ wind: "storm", seas: "maw" }), "maw, vhard, round");
  assert.equal(h({ wind: "strong", seas: "calm" }), "calm, average, shift", "the DM's word wins");
  assert.equal(E.handling({ wind: "light", seas: "soup" }).error.includes("calm, choppy, gale, rocks"), true);
});

// ---------------------------------------------------------------- a stretch of sailing
test("a side wind tacked gives its share, and not when the tack fails", () => {
  const go = (tack) => E.leg({ m: 4, how: "sail", wind: "near", rel: "side", sl: 0, hours: 8, tack });
  assert.equal(go(true).miles, 30.5, "Move 4 and a quarter more: 5");
  assert.equal(go(false).miles, 24);
  assert.equal(go(null).miles, 24, "nobody tried");
  assert.equal(E.leg({ m: 4, how: "oars", wind: "near", rel: "side", sl: 0, hours: 2 }).miles, 6);
});

test("becalmed: no way on a sail, the oars go on", () => {
  const s = E.leg({ m: 4, how: "sail", wind: "doldrums", rel: "tail", sl: 5, hours: 8 });
  assert.deepEqual([s.mode, s.miles], ["becalmed", 0]);
  assert.equal(E.leg({ m: 4, how: "oars", wind: "doldrums", rel: "tail", sl: 0, hours: 2 }).miles, 6);
});

test("battened down she runs at a quarter of her speed the way the wind blows, or lies at anchor", () => {
  const b = (rel, more) => E.leg({ m: 4, how: "sail", wind: "storm", rel, sl: 3, hours: 8, ...more });
  assert.deepEqual([b("tail").mode, b("tail").miles, b("tail").way], ["battened", 6.5, "on"]);
  assert.equal(b("head").way, "back");
  assert.equal(b("side", { side: "port" }).way, "starboard", "a wind from port blows her to starboard");
  assert.equal(b("side", { side: "starboard" }).way, "port");
  assert.deepEqual([b("tail", { anchor: true }).miles, b("tail", { anchor: true }).mode], [0, "anchored"]);
});

// ---------------------------------------------------------------- on deck in the weather
test("rain on a Test made on deck, by the skill", () => {
  const r = (rain) => ["Athletics", "Climb", "Ranged (Blackpowder)", "Sail", "Row", "Navigation", "Perception", "Leadership", "Heal"].map((s) => E.rainOn(s, rain));
  assert.deepEqual(r("none"), [0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(r("light"), [-10, -10, -10, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(r("heavy"), [-20, -20, -20, -10, -10, -10, -10, -10, 0]);
  assert.deepEqual(r("very heavy"), [-30, -30, -30, -20, -20, -20, -20, -20, -10]);
  assert.equal(E.rainOn("Sail (Caravel)", "heavy"), -10, "a Sail speciality is Sail");
  assert.equal(E.rainOn("Ranged (Bow)", "heavy"), 0, "only powder minds the wet");
});

test("fog takes SL from shots, Navigation and looking, past its distance", () => {
  assert.equal(E.fogOn("Navigation", "misty"), -1);
  assert.equal(E.fogOn("Navigation", "foggy"), -2);
  assert.equal(E.fogOn("Navigation", "thick"), -3);
  assert.equal(E.fogOn("Perception", "misty", { yards: 20 }), 0, "20 yards or nearer: seen well enough");
  assert.equal(E.fogOn("Perception", "misty", { yards: 21 }), -1);
  assert.equal(E.fogOn("Ranged (Bow)", "thick", { yards: 6 }), -3);
  assert.equal(E.fogOn("Ranged (Bow)", "foggy", { yards: 10 }), 0);
  assert.equal(E.fogOn("Perception", "thick", { yards: 100, sight: false }), 0, "listening");
  assert.equal(E.fogOn("Sail", "thick"), 0);
});

test("heat and cold: the Endurance Test, how often, and the water a hand drinks", () => {
  const t = (h) => { const x = E.heatTest(h); return x && [x.kind, x.difficulty, x.every, x.gallons]; };
  assert.deepEqual(t("sweltering"), ["heat", "challenging", 2, 2]);
  assert.deepEqual(t("hot"), ["heat", "average", 4, 2]);
  assert.equal(t("mild"), null);
  assert.deepEqual(t("chilly"), ["cold", "average", 4, 1]);
  assert.deepEqual(t("bitter"), ["cold", "challenging", 2, 1]);
});

test("sea sickness: a first voyage, and rough weather for those already used to the sea; never an Elf", () => {
  assert.equal(E.seaSick({ species: "Human" }).difficulty, "difficult");
  assert.equal(E.seaSick({ species: "Dwarf", used: true, wind: "near" }), null);
  assert.equal(E.seaSick({ species: "Dwarf", used: true, wind: "strong" }).difficulty, "challenging");
  assert.equal(E.seaSick({ species: "Halfling", used: false, wind: "storm" }).difficulty, "difficult");
  assert.equal(E.seaSick({ species: "Wood Elf", wind: "storm" }), null);
  assert.equal(E.seaSick({ species: "High Elf" }), null);
});

// ---------------------------------------------------------------- bearings
const out60 = (o) => E.setOut({ boat: "Skiff", to: "the port", miles: 60, heading: "north", ...o });
const sailing = (miles, way = "on") => ({ mode: "under way", miles, way, m: 4 });
const at = (v) => [v.left, v.aside, v.think.left, v.think.aside];

test("a boat on course: where she is and where they think she is go together", () => {
  let v = out60();
  assert.deepEqual(at(v), [60, 0, 60, 0]);
  v = E.sailOn(v, sailing(24)).v;
  assert.deepEqual(at(v), [36, 0, 36, 0]);
  assert.equal(v.made, 24);
  const end = E.sailOn(v, sailing(48));
  assert.equal(end.arrived, true);
  assert.equal(end.sailed, 36, "only what was left");
  assert.equal(end.v.left, 0);
});

test("the Bearings table: known, right, a little off (nothing the first time), off, wildly off", () => {
  assert.deepEqual([5, 4, 3, 0].map((sl) => E.bearings(sl).key), ["known", "known", "right", "right"]);
  assert.deepEqual(E.bearings(-1), { key: "slight", change: false, mod: 0 });
  assert.deepEqual(E.bearings(-2, true), { key: "slight", change: true, mod: 0 });
  assert.deepEqual(E.bearings(-4), { key: "off", change: true, mod: 0 });
  assert.deepEqual(E.bearings(-5), { key: "wild", change: true, mod: 2 });
});

test("the Course Change table by its d10", () => {
  const c = (d, mod = 0) => E.courseChange(d, mod).key;
  assert.deepEqual([1, 3, 4, 6, 7, 9, 10].map((d) => c(d)), ["lost", "lost", "tenth", "tenth", "quarter", "quarter", "side"]);
  assert.deepEqual([c(9, 2), c(10, 2)], ["side", "about"]);
});

test("off by a right angle: the port comes no nearer, and only the DM knows", () => {
  let v = out60();
  const n = E.navigate(v, { sl: -4, change: 10, side: 3 });
  assert.equal(n.key, "off"); assert.equal(n.change, "side"); assert.equal(n.v.off, "starboard");
  v = E.sailOn(n.v, sailing(24)).v;
  assert.deepEqual(at(v), [60, 24, 36, 0]);
  assert.equal(E.gap(v), 34, "60 and 24 truly, 36 and 0 as they think: 34 miles out");
  // the next day's Test goes well enough to steer true again, but not to know where she is
  v = E.navigate(v, { sl: 1 }).v;
  assert.equal(v.off, null);
  assert.deepEqual(at(v), [60, 24, 36, 0]);
  // +4 SL with charts: they find out, and set a straight course from there
  const k = E.navigate(v, { sl: 4 });
  assert.equal(k.v.left, 64.5); assert.equal(k.v.aside, 0);
  assert.deepEqual(k.v.think, { left: 64.5, aside: 0 });
  // without charts the heading is all they get
  assert.deepEqual(at(E.navigate(v, { sl: 6, charts: false }).v), [60, 24, 36, 0]);
});

test("turned about, a tenth longer, and a little off twice", () => {
  const about = E.navigate(out60(), { sl: -6, change: 10, side: 8 });
  assert.equal(about.v.off, "back");
  assert.deepEqual(at(E.sailOn(about.v, sailing(12)).v), [72, 0, 48, 0]);
  assert.deepEqual(at(E.navigate(out60(), { sl: -3, change: 5, side: 1 }).v), [66, 0, 60, 0]);
  assert.deepEqual(at(E.navigate(out60(), { sl: -3, change: 8, side: 1 }).v), [75, 0, 60, 0]);
  const once = E.navigate(out60(), { sl: -1, change: 8, side: 1 });
  assert.equal(once.change, null); assert.equal(once.v.slight, true);
  const twice = E.navigate(once.v, { sl: -2, change: 8, side: 1 });
  assert.equal(twice.change, "quarter"); assert.equal(twice.v.slight, false);
  const lost = E.navigate(out60(), { sl: -3, change: 2, side: 1 });
  assert.equal(lost.v.lost, true);
  assert.deepEqual(at(lost.v), [60, 0, 60, 0]);
  assert.equal(E.navigate(lost.v, { sl: 4 }).v.lost, false);
});

test("blown off sideways, battened down, they know it and steer back for the port", () => {
  const v = E.sailOn(out60({ miles: 40 }), { mode: "battened", miles: 9, way: "port", m: 1.5 }).v;
  assert.deepEqual(at(v), [40, -9, 40, -9]);
  assert.equal(E.gap(v), 0);
  const n = E.navigate(v, { sl: 0 }).v;
  assert.deepEqual(at(n), [41, 0, 41, 0], "a straight course from where she lies");
});

test("past the port, too far out to see it: no landfall", () => {
  const v = { ...out60({ miles: 20 }), aside: 15 };
  const r = E.sailOn(v, sailing(30));
  assert.equal(r.arrived, false);
  assert.equal(r.v.left, -10);
  assert.equal(r.abreast, true);
  assert.equal(E.sailOn({ ...v, aside: 2 }, sailing(30)).arrived, true, "two miles off, she sees it");
});

// ---------------------------------------------------------------- the hull
test("past Move +4 the hull is strained: its Toughness Test, how often, and the Damage of a failure", () => {
  const s = (over) => { const x = E.strain({ base: 4, m: 4 + over }); return x && [x.difficulty, x.every, x.damage(-3)]; };
  assert.equal(s(4), null);
  assert.deepEqual(s(5), ["average", "hour", 4]);
  assert.deepEqual(s(6), ["challenging", "hour", 5]);
  assert.deepEqual(s(7), ["difficult", "minute", 6]);
  assert.deepEqual(s(8), ["hard", "round", 8]);
  assert.deepEqual(s(9), ["vhard", "round", 11]);
  assert.deepEqual(s(12), ["vhard", "round", 11]);
  assert.equal(E.strain({ base: 4, m: 8.5 }), null, "half a point is not the next row");
  assert.equal(E.strain({ base: 4, m: 9 }).damage(-0), 1, "a failure with no SL is the row's own Damage");
});

test("fouling by the level, and what the dock asks", () => {
  const f = (n) => { const x = E.fouling(n); return [x.man, x.m, x.handling, x.price]; };
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(f), [[0, 0, 0, 0], [-1, 0, 0, 5], [-1, -1, 0, 10], [-2, -1, 0, 15], [-2, -2, 0, 20], [-3, -2, -1, 25]]);
  assert.deepEqual(f(9), f(5));
});

test("too much aboard, by the sea's own steps", () => {
  const o = (enc) => { const x = E.overload(enc, 100); return x.unfit ? "unfit" : [x.m, x.man]; };
  assert.deepEqual([80, 100, 101, 120, 121, 140, 141, 150].map(o), [[0, 0], [0, 0], [-1, -1], [-1, -1], [-2, -2], [-2, -2], [-3, -3], [-3, -3]]);
  assert.equal(o(151), "unfit");
  assert.equal(E.overload(10, 0).unfit, false, "a sheet with no Carries caps nothing");
});

// ---------------------------------------------------------------- what lies in the way
test("a lookout's three chances, and how hard it is to steer clear from each", () => {
  assert.deepEqual(E.LOOKOUT.map((x) => [x.yards, x.spot, x.avoid]), [[100, "hard", "easy"], [50, "challenging", "average"], [10, "average", "difficult"]]);
  assert.equal(E.nextLook(null).yards, 100);
  assert.equal(E.nextLook(100).yards, 50);
  assert.equal(E.nextLook(10), null);
  assert.equal(E.nextLook(null, 60).yards, 50, "fog or a dark night: first seen from nearer");
});

test("rocks, shallows, ice and flotsam", () => {
  const h = (k) => { const x = E.hazard(k); return [x.rating, x.ground, x.snag]; };
  assert.deepEqual(h("rocks"), [47, 20, 0]);
  assert.deepEqual(h("a reef"), [47, 20, 0]);
  assert.deepEqual(h("shallows"), [10, 40, 0]);
  assert.deepEqual(h("sandbank"), [10, 40, 0]);
  assert.deepEqual(h("iceberg"), [25, 0, 0]);
  assert.deepEqual(h("flotsam"), [3, 0, 20]);
  assert.equal(E.hazard("a whale"), null);
  assert.deepEqual(E.snagged("tiny"), { man: -2, m: -1 });
  assert.deepEqual(E.snagged("sml"), { man: -2, m: -1 });
  assert.deepEqual(E.snagged("lrg"), { man: -1, m: 0 });
  assert.deepEqual(E.snagged("enor"), { man: 0, m: 0 });
});

test("a collision: each takes the other's rating and the Move of the one that hit", () => {
  assert.equal(E.rating({ t: 20, w: 15 }), 3, "the book's: Toughness 20, 15 Wounds left");
  const skiff = { t: 40, w: 20, m: 6 }, barge = { t: 45, w: 60, m: 3 };
  assert.deepEqual(E.collide({ from: skiff, into: barge }), { from: { damage: 16, ap: 0 }, into: { damage: 12, ap: 0 } });
  assert.deepEqual(E.collide({ from: skiff, into: barge, headOn: true }), { from: { damage: 19, ap: 0 }, into: { damage: 15, ap: 0 } });
  assert.equal(E.collide({ from: skiff, into: barge, struck: "amidships" }).into.damage, 24);
  assert.equal(E.collide({ from: skiff, into: barge, struck: "amidships" }).from.damage, 16);
  assert.equal(E.collide({ from: skiff, into: barge, struck: "stern" }).into.ap, 2);
  assert.deepEqual(E.collide({ from: skiff, into: barge, away: true }), { from: { damage: 13, ap: 0 }, into: { damage: 9, ap: 0 } });
  assert.deepEqual(E.collide({ from: { t: 35, w: 10, m: 4 }, into: { rating: 47 } }), { from: { damage: 51, ap: 0 }, into: { damage: 8, ap: 0 } }, "onto a rock");
});

test("a ram at the bow: the other boat takes it all, unless they meet ram to ram", () => {
  const skiff = { t: 40, w: 20, m: 6 }, barge = { t: 45, w: 60, m: 3 }, armed = { ...skiff, ram: true }, dam = (o) => { const r = E.collide(o); return [r.from.damage, r.into.damage]; };
  assert.deepEqual(dam({ from: armed, into: barge }), [0, 12]);
  assert.deepEqual(dam({ from: armed, into: barge, struck: "amidships" }), [0, 24]);
  assert.deepEqual(dam({ from: skiff, into: { ...barge, ram: true } }), [16, 12], "hers points elsewhere");
  assert.deepEqual(dam({ from: skiff, into: { ...barge, ram: true }, headOn: true }), [19, 0]);
  assert.deepEqual(dam({ from: armed, into: { ...barge, ram: true }, headOn: true }), [19, 15]);
  assert.deepEqual(dam({ from: armed, into: { rating: 47 } }), [skiff.m + 47, E.rating(skiff) + skiff.m], "no ram against a rock");
});

test("a tiller that softens or worsens a collision, by the SL it makes", () => {
  const skiff = { t: 40, w: 20, m: 6 }, barge = { t: 45, w: 60, m: 3 };
  const c = (steer) => { const r = E.collide({ from: skiff, into: barge, steer }); return [r.from.damage, r.into.damage]; };
  assert.deepEqual(c([{ want: "worse", sl: 3 }]), [19, 15]);
  assert.deepEqual(c([{ want: "worse", sl: 3 }, { want: "softer", sl: 2 }]), [17, 13]);
  assert.deepEqual(c([{ want: "softer", sl: -4 }]), [16, 12], "a failed Test changes nothing");
  assert.deepEqual(c([{ want: "softer", sl: 30 }]), [6, 6], "a rating never falls below nothing");
});

test("a strait's current and what it takes from the tiller", () => {
  assert.deepEqual(["weak", "average", "dire"].map((k) => [E.strait(k).m, E.strait(k).sl]), [[4, -1], [8, -2], [16, -3]]);
  assert.equal(E.strait("wide"), null);
});

test("the five whirlpools", () => {
  const w = (k) => { const x = E.whirlpool(k); return [x.m, x.yards, x.path, x.man, x.rating, x.escape.difficulty, x.escape.sl]; };
  assert.deepEqual(w("gentle"), [2, 15, 25, 0, 4, "average", 10]);
  assert.deepEqual(w("whirlpool"), [4, 30, 50, -1, 8, "challenging", 20]);
  assert.deepEqual(w("vortex"), [6, 45, 75, -1, 12, "difficult", 25]);
  assert.deepEqual(w("maelstrom"), [8, 60, 100, -2, 20, "hard", 35]);
  assert.deepEqual(w("the maelstrom"), [10, 100, 150, -2, 50, "vhard", 45]);
});

test("a Round in a whirlpool: pulled in, then her own way if she is handled; out past the edge, or at the centre", () => {
  let s = E.whirlIn("whirlpool");
  assert.equal(s.at, 50);
  let r = E.whirlRound(s, { ok: true, m: 3 });          // pulled 4, sails 3
  assert.equal(r.s.at, 49); assert.equal(r.end, null);
  r = E.whirlRound(s, { ok: true, m: 5 });              // the book's carrack: pulled to 46, on to 51, past 50
  assert.equal(r.end, "out");
  r = E.whirlRound({ ...s, at: 3 }, { ok: false, m: 5 });
  assert.equal(r.s.at, 0); assert.equal(r.end, null); assert.equal(r.damage, 8, "at the centre she is struck every Round");
  s = { ...r.s, total: 17 };
  r = E.whirlRound(s, { sl: 2, ok: true, m: 5 });
  assert.equal(r.s.total, 19); assert.equal(r.damage, 8); assert.equal(r.s.at, 0);
  r = E.whirlRound(s, { sl: 3, ok: true, m: 5 });
  assert.equal(r.freed, true); assert.equal(r.damage, 0); assert.equal(r.s.at, 5); assert.equal(r.s.total, 0);
  assert.equal(E.whirlRound({ ...s, total: 1 }, { sl: -4, ok: false, m: 5 }).s.total, 0, "never under nothing");
});

// ---------------------------------------------------------------- a chase
test("how far a boat gets in a chase, slow boats the worse for it", () => {
  const d = (m, sl) => E.chaseMove({ m, sl });
  assert.deepEqual([4, 0, 3, -1, -3, -4].map((sl) => d(6, sl)), [2, 1, 1, 0, 0, 0]);
  assert.deepEqual([4, 0, -1, -4].map((sl) => d(10, sl)), [3, 2, 1, 0]);
  assert.equal(d(3, 4), 1, "Move 3: one SL off, so +3");
  assert.equal(d(2, 1), 0, "Move 2: two SL off, so -1");
  assert.equal(d(1, 2), 0);
  assert.equal(d(0, 6), 0, "becalmed, she gets nowhere");
});

test("the book's chase: a longship after a carrack, ten Rounds at a time until the guns can speak", () => {
  let c = E.chaseOn({ quarry: "Carrack", pursuer: "Longship", distance: 50, water: 70, reach: 21 });
  assert.equal(E.chaseTimes(c), 10);
  let r = E.chaseStep(c, { quarry: { m: 5, sl: 0 }, pursuer: { m: 6, sl: 4 } });
  assert.equal(r.c.distance, 40); assert.equal(r.times, 10);
  r = E.chaseStep({ ...c, distance: 30 }, { quarry: { m: 5, sl: 0 }, pursuer: { m: 6, sl: 4 } });
  assert.equal(r.c.distance, 21, "never past the reach in one step"); assert.equal(E.chaseTimes(r.c), 1);
  r = E.chaseStep({ ...c, distance: 1 }, { quarry: { m: 5, sl: -4 }, pursuer: { m: 6, sl: 4 } });
  assert.equal(r.c.distance, 0); assert.equal(r.end, "caught");
  r = E.chaseStep({ ...c, distance: 60 }, { quarry: { m: 5, sl: 4 }, pursuer: { m: 6, sl: 0 } });
  assert.equal(r.c.distance, 70); assert.equal(r.end, "away");
});

test("how far is away, by the water", () => {
  assert.deepEqual(["fog", "inlets", "mist", "chop", "open"].map((k) => E.waterOf(k)), [10, 30, 50, 70, 100]);
  assert.equal(E.waterOf("a clear day"), null);
  assert.equal(E.waterOf(45), 45, "the DM's own number");
});

test("a strait's current carries the boat and what they believe alike, whatever her bow does", () => {
  assert.deepEqual(["east", "south", "west", "north"].map((w) => E.wayFrom("east", w)), ["on", "starboard", "back", "port"]);
  const v = { ...E.setOut({ boat: "x", to: "y", miles: 40, heading: "east" }), left: 50, off: "port" };
  const n = E.carried(v, E.wayFrom("east", "south"), 8).v;
  assert.deepEqual([n.left, n.aside, n.think, n.made], [50, 8, { left: 40, aside: 8 }, 8]);
  assert.deepEqual([v.left, v.aside], [50, 0], "the record handed in is not changed");
  const there = E.carried({ ...v, left: 6 }, "on", 8);
  assert.deepEqual([there.arrived, there.sailed, there.v.left], [true, 6, 0], "a current can take her all the way in");
  const past = E.carried({ ...v, left: 6, aside: 20 }, "on", 8);
  assert.deepEqual([past.arrived, past.abreast, past.v.left], [false, true, -2], "or past it, out of sight");
});

test("a new course is laid from where they believe they are, and their mistake goes with them", () => {
  const v = { ...E.setOut({ boat: "x", to: "y", miles: 40, heading: "east" }), left: 50, aside: 3 };
  assert.deepEqual([E.newCourse(v, { heading: "north" }).heading, E.newCourse(v, { heading: "north" }).left], ["north", 50]);
  const n = E.newCourse(v, { heading: "south", to: "z", miles: 25 });
  assert.deepEqual([n.to, n.heading, n.left, n.aside, n.think], ["z", "south", 35, 3, { left: 25, aside: 0 }]);
});
