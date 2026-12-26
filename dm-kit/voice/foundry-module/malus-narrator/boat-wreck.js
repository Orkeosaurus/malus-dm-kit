// Malus Narrator: what harms a river boat, fills her, or puts people in the water, in Foundry (driven vehicles #131, Build 3; brief
// project-files/briefs/driven-vehicles.md, "River boats"). The rules are boat-engine.js (pure); boat.js is the boat on her map.
//   - hit, critical, ablaze: Damage to a hull at the part it finds, the Critical drawn from the owned Sea of Claws tables and put on
//     her sheet, Splinters, holes, fire each Round. The sailing code (sail-table.js, ship-guns.js) and the fight engine
//     (fight-vehicle.js) ask for these by globalThis.MalusBoat, for any boat or ship.
//   - hazard: the river's own (debris, rocks, shallows, the boom, rigging, oars, tiller), on a map or on a journey.
//   - aground, and pulled off; holed, with a clock the table sees ("The boat is filling"): a Round at a time in a fight, a minute at a
//     time by the world's clock else; bailed, patched; going down, everyone aboard into the water, after a warning in time to jump.
//   - a sea fight with no map (sail-boats.js): its Rounds burn her and fill her the same way (rounds), a ship's hands bail (crewBails),
//     and the ship alongside in a boarding goes by the Rounds of the fight on the deck map.
//   - in the water: world.malusSwim {under, air: Rounds of breath left, deck} on a person's TOKEN. The Swim Test, and drowning by code
//     each Round of a fight.
// Dustin's exception to "code never moves a PC" (answer 6): a boat that goes down, or a boom, puts people in the water beside her.
// Everything here runs in the table GM's window and gives back the DM's lines. Campaign-neutral: no scene, actor or player name here.
// Proved in the PC step (dm-kit/build-test/vehicles/test-boats.mjs).
import * as E from "./boat-engine.js";
import * as ME from "./mount-engine.js";
import * as Aboard from "./aboard.js";
import * as Land from "./vehicle.js";
import * as Boat from "./boat.js";
import { throwHidden, throwOpen, hurt, inTurn as busy } from "./vehicle-wreck.js";
import { isFight } from "./rounds-engine.js";
import { fightOf } from "./move-limit.js";
import { countdown, numberIn, voyageOf } from "./sail-table.js";
import { strike } from "./ship-guns.js";
import { shipOf } from "./ship-table.js";
import { strip } from "./fight.js";
import { spaceNow } from "./lights.js";

const B = E.B;
const SWIM = "malusSwim";
const ALIAS = "Your boat";
const G = () => globalThis.game;
export const inTurn = (fn) => busy(fn);          // one thing after another, with the runaways and the crashes
const joined = (...lines) => lines.flat().filter(Boolean).join(" ");
const live = (td) => td?.parent?.tokens?.get?.(td.id) ?? td;
let K = null;

// ---------------------------------------------------------------- reading her
const stateOf = (a) => Boat.stateOf(a), keep = (a, patch) => Boat.keep(a, patch);
// a boat or a ship of any size: the river's own spec, else what a sea ship's sheet says of her
export function specOf(a) {
  const mv = a?.system?.details?.move ?? {};
  return Land.specOf(a) ?? { name: a?.name, deck: true, ...(numberIn(mv.sail) ? { sail: {} } : {}), ...(numberIn(mv.oars) ? { oars: {} } : {}) };
}
export const toughnessOf = (a) => numberIn(a?.system?.characteristics?.t) || specOf(a).t || 0;
const tbOf = (a) => Number(a?.system?.characteristics?.t?.bonus) || Math.floor(toughnessOf(a) / 10);
const woundsOf = (a) => numberIn(a?.system?.status?.wounds) ?? 0;
const mostOf = (a) => numberIn(a?.system?.status?.wounds?.max) ?? 0;
// her token on a map: the players' first | null
function tokenOf(a) {
  if (a?.token?.parent) return a.token;
  const on = (s) => [...(s?.tokens ?? [])].find((t) => t.actorId === a?.id && !K.gone(t)) ?? null;
  return on(G().scenes.active) ?? [...G().scenes].map(on).find(Boolean) ?? null;
}
// who is on her: on a journey, whom the rig or her sheet names (by their token, where they sit in her on a map too); on a map, those
// aboard; at sea, the voyage's, but whoever has a token on her own deck (there: aboard, or in the water already) or on the deck of
// the ship she lies alongside -> [tokens, or {actor, name}]
function folkOf(a, rig) {
  const v = tokenOf(a), deck = !!v && Land.isDeck(v), river = v && Land.specOn(v)?.water, on = river || deck ? Boat.aboard(v) : [], far = rig?.people ?? Boat.folkOn(a);
  if (rig?.people || far.length) return far.map((p) => (p.parent ? p : on.find((t) => t.actor?.uuid === p.actor.uuid) ?? p));
  if (river && !deck) return on;
  const other = tokenOf(besideOf(a)), decks = [deck && v, other && Land.isDeck(other) && other].filter(Boolean).map((t) => t.parent);
  const stands = (id) => decks.some((s) => [...s.tokens].some((t) => t.actorId === id && !K.gone(t)));
  return [...on, ...(voyageOf(a)?.aboard ?? []).filter((id) => !stands(id)).map((id) => G().actors.get(id)).filter(Boolean).map((x) => ({ actor: x, name: x.name }))];
}
const nameOf = (p) => Boat.nameOf(p);
const her = (a) => tokenOf(a)?.name ?? a.name;
const sceneOf = (c) => c?.scene ?? G().scenes.get(c?.sceneId) ?? null;
const fightOn = (scene) => [...(G().combats ?? [])].find((c) => c.started && isFight(c) && sceneOf(c)?.id === scene?.id) ?? null;
const onMap = (people) => people.some((p) => p.parent);
// the fight whose Rounds count for her: on her own map, or on the deck of the ship she lies alongside
const besideOf = (a) => globalThis.MalusSail?.alongside?.(a) ?? null;
const inFight = (a) => { const other = besideOf(a); return fightOn(tokenOf(a)?.parent) ?? (other ? fightOn(tokenOf(other)?.parent) : null); };
const nowOf = (a) => spaceNow(K.spaceOf(a)) ?? (Number(G().time?.worldTime) || 0);
// the game time her water is counted up to: now, or later when Rounds were counted that the clock has still to pass
const countedTo = (a) => Math.max(nowOf(a), stateOf(a).at ?? 0);
const tell = (line, a) => { if (line) Aboard.tell(line, a); };
const d100 = (flavor, a) => throwOpen("1d100", flavor, her(a));

// ---------------------------------------------------------------- a hit (Sea of Claws, "Damaging Boats")
// damage: before her Toughness Bonus and her Armour; loc: the part, or none for the d100; crit: a double, or an Impale; rig: a
// journey's boat. -> the DM's lines
export async function hit(a, { damage = 0, ap = null, loc = null, why = "", crit = false, rig = null } = {}) {
  const spec = specOf(a), part = loc ? E.partOf(loc) : E.partAt(await d100("Where it strikes her", a), spec);
  const crew = part === "crew" ? await crewStruck(a, damage, why, rig) : "";
  if (crew) return crew;
  const v = her(a), at = part === "crew" ? "hull" : part, before = woundsOf(a), lost = Math.max(0, damage - tbOf(a) - (ap ?? spec.ap ?? 0)), after = Math.max(0, before - lost);
  if (lost) await a.update({ "system.status.wounds.value": after });
  const lines = [part === "crew" ? B.noCrew(v) : "", at === "hull" ? "" : B.at(at), B.hull(v, damage, lost, after, mostOf(a))];
  if (lost > 0 && (crit || before === 0 || lost > before)) lines.push(await critical(a, { loc: at, rig }));
  return joined(lines);
}
// someone exposed on her takes it instead -> the line | "": nobody is there
async function crewStruck(a, damage, why, rig) {
  const who = await oneOf(folkOf(a, rig));
  return who ? B.crewHit(nameOf(who), await hurt(who, `${damage}, roll${why ? `, ${why}` : ""}`)) : "";
}
const oneOf = async (people) => (people.length ? people[((await throwHidden(people.length)) - 1) % people.length] : null);
// A shot at her in a fight (fight-vehicle.js). what: the weapon; small: small arms, which her timbers do not feel.
// -> {text: all it did, no harm of the hull's to work out} | {part: where it struck her}
export async function shot(a, { damage = 0, what = "", small = false } = {}) {
  const part = E.partAt(await d100(`Where ${what} strikes her`, a), specOf(a)), crew = part === "crew" ? await crewStruck(a, damage, what, null) : "";
  if (crew) return { text: crew };
  return small ? { text: B.smallArms(what, her(a)) } : { part: part === "crew" ? "hull" : part };
}

// ---------------------------------------------------------------- a Critical on her (Sea of Claws, "Boat Critical Hits")
async function tableNamed(name) {
  const w = G().tables?.getName?.(name);
  if (w) return w;
  for (const pack of [...(G().packs ?? [])].filter((p) => p.documentName === "RollTable")) {
    const e = [...await pack.getIndex()].find((x) => x.name === name);
    if (e) return pack.getDocument(e._id);
  }
  return null;
}
// a row of her own table, rolled in the open; one that does not fit her gives way to the next lower -> {name, item | null} | null
async function drawn(part, spec, a) {
  const table = await tableNamed(E.TABLES[part]);
  if (!table) return null;
  const n = await throwOpen(table.formula || "1d10", table.name, her(a)), rows = [...table.results].sort((x, y) => x.range[0] - y.range[0]), at = rows.findIndex((r) => n >= r.range[0] && n <= r.range[1]);
  const row = rows.slice(0, (at < 0 ? rows.length : at) + 1).reverse().find((r) => E.fits(rowName(r), spec));
  if (!row) return { name: null };
  const item = row.documentUuid ? await globalThis.fromUuid(row.documentUuid).catch(() => null) : null;
  return { name: item?.name ?? rowName(row), item };
}
const rowName = (r) => strip(String(r.name || r.text || r.description || "")).trim();
// what is broken leaves her another way of going: the oars of one with no sail, the sail of one with no oars. A ship of the sea's
// ways are her sheet's
function otherWay(a, broken) {
  const [other, gone] = { torn: ["oars", "oarless"], oarless: ["sail", "torn"] }[broken] ?? [], spec = specOf(a);
  return !!other && !stateOf(a)[gone] && !!(spec ? spec[other] : Number(a.system?.details?.move?.[other]?.value) > 0);
}
// loc: the part (none: a d100 finds it), "steering" for a broken tiller, which has no table of its own -> the DM's lines
export async function critical(a, { loc = null, rig = null } = {}) {
  const v = her(a), spec = specOf(a), part = E.partOf(loc ?? E.partAt(await d100("Where the Critical is", a), spec));
  if (part === "steering") { await keep(a, { rudderless: true }); return B.rudderless(v); }
  const at = E.TABLES[part] ? part : "hull", got = await drawn(at, spec, a).catch((e) => { console.warn("Malus boat | a Critical's table", e); return null; });
  if (!got) return B.critByHand(v, at);
  if (!got.name) return B.critNone(v, at);
  const words = strip(String(got.item?.system?.description?.value ?? got.name)), lines = [B.crit(v, at, got.name)];
  if (got.item) {
    const data = got.item.toObject();
    delete data._id;
    try { await a.createEmbeddedDocuments("Item", [data]); } catch (e) { console.warn("Malus boat | a Critical on her sheet", e); lines[0] = B.critOff(v, at, got.name, words); }
  }
  const broken = E.breaks(got.name, at), n = E.ratingIn(words, "Splinters"), holed = E.ratingIn(words, "Holed");
  if (broken) { await keep(a, { [broken]: true }); lines.push(B[broken](v, otherWay(a, broken))); }
  if (n) lines.push(await splinters(a, n, rig));
  if (holed) lines.push(await hole(a, holed));
  return joined(lines);
}
async function splinters(a, n, rig) {
  if (shipOf(a)) return B.splinters(n, [await strike(a, n, E.SPLINTER)]);   // a crewed ship: her own hands and officers
  const people = folkOf(a, rig), texts = [];
  if (!people.length && !tokenOf(a)) return B.splintersByHand(her(a), n);
  for (let i = 0; i < n && people.length; i++) { const p = await oneOf(people); texts.push(`${nameOf(p)}: ${await hurt(p, `${E.SPLINTER}, roll, splinters`)}`); }
  return B.splinters(n, texts);
}

// ---------------------------------------------------------------- holed, and filling
const clockOf = (a) => B.clock(her(a));
const showClock = (a, st) => countdown(clockOf(a), st.fill > 0 || st.holes.length ? Math.min(st.fill, toughnessOf(a)) : null, toughnessOf(a), K.spaceOf(a));
// a hole of this Rating in her -> the DM's line
export async function hole(a, rating = 1) {
  const st = stateOf(a), fight = !!inFight(a);
  if (st.sunk) return "";
  await keep(a, { holes: [...st.holes, Math.max(1, rating)], at: countedTo(a), patched: false });
  await showClock(a, stateOf(a));
  K.drawSoon();
  return B.holed(her(a), toughnessOf(a), fight, E.lasts(stateOf(a), toughnessOf(a)));
}
// n more in her. Nobody goes down unwarned: what would sink her stops one short the first time, and each player aboard is told
// -> the DM's line ("" when there is nothing new to say)
async function ships(a, n, fight, rate = fight ? n : 1, at = countedTo(a)) {
  const st = stateOf(a), t = toughnessOf(a), v = her(a), full = st.heeled || st.fill + n >= t, last = full && !st.warned;
  const fill = last ? Math.max(st.fill, t - 1) : Math.min(t, st.fill + n), warned = st.warned || last || fill + rate >= t;   // the next count is the last
  await keep(a, { fill, rate, at, warned });
  if (full && !last) return sink(a);
  await showClock(a, stateOf(a));
  if (warned && !st.warned) return B.lastChance(v, fill, t, fight, await warn(a));
  const half = st.fill < t / 2 && fill >= t / 2;
  return half ? B.halfFull(v, fill, t) : fight ? B.filling(v, fill, t) : "";
}
// each player aboard told that she goes: their turn to jump -> do they sit in her on a map?
async function warn(a, rig = null) {
  const people = folkOf(a, rig);
  for (const p of people) if (K.playsPC(p.actor)) await K.whisper(p.actor, B.downPlayer(her(a), !!p.parent), ALIAS);
  return onMap(people);
}
// a ship of the sea that is no river boat, for whoever mends her (vehicle-own.js): the sheets with a state here, in this space
export const hurtShips = (space) => troubled().filter((a) => !Land.specOf(a) && K.spaceOf(a) === space).map((a) => ({ a, v: tokenOf(a), name: her(a) }));
// every boat with a hole or a fire: the tokens on the players' map, and the world's own sheets
function troubled() {
  const seen = new Map();
  for (const a of [...[...(G().scenes.active?.tokens ?? [])].filter((t) => !K.gone(t)).map((t) => t.actor), ...G().actors]) if (a?.type === "vehicle" && a.flags?.world?.[E.FLAG] && !seen.has(a.uuid)) seen.set(a.uuid, a);
  return [...seen.values()].filter((a) => !a.getFlag?.("world", "buildBin") && Land.flagOf(a).state !== "left");
}
// the world's clock went on: a minute's water for each minute, but in a fight, where its Rounds count
async function minutesPass() {
  for (const a of troubled()) {
    const st = stateOf(a), now = nowOf(a);
    if (!E.shipsBy(st, false) || inFight(a)) continue;
    const n = Math.floor((now - (st.at ?? now)) / 60);
    if (st.at === null) await keep(a, { at: now });
    if (n > 0) tell(await ships(a, n, false, 1, st.at + 60 * n), a);
  }
}

// ---------------------------------------------------------------- bailing, patching, mending (DotR; Sea of Claws, "Holed")
// how long ago this one bailed: in a fight in Rounds, else by the clock's minute
const stampOf = (a, c) => (c ? { c: c.id, r: c.round } : { t: nowOf(a) });
const tired = (was, now) => !!was && (now.c ? was.c === now.c && now.r - was.r < E.BAIL_ROUNDS : was.t !== undefined && now.t - was.t < 60);
export async function bail(td, v) {
  const a = v.actor, st = stateOf(a), c = fightOf(td), now = stampOf(a, c), who = nameOf(td);
  if (!(st.fill > 0) && !E.shipsBy(st, !!c)) return B.dry(v.name);
  if (tired(st.bailed[td.actorId], now)) return B.bailTired(who, !!c);
  await keep(a, { bailed: { ...st.bailed, [td.actorId]: now } });
  const got = await Boat.give(td.actor, { characteristic: "Strength", difficulty: "challenging" }, { why: B.bailWhy(v.name), asker: "boat_bail", data: dataOf(v, td) });
  if (got.state === "owed") return B.bailOwed(who, v.name);
  return got.state === "rolled" ? bailSays(a, td, got.result) : Boat.notGiven(td, "Strength", got);
}
async function bailSays(a, p, result) {
  const st = stateOf(a), fill = E.bailed(st.fill, result), t = toughnessOf(a);
  await keep(a, { fill, warned: st.warned && fill + st.rate >= t });
  await showClock(a, stateOf(a));
  K.drawSoon();
  return B.baled(nameOf(p), her(a), fill, t, st.fill - fill);
}
// "bailing <boat>" on the DM's own test line, for someone with no Bail button (vehicle-own.js mend). again: a Fortune reroll, which
// puts back what the first roll took out
export async function bailedOut(a, { who, id = null, ok, sl = 0, again = false }) {
  const had = again ? lastBail.get(id) : null;
  if (had?.boat === a.uuid) await keep(a, { fill: stateOf(a).fill + had.off });
  const st = stateOf(a);
  if (!(st.fill > 0) && !E.shipsBy(st, true)) return B.dry(her(a));
  const line = await bailSays(a, { name: who }, { ok, sl });
  lastBail.set(id, { boat: a.uuid, off: st.fill - stateOf(a).fill });
  return line;
}
const lastBail = new Map();          // who bailed by a test line -> {boat, off: what it took out of her}
// ten Rounds of bailing by a ship's nameless hands (ship.js bailOp). dice: [{ok, sl}], a Test each -> the DM's line
export async function crewBails(a, dice) {
  const st = stateOf(a), fill = dice.reduce(E.bailed, st.fill), t = toughnessOf(a);
  await keep(a, { fill, crewBail: st.rounds, warned: st.warned && fill + st.rate >= t });
  await showClock(a, stateOf(a));
  return B.crewBails(her(a), dice.length, dice, st.fill - fill, fill, t);
}
// "patching <boat>" (panel.js by vehicle-own.js mendRolled): twenty minutes' work, whose water comes in now -> the DM's line
export async function patch(a, { who, ok, again = false }) {   // again: a Fortune reroll of the same twenty minutes
  const st = stateOf(a), v = her(a);
  if (!st.holes.length) return B.noHole(v);
  const wet = !again && E.shipsBy(st, false) ? await ships(a, E.PATCH_MINUTES, false) : "";
  if (stateOf(a).sunk) return joined(B.tooLate(who, v), wet);
  if (!again) await keep(a, { at: nowOf(a) + 60 * E.PATCH_MINUTES });   // paid: the twenty minutes the DM lets pass now are not counted again
  if (!ok) return joined(B.patchFailed(who, v), wet);
  const back = Math.min(mostOf(a) - woundsOf(a), await throwOpen("1d10", "A patch: 1d10 Wounds back", v));
  await a.update({ "system.status.wounds.value": woundsOf(a) + back });
  await keep(a, { holes: [], patched: true, warned: false });
  await showClock(a, stateOf(a));
  K.drawSoon();
  return joined(wet, B.patched(who, v, back, woundsOf(a), mostOf(a)));
}
// the first thing broken on her that a mending Test makes good (vehicle-own.js mend) -> its word | null: only Wounds are left to mend
// dry: she is out of the water, where alone her hull is mended
export async function mendPart(a, { dry = true } = {}) {
  const st = stateOf(a), what = dry && (st.holes.length || st.patched) ? "hull" : st.rudderless ? "steering" : st.torn ? "sail and rigging" : st.oarless ? "oars" : null;
  if (what) await keep(a, { hull: { holes: [], patched: false, warned: false }, steering: { rudderless: false }, "sail and rigging": { torn: false }, oars: { oarless: false } }[what]);
  if (what === "hull") await showClock(a, stateOf(a));
  return what;
}

// ---------------------------------------------------------------- aground, and off again
// damage: what she strikes with; 0 for one that has struck already (boat-sea.js)
export async function ground(a, { rig = null, damage = E.AGROUND } = {}) {
  const lines = [damage ? await hit(a, { damage, loc: "hull", why: "running aground", rig }) : ""];
  await keep(a, { aground: true });
  K.drawSoon();
  return joined(lines, B.aground(her(a), loadNow(a, rig)));
}
const loadNow = (a, rig) => { const v = tokenOf(a); return Math.round((rig?.load ?? (v && Land.specOn(v)?.water ? Boat.loadOn(v) : { load: Land.goodsEnc(a) })).load); };
// One hauls. Those beside her or aboard help, as many as the one's Strength Bonus (Core, "Assistance"): the PCs whose players
// pressed Help pull (Rule Zero), the DM's own people and animals that are no foes
export async function pull(td, v) {
  const st = stateOf(v.actor);
  if (!st.aground) return B.notAground(v.name);
  const S = K.S_OF(v.parent), on = Boat.aboard(v), helps = (t) => (K.playsPC(t.actor) ? st.haulers.includes(t.actorId) : Number(t.disposition ?? 0) >= 0);
  const others = [...v.parent.tokens].filter((t) => t.id !== td.id && t.actor && t.actor.type !== "vehicle" && !K.gone(t) && (on.includes(t) || ME.touching(K.boxOf(v), K.boxOf(t), S)));
  const helpers = Math.min(others.filter(helps).length, Number(td.actor.system?.characteristics?.s?.bonus) || 0), modifier = 10 * helpers - loadNow(v.actor, null);
  const got = await Boat.give(td.actor, { characteristic: "Strength", difficulty: "challenging", modifier }, { why: B.pullWhy(v.name), asker: "boat_pull", data: dataOf(v, td) });
  if (got.state === "owed") return B.pullOwed(nameOf(td), v.name, modifier < 0 ? String(modifier) : `+${modifier}`);
  return got.state === "rolled" ? pulled(v.actor, { who: nameOf(td), ...got.result }) : Boat.notGiven(td, "Strength", got);
}
// this player's PC will help whoever pulls her off -> the DM's line
export async function haul(td, v) {
  const st = stateOf(v.actor);
  if (!st.aground) return B.notAground(v.name);
  await keep(v.actor, { haulers: [...new Set([...st.haulers, td.actorId])] });
  K.drawSoon();
  return B.hauls(nameOf(td), v.name);
}
// a Strength Test to pull her off, however it was called for -> the DM's line
export async function pulled(a, { who, ok, sl = 0 }) {
  if (!stateOf(a).aground) return B.notAground(her(a));
  if (!ok) return B.notPulled(who, her(a), sl);
  await keep(a, { aground: false, haulers: [], at: nowOf(a) });
  K.drawSoon();
  return joined(B.pulled(who, her(a)), stateOf(a).holes.length ? B.fillsAgain(her(a)) : "");
}

// ---------------------------------------------------------------- the river's hazards (DotR, "Hazards", "Accidents")
// rig: boat.js rigOn (a map) or rigOff (a journey); kind: a key of boat-engine.js HAZARDS -> the DM's lines
export async function hazard(rig, kind) {
  const h = E.HAZARDS[kind], a = rig.a, v = her(a), lines = [B.hazard(v, h.name)], o = { rig: rig.v ? null : rig };
  for (const damage of h.hits ?? []) lines.push(await hit(a, { damage, loc: "hull", why: h.name, ...o }));
  if (h.crit) lines.push(await critical(a, { loc: h.crit, ...o }));
  if (h.boom) lines.push(await boom(rig));
  for (const [key, say, then] of [["ground", B.groundRoll, () => ground(a, o)], ["holed", B.holedRoll, () => hole(a, 1)]]) {
    if (!h[key]) continue;
    const n = await d100(key === "ground" ? "Aground?" : "Holed?", a), yes = E.happens(n, h[key]);
    lines.push(say(n, h[key], yes));
    if (yes) lines.push(await then());
  }
  return joined(lines);
}
// the boom swings at one of those on deck: a Dodge, or it strikes and may sweep them over the side
async function boom(rig) {
  const p = await oneOf(rig.people);
  if (!p) return B.boomNobody;
  const got = await Boat.give(p.actor, E.BOOM.dodge, { why: "the boom swings across the deck", asker: "boat_boom", data: dataOf(rig.v, p, rig.a) });
  return got.state === "owed" ? B.boomOwed(nameOf(p)) : got.state === "rolled" ? boomSays(rig.v, p, got.result, rig.a) : Boat.notGiven(p, "Dodge", got);
}
async function boomSays(v, p, result, a) {
  if (result?.ok) return B.boomMissed(nameOf(p));
  const line = B.boomHit(nameOf(p), await hurt(p, `${E.BOOM.damage}, roll, the boom`));
  const got = await Boat.give(p.actor, E.BOOM.keep, { why: "keeping the deck", asker: "boat_keep", data: dataOf(v, p, a) });
  return joined(line, got.state === "owed" ? B.boomKeepOwed(nameOf(p)) : got.state === "rolled" ? await keepSays(v, p, got.result, a) : Boat.notGiven(p, "Athletics", got));
}
const keepSays = async (v, p, result, a) => (result?.ok ? B.boomKept(nameOf(p)) : joined(B.overboard(nameOf(p), her(a)), await intoWater(p, v)));
// She keels over in a very strong side wind: a Boat Handling Test a turn, 5 harder after each that fails, for as many turns as her
// Toughness Bonus. Past that she goes down at the next count of the water, a minute or a Round, once each player aboard was told to jump
export async function keel(rig, { failed = 0 } = {}) {
  const of = tbOf(rig.a), v = her(rig.a);
  if (failed >= of) {
    await keep(rig.a, { heeled: true, warned: true, at: nowOf(rig.a) });
    return B.pastRighting(v, !!inFight(rig.a), await warn(rig.a, rig));
  }
  const got = await Boat.handle(rig, { why: "righting her", wind: null, modifier: E.righting(failed), asker: "boat_right", data: { failed, people: rig.people.map((p) => p.actor.uuid) } }), who = nameOf(got.who);
  const head = failed ? "" : B.keels(v, of);
  if (got.state === "owed") return joined(head, B.rightOwed(who, v, failed + 1, of));
  if (got.state !== "rolled") return joined(head, Boat.notGiven(got.who ?? rig.driver, "Boat Handling", got));
  return joined(head, await rightSays(rig, got.who, got.result, failed));
}
const rightSays = async (rig, p, result, failed) => (result?.ok ? B.righted(nameOf(p), her(rig.a)) : joined(B.notRighted(nameOf(p), her(rig.a), result?.sl ?? "?"), await keel(rig, { failed: failed + 1 })));

// ---------------------------------------------------------------- going down, and in the water (Core, "Swim" and "Drowning")
export const swimming = (td) => !!td?.flags?.world?.[SWIM];
export async function sink(a, rig = null) {
  const v = tokenOf(a), people = folkOf(a, rig), name = her(a), ready = stateOf(a).warned, lines = [B.goesDown(name, people.map(nameOf))];
  await countdown(clockOf(a), null, 0, K.spaceOf(a));
  await keep(a, { sunk: true, heeled: false, holes: [], folk: [], haulers: [], fires: Object.fromEntries(Object.keys(stateOf(a).fires).map((k) => [k, 0])) });
  await burning(a);
  for (const p of people) lines.push(await intoWater(p, v, ready));
  if (v && !Land.isDeck(v)) for (const t of Aboard.people(v)) await Aboard.leave(t, v);   // on this map only: they were not on the journey
  if (v) await live(v).update({ hidden: true, "flags.world.malusState.gone": true }, { malusMount: true });
  K.drawSoon();
  return joined(lines);
}
// a person into the water beside a small boat (on a deck map of a boat gone down they stay where they are: there is water there now;
// swept off one, the nearest of the river's own). p: a token, or {actor, name} on a journey; ready: they saw it coming and took a
// breath -> the DM's line
async function intoWater(p, v, ready = false) {
  const td = p.id && p.parent ? live(p) : null, swims = Boat.trainedIn(p.actor, "Swim"), air = ready ? Number(p.actor?.system?.characteristics?.t?.bonus) || 0 : 0;
  if (td) {
    const scene = td.parent, box = K.boxOf(td), on = Aboard.on(td), water = Boat.waterOn(scene).length > 0;
    if (on) await Aboard.leave(td, on);
    const down = v && Land.isDeck(v) && stateOf(v.actor).sunk;
    if (!down) {
      const taken = [...scene.tokens].filter((t) => t.id !== td.id && !K.gone(t)).map(K.boxOf);
      const spot = ME.freeBeside({ box: v && !Land.isDeck(v) ? K.boxOf(v) : box, size: { w: box.w, h: box.h }, S: K.S_OF(scene), bounds: K.boundsOf(scene), taken, walls: [], rings: 12, fits: water ? (b) => Boat.wetAt(scene, b) : null });
      if (spot) await Aboard.put(live(td), { x: spot.x, y: spot.y, elevation: 0 });
    }
    await live(td).update({ [`flags.world.${SWIM}`]: { under: !swims, air, deck: !!down } }, { malusMount: true });
  }
  if (K.playsPC(p.actor)) await K.whisper(p.actor, B.inWaterPlayer(swims), ALIAS);
  const line = B.inWater(nameOf(p), swims, air);
  if (!swims) return line;
  const got = await Boat.give(p.actor, { skill: "Swim", difficulty: "challenging" }, { why: B.swimWhy, asker: "boat_swim", data: { ...dataOf(v, p), air } });
  return got.state === "owed" ? line : got.state === "rolled" ? joined(line, await swimSays(td, p, got.result, air)) : joined(line, Boat.notGiven(p, "Swim", got));
}
async function swimSays(td, p, result, air = 0) {
  if (td && swimming(live(td))) await live(td).update({ [`flags.world.${SWIM}`]: { ...live(td).flags.world[SWIM], under: !result?.ok } }, { malusMount: true });
  return result?.ok ? B.swims(nameOf(p)) : B.under(nameOf(p), result?.sl ?? "?", td && swimming(live(td)) ? live(td).flags.world[SWIM].air : air);
}
export const jump = async (td, v) => joined(B.jumped(nameOf(td), v.name), await intoWater(td, v, true));
// someone in the water moved, or got aboard something: on dry ground they are out of it
export async function moved(td) {
  if (!swimming(td)) return;
  if (!Aboard.aboardOf(td) && (td.flags.world[SWIM].deck || !Boat.waterOn(td.parent).length || Boat.wetAt(td.parent, K.boxOf(td)))) return;
  await td.update({ [`flags.world.-=${SWIM}`]: null }, { malusMount: true });
  Aboard.tell(B.out(nameOf(td)), td.actor);
}

// ---------------------------------------------------------------- fire (Sea of Claws, "Ablaze Conditions")
// n more Ablaze in a part of her -> the DM's line
export async function ablaze(a, n = 1, loc = "hull") {
  const part = E.partOf(loc) === "crew" ? "hull" : E.partOf(loc), st = stateOf(a), now = (Number(st.fires[part]) || 0) + Math.max(1, Number(n) || 1);
  await keep(a, { fires: { ...st.fires, [part]: now } });
  await burning(a);
  return B.ablaze(her(a), now, part);
}
// her fire as the DM sets it (sail hull {fire}): 0 is out, n more in the hull, -n beaten down, the worst of it first -> the DM's line
export async function fire(a, n) {
  if (n > 0) return ablaze(a, n, "hull");
  const fires = { ...stateOf(a).fires }, all = E.ablazeIn(fires);
  if (!all) return B.noFire(her(a));
  for (let k = n === 0 ? all : Math.min(all, -n); k > 0; k--) { const [worst] = Object.entries(fires).sort((x, y) => y[1] - x[1])[0]; fires[worst] -= 1; }
  await keep(a, { fires });
  await burning(a);
  const left = E.ablazeIn(fires);
  return left ? B.lessFire(her(a), left) : B.fireOut(her(a));
}
// the flames on her token go by her fires
async function burning(a) {
  const on = E.ablazeIn(stateOf(a).fires) > 0, has = !!(a.statuses?.has?.("ablaze") || a.hasCondition?.("ablaze"));
  try { if (on && !has) await a.addCondition?.("ablaze"); else if (!on && has) await a.removeCondition?.("ablaze", Number(a.hasCondition?.("ablaze")?.conditionValue) || 1); } catch (e) { console.warn("Malus boat | Ablaze", e); }
}
// a Round's end aboard a burning boat: a Wound for each Ablaze, then each fire's own d10
async function burnRound(a) {
  const st = stateOf(a), v = her(a), spec = specOf(a), all = E.ablazeIn(st.fires);
  if (!all || st.sunk) return "";
  const before = woundsOf(a), left = Math.max(0, before - all), lines = [B.burns(v, all, left, mostOf(a))];
  await a.update({ "system.status.wounds.value": left });
  if (st.fires.cargo > 0) lines.push(B.cargoBurns(await throwOpen(`${st.fires.cargo}d10`, "The fire in the cargo: 1d10 Encumbrance spoiled for each Ablaze", v)));
  let fires = { ...st.fires };
  for (const part of Object.keys(st.fires).filter((k) => st.fires[k] > 0)) {
    const n = await throwOpen("1d10", `Fire Intensity: ${part}`, v), needs = n === 1 || n > 4, to = n >= 9 ? E.partAt(await d100("Where the fire spreads", a), spec) : null;
    const r = E.burnt(fires, part, n, needs ? await throwOpen("1d10", "How much", v) : 0, to);
    fires = { ...Object.fromEntries(Object.keys(fires).map((k) => [k, 0])), ...r.fires };
    lines.push(B.fire[r.what](part, r.what === "spreads" ? fires[to] : fires[part] ?? 0, to));
  }
  await keep(a, { fires });
  await burning(a);
  return joined(lines);
}

// ---------------------------------------------------------------- a Round of a fight, and what else happens to her
const counted = new Map();           // a fight -> the Round it was last counted for
const ROUND = 10;                    // seconds
// n Rounds of her fires and her water -> the DM's lines. What would sink her stops one short the first time (ships). The clock does
// not count them again when it goes on
async function pass(a, n) {
  const lines = [], at = countedTo(a) + ROUND * n;
  for (let i = 0; i < n && E.ablazeIn(stateOf(a).fires) > 0; i++) lines.push(await burnRound(a));
  const rate = E.shipsBy(stateOf(a), true);
  if (rate) lines.push(await ships(a, n * rate, true, rate, at));
  if (!stateOf(a).sunk) await keep(a, { rounds: stateOf(a).rounds + n, at });
  return joined(lines);
}
const hurting = (a) => a?.type === "vehicle" && !!a.flags?.world?.[E.FLAG] && !stateOf(a).sunk;
// n Rounds of a sea fight with no map (sail-boats.js); a fight on a map counts its own -> the DM's lines
export const rounds = async (a, n = 1) => (!hurting(a) || inFight(a) ? "" : pass(a, n));
// her gun ports opened to fire while she is half full: 1 more this Round ("Holed") -> the DM's line | ""
export async function ports(a) {
  const st = stateOf(a);
  return !st.sunk && E.shipsBy(st, true) && E.halfFull(st, toughnessOf(a)) ? joined(B.ports(her(a)), await ships(a, 1, true, E.shipsBy(st, true))) : "";
}
export async function roundPassed(c) {
  const scene = sceneOf(c);
  if (!scene || c.round <= (counted.get(c.id) ?? 1)) return;
  counted.set(c.id, c.round);
  const under = [...scene.tokens].filter((t) => !K.gone(t) && t.flags?.world?.[SWIM]?.under).map((t) => t.id);   // who goes under as this Round ends has their breath whole
  const here = [...scene.tokens].filter((t) => !K.gone(t) && t.actor?.type === "vehicle").map((t) => t.actor), by = here.map(besideOf).filter((a) => a && !here.some((x) => x.uuid === a.uuid));
  for (const a of [...here, ...by].filter(hurting)) tell(await pass(a, 1), a);
  for (const td of under.map((id) => scene.tokens.get(id)).filter((t) => t && !K.gone(t) && t.flags?.world?.[SWIM]?.under)) {
    const air = Number(td.flags.world[SWIM].air) || 0;
    if (air > 0) await td.update({ [`flags.world.${SWIM}`]: { ...td.flags.world[SWIM], air: air - 1 } }, { malusMount: true });
    else tell(B.drowning(nameOf(td), await hurt(td, "1, ignores armour and toughness, drowning")), td.actor);
  }
}
// an Incendiary, a torch, the DM's own Condition: her fire begins in the hull
async function onEffect(e) {
  const a = e?.parent;
  if (a?.documentName !== "Actor" || a.type !== "vehicle" || !e.statuses?.has?.("ablaze") || !Land.specOf(a)?.water || E.ablazeIn(stateOf(a).fires) > 0) return;
  tell(await ablaze(a, Number(a.hasCondition?.("ablaze")?.conditionValue) || 1, "hull"), a);
}
// put out: her Ablaze Condition taken off by hand ("> Do: condition <boat>, Ablaze, off")
async function onEffectGone(e) {
  const a = e?.parent, fires = a?.type === "vehicle" && e.statuses?.has?.("ablaze") ? stateOf(a).fires : {};
  if (!E.ablazeIn(fires)) return;
  await keep(a, { fires: Object.fromEntries(Object.keys(fires).map((k) => [k, 0])) });
  tell(B.fireOut(her(a)), a);
}
// a voyage's end (sail.js): a player's own boat is moored there -> the DM's line | ""
export async function leave(a, where) {
  if (!Land.flagOf(a).owner) return "";
  await a.update({ "flags.world.malusVehicle": { ...Land.flagOf(a), state: "left", place: `at ${where}`, auto: false } });
  return B.mooredAt(a.name, where);
}

// ---------------------------------------------------------------- an owed test, rolled (the test engine's handlers)
const dataOf = (v, p, a = v?.actor) => ({ scene: v?.parent?.id ?? null, vehicle: v?.id ?? null, boat: a?.uuid ?? null, who: p?.id ?? null });
function from(entry, actor) {
  const d = entry?.data ?? {}, scene = G().scenes.get(d.scene), v = scene?.tokens?.get?.(d.vehicle) ?? null, a = v?.actor ?? globalThis.fromUuidSync?.(d.boat) ?? null;
  return { d, v, a, p: scene?.tokens?.get?.(d.who) ?? { actor, name: actor?.name } };
}
const ON = {
  boat_bail: ({ a, p }, r) => (a ? bailSays(a, p, r) : ""),
  boat_pull: ({ a, p }, r) => (a ? pulled(a, { who: nameOf(p), ok: !!r?.ok, sl: r?.sl }) : ""),
  boat_swim: ({ d, p }, r) => swimSays(p.id ? p : null, p, r, Number(d.air) || 0),
  boat_boom: ({ v, a, p }, r) => (a ? boomSays(v, p, r, a) : ""),
  boat_keep: ({ v, a, p }, r) => (a ? keepSays(v, p, r, a) : ""),
  boat_right: ({ d, v, a, p }, r) => {
    const folk = (d.people ?? []).map((u) => globalThis.fromUuidSync?.(u)).filter(Boolean).map((x) => ({ actor: x, name: x.name }));
    const rig = v ? Boat.rigOn(v) : a ? { ...Boat.rigOff({ a, people: folk, driver: folk.find((x) => x.actor.uuid === p.actor.uuid) ?? p, how: "sail" }), name: her(a) } : null;
    return rig ? rightSays(rig, p, r, Number(d.failed) || 0) : "";
  },
};
export const API = { hit, critical, ablaze, leave, shot, hole, ground, hazard, patch, pulled, mendPart, sink, fire, rounds, ports, crewBails, bailedOut, inFight, round: roundPassed, minutes: minutesPass };

export function initBoatWreck(kit) {
  K = kit;
  const H = globalThis.Hooks, quiet = (what) => (e) => console.warn(`Malus boat | ${what}`, e);
  H.on("updateCombat", (c, ch) => { if (K.tableGM() && isFight(c) && c.started && "round" in (ch ?? {})) inTurn(() => roundPassed(c)).catch(quiet("a Round")); });
  H.on("deleteCombat", (c) => counted.delete(c?.id));
  H.on("updateWorldTime", () => { if (K.tableGM()) inTurn(minutesPass).catch(quiet("the clock")); });
  for (const [ev, fn] of [["createActiveEffect", onEffect], ["deleteActiveEffect", onEffectGone]]) H.on(ev, (e) => { if (K.tableGM()) inTurn(() => fn(e)).catch(quiet("a fire")); });
  for (const [asker, fn] of Object.entries(ON)) {
    try { globalThis.MalusTests?.onResult?.(asker, ({ entry, actor, result }) => inTurn(async () => (await fn(from(entry, actor), result)) || { quiet: true })); } catch (e) { quiet("test handlers")(e); }
  }
}
