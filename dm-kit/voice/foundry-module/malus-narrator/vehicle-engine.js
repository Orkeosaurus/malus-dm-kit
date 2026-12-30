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
//   - a larger attacker's blow counts its Size as at any other target (Core p. 341), but at a boat, whose table replaces it.
//     WFRP4e 10.1.2 leaves it out against every vehicle
//   - no vehicle takes a Critical Wound (the same page; Dwarfs: improvised by its parts; Sea of Claws: its own tables)
import { bookCraft } from "./sky-engine.js";

export const STILL_SL = -10;
export const CALLED_MOD = -20;

// the DM's word on an attack's line -> {moving: true | false} | {called: what the line itself counts for it, 0 when it names
// no number, part: the word for it (vehicle-wreck-engine.js partOf reads it)} for a called shot at a part of a vehicle | null (no such word)
export function vehicleWord(p) {
  const s = String(p ?? "").trim().toLowerCase().replace(/[.!]+$/, "").replace(/^(?:it\s+is|it's|it|while)\s+/, "").replace(/^(?:a|the)\s+(.+)\s+vehicle$/, "$1");
  if (/^(?:moving|on the move|in motion)$/.test(s)) return { moving: true };
  if (/^(?:not moving|stationary|stopped|parked|stands? still|standing still)$/.test(s)) return { moving: false };
  const side = s.match(/^(?:(?:coming|shot|fired|struck|attacking)\s+)?from\s+(?:the\s+|her\s+|its\s+)?(?:front|bow|ahead|head[- ]on|side|port|starboard|flank|beam|abeam|below|above|rear|behind|stern|aft|astern|back)$/);
  if (side) return { part: side[0] };   // where an attack on an airship came from (#148 Build 2: air-fight-engine.js fromWord reads it)
  const m = s.match(/^([+-]\s*\d+)?\s*(?:a\s+)?called shot\s+(?:at|to|on|against)\s+(?:(?:the|its|a)\s+)?(?:\w+\s+)?(harness|traces|shafts?|poles?|wheels?|axles?|seats?|seating|cargo)\b/);
  return m ? { called: Number((m[1] ?? "0").replace(/\s/g, "")), part: m[2] } : null;
}

// Whose rules a vehicle goes by: its sheet's pack, else its names (sky.js vehicleNames). A Dwarfs craft by sky-engine.js
// bookCraft; a boat by the Sea of Claws' own names for them (a new vehicle sheet reads "water" whatever it is, a cart too).
// -> "dwarfs" | "boat" | "land" (Enemy in Shadows Companion)
const BOATS = /\b(?:\w*boats?|barges?|\w*ships?|coracles?|skiffs?|knarrs?|cogs?|\w*galleys?|galleons?|carracks?|caravels?|xebecs?|dhows?|canoes?|rafts?)\b/i;
export function bookOf(names, source = "") {
  const pack = /\bwfrp4e-(soc|dwarfs)\./.exec(String(source ?? ""))?.[1];
  if (pack) return pack === "soc" ? "boat" : "dwarfs";
  if (bookCraft(names)) return "dwarfs";
  return [].concat(names ?? []).some((n) => BOATS.test(String(n ?? ""))) ? "boat" : "land";
}

// How a blow at a vehicle is resolved. book: bookOf; moving: it moved in its last Turn, or the DM's word; called: a called
// shot at a part of it, as vehicleWord gives it, else null; aboard: the attacker is on it; driver: who steers it and can
// oppose a blow, a name or null. -> {kind, book, mod: on the attacker's roll, why}
//   kind: "still"  hit against -10 SL, no roll        "driver" opposed by the driver's skill
//         "auto"   hits whatever the roll             "called" / "open"  unopposed, hits on a success
export function blowAt({ book = "land", moving = false, called = null, aboard = false, driver = null } = {}) {
  const out = (kind, why, mod = 0) => ({ kind, book, mod, why }), aimed = CALLED_MOD - (called ?? 0);   // the -20 once, the line's own counted
  if (book === "dwarfs") {   // a called shot at a part of it: Core p. 161's -20, and it is met as any blow at the craft
    const mod = called === null ? 0 : aimed;
    if (aboard) return out("still", `a blow from aboard it, so it counts as ${STILL_SL} SL: Dwarfs, Vehicle Rules`, mod);
    if (!moving) return out("still", `it stands still, so it counts as ${STILL_SL} SL: Dwarfs, Vehicle Rules`, mod);
    if (driver) return out("driver", "it is moving, so its driver opposes the blow: Dwarfs, Vehicle Rules", mod);
    return out("open", "it is moving, and code knows of no driver able to oppose the blow: Dwarfs, Vehicle Rules", mod);
  }
  if (book === "boat") return out("auto", "a blow at a boat hits automatically: Sea of Claws");   // the attacker picks the spot freely
  if (moving || called !== null) return out("called", `${moving ? "it is moving, so " : ""}a called shot at ${CALLED_MOD}, no defence: Enemy in Shadows Companion`, aimed);
  return out("auto", "a blow at a vehicle that stands still hits automatically: Enemy in Shadows Companion");
}

// A blow that hits whatever its roll says. The SL the vehicle's side then counts as having, so that the system's own sum
// comes out right: a craft standing still its -10; an automatic hit whose roll failed the attacker's own SL, so it is won
// by 0 (the book gives such a hit no SL; a hit only the +10 for Size made counts +0 SL too, Core p. 162). null: a blow that
// hits on a success only.
export const sureHit = (kind) => kind === "still" || kind === "auto";
export const standSL = (kind, { sl = 0, success = false } = {}) => (kind === "still" ? STILL_SL : kind === "auto" ? (success ? 0 : Number(sl) || 0) : null);

// A larger attacker (steps: how many Sizes) by Core p. 341: its weapon is Damaging (the units die in place of the SL, when it
// is higher), from two steps Impact as well (the units die on top), and the whole counts times the steps: the system's own
// order. sl: the SL in the damage; had: what of the two the system put in for the weapon's own Qualities. -> {damage, how}
export function sizeDamage({ damage, steps = 0, sl = 0, roll = 0, had = {} } = {}) {
  if (!(steps >= 1)) return { damage, how: "" };
  const die = Number(roll) % 10 || 10;
  let n = damage;
  if (had?.damaging == null && die > sl) n += die - sl;
  if (steps >= 2) n = (n + (had?.impact == null ? die : 0)) * steps;
  return { damage: n, how: steps >= 2 ? `Damaging, Impact, damage x${steps}` : "Damaging" };
}

// What a Critical on a vehicle is: never a Critical Wound. flying: sky.js's own words for a craft in the air ("" on the ground);
// done: what code did about it on a land vehicle it knows (vehicle-wreck.js, #131), in its lines ("": nothing came of it);
// null: a land vehicle code does not know, whose DM does it by hand
export function vehicleCrit({ name, book, moving = false, flying = "", done = null } = {}) {
  if (book === "boat") return `A Critical Hit on ${name}: a boat takes no Critical Wound. Its location and what it does are in Sea of Claws, "Boat Critical Hits": roll it there.`;
  if (book === "dwarfs") return `A Critical on ${name}: no Critical Wound. What it does is yours to make up from the craft's own parts (Dwarfs, Vehicle Rules).${flying ? ` ${flying}` : ""}`;
  if (done !== null) return `A Critical on ${name}: a vehicle takes no Critical Wound.${done ? ` ${done}` : ""}`;
  return `A Critical on ${name}: a vehicle takes no Critical Wound; only a called shot at its harness, wheels or seats has an effect of its own (Enemy in Shadows Companion).${moving ? ` ${MISHAP}` : ""}`;
}
const MISHAP = "It was moving: its driver takes a Drive Test at -20, or you roll on the Vehicle Mishap table.";
// What a vehicle at 0 Wounds is -> {text, down: it is out of the fight, which only the Dwarfs book says ("destruction")}.
// done: as in vehicleCrit
// air: an airship or a War Balloon, whose own pages have her fight on (#148 Build 2)
export function vehicleDown({ name, book, moving = false, done = null, air = false } = {}) {
  if (air) return { text: `${name} is at 0 Wounds: every hit on her from now on is a Critical on the part it strikes. Whether she still flies is yours to tell.`, down: false };
  if (book === "boat") return { text: `${name} is at 0 Wounds: every hit from now on is a Critical Hit on it (Sea of Claws, "Boat Critical Hits").`, down: false };
  if (book === "dwarfs") return { text: `${name} is at 0 Wounds: destroyed (Dwarfs, Vehicle Rules). What becomes of those aboard is yours to tell.`, down: true };
  return { text: [`${name} is at 0 Wounds.`, done ?? (moving ? MISHAP : ""), "What is left of it is yours to tell."].filter(Boolean).join(" "), down: false };
}
