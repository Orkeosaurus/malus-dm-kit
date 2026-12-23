// Malus Narrator: journeys by road in a cart, wagon or coach, in Foundry (driven vehicles #131, Build 1; brief
// project-files/briefs/driven-vehicles.md, "Journeys by road"). The rules are vehicle-drive.js (pure). The DM Helper's
// "travel" asks here (MalusVehicle.road), with by: a vehicle's name, or "coach" for a public one:
//   - plan   who sets the pace, whether the Stages halve, who drives, who is aboard and who goes beside it.
//   - stage  the Stage's Drive Test: none on a good road for a driver with Drive; one with no Drive, on a bad road or in
//            rain or worse (Dustin 2026-12-23).
//   - pace   hours at a trot or a canter: each animal of its team by mount.js's own limits.
//   - run    miles at a Run: the driver's Test each mile, 10 harder each time, to the first failure; then each animal's
//            Endurance in the open (Enemy in Shadows, "Vehicle Speeds").
// A PC's Test is owed in their player's window and its result comes back to onStage and onRun in the table GM's window; an
// NPC's is rolled now. At -6 SL the Vehicle Mishap table is rolled in the open and what stays broken goes on the vehicle's
// sheet; the Wounds and the falls it names are the DM's lines (Build 2 takes them over). Nobody is put aboard by a journey:
// who rides is who sat on it last, or who the DM names after their players said so. Campaign-neutral.
import * as V from "./vehicle-drive.js";
import * as ME from "./mount-engine.js";
import * as Aboard from "./aboard.js";
import * as Land from "./vehicle.js";
import { openTable } from "./fight-harm.js";
import { strip } from "./fight-lines.js";
import { difficultyKey, difficultyText } from "./tests-engine.js";

const G = () => globalThis.game;
const S = V.S;
const first = ME.first;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const num = (x) => Number(x?.value ?? x) || 0;
const tests = () => globalThis.MalusTests;
const moveOf = (a) => num(a?.system?.details?.move ?? 4);
const T = { rows: [], dice: [] };      // the PC step's: Vehicle Mishap rolls and d10s to come
let K = null;

const stateOf = (a) => V.stateOf(Land.flagOf(a));
const named = (a) => (K.playsPC(a) ? first(a.name) : a?.name ?? "someone");
const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "nobody");

// ---------------------------------------------------------------- the vehicle meant, and who goes with it
// every land vehicle of this space: the ones a PC owns, and those standing on the players' map -> [{a, v: its token | null}]
function all(space) {
  const scene = G().scenes.active;
  const here = [...(scene?.tokens ?? [])].filter((t) => Land.isLand(t) && !K.gone(t)).map((t) => ({ a: t.actor, v: t, name: t.name }));
  const kept = G().actors.filter((a) => a.type === "vehicle" && Land.flagOf(a).owner && !a.getFlag?.("world", "buildBin") && !here.some((h) => h.a?.id === a.id)).map((a) => ({ a, v: null, name: a.name }));
  return [...here, ...kept].filter((x) => x.a && K.spaceOf(x.a) === space);
}
const byName = (things, name) => {
  const n = lc(name).replace(/^the\s+/, "");
  for (const fits of [(x) => lc(x.name) === n, (x) => lc(x.name).startsWith(n), (x) => lc(x.name).includes(n)]) { const hits = n ? things.filter(fits) : []; if (hits.length) return hits; }
  return [];
};
// by: a vehicle's name | "coach"; pcs: the travellers; aboard: "all" | names (who rides this time); driver: a name
// -> {error} | {public, name, ...} | {name, a, v, spec, harm, team, hands, aboard, beside, driver, skilled, load, journey}
export function rigOf(by, { pcs = [], space = "campaign", aboard = null, driver = null } = {}) {
  if (V.publicCoach(by)) return { public: true, name: V.PUBLIC.coach.name, journey: V.journeyOf({ animals: [V.PUBLIC.coach] }) };
  const hits = byName(all(space), by);
  if (hits.length !== 1) {
    const known = (hits.length ? hits : all(space)).map((x) => x.name);
    return { error: hits.length ? `${hits.length} vehicles answer to "${by}" (${known.join(", ")}): name one` : `there is no vehicle "${by}" here${known.length ? ` (there is ${list(known)})` : ""}; "coach" is a public one` };
  }
  const { a, v, name } = hits[0], st = stateOf(a), spec = Land.specOf(a), folk = V.byPeople(spec);
  if (Land.flagOf(a).owner && st.state === "left") return { error: `${name} was left ${st.place || "behind"}: its owner's player presses Bring first` };
  if (st.harm === "broken" || st.harm === "crashed") return { error: S.harm(name, st.harm) };
  const kept = (ids) => ids.map((id) => G().actors.get(id)).filter(Boolean), live = (tokens, ids) => (tokens?.length ? tokens.map((t) => t.actor).filter(Boolean) : kept(ids));
  const names = aboard === null || aboard === undefined || lc(aboard) === "all" ? [] : [].concat(aboard).flatMap((s) => String(s).split(/\s*,\s*|\s+and\s+/)).filter(Boolean), lost = names.find((n) => !byName(pcs, n).length);
  if (lost) return { error: `nobody called "${lost}" is on this journey` };
  const said = names.length ? names.map((n) => byName(pcs, n)[0]) : lc(aboard) === "all" ? [...pcs] : null;
  const on = said ?? live(v ? Aboard.people(v) : null, st.aboard);
  let who = driver ? byName([...pcs, ...on, ...[...(G().scenes.active?.tokens ?? [])].map((t) => t.actor).filter(Boolean)], driver)[0] : (v ? Aboard.driver(v)?.actor : null) ?? G().actors.get(st.driver) ?? null;
  if (driver && !who) return { error: `nobody called "${driver}" goes with ${name}` };
  if (folk) who = null;
  const riders = who && !on.some((x) => x.id === who.id) ? [who, ...on] : on;
  const mount = (p) => { const m = globalThis.MalusMount?.mountFor?.(p); return m ? { who: first(p.name), move: moveOf(m), on: m.name } : { who: first(p.name), move: moveOf(p), on: null }; };
  const team = folk ? [] : live(v ? Land.teamOf(v) : null, st.team), walk = pcs.filter((p) => !riders.some((x) => x.id === p.id));
  const hands = !folk ? [] : live(v ? Land.handsOf(v) : null, []).length ? Land.handsOf(v).map((t) => t.actor) : walk.filter((p) => !globalThis.MalusMount?.mountFor?.(p)).slice(0, spec.max);
  const pull = folk ? hands : team;
  if (pull.length < spec.min) return { error: folk ? S.tooFewHands(name, pull.length, spec.min) : S.noTeam(name, pull.length, spec.min) };
  const beside = walk.filter((p) => !hands.some((h) => h.id === p.id)).map(mount), asPull = (x) => ({ name: folk ? named(x) : x.name, move: moveOf(x) });
  return { name, a, v, spec, folk, harm: st.harm, team, hands, aboard: riders, beside, driver: who, skilled: !!who && Land.drives(who),
    load: V.loadOf({ goods: Land.goodsEnc(a), people: riders.length, carries: Land.carriesOf(a) }), journey: V.journeyOf({ animals: folk ? [] : team.map(asPull), bearers: folk ? hands.map(asPull) : [], beside }) };
}

// ---------------------------------------------------------------- the plan
// -> {error} | {move, who, halve, public, line}
export function plan(by, o = {}) {
  const r = rigOf(by, o);
  if (r.error) return r;
  const j = r.journey;
  if (r.public) return { ...j, public: true, line: `By a public coach (Move ${j.move}, Core p. 262): its own drivers take the reins, and no Test is the party's. The fare: shop {op: "bill", to, fare: {by: "coach", miles}} ("coach top" for a seat outside).` };
  const bits = [`${j.who} set${r.folk && r.hands.length > 1 ? "" : "s"} the pace at Move ${j.move}, ${j.move} miles an hour at a walk`,
    r.folk ? `at the handles: ${list(r.hands.map(named))}` : `in harness: ${list(r.team.map((x) => x.name))}`,
    `aboard: ${list(r.aboard.map(named))}`, r.beside.length ? `beside it: ${list(r.beside.map((b) => `${b.who} ${b.on ? `on ${b.on}` : "on foot"}`))}` : ""].filter(Boolean);
  const reins = r.folk ? "" : r.driver ? ` ${named(r.driver)} has the reins${r.skilled ? "" : " with no advances in Drive: a Drive Test every Stage"}.` : ` Nobody has had the reins yet: ask who drives, then give driver: "<name>".`;
  return { ...j, line: `By ${r.name}: ${bits.join("; ")}.${reins} Load ${V.loadWords(r.load)}.${r.harm === "damaged" ? " It is damaged: a walk at most until it is mended." : ""}${r.beside.some((b) => !b.on) ? ` Whoever walks beside it may ride: once their player says so, aboard: "all" or their names.` : ""}` };
}

// ---------------------------------------------------------------- a driver's Test on the road
// the load's -SL is counted on the driver's own sheet, as in a fight (vehicle.js askDrive)
async function drive(r, { why, difficulty = "challenging", modifier = 0, asker, data = {} }) {
  const t = tests();
  if (!t?.giveTest) return { state: "failed", why: "the test engine is not loaded in this window" };
  const spec = { skill: "Drive", difficulty, modifier, slBonus: r.load.penalty, why: S.driveTestWhy(r.name, why) };
  return (await (K.playsPC(r.driver) ? t.giveTest(r.driver, { ...spec, asker, data: { ...data, why, vehicle: r.a.uuid } }) : t.rollNPC(r.driver, spec))) ?? { state: "failed", why: "no answer" };
}
const notGiven = (r, got) => `${named(r.driver)}'s Drive Test could not be given (${got.state === "away" ? "their player is not in the game" : got.why ?? "no reason given"}).`;
const vehicleBy = (uuid) => { try { const a = globalThis.fromUuidSync?.(uuid); if (a?.system) return a; } catch { /* gone */ } return [...all("campaign"), ...all("sandbox")].map((x) => x.a).find((a) => a.uuid === uuid) ?? null; };

// Vehicle Mishap (Enemy in Shadows), rolled in the open; Damaged, Broken and Crashed stay on its sheet until it is mended
async function mishap(a, fast) {
  let got = T.rows.shift() ?? null;
  if (!got) { try { const r = await openTable(G().wfrp4e?.tables, "vehiclemishap"); got = r ? { roll: r.roll, text: strip([r.name, r.result ?? r.text].filter(Boolean).join(": ")) } : null; } catch (e) { console.warn("Malus vehicle | mishap table", e); } }
  if (!got) return "At -6 SL a Vehicle Mishap is due, and the table could not be rolled: DM Helper, table {name: \"Vehicle Mishaps\"}.";
  const m = V.mishapOf(got.text, { fast, roll: got.roll });
  if (!m) return `Vehicle Mishap (rolled ${got.roll}): ${got.text}. Read it and run it.`;
  const was = stateOf(a).harm;
  if (m.harm && V.HARMS.indexOf(m.harm) > V.HARMS.indexOf(was)) await a.update({ [`flags.world.${V.FLAG}`]: { ...Land.flagOf(a), harm: m.harm } });
  return `Vehicle Mishap (rolled ${got.roll}): ${m.name}. ${V.MISHAP_SAYS[m.key]}`;
}

// ---------------------------------------------------------------- a Stage
// road: "good" | "bad"; weather: the drawn word; difficulty: the DM's own for this road -> the lines for the DM
export async function stage(by, { road = "good", weather = "", difficulty = "challenging", stage: k = null, ...o } = {}) {
  const r = rigOf(by, o);
  if (r.error) return [`By vehicle: ${r.error}.`];
  if (r.public) return ["By a public coach: its own drivers see to the road, and no Test is the party's."];
  if (r.folk) return [`By ${r.name}: carried or pushed at a walk, no Drive Test.`];
  const t = V.stageTest({ skilled: r.skilled, road, weather });
  if (!r.driver) return [`Nobody has the reins of ${r.name}: ask who drives, then give driver: "<name>" (no Test on a good road for someone with Drive; one a Stage for anyone else, on a bad road, or in rain or worse).`];
  if (!t) return [`${named(r.driver)} drives ${r.name}: a good road and a driver who knows the work, so no Test.`];
  const got = await drive(r, { why: t.why, difficulty, asker: "vehicle_stage", data: { stage: k } });
  if (got.state === "owed") return [`${named(r.driver)} drives ${r.name} and owes a ${difficultyText({ difficulty: difficultyKey(difficulty) }) || "Challenging (+0)"} Drive Test for this Stage (${t.why}): it is in their player's window.`];
  if (got.state !== "rolled") return [notGiven(r, got)];
  return [await stageSays(r.a, r.name, named(r.driver), t.why, got.result)];
}
async function stageSays(a, name, who, why, result) {
  if (result?.ok) return `${who}'s Drive Test (${why}) holds: ${name} keeps the road.`;
  const sl = num(result?.sl);
  return `${who} failed the Drive Test (${why}, ${sl} SL): it costs ${name} time, and you say how (a wheel in a ditch, an hour lost).${sl <= -6 ? ` ${await mishap(a, false)}` : ""}`;
}
const onStage = async ({ entry, actor, result }) => { const d = entry?.data ?? {}, a = vehicleBy(d.vehicle); return stageSays(a, a?.name ?? "the vehicle", first(actor?.name), d.why, result); };

// ---------------------------------------------------------------- hours at a trot or a canter
// drawMishap: the DM Helper's Riding Mishaps -> lines
export async function pace(by, { pace: p = "walk", hours = 0, rests = 0, drawMishap = null, ...o } = {}) {
  const r = rigOf(by, o);
  if (r.error) return [`By vehicle: ${r.error}.`];
  if (r.public) return [`A public coach goes at its own Move ${r.journey.move} (Core p. 262): its horses are changed on the way, and no Test is the party's.`];
  if (p !== "walk" && r.folk) return [`${r.name} is carried or pushed by people: a walk is all it does (Enemy in Shadows).`];
  if (p !== "walk" && r.harm === "damaged") return [`${r.name} is damaged: a walk at most until it is mended (driven faster it breaks).`];
  if (r.folk) return [`${r.name} goes at a walk, ${r.journey.move} miles an hour: ${Math.round(r.journey.move * hours * 10) / 10} miles in ${hours} h.`];
  const lines = (await globalThis.MalusMount?.pace?.({ animals: r.team, move: r.journey.move, how: "in harness", pace: p, hours, rests, drawMishap })) ?? [];
  if (p === "canter") lines.push(`A canter in harness is a Run: ${r.driver ? named(r.driver) : "the driver"} owes a Drive Test every mile of it too: travel {run: <miles>, by: "${r.name}"}.`);
  return lines;
}

// ---------------------------------------------------------------- miles at a Run
export async function run(by, { miles = 0, ...o } = {}) {
  const r = rigOf(by, o), n = Math.min(20, Math.max(0, Math.round(Number(miles) || 0)));
  if (r.error) return [`By vehicle: ${r.error}.`];
  if (r.public) return ["A public coach is driven by its own people: whether they run the horses is your story, with no Test of the party's."];
  if (!n) return ["travel run: give the miles (run: 3)."];
  if (r.folk) return [`${r.name} is carried or pushed by people: a walk is all it does (Enemy in Shadows).`];
  if (r.harm === "damaged") return [`${r.name} is damaged: a walk at most until it is mended (driven faster it breaks).`];
  if (!r.driver) return [`Nobody has the reins of ${r.name}: ask who drives, then give driver: "<name>".`];
  return [`${r.name} at a Run, ${n} mile${n === 1 ? "" : "s"}, ${r.journey.move * 2} miles an hour (Enemy in Shadows: a Challenging (+0) Drive Test every mile, 10 harder for each mile already run):`, ...(await runFrom(r, 1, n))];
}
async function runFrom(r, from, of) {
  const lines = [], team = r.team.map((x) => x.uuid);
  for (let mile = from; mile <= of; mile++) {
    const got = await drive(r, { why: `a Run, mile ${mile} of ${of}`, modifier: V.runModifier(mile), asker: "vehicle_run", data: { mile, of, team, name: r.name } });
    if (got.state === "owed") return [...lines, `${named(r.driver)} owes the Drive Test for mile ${mile} of ${of}${mile > 1 ? ` (${V.runModifier(mile)})` : ""}: it is in their player's window.`];
    if (got.state !== "rolled") return [...lines, notGiven(r, got)];
    lines.push(...(await mileSays({ a: r.a, name: r.name, who: named(r.driver), team: r.team, mile, of, result: got.result })));
    if (!got.result?.ok) break;
  }
  return lines;
}
async function mileSays({ a, name, who, team, mile, of, result }) {
  if (result?.ok) return [mile >= of ? `Mile ${mile} of ${of} is run: ${name} has done it all at a Run.` : `Mile ${mile} of ${of} is run.`];
  const sl = num(result?.sl), lines = [`${who} failed the Drive Test in mile ${mile} of ${of} (${sl} SL): the team drops to a Walk, and the Run is over.`];
  for (const beast of team) lines.push(await winded(beast));
  if (sl <= -6) lines.push(await mishap(a, true));
  return lines;
}
// an animal's Challenging (+0) Endurance after the Run failed: Fatigued, once more at -4 SL, and at -6 1d10 less its TB
async function winded(beast) {
  const got = await tests()?.rollNPC?.(beast, { skill: "Endurance", difficulty: "challenging", why: "run in harness (Enemy in Shadows)" });
  if (got?.state !== "rolled") return `${beast.name}'s Endurance Test could not be rolled (${got?.why ?? "no test engine"}): roll it yourself (Fatigued on a failure).`;
  const e = V.runEndurance({ passed: !!got.result.ok, sl: num(got.result.sl) });
  if (!e.fatigued) return `${beast.name} keeps its wind (Endurance passed).`;
  for (let i = 0; i < e.fatigued; i++) { try { await beast.addCondition("fatigued"); } catch (err) { console.warn("Malus vehicle | Fatigued", err); } }
  let hurt = "";
  if (e.wounds) {
    const die = T.dice.shift() ?? (await d10(beast)), tb = num(beast.system?.characteristics?.t?.bonus), n = Math.max(1, die - tb), left = Math.max(0, num(beast.system?.status?.wounds) - n);
    await beast.update({ "system.status.wounds.value": left });
    hurt = ` and ${n} Wound${n === 1 ? "" : "s"} (rolled ${die}, less TB ${tb}), ${left} left`;
  }
  return `${beast.name} fails its Endurance: ${e.fatigued} Fatigued${hurt}, put on its sheet.`;
}
async function d10(beast) {
  const r = await new globalThis.Roll("1d10").evaluate();
  try { await r.toMessage({ flavor: "Run past its strength (Enemy in Shadows): 1d10 less its Toughness Bonus", speaker: { alias: beast.name }, flags: { "malus-narrator": { machine: true } } }); } catch { /* the number stands */ }
  return Number(r.total) || 1;
}
const onRun = async ({ entry, actor, result }) => {
  const d = entry?.data ?? {}, a = vehicleBy(d.vehicle), name = d.name ?? a?.name ?? "the vehicle";
  const team = (d.team ?? []).map((u) => { try { return globalThis.fromUuidSync?.(u) ?? null; } catch { return null; } }).filter(Boolean);
  const lines = await mileSays({ a, name, who: first(actor?.name), team, mile: num(d.mile), of: num(d.of), result });
  if (result?.ok && d.mile < d.of && a) {
    const load = V.loadOf({ goods: Land.goodsEnc(a), people: stateOf(a).aboard.length, carries: Land.carriesOf(a) });
    lines.push(...(await runFrom({ a, name, driver: actor, team, load }, num(d.mile) + 1, num(d.of))));
  }
  return lines.join(" ");
};

// ---------------------------------------------------------------- wiring (mount.js initMount, after vehicle-own.js)
export function initRoad(kit) {
  K = kit;
  if (initRoad.done || !globalThis.MalusVehicle) return;
  initRoad.done = true;
  try { tests()?.onResult?.("vehicle_stage", onStage); tests()?.onResult?.("vehicle_run", onRun); } catch (e) { console.warn("Malus vehicle | the road's tests", e); }
  globalThis.MalusVehicle.road = { plan, stage, pace, run };
  Object.assign(globalThis.MalusVehicle.test, { mishaps: (rows) => { T.rows.push(...rows); return T.rows.length; }, hurts: (dice) => { T.dice.push(...dice); return T.dice.length; } });
}
