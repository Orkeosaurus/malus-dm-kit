// Malus Narrator: skycraft and flying, the pure half (mounts and skycraft #111, Build 3; brief
// project-files/briefs/mounts.md, "Skycraft"). No Foundry: sky.js passes everything in. Campaign-neutral: no scene, actor
// or player name here. Test: tools/test/sky-engine.test.mjs.
//   - which sheets are skycraft (the Dwarfs book's vehicle actors) and which owned sheet a craft is bought from
//   - who flies one (advances in Sail (Skycraft)), who may buy one (a Dwarf: "never willingly given or sold to an
//     outsider"), how many it carries (a gyrocopter its one pilot; the others by their own sheet's Carries)
//   - the tests by the book: take-off and landing Average (+20), a burst to 5x Move Challenging (+0), a temporary
//     repair Difficult (-10) Trade (Engineering)
//   - in the air: a token's elevation above 0 is off the ground; a flier (a craft, a creature with Flight, or someone
//     carried by one) is shot at one range step further and shoots at -20 (Core, Flight)
//   - coal: a gyrocopter's 8 hours, 4 once its steam gun has been fired more than once in the flight; a War Balloon's week
//   - falling (Core p. 166, #214): a flier that can no longer fly, a rider thrown up there, what a fall from here does
//   - the panel's buttons and the lines (where someone sits aboard: aboard-engine.js)
import { bandList } from "./ranges-engine.js";
import { speciesKey } from "./fallen-engine.js";
import { first } from "./aboard-engine.js";
export { first };

export const BUILD = "skycraft 2027-01-02 the mine train #214 B2, #111 B3 2026-12-19, #118 2026-12-20 (a vehicle shot at by its Size, a Gyrocopter's Steam Gun), #129 2026-12-23 c (its pilot for a blow at it, a new craft starts at its full Wounds), #131 2026-12-24 b (who is aboard: aboard.js), #148 2026-12-28 b (journeys by air: air.js), #214 2027-01-02 b (fliers: falls, one's own wings, walls, free ground to land on)";
export const FLAG = "malusSky";       // a craft's TOKEN: {pilot: token id | null, coal: {at, shots, said} | null};
                                      // a bought craft's ACTOR: {owner, pilot (actor id), space, made, sheet}
const lc = (s) => String(s ?? "").trim().toLowerCase();
const norm = (s) => lc(s).replace(/[’']/g, "'").replace(/\s+/g, " ");
const yd = (n) => `${n} yard${Number(n) === 1 ? "" : "s"}`;

// ---------------------------------------------------------------- the sheets (Dwarfs: "Skycraft", "Vehicle Rules")
export const PACK = "wfrp4e-dwarfs.actors";
export const PACK_TITLE = "Dwarfs: Forged in Legend";
const SKY_WORDS = /\b(gyrocopters?|gyrobombers?|balloons?|airships?)\b/i;
// a vehicle sheet is a skycraft when the system calls it an air vehicle, or by the Dwarfs book's names for them
export const isSkycraft = ({ type, vehicleType, name } = {}) => type === "vehicle" && (lc(vehicleType) === "air" || SKY_WORDS.test(String(name ?? "")));
// a name the DM may give for a sheet: "small airship" is the Dwarfs pack's "Airship (Small)"
export function sheetName(name) {
  const n = norm(name);
  const m = n.match(/^(small|medium|large)\s+airship$/) ?? n.match(/^airship,?\s*\(?(small|medium|large)\)?$/);
  return m ? `airship (${m[1]})` : n;
}
// index: [{pack, id, name, type}] (the Dwarfs actor pack's index) -> the craft's sheet, or null
export function craftSheet(name, index) {
  const n = sheetName(name);
  if (!n) return null;
  return (index ?? []).find((e) => e.pack === PACK && e.type === "vehicle" && norm(e.name) === n && isSkycraft({ type: e.type, vehicleType: e.vehicleType, name: e.name })) ?? null;
}
// The Dwarfs book's price table ("Skycraft"), for a sheet that carries no price of its own. GC.
const BOOK_GC = { "gyrocopter": 250, "gyrobomber": 350, "war balloon": 800, "airship (small)": 1000, "airship (medium)": 2000, "airship (large)": 5000 };
export const priceGC = (sheet) => (Number(sheet?.gc) > 0 ? Number(sheet.gc) : BOOK_GC[norm(sheet?.name)] ?? 0);
export const craftName = (pc, sheet) => `${first(pc)}'s ${sheet}`;
// The Flight trait (Core): a creature that flies
export const hasFlight = (traits = []) => traits.some((t) => /^\s*flight\b/i.test(String(t ?? "")));

// ---------------------------------------------------------------- who flies, who buys, how many it carries
export const SAIL = "Sail (Skycraft)";
const SAIL_RE = /^\s*sail\s*\(\s*skycraft\s*\)\s*$/i;
// skills: [{name, adv}] -> the advances in Sail (Skycraft)
export const sailAdvances = (skills = []) => skills.filter((s) => SAIL_RE.test(String(s?.name ?? ""))).reduce((n, s) => Math.max(n, Number(s.adv) || 0), 0);
export const mayPilot = (skills) => sailAdvances(skills) > 0;
// "Never willingly given or sold to an outsider" (Dwarfs): only a Dwarf buys one
export const isDwarf = (species) => speciesKey(species) === "dwarf";
// The book's seats: a gyrocopter is "an open frame ... with a seat for one pilot" (Dwarfs). The other craft's Crew is
// how many operate it, not how many it carries (Vehicle Rules: Carries is in Encumbrance, the system counts it on the
// sheet): no number from code. -> places | null
export function roomOf(name) {
  return /\bgyrocopters?\b/i.test(String(name ?? "")) ? 1 : null;
}
// places left on a craft: null when no number caps it
export const placesLeft = (name, aboard) => { const r = roomOf(name); return r == null ? null : Math.max(0, r - (Number(aboard) || 0)); };

// ---------------------------------------------------------------- the tests by the book
export const TESTS = {
  takeoff: { skill: SAIL, difficulty: "average", why: "take off" },       // Dwarfs, "Sail (Skycraft)": always Average (+20)
  land: { skill: SAIL, difficulty: "average", why: "land" },
  burst: { skill: SAIL, difficulty: "challenging", why: "a burst of speed" },   // Gyrocopter: 5x Move on a Challenging (+0) test
  repair: { skill: "Trade (Engineering)", difficulty: "difficult", why: "a temporary repair" },   // Vehicle Rules: 1d10 + SL Wounds
};
export const BURST_TIMES = 5;
// "all Gyrocopters can achieve incredible bursts of speed" (Dwarfs, "Gyrocopter and Variants")
const GYRO = /\bgyro(copter|bomber)s?\b/i;
export const mayBurst = (name) => GYRO.test(String(name ?? ""));

// ---------------------------------------------------------------- the height
// the pilot's typed height: "" -> the default; "20", "20 yd", "20 yards" -> 20. -> {yards} | {error}
export const DEFAULT_UP = 10;
export const MAX_UP = 1000;
export function heightOf(typed) {
  const s = lc(typed);
  if (!s) return { yards: DEFAULT_UP };
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(?:y|yd|yds|yard|yards)?(?:\s+up)?$/);
  const n = m ? Number(m[1]) : NaN;
  if (!(n > 0) || n > MAX_UP) return { error: `A height is a number of yards above the ground, 1 to ${MAX_UP} (nothing typed: ${DEFAULT_UP}).` };
  return { yards: Math.round(n) };
}
// off the ground: a token's elevation above 0 (stacking, reach and Engaged count it apart from those on the ground)
export const upOf = (elevation) => Number(elevation) > 0;
// flying, for the Flight trait's numbers: in the air and a craft, a creature with Flight, or carried by one
export const flyingOf = ({ elevation = 0, craft = false, flight = false, carried = false } = {}) => upOf(elevation) && (!!craft || !!flight || !!carried);

// ---------------------------------------------------------------- falling (Core pp. 166, 339; #214)
// Below this many yards up, a rider who leaves the saddle falls as on the ground (mount-engine.js fallYards: Up in Arms)
export const FALL_FROM = 5;
export const high = (elevation) => Number(elevation) >= FALL_FROM;
// "1d10 Damage, +3 a yard": what a fall of so many yards does, before the Toughness Bonus
export const fallDamage = (yards) => `1d10 + ${3 * Math.max(0, Math.round(Number(yards) || 0))} Damage`;
export const fallWarning = (yards) => (Number(yards) > 0 ? `From here a fall is ${fallDamage(yards)}.` : "");
// A flier's Conditions that bring it down at once; anything else that takes its Move is asked at its turn's start
export const DOWN = { dead: "it is dead", unconscious: "Unconscious", prone: "Prone" };
export const DOWN_STATUSES = Object.keys(DOWN);
// Can this flier, off the ground now, still fly? down: the DOWN_STATUSES it has; flight: it has the trait still; fly: its
// Flight rating this Turn (0: it has no Move); note: what stops its Move, in words (npc-rules.js allowance)
// -> null (it can) | why not, in words
export function grounded({ down = [], flight = true, fly = 0, note = "" } = {}) {
  for (const s of DOWN_STATUSES) if (down.includes(s)) return DOWN[s];
  if (!flight) return "its Flight is gone";
  return Number(fly) > 0 ? null : String(note || "no Move this Turn").split(/[:(]/)[0].trim();
}
// "falls <token>, <N> yards | all the way": how far it drops from that height -> {fell, left}
export function drop(elevation, { yards = null, all = false } = {}) {
  const from = Math.max(0, Number(elevation) || 0), n = all ? from : Math.min(from, Math.max(0, Number(yards) || 0));
  return { fell: Math.round(n * 10) / 10, left: Math.round((from - n) * 10) / 10 };
}

// the Rounds an effect has left, from its duration as Foundry reads it (v14 counts in units; before it, by type) -> a number | null
export function roundsLeft(d, source, { roundTime = 6 } = {}) {
  const left = Number(d?.remaining), by = String(d?.units ?? d?.type ?? "");
  if (!Number.isFinite(left)) return null;
  if (/^(rounds?|turns?)$/.test(by)) return Math.max(0, Math.ceil(left));
  const counted = Number(source?.rounds) > 0 || Number(source?.turns) > 0 || /^rounds?$/.test(String(source?.units ?? ""));
  return by === "seconds" && counted ? Math.max(0, Math.ceil(left / (Number(roundTime) || 6))) : null;
}

// ---------------------------------------------------------------- a shot (Core, Flight)
// Shots at a flier count one range band further; a flier's own ranged attacks are -20 while flying. bands: the weapon's
// system.range.bands (the system's own numbers); distance: yards, as the system measures it; engaged: the shooter is
// Engaged (only a penalty counts, as the system's dialog has it). -> {mods: [{n, label}], past: the step goes past Extreme}
const BAND_NAME = { pb: "Point Blank", short: "Short", normal: "Normal", long: "Long", extreme: "Extreme" };
export function flightShot({ bands, distance, engaged = false, target = false, shooter = false } = {}) {
  const out = { mods: [], past: false };
  if (target) {
    const list = (bandList(bands) ?? []).filter((b, i) => i === 0 || b.to > b.from);   // an empty band is never picked
    const d = Number(distance);
    const i = Number.isFinite(d) ? list.findIndex((b) => d >= b.from && d <= b.to) : -1;
    if (i >= 0) {
      const at = (b) => (engaged ? Math.min(0, b.modifier) : b.modifier);
      const next = list[i + 1];
      if (!next) out.past = true;
      else {
        const n = at(next) - at(list[i]);
        out.mods.push({ n, label: `Flying target: one range band further (${BAND_NAME[list[i].key]} to ${BAND_NAME[next.key]})`, from: list[i].key, to: next.key });
      }
    }
  }
  if (shooter) out.mods.push({ n: -20, label: "Shooting while flying (Flight)" });
  return out;
}

// ---------------------------------------------------------------- coal (Dwarfs: "Gyrocopter and Variants", "War Balloon")
// A gyrocopter's engine "is primed with enough coal to last eight hours, or four if repeated use is made of the steam
// cannon"; a powered War Balloon "carries coal for a week's travel". An airship's sheet gives none: no clock.
export const COAL_HOURS = 8;
export const COAL_GUN_HOURS = 4;
export const BALLOON_HOURS = 7 * 24;
export function coalOf(name) {
  const n = String(name ?? "");
  if (GYRO.test(n)) return { hours: COAL_HOURS, gun: COAL_GUN_HOURS };
  if (/\bballoons?\b/i.test(n)) return { hours: BALLOON_HOURS, gun: null };
  return null;
}
export const burnsCoal = (name) => !!coalOf(name);
const H = 3600;
// primed at take-off: {at: world seconds, shots: the steam gun's shots this flight, said: null | "hour" | "out", hours,
// gun: the hours once the gun is used more than once (null: no such rule)}
export const coalPrime = (now, name = "Gyrocopter") => ({ at: Number(now) || 0, shots: 0, said: null, ...(coalOf(name) ?? { hours: COAL_HOURS, gun: COAL_GUN_HOURS }) });
export const coalHours = (c) => (c?.gun != null && Number(c?.shots) > 1 ? Number(c.gun) : Number(c?.hours ?? COAL_HOURS));
export const coalEnd = (c) => Number(c?.at ?? 0) + coalHours(c) * H;
export const coalLeft = (c, now) => Math.max(0, coalEnd(c) - Number(now));
// what to tell now: "out" (once), "hour" (one hour left, once), or null
export function coalCheck(c, now) {
  if (!c) return null;
  const left = coalLeft(c, now);
  if (left <= 0) return c.said === "out" ? null : "out";
  if (left <= H && !c.said) return "hour";
  return null;
}
// a shot of the steam gun in the flight -> {coal, heavy: this shot made it "repeated use" (the 4 hours count now)}
export function coalShot(c) {
  if (!c) return { coal: null, heavy: false };
  const shots = (Number(c.shots) || 0) + 1;
  return { coal: { ...c, shots }, heavy: c.gun != null && shots === 2 };
}
export const isSteamGun = (name) => /\bsteam\s*(?:gun|cannon)\b/i.test(String(name ?? ""));   // the item is "Steam Gun"; the book also says "steam cannon"
// "3 h 10 min", "40 min"
export function dur(secs) {
  const m = Math.round(Math.max(0, Number(secs) || 0) / 60);
  if (m < 1) return "under a minute";
  const h = Math.floor(m / 60), r = m % 60;
  return h ? (r ? `${h} h ${r} min` : `${h} h`) : `${r} min`;
}

// ---------------------------------------------------------------- a shot at a vehicle: its Size (#118)
// Core p. 162, "Size" ("an important factor when shooting at a target"), by height or length: Tiny less than a foot
// -30, Little up to 2 feet -20, Small up to 4 -10, Average up to 7 +0, Large up to 12 +20, Enormous up to 20 +40,
// Monstrous 20 feet and more +60. The Dwarfs book's vehicle tables give each of its craft a Length in yards ("Attacks
// against vehicles usually gain a bonus due to the vehicle's Enormous or Monstrous Size", Vehicle Rules); the Enemy in
// Shadows Companion: "most vehicles are Large targets (+20)" (Attacks on Vehicles). WFRP4e 10.1.2 works
// a vehicle's Size out from its sheet's Length on a scale of its own (up to 10 Tiny, 21 to 35 Average, over 80
// Monstrous), so a Gyrocopter, 5 yards, counted Tiny (-30) (#111 Build 3's PC test).
export const SIZES = [
  { key: "tiny", name: "Tiny", feet: 1, mod: -30 }, { key: "ltl", name: "Little", feet: 2, mod: -20 },
  { key: "sml", name: "Small", feet: 4, mod: -10 }, { key: "avg", name: "Average", feet: 7, mod: 0 },
  { key: "lrg", name: "Large", feet: 12, mod: 20 }, { key: "enor", name: "Enormous", feet: 20, mod: 40 },
  { key: "mnst", name: "Monstrous", feet: Infinity, mod: 60 },
];
// yards long -> the size of that length (Core p. 162) | null
export function sizeByLength(yards) {
  const ft = Number(yards) * 3;
  if (!(ft > 0)) return null;
  return ft < 1 ? SIZES[0] : SIZES.slice(1).find((s) => ft <= s.feet);
}
// the Length (Yards) column of the Dwarfs book's Skycraft, Steamcraft and Watercraft tables, by the sheet's name
const BOOK_YD = [
  [/\bgyrocopters?\b/i, 5, "Gyrocopter"], [/\bgyrobombers?\b/i, 8, "Gyrobomber"], [/\bballoons?\b/i, 15, "War Balloon"],
  [/\bairship\W*\(?\s*large\b|\blarge\s+airship\b/i, 45, "Airship (Large)"], [/\bairship\W*\(?\s*medium\b|\bmedium\s+airship\b/i, 30, "Airship (Medium)"],
  [/\bairships?\b/i, 15, "Airship (Small)"],   // the smallest the book gives: any airship is Monstrous
  [/\bearth\s+borer\b/i, 8, "Earth Borer Cab"], [/\bmining\s+carriage\b/i, 10, "Mining Carriage"],
  [/\blongships?\b/i, 25, "Longship"], [/\bsteam\s+barges?\b/i, 30, "Steam Barge"], [/\bgunboats?\b/i, 25, "Gunboat"],
  [/\bmonitors?\b/i, 35, "Monitor"], [/\bironclads?\b/i, 50, "Ironclad"], [/\bdreadnoughts?\b/i, 70, "Dreadnought"],
  [/\bnautilus\b/i, 40, "Nautilus Submersible"],
];
// the book's craft a vehicle is: its names one at a time, in order (sky.js vehicleNames: its sheet's first), the first
// that names one wins, so a War Balloon named "Gyrocopter Hunter" on its token stays a balloon -> [re, yards, sheet] | null
export function bookCraft(names) {
  for (const n of [].concat(names ?? []).flatMap((x) => String(x ?? "").split(/\s+\/\s+/))) {
    const hit = BOOK_YD.find(([re]) => re.test(n));
    if (hit) return hit;
  }
  return null;
}
// ---------------------------------------------------------------- the mine train (#214 Build 2)
// A Mining Carriage by the Dwarfs book's Steamcraft table, which the pack's sheet does not carry: its numbers, and what each
// cart hooked on changes. Rails are the DM's story; a Critical takes it off them until the DM's line says it was lifted back.
export const RAILS = "malusRails";   // a carriage's TOKEN: {derailed: true, carts: N}
export const MINE_TRAIN = { t: 55, wounds: 60, move: 6, carries: 200, type: "land", cart: { carries: 100, move: -1 }, carts: 6 };
export const isMineTrain = (names) => bookCraft(names)?.[2] === "Mining Carriage";
// its numbers with n carts hooked on (never slower than Move 1) -> {t, wounds, move, carries, type, carts}
export function mineTrainSheet({ carts = 0 } = {}) {
  const n = Math.max(0, Math.min(MINE_TRAIN.carts, Math.trunc(Number(carts) || 0)));
  return { t: MINE_TRAIN.t, wounds: MINE_TRAIN.wounds, move: Math.max(1, MINE_TRAIN.move + n * MINE_TRAIN.cart.move), carries: MINE_TRAIN.carries + n * MINE_TRAIN.cart.carries, type: MINE_TRAIN.type, carts: n };
}
export const RAIL_WORDS = {
  derailed: (name) => `${name} is off its rails (derailed): it does not move until it is lifted back, which is yours to tell; then "> Do: rails ${name}".`,
  refused: (name) => `${name} is derailed: it goes nowhere until it is lifted back on its rails ("> Do: rails ${name}" says it was; how is yours to tell).`,
  back: (name) => `ok: ${name} is back on its rails and may move again`,
  onRails: (name) => `ok: ${name} stands on its rails already: nothing changed`,
  notOne: (name) => `failed: ${name} is no Mining Carriage (the Dwarfs book's): only that runs on rails`,
  carts: (name, x) => `${name} pulls ${x.carts} ${x.carts === 1 ? "cart" : "carts"}: Carries ${x.carries}, Move ${x.move}.`,
  status: (names) => `${names.join(", ")} ${names.length === 1 ? "is" : "are"} derailed, off the rails until "> Do: rails <carriage>"`,
};

// a vehicle shot at, by its names (a list, or joined by " / ") -> {key, name, mod, yards, sheet, why}
export function vehicleSize(name) {
  const hit = bookCraft(name);
  if (hit) {
    const s = sizeByLength(hit[1]);
    return { ...s, yards: hit[1], sheet: hit[2], why: `${hit[2]}, ${yd(hit[1])} long (Dwarfs), Core p. 162` };
  }
  return { ...SIZES.find((x) => x.key === "lrg"), yards: null, sheet: null, why: "most vehicles are Large targets (Enemy in Shadows Companion)" };
}
// ---------------------------------------------------------------- which craft take which rule on a journey (#148)
// By the sheet's motive power and the book's name (Dwarfs, "Skycraft"; Dustin 2026-12-27: the medium airship's numbers serve
// the small and the large one; a War Balloon keeps its own). names: as bookCraft; motive: the sheet's words; move: the
// sheet's Move. -> null (no skycraft of the book) | {kind: "airship" | "balloon" | "gyro", sheet, wind: the wind table is
// hers, fins: her Move on vanes and fins | null, steam: her Move under her engine, coal: "weight" (the Coal item on her
// sheet) | "clock" (hours from when she takes it on), clock: those hours | null, parts: she takes Criticals part by part}
const BOOK_MOVE = { "Gyrocopter": 20, "Gyrobomber": 15, "War Balloon": 4, "Airship (Small)": 6, "Airship (Medium)": 6, "Airship (Large)": 6 };
export function journeyOf({ names, motive = "", move = 0 } = {}) {
  const sheet = bookCraft(names)?.[2];
  if (!(sheet in BOOK_MOVE)) return null;
  const steam = Number(move) > 0 ? Number(move) : BOOK_MOVE[sheet], said = String(motive ?? "").trim();
  if (GYRO.test(sheet)) return { kind: "gyro", sheet, wind: false, fins: null, steam, coal: "clock", clock: COAL_HOURS, parts: false };
  const wind = said ? /\bwind\b/i.test(said) : true;   // the book's War Balloon and airships: "Steam Engine, Wind"
  if (/balloon/i.test(sheet)) return { kind: "balloon", sheet, wind, fins: null, steam, coal: "clock", clock: BALLOON_HOURS, parts: false };
  return { kind: "airship", sheet, wind, fins: 2, steam, coal: "weight", clock: null, parts: true };
}
const an = (w) => (/^[aeiou]/i.test(String(w)) ? "an" : "a");
// a shot at a vehicle: the size the books give it -> {...vehicleSize, label}
export function vehicleShot({ name } = {}) {
  const s = vehicleSize(name);
  return { ...s, label: `Shooting at ${an(s.name)} ${s.name} target: ${s.why}` };
}

// ---------------------------------------------------------------- a craft's own weapon (#118)
// Dwarfs, "Gyrocopter and Variants": "Most are equipped with a Steam Gun" (the pilot "also operates the steam cannon");
// Gyrobombers carry "a lighter Clattergun in place of the Gyrocopter's main weapon". The Dwarfs pack's vehicle sheets carry
// neither (#111 Build 3's PC test). Aerial Bombs and Grudgebuster racks: the book gives no number, so none by code; the
// other craft are "rarely heavily armed" or armed as their makers whim.
export const ITEMS_PACK = "wfrp4e-dwarfs.items";
export function armsOf(name) {
  const sheet = bookCraft(name)?.[2];
  return sheet === "Gyrobomber" ? ["Clattergun"] : sheet === "Gyrocopter" ? ["Steam Gun"] : [];
}
// what code adds to a craft's sheet: none when it carries a weapon of its own (have: its weapons' names; a variant's
// Brimstone Gun, the DM's choice), else the book's
export const armsMissing = (name, have = []) => ((have ?? []).some((h) => norm(h)) ? [] : armsOf(name));

// ---------------------------------------------------------------- the panel's buttons
// crafts: [{id (the craft's token), name, up (its elevation), aboard (this PC is on it), pilot (this PC pilots it),
// sail (this PC's advances in Sail (Skycraft)), beside (this PC's token touches it), places (left; null: no cap),
// riding (this PC is on a mount), burst (a gyrocopter or variant: mayBurst)}]; mount: the mount this PC rides when it has Flight {id, name, up};
// self: the PC's own token {id, name, up} when its own sheet has Flight and it rides and is aboard nothing (#214)
export function skyButtons({ crafts = [], mount = null, self = null } = {}) {
  const out = [];
  for (const c of crafts) {
    const up = upOf(c.up);
    if (c.aboard) {
      if (c.pilot && c.sail > 0) {
        if (up) {
          out.push({ op: "land", id: c.id, label: `Land ${c.name}`, title: `An Average (+20) Sail (Skycraft) Test to bring ${c.name} down (Dwarfs). In a fight it uses the craft's Move.` });
          out.push({ op: "height", id: c.id, label: "Height", input: true, title: `Climb or come down to the height you type, in yards (now ${yd(c.up)}).` });
          if (c.burst) out.push({ op: "burst", id: c.id, label: "Burst", title: `Push ${c.name} to ${BURST_TIMES} times its Move this turn: a Challenging (+0) Sail (Skycraft) Test (Dwarfs).` });
        } else out.push({ op: "takeoff", id: c.id, label: `Take off`, input: true, title: `An Average (+20) Sail (Skycraft) Test to lift ${c.name} to the height you type in yards (nothing typed: ${DEFAULT_UP}). In a fight it uses the craft's Move.` });
      }
      if (!up) out.push({ op: "alight", id: c.id, label: `Get off ${c.name}`, title: `Step off ${c.name} onto a free square beside it. In a fight it uses your Move.` });
      continue;
    }
    if (c.beside && !up && !c.riding && c.places !== 0) out.push({ op: "board", id: c.id, label: `Board ${c.name}`, title: `Climb aboard ${c.name}. In a fight it uses your Move.` });
  }
  if (mount) {
    if (upOf(mount.up)) {
      out.push({ op: "flydown", id: mount.id, label: `Land ${mount.name}`, title: `${mount.name} comes down to the ground, you on it.` });
      out.push({ op: "flyheight", id: mount.id, label: "Height", input: true, title: `${mount.name} climbs or comes down to the height you type, in yards (now ${yd(mount.up)}).` });
    } else out.push({ op: "flyup", id: mount.id, label: `Fly ${mount.name}`, input: true, title: `${mount.name} takes to the air with you on it, to the height you type in yards (nothing typed: ${DEFAULT_UP}).` });
  }
  if (self) {
    const who = first(self.name);
    if (upOf(self.up)) {
      out.push({ op: "flydown", id: self.id, label: "Land", title: `${who} comes down to the ground.` });
      out.push({ op: "flyheight", id: self.id, label: "Height", input: true, title: `${who} climbs or comes down to the height you type, in yards (now ${yd(self.up)}).` });
    } else out.push({ op: "flyup", id: self.id, label: "Fly", input: true, title: `${who} takes to the air by their own Flight, to the height you type in yards (nothing typed: ${DEFAULT_UP}).` });
  }
  return out;
}

// ---------------------------------------------------------------- the lines
const OUTCOMES = "a delay, damage to the craft or to the people aboard, or damage to the landing place";
export const S = {
  notDwarf: (pc, craft) => `Refused: ${craft} is a Dwarf skycraft, and the Dwarfs book says one is never willingly given or sold to an outsider. ${first(pc)} is no Dwarf.`,
  noSheet: (name) => `No skycraft sheet called "${name}" in the Dwarfs pack (the sheets: Gyrocopter, Gyrobomber, War Balloon, Airship (Small), Airship (Medium), Airship (Large)).`,
  billed: (pc, craft, price, user) => `${first(pc)}'s pay card for a ${craft} (${price}, the Dwarfs sheet's price; Exotic, so never in a market's stock: where it can be had is the story's) whispered to ${user}. ` +
    "When they press Pay the craft is made, theirs, with them as its pilot, and your digest says so. Never take the coin yourself.",
  paid: ({ pc, craft, sheet, placed }) => `${first(pc)}'s ${sheet} is theirs: "${craft}" was made from the Dwarfs sheet, owned by their player, ${first(pc)} its pilot. ` +
    (placed ? `It stands beside ${first(pc)}.` : `It is on no map yet: put it where it waits with Scene Maker cast {who: "${craft}", at: "<place>"}.`),
  noSail: (pc, craft) => `${first(pc)} has no advances in Sail (Skycraft): only a character with them flies ${craft} (Dwarfs, "Sail (Skycraft)").`,
  takeoffOwed: (pc, craft) => `${first(pc)} owes an Average (+20) Sail (Skycraft) Test to take off in ${craft}.`,
  takeoff: ({ pilot, craft, yards, coal, fight }) => `${pilot} took off in ${craft}: ${yd(yards)} up${coal ? `, coal for ${coal % 24 === 0 && coal >= 48 ? `${coal / 24} days` : `${coal} hours`} from now` : ""}${fight ? " (in a fight: that was the craft's Move)" : ""}.`,
  takeoffFail: (pilot, craft) => `${pilot} failed the take-off Test for ${craft}: it stays on the ground. The Dwarfs book leaves the failure to you: ${OUTCOMES}. ` +
    `If your ruling has it rise after all: "> Move: ${craft} to here, N yards up, no test".`,
  landOwed: (pc, craft) => `${first(pc)} owes an Average (+20) Sail (Skycraft) Test to land ${craft}.`,
  landed: ({ pilot, craft, fight }) => `${pilot} landed ${craft}${fight ? " (in a fight: that was the craft's Move)" : ""}.`,
  landFail: (pilot, craft) => `${pilot} failed the landing Test for ${craft}: it is still in the air. The Dwarfs book leaves the failure to you: ${OUTCOMES}. ` +
    `If your ruling brings it down: "> Move: ${craft} to here, land, no test".`,
  height: (craft, yards) => `${craft} is ${yd(yards)} up now.`,
  burstOwed: (pc, craft) => `${first(pc)} owes a Challenging (+0) Sail (Skycraft) Test for a burst of speed in ${craft}.`,
  burst: (pilot, craft, move) => `${pilot} pushed ${craft} to a burst of speed: this turn it moves up to ${BURST_TIMES} times its Move${Number(move) > 0 ? ` (Move ${move}, so ${BURST_TIMES * Number(move)})` : ""} (Dwarfs).`,
  burstFail: (pilot, craft) => `${pilot} failed the burst Test for ${craft}: the Dwarfs book gives you the choice, reduced speed or lost height.`,
  coalHour: (craft) => `${craft} has about an hour of coal left: it must come down when it is out.`,
  coalOut: (craft) => `${craft} is out of coal: it must come down now; how it comes down is the DM's to tell.`,
  coalGun: (craft, left) => `${craft}'s steam gun has fired more than once this flight: its coal lasts 4 hours from take-off, not 8 (Dwarfs)${left ? `: ${left} left` : ""}.`,
  critical: (craft, yards) => `A Critical on ${craft} while it flies ${yd(yards)} up: the Dwarfs book says it drops suddenly, and leaves how far to you. ` +
    `Set where it ends: "> Move: ${craft} to here, N yards up, no test" or "> Move: ${craft} to here, land, no test".`,
  boarded: (who, craft, pilot) => `${who} boarded ${craft}${pilot ? ` and took its controls` : ""}.`,
  alighted: (who, craft) => `${who} got off ${craft}.`,
  full: (craft) => `${craft} has a seat for one pilot (Dwarfs), and it is taken: there is no room aboard.`,
  inAir: (craft) => `${craft} is in the air: it must land before anyone gets on or off.`,
  carried: (craft, names) => `${craft} carries ${names.join(", ")}.`,
  crew: (craft, names, pilot) => (names.length ? `Aboard ${craft}: ${names.join(", ")}${pilot ? ` (${pilot} its pilot)` : ""}.` : `Nobody aboard ${craft}.`) +
    (pilot ? "" : ` Nobody aboard has advances in Sail (Skycraft): ${craft} cannot take off.`),
  past: "Flying target: one range band further is past Extreme: the shot cannot reach.",
  flew: (mount, yards, alone = false) => `${mount} is ${yd(yards)} up${alone ? "" : ", its rider with it"}.`,
  flewDown: (mount, alone = false) => `${mount} landed${alone ? "" : ", its rider with it"}.`,
  // falling (#214)
  cannotFlyNow: (who, why) => `${who} cannot take to the air now (${why}).`,
  fallsNow: (who, why) => `${who} cannot fly now (${why}): how far it falls is the DM's to say.`,
  mustFall: (who, why) => `${who} is in the air and cannot fly (${why}): how far it falls is your "> Do: falls ${who}, <N> yards" or "..., all the way"`,
  ruleZeroFly: (pc) => `${first(pc)} goes up and comes down by their player's own hand (Fly, Height and Land on their panel), never by a line of yours (Rule Zero)`,
  canFly: (who) => `${who} can still fly: this line is for a flier that cannot (dead, Unconscious, Prone, its Flight gone, no Move at its Turn). One of yours comes down with "> Move: ${who} to here, land"`,
  grounded: ({ who, yards, why, rider = null }) => `${who} is ${yd(yards)} up${rider ? ` with ${rider} on its back` : ""} and cannot fly: ${why}. How far it falls is yours (Core p. 339): ` +
    `"> Do: falls ${who}, <N> yards" or "> Do: falls ${who}, all the way" (${fallDamage(yards)}). Until you write it nothing has moved: tell no fall before the line.`,
  onGround: (who) => `${who} is on the ground: nothing to fall from.`,
  craftFalls: (craft) => `${craft} is a craft, not a flier: "> Move: ${craft} to here, N yards up, no test" sets where a drop ends, and "> Do: crash ${craft}" a wreck.`,
  aboardFalls: (who, craft) => `${who} is aboard ${craft}: it is the craft that drops ("> Move: ${craft} to here, N yards up, no test").`,
  fellPart: ({ who, fell, left, rider = null }) => `${who} fell ${yd(fell)}${rider ? `, ${rider} with it` : ""}: ${yd(left)} up now. No harm yet: only the ground hurts, and then for the whole fall.`,
  fellDown: ({ who, fell, all = fell, rider = null, on = [] }) => `${who} fell ${yd(fell)} to the ground${all > fell ? ` (${yd(all)} in all)` : ""}${rider ? `, ${rider} with it and out of the saddle` : ""}${on.length ? `, on the spot where ${on.join(" and ")} ${on.length === 1 ? "stands" : "stand"} (what that does to them is yours)` : ""}.`,
  fallPC: ({ who, full, yards }) => `${who} falls ${yd(yards)} to the ground. Their player chooses, never you: the fall ("> Damage: ${full}, fall of ${yd(yards)}": ${fallDamage(yards)}), or a Fate point ("> Do: fate ${full}, missed"). Nothing is on their sheet until then.`,
  fallPlayer: (who, yards) => `${who} is falling ${yd(yards)} (${fallDamage(yards)}, less their Toughness Bonus). Take the fall, or spend a Fate point and it misses: tell the DM which.`,
  deadPC: (who, yards) => `${who}'s body falls ${yd(yards)} to the ground.`,
  thrownHigh: ({ rider, mount, why, yards, dragged = false, stays = true }) => `${rider} falls from ${mount} (${why}), ${yd(yards)} up.${stays ? ` ${mount} is still in the air, riderless.` : ""}${dragged ? " An Astounding Failure: Being Dragged (Enemy in Shadows Companion) is yours to rule up here." : ""}`,
  endsSoon: (who, yards) => `${who}'s Flight ends within a Round, and ${who} is ${yd(yards)} up. Land before it does: ${fallWarning(yards)}`,
  armed: (craft, names) => `${craft} carries its ${names.join(" and ")} (Dwarfs), on the craft's sheet: whoever is aboard fires it from there, with Ranged (Engineering).`,
  ruleZero: (pc, craft) => `${first(pc)} pilots ${craft}: only their player flies it (Rule Zero).`,
};
