// Malus Narrator: who is aboard a vehicle, in Foundry (driven vehicles #131, Build 1; brief
// project-files/briefs/driven-vehicles.md, "One home for people aboard"): who is on it and where they sit, who has its
// controls (a craft's stick, a cart's reins, a boat's tiller), a player lent the vehicle while they hold them, and
// everyone carried when it moves. Taken out of sky.js as it stood; the pure half is aboard-engine.js.
//   - a person's token aboard carries the flag world.malusAboard {craft, dx, dy, at}. The system's passengers list is kept
//     in step, so the vehicle sheet's own weapon roll can pick them. When the vehicle moves or climbs, everyone aboard is
//     carried with it (the table GM's window), whoever moved it: they chose to board.
//   - what a vehicle is, who steers it and when nobody may get on or off is its KIND's to say: sky.js adds the skycraft,
//     a later file the land vehicles, the boats and the ships (addKind). This file asks the kind and never names one.
// It works through mount.js's hands (the kit K it is handed). Campaign-neutral: no scene, actor or player name here.
// Proved in the PC step (dm-kit/build-test/mounts/test-skycraft.mjs).
import * as E from "./aboard-engine.js";
import * as ME from "./mount-engine.js";
import { markedOp } from "./hands-engine.js";

const OWNER = () => globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3;
const INHERIT = () => globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.INHERIT ?? -1;
const G = () => globalThis.game;
// the mark on this file's own moves and writes: the #110 guard and mount.js let malusMount by, the carry here answers neither
const MARK = { malusMount: true, malusAboard: true };
let K = null;
const T = { carried: 0 };

// ---------------------------------------------------------------- the kinds of vehicle
// {key, flag, seat: on the vehicle's TOKEN, flags.world[flag][seat] is the token id of whoever has the controls (and
//    flags.world[flag].lent what each player had on its sheet before),
//  is(v): a token is one of these,
//  skill(actor, v): the skill item they steer it by | null,
//  takes(td, v): someone getting on takes free controls at once,
//  room(v, aboard): places left | null (no number caps it),
//  shut(v, dm): "" or the line why nobody gets on or off now (dm: with the DM's own way out of it),
//  still(v, td, to): "" or the line why someone aboard is not moved by hand to `to` (its top-left corner),
//  and, for a vehicle on the ground (vehicle.js): hands(v) those at its handles, not aboard, who may have the controls;
//    holds(td) the vehicle whose handle a token has; drag(v, td, movement, operation) true when moving that token by hand
//    moved the vehicle instead; leap(td, v) and jump(td, v) getting on or off one that moves, by a Test: the DM's line of
//    what came of it, null when it takes none; settle(v, {marked, movement}) the vehicle itself put right after a move, before its people
//    are carried; changed(v) told after anyone gets on or off, or takes or leaves the controls; station(td, v) one of a
//    cast's crew put elsewhere than aboard (true: done), crewDrives(v) its first named takes controls nobody trained took;
//    ground(v) what the squares beside it must be to step down to: a box -> yes or no (a boat's: dry; boat.js),
//  lines: {boarded(who, vehicle, took), alighted(who, vehicle), full(vehicle), crew(vehicle, names, driver), ruleZero(who, vehicle)}}
const KINDS = [];
export function addKind(k) {
  const i = KINDS.findIndex((x) => x.key === k.key);
  if (i < 0) KINDS.push(k); else KINDS[i] = k;
  return k;
}
export const kindOf = (v) => (v ? KINDS.find((k) => k.is(v)) ?? null : null);

// ---------------------------------------------------------------- reading the world
export const elev = (td) => Number(td?._source?.elevation ?? td?.elevation) || 0;
export const aboardOf = (td) => td?.flags?.world?.[E.ABOARD] ?? null;
// the vehicle's token this token is aboard | null
export const on = (td) => { const a = aboardOf(td); return a ? td.parent?.tokens?.get?.(a.craft) ?? null : null; };
export const people = (v) => [...(v?.parent?.tokens ?? [])].filter((t) => t.id !== v.id && aboardOf(t)?.craft === v.id && !K.gone(t));
const flagsOf = (v, k = kindOf(v)) => (k ? v?.flags?.world?.[k.flag] ?? {} : {});
// the token of whoever has the controls | null
export function driver(v) {
  const k = kindOf(v), id = k ? flagsOf(v, k)[k.seat] : null;
  return id ? [...people(v), ...(k.hands?.(v) ?? [])].find((t) => t.id === id) ?? null : null;
}
// the vehicle whose handle this token has, though it is not aboard | null
const heldBy = (td) => { for (const k of KINDS) { const v = k.holds?.(td); if (v) return v; } return null; };
const corner = (td, to) => ({ ...K.boxOf(td), x: Number(to?.x), y: Number(to?.y) });
// Is this move of a token by hand no walk of its own: another seat on its vehicle, or the driver's token dragging the
// vehicle along? (move-limit.js and stack.js ask, in the window that made it)
export function notWalk(td, to) {
  const v = on(td) ?? heldBy(td);
  return !!to && !!kindOf(v)?.drag && (driver(v)?.id === td.id || E.overlap(K.boxOf(v), corner(td, to)));
}
const changed = async (v) => { await kindOf(v)?.changed?.(v); };
// who steers it, and by what: {token, item: the skill they steer it by | null} | null
export function driverOf(v) {
  const p = driver(v);
  return p ? { token: p, item: kindOf(v).skill?.(p.actor, v) ?? null } : null;
}
export const placesLeft = (v) => kindOf(v)?.room?.(v, people(v).length) ?? null;
export const nameOf = (td) => (K.playsPC(td?.actor) ? E.first(td.name) : td?.name ?? "someone");
// what this window told and did, for the PC step: mount.js's log and the test engine's (read in the table window through
// MalusTests.ask("state"); nothing written to the world)
function dbg(what, more = {}) {
  try { K.note(what, more); const t = globalThis.MalusTests; if (t && Array.isArray(t.log)) t.log = [...t.log, { at: Date.now(), what: `${what} ${JSON.stringify(more).slice(0, 600)}` }].slice(-60); } catch {}
}
// a fact for the DM's digest, about a vehicle or who is on it
export const tell = (line, actor) => { if (!line) return; K.say(line, K.spaceOf(actor)); if (K.tableGM()) dbg("aboard told", { text: String(line).slice(0, 500) }); };

// ---------------------------------------------------------------- moving tokens (code's own moves say so)
// a token to x, y and a height, by move() with walls ignored (a carry follows the vehicle, the walls were the vehicle's
// business), or a plain update where move() did not get there
// width, height: its squares too, when they change (a cart that turned, an animal in harness)
export async function put(td, { x, y, elevation, width = null, height = null } = {}) {
  const scene = td.parent, now = () => scene?.tokens?.get?.(td.id) ?? td;
  const p = K.posOf(now()), tx = Math.round(x ?? p.x), ty = Math.round(y ?? p.y), te = Number(elevation ?? elev(now())) || 0;
  const size = { ...(width ? { width } : {}), ...(height ? { height } : {}) };
  const fits = (n) => Object.entries(size).every(([k, w]) => Math.abs((Number(n._source?.[k] ?? n[k]) || 1) - w) < 0.01);
  const there = () => { const n = now(), q = K.posOf(n); return Math.abs(q.x - tx) < 0.5 && Math.abs(q.y - ty) < 0.5 && Math.abs(elev(n) - te) < 0.01 && fits(n); };
  if (there()) return true;
  try { globalThis.MalusHands?.allow?.(td.id, 8000); } catch {}
  if ((tx !== p.x || ty !== p.y) && typeof now().move === "function") {
    try { await now().move([{ x: tx, y: ty, elevation: te, ...size }], { method: "api", autoRotate: false, showRuler: false, ...MARK, constrainOptions: { ignoreWalls: true, ignoreCost: true } }); }
    catch (e) { K.note("aboard move() failed", { token: td.name, error: String(e?.message ?? e) }); }
    if (there()) return true;
  }
  await now().update({ x: tx, y: ty, elevation: te, ...size }, { ...MARK, animate: false });
  return there();
}
// what the vehicle's token keeps, in its kind's own flag: {key: value}, undefined takes the key away
export const keep = (v, patch) => { const f = kindOf(v).flag; return v.update(Object.fromEntries(Object.entries(patch).map(([k, x]) => [x === undefined ? `flags.world.${f}.-=${k}` : `flags.world.${f}.${k}`, x ?? null])), { ...MARK }); };

async function passengers(v, actorId, getsOn) {
  const next = E.passengerList(v?.actor?.system?.passengers?.list, actorId, getsOn);
  if (!next) return;
  try { await v.actor.update({ "system.passengers.list": next }); } catch (e) { K.note("passengers not kept", { craft: v.name, error: String(e?.message ?? e) }); }
}

// ---------------------------------------------------------------- the controls
// lent: a player could not drag a vehicle the DM cast, so their PC at its controls could not steer it (#111 Build 3, PC
// run 1). While a PC has the controls, its players are Owners of the vehicle (its token's own sheet when unlinked); what
// each had before comes back when the controls are let go. A vehicle they own already (bought) is left alone.
// Never "inherit" back (PC run 2): on an unlinked token's own sheet it sends Foundry's owner check from the sheet to
// the token and back for ever, so the level they had by default is written instead.
const levelOf = (a, u) => {
  const own = a?.ownership ?? {}, v = Number(own[u.id]);
  return Number.isFinite(v) && v !== INHERIT() ? v : Math.max(0, Number(own.default) || 0);
};
async function lend(v, td) {
  const a = v?.actor, pc = td?.actor;
  if (!a || !K.playsPC(pc)) return;
  const lent = {};
  for (const u of [...new Set(K.readersOf(pc))].map((id) => G().users.get(id)))
    if (u && !u.isGM && !a.testUserPermission(u, "OWNER")) lent[u.id] = levelOf(a, u);
  if (!Object.keys(lent).length) return;
  try {
    await a.update(Object.fromEntries(Object.keys(lent).map((id) => [`ownership.${id}`, OWNER()])));
    await keep(v, { lent });
    dbg("aboard controls lent", { craft: v.name, driver: td.name, users: Object.keys(lent) });
  } catch (e) { dbg("aboard controls not lent", { craft: v.name, error: String(e?.message ?? e) }); }
}
async function unlend(v) {
  const lent = flagsOf(v).lent, a = v?.actor;
  if (!lent || typeof lent !== "object") return;
  try { if (a) await a.update(Object.fromEntries(Object.entries(lent).map(([id, lvl]) => [`ownership.${id}`, Math.max(0, Number(lvl) || 0)]))); }
  catch (e) { dbg("aboard controls not taken back", { craft: v.name, error: String(e?.message ?? e) }); }
  await keep(v, { lent: undefined });
  dbg("aboard controls taken back", { craft: v.name, users: Object.keys(lent) });
}
// someone aboard takes free controls. -> true when they have them
export async function take(td, v) {
  const p = driver(v);
  if (p) return p.id === td.id;
  if (on(td)?.id !== v.id && heldBy(td)?.id !== v.id) return false;
  await keep(v, { [kindOf(v).seat]: td.id });
  await lend(v, td);
  await changed(v);
  return true;
}
export async function letGo(v) {
  const k = kindOf(v);
  if (!k || !flagsOf(v, k)[k.seat]) return;
  await keep(v, { [k.seat]: undefined });
  await unlend(v);
  await changed(v);
}

// ---------------------------------------------------------------- on and off
// a person onto a vehicle's first free square, at its height; the one its kind says so takes controls nobody has.
// -> true when they took the controls
export async function board(td, v) {
  const S = K.S_OF(v.parent), vb = K.boxOf(v), me = K.boxOf(td);
  const seat = E.seatOn({ craft: vb, size: { w: me.w, h: me.h }, S, taken: people(v).map(K.boxOf) });
  await put(td, { x: seat.x, y: seat.y, elevation: elev(v) });
  // at: where the vehicle stood, so the steps they took to it are not read as its own (fight-vehicle.js, #129)
  await td.update({ [`flags.world.${E.ABOARD}`]: { craft: v.id, dx: seat.x - vb.x, dy: seat.y - vb.y, at: { ...K.posOf(v), e: elev(v) } } }, { ...MARK });
  if (!v.flags?.wfrp4e?.hidePassengers) await v.update({ "flags.wfrp4e.hidePassengers": true }, { ...MARK });
  await passengers(v, td.actorId, true);
  await changed(v);
  return !driver(v) && !!kindOf(v).takes?.(td, v) && take(td, v);
}
// a person no longer aboard: the flag gone, the controls let go, out of the passengers list (their token stays where it is)
export async function leave(td, v) {
  const drove = v ? driver(v)?.id === td.id : false;
  await td.update({ [`flags.world.-=${E.ABOARD}`]: null }, { ...MARK });
  if (!v) return;
  if (drove) await letGo(v);
  await passengers(v, td.actorId, false);
  await changed(v);
}
// the free square beside a vehicle a person steps down to (on no other token, inside the map, no wall between)
export function beside(v, td) {
  const scene = v.parent, me = K.boxOf(td);
  const taken = [...scene.tokens].filter((t) => t.id !== td.id && t.id !== v.id && !K.gone(t) && !(elev(t) > 0) && aboardOf(t)?.craft !== v.id).map(K.boxOf);
  return ME.freeBeside({ box: K.boxOf(v), size: { w: me.w, h: me.h }, S: K.S_OF(scene), bounds: K.boundsOf(scene), taken, walls: K.wallsOf(scene), rings: 2, fits: kindOf(v)?.ground?.(v) ?? null });
}
// a person off the vehicle and down beside it. -> false when no square beside it is free (nothing done)
export async function alight(td, v) {
  const spot = beside(v, td);
  if (!spot) return false;
  await leave(td, v);
  await put(td, { x: spot.x, y: spot.y, elevation: 0 });
  return true;
}
// may someone aboard be moved by hand to `to`? "" (yes, or they are aboard nothing) | the line why not
export function mayStand(td, to = null) {
  const v = on(td);
  return v ? kindOf(v)?.still?.(v, td, to) || "" : "";
}

// ---------------------------------------------------------------- the carry (the table GM's window)
// everyone aboard to the vehicle's place and height, their own spot on it kept
async function carryAboard(v) {
  const p = K.posOf(v), e = elev(v), mine = globalThis.MalusMoveLimit?.carried ?? ((t, go) => go());   // no yard of theirs in a fight
  for (const t of people(v)) {
    const to = E.carriedTo(p, aboardOf(t)), q = K.posOf(t);
    if (Math.abs(q.x - to.x) < 0.5 && Math.abs(q.y - to.y) < 0.5 && Math.abs(elev(t) - e) < 0.01) continue;
    await mine(t, () => put(t, { ...to, elevation: e }));
    T.carried++;
  }
}
const queue = new Map();   // vehicle token id -> its carry, one after another
// moved: {marked: a move code made, movement: Foundry's own account of a hand's}, for the vehicle's kind to settle it by
export function carry(v, moved = { marked: true }) {
  const now = () => v.parent?.tokens?.get?.(v.id) ?? v;
  const next = (queue.get(v.id) ?? Promise.resolve()).then(async () => { await kindOf(now())?.settle?.(now(), moved); await carryAboard(now()); })
    .catch((e) => { K.note("aboard carry failed", { craft: v.name, error: String(e?.message ?? e) }); });
  queue.set(v.id, next);
  return next;
}
async function onUpdateToken(td, ch, opts, userId) {
  if (!K?.tableGM() || !td?.parent) return;
  const moved = "x" in (ch ?? {}) || "y" in (ch ?? {}), rose = "elevation" in (ch ?? {});
  if (!moved && !rose) return;
  try {
    if (kindOf(td)) { await carry(td, { marked: !!(opts?.malusAboard || opts?.malusMount), movement: td.movement ?? null }); return; }
    const ab = aboardOf(td);
    if (!ab || !moved || opts?.malusAboard || opts?.malusMount) return;
    // someone aboard moved by a hand: off the vehicle's squares is off it; on them, a new spot on it
    const v = td.parent.tokens.get(ab.craft);
    if (!v) { await leave(td, null); return; }
    if (opts?.malusStack) { await carry(v); return; }   // stepped aside (stack.js) a moment after they got on: back to their seat
    const k = kindOf(v);
    if (k?.shut?.(v)) { K.note("moved aboard while nobody gets off", { token: td.name, craft: v.name, by: G().users.get(userId)?.name ?? null }); return; }
    const vb = K.boxOf(v), tb = K.boxOf(td);
    if (!E.overlap(vb, tb)) {
      await leave(td, v);
      if (elev(td) > 0) await put(td, { elevation: 0 });
      tell(k?.lines.alighted(nameOf(td), v.name), td.actor);
      return;
    }
    await td.update({ [`flags.world.${E.ABOARD}`]: { ...ab, dx: tb.x - vb.x, dy: tb.y - vb.y } }, { ...MARK });
  } catch (e) { K.note("aboard carry failed", { token: td.name, error: String(e?.message ?? e) }); console.warn("Malus aboard | carry", e); }
}
// before a move (every window): someone aboard is not moved by hand or tool where their vehicle's kind says no (a craft in
// the air: it moves, not its people); a vehicle a PC steers is not moved by a GM window's tool (Rule Zero, as the #110
// guard has it for a PC's token)
function onPreMove(td, movement, operation) {
  try {
    if ([operation, movement, movement?.options, operation?.options].some((o) => markedOp(o) || o?.malusAboard)) return undefined;
    const from = movement?.origin ?? K.posOf(td), to = movement?.destination;
    const same = to && from && Number(to.x) === Number(from.x) && Number(to.y) === Number(from.y) && Number(to.elevation ?? elev(td)) === Number(from.elevation ?? elev(td));
    if (same) return undefined;
    const v = on(td) ?? heldBy(td);
    if (v && kindOf(v)?.drag?.(v, td, movement, operation)) return false;   // the vehicle goes instead
    const no = mayStand(td, to);
    if (no) {
      try { globalThis.ui?.notifications?.warn?.(no); } catch {}
      K.note("aboard move refused", { token: td.name, craft: on(td)?.name });
      return false;
    }
    const k = kindOf(td);
    if (!k) return undefined;
    const u = G().user, p = driver(td);
    if (!u?.isGM || !p || !K.playsPC(p.actor)) return undefined;
    if (K.carriesPC(p.actor, u, K.methodOf(td, operation, movement))) return undefined;
    K.note("vehicle move refused (Rule Zero)", { craft: td.name, driver: p.name });
    if (K.tableGM()) tell(k.lines.ruleZero(p.name, td.name), p.actor);
    return false;
  } catch (e) { console.warn("Malus aboard | a move", e); return undefined; }
}

// ---------------------------------------------------------------- the DM's lines (the table GM's window)
// "> Do: mount <NPC> on <vehicle>": an NPC gets on a vehicle it stands beside. -> "ok: ..." | "refused: ..."
export async function npcBoard(rider, v) {
  const L = kindOf(v).lines, no = kindOf(v).shut?.(v);
  if (aboardOf(rider)) return `refused: ${rider.name} is aboard ${on(rider)?.name ?? "a vehicle"} already`;
  if (K.ridesOn(rider)) return `refused: ${rider.name} rides a mount: "> Do: dismount ${rider.name}" first`;
  if (no) return `refused: ${no}`;
  if (!ME.touching(K.boxOf(rider), K.boxOf(v), K.S_OF(v.parent))) return `refused: ${rider.name} is not beside ${v.name}: walk them there first ("> Move: ${rider.name} to ${v.name}")`;
  if (placesLeft(v) === 0) return `refused: ${L.full(v.name)}`;
  const leapt = await kindOf(v).leap?.(rider, v);
  return `ok: ${leapt ?? L.boarded(rider.name, v.name, await board(rider, v))}`;
}
// "> Do: dismount <NPC>" for an NPC aboard a vehicle: it steps down beside it
export async function npcAlight(td) {
  const v = on(td), k = kindOf(v);
  if (!v || !k) { await leave(td, null); return `refused: ${td.name} is aboard nothing on this map`; }
  const no = k.shut?.(v, true);
  if (no) return `refused: ${no}`;
  const jumped = await k.jump?.(td, v);
  if (jumped) return `ok: ${jumped}`;
  if (!(await alight(td, v))) return `failed: no free square beside ${v.name}: move someone first`;
  return `ok: ${k.lines.alighted(td.name, v.name)}`;
}
// Scene Maker's cast {crew}: the crew's tokens it has just made, put aboard in that order (the first who can steer it
// takes the controls); one with no seat steps down beside it. NPCs only. -> {line} | {error}
export async function crew(sceneId, craftId, ids = []) {
  const scene = G().scenes.get(sceneId), v = scene?.tokens?.get(craftId), k = kindOf(v);
  if (!k) return { error: `${v?.name ?? "that token"} is nothing code can put a crew aboard` };
  const list = [].concat(ids).map((id) => scene.tokens.get(id)).filter(Boolean);
  const pc = list.find((t) => K.playsPC(t.actor));
  if (pc) return { error: `${pc.name} is a player's character: only their player boards (Rule Zero)` };
  const names = [], left = [], now = () => scene.tokens.get(v.id) ?? v;
  for (const t of list) {
    if (placesLeft(v) === 0) {
      const spot = beside(v, t);
      if (spot) await put(t, { x: spot.x, y: spot.y, elevation: 0 });
      left.push(t.name);
      continue;
    }
    if (!(await k.station?.(t, now()))) await board(t, now());
    names.push(t.name);
  }
  await carry(now());   // everyone to their seat, whoever stepped aside for another of them meanwhile
  const lead = list.find((t) => on(t)?.id === v.id);
  if (lead && k.crewDrives?.(now()) && !driver(now())) await take(lead, now());   // nobody trained among them: the first named drives
  return { line: k.lines.crew(v.name, names, driver(now())?.name ?? null) + (left.length ? ` No seat for ${left.join(", ")}: beside it.` : "") };
}

// ---------------------------------------------------------------- wiring (mount.js initMount hands the kit over)
export function initAboard(kit) {
  K = kit;
  const H = globalThis.Hooks;
  if (!H || initAboard.done) return globalThis.MalusAboard;
  initAboard.done = true;
  H.on("updateToken", (td, ch, opts, userId) => { onUpdateToken(td, ch, opts, userId); });
  H.on("preMoveToken", onPreMove);
  globalThis.MalusAboard = {
    build: E.BUILD, engine: E, addKind, kindOf, aboardOf, on, people, driver, driverOf, placesLeft, board, leave, alight, take, letGo, carry, mayStand, notWalk,
    put, keep, beside, npcBoard, npcAlight, crew,
    test: { carried: () => T.carried, driver: (sceneId, craftId) => driver(G().scenes.get(sceneId)?.tokens?.get(craftId))?.id ?? null },
  };
  console.log(`Malus DM | people aboard ready (${E.BUILD})`);
  return globalThis.MalusAboard;
}
