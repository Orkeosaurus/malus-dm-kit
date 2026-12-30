// Tests for journeys by air, the pure half (airship journeys #148, Build 1; brief project-files/briefs/airship-journeys.md):
// malus-narrator/air-engine.js and sky-engine.js journeyOf. The Foundry half is air-foundry.test.mjs; the real Foundry is
// the PC step's (dm-kit/build-test/mounts/test-air-journey.mjs). Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/air-engine.js")).href);
const H = 3600;
const ship = E.journeyOf({ names: "Airship (Medium)", motive: "Steam Engine, Wind", move: 6 });
const balloon = E.journeyOf({ names: "War Balloon", motive: "Steam Engine, Wind", move: 4 });
const gyro = E.journeyOf({ names: "Gyrocopter", motive: "Steam Engine", move: 20 });
const wind = (strength, direction, at = 0) => ({ strength, direction, at });

test("which craft take which rule: by the sheet's motive power and the book's name", () => {
  assert.deepEqual([ship.kind, ship.wind, ship.fins, ship.steam, ship.coal, ship.parts], ["airship", true, 2, 6, "weight", true]);
  for (const n of ["Airship (Small)", "large airship", "Gundrik's Airship (Large)"]) assert.deepEqual([E.journeyOf({ names: n }).fins, E.journeyOf({ names: n }).steam], [2, 6], `${n}: the medium airship's numbers`);
  assert.deepEqual([balloon.kind, balloon.wind, balloon.fins, balloon.steam, balloon.coal, balloon.clock], ["balloon", true, null, 4, "clock", 168]);
  assert.deepEqual([gyro.kind, gyro.wind, gyro.steam, gyro.clock], ["gyro", false, 20, 8]);
  assert.equal(E.journeyOf({ names: "Gyrobomber" }).steam, 15);
  assert.equal(E.journeyOf({ names: "Cart" }), null);
  assert.equal(E.journeyOf({ names: "Airship (Small)", motive: "Steam Engine" }).wind, false, "a sheet that names no Wind takes no wind table");
});

test("every cell of the wind table, on fins and on steam", () => {
  const cells = { calm: [0, 0, 0], light: [5, 0, -5], bracing: [10, 5, -10], strong: [20, 10, -20], "very strong": [25, 0, -25] };
  for (const [strength, row] of Object.entries(cells)) ["tail", "side", "head"].forEach((direction, i) => {
    const w = wind(strength, direction), pct = E.windPct(w, true);
    assert.equal(pct, row[i], `${strength} ${direction}`);
    assert.equal(E.mph({ rules: ship, power: "fins", pct }), Math.round(2 * (1 + row[i] / 100) * 100) / 100);
    assert.equal(E.mph({ rules: ship, power: "steam", pct }), Math.round(6 * (1 + row[i] / 100) * 100) / 100);
  });
  assert.equal(E.mph({ rules: ship, power: "fins", pct: E.windPct(wind("calm", "head")) }), 2, "a calm does not slow an airship");
});

test("a side wind helps only by a passed test to tack", () => {
  assert.equal(E.needsTack(wind("bracing", "side")), true);
  assert.equal(E.needsTack(wind("strong", "side")), true);
  for (const w of [wind("light", "side"), wind("bracing", "tail"), wind("strong", "head"), wind("calm", "side"), wind("very strong", "side")]) assert.equal(E.needsTack(w), false);
  assert.deepEqual([E.windPct(wind("bracing", "side"), true), E.windPct(wind("bracing", "side"), false)], [5, 0]);
  assert.deepEqual([E.windPct(wind("strong", "side"), true), E.windPct(wind("strong", "side"), false)], [10, 0]);
});

test("the wind is checked at dawn, midday, dusk and midnight, and never between", () => {
  const day = 3 * 86400;
  const names = (from, hours) => E.watchesIn(day + from * H, hours).map((w) => [w.starts, w.hours, w.night]);
  assert.deepEqual(names(8, 3), [[null, 3, false]], "08:00 to 11:00: no hour crossed");
  assert.deepEqual(names(6, 6), [["dawn", 6, false]]);
  assert.deepEqual(names(9, 12), [[null, 3, false], ["midday", 6, false], ["dusk", 3, true]]);
  assert.deepEqual(names(18, 13), [["dusk", 6, true], ["midnight", 6, true], ["dawn", 1, false]]);
  assert.deepEqual(names(12, 0), []);
  const at = E.watchAt(day + 9 * H);
  assert.equal(E.windDue(null, at), "first", "none kept: both dice");
  assert.equal(E.windDue(wind("light", "tail", at), at), null, "the same watch: no check");
  assert.equal(E.windDue(wind("light", "tail", at), at + 1), "check", "midday has passed");
  assert.equal(E.windDue(wind("light", "tail", at), at + 3), "first", "she sat out more than a watch: both dice again");
  assert.equal(E.watchesIn(day + 9 * H, 12)[1].watch, at + 1);
});

test("coal on steam: 10 Enc for six hours, by the hour", () => {
  const at = (hours) => E.leg({ rules: ship, power: "steam", hours, coal: 90 });
  assert.deepEqual([at(1).used, at(6).used, at(13).used], [1.67, 10, 21.67]);
  assert.deepEqual([at(6).miles, at(6).mph, at(6).out], [36, 6, false]);
  assert.deepEqual([E.leg({ rules: ship, power: "fins", hours: 6, coal: 0 }).used, E.leg({ rules: ship, power: "fins", hours: 6, coal: 0 }).miles], [0, 12], "fins burn none");
  const short = E.leg({ rules: ship, power: "steam", hours: 6, coal: 5 });
  assert.deepEqual([short.hours, short.miles, short.out, short.used], [3, 18, true, 5], "the coal runs out half way");
  assert.equal(E.steamHours(90), 54);
});

test("coal for height: none to 500 feet, then 2 Enc an hour for each 500 feet begun", () => {
  assert.deepEqual([100, 500, 501, 800, 1000, 1001, 1500, 1600, 2000].map(E.heightCoal), [0, 0, 2, 2, 2, 4, 4, 6, 6]);
  assert.equal(E.leg({ rules: ship, power: "fins", feet: 800, hours: 3, coal: 90 }).used, 6, "on fins too");
  assert.equal(E.leg({ rules: ship, power: "steam", feet: 1600, hours: 6, coal: 90 }).used, 46);
  assert.deepEqual(E.heightFor(1200, { coal: 0 }), { feet: 100, why: "coal" }, "out of coal she cannot climb");
});

test("coal comes off the sheet a whole Enc at a time, the part of one kept", () => {
  assert.deepEqual(E.burn({ coal: 90, burned: 0 }, 1.67), { coal: 89, burned: 0.67, out: false });
  assert.deepEqual(E.burn({ coal: 89, burned: 0.67 }, 1.67), { coal: 87, burned: 0.34, out: false });
  assert.deepEqual(E.burn({ coal: 10, burned: 0 }, 10), { coal: 0, burned: 0, out: false });
  assert.equal(E.burn({ coal: 1, burned: 0.5 }, 0.6).out, true);
  assert.equal(E.coalLeft({ coal: 89, burned: 0.67 }), 88.33);
});

test("her ceiling: 2,000 feet less 500 for each Balloon Critical, and the fourth brings her down", () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(E.ceilingOf), [2000, 1500, 1000, 500, 0]);
  assert.deepEqual([3, 4].map(E.sinks), [false, true]);
  assert.deepEqual(E.heightFor(1800, { balloon: 1, coal: 50 }), { feet: 1500, why: "ceiling" });
  let st = E.stateOf({ up: true, feet: 1800 });
  const a = E.critOn(st, "balloon");
  assert.deepEqual([a.crits.balloon, a.ceiling, a.feet, a.sunk], [1, 1500, 1500, false], "above her new ceiling she sinks to it");
  st = E.stateOf({ up: true, feet: 100, crits: { balloon: 3 } });
  assert.deepEqual([E.critOn(st, "balloon").sunk, E.critOn(st, "balloon").feet], [true, 0]);
});

test("an Engine Critical: a quarter slower and -1 SL, each time", () => {
  assert.deepEqual([0, 1, 2, 4].map((engine) => E.mph({ rules: ship, power: "steam", engine })), [6, 4.5, 3, 0]);
  assert.equal(E.mph({ rules: ship, power: "fins", engine: 1, pct: 10 }), 1.65);
  assert.equal(E.sailSL({ load: -2, engine: 1 }), -3);
  assert.equal(E.sailSL({ load: 0, engine: 0 }), 0);
});

test("the load: each full tenth over Carries is -1 SL, and the system's own count is never counted again", () => {
  assert.deepEqual(E.loadOf({ goods: 100, people: 5, crew: 3, carries: 120 }), { load: 112, carries: 120, penalty: 0 });
  assert.equal(E.loadOf({ goods: 150, people: 3, crew: 3, carries: 120 }).penalty, -2);
  assert.deepEqual(E.loadOf({ goods: 999, carries: 120, given: { current: 132, max: 120, penalty: -1 } }), { load: 132, carries: 120, penalty: -1 });
});

test("a gale: only a Very Strong side or head wind; the three choices with forced dice", () => {
  assert.deepEqual([wind("very strong", "tail"), wind("very strong", "side"), wind("very strong", "head"), wind("strong", "head")].map(E.isGale), [false, true, true, false]);
  assert.equal(E.TESTS.galeLand.difficulty, "challenging");
  assert.equal(E.TESTS.ride.difficulty, "difficult");
  assert.deepEqual(E.rideOut({ ok: true }), { held: true });
  assert.deepEqual(E.rideOut({ ok: false, d100: 65, feet: 13, wind: wind("very strong", "head"), height: 100 }), { held: false, part: "engine", lost: 13, feet: 87 });
  assert.equal(E.rideOut({ ok: false, d100: 30, feet: 20, wind: wind("very strong", "side"), height: 15 }).feet, 0);
  assert.equal(E.rideOut({ ok: false, d100: 30, feet: 2, wind: wind("very strong", "side") }).part, "balloon", "a side wind reads the side column");
  assert.equal(E.forcedCoal(3), 18, "steaming into it: 1 Enc a Round");
});

test("the location chart, by where the blow came from", () => {
  const col = (from) => [1, 50, 51, 60, 61, 70, 71, 100].map((d) => E.partAt(d, from));
  assert.deepEqual(col("front"), ["hull", "hull", "deck", "deck", "engine", "engine", "balloon", "balloon"]);
  assert.deepEqual(col("side"), ["balloon", "balloon", "deck", "deck", "engine", "engine", "hull", "hull"]);
  assert.deepEqual(col("rear"), ["engine", "engine", "deck", "deck", "hull", "hull", "balloon", "balloon"]);
});

test("running before a gale: the way left grows by a head wind, and is the straight line back after a side wind", () => {
  const head = E.runBefore({ rules: ship, power: "steam", hours: 6, wind: wind("very strong", "head"), left: 40 });
  assert.deepEqual(head, { miles: 45, side: null, left: 85 });
  const side = E.runBefore({ rules: ship, power: "fins", hours: 6, wind: wind("very strong", "side"), left: 20, die: 7 });
  assert.deepEqual(side, { miles: 15, side: "starboard", off: { miles: 15, side: "starboard", base: 20 }, left: 25 });
  // a second watch of the same gale: the same side, and the way left from the straight way she had, not from the bent one
  const more = E.runBefore({ rules: ship, power: "fins", hours: 6, wind: wind("very strong", "side"), left: side.left, die: 2, off: side.off });
  assert.deepEqual(more, { miles: 15, side: "starboard", off: { miles: 30, side: "starboard", base: 20 }, left: 36.1 });
  assert.equal(E.runBefore({ rules: ship, hours: 2, wind: wind("very strong", "side"), die: 2 }).side, "port");
  assert.equal(E.runBefore({ rules: ship, hours: 2, wind: wind("very strong", "head") }).left, null, "no miles were given: none kept");
});

test("the hull's spill is shared between her coal and her other goods", () => {
  assert.deepEqual(E.spill({ hull: 1, rounds: 90, coal: 60, goods: 120 }), { lost: 90, coal: 30, goods: 60 });
  assert.deepEqual(E.spill({ hull: 2, rounds: 90, coal: 60, goods: 30 }), { lost: 90, coal: 60, goods: 30 }, "no more than she carries");
  assert.deepEqual(E.spill({ hull: 1, rounds: 90, coal: 90, goods: 0, hold: 40 }), { lost: 50, coal: 50, goods: 0 }, "what the players hold on to stays");
  assert.deepEqual(E.spill({ hull: 0, rounds: 90, coal: 90, goods: 10 }), { lost: 0, coal: 0, goods: 0 });
});

test("a gyrocopter goes in hops of its eight hours, with no wind", () => {
  assert.equal(E.hopsFor(200, gyro), 2);
  assert.equal(E.hopsFor(160, gyro), 1);
  assert.equal(E.hopsFor(161, gyro), 2);
  const first = E.leg({ rules: gyro, power: "steam", hours: 10, steamed: 0 });
  assert.deepEqual([first.hours, first.miles, first.out, first.used], [8, 160, true, 0]);
  assert.deepEqual([E.leg({ rules: gyro, hours: 2, steamed: 0 }).miles, E.leg({ rules: gyro, hours: 2, steamed: 0 }).out], [40, false]);
  assert.equal(E.planOf({ rules: gyro, miles: 200 }).hops, 2);
});

test("a War Balloon: Move 4, the wind table, her week of coal", () => {
  assert.equal(E.mph({ rules: balloon, power: "steam", pct: E.windPct(wind("strong", "head")) }), 3.2, "Move 4 less 20%");
  assert.equal(E.mph({ rules: balloon, power: "fins" }), 4, "she has no fins speed: her engine's");
  assert.deepEqual([E.leg({ rules: balloon, hours: 6, steamed: 165 }).hours, E.leg({ rules: balloon, hours: 6, steamed: 165 }).out], [3, true]);
});

test("a night watch needs a second pilot (table rule)", () => {
  assert.deepEqual([E.needsRelief(true, 1), E.needsRelief(true, 2), E.needsRelief(false, 1)], [true, false, false]);
  const w = E.watchesIn(18 * H, 12);
  assert.deepEqual(w.map((x) => x.night), [true, true]);
});

test("the plan: hours, watches and days on fins and on steam, and the coal it burns at 100 feet", () => {
  const p = E.planOf({ rules: ship, miles: 80, coal: 90 });
  assert.deepEqual(p.rows[0], { power: "fins", mph: 2, hours: 40, watches: 7, days2: 4, days4: 2, coal: 0 });
  assert.deepEqual(p.rows[1], { power: "steam", mph: 6, hours: 13.3, watches: 3, days2: 2, days4: 1, coal: 22.2 });
  assert.equal(p.steam, 54);
  assert.equal(E.planOf({ rules: balloon, miles: 80 }).rows.length, 1);
});

test("her state reads safely from an empty flag, and a part is found in the DM's words", () => {
  const st = E.stateOf(undefined);
  assert.deepEqual([st.up, st.feet, st.power, st.wind, st.left, st.kit], [false, 0, "fins", null, null, { canisters: 2, cloths: 2, repairs: 3, used: 0 }]);
  assert.equal(E.stateOf({ up: true }).feet, 100);
  assert.deepEqual([E.partOf("Thunderer, the engine"), E.partOf("Thunderer"), E.partOf("her Balloon")], ["engine", null, "balloon"]);
  assert.deepEqual(E.mended({ crits: { hull: 1, engine: 2 } }, "engine").engine, 1);
  assert.deepEqual(E.broken({ hull: 1, deck: 0, engine: 2, balloon: 0 }), ["hull", "engine"]);
});

test("no line names a place, a person or an adventure, and the gale's line leaves the choice to the player", () => {
  const all = JSON.stringify([E.S.gale("Thunderer", wind("very strong", "head"), "Gundrik", true), E.S.night("Thunderer", "Gundrik", false), E.S.plan({ v: "Thunderer", sheet: "Airship (Medium)", pilot: "Gundrik", aboard: ["Gundrik"], load: "90 of 120 Enc", plan: E.planOf({ rules: ship, miles: 80, coal: 90 }), miles: 80, coal: 90, rules: ship, crits: E.stateOf().crits, kit: E.KIT })]);
  assert.match(all, /never choose/);
  assert.match(all, /gale: \\"land\\"/);
  assert.match(all, /80 miles in 40 hours: 7 watches, 4 days flying dawn to dusk or 2 days round the clock/);
  assert.match(all, /coal 22\.2 Enc at 100 feet/);
  assert.match(all, /Coal aboard: 90 Enc, 54 hours of steam/);
});
