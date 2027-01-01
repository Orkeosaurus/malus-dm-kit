// Fights by code, creatures and guns that hit more than one (issue #178 Build 2, brief project-files/briefs/area-of-effect.md):
// the pure parts. What such an attack costs, who it takes in, what a Breath's type does, the words the DM gets.
// fight-area.js does the Foundry side; the shapes and the finder are area-engine.js's.
//
// The books (page is the source): Breath, Core p. 338; Vomit p. 343; Ghostly Howl p. 340; Bite p. 338, Tail Attack p. 342
// and Tongue Attack p. 343 (a Free Attack for 1 Advantage); Spread, Up in Arms p. 89; Whirlwind of Death and Brimstone
// Fire, the Dwarfs book. Points are px on the scene, yards by its scale. Campaign-neutral: no scene, actor or PC named here.
// Tested in tools/test/fight-area-engine.test.mjs.
import { circle, strip, inside, middlesOf, centreOf, yardsApart, listNames, SLACK } from "./area-engine.js";

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const lc = (s) => String(s ?? "").trim().toLowerCase();

// ---------------------------------------------------------------- which attack it is
const TRAITS = { breath: /^breath\b/i, vomit: /^vomit\b/i, howl: /^ghostly howl\b/i, blood: /^corrosive blood\b/i };
const nameOf = (item) => String(item?.name ?? "").trim();
// a creature's trait that hits more than one: "breath" | "vomit" | "howl" | "blood" | null
export const traitKind = (item) => (item?.type === "trait" ? Object.keys(TRAITS).find((k) => TRAITS[k].test(nameOf(item))) ?? null : null);
// the DM's words for one, on an attack line ("Breath", "breathes fire", "howls", "whirlwind")
const ASKED = { breath: /\bbreath(?:e|es|ed|ing)?\b/i, vomit: /\bvomit(?:s|ed|ing)?\b/i, howl: /\bhowl(?:s|ed|ing)?\b/i, whirlwind: /\bwhirlwind\b/i };
export const askedKind = (words) => Object.keys(ASKED).find((k) => ASKED[k].test(String(words ?? ""))) ?? null;
// a blow a creature may add to its Action for 1 Advantage (Tentacles and Horns have rules of their own, and stay as they are)
export const isPaidBlow = (item) => item?.type === "trait" && /^(?:bite|tail|tongue)\b/i.test(nameOf(item));
// the weapon in a fighter's main hand, for a blow in melee
export const mainHand = (items) => (items ?? []).find((i) => i.type === "weapon" && i.system?.isEquipped && i.system?.isMelee && !i.system?.offhand?.value) ?? null;
export const isWeaponTrait = (item) => item?.type === "trait" && /^weapon\b/i.test(nameOf(item));
// only a Dodge avoids it, it is no blow in melee, and being outnumbered does not matter to it
export const isSpew = (kind) => kind === "breath" || kind === "vomit";

// ---------------------------------------------------------------- what it costs
// -> {need: the Advantage it must have, spend: what it pays}
export function priceOf(kind, advantage = 0) {
  const have = Math.max(0, num(advantage));
  if (kind === "breath") return { need: 2, spend: 2 };
  if (kind === "vomit") return { need: 3, spend: 3 };
  if (kind === "howl") return { need: 2, spend: Math.max(2, have) };
  return { need: 1, spend: 1 };
}
export const shortWords = ({ who, what, need, have }) => `${who} has ${num(have)} Advantage and ${what} takes ${kindCost(what, need)}. ` +
  `It makes an ordinary attack instead, or wins Advantage first.`;
const kindCost = (what, need) => (/howl/i.test(what) ? `all it has, ${need} at the least` : String(need));

// ---------------------------------------------------------------- a Breath's type
const TYPES = [["fire", /\b(?:fire|fiery|flames?|flaming|burning)\b/i], ["cold", /\b(?:cold|frost|ice|icy|freezing)\b/i], ["corrosion", /\b(?:corrosi(?:on|ve)|acid(?:ic)?)\b/i],
  ["electricity", /\b(?:electric(?:ity|al)?|lightning)\b/i], ["poison", /\b(?:poison(?:ous|ed)?|venom(?:ous)?|toxic)\b/i], ["smoke", /\bsmok(?:e|y)\b/i]];
export const TYPE_NAMES = TYPES.map(([k]) => k);
export const typeNamed = (text) => TYPES.find(([, re]) => re.test(String(text ?? "")))?.[0] ?? null;
export const isBrimstone = (item) => /\bbrimstone\b/i.test(nameOf(item));
// flag: the sheet's own setting for it; name: the trait's, a type in its brackets perhaps; said: the DM's words on the line.
// -> {type} | {own: true}: a kind this table does not know, whose own scripts do it | {ask: true}: nobody said which
export function breathType({ flag = null, name = "", said = "" } = {}) {
  if (/\bbrimstone\b/i.test(name)) return { own: true };
  const f = lc(flag), sheet = f && f !== "none" && f !== "various";
  if (sheet && TYPE_NAMES.includes(f)) return { type: f };
  if (sheet) return { own: true };
  const inName = f === "various" ? null : typeNamed(name);
  const type = inName ?? typeNamed(said);
  return type ? { type } : { ask: true };
}
export const askType = (who, line) => `${who}'s Breath has no type on its sheet. Write the line again with one: "${line}, fire" (${TYPE_NAMES.join(", ")}).`;
// What a hit with it does besides its Damage (Core p. 338). lost: the Wounds it took. -> {cond, n} | {gear: true} | null
export function typeEffect(type, lost = 0) {
  if (type === "cold") return { cond: "stunned", n: Math.max(1, Math.floor(num(lost) / 5)) };
  if (type === "fire") return { cond: "ablaze", n: 1 };
  if (type === "electricity") return { cond: "stunned", n: 1 };
  if (type === "poison") return { cond: "poisoned", n: 1 };
  if (type === "corrosion") return { gear: true };
  return null;
}
export const pastArmour = (type) => ["fire", "electricity", "poison"].includes(type);

// ---------------------------------------------------------------- the spells that are a Breath attack
// Breath (any arcane caster's) and Stream of Corruption (Nurgle's) are cast, and are then a Breath attack that costs no
// Advantage, with the spell's own Damage. -> "breath" | "stream of corruption" | null
export const breathSpell = (item) => { const m = item?.type === "spell" ? nameOf(item).match(/^(breath|stream of corruption)\b/i) : null; return m ? lc(m[1]) : null; };
// what the attack is. type: the DM's word for a Breath (the GM says which suits the caster's magic); damage: the cast's;
// spare: the SL its caster has not spent (a Stream does 2 more for every 2). -> {spell, name, type (null: not said yet), damage, acid}
export function breathOfSpell({ spell, name, said = "", damage = 0, spare = 0 }) {
  if (spell === "stream of corruption") return { spell, name, type: "poison", acid: true, damage: num(damage) + 2 * Math.floor(Math.max(0, num(spare)) / 2) };
  return { spell, name, type: typeNamed(name) ?? typeNamed(said), acid: false, damage: num(damage) };
}

// ---------------------------------------------------------------- who it takes in
// the yards between two tokens, from the middles of the squares they stand on that are nearest each other
export function nearestYards(a, b, pxPerYard) {
  let best = Infinity;
  for (const p of middlesOf(a)) for (const q of middlesOf(b)) best = Math.min(best, yardsApart(p, q, pxPerYard));
  return best;
}
export const inRange = (a, b, yards, pxPerYard) => nearestYards(a, b, pxPerYard) <= num(yards) + SLACK;
// how far it carries to its target, and how far around: {range, r} in yards. c: {sb, tb, i} of the creature
export function reachOf(kind, { sb = 0, tb = 0, i = 0 } = {}) {
  if (kind === "breath") return { range: 20 + num(tb), r: Math.max(1, num(sb)) };
  if (kind === "vomit") return { range: Math.max(1, num(tb)), r: 2 };
  if (kind === "howl") return { range: 0, r: num(i) };
  return { range: 0, r: 0 };
}
// Everyone the shapes take in, each once, and the one it was aimed at whatever a wall says. from, target: tokens as
// blast-engine.js reads them ({id, name, x, y, w, h, size, elevation}); between: those on the way to it too.
// -> {hit: [ids], sheltered: [names], hidden: [names]}: the creature itself is never in it
export function spewed({ from, target, r, between = false, tokens = [], pxPerYard = 50, square = 2, blocked } = {}) {
  const a = centreOf(from), b = centreOf(target), z = num(target.elevation);
  const others = tokens.filter((t) => t.id !== from.id && t.id !== target.id);
  const shapes = [circle(b, r, z), ...(between ? [strip(a, b, Math.max(1, num(square) / 2), num(from.elevation), z)] : [])];
  const found = shapes.map((shape) => inside({ shape, tokens: others, pxPerYard, blocked }));
  const hit = new Map(), sheltered = new Map();
  for (const f of found) for (const h of f.hit) if (!hit.has(h.id)) hit.set(h.id, h);
  for (const f of found) for (const h of f.sheltered) if (!hit.has(h.id)) sheltered.set(h.id, h);
  const seen = [...hit.values()].filter((h) => !h.hidden);
  return { hit: [target.id, ...seen.map((h) => h.id)], sheltered: [...sheltered.values()].filter((h) => !h.hidden).map((h) => h.name),
    hidden: [...hit.values()].filter((h) => h.hidden).map((h) => h.name) };
}

// ---------------------------------------------------------------- Spread
export const spreadRating = (item) => { const p = item?.properties?.qualities?.spread ?? item?.system?.properties?.qualities?.spread; return Math.max(0, num(p?.value)); };
// the band a distance falls in: the first whose far end it does not pass (the system leaves gaps of part of a yard)
export function bandOf(bands, yards) {
  for (const k of ["pb", "short", "normal", "long", "extreme"]) if (bands?.[k]?.range && num(yards) <= num(bands[k].range[1])) return k;
  return null;
}
// who else a scatter of shot takes in: none at Point Blank; past it, up to its rating more, the nearest to the one it is
// aimed at first, each no farther than its rating in yards from every other one taken.
// tokens: the others the shooter sees. -> their ids
export function nextTargets({ first, tokens = [], rating = 0, band = null, pxPerYard = 50 } = {}) {
  if (band === "pb" || !band || !(rating > 0)) return [];
  const got = [first];
  const near = tokens.filter((t) => t.id !== first.id).map((t) => ({ t, d: nearestYards(first, t, pxPerYard) }))
    .sort((a, b) => a.d - b.d || String(a.t.name).localeCompare(String(b.t.name)));
  for (const { t } of near) {
    if (got.length > rating) break;
    if (got.every((g) => inRange(g, t, rating, pxPerYard))) got.push(t);
  }
  return got.slice(1).map((t) => t.id);
}
// what the band does to a Spread weapon's Damage, in words for the line
export const spreadBand = (band, rating) => (band === "pb" ? `at Point Blank, all of it into one target: +${rating} Damage` : band === "extreme" ? `at Extreme range: -${rating} Damage` : "");

// ---------------------------------------------------------------- a Tongue's reach, out of its name's brackets
export function tongueRange(name) { const m = String(name ?? "").match(/\((\d+)[^)]*\)/); return m ? Number(m[1]) : null; }

// ---------------------------------------------------------------- the words
const VERB = { fire: "breathed fire", cold: "breathed cold", corrosion: "breathed corrosion", electricity: "breathed lightning", poison: "breathed poison", smoke: "breathed smoke" };
// "<attacker> breathed fire at <target> (Breath (Fire), for 2 Advantage)"
export function spewHead({ kind, type = null, attacker, target, name, spent = 0 }) {
  const did = kind === "vomit" ? "vomited" : kind === "spread" ? "shot" : VERB[type] ?? "breathed";
  return `${attacker} ${did} at ${target} (${name}${spent ? `, for ${spent} Advantage` : ""})`;
}
export function besides({ spared = [], sheltered = [], hidden = [], away = [], type = null } = {}) {
  const out = [];
  if (away.length) out.push(`In it, but left out, for their player is not in the game and they take no part: ${listNames(away)}. Tell no harm to them.`);
  if (spared.length) out.push(`Untouched, for they breathe ${type ?? "it"} themselves: ${listNames(spared)}.`);
  if (sheltered.length) out.push(`Behind a wall from it, left to you: ${listNames(sheltered)}.`);
  if (hidden.length) out.push(`Hidden in it, no player was told, left to you: ${listNames(hidden)}.`);
  return out.join(" ");
}
