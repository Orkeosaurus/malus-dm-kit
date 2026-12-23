// Malus Narrator: a blow at a vehicle in melee, by the books (#129), the pure half. No Foundry: the fight engine's parts
// (fight-vehicle.js) pass everything in. Campaign-neutral: no scene, actor or player name here.
// Test: tools/test/vehicle-engine.test.mjs.
//   - a Dwarfs craft (sky-engine.js bookCraft; Dwarfs: Forged in Legend, "Vehicle Rules"): in melee "opposed by the
//     driver's Drive, Row, or Sail Skill"; against a stationary one, "or a vehicle the attacker is on board, the
//     defender does not roll and counts as scoring -10 SL"
//   - a boat (Sea of Claws, "Melee Attacks Against Ships"): a blow "automatically hits", and its Toughness Bonus counts
//     by the two Sizes, in place of the usual modifiers for Size
//   - any other vehicle (Enemy in Shadows Companion, "Attacks on Vehicles"): "any melee attack made against a stationary
//     vehicle automatically hits"; a moving one counts "as a called shot at -20"
//   - no vehicle takes a Critical Wound (the same page; Dwarfs: improvised by its parts; Sea of Claws: its own tables)
import { bookCraft } from "./sky-engine.js";

export const STILL_SL = -10;
export const MOVING_MOD = -20;

// the DM's word on an attack's line -> true (moving) | false (standing still) | null (no such word)
export function vehicleWord(p) {
  const s = String(p ?? "").trim().toLowerCase().replace(/[.!]+$/, "").replace(/^(?:it\s+is|it's|it|while)\s+/, "").replace(/^(?:a|the)\s+(.+)\s+vehicle$/, "$1");
  if (/^(?:moving|on the move|in motion)$/.test(s)) return true;
  if (/^(?:not moving|stationary|stopped|parked|stands? still|standing still)$/.test(s)) return false;
  return null;
}

// How a blow at a vehicle is resolved. names: the vehicle's (sky.js vehicleNames); water: its sheet is a water vehicle's;
// moving: it moved in its last Turn, or the DM's word; aboard: the attacker is on it; driver: who steers it, a name or null.
// -> {kind, sl: the SL the vehicle counts as having, mod: on the attacker's roll, why}
//   kind: "still"  hit against -10 SL, no roll        "driver" opposed by the driver's skill
//         "auto"   hits whatever the roll             "called" / "open"  unopposed, hits on a success
export function blowAt({ names, water = false, moving = false, aboard = false, driver = null } = {}) {
  const out = (kind, why, sl = 0, mod = 0) => ({ kind, sl, mod, why });
  if (bookCraft(names)) {
    if (aboard) return out("still", `a blow from aboard it: it counts as ${STILL_SL} SL (Dwarfs, Vehicle Rules)`, STILL_SL);
    if (!moving) return out("still", `it stands still: it counts as ${STILL_SL} SL (Dwarfs, Vehicle Rules)`, STILL_SL);
    if (driver) return out("driver", "it is moving: its driver opposes the blow (Dwarfs, Vehicle Rules)");
    return out("open", "it is moving, and code knows of no driver aboard to oppose the blow (Dwarfs, Vehicle Rules)");
  }
  if (water) return out("auto", "a blow at a boat hits automatically (Sea of Claws)");
  if (moving) return out("called", `it is moving: a called shot at ${MOVING_MOD}, no defence (Enemy in Shadows Companion)`, 0, MOVING_MOD);
  return out("auto", "a blow at a vehicle that stands still hits automatically (Enemy in Shadows Companion)");
}

// Sea of Claws, "Size Comparison Table": the boat's Toughness Bonus against a blow, by how many Sizes the attacker is
// above the boat (Tiny 0 to Monstrous 6). -> a number | null (its blows do a boat no damage); tb when a Size is unknown
const BOAT_TIMES = { 1: 4, 2: 3, 3: 2, 4: 1 };
export function boatTB(boat, attacker, tb) {
  if (!Number.isFinite(boat) || !Number.isFinite(attacker)) return tb;
  const d = attacker - boat;
  if (d <= 0) return null;
  return BOAT_TIMES[d] ? BOAT_TIMES[d] * tb : Math.max(0, tb - (d - 4));
}
