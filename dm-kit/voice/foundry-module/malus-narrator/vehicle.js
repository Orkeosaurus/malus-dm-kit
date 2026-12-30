// Malus Narrator: carts, wagons, coaches, handcarts, chairs and litters, in Foundry (driven vehicles #131, Build 1; brief
// project-files/briefs/driven-vehicles.md). The rules are vehicle-drive.js (pure, tools/test/vehicle-drive.test.mjs); this
// file is their hands on the map. Who sits on one, who has the reins and the carry are aboard.js's: this file tells it what
// a land vehicle is (the kind LAND below). What a player owns, loads, buys and mends is vehicle-own.js.
//   - on the map: a vehicle's TOKEN keeps world.malusVehicle {driver (a token id), lent, face; in a fight also what
//     vehicle-wreck.js keeps there: loose, walks, rammed, tried}; each hitched animal's token,
//     and each bearer's at a handle, keeps world.malusTeam {vehicle, slot, own: {width, height}, hand}.
//   - a move (settle, the table GM's window): the vehicle faces the way its last leg went, turned about its middle; its
//     people keep their seats, its team swings to the front, its bearers to their handles.
//   - before a move (every window): the driver's player, or the DM for an NPC's; enough of a team or enough bearers; not
//     Broken; room for the whole length. The driver's own token dragged off it drives it. An animal in harness and a
//     passenger on the move are not dragged about.
//   - in a fight the way driven is counted on the driver (move-limit.js): a Walk or a Trot is their Move, a Run their Move
//     and Action (table rule, Dustin 2026-12-23); the Drive test a Run or an untrained driver owes is given here.
//   - a river boat (Build 3) is driven the same way, on water squares alone: boat.js says how she goes, who rows and what a
//     Boat Handling Test counts; her numbers are boat-engine.js's.
//   - the DM's lines: "> Move: Coach to the bridge, trot" (npc.js moveLine, planMove), "> Do: hitch|unhitch" (do.js), a cast's
//     crew and team (Scene Maker).
// A fight, a runaway and a crash are vehicle-wreck.js's (Build 2). It works through mount.js's hands (the kit K it is handed). Campaign-neutral: no scene, actor or player name here.
// Proved in the PC step (dm-kit/build-test/vehicles/).
import * as V from "./vehicle-drive.js";
import * as ME from "./mount-engine.js";
import * as Aboard from "./aboard.js";
import * as R from "./npc-rules.js";
import { overlap } from "./aboard-engine.js";
import { markedOp } from "./hands-engine.js";
import { allowanceOf } from "./npc.js";
import { traitsOf } from "./mount-fight.js";
import { carried, drove, droveOf, fightOf, legsOf } from "./move-limit.js";
import { seenHere } from "./stack.js";
import * as Wreck from "./vehicle-wreck.js";
import * as Boat from "./boat.js";
import { astounding, failWords } from "./tests-engine.js";
import * as Ship from "./ship-token.js";

const MARK = { malusMount: true, malusAboard: true };   // on this file's own moves and writes, as in aboard.js
const G = () => globalThis.game;
const S = V.S;
const first = ME.first;
let K = null;
const T = { refused: [], tests: [] };
const tests = () => globalThis.MalusTests;
const named = (td) => (K.playsPC(td?.actor) ? first(td.name) : td?.name ?? "Someone");   // a PC by first name, as the panel has it

// ---------------------------------------------------------------- reading the world
const baseOf = (td) => G()?.actors?.get?.(td?.actorId) ?? null;
export const flagOf = (a) => a?.flags?.world?.[V.FLAG] ?? {};
const vOf = (v) => v?.flags?.world?.[V.FLAG] ?? {};
export const harnessOf = (td) => td?.flags?.world?.[V.TEAM] ?? null;
// what vehicle or river boat a sheet is, by the name code made it from, else its own; null for anything else
export function specOf(actor, base = null) {
  const a = actor ?? base;
  if (a?.type !== "vehicle") return null;
  for (const n of [flagOf(actor).sheet, flagOf(base).sheet, base?.name, actor?.name]) { const s = n ? V.craftOf(n) : null; if (s) return s; }
  return null;
}
// a ship of the sea on the map that stands for her deck (boat.js moor): the marker's own word, as no table of ours lists her
const seaDeck = (td) => (td?.flags?.world?.[V.FLAG]?.deck ? { name: td.actor?.name ?? td.name, deck: true, water: true, sea: true, w: 1, l: 1, crew: 1 } : null);
export const specOn = (td) => specOf(td?.actor, baseOf(td)) ?? seaDeck(td);
const isA = (td, fits) => { const s = td ? specOn(td) : null; return !!s && fits(s); };
export const isLand = (td) => isA(td, (s) => !s.water);
export const isBoat = (td) => isA(td, (s) => !!s.water && !s.deck);      // a small boat, a token on the water
export const isDeck = (td) => isA(td, (s) => !!s.deck);                  // the marker by the tiller of a boat that is a map of her own
export const isDriven = (td) => isA(td, (s) => !s.deck);                 // what moves on a map with everyone on it
export const faceOf = (v) => { const { width, height } = K.squaresOf(v); return V.isFace(vOf(v).face) ? vOf(v).face : width > height ? "e" : "n"; };
const inSlot = (a, b) => (Number(harnessOf(a).slot) || 0) - (Number(harnessOf(b).slot) || 0);
const heldBy = (v, hand) => [...(v?.parent?.tokens ?? [])].filter((t) => { const h = harnessOf(t); return h?.vehicle === v.id && !!h.hand === hand && !K.gone(t); }).sort(inSlot);
export const teamOf = (v) => heldBy(v, false);     // its animals, in the order they were hitched
export const handsOf = (v) => heldBy(v, true);     // the people at its handles, the one who leads first
// the vehicle a token is in harness to, or holds the handles of | null
export const pulling = (td) => { const h = harnessOf(td); return h ? td.parent?.tokens?.get?.(h.vehicle) ?? null : null; };
const people = (v) => V.byPeople(specOn(v));
export const harmOf = (v) => V.stateOf(flagOf(v?.actor)).harm;
const square = (scene) => scene?.grid?.type === undefined || Number(scene.grid.type) === 1;   // a gridless map snaps nothing
export const wholeBoxes = (v, more = {}) => V.wholeOf({ box: K.boxOf(v), face: faceOf(v), team: teamOf(v).length, hands: handsOf(v).length, S: K.S_OF(v.parent), ...more });

const skills = (a) => [...(a?.itemTypes?.skill ?? [...(a?.items ?? [])].filter((i) => i.type === "skill"))];
export const driveItem = (a) => skills(a).find((s) => /^drive\b/i.test(String(s.name ?? ""))) ?? null;
export const drives = (a) => (Number(driveItem(a)?.system?.advances?.value) || 0) > 0;
const numOf = (x) => Number(x?.value ?? x) || 0;
// the Encumbrance of what is on a sheet, item by item (what is stowed in a container counts too)
export const goodsEnc = (a) => [...(a?.items ?? [])].reduce((n, i) => n + (i.system?.encumbrance === undefined ? 0 : numOf(i.system.encumbrance) * (i.system?.quantity === undefined ? 1 : Math.max(0, numOf(i.system.quantity)))), 0);
export const carriesOf = (a) => numOf(a?.system?.status?.carries) || Number(a?.system?.status?.carries?.max) || Number(a?.system?.status?.encumbrance?.max) || 0;
export const loadOf = (v) => (specOn(v)?.water ? Boat.loadOn(v) : V.loadOf({ goods: goodsEnc(v?.actor), people: Aboard.people(v).length, carries: carriesOf(v?.actor) }));

// who sets its pace: the slowest of its team, or of those at its handles -> {name, walk, run} | null
// In harness a Run is twice the Walk (EiS, "Vehicle Speeds": 4 x Move), whatever Stride a horse has on its own.
const pullers = (v) => (people(v) ? handsOf(v) : teamOf(v)).map((t) => { const al = allowanceOf(t.actor), walk = Number(al.walk) || 0; return { name: t.name, walk, run: Math.min(Number(al.run) || 0, 2 * walk) }; });
// its Run for the Round, the whole of a driver's Turn; a boat has none, and all she makes is her rower's Move, half a Turn
export const runOf = (v) => (isBoat(v) ? 2 * (Boat.pacesOf(v).walk ?? 0) : V.slowest(pullers(v))?.run ?? 0);
export const pacesOf = (v) => (isBoat(v) ? Boat.pacesOf(v) : V.pacesOf(V.slowest(pullers(v)) ?? {}, { people: people(v), harm: harmOf(v) }));
export const paceWords = (v, paces = pacesOf(v), name = v.name) => (isBoat(v) ? Boat.paceWords(v, paces, name) : V.paceWords(name, paces));
// the river's share in a move from one point to another: 1 on land and on still water
export const flowOf = (v, from, to) => (isBoat(v) ? Boat.flowOf(v, from, to) : 1);
// "" when it can go, else why not (nobody has the reins is the caller's to say)
export function stuck(v) {
  if (isBoat(v)) return Boat.stuck(v);
  const spec = specOn(v), harm = harmOf(v);
  if (Wreck.looseOf(v)) return S.loose(v.name);
  if (harm === "broken" || harm === "crashed") return S.harm(v.name, harm);
  const pull = pullers(v), n = pull.length, down = pull.find((p) => !(p.walk > 0));
  if (n < spec.min) return V.byPeople(spec) ? S.tooFewHands(v.name, n, spec.min) : S.noTeam(v.name, n, spec.min);
  return down ? S.pullerDown(down.name, v.name) : "";
}
const fightOn = (scene) => [...(G()?.combats ?? [])].some((c) => c.started && (c.scene?.id ?? c.sceneId) === scene?.id);
// has it been driven since its driver's Turn began?
export const onTheMove = (v) => { const d = Aboard.driver(v), c = d ? fightOf(d) : null; return !!c && droveOf(d, c).yards > 0; };

// every vehicle and boat of a space: those standing on the players' map, and the ones a PC owns -> [{a, v: its token | null, name}]
export function known(space) {
  const here = [...(G().scenes.active?.tokens ?? [])].filter((t) => specOn(t) && !K.gone(t)).map((t) => ({ a: t.actor, v: t, name: t.name }));
  const kept = G().actors.filter((a) => a.type === "vehicle" && flagOf(a).owner && !a.getFlag?.("world", "buildBin") && !here.some((h) => h.a?.id === a.id)).map((a) => ({ a, v: null, name: a.name }));
  return [...here, ...kept].filter((x) => x.a && K.spaceOf(x.a) === space);
}
// the things ({name}) a name means: that very name, else those that start with it, else those that hold it
export function byName(things, name) {
  const n = lc(name);
  for (const fits of [(x) => lc(x.name) === n, (x) => lc(x.name).startsWith(n), (x) => lc(x.name).includes(n)]) { const hits = n ? things.filter(fits) : []; if (hits.length) return hits; }
  return [];
}

// ---------------------------------------------------------------- telling
function refuse(line, v) {
  T.refused.push({ at: Date.now(), vehicle: v?.name ?? null, id: v?.id ?? null, line });
  if (T.refused.length > 20) T.refused.shift();
  try { globalThis.ui?.notifications?.info?.(line); } catch {}
  return false;
}

// ---------------------------------------------------------------- room for the whole length
// what could stand in its way on its map: not itself, its team, its bearers, or anyone aboard. One this window's
// user cannot see only for a Gamemaster's (a player learns nothing by it: it steps aside, stack.js); a body and someone in
// the air never
function others(v, except = []) {
  const seen = (t) => !!G().user?.isGM || seenHere(t), mine = new Set([v.id, ...except, ...teamOf(v).map((t) => t.id), ...handsOf(v).map((t) => t.id), ...Aboard.people(v).map((t) => t.id)]);
  const big = (t) => ME.sizeStep(K.sizeOf(t.actor)) >= ME.sizeStep("lrg");
  return [...v.parent.tokens].filter((t) => !mine.has(t.id) && !K.gone(t) && seen(t) && !(Aboard.elev(t) > 0) && !t.actor?.hasCondition?.("dead"))
    .map((t) => ({ id: t.id, name: t.name, box: K.boxOf(t), solid: t.actor?.type === "vehicle" || !!harnessOf(t) || big(t) }));
}
export const around = (v, except = []) => ({ S: K.S_OF(v.parent), snap: square(v.parent), bounds: K.boundsOf(v.parent), walls: K.wallsOf(v.parent), tokens: others(v, except), afloat: isBoat(v) ? Boat.afloatOn(v.parent) : null });
// a movement's points for the token's corner, from where it stood to where it ends (Foundry's steps between are left out)
function pointsOf(td, movement) {
  const at = (p) => ({ x: Number(p?.x), y: Number(p?.y) });
  const way = [...(movement?.passed?.waypoints ?? []), ...(movement?.pending?.waypoints ?? [])].filter((p) => p && !p.intermediate).map(at);
  return [movement?.origin ? at(movement.origin) : K.posOf(td), ...way, ...(movement?.destination ? [at(movement.destination)] : [])].filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
}
const lieOf = (v) => ({ box: K.boxOf(v), face: faceOf(v) });
// lay: how it lay as it set out, where it has turned since
export const roomFor = (v, path, lay = lieOf(v)) => V.roomFor({ box: { ...lay.box, ...path[0] }, spec: specOn(v), face: lay.face, path, team: teamOf(v).length, hands: handsOf(v).length, ...around(v) });

// ---------------------------------------------------------------- before a move (every window)
function onPreMove(td, movement, operation) {
  try {
    if ([operation, movement, movement?.options, operation?.options].some((o) => markedOp(o) || o?.malusAboard)) return undefined;
    const from = movement?.origin ?? K.posOf(td), to = movement?.destination;
    const h = harnessOf(td);
    // No step: a change of size. The system writes a sheet's own size back to its tokens at every update of the sheet (WFRP4e
    // 10.1.2), and Foundry 14 judges that here as a move: in harness, or at a handle, a token keeps the squares placeTeam gave it,
    // and a sea ship's marker its one
    if (!to || (Number(to.x) === Number(from.x) && Number(to.y) === Number(from.y))) return to && (h || vOf(td).deck) ? false : undefined;
    const v0 = h ? pulling(td) : null;
    if (v0 && !h.hand) return refuse(S.harness(td.name, v0.name), v0);
    if (isDeck(td)) return G().user?.isGM ? undefined : refuse(Boat.B.staysPut(td.name), td);
    if (!isDriven(td)) return undefined;
    const u = G().user, method = K.methodOf(td, operation, movement), d = Aboard.driver(td);
    if (method === "undo") return refuse(S.undo(td.name), td);
    if (u?.isGM && method !== "api" && !(d && K.playsPC(d.actor))) return undefined;      // the DM's own hand sets a vehicle down where it likes
    if (!u?.isGM && !(d && K.playedBy(d.actor, u))) return refuse(isBoat(td) ? Boat.notYours(td, d) : d ? S.reinsTaken(d.name, td.name) : people(td) ? S.tooFewHands(td.name, 0, specOn(td).min) : S.noDriver(td.name), td);
    const no = stuck(td);
    if (no) return refuse(no, td);
    const points = pointsOf(td, movement), against = isBoat(td) ? Boat.notThatWay(td, points) : "";
    if (against) return refuse(against, td);
    const r = roomFor(td, points);
    return r.ok ? undefined : refuse(V.wayLine(td.name, r.by), td);
  } catch (e) { console.warn("Malus vehicle | a move", e); return undefined; }
}
// The driver's own token, or the lead bearer's, dragged off the vehicle is the vehicle driven that far (aboard.js asks, in
// the window that dragged it). -> true when it was that, and the drag itself is not to happen
function drag(v, td, movement, operation) {
  if (Aboard.driver(v)?.id !== td.id) return false;
  const pts = pointsOf(td, movement), end = pts.at(-1), from = pts[0], size = K.S_OF(v.parent);
  if (!end || (!harnessOf(td) && overlap(K.boxOf(v), { ...K.boxOf(td), ...end }))) return false;   // another seat on it
  const at = K.posOf(v), step = (d) => (square(v.parent) ? Math.round(d / size) * size : d);
  const way = pts.slice(1).map((p) => ({ x: at.x + step(p.x - from.x), y: at.y + step(p.y - from.y) }));
  const method = K.methodOf(td, operation, movement) ?? "dragging";
  Promise.resolve().then(() => v.move(way, { method, autoRotate: false, showRuler: false })).catch((e) => console.warn("Malus vehicle | driven by the driver's token", e));
  return true;
}
// someone aboard moved by hand to `to`: "" (another seat, or off it) | why not
function still(v, td, to) {
  if (!to || overlap(K.boxOf(v), { ...K.boxOf(td), x: Number(to.x), y: Number(to.y) })) return "";
  const loose = !!Wreck.looseOf(v);
  return loose || onTheMove(v) ? S.stay(v.name, loose) : "";
}

// ---------------------------------------------------------------- after a move (the table GM's window, by aboard.js's carry)
const lastAt = new Map();   // vehicle token id -> where it stood when it was last settled
// the points it just went by: Foundry's movement when it ends where the vehicle is now, else a straight line from before
function wayOf(v, movement) {
  const now = K.posOf(v), near = (p) => p && Math.abs(p.x - now.x) < 1 && Math.abs(p.y - now.y) < 1;
  const pts = movement ? pointsOf(v, { origin: movement.origin, passed: movement.passed, destination: movement.destination }) : [];
  if (pts.length > 1 && near(pts.at(-1))) return pts;
  const was = lastAt.get(v.id);
  return was ? [was, now] : [now];
}
const token = (v, id) => v.parent?.tokens?.get?.(id) ?? null;
// its animals and its bearers to their places, as it stands and faces now
export async function placeTeam(v) {
  const box = K.boxOf(v), face = faceOf(v), size = K.S_OF(v.parent), team = teamOf(v), hands = handsOf(v);
  const at = [...V.teamPlaces({ box, face, count: team.length, S: size }), ...V.handlePlaces({ box, face, count: hands.length, S: size })];
  const go = (t, i) => Aboard.put(t, { x: at[i].x, y: at[i].y, elevation: 0, width: at[i].w / size, height: at[i].h / size });
  // the one who leads at the handles goes the vehicle's way, which is counted as driven (tally): not once more as walked
  await Promise.all([...team, ...hands].map((t, i) => (t === hands[0] ? carried(t, () => go(t, i)) : go(t, i))));
}
const isDrawn = (v, art) => Number(v.rotation) === art.rotation && Number(v.texture?.scaleX ?? 1) === art.scale && Number(v.texture?.anchorY ?? 0.5) === art.y;
// A vehicle's picture lies with its body's middle on the middle of its squares. The Isometric Perspective module (14.0.6, on
// Dustin's PC) puts every token's picture back on the picture's own middle, on a flat map too, whenever a token is made,
// changed or drawn: this comes after it, in every window (read and seen on the PC, 2026-12-24).
function pinPicture(token) {
  const m = token?.mesh, t = token?.document?.texture;
  if (!m?.anchor || !t || (m.anchor.x === (t.anchorX ?? 0.5) && m.anchor.y === (t.anchorY ?? 0.5)) || !isDriven(token.document)) return;
  m.anchor.set(t.anchorX ?? 0.5, t.anchorY ?? 0.5);
}
// a vehicle turned to face another way: its box about its own middle, its picture, everyone's seat
export async function turnTo(v, face) {
  const spec = specOn(v), was = K.boxOf(v), had = faceOf(v), size = K.S_OF(v.parent), to = V.turned(was, spec, face, { S: size, snap: square(v.parent) });
  const same = had === face && to.w === was.w && to.h === was.h;
  const art = V.artFor(spec, face, V.pictureAt(v.texture?.src, V.stateOf(flagOf(v.actor)).art));
  if (same && vOf(v).face === face && isDrawn(v, art)) return v;
  const seats = same ? [] : Aboard.people(v).map((t) => { const f = Aboard.aboardOf(t); return { t, f, ...V.seatTurned(f, K.boxOf(t), { ...was, face: had }, { ...to, face }) }; });
  await v.update({ [`flags.world.${V.FLAG}.face`]: face, rotation: art.rotation, "texture.scaleX": art.scale, "texture.scaleY": art.scale,
    "texture.anchorX": art.x, "texture.anchorY": art.y }, { ...MARK, animate: false });
  if (!same) await Aboard.put(token(v, v.id) ?? v, { x: to.x, y: to.y, elevation: Aboard.elev(v), width: to.w / size, height: to.h / size });
  for (const s of seats) await s.t.update({ "flags.world.malusAboard": { ...s.f, dx: s.dx, dy: s.dy } }, { ...MARK });
  return token(v, v.id) ?? v;
}
// aboard.js, before it carries the people: turned the way it went, its team in front. o: {marked: code's own move,
// movement: Foundry's}
async function settle(v, { marked = false, movement = null } = {}) {
  if (!specOn(v)) return;
  const path = marked ? [] : wayOf(v, movement), lay = lieOf(v);
  let now = v;
  if (path.length > 1) now = await turnTo(v, V.headingAlong(path, faceOf(v)));
  await placeTeam(now);
  lastAt.set(v.id, K.posOf(now));
  if (path.length > 1) await tally(now, movement, path, lay);
}

// ---------------------------------------------------------------- a driver's turn (table rule, answer 5)
// what a move in a fight spent: kept on the driver's token, told to the DM, and the Drive test it calls for
async function tally(v, movement, path, lay) {
  if (isBoat(v)) await Boat.steered(v, path, lay);
  const d = Aboard.driver(v), c = d ? fightOf(d) : null;
  if (!c) return;
  const measured = Number(movement?.passed?.distance);
  const yards = (Number.isFinite(measured) && measured > 0 ? measured : legsOf(v, path).reduce((n, l) => n + l.yards, 0)) / flowOf(v, path[0], path.at(-1));
  if (!(yards > 0)) return;
  if (isBoat(v)) return Boat.tally(v, d, c, yards);
  const paces = pacesOf(v), slow = V.slowest(pullers(v)), before = droveOf(d, c, { kept: true }), total = before.yards + yards, pace = V.paceFor(total, paces) ?? "run";
  const t = V.driveTest({ fight: true, pace, skilled: drives(d.actor), done: before.test, people: people(v) });
  await drove(d, c, { yards: total, share: slow?.run > 0 ? total / slow.run : 1, test: t ? t.why : before.test });
  Aboard.tell(S.drove(named(d), v.name, pace, total), d.actor);
  if (t) await askDrive(v, d, t.why);
}
// A Drive test for a driver, here and on the road (vehicle-road.js): a PC's owed in their player's window, an NPC's rolled now.
// penalty: the load's -SL, counted here, once: the test is made on the driver's own sheet, where the system's penalty for
// the vehicle does not reach. -> {state, result?, why?} of the test engine's
export async function giveDrive(driver, vehicle, { why, difficulty = "challenging", modifier = 0, penalty = 0, asker, data = {} }) {
  const t = tests();
  if (!t?.giveTest) return { state: "failed", why: "the test engine is not loaded in the table's window" };
  const spec = { skill: "Drive", difficulty, modifier, slBonus: penalty, why: S.driveTestWhy(vehicle, why) };
  const r = (await (K.playsPC(driver) ? t.giveTest(driver, { ...spec, asker, data: { ...data, why } }) : t.rollNPC(driver, spec))) ?? { state: "failed", why: "no answer" };
  T.tests.push({ at: Date.now(), driver: driver.name, why, slBonus: penalty, state: r.state ?? null });
  if (T.tests.length > 20) T.tests.shift();
  return r;
}
export const whyNot = (r) => (r.state === "away" ? "their player is not in the game" : r.why ?? "no reason given");
export const notGiven = (driver, vehicle, r) => `${K.playsPC(driver) ? first(driver.name) : driver.name}'s Drive Test for ${vehicle} could not be given (${whyNot(r)}).`;
async function askDrive(v, d, why) {
  const then = { gait: Wreck.gaitOf(v), round: fightOf(d)?.round ?? null };   // a player may roll it a Turn later: how it went, and when
  const r = await giveDrive(d.actor, v.name, { why, penalty: loadOf(v).penalty, asker: "vehicle_drive", data: { scene: v.parent?.id ?? null, vehicle: v.id, driver: d.id, ...then } });
  if (r.state === "rolled") { if (!r.result.ok) Aboard.tell(await driveFailed(v, d, why, r.result, then), d.actor); }
  else if (r.state !== "owed") Aboard.tell(notGiven(d.actor, v.name, r), d.actor);
}
// a d10 rolled in the open -> the number. forced: the PC step's own, which rolls and posts nothing
export async function d10(flavor, { alias = null, forced = null } = {}) {
  if (forced) return forced;
  const r = await new globalThis.Roll("1d10").evaluate();
  try { await r.toMessage({ flavor, ...(alias ? { speaker: { alias } } : {}), flags: { "malus-narrator": { machine: true } } }); } catch { /* the number stands */ }
  return Number(r.total) || 1;
}
const onDriveResult = async ({ entry, actor, result }) => {
  const d = entry?.data ?? {}, scene = G().scenes.get(d.scene), v = scene?.tokens?.get(d.vehicle), td = scene?.tokens?.get(d.driver);
  if (result?.ok) return `${v?.name ?? "The vehicle"} stays in hand.`;
  return v && td ? driveFailed(v, td, d.why, result, d) : S.driveFailed(first(actor?.name), v?.name ?? "the vehicle", failWords(result));
};
// a Run's failure, by the book; with no training, what goes wrong is the DM's. An Astounding Failure (-6 SL, or a Fumble) is a Vehicle Mishap, either way
async function driveFailed(v, d, why, result, then) {
  if (why === V.OWES.run) return Wreck.runFailed(v, d, result, then);
  return S.driveFailed(named(d), v.name, failWords(result)) + (astounding(result) ? ` ${await Wreck.mishap(Wreck.rigOn(v), then.gait)}` : "");
}

// ---------------------------------------------------------------- the team and the handles (the table GM's window)
// tokens in harness, or at the handles, all at once and in this order (they stay where they stand: placeTeam moves them)
function enlist(v, tds, hand = false) {
  const list = hand ? handsOf(v) : teamOf(v), next = list.length ? Number(harnessOf(list.at(-1)).slot) + 1 : 0;
  return Promise.all(tds.map((td, i) => td.update({ [`flags.world.${V.TEAM}`]: { vehicle: v.id, slot: next + i, own: K.squaresOf(td), ...(hand ? { hand: true } : {}) } }, { ...MARK })));
}
// one more in harness, or at a handle, where the whole length has room -> "" | why not (nothing done)
async function harness(v, td, hand) {
  const spec = specOn(v), list = hand ? handsOf(v) : teamOf(v);
  if (list.length >= spec.max) return hand ? S.handsFull(v.name) : S.hitchFull(v.name, spec.max);
  const boxes = wholeBoxes(v, hand ? { hands: list.length + 1 } : { team: list.length + 1 }), by = V.inWay(boxes, around(v, [td.id]));
  if (by) return V.wayLine(v.name, by);
  await enlist(v, [td], hand);
  await placeTeam(token(v, v.id) ?? v);
  await changed(v);
  return "";
}
// out of harness, or off the handles: its own size back, where it stands or on the nearest free ground; the rest close up.
// stay: it was moved off by hand and stands where it is
export async function release(td, { stay = false } = {}) {
  const h = harnessOf(td), v = pulling(td), size = K.S_OF(td.parent), lead = v && Aboard.driver(v)?.id === td.id;
  await td.update({ [`flags.world.-=${V.TEAM}`]: null }, { ...MARK });
  const w = Number(h?.own?.width) || 1, ht = Number(h?.own?.height) || 1;
  if (v && lead) await Aboard.letGo(v);
  if (v) await placeTeam(v);
  if (!stay) {
    const now = td.parent.tokens.get(td.id) ?? td, at = { ...K.boxOf(now), w: w * size, h: ht * size };
    const taken = [...td.parent.tokens].filter((t) => t.id !== td.id && !K.gone(t)).map(K.boxOf), bounds = K.boundsOf(td.parent), walls = K.wallsOf(td.parent);
    const spot = V.inWay([at], { S: size, bounds, walls, tokens: taken.map((box) => ({ box })) }) ? ME.freeBeside({ box: v ? K.boxOf(v) : at, size: at, S: size, bounds, taken, walls, rings: 6 }) ?? at : at;
    await Aboard.put(now, { x: spot.x, y: spot.y, elevation: 0, width: w, height: ht });
  }
  const next = v && lead ? handsOf(v)[0] : null;
  if (next) await Aboard.take(next, token(v, v.id) ?? v);
  await changed(v, td);
  return v;
}
export const hitch = (v, td) => harness(v, td, false);
export async function holdHandles(v, td) {
  const no = await harness(v, td, true);
  if (!no && !Aboard.driver(v)) await Aboard.take(td, token(v, v.id) ?? v);
  return no;
}
// what follows any change to who is on it, who drives and what pulls it (vehicle-own.js keeps an owned one's sheet by it).
// v: the vehicle's token (null: it is gone); off: the token just let out of harness
let after = null;
export const onChange = (fn) => { after = fn; };
async function changed(v, off = null) { try { await after?.(v ? token(v, v.id) ?? v : null, off); } catch (e) { K.note("vehicle not kept", { vehicle: v?.name, error: String(e?.message ?? e) }); } }

// a bearer moved off by hand has let go; a vehicle or an animal gone from the map leaves nobody in harness to it
async function onUpdateToken(td, ch, opts) {
  if (!K?.tableGM() || opts?.malusAboard || opts?.malusMount || !("x" in (ch ?? {}) || "y" in (ch ?? {}))) return;
  const h = harnessOf(td), at = opts?.malusStack ? pulling(td) : null;
  if (at) { await Aboard.carry(at); return; }   // stepped aside (stack.js) a moment after it was hitched: back to its place
  if (!h?.hand) return;
  const v = await release(td, { stay: true });
  if (v) Aboard.tell(S.handsOff(named(td), v.name, handsOf(v).length, specOn(v)?.min ?? 1), td.actor);
}
async function onDeleteToken(td) {
  if (!K?.tableGM() || !td?.parent) return;
  if (isDriven(td)) {
    const kept = !!(flagOf(td.actor).owner || flagOf(baseOf(td)).owner);   // a player's own: its team comes with it to the next map
    for (const t of [...td.parent.tokens].filter((x) => harnessOf(x)?.vehicle === td.id)) {
      await release(t);
      if (!kept && K.owned(t.actor)) await K.setState(t.actor, { state: "led", hitchedTo: null });
    }
  } else if (harnessOf(td)) { const v = pulling(td); if (v) { if (vOf(v).driver === td.id) await Aboard.letGo(v); await placeTeam(v); await changed(v); } }
}

// ---------------------------------------------------------------- the DM's lines (the table GM's window)
const lc = (s) => String(s ?? "").trim().toLowerCase().replace(/^the\s+/, "");
function findLand(scene, name) {
  const n = lc(name), all = [...(scene?.tokens ?? [])].filter((t) => !K.gone(t) && isDriven(t)), exact = all.filter((t) => lc(t.name) === n);
  const hits = exact.length ? exact : all.filter((t) => lc(t.name).startsWith(n));
  return hits.length === 1 ? hits[0] : null;
}
// "> Move: Coach to the bridge, trot" (npc.js, after the skycraft's own): the Scene Maker's walk, with this file's plan
// (planMove) and its look at the whole length (onPreMove). -> null (no land vehicle) | "ok..." | "refused: ..." | "failed: ..."
export async function moveLine(scene, p, walk) {
  const on = [...(scene?.tokens ?? [])].find((t) => lc(t.name) === lc(p?.who) && pulling(t));
  if (on) return `failed: [Move] ${on.name} ${harnessOf(on).hand ? "is at the handles of" : "is in harness to"} ${pulling(on).name}: move the vehicle, or "> Do: unhitch ${on.name}"`;
  const v = findLand(scene, p?.who);
  if (!v) return null;
  const d = Aboard.driver(v);
  if (d && K.playsPC(d.actor)) return `refused: [Move] ${S.ruleZero(d.name, v.name)}`;
  if (lc(p.to) === "out") { const pc = Aboard.people(v).find((t) => K.playsPC(t.actor)); if (pc) return `refused: [Move] ${pc.name} is aboard ${v.name}: open the next map, and it comes with everyone in their seats`; }
  if (!d && isBoat(v)) return `failed: [Move] ${Boat.B.nobodyRows(v.name)}`;
  if (!d) return `failed: [Move] ${people(v) ? S.tooFewHands(v.name, 0, specOn(v).min) : `nobody has the reins of ${v.name} (cast it with crew, or "> Do: mount <NPC> on ${v.name}")`}`;
  const no = stuck(v);
  if (no) return `failed: [Move] ${no}`;
  const was = K.posOf(v), n = Date.now(), parts = partsOf(v);
  const said = String((await walk()) ?? "");
  const now = scene.tokens.get(v.id), last = T.refused.at(-1);
  if (now && last?.id === v.id && last.at >= n && K.posOf(now).x === was.x && K.posOf(now).y === was.y) return `failed: [Move] ${last.line}`;
  if (lc(p.to) === "out" && /^ok\b/i.test(said) && now && globalThis.MalusNPC?.putAway) for (const id of parts) await globalThis.MalusNPC.putAway(scene.tokens.get(id), { by: "dm" });
  return said;
}
// npc.js planMove asks for a vehicle's: the whole way when its team can keep the pace the line named and its whole length
// has room there, else as far along it as both allow, square by square back from the goal.
// -> null (no land vehicle) | npc.js planMove's answer, whole: true (the Scene Maker looks for no other end)
export function planMove(td, rt, a = {}) {
  if (!isDriven(td)) return null;
  const word = a.run || a.charge ? "run" : a.trot ? "trot" : a.walk ? "walk" : null, d = Aboard.driver(td), c = d ? fightOf(d) : null;
  const paces = pacesOf(td), spent = c ? droveOf(d, c).yards : 0, left = c ? (word ? paces[word] ?? 0 : V.fastest(paces)) - spent : Infinity;
  if (word && word !== "walk" && !paces[word]) return { ok: false, why: `${paceWords(td, paces)}: no ${word}` };
  if (!(left > 0)) return { ok: false, why: `it has gone ${spent} yards this Round (${paceWords(td, paces)})` };
  const size = K.S_OF(td.parent), b = K.boxOf(td), sq = square(td.parent), to = (n) => (sq ? Math.round(n / size) * size : Math.round(n));
  const measure = (pts) => Math.round(legsOf(td, pts).reduce((n, l) => n + l.yards, 0) * 10) / 10;
  const cornersOf = (way) => [{ x: b.x, y: b.y }, ...way.slice(1).map((p) => ({ x: to(p.x - b.w / 2), y: to(p.y - b.h / 2) }))];
  const all = measure(cornersOf(rt.path));
  let why = null, bank = isBoat(td);   // bank: nothing but the land has stopped her short of the goal
  for (const way of V.backAlong(rt.path, size)) {
    const pts = cornersOf(way), yards = measure(pts);
    if (yards / flowOf(td, pts[0], pts.at(-1)) > left + 0.05) { why ??= paceWords(td, paces); bank = false; continue; }
    if (!(yards > 0)) break;
    const r = roomFor(td, pts);
    if (!r.ok) { why ??= V.wayLine(td.name, r.by).replace(/\.$/, ""); bank &&= r.by?.kind === "land"; continue; }
    const px = V.lengthOf(way) + 1, off = Math.max(0, Math.round((all - yards) * 10) / 10), near = bank && off > 0 && off <= (Math.max(b.w, b.h) / size + 2) * (Number(td.parent.grid?.distance) || 2), short = near ? 0 : off;
    const doors = (rt.doors ?? []).filter((x) => R.alongPath(rt.path, { x: (x.c[0] + x.c[2]) / 2, y: (x.c[1] + x.c[3]) / 2 }) <= px);
    return { ok: true, whole: true, path: pts.map((p) => ({ x: p.x + b.w / 2, y: p.y + b.h / 2 })), yards, doors, short, as: isBoat(td) || word === "walk" || (!word && !c) ? "walk" : "run", notes: near ? [Boat.B.alongside] : short && why ? [why] : [] };
  }
  return { ok: false, why: why ?? `${td.name} is there already` };
}
// everything that goes where a vehicle goes: its team, those at its handles, those aboard -> their token ids
export const partsOf = (v) => (isDriven(v) ? [...teamOf(v), ...handsOf(v), ...Aboard.people(v)].map((t) => t.id) : []);
// an NPC has it: the DM moves it, whoever owns it (Scene Maker)
export const npcDrives = (v) => { const d = isDriven(v) ? Aboard.driver(v) : null; return !!d && !K.playsPC(d.actor); };
// a vehicle that went out and is cast again (Scene Maker): its team and its people come back with it
export async function back(sceneId, id, { hidden = false } = {}) {
  const scene = G().scenes.get(sceneId), v = scene?.tokens?.get(id);
  if (!v || !isDriven(v)) return;
  for (const t of [...scene.tokens].filter((x) => K.gone(x) && (harnessOf(x)?.vehicle === id || Aboard.aboardOf(x)?.craft === id))) await globalThis.MalusNPC?.bringBack?.(t, { by: "dm", hidden });
  await Aboard.carry(v);
}
// "> Do: hitch <animal> to <vehicle>" and "> Do: unhitch <animal>" (do.js): the DM's own animals; a player's is theirs
export async function line(form, a, { scene, isPlayerToken, pick } = {}) {
  if (!scene || typeof pick !== "function" || typeof isPlayerToken !== "function") return "failed: no map is up for the players";
  const f = pick([...scene.tokens], a.animal, "token", ` on "${scene.name}"`);
  if (f.error) return `failed: ${f.error}`;
  const beast = f.hit;
  if (form === "unhitch") {
    const v = pulling(beast);
    if (!v || harnessOf(beast).hand) return `refused: ${beast.name} is in no harness`;
    await release(beast);
    if (K.owned(beast.actor)) await K.setState(beast.actor, { state: "led", hitchedTo: null });
    const joins = await Wreck.joinFight(scene.tokens.get(beast.id) ?? beast);
    return `ok: ${beast.name} is out of the harness of ${v.name}${teamOf(v).length ? "" : ", which has nothing left to pull it"}${joins ? `. ${joins}` : ""}`;
  }
  const g = pick([...scene.tokens].filter(isLand), a.vehicle, "vehicle", ` on "${scene.name}"`);
  if (g.error) return `failed: ${g.error}`;
  const v = g.hit;
  if (K.owned(beast.actor)) return `refused: ${beast.name} is a player's animal: its own player hitches it with the panel's Hitch button (Rule Zero)`;
  if (beast.actor?.type !== "creature") return `refused: ${beast.name} is no animal`;
  if (people(v)) return `refused: ${v.name} is carried or pushed by people, never pulled by an animal`;
  if (pulling(beast)) return `refused: ${beast.name} is in harness to ${pulling(beast).name} already`;
  if (K.riderOf(beast)) return `refused: ${S.hitchRidden(beast.name)}`;
  if (!wholeBoxes(v).some((b) => ME.touching(b, K.boxOf(beast), K.S_OF(scene)))) return `refused: ${beast.name} is not beside ${v.name}: walk it there first ("> Move: ${beast.name} to ${v.name}")`;
  const no = await hitch(v, beast), need = specOn(v).min, n = teamOf(v).length;
  return no ? `failed: ${no}` : `ok: ${beast.name} is in harness to ${v.name}${n < need ? ` (${n} of the ${need} it is meant to have)` : ""}`;
}
// Scene Maker's cast {crew, team}: the animals' tokens it has just made (on the vehicle's own ground), put in harness; the
// vehicle moved and turned to where the whole length has room, on the grid (with no team too). ids: their token ids.
// In harness first: so none of them counts as in the way, or steps aside (stack.js). -> {line} | {error}
export async function team(sceneId, vehicleId, ids = []) {
  const scene = G().scenes.get(sceneId), v = scene?.tokens?.get(vehicleId), spec = v ? specOn(v) : null;
  if (!spec) return { error: `${v?.name ?? "that token"} takes no team` };
  const beasts = [].concat(ids).map((id) => scene.tokens.get(id)).filter(Boolean).slice(0, spec.max);
  if (beasts.length && (spec.water || V.byPeople(spec))) return { error: spec.water ? `${v.name} is a boat: no animal pulls her` : `${v.name} is carried or pushed by people` };
  await enlist(v, beasts);
  const size = K.S_OF(scene), was = K.boxOf(v), onGrid = (n) => (square(scene) ? Math.round(n / size) * size : n);
  const spot = V.spotFor({ near: { ...was, x: onGrid(was.x), y: onGrid(was.y) }, spec, team: beasts.length, ...around(v), faces: [faceOf(v), "e", "w", "n", "s"], here: true, ...(spec.water ? { rings: Boat.FAR } : {}) });
  if (!spot && spec.water) return { error: Boat.B.noWaterHere(v.name) };
  if (!spot) { for (const b of beasts) await release(b); return { error: `${v.name} has no room there with ${beasts.length} animals in front: cast it on more open ground` }; }
  await Aboard.put(v, { x: spot.box.x, y: spot.box.y, elevation: 0, width: spot.box.w / size, height: spot.box.h / size });
  await turnTo(scene.tokens.get(v.id) ?? v, spot.face);
  lastAt.set(v.id, K.posOf(scene.tokens.get(v.id) ?? v));
  await Aboard.carry(scene.tokens.get(v.id) ?? v);
  const n = teamOf(v).length;
  if (spec.water) return { line: Boat.placed(scene.tokens.get(v.id) ?? v) };
  if (!beasts.length) return { line: "" };
  return { line: `${v.name} has ${n} in harness${n < spec.min ? ` (${spec.min} is the book's fewest)` : ""}. ${V.paceWords(v.name, pacesOf(v))}.` };
}

// ---------------------------------------------------------------- made from its sheet
// A vehicle's create data (cast, or a player's Pay), before Actor.create: its own picture, the squares it takes, the flag
// that says what it is, and one role on its sheet. Without a picture and a role the Sea of Claws module swaps in a ship's
// and asks every window whether to add roles and tests (read on the PC, 2026-12-23). Anything else is left as it is.
export function dress(data) {
  const spec = data?.type === "vehicle" ? V.craftOf(data.flags?.world?.[V.FLAG]?.sheet ?? data.name) : null;
  if (!spec) return Ship.dress(data);   // a ship of the sea, or nothing of ours
  if (spec.water) return Boat.dress(data, spec);
  const pic = V.pictureOf(spec), art = V.artFor(spec, "n", pic), z = V.sizeFor(spec, "n"), pt = data.prototypeToken ?? {};
  data.img = pic.img;
  data.system = { ...(data.system ?? {}), details: { ...(data.system?.details ?? {}), size: { ...(data.system?.details?.size ?? {}), value: "lrg" } } };
  data.prototypeToken = { ...pt, width: z.width, height: z.height, rotation: art.rotation, lockRotation: false,
    texture: { ...(pt.texture ?? {}), src: pic.img, fit: "contain", scaleX: art.scale, scaleY: art.scale, anchorX: art.x, anchorY: art.y },
    flags: { ...(pt.flags ?? {}), world: { ...(pt.flags?.world ?? {}), [V.FLAG]: { face: "n" } }, wfrp4e: { ...(pt.flags?.wfrp4e ?? {}), hidePassengers: true } } };
  data.flags = { ...(data.flags ?? {}), world: { ...(data.flags?.world ?? {}), [V.FLAG]: { ...(data.flags?.world?.[V.FLAG] ?? {}), sheet: spec.name, art: pic.points } } };
  if (![...(data.items ?? [])].some((i) => i.type === "vehicleRole")) data.items = [...(data.items ?? []), { ...V.ROLE[spec.pull] }];
  return data;
}
// A sheet cast before there was a dress() (a grey picture on one square) is given it now, once; and so is one that wears
// another kind's piece, as each did while the cart's was the only one. A picture somebody chose elsewhere stays.
export async function redress(actor) {
  const spec = specOf(actor), worn = V.pictureAt(actor?.img);
  if (spec?.water) return Boat.redress(actor);
  if (!spec) return Ship.redress(actor);
  if (flagOf(actor).sheet && (!worn.at || worn === V.pictureOf(spec))) return;
  const had = [...(actor.items ?? [])].length, d = dress(actor.toObject());
  await actor.update({ img: d.img, "system.details.size.value": d.system.details.size.value, prototypeToken: d.prototypeToken, [`flags.world.${V.FLAG}`]: d.flags.world[V.FLAG] });
  if (d.items.length > had) await actor.createEmbeddedDocuments("Item", [d.items.at(-1)]);
}

// ---------------------------------------------------------------- what a land vehicle is to aboard.js
export const LAND = {
  key: "land", flag: V.FLAG, seat: "driver", is: isLand,
  skill: (a) => driveItem(a),
  takes: (td, v) => !K.playsPC(td.actor) && !people(v) && drives(td.actor),   // a player takes the reins with their own button
  room: () => null,                                                           // the books cap it by weight, not by seats
  still, drag, settle, changed,
  station: async (td, v) => people(v) && handsOf(v).length < specOn(v).max && !(await holdHandles(v, td)),
  crewDrives: (v) => !people(v),
  leap: (td, v) => Wreck.leap(td, v),                                          // onto one that is moving (Build 2)
  jump: (td, v) => (Wreck.looseOf(v) ? Wreck.jump(td, v) : null),              // off a runaway
  hands: handsOf, holds: (td) => (harnessOf(td)?.hand ? pulling(td) : null),
  lines: {
    boarded: (who, v, took) => `${S.boarded(who, v)}${took ? ` ${S.reinsTaken(who, v)}` : ""}`,
    alighted: (who, v) => S.alighted(who, v), full: S.full, crew: S.crew, ruleZero: S.ruleZero,
  },
};

// ---------------------------------------------------------------- wiring (mount.js initMount hands the kit over)
export function initVehicle(kit) {
  K = kit;
  Aboard.addKind(LAND);
  const H = globalThis.Hooks;
  if (!H || initVehicle.done) return globalThis.MalusVehicle;
  initVehicle.done = true;
  H.on("preMoveToken", onPreMove);
  H.on("updateToken", (td, ch, opts) => { onUpdateToken(td, ch, opts).catch((e) => console.warn("Malus vehicle | a bearer", e)); });
  // the game is ready by now (narrator.js), so these come after the other modules' own hooks: the last one's word stands
  H.on("refreshToken", pinPicture);
  for (const h of ["createToken", "updateToken"]) H.on(h, (td) => pinPicture(td?.object));
  for (const t of globalThis.canvas?.tokens?.placeables ?? []) pinPicture(t);          // the map this window opened on
  H.on("deleteToken", (td) => { onDeleteToken(td).catch((e) => console.warn("Malus vehicle | a token gone", e)); });
  try { tests()?.onResult?.("vehicle_drive", onDriveResult); } catch (e) { console.warn("Malus vehicle | test handlers", e); }
  globalThis.MalusVehicle = {
    build: V.BUILD, engine: V, isLand, isBoat, isDeck, isDriven, specOn, faceOf, teamOf, handsOf, harnessOf, pacesOf, paceWords, runOf, flowOf, loadOf, onTheMove, moveLine, planMove, partsOf, npcDrives, back, line, team, dress, redress, specOf,
    // the PC step (dm-kit/build-test/vehicles): what this window refused and which tests it gave
    test: { refused: () => T.refused.slice(), tests: () => T.tests.slice(), whole: (sceneId, id) => { const v = G().scenes.get(sceneId)?.tokens?.get(id); return v ? wholeBoxes(v) : null; },
      turn: async (sceneId, id, face) => { const v = G().scenes.get(sceneId)?.tokens?.get(id); if (v) await placeTeam(await turnTo(v, face)); return !!v; } },
  };
  console.log(`Malus DM | land vehicles ready (${V.BUILD})`);
  return globalThis.MalusVehicle;
}
