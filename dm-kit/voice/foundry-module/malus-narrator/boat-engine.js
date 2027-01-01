// Malus Narrator: river boats, the pure half (driven vehicles #131, Build 3; brief project-files/briefs/driven-vehicles.md,
// "River boats"). No Foundry: boat.js, boat-wreck.js and boat-river.js pass everything in. Campaign-neutral: no scene, actor or
// player name here. Test: tools/test/boat-engine.test.mjs.
// Rivers go by the Death on the Reik Companion (DotR); where it is silent, or a boat is struck, by Sea of Claws (SoC).
//   - the six boats: their squares, how they go, the numbers of DotR's table; which squares of a map are water
//   - wind, current and load: what a Stage makes, a Boat Handling Test's modifiers, a day with nobody who can sail
//   - hazards and accidents, going aground, holes, bailing, patching, fire, where a hit lands and what a Critical there does
//   - the panel's buttons, and the lines the table and the DM's digest hear (what a wrong call gets back stands where it is read)
// A boat's state lies on its sheet, world.malusBoat (stateOf). A boat's lines call it "she", as the river does.

import { astounding } from "./tests-engine.js";

export const BUILD = "boats #131 B3, at sea #132 B3 2026-12-30 d";
export const FLAG = "malusBoat";

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const r1 = (n) => Math.round(num(n) * 10) / 10;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const signed = (n) => (n > 0 ? `+${n}` : String(n));
const list = (names) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const pl = (n, one) => `${n} ${one}${num(n) === 1 ? "" : "s"}`;

// ---------------------------------------------------------------- the boats
// w, l: its squares, two yards a square: the Sea of Claws sheet's Length, a third of it wide (a reading: no book gives a width).
// sheet: the name of the sheet it is made from. sail, oars: how it can go, {move: DotR's, on the river; hands: the fewest that
// takes}. crew: the hands its load counts already (their sheets). gc, carries, t, wounds, ap: DotR's table, which stands
// where a sheet says otherwise. deck: she is a map of her own, and her token there a marker by the tiller. sea: her Move by the Sea
// of Claws' own table, whose points are slower: what she makes out there, whatever DotR's table wrote on her sheet (#132).
// The Coracle, and a skiff's oars, are in Sea of Claws alone.
export const BOATS = [
  { name: "Coracle", sheet: "Coracle", w: 1, l: 2, oars: { move: 3, hands: 1 }, crew: 1, gc: 2, carries: 5, t: 25, wounds: 10, rarity: "common", sea: { oars: 3 } },
  { name: "Row Boat", sheet: "Rowboat", w: 2, l: 5, oars: { move: 4, hands: 1 }, crew: 2, gc: 6, carries: 60, t: 35, wounds: 10, rarity: "common", sea: { oars: 3 } },
  { name: "Fishing Skiff", sheet: "Skiff", w: 3, l: 8, sail: { move: 6, hands: 1 }, oars: { move: 3, hands: 2 }, crew: 3, gc: 45, carries: 120, t: 40, wounds: 20, rarity: "common", sea: { sail: 3, oars: 3 } },
  { name: "Typical Barge", sheet: "Barge", w: 1, l: 1, deck: true, sail: { move: 8, hands: 1 }, crew: 4, gc: 225, carries: 300, t: 45, wounds: 60, rarity: "common", sea: { sail: 3, oars: 3 } },
  { name: "Large Barge", sheet: "Large Barge", w: 1, l: 1, deck: true, sail: { move: 6, hands: 1 }, crew: 4, gc: 445, carries: 500, t: 45, wounds: 90, rarity: "scarce", sea: { sail: 3, oars: 3 } },
  { name: "Patrol Boat", sheet: "Patrol Boat", w: 1, l: 1, deck: true, sail: { move: 9, hands: 1 }, crew: 6, gc: 655, carries: 80, t: 60, wounds: 120, ap: 1, traits: true, rarity: "rare", sea: { sail: 4, oars: 4 } },
].map((b) => ({ water: true, pull: "crew", min: 0, max: 0, wheels: 0, enc: 0, ...b }));
export const PACK = "wfrp4e-soc.actors", PACK_TITLE = "Sea of Claws";
const NAMES = { "Coracle": "coracles?", "Row Boat": "row(?:ing)?[\\s-]*boats?", "Fishing Skiff": "(?:fishing\\s+)?skiffs?", "Typical Barge": "(?:(?:typical|river)\\s+)?barges?",
  "Large Barge": "large\\s+barges?", "Patrol Boat": "(?:river\\s+)?patrol\\s+boats?" };
const BY = [...BOATS].reverse().map((b) => ({ b, ends: new RegExp(`(?:^|[^\\w-])${NAMES[b.name]}$`, "i"), whole: new RegExp(`^(?:(?:an?|the|one)\\s+)?${NAMES[b.name]}$`, "i") }));
const plain = (name) => String(name ?? "").replace(/\s+/g, " ").replace(/\s+\d+$/, "").trim();
// the boat a sheet is, by the end of its name | null: "Rowboat", "Dieter's Fishing Skiff". No steam barge, no ship
export const boatOf = (name) => (/\bsteam\b/i.test(plain(name)) ? null : BY.find((x) => x.ends.test(plain(name)))?.b ?? null);
// the boat asked for in a shop, by its whole name | null
export const boatNamed = (name) => BY.find((x) => x.whole.test(plain(name)))?.b ?? null;
export const waysOf = (spec) => ["sail", "oars"].filter((how) => spec?.[how]);
export const paceMost = (spec) => Math.max(0, ...waysOf(spec).map((how) => num(spec[how].move)));
export const SKILL = { sail: "Sail", oars: "Row" };
export const ROLE = { name: "Crew", type: "vehicleRole" };
// What is written on a sheet made from the book's own, where DotR's table differs (Foundry update data). traits: her own sheet
// comes to DotR's Wounds, Carries and price by itself, from smaller ones and its Armoured and Sturdy: those three stay as they are
// (written over, they were raised a second time: read on the PC, 2026-12-25)
export function numbersOf(spec) {
  const move = Object.fromEntries(waysOf(spec).map((how) => [how, { value: spec[how].move }]));
  const t = { initial: spec.t, advances: 0, modifier: 0 }, wounds = { value: spec.wounds };
  if (spec.traits) return { characteristics: { t }, details: { move }, status: { wounds } };
  return { characteristics: { t }, details: { move, price: { gc: spec.gc, ss: 0, bp: 0 } }, status: { wounds: { ...wounds, max: spec.wounds }, carries: { max: spec.carries } } };
}

// ---------------------------------------------------------------- water
// what a ready map's marks call water (map-catalogue.json, "solid")
const WET = /\b(?:river|water|lake|pond|pool|stream|canal|rapids|sea|harbour|moat|ford|marsh)\b/i;
export const waterIn = (solids) => (solids ?? []).filter((s) => WET.test(s?.name ?? "") && (s.poly?.length ?? 0) > 2).map((s) => s.poly.map((p) => [Math.round(p.x ?? p[0]), Math.round(p.y ?? p[1])]));
// is this point inside the shape? A shape with a hole in it is drawn as one line that runs in to the hole and back (the barge)
function inside([x, y], poly) {
  let is = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) is = !is;
  }
  return is;
}
// is every square of this box water? By each square's middle, as a bank is drawn free of the grid. No water marked: no map
// says where it is, and nothing is refused
export function afloat(box, water, S = 100) {
  if (!water?.length) return true;
  for (let y = box.y + S / 2; y < box.y + box.h; y += S) for (let x = box.x + S / 2; x < box.x + box.w; x += S) if (!water.some((p) => inside([x, y], p))) return false;
  return true;
}
// does any square of this box lie on water? (someone not standing on dry ground)
export const wet = (box, water, S = 100) => !!water?.length && water.some((p) => inside([box.x + Math.min(box.w, S) / 2, box.y + Math.min(box.h, S) / 2], p));

// ---------------------------------------------------------------- the current
export const CURRENT = 30;           // per cent quicker down the river, slower up it (Core p. 262)
const TO = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0], ne: [1, -1], nw: [-1, -1], se: [1, 1], sw: [-1, 1] };
const WAY = { north: "n", south: "s", east: "e", west: "w", northeast: "ne", northwest: "nw", southeast: "se", southwest: "sw" };
// "south", "north-east" -> the way the river runs on a map | null (still water)
export function currentOf(word) {
  const s = lc(word).replace(/[\s-]+/g, "").replace(/wards?$/, "").replace(/^to(?:the)?/, "");
  return WAY[s] ?? (TO[s] ? s : null);
}
// a move from one point to another, against the river's own way -> the share of her pace it lets her make
export function currentAlong(from, to, current) {
  const c = TO[current], dx = num(to?.x) - num(from?.x), dy = num(to?.y) - num(from?.y), far = Math.hypot(dx, dy);
  if (!c || !(far > 1)) return 1;
  const with_ = (dx * c[0] + dy * c[1]) / (far * Math.hypot(...c));
  return with_ > 0.7 ? 1 + CURRENT / 100 : with_ < -0.7 ? 1 - CURRENT / 100 : 1;
}

// ---------------------------------------------------------------- the wind (DotR, "The Wind")
export const STRENGTHS = ["calm", "light", "bracing", "strong", "very strong"], SIDES = ["tail", "side", "head"];
export const strengthAt = (d10) => STRENGTHS[Math.max(0, Math.min(4, Math.ceil(num(d10) / 2) - 1))];
export const directionAt = (d10) => (num(d10) <= 3 ? "tail" : num(d10) <= 7 ? "side" : "head");
// the fifteen cells: [per cent for a tail, a side and a head wind]; a side wind that needs her tacked, sails struck in time, or
// sails saved, does so by the Boat Handling Test
const PCT = { "calm": [0, 0, 0], "light": [5, 0, -5], "bracing": [10, 5, -10], "strong": [20, 10, -20], "very strong": [25, 0, -25] };
const NEEDS = { "bracing side": "tack", "strong side": "tack", "very strong side": "strike", "very strong head": "save" };
// -> {strength, direction, pct, needs, drift: she only drifts, handling: on the Boat Handling Test}
export function windAt(strength, direction) {
  const s = STRENGTHS.includes(strength) ? strength : "light", d = SIDES.includes(direction) ? direction : "tail";
  return { strength: s, direction: d, pct: PCT[s][SIDES.indexOf(d)], needs: NEEDS[`${s} ${d}`] ?? null, drift: s === "calm", handling: s === "calm" ? -10 : 0 };
}
// Does it change? A d10 that shows 1; another says which way (1-5 lighter): calm only to light, very strong only to strong
export function windShift(strength, d10, way = 1) {
  const i = STRENGTHS.indexOf(strength);
  if (num(d10) !== 1 || i < 0) return strength;
  return STRENGTHS[i === 0 ? 1 : i === 4 ? 3 : num(way) <= 5 ? i - 1 : i + 1];
}
export const windWords = (w) => (w.strength === "calm" ? "a calm" : `a ${w.strength} ${w.direction} wind`);
// What the Test makes of that wind for a boat under sail. -> {pct, drift, torn: sail and rigging gone, keels: she takes on
// water and must be righted, struck: her sails are down}
export function sailed(wind, passed) {
  const out = { pct: wind.pct, drift: wind.drift, torn: false, keels: false, struck: false };
  if (wind.needs === "tack" && !passed) out.pct = 0;
  if (wind.needs === "strike") Object.assign(out, { pct: 0, drift: true, struck: !!passed, torn: !passed, keels: !passed });
  if (wind.needs === "save" && !passed) Object.assign(out, { pct: 0, drift: true, torn: true });
  return out;
}

// ---------------------------------------------------------------- the miles of a Stage
export const DRIFT = 0.25;           // of her speed, down the river (DotR)
// A Boat Handling Test by nobody with Sail: at the start of each day an Agility Test (DotR) -> the share of her speed that day
export const dayShare = (result) => (result?.ok ? 1 : astounding(result) ? 0.5 : 0.75);
// Miles an hour: her Move is what she makes in still water; the river's and the wind's per cents are added together (a reading).
// river: "down" | "up" | null. pct, drift: sailed()'s; day: dayShare's; turns: shipped water, a per cent each
export function milesAnHour({ move = 0, river = null, pct = 0, drift = false, day = 1, turns = 0 } = {}) {
  if (drift) return river === "down" ? r1(move * DRIFT) : 0;
  const flow = river === "down" ? CURRENT : river === "up" ? -CURRENT : 0;
  return r1(Math.max(0, move * (1 + (flow + pct - num(turns)) / 100) * day));
}
export const riverOf = (word) => (/^(?:down|with)/.test(lc(word)) ? "down" : /^(?:up|against)/.test(lc(word)) ? "up" : null);
// Core p. 262: a public barge, its own crew aboard. "barge", "a hired barge", "public barge"
export const PUBLIC = { move: 8, name: "a hired barge" };
export const publicBarge = (by) => /^(?:an?\s+|the\s+)?(?:(?:public|hired|passenger)[\s-]*)?barge$/i.test(String(by ?? "").trim());
export const FARE = { "barge cabin": 5, "barge deck": 2 };   // pence a mile (shop-engine.js bills it)
export const hoursOf = (miles, mph) => (mph > 0 ? r1(num(miles) / mph) : null);

// ---------------------------------------------------------------- the state on a boat's sheet
// {holes: [a Rating each], fill: water shipped, in points of her Toughness, rate: how much the last count added, at: the game
//  time it was last counted, warned: everyone aboard was told she is about to go, heeled: past righting, so the next count takes her down,
//  patched, aground, sunk, torn: sail and rigging gone, oarless, rudderless, wind: {strength, direction}, fires: {part: Ablaze},
//  bailed: {actor id: when}, folk: [actor uuids] in her on a journey, haulers: [actor ids] whose players help to pull her off}
export function stateOf(flag) {
  const f = flag ?? {}, bool = (k) => !!f[k];
  return { holes: (Array.isArray(f.holes) ? f.holes : []).map((h) => Math.max(1, num(h, 1))), fill: Math.max(0, num(f.fill)), rate: Math.max(1, num(f.rate, 1)), at: f.at ?? null, warned: bool("warned"), heeled: bool("heeled"), patched: bool("patched"), aground: bool("aground"), sunk: bool("sunk"),
    torn: bool("torn"), oarless: bool("oarless"), rudderless: bool("rudderless"), wind: STRENGTHS.includes(f.wind?.strength) ? { strength: f.wind.strength, direction: f.wind.direction } : null,
    fires: Object.fromEntries(Object.entries(f.fires ?? {}).filter(([, n]) => num(n) > 0)), bailed: { ...(f.bailed ?? {}) }, folk: [...(f.folk ?? [])], haulers: [...(f.haulers ?? [])],
    rounds: num(f.rounds), crewBail: f.crewBail ?? null };   // rounds: those counted for her; crewBail: the count when a ship's hands last bailed
}
// how much she ships at each count: in a fight a Round's sum of Ratings (SoC), else one a minute (DotR: she sinks in as many
// minutes as her Toughness)
const ratings = (st) => st.holes.reduce((n, h) => n + h, 0);
export const shipsBy = (st, fight) => (st.sunk ? 0 : st.heeled ? 1 : !st.holes.length || st.aground ? 0 : fight ? ratings(st) : 1);
// how long she stays up with her holes open: {minutes, rounds}. Never the very next count when nobody is warned yet (boat-wreck.js ships)
export const lasts = (st, t) => { const at = (by) => Math.max(st.warned ? 1 : 2, Math.ceil((num(t) - st.fill) / by)); return { minutes: at(1), rounds: at(Math.max(1, ratings(st))) }; };
// is the water in her half her Toughness? The book takes a Move and an SL then, and her gun ports let more in (SoC, "Holed")
export const halfFull = (st, t) => num(t) > 0 && st.fill >= num(t) / 2;
// the turns' worth of water in her: -10 on Boat Handling and a per cent of her speed each (DotR)
export const turnsIn = (st) => (st.fill > 0 ? Math.ceil(st.fill / st.rate) : 0);
export const AGROUND = 12;           // Damage as she strikes
export const PATCH_MINUTES = 20, BAIL_ROUNDS = 10;
export const patchCosts = (d10) => Math.max(0, num(d10) - 4);       // Wounds, when a patch gives (DotR)
// a ship's hands may bail again after ten Rounds of it -> the Rounds still to go
export const bailWait = (st) => (st.crewBail === null ? 0 : Math.max(0, BAIL_ROUNDS - (st.rounds - num(st.crewBail))));
// how many Rounds of a fight may be counted at once: up to the one that brings her warning, and then the one that sinks her alone
export function roundsUntil(st, t) {
  const rate = st.sunk ? 0 : shipsBy(st, true);
  return !rate ? Infinity : st.warned ? 1 : Math.max(1, Math.ceil((t - st.fill) / rate) - 1);
}
// she is burning, or was told she goes down next: a sea fight goes on a Round at a time
export const pressing = (st) => !st.sunk && (ablazeIn(st.fires) > 0 || (st.warned && shipsBy(st, true) > 0));
// Bailing: ten Rounds' work, then a Challenging (+0) Strength Test; each SL takes one off (SoC)
export const bailed = (fill, { ok, sl = 0 } = {}) => Math.max(0, num(fill) - (ok ? Math.max(0, num(sl)) : 0));

// ---------------------------------------------------------------- the pace on a map
// what she makes in a Round, in yards: 2 x Move, no Run (brief). {} when she goes nowhere
export function paceOf({ spec, how, state = stateOf(), hands = 1 } = {}) {
  const way = spec?.[how];
  if (!way || spec.deck || whyStill({ spec, how, state, hands, name: "" })) return {};
  return { walk: r1(2 * way.move * Math.max(0, 1 - turnsIn(state) / 100)) };
}
// "" when she can go, else why not. hands: at her oars
export function whyStill({ spec, how, state, hands = 1, name }) {
  if (state.sunk) return B.sunk(name);
  if (state.aground) return B.stuckFast(name);
  if (!how) return B.nobodyHas(name, waysOf(spec));
  if (how === "sail" && state.torn) return B.noSail(name);
  if (how === "oars" && state.oarless) return B.noOars(name);
  const need = spec[how]?.hands ?? 1;
  return how === "oars" && num(hands) < need ? B.fewHands(name, num(hands), need) : "";
}

// ---------------------------------------------------------------- the Boat Handling Test (DotR, "Boat Handling")
export const STEERLESS = -30;        // with her steering broken
// Sail for whoever has the tiller, Row for the best rower. Nobody with Sail steers by Agility (DotR's own stand-in for the day).
// man: the sheet's; load: overload's SL; lore: Lore (Riverways); helpers: trained rowers beside the best, up to their Strength
// Bonus (Core p. 155). wind counts under sail alone. -> {skill | characteristic, modifier, slBonus, why: [words]}
export function handling({ how = "oars", trained = true, man = 0, load = 0, lore = false, helpers = 0, cap = 0, wind = null, state = stateOf() } = {}) {
  const why = [], mods = [], sls = [], add = (to, n, what) => { if (n) { to.push(n); why.push(`${signed(n)}${to === sls ? " SL" : ""} ${what}`); } };
  const w = how === "sail" && wind ? windAt(wind.strength, wind.direction) : null, turns = turnsIn(state);
  add(mods, w?.handling ?? 0, "for the calm");
  add(mods, state.rudderless ? STEERLESS : how === "sail" && state.torn ? -20 : 0, state.rudderless ? "for her broken steering" : "with no sail");
  add(mods, -10 * turns, "for the water in her");
  add(mods, how === "oars" ? 10 * Math.max(0, Math.min(num(helpers), num(cap))) : 0, "for the other rowers");
  add(sls, num(man), "for how she handles");
  add(sls, num(load), "for her load");
  add(sls, lore ? 1 : 0, "for Lore (Riverways)");
  const sum = (x) => x.reduce((n, y) => n + y, 0), out = { modifier: sum(mods), slBonus: sum(sls), why };
  return how === "sail" && !trained ? { characteristic: "Agility", ...out } : { skill: SKILL[how], ...out };
}
// what a test's "why" does to a boat: "patching the Otter", "pulling the Otter off", "bailing out the Otter" -> {op, what} | null
const WORKS = { patch: /\bpatching\b\s*(?:up\s+)?(?:the\s+)?(.*)$/i, pull: /\b(?:pulling|hauling)\s+(?:the\s+)?(.+?)\s+(?:off|free|loose)\b/i, bail: /\bbailing\b\s*(?:out\s+)?(?:the\s+)?(.*)$/i };
export function workOn(why) {
  for (const [op, re] of Object.entries(WORKS)) { const what = String(why ?? "").match(re)?.[1].replace(/[.,;]+$/, "").trim(); if (what !== undefined) return { op, what }; }
  return null;
}
// of so many aboard, those who weigh: the crew her sheet counts already do not (SoC, "Encumbrance"). The load itself: vehicle-drive.js loadOf
export const weighing = (people, spec) => Math.max(0, num(people) - num(spec?.crew));
// Mending (DotR p. 30): a hull only on a slipway or in a dry dock, which the DM says on the line: "the Otter on the slipway" -> {what, dry}
export function dryWord(what) {
  const s = String(what ?? ""), bare = s.replace(/[\s,]+(?:(?:up\s+)?on\s+(?:a|the)\s+slip(?:way)?|in\s+(?:(?:a|the)\s+)?dry[\s-]*dock|hauled\s+out)$/i, "");
  return { what: bare.trim(), dry: bare !== s };
}

// ---------------------------------------------------------------- hazards and accidents (DotR, "Hazards", "Accidents")
// hits: Damage of each blow to her hull; ground, holed: the d100 for each; crit: the part that takes a Critical; sail: only a
// boat with a sail has it; oars: only one with oars
export const HAZARDS = {
  debris: { name: "debris", hits: [10, 10] },
  rocks: { name: "rocks", hits: [15], ground: 20, holed: 50 },
  shallows: { name: "shallows", hits: [5], ground: 40 },
  boom: { name: "the swinging boom", boom: true, sail: true },
  rigging: { name: "the rigging gives way", crit: "rigging", sail: true },
  oars: { name: "the oars break", crit: "oars", oars: true },
  tiller: { name: "the tiller breaks", crit: "steering", sail: true },
};
const CALLED = [["debris", /debris|log|driftwood|wreckage/], ["rocks", /rock|reef|boulder/], ["shallows", /shallow|sandbank|mud|aground/], ["boom", /boom/], ["rigging", /rigging|sail|mast/], ["oars", /\boars?\b/], ["tiller", /tiller|rudder|steering/]];
export const hazardOf = (word) => CALLED.find(([, re]) => re.test(lc(word)))?.[0] ?? null;
export const hazardsFor = (spec) => Object.keys(HAZARDS).filter((k) => (!HAZARDS[k].sail || spec?.sail) && (!HAZARDS[k].oars || spec?.oars));
export const happens = (d100, chance) => num(chance) > 0 && num(d100) <= chance;
// The boom: a Challenging (+0) Dodge, or a +5 hit and a Challenging (+0) Athletics Test, or overboard
export const BOOM = { dodge: { skill: "Dodge", difficulty: "challenging" }, keep: { skill: "Athletics", difficulty: "challenging" }, damage: 5 };
// Righting a boat that keels in a very strong side wind: a Test each turn, 5 harder for each failure, for as many as her TB
export const righting = (failed) => (num(failed) ? -5 * num(failed) : 0);

// ---------------------------------------------------------------- hits (SoC, "Damaging Boats")
const KIND = (spec) => (spec?.sail && spec?.oars ? "both" : spec?.sail ? "sailing" : "rowing");
// the part a d100 finds: "crew" | "oars" | "rigging" | "hull" | "fixtures" | "cargo"
export function partAt(d100, spec) {
  const n = num(d100, 50) || 100, k = KIND(spec);
  if (n <= 9) return "crew";
  if (n <= 20) return k === "rowing" ? "oars" : "rigging";
  if (n <= 40) return k === "both" ? "oars" : "hull";
  return n <= 65 ? "hull" : n <= 84 ? "fixtures" : "cargo";
}
// the DM's or a caller's word for a part
export function partOf(word) {
  const s = lc(word);
  return /crew|deck/.test(s) ? "crew" : /oar|rowlock/.test(s) ? "oars" : /rigg|sail|mast|yard/.test(s) ? "rigging" : /steer|rudder|tiller/.test(s) ? "steering" : /cargo|hold/.test(s) ? "cargo" : /fixture|deckhouse|cabin/.test(s) ? "fixtures" : "hull";
}
export const TABLES = { hull: "Critical Hits - Hull", rigging: "Critical Hits - Rigging", oars: "Critical Hits - Oars", fixtures: "Critical Hits - Fixtures", cargo: "Critical Hits - Cargo" };
// Does this row fit the vessel? What does not gives way to the next most serious (SoC). big: a deck and a hold
export function fits(name, spec) {
  const s = lc(name);
  if (spec && !spec.sail && /\b(?:sail|mast|yard|bowsprit|rigging|ropes|tiller|rudder|keel)\b/.test(s)) return false;
  return !(spec && /\b(?:cannon|magazine|capstan)\b|ship.s boat/.test(s)) && !(spec && !spec.deck && /\banchor\b|in the hold/.test(s));
}
// "Splinters (3)", "Holed 2" in a Critical's words -> the Rating | 0
export const ratingIn = (words, what) => num(new RegExp(`\\b${what}\\b[\\s({\\[]*(?:Rating\\s*)?(\\d+)`, "i").exec(String(words ?? "").replace(/<[^>]*>|&nbsp;/g, " "))?.[1]);
export const SPLINTER = 9;           // Damage of each splinter
// what a Critical leaves broken, by its name: the state it sets. Nothing here copies the book: the item's own words lie on her sheet
export function breaks(name, part) {
  const s = lc(name);
  if (/ruined rigging|ruined sail|splintered mast|mast shattered|yard snapped/.test(s)) return "torn";
  if (/shattered oars|smashed benches|ruined rowlocks/.test(s)) return "oarless";
  if (/damaged rudder|shattered rudder|dodgy tiller/.test(s)) return "rudderless";
  return part === "steering" ? "rudderless" : null;
}
// is a boat's hull past harm from this weapon? Small arms trouble a ship little: a hit counts at the crew alone (SoC)
export const smallArms = ({ group = "", blast = false, fire = false } = {}) => !blast && !fire && /bow|sling|blackpowder|throwing|entangling/i.test(group) && !/engineering|explosives/i.test(group);

// ---------------------------------------------------------------- fire (SoC, "Fire Intensity")
// fires: {part: Ablaze}. A d10 for each part that burns. -> {fires, what: "dies" | "steady" | "grows" | "spreads"}.
// die: the d10 the row asks; to: the part partAt gave for a fire that spreads
export function burnt(fires, part, d10, die = 0, to = null) {
  const now = num(fires[part]), put = (n) => { const next = { ...fires, [part]: n }; if (n <= 0) delete next[part]; return next; };
  if (num(d10) === 1) return { fires: put(now - num(die)), what: "dies" };
  if (num(d10) <= 4) return { fires: { ...fires }, what: "steady" };
  if (num(d10) >= 9 && to && to !== "crew" && !(num(fires[to]) > 0)) return { fires: { ...fires, [to]: num(die) }, what: "spreads" };
  return { fires: put(now + num(die)), what: "grows" };
}
export const ablazeIn = (fires) => Object.values(fires ?? {}).reduce((n, x) => n + Math.max(0, num(x)), 0);

// ---------------------------------------------------------------- the panel's buttons
// Beside vehicle-drive.js's own (Board, Get off, Load, Leave). v: {id, name, aboard: on her (a deck map's: at her tiller),
//   beside, deckhand: anywhere on her deck, ways, reins: "me" | "other" | null,
//   how: how she goes now, rowing: this one has an oar, oarsLeft, broken: {torn, oarless}, landing: dry ground beside her,
//   water: she ships some, aground, hauling: this one helps to pull her off, deck}
export function buttons(v) {
  const out = [], add = (op, label, title) => out.push({ op, id: v.id, label, title });
  const near = v.aboard || v.beside || v.deckhand;
  if (v.aboard) {
    if (!v.reins) for (const how of v.ways ?? []) {
      if (how === "sail" && !v.broken?.torn) add("btiller", "Take the tiller", `Steer ${v.name}: ${v.deck ? "the Boat Handling Tests are yours." : "drag her, or your own token, and everyone aboard goes with her."}`);
      if (how === "oars" && !v.broken?.oarless) add("boars", "Take the oars", `Row ${v.name}: drag her, or your own token, and everyone aboard goes with her.`);
    }
    if (v.reins === "me") add("letgo", v.how === "sail" ? "Leave the tiller" : "Ship the oars", `Let go of ${v.name}, so someone else aboard can take her.`);
    if (v.reins === "other" && v.how === "oars" && !v.rowing && num(v.oarsLeft) > 0) add("brow", "Take an oar", `Row ${v.name} too: a trained rower helps the best of you.`);
    if (v.rowing) add("brest", "Stop rowing", `Let go of your oar.`);
    if (v.landing === false && !v.deck) add("bjump", "Jump in the water", `Over the side of ${v.name}: there is no dry ground beside her.`);
  }
  if (near && v.water) add("bbail", "Bail", `Ten Rounds of bailing, then a Challenging (+0) Strength Test: each SL takes some of the water out of ${v.name}.`);
  if (near && v.aground) {
    add("bpull", "Pull her off", `Haul ${v.name} free: a Strength Test, as hard as she is laden. Whoever pressed Help pull makes it easier.`);
    if (!v.hauling) add("bhaul", "Help pull", `Put your back into it when somebody else pulls ${v.name} off.`);
  }
  return out;
}

// ---------------------------------------------------------------- the lines (to the DM's digest, unless they say otherwise)
const WORK = { sail: "tiller", oars: "oars" };
// under water (Core p. 181): a breath taken in time lasts a Round for each Toughness Bonus; caught unready there is none
const breath = (air) => (air > 0 ? `${pl(air, "Round")} on the breath they took, then 1 Wound each Round` : "caught unready, 1 Wound each Round");
// a turn to jump before she goes (Dustin's answer 6). onMap: they sit in her on a map, where their panel has the button
const lastWords = (onMap) => `Each player aboard is told to jump now or go down with her${onMap ? '; an NPC jumps by "> Do: dismount <NPC>"' : ": stop here and ask each what they do"}.`;
export const B = {
  crew: (v, names, driver) => `Aboard ${v}: ${list(names) || "nobody"}${driver ? ` (${driver} has her in hand)` : ""}.`,
  took: (who, v, how, trained) => `${who} took the ${WORK[how]} of ${v}${trained ? "" : how === "sail" ? " (no Sail: no Boat Handling Test but by Agility, one each Round she moves in a fight, once a Stage on a journey)" : " (no advances in Row: a Challenging (+0) Row Test each Round she moves in a fight, once a Stage on a journey)"}.`,
  has: (who, v) => `${who} has ${v} in hand.`,
  letGo: (who, v) => `${who} let go of ${v}.`,
  rows: (who, v, n) => `${who} took an oar of ${v} (${n} at the oars).`,
  rests: (who, v) => `${who} let go of their oar on ${v}.`,
  oarsFull: (v) => `every oar of ${v} is taken`,
  nobodyHas: (v, ways) => `Nobody has ${v} in hand: someone aboard presses ${ways.map((h) => (h === "sail" ? "Take the tiller" : "Take the oars")).join(" or ")} on their panel first.`,
  fewHands: (v, n, need) => `${v} does not move: she needs ${need} at her oars, and has ${n}.`,
  shortHanded: (v, n, need) => `${v} needs ${need} at her oars, and has ${n}: ask the players who rows, then give driver: "<who has her in hand>, <who else rows>".`,
  noSail: (v) => `${v} does not move: her sail and rigging are gone, and she only drifts.`,
  noOars: (v) => `${v} does not move: her oars are gone, and she only drifts.`,
  stuckFast: (v) => `${v} is aground: she goes nowhere until she is pulled off.`,
  sunk: (v) => `${v} has gone down.`,
  pace: (v, yards, current) => `${v}: ${r1(yards)} yards a Round${current ? ` (${r1(yards * (1 + CURRENT / 100))} with the river, ${r1(yards * (1 - CURRENT / 100))} against it)` : ""}`,
  nobodyRows: (v) => `nobody has ${v} in hand (cast her with crew, or "> Do: mount <NPC> on ${v}")`,
  staysPut: (v) => `The marker of ${v} stays at her tiller: her Boat Handling Tests move her, not a drag.`,
  overSide: (v) => `There is water there. Row ${v} to dry ground first, or press Jump in the water on your panel.`,
  noWater: (v) => `${v} has no way there: that is dry land.`,
  noWaterHere: (v) => `${v} finds no water here with room for her: cast her on a map with a river, or name open water as her place (at).`,
  unmarked: (map) => `No water is marked on "${map}", so nothing keeps her off the land there: mind it yourself.`,
  deckOnly: (v) => `${v} is a map of her own, not a token on another: open {place, map: "river-barge", boat: "${v}"}. Nothing placed.`,
  isDeck: (v, map) => `"${map}" is the deck of ${v}: the marker at the tiller is the boat herself. A blow, a shot or a ram at it lands on her sheet; whoever stands beside it may take the tiller.`,
  alongside: "as near as the water lets her come",
  isSeaDeck: (v, map) => `"${map}" stands for the deck of ${v}: tell it as hers. The marker is the ship herself, and what strikes it lands on her sheet. She is steered by sail {op: ...}, not from this map.`,
  seaTiller: (v) => `the tiller of ${v} is her voyage's, not this map's: sail {op: "shift", tiller: "<who>"}.`,
  notDeck: (v) => `${v} is not a boat with a map of her own (Typical Barge, Large Barge, Patrol Boat): cast {who: "${v}"} puts a small one on the water of an open map.`,
  noTiller: (map) => `"${map}" has no tiller marked, so the marker stands in the middle of the map: move it where she is steered from.`,
  rowed: (who, v, how, yards) => `${who} ${how === "sail" ? "sailed" : "rowed"} ${v} ${r1(yards)} yards: their Move for the Round (table rule).`,
  untrained: { sail: "no Sail", oars: "no Row" },
  testWhy: (v, why) => `handling ${v}${why ? ` (${why})` : ""}`,
  handled: (who, v) => `${who} has ${v} well in hand.`,
  handleFailed: (who, v, sl) => `${who} failed the Boat Handling Test (${sl} SL) on ${v}: what goes wrong is yours, or a hazard of the river: travel {hazard: "rocks", by: "${v}"}.`,
  best: (who, asked, v) => `${who} makes it for ${v}: ${asked} is not the one ${v.startsWith("the ") ? "steering" : "who has her in hand"}.`,
  paid: ({ pc, name, sheet, deck }) => `${pc}'s ${sheet} is theirs: "${name}" was made from the ${PACK_TITLE} sheet with the Death on the Reik Companion's numbers, owned by their player.${deck ? ` She is a map of her own: open {place, map: "river-barge", boat: "${name}"}.` : " She lies on the nearest water of a map that has some."}`,
  paidPlayer: (name, deck) => `${name} is yours. Rename her on her sheet if you like. ${deck ? "She has a deck to walk: at her tiller your panel shows Take the tiller." : "Beside her, your panel shows Board; aboard, Take the oars or Take the tiller."}`,
  mooredAt: (v, where) => `${v} is moored at ${where}: her player's Bring has her again.`,
  moored: (pc, v, place) => `${v} (${pc}'s) is moored ${place}: this map has no water. She comes along when her player presses Bring on one that has.`,
  mooredPlayer: (v, place) => `${v} is moored ${place}. Press Bring on a map with water to have her again.`,
  noWaterBring: (v) => `There is no water here for ${v}.`,
  // journeys
  hired: ({ river, mph, miles, hours }) => `By a hired barge (Move ${PUBLIC.move}, Core p. 262), her own crew at the tiller: no Test is the party's. ${mph} miles an hour${river ? ` ${river} the river` : " on still water"}${miles ? `, so ${miles} miles take ${hours} hours under way` : ""}. The fare: shop {op: "bill", to, fare: {by: "barge cabin", miles${miles ? `: ${miles}` : ""}}} (${FARE["barge cabin"]}d a mile), or "barge deck" (${FARE["barge deck"]}d).`,
  plan: ({ v, how, move, river, mph, miles, hours, aboard, hand, trained, load, state }) => `By ${v}, ${how === "sail" ? "under sail" : "at the oars"}: Move ${move}, ${mph} miles an hour ${river ? `${river} the river` : "on still water"} before the wind${miles ? `, so ${miles} miles are about ${hours} hours under way` : ""}. Aboard: ${list(aboard) || "nobody yet"}.${hand ? ` ${hand} has her in hand${trained ? "" : how === "sail" ? ": nobody there can sail, so an Agility Test at each day's start sets her speed" : ": no advances in Row"}.` : ' Nobody has her in hand: ask who does, then give driver: "<name>".'} Load ${load}.${state ? ` ${state}` : ""} Each Stage: travel {stage, of, by: "${v}", river: "${river ?? "down"}", hours: <under way>}.`,
  wind: (w, { first = true, was = null } = {}) => `The wind: ${windWords(w)}${first ? "" : was && was !== w.strength ? ` (it changed from ${was})` : ""}.`,
  noWind: "She is rowed: the wind table is for sails, so no wind is counted.",
  stageOwed: (who, v, what, wind) => `${who} handles ${v} this Stage and owes a ${what} Test: it is in their player's window. What she makes of ${wind} comes with it.`,
  stage: ({ v, mph, hours, bits }) => `${v} makes ${mph} miles an hour${hours ? `, ${r1(mph * hours)} miles in ${hours} hours under way` : ""}${bits.length ? ` (${bits.join(", ")})` : ""}.`,
  adrift: ({ v, mph, hours, river }) => `${v} only drifts${river === "down" ? `, ${mph} miles an hour${hours ? `, ${r1(mph * hours)} miles in ${hours} hours` : ""}` : ": up the river that is no way at all, so she ties up or loses ground"}.`,
  passed: (who, v) => `${who} brings ${v} safely through the Stage.`,
  failed: (who, v, sl, kinds) => `${who} failed the Test (${sl} SL): the river has something for ${v}. Pick what fits this stretch and code runs it: travel {hazard: ${kinds.map((k) => `"${k}"`).join(" | ")}, by: "${v}"}.`,
  struckSail: (v) => `The sails of ${v} are down in time, before the wind has her over.`,
  tornOff: (v) => `The wind tears the sail and rigging off ${v}: she drifts, and steers at -20, until she is rigged again.`,
  keels: (v, tb) => `${v} heels over and takes on water: she is righted by a Boat Handling Test, one a turn and 5 harder after each failure, or is past it after ${pl(tb, "turn")}.`,
  rightOwed: (who, v, n, of) => `${who} fights to right ${v}: turn ${n} of ${of}, a Test in their player's window.`,
  righted: (who, v) => `${who} brings ${v} upright again.`,
  pastRighting: (v, fight, onMap) => `${v} is past righting and goes down ${fight ? "at this Round's end" : "within the minute"}. ${lastWords(onMap)}`,
  notRighted: (who, v, sl) => `${who} cannot right ${v} (${sl} SL).`,
  daySlow: (who, share) => `Nobody aboard can sail: ${who}'s Agility Test sets the day, and it goes ${share === 0.5 ? "at half speed" : "a quarter slower"}.`,
  dayWell: (who) => `Nobody aboard can sail, but ${who}'s Agility Test has it right: no speed is lost today.`,
  // hazards
  hazard: (v, name) => `${v} and ${name}:`,
  hull: (v, n, lost, left, max) => `${v} takes ${n} Damage to her hull, ${pl(lost, "Wound")}: ${left} of ${max} left.`,
  groundRoll: (n, chance, yes) => `Aground on 01-${chance}: ${n}${yes ? "" : ", no"}.`,
  holedRoll: (n, chance, yes) => `Holed on 01-${chance}: ${n}${yes ? "" : ", no"}.`,
  aground: (v, enc) => `${v} is hard aground: a dead stop. Pulling her off is a Challenging (+0) Strength Test at -${enc} (what is in her, in Encumbrance; the book adds the boat's own, and prints none): anyone beside her or aboard has Pull her off, the others Help pull, your own people there help by themselves, and cargo put ashore makes it easier.`,
  notAground: (v) => `${v} is not aground.`,
  fillsAgain: (v) => `Her hole is still open, so ${v} fills now that she floats.`,
  pullWhy: (v) => `pulling ${v} off`,
  hauls: (who, v) => `${who} stands ready to help pull ${v} off.`,
  pulled: (who, v) => `${who} hauls ${v} free: she floats again.`,
  notPulled: (who, v, sl) => `${who} cannot shift ${v} (${sl} SL): she is still aground.`,
  pullOwed: (who, v, mod) => `${who} hauls at ${v}: a Challenging (+0) Strength Test at ${mod}, in their player's window.`,
  holed: (v, t, fight, { minutes, rounds }) => `${v} is holed and fills: ${fight ? `each Round adds to the clock "The boat is filling", and she goes down at ${t}` : `she goes down in ${pl(minutes, "minute")}, or in ${pl(rounds, "Round")} of a chase or a fight,`} unless someone patches her. Each turn of water is -10 to handle her. On a map everyone aboard has Bail; a patch: "> Test for <PC>: Trade (Boatbuilding), Difficult, patching ${v}" (Trade (Carpenter) 10 harder), 20 minutes.`,
  clock: (v) => `The boat is filling (${v})`,
  lastChance: (v, fill, t, fight, onMap) => `${v} is going down (${fill} of ${t}): ${fight ? "at this Round's end" : "within the minute"}. ${lastWords(onMap)}`,
  filling: (v, fill, t) => `${v} has shipped ${fill} of ${t}.`,
  halfFull: (v, fill, t) => `${v} is half full (${fill} of ${t}): tell them she is going down.`,
  bailWhy: (v) => `bailing ${v}`,
  bailOwed: (who, v) => `${who} bails ${v}: ten Rounds of it, then a Challenging (+0) Strength Test, in their player's window.`,
  bailTired: (who, inFight) => `${who} is bailing already: ${inFight ? "ten Rounds" : "a minute"} for each Test.`,
  baled: (who, v, fill, t, off) => `${who} bails ${off || "nothing"} out of ${v}: ${fill} of ${t} in her${fill ? "" : ", and she is dry"}.`,
  crewBails: (v, n, dice, off, fill, t) => `${pl(n, "hand")} of ${v} bail for ten Rounds: ${dice.filter((x) => x.ok).length} of ${n} Strength Tests passed, ${off} out of her: ${fill} of ${t} in her${fill ? "" : ", and she is dry"}.`,
  crewBailTired: (v, n) => `the hands of ${v} are bailing already: ${pl(n, "Round")} to go before the next Tests.`,
  ports: (v) => `Her gun ports were open to fire, so ${v} ships 1 more.`,
  dry: (v) => `${v} ships no water.`,
  patchFailed: (who, v) => `${who} spent 20 minutes on ${v} and stopped nothing.`,
  patched: (who, v, back, left, max) => `${who} patched ${v} in 20 minutes: she ships no more water, and has ${pl(back, "Wound")} back, ${left} of ${max}. What is in her still wants bailing. A patch is no repair: her Toughness is tested each Stage she travels on it.`,
  patchHolds: (v) => `The patch on ${v} holds this Stage.`,
  patchGives: (v, text) => `The patch on ${v} gives: ${text}`,
  tooLate: (who, v) => `${who} was still at it when ${v} filled.`,
  mendedPart: (who, v, what, hours) => `${who} mended the ${what} of ${v}${hours ? ` in ${pl(hours, "hour")}` : ""}: that is sound again. Wounds are a Test of their own.${hours ? ` Pass the time ("pass", ${pl(hours, "hour")}).` : ""}`,
  mended: (who, v, back, left, max, hours) => `${who} mended ${v} in ${pl(hours, "hour")}: ${pl(back, "Wound")} back, ${left} of ${max}. Pass the time ("pass", ${pl(hours, "hour")}).`,
  mendFailed: (who, v) => `${who} worked on ${v} and mended nothing: how long it took is yours to say.`,
  notDry: (who, v) => `${who} cannot mend the hull of ${v} in the water (Death on the Reik Companion): nothing changed. Patch her, or have her hauled out and end the line "mending ${v} on the slipway".`,
  noHole: (v) => `${v} has no hole to patch.`,
  // going down
  goesDown: (v, names) => `${v} goes down.${names.length ? ` In the water: ${list(names)}.` : ""} What was in her sinks or floats as you say.`,
  downPlayer: (v, onMap) => `${v} is going down: ${onMap ? '"Jump in the water" on your panel' : "say now that you jump"}, or go down with her.`,
  inWater: (who, swims, air) => (swims ? `${who} is in the water and owes a Swim Test.` : `${who} is in the water and cannot swim: ${breath(air)} until someone has them out (Core p. 181).`),
  inWaterPlayer: (swims) => (swims ? "You are in the water. Roll the Swim Test that opens (or its gold button)." : "You are in the water, and you cannot swim. Say what you do!"),
  swimWhy: "keeping your head above water",
  swims: (who) => `${who} keeps their head above water, and swims at half their Move.`,
  under: (who, sl, air) => `${who} goes under (${sl} SL): ${breath(air)}, nothing taken off, until they are up or someone has them; at 0 Wounds Unconscious, and dead in as many Rounds as their Toughness Bonus (Core p. 181).`,
  jumped: (who, v) => `${who} jumped off ${v} into the water.`,
  overboard: (who, v) => `${who} is swept off ${v}.`,
  drowning: (who, text) => `${who} is under water: ${text}`,
  out: (who) => `${who} is out of the water.`,
  // the boom
  boomOwed: (who) => `The boom swings at ${who}: a Challenging (+0) Dodge, in their player's window.`,
  boomMissed: (who) => `The boom swings, and ${who} ducks under it.`,
  boomHit: (who, text) => `The boom catches ${who}. ${text}`,
  boomKeepOwed: (who) => `${who} owes a Challenging (+0) Athletics Test, or goes over the side.`,
  boomKept: (who) => `${who} keeps the deck.`,
  boomNobody: "The boom swings over an empty deck.",
  // hits
  crit: (v, part, name) => `A Critical on ${v}, ${part}: ${name}. It is on her sheet with its own words.`,
  critNone: (v, part) => `A Critical on ${v}, ${part}: she has nothing there that breaks.`,
  critOff: (v, part, name, words) => `A Critical on ${v}, ${part}: ${name}. It could not be put on her sheet: ${words}`,
  splintersByHand: (v, n) => `Splinters (${n}): sail {op: "struck", boat: "${v}", n: ${n}, damage: ${SPLINTER}}.`,
  critByHand: (v, part) => `A Critical on ${v}: draw \`table {name: "${TABLES[part] ?? TABLES.hull}"}\` and put it on her sheet.`,
  torn: (v, other) => `Her sail and rigging are gone: ${v} ${other ? "has only her oars" : "only drifts"} until she is rigged again.`,   // other: she still has another way of going
  oarless: (v, other) => `Her oars are gone: ${v} ${other ? "has only her sail" : "only drifts"} until she has others.`,
  rudderless: (v) => `Her steering is broken: ${v} is handled at -30 until it is mended.`,
  splinters: (n, texts) => `Splinters (${n}): ${texts.join(" ") || "nobody is there to be struck."}`,
  crewHit: (who, text) => `It strikes ${who} instead. ${text}`,
  noCrew: (v) => `Nobody on ${v} stands in its way: it strikes the hull.`,
  smallArms: (what, v) => `${what} does the timbers of ${v} no harm (Sea of Claws, small arms).`,
  at: (part) => `At her ${part}.`,
  // fire
  ablaze: (v, n, part) => `${v} burns: ${n} Ablaze in the ${part}. Each Round's end she takes a Wound for each, and the fire may spread.`,
  burns: (v, n, left, max) => `The fire takes ${pl(n, "Wound")} from ${v}: ${left} of ${max} left.`,
  fire: { dies: (part, n) => `In the ${part} it dies down (${n} Ablaze).`, steady: (part, n) => `In the ${part} it burns on (${n} Ablaze).`, grows: (part, n) => `In the ${part} it blazes up (${n} Ablaze).`, spreads: (part, n, to) => `From the ${part} it spreads to the ${to} (${n} Ablaze there).` },
  lessFire: (v, n) => `The fire on ${v} is beaten down to ${n} Ablaze.`,
  noFire: (v) => `${v} does not burn.`,
  fireOut: (v) => `The fire on ${v} is out.`,
  cargoBurns: (n) => `It spoils ${n} Encumbrance of cargo.`,
};
