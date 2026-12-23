// Malus Narrator: a blow at a vehicle in melee, by the books (#129), the pure half. No Foundry: the fight engine's parts
// (fight-vehicle.js) pass everything in. Campaign-neutral: no scene, actor or player name here.
// Test: tools/test/vehicle-engine.test.mjs.
//   - a Dwarfs craft (sky-engine.js bookCraft; Dwarfs: Forged in Legend, "Vehicle Rules"): in melee "opposed by the
//     driver's Drive, Row, or Sail Skill"; against a stationary one, "or a vehicle the attacker is on board, the
//     defender does not roll and counts as scoring -10 SL"
//   - a boat (Sea of Claws, "Melee Attacks Against Ships"): a blow "automatically hits", and its Toughness Bonus counts by
//     the two Sizes. WFRP4e 10.1.2's applyDamage has that table, and uses it for EVERY vehicle struck in melee, by the
//     sheet's Length: a man could not scratch a wagon or a Gyrobomber. fight-vehicle.js leaves it to boats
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

// a boat by the Sea of Claws' own names for them (a new vehicle sheet reads "water" whatever it is, a cart too), or a
// sheet from its actors pack
const BOATS = /\b(?:\w*boats?|barges?|\w*ships?|coracles?|skiffs?|knarrs?|cogs?|\w*galleys?|galleons?|carracks?|caravels?|xebecs?|dhows?|canoes?|rafts?)\b/i;
export const isBoat = (names, source = "") => /\bwfrp4e-soc\./.test(String(source ?? "")) || [].concat(names ?? []).some((n) => BOATS.test(String(n ?? "").replace(/\bairships?\b/gi, "")));

// How a blow at a vehicle is resolved. names: the vehicle's (sky.js vehicleNames); boat: isBoat; moving: it moved in its
// last Turn, or the DM's word; aboard: the attacker is on it; driver: who steers it and can oppose a blow, a name or null.
// -> {kind, book, sl: the SL the vehicle counts as having, mod: on the attacker's roll, why}
//   kind: "still"  hit against -10 SL, no roll        "driver" opposed by the driver's skill
//         "auto"   hits whatever the roll             "called" / "open"  unopposed, hits on a success
export function blowAt({ names, boat = false, moving = false, aboard = false, driver = null } = {}) {
  const dwarfs = !!bookCraft(names);
  const out = (kind, why, sl = 0, mod = 0) => ({ kind, book: dwarfs ? "dwarfs" : boat ? "boat" : "land", sl, mod, why });
  if (dwarfs) {
    if (aboard) return out("still", `a blow from aboard it, so it counts as ${STILL_SL} SL: Dwarfs, Vehicle Rules`, STILL_SL);
    if (!moving) return out("still", `it stands still, so it counts as ${STILL_SL} SL: Dwarfs, Vehicle Rules`, STILL_SL);
    if (driver) return out("driver", "it is moving, so its driver opposes the blow: Dwarfs, Vehicle Rules");
    return out("open", "it is moving, and code knows of no driver able to oppose the blow: Dwarfs, Vehicle Rules");
  }
  if (boat) return out("auto", "a blow at a boat hits automatically: Sea of Claws");
  if (moving) return out("called", `it is moving, so a called shot at ${MOVING_MOD}, no defence: Enemy in Shadows Companion`, 0, MOVING_MOD);
  return out("auto", "a blow at a vehicle that stands still hits automatically: Enemy in Shadows Companion");
}

// A blow that hits whatever its roll says. The SL the vehicle's side then counts as having, so that the system's own sum
// comes out right: a craft standing still its -10; an automatic hit whose roll failed the attacker's own SL, so it is won
// by 0 (the book gives such a hit no SL; a hit only the +10 for Size made counts +0 SL too, Core p. 162). null: a blow that
// hits on a success only.
export const sureHit = (kind) => kind === "still" || kind === "auto";
export const standSL = (kind, { sl = 0, success = false } = {}) => (kind === "still" ? STILL_SL : kind === "auto" ? (success ? 0 : Number(sl) || 0) : null);

// What a Critical on a vehicle is: never a Critical Wound. flying: sky.js's own words for a craft in the air ("" on the ground)
export function vehicleCrit({ name, book, moving = false, flying = "" } = {}) {
  if (book === "boat") return `A Critical Hit on ${name}: a boat takes no Critical Wound. Its location and what it does are in Sea of Claws, "Boat Critical Hits": roll it there.`;
  if (book === "dwarfs") return `A Critical on ${name}: no Critical Wound. What it does is yours to make up from the craft's own parts (Dwarfs, Vehicle Rules).${flying ? ` ${flying}` : ""}`;
  return `A Critical on ${name}: a vehicle takes no Critical Wound; only a called shot at its harness, wheels or seats has an effect of its own (Enemy in Shadows Companion).${moving ? ` ${MISHAP}` : ""}`;
}
const MISHAP = "It was moving: its driver takes a Drive Test at -20, or you roll on the Vehicle Mishap table.";
// What a vehicle at 0 Wounds is -> {text, down: it is out of the fight}
export function vehicleDown({ name, book, moving = false } = {}) {
  if (book === "boat") return { text: `${name} is at 0 Wounds: every hit from now on is a Critical Hit on it (Sea of Claws, "Boat Critical Hits").`, down: false };
  if (book === "dwarfs") return { text: `${name} is at 0 Wounds: destroyed (Dwarfs, Vehicle Rules). What becomes of those aboard is yours to tell.`, down: true };
  return { text: `${name} is at 0 Wounds.${moving ? ` ${MISHAP}` : ""} What is left of it is yours to tell.`, down: true };
}
