// Malus Narrator: boats at sea (sail.js), a part: two boats: a chase, step by step, one boat run into another, one laid alongside
// and boarded, and what a sea fight's Rounds do to their hulls ("Chasing and Racing", "Collisions", "Holed", "Ablaze Conditions"). The space's DM Helper journal keeps them (flags.world.malusSeaJobs), because either boat may
// have no sheet. The sea counts when one of the two is on a voyage: its wind and weather for both, on that boat's heading,
// the strait it is in, and nobody at a sailing boat's tiller without Sail. With neither at sea it is a river's chase.
// sail.js holds the map of the parts and what other files import.
import * as E from "./sail-engine.js";
import * as L from "./sail-lines.js";
import { helperJournalName } from "./space.js";
import { pressing, roundsUntil, shipsBy } from "./boat-engine.js";
import { ASK, CREW, G, TS, ask, away, boatsAtSea, countdown, findBoat, goesBy, handSpec, hullOf, hullState, hurt, lc, noSail, noWay, owes, person, recordFor, refuse, spaceOf, took, voyageOf, whyNot } from "./sail-table.js";

const JOBS = "malusSeaJobs";     // on the space's DM Helper journal: {chase, ram, board}
const journalOf = (space) => G().journal.getName(helperJournalName(space));
const jobs = (space) => ({ chase: null, ram: null, board: null, ...(journalOf(space)?.getFlag?.("world", JOBS) ?? {}) });
async function keepJob(space, key, job) {
  const j = journalOf(space);
  if (!j) throw refuse(`this table has no "${helperJournalName(space)}" journal.`);
  await j.setFlag("world", JOBS, { ...jobs(space), [key]: job });
}
const sheetOf = (s) => (s.boat ? G().actors.get(s.boat) ?? null : null);

// A side: a boat's name (at sea its voyage says who steers it and how), or {boat | name, tiller, how, move, skill}
function side(x, space, ctx, label) {
  const o = typeof x === "object" && x ? x : { boat: x }, name = o.boat ?? o.name;
  if (!name) throw refuse(`${label}: "<a boat>", or {name, move, tiller, skill} for one with no sheet.`);
  const boat = findBoat(name, space), v = voyageOf(boat), how = E.howOf(o.how) ?? v?.how ?? (boat ? goesBy(boat) : "sail");
  const given = Number(o.move) > 0, m = given ? Number(o.move) : boat ? hullOf(boat, how).m : 0;
  if (!(m > 0)) throw refuse(`${(boat && noWay(boat, how)) || `${name} has no Move here.`} ${label}: {name: "${name}", move: 5, tiller, skill: 45} gives her one.`);
  const hand = o.tiller !== undefined ? person(typeof o.tiller === "object" ? o.tiller : { name: o.tiller, skill: o.skill }, space, ctx) : CREW.hand?.(boat) ?? v?.hand ?? (Number(o.skill) > 0 ? { id: null, name: `${name}'s crew`, target: Number(o.skill) } : null);
  if (!hand) throw refuse(`who steers ${name}? ${label}: {boat: "${name}", tiller: "<name>"}, or skill: 45 for a crew with no sheet.`);
  if (away(hand)) throw refuse(`${hand.name}'s player is not in the game, and ${name}'s tests are theirs.`);
  return { name: boat?.name ?? String(name), boat: boat?.id ?? null, hand, how, m, given };
}
// the voyage whose sea the two are on, either side's; null on a river
const seaUnder = (x, y) => voyageOf(sheetOf(x)) ?? voyageOf(sheetOf(y));
function bothSteer(x, y) {
  if (!seaUnder(x, y)) return;
  for (const s of [x, y]) if (noSail(s.hand, s.how)) throw refuse(`${s.hand.name} has no Sail, and nobody without it steers a sailing boat at sea (Sea of Claws): who else has ${s.name}'s tiller?`);
}
const FAIR = { rain: "none", sight: "clear", wind: "light", heat: "mild" };
// one tiller's test -> the line. take: what its result does to the job, when it is rolled at once
async function askTiller(space, s, sea, { step, side: k, manoeuvre = false, spec, what, take }) {
  const as = { hand: s.hand, hands: voyageOf(sheetOf(s))?.hands ?? [], how: s.how, weather: sea?.weather ?? FAIR, strait: sea?.strait ?? null, snagged: false };
  const g = await ask(s.hand, { ...handSpec(sheetOf(s), as, { manoeuvre, sea: !!sea }), ...spec }, { step, side: k, space }, as);
  if (g.state === "rolled") { take(g.result); return took({ name: `${s.hand.name} for ${s.name}` }, spec.why, g.result); }
  if (g.state === "owed") return `${owes(s.hand, g, `${s.name}'s ${what}`)}.`;
  throw refuse(`${s.name}'s test could not be given (${whyNot(g)}).`);
}

// ---------------------------------------------------------------- a sea fight's Rounds
// n of them for these hulls: fires burn, holes let the sea in, by boat-wreck.js (which leaves alone one whose Rounds a fight on a
// map counts) -> lines
export async function passRounds(boats, n) {
  const lines = [];
  for (const b of boats) { const x = b ? await globalThis.MalusBoat?.rounds?.(b, n) : ""; if (x) lines.push(x); }
  return lines;
}
const sunk = (s) => { const b = sheetOf(s); return !!b && hullState(b).sunk; };
// the two ships of a boarding | null: a ship gone down lies alongside nobody
const heldIn = (space) => { const b = jobs(space).board; return b && ![b.by, b.into].some(sunk) ? b : null; };
// one of the two burns, or was told she goes down next: no step of ten Rounds until that is over
const slow = (...sides) => sides.some((s) => { const b = sheetOf(s); return !!b && pressing(hullState(b)); });
const rounds = (n) => `${n} Round${n === 1 ? "" : "s"}`;
// op round with no whirlpool: the Rounds of a fight that is no chase, for the ships in a boarding, those named, or those at sea
export async function fightRounds(space, a) {
  const held = heldIn(space), asked = Math.min(10, Math.max(1, Math.trunc(Number(a.rounds)) || 1));
  if (jobs(space).chase) throw refuse('a chase is on and counts its own Rounds: sail {op: "chase"} is the next step.');
  const named = [].concat(a.boat ?? []).map((name) => findBoat(name, space) ?? (() => { throw refuse(`no boat's sheet of this table is called "${name}".`); })());
  const all = named.length ? named : held ? [held.by, held.into].map(sheetOf).filter(Boolean) : boatsAtSea(space);
  if (all.some((b) => globalThis.MalusBoat?.inFight?.(b))) throw refuse("the fight on the map counts their Rounds, on the tracker: nothing to count here.");
  const hurting = all.filter((b) => { const st = hullState(b); return !st.sunk && (pressing(st) || shipsBy(st, true) > 0 || st.fill > 0); });
  if (!hurting.length) throw refuse('nothing at sea goes by the Round now: no ship burns or fills. A whirlpool starts with sail {op: "sight", hazard: "whirlpool"}; a chase goes on with {op: "chase"}.');
  const n = Math.min(asked, ...hurting.map((b) => (pressing(hullState(b)) ? 1 : roundsUntil(hullState(b), hullOf(b, "sail").t)))), lines = await passRounds(hurting, n);
  return `${rounds(n)} on${n < asked ? ` of the ${asked}, for a ship burns or is about to go down: stop here` : ""}. ${lines.join(" ") || "The water in them is where it was."}`;
}

// ---------------------------------------------------------------- op board: one ship laid alongside another
const shipName = (x) => String(typeof x === "object" && x ? x.boat ?? x.name ?? "" : x ?? "");
export async function board(space, a) {
  const now = heldIn(space), chase = jobs(space).chase;
  if (a.end !== undefined) {
    if (!now) throw refuse("no ship is being boarded.");
    await keepJob(space, "board", null);
    return `${now.by.name} and ${now.into.name} are clear of each other${typeof a.end === "string" ? `: ${a.end}` : ""}.`;
  }
  if (now) { if (a.by || a.into) throw refuse(`${now.by.name} lies alongside ${now.into.name} already: {op: "board", end: "<why>"} first.`); return boarding(now); }
  if (!shipName(a.by) || !shipName(a.into)) throw refuse('sail board needs by and into: the ship that boards, and the ship boarded.');
  if (chase) throw refuse(`they are ${chase.distance * 10} yards apart: the chase goes on to distance 0 first, or {op: "chase", end: "<why>"} when the other lets them come alongside.`);
  const job = Object.fromEntries(["by", "into"].map((k) => { const b = findBoat(shipName(a[k]), space); return [k, { name: b?.name ?? shipName(a[k]), boat: b?.id ?? null }]; }));
  if (job.by.name === job.into.name) throw refuse("a ship cannot board herself.");
  for (const s of [job.by, job.into]) if (sunk(s)) throw refuse(`${s.name} has gone down.`);
  await keepJob(space, "board", job);
  return boarding(job);
}
const boarding = (job) => { const crews = [job.by, job.into].map((s) => ({ name: s.name, crew: CREW.count?.(sheetOf(s)) ?? null })); const her = sheetOf(job.into); return L.boarding(job.by.name, job.into.name, crews, { sheet: !!her, map: E.deckOf(job.into.name, her?.prototypeToken?.name) }); };
// the ship this one is held against | null (boat-wreck.js: the Rounds of the fight on either deck are both ships')
export function alongside(boat) {
  const j = boat ? heldIn(spaceOf(boat)) : null, other = j && [[j.by, j.into], [j.into, j.by]].find(([s]) => s.boat === boat.id)?.[1];
  return other ? sheetOf(other) : null;
}
export const inChase = (space, boat) => { const c = jobs(space).chase; return !!c && [c.q.boat, c.p.boat].includes(boat.id); };
// a ship whose voyage is over lies alongside nobody
export async function partFrom(boat, space) { const j = jobs(space).board; if (j && [j.by.boat, j.into.boat].includes(boat.id)) await keepJob(space, "board", null); }

// ---------------------------------------------------------------- op chase
// her Move at this step of a chase: her sheet's as she is now (the water in her, a mast gone), or the one the DM gave her; with what
// the wind they both run in makes of it (nobody tacks; sails down in a gale, she only drives)
function chaseSpeed(s, sea) {
  const b = s.given ? null : sheetOf(s), m = b ? hullOf(b, s.how).m : s.m;
  return sea ? E.leg({ m, how: s.how, wind: sea.weather.wind, rel: E.windOn(sea.heading, sea.wind).rel }).m : m;
}
export async function chase(space, a, ctx) {
  const now = jobs(space).chase;
  if (a.end !== undefined) {
    if (!now) throw refuse("no chase is on.");
    await endChase(space, now);
    return `The chase is over${typeof a.end === "string" ? `: ${a.end}` : ""}.`;
  }
  if (a.quarry === undefined && a.pursuer === undefined) {
    if (!now) throw refuse('a chase needs quarry, pursuer, distance (tens of yards) or yards, water: ' + E.WATER_WORDS + ', and reach, the distance at which either can touch the other.');
    return chaseGo(space, now);
  }
  if (now) throw refuse(`${now.p.name} is after ${now.q.name} already: sail {op: "chase"} is the next step, {op: "chase", end: "why"} ends it.`);
  const q = side(a.quarry, space, ctx, "quarry"), p = side(a.pursuer, space, ctx, "pursuer"), sea = seaUnder(q, p);
  bothSteer(q, p);
  const held = heldIn(space);
  if (held && [q, p].some((s) => [held.by.name, held.into.name].includes(s.name))) throw refuse(`${held.by.name} lies alongside ${held.into.name}: {op: "board", end: "<why>"} first.`);
  const distance = Number(a.distance) > 0 ? Number(a.distance) : Math.round(Number(a.yards) / 10), water = E.waterOf(a.water ?? "open");
  if (!(distance > 0)) throw refuse("how far apart? distance in tens of yards, or yards.");
  if (!water) throw refuse(`water is ${E.WATER_WORDS}.`);
  const difficulty = a.difficulty ?? E.handling({ wind: sea?.weather.wind, sight: sea?.weather.sight, seas: a.seas }).difficulty;
  const c = { ...E.chaseOn({ quarry: q.name, pursuer: p.name, distance, water, reach: a.reach ?? 10 }), q, p, slow: slow(q, p), difficulty, got: { q: null, p: null }, asked: false };
  await keepJob(space, "chase", c);
  await countdown(chaseName(c), c.distance, c.water, space);
  return `${p.name} is after ${q.name}, ${c.distance * 10} yards behind. ${c.water * 10} yards and they are away. ${E.chaseTimes(c) > 1 ? `Each step is ten Rounds until they are ${c.reach * 10} yards apart` : `Each step is a Round${c.slow ? ", for a ship burns or is going down" : ""}`}.\n${await chaseGo(space, c)}`;
}
const chaseName = (c) => `${c.pursuer} after ${c.quarry}`;
async function endChase(space, c) {
  await keepJob(space, "chase", null);
  await countdown(chaseName(c), null, 0, space);
  await TS()?.dropOwed?.({ asker: ASK, scope: "sea chase" });
  for (const s of [c.q, c.p]) await CREW.giveUp?.(s.boat, "chase");
}
async function chaseGo(space, c) {
  // a step still waited for comes first: nothing is rolled for either side before it is in
  const late = c.asked ? [...(TS()?.owed?.({ asker: ASK, scope: "sea chase", space }) ?? []).map((e) => e.name), ...[c.q, c.p].flatMap((s) => CREW.waits?.(s.boat) ?? [])] : [];
  if (late.length) throw refuse(`${L.and([...new Set(late)])} still owe${late.length === 1 ? "s" : ""} this step's Boat Handling test.`);
  const lines = [], sea = seaUnder(c.q, c.p);
  Object.assign(c, { got: { q: null, p: null }, slow: slow(c.q, c.p) });
  for (const k of ["q", "p"]) {
    lines.push(await askTiller(space, c[k], sea, { step: "chase", side: k, what: "Boat Handling test", take: (r) => { c.got[k] = r.sl; },
      spec: { difficulty: c.difficulty, why: k === "q" ? "getting away" : "closing on them", scope: "sea chase" } }));
  }
  c.asked = c.got.q == null || c.got.p == null;
  if (!c.asked) lines.push(await chaseDone(space, c)); else await keepJob(space, "chase", c);
  return lines.join("\n");
}
async function chaseDone(space, c) {
  const sea = seaUnder(c.q, c.p);
  const r = E.chaseStep(c, { quarry: { m: chaseSpeed(c.q, sea), sl: c.got.q }, pursuer: { m: chaseSpeed(c.p, sea), sl: c.got.p } });
  const hurts = (await passRounds([c.q, c.p].map(sheetOf), r.times)).map((x) => `\n${x}`).join(""), down = [c.q, c.p].filter(sunk);
  const n = { ...c, distance: r.c.distance, rounds: r.c.rounds, got: { q: null, p: null }, asked: false, slow: slow(c.q, c.p) };
  if (r.end || down.length) {
    await endChase(space, c);
    if (down.length) return `After ${rounds(r.c.rounds)} the chase is over: ${L.and(down.map((s) => s.name))} went down, ${r.c.distance * 10} yards from ${c.q === down[0] ? c.pursuer : c.quarry}.${hurts}`;
    return `${r.end === "caught" ? `After ${rounds(r.c.rounds)}: boats alongside. ${c.pursuer}'s side says what it does: board (sail {op: "board", by, into}), ram (sail {op: "ram"}) or run past.` : `After ${rounds(r.c.rounds)} ${c.quarry} is ${r.c.distance * 10} yards off and away.`}${hurts}`;
  }
  await keepJob(space, "chase", n);
  await countdown(chaseName(n), n.distance, n.water, space);
  return `After ${rounds(n.rounds)} they are ${n.distance * 10} yards apart (${n.distance <= n.reach ? "each side can touch the other: every Round now has its shots and its tests" : `${n.water * 10} is away`}). sail {op: "chase"} is the next ${E.chaseTimes(n) > 1 ? "ten Rounds" : "Round"}.${hurts}`;
}
// a tiller's owed test of the chase is rolled
export async function chaseRolled(space, k, result) {
  const c = await recordFor(() => jobs(space).chase, (x) => x.asked);
  if (!c) return "The chase is over: it changes nothing.";
  c.got[k] = result.sl;
  if (c.got.q == null || c.got.p == null) { await keepJob(space, "chase", c); return `${c[c.got.q == null ? "q" : "p"].hand.name}'s test is still to come.`; }
  return chaseDone(space, c);
}
// the chase or the boarding in one line for the DM; "" with none
export function chaseLine(space) {
  const c = jobs(space).chase, b = heldIn(space);
  if (b) return `At sea, ${b.by.name} lies alongside ${b.into.name}, boarded: sail {op: "board", end: "<why>"} parts them.`;
  return c ? `At sea, a chase: ${c.p.name} ${c.distance * 10} yards behind ${c.q.name}, ${c.water * 10} is away; sail {op: "chase"} is the next step.` : "";
}

// how two boats of a chase lie to each other, for their guns (ship-guns.js) -> {yards, side: of the first} | null
export function chaseFacts(space, boat, other) {
  const c = jobs(space).chase, me = c && ["q", "p"].find((k) => c[k].boat === boat.id);
  if (!me || !lc(c[me === "q" ? "p" : "q"].name).includes(lc(other))) return null;
  return { yards: c.distance * 10, side: me === "q" ? "stern" : "bow" };
}

// ---------------------------------------------------------------- op ram: one boat into another
// where: the part of the struck boat; steer: what each tiller tries, by the players' own word
const WANT = { worse: "worse", harder: "worse", ram: "worse", softer: "softer", soften: "softer", less: "softer" };
export async function ram(space, a, ctx) {
  if (jobs(space).ram && !a.by) throw refuse("the ramming's Manoeuvre tests are owed.");
  if (!a.by || !a.into) throw refuse('sail ram needs by and into (boats), where: "amidships" | "stern" | "bow", headOn or away when so, and steer: {by: "worse" | "softer", into: ...} for a tiller that tries to worsen or soften it.');
  const by = side(a.by, space, ctx, "by"), into = side(a.into, space, ctx, "into"), sea = seaUnder(by, into), steers = [], lines = [];
  bothSteer(by, into);
  for (const [k, s] of [["by", by], ["into", into]]) {
    if (a.steer?.[k] === undefined) continue;
    const want = WANT[lc(a.steer[k])];
    if (!want) throw refuse('steer is "worse" or "softer".');
    steers.push({ k, want, sl: null, name: s.name });
  }
  const job = { by, into, struck: /mid/.test(lc(a.where)) ? "amidships" : /stern|behind/.test(lc(a.where)) ? "stern" : null, headOn: !!a.headOn, away: !!a.away, steers };
  for (const x of steers) {
    lines.push(await askTiller(space, job[x.k], sea, { step: "ram", side: x.k, manoeuvre: true, what: `Manoeuvre test ${x.want === "worse" ? "to strike harder" : "to soften it"}`,
      take: (r) => { x.sl = r.ok ? r.sl : 0; }, spec: { difficulty: a.difficulty ?? "challenging", why: x.want === "worse" ? "to strike them harder" : "to soften the blow" } }));
  }
  if (steers.some((x) => x.sl == null)) await keepJob(space, "ram", job); else lines.push(await crash(space, job));
  return lines.join("\n");
}
export async function ramRolled(space, k, result) {
  const job = await recordFor(() => jobs(space).ram, (x) => x.steers.some((y) => y.k === k));
  if (!job) return "";
  job.steers.find((x) => x.k === k).sl = result.ok ? result.sl : 0;
  if (job.steers.some((x) => x.sl == null)) { await keepJob(space, "ram", job); return "The other tiller's test is still to come."; }
  return crash(space, job);
}
async function crash(space, job) {
  await keepJob(space, "ram", null);
  const at = (s) => { const b = sheetOf(s), h = b ? hullOf(b, s.how) : null; return { m: s.m, t: h?.t ?? 0, w: h?.w ?? 0, ram: !!h?.ram }; };
  const r = E.collide({ from: at(job.by), into: at(job.into), headOn: job.headOn, struck: job.struck, away: job.away, steer: job.steers.map((x) => ({ want: x.want, sl: x.sl })) });
  const lines = [`${job.by.name} runs into ${job.into.name}${job.headOn ? ", head on" : job.struck ? `, ${job.struck === "stern" ? "at the stern" : "amidships"}` : ""}.`];
  for (const [s, hit] of [[job.into, r.into], [job.by, r.from]]) {
    const b = sheetOf(s);
    if (b && !hit.damage && hullOf(b, s.how)?.ram) { lines.push(L.MAP.spared(s.name)); continue; }
    lines.push(b ? await hurt(b, hit.damage, { ap: hit.ap, why: "a collision" }) : `${s.name}, which has no sheet, takes ${hit.damage} Damage in the Hull${hit.ap ? ` (${hit.ap} Armour Points at the stern)` : ""}.`);
  }
  return lines.join(" ");
}
