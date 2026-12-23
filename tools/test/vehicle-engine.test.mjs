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
  assert.deepEqual([still.kind, still.sl, still.mod], ["still", -10, 0]);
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
  assert.equal(V.blowAt({ names: "Rowboat", water: true, moving: true }).kind, "auto");
  assert.match(V.blowAt({ names: "Rowboat", water: true, moving: true }).why, /Sea of Claws/);
  assert.equal(V.blowAt({ names: "Gyrocopter", water: true }).kind, "still", "the Dwarfs pack's own sheets read water");
  assert.equal(V.blowAt({ names: "Longship", water: true, moving: true }).kind, "open");
});

test("boatTB: a boat's Toughness Bonus against a blow by the two Sizes (Sea of Claws, Size Comparison Table)", () => {
  const T = (boat, who, tb = 5) => V.boatTB(boat, who, tb);
  assert.equal(T(0, 2), 15, "a Halfling at a Rowboat: three times");
  assert.equal(T(0, 3), 10);
  assert.equal(T(0, 4), 5);
  assert.equal(T(0, 5), 4);
  assert.equal(T(0, 6), 3);
  assert.equal(T(2, 3), 20);
  assert.equal(T(4, 2), null, "a Halfling at a Large boat does no damage");
  assert.equal(T(3, 3), null);
  assert.equal(T(undefined, 3), 5, "a Size that cannot be read changes nothing");
});
