// Tests for malus-narrator/beds-engine.js (background sounds, spec #174, Build 1): the pure picker
// from facts to layers, the DM's sound lines, the small harmless sounds by the clock, and the data
// file dm-kit/foundry/sound-beds.json itself. No Foundry here.   node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/beds-engine.js")).href);
const DATA = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/sound-beds.json"), "utf8"));
const MOODS = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/soundscape-moods.json"), "utf8"));
const names = (p) => p.layers.map((l) => l.layer).sort();
const level = (p, n) => p.layers.find((l) => l.layer === n)?.level;
const plan = (f) => E.plan({ hour: 12, ...f }, DATA);

test("the data file is whole: every layer, bed, shot and named sound points at something real", () => {
  assert.deepEqual(E.check(DATA), []);
});

test("every mood's bed in soundscape-moods.json is a bed, and the people places have none", () => {
  for (const [name, m] of Object.entries(MOODS.moods)) if (m.bed) assert.ok(DATA.beds[m.bed], `${name}: no bed "${m.bed}"`);
  for (const people of ["tavern", "market street", "village", "docks", "temple", "city at night"]) assert.equal(MOODS.moods[people].bed, undefined, people);
  for (const [mood, bed] of [["forest by day", "wood"], ["forest at night", "wood by night"], ["road", "open road"], ["river", "riverbank"],
    ["rain and storm", "storm"], ["snow and mountain", "hills in snow"], ["cave", "cave"], ["campfire", "camp"], ["swamp", "marsh"], ["quiet interior", "quiet room"]]) {
    assert.equal(MOODS.moods[mood].bed, bed, mood);
  }
  assert.equal(MOODS.moods.tavern.indoor, true);
  assert.equal(MOODS.moods["cellar or dungeon"].underground, true);
});

test("the part of the day by the hour", () => {
  const at = (h) => E.partOfDay(h, DATA.hours);
  assert.deepEqual([4, 5, 7, 8, 18, 19, 21, 22, 23, 0].map(at), ["night", "dawn", "dawn", "day", "day", "dusk", "dusk", "night", "night", "night"]);
});

test("a wood: leaves always, the hour's layer by the clock", () => {
  assert.deepEqual(names(plan({ bed: "wood", hour: 12 })), ["day birds", "leaves"]);
  assert.deepEqual(names(plan({ bed: "wood", hour: 6 })), ["dawn chorus", "leaves"]);
  assert.deepEqual(names(plan({ bed: "wood", hour: 23 })), ["crickets", "leaves"]);
  const dusk = plan({ bed: "wood", hour: 20 });
  assert.deepEqual(names(dusk), ["crickets", "day birds", "leaves"]);
  assert.equal(level(dusk, "day birds"), 0.4);          // 1 at a factor of 0.4
  assert.equal(dusk.part, "dusk");
  assert.equal(dusk.layers[0].file, "assets/malus-ambient/beds/autumn-forest.mp3");
});

test("a bed with a fixed hour keeps it whatever the clock says", () => {
  assert.deepEqual(names(plan({ bed: "wood by night", hour: 12 })), ["crickets", "leaves"]);
});

test("rain: the birds stop, the rain plays; under a roof it is low; underground there is none", () => {
  const out = plan({ bed: "wood", weather: "rain" });
  assert.deepEqual(names(out), ["leaves", "rain"]);
  assert.equal(out.weather, "rain");
  const room = plan({ bed: "quiet room", weather: "rain" });
  assert.equal(level(room, "rain"), 0.35);              // 1 at the roof's 0.35
  assert.deepEqual(names(plan({ bed: "cave", weather: "thunderstorm" })), ["drips", "wind"]);
});

test("the weather's word: the first row that fits; fog and cloud are no sound", () => {
  const w = (s) => E.weatherOf(s, DATA)?.name ?? null;
  assert.deepEqual(["thunderstorm", "rain", "blood-rain", "drizzle", "hail", "snow", "blizzard", "fog", "overcast", "", null].map(w),
    ["storm", "rain", "rain", "drizzle", "rain", "snow", "blizzard", null, null, null, null]);
});

test("the same layer from the place and the weather plays once, at the louder level", () => {
  const p = plan({ bed: "hills in snow", weather: "blizzard" });
  assert.deepEqual(names(p), ["wind"]);
  assert.equal(level(p, "wind"), 0.14);
});

test("a people place keeps its own track and gains only the weather", () => {
  assert.deepEqual(names(plan({ people: true })), []);
  assert.deepEqual(names(plan({ people: true, weather: "rain" })), ["rain"]);
  assert.equal(level(plan({ people: true, indoor: true, weather: "rain" }), "rain"), 0.35);
  assert.deepEqual(names(plan({ people: true, underground: true, weather: "rain" })), []);
});

test("a scene the game knows nothing of is silent, weather or not", () => {
  assert.deepEqual(plan({ weather: "rain" }).layers, []);
  assert.equal(plan({}).bed, null);
});

test("on the move: a cart adds to the place; at sea and in the air the place is left out", () => {
  assert.deepEqual(names(plan({ bed: "open road", travel: "cart" })), ["cart", "day birds", "wind"]);
  assert.deepEqual(names(plan({ bed: "riverbank", travel: "river boat", hour: 23 })), ["crickets", "river", "timber"]);
  assert.deepEqual(names(plan({ bed: "wood", travel: "ship" })), ["timber", "waves", "wind"]);
  assert.deepEqual(names(plan({ bed: "wood", travel: "skycraft", weather: "rain" })), ["engine", "rain", "wind"]);
  assert.deepEqual(names(plan({ travel: "cart" })), ["cart"]);
});

test("the DM's word wins: a bed, a way of travelling, silence, a battle", () => {
  assert.deepEqual(names(plan({ bed: "wood", override: { bed: "cave" } })), ["drips", "wind"]);
  assert.equal(plan({ bed: "wood", override: { bed: "cave" } }).by, "the DM");
  assert.deepEqual(names(plan({ people: true, override: { bed: "shore" } })), ["waves", "wind"]);
  assert.deepEqual(names(plan({ bed: "open road", override: { travel: "cart" } })), ["cart", "day birds", "wind"]);
  assert.deepEqual(plan({ bed: "wood", weather: "rain", override: { off: true } }).layers, []);
  assert.deepEqual(names(plan({ bed: "wood", override: { battle: true } })), ["battle", "day birds", "leaves"]);
  assert.deepEqual(names(plan({ override: { battle: true } })), ["battle"]);
  assert.deepEqual(names(plan({ override: { off: true, battle: true } })), []);
});

test("a bed that is indoors by nature has no hour layer even on an outdoor scene", () => {
  assert.deepEqual(names(plan({ bed: "wood", indoor: true })), ["leaves"]);
  assert.deepEqual(names(plan({ override: { bed: "quiet room" }, indoor: false, hour: 12 })), ["wind"]);
});

test("the DM's sound line: what its words mean", () => {
  const c = (s) => E.command(s, DATA);
  assert.deepEqual(c("wood"), { op: "bed", bed: "wood" });
  assert.deepEqual(c("  The Cave. "), { op: "bed", bed: "cave" });
  assert.deepEqual(c("cart"), { op: "travel", travel: "cart" });
  assert.deepEqual(c("coach"), { op: "travel", travel: "cart" });
  assert.deepEqual(c("at sea"), { op: "travel", travel: "ship" });
  assert.deepEqual(c("resume"), { op: "resume" });
  assert.deepEqual(c("off"), { op: "off" });
  assert.deepEqual(c("battle"), { op: "battle", on: true });
  assert.deepEqual(c("battle off"), { op: "battle", on: false });
  assert.deepEqual(c("wolf howl"), { op: "named", name: "wolf howl" });
  assert.deepEqual(c("a horn"), { op: "named", name: "far horn" });
  assert.deepEqual(c("thunder"), { op: "named", name: "thunderclap" });
  assert.match(c("kazoo").error, /no sound "kazoo"/);
  assert.match(c("kazoo").error, /wolf howl/);
  assert.match(c("").error, /needs/);
});

test("the override the DM's line leaves on the scene", () => {
  const next = (was, s) => E.overrideAfter(was, E.command(s, DATA));
  assert.deepEqual(next(null, "wood"), { bed: "wood" });
  assert.deepEqual(next({ bed: "wood" }, "cart"), { bed: "wood", travel: "cart" });
  assert.deepEqual(next({ off: true }, "cave"), { bed: "cave" });
  assert.deepEqual(next({ bed: "wood", battle: true }, "resume"), { battle: true });
  assert.equal(next({ bed: "wood" }, "resume"), null);
  assert.deepEqual(next({ bed: "wood" }, "off"), { off: true });
  assert.deepEqual(next({ bed: "wood" }, "battle"), { bed: "wood", battle: true });
  assert.equal(next({ battle: true }, "battle off"), null);
  assert.deepEqual(next({ bed: "wood" }, "wolf howl"), { bed: "wood" });   // a named sound changes no bed
});

test("small sounds: only the bed's own, only harmless ones, none in the wrong hour or in rain", () => {
  assert.deepEqual(plan({ bed: "wood", hour: 12 }).shots, ["bird call", "branch creak", "gust"]);
  assert.deepEqual(plan({ bed: "wood", hour: 23 }).shots, ["branch creak", "gust"]);
  assert.deepEqual(plan({ bed: "wood", hour: 12, weather: "rain" }).shots, ["branch creak", "gust"]);
  assert.deepEqual(plan({ bed: "wood", override: { off: true } }).shots, []);
  assert.deepEqual(plan({ people: true, weather: "rain" }).shots, []);
  for (const n of Object.keys(DATA.shots)) assert.equal(DATA.named[n], undefined, `${n} is on both lists`);
});

test("small sounds by the clock: every window gets the same one, at long uneven gaps", () => {
  const shots = ["bird call", "branch creak", "gust"];
  let n = 0;
  const gaps = [];
  let last = null;
  for (let slot = 0; slot < 2000; slot++) {
    const a = E.shotsDue(shots, DATA, { slot, seed: "scene1" }), b = E.shotsDue(shots, DATA, { slot, seed: "scene1" });
    assert.deepEqual(a, b);
    for (const s of a) {
      assert.ok(shots.includes(s.shot));
      assert.ok(s.file.startsWith("assets/malus-ambient/"));
      assert.ok(s.delay >= 0 && s.delay < E.SLOT * 1000);
      n++;
      if (s.shot === "bird call") { if (last !== null) gaps.push(slot - last); last = slot; }
    }
  }
  // three shots with gaps of 150, 240 and 200 seconds over 2000 slots of 20 seconds: about 613
  assert.ok(n > 450 && n < 800, `${n} shots`);
  assert.ok(new Set(gaps).size > 5, "the gaps are uneven");
  assert.notDeepEqual(E.shotsDue(shots, DATA, { slot: 7, seed: "a" }).length + E.shotsDue(shots, DATA, { slot: 8, seed: "a" }).length +
    E.shotsDue(shots, DATA, { slot: 9, seed: "a" }).length, 9);
});

test("the plan in words, for the DM's status and the test's record", () => {
  assert.equal(E.words(plan({ bed: "wood", hour: 12 })), "wood by day: leaves, day birds");
  assert.equal(E.words(plan({ bed: "wood", weather: "rain", override: { travel: "cart" } })), "wood by day in rain, by cart (the DM's word): leaves, cart, rain");
  assert.equal(E.words(plan({})), "none");
  assert.equal(E.words(plan({ bed: "wood", override: { off: true } })), "off (the DM's word)");
  assert.equal(E.words(plan({ people: true, weather: "rain" })), "the place's own track, in rain: rain");
});

test("a file of the WFRP4e - Sounds pack is played from the pack's own folder; the rest from the ambient folder", () => {
  assert.equal(E.srcOf("pack/bell.ogg", DATA), "modules/wfrp4e-sounds/sounds/prayer/pray_cast_1.ogg");
  assert.equal(E.srcOf("beds/rain.ogg", DATA), "assets/malus-ambient/beds/rain.ogg");
  const bad = E.check({ ...DATA, files: { ...DATA.files, "pack/x.ogg": { pack: "../../worlds/malus/x.ogg", page: "p", author: "a", licence: "l" } } });
  assert.ok(bad.some((b) => /names no plain file of the pack/.test(b)));
  assert.deepEqual(E.command("a rooster", DATA), { op: "named", name: "rooster" });
  assert.deepEqual(E.command("moo", DATA), { op: "named", name: "cow" });
});

test("a people place has no bed, only the small sounds its mood names: a tavern its talk, laughter, burps and hiccups", () => {
  for (const [name, m] of Object.entries(MOODS.moods)) for (const s of m.shots ?? []) assert.ok(DATA.shots[s], `${name}: no small sound "${s}"`);
  assert.deepEqual(MOODS.moods.tavern.shots, ["talk", "laughter", "burp", "hiccup"]);
  assert.deepEqual(MOODS.moods["market street"].shots, ["talk", "laughter", "coins"]);
  const inn = plan({ people: true, indoor: true, shots: MOODS.moods.tavern.shots, hour: 21 });
  assert.deepEqual([inn.layers, inn.shots], [[], ["talk", "laughter", "burp", "hiccup"]]);
  assert.deepEqual(plan({ people: true, indoor: true, shots: ["talk"], weather: "rain" }).shots, ["talk"]);   // rain on the roof changes nothing
  assert.deepEqual(plan({ people: true, shots: ["talk"], override: { off: true } }).shots, []);              // the DM's silence
  assert.deepEqual(plan({ people: true, shots: ["talk"], override: { bed: "cave" } }).shots, []);            // the DM's own bed: only its sounds
  assert.deepEqual(plan({ bed: "wood", shots: ["talk"] }).shots.includes("talk"), false);                     // never in a wood
  let n = 0;
  for (let slot = 0; slot < 180; slot++) n += E.shotsDue(inn.shots, DATA, { slot, seed: "inn" }).length;      // an hour in a tavern
  assert.ok(n > 30 && n < 120, `${n} small sounds in an hour`);
});

test("what the map sounds itself is left out of the bed, the weather and a boat's water, and the words say so (Build 3)", () => {
  const day = { hour: 12, covered: ["river"] };
  const bank = E.plan({ bed: "riverbank", ...day }, DATA);
  assert.deepEqual([bank.layers.map((l) => l.layer), bank.covered], [["day birds"], ["river"]]);
  assert.equal(E.words(bank), "riverbank by day: day birds; from its place on the map: river");
  assert.deepEqual(E.plan({ bed: "wood", travel: "river boat", ...day }, DATA).layers.map((l) => l.layer), ["leaves", "day birds", "timber"]);
  assert.deepEqual(E.plan({ bed: "wood", ...day }, DATA).covered, []);          // a layer the bed never had is no news
  assert.equal(E.words(E.plan({ bed: "wood", ...day }, DATA)), "wood by day: leaves, day birds");
});
