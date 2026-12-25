// Tests for a blow at a vehicle in melee (#129): dm-kit/voice/foundry-module/malus-narrator/vehicle-engine.js, pure.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as V from "../../dm-kit/voice/foundry-module/malus-narrator/vehicle-engine.js";

test("vehicleWord: the DM's word on a line: moving, standing still, a called shot at a vehicle's part; anything else is none", () => {
  for (const w of ["moving", "it is moving", "on the move", "in motion", "a moving vehicle", "Moving."]) assert.deepEqual(V.vehicleWord(w), { moving: true }, w);
  for (const w of ["standing still", "stationary", "stopped", "not moving", "parked", "a stationary vehicle", "it stands still"]) assert.deepEqual(V.vehicleWord(w), { moving: false }, w);
  for (const [w, part] of [["called shot at the wheels", "wheels"], ["a called shot at its harness", "harness"], ["called shot to the seats", "seats"], ["called shot on the cargo", "cargo"], ["called shot at the front axle", "axle"], ["called shot at its poles", "poles"]])
    assert.deepEqual(V.vehicleWord(w), { called: 0, part }, w);
  assert.deepEqual(V.vehicleWord("-20 called shot at the wheels"), { called: -20, part: "wheels" }, "a -20 the line has already");
  for (const w of ["sword", "+20 from above", "free", "charge", "Moving Blade", "still wounded", "called shot to the head", "called shot", "-20 for the wheels", ""]) assert.equal(V.vehicleWord(w), null, w);
});

test("bookOf: whose rules a vehicle goes by, its pack first, then its names", () => {
  assert.equal(V.bookOf(["Gundrik's Gyrocopter", "Gyrocopter"]), "dwarfs");
  for (const n of ["Rowboat", "Patrol Boat", "Large Barge", "Wolfship", "Bretonnian Galleon", "Tilean Caravel", "Cog", "Knarr", "The Old Coracle", ["The Merry Widow", "Skiff"]]) assert.equal(V.bookOf(n), "boat", String(n));
  for (const n of ["Heavy Wagon", "Coach", "Carts", "Small Litter", ""]) assert.equal(V.bookOf(n), "land", n);
  assert.equal(V.bookOf("Airship (Small)"), "dwarfs");
  assert.equal(V.bookOf("The Merry Widow", "Compendium.wfrp4e-soc.actors.Actor.abc"), "boat");
  assert.equal(V.bookOf("Longship"), "dwarfs", "both books have one: the Dwarfs' unless its sheet is the other's");
  assert.equal(V.bookOf("Longship", "Compendium.wfrp4e-soc.actors.Actor.abc"), "boat");
  assert.equal(V.bookOf("Old Smoky", "Compendium.wfrp4e-dwarfs.actors.Actor.abc"), "dwarfs");
});

test("blowAt: a Dwarfs craft that stands still, or that the attacker is aboard, counts as -10 SL (Dwarfs, Vehicle Rules)", () => {
  const still = V.blowAt({ book: "dwarfs" });
  assert.deepEqual([still.kind, still.book, still.mod], ["still", "dwarfs", 0]);
  assert.match(still.why, /stands still.*-10 SL.*Dwarfs/);
  const aboard = V.blowAt({ book: "dwarfs", moving: true, aboard: true, driver: "Hargin" });
  assert.equal(aboard.kind, "still", "aboard it: moving or not, driver or not");
  assert.match(aboard.why, /aboard/);
  assert.equal(V.blowAt({ book: "dwarfs", called: 0 }).mod, -20, "a called shot at a part of it (Core p. 162)");
});

test("blowAt: a moving Dwarfs craft is opposed by its driver; with none known, by nobody", () => {
  const d = V.blowAt({ book: "dwarfs", moving: true, driver: "Hargin" });
  assert.deepEqual([d.kind, d.mod], ["driver", 0]);
  const n = V.blowAt({ book: "dwarfs", moving: true });
  assert.deepEqual([n.kind, n.mod], ["open", 0]);
  assert.match(n.why, /driver/);
});

test("blowAt: any other vehicle is hit automatically standing still; moving, or a called shot, at -20 once (Enemy in Shadows Companion)", () => {
  const cart = V.blowAt({ book: "land" });
  assert.deepEqual([cart.kind, cart.mod], ["auto", 0]);
  assert.match(cart.why, /hits automatically.*Enemy in Shadows Companion/);
  const coach = V.blowAt({ book: "land", moving: true, driver: "Otto" });
  assert.deepEqual([coach.kind, coach.mod], ["called", -20]);
  assert.match(coach.why, /moving.*-20.*Enemy in Shadows Companion/);
  assert.deepEqual([V.blowAt({ book: "land", called: 0 }).kind, V.blowAt({ book: "land", called: 0 }).mod], ["called", -20]);
  assert.equal(V.blowAt({ book: "land", moving: true, called: -20 }).mod, 0, "the line had it already");
});

test("blowAt: a boat is always hit, wherever the blow is aimed (Sea of Claws)", () => {
  const b = V.blowAt({ book: "boat", moving: true, called: 0 });
  assert.deepEqual([b.kind, b.mod], ["auto", 0]);
  assert.match(b.why, /Sea of Claws/);
});

test("sizeDamage: a larger attacker's blow by Core p. 341: Damaging from one step, Impact and the multiplier from two", () => {
  const blow = { damage: 10, sl: 3, roll: 28 };   // 7 + 3 SL
  assert.deepEqual(V.sizeDamage({ ...blow, steps: 0 }), { damage: 10, how: "" });
  assert.deepEqual(V.sizeDamage({ ...blow, steps: -2 }), { damage: 10, how: "" });
  assert.deepEqual(V.sizeDamage({ ...blow, steps: 1 }), { damage: 15, how: "Damaging" }, "the 8 in place of the 3");
  assert.deepEqual(V.sizeDamage({ ...blow, steps: 2 }), { damage: 46, how: "Damaging, Impact, damage x2" }, "(15 + 8) x 2, as the system has it for anyone else");
  assert.equal(V.sizeDamage({ ...blow, sl: 12, damage: 19, steps: 1 }).damage, 19, "a units die lower than the SL replaces nothing");
  assert.equal(V.sizeDamage({ damage: 7, sl: 0, roll: 40, steps: 1 }).damage, 17, "a 0 counts as 10");
  assert.equal(V.sizeDamage({ damage: 23, sl: 3, roll: 28, steps: 2, had: { damaging: 8, impact: 8 } }).damage, 46, "a weapon that has both already counts them once");
});

test("vehicleCrit, vehicleDown: never a Critical Wound; each book's own words", () => {
  const gyro = V.vehicleCrit({ name: "Gyro", book: "dwarfs", flying: "It drops." });
  assert.match(gyro, /no Critical Wound.*Dwarfs.*It drops\./);
  assert.match(V.vehicleCrit({ name: "Coach", book: "land", moving: true }), /no Critical Wound.*harness, wheels or seats.*Drive Test at -20.*Vehicle Mishap/);
  assert.doesNotMatch(V.vehicleCrit({ name: "Coach", book: "land" }), /Mishap/);
  assert.equal(V.vehicleCrit({ name: "Coach", book: "land", moving: true, done: "A wheel of Coach breaks." }), "A Critical on Coach: a vehicle takes no Critical Wound. A wheel of Coach breaks.", "#131: what code did, in place of what is left to the DM");
  assert.equal(V.vehicleCrit({ name: "Coach", book: "land", done: "" }), "A Critical on Coach: a vehicle takes no Critical Wound.");
  assert.match(V.vehicleCrit({ name: "Cog", book: "boat" }), /Sea of Claws, "Boat Critical Hits"/);
  assert.deepEqual([V.vehicleDown({ name: "Gyro", book: "dwarfs" }).down, V.vehicleDown({ name: "Cog", book: "boat" }).down], [true, false]);
  assert.match(V.vehicleDown({ name: "Gyro", book: "dwarfs" }).text, /destroyed/);
  const coach = V.vehicleDown({ name: "Coach", book: "land", moving: true });
  assert.match(coach.text, /Vehicle Mishap/);
  assert.equal(coach.down, false, "the book has it take a mishap, not leave the fight");
  assert.equal(V.vehicleDown({ name: "Coach", book: "land", moving: true, done: "Otto keeps Coach on the road." }).text, "Coach is at 0 Wounds. Otto keeps Coach on the road. What is left of it is yours to tell.");
});
