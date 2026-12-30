// Malus Narrator: river boats, in Foundry (driven vehicles #131, Build 3; brief project-files/briefs/driven-vehicles.md,
// "River boats"). The rules are boat-engine.js (pure, tools/test/boat-engine.test.mjs); this file is their hands on the map.
//   - a coracle, a row boat or a skiff is a TOKEN with everyone aboard, driven as a cart is (vehicle.js) but on water squares
//     alone. Its token keeps in world.malusVehicle, beside the driver and the face: how {by: a token id, way: "oars" | "sail"},
//     rowers [token ids]. The river's own way helps or hinders each move.
//   - a barge or a patrol boat is a map of her own: her token there is a marker by the tiller (Scene Maker's open, boat:). What
//     strikes it lands on her sheet; whoever stands beside it may take the tiller; everyone on the deck is aboard.
//   - where the water is: the ready map's own marks, kept on the scene by the Scene Maker (flags.world.sceneMaker water, current).
//   - the Boat Handling Test (helmOf): whose it is, by what skill, with the load, the wind, the other rowers and what is broken.
//   - at sea (a voyage of sail.js is under way) her pace, that Test and what lies in her way are boat-sea.js's.
//   - the panel's buttons for a boat; what harms her, fills her or puts people in the water is boat-wreck.js's, a journey boat-river.js's.
// A boat's state is on her SHEET, world.malusBoat (boat-engine.js stateOf). It works through mount.js's hands (the kit K it is
// handed). Campaign-neutral: no scene, actor or player name here. Proved in the PC step (dm-kit/build-test/vehicles/test-boats.mjs).
import * as E from "./boat-engine.js";
import * as V from "./vehicle-drive.js";
import * as ME from "./mount-engine.js";
import * as Aboard from "./aboard.js";
import * as Land from "./vehicle.js";
import * as Wreck from "./boat-wreck.js";
import * as River from "./boat-river.js";
import * as Sea from "./boat-sea.js";
import { overlap } from "./aboard-engine.js";
import { drove, droveOf } from "./move-limit.js";
import * as Ship from "./ship-token.js";
import { isBoat as isAnyBoat, numberIn, skillOf, voyageOf } from "./sail-table.js";

export const OPS = new Set(["btiller", "boars", "brow", "brest", "bjump", "bbail", "bpull", "bhaul"]);
export const FAR = 20;               // squares: how far off a boat still finds the water nearest the place she was put
export const B = E.B, PACK_TITLE = E.PACK_TITLE;
const ALIAS = "Your boat";
const G = () => globalThis.game;
const first = ME.first;
let K = null;

// ---------------------------------------------------------------- the water on a map
const sceneFlag = (scene) => scene?.flags?.world?.sceneMaker ?? {};
export const waterOn = (scene) => (Array.isArray(sceneFlag(scene).water) ? sceneFlag(scene).water : []);
// is there water here at all? A riverbank the Scene Maker drew has a river, and no marks (it is too narrow for them)
export const hasWater = (scene) => waterOn(scene).length > 0 || !!sceneFlag(scene).river;
const currentOn = (scene) => E.currentOf(sceneFlag(scene).current);
// may a boat's box lie here? | null: no water is marked on this map, so nothing holds her
export const afloatOn = (scene) => { const w = waterOn(scene), size = K.S_OF(scene); return w.length ? (box) => E.afloat(box, w, size) : null; };
export const wetAt = (scene, box) => E.wet(box, waterOn(scene), K.S_OF(scene));
// the river's share in a move, or at sea the wind's
export const flowOf = (v, from, to) => { const at = Sea.seaOn(v); return E.currentAlong(from, to, currentOn(v.parent)) * (at ? Sea.flow(v, howOf(v), from, to, at) : 1); };

// ---------------------------------------------------------------- reading a boat
const live = (td) => td?.parent?.tokens?.get?.(td.id) ?? td;
const flagOf = (v) => v?.flags?.world?.[V.FLAG] ?? {};
export const stateOf = (a) => E.stateOf(a?.flags?.world?.[E.FLAG]);
// Foundry merges what is written into what is there, so a fire that is out is written as 0, never left out
export const keep = (a, patch) => a.update({ [`flags.world.${E.FLAG}`]: { ...(a.flags?.world?.[E.FLAG] ?? {}), ...patch } });
// Who is in her on a journey, kept on her sheet, so that the clock knows whom to tell when no token of theirs is aboard; on a map
// they board again, and the map tells -> [{actor, name}]
export const folkOn = (a) => stateOf(a).folk.map((u) => globalThis.fromUuidSync?.(u)).filter(Boolean).map((x) => ({ actor: x, name: x.name }));
export const sail = (r) => keep(r.a, { folk: r.people.map((p) => p.actor.uuid) });
export const ashore = async (a) => { if (stateOf(a).folk.length) await keep(a, { folk: [] }); };
const adv = (i) => Number(i?.system?.advances?.value) || 0;
const totalOf = (i) => Number(i?.system?.total?.value ?? i?.total?.value) || 0;
export const trainedIn = (a, skill) => adv(skillOf(a, skill)) > 0;
const loreOf = (a) => [...(a?.itemTypes?.skill ?? [])].some((i) => /^lore \(river(?:ways|s)?\)$/i.test(String(i.name ?? "").trim()) && adv(i) > 0);
const bonusOf = (a, k) => Number(a?.system?.characteristics?.[k]?.bonus) || 0;
const isPerson = (t) => !!t.actor && t.actor.type !== "vehicle" && !K.gone(t);
// everyone aboard: on a deck map whoever stands on it and not in the water
export const aboard = (v) => (Land.isDeck(v) ? [...v.parent.tokens].filter((t) => isPerson(t) && !Wreck.swimming(t) && !wetAt(v.parent, K.boxOf(t))) : Aboard.people(v));
const beside = (v, td) => ME.touching(K.boxOf(v), K.boxOf(td), K.S_OF(v.parent));
const atTiller = (v) => [...v.parent.tokens].filter((t) => isPerson(t) && !Aboard.aboardOf(t) && beside(v, t));
// how she goes: what the one who has her in hand took; for someone who only sat down there, what they know best
export function howOf(v) {
  const spec = Land.specOn(v), d = Aboard.driver(v), ways = E.waysOf(spec), f = flagOf(v).how, st = stateOf(v.actor);
  if (!d) return null;
  if (f?.by === d.id && ways.includes(f.way)) return f.way;
  return bestWay(spec, st, d.actor);
}
export function bestWay(spec, st, a) {
  const ways = E.waysOf(spec), can = ways.filter((w) => !(w === "sail" ? st.torn : st.oarless));
  return can.find((w) => a && trainedIn(a, E.SKILL[w])) ?? can.at(-1) ?? ways.at(-1) ?? null;
}
// those at her oars beside the one who has her in hand: a player's by their own button; the DM's own people row for the DM's own
export function rowersOf(v) {
  const d = Aboard.driver(v), spec = Land.specOn(v), took = flagOf(v).rowers ?? [];
  if (!d || howOf(v) !== "oars") return [];
  const theirs = !K.playsPC(d.actor);
  return Aboard.people(v).filter((t) => t.id !== d.id && (took.includes(t.id) || (!K.playsPC(t.actor) && (theirs || trainedIn(t.actor, "Row"))))).slice(0, Math.max(0, spec.crew - 1));
}
const goodsOf = (a, people, spec) => V.loadOf({ goods: Land.goodsEnc(a), people: E.weighing(people, spec), carries: spec.carries ?? Land.carriesOf(a) });
export const loadOn = (v) => goodsOf(v.actor, aboard(v).length, Land.specOn(v));
// a boat as the Test and the hazards need her, on a map or on a journey (boat-river.js makes one with no token):
// {a: her sheet, name, v: her token | null, spec, how, state, people, driver, rowers, load}; people: tokens, or {actor, name}
export const rigOn = (v) => ({ a: v.actor, name: v.name, v, spec: Land.specOn(v), how: Land.isDeck(v) ? "sail" : howOf(v), state: stateOf(v.actor), people: aboard(v), driver: Aboard.driver(v), rowers: Land.isDeck(v) ? [] : rowersOf(v), load: loadOn(v) });
// (rowers: who else is at her oars there: the DM's own people, and the PCs whose players said so, as the DM named them)
export const rigOff = ({ a, people, driver, how, rowers = [] }) => {
  const spec = Land.specOf(a), at = people.filter((p) => p !== driver && (rowers.includes(p) || !K.playsPC(p.actor)));
  return { a, name: a.name, v: null, spec, how, state: stateOf(a), people, driver, rowers: how === "oars" ? at.slice(0, Math.max(0, spec.crew - 1)) : [], load: goodsOf(a, people.length, spec) };
};
export function pacesOf(v) {
  const how = howOf(v), at = Sea.seaOn(v);
  return at && how ? (stuck(v) ? {} : Sea.pace(v, how, at)) : E.paceOf({ spec: Land.specOn(v), how, state: stateOf(v.actor), hands: 1 + rowersOf(v).length });
}
export function paceWords(v, paces, name) {
  const how = howOf(v), at = Sea.seaOn(v);
  return at && how && paces?.walk ? Sea.paceWords(v, how, at, name) : B.pace(name, paces?.walk ?? 0, currentOn(v.parent));
}
export function stuck(v) {
  const how = howOf(v), at = Sea.seaOn(v), why = E.whyStill({ spec: Land.specOn(v), how, state: stateOf(v.actor), hands: 1 + rowersOf(v).length, name: v.name });
  return why || (at ? Sea.stuck(v, how, at) : "");
}
// a way the wind forbids her at sea (vehicle.js, before a move) -> the line | ""
export const notThatWay = (v, points) => { const at = Sea.seaOn(v); return at ? Sea.notThatWay(v, howOf(v), points, at) : ""; };
export const atSea = (v) => !!Sea.seaOn(v);
export const meetAtSea = Sea.meet;
// after a move, in a fight or not: what lay in her way at sea (vehicle.js tally)
export const steered = (v, path, lay) => { const at = Sea.seaOn(v); return at ? Sea.steered(v, path, lay, at) : null; };
export const notYours = (v, d) => (d ? `${B.has(d.name, v.name)}` : B.nobodyHas(v.name, E.waysOf(Land.specOn(v))));

// ---------------------------------------------------------------- the Boat Handling Test
// whose it is, and what it counts. At the oars the best Row makes it, the trained others help (Core, "Assistance"); at the
// tiller whoever steers. -> {who, trained, spec: boat-engine.js handling's} | null: nobody has her in hand
// manoeuvre: at sea Man and a gale count on a Manoeuvre Test alone; a river has no such difference
export function helmOf(r, { wind = r.state.wind, manoeuvre = true } = {}) {
  if (!r?.driver?.actor || !r.how) return null;
  const skill = E.SKILL[r.how], hands = r.how === "oars" ? [r.driver, ...r.rowers] : [r.driver], knows = (p) => trainedIn(p.actor, skill);
  const who = [...hands].sort((x, y) => knows(y) - knows(x) || totalOf(skillOf(y.actor, skill)) - totalOf(skillOf(x.actor, skill)))[0], trained = knows(who), at = Sea.seaOn(r.v);
  if (at) return { who, trained, spec: Sea.helm(r, who, at, { manoeuvre }) };
  const spec = E.handling({ how: r.how, trained, man: numberIn(r.a.system?.details?.man) ?? 0, load: r.load.penalty, lore: loreOf(who.actor), helpers: hands.filter((p) => p !== who && knows(p)).length,
    cap: bonusOf(who.actor, "s"), wind, state: r.state });
  return { who, trained, spec };
}
const tests = () => globalThis.MalusTests;
// a test: a PC's owed in their player's window, anyone else's rolled now -> {state, result?, why?} of the test engine's
export async function give(actor, spec, { why, asker, data = {} }) {
  const t = tests();
  if (!t?.giveTest) return { state: "failed", why: "the test engine is not loaded in the table's window" };
  return (await (K.playsPC(actor) ? t.giveTest(actor, { ...spec, why, asker, data }) : t.rollNPC(actor, { ...spec, why }))) ?? { state: "failed", why: "no answer" };
}
export const nameOf = (p) => (K.playsPC(p?.actor) ? first(p.name) : p?.name ?? "someone");
export const notGiven = (p, what, r) => `${nameOf(p)}'s ${what} Test could not be given (${Land.whyNot(r)}).`;
// her Boat Handling Test, given to whoever makes it -> {state, result?, who, trained}
export async function handle(r, { why = "", difficulty = "challenging", modifier = 0, wind, manoeuvre = true, asker = "boat_handling", data = {} } = {}) {
  const h = helmOf(r, { manoeuvre, ...(wind === undefined ? {} : { wind }) });
  if (!h) return { state: "failed", why: B.nobodyHas(r.name, E.waysOf(r.spec)), who: null };
  const { why: words, ...spec } = h.spec;
  const got = await give(h.who.actor, { ...spec, difficulty, modifier: spec.modifier + modifier }, { why: `${B.testWhy(r.name, why)}${words.length ? `: ${words.join(", ")}` : ""}`, asker,
    data: { ...data, scene: r.v?.parent?.id ?? null, boat: r.a.uuid, vehicle: r.v?.id ?? null, who: h.who.id ?? null, name: r.name } });
  return { ...got, who: h.who, trained: h.trained };
}
const handled = (p, name, result) => (result?.ok ? B.handled(nameOf(p), name) : B.handleFailed(nameOf(p), name, result?.sl ?? "?"));
// "> Test for <PC>: Boat Handling, ..." (panel.js, in every window): the boat that PC is on, and whose Test it is there. name: the
// line's, a first name will do. -> {who, name: the skill or characteristic, modifier, slBonus, note} | null: they are on none
export function asked(name, scene = globalThis.canvas?.scene) {
  try {
    const n = first(name).toLowerCase(), on = (v) => aboard(v).some((t) => first(t.name).toLowerCase() === n), boats = K && n ? [...(scene?.tokens ?? [])].filter((t) => !K.gone(t) && Land.specOn(t)?.water) : [];
    const v = boats.find(on), h = v ? helmOf(rigOn(v)) : null;
    if (!h) return null;
    const theirs = K.playsPC(h.who.actor) ? h : null, { modifier, slBonus, why, skill, characteristic } = h.spec;
    if (!theirs) return null;                      // the DM's own hand has her: no player's Test
    const who = first(h.who.name), other = who.toLowerCase() !== n ? [B.best(who, first(name), v.name)] : [];
    return { who, name: skill ?? characteristic, modifier, slBonus, notes: [B.testWhy(v.name, ""), ...why, ...other] };
  } catch (e) { console.warn("Malus boat | a Boat Handling line", e); return null; }
}

// ---------------------------------------------------------------- a Round of it in a fight (vehicle.js tally; table rule, answer 4)
// yards: as in still water. Kept on the one who has her in hand; nobody trained at it owes one Test a Round
export async function tally(v, d, c, yards) {
  const before = droveOf(d, c, { kept: true }), total = before.yards + yards, run = Land.runOf(v), r = rigOn(v), h = helmOf(r);
  const t = h ? V.driveTest({ fight: true, pace: "walk", skilled: h.trained, done: before.test }) : null;
  await drove(d, c, { yards: total, share: run > 0 ? Math.min(1, total / run) : 1, test: t ? t.why : before.test });
  Aboard.tell(B.rowed(nameOf(d), v.name, r.how, total), d.actor);
  if (!t) return;
  const got = await handle(r, { why: B.untrained[r.how], manoeuvre: false });
  if (got.state === "rolled") { if (!got.result.ok) Aboard.tell(handled(got.who, v.name, got.result), d.actor); }
  else if (got.state !== "owed") Aboard.tell(notGiven(got.who ?? d, "Boat Handling", got), d.actor);
}

// ---------------------------------------------------------------- getting on, off and about
const dryOn = (scene) => { const w = waterOn(scene); return w.length ? (box) => !wetAt(scene, box) : null; };
export const landing = (v, td) => !!Aboard.beside(v, td);
// someone aboard moved by hand to `to`: "" another seat, or dry ground with no water between | the line why not
function still(v, td, to) {
  const at = to ? { ...K.boxOf(td), x: Number(to.x), y: Number(to.y) } : null, her = K.boxOf(v);
  if (!at || overlap(her, at)) return "";
  if (Land.onTheMove(v)) return V.S.stay(v.name, false);
  if (!waterOn(v.parent).length) return "";
  const from = K.boxOf(td), size = K.S_OF(v.parent), n = Math.max(1, Math.ceil(Math.hypot(at.x - from.x, at.y - from.y) / (size / 2)));
  for (let i = 1; i <= n; i++) {
    const box = { ...from, x: from.x + ((at.x - from.x) * i) / n, y: from.y + ((at.y - from.y) * i) / n };
    if (!overlap(her, box) && wetAt(v.parent, box)) return B.overSide(v.name);
  }
  return "";
}
// The two kinds of boat, as aboard.js asks (see its KINDS); a small one is steered, turned and followed as a cart is. (Made as
// the game starts: vehicle.js and this file import each other.)
const smallKind = () => ({ ...Land.LAND, key: "boat", is: Land.isBoat, still, ground: (v) => dryOn(v.parent), hands: () => [], holds: () => null, station: async () => false, crewDrives: () => true, leap: () => null,
  skill: (a, v) => skillOf(a, E.SKILL[howOf(v) ?? E.waysOf(Land.specOn(v))[0]]),
  takes: (td, v) => !K.playsPC(td.actor) && E.waysOf(Land.specOn(v)).some((w) => trainedIn(td.actor, E.SKILL[w])),
  jump: async (td, v) => (landing(v, td) ? null : Wreck.jump(td, v)),
  lines: { ...Land.LAND.lines, boarded: (who, v, took) => `${V.S.boarded(who, v)}${took ? ` ${B.has(who, v)}` : ""}`, crew: B.crew } });
// on a deck map nobody boards: whoever stands beside the marker may take the tiller, an NPC by "> Do: mount <NPC> on <boat>"
const deckKind = (small) => ({ key: "deck", flag: V.FLAG, seat: "driver", is: Land.isDeck, skill: (a) => skillOf(a, "Sail"), hands: atTiller, holds: (td) => [...(td?.parent?.tokens ?? [])].find((t) => t.id !== td.id && !K.gone(t) && Land.isDeck(t) && beside(t, td) && isPerson(td)) ?? null,
  leap: async (td, v) => (Land.specOn(v).sea ? B.seaTiller(v.name) : await takeHer(td, v, "sail") ? B.took(td.name, v.name, "sail", trainedIn(td.actor, "Sail")) : B.has(Aboard.driver(v)?.name ?? "somebody else", v.name)), lines: small.lines });
// she has her in hand, by oars or by sail
async function takeHer(td, v, way) {
  if (Aboard.driver(v)) return false;
  await Aboard.keep(live(v), { how: { by: td.id, way }, rowers: [] });
  return Aboard.take(td, live(v));
}
// whoever steers a deck map's boat has left the tiller (the table GM's window)
async function onUpdateToken(td, ch) {
  const stepped = "x" in (ch ?? {}) || "y" in (ch ?? {});
  if (!K?.tableGM() || !td?.parent || !(stepped || ch?.flags?.world?.malusAboard)) return;
  await Wreck.moved(live(td));
  const boat = ch?.flags?.world?.malusAboard ? Aboard.on(live(td)) : null;
  if (boat && Land.isBoat(boat)) await ashore(boat.actor);   // on a map again
  for (const v of [...td.parent.tokens].filter((t) => flagOf(t).driver === td.id && Land.isDeck(t) && !beside(t, live(td)))) {
    await Aboard.letGo(v);
    Aboard.tell(B.letGo(nameOf(td), v.name), td.actor);
  }
}

// ---------------------------------------------------------------- the panel (vehicle-own.js asks, in every window that plays a PC)
// what a boat's row needs beside a cart's: boat-engine.js buttons' fields
export function viewOf(v, td, x) {
  const spec = Land.specOn(v), st = stateOf(v.actor), rowers = rowersOf(v), deck = !!spec.deck, at = deck ? x.beside : x.aboard;
  return { boat: true, deck, ways: E.waysOf(spec), how: deck ? "sail" : howOf(v), aboard: at, beside: deck ? false : x.beside, deckhand: deck && aboard(v).some((t) => t.id === td.id), rowing: rowers.some((t) => t.id === td.id),
    oarsLeft: spec.crew - 1 - rowers.length, broken: { torn: st.torn, oarless: st.oarless }, landing: x.aboard && !deck ? landing(v, td) : null, water: st.fill > 0 || (!!st.holes.length && !st.aground), aground: st.aground, hauling: st.haulers.includes(td.actorId) };
}
export const noteOf = (v) => { const st = stateOf(v.actor), t = Wreck.toughnessOf(v.actor); return [st.aground && "aground", st.holes.length && "holed", st.fill > 0 && `${st.fill} of ${t} full`, st.torn && "no sail", st.oarless && "no oars", st.rudderless && "steering broken"].filter(Boolean).join(", "); };
// the player's own click, in their window; the table's window does it (onAsk). -> a line for the player
export async function press(pc, op, args, { scene, ask }) {
  const td = scene ? K.tokenOn(scene, pc, { live: true }) : null, v = scene?.tokens?.get?.(args?.animal), who = first(pc.name);
  if (!td || !v) return `${who} and that are not both on this map.`;
  const d = Aboard.driver(v);
  if ((op === "btiller" || op === "boars") && d) return B.has(d.name, v.name);
  ask({ op, pc: pc.id, animal: v.id, scene: scene.id });
  return { btiller: `${who} takes the tiller of ${v.name}${Land.isDeck(v) ? "." : ": drag her, or your own token."}`, boars: `${who} takes the oars of ${v.name}: drag her, or your own token.`, brow: `${who} takes an oar.`, brest: `${who} stops rowing.`,
    bjump: `${who} jumps: roll the Swim Test if one opens.`, bbail: `${who} bails: roll the Strength Test that opens (or its gold button).`, bpull: `${who} hauls at ${v.name}: roll the Strength Test that opens (or its gold button).`, bhaul: `${who} will help whoever pulls.` }[op] ?? "Done.";
}
// the table's window: mount.js has checked that this user plays the PC
export const onAsk = (m, { pc }) => Wreck.inTurn(async () => {
  if (!K.tableGM()) return;
  const scene = G().scenes.get(m.scene), td = scene ? K.tokenOn(scene, pc, { live: true }) : null, v = scene?.tokens?.get?.(m.animal);
  if (!td || !v || !Land.specOn(v)?.water) return;
  const deck = Land.isDeck(v), spec = Land.specOn(v), on = deck ? aboard(v).some((t) => t.id === td.id) : Aboard.on(td)?.id === v.id, by = beside(v, td), who = first(pc.name), say = (line) => line && Aboard.tell(line, pc);
  if (m.op === "btiller" || m.op === "boars") {
    const way = m.op === "boars" ? "oars" : "sail";
    if (!spec[way] || !(deck ? by : on) || !(await takeHer(td, v, way))) return;
    return say(B.took(who, v.name, way, trainedIn(pc, E.SKILL[way])));
  }
  if (m.op === "brow" || m.op === "brest") {
    const d = Aboard.driver(v), had = (flagOf(v).rowers ?? []).filter((id) => id !== td.id && Aboard.people(v).some((t) => t.id === id));
    if (!on || deck || !d || d.id === td.id || howOf(v) !== "oars") return;
    if (m.op === "brow" && rowersOf(v).length >= spec.crew - 1) return K.whisper(pc, `${B.oarsFull(v.name)}.`, ALIAS);
    await Aboard.keep(v, { rowers: m.op === "brow" ? [...had, td.id] : had });
    K.drawSoon();
    return say(m.op === "brow" ? B.rows(who, v.name, 1 + rowersOf(live(v)).length) : B.rests(who, v.name));
  }
  if (m.op === "bjump") return on && !deck ? say(await Wreck.jump(td, v)) : undefined;
  if (m.op === "bbail") return on || by ? say(await Wreck.bail(td, v)) : undefined;
  if (m.op === "bpull") return on || by ? say(await Wreck.pull(td, v)) : undefined;
  if (m.op === "bhaul") return on || by ? say(await Wreck.haul(td, v)) : undefined;
});

// ---------------------------------------------------------------- made from her sheet, and put on a map
const deep = (to, from) => { for (const [k, x] of Object.entries(from)) to[k] = x && typeof x === "object" && !Array.isArray(x) ? deep({ ...(to[k] && typeof to[k] === "object" ? to[k] : {}) }, x) : x; return to; };
// A boat's create data, before Actor.create (vehicle.js dress): DotR's numbers where the sheet has others, the squares she takes,
// her picture on the map, and a role when her sheet has none, for the same reason a cart gets one. A small boat wears a free piece
// drawn from above, which turns with her (vehicle-drive.js PICTURES); a deck's marker keeps the sheet's own (a badge with a ship's
// side on it: it shows no heading and is never turned), and her sheet shows that one always. The book's boats are linked to their sheet: here a token keeps its own Wounds,
// holes and water, as a cart's does, so that the DM's next barge is not the one that went down; a player's own is linked (vehicle-own.js)
export function dress(data, spec) {
  const pt = data.prototypeToken ?? {}, z = V.sizeFor(spec, "n"), pic = V.pictureOf(spec) ?? { img: pt.texture?.src || data.img, points: "none" }, art = V.artFor(spec, "n", pic);
  data.system = deep({ ...(data.system ?? {}) }, E.numbersOf(spec));
  data.prototypeToken = { ...pt, actorLink: false, width: z.width, height: z.height, rotation: art.rotation, lockRotation: false, texture: { ...(pt.texture ?? {}), src: pic.img, fit: "contain", scaleX: art.scale, scaleY: art.scale, anchorX: art.x, anchorY: art.y },
    flags: { ...(pt.flags ?? {}), world: { ...(pt.flags?.world ?? {}), [V.FLAG]: { face: "n" } }, wfrp4e: { ...(pt.flags?.wfrp4e ?? {}), hidePassengers: true } } };
  data.flags = { ...(data.flags ?? {}), world: { ...(data.flags?.world ?? {}), [V.FLAG]: { ...(data.flags?.world?.[V.FLAG] ?? {}), sheet: spec.name, art: pic.points } } };
  if (![...(data.items ?? [])].some((i) => i.type === "vehicleRole")) data.items = [...(data.items ?? []), { ...E.ROLE }];
  return data;
}
// Before the DM casts her sheet again: one that went down (at sea, sail.js plays on the sheet itself) is the next boat of her kind,
// whole. And a sheet the world had before there was a dress() gets its numbers, its squares and its mark, once; one that was cast
// while every boat wore the badge gets her picture. One somebody chose elsewhere stays
export async function redress(actor) {
  const f = Land.flagOf(actor);
  if (!f.owner && stateOf(actor).sunk) await actor.update({ "system.status.wounds.value": Number(actor.system?.status?.wounds?.max) || 0, "flags.world.-=malusBoat": null });
  const spec = Land.specOf(actor);
  if (f.sheet && !(V.pictureOf(spec) && V.isBadge(actor.prototypeToken?.texture?.src))) return;
  const had = [...(actor.items ?? [])].length, d = dress(actor.toObject(), spec);
  if (f.sheet) return void await actor.update({ "prototypeToken.rotation": d.prototypeToken.rotation, "prototypeToken.texture": d.prototypeToken.texture, [`flags.world.${V.FLAG}.art`]: d.flags.world[V.FLAG].art });
  await actor.update({ system: E.numbersOf(spec), prototypeToken: d.prototypeToken, [`flags.world.${V.FLAG}`]: d.flags.world[V.FLAG] });
  if (d.items.length > had) await actor.createEmbeddedDocuments("Item", [d.items.at(-1)]);
}
// what the DM hears of a boat just cast, on the water nearest her place
export const placed = (v) => `${Sea.seaOn(v) ? Sea.placed(v, E.waysOf(Land.specOn(v))) : B.pace(v.name, 2 * E.paceMost(Land.specOn(v)), currentOn(v.parent))}.${waterOn(v.parent).length ? "" : ` ${B.unmarked(v.parent.name)}`}`;
// Scene Maker's open {boat}: the marker of a boat that is a map of her own, by the tiller. at: the token's corner; actor: her sheet.
// A ship of the sea (a boarding, sail-boats.js) has the map stand for her deck, and her one sheet is linked, as a player's own boat's is
// -> {line, id} | {error}
export async function moor(sceneId, actor, at, { tiller = true } = {}) {
  const scene = G().scenes.get(sceneId), spec = Land.specOf(actor), sea = !spec && isAnyBoat(actor);
  if (!scene || !(spec?.deck || sea)) return { error: B.notDeck(actor?.name ?? "that") };
  const own = sea || !!Land.flagOf(actor).owner || !!voyageOf(actor), here = [...scene.tokens].filter((t) => t.actorId === actor.id), down = own ? stateOf(actor).sunk && actor : here.find((t) => stateOf(t.actor).sunk);
  if (down) return { error: B.sunk(down.name) };
  const had = here.find((t) => !K.gone(t));
  if (had || own) await ashore(had?.actor ?? actor);
  const says = (name) => (sea ? B.isSeaDeck(name, scene.name) : B.isDeck(name, scene.name));
  if (had) return { id: had.id, line: says(had.name) };
  const made = await K.placeAt(scene, actor, at.x, at.y, { link: own, ...(sea ? { more: { name: actor.name, width: 1, height: 1, ...Ship.badge(actor), flags: { world: { [V.FLAG]: { deck: true } } } } } : {}) });
  if (!made) return { error: `${actor.name}: her marker could not be made.` };
  return { id: made.id, line: `${says(made.name)}${tiller || sea ? "" : ` ${B.noTiller(scene.name)}`}` };
}

// ---------------------------------------------------------------- wiring (mount.js initMount, after vehicle-wreck.js)
export function initBoat(kit) {
  K = kit;
  const small = smallKind();
  Aboard.addKind(small);
  Aboard.addKind(deckKind(small));
  const H = globalThis.Hooks;
  if (!H || initBoat.done) return;
  initBoat.done = true;
  H.on("updateToken", (td, ch) => { onUpdateToken(td, ch).catch((e) => console.warn("Malus boat | a move", e)); });
  Wreck.initBoatWreck(K);
  Sea.initBoatSea(K);
  try { tests()?.onResult?.("boat_handling", ({ entry, actor, result }) => handled({ actor, name: actor?.name }, entry?.data?.name ?? "the boat", result)); } catch (e) { console.warn("Malus boat | test handlers", e); }
  globalThis.MalusBoat = { build: E.BUILD, engine: E, waterOn, aboard, rigOn, helmOf, asked, trainedIn, stateOf, stuck, moor, river: River.initRiver(K), ...Wreck.API };
  console.log(`Malus DM | river boats ready (${E.BUILD})`);
}
