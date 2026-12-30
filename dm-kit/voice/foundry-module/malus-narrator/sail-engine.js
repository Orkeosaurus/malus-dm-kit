// Malus Narrator: small boats at sea, the pure half (sailing #132, Build 1; brief project-files/briefs/sailing.md).
// No Foundry: sail.js passes everything in. Campaign-neutral: no scene or actor here, and the only places are the great
// ports of the book's own table of distances.
// Test: tools/test/sail-engine.test.mjs. The rules are the Sea of Claws' "Seafaring" journal, its page named at each part:
//   - speed: miles by Move, the shift, the SL of the Boat Handling Test, pushing it, tired hands (Making Progress)
//   - the weather in four parts, the wind by heading, tacking, battening down (Weather)
//   - bearings: where the boat is and where its navigator believes it is (Navigation)
//   - strain past Move +4, fouling, too much cargo (Manoeuvres; Boats and Boatbuilding)
//   - what lies in the way: a lookout's three chances, rocks, shallows, ice, flotsam, straits, whirlpools (Collisions;
//     Environmental Hazards), a collision's sums, a chase (Chasing and Racing)
//   - the voyage's record (what the DM and the players read of it: sail-lines.js)
// Rivers go by the Death on the Reik Companion (boat-engine.js); the sea starts at the river's mouth.

export const BUILD = "sailing #132 B3 2026-12-27 a, a deck for each ship, boats on a map, a sea fight's Rounds, boarding";
const lc = (s) => String(s ?? "").trim().toLowerCase();
const num = (n, d = 0) => (Number.isFinite(Number(n)) ? Number(n) : d);
const half = (n) => Math.round(n * 2) / 2;

// ---------------------------------------------------------------- speed ("Making Progress")
// Miles by Move 0 to 10: in a sailor's shift of eight hours, a rower's of two, and in an hour
const MILES = {
  8: [0, 6.5, 12, 18.5, 24, 30.5, 36, 42.5, 48, 54.5, 60],
  2: [0, 1.5, 3, 5, 6, 8, 9, 11, 12, 14, 15],
  1: [0, 1, 1.5, 2.5, 3, 4, 4.5, 5.5, 6, 7, 7.5],
};
// past the table's Move 10 it goes on at the same rate; between two rows, to the nearest half mile
export function milesFor(m, hours = 8) {
  const v = Math.max(0, num(m)), h = num(hours);
  if (!(h > 0)) return 0;
  const row = MILES[h];
  if (!row) return half(milesFor(v, 8) * h / 8);
  if (v >= 10) return half((row[10] / 10) * v);
  const i = Math.floor(v);
  return half(row[i] + (row[i + 1] - row[i]) * (v - i));
}
export const yardsFor = (m) => 2 * Math.max(0, num(m));   // a Round

// How a boat goes: under sail, at the oars, or by an engine, a hauling beast, a treadmill or magic ("Small Boats on the
// Ocean"). A Dwarf ship is steered by Sail whatever drives it (Dwarfs: Forged in Legend, "Vehicle Rules").
export const HOW = ["sail", "oars", "engine", "beast", "treadmill", "magic"];
const HOW_WORDS = { sail: "sail", sails: "sail", sailing: "sail", oars: "oars", oar: "oars", row: "oars", rowing: "oars", rowed: "oars",
  engine: "engine", steam: "engine", beast: "beast", treadmill: "treadmill", magic: "magic" };
export const howOf = (word) => HOW_WORDS[lc(word)] ?? null;
const SKILL = { sail: "Sail", oars: "Row", engine: "Trade (Engineer)", beast: "Animal Training", treadmill: "Leadership", magic: "Language (Magick)" };
export const handlingSkill = (how, { dwarf = false } = {}) => (dwarf && how === "engine" ? "Sail" : SKILL[how] ?? "Sail");
// Lore (Oceans) adds its first digit to a Boat Handling Test on the ocean
export const oceanBonus = (lore) => Math.max(0, Math.floor(num(lore) / 10));

// "Progress": what the SL of the Boat Handling Test does to her Move
export function progressOf(sl) {
  const n = num(sl);
  if (n >= 4) return { add: 2, words: "top speed" };
  if (n >= 1) return { add: 1, words: "good speed" };
  if (n >= -2) return { add: 0, words: "her usual speed" };
  if (n >= -4) return { add: -1, words: "slowly" };
  return { half: true, add: 0, words: "hardly at all" };
}
// The wind's share is put on her Move before anything else (Weather, "Winds"), then a push, then the Test
export function speedFor({ m, sl = 0, pct = 0, push = 0 } = {}) {
  const base = num(m) * (1 + num(pct) / 100) + num(push);
  const p = progressOf(sl);
  return Math.max(0, p.half ? base / 2 : base + p.add);
}

// "Shifts": sailors work eight hours before they tire, rowers two
export const shiftHours = (how) => (how === "oars" ? 2 : 8);
// "Pushing It": a Sail or Row Test, not a Boat Handling Test (no Lore (Oceans)); a point of Move more, two at the oars
const PUSH = { sail: { 1: "vhard" }, oars: { 1: "hard", 2: "vhard" } };
export const pushTest = (how, by = 1) => PUSH[how]?.[num(by)] ?? null;
// "Exhaustion": each hand's Endurance Test at the shift's end, or Fatigued
export const enduranceFor = (pushed) => (pushed ? "difficult" : "average");

// ---------------------------------------------------------------- the weather ("Weather")
// The book's table by its d10 (1 to 14 with the season's +2 or +4), in four parts
const RAIN = ["none", "none", "none", "none", "none", "none", "light", "light", "light", "heavy", "very heavy", "very heavy", "heavy", "none"];
const HEAT = ["sweltering", "hot", "mild", "mild", "mild", "mild", "mild", "mild", "chilly", "chilly", "chilly", "chilly", "bitter", "bitter"];
const SIGHT = ["clear", "clear", "clear", "clear", "misty", "misty", "misty", "misty", "foggy", "thick", "misty", "misty", "misty", "clear"];
const WIND = ["doldrums", "light", "fresh", "fresh", "near", "near", "strong", "strong", "storm", "near", "fresh", "fresh", "light", "doldrums"];
export const SEASON_ADD = { summer: 0, spring: 2, autumn: 2, fall: 2, winter: 4 };
// the calendar's own word for it ("Winter", "Late Winter") -> what the season adds
const seasonAdd = (season) => SEASON_ADD[Object.keys(SEASON_ADD).find((k) => lc(season).includes(k))] ?? 0;
const row14 = (n) => Math.min(14, Math.max(1, Math.trunc(num(n, 1)))) - 1;
// dice: {rain, heat, sight, wind}, a d10 each. A warm sea takes 2 off heat and sight.
export function weatherOf(dice = {}, { season = "summer", warm = false } = {}) {
  const add = seasonAdd(season), w = warm ? -2 : 0;
  return { rain: RAIN[row14(num(dice.rain, 1) + add)], heat: HEAT[row14(num(dice.heat, 1) + add + w)],
    sight: SIGHT[row14(num(dice.sight, 1) + add + w)], wind: WIND[row14(num(dice.wind, 1) + add)] };
}
export const WINDS = ["doldrums", "light", "fresh", "near", "strong", "storm"];   // weakest first
export const WIND_NAME = { doldrums: "no wind at all (the Doldrums)", light: "a Light Breeze", fresh: "a Fresh Breeze", near: "a Near Gale", strong: "a Strong Gale", storm: "a Violent Storm" };
export const isRough = (wind) => wind === "strong" || wind === "storm";

export const WAYS = ["north", "east", "south", "west"];   // clockwise
export const wayOf = (w) => WAYS.find((x) => x === lc(w).replace(/(?:erly|wards?|ern)$/, "") || (lc(w).length === 1 && x[0] === lc(w))) ?? null;
const turned = (w, n) => WAYS[(WAYS.indexOf(w) + n + 4) % 4];
export const opposite = (w) => turned(w, 2);
// the d10 for where the wind comes from: 1 to 6 the sea's prevailing wind (the Sea of Claws' is from the west)
export const windFrom = (d10, prevailing = "west") => [null, null, null, null, null, null, null, "north", "south", "west", "east"][Math.trunc(num(d10))] ?? wayOf(prevailing) ?? "west";
// dawn, midday, dusk and midnight: on a 1 the wind changes one step, stronger or lighter; at either end only one way
export function windChange(wind, d10, stronger) {
  if (Math.trunc(num(d10)) !== 1) return wind;
  const i = WINDS.indexOf(wind);
  if (i < 0) return wind;
  return WINDS[i === 0 ? 1 : i === WINDS.length - 1 ? i - 1 : i + (stronger ? 1 : -1)];
}
// heading and the way the wind comes from -> {rel: "tail" | "side" | "head", side: "port" | "starboard" | null}
export function windOn(heading, from) {
  const h = wayOf(heading), f = wayOf(from);
  if (!h || !f) return { rel: "tail", side: null };
  if (f === h) return { rel: "head", side: null };
  if (f === opposite(h)) return { rel: "tail", side: null };
  return { rel: "side", side: f === turned(h, 1) ? "starboard" : "port" };
}
// "Wind Effect": [under sail, any other way] for tail, side and head; "t": by tacking; "B": batten down; null: becalmed
const EFFECT = {
  doldrums: { tail: [null, 0], side: [null, 0], head: [null, 0] },
  light: { tail: [0, 0], side: [0, 0], head: [-10, 0] },
  fresh: { tail: [10, 0], side: ["t10", 0], head: [-25, 0] },
  near: { tail: [25, 0], side: ["t25", 0], head: [-50, -10] },
  strong: { tail: [25, 10], side: ["B", -5], head: ["B", -25] },
  storm: { tail: ["B", "B"], side: ["B", "B"], head: ["B", "B"] },
};
// -> {pct, tack: the pct comes only by a passed tack, batten, becalmed}
export function windEffect(wind, rel, how = "sail") {
  const cell = (EFFECT[wind] ?? EFFECT.light)[rel]?.[how === "sail" ? 0 : 1];
  const out = { pct: 0, tack: false, batten: false, becalmed: false };
  if (cell === null) return { ...out, becalmed: true };
  if (cell === "B") return { ...out, batten: true };
  if (typeof cell === "string") return { ...out, tack: true, pct: Number(cell.slice(1)) };
  return { ...out, pct: cell ?? 0 };
}

// ---------------------------------------------------------------- how hard she is to handle ("Typical Boat Handling Tests")
export const SEAS = ["calm", "choppy", "gale", "rocks", "maw"];
const HANDLING = { calm: ["average", "shift"], choppy: ["challenging", "shift"], gale: ["difficult", "hour"], rocks: ["difficult", "hour"], maw: ["vhard", "round"] };
// seas: the DM's word, else what the wind says (a reading: up to a Light Breeze calm, up to a Near Gale choppy, else a gale)
export function handling({ wind = "light", sight = "clear", seas = null } = {}) {
  let s = lc(seas) || null;
  if (s && !SEAS.includes(s)) return { error: `seas is one of calm, choppy, gale, rocks (a rocky coast) or maw (a strait like the Dragon's Maw in a storm), not "${seas}"` };
  s ??= wind === "doldrums" || wind === "light" ? "calm" : isRough(wind) ? "gale" : "choppy";
  const [d, every] = HANDLING[s];
  return { seas: s, difficulty: s === "rocks" && (sight === "foggy" || sight === "thick") ? "hard" : d, every };
}

// ---------------------------------------------------------------- one stretch of sailing
// m: her Move as she lies in the water (load and fouling taken off); how; wind, rel, side: windOn's; sl: the Boat Handling
// Test; push: points of Move a passed push gave; hours; tack: true passed, false failed, null not tried; anchor: she lies
// at anchor when battened down -> {mode, m, miles, way: "on" | "back" | "port" | "starboard", effect}
export function leg({ m, how = "sail", wind = "light", rel = "tail", side = null, sl = 0, push = 0, hours = 8, tack = null, anchor = false } = {}) {
  const e = windEffect(wind, rel, how);
  if (e.becalmed) return { mode: "becalmed", m: 0, miles: 0, way: "on", effect: e };
  if (e.batten) {
    if (anchor) return { mode: "anchored", m: 0, miles: 0, way: "on", effect: e };
    const v = num(m) / 4;   // sails down, a quarter of her speed is left her, and it goes where the wind goes
    return { mode: "battened", m: v, miles: milesFor(v, hours), way: rel === "tail" ? "on" : rel === "head" ? "back" : side === "port" ? "starboard" : "port", effect: e };
  }
  const v = speedFor({ m, sl, pct: e.tack && tack !== true ? 0 : e.pct, push });
  return { mode: "under way", m: v, miles: milesFor(v, hours), way: "on", effect: e };
}

// ---------------------------------------------------------------- on deck in the weather ("Precipitation", "Visibility", "Temperature")
const skillIs = (skill, names) => names.some((n) => lc(skill) === n || lc(skill).startsWith(`${n} (`));
const WET = ["athletics", "climb", "ranged (blackpowder)"], WORK = ["leadership", "navigation", "perception", "row", "sail"];
const RAIN_MOD = { light: [-10, 0, 0], heavy: [-20, -10, 0], "very heavy": [-30, -20, -10] };   // wet, work, any other
export function rainOn(skill, rain) {
  const r = RAIN_MOD[rain];
  if (!r) return 0;
  return skillIs(skill, WET) ? r[0] : skillIs(skill, WORK) ? r[1] : r[2];
}
export const RAIN_NAME = { none: "dry", light: "light rain", heavy: "heavy rain", "very heavy": "very heavy rain" };
// fog: SL off a shot, a Navigation Test and a look past its distance. yards: how far off the target is (none given:
// far); sight: false for a Perception Test by ear
const FOG = { misty: { sl: -1, yards: 20 }, foggy: { sl: -2, yards: 10 }, thick: { sl: -3, yards: 5 } };
export const fogYards = (sight) => FOG[sight]?.yards ?? null;
export const SIGHT_NAME = { clear: "clear", misty: "misty", foggy: "foggy", thick: "thick fog" };
export function fogOn(skill, sight, { yards = Infinity, sight: bySight = true } = {}) {
  const f = FOG[sight];
  if (!f || !skillIs(skill, ["ranged", "navigation", "perception"])) return 0;
  if (skillIs(skill, ["perception"]) && !bySight) return 0;
  return skillIs(skill, ["navigation"]) || num(yards, Infinity) > f.yards || yards === Infinity ? f.sl : 0;
}
// the Endurance Test of heat or cold on deck: every so many hours by the book (code gives it once a shift, the brief's
// word); gallons: what each hand must drink that day
const HEAT_TEST = {
  sweltering: { kind: "heat", difficulty: "challenging", every: 2, gallons: 2 }, hot: { kind: "heat", difficulty: "average", every: 4, gallons: 2 },
  chilly: { kind: "cold", difficulty: "average", every: 4, gallons: 1 }, bitter: { kind: "cold", difficulty: "challenging", every: 2, gallons: 1 },
};
export const heatTest = (heat) => (HEAT_TEST[heat] ? { ...HEAT_TEST[heat] } : null);
export const HEAT_NAME = { sweltering: "sweltering", hot: "hot", mild: "neither hot nor cold", chilly: "chilly", bitter: "bitterly cold" };
// Sea sickness (Sailing Larger Vessels, "Disease"): a Human, Dwarf, Halfling or Ogre on a first voyage; in a Strong Gale or
// worse those already used to the sea too. used: they passed the Test after a day at sea once, for good.
export function seaSick({ species, used = false, wind = "light" } = {}) {
  if (/\b(?:elf|elves|asur|asrai|druchii)\b/i.test(String(species ?? ""))) return null;
  if (!used) return { difficulty: "difficult", why: "sea sickness, a first voyage" };
  return isRough(wind) ? { difficulty: "challenging", why: "sea sickness, rough weather" } : null;
}

// ---------------------------------------------------------------- where she is, and where they think she is ("Navigation")
// The voyage's record, kept on the boat's sheet. The way is a straight line to the place: left, the miles still to go
// along it, aside, the miles off it to starboard (minus: to port), both true, the DM's alone; think: the same two as the
// navigator believes, what the players' card shows. off: the way her bow truly points when that is not what they
// believe: "port" | "starboard" | "back" | null. slight: a little off once already. lost: no place on the chart.
export function setOut({ boat, to, miles, heading = "north", how = "sail", prevailing = "west", warm = false, wind = null, ...rest } = {}) {
  const n = half(Math.max(0, num(miles)));
  return { boat: String(boat ?? ""), to: String(to ?? ""), miles: n, heading: wayOf(heading) ?? "north", how: howOf(how) ?? "sail", prevailing: wayOf(prevailing) ?? "west",
    warm: !!warm, wind, left: n, aside: 0, think: { left: n, aside: 0 }, off: null, slight: false, lost: false, made: 0, day: 1, ...rest };
}
const DEG = { on: 0, starboard: 1, back: 2, port: 3 };
const stepBy = (p, way, n) => {   // n miles the way named, from a place {left, aside}
  const d = DEG[way] ?? 0;
  return { left: half(p.left + (d === 0 ? -n : d === 2 ? n : 0)), aside: half(p.aside + (d === 1 ? n : d === 3 ? -n : 0)) };
};
// the way named by the compass, seen from her heading: "on" | "starboard" | "back" | "port"
export const wayFrom = (heading, to) => ["on", "starboard", "back", "port"][(WAYS.indexOf(wayOf(to)) - WAYS.indexOf(wayOf(heading)) + 4) % 4] ?? "on";
// A new course from where they believe they are: heading, and when the DM names them the place and the miles to it. Their
// mistake goes with them.
export function newCourse(v, { heading, to, miles } = {}) {
  const next = { ...v, think: { ...v.think }, heading: wayOf(heading) ?? v.heading, to: to ? String(to) : v.to };
  if (!(num(miles) > 0)) return next;
  const wrong = { left: v.left - v.think.left, aside: v.aside - v.think.aside };
  return { ...next, left: half(num(miles) + wrong.left), aside: half(wrong.aside), think: { left: half(num(miles)), aside: 0 } };
}
// "Voyage Distances" (Extended Voyages): miles between the Sea of Claws' great ports, the open water way
const PORTS = [["Erengrad", /erengrad/], ["Marienburg", /marienburg/], ["Salzenmund", /salzenmund/], ["L'Anguille", /anguille/], ["Kirkjugardur Langskipa", /kirkjugar|langskipa/], ["Skjold", /skjold/]];
const BETWEEN = [[0, 1200, 550, 1250, 820, 1350], [1200, 0, 1000, 910, 670, 800], [550, 1000, 0, 1300, 600, 1150], [1250, 910, 1300, 0, 900, 430], [820, 670, 600, 900, 0, 750], [1350, 800, 1150, 430, 750, 0]];
export const PORT_WORDS = PORTS.map((p) => p[0]).join(", ");
export function voyageMiles(from, to) {
  const [a, b] = [from, to].map((w) => PORTS.findIndex((p) => p[1].test(lc(w).replace(/[\u2019\u00f0]/g, (c) => (c === "\u00f0" ? "d" : "'")))));
  return a >= 0 && b >= 0 && a !== b ? BETWEEN[a][b] : null;
}
const plus = (a, b) => Object.keys(DEG).find((k) => DEG[k] === (DEG[a ?? "on"] + DEG[b ?? "on"]) % 4);
export const LANDFALL = 5;   // miles: a coast or a port this near is seen from the boat (a reading: "Seeing the Light" is Easy within 5)
// miles gone, truly one way and by their reckoning another, which are the same while she heads where they think
// -> {v, sailed, arrived, abreast: past the place, too far to the side to see it}
function goes(v, way, believed, miles) {
  let n = num(miles), arrived = false;
  if (way === "on" && v.left > 0 && n >= v.left && Math.abs(v.aside) <= LANDFALL) { n = v.left; arrived = true; }
  const next = { ...v, ...stepBy(v, way, n), think: stepBy(v.think, believed, n), made: half(num(v.made) + n) };
  if (arrived) Object.assign(next, { left: 0, aside: 0, think: { left: 0, aside: 0 }, off: null, lost: false });
  return { v: next, sailed: n, arrived, abreast: !arrived && next.left <= 0 && v.left > 0 };
}
// one leg() sailed
export const sailOn = (v, stretch) => goes(v, plus(v.off, stretch.way), stretch.way, stretch.miles);
// a strait's current takes her that way, whatever way her bow points: they see the shores go by, so the belief goes too
export const carried = (v, way, miles) => goes(v, way, way, miles);
// how far apart the truth and the navigator's belief are, in miles
export const gap = (v) => half(Math.hypot(v.left - v.think.left, v.aside - v.think.aside));

// "Bearings": the day's Navigation Test. A trifle off counts only when it comes again.
export function bearings(sl, slight = false) {
  const n = num(sl);
  if (n >= 4) return { key: "known", change: false, mod: 0 };
  if (n >= 0) return { key: "right", change: false, mod: 0 };
  if (n >= -2) return { key: "slight", change: !!slight, mod: 0 };
  return n >= -4 ? { key: "off", change: true, mod: 0 } : { key: "wild", change: true, mod: 2 };
}
// "Course Change", d10 (and 2 when wildly off); the side it takes her: another d10, 1 to 5 starboard
export function courseChange(d10, mod = 0) {
  const n = Math.trunc(num(d10)) + num(mod);
  if (n <= 3) return { key: "lost" };
  if (n <= 6) return { key: "tenth", longer: 1.1 };
  if (n <= 9) return { key: "quarter", longer: 1.25 };
  return { key: n <= 11 ? "side" : "about" };
}
const turnTo = (p, a) => ({ left: half(p.left * Math.cos(a) + p.aside * Math.sin(a)), aside: half(p.aside * Math.cos(a) - p.left * Math.sin(a)) });
// The day's Test on the record. sl; change, side: the two d10s, used only when the table asks for them; charts: they
// have a chart of these waters -> {v, key: bearings', change: courseChange's key | null}
export function navigate(v, { sl, change = 1, side = 1, charts = true } = {}) {
  const b = bearings(sl, v.slight);
  const next = { ...v, think: { ...v.think } };
  if (b.key === "known" || b.key === "right") {
    next.off = null;
    if (b.key === "known" && charts) {
      Object.assign(next, { think: { left: v.left, aside: v.aside }, lost: false, slight: false });
    }
    if (next.think.left > 0 || next.think.aside) {   // they steer straight for where they believe the place lies
      const a = Math.atan2(next.think.aside, next.think.left), far = half(Math.hypot(next.think.left, next.think.aside));
      const t = turnTo(next, a);
      const e = { left: t.left - turnTo(next.think, a).left, aside: t.aside - turnTo(next.think, a).aside };   // the mistake turns with them
      Object.assign(next, { left: half(far + e.left), aside: half(e.aside), think: { left: far, aside: 0 } });
    }
    return { v: next, key: b.key, change: null };
  }
  if (!b.change) return { v: { ...next, slight: true }, key: b.key, change: null };
  const c = courseChange(change, b.mod);
  next.slight = false;
  if (c.key === "lost") next.lost = true;
  if (c.longer) next.left = half(next.left * c.longer);
  if (c.key === "side") next.off = Math.trunc(num(side)) <= 5 ? "starboard" : "port";
  if (c.key === "about") next.off = "back";
  return { v: next, key: b.key, change: c.key };
}

// ---------------------------------------------------------------- the hull ("Manoeuvres"; "Boats and Boatbuilding")
// "She Cannot Take it, Skipper!": faster than her own Move and 4 she makes a Toughness Test, or takes the row's Damage
// and the SL she failed by. base: her Move on the sheet; m: how fast she goes.
const STRAIN = [["average", "hour", 1], ["challenging", "hour", 2], ["difficult", "minute", 3], ["hard", "round", 5], ["vhard", "round", 8]];
export function strain({ base, m } = {}) {
  const over = Math.floor(num(m) - num(base));
  if (over < 5) return null;
  const [difficulty, every, n] = STRAIN[Math.min(over, 9) - 5];
  return { over, difficulty, every, damage: (sl) => n + Math.abs(Math.min(0, num(sl))) };
}
// "Fouling": a level for each failed Toughness Test of a week at sea uncared for. man: SL on a Manoeuvre Test; m: her
// Move; handling: SL on every Boat Handling Test; price: per cent of her cost to have it scraped off
const FOUL = [[0, 0, 0], [-1, 0, 0], [-1, -1, 0], [-2, -1, 0], [-2, -2, 0], [-3, -2, -1]];
export function fouling(level) {
  const n = Math.min(5, Math.max(0, Math.trunc(num(level))));
  return { level: n, man: FOUL[n][0], m: FOUL[n][1], handling: FOUL[n][2], price: 5 * n };
}
// Cargo past her Carries, by the sea's table (a river goes by the Death on the Reik Companion's)
export function overload(enc, carries) {
  const e = num(enc), c = num(carries);
  if (!(c > 0) || e <= c) return { m: 0, man: 0, unfit: false };
  if (e > c * 1.5) return { m: 0, man: 0, unfit: true };
  const n = e > c * 1.4 ? -3 : e > c * 1.2 ? -2 : -1;
  return { m: n, man: n, unfit: false };
}

// ---------------------------------------------------------------- what lies in the way ("Collisions", "Environmental Hazards at Sea")
// "Hazard Negotiation": three chances to see it (Perception), and how hard it is then to steer clear (Manoeuvre)
export const LOOKOUT = [{ yards: 100, spot: "hard", avoid: "easy" }, { yards: 50, spot: "challenging", avoid: "average" }, { yards: 10, spot: "average", avoid: "difficult" }];
// the next chance: from: the distance of the last one missed; first: seen from no farther than this
export const nextLook = (from = null, first = Infinity) => LOOKOUT.find((x) => (from == null ? x.yards <= first : x.yards < from)) ?? null;
// what she can run into: its Collision Rating, the chance in a hundred to run aground, or to be snagged
const HAZARDS = [
  { key: "rocks", re: /\b(?:rocks?|reefs?)\b/i, name: "rocks", rating: 47, ground: 20, snag: 0, m: 0 },
  { key: "shallows", re: /\b(?:shallows?|sand\s?banks?|mud\s?banks?|shoals?)\b/i, name: "shallows", rating: 10, ground: 40, snag: 0, m: 0 },
  { key: "iceberg", re: /\b(?:icebergs?|ice)\b/i, name: "an iceberg", rating: 25, ground: 0, snag: 0, m: 1 },
  { key: "flotsam", re: /\b(?:flotsam|jetsam|debris|wreckage)\b/i, name: "flotsam", rating: 3, ground: 0, snag: 20, m: 1 },
];
export const hazard = (word) => { const h = HAZARDS.find((x) => x.re.test(String(word ?? ""))); return h ? { ...h } : null; };
export const HAZARD_WORDS = "rocks, shallows, an iceberg or flotsam";
// Snagged flotsam by her Size (the system's keys). The book names Tiny to Small, Large, and larger: Average goes with
// Large (a reading). It comes free on an Extended Average (+20) Strength Test to 10 SL.
export const snagged = (size) => (["tiny", "ltl", "sml"].includes(size) ? { man: -2, m: -1 } : ["avg", "lrg"].includes(size) ? { man: -1, m: 0 } : { man: 0, m: 0 });
export const FREE_SNAG = { difficulty: "average", sl: 10 };

// "Collision Ratings": the tens of her Toughness and of the Wounds she has left
export const rating = ({ t, w, rating: r } = {}) => (r != null ? num(r) : Math.floor(Math.max(0, num(t)) / 10) + Math.floor(Math.max(0, num(w)) / 10));
// from: the boat that ran into the other; into: the other, or a rock {rating}. headOn; struck: where the other was hit
// ("amidships" | "stern" | null); away: the other was moving straight away from her; steer: what each tiller tried and
// the SL it made, [{want: "worse" | "softer", sl}] (a failed Test changes nothing: a reading). ram: a boat with a ram at her
// bow ("Death on the Reik Companion": the other vessel takes all the damage) takes none where her bow is what struck; two
// rams head on answer each other, and a rock feels none (readings)
// -> the Damage each takes in the Hull before its Toughness Bonus, and the Armour Points a blow astern leaves it
export function collide({ from = {}, into = {}, headOn = false, struck = null, away = false, steer = [] } = {}) {
  const adj = steer.reduce((n, x) => n + (x.want === "worse" ? 1 : -1) * Math.max(0, num(x.sl)), 0);
  const m = num(from.m) + (headOn ? num(into.m) : 0) - (away && !headOn ? num(into.m) : 0);
  const hit = (other) => Math.max(0, Math.max(0, rating(other) + adj) + m);
  const met = headOn && from.ram && into.ram, spared = (x, bow) => !!x.ram && bow && !met;
  return { from: { damage: spared(from, into.rating == null) ? 0 : hit(into), ap: 0 },
    into: { damage: spared(into, headOn) ? 0 : hit(from) * (struck === "amidships" ? 2 : 1), ap: struck === "stern" ? 2 : 0 } };
}

// ---------------------------------------------------------------- on a battle map (Build 3), where north is up
// the nearest of the four ways from one point to another | null: she did not move
export function wayTo(from, to) {
  const dx = num(to?.x) - num(from?.x), dy = num(to?.y) - num(from?.y);
  if (Math.hypot(dx, dy) < 1) return null;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "east" : "west") : dy > 0 ? "south" : "north";
}
// a hazard so many yards off: the nearest of the book's three distances -> how hard the Manoeuvre Test to avoid it is
export const avoidAt = (yards) => [...LOOKOUT].sort((x, y) => Math.abs(x.yards - num(yards)) - Math.abs(y.yards - num(yards)) || x.yards - y.yards)[0].avoid;
// How a boat strikes another by their faces (n, e, s, w) and the middles of their boxes (length: the struck one's, in the same
// measure) -> "head on" | "stern" (from behind, as she goes away) | "amidships" (the middle half of her side) | null: bow or quarter
export function lieOf({ face, struck, from, at, length }) {
  const i = "nesw".indexOf(face), j = "nesw".indexOf(struck);
  if (i < 0 || j < 0) return null;
  if (i === j) return "stern";
  if ((i + 2) % 4 === j) return "head on";
  const off = struck === "n" || struck === "s" ? num(from?.y) - num(at?.y) : num(from?.x) - num(at?.x);
  return Math.abs(off) <= num(length) / 4 ? "amidships" : null;
}

// "Straits": the current's Move, and the SL it takes from every Boat Handling Test
const STRAITS = { weak: { m: 4, sl: -1 }, average: { m: 8, sl: -2 }, dire: { m: 16, sl: -3 } };
export const strait = (word) => (STRAITS[lc(word)] ? { key: lc(word), ...STRAITS[lc(word)] } : null);

// "Whirlpools": m, its pull a Round; yards, how far out it is felt; path, the way in along its spiral, in points of
// Move; man, SL on a Manoeuvre Test within it; rating, what the centre does each Round; escape, the Extended Test there
const WHIRL = {
  gentle: ["a gentle rotation", 2, 15, 25, 0, 4, "average", 10], whirlpool: ["a whirlpool", 4, 30, 50, -1, 8, "challenging", 20],
  vortex: ["a powerful vortex", 6, 45, 75, -1, 12, "difficult", 25], maelstrom: ["a maelstrom", 8, 60, 100, -2, 20, "hard", 35],
  "the maelstrom": ["the Maelstrom", 10, 100, 150, -2, 50, "vhard", 45],
};
export function whirlpool(word) {
  const w = lc(word).replace(/^(?:a|an)\s+/, "").replace(/^gentle rotation$/, "gentle").replace(/^powerful vortex$/, "vortex");
  const x = WHIRL[w];
  return x ? { key: w, name: x[0], m: x[1], yards: x[2], path: x[3], man: x[4], rating: x[5], escape: { difficulty: x[6], sl: x[7] } } : null;
}
export const whirlIn = (word) => { const w = whirlpool(word); return w ? { key: w.key, at: w.path, total: 0, round: 0 } : null; };
// A Round of it. ok: the Manoeuvre Test (at the centre the Extended Test's roll, sl added to the total); m: how far she
// then goes, in points of Move -> {s, end: "out" | null, damage: the centre's, freed: she broke from the centre}
export function whirlRound(s, { ok = false, sl = 0, m = 0 } = {}) {
  const w = whirlpool(s.key), next = { ...s, round: num(s.round) + 1 };
  if (s.at <= 0) {
    next.total = Math.max(0, num(s.total) + num(sl));
    if (next.total < w.escape.sl) return { s: next, end: null, damage: w.rating, freed: false };
    Object.assign(next, { total: 0, at: num(m) });
    return { s: next, end: next.at > w.path ? "out" : null, damage: 0, freed: true };
  }
  next.at = Math.max(0, s.at - w.m);
  if (next.at > 0 && ok) next.at += num(m);
  if (next.at > w.path) return { s: next, end: "out", damage: 0, freed: false };
  return { s: next, end: null, damage: next.at <= 0 ? w.rating : 0, freed: false };
}

// ---------------------------------------------------------------- the deck of a ship that is boarded
// The ready map (map-catalogue.json) of her kind, by the first name that says it: her own, or the one her sheet had in the book. Her own deck
// where Dustin's drawings have one (tools/marks/ship-decks.json), else the nearest of the four free ones; the river barge stands for a ship
// whose kind nobody named.
const DECKS = [["deck-bretonnian-galleon", /bretonnian galleon/], ["deck-bretonnian-buccaneer", /buccaneer/], ["deck-bretonnian-corsair", /corsair/],
  ["deck-orc-hulk", /\b(?:orc|ork) hulk/], ["deck-orc-drillakilla", /drill[ae]r?[ -]?kill(?:a|er)/], ["deck-orc-bigchukka", /big ?(?:chukka|chucker)/],
  ["deck-skaven-doombringer", /doom ?bringer/], ["deck-skaven-warp-raider", /warp[ -]?raider/], ["deck-skaven-deathburner", /death ?burner/],
  ["deck-bloody-reaver", /bloody reaver/], ["deck-vampire-coast-galleon", /vampire coast galleon/], ["deck-shadewraith", /shade ?wraith/],
  ["deck-steam-barge", /steam ?barge/], ["deck-gunboat", /gun ?boat/], ["deck-monitor", /\bmonitor\b/], ["deck-ironclad", /ironclad/],
  ["deck-dreadnought", /dreadnought/], ["deck-nautilus", /nautilus|submersible/], ["deck-cathayan-gem-ship", /gem ?ship|junk\b/],
  ["deck-knarr", /knarr/], ["deck-cog", /\bcog\b/], ["deck-carrack", /carrack/], ["deck-wolfship", /wolf ?ship/], ["deck-tilean-caravel", /caravel/], ["deck-indic-dhow", /dhow/],
  ["ship-longship", /long ?ship|drakk?ar/], ["ship-galley", /galley/], ["ship-galleon", /galleon|great ?ship/], ["ship-tartane", /xebec|tartane/]];
export const deckOf = (...names) => names.map((n) => DECKS.find(([, kind]) => kind.test(lc(n)))?.[0]).find(Boolean) ?? "river-barge";

// ---------------------------------------------------------------- a chase ("Chasing and Racing")
// A point of Distance is ten yards. A Round's gain by the SL of the Boat Handling Test, slow boats with SL off it.
const SLOW = { 3: -1, 2: -2, 1: -3 };
export const slowBoat = (m) => { const n = Math.floor(num(m)); return n >= 4 ? 0 : SLOW[Math.max(1, n)]; };
export function chaseMove({ m, sl } = {}) {
  if (!(num(m) > 0)) return 0;   // becalmed under sail
  const n = num(sl) + slowBoat(m), base = Math.max(1, Math.floor(yardsFor(m) / 10));
  return Math.max(0, base + (n >= 4 ? 1 : n >= 0 ? 0 : n >= -3 ? -1 : -2));
}
// the Distance that means escape, by the water; or the DM's own number
const WATER = { fog: 10, inlets: 30, mist: 50, chop: 70, open: 100 };
export const WATER_WORDS = "fog (10), inlets (30), mist (50), chop (70) or open (100), or your own number";
export const waterOf = (word) => WATER[lc(word)] ?? (Number.isFinite(Number(word)) && Number(word) > 0 ? Math.trunc(Number(word)) : null);
// reach: the Distance at which either side can touch the other; past it the Tests come every ten Rounds, times ten
export const chaseOn = ({ quarry, pursuer, distance, water = 100, reach = 10 } = {}) =>
  ({ quarry: String(quarry ?? ""), pursuer: String(pursuer ?? ""), distance: Math.max(0, Math.trunc(num(distance))), water: num(water, 100), reach: Math.max(0, Math.trunc(num(reach, 10))), rounds: 0 });
// slow: a boat of the two burns or is going down, so every Round of it counts
export const chaseTimes = (c) => (c.distance > c.reach && !c.slow ? 10 : 1);
// quarry, pursuer: {m, sl} -> {c, times, end: "caught" | "away" | null}
export function chaseStep(c, { quarry, pursuer } = {}) {
  const times = chaseTimes(c);
  let d = c.distance + times * (chaseMove(quarry) - chaseMove(pursuer));
  if (times > 1 && d < c.reach) d = c.reach;   // the Rounds are counted one by one from where they can touch
  d = Math.max(0, d);
  return { c: { ...c, distance: d, rounds: num(c.rounds) + times }, times, end: d <= 0 ? "caught" : d >= c.water ? "away" : null };
}
