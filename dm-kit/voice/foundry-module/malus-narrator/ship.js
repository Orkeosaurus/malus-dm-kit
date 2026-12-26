// Malus Narrator: big ships with a crew, in Foundry (sailing #132, Build 2; brief project-files/briefs/sailing.md). The rules are
// ship-engine.js's and the words ship-lines.js's (both pure, tested); these files are their hands. The map of the parts:
//   ship.js        signing on, who does what aboard, the Crew Test, the players' "My job aboard"
//   ship-days.js   days under way: miles, stores, Shipboard Events, Manann's Mood, Morale, a week's Endeavour, a port
//   ship-guns.js   the guns: where they stand, a broadside, loading
//   ship-table.js  what the parts share: the ship's record, her crew's numbers, what a sheet can do
// A big ship is a boat's sheet with a crew signed on ("sail" op crew). Everything a small boat does at sea she does too
// (sail.js): where the hand at the tiller would test, the crew makes a Crew Test (CREW.ask in sail-table.js).
// A Crew Test: a job of a player's character is owed in their own window, all at once; the crew's own jobs are rolled here
// at the crew's skill, one roll each; the sum stands when the last player has rolled. Whoever has Fortune left
// has 20 seconds to spend it first, 10 when nobody failed (TEST.hold in sail-table.js).
// Rule Zero: the players choose their jobs; a job nobody took, or whose player is away, is the crew's.
// Campaign-neutral: no scene, actor or place name here. Tests: tools/test/ship-foundry.test.mjs; PC step: dm-kit/build-test/sailing/.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { press as toTable, onPress, onStart, busy } from "./table.js";   // a press reaches the table's window (#135)
import * as S from "./ship-engine.js";
import * as W from "./ship-lines.js";
import { fogOn, oceanBonus, rainOn } from "./sail-engine.js";
import { and } from "./sail-lines.js";
import { DIFFICULTY, d100Result, difficultyKey } from "./tests-engine.js";
import { isPC } from "./party.js";
import { currentPC } from "./panel.js";
import { CREW, G, TEST, TS, actorOf, ask, away, boatsAtSea, esc, findBoat, first, goesBy, hullOf, hullState, inTurn, lc, list, loreOf, person, plays, post, recordFor, refuse, roll, rolls, say, spaceOf, tableGM, voyageOf } from "./sail-table.js";
import { alongside, inChase, passRounds } from "./sail-boats.js";
import { B as BOAT, BAIL_ROUNDS, STEERLESS, bailWait, pressing, shipsBy } from "./boat-engine.js";
import { CREWTEST, ORDINARY, SHIP, SHIP_ASK, bandOf, copy, crewHand, crewJobs, crewOf, crewSkill, handsOf, jobSkill, jobSkills, keepShip, moodOf, sealedOf, shipOf, signOn, vitalOf, wrongJob } from "./ship-table.js";
import { DAY_OPS, afterDays, dayOf, daysGone, landfall, putOut, weekRolled } from "./ship-days.js";
import { GUN_OPS, afterFire, gunsLine, loadRolled, strike, trimOf } from "./ship-guns.js";

const now = () => Date.now();
const rid = () => globalThis.foundry?.utils?.randomID?.() ?? Math.random().toString(36).slice(2, 10);
export const testOn = (boat) => boat?.flags?.world?.[CREWTEST] ?? null;
const keepTest = (boat, t) => boat.update({ [`flags.world.${CREWTEST}`]: copy(t) });
// a test given up takes the gold buttons of its parts with it
async function dropTest(boat) {
  const id = testOn(boat)?.id;
  await boat.update({ [`flags.world.-=${CREWTEST}`]: null });
  for (const e of stillOwed(boat)) if (e.data.test === id) await TS().dropOwed({ id: e.id });
}
export const needOf = (boat, s, how = voyageOf(boat)?.how ?? goesBy(boat)) => Number(s.need ?? hullOf(boat, how).crew) || 0;

// ---------------------------------------------------------------- op crew: signing on, and who does what
// the ship a call means: by name, the one at sea, or the only one with a crew
export function shipFor(a, space, { crewed = true } = {}) {
  const all = [...G().actors].filter((x) => x.type === "vehicle" && spaceOf(x) === space && shipOf(x));
  const boat = a.boat ? findBoat(a.boat, space) : boatsAtSea(space).find(shipOf) ?? (all.length === 1 ? all[0] : null);
  if (!boat) throw refuse(a.boat ? `no ship's sheet of this table is called "${a.boat}".` : 'which ship? boat: "<her sheet>".');
  if (crewed && !shipOf(boat)) throw refuse(`${boat.name} has no crew signed on: sail {op: "crew", boat: "${boat.name}", crew: "20 Sailor, 2 Officer"}.`);
  return boat;
}
const fresh = () => ({ kinds: [], trained: {}, need: null, people: [], morale: S.MORALE_START, zealous: false, dwarfs: false, week: { days: 0, was: [], food: null, due: false }, mood: { did: [], other: 0 },
  event: null, stores: null, port: 0, fresh: 0, broth: true, guns: [], ballast: false });
async function crewOp(space, a, ctx) {
  const boat = shipFor(a, space, { crewed: false }), had = shipOf(boat), s = copy(had) ?? fresh(), lines = [];
  if (lc(a.crew) === "none") {
    if (testOn(boat)) await dropTest(boat);
    await boat.update({ [`flags.world.-=${SHIP}`]: null });
    return `${boat.name}'s crew is paid off: she is handled as a small boat again.`;
  }
  if (!had && a.crew === undefined) throw refuse(`${boat.name} has no crew signed on: crew: "20 Sailor, 2 Officer".`);
  if (a.crew !== undefined) s.kinds = await signOn(a.crew, space);
  if (a.more !== undefined) for (const k of await signOn(a.more, space)) { const x = s.kinds.find((y) => y.name === k.name); if (x) x.n += k.n; else s.kinds.push(k); }
  if (a.lost !== undefined) lines.push(loseHands(s, a.lost));
  if (a.need !== undefined) s.need = Number(a.need) || null;
  if (a.zealous !== undefined) s.zealous = !!a.zealous;
  if (a.dwarfs !== undefined) s.dwarfs = !!a.dwarfs;
  if (a.sealed !== undefined) s.sealed = !!a.sealed;
  const known = (p) => s.people.find((x) => (p.id ? x.id === p.id : lc(x.name) === lc(p.name)));
  const elsewhere = (id) => [...G().actors].some((b) => b !== boat && spaceOf(b) === space && shipOf(b)?.people.some((p) => p.id === id));
  // the party is aboard as her crew signs on, unless it has a ship already or the DM says no (party: false, an enemy's ship);
  // after that whoever went ashore stays there until party: true, or a job, or a voyage's aboard brings them back
  if (a.party ?? !had) for (const pc of ctx.pcs ?? []) if (!known({ id: pc.id }) && !elsewhere(pc.id)) comeAboard(s, { id: pc.id, name: first(pc.name) });
  for (const [name, x] of Object.entries(a.jobs ?? {})) {
    const o = x && typeof x === "object" && !Array.isArray(x) ? x : { jobs: x }, p = person(o.skill ? { name, skill: o.skill } : name, space, ctx);
    const e = known(p) ?? comeAboard(s, p);
    take(e, list(o.jobs).filter((j) => lc(j) !== "none").map((j) => S.roleOf(j) ?? wrongJob(j)), s.guns);
    if (o.worthy !== undefined) e.worthy = !!o.worthy;
    if (o.skill) e.skill = Number(o.skill);
  }
  for (const n of list(a.ashore)) { const p = person(n, space, ctx); s.people = s.people.filter((x) => x !== known(p)); }
  await keepShip(boat, s);
  drawSoon();
  return [...lines, `${shipText(boat)}${had ? "" : ` She sails by Crew Tests now. Her stores: sail {op: "stores"}; her guns: {op: "guns"}.`}`].join(" ");
}
// someone with a name joins the ship's company -> their entry
export function comeAboard(s, p) {
  const e = { id: p.id ?? null, name: p.name, skill: p.target ?? null, roles: [], hand: false, worthy: false };
  s.people.push(e);
  return e;
}
// jobs as the player or the DM gave them; throws what this sheet cannot do
function take(e, roles, guns) {
  const a = actorOf(e), jobs = [...new Set(roles)];
  if (jobs.length > 2) throw refuse(`${e.name} can hold two jobs at the most.`);
  for (const r of a ? jobs : []) if (!jobSkill(a, r, guns)) throw refuse(`${e.name} cannot be ${W.roleName(r)}: nobody tries ${jobSkills(r, guns).join(" or ")} untrained.`);
  e.roles = jobs;
}
// ---------------------------------------------------------------- op bail: her hands at the water, ten Rounds of it, a Test each
// Where nothing else counts her Rounds (a chase, a boarding, a fight on a map) these ten pass here, and the sea comes in meanwhile;
// not while she burns or was told she goes down: those Rounds are counted one by one (op round)
async function bailOp(space, a) {
  const boat = shipFor(a, space), s = shipOf(boat), all = handsOf(s), n = Math.min(all, Math.trunc(Number(a.hands)) || 0), B = globalThis.MalusBoat, st = hullState(boat);
  if (!B?.crewBails) throw refuse("the Malus Narrator module is not loaded in this window: press F5 there.");
  if (n < 1) throw refuse(`how many of her ${all} hands bail? hands: N. Someone with a name bails by their own test line: Strength, Challenging, "bailing ${boat.name}".`);
  if (st.sunk || (!(st.fill > 0) && !shipsBy(st, true))) throw refuse(st.sunk ? `${boat.name} has gone down.` : `${boat.name} ships no water.`);
  const counted = inChase(space, boat) || alongside(boat) || B.inFight(boat) || pressing(st), wait = bailWait(st), lines = [];
  if (counted && wait) throw refuse(BOAT.crewBailTired(boat.name, wait));
  if (!counted) lines.push(...await passRounds([boat], BAIL_ROUNDS));
  if (hullState(boat).sunk) return lines.join(" ");
  const who = [...s.kinds].sort((x, y) => x.officer - y.officer || y.n - x.n).flatMap((k) => Array.from({ length: Math.max(0, k.n) }, () => k.s ?? ORDINARY)).slice(0, n);
  const dice = await rolls(100, n);
  await post(`${n} hands of ${boat.name} bail: ${dice.map((d) => d.total).join(", ")} against Strength ${[...new Set(who)].join(", ")}`, dice, { title: boat.name });
  return [...lines, await B.crewBails(boat, dice.map((d, i) => d100Result(d.total, who[i])))].join(" ");
}
// so many hands gone, the commonest first
export function loseHands(s, n) {
  let left = Math.max(0, Math.trunc(Number(n)) || 0);
  const lost = [];
  for (const k of [...s.kinds].sort((x, y) => x.officer - y.officer || y.n - x.n)) { const m = Math.min(k.n, left); if (m) { k.n -= m; left -= m; lost.push(`${m} ${k.name}`); } }
  return lost.length ? `Lost from the crew: ${and(lost)}.` : "Nobody is lost from the crew.";
}
export function shipText(boat) {
  const s = shipOf(boat), t = testOn(boat), last = s.stores ? S.lasts(s.stores, { heads: crewHeads(s), heat: isHot(boat) }) : null;
  return W.shipLine({ name: boat.name, kinds: s.kinds, need: needOf(boat, s), have: crewOf(s), people: s.people.map((p) => ({ ...p, pc: isPC(actorOf(p)) })), morale: s.morale, band: bandOf(s), due: s.week.due,
    mood: s.dwarfs ? null : moodOf(s), stores: last && Number.isFinite(last.days) ? last : null, waiting: t ? [...new Set(t.wait.map((w) => w.name))] : [] }) + gunsLine(boat, s) + (sealedOf(boat) ? " She is sealed: nobody is exposed on her deck." : "");
}
export const crewHeads = (s) => s.kinds.reduce((n, k) => n + k.n, 0) + s.people.length;
export const isHot = (boat) => ["hot", "sweltering"].includes(voyageOf(boat)?.weather?.heat);

// ---------------------------------------------------------------- the Crew Test
// what each step of a voyage (sail.js) is as a Crew Test
const STEP_KIND = { handle: "progress", push: "progress", tack: "manoeuvre", batten: "batten", look: "perception", avoid: "manoeuvre", whirl: "manoeuvre", bearings: "navigation", chase: "chase", ram: "manoeuvre" };
// the voyage's code asks the crew as it would ask one hand (sail-table.js ask)
const askCrew = (p, spec, data, v) => crewTest(G().actors.get(p.crew), { kind: STEP_KIND[data.step] ?? "progress", difficulty: spec.difficulty, modifier: spec.modifier ?? 0, why: spec.why, secret: !!spec.hidden, then: data, v, yards: data.yards,
  adds: [{ why: "the ship and the sea", sl: spec.slBonus ?? 0 }] }).catch((e) => { if (e?.refused) return { state: "refused", why: e.message }; throw e; });
const HANDLING = ["progress", "chase", "manoeuvre"];   // the Boat Handling of a crew: with her steering broken, the Helm's roll is the harder
// o: {kind, difficulty, modifier: on every roll, only: {role: a modifier on that job's roll alone}, yards: how far the target is, guns: "powder" | "bow", what a Gunner serves, adds: [{why, sl}] on the sum, why, secret: the sum is the DM's alone, then:
// what the sum goes to, v: the voyage's record} -> {state: "owed", names} | {state: "rolled", result: {sl, ok, text}}
export async function crewTest(boat, o) {
  // a ship with no voyage of her own (the enemy's) is in the weather of the one that has
  const s = shipOf(boat), near = () => { const x = boatsAtSea(spaceOf(boat)).map(voyageOf)[0]; return x ? { weather: x.weather } : null; }, v = o.v ?? voyageOf(boat) ?? near(), band = bandOf(s);
  notHeld(boat);
  if (testOn(boat) && stillOwed(boat).length) throw refuse(`${boat.name}'s crew has a Crew Test on already, waiting for ${and(stillOwed(boat).map((e) => first(e.name)))}: sail {op: "test", without: "<name>"} lets the crew do that part.`);
  const gone = s.people.filter(away).map((p) => p.name), short = S.shortHanded({ have: crewOf(s), need: needOf(boat, s, v?.how) });
  const can = (p, r) => r !== "gunner" || !o.guns || !actorOf(p) || !!jobSkill(actorOf(p), r, o.guns);   // a Gunner who cannot serve these guns leaves them to the crew
  const people = s.people.filter((p) => !away(p)).map((p) => ({ ...p, roles: p.roles.filter((r) => can(p, r)), pc: isPC(actorOf(p)) }));
  const parts = S.whoRolls(o.kind, { people, crew: crewJobs(s, o.guns) });
  if (!parts.length) throw refuse(`nobody aboard ${boat.name} has a job this test asks for (${S.TESTS[o.kind].roles.map(W.roleName).join(", ")}): the players choose theirs, sail {op: "crew", jobs: {"<name>": "Helm"}} sets an NPC's.`);
  const t = { id: rid(), kind: o.kind, difficulty: o.difficulty ?? "challenging", modifier: o.modifier ?? 0, only: { ...(HANDLING.includes(o.kind) && hullState(boat).rudderless ? { helm: STEERLESS } : {}), ...(o.only ?? {}) }, yards: o.yards ?? null, guns: o.guns ?? null, why: o.why ?? S.TESTS[o.kind].name, secret: !!o.secret, vital: vitalOf(boat, o.kind), then: o.then ?? null, space: spaceOf(boat),
    adds: [...(o.adds ?? []), { why: "short hands", sl: short.sl }, { why: "Morale", sl: band?.crew ?? 0 }].filter((x) => x.sl), bare: short.bare, captain: band?.captain ?? 0, rolls: [], wait: [], due: null };
  const dice = [];
  for (const p of parts) {
    if (p.pc) t.wait.push({ role: p.role, id: p.id, name: p.name, harder: p.harder, given: false });
    else await npcPart(boat, s, t, p, v, dice);
  }
  for (const id of new Set(t.wait.map((w) => w.id))) await giveNext(boat, s, t, id, v, dice);
  if (!t.wait.length) return { state: "rolled", result: await sumUp(boat, t, dice, gone) };
  await keepTest(boat, t);
  drawSoon();
  const crew = t.rolls.filter((r) => r.crew);
  if (crew.length) await post(`${S.TESTS[t.kind].name}, the crew's part: ${W.crewLine(crew)}`, dice, { secret: t.secret, title: boat.name });
  return { state: "owed", names: [...new Set(t.wait.map((w) => w.name))], gone };
}
const partSpec = (t, role, skill, more = 0) => ({ skill, difficulty: S.harder(t.difficulty, more), modifier: t.modifier + (Number(t.only?.[role]) || 0), slBonus: role === "captain" ? t.captain : 0, why: `${t.why} (${W.roleName(role)})`, hidden: t.secret });
// a part no player rolls: the hands without a name and those with no sheet on dice of ours, an NPC with a sheet by the test engine
async function npcPart(boat, s, t, p, v, dice) {
  const a = p.id ? G().actors.get(p.id) : null;
  if (a) {
    const j = jobSkill(a, p.role, t.guns ?? []), spec = partSpec(t, p.role, j?.skill ?? jobSkills(p.role, t.guns ?? [])[0], p.harder);
    const g = await ask({ id: a.id, name: p.name }, { ...spec, asker: SHIP_ASK }, { boat: boat.id, yards: t.yards ?? undefined }, v);
    if (g.state === "rolled") { t.rolls.push({ role: p.role, name: p.name, sl: g.result.sl, ok: g.result.ok, roll: g.result.roll }); return; }
  }
  const own = p.crew || a ? null : s.people.find((x) => x.name === p.name)?.skill, c = own ? { skill: jobSkills(p.role, t.guns ?? [])[0], n: own } : crewSkill(s, p.role, t.guns ?? undefined);
  if (!c) return;
  const spec = partSpec(t, p.role, c.skill, p.harder), rain = v?.weather ? rainOn(c.skill, v.weather.rain) : 0, fog = v?.weather ? fogOn(c.skill, v.weather.sight, { yards: t.yards ?? Infinity }) : 0;
  const d = await roll(100), r = d100Result(d.total, Math.max(1, c.n + DIFFICULTY[spec.difficulty] + spec.modifier + rain));
  dice.push(d);
  t.rolls.push({ role: p.role, name: own ? p.name : "the crew", sl: r.sl + spec.slBonus + fog, ok: r.ok, roll: r.roll, target: r.target, crew: true });
}
// a player's own parts, one window at a time; one that cannot be given is the crew's
async function giveNext(boat, s, t, id, v, dice) {
  for (let w = t.wait.find((x) => x.id === id && !x.given); w; w = t.wait.find((x) => x.id === id && !x.given)) {
    const a = G().actors.get(id), j = jobSkill(a, w.role, t.guns ?? []), skill = j?.skill ?? jobSkills(w.role, t.guns ?? [])[0], spec = partSpec(t, w.role, skill, w.harder);
    const lore = v?.weather && /^(?:sail|row)\b/i.test(skill) ? oceanBonus(loreOf(a)) : 0;
    const g = await ask({ id, name: w.name }, { ...spec, modifier: spec.modifier + lore, hidden: false, asker: SHIP_ASK, scope: `crew:${w.role}` }, { boat: boat.id, test: t.id, role: w.role, yards: t.yards ?? undefined }, v);
    if (g.state === "owed") { w.given = true; return; }
    t.wait = t.wait.filter((x) => x !== w);
    if (g.state === "rolled") t.rolls.push({ role: w.role, name: w.name, id, sl: g.result.sl, ok: g.result.ok, roll: g.result.roll });
    else await npcPart(boat, s, t, { role: w.role, crew: true, harder: 0 }, v, dice);
  }
}
// everyone has rolled, and the time for Fortune still runs
const notHeld = (boat) => { if (testOn(boat)?.due) throw refuse(`everyone has rolled ${boat.name}'s Crew Test: its sum stands in a few seconds (Fortune comes first), and comes with your next prompt.`); };
const stillOwed = (boat) => (TS()?.owed?.({ asker: SHIP_ASK }) ?? []).filter((e) => e.data?.boat === boat.id && e.data?.test);
const sumOf = (t) => S.crewSum(t.rolls, { vital: t.vital, adds: t.adds, bare: t.bare });
// everyone's part is in: the sum, on one card -> the result as a test's
async function sumUp(boat, t, dice = [], gone = []) {
  if (testOn(boat)) await dropTest(boat);
  const sum = sumOf(t), line = W.sumLine(t.kind, sum);
  await post(W.sumLine(t.kind, sum, !t.secret), dice, { secret: t.secret, title: boat.name });
  drawSoon();
  return { sl: sum.total, ok: sum.ok, rolls: t.rolls, text: `${boat.name}, ${line}${gone.length ? ` (${and(gone)}'s player is not in: the crew did that part.)` : ""}` };
}
// what the sum goes to: the voyage's step it was asked for, a day's or a broadside's, or nothing but the DM -> the words after it
async function goOn(boat, t, result) {
  const d = t.then;
  if (!d) return afterTest(boat, t.kind, result);
  if (d.after) return { ...afterDays, ...afterFire }[d.after](boat, d, result);
  return CREW.rolled({ entry: { data: d, space: t.space }, actor: null, result });
}

// a player rolled their part (the table GM's window)
async function landed({ entry, actor, result }) {
  const d = entry.data ?? {}, boat = G().actors.get(d.boat);
  if (d.week) return weekRolled({ entry, actor, result });
  if (d.load) return loadRolled({ entry, result });
  const mine = (t) => t.id === d.test && t.wait.some((w) => w.id === actor?.id && w.role === d.role), t = await recordFor(() => testOn(boat), mine);
  if (!t || !mine(t)) return "That Crew Test is over: it changes nothing.";
  t.wait = t.wait.filter((w) => !(w.id === actor.id && w.role === d.role));
  t.rolls.push({ role: d.role, name: first(entry.name), id: actor.id, sl: result.sl, ok: result.ok, roll: result.roll });
  const dice = [];
  await giveNext(boat, shipOf(boat), t, actor.id, voyageOf(boat), dice);
  if (t.wait.length) { await keepTest(boat, t); drawSoon(); return { quiet: true }; }
  const hold = holdFor(t);
  if (hold) {
    t.due = now() + hold;
    await keepTest(boat, t);
    drawSoon();
    standAt(boat.id, t.id, hold + 50);
    return { quiet: true };
  }
  const r = await sumUp(boat, t, dice);
  return `${r.text} ${await goOn(boat, t, r)}`.trim();
}
// "Fortune": a failed roll may be rolled again and any roll may take +1 SL, by whoever has a point left -> how long the sum is
// held for them: the full time after a failure, half of it when all is well
const fortuneOf = (a) => Number(a?.system?.status?.fortune?.value) || 0;
function holdFor(t) {
  const may = t.rolls.filter((r) => r.id && fortuneOf(G().actors.get(r.id)) > 0);
  return !may.length ? 0 : may.some((r) => !r.ok) || !sumOf(t).ok ? TEST.hold : TEST.hold / 2;
}
// the time for Fortune is over: the sum stands, and the DM hears of it in one line
const holding = new Map();   // the sums this window holds for Fortune, each Crew Test's id -> its timer
function standAt(id, test, ms) { clearTimeout(holding.get(test)); holding.set(test, setTimeout(() => stand(id, test), ms)); }
export const stand = (id, test) => inTurn(async () => {
  const boat = G().actors.get(id), t = copy(testOn(boat));
  if (t?.id === test && !t.wait.length && now() < t.due) { standAt(id, test, t.due - now() + 50); return ""; }
  holding.delete(test);
  if (!t || t.id !== test || t.wait.length) return "";
  const r = await sumUp(boat, t), text = `[Crew Test, from the DM Helper: ${r.text} ${await goOn(boat, t, r)}`.trim();
  await TS()?.tell?.(`${text} Already done by code: don't apply it again. Nobody typed this.]`, t.space, true);
  return text;
}).catch((e) => { console.warn("Malus ship | the sum", e); return ""; });
// Fortune on a part already rolled, in the roller's own window, while others still roll or the sum is held: it goes to the
// table GM's, which counts the new one. panel.js asks takes() before it sends a roll to the DM
const respent = (test) => !!(test?.context?.fortuneUsedReroll || test?.context?.fortuneUsedAddSL || test?.context?.reroll);
const rolledFor = (a) => [...(G().actors ?? [])].find((b) => { const t = testOn(b); return t?.rolls.some((r) => r.id && r.id === a?.id); }) ?? null;
export function takes(test) {
  if (!respent(test)) return false;
  const a = test.actor, boat = rolledFor(a), r = test.result ?? {};
  if (!boat) return false;
  const skill = lc(test.skill?.name ?? test.item?.name ?? test.context?.title), part = testOn(boat).rolls.find((x) => x.id === a.id && (S.ROLES[x.role].skills.some((k) => skill.startsWith(lc(k).split(" (")[0])) || testOn(boat).rolls.filter((y) => y.id === a.id).length === 1));
  if (!part) return false;
  const m = { boat: boat.id, test: testOn(boat).id, id: a.id, role: part.role, sl: Number(r.SL ?? r.sl) || 0, roll: Number(r.roll) || 0, ok: test.succeeded === true || r.outcome === "success", user: G().user.id };
  toTable("shipAgain", m, { what: "your spend" });
  return true;
}
const onAgain = (m) => inTurn(async () => {
  const boat = G().actors.get(m.boat), t = copy(testOn(boat)), part = t?.rolls.find((r) => r.id === m.id && r.role === m.role);
  if (!tableGM() || !part || t.id !== m.test || !plays(G().users.get(m.user), G().actors.get(m.id))) return;
  Object.assign(part, { sl: Number(m.sl) || 0, ok: !!m.ok, roll: Number(m.roll) || part.roll });
  if (t.due && !holdFor(t)) t.due = now();
  await keepTest(boat, t);
  drawSoon();
  if (t.due) standAt(boat.id, t.id, Math.max(0, t.due - now()) + 50);
}).catch((e) => console.warn("Malus ship | Fortune", e));

// ---------------------------------------------------------------- op test: a Crew Test the DM calls
async function testOp(space, a) {
  const boat = shipFor(a, space);
  if (a.without !== undefined) return without(boat, a.without);
  const kind = S.testOf(a.kind ?? a.test);
  if (!kind) throw refuse(`kind is one of ${Object.values(S.TESTS).map((t) => `"${t.name}"`).join(", ")}.`);
  if (kind === "fire") throw refuse('the guns go by sail {op: "battery", at: "<ship>", yards}.');
  const difficulty = difficultyKey(a.difficulty);
  if (!difficulty) throw refuse(`"${a.difficulty}" is no difficulty.`);
  const against = Math.min(5, Math.max(0, Math.trunc(Number(a.saboteur === true ? 1 : a.saboteur)) || 0));
  const h = hullOf(boat, voyageOf(boat)?.how ?? goesBy(boat)), sails = ["progress", "chase", "manoeuvre"].includes(kind);
  const adds = [{ why: a.slWhy ?? "as you ruled", open: a.slWhy ? "" : "the circumstances", sl: Number(a.sl) || 0 }, { why: "someone aboard works against it", open: "something is amiss", sl: -against }, ...(sails ? [{ why: "how she handles", sl: h.handling }] : []),
    ...(kind === "maintenance" && !a.craftsman ? [{ why: "no craftsman", sl: S.NO_CRAFTSMAN }] : []), ...(kind === "manoeuvre" ? [{ why: "how she answers", sl: h.man }] : []), ...(kind === "pests" && a.cat ? [{ why: "the ship's cat", sl: 1 }] : [])];
  const g = await crewTest(boat, { kind, difficulty, modifier: Number(a.modifier) || 0, adds, why: a.why, secret: !!a.secret });
  if (g.state === "owed") return `${and(g.names)} owe${g.names.length === 1 ? "s a part" : " their parts"} of the Crew Test (gold buttons, all at once). The sum comes with your next prompt.${g.gone.length ? ` ${and(g.gone)} is not in: the crew does that part.` : ""}`;
  return `${g.result.text} ${await afterTest(boat, kind, g.result)}`.trim();
}
// the tests that do something to the ship by themselves
async function afterTest(boat, kind, r) {
  const s = copy(shipOf(boat));
  if (kind === "hard" && r.sl < 0 && bandOf(s)) { s.morale += r.sl; await keepShip(boat, s); return `Morale falls by ${-r.sl}, to ${s.morale}.`; }
  if (kind !== "pests") return "";
  const d = await roll(10);
  s.pests = Math.max(0, (Number(s.pests) || 0) + r.sl);
  await keepShip(boat, s);
  await post("hours at the hunt", [d], { title: boat.name });
  return `${d.total} hour${d.total === 1 ? "" : "s"} of hunting (pass them): ${s.pests} SL so far, of 10 for a nest of rats. Over: sail {op: "stores", pests: 0}.`;
}
// a player who is not going to roll: the crew does that part
async function without(boat, names) {
  const t = copy(testOn(boat));
  if (!t?.wait.length) throw refuse("no Crew Test is waiting for anyone.");
  const out = t.wait.filter((w) => list(names).some((n) => lc(first(n)) === lc(w.name)) || lc(names) === "all");
  if (!out.length) throw refuse(`it waits for ${and(t.wait.map((w) => w.name))}, not for ${and(list(names))}.`);
  for (const e of stillOwed(boat)) if (out.some((w) => w.id === e.actorId)) await TS().dropOwed({ id: e.id });
  t.wait = t.wait.filter((w) => !out.includes(w));
  const dice = [];
  for (const w of out) await npcPart(boat, shipOf(boat), t, { role: w.role, crew: true, harder: 0 }, voyageOf(boat), dice);
  if (t.wait.length) { await keepTest(boat, t); return `The crew does ${and(out.map((w) => w.name))}'s part. Still to roll: ${and(t.wait.map((w) => w.name))}.`; }
  const r = await sumUp(boat, t, dice);
  return `${r.text} ${await goOn(boat, t, r)}`.trim();
}
// the DM dropped what was owed, or sails on past it: a sum nobody waits for any more is given up
async function shed(boat) {
  if (!testOn(boat)) return;
  notHeld(boat);
  if (!stillOwed(boat).length) await dropTest(boat);
}

// ---------------------------------------------------------------- the players' panel: "My job aboard"
export function jobsFor(pc) {
  const boat = pc ? [...(G().actors ?? [])].find((b) => shipOf(b)?.people.some((p) => p.id === pc.id)) : null;
  if (!boat) return null;
  const s = shipOf(boat), me = s.people.find((p) => p.id === pc.id), t = testOn(boat), band = bandOf(s);
  const jobs = Object.keys(S.ROLES).map((role) => ({ role, ...jobSkill(pc, role, s.guns), on: me.roles.includes(role) })).filter((j) => j.skill);
  return { boat: boat.id, ...W.jobCard({ ship: boat.name, jobs, hand: me.hand, idle: !me.roles.length, morale: me.roles.includes("captain") ? W.moraleWords(band) : "",
    test: t && !t.secret ? { kind: t.kind, rolls: t.rolls, waiting: [...new Set(t.wait.map((w) => w.name))], held: !!t.due } : null }) };
}
let drawTimer = null, saidHere = "";
export const drawSoon = () => { if (drawTimer) return; drawTimer = setTimeout(() => { drawTimer = null; try { draw(); } catch (e) { console.warn("Malus ship | panel", e); } }, 250); };
function draw() {
  const host = globalThis.document?.getElementById?.("malus-dm");
  if (!host) return;
  let row = host.querySelector(".mdm-ship");
  const pc = currentPC(), c = pc ? jobsFor(pc) : null;
  if (!c) { if (row) row.hidden = true; return; }
  if (!row) {
    row = globalThis.document.createElement("details");
    row.className = "mdm-ship";
    row.open = true;
    const input = host.querySelector(".mdm-input");
    if (input) input.before(row); else host.appendChild(row);
    row.addEventListener("click", (ev) => {
      const b = ev.target.closest?.("button[data-ship-job]");
      if (b) { const role = b.dataset.shipJob; press(currentPC(), role === "hand" ? { hand: !b.classList.contains("on") } : { role }); }
    });
  }
  const button = (key, label, title, on) => `<button data-ship-job="${key}"${on ? ' class="on"' : ""} title="${esc(title)}">${esc(label)}</button>`;
  const html = `<summary><b>${esc(c.title)}</b></summary>${c.lines.map((x) => `<div>${esc(x)}</div>`).join("")}<div>${c.jobs.map((j) => button(j.role, j.label, j.title, j.on)).join("")}` +
    `${button("hand", "Lend a hand", "When a test has no need of your own job, haul with the Deckhands", c.hand)}</div>${saidHere ? `<i>${esc(saidHere)}</i>` : ""}`;
  if (row.innerHTML !== html) row.innerHTML = html;
  row.hidden = false;
}
// the player's own choice: {role} takes a job up or lays it down, {hand} lends a hand or not
export function press(pc, x) {
  const c = pc ? jobsFor(pc) : null, j = c?.jobs.find((y) => y.role === x?.role);
  if (!c || (x.role && !j)) return "That is not yours to press now.";
  if (x.role && !j.on && c.jobs.filter((y) => y.on).length >= 2) { saidHere = "Two jobs are the most one pair of hands can hold: lay one down first."; drawSoon(); return saidHere; }
  const m = { pc: pc.id, boat: c.boat, role: x.role ?? null, hand: x.hand ?? null, user: G().user.id };
  toTable("shipAsk", m, { once: true });
  saidHere = x.role ? (j.on ? `You lay down the ${W.roleName(x.role)}'s work.` : `You are ${W.roleName(x.role)}.`) : x.hand ? "You lend a hand where your own job is not needed." : "You keep to your own job.";
  drawSoon();
  return saidHere;
}
async function onJob(m) {
  if (!tableGM()) return;
  const u = G().users.get(m?.user), pc = G().actors.get(m?.pc), boat = G().actors.get(m?.boat);
  if (!u || !pc || !shipOf(boat)) return;
  if (!plays(u, pc)) return;
  await inTurn(async () => {
    const s = copy(shipOf(boat)), me = s.people.find((p) => p.id === pc.id);
    if (!me) return;
    try {
      if (m.role) take(me, me.roles.includes(m.role) ? me.roles.filter((r) => r !== m.role) : [...me.roles, m.role], s.guns);
      if (m.hand != null) me.hand = !!m.hand;
    } catch (e) { if (e?.refused) return; throw e; }
    await keepShip(boat, s);
    say(`${me.name} aboard ${boat.name}: ${me.roles.length ? me.roles.map(W.roleName).join(" and ") : "no job"}${me.hand ? ", and lends a hand" : ""} (their own choice, on their panel).`, spaceOf(boat));
  });
  drawSoon();
}
const CSS = `
#malus-dm .mdm-ship { padding: 3px 8px; font-size: 12px; line-height: 1.35; border-top: 1px solid rgba(255,255,255,.12); }
#malus-dm .mdm-ship button { width: auto; padding: 1px 8px; margin: 2px 4px 2px 0; font-size: 12px; line-height: 18px; }
#malus-dm .mdm-ship button.on { outline: 1px solid #d8b35a; }`;

// ---------------------------------------------------------------- the DM Helper's words for a ship, added to sail's own (sail.js)
// (a function: sail.js and these files import each other, and nothing here is read before all are loaded)
export const shipOps = () => ({ crew: crewOp, bail: bailOp, test: testOp, ...DAY_OPS, ...GUN_OPS });
// a captain's Leadership outside a Crew Test, by the crew's Morale -> SL (sail.js onDeck)
export function captainSL(actor, skill) {
  if (!/^leadership\b/i.test(String(skill))) return 0;
  const boat = [...(G().actors ?? [])].find((b) => shipOf(b)?.people.some((p) => p.id === actor.id && p.roles.includes("captain")));
  return boat ? bandOf(shipOf(boat))?.captain ?? 0 : 0;
}
export function initShip() {
  if (globalThis.MalusShip) return globalThis.MalusShip;
  const H = globalThis.Hooks, d = globalThis.document;
  if (d) { const st = d.createElement("style"); st.textContent = CSS; d.head.appendChild(st); }
  const count = (boat) => { const s = shipOf(boat); return s ? { n: handsOf(s), words: s.kinds.filter((k) => k.n > 0).map((k) => `${k.n} ${k.name}`).join(", ") || "nobody" } : null; };
  Object.assign(CREW, { count, ask: askCrew, hand: (boat) => (shipOf(boat) ? crewHand(boat) : null), day: dayOf, days: daysGone, out: putOut, shed,
    waits: (id) => { const b = G().actors.get(id); return testOn(b) ? [...new Set(stillOwed(b).map((e) => e.name)), ...(testOn(b).due ? [`${b.name}'s crew`] : [])] : []; },
    giveUp: async (id, step) => { const b = G().actors.get(id); if (testOn(b)?.then?.step === step) await dropTest(b); },
    in: async (boat) => { if (testOn(boat)) await dropTest(boat); return landfall(boat); }, line: (boat) => (shipOf(boat) ? shipText(boat) : ""), trim: trimOf, captainSL });
  for (const h of ["updateActor", "canvasReady"]) H?.on?.(h, drawSoon);
  onPress("shipAsk", onJob);
  onPress("shipAgain", onAgain);
  try { TS()?.onResult?.(SHIP_ASK, (x) => inTurn(() => landed(x))); } catch (e) { console.warn("Malus ship | test handler", e); }
  busy("a Crew Test's sum", () => holding.size > 0);
  // a sum this window was holding when it was closed stands now
  onStart(() => setTimeout(() => { if (tableGM()) for (const b of G().actors ?? []) if (testOn(b) && !testOn(b).wait.length) stand(b.id, testOn(b).id); }, 5000));
  globalThis.MalusShip = { crewTest, jobsFor, press, takes, shipText, strike, test: TEST };
  setTimeout(drawSoon, 3000);
  return globalThis.MalusShip;
}
