// Malus Narrator: skycraft and flying, in Foundry (mounts and skycraft #111, Build 3; brief
// project-files/briefs/mounts.md, "Skycraft"). The rules are sky-engine.js (pure, tools/test/sky-engine.test.mjs); this
// file is their hands, and works through mount.js's own (the kit K it is handed: the digest, the whispers, the carry's
// marked moves, who plays a PC).
//   - aboard: a person's token on a craft carries the flag world.malusAboard {craft, dx, dy}; the craft's token carries
//     world.malusSky {pilot (a token id), coal}. The system's passengers list is kept in step, so the vehicle sheet's own
//     weapon roll can pick them. When the craft moves or climbs, everyone aboard is carried with it (the table GM's
//     window), whoever moved it: they chose to board. In the air nobody aboard moves by hand; on the ground a person
//     moved off the craft has got off.
//   - the panel (each player's window, for the PC it plays): Board and Get off beside a landed craft; Take off, Land,
//     Height and Burst for its pilot, who must have advances in Sail (Skycraft); Fly, Land and Height on a ridden mount
//     with the Flight trait. The player's own click; the table GM's window does it.
//   - the tests by the book: take-off and landing Average (+20) Sail (Skycraft), a gyrocopter's burst Challenging (+0).
//     A PC's is owed in their player's window, an NPC pilot's is rolled. A failure moves nothing and the DM rules it.
//   - in the air (an elevation above 0): a flier is shot at one range band further and shoots at -20 (Core, Flight;
//     fight.js afterSetup asks shotMods); stacking and Engaged count the air apart from the ground (placement.js,
//     npc.js inReach).
//   - coal on the world clock (a gyrocopter's 8 hours, 4 after the steam gun's repeated use; a War Balloon's week), a
//     Critical on a craft in the air (the DM rules the drop), a craft bought by a Dwarf (shop.js), a crew cast aboard
//     (Scene Maker), the DM's "> Move:" with height or land (npc.js) and "> Do: mount|dismount" on a craft (mount.js).
//   - #118: a bought or cast Gyrocopter gets its Steam Gun (a Gyrobomber its Clattergun) from the Dwarfs items pack; the
//     names a vehicle goes by, for the size fight.js gives a shot at it.
// Campaign-neutral: no scene, actor or player name here. Proved in the PC step (dm-kit/build-test/mounts/test-skycraft.mjs).
import * as E from "./sky-engine.js";
import * as ME from "./mount-engine.js";
import { traitsOf } from "./mount-fight.js";
import { markedOp } from "./hands-engine.js";

export const OPS = new Set(["board", "alight", "takeoff", "land", "height", "burst", "flyup", "flyheight", "flydown"]);
const MOD = "malus-narrator";
const SOCKET = `module.${MOD}`;
const ALIAS = "Your skycraft";
const OWNER = () => globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3;
const INHERIT = () => globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.INHERIT ?? -1;
const G = () => globalThis.game;
const tests = () => globalThis.MalusTests;
const first = E.first;
let K = null;
const T = { carried: 0 };

// ---------------------------------------------------------------- reading the world
const elev = (td) => Number(td?._source?.elevation ?? td?.elevation) || 0;
export const up = (td) => E.upOf(elev(td));
const baseOf = (td) => G()?.actors?.get?.(td?.actorId) ?? null;
// what kind of craft a token is, by every name it has (its bought sheet, its actor, its own label)
function kindOf(td) {
  const a = td?.actor, b = baseOf(td);
  return [a?.flags?.world?.[E.FLAG]?.sheet ?? b?.flags?.world?.[E.FLAG]?.sheet, b?.name, a?.name, td?.name].filter(Boolean).join(" / ");
}
// the names a vehicle's sheet goes by, its own first, for the size the books give it when it is shot at and the gun it
// carries (#118): the token's name (the DM's cast "as") only when the sheet has none, so a cart the DM calls "the Monitor"
// is no Dwarfs ironclad
export function vehicleNames(td) {
  const a = td?.actor, b = baseOf(td);
  const own = [a?.flags?.world?.[E.FLAG]?.sheet ?? b?.flags?.world?.[E.FLAG]?.sheet, b?.name, a?.name].filter(Boolean);
  return (own.length ? own : [td?.name].filter(Boolean)).join(" / ");
}
export function isCraft(td) {
  const a = td?.actor ?? baseOf(td);
  return !!a && E.isSkycraft({ type: a.type, vehicleType: a.system?.vehicleType, name: kindOf(td) });
}
const skyOf = (td) => td?.flags?.world?.[E.FLAG] ?? {};
export const aboardOf = (td) => td?.flags?.world?.[E.ABOARD] ?? null;
const craftOf = (td) => { const a = aboardOf(td); return a ? td.parent?.tokens?.get?.(a.craft) ?? null : null; };
export const peopleOn = (c) => [...(c?.parent?.tokens ?? [])].filter((t) => t.id !== c.id && aboardOf(t)?.craft === c.id && !K.gone(t));
const pilotOf = (c) => { const id = skyOf(c).pilot; return id ? peopleOn(c).find((t) => t.id === id) ?? null : null; };
// who steers it, and by what, for a blow at it in melee (#129): {token, item: their Sail (Skycraft) | null} | null
export function driverOf(c) {
  const p = pilotOf(c);
  return p ? { token: p, item: [...(p.actor?.itemTypes?.skill ?? [])].find((s) => E.sailAdvances([{ name: s.name, adv: 1 }]) > 0) ?? null } : null;
}
const skillsOf = (a) => [...(a?.itemTypes?.skill ?? [...(a?.items ?? [])].filter((i) => i.type === "skill"))]
  .map((s) => ({ name: s.name, adv: Number(s.system?.advances?.value ?? 0) || 0 }));
const sailOf = (a) => E.sailAdvances(skillsOf(a));
const flightOf = (a) => { try { return E.hasFlight(traitsOf(a)); } catch { return false; } };
const moveOf = (a) => Number(a?.system?.details?.move?.value ?? 0) || 0;
const fightOn = (scene) => [...(G()?.combats ?? [])].some((c) => c.started && (c.scene?.id ?? c.sceneId) === scene?.id);
const worldNow = () => Number(G()?.time?.worldTime) || 0;
const overlap = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
const lc = (s) => String(s ?? "").trim().toLowerCase().replace(/^the\s+/, "");
// flying, for the Flight trait's numbers: in the air and a craft, a creature with Flight, or someone carried by one
export function flying(td) {
  if (!td) return false;
  return E.flyingOf({ elevation: elev(td), craft: isCraft(td), flight: flightOf(td.actor), carried: !!aboardOf(td) || !!K?.ridesOn?.(td) });
}
// the DM's digest, in the space of whoever the line is about
// what this window told and did, for the PC step: mount.js's log and the test engine's (read in the table window through
// MalusTests.ask("state"), since a fight turn can take the digest before the test reads it; nothing written to the world)
function dbg(what, more = {}) {
  try { K.note(`sky ${what}`, more); const t = tests(); if (t && Array.isArray(t.log)) t.log = [...t.log, { at: Date.now(), what: `sky ${what} ${JSON.stringify(more).slice(0, 300)}` }].slice(-60); } catch {}
}
const tell = (line, actor) => { if (!line) return; K.say(line, K.spaceOf(actor)); if (K.tableGM()) dbg("told", { text: String(line).slice(0, 240) }); };
const whisperPC = async (td, line) => { if (td?.actor && K.playsPC(td.actor)) await K.whisper(td.actor, line, ALIAS); };
const nameOf = (td) => (K.playsPC(td?.actor) ? first(td.name) : td?.name ?? "someone");

// ---------------------------------------------------------------- moving tokens (code's own moves say so)
// a token to x, y and a height, by move() with walls ignored (a carry follows the craft, the walls were the craft's
// business), or a plain update where move() did not get there. Marked malusMount (the #110 guard and mount.js's carry
// let it by) and malusSky (this file's carry does not answer it).
async function put(td, { x, y, elevation } = {}) {
  const scene = td.parent, now = () => scene?.tokens?.get?.(td.id) ?? td;
  const p = K.posOf(now()), tx = Math.round(x ?? p.x), ty = Math.round(y ?? p.y), te = Number(elevation ?? elev(now())) || 0;
  const there = () => { const n = now(), q = K.posOf(n); return Math.abs(q.x - tx) < 0.5 && Math.abs(q.y - ty) < 0.5 && Math.abs(elev(n) - te) < 0.01; };
  if (there()) return true;
  try { globalThis.MalusHands?.allow?.(td.id, 8000); } catch {}
  const opts = { malusMount: true, malusSky: true };
  if ((tx !== p.x || ty !== p.y) && typeof now().move === "function") {
    try { await now().move([{ x: tx, y: ty, elevation: te }], { method: "api", autoRotate: false, showRuler: false, ...opts, constrainOptions: { ignoreWalls: true, ignoreCost: true } }); }
    catch (e) { K.note("sky move() failed", { token: td.name, error: String(e?.message ?? e) }); }
    if (there()) return true;
  }
  await now().update({ x: tx, y: ty, elevation: te }, { ...opts, animate: false });
  return there();
}
const setSky = (c, patch) => c.update(Object.fromEntries(Object.entries(patch).map(([k, v]) => [v === undefined ? `flags.world.${E.FLAG}.-=${k}` : `flags.world.${E.FLAG}.${k}`, v ?? null])), { malusSky: true });

// the system's passengers list on the craft's actor (WFRP4e 10.1.2: [{id: a world actor's id, count, roleIds}])
async function passengers(c, actorId, on) {
  const a = c?.actor, list = a?.system?.passengers?.list;
  if (!a || !actorId || !Array.isArray(list)) return;
  const next = list.map((p) => ({ id: p.id, count: Number(p.count ?? 1) || 1, roleIds: [...(p.roleIds ?? [])] }));
  const p = next.find((x) => x.id === actorId);
  if (on) { if (p) p.count += 1; else next.push({ id: actorId, count: 1, roleIds: [] }); }
  else if (!p) return;
  else if (p.count > 1) p.count -= 1;
  else next.splice(next.indexOf(p), 1);
  try { await a.update({ "system.passengers.list": next }); } catch (e) { K.note("passengers not kept", { craft: c.name, error: String(e?.message ?? e) }); }
}

// ---------------------------------------------------------------- aboard and off
// a person onto a craft's first free square, at its height; the first aboard with Sail (Skycraft) takes the controls
// when nobody has them. -> true when they took the controls
async function board(td, c) {
  const S = K.S_OF(c.parent), cb = K.boxOf(c), me = K.boxOf(td);
  const seat = E.seatOn({ craft: cb, size: { w: me.w, h: me.h }, S, taken: peopleOn(c).map(K.boxOf) });
  await put(td, { x: seat.x, y: seat.y, elevation: elev(c) });
  // at: where the craft stood, so the steps they took to it are not read as its own (fight-vehicle.js, #129)
  await td.update({ [`flags.world.${E.ABOARD}`]: { craft: c.id, dx: seat.x - cb.x, dy: seat.y - cb.y, at: { x: c.x, y: c.y, e: elev(c) } } }, { malusSky: true, malusMount: true });
  const pilot = !pilotOf(c) && sailOf(td.actor) > 0;
  const patch = { ...(pilot ? { [`flags.world.${E.FLAG}.pilot`]: td.id } : {}), ...(c.flags?.wfrp4e?.hidePassengers ? {} : { "flags.wfrp4e.hidePassengers": true }) };
  if (Object.keys(patch).length) await c.update(patch, { malusSky: true });
  await passengers(c, td.actorId, true);
  if (pilot) await lend(c, td);
  return pilot;
}
// a person off a craft: the flag gone, out of the passengers list, the controls let go
async function leave(td, c) {
  await td.update({ [`flags.world.-=${E.ABOARD}`]: null }, { malusSky: true, malusMount: true });
  if (!c) return;
  if (skyOf(c).pilot === td.id) { await setSky(c, { pilot: undefined }); await unlend(c); }
  await passengers(c, td.actorId, false);
}
// the controls lent (Build 3 PC run 1: a player could not drag a craft the DM cast, so their PC at its controls could
// not fly it): while a PC has the controls, its players are Owners of the craft (its token's own sheet when unlinked);
// what each had before comes back when the controls are let go. A craft they own already (bought) is left alone.
// Never "inherit" back (PC run 2): on an unlinked token's own sheet it sends Foundry's owner check from the sheet to
// the token and back for ever, so the level they had by default is written instead.
const levelOf = (a, u) => {
  const own = a?.ownership ?? {}, v = Number(own[u.id]);
  return Number.isFinite(v) && v !== INHERIT() ? v : Math.max(0, Number(own.default) || 0);
};
async function lend(c, td) {
  const a = c?.actor, pc = td?.actor;
  if (!a || !K.playsPC(pc)) return;
  const lent = {};
  for (const u of [...new Set(K.readersOf(pc))].map((id) => G().users.get(id)))
    if (u && !u.isGM && !a.testUserPermission(u, "OWNER")) lent[u.id] = levelOf(a, u);
  if (!Object.keys(lent).length) return;
  try {
    await a.update(Object.fromEntries(Object.keys(lent).map((id) => [`ownership.${id}`, OWNER()])));
    await setSky(c, { lent });
    dbg("controls lent", { craft: c.name, pilot: td.name, users: Object.keys(lent) });
  } catch (e) { dbg("controls not lent", { craft: c.name, error: String(e?.message ?? e) }); }
}
async function unlend(c) {
  const lent = skyOf(c).lent, a = c?.actor;
  if (!lent || typeof lent !== "object") return;
  try { if (a) await a.update(Object.fromEntries(Object.entries(lent).map(([id, lvl]) => [`ownership.${id}`, Math.max(0, Number(lvl) || 0)]))); }
  catch (e) { dbg("controls not taken back", { craft: c.name, error: String(e?.message ?? e) }); }
  await setSky(c, { lent: undefined });
  dbg("controls taken back", { craft: c.name, users: Object.keys(lent) });
}
// the free square beside a craft a person steps down to (on no other token, inside the map, no wall between)
function besideCraft(c, td) {
  const scene = c.parent, me = K.boxOf(td);
  const taken = [...scene.tokens].filter((t) => t.id !== td.id && t.id !== c.id && !K.gone(t) && !up(t) && aboardOf(t)?.craft !== c.id).map(K.boxOf);
  return ME.freeBeside({ box: K.boxOf(c), size: { w: me.w, h: me.h }, S: K.S_OF(scene), bounds: K.boundsOf(scene), taken, walls: K.wallsOf(scene), rings: 2 });
}
// who stands on the ground under a craft (so it cannot come down there): a token that takes its square, not aboard it
const under = (c) => [...c.parent.tokens].filter((t) => t.id !== c.id && !K.gone(t) && !t.hidden && !up(t) && aboardOf(t)?.craft !== c.id && overlap(K.boxOf(t), K.boxOf(c)))
  .filter((t) => isCraft(t) || !(t.actor?.hasCondition?.("dead")));
const noRoom = (c, list) => `${c.name} cannot come down there: ${list.map((t) => t.name).join(", ")} ${list.length === 1 ? "stands" : "stand"} on that ground.`;

// ---------------------------------------------------------------- up and down
async function rise(c, yards, { pilot, fight = false } = {}) {
  const was = up(c);
  await put(c, { elevation: yards });
  await carryNow(c);
  if (was) return E.S.height(c.name, yards);
  const kind = kindOf(c);
  let hours = null;
  if (E.burnsCoal(kind)) { const coal = E.coalPrime(worldNow(), kind); await setSky(c, { coal }); hours = E.coalHours(coal); }
  return E.S.takeoff({ pilot, craft: c.name, yards, coal: hours, fight });
}
async function fall(c, { pilot, fight = false } = {}) {
  await put(c, { elevation: 0 });
  await carryNow(c);
  if (skyOf(c).coal) await setSky(c, { coal: undefined });
  return E.S.landed({ pilot, craft: c.name, fight });
}
const testFor = (op, c) => ({ ...E.TESTS[op], why: `${E.TESTS[op].why} in ${c.name}` });
// a pilot's test: a PC's owed in their player's window (the answer comes by onResult), an NPC's rolled now.
// -> {owed} | {result} | {error}
async function pilotTest(op, pilot, c, data) {
  const t = tests();
  if (!t?.giveTest) return { error: "the test engine is not loaded in the table's window (press F5 there)" };
  const r = K.playsPC(pilot.actor)
    ? await t.giveTest(pilot.actor, { ...testFor(op, c), asker: `sky_${op}`, data: { ...data, scene: c.parent.id, craft: c.id, pilot: pilot.id } })
    : await t.rollNPC(pilot.actor, testFor(op, c));
  if (r?.state === "owed") return { owed: true };
  if (r?.state === "rolled") return { result: r.result };
  return { error: r?.state === "away" ? `${first(pilot.name)}'s player is not in the game` : r?.why ?? "the test could not be given" };
}
async function afterTest(op, c, pilot, result, { yards = 0, fight = false } = {}) {
  const who = nameOf(pilot);
  if (op === "takeoff") {
    if (!result.ok) return E.S.takeoffFail(who, c.name);
    if (up(c)) return E.S.height(c.name, elev(c));
    return rise(c, yards, { pilot: who, fight });
  }
  if (op === "land") {
    if (!result.ok) return E.S.landFail(who, c.name);
    const list = under(c);
    if (list.length) return noRoom(c, list);
    return fall(c, { pilot: who, fight });
  }
  if (op === "burst") return result.ok ? E.S.burst(who, c.name, moveOf(c.actor)) : E.S.burstFail(who, c.name);
  return null;
}
// an owed test came back (the table GM's window): its line rides on the DM's result line
function resultHandler(op) {
  return async ({ entry, result }) => {
    const d = entry?.data ?? {}, scene = G().scenes.get(d.scene), c = scene?.tokens?.get(d.craft), p = scene?.tokens?.get(d.pilot);
    if (!c || !p) return "That craft or its pilot is gone from the map: nothing more.";
    if (pilotOf(c)?.id !== p.id) return `${first(p.name)} no longer has ${c.name}'s controls: nothing more.`;
    return afterTest(op, c, p, result, { yards: Number(d.yards) || E.DEFAULT_UP, fight: !!d.fight });
  };
}

// ---------------------------------------------------------------- the carry (the table GM's window)
// everyone aboard to the craft's place and height, their own spot on it kept
async function carryAboard(c) {
  const p = K.posOf(c), e = elev(c);
  for (const t of peopleOn(c)) {
    const to = E.carriedTo(p, aboardOf(t)), q = K.posOf(t);
    if (Math.abs(q.x - to.x) < 0.5 && Math.abs(q.y - to.y) < 0.5 && Math.abs(elev(t) - e) < 0.01) continue;
    await put(t, { ...to, elevation: e });
    T.carried++;
  }
}
const queue = new Map();   // craft token id -> its carry, one after another
function carryNow(c) {
  const next = (queue.get(c.id) ?? Promise.resolve()).then(() => carryAboard(c.parent?.tokens?.get?.(c.id) ?? c))
    .catch((e) => { K.note("sky carry failed", { craft: c.name, error: String(e?.message ?? e) }); });
  queue.set(c.id, next);
  return next;
}
async function onUpdateToken(td, ch, opts, userId) {
  if (!K?.tableGM() || !td?.parent) return;
  const moved = "x" in (ch ?? {}) || "y" in (ch ?? {}), rose = "elevation" in (ch ?? {});
  if (!moved && !rose) return;
  try {
    if (isCraft(td)) { await carryNow(td); return; }
    // a flying mount climbs or comes down: its rider with it
    if (rose) { const r = K.riderOf(td); if (r && Math.abs(elev(r) - elev(td)) > 0.01) await put(r, { elevation: elev(td) }); }
    const ab = aboardOf(td);
    if (!ab || !moved || opts?.malusSky || opts?.malusMount) return;
    // someone aboard moved by a hand: on the ground, off the craft's squares is off it; on them, a new spot on it
    const c = td.parent.tokens.get(ab.craft);
    if (!c) { await leave(td, null); return; }
    if (up(c)) { K.note("moved aboard in the air", { token: td.name, craft: c.name, by: G().users.get(userId)?.name ?? null }); return; }
    const cb = K.boxOf(c), tb = K.boxOf(td);
    if (!overlap(cb, tb)) {
      await leave(td, c);
      if (elev(td) > 0) await put(td, { elevation: 0 });
      tell(E.S.alighted(nameOf(td), c.name), td.actor);
      return;
    }
    await td.update({ [`flags.world.${E.ABOARD}`]: { ...ab, dx: tb.x - cb.x, dy: tb.y - cb.y } }, { malusSky: true, malusMount: true });
  } catch (e) { K.note("sky carry failed", { token: td.name, error: String(e?.message ?? e) }); console.warn("Malus sky | carry", e); }
}
// before a move (every window): nobody aboard a craft in the air moves by hand or tool (the craft moves, not its
// people); a craft a PC pilots is not flown by a GM window's tool (Rule Zero, as the #110 guard has it for a PC's token)
function onPreMove(td, movement, operation) {
  try {
    if ([operation, movement, movement?.options, operation?.options].some((o) => markedOp(o) || o?.malusSky)) return undefined;
    const from = movement?.origin ?? K.posOf(td), to = movement?.destination;
    const still = to && from && Number(to.x) === Number(from.x) && Number(to.y) === Number(from.y) && Number(to.elevation ?? elev(td)) === Number(from.elevation ?? elev(td));
    if (still) return undefined;
    const c = craftOf(td);
    if (c && up(c)) {
      try { globalThis.ui?.notifications?.warn?.(E.S.inAir(c.name)); } catch {}
      K.note("aboard move refused (in the air)", { token: td.name, craft: c.name });
      return false;
    }
    if (!isCraft(td)) return undefined;
    const u = G().user, pilot = pilotOf(td);
    if (!u?.isGM || !pilot || !K.playsPC(pilot.actor)) return undefined;
    if (K.carriesPC(pilot.actor, u, K.methodOf(td, operation, movement))) return undefined;
    K.note("craft move refused (Rule Zero)", { craft: td.name, pilot: pilot.name });
    if (K.tableGM()) tell(E.S.ruleZero(pilot.name, td.name), pilot.actor);
    return false;
  } catch (e) { console.warn("Malus sky | a move", e); return undefined; }
}

// ---------------------------------------------------------------- the player's buttons (every window that plays a PC)
// -> the panel's buttons for this PC on this map: a craft it stands beside or is on, a flying mount it rides
export function buttonsFor(pc, scene) {
  try {
    if (!pc || !scene || !K) return [];
    const td = K.tokenOn(scene, pc, { live: true });
    if (!td) return [];
    const me = aboardOf(td), sail = sailOf(pc), riding = !!K.ridesOn(td), S = K.S_OF(scene), mb = K.boxOf(td);
    const crafts = [];
    for (const c of scene.tokens) {
      if (c.id === td.id || K.gone(c) || c.hidden || !isCraft(c)) continue;
      const on = me?.craft === c.id, beside = !on && ME.touching(mb, K.boxOf(c), S);
      if (!on && !beside) continue;
      crafts.push({ id: c.id, name: c.name, up: elev(c), aboard: on, pilot: on && skyOf(c).pilot === td.id, sail, beside, riding,
        places: E.placesLeft(kindOf(c), peopleOn(c).length), burst: E.mayBurst(kindOf(c)) });
    }
    const mid = K.ridesOn(td), m = mid ? scene.tokens.get(mid) : null;
    const mount = m && flightOf(m.actor) ? { id: m.id, name: m.name, up: elev(m) } : null;
    return E.skyButtons({ crafts, mount });
  } catch (e) { console.warn("Malus sky | buttons", e); return []; }
}
// the player's own click, in their window: what can be told at once; the table's window does the rest (onAsk).
// args: {animal: the craft's or the mount's token id, value: what the box beside the button holds}
export async function press(pc, op, args, { scene, ask }) {
  const td = scene ? K.tokenOn(scene, pc, { live: true }) : null;
  const t = scene?.tokens?.get?.(args?.animal);
  if (!td || !t) return `${first(pc.name)} and that are not both on this map.`;
  const h = ["takeoff", "height", "flyup", "flyheight"].includes(op) ? E.heightOf(args?.value) : null;
  if (h?.error) return h.error;
  if (op.startsWith("fly")) {
    if (K.ridesOn(td) !== t.id) return `${first(pc.name)} is not riding ${t.name}.`;
    if (!flightOf(t.actor)) return `${t.name} has no Flight trait: it does not fly.`;
  } else {
    if (!isCraft(t)) return `${t.name} is no skycraft.`;
    const on = aboardOf(td)?.craft === t.id;
    if (op === "board") {
      if (on) return `${first(pc.name)} is aboard ${t.name} already.`;
      if (up(t)) return E.S.inAir(t.name);
      if (E.placesLeft(kindOf(t), peopleOn(t).length) === 0) return E.S.full(t.name);
    } else if (!on) return `${first(pc.name)} is not aboard ${t.name}.`;
    if (["takeoff", "land", "height", "burst"].includes(op)) {
      if (skyOf(t).pilot !== td.id) return `${first(pc.name)} does not have ${t.name}'s controls.`;
      if (sailOf(pc) <= 0) return E.S.noSail(pc.name, t.name);
    }
  }
  ask({ op, pc: pc.id, animal: t.id, craft: t.id, scene: scene.id, yards: h?.yards ?? null });
  return {
    board: `${first(pc.name)} climbs aboard ${t.name}.`, alight: `${first(pc.name)} gets off ${t.name}.`,
    takeoff: `Roll the Sail (Skycraft) Test that opens (or its gold button): a pass lifts ${t.name} ${h?.yards} yards.`,
    land: `Roll the Sail (Skycraft) Test that opens (or its gold button): a pass brings ${t.name} down.`,
    height: `${t.name} to ${h?.yards} yards up.`, burst: `Roll the Sail (Skycraft) Test that opens (or its gold button) for the burst.`,
    flyup: `${t.name} takes to the air.`, flyheight: `${t.name} to ${h?.yards} yards up.`, flydown: `${t.name} comes down.`,
  }[op] ?? "Done.";
}
// the table's window: mount.js has checked that this user plays the PC
export async function onAsk(m, { pc }) {
  if (!K.tableGM()) return;
  const scene = G().scenes.get(m.scene), td = scene ? K.tokenOn(scene, pc, { live: true }) : null, t = scene?.tokens?.get(m.craft);
  if (!td || !t) return;
  const fight = fightOn(scene), yards = Number(m.yards) || E.DEFAULT_UP, say = (line) => tell(line, pc);
  if (m.op.startsWith("fly")) {
    if (K.ridesOn(td) !== t.id || !flightOf(t.actor)) return;
    if (m.op === "flydown") {
      const list = under(t).filter((x) => x.id !== td.id);
      if (list.length) { say(noRoom(t, list)); return; }
      await put(t, { elevation: 0 }); await put(td, { elevation: 0 });
      say(E.S.flewDown(t.name)); return;
    }
    await put(t, { elevation: yards }); await put(td, { elevation: yards });
    say(E.S.flew(t.name, yards)); return;
  }
  if (!isCraft(t)) return;
  const on = aboardOf(td)?.craft === t.id;
  if (m.op === "board") {
    if (on || up(t) || K.ridesOn(td) || aboardOf(td) || !ME.touching(K.boxOf(td), K.boxOf(t), K.S_OF(scene))) return;
    if (E.placesLeft(kindOf(t), peopleOn(t).length) === 0) { say(E.S.full(t.name)); return; }
    const pilot = await board(td, t);
    say(E.S.boarded(first(pc.name), t.name, pilot) + (fight ? " (in a fight: that was their Move)" : ""));
    return;
  }
  if (!on) return;
  if (m.op === "alight") {
    if (up(t)) { say(E.S.inAir(t.name)); return; }
    const spot = besideCraft(t, td);
    if (!spot) { say(`No free square beside ${t.name} for ${first(pc.name)} to step down to: make room first.`); return; }
    await leave(td, t);
    await put(td, { x: spot.x, y: spot.y, elevation: 0 });
    say(E.S.alighted(first(pc.name), t.name) + (fight ? " (in a fight: that was their Move)" : ""));
    return;
  }
  if (skyOf(t).pilot !== td.id || sailOf(pc) <= 0) return;
  if (m.op === "height") { if (up(t)) say(await rise(t, yards, { pilot: first(pc.name) })); return; }
  if (m.op === "takeoff" && up(t)) return;
  if ((m.op === "land" || m.op === "burst") && !up(t)) return;
  if (m.op === "burst" && !E.mayBurst(kindOf(t))) return;
  if (m.op === "land") { const list = under(t); if (list.length) { say(noRoom(t, list)); return; } }
  const r = await pilotTest(m.op, td, t, { yards, fight });
  if (r.error) { say(`${first(pc.name)}'s Sail (Skycraft) Test could not be given (${r.error}).`); return; }
  if (r.owed) { say({ takeoff: E.S.takeoffOwed, land: E.S.landOwed, burst: E.S.burstOwed }[m.op](pc.name, t.name)); return; }
  say(await afterTest(m.op, t, td, r.result, { yards, fight }));
}

// ---------------------------------------------------------------- the DM's lines (the table GM's window)
// "> Do: mount <NPC> on <craft>": an NPC climbs aboard a landed craft it stands beside. -> "ok: ..." | "refused: ..."
export async function npcBoard(rider, c) {
  if (aboardOf(rider)) return `refused: ${rider.name} is aboard ${craftOf(rider)?.name ?? "a craft"} already`;
  if (K.ridesOn(rider)) return `refused: ${rider.name} rides a mount: "> Do: dismount ${rider.name}" first`;
  if (up(c)) return `refused: ${E.S.inAir(c.name)}`;
  if (!ME.touching(K.boxOf(rider), K.boxOf(c), K.S_OF(c.parent))) return `refused: ${rider.name} is not beside ${c.name}: walk them there first ("> Move: ${rider.name} to ${c.name}")`;
  if (E.placesLeft(kindOf(c), peopleOn(c).length) === 0) return `refused: ${E.S.full(c.name)}`;
  const pilot = await board(rider, c);
  return `ok: ${E.S.boarded(rider.name, c.name, pilot)}`;
}
// "> Do: dismount <NPC>" for an NPC aboard a craft: it steps down beside it (a craft on the ground)
export async function npcAlight(td) {
  const c = craftOf(td);
  if (!c) { await leave(td, null); return `refused: ${td.name} is aboard no craft`; }
  if (up(c)) return `refused: ${E.S.inAir(c.name)} ("> Move: ${c.name} to here, land")`;
  const spot = besideCraft(c, td);
  if (!spot) return `failed: no free square beside ${c.name}: move someone first`;
  await leave(td, c);
  await put(td, { x: spot.x, y: spot.y, elevation: 0 });
  return `ok: ${E.S.alighted(td.name, c.name)}`;
}
// Scene Maker's cast {crew}: the crew's tokens it has just made, put aboard the craft in that order (the first with
// Sail (Skycraft) takes the controls); one with no seat steps down beside it. NPCs only. -> {line} | {error}
export async function crew(sceneId, craftId, ids = []) {
  const scene = G().scenes.get(sceneId), c = scene?.tokens?.get(craftId);
  if (!c || !isCraft(c)) return { error: `${c?.name ?? "that token"} is no skycraft` };
  const people = [].concat(ids).map((id) => scene.tokens.get(id)).filter(Boolean);
  const pc = people.find((t) => K.playsPC(t.actor));
  if (pc) return { error: `${pc.name} is a player's character: only their player boards (Rule Zero)` };
  const names = [], left = [];
  for (const t of people) {
    if (E.placesLeft(kindOf(c), peopleOn(c).length) === 0) {
      const spot = besideCraft(c, t);
      if (spot) await put(t, { x: spot.x, y: spot.y, elevation: 0 });
      left.push(t.name);
      continue;
    }
    await board(t, c);
    names.push(t.name);
  }
  const p = pilotOf(scene.tokens.get(c.id) ?? c);
  return { line: E.S.crew(c.name, names, p?.name ?? null) + (left.length ? ` No seat for ${left.join(", ")}: beside it.` : "") };
}
// a token by the line's name on this map (exact first, then the start of a name)
function findToken(scene, name) {
  const n = lc(name), all = [...(scene?.tokens ?? [])].filter((t) => !K.gone(t));
  const exact = all.filter((t) => lc(t.name) === n);
  const hits = exact.length ? exact : all.filter((t) => lc(t.name).startsWith(n));
  return hits.length === 1 ? hits[0] : null;
}
const HERE = /^(?:here|where\s+(?:it|they|he|she)\s+(?:is|are|stands?))$/i;
// "> Move: <craft or flier> to <place | here>[, N yards up | land][, no test]" (npc.js, the table GM's window): a
// craft's take-off before the walk and its landing after it, each by its NPC pilot's test (no test: the DM's ruling);
// a flier rises or comes down. walk(): the Scene Maker's own walk. -> null (not the sky's: npc.js walks it) | an answer
export async function moveLine(scene, p, walk) {
  const td = findToken(scene, p?.who), how = p?.how ?? {};
  if (!td) return null;
  const c0 = craftOf(td);
  if (c0) return `failed: [Move] ${td.name} is aboard ${c0.name}: the craft moves, not its people ("> Move: ${c0.name} to ...")`;
  const craft = isCraft(td), pilot = craft ? pilotOf(td) : null;
  if (pilot && K.playsPC(pilot.actor)) return `refused: [Move] ${E.S.ruleZero(pilot.name, td.name)}`;
  const rise_ = how.up != null, land = !!how.land, here = HERE.test(String(p.to ?? "").trim());
  if (!rise_ && !land) return here ? "ok" : null;
  if (!craft && !flightOf(td.actor)) {
    const r = K.ridesOn(td) ? scene.tokens.get(K.ridesOn(td)) : null;
    return `refused: [Move] ${td.name} has no Flight trait and is no skycraft${r ? `: its mount moves ("> Move: ${r.name} to ...")` : ""}`;
  }
  const words = [];
  const go = async () => {
    if (here) return true;
    const said = String((await walk()) ?? "");
    if (/^ok\b/i.test(said)) { const w = said.replace(/^ok\b[:\s]*/i, "").trim(); if (w) words.push(w); return true; }
    words.push(said.replace(/^failed:\s*/i, "")); return false;
  };
  const done = (ok = true) => `${ok ? "ok" : "failed"}: ${words.filter(Boolean).join(" ")}`.replace(/:\s*$/, "");
  const ruling = !!how.noTest || !craft;
  const npcTest = async (op) => {
    if (!pilot) return { error: `nobody aboard ${td.name} to fly it (cast it with crew, or "> Do: mount <NPC> on ${td.name}")` };
    if (sailOf(pilot.actor) <= 0) return { error: E.S.noSail(pilot.name, td.name) };
    return pilotTest(op, pilot, td, {});
  };
  const fight = fightOn(scene), who = pilot ? pilot.name : td.name;
  if (rise_) {
    const yards = Math.max(1, Math.round(Number(how.up) || E.DEFAULT_UP));
    if (!up(td) && !ruling) {
      const r = await npcTest("takeoff");
      if (r.error) return `failed: [Move] ${r.error}`;
      if (!r.result.ok) return `ok: ${E.S.takeoffFail(who, td.name)}`;
    }
    words.push(craft ? await rise(td, yards, { pilot: who, fight }) : (await put(td, { elevation: yards }), E.S.flew(td.name, yards)));
    return done(await go());
  }
  if (!(await go())) return done(false);
  if (!up(td)) return done();
  const list = under(scene.tokens.get(td.id) ?? td);
  if (list.length) { words.push(noRoom(td, list)); return done(); }
  if (!ruling) {
    const r = await npcTest("land");
    if (r.error) { words.push(r.error); return done(false); }
    if (!r.result.ok) { words.push(E.S.landFail(who, td.name)); return done(); }
  }
  words.push(craft ? await fall(scene.tokens.get(td.id) ?? td, { pilot: who, fight }) : (await put(td, { elevation: 0 }), E.S.flewDown(td.name)));
  return done();
}

// ---------------------------------------------------------------- a shot (Core, Flight): fight.js afterSetup asks
// the yards between two tokens' middles as the system measures a shot (the canvas grid when that scene is drawn)
function yardsBetween(a, b) {
  const scene = a.parent, S = K.S_OF(scene);
  const mid = (t) => { const p = K.posOf(t); return { x: p.x + (Number(t.width) || 1) * S / 2, y: p.y + (Number(t.height) || 1) * S / 2 }; };
  const pa = mid(a), pb = mid(b);
  const grid = globalThis.canvas?.scene?.id === scene?.id ? globalThis.canvas.grid : scene?.grid;
  try { const d = grid?.measurePath?.([pa, pb])?.distance; if (Number.isFinite(d)) return d; } catch {}
  return (Math.hypot(pa.x - pb.x, pa.y - pb.y) / S) * (Number(scene?.grid?.distance) || 2);
}
// a ranged test just set up -> {mods: [{n, label}], past} | null (nobody in it flies)
export function shotMods(test) {
  if (!K) return null;
  const sp = test?.context?.speaker ?? {}, tg = test?.context?.targets?.[0] ?? null;
  const tScene = G().scenes.get(tg?.scene ?? sp.scene);
  const target = tg?.token ? tScene?.tokens?.get(tg.token) ?? null : null;
  let shooter = sp.token ? G().scenes.get(sp.scene)?.tokens?.get(sp.token) ?? null : null;
  if (!shooter) shooter = (test?.actor?.getActiveTokens?.() ?? [])[0]?.document ?? null;
  const tf = flying(target), sf = flying(shooter);
  if (!tf && !sf) return null;
  let auto = true;
  try { auto = G().settings.get("wfrp4e", "rangeAutoCalculation") !== false; } catch {}
  const bands = test?.item?.system?.range?.bands ?? test?.item?.range?.bands ?? null;
  const d = tf && auto && shooter && target && shooter.parent?.id === target.parent?.id ? yardsBetween(shooter, target) : NaN;
  return E.flightShot({ bands, distance: d, engaged: !!test?.actor?.statuses?.has?.("engaged"), target: tf && auto, shooter: sf });
}

// ---------------------------------------------------------------- coal, the steam gun, a Critical (the table GM's window)
async function coalTick(now = worldNow()) {
  if (!K?.tableGM()) return;
  for (const s of G().scenes) for (const c of s.tokens) {
    const coal = skyOf(c).coal;
    if (!coal || !up(c)) continue;
    const said = E.coalCheck(coal, now);
    if (!said) continue;
    await setSky(c, { coal: { ...coal, said } });
    const line = said === "out" ? E.S.coalOut(c.name) : E.S.coalHour(c.name), p = pilotOf(c);
    tell(line, p?.actor ?? c.actor);
    await whisperPC(p, line);
  }
}
// a steam gun fired from a craft (any window: the test's vehicle, as the vehicle sheet sets it up)
function onRollTest(test) {
  try {
    if (!E.isSteamGun(test?.item?.name)) return;
    const v = test.options?.vehicle ?? test.preData?.options?.vehicle ?? null;
    const m = { scene: v?.scene ?? null, token: v?.token ?? null, actor: v?.actor ?? (test.actor?.type === "vehicle" ? test.actor.id : null) };
    if (!m.token && !m.actor) return;
    if (K.tableGM()) gunShot(m).catch((e) => console.warn("Malus sky | the steam gun", e));
    else G().socket?.emit?.(SOCKET, { skyShot: m });
  } catch (e) { console.warn("Malus sky | a roll", e); }
}
async function gunShot(m) {
  if (!K.tableGM()) return;
  let c = m.scene && m.token ? G().scenes.get(m.scene)?.tokens?.get(m.token) ?? null : null;
  if (!c && m.actor) for (const s of G().scenes) { c = [...s.tokens].find((t) => t.actorId === m.actor && skyOf(t).coal) ?? null; if (c) break; }
  const coal = skyOf(c).coal;
  if (!c || !coal || !up(c)) return;
  const r = E.coalShot(coal);
  await setSky(c, { coal: r.coal });
  dbg("steam gun", { craft: c.name, shots: r.coal?.shots, heavy: r.heavy });
  if (r.heavy) tell(E.S.coalGun(c.name, E.dur(E.coalLeft(r.coal, worldNow()))), pilotOf(c)?.actor ?? c.actor);
  await coalTick();
}
async function onCritical(item) {
  if (!K?.tableGM() || item?.type !== "critical") return;
  const a = item.parent;
  if (a?.documentName !== "Actor" || a.type !== "vehicle") return;
  const tds = a.isToken && a.token ? [a.token] : [...G().scenes].flatMap((s) => [...s.tokens].filter((t) => t.actorId === a.id && t.actorLink));
  for (const c of tds) { const line = critLine(c); if (line) tell(line, pilotOf(c)?.actor ?? a); }
}
// what a Critical does to a craft in the air (the Dwarfs book), "" for anything else. The fight engine puts no Critical
// item on a vehicle (#129): it asks here for its own line; one the DM puts on the sheet still comes by onCritical
export const critLine = (c) => (c && isCraft(c) && up(c) ? E.S.critical(c.name, elev(c)) : "");

// ---------------------------------------------------------------- a craft's own weapon (#118)
// the book's weapon for a craft (sky-engine.js armsOf) that its sheet lacks, from the Dwarfs items pack -> [item data]
async function armData(name, have = []) {
  const want = E.armsMissing(name, have);
  const p = want.length ? G().packs.get(E.ITEMS_PACK) : null;
  if (!p) return [];
  const out = [];
  try {
    const idx = [...await p.getIndex({ fields: ["type"] })];
    for (const w of want) {
      const e = idx.find((x) => x.type === "weapon" && lc(x.name) === lc(w));
      const d = e ? (await p.getDocument(e._id))?.toObject?.() : null;
      if (!d) continue;
      delete d._id;
      out.push(d);
    }
  } catch (e) { console.warn("Malus sky | the Dwarfs items pack", e); }
  return out;
}
const weaponsOf = (a) => [...(a?.itemTypes?.weapon ?? [...(a?.items ?? [])].filter((i) => i.type === "weapon"))].map((i) => i.name);
// a craft cast on a map (Scene Maker cast) armed as the book has it -> {added: [names], line} | null (no craft)
export async function arm(sceneId, tokenId) {
  const td = G().scenes.get(sceneId)?.tokens?.get(tokenId) ?? null;
  if (!td?.actor || !isCraft(td)) return null;
  const data = await armData(vehicleNames(td), weaponsOf(td.actor));
  if (!data.length) return { added: [], line: "" };
  await td.actor.createEmbeddedDocuments("Item", data);
  const added = data.map((d) => d.name);
  dbg("armed", { craft: td.name, added });
  return { added, line: E.S.armed(td.name, added) };
}

// A vehicle newly made from its book sheet starts whole: the Dwarfs pack stores its craft at 0 Wounds, which reads as a
// wreck (seen on the PC, #129). Asked when the sheet is made (Scene Maker cast, paid below) and at a later cast of a
// sheet whose tokens are not linked to it, never for a linked one: a craft shot down in play stays down. -> true when set
export async function whole(actor) {
  const w = actor?.type === "vehicle" ? actor.system?.status?.wounds : null;
  if (!w || Number(w.value) > 0 || !(Number(w.max) > 0)) return false;
  await actor.update({ "system.status.wounds.value": Number(w.max) });
  return true;
}

// ---------------------------------------------------------------- buying one (shop.js offer and its bill)
let INDEX = null;
async function craftIndex() {
  if (INDEX) return INDEX;
  const p = G().packs.get(E.PACK);
  if (!p) return [];
  try {
    const idx = await p.getIndex({ fields: ["type", "system.vehicleType", "system.details.price"] });
    INDEX = [...idx].map((e) => ({ pack: E.PACK, id: e._id, name: e.name, type: e.type, vehicleType: e.system?.vehicleType, gc: Number(e.system?.details?.price?.gc) || 0 }));
  } catch (e) { console.warn("Malus sky | the Dwarfs pack", e); return []; }
  return INDEX;
}
// the craft's sheet for an offer's item name -> {pack, id, name, gc (the price, the book's table when the sheet has
// none)} | null
export async function sheetFor(name) {
  const s = E.craftSheet(name, await craftIndex());
  return s ? { ...s, gc: E.priceGC(s) } : null;
}
export const isDwarf = (pc) => E.isDwarf(pc?.system?.details?.species?.value);
// Pay landed on a craft's bill (upkeep.js after shop.js settle): the craft made from the Dwarfs sheet, the player's,
// beside the buyer when their token stands on a map outdoors. -> the craft's actor | null
export async function paid(bill) {
  if (!K?.tableGM() || !bill?.sky) return null;
  const pc = G().actors.get(bill.actor);
  if (!pc) return null;
  const src = await G().packs.get(bill.sky.pack)?.getDocument?.(bill.sky.id);
  if (!src) { tell(`${first(pc.name)} paid for a ${bill.sky.name}, but its sheet could not be loaded from the Dwarfs pack: make it by hand.`, pc); return null; }
  const data = src.toObject();
  delete data._id;
  const space = K.spaceOf(pc), name = E.craftName(pc.name, bill.sky.name), pt = data.prototypeToken ?? {};
  data.name = name;
  data.folder = await K.folderFor(space);
  data.ownership = { default: 0, ...Object.fromEntries(K.readersOf(pc).filter((id) => !G().users.get(id)?.isGM).map((id) => [id, OWNER()])) };
  data.prototypeToken = { ...pt, name, actorLink: true, disposition: 1, flags: { ...(pt.flags ?? {}), wfrp4e: { ...(pt.flags?.wfrp4e ?? {}), hidePassengers: true } } };
  data.flags = { ...(data.flags ?? {}), world: { ...(data.flags?.world ?? {}), ...(space === "sandbox" ? { sandbox: true } : {}),
    [E.FLAG]: { owner: pc.id, space, made: Date.now(), sheet: bill.sky.name } } };
  const arms = await armData(bill.sky.name, (data.items ?? []).filter((i) => i.type === "weapon").map((i) => i.name));   // #118
  if (arms.length) data.items = [...(data.items ?? []), ...arms];
  const craft = await globalThis.Actor.create(data);
  await whole(craft);
  let placed = false;
  for (const scene of [G().scenes.active, globalThis.canvas?.scene].filter(Boolean)) {
    const td = K.tokenOn(scene, pc, { live: true });
    if (!td || ME.mapKind(scene.flags?.world ?? {}, scene.name) !== "outdoor") continue;
    const S = K.S_OF(scene), w = (Number(pt.width) || 1) * S, h = (Number(pt.height) || 1) * S;
    const taken = [...scene.tokens].filter((t) => t.id !== td.id && !K.gone(t)).map(K.boxOf);
    const spot = ME.freeBeside({ box: K.boxOf(td), size: { w, h }, S, bounds: K.boundsOf(scene), taken, walls: K.wallsOf(scene), rings: 4 });
    if (!spot) continue;
    try {
      const t = (await craft.getTokenDocument({ x: spot.x, y: spot.y, hidden: false })).toObject();
      Object.assign(t, { x: Math.round(spot.x), y: Math.round(spot.y), hidden: false, actorLink: true });
      delete t._id;
      await scene.createEmbeddedDocuments("Token", [t], { malusMount: true, malusSky: true });
      placed = true;
      break;
    } catch (e) { console.warn("Malus sky | the craft's token", e); }
  }
  tell(`${E.S.paid({ pc: pc.name, craft: name, sheet: bill.sky.name, placed })}${arms.length ? ` ${E.S.armed(name, arms.map((d) => d.name))}` : ""}`, pc);
  await K.whisper(pc, `${name} is yours. ${sailOf(pc) > 0 ? `When ${first(pc.name)} stands beside it on a map, your panel shows Board; aboard, Take off.` : `Only someone with advances in Sail (Skycraft) flies it.`}`, ALIAS);
  K.note("craft paid", { pc: pc.name, craft: name });
  return craft;
}

// ---------------------------------------------------------------- wiring (mount.js initMount hands the kit over)
export function initSky(kit) {
  K = kit;
  const H = globalThis.Hooks;
  if (!H || initSky.done) return globalThis.MalusSky;
  initSky.done = true;
  H.on("updateToken", (td, ch, opts, userId) => { onUpdateToken(td, ch, opts, userId); });
  H.on("preMoveToken", onPreMove);
  H.on("updateWorldTime", (now) => { coalTick(now).catch((e) => console.warn("Malus sky | coal", e)); });
  H.on("createItem", (item) => { onCritical(item).catch((e) => console.warn("Malus sky | a Critical", e)); });
  H.on("wfrp4e:rollTest", onRollTest);
  G()?.socket?.on?.(SOCKET, (m) => { if (m?.skyShot) gunShot(m.skyShot).catch((e) => console.warn("Malus sky | the steam gun", e)); });
  try { for (const op of ["takeoff", "land", "burst"]) tests()?.onResult?.(`sky_${op}`, resultHandler(op)); }
  catch (e) { console.warn("Malus sky | test handlers", e); }
  globalThis.MalusSky = {
    build: E.BUILD, engine: E, OPS, isCraft, aboardOf, peopleOn, flying, up, buttonsFor, shotMods, moveLine, crew, sheetFor, isDwarf, paid,
    arm, whole, vehicleNames, driverOf, critLine,
    npcBoard, npcAlight, lines: E.S,
    // the PC step (dm-kit/build-test/mounts/test-skycraft.mjs): what this window did
    test: { arms: async (name) => (await armData(name)).map((d) => d.name), carried: () => T.carried, pilot: (sceneId, craftId) => pilotOf(G().scenes.get(sceneId)?.tokens?.get(craftId))?.id ?? null, coalTick: (now) => coalTick(now) },
  };
  console.log(`Malus DM | skycraft ready (${E.BUILD})`);
  return globalThis.MalusSky;
}
