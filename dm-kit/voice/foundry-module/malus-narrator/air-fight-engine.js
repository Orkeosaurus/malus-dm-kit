// Malus Narrator: an airship or a War Balloon in a fight, the pure half (airship journeys #148, Build 2; brief
// project-files/briefs/airship-journeys.md, "Air fights"). No Foundry: air-fight.js passes everything in.
// Campaign-neutral: no scene, actor, place or player name here. Test: tools/test/air-fight-engine.test.mjs.
// The rules, in their own words (Empire in Ruins pp. 37 to 39, a medium Dwarf airship; Dustin 2026-12-27: its numbers serve
// every airship, and the War Balloon in a fight):
//   - where a hit lands: the attack's dice reversed, on the column for where it came from (front, side, rear);
//   - a double is a Critical on the part struck, and so is every hit once her Wounds are 0;
//   - flammable cargo struck by a flaming missile burns: as many Ablaze as the damage the attack dealt. Each turn she takes
//     that much again and that much coal burns; then the Fire Intensity d10 (1 dies down by a d10, 2 to 4 steady, 5 to 8
//     up by a d10, 9 and 10 steady and it breaks out on the deck with d10 Ablaze). A deck or balloon fire rolls at -1; a
//     deck fire that spreads adds one Ablaze to the hull; no fire spreads to the engine;
//   - two pressure canisters (Easy (+20) Trade (Engineer): 2d10 off a blaze, then empty) and two damp cloths (Difficult
//     (-10) Athletics: 1d10 off, three uses each); a balloon fire is fought from the rigging (Challenging (+0) Athletics);
//   - a Blast on the deck may be dodged: Blast +1 or +2 Average (+20), +3 or +4 Challenging (+0), +5 or more Difficult (-10);
//   - an evasive manoeuvre forces the engine: 1 Enc of coal a turn;
//   - a crash: everyone aboard, Challenging (+0) Dexterity or overboard, 20 yards; a Fate point lands them in the branches
//     unhurt, 2d10 yards up; under the wreck a Damage +2 hit.
// Readings (the brief's "Build 2 as built"): a turn is a Round; "the damage the attack dealt" is the Wounds she lost to it;
// a fire takes its Ablaze off her Wounds each Round, and only a hull fire eats coal; a canister or a cloth is used up by a
// Test that passes ("employed by passing").
import { PARTS, partAt, partOf, FORCED_ENC, REPAIR_MINUTES, S as AIR } from "./air-engine.js";
export { partAt, partOf };

export const BUILD = "air fights #148 B2 2026-12-28 a";
const num = (x) => Number(x?.value ?? x) || 0;
const s = (n, one, many = `${one}s`) => `${n} ${Number(n) === 1 ? one : many}`;
const cap = (w) => `${String(w)[0].toUpperCase()}${String(w).slice(1)}`;

// ---------------------------------------------------------------- which craft, and where a hit lands
// rules: sky-engine.js journeyOf. Airships and the War Balloon fight by these pages; a gyrocopter keeps its own rule
export const fightsBy = (rules) => !!rules && (rules.kind === "airship" || rules.kind === "balloon");
// the attack's dice reversed: 37 -> 73, 5 -> 50, 100 -> 100
export function reversed(roll) {
  const n = Math.max(1, Math.min(100, Math.round(num(roll)) || 100)) % 100, r = (n % 10) * 10 + Math.floor(n / 10);
  return r === 0 ? 100 : r;
}
// the DM's word for where an attack came from -> "front" | "side" | "rear" | null
export function fromWord(words) {
  const m = String(words ?? "").toLowerCase().match(/\bfrom\s+(?:the\s+|her\s+|its\s+)?(front|bow|ahead|head[- ]on|side|port|starboard|flank|beam|abeam|below|above|rear|behind|stern|aft|astern|back)\b/);
  if (!m) return null;
  return /front|bow|ahead|head/.test(m[1]) ? "front" : /rear|behind|stern|aft|astern|back/.test(m[1]) ? "rear" : "side";
}
// what the map shows: path: where she has moved this fight ([{x, y}, ...]: her heading is its last leg); craft, attacker:
// their centres. Within 45 degrees of her heading is the front, of its opposite the rear. -> a side | null: no heading
export function cameFrom({ path = [], craft = null, attacker = null } = {}) {
  const p = [...(path ?? [])].filter((w) => Number.isFinite(Number(w?.x)) && Number.isFinite(Number(w?.y)));
  let head = null;
  for (let i = p.length - 1; i > 0 && !head; i--) if (p[i].x !== p[i - 1].x || p[i].y !== p[i - 1].y) head = { x: p[i].x - p[i - 1].x, y: p[i].y - p[i - 1].y };
  if (!head || !craft || !attacker) return null;
  const to = { x: num(attacker.x) - num(craft.x), y: num(attacker.y) - num(craft.y) }, far = Math.hypot(to.x, to.y);
  if (!(far > 0)) return null;
  const cos = (head.x * to.x + head.y * to.y) / (Math.hypot(head.x, head.y) * far);
  return cos >= Math.SQRT1_2 - 1e-9 ? "front" : cos <= -Math.SQRT1_2 + 1e-9 ? "rear" : "side";
}
// -> {part, from, d100}: said: the DM's word; seen: what the map shows; neither: the side (the brief)
export function hitAt({ roll, said = null, seen = null } = {}) {
  const from = said ?? seen ?? "side", d100 = reversed(roll);
  return { part: partAt(d100, from), from, d100 };
}

// ---------------------------------------------------------------- fire
export const FIRE_PARTS = ["hull", "deck", "balloon"];   // none at the engine: what burns there burns already
export const firesOf = (f) => Object.fromEntries(FIRE_PARTS.map((p) => [p, Math.max(0, Math.round(num(f?.[p])))]));
export const ablazeIn = (fires) => FIRE_PARTS.reduce((n, p) => n + num(fires?.[p]), 0);
export const burning = (fires) => FIRE_PARTS.filter((p) => num(fires?.[p]) > 0);
// a flaming hit: the hull's cargo catches when there is coal aboard, as strong as the Wounds the hit cost her -> Ablaze | 0
export const kindles = ({ part, flaming = false, coal = 0, lost = 0 } = {}) => (flaming && part === "hull" && num(coal) > 0 ? Math.max(0, Math.round(num(lost))) : 0);
// a Round's end: what the fires take -> {wounds: off her, coal: Enc burned (the hull's fire alone)}
export const burns = (fires) => ({ wounds: ablazeIn(fires), coal: num(fires?.hull) });
// the Fire Intensity table for one part's fire. d10: the roll; more: the d10 it rises or falls by, or the Ablaze it breaks
// out with on the deck -> {fires, what: "dies" | "steady" | "grows" | "spreads", n: the roll as read, to: where it spread}
export function intensity(fires, part, d10, more = 0) {
  const now = firesOf(fires), n = num(d10) - (part === "hull" ? 0 : 1), m = Math.max(0, Math.round(num(more)));
  if (n <= 1) { now[part] = Math.max(0, now[part] - m); return { fires: now, what: "dies", n }; }
  if (n <= 4) return { fires: now, what: "steady", n };
  if (n <= 8) { now[part] += m; return { fires: now, what: "grows", n }; }
  const to = part === "deck" ? "hull" : "deck";
  now[to] += part === "deck" ? 1 : m;
  return { fires: now, what: "spreads", n, to };
}
// does this roll need a second die? (it dies down or grows by a d10; a hull or balloon fire breaks out on deck with d10)
export const needsMore = (part, d10) => { const n = num(d10) - (part === "hull" ? 0 : 1); return n <= 1 || (n >= 5 && n <= 8) || (n >= 9 && part !== "deck"); };
export const quench = (fires, part, by) => ({ ...firesOf(fires), [part]: Math.max(0, num(fires?.[part]) - Math.max(0, num(by))) });
export const CLOTH_USES = 3;
export const clothsLeft = (kit) => Math.max(0, num(kit?.cloths) * CLOTH_USES - num(kit?.used));
// the part a firefighter means: the word, else the one fire there is -> a part | null (several burn: name it)
export function fireMeant(fires, words) {
  const on = burning(fires), said = PARTS.find((p) => new RegExp(`\\b${p}\\b`, "i").test(String(words ?? "")));
  return said ?? (on.length === 1 ? on[0] : null);
}
export const TESTS = {
  canister: "`> Test for <PC>: Trade (Engineering), Easy, the canister`",
  cloth: "`> Test for <PC>: Athletics, Difficult, the cloth`",
  rigging: "`> Test for <PC>: Athletics, Challenging, climbing the rigging`",
};

// ---------------------------------------------------------------- a Blast on the deck, the forced engine, a crash
export const dodgeFor = (rating) => (num(rating) >= 5 ? "difficult" : num(rating) >= 3 ? "challenging" : "average");
export const DIFFICULTY = { average: "an Average (+20)", challenging: "a Challenging (+0)", difficult: "a Difficult (-10)" };
export const EVASIVE_ENC = FORCED_ENC;
export const CRASH = { test: { characteristic: "Dexterity", difficulty: "challenging", why: "keep aboard as she strikes" }, fall: 20, branches: "2d10", under: 2 };
// what a test's reason does aboard an airship in a fight -> {op: "canister" | "cloth" | "rigging" | "evasive", what: the
// words after it (a part, her name)} | null
const WORKS = {
  canister: /^(?:(?:with|using|by)\s+)?(?:the|a|her|one of the)\s+(?:(?:pressure|pressurised|water)\s+)?canisters?\b(.*)$/i,
  cloth: /^(?:(?:with|using|by)\s+)?(?:the|a|her|one of the)\s+(?:(?:heavy|damp|wet)\s+)*cloths?\b(.*)$/i,
  rigging: /^climb(?:s|ing)?\s+(?:up\s+)?(?:in)?(?:to\s+)?(?:the|her)\s+rigging\b(.*)$/i,
  evasive: /^(?:an?\s+)?evasive(?:\s+manoeuvres?|\s+maneuvers?|\s+action)?\b(.*)$/i,
};
export function workOn(why) {
  const text = String(why ?? "").replace(/\*+/g, "").trim();
  for (const [op, re] of Object.entries(WORKS)) { const m = text.match(re); if (m) return { op, what: m[1].replace(/^[\s,:;]+|[.\s]+$/g, "") }; }
  return null;
}
export const OPS = new Set(Object.keys(WORKS));

// ---------------------------------------------------------------- the DM's words
const SIDES = { front: "the front", side: "the side", rear: "the rear" };
const fire = (n) => `${n} Ablaze`;
export const S = {
  at: (v, { part, from, d100 }, rolled = false) => `It strikes ${v}'s ${part} (${rolled ? `1d100 = ${d100}` : `the dice reversed, ${d100}`}, from ${SIDES[from]}).`,
  crit: {
    hull: (v, n, fight) => `A Critical on ${v}'s Hull (${n} now): her cargo spills, ${n} Enc a Round${fight ? ", counted by code at each Round's end of this fight" : ""} until it is mended. People do not spill.${fight ? ` After the fight: travel {by: "${v}", spill: <Rounds>, hold: <Enc held>}.` : ""}`,
    deck: (v, who) => `A Critical on ${v}'s Deck: splinters fly.${who.length ? "" : ` Everyone standing on it owes a Challenging (+0) Athletics Test or takes a Strength 5 hit: travel {by: "${v}", deck: "<names>"}.`}`,
    engine: (v, n) => `A Critical on ${v}'s Engine (${n} now): she is a quarter slower for each, and every Sail Test is -${n} SL, until it is mended.`,
    balloon: (v, n, sank) => `A Critical on ${v}'s ${AIR.crit.balloon(v, n, sank)}`,
  },
  mend: (v, part) => `Mending takes ${REPAIR_MINUTES} minutes: \`> Test for <PC>: Trade (Engineering), Difficult, mending ${v}, ${part}\`.`,
  atZero: (v) => `${v} is at 0 Wounds: every hit on her from now on is a Critical on the part it strikes.`,
  kindled: (v, n, what) => `${what ? `${cap(what)} sets` : "The flames set"} the coal in ${v}'s hull alight: ${fire(n)}. Each Round's end she takes that much and that much coal burns, then the Fire Intensity d10, by code. Fighting it: ${TESTS.canister} (2d10 off, the canister then empty) or ${TESTS.cloth} (1d10 off).`,
  noCoal: (v) => `${v} has no coal in her hull to catch: no fire starts there by the book (your ruling may put one: travel {by: "${v}", fire: "hull N"}).`,
  fireSet: (v, part, n) => (n > 0 ? `${v}'s ${part} burns: ${fire(n)}.${part === "balloon" ? ` It is fought from the rigging: ${TESTS.rigging} first.` : ""}` : `The fire in ${v}'s ${part} is out.`),
  fireWhat: (v) => `Say where and how strong: travel {by: "${v}", fire: "hull 4"} (hull, deck or balloon; 0 puts it out). No fire spreads to the engine.`,
  burned: (v, { wounds, coal }, left, max, coalLeft) => `${v} burns: ${s(wounds, "Wound")} off her (${left} of ${max})${coal > 0 ? `, ${coal} Enc of coal gone${coalLeft === null ? "" : ` (${coalLeft} left)`}` : ""}.`,
  clockCoal: (v, n) => `Her coal is not counted by weight: what ${n} Enc of it burning means for ${v} is yours to tell.`,
  fireRoll: (part, d10, r, more) => {
    const read = r.n === num(d10) ? `${d10}` : `${d10} - 1 = ${r.n}`, now = r.fires[part];
    if (r.what === "dies") return `Fire Intensity, ${part} (${read}): it dies down by ${more}${now > 0 ? `, ${fire(now)} now` : ": out"}.`;
    if (r.what === "grows") return `Fire Intensity, ${part} (${read}): it burns hotter by ${more}, ${fire(now)} now.`;
    if (r.what === "spreads") return `Fire Intensity, ${part} (${read}): it holds at ${fire(now)} and spreads to the ${r.to}${r.to === "deck" ? ` with ${more} Ablaze` : ", one Ablaze more there"}: ${fire(r.fires[r.to])} on the ${r.to} now.`;
    return `Fire Intensity, ${part} (${read}): it holds at ${fire(now)}.`;
  },
  spilt: (v, { lost, coal, goods }, left) => `${v}'s holed hull spills ${lost} Enc this Round: ${coal} of coal${left === null ? "" : ` (${left} left)`}${goods > 0 ? `, ${goods} of her other goods (take them off her sheet)` : ""}.`,
  noFire: (v) => `Nothing burns aboard ${v}: nothing changed.`,
  noCraft: "No airship or War Balloon here is meant by that Test: nothing changed. Name her in the line's reason.",
  whichFire: (v, fires) => `More than one fire burns aboard ${v} (${burning(fires).map((p) => `${p} ${fires[p]}`).join(", ")}): name it in the reason, "the canister, deck". Nothing was used.`,
  notThere: (v, part) => `No fire burns in ${v}'s ${part}: nothing was used.`,
  needsClimb: (who, v) => `${who} is not up in ${v}'s rigging: a balloon fire is fought from there. First ${TESTS.rigging}. Nothing was used.`,
  climbed: (who, v, ok) => (ok ? `${who} is up in ${v}'s rigging and can fight the fire in her balloon.` : `${who} could not climb ${v}'s rigging this Round.`),
  noneLeft: (v, what) => `${v} has no ${what} left.`,
  canister: ({ who, v, part, ok, dice, now, left }) => (ok ? `${who} empties a canister on the fire in ${v}'s ${part} (2d10 = ${dice}): ${now > 0 ? `${fire(now)} left` : "it is out"}. ${s(left, "canister")} left.`
    : `${who} could not bring the canister to bear on ${v}'s ${part}: it is still full (${s(left, "canister")}).`),
  cloth: ({ who, v, part, ok, dice, now, left }) => (ok ? `${who} beats at the fire in ${v}'s ${part} with a damp cloth (1d10 = ${dice}): ${now > 0 ? `${fire(now)} left` : "it is out"}. The cloths are good for ${s(left, "more use")}.`
    : `${who} could not beat the fire in ${v}'s ${part} down with the cloth (${s(left, "use")} left in them).`),
  stands: (who) => `${who}'s first Test already did its work: the reroll changes nothing aboard.`,
  evasive: (v, used, coal) => `An evasive manoeuvre forces ${v}'s engine: ${used} Enc of coal burned this Round${coal === null ? "" : `, ${coal} left`}.`,
  evasiveClock: (v) => `${v}'s coal runs on her clock, not by weight: the forced engine costs her nothing code counts.`,
  evasiveNone: (v) => `${v} has no coal to force her engine with: she makes no evasive manoeuvre under steam.`,
  dodgeOwed: (who, how, amount) => `${who} owes ${how} Dodge Test to get clear of the Blast on the deck: failed, its ${amount} damage lands by code.`,
  dodged: (who) => `${who} throws themselves clear of the Blast on the deck: no harm.`,
  dodgeFailed: (who, harm) => `${who} could not get clear of the Blast on the deck: ${harm}`,
  crashHead: (v, n) => `${v} strikes: everyone aboard${n ? "" : " (name them: nobody is on her token or her crew list)"} takes a Challenging (+0) Dexterity Test or goes overboard, a fall of ${CRASH.fall} yards. Anyone under her takes a Damage +${CRASH.under} hit: "> Damage: <name>, ${CRASH.under}, the wreck". She is down now: where and how she lies is yours to tell.`,
  crashOwed: (who) => `${who} owes the Dexterity Test, in their player's window.`,
  crashHeld: (who) => `${who} keeps aboard.`,
  crashNPC: (who, harm) => `${who} goes overboard: ${harm}`,
  crashPC: (who, full) => `${who} failed and goes overboard. Their player chooses, never you: the fall ("> Damage: ${full}, fall of ${CRASH.fall} yards"), or a Fate point to land in the branches unhurt ("> Do: fate ${full}, missed", then "> Roll for ${who}: ${CRASH.branches}, how many yards up the branches hold them"). Their token is theirs to move.`,
  notUp: (v) => `${v} is not in the air: nothing to crash.`,
  roundsDone: (v, n) => `${s(n, "Round")} counted aboard ${v}.`,
  critWhat: (v) => `Say which part: travel {by: "${v}", crit: "hull" | "deck" | "engine" | "balloon"} (crit: "roll" for a d100 on the side column).`,
};
