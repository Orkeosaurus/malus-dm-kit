// Malus Narrator: journeys by air, the pure half (airship journeys #148, Build 1; brief project-files/briefs/airship-journeys.md).
// No Foundry: air.js passes everything in. Campaign-neutral: no scene, actor, place or player name here.
// Test: tools/test/air-engine.test.mjs.
// The rules, in their own words (the page is the source; all books Dustin owns):
//   - Dwarfs: Forged in Legend, "Skycraft": which craft there are, their Move, "Steam Engine, Wind", a gyrocopter's 8 hours of
//     coal, a War Balloon's week, an airship's 2,000 feet.
//   - Empire in Ruins pp. 37 to 39 (a medium Dwarf airship; Dustin 2026-12-27: its numbers serve every airship): Move 2 on
//     vanes and fins or 6 on steam; 10 Enc of coal for 6 hours of steam; over 500 feet, 2 Enc an hour for each further 500
//     feet; 1 Enc a Round when the engine is forced; she cruises at 100 feet; the wind table; a Very Strong side or head wind;
//     a Critical by part (Hull, Deck, Engine, Balloon) and what each does.
//   - The Death on the Reik Companion p. 28: the wind table and its check (boat-engine.js has both; they are imported).
// Readings (the brief's "Readings told to Dustin"): Move is miles an hour; the d10 check changes the wind one step on a 1; a
// test the page gives no difficulty is Challenging (+0); each 500 feet begun above 500 costs; a turn is a Round; a calm does
// not slow an airship. Dustin's table rule: a night watch needs a second pilot.
import { strengthAt, directionAt, windAt, windShift, windWords, STRENGTHS } from "./boat-engine.js";
import { journeyOf, SAIL, first } from "./sky-engine.js";
export { strengthAt, directionAt, windAt, windShift, windWords, journeyOf, SAIL };

export const BUILD = "air journeys #148 B2 2026-12-30 a";
export const FLAG = "malusAir";      // on the craft's ACTOR: see stateOf
const H = 3600;
const num = (x) => Number(x?.value ?? x) || 0;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const s = (n, one, many = `${one}s`) => `${n} ${Number(n) === 1 ? one : many}`;

// ---------------------------------------------------------------- the numbers
export const FINS = 2;               // Move on vanes and fins, "even against the wind"
export const COAL_6H = 10;           // Enc of coal for six hours on steam
export const WATCH = 6;              // hours: a watch, and the time between two checks of the wind
export const CRUISE = 100, FREE_FEET = 500, STEP_FEET = 500, STEP_ENC = 2, TOP_FEET = 2000;
export const FORCED_ENC = 1, ROUNDS_A_MINUTE = 6;   // a forced engine: 1 Enc a Round
export const BALLOON_FEET = 500;     // off her ceiling for each Balloon Critical; the fourth brings her down
export const ENGINE_SLOWS = 0.25;    // of her speed, for each Engine Critical
export const REPAIR_MINUTES = 15, REPAIR_ROUNDS = REPAIR_MINUTES * ROUNDS_A_MINUTE;
export const SPLINTERS = 5;          // a Deck Critical: Challenging (+0) Athletics or a Strength 5 hit
export const KIT = { canisters: 2, cloths: 2, repairs: 3, used: 0 };   // the book's craft: taken as any Dwarf airship's
export const PARTS = ["hull", "deck", "engine", "balloon"];
export const TESTS = {
  takeoff: { skill: SAIL, difficulty: "average", why: "take off" },             // Dwarfs: always Average (+20)
  land: { skill: SAIL, difficulty: "average", why: "land" },
  tack: { skill: SAIL, difficulty: "challenging", why: "tack across the wind" },
  galeLand: { skill: SAIL, difficulty: "challenging", why: "land before the gale harms her" },
  ride: { skill: SAIL, difficulty: "difficult", why: "steer her through the gale" },
  night: { skill: "Endurance", difficulty: "challenging", why: "a night watch at the controls with nobody to relieve them" },
  deck: { skill: "Athletics", difficulty: "challenging", why: "keep clear of the splinters on deck" },
};

// ---------------------------------------------------------------- her state (the actor's flag)
// {up: in the air on a journey, down: why she is on the ground ("gale" | "sunk" | null), feet, power, wind: {strength,
// direction, at: the watch it was last checked in}, crits: {hull, deck, engine, balloon}, left: miles still to go | null, off:
// {miles, side} | null, kit, burned: the part of an Enc of coal used up, at: world seconds flown to, steamed: hours on a
// gyrocopter's or a War Balloon's coal, said: "low" | null, night: the night watch a lone pilot was last tested for,
// pilot, crew: actor ids, fires: {hull, deck, balloon} Ablaze in each (Build 2, air-fight-engine.js), rigging: the actor ids
// of those up in her rigging to fight a balloon fire; party: the PCs' actor ids a call last put aboard; kit.used: the uses her damp cloths have had}
export function stateOf(flag) {
  const f = flag ?? {}, c = f.crits ?? {};
  return {
    up: !!f.up, down: f.down ?? null, feet: f.up ? Math.max(0, num(f.feet) || CRUISE) : 0, power: f.power === "steam" ? "steam" : "fins",
    wind: f.wind?.strength ? { strength: f.wind.strength, direction: f.wind.direction ?? "tail", at: Number.isFinite(Number(f.wind.at)) ? Number(f.wind.at) : null } : null,
    crits: Object.fromEntries(PARTS.map((p) => [p, Math.max(0, num(c[p]))])),
    left: f.left === null || f.left === undefined ? null : Math.max(0, num(f.left)), off: f.off?.miles ? { miles: num(f.off.miles), side: f.off.side === "port" ? "port" : "starboard", base: f.off.base === null || f.off.base === undefined ? null : num(f.off.base) } : null,
    kit: { ...KIT, ...(f.kit ?? {}) }, burned: Math.max(0, num(f.burned)), at: num(f.at), steamed: Math.max(0, num(f.steamed)), said: f.said ?? null,
    night: Number.isFinite(Number(f.night)) ? Number(f.night) : null, pilot: f.pilot ?? null, crew: [...(f.crew ?? [])],
    fires: Object.fromEntries(["hull", "deck", "balloon"].map((p) => [p, Math.max(0, Math.round(num(f.fires?.[p])))])), rigging: [...(f.rigging ?? [])], party: [...(f.party ?? [])],
  };
}

// ---------------------------------------------------------------- the watches of a flight
export const WATCHES = ["midnight", "dawn", "midday", "dusk"];
// from: world seconds; hours under way -> the flight cut at dawn, midday, dusk and midnight:
// [{at: seconds, hours, watch: its number since the clock began, starts: the name of the hour it begins on | null, night}]
export function watchesIn(from, hours) {
  const out = [];
  let t = num(from) / H;
  const end = t + Math.max(0, num(hours));
  while (end - t > 1e-6) {
    const i = Math.floor(t / WATCH + 1e-6), next = (i + 1) * WATCH, on = Math.abs(t - i * WATCH) < 1e-6, hod = (((i * WATCH) % 24) + 24) % 24;
    const to = Math.min(end, next);
    out.push({ at: Math.round(t * H), hours: r2(to - t), watch: i, starts: on ? WATCHES[hod / WATCH] : null, night: hod === 18 || hod === 0 });
    t = to;
  }
  return out;
}
export const watchAt = (secs) => Math.floor(num(secs) / H / WATCH + 1e-6);
// what the wind owes at the start of a stretch in this watch: "first" (both dice: none kept, or she has sat out more than a
// watch), "check" (the d10: a dawn, midday, dusk or midnight has passed since the last), or null
export function windDue(wind, watch) {
  if (!wind || wind.at === null) return "first";
  if (watch - wind.at > 1) return "first";
  return watch > wind.at ? "check" : null;
}
// A Very Strong side or head wind (a tail wind of that strength is only +25%)
export const isGale = (wind) => !!wind && wind.strength === "very strong" && wind.direction !== "tail";
export const needsTack = (wind) => !!wind && windAt(wind.strength, wind.direction).needs === "tack";
// the wind's per cent on her speed. tacked: the pilot's test passed (a Bracing or Strong side wind helps only then)
export function windPct(wind, tacked = false) {
  if (!wind) return 0;
  const w = windAt(wind.strength, wind.direction);
  if (w.needs === "tack") return tacked ? w.pct : 0;
  return isGale(wind) && wind.direction === "side" ? 0 : w.pct;
}

// ---------------------------------------------------------------- speed, coal, height
// rules: sky-engine.js journeyOf. power: "fins" | "steam" (a War Balloon and a gyrocopter have their engine only)
export const moveOf = (rules, power) => (rules?.fins && power !== "steam" ? rules.fins : num(rules?.steam));
export const slowed = (engine) => Math.max(0, 1 - ENGINE_SLOWS * num(engine));
export const mph = ({ rules, power = "fins", engine = 0, pct = 0 } = {}) => r2(moveOf(rules, power) * slowed(engine) * (1 + num(pct) / 100));
// Enc an hour for her height: none to 500 feet, 2 for each 500 feet begun above it
export const heightCoal = (feet) => (num(feet) > FREE_FEET ? STEP_ENC * Math.ceil((num(feet) - FREE_FEET) / STEP_FEET) : 0);
export const coalRate = ({ power = "fins", feet = CRUISE } = {}) => (power === "steam" ? COAL_6H / WATCH : 0) + heightCoal(feet);
// the height she can reach: 2,000 feet less 500 for each Balloon Critical; none after the fourth
export const ceilingOf = (balloon = 0) => Math.max(0, TOP_FEET - BALLOON_FEET * num(balloon));
export const sinks = (balloon) => num(balloon) >= 4;
// the height asked for, as she can fly it -> {feet, why: "" | "ceiling" | "coal"}
export function heightFor(feet, { balloon = 0, coal = Infinity } = {}) {
  const want = Math.max(1, Math.round(num(feet) || CRUISE)), top = ceilingOf(balloon);
  if (want > FREE_FEET && !(coal > 0)) return { feet: CRUISE, why: "coal" };
  return want > top ? { feet: top, why: "ceiling" } : { feet: want, why: "" };
}
// coal used: whole Enc come off the item, the part of one is kept. -> {coal, burned, out}
export function burn({ coal = 0, burned = 0 } = {}, enc = 0) {
  const used = num(burned) + Math.max(0, num(enc)), whole = Math.floor(used + 1e-6), left = num(coal) - whole;
  return left < 0 || (left === 0 && used - whole > 1e-6) ? { coal: 0, burned: 0, out: true } : { coal: left, burned: r2(used - whole), out: false };
}
export const coalLeft = ({ coal = 0, burned = 0 } = {}) => Math.max(0, r2(num(coal) - num(burned)));
// One stretch of flight at one wind. An airship burns coal by weight (coal: what is left aboard); a War Balloon and a
// gyrocopter run on their clock (steamed: hours since they took coal on).
// -> {hours: flown, miles, mph, used: Enc, out: the coal ran out in it, rate: Enc an hour}
export function leg({ rules, power = "fins", feet = CRUISE, engine = 0, pct = 0, hours = 0, coal = 0, steamed = 0 } = {}) {
  const want = Math.max(0, num(hours)), speed = mph({ rules, power, engine, pct });
  if (rules?.coal === "clock") {
    const left = Math.max(0, num(rules.clock) - num(steamed)), h = Math.min(want, left);
    return { hours: r2(h), miles: r1(speed * h), mph: speed, used: 0, out: left - h < 1e-6, rate: 0 };
  }
  const rate = coalRate({ power, feet }), h = rate > 0 ? Math.min(want, num(coal) / rate) : want;
  return { hours: r2(h), miles: r1(speed * h), mph: speed, used: r2(rate * h), out: rate > 0 && h < want - 1e-6, rate: r2(rate) };
}
// hours of steam the coal aboard gives at this height
export const steamHours = (coal, feet = CRUISE) => r1(num(coal) / coalRate({ power: "steam", feet }));
// a gyrocopter's way: hops of its coal's hours
export const hopsFor = (miles, rules) => { const far = num(rules?.steam) * num(rules?.clock); return far > 0 ? Math.max(1, Math.ceil(num(miles) / far - 1e-6)) : 0; };
// the plan's numbers, in still air at 100 feet
export function planOf({ rules, miles = 0, coal = 0, engine = 0 } = {}) {
  const row = (power) => {
    const speed = mph({ rules, power, engine }), hours = speed > 0 ? r1(num(miles) / speed) : null;
    return { power, mph: speed, hours, watches: hours === null ? null : Math.ceil(hours / WATCH - 1e-6), days2: hours === null ? null : Math.ceil(hours / (2 * WATCH) - 1e-6), days4: hours === null ? null : Math.ceil(hours / 24 - 1e-6),
      coal: power === "steam" && rules?.coal === "weight" && hours !== null ? r1(coalRate({ power, feet: CRUISE }) * hours) : 0 };
  };
  return { rows: rules?.fins ? [row("fins"), row("steam")] : [row("steam")], steam: rules?.coal === "weight" ? steamHours(coal) : null, hops: rules?.kind === "gyro" ? hopsFor(miles, rules) : null };
}

// ---------------------------------------------------------------- the load, the pilot's test
// goods: the Encumbrance on her sheet; people past her crew weigh 6 each (the system counts the same); each full tenth
// over Carries is -1 SL on a Sail test. given: the system's own count, when the sheet has one (never counted a second time)
export function loadOf({ goods = 0, people = 0, crew = 0, carries = 0, given = null } = {}) {
  if (given && Number.isFinite(Number(given.current)) && num(given.max) > 0) return { load: r1(num(given.current)), carries: num(given.max), penalty: Math.min(0, -Math.abs(num(given.penalty))) || 0 };
  const load = r1(num(goods) + 6 * Math.max(0, num(people) - num(crew))), most = num(carries), over = most > 0 ? Math.floor(((load - most) / most) * 10 + 1e-9) : 0;
  return { load, carries: most, penalty: over > 0 ? -over : 0 };
}
// the SL a Sail (Skycraft) test on a journey carries: the load's, and -1 for each Engine Critical
export const sailSL = ({ load = 0, engine = 0 } = {}) => Math.min(0, num(load)) - num(engine);
export const needsRelief = (night, pilots) => !!night && num(pilots) < 2;

// ---------------------------------------------------------------- a gale
// where the wind's blow lands, by where it came from: a side wind on the side column, a head wind on the front
const COLUMN = { front: ["hull", "deck", "engine", "balloon"], side: ["balloon", "deck", "engine", "hull"], rear: ["engine", "deck", "hull", "balloon"] };
export function partAt(d100, from = "front") {
  const d = Math.max(1, Math.min(100, num(d100) || 100)), col = COLUMN[from] ?? COLUMN.front;
  return col[d <= 50 ? 0 : d <= 60 ? 1 : d <= 70 ? 2 : 3];
}
export const galeColumn = (wind) => (wind?.direction === "side" ? "side" : "front");
// riding it out: a failed test is a Critical on a rolled part and 2d10 feet of height lost
export const rideOut = ({ ok, d100 = 0, feet = 0, wind, height = CRUISE } = {}) => (ok ? { held: true } : { held: false, part: partAt(d100, galeColumn(wind)), lost: num(feet), feet: Math.max(0, num(height) - num(feet)) });
// running before it: her speed plus 25%, wherever the wind goes. A head wind carries her back the way she came; a side wind
// carries her off to one side (die: 1 to 5 port), and the way left is the straight line from there.
export const RUN_PCT = 25;
// off: {miles, side, base} of this gale so far (a side wind carries her the same way while it lasts)
export function runBefore({ rules, power = "fins", engine = 0, hours = 0, wind, left = null, die = 1, off = null } = {}) {
  const miles = r1(mph({ rules, power, engine, pct: RUN_PCT }) * Math.max(0, num(hours)));
  if (wind?.direction === "side") {
    const side = off?.side ?? (num(die) <= 5 ? "port" : "starboard"), base = off?.base ?? left, all = r1(num(off?.miles) + miles);
    return { miles, side, off: { miles: all, side, base }, left: left === null ? null : r1(Math.hypot(num(base), all)) };
  }
  return { miles, side: null, left: left === null ? null : r1(num(left) + miles) };
}
// steaming on into it, by the minute: 1 Enc a Round
export const forcedCoal = (minutes) => FORCED_ENC * ROUNDS_A_MINUTE * Math.max(0, num(minutes));

// ---------------------------------------------------------------- what breaks
// a Critical on a part -> {crits, feet, ceiling, sunk}
export function critOn(st, part) {
  const crits = { ...st.crits, [part]: num(st.crits?.[part]) + 1 }, ceiling = ceilingOf(crits.balloon), sunk = sinks(crits.balloon);
  return { crits, ceiling, sunk, feet: sunk ? 0 : Math.min(num(st.feet), ceiling) };
}
export const mended = (st, part) => ({ ...st.crits, [part]: Math.max(0, num(st.crits?.[part]) - 1) });
export const partOf = (word) => PARTS.find((p) => new RegExp(`\\b${p}\\b`, "i").test(String(word ?? ""))) ?? null;
export const broken = (crits) => PARTS.filter((p) => num(crits?.[p]) > 0);
// the hull's spill: 1 Enc a Round for each Hull Critical, shared between her coal and her other goods by the share each
// has of the load; hold: what the players said they hold on to. -> {lost, coal, goods}
export function spill({ hull = 0, rounds = 0, coal = 0, goods = 0, hold = 0 } = {}) {
  const all = Math.max(0, num(coal)) + Math.max(0, num(goods)), lost = Math.max(0, Math.min(all, num(hull) * Math.max(0, num(rounds)) - Math.max(0, num(hold))));
  const c = all > 0 ? Math.min(num(coal), Math.round((lost * num(coal)) / all)) : 0;
  return { lost: r1(lost), coal: c, goods: r1(lost - c) };
}

// ---------------------------------------------------------------- the DM's words
const feetWords = (n) => `${Math.round(num(n)).toLocaleString("en-US")} feet`;
const hrs = (n) => s(r1(n), "hour");
const enc = (n) => `${r1(n)} Enc`;
const pctWords = (n) => (n ? `${n > 0 ? "+" : ""}${n}% for the wind` : "the wind gives nothing");
const powerWords = { fins: "on vanes and fins", steam: "on steam" };
const call = (by, more) => `travel {by: "${by}"${more ? `, ${more}` : ""}}`;
const partList = (crits) => broken(crits).map((p) => `${p[0].toUpperCase()}${p.slice(1)} ${crits[p]}`).join(", ");
export const S = {
  none: (by, have) => `there is no skycraft "${by}" here${have.length ? ` (there is ${have.join(", ")})` : ""}`,
  many: (by, names) => `${names.length} skycraft answer to "${by}" (${names.join(", ")}): name one`,
  noPilot: (v) => `Nobody aboard ${v} has advances in Sail (Skycraft): she does not fly (Dwarfs, "Sail (Skycraft)"). Name who has the controls with driver: "<name>", after their player says so.`,
  noSail: (who, v) => `${who} has no advances in Sail (Skycraft): only a character with them flies ${v} (Dwarfs).`,
  load: (l) => `${l.load} of ${l.carries} Enc${l.penalty ? `, ${l.penalty} SL on every Sail (Skycraft) Test (each 10% over Carries is -1 SL)` : ""}`,
  plan: ({ v, sheet, pilot, relief = [], aboard = [], load, plan, miles, coal, rules, crits, kit }) => [
    `By ${v} (${sheet}). At the controls: ${pilot ?? "nobody yet"}${relief.length ? `; could relieve them: ${relief.join(", ")}` : "; nobody aboard could relieve them (a night watch needs a second pilot: table rule)"}. Aboard: ${aboard.join(", ") || "nobody named"}. Load: ${load}.`,
    ...plan.rows.map((r) => `${rules.fins ? `${powerWords[r.power][0].toUpperCase()}${powerWords[r.power].slice(1)}` : "Under her engine"}: ${r.mph} miles an hour in still air (Move is miles an hour)${miles > 0 && r.hours !== null ? `, ${miles} miles in ${hrs(r.hours)}: ${s(r.watches, "watch", "watches")}, ${s(r.days2, "day")} flying dawn to dusk or ${s(r.days4, "day")} round the clock` : ""}${r.power === "steam" && rules.coal === "weight" ? `; coal ${miles > 0 ? `${enc(r.coal)} at ${feetWords(CRUISE)}` : `${COAL_6H} Enc for six hours`}` : r.power === "fins" && rules.fins ? "; no coal" : ""}.`),
    rules.coal === "weight" ? `Coal aboard: ${enc(coal)}${coal > 0 ? `, ${hrs(plan.steam)} of steam at ${feetWords(CRUISE)}` : `: say how much she carries with ${call(v, "coal: <Enc>")} (its price is your story, on a pay card)`}. Above ${feetWords(FREE_FEET)} she burns ${STEP_ENC} Enc an hour more for each ${STEP_FEET} feet begun, on fins too.` : "",
    rules.kind === "gyro" ? `Her coal lasts ${rules.clock} hours from each take-off: ${miles > 0 ? `${s(plan.hops, "hop")} for this way` : `${r1(rules.steam * rules.clock)} miles a hop`}; each landing and take-off is an Average (+20) Sail (Skycraft) Test. No wind table for her.` : "",
    rules.kind === "balloon" ? `Her coal lasts a week (${rules.clock} hours) from her take-off; the wind table is hers too.` : "",
    broken(crits).length ? `Not yet mended: ${partList(crits)}. Material for ${s(kit.repairs, "repair")} aboard.` : "",
    rules.wind ? "The wind is rolled at the start and checked at dawn, midday, dusk and midnight; a gale stops the flight for the pilot's player to choose." : "",
    `Ask the pilot's player: ${rules.fins ? "fins or steam for each watch, and " : ""}how high (she cruises at ${feetWords(CRUISE)}). Then ${call(v, `stage: 1, of: N, hours: <under way>${rules.fins ? ', power: "fins" | "steam"' : ""}, feet: ${CRUISE}, takeoff: true`)}.`,
  ].filter(Boolean).join("\n"),
  onGround: (v, why) => `${v} is on the ground${why === "gale" ? ", waiting out the gale" : why === "sunk" ? ": her balloon will not lift her until it is mended" : ""}. To fly on: ${call(v, "hours: <under way>, takeoff: true")} gives her pilot the take-off Test.`,
  windFirst: (w, dice) => `The wind (${dice.join(", ")}): ${windWords(w)}.`,
  windSame: (w, d, at) => `${at ? `${at[0].toUpperCase()}${at.slice(1)}: the` : "The"} wind is checked (${d}): it holds, ${windWords(w)}.`,
  windNew: (w, was, dice, at) => `${at ? `${at[0].toUpperCase()}${at.slice(1)}: the` : "The"} wind is checked (${dice.join(", ")}): it ${STRENGTHS.indexOf(w.strength) > STRENGTHS.indexOf(was) ? "rises" : "drops"} to ${windWords(w)}.`,
  owed: (who, what, why) => `${who} owes ${what} Sail (Skycraft) to ${why}: the flight waits for that roll, in their player's window.`,
  notGiven: (who, why) => `${who}'s Test could not be given (${why}).`,
  leg: ({ v, power, rules, feet, hours, miles, speed, bits = [], used = 0, coal = null }) => `${v} flies ${hrs(hours)} ${rules.fins ? powerWords[power] : "under her engine"} at ${feetWords(feet)}: ${speed} miles an hour${bits.length ? ` (${bits.join(", ")})` : ""}, ${miles} miles.${coal === null ? "" : used > 0 ? ` Coal burned: ${enc(used)}, ${enc(coal)} left.` : " No coal burned."}`,
  tacked: (who, ok) => (ok ? `${who} tacked her across the wind.` : `${who} could not tack her: the side wind gives nothing this watch.`),
  low: (v, coal, hours) => `${v} has ${enc(coal)} of coal left: about ${hrs(hours)} more as she flies now.`,
  out: (v, fins) => (fins ? `${v} is out of coal: the steam and the heat are gone. She comes down to ${feetWords(CRUISE)} and flies on vanes and fins alone, and cannot climb until she takes coal on.` : `${v} is out of coal: she must come down now; how she comes down, and where there is coal, is yours to tell.`),
  ceiling: (v, feet, n) => `${v} cannot pass ${feetWords(feet)} with ${s(n, "Balloon Critical")}: she flies at that height.`,
  noClimb: (v) => `${v} has no coal to heat her gas: she stays at ${feetWords(CRUISE)}.`,
  flown: (hours, more) => `Flown in this call: ${hrs(hours)}. \`pass\` them${more > 0 ? `, then call again with hours: ${r1(more)}` : ""}.`,
  left: (v, left, off) => (left <= 0 ? `${v} is there: the miles are made. Landing is ${call(v, "land: true")}.` : `${r1(left)} miles left${off ? ` (the wind carried her ${off.miles} miles off to ${off.side}: this is the straight line from where she is; what her pilot can see of that is yours to tell)` : ""}.`),
  night: (v, pilot, relief) => `Dusk: ${pilot} has flown ${v} since dawn and nobody aboard can relieve them (table rule, Dustin 2026-12-27: a night watch needs a second pilot). ` +
    `Ask ${pilot}'s player: land or moor for the night (${call(v, "land: true")}), or fly on (${call(v, 'hours: <under way>, night: "on"')}: an Endurance Test each night watch, Fatigued if it fails)${relief ? "" : "; or someone with Sail (Skycraft) takes the wheel (driver: \"<name>\")"}. Never choose for them.`,
  nightOwed: (who) => `${who} owes a Challenging (+0) Endurance Test for the night watch alone at the controls: failed, Fatigued.`,
  nightRolled: (who, ok) => (ok ? `${who} holds through the night watch.` : `${who} failed the Endurance Test for the night watch: Fatigued.`),
  gale: (v, w, pilot, coal) => `A gale: ${windWords(w)} on ${v}. The flight stops here, and the choice is ${pilot}'s player's alone (ask them by name, never choose): ` +
    `land and wait it out (${call(v, 'gale: "land"')}: a Challenging (+0) Sail Test; failed, she rides this watch out); ride it out in the air (${call(v, 'gale: "ride"')}: a Difficult (-10) Sail Test each watch; failed, a Critical on a rolled part and 2d10 feet lost); ` +
    `or turn and run before it (${call(v, 'gale: "run", hours: <under way>')}: no Test, she goes where the wind goes until it drops).${coal ? ` A short dash under a forced engine to a landing place your story has put near: ${call(v, 'gale: "steam", minutes: N')}, ${FORCED_ENC * ROUNDS_A_MINUTE} Enc a minute.` : ""}`,
  galeDown: (who, v) => `${who} brought ${v} down and struck her fragile parts before the gale could harm her. She waits on the ground: ${call(v, "hours: <to wait>")} checks the wind watch by watch.`,
  galeNotDown: (who, v) => `${who} could not bring ${v} down in this wind: she rides this watch out in the air.`,
  held: (who, v, hours) => `${who} held ${v} in the gale for ${hrs(hours)}: no miles made, no harm.`,
  struck: ({ who, v, d100, part, lost, feet }) => `${who} lost her to the gale: a Critical on ${v}'s ${part} (${d100} on the location chart) and ${lost} feet of height gone, ${feetWords(feet)} now. Whether that brings her against treetops or rock is yours to rule.`,
  ran: ({ v, hours, miles, wind, side, left }) => `${v} runs before the gale for ${hrs(hours)}: ${miles} miles ${wind.direction === "side" ? `off to ${side}` : "back the way she came"}${left === null ? "" : `, ${left} miles now lie between her and where she was going`}. (For you alone: what her pilot can see is yours to tell.)`,
  steamed: (v, minutes, used, coal) => `${v} steams into the gale under a forced engine for ${s(minutes, "minute")} and holds her place: ${enc(used)} of coal burned, ${enc(coal)} left.`,
  waited: (v, hours, w) => `${v} waits on the ground for ${hrs(hours)}; the wind is still ${windWords(w)}.`,
  dropped: (v, w) => `The gale has dropped to ${windWords(w)}. ${v} may fly: ${call(v, "hours: <under way>, takeoff: true")}.`,
  askPower: (v, pilot) => `Fins or steam? Ask ${pilot}'s player for this watch, then put it in the call: ${call(v, 'hours: <under way>, power: "fins" | "steam"')}. Never choose for them.`,
  askMinutes: (v) => `How many minutes under the forced engine? ${call(v, 'gale: "steam", minutes: N')}, ${FORCED_ENC * ROUNDS_A_MINUTE} Enc a minute.`,
  askPilot: (v, can) => `Who has the controls of ${v}? ${can.join(", ")} could (Sail (Skycraft)). Ask the players, then name them: ${call(v, 'driver: "<name>"')}. Never choose for them.`,
  heightCoal: (used, coal) => ` Coal burned for her height: ${enc(used)}, ${enc(coal)} left.`,
  noGale: (v) => `There is no gale on ${v} now: the gale's choices wait for one.`,
  crit: {
    hull: (v, n) => `Hull (${n} now): her cargo spills, ${s(n, "Enc")} a Round until it is mended; a repair takes ${REPAIR_MINUTES} minutes, so ${n * REPAIR_ROUNDS} Enc go first. People do not spill. Ask what the players hold on to, then ${call(v, `spill: ${REPAIR_ROUNDS}, hold: <Enc held>`)}.`,
    deck: (v) => `Deck: everyone standing on it owes a Challenging (+0) Athletics Test or takes a Strength ${SPLINTERS} hit from splinters. Say who is on deck: ${call(v, 'deck: "<names>"')}.`,
    engine: (v, n) => `Engine (${n} now): she is a quarter slower for each, and every Sail Test is -${n} SL, until it is mended.`,
    balloon: (v, n, sank) => (n >= 4 ? `Balloon (${n} now): she can hold no height and sinks to the ground. The landing is yours to tell.` : `Balloon (${n} now): she can reach no more than ${feetWords(ceilingOf(n))}${sank ? ", and sinks to it" : ""}.`),
  },
  mendHow: (v, part) => `Mending: \`> Test for <PC>: Trade (Engineering), Difficult, mending ${v}, ${part}\` (${REPAIR_MINUTES} minutes, one of her repairs' worth of material).`,
  spilled: ({ v, rounds, lost, coal, goods, left, hold }) => `${v}'s holed hull spilled ${enc(lost)} in ${s(rounds, "Round")}${hold ? ` (${enc(hold)} held on to)` : ""}: ${enc(coal)} of coal (${enc(left)} left)${goods > 0 ? ` and ${enc(goods)} of her other goods: say what went, and take it off her sheet` : ""}.`,
  noHull: (v) => `${v}'s hull has no Critical on it: nothing spills.`,
  deckOwed: (who) => `${who} owes a Challenging (+0) Athletics Test on the deck: failed, a Strength ${SPLINTERS} hit from splinters.`,
  deckRolled: (who, ok, hurt) => (ok ? `${who} keeps clear of the splinters.` : `${who} is struck by splinters: ${hurt}`),
  deckHit: (who) => `put it on with "> Damage: ${who}, ${SPLINTERS}".`,
  mended: ({ who, v, part, crits, kit }) => `${who} mended ${v}'s ${part} in ${REPAIR_MINUTES} minutes (\`pass\` them): that Critical's effect is undone${broken(crits).length ? `; still broken: ${partList(crits)}` : ""}. Material for ${s(kit.repairs, "more repair")} aboard.`,
  mendFailed: (who, v, part) => `${who} could not mend ${v}'s ${part}: ${REPAIR_MINUTES} minutes gone (\`pass\` them), no material used.`,
  mendWhich: (v, crits) => `${v} has more than one part broken (${partList(crits)}): name it, "mending ${v}, engine".`,
  mendNone: (v, part) => `${v}'s ${part} has no Critical on it: nothing mended.`,
  noMaterial: (v) => `${v} has no material left for a repair: where more is had is your story (${call(v, "repairs: 3")} when she has it).`,
  woundsFailed: (who, v) => `${who} could not mend ${v}: nothing changed on her sheet.`,
  mendStands: (who, v) => `${who}'s repair of ${v} is done already: the reroll changes nothing on her sheet.`,
  gone: "That craft's sheet is gone: the rest is yours to word.",
  next: (v, more) => `Then ${call(v, more)}.`,
  wounds: (who, v, back, now, max) => `${who} mended ${v}: ${back} Wounds back, ${now} of ${max} (a temporary repair, Dwarfs).`,
  coalSet: (v, coal, l) => `${v} carries ${enc(coal)} of coal now. Load: ${l}.`,
  takeoffOwed: (who, v) => `${who} owes an Average (+20) Sail (Skycraft) Test to take off in ${v}: the flight waits for that roll.`,
  tookOff: (who, v, clock) => `${who} took ${v} up: ${feetWords(CRUISE)}${clock ? `, coal for ${clock % 24 === 0 && clock >= 48 ? `${clock / 24} days` : `${clock} hours`} from now` : ""}.`,
  takeoffFail: (who, v) => `${who} failed the take-off Test for ${v}: she stays on the ground. The Dwarfs book leaves the failure to you: a delay, damage to the craft or to the people aboard, or damage to the landing place.`,
  landOwed: (who, v) => `${who} owes an Average (+20) Sail (Skycraft) Test to land ${v}.`,
  landed: (who, v) => `${who} landed ${v}.`,
  landFail: (who, v) => `${who} failed the landing Test for ${v}: she is still in the air. The Dwarfs book leaves the failure to you: a delay, damage to the craft or to the people aboard, or damage to the landing place.`,
  inAir: (v) => `${v} is in the air already.`,
  aloft: (v, feet, coal) => `${v} is in the air at ${feetWords(feet)}${coal === null ? "" : `, ${enc(coal)} of coal aboard`}: give hours: <under way> to fly on.`,
  coalAboard: (coal) => `Coal aboard: ${enc(coal)}, ${hrs(steamHours(coal))} of steam at ${feetWords(CRUISE)} (10 Enc for six hours; more above ${feetWords(FREE_FEET)}).`,
  down: (v) => `${v} is on the ground already.`,
  clockOut: (v, kind) => (kind === "gyro" ? `${v}'s coal is spent: she must land (${call(v, "land: true")}) and take coal on where you say there is some; her next take-off primes it again.` : `${v}'s week of coal is spent: with her engine out, where the wind takes her is yours to tell.`),
  pace: ({ v, speed, hours, power, rules }) => `${v} ${rules.fins ? powerWords[power] : "under her engine"}: ${speed} miles an hour in still air, ${r1(speed * hours)} miles in ${hrs(hours)} (no wind counted).`,
  noRun: (v) => `${v} has no Run: a skycraft flies at its Move in miles an hour (a gyrocopter's burst is its pilot's button, on a map).`,
  noHazard: (v) => `${v} is no river boat: the river's hazards are not hers. A gale is the air's.`,
  ruleZero: "Fins or steam, the height, who takes the wheel, landing and the choice in a gale are the pilot's player's: ask by name, wait, then put the answer in the call.",
  pct: pctWords, first,
};
