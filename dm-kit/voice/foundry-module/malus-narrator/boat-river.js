// Malus Narrator: journeys by river, in Foundry (driven vehicles #131, Build 3; brief project-files/briefs/driven-vehicles.md,
// "River boats"). The rules are boat-engine.js (pure; the Death on the Reik Companion, "River Travel"). The DM Helper's "travel" asks
// here (MalusBoat.river) when by: is a river boat's name, or "barge" for a hired one:
//   - plan    how she goes, who has her in hand, who is aboard, her load, the miles an hour, so the hours a way takes.
//   - stage   one wind roll for a boat under sail (both dice on the first Stage; then a d10 for a change, and a new direction) and one
//             Boat Handling Test, whose result with the wind, the current and the water in her makes the miles. A failed Test: the DM
//             picks one of the river's hazards and code runs it.
//   - hazard  that hazard (boat-wreck.js), on a journey or on the map she is on.
// A PC's Test is owed in their player's window and its result comes back to onStage in the table GM's window; an NPC's is rolled
// now. The travellers are aboard; who has her in hand is whom she had last, or whom the DM names after their players said so, and
// so with a PC at the other oars (Rule Zero). Campaign-neutral.
import * as E from "./boat-engine.js";
import * as Aboard from "./aboard.js";
import * as Land from "./vehicle.js";
import * as Boat from "./boat.js";
import * as Wreck from "./boat-wreck.js";
import { throwOpen } from "./vehicle-wreck.js";
import { namesIn } from "./vehicle-road.js";
import { difficultyKey, difficultyText } from "./tests-engine.js";

const B = E.B;
const G = () => globalThis.game;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const num = (x) => Number(x?.value ?? x) || 0;
const sheetOf = (uuid) => { try { return globalThis.fromUuidSync?.(uuid) ?? null; } catch { return null; } };
let K = null;

// ---------------------------------------------------------------- the boat meant, and who goes in her
const boatsOf = (space) => Land.known(space).filter((x) => Land.specOf(x.a)?.water);
// is this journey by river? (the DM Helper asks before it takes the road)
export const takes = (by, space = "campaign") => E.publicBarge(by) || (!Land.byName(Land.known(space).filter((x) => !Land.specOf(x.a)?.water), by).length && Land.byName(boatsOf(space), by).length > 0);
const person = (a) => ({ actor: a, name: a.name });
// by: her name | "barge"; pcs: the travellers; aboard: names, when not all of them go in her; driver: who has her in hand, then who else rows; way: "oars" |
// "sail", when she has both -> {error} | {public} | boat.js rigOff's
export function rigOf(by, { pcs = [], space = "campaign", aboard = null, driver = null, way = null } = {}) {
  if (E.publicBarge(by)) return { public: true };
  const all = boatsOf(space), hits = Land.byName(all, by);
  if (hits.length !== 1) return { error: hits.length ? `${hits.length} boats answer to "${by}" (${hits.map((x) => x.name).join(", ")}): name one` : `there is no river boat "${by}" here${all.length ? ` (there is ${all.map((x) => x.name).join(", ")})` : ""}; "barge" is a hired one` };
  const { a, v, name } = hits[0], f = Land.flagOf(a), spec = Land.specOf(a), st = Boat.stateOf(a);
  if (f.owner && f.state === "left") return { error: `${name} is moored ${f.place || "elsewhere"}: her player presses Bring first` };
  if (st.sunk) return { error: B.sunk(name).replace(/\.$/, "") };
  const crew = (v ? Boat.aboard(v).map((t) => t.actor) : (f.aboard ?? []).map((id) => G().actors.get(id))).filter(Boolean);
  const names = lc(aboard) === "all" ? [] : namesIn(aboard), lost = names.find((n) => !Land.byName([...pcs, ...crew], n).length);
  if (lost) return { error: `nobody called "${lost}" is on this journey` };
  const go = [...new Set([...(names.length ? names.map((n) => Land.byName([...pcs, ...crew], n)[0]) : pcs), ...crew.filter((x) => !K.playsPC(x))])];
  const around = [...go, ...[...(G().scenes.active?.tokens ?? [])].map((t) => t.actor).filter(Boolean)], named = namesIn(driver).map((n) => ({ n, a: Land.byName(around, n)[0] ?? null })), no = named.find((x) => !x.a);
  if (no) return { error: `nobody called "${no.n}" goes with ${name}` };
  const hands = named.map((x) => x.a), hand = hands[0] ?? (v ? Aboard.driver(v)?.actor : null) ?? G().actors.get(f.driver) ?? null, folk = [...new Set([hand, ...hands, ...go].filter(Boolean))].map(person);
  const ways = E.waysOf(spec), how = ways.includes(lc(way)) ? lc(way) : Boat.bestWay(spec, st, hand), rows = [...hands, ...(v ? Boat.rowersOf(v).map((t) => t.actor) : [])];
  return { ...Boat.rigOff({ a, people: folk, driver: folk.find((p) => p.actor === hand) ?? null, how, rowers: folk.filter((p) => rows.includes(p.actor)) }), name };
}
// too few at her oars -> the DM's line | ""
const shortOf = (r) => { const need = r.how === "oars" && r.driver ? r.spec.oars.hands ?? 1 : 0, n = 1 + r.rowers.length; return n < need ? B.shortHanded(r.name, n, need) : ""; };
const stateWords = (st) => [st.aground && "She is aground: pull her off first.", st.holes.length && "She has a hole in her, and fills.", st.fill > 0 && "There is water in her.", st.torn && "Her sail and rigging are gone.", st.oarless && "Her oars are gone.", st.rudderless && "Her steering is broken.", st.patched && "She is only patched: her Toughness is tested each Stage."].filter(Boolean).join(" ");
const broken = (r) => (r.how === "sail" ? r.state.torn : r.state.oarless);
const mphOf = (r, river, more = {}) => E.milesAnHour({ move: r.spec[r.how].move, river, turns: E.turnsIn(r.state), drift: broken(r), ...more });

// ---------------------------------------------------------------- the plan
// -> {error} | {water: true, public?, line}: dm-helper.js travelStages words the rest
export function plan(by, { river = null, miles = 0, ...o } = {}) {
  const r = rigOf(by, o), way = E.riverOf(river), far = num(miles);
  if (r.error) return r;
  if (r.public) { const mph = E.milesAnHour({ move: E.PUBLIC.move, river: way }); return { water: true, public: true, line: B.hired({ river: way, mph, miles: far, hours: E.hoursOf(far, mph) }) }; }
  const mph = mphOf(r, way), h = Boat.helmOf(r);
  return { water: true, line: B.plan({ v: r.name, how: r.how, move: r.spec[r.how].move, river: way, mph, miles: far, hours: E.hoursOf(far, mph), aboard: r.people.map(Boat.nameOf), hand: r.driver ? Boat.nameOf(r.driver) : null, trained: !!h?.trained, load: loadWords(r.load), state: [shortOf(r), stateWords(r.state)].filter(Boolean).join(" ") }) };
}
const loadWords = (l) => `${l.load} of ${l.carries} Encumbrance${l.penalty ? `, ${l.penalty} SL on every Boat Handling Test` : ""}`;

// ---------------------------------------------------------------- the wind, rolled in the open
async function windFor(r, first) {
  const was = r.state.wind, d10 = (what) => throwOpen("1d10", what, r.name);
  let strength;
  if (first || !was) strength = E.strengthAt(await d10("The wind's strength"));
  else { const n = await d10("Does the wind change? (on a 1)"); strength = E.windShift(was.strength, n, n === 1 ? await d10("Lighter (1 to 5) or stronger") : 1); }
  const wind = E.windAt(strength, E.directionAt(await d10("The wind's direction")));
  await Boat.keep(r.a, { wind: { strength: wind.strength, direction: wind.direction } });
  return { wind, line: B.wind(wind, { first: first || !was, was: was?.strength }) };
}
// a patched boat's Toughness, each Stage she travels (DotR, "Temporary Repairs")
async function patchLine(r) {
  if (!r.state.patched) return "";
  const n = await throwOpen("1d100", "The patch: the boat's Toughness", r.name);
  if (E.happens(n, Wreck.toughnessOf(r.a))) return B.patchHolds(r.name);
  const lost = E.patchCosts(await throwOpen("1d10", "The patch gives: 1d10 less 4", r.name)), w = r.a.system?.status?.wounds ?? {}, left = Math.max(0, num(w) - lost);
  if (lost) await r.a.update({ "system.status.wounds.value": left });
  return B.patchGives(r.name, `${lost} Wound${lost === 1 ? "" : "s"} lost, ${left} of ${num(w.max)} left.`);
}

// ---------------------------------------------------------------- a Stage
// river: "down" | "up", none on still water; hours: under way this Stage, for the miles; difficulty: the DM's own -> the lines
export async function stage(by, { river = null, hours = 0, difficulty = "challenging", stage: k = null, ...o } = {}) {
  const r = rigOf(by, o), way = E.riverOf(river);
  if (r.error) return [`By river: ${r.error}.`];
  if (r.public) return ["By a hired barge: her own crew sees to the river, and no Test is the party's."];
  if (r.state.aground) return [B.stuckFast(r.name)];
  if (!r.driver) return [B.plan({ v: r.name, how: r.how, move: r.spec[r.how].move, river: way, mph: mphOf(r, way), miles: 0, hours: null, aboard: r.people.map(Boat.nameOf), hand: null, load: loadWords(r.load), state: "" })];
  if (r.state.heeled) return [B.pastRighting(r.name, false, false)];
  if (shortOf(r)) return [shortOf(r)];
  await Boat.sail(r);
  const lines = [await patchLine(r)].filter(Boolean), d = { how: r.how, river: way, hours: num(hours), stage: k, name: r.name, people: r.people.map((p) => p.actor.uuid), hand: r.driver.actor.uuid };
  if (broken(r)) return [...lines, r.how === "sail" ? B.noSail(r.name) : B.noOars(r.name), B.adrift({ v: r.name, mph: mphOf(r, way), hours: d.hours, river: way })];
  const w = r.how === "sail" ? await windFor(r, Number(k) === 1) : null;
  lines.push(w ? w.line : B.noWind);
  const got = await Boat.handle(r, { why: `Stage${k ? ` ${k}` : ""} on the river`, wind: w?.wind ?? null, difficulty: difficultyKey(difficulty) ?? "challenging", asker: "boat_stage", data: { ...d, wind: w ? { strength: w.wind.strength, direction: w.wind.direction } : null } });
  const what = `${difficultyText({ difficulty: difficultyKey(difficulty) ?? "challenging" }) || "Challenging (+0)"} Boat Handling`;
  if (got.state === "owed") return [...lines, B.stageOwed(Boat.nameOf(got.who), r.name, what, w ? E.windWords(w.wind) : "the river")];
  if (got.state !== "rolled") return [...lines, Boat.notGiven(got.who ?? r.driver, "Boat Handling", got)];
  return [...lines, await stageSays(r, got.who, got.result, w?.wind ?? null, d, got.trained)];
}
// what the Test made of it: the sails, the miles, and what the river has for a boat that is not in hand
async function stageSays(r, p, result, wind, d, trained) {
  const ok = !!result?.ok, sl = num(result?.sl), who = Boat.nameOf(p), s = wind ? E.sailed(wind, ok) : { pct: 0 }, share = r.how === "sail" && !trained ? E.dayShare({ ok, sl }) : 1, lines = [];
  if (s.torn) await Boat.keep(r.a, { torn: true });
  const mph = mphOf(r, d.river, { pct: s.pct, drift: !!s.drift, day: share }), turns = E.turnsIn(r.state), pct = (n, what) => (n ? `${n > 0 ? "+" : ""}${n}% ${what}` : "");
  const bits = [d.river ? pct(d.river === "down" ? E.CURRENT : -E.CURRENT, "for the river") : "", pct(s.pct, "for the wind"), wind?.needs === "tack" ? (ok ? "tacked" : "not tacked, so the wind gives nothing") : "", pct(-turns, "for the water in her")].filter(Boolean);
  if (share !== 1 || (r.how === "sail" && !trained)) lines.push(share === 1 ? B.dayWell(who) : B.daySlow(who, share));
  if (s.struck) lines.push(B.struckSail(r.name));
  if (s.torn) lines.push(B.tornOff(r.name));
  lines.push(s.drift ? B.adrift({ v: r.name, mph, hours: d.hours, river: d.river }) : B.stage({ v: r.name, mph, hours: d.hours, bits }));
  if (s.keels) lines.push(await Wreck.keel({ ...r, state: Boat.stateOf(r.a) }));
  else lines.push(ok ? B.passed(who, r.name) : B.failed(who, r.name, sl, E.hazardsFor(r.spec)));
  return lines.join(" ");
}
const onStage = async ({ entry, actor, result }) => {
  const d = entry?.data ?? {}, a = sheetOf(d.boat);
  if (!a) return "The boat's sheet is gone: the Stage is yours to word.";
  const people = (d.people ?? []).map(sheetOf).filter(Boolean).map(person), of = (uuid) => people.find((p) => p.actor.uuid === uuid) ?? null, p = of(actor?.uuid) ?? person(actor);
  const r = { ...Boat.rigOff({ a, people, driver: of(d.hand) ?? p, how: d.how }), name: d.name ?? a.name };
  return stageSays(r, p, result, d.wind ? E.windAt(d.wind.strength, d.wind.direction) : null, d, Boat.trainedIn(actor, E.SKILL[d.how]));
};

// ---------------------------------------------------------------- hours, and what the river has
export async function pace(by, { river = null, hours = 0, ...o } = {}) {
  const r = rigOf(by, o), way = E.riverOf(river);
  if (r.error) return [`By river: ${r.error}.`];
  const mph = r.public ? E.milesAnHour({ move: E.PUBLIC.move, river: way }) : mphOf(r, way);
  return [B.stage({ v: r.public ? E.PUBLIC.name.replace(/^a/, "A") : r.name, mph, hours: num(hours), bits: [way ? `${way} the river` : "still water", ...(r.public || r.how === "oars" ? [] : ["no wind counted"])] })];
}
export const run = async (by) => [`${E.publicBarge(by) ? "A hired barge" : by} has no Run: a boat goes at the pace of its oars or its sails.`];
// travel {hazard, by}: on a journey that has begun, or with no token on the players' map, whoever travels is aboard; else as they stand there
export async function hazard(by, { hazard: word = "", ...o } = {}) {
  const r = rigOf(by, o);
  if (r.error) return [`By river: ${r.error}.`];
  if (r.public) return ["A hired barge is her owner's: what the river does to her is your story, with no dice of code's."];
  const kinds = E.hazardsFor(r.spec), kind = E.hazardOf(word);
  if (!kind || !kinds.includes(kind)) return [`hazard for ${r.name}: ${kinds.map((x) => `"${x}"`).join(", ")}.`];
  const v = boatsOf(o.space ?? "campaign").find((x) => x.a.uuid === r.a.uuid)?.v ?? null, here = v && !r.state.folk.length;
  if (!here) await Boat.sail(r);
  return [await Wreck.inTurn(() => Wreck.hazard(here ? Boat.rigOn(v) : r, kind))];
}

export function initRiver(kit) {
  K = kit;
  try { globalThis.MalusTests?.onResult?.("boat_stage", (x) => Wreck.inTurn(() => onStage(x))); } catch (e) { console.warn("Malus boat | the river's tests", e); }
  return { takes, plan, stage, pace, run, hazard };
}
