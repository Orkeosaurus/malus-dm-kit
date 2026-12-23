// Tests for a blow at a vehicle in melee (#129): dm-kit/voice/foundry-module/malus-narrator/vehicle-engine.js, pure.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as V from "../../dm-kit/voice/foundry-module/malus-narrator/vehicle-engine.js";

test("vehicleWord: the DM's word on a line, moving or standing still; anything else is no such word", () => {
  for (const w of ["moving", "it is moving", "on the move", "in motion", "a moving vehicle", "Moving."]) assert.equal(V.vehicleWord(w), true, w);
  for (const w of ["standing still", "stationary", "stopped", "not moving", "parked", "a stationary vehicle", "it stands still"]) assert.equal(V.vehicleWord(w), false, w);
  for (const w of ["sword", "+20 from above", "free", "charge", "Moving Blade", "still wounded", ""]) assert.equal(V.vehicleWord(w), null, w);
});

test("blowAt: a Dwarfs craft that stands still, or that the attacker is aboard, counts as -10 SL (Dwarfs, Vehicle Rules)", () => {
  const still = V.blowAt({ names: "Gyrocopter" });
  assert.deepEqual([still.kind, still.book, still.sl, still.mod], ["still", "dwarfs", -10, 0]);
  assert.match(still.why, /stands still.*-10 SL.*Dwarfs/);
  const aboard = V.blowAt({ names: "War Balloon", moving: true, aboard: true, driver: "Hargin" });
  assert.deepEqual([aboard.kind, aboard.sl], ["still", -10], "aboard it: moving or not, driver or not");
  assert.match(aboard.why, /aboard/);
});

test("blowAt: a moving Dwarfs craft is opposed by its driver; with none known, by nobody", () => {
  const d = V.blowAt({ names: ["Gundrik's Gyrocopter", "Gyrocopter"], moving: true, driver: "Hargin" });
  assert.deepEqual([d.kind, d.sl, d.mod], ["driver", 0, 0]);
  const n = V.blowAt({ names: "Steam Barge", moving: true });
  assert.deepEqual([n.kind, n.sl, n.mod], ["open", 0, 0]);
  assert.match(n.why, /driver/);
});

test("blowAt: any other vehicle is hit automatically standing still, at -20 moving (Enemy in Shadows Companion)", () => {
  const cart = V.blowAt({ names: "Light Wagon" });
  assert.deepEqual([cart.kind, cart.sl, cart.mod], ["auto", 0, 0]);
  assert.match(cart.why, /hits automatically.*Enemy in Shadows Companion/);
  const coach = V.blowAt({ names: "Coach", moving: true, driver: "Otto" });
  assert.deepEqual([coach.kind, coach.sl, coach.mod], ["called", 0, -20]);
  assert.match(coach.why, /-20.*Enemy in Shadows Companion/);
});

test("blowAt: a boat that is no Dwarfs craft is always hit (Sea of Claws); a Dwarfs craft on the water goes by the Dwarfs book", () => {
  assert.equal(V.blowAt({ names: "Rowboat", boat: true, moving: true }).kind, "auto");
  assert.match(V.blowAt({ names: "Rowboat", boat: true, moving: true }).why, /Sea of Claws/);
  assert.equal(V.blowAt({ names: "Gyrocopter", boat: true }).kind, "still");
  assert.equal(V.blowAt({ names: "Longship", boat: true, moving: true }).kind, "open");
});

test("isBoat: the Sea of Claws' vessels by name or pack; a cart, a coach or an airship is none", () => {
  for (const n of ["Rowboat", "Patrol Boat", "Large Barge", "Wolfship", "Bretonnian Galleon", "Tilean Caravel", "Cog", "Knarr", "The Old Coracle"]) assert.ok(V.isBoat(n), n);
  for (const n of ["Heavy Wagon", "Coach", "Carts", "Airship (Small)", "Small Litter", "Gyrocopter", ""]) assert.ok(!V.isBoat(n), n);
  assert.ok(V.isBoat("The Merry Widow", "Compendium.wfrp4e-soc.actors.Actor.abc"));
  assert.ok(V.isBoat(["The Merry Widow", "Skiff"]));
});

test("vehicleCrit, vehicleDown: never a Critical Wound; each book's own words", () => {
  const gyro = V.vehicleCrit({ name: "Gyro", book: "dwarfs", flying: "It drops." });
  assert.match(gyro, /no Critical Wound.*Dwarfs.*It drops\./);
  assert.match(V.vehicleCrit({ name: "Coach", book: "land", moving: true }), /no Critical Wound.*harness, wheels or seats.*Drive Test at -20.*Vehicle Mishap/);
  assert.doesNotMatch(V.vehicleCrit({ name: "Coach", book: "land" }), /Mishap/);
  assert.match(V.vehicleCrit({ name: "Cog", book: "boat" }), /Sea of Claws, "Boat Critical Hits"/);
  assert.deepEqual([V.vehicleDown({ name: "Gyro", book: "dwarfs" }).down, V.vehicleDown({ name: "Cog", book: "boat" }).down], [true, false]);
  assert.match(V.vehicleDown({ name: "Gyro", book: "dwarfs" }).text, /destroyed/);
  assert.match(V.vehicleDown({ name: "Coach", book: "land", moving: true }).text, /Vehicle Mishap/);
});
