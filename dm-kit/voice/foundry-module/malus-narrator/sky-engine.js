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
//   - where someone sits aboard, the panel's buttons and the lines
import { bandList } from "./ranges-engine.js";
import { speciesKey } from "./fallen-engine.js";

export const BUILD = "skycraft #111 B3 2026-12-19";
export const FLAG = "malusSky";       // a craft's TOKEN: {pilot: token id | null, coal: {at, shots, said} | null};
                                      // a bought craft's ACTOR: {owner, pilot (actor id), space, made, sheet}
export const ABOARD = "malusAboard";  // a person's TOKEN aboard a craft: {craft: the craft's token id, dx, dy}
const lc = (s) => String(s ?? "").trim().toLowerCase();
const norm = (s) => lc(s).replace(/[’']/g, "'").replace(/\s+/g, " ");
export const first = (s) => String(s ?? "").replace(/\s*\(tutorial\)\s*$/i, "").trim().split(/\s+/)[0] || "Someone";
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

// ---------------------------------------------------------------- where someone sits aboard
// craft: its box {x, y, w, h} in pixels; size: the person's {w, h}; S: a square; taken: the boxes of those aboard.
// The first square of the craft nobody aboard stands on, row by row; when every square is taken, a quarter square in
// from the corner for each one more (people aboard one craft may share). -> top-left {x, y}
const overlap = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
export function seatOn({ craft, size, S = 100, taken = [] } = {}) {
  const w = Math.min(Number(size?.w) || S, craft.w), h = Math.min(Number(size?.h) || S, craft.h);
  for (let y = craft.y; y + h <= craft.y + craft.h + 0.5; y += S) {
    for (let x = craft.x; x + w <= craft.x + craft.w + 0.5; x += S) {
      const box = { x, y, w, h };
      if (!taken.some((t) => overlap(box, t))) return { x, y };
    }
  }
  const k = (taken.length % 4) * (S / 4);
  return { x: craft.x + k, y: craft.y + k };
}
// where a person aboard stands as the craft moves: its offset from the craft's corner, kept
export const carriedTo = (craft, f) => ({ x: Number(craft.x) + (Number(f?.dx) || 0), y: Number(craft.y) + (Number(f?.dy) || 0) });

// ---------------------------------------------------------------- the panel's buttons
// crafts: [{id (the craft's token), name, up (its elevation), aboard (this PC is on it), pilot (this PC pilots it),
// sail (this PC's advances in Sail (Skycraft)), beside (this PC's token touches it), places (left; null: no cap),
// riding (this PC is on a mount), burst (a gyrocopter or variant: mayBurst)}]; mount: the mount this PC rides when it has Flight {id, name, up}
export function skyButtons({ crafts = [], mount = null } = {}) {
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
  flew: (mount, yards) => `${mount} is ${yd(yards)} up, its rider with it.`,
  flewDown: (mount) => `${mount} landed, its rider with it.`,
  ruleZero: (pc, craft) => `${first(pc)} pilots ${craft}: only their player flies it (Rule Zero).`,
};
