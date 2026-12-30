// Malus Narrator: journeys by air, in Foundry (airship journeys #148, Build 1; brief project-files/briefs/airship-journeys.md).
// The rules are air-engine.js (pure, tools/test/air-engine.test.mjs); this file is their hands. sky.js starts it (initSky)
// and hands it over as MalusSky.journey; the DM Helper's "travel" asks here when by: names a skycraft:
//   - plan    who has the controls and who could relieve them, who is aboard, her load, and on fins and on steam the miles an
//             hour, the hours, the watches, the days and the coal; a gyrocopter's hops; a War Balloon's week.
//   - stage   flies the hours watch by watch from the game clock's hour: the wind (both dice at the start, then the d10 at
//             dawn, midday, dusk and midnight), a test only where the book asks (to tack; in a gale), the miles, the coal.
//             It stops at the first thing the table must meet (a test owed, a gale, coal out, a night watch with no second
//             pilot, a Critical, the miles made) and says how many hours were flown, so the DM can `pass` them and go on.
//   - the DM's own words in the same call: coal (how much is aboard), takeoff, land, gale ("land" | "ride" | "run" |
//     "steam"), night ("on"), spill (the hull's), deck (who stands on it), repairs (material aboard).
//   - mend    a "mending <craft>, <part>" test's result (vehicle-own.js asks): one Critical's effect undone.
// Her state is on her ACTOR (flags.world.malusAir), so a journey needs no map; coal is the item "Coal" on her sheet, its
// Encumbrance the count. A PC's test is owed in their player's window and its result comes back to onSail in the table GM's
// window; an NPC's is rolled now. Dice are thrown in the open (vehicle-wreck.js throwOpen: the PC step's forced dice too).
// Rule Zero: fins or steam, the height, who takes the wheel, landing and the choice in a gale are the pilot's player's. Code
// never chooses one: the DM asks, waits, and puts the answer in the call. Campaign-neutral: no scene, actor or player name.
// Proved in the PC step (dm-kit/build-test/mounts/test-air-journey.mjs).
import * as E from "./air-engine.js";
import * as Aboard from "./aboard.js";
import { throwOpen, hurt } from "./vehicle-wreck.js";
import { initAirFight } from "./air-fight.js";   // Build 2: the same craft in a fight

const S = E.S;
const G = () => globalThis.game;
const tests = () => globalThis.MalusTests;
const lc = (s) => String(s ?? "").trim().toLowerCase().replace(/^the\s+/, "");
const num = (x) => Number(x?.value ?? x) || 0;
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const H = 3600;
const ASKER = "air_sail";
const sheetOf = (uuid) => { try { return globalThis.fromUuidSync?.(uuid) ?? null; } catch { return null; } };
const namesIn = (x) => [].concat(x ?? []).flatMap((s) => String(s).split(/\s*,\s*|\s+and\s+/)).map((s) => s.trim()).filter(Boolean);
let K = null, Sky = null;            // mount.js's kit; sky.js's own hands (what a craft is, its token up and down)
let Fight = null;                    // air-fight.js: a hit's part, Criticals, fire, a crash (Build 2)
const has = (x) => x !== undefined && x !== null && x !== "";

// ---------------------------------------------------------------- the craft meant
const flagOf = (a) => a?.flags?.world?.[E.FLAG] ?? null;
const namesOf = (x) => (x.v ? Sky.vehicleNames(x.v) : [x.a?.flags?.world?.malusSky?.sheet, x.a?.name].filter(Boolean).join(" / "));
const rulesOf = (x) => E.journeyOf({ names: namesOf(x), motive: x.a?.system?.details?.motivePower?.value ?? x.a?.system?.details?.motivepower?.value ?? "", move: num(x.a?.system?.details?.move) });
// the skycraft of this space: those on the players' map, then the sheets kept in the world (a bought one; one the DM cast)
function crafts(space) {
  const here = [...(G().scenes.active?.tokens ?? [])].filter((t) => t.actor?.type === "vehicle" && !K.gone(t)).map((t) => ({ a: t.actor, v: t, name: t.name, alt: t.actor.name }));
  const own = (a) => !!a.flags?.world?.malusSky || !!flagOf(a) || /\bcast$/i.test(String(a.folder?.name ?? ""));
  const kept = G().actors.filter((a) => a.type === "vehicle" && own(a) && !a.getFlag?.("world", "buildBin") && !here.some((h) => h.a?.id === a.id)).map((a) => ({ a, v: null, name: a.name }));
  return [...here, ...kept].filter((x) => K.spaceOf(x.a) === space && rulesOf(x));
}
// the things ({name}) a name means: that very name, else her sheet's very name (a token may wear another), else those that start with it, else those that hold it
function byName(things, name) {
  const n = lc(name);
  for (const fits of [(x) => lc(x.name) === n, (x) => lc(x.alt) === n, (x) => lc(x.name).startsWith(n), (x) => lc(x.name).includes(n)]) { const hits = n ? things.filter(fits) : []; if (hits.length) return hits; }
  return [];
}
// is this journey by air? (the DM Helper asks before it takes the road or the river)
// exact: only her very name (the DM Helper asks so when a river boat answers to the same words)
export const takes = (by, space = "campaign", exact = false) => { try { return !!by && (exact ? crafts(space).some((x) => lc(x.name) === lc(by) || lc(x.alt) === lc(by)) : byName(crafts(space), by).length > 0); } catch { return false; } };

// ---------------------------------------------------------------- who is aboard, her coal, her load
const skillsOf = (a) => [...(a?.itemTypes?.skill ?? [...(a?.items ?? [])].filter((i) => i.type === "skill"))].map((s) => ({ name: s.name, adv: num(s.system?.advances) }));
const sailOf = (a) => Sky.engine.sailAdvances(skillsOf(a));
const nameOf = (a) => (K.playsPC(a) ? E.S.first(a.name) : a?.name ?? "someone");
const coalItem = (a) => [...(a?.items ?? [])].find((i) => /^coal$/i.test(String(i.name ?? "").trim())) ?? null;
const encOf = (i) => (i?.system?.encumbrance === undefined ? 0 : num(i.system.encumbrance) * (i.system?.quantity === undefined ? 1 : Math.max(0, num(i.system.quantity))));
const coalOn = (a) => encOf(coalItem(a));
const goodsOn = (a) => [...(a?.items ?? [])].reduce((n, i) => n + encOf(i), 0);
async function setCoal(a, n) {
  const i = coalItem(a), enc = Math.max(0, Math.round(n));
  if (i) await i.update({ "system.encumbrance.value": enc, "system.quantity.value": 1 });
  else if (enc > 0) await a.createEmbeddedDocuments("Item", [{ name: "Coal", type: "trapping", system: { encumbrance: { value: enc }, quantity: { value: 1 }, trappingType: { value: "misc" } } }]);
}
const loadOf = (a, people) => E.loadOf({ goods: goodsOn(a), people, crew: 0, carries: num(a?.system?.status?.carries) || num(a?.system?.status?.carries?.max), given: a?.system?.status?.encumbrance ?? null });

// x: {a, v, name}; o: the DM Helper's call. -> {error} | the craft as a journey needs her: {a, v, name, rules, st, folk:
// [actors], pilot, pilots: [those aboard with Sail (Skycraft), the one at the controls first], load}
const FLIES = ["hours", "miles", "power", "feet", "takeoff", "land", "gale", "night", "minutes"];
function rigFor(x, { pcs = [], aboard = null, driver = null, folk: given = null, idle = false } = {}) {
  const { a, v, name } = x, rules = rulesOf(x), st = E.stateOf(flagOf(a));
  if (v && Sky.up(v) && !st.up) Object.assign(st, { up: true, down: null, feet: Math.max(1, Math.round(Aboard.elev(v) * 3)) });   // she took off on the map
  const on = v ? Aboard.people(v).map((t) => t.actor).filter(Boolean) : [], crew = st.crew.map((id) => G().actors.get(id)).filter(Boolean);
  const pool = [...new Set([...pcs, ...on, ...crew, ...[...(G().scenes.active?.tokens ?? [])].map((t) => t.actor).filter((p) => p && p.type !== "vehicle"), ...G().actors.filter((p) => p.type !== "vehicle" && K.spaceOf(p) === K.spaceOf(a))])];
  const find = (n) => byName(pool, n)[0] ?? null;
  let folk = given;
  if (!folk) {
    const names = lc(aboard) === "all" ? [] : namesIn(aboard), lost = names.find((n) => !find(n));
    if (lost) return { error: `nobody called "${lost}" is on this journey` };
    folk = [...new Set([...(names.length ? names.map(find) : pcs), ...on, ...crew])];
  }
  // idle: a call that flies nothing (her coal, a fire, a Critical, Rounds counted: the DM's own book-keeping) asks no pilot's skill
  const hand = namesIn(driver)[0] ?? null, one = hand ? find(hand) : null, named = idle && one && sailOf(one) <= 0 ? null : one;
  if (hand && !one) return { error: `nobody called "${hand}" goes with ${name}` };
  if (named && sailOf(named) <= 0) return { error: S.noSail(nameOf(named), name).replace(/\.$/, "") };
  if (named && !folk.includes(named)) folk = [named, ...folk];
  const can = folk.filter((p) => sailOf(p) > 0).sort((p, q) => sailOf(q) - sailOf(p));
  const at = named ?? (v ? Aboard.driver(v)?.actor : null) ?? G().actors.get(st.pilot) ?? null, pilot = at && can.includes(at) ? at : can[0] ?? null;
  // picked: nobody was named or sits at her controls, so code took the best: a plan may show them, a flight may not (Rule Zero)
  // party: the PCs a call put aboard (kept on her flag: with no map, a crash asks them; Build 2)
  return { a, v, name, rules, st, folk, pilot, picked: !!pilot && pilot !== at, pilots: pilot ? [pilot, ...can.filter((p) => p !== pilot)] : [], load: loadOf(a, folk.length),
    party: !given && (pcs.length || aboard) ? folk.filter((p) => K.playsPC(p)).map((p) => p.id) : null };
}
function rig(by, o = {}) {
  const all = crafts(o.space ?? "campaign"), hits = byName(all, by);
  if (hits.length !== 1) return { error: hits.length ? S.many(by, hits.map((x) => x.name)) : S.none(by, all.map((x) => x.name)) };
  return rigFor(hits[0], { ...o, idle: !FLIES.some((k) => o[k] !== undefined && o[k] !== null && o[k] !== "" && o[k] !== false) });
}
// her state, written whole (every key, so a merge leaves nothing stale)
async function save(r) {
  const st = r.st;
  await r.a.update({ [`flags.world.${E.FLAG}`]: { up: st.up, down: st.down, feet: st.feet, power: st.power, wind: st.wind, crits: st.crits, left: st.left, off: st.off, kit: st.kit, burned: st.burned, at: st.at, steamed: st.steamed,
    said: st.said, night: st.night, pilot: r.kept ? st.pilot : r.pilot?.id ?? st.pilot, crew: r.kept ? st.crew : r.folk.filter((p) => !K.playsPC(p)).map((p) => p.id), fires: st.fires, rigging: st.rigging, party: r.party ?? st.party } });
}
const now = () => num(G()?.time?.worldTime);
const weighs = (r) => r.rules.coal === "weight";
const coalLeft = (r) => E.coalLeft({ coal: coalOn(r.a), burned: r.st.burned });

// ---------------------------------------------------------------- the plan
// -> {error} | {air: true, line}: dm-helper.js travelStages words the rest. miles given: code keeps what is left of them
export async function plan(by, { miles = 0, ...o } = {}) {
  const r = rig(by, o), far = num(miles);
  if (r.error) return r;
  if (far > 0) { Object.assign(r.st, { left: far, off: null }); await save(r); }
  const coal = coalLeft(r);
  return { air: true, line: S.plan({ v: r.name, sheet: r.rules.sheet, pilot: r.pilot ? nameOf(r.pilot) : null, relief: r.pilots.slice(1).map(nameOf), aboard: r.folk.map(nameOf), load: S.load(r.load),
    plan: E.planOf({ rules: r.rules, miles: far, coal, engine: r.st.crits.engine }), miles: far, coal, rules: r.rules, crits: r.st.crits, kit: r.st.kit }) };
}

// ---------------------------------------------------------------- tests and dice
// key: air-engine.js TESTS. A PC's is owed in their player's window (data rides with it to onSail); an NPC's is rolled now.
async function give(r, who, key, data = {}, over = {}) {
  const t = tests();
  if (!t?.giveTest) return { state: "failed", why: "the test engine is not loaded in the table's window (press F5 there)" };
  const sail = (over.skill ?? E.TESTS[key]?.skill) === E.SAIL && !over.characteristic, sl = sail ? E.sailSL({ load: r.load.penalty, engine: r.st.crits.engine }) : 0;
  const base = { ...E.TESTS[key], ...over }, spec = { ...base, why: `${base.why} (${r.name})`, ...(sl ? { slBonus: sl } : {}) };
  const got = (await (K.playsPC(who) ? t.giveTest(who, { ...spec, asker: ASKER, data: { ...data, key, craft: r.a.uuid, name: r.name, folk: r.folk.map((p) => p.uuid), who: who.uuid } }) : t.rollNPC(who, spec))) ?? { state: "failed", why: "no answer" };
  return got;
}
const whyNot = (got) => (got.state === "away" ? "their player is not in the game" : got.why ?? "no reason given");
const d10 = (r, what) => throwOpen("1d10", what, r.name);

// ---------------------------------------------------------------- the wind, rolled in the open
async function windFor(t, w) {
  const st = t.r.st, due = E.windDue(st.wind, w.watch);
  if (!due) return;
  if (due === "first") {
    const a = await d10(t.r, "The wind's strength"), b = await d10(t.r, "The wind's direction");
    st.wind = { strength: E.strengthAt(a), direction: E.directionAt(b), at: w.watch };
    t.lines.push(S.windFirst(st.wind, [a, b]));
    return;
  }
  const n = await d10(t.r, "Does the wind change? (on a 1)");
  if (n !== 1) { st.wind = { ...st.wind, at: w.watch }; t.lines.push(S.windSame(st.wind, n, w.starts)); return; }
  const way = await d10(t.r, "Lighter (1 to 5) or stronger"), dir = await d10(t.r, "The wind's direction"), was = st.wind.strength;
  st.wind = { strength: E.windShift(was, 1, way), direction: E.directionAt(dir), at: w.watch };
  t.lines.push(S.windNew(st.wind, was, [n, way, dir], w.starts));
}

// ---------------------------------------------------------------- up and down, with no map needed
async function goUp(t) {
  const { r } = t, st = r.st;
  Object.assign(st, { up: true, down: null, feet: E.CRUISE, said: null, ...(r.rules.coal === "clock" ? { steamed: 0 } : {}) });
  try { if (r.v && !Sky.up(r.v)) await Sky.rise(r.v, Math.round(E.CRUISE / 3), nameOf(r.pilot)); } catch (e) { console.warn("Malus air | her token's height", e); }
  t.lines.push(S.tookOff(nameOf(r.pilot), r.name, r.rules.clock));
}
async function goDown(t, why = null) {
  const { r } = t;
  Object.assign(r.st, { up: false, down: why, feet: 0 });
  try { if (r.v && Sky.up(r.v)) await Sky.fall(r.v, nameOf(r.pilot)); } catch (e) { console.warn("Malus air | her token's height", e); }
}
// -> true: she is in the air and the flight may go on
async function takeoffNow(t) {
  const { r } = t;
  if (r.st.up) { t.lines.push(S.inAir(r.name)); return true; }
  if (E.sinks(r.st.crits.balloon)) { t.lines.push(S.onGround(r.name, "sunk")); return false; }
  const got = await give(r, r.pilot, "takeoff", t.data());
  if (got.state === "owed") { t.lines.push(S.takeoffOwed(nameOf(r.pilot), r.name)); return false; }
  if (got.state !== "rolled") { t.lines.push(S.notGiven(nameOf(r.pilot), whyNot(got))); return false; }
  if (!got.result.ok) { t.lines.push(S.takeoffFail(nameOf(r.pilot), r.name)); return false; }
  await goUp(t);
  return true;
}
async function landNow(t) {
  const { r } = t;
  if (!r.st.up) { t.lines.push(S.down(r.name)); return; }
  const got = await give(r, r.pilot, "land", t.data());
  if (got.state === "owed") { t.lines.push(S.landOwed(nameOf(r.pilot), r.name)); return; }
  if (got.state !== "rolled") { t.lines.push(S.notGiven(nameOf(r.pilot), whyNot(got))); return; }
  if (!got.result.ok) { t.lines.push(S.landFail(nameOf(r.pilot), r.name)); return; }
  await goDown(t);
  t.lines.push(S.landed(nameOf(r.pilot), r.name));
}

// ---------------------------------------------------------------- one stretch of flight
// burns coal off her sheet -> true when it ran out in this
async function burnCoal(r, enc) {
  if (!weighs(r) || !(enc > 0)) return false;
  const b = E.burn({ coal: coalOn(r.a), burned: r.st.burned }, enc);
  await setCoal(r.a, b.coal);
  r.st.burned = b.burned;
  return b.out;
}
// the miles and the coal of w.hours at this wind -> true: the flight stops here
async function flyLeg(t, w, tacked) {
  const { r } = t, st = r.st, wind = r.rules.wind ? st.wind : null, pct = E.windPct(wind, tacked);
  const L = E.leg({ rules: r.rules, power: st.power, feet: st.feet, engine: st.crits.engine, pct, hours: w.hours, coal: coalLeft(r), steamed: st.steamed });
  let h = L.hours, miles = L.miles, used = L.used, there = false;
  if (st.left !== null && L.mph > 0 && miles >= st.left - 1e-6) { h = Math.min(h, r2(st.left / L.mph)); miles = r1(st.left); used = r2(L.rate * h); there = true; }
  await burnCoal(r, used);
  if (r.rules.coal === "clock") st.steamed = r2(st.steamed + h);
  st.at = Math.round(w.at + h * H);
  t.flown = r2(t.flown + h);
  if (st.left !== null) st.left = Math.max(0, r1(st.left - miles));
  if (h > 0) st.off = null;   // the way left is the straight line from where she is: the gale's drift is told once
  const bits = [wind ? `${E.windWords(wind)}: ${S.pct(pct)}` : "", st.crits.engine ? `${st.crits.engine} Engine Critical${st.crits.engine === 1 ? "" : "s"}` : ""].filter(Boolean);
  if (h > 0) t.lines.push(S.leg({ v: r.name, power: st.power, rules: r.rules, feet: st.feet, hours: h, miles, speed: L.mph, bits, used, coal: weighs(r) ? coalLeft(r) : null }));
  if (there) return true;
  if (L.out) {
    if (weighs(r)) { Object.assign(st, { power: "fins", feet: Math.min(st.feet, E.CRUISE) }); t.lines.push(S.out(r.name, true)); }
    else t.lines.push(S.clockOut(r.name, r.rules.kind));
    return true;
  }
  if (weighs(r) && L.rate > 0 && st.said !== "low" && coalLeft(r) <= L.rate * E.WATCH) { st.said = "low"; t.lines.push(S.low(r.name, coalLeft(r), r1(coalLeft(r) / L.rate))); }
  return false;
}

// ---------------------------------------------------------------- what breaks
async function crit(t, part) {
  const { r } = t, st = r.st, was = st.feet, C = E.critOn(st, part);
  Object.assign(st, { crits: C.crits, feet: C.feet });
  t.lines.push(S.crit[part](r.name, C.crits[part], C.feet < was), S.mendHow(r.name, part));
  if (C.sunk) await goDown(t, "sunk");
}
// a failed test in a gale: a Critical on a rolled part and 2d10 feet of height lost
async function rideSays(t, w, who, ok) {
  const { r } = t, st = r.st;
  st.at = Math.round(w.at + w.hours * H);
  t.flown = r2(t.flown + w.hours);
  const high = E.heightCoal(st.feet) * w.hours, had = coalLeft(r), out = weighs(r) && high > 0 && had > 0 ? await burnCoal(r, high) : false;
  const burned = weighs(r) && high > 0 && had > 0 ? S.heightCoal(r1(Math.min(high, had)), coalLeft(r)) : "";
  if (out) st.feet = Math.min(st.feet, E.CRUISE);
  if (ok) { t.lines.push(`${S.held(who, r.name, w.hours)}${burned}`); if (out) t.lines.push(S.out(r.name, true)); return true; }
  if (burned) t.lines.push(burned.trim());
  const d100 = await throwOpen("1d100", "The location chart", r.name), feet = await throwOpen("2d10", "Height lost", r.name);
  const R = E.rideOut({ ok: false, d100, feet, wind: st.wind, height: st.feet });
  st.feet = R.feet;
  t.lines.push(S.struck({ who, v: r.name, d100, part: R.part, lost: R.lost, feet: R.feet }));
  await crit(t, R.part);
  return false;
}

// ---------------------------------------------------------------- a gale: the pilot's player's choice, in the call
// -> true: the flight goes on to the next watch
async function galeWatch(t, w) {
  const { r } = t, st = r.st, who = nameOf(r.pilot);
  if (!t.choice) { t.lines.push(S.gale(r.name, st.wind, who, weighs(r) && coalLeft(r) > 0)); return false; }
  if (t.choice === "run") {
    if (st.wind.direction === "side" && !st.off) t.side ??= await d10(r, "Carried off to port (1 to 5) or starboard");
    const R = E.runBefore({ rules: r.rules, power: st.power, engine: st.crits.engine, hours: w.hours, wind: st.wind, left: st.left, die: t.side ?? 1, off: st.off });
    const out = await burnCoal(r, E.coalRate({ power: st.power, feet: st.feet }) * w.hours);
    if (r.rules.coal === "clock") st.steamed = r2(st.steamed + w.hours);
    Object.assign(st, { left: R.left, at: Math.round(w.at + w.hours * H), ...(R.off ? { off: R.off } : {}) });
    t.flown = r2(t.flown + w.hours);
    t.lines.push(S.ran({ v: r.name, hours: w.hours, miles: R.miles, wind: st.wind, side: R.side, left: R.left }));
    if (out) { Object.assign(st, { power: "fins", feet: Math.min(st.feet, E.CRUISE) }); t.lines.push(S.out(r.name, true)); return false; }
    return true;
  }
  if (t.choice === "land") {
    const got = await give(r, r.pilot, "galeLand", t.data(w));
    if (got.state === "owed") { t.lines.push(S.owed(who, "a Challenging (+0)", E.TESTS.galeLand.why)); return false; }
    if (got.state !== "rolled") { t.lines.push(S.notGiven(who, whyNot(got))); return false; }
    if (got.result.ok) { await goDown(t, "gale"); t.lines.push(S.galeDown(who, r.name)); return false; }
    t.lines.push(S.galeNotDown(who, r.name));
    t.choice = "ride";
  }
  const got = await give(r, r.pilot, "ride", t.data(w));
  if (got.state === "owed") { t.lines.push(S.owed(who, "a Difficult (-10)", E.TESTS.ride.why)); return false; }
  if (got.state !== "rolled") { t.lines.push(S.notGiven(who, whyNot(got))); return false; }
  return rideSays(t, w, who, got.result.ok);
}
// on the ground through a gale: the wind checked watch by watch until it drops
async function waitOut(t, watches, hours) {
  const { r } = t, st = r.st;
  if (!(hours > 0)) { t.lines.push(S.onGround(r.name, "gale")); return; }
  let waited = 0;
  for (const w of watches) {
    await windFor(t, w);
    if (!E.isGale(st.wind)) { st.down = null; t.lines.push(S.dropped(r.name, st.wind)); return; }
    st.at = Math.round(w.at + w.hours * H);
    waited = r2(waited + w.hours);
  }
  t.lines.push(S.waited(r.name, waited, st.wind));
}

// ---------------------------------------------------------------- a lone pilot at night (Dustin's table rule)
async function nightWatch(t, w) {
  const { r } = t, st = r.st, who = nameOf(r.pilot);
  if (t.o.night !== "on") { t.lines.push(S.night(r.name, who, false)); return false; }
  if (st.night === w.watch) return true;
  st.night = w.watch;
  const got = await give(r, r.pilot, "night", { stay: true });
  if (got.state === "owed") t.lines.push(S.nightOwed(who));
  else if (got.state !== "rolled") t.lines.push(S.notGiven(who, whyNot(got)));
  else t.lines.push(await nightSays(r.pilot, got.result.ok));
  return true;
}
async function nightSays(p, ok) {
  if (!ok) { try { await p.addCondition("fatigued"); } catch (e) { console.warn("Malus air | Fatigued", e); } }
  return S.nightRolled(nameOf(p), ok);
}

// ---------------------------------------------------------------- the flight, watch by watch
// t: {r, o, lines, flown, choice, data}
async function fly(t, hours) {
  const { r, o } = t, st = r.st, clock = Math.max(now(), st.at), off = t.off;
  const watches = (from, h) => E.watchesIn(from - off, h).map((w) => ({ ...w, at: w.at + off }));
  if (!st.up) { if (st.down === "gale") await waitOut(t, watches(clock, hours), hours); else t.lines.push(S.onGround(r.name, st.down)); return; }
  if (weighs(r)) {
    const h = E.heightFor(o.feet ?? st.feet, { balloon: st.crits.balloon, coal: coalLeft(r) });
    if (h.why === "ceiling") t.lines.push(S.ceiling(r.name, h.feet, st.crits.balloon));
    if (h.why === "coal") t.lines.push(S.noClimb(r.name));
    st.feet = h.feet;
    // fins or steam is the pilot's player's, each call (an NPC pilot keeps what she flew on)
    if (!o.power && hours > 0 && t.choice !== "steam" && K.playsPC(r.pilot)) { t.lines.push(S.askPower(r.name, nameOf(r.pilot))); return; }
    st.power = o.power ? (lc(o.power) === "steam" ? "steam" : "fins") : st.power;
    if (st.power === "steam" && !(coalLeft(r) > 0)) { st.power = "fins"; t.lines.push(S.out(r.name, true)); return; }
  } else Object.assign(st, { power: "steam", feet: Math.max(1, Math.round(num(o.feet) || st.feet)) });
  if (t.choice === "steam") {
    if (!E.isGale(st.wind) || !weighs(r)) { t.lines.push(S.noGale(r.name)); return; }
    if (!(num(o.minutes) > 0)) { t.lines.push(S.askMinutes(r.name)); return; }
    const minutes = Math.max(1, Math.round(num(o.minutes))), want = E.forcedCoal(minutes), had = coalLeft(r), out = await burnCoal(r, Math.min(want, had)) || want > had;
    st.at = clock + minutes * 60;
    t.lines.push(S.steamed(r.name, minutes, r1(Math.min(want, had)), coalLeft(r)));
    if (out) { Object.assign(st, { power: "fins", feet: Math.min(st.feet, E.CRUISE) }); t.lines.push(S.out(r.name, true)); }
    return;
  }
  // a gale's answer with no hours: the watch she is in
  const far = hours > 0 ? hours : t.choice ? r2((E.watchAt(clock - off) + 1) * E.WATCH - (clock - off) / H) : 0;
  for (const w of watches(clock, far)) {
    if (r.rules.wind) await windFor(t, w);
    const wind = r.rules.wind ? st.wind : null;
    if (t.choice && !E.isGale(wind)) { t.lines.push(S.noGale(r.name)); break; }
    if (E.isGale(wind)) { if (await galeWatch(t, w)) continue; break; }
    if (E.needsRelief(w.night, r.pilots.length) && !(await nightWatch(t, w))) break;
    let tacked = false;
    if (E.needsTack(wind)) {
      const who = nameOf(r.pilot), got = await give(r, r.pilot, "tack", t.data(w));
      if (got.state === "owed") { t.lines.push(S.owed(who, "a Challenging (+0)", `${E.TESTS.tack.why} (${E.windWords(wind)})`)); break; }
      if (got.state !== "rolled") { t.lines.push(S.notGiven(who, whyNot(got))); break; }
      tacked = !!got.result.ok;
      t.lines.push(S.tacked(who, tacked));
    }
    if (await flyLeg(t, w, tacked)) break;
  }
  closing(t, hours);
}
function closing(t, hours) {
  const st = t.r.st;
  if (t.flown > t.told) t.lines.push(S.flown(r2(t.flown - t.told), st.up && !(st.left !== null && st.left <= 0) ? Math.max(0, r2(hours - t.flown)) : 0));
  if (st.left !== null && st.up) t.lines.push(S.left(t.r.name, st.left, st.off));
}
const tripOf = (r, o, flown = 0) => {
  // told: the hours an earlier answer already gave the DM to `pass`; off: the calendar's midnight in the game clock's seconds
  const t = { r, o, lines: [], flown, told: flown, off: num(o.off), choice: ["land", "ride", "run", "steam"].includes(lc(o.gale)) ? lc(o.gale) : null, side: null };
  // what an owed test carries to its result: the call, the watch it waits in, the hours flown before it
  t.data = (w = null) => ({ w, flown: t.flown, o: { hours: num(o.hours), power: o.power ?? null, feet: o.feet ?? null, night: o.night ?? null, gale: t.choice, off: t.off } });
  return t;
};

// ---------------------------------------------------------------- the DM's own words in a call
async function coalSays(t, word) {
  const { r } = t, add = /^\s*\+/.test(String(word)), n = Math.max(0, Math.round(num(String(word).replace(/[^\d.]/g, ""))));
  await setCoal(r.a, add ? coalOn(r.a) + n : n);
  Object.assign(r.st, { said: null, ...(add ? {} : { burned: 0 }) });
  r.load = loadOf(r.a, r.folk.length);
  t.lines.push(S.coalSet(r.name, coalLeft(r), S.load(r.load)));
}
async function spillSays(t) {
  const { r, o } = t, hull = r.st.crits.hull;
  if (!hull) { t.lines.push(S.noHull(r.name)); return; }
  const coal = coalOn(r.a), rounds = Math.max(0, Math.round(num(o.spill))), hold = Math.max(0, num(o.hold));
  const R = E.spill({ hull, rounds, coal, goods: goodsOn(r.a) - coal, hold });
  await setCoal(r.a, coal - R.coal);
  if (R.coal >= coal) r.st.burned = 0;
  t.lines.push(S.spilled({ v: r.name, rounds, lost: R.lost, coal: R.coal, goods: R.goods, left: coalLeft(r), hold }));
}
const tokenOf = (a) => [...(G().scenes.active?.tokens ?? [])].find((x) => x.actor === a || (x.actorLink && x.actorId === a.id)) ?? null;
async function splinters(p) {
  const td = tokenOf(p);
  let harm = null;
  try { harm = td ? await hurt(td, `${E.SPLINTERS}, roll, splinters`) : null; } catch (e) { console.warn("Malus air | splinters", e); }
  return S.deckRolled(nameOf(p), false, harm ?? S.deckHit(p.name));
}
async function deckSays(t, names) {
  const { r } = t, pool = [...r.folk, ...G().actors.filter((p) => p.type !== "vehicle" && K.spaceOf(p) === K.spaceOf(r.a))];
  for (const n of namesIn(names)) {
    const p = byName(pool, n)[0];
    if (!p) { t.lines.push(`Nobody called "${n}" is aboard ${r.name}.`); continue; }
    const got = await give(r, p, "deck", { stay: true });
    if (got.state === "owed") t.lines.push(S.deckOwed(nameOf(p)));
    else if (got.state !== "rolled") t.lines.push(S.notGiven(nameOf(p), whyNot(got)));
    else t.lines.push(got.result.ok ? S.deckRolled(nameOf(p), true) : await splinters(p));
  }
}

// ---------------------------------------------------------------- a Stage, or any call on the way
// hours: under way; power: "fins" | "steam"; feet; takeoff, land: true; gale: "land" | "ride" | "run" | "steam" (minutes);
// night: "on"; coal: Enc aboard ("+N" adds); spill: Rounds (hold: Enc held on to); deck: names; repairs: N; fire: "<part> N";
// crit: "<part>" | "roll"; rounds: N Round ends of her fires and her spill with no fight on -> the lines
export async function stage(by, o = {}) {
  const r = rig(by, o);
  if (r.error) return [`By air: ${r.error}.`];
  const t = tripOf(r, o), hours = Math.max(0, num(o.hours));
  try {
    if (o.coal !== undefined && o.coal !== null && o.coal !== "" && weighs(r)) await coalSays(t, o.coal);
    if (o.repairs !== undefined && o.repairs !== null) r.st.kit = { ...r.st.kit, repairs: Math.max(0, Math.round(num(o.repairs))) };
    if (Fight && (has(o.fire) || has(o.crit) || has(o.rounds))) await Fight.says(t);   // a fire, a Critical or Rounds by the DM's word (Build 2)
    else if (o.spill) await spillSays(t);
    else if (o.deck) await deckSays(t, o.deck);
    else if (!r.pilot) t.lines.push(S.noPilot(r.name));
    else if (r.picked && K.playsPC(r.pilot) && (hours > 0 || o.takeoff || o.land || t.choice)) t.lines.push(S.askPilot(r.name, r.pilots.map(nameOf)));
    else if (o.land && !t.choice && r.st.up && r.rules.wind && E.isGale(r.st.wind)) { t.choice = "land"; await fly(t, 0); }
    else if (o.land && !t.choice) await landNow(t);
    else if ((!o.takeoff || (await takeoffNow(t))) && (hours > 0 || t.choice || !t.lines.length)) await fly(t, hours);
  } finally { await save(r); if (t.after) await t.after(); }
  return t.lines.length ? t.lines : [r.st.up ? S.aloft(r.name, r.st.feet, weighs(r) ? coalLeft(r) : null) : S.onGround(r.name, r.st.down)];
}
// an owed test came back (the table GM's window): what it made of the flight rides on the DM's result line
async function onSail({ entry, actor, result }) {
  const d = entry?.data ?? {}, a = sheetOf(d.craft), ok = !!result?.ok;
  if (Fight?.KEYS.has(d.key)) return Fight.onTest({ d, actor, ok });
  if (d.key === "night") return nightSays(actor, ok);
  if (d.key === "deck") return ok ? S.deckRolled(nameOf(actor), true) : splinters(actor);
  if (!a) return S.gone;
  const v = [...(G().scenes.active?.tokens ?? [])].find((x) => x.actor === a) ?? null;
  const r = rigFor({ a, v, name: d.name ?? a.name }, { folk: (d.folk ?? []).map(sheetOf).filter(Boolean), driver: null });
  if (r.error) return `${r.error}.`;
  r.pilot = actor;
  r.pilots = [actor, ...r.pilots.filter((p) => p !== actor)];
  const o = d.o ?? {}, t = tripOf(r, { ...o, gale: o.gale }, num(d.flown)), who = nameOf(actor), more = Math.max(0, r2(num(o.hours) - num(d.flown)));
  const again = (extra) => S.next(r.name, [more > 0 ? `hours: ${more}` : "hours: <under way>", extra].filter(Boolean).join(", "));
  try {
    if (d.key === "takeoff") { if (ok) { await goUp(t); t.lines.push(again()); } else t.lines.push(S.takeoffFail(who, r.name)); }
    else if (d.key === "land") { if (ok) { await goDown(t); t.lines.push(S.landed(who, r.name)); } else t.lines.push(S.landFail(who, r.name)); }
    else if (!r.st.up) t.lines.push(S.onGround(r.name, r.st.down));
    else if (d.key === "tack") { t.lines.push(S.tacked(who, ok)); await flyLeg(t, d.w, ok); closing(t, num(o.hours)); }
    else if (d.key === "galeLand") {
      if (ok) { await goDown(t, "gale"); t.lines.push(S.galeDown(who, r.name)); }
      else { t.lines.push(S.galeNotDown(who, r.name)); t.choice = "ride"; const got = await give(r, actor, "ride", t.data(d.w)); t.lines.push(got.state === "owed" ? S.owed(who, "a Difficult (-10)", E.TESTS.ride.why) : S.notGiven(who, whyNot(got))); }
    } else if (d.key === "ride") { await rideSays(t, d.w, who, ok); closing(t, num(o.hours)); }
  } finally { await save(r); }
  return t.lines.join(" ");
}

// ---------------------------------------------------------------- hours at a pace, a Run, the river's hazards
export async function pace(by, { hours = 0, power = null, ...o } = {}) {
  const r = rig(by, o);
  if (r.error) return [`By air: ${r.error}.`];
  const p = r.rules.fins ? (power ? (lc(power) === "steam" ? "steam" : "fins") : r.st.power) : "steam";
  return [S.pace({ v: r.name, speed: E.mph({ rules: r.rules, power: p, engine: r.st.crits.engine }), hours: num(hours), power: p, rules: r.rules })];
}
export const run = async (by) => [S.noRun(by)];
export const hazard = async (by) => [S.noHazard(by)];

// ---------------------------------------------------------------- mending (vehicle-own.js mend asks, the table GM's window)
// "mending <craft>, <part>": a passed test undoes one Critical's effect, with one repair's worth of her material; with no
// part broken it is the live temporary repair, 1d10 + SL Wounds back (Dwarfs, Vehicle Rules). -> null: no skycraft is meant
const mends = new Map();             // the mender -> what their last test did, for a Fortune reroll of it
export async function mend({ who, id = who, vehicle = "", ok, sl = 0, space = "campaign", again = false, notes = [] } = {}) {
  const words = lc(vehicle), x = crafts(space).filter((c) => words.startsWith(lc(c.name)) || lc(c.name).startsWith(words.split(",")[0].trim())).sort((p, q) => q.name.length - p.name.length)[0];
  if (!x || !words) return null;
  const r = rigFor(x, { folk: [] }), st = r.st, last = again ? mends.get(id) : null, bad = E.broken(st.crits);
  if (last?.craft === x.a.uuid && last.ok) return S.mendStands(who, r.name);
  mends.set(id, { craft: x.a.uuid, ok: !!ok });
  if (!bad.length) {
    if (!ok) return S.woundsFailed(who, r.name);
    const w = x.a.system?.status?.wounds ?? {}, max = num(w.max), die = await throwOpen("1d10", "Mending: 1d10 + SL Wounds back", r.name), was = num(w), left = Math.min(max, was + Math.max(0, die + num(sl)));
    await x.a.update({ "system.status.wounds.value": left });
    return S.wounds(who, r.name, left - was, left, max);
  }
  const part = E.partOf(words.includes(",") ? words.slice(words.indexOf(",")) : words.slice(lc(r.name).length)) ?? [].concat(notes ?? []).map(E.partOf).find(Boolean) ?? (bad.length === 1 ? bad[0] : null);
  if (!part) return S.mendWhich(r.name, st.crits);
  if (!st.crits[part]) return S.mendNone(r.name, part);
  if (st.kit.repairs <= 0) return S.noMaterial(r.name);
  if (!ok) return S.mendFailed(who, r.name, part);
  Object.assign(st, { crits: E.mended(st, part), kit: { ...st.kit, repairs: st.kit.repairs - 1 }, ...(part === "balloon" && st.down === "sunk" ? { down: null } : {}) });
  r.folk = st.crew.map((c) => G().actors.get(c)).filter(Boolean);
  await save(r);
  return S.mended({ who, v: r.name, part, crits: st.crits, kit: st.kit });
}

// ---------------------------------------------------------------- a map opened with her in the air
async function onCanvas() {
  if (!K?.tableGM()) return;
  for (const c of globalThis.canvas?.scene?.tokens ?? []) {
    try {
      if (c.actor?.type !== "vehicle" || !Sky.isCraft(c) || Sky.up(c)) continue;
      const st = E.stateOf(flagOf(c.actor));
      if (st.up) await Sky.rise(c, Math.max(1, Math.round(st.feet / 3)), null);
    } catch (e) { console.warn("Malus air | a craft in the air on this map", e); }
  }
}

// she was landed on a map (sky.js fall: a player's Land button, a DM's Move line): her journey's state says so too
export async function landed(c) {
  try { const f = flagOf(c?.actor); if (f?.up) await c.actor.update({ [`flags.world.${E.FLAG}.up`]: false, [`flags.world.${E.FLAG}.feet`]: 0, [`flags.world.${E.FLAG}.down`]: null }); }
  catch (e) { console.warn("Malus air | landed on a map", e); }
}

// an airship's take-off on a map: her coal by weight, for the pilot's line (sky.js rise)
export function coalLine(c) {
  try { const x = { a: c.actor, v: c, name: c.name }; return rulesOf(x)?.coal === "weight" ? S.coalAboard(E.coalLeft({ coal: coalOn(c.actor), burned: E.stateOf(flagOf(c.actor)).burned })) : ""; } catch { return ""; }
}

// ---------------------------------------------------------------- wiring (sky.js initSky)
// hands: {engine, isCraft, up, vehicleNames, rise(c, yards, pilot), fall(c, pilot)}
export function initAir(kit, hands) {
  K = kit;
  Sky = hands;
  try { tests()?.onResult?.(ASKER, onSail); } catch (e) { console.warn("Malus air | the journey's tests", e); }
  try { Fight = initAirFight({ K, Sky, crafts, byName, rigFor, save, rulesOf, weighs, coalOn, coalLeft, goodsOn, setCoal, burnCoal, give, whyNot, nameOf, splinters, goDown, tokenOf }); }
  catch (e) { console.error("Malus air | fights in the air failed to load", e); }
  if (!initAir.done) { initAir.done = true; globalThis.Hooks?.on?.("canvasReady", () => { onCanvas().catch((e) => console.warn("Malus air | canvas", e)); }); }
  return { build: E.BUILD, engine: E, takes, plan, stage, pace, run, hazard, mend, landed, stateOf: (a) => E.stateOf(flagOf(a)), coalOn, fight: Fight };
}
