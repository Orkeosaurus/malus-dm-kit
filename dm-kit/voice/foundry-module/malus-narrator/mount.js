// Malus Narrator: owning and riding a mount, in Foundry (mounts and skycraft #111, Build 1; brief
// project-files/briefs/mounts.md). The rules are mount-engine.js (pure, tools/test/mount-engine.test.mjs); this file is
// their hands:
//   - the carry (the table GM's window, else the Claude login): when a rider's token moves the mount's follows it to the
//     WFRP4e system's own seat, and when the mount's moves its rider comes along, on any scene, whether the system's own
//     hook (one window viewing that scene) runs or not. The link is read from the rider's actor (system.status.mount)
//     and our code sets the system's token flag too, so where both carry the second finds the token in place. A PC rides
//     along only when its own player moved the mount, or the Gamemaster's own hand did (Rule Zero, as the #110 guard
//     has it); a GM window's tool cannot move a mount a PC rides (preMoveToken), and a code move that does gets a line.
//   - the panel (each player's window, for the PC it plays): Mount <name> beside one of their own animals, Dismount,
//     Leave and Lead, and who cares for it. The player's own click on their own PC and animal, so code moves no PC.
//   - new maps (the table GM's window): a PC's token put on a map brings its ridden mount under it and a led one beside
//     it; a map indoors or underground never takes one: it waits outside, its state says where, the player is told.
//   - buying and selling (shop.js calls paid and sold on the table GM's window), a dead mount, a day's care (food.js at
//     each counted dawn), the riding pace on a journey (the DM Helper's travel), the DM's NPC riders (do.js).
// An owned animal's state is its actor's flag world.malusMount ({owner, state, place, carer, item, space, neglect,
// lastAt, made}). Campaign-neutral: no scene, actor or player name here. Proved in the PC step
// (dm-kit/build-test/mounts/test-mounts.mjs). Mounted fights (Build 2) are mount-fight.js, and skycraft and flying
// (Build 3) sky.js: both work through the kit this file hands them (K, at the end).
import * as E from "./mount-engine.js";
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, press as toTable, onPress } from "./table.js";   // which window acts as the table (#135)
import { playersOf, gmPC, gmUser, isPC, isTutorialCopy, isPlayCopy, claimUserOf, isFallen } from "./party.js";
import { isSandboxActor, modeOfSpace } from "./space.js";
import { mountOf } from "./stack.js";
import { currentPC } from "./panel.js";
import { HAND_METHODS, markedOp } from "./hands-engine.js";
import * as Fight from "./mount-fight.js";   // mounted fights (Build 2)
import * as Spell from "./mount-spell.js";   // a steed a spell calls up (#176)
import * as Steed from "./mount-steed.js";   // one won in the story, by the DM's line (#214)
import * as Sky from "./sky.js";             // skycraft and flying (Build 3)
import * as Fall from "./flight-fall.js";    // a flier that comes down hard (#214)
import * as Aboard from "./aboard.js";       // who is aboard a vehicle (#131)
import * as Land from "./vehicle.js";        // carts, wagons, coaches: on the map (#131)
import * as Own from "./vehicle-own.js";     // the same, a player's own
import * as Road from "./vehicle-road.js";
import * as Wreck from "./vehicle-wreck.js";
import * as Boat from "./boat.js";           // river boats (#131, Build 3)
import * as Ships from "./ship-token.js";    // big ships drawn from above (12-27)

const MOD = "malus-narrator";
const FLAG = E.FLAG;
const G = () => globalThis.game;
const ARRIVE_MS = 1200;         // after a PC's token is put on a map, before its animals come (the placing settles)
const T = { test: false, said: [], log: [], carried: 0 };
const note = (what, more = {}) => { T.log.push({ at: Date.now(), what, ...more }); if (T.log.length > 60) T.log.shift(); };
const first = E.first;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const esc = (s) => String(s ?? "").replace(/[<>&"]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[ch]);
const spaceOf = (actor) => (isSandboxActor(actor) ? "sandbox" : "campaign");

// ---------------------------------------------------------------- reading the world
const S_OF = (scene) => Number(scene?.grid?.size) || 100;
const posOf = (td) => ({ x: Number(td?._source?.x ?? td?.x) || 0, y: Number(td?._source?.y ?? td?.y) || 0 });
// its squares, stored like its place: in a window nobody sees (the table's, covered) td.x and td.width stay one move behind
const squaresOf = (td) => ({ width: Number(td?._source?.width ?? td?.width) || 1, height: Number(td?._source?.height ?? td?.height) || 1 });
const boxOf = (td) => { const S = S_OF(td.parent), q = squaresOf(td); return { ...posOf(td), w: q.width * S, h: q.height * S }; };
const sizeOf = (actor) => String(actor?.system?.details?.size?.value ?? "avg");
const gone = (td) => !!td?.flags?.world?.malusState?.gone;
export function linkOf(actor) {
  const m = actor?.system?.status?.mount ?? {};
  const id = m.id ? String(m.id) : null;
  return { id, mounted: !!m.mounted && !!id, isToken: !!m.isToken, tokenData: m.tokenData ?? {} };
}
const stateOf = (animal) => E.stateOf(animal?.getFlag?.("world", FLAG));
const owned = (animal) => !!animal?.getFlag?.("world", FLAG);
// a PC's own animals (bought through the shop), and a mount someone else's that it rides now (the system's HUD button,
// a sheet's mount box): a mount merely linked and not ridden is not the PC's to bring along or to lead
export function animalsOf(pc) {
  if (!pc) return [];
  const out = G().actors.filter((a) => a.getFlag?.("world", FLAG)?.owner === pc.id && !a.getFlag?.("world", "buildBin"));
  const l = linkOf(pc);
  if (l.id && l.mounted && !l.isToken) { const m = G().actors.get(l.id); if (m && m.type !== "character" && !out.includes(m)) out.push(m); }
  return out;
}
const ridden = (pc, animal) => { const l = linkOf(pc); return l.mounted && l.id === animal?.id; };
// the token of an actor on a scene (linked); live: not put away
const tokenOn = (scene, actor, { live = false } = {}) => [...(scene?.tokens ?? [])].find((t) => t.actorId === actor?.id && (!live || (!gone(t) && !t.hidden))) ?? null;
// does this rider's token sit on a mount now? its actor's link says mounted (a stale token flag alone is no ride)
const ridesOn = (td) => (linkOf(td?.actor).mounted ? mountOf(td) : null);
const wallsOf = (scene) => [...(scene?.walls ?? [])].map((w) => ({ c: [...(w.c ?? [])], move: w.move, door: w.door, ds: w.ds }));
function boundsOf(scene) {
  const r = scene?.dimensions?.sceneRect;
  return r ? { x: Number(r.x), y: Number(r.y), w: Number(r.width), h: Number(r.height) } : null;
}
const sizeBox = (scene, actor) => { const S = S_OF(scene), p = actor?.prototypeToken ?? {}; return { w: (Number(p.width) || 1) * S, h: (Number(p.height) || 1) * S }; };
const inFight = (scene, actor) => [...(G().combats ?? [])].some((c) => c.started && (c.scene?.id ?? c.sceneId) === scene?.id && [...(c.combatants ?? [])].some((cb) => cb.actorId === actor?.id));

// ---------------------------------------------------------------- telling
// the DM's digest: only the table's Gamemaster window sends it (watch.js), and every line here is written there (a
// player's click asks that window to word it: onAsk), so a line from another window is kept for the test log only
function say(line, space) {
  T.said.push({ at: Date.now(), line });
  if (T.said.length > 30) T.said.shift();
  if (!tableGM()) return;
  try { globalThis.DMHelperWatch?.say?.(line, modeOfSpace(space)); } catch (e) { console.warn("Malus mount | digest", e); }
}
// who reads a PC's private lines: its players, a copy's player, the claimer of a play copy, the GM window for its PC
function readersOf(pc) {
  const base = isTutorialCopy(pc) ? G().actors.get(pc.getFlag("world", "tutorialOf")) ?? pc : pc;
  const ids = [...playersOf(pc), ...playersOf(base)].map((u) => u.id);
  if (isPlayCopy(pc)) { const c = claimUserOf(pc); if (c) ids.push(c.id); }
  if (base.id === gmPC()?.id && gmUser()) ids.push(gmUser().id);
  return [...new Set(ids)];
}
async function whisper(pc, text, alias = "Your mount") {
  const to = readersOf(pc);
  if (!to.length) return;
  try { await globalThis.ChatMessage.create({ content: `<p>${esc(text)}</p>`, whisper: to, speaker: { alias }, flags: { [MOD]: { machine: true } } }); }
  catch (e) { console.warn("Malus mount | whisper", e); }
}
async function setState(animal, patch) {
  const next = { ...(animal.getFlag("world", FLAG) ?? {}), ...patch };
  await animal.update({ [`flags.world.${FLAG}`]: next });
  return E.stateOf(next);
}

// ---------------------------------------------------------------- moving tokens (code's own moves say so)
// v14.370: a plain update({x, y}) is cut at the first wall like move() (NPC movement's probe, 2026-11-26), so it goes
// by move() with walls ignored (the rider's own path was already the walls' business), and by a plain update only where
// move() did not get there. The option malusMount marks the move as the carry's own: the carry does not answer it, and
// the GM-window guard on PC tokens (#110, hands-engine.js MARKS) lets it by; hands.js allow() says so as well.
async function moveTo(td, x, y, path = []) {
  const scene = td.parent;
  try { globalThis.MalusHands?.allow?.(td.id, 8000); } catch {}
  const wps = [...path, { x, y }].map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
  if (typeof td.move === "function") {
    try { await td.move(wps, { method: "api", autoRotate: false, showRuler: false, malusMount: true, constrainOptions: { ignoreWalls: true, ignoreCost: true } }); }
    catch (e) { note("move() failed", { token: td.name, error: String(e?.message ?? e) }); }
    const now = scene?.tokens?.get(td.id);
    if (now && Math.abs(posOf(now).x - x) < 0.5 && Math.abs(posOf(now).y - y) < 0.5) return true;
  }
  const now = scene?.tokens?.get(td.id) ?? td;
  await now.update({ x: Math.round(x), y: Math.round(y) }, { malusMount: true, animate: false });
  return true;
}
// the rider's path, as its movement has it, for the mount to walk too (none: the mount goes straight to the seat)
function pathOf(td) {
  try {
    const w = td.movement?.passed?.waypoints;
    if (!Array.isArray(w) || w.length < 2) return [];
    const pts = w.slice(0, -1).map((p) => ({ x: Number(p.x), y: Number(p.y) }));
    return pts.length <= 20 && pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)) ? pts : [];
  } catch { return []; }
}

// ---------------------------------------------------------------- the carry (the table GM's window)
// -> "in place" | "refused" (the rider would have to move and may not) | "carried"
async function carryPair(rider, mount, moved, { mayMoveRider = true } = {}) {
  const scene = rider.parent, S = S_OF(scene);
  const same = sizeOf(rider.actor) === sizeOf(mount.actor);
  const plan = E.carry({ moved, rider: posOf(rider), mount: posOf(mount), sameSize: same, S });
  if (!plan.length) {
    const fix = moved === "rider" ? E.settle({ rider: posOf(rider), mount: posOf(mount), sameSize: same, S }) : null;
    if (fix) { const from = posOf(mount); await moveTo(scene.tokens.get(mount.id) ?? mount, fix.x, fix.y); note("settled", { mount: mount.name, from, to: fix }); }
    return "in place";
  }
  if (!mayMoveRider && plan.some((p) => p.who === "rider")) return "refused";
  const k = same ? S / 4 : 0;
  for (const step of plan) {
    const td = step.who === "rider" ? rider : mount;
    const path = step.who === "mount" && moved === "rider" ? pathOf(rider).map((p) => ({ x: p.x + k, y: p.y + k })) : [];
    await moveTo(scene.tokens.get(td.id) ?? td, step.x, step.y, path);
  }
  T.carried++;
  note("carried", { rider: rider.name, mount: mount.name, moved, plan });
  return "carried";
}
// the token riding this mount on its scene, if any
const riderOf = (td) => [...(td?.parent?.tokens ?? [])].find((r) => r.id !== td.id && ridesOn(r) === td.id) ?? null;
const methodOf = (td, opts, movement = null) => movement?.method ?? opts?.movement?.[td?.id]?.method ?? opts?.method ?? null;
// may this move of a mount carry the PC on it? Its own player's move (any way), or the Gamemaster's own hand in a GM
// window (a drag, the arrow keys, an undo: #110's rule for a PC's token); never the Claude login, never a tool
function carriesPC(pc, user, method) {
  if (!user) return false;
  if (playedBy(pc, user)) return true;
  return !!user.isGM && user.name !== "Claude" && HAND_METHODS.has(method);
}
async function onUpdateToken(td, ch, opts, userId) {
  if (opts?.malusMount || !("x" in (ch ?? {}) || "y" in (ch ?? {})) || !tableGM()) return;
  const scene = td.parent;
  if (!scene) return;
  try {
    const on = ridesOn(td);
    if (on) { const m = scene.tokens.get(on); if (m) await carryPair(td, m, "rider"); return; }
    const rider = riderOf(td);
    if (!rider) return;
    const pc = playsPC(rider.actor);
    const done = await carryPair(rider, td, "mount", { mayMoveRider: !pc || carriesPC(rider.actor, G().users.get(userId), methodOf(td, opts)) });
    if (done === "refused") {
      note("carry refused (Rule Zero)", { rider: rider.name, mount: td.name, by: G().users.get(userId)?.name ?? null });
      say(E.L.carryRefused(rider.name, td.name), spaceOf(rider.actor));
    }
  } catch (e) { note("carry failed", { token: td.name, error: String(e?.message ?? e) }); console.warn("Malus mount | carry", e); }
}
// before a move (every GM window): a tool's move of a mount a PC rides is refused, as hands.js refuses a tool's move
// of the PC's own token (#110). A drag or arrow key in the GM window, and Malus code's marked moves, go by.
function onPreMove(td, movement, operation) {
  const u = G().user;
  if (!u?.isGM) return undefined;
  const rider = riderOf(td);
  if (!rider || !playsPC(rider.actor)) return undefined;
  const from = movement?.origin ?? posOf(td), to = movement?.destination;
  if (to && from && Number(to.x) === Number(from.x) && Number(to.y) === Number(from.y)) return undefined;
  // a move that brings the mount to its rider's seat keeps the pair together (the system's own hook after its rider
  // moved, our carry): never a PC moved by it
  if (to && E.inPlace(posOf(rider), to, sizeOf(rider.actor) === sizeOf(td.actor), S_OF(td.parent))) return undefined;
  const method = methodOf(td, operation, movement);
  if ([operation, movement, movement?.options, operation?.options].some((o) => markedOp(o))) return undefined;
  if (carriesPC(rider.actor, u, method)) return undefined;
  note("move refused (Rule Zero)", { mount: td.name, rider: rider.name, method });
  if (tableGM()) say(E.L.moveRefused(rider.name, td.name), spaceOf(rider.actor));
  return false;
}

// ---------------------------------------------------------------- getting off (every road: the panel, an indoor map,
// a lame or broken-legged mount, a thrown rider, a sale or death): the sheet's link not mounted, the system's token flag
// gone from the PC's tokens on every map (the system's own hook carries by that flag alone), an owned animal led
async function getOff(pc, animal = null) {
  if (!pc) return;
  if (linkOf(pc).mounted) await pc.update({ "system.status.mount.mounted": false }, { malusMount: true });   // marked: code's own, no rider thrown by it (mount-fight.js)
  for (const s of G().scenes) for (const t of s.tokens) if (t.actorId === pc.id && t.flags?.wfrp4e?.mount) await t.update({ "flags.wfrp4e.-=mount": null }, { malusMount: true });
  if (animal && owned(animal) && stateOf(animal).state === "ridden") await setState(animal, { state: "led" });
}

// ---------------------------------------------------------------- an animal's token on a map
async function makeToken(scene, animal, x, y, link = true, more = null) {
  let data;
  try { data = (await animal.getTokenDocument({ x, y, hidden: false })).toObject(); }
  catch { data = { ...(animal.prototypeToken?.toObject?.() ?? {}), actorId: animal.id }; }
  Object.assign(data, { x: Math.round(x), y: Math.round(y), hidden: false, actorLink: link });
  delete data._id;
  if (more) data = { ...data, ...more, flags: { ...(data.flags ?? {}), ...(more.flags ?? {}), world: { ...(data.flags?.world ?? {}), ...(more.flags?.world ?? {}) } } };
  const [t] = await scene.createEmbeddedDocuments("Token", [data], { malusMount: true });
  return t ?? null;
}
// put an animal's token at x, y: its own token on this map if there is one (shown again), else a new one (link: false, one with
// Wounds of its own: a boat of the DM's, boat.js moor; more: what else a new token is to carry)
async function placeAt(scene, animal, x, y, { link = true, more = null } = {}) {
  let m = tokenOn(scene, animal);
  if (m) {
    if (m.hidden || gone(m)) await m.update({ hidden: false, "flags.world.malusState.-=gone": null }, { malusMount: true });
    await moveTo(scene.tokens.get(m.id) ?? m, x, y);
  } else m = await makeToken(scene, animal, x, y, link, more);
  return m ? scene.tokens.get(m.id) ?? m : null;
}
// an animal's tokens on a map put away (hidden, taking no square): a left one, a dead one, one on a map indoors
async function stow(scene, animal) {
  let n = 0;
  for (const t of [...(scene?.tokens ?? [])]) {
    if (t.actorId !== animal.id || (t.hidden && gone(t))) continue;
    await t.update({ hidden: true, "flags.world.malusState.gone": true }, { malusMount: true });
    n++;
  }
  return n;
}
// the ridden mount under its rider, at the system's seat; the token flag set so the system's own hook agrees
async function seatUnder(scene, riderTd, animal) {
  const S = S_OF(scene), s = E.seat(posOf(riderTd), sizeOf(riderTd.actor) === sizeOf(animal), S);
  const m = await placeAt(scene, animal, s.x, s.y);
  if (m) await riderTd.update({ "flags.wfrp4e.mount": m.id }, { malusMount: true });
  return m;
}
// a led animal on the nearest free square beside its PC
// fresh: another token of that sheet, never the one that stands there (an NPC's, #176); link and more: as in placeAt
async function bringBeside(scene, pcTd, animal, { fresh = false, link = true, more = null } = {}) {
  const S = S_OF(scene), own = fresh ? null : tokenOn(scene, animal);
  const taken = [...scene.tokens].filter((t) => t.id !== pcTd.id && t.id !== own?.id && !gone(t)).map(boxOf);
  const p = E.freeBeside({ box: boxOf(pcTd), size: sizeBox(scene, animal), S, bounds: boundsOf(scene), taken, walls: wallsOf(scene), rings: 4 });
  if (!p) return null;
  return fresh ? makeToken(scene, animal, p.x, p.y, link, more) : placeAt(scene, animal, p.x, p.y);
}

// ---------------------------------------------------------------- new maps (the table GM's window)
const playsPC = (a) => a?.type === "character" && !isFallen(a) && (isPC(a) || !!a.hasPlayerOwner);
async function arrive(tdIn) {
  const scene = tdIn.parent, td = scene?.tokens?.get(tdIn.id);
  if (!td) return;
  const flags = scene.flags?.world ?? {}, kind = E.mapKind(flags, scene.name);
  if (kind === "none") return;
  const pc = td.actor, here = E.mapPlace(scene.name, flags), space = spaceOf(pc);
  for (const animal of animalsOf(pc)) {
    if (stateOf(animal).state === "hitched" && !(await Own.strayed(scene, animal))) continue;   // it comes with its vehicle (vehicle-own.js)
    const st = stateOf(animal), rides = ridden(pc, animal);
    // one left by the player stays where they left it; one code left outside an indoor map comes back outdoors
    if (st.dead || (owned(animal) && st.state === "left" && !(st.auto && kind === "outdoor"))) { await stow(scene, animal); continue; }
    if (kind === "indoor") {
      const place = E.outsidePlace(st.lastAt);
      if (rides) await getOff(pc, animal);
      if (owned(animal)) await setState(animal, { state: "left", place, auto: true });
      await stow(scene, animal);
      setTimeout(() => stow(scene, animal).catch(() => {}), 2500);   // a token the system's own hook makes a moment later
      await whisper(pc, E.L.leftIndoors(animal.name, place));
      say(E.L.digestLeft(pc.name, animal.name, place), space);
      note("left outside", { pc: pc.name, animal: animal.name, scene: scene.name });
      continue;
    }
    const m = rides ? await seatUnder(scene, td, animal) : await bringBeside(scene, td, animal);
    if (!m) { say(`${animal.name} (${first(pc.name)}'s) found no free square beside ${first(pc.name)} on "${scene.name}": it waits off the map until there is room (the player's Lead brings it).`, space); continue; }
    if (owned(animal)) await setState(animal, { state: rides ? "ridden" : "led", place: "", lastAt: here, auto: false });
    note("came along", { pc: pc.name, animal: animal.name, scene: scene.name, rides });
  }
}

// ---------------------------------------------------------------- the player's own clicks
// this user plays the PC (its player; the Gamemaster window for the PC played there; the PC step's switch for a copy)
function playedBy(pc, u) {
  if (!pc || !u) return false;
  if (T.test && u.isGM && isTutorialCopy(pc)) return true;   // the PC step's switch, for a sandbox copy only
  if (u.name === "Claude") return false;
  if (isPlayCopy(pc)) return claimUserOf(pc)?.id === u.id;
  if (!u.isGM) return pc.testUserPermission(u, "OWNER");
  const base = isTutorialCopy(pc) ? G().actors.get(pc.getFlag("world", "tutorialOf")) : pc;
  return !!base && base.id === gmPC()?.id;
}
const mayAct = (pc) => playedBy(pc, G().user);
function ask(m) {
  const msg = { ...m, user: G().user.id };
  if (tableGM()) return onAsk(msg);
  toTable("mountAsk", msg, { once: true });              // sent again until the table's window has it (#135)
  return null;
}
const pcToken = (scene, pc) => tokenOn(scene, pc, { live: true });
// op: mount | dismount | leave | lead | care; args: {animal (id), place?, carer?}. -> a line for the player
export async function press(pc, op, args = {}) {
  if (!mayAct(pc)) return `Only ${first(pc?.name)}'s own player does that.`;
  const scene = globalThis.canvas?.scene ?? null, space = spaceOf(pc);
  if (Sky.OPS.has(op)) return Sky.press(pc, op, args, { scene, ask });   // a craft's or a flying mount's token id (Build 3)
  if (Own.OPS.has(op)) return Own.press(pc, op, args, { scene, ask });   // a cart's, a wagon's (#131)
  if (Wreck.OPS.has(op)) return Wreck.press(pc, op, args, { scene, ask });   // a runaway, someone run down, a part aimed at
  if (Boat.OPS.has(op)) return Boat.press(pc, op, args, { scene, ask });   // a river boat's oars, tiller, bucket
  const animal = G().actors.get(args.animal) ?? null;
  if (!animal || !animalsOf(pc).includes(animal)) return "That animal is not yours.";
  if (stateOf(animal).dead) return `${animal.name} is dead.`;
  const fight = inFight(scene, pc);
  if (Fight.OPS.has(op)) return Fight.press(pc, animal, op, { scene, ask });
  if (op === "mount") {
    if (E.mapKind(scene?.flags?.world ?? {}, scene?.name) !== "outdoor") return "No mount goes on this map.";
    const td = pcToken(scene, pc), m = tokenOn(scene, animal, { live: true });
    if (!td || !m) return `${first(pc.name)} and ${animal.name} are not both on this map.`;
    if (linkOf(pc).mounted) return `${first(pc.name)} is riding already: Dismount first.`;
    if (Land.harnessOf(m)) return `${animal.name} is in harness: Unhitch it first.`;
    if (!E.touching(boxOf(td), boxOf(m), S_OF(scene))) return `${first(pc.name)} is not beside ${animal.name}.`;
    if (Sky.up(m)) return `${animal.name} is in the air: it comes down first.`;
    if (Sky.up(td)) return `${first(pc.name)} is in the air: Land first.`;
    if (Land.harnessOf(td)) return `${first(pc.name)} is at the handles of a vehicle: let go of them first.`;
    if (Aboard.aboardOf(td)) return `${first(pc.name)} is aboard ${Aboard.on(td)?.name ?? "a vehicle"}: get off it first.`;
    const a = boxOf(td), b = boxOf(m);
    if (E.wallBetween({ x: a.x + a.w / 2, y: a.y + a.h / 2 }, { x: b.x + b.w / 2, y: b.y + b.h / 2 }, wallsOf(scene))) return `A wall stands between ${first(pc.name)} and ${animal.name}.`;
    if (!E.mayRide(sizeOf(pc), sizeOf(animal))) return `${animal.name} is smaller than ${first(pc.name)}: a mount is never smaller than its rider.`;
    for (const o of animalsOf(pc)) if (o !== animal && owned(o) && stateOf(o).state === "ridden") await setState(o, { state: "led" });
    await pc.update({ "system.status.mount.id": animal.id, "system.status.mount.mounted": true, "system.status.mount.isToken": false });
    await td.update({ "flags.wfrp4e.mount": m.id }, { malusMount: true });
    await moveTo(scene.tokens.get(td.id) ?? td, posOf(m).x, posOf(m).y);   // the rider on the mount's corner (the HUD button's place; within the seat's tolerance)
    if (owned(animal)) await setState(animal, { state: "ridden", place: "", lastAt: E.mapPlace(scene.name, scene.flags?.world) });
    ask({ op: "tell", what: "mounted", pc: pc.id, animal: animal.id, fight });
    return fight ? `${E.L.mounted(pc.name, animal.name, false)} ${E.L.yourMove}` : E.L.mounted(pc.name, animal.name, false);
  }
  if (op === "dismount") {
    if (!ridden(pc, animal)) return `${first(pc.name)} is not riding ${animal.name}.`;
    const td = pcToken(scene, pc), m = tokenOn(scene, animal, { live: true });
    if (m && Sky.up(m)) return `${animal.name} is in the air: Land it first.`;
    let spot = null;
    if (td && m) {
      const taken = [...scene.tokens].filter((t) => t.id !== td.id && t.id !== m.id && !gone(t)).map(boxOf);
      spot = E.freeBeside({ box: boxOf(m), size: { w: boxOf(td).w, h: boxOf(td).h }, S: S_OF(scene), bounds: boundsOf(scene), taken, walls: wallsOf(scene), rings: 2 });
      if (!spot) return `No free square beside ${animal.name} to get down on: make room first.`;
    }
    await getOff(pc, animal);
    if (td && spot) await moveTo(scene.tokens.get(td.id) ?? td, spot.x, spot.y);
    ask({ op: "tell", what: "dismounted", pc: pc.id, animal: animal.id, fight });
    return fight ? `${E.L.dismounted(pc.name, animal.name, false)} ${E.L.yourMove}` : E.L.dismounted(pc.name, animal.name, false);
  }
  if (!owned(animal)) return `${animal.name} was not bought through the market, so code keeps no state for it.`;
  if (op === "leave") {
    if (ridden(pc, animal)) return `${first(pc.name)} is riding ${animal.name}: Dismount first.`;
    const place = E.leftPlace(args.place, scene ? E.mapPlace(scene.name, scene.flags?.world) : "");
    await setState(animal, { state: "left", place, auto: false });
    ask({ op: "stow", animal: animal.id, scene: scene?.id ?? null });
    ask({ op: "tell", what: "left", pc: pc.id, animal: animal.id, place });
    return E.L.left(pc.name, animal.name, place);
  }
  if (op === "lead") {
    await setState(animal, { state: "led", place: "", auto: false });
    const td = pcToken(scene, pc);
    if (td && E.mapKind(scene.flags?.world ?? {}, scene.name) === "outdoor") ask({ op: "bring", animal: animal.id, pc: pc.id, scene: scene.id });
    ask({ op: "tell", what: "led", pc: pc.id, animal: animal.id });
    return E.L.led(pc.name, animal.name);
  }
  if (op === "care") {
    const carer = String(args.carer ?? "owner").trim().slice(0, 60) || "owner";
    await setState(animal, { carer });
    return E.L.carer(pc.name, animal.name, carer);
  }
  return `No such button "${op}".`;
}
// the table GM's window: what a player's click needs a GM for (a token shown, hidden or made), and the digest line,
// worded here from what happened (never a line a player's window wrote)
async function onAsk(m) {
  if (!tableGM()) return;
  const u = G().users.get(m?.user), animal = G().actors.get(m?.animal), pc = G().actors.get(m?.pc);
  if (Sky.OPS.has(m?.op)) {   // a craft or a flying mount (Build 3): the click's user plays the PC
    if (u && pc && playedBy(pc, u)) await Sky.onAsk(m, { pc }).catch((e) => console.warn("Malus mount | sky", m.op, e));
    return;
  }
  if (Own.OPS.has(m?.op)) {   // a cart, a wagon, a coach (#131)
    if (u && pc && playedBy(pc, u)) await Own.onAsk(m, { pc }).catch((e) => { note("a vehicle's button failed", { op: m.op, error: String(e?.message ?? e) }); console.warn("Malus mount | vehicle", m.op, e); });
    return;
  }
  if (Boat.OPS.has(m?.op)) {   // a river boat's oars, tiller, bucket
    if (u && pc && playedBy(pc, u)) await Boat.onAsk(m, { pc }).catch((e) => { note("a boat's button failed", { op: m.op, error: String(e?.message ?? e) }); console.warn("Malus mount | boat", m.op, e); });
    return;
  }
  if (Wreck.OPS.has(m?.op)) {
    if (u && pc && playedBy(pc, u)) await Wreck.onAsk(m, { pc }).catch((e) => { note("a vehicle's button failed", { op: m.op, error: String(e?.message ?? e) }); console.warn("Malus mount | vehicle", m.op, e); });
    return;
  }
  if (!u || !animal || !(u.isGM || animal.testUserPermission(u, "OWNER"))) return;
  try {
    if (Fight.OPS.has(m.op)) { if (pc && playedBy(pc, u)) await Fight.onAsk(m, { pc, animal }); return; }
    if (m.op === "stow") { const s = G().scenes.get(m.scene); if (s) await stow(s, animal); return; }
    if (m.op === "bring") {
      const s = G().scenes.get(m.scene), td = s && pc ? pcToken(s, pc) : null;
      if (td && !(await bringBeside(s, td, animal))) say(`${animal.name} found no free square beside ${first(pc.name)}: it stays off the map.`, spaceOf(animal));
      if (td) await setState(animal, { lastAt: E.mapPlace(s.name, s.flags?.world) });
      return;
    }
    if (m.op === "tell" && pc) {
      const L = { mounted: () => E.L.mounted(pc.name, animal.name, !!m.fight), dismounted: () => E.L.dismounted(pc.name, animal.name, !!m.fight),
        left: () => E.L.left(pc.name, animal.name, String(m.place ?? "")), led: () => E.L.led(pc.name, animal.name) }[m.what];
      if (L) say(L(), spaceOf(pc));
    }
  } catch (e) { console.warn("Malus mount | ask", m.op, e); }
}

// ---------------------------------------------------------------- the panel row (every window that plays a PC)
const CSS = `#malus-dm .mdm-mount{padding:2px 8px 4px;display:flex;flex-wrap:wrap;gap:4px;align-items:center;font-size:12px;color:#b8a98a}
#malus-dm .mdm-mount[hidden]{display:none}#malus-dm .mdm-mount button{width:auto;flex:0 0 auto;padding:0 8px;line-height:20px;font-size:12px}
#malus-dm .mdm-mount select,#malus-dm .mdm-mount input{width:auto;height:20px;font-size:12px}#malus-dm .mdm-mount .mdm-mount-said{flex:1 0 100%}`;
let drawTimer = null, lastSaid = "";
const drawSoon = () => { if (drawTimer) return; drawTimer = setTimeout(() => { drawTimer = null; try { draw(); } catch (e) { console.warn("Malus mount | panel", e); } }, 250); };
function hirelingNames(space) {
  try {
    const j = G().journal.getName(space === "sandbox" ? "DM Helper (Sandbox)" : "DM Helper");
    return (j?.getFlag("world", "dmHelperLedger") ?? []).filter((h) => h.status === "employed").map((h) => String(h.name)).filter(Boolean);
  } catch { return []; }
}
export function rowFor(pc, scene = globalThis.canvas?.scene) {
  if (!pc) return null;
  const land = Own.viewFor(pc, scene), sky = [...Sky.buttonsFor(pc, scene), ...Wreck.viewFor(pc, scene), ...land.buttons];   // a craft beside or under the PC, a flying mount it rides (Build 3); a cart, a wagon (#131)
  const animals = animalsOf(pc).filter((a) => !stateOf(a).dead);
  if (!animals.length) return sky.length || land.notes.length ? { pc: pc.id, animals: [], buttons: sky, notes: land.notes } : null;
  const td = scene ? pcToken(scene, pc) : null, S = S_OF(scene);
  const view = animals.map((a) => {
    const t = scene ? tokenOn(scene, a, { live: true }) : null, st = stateOf(a);
    return { id: a.id, name: a.name, ...(st.spell ? { spell: true } : {}), state: ridden(pc, a) ? "ridden" : st.state, place: st.place, carer: st.carer,
      carerName: st.carer === "owner" ? first(pc.name) : st.carer, beside: !!(td && t && E.touching(boxOf(td), boxOf(t), S)),
      rideable: E.mayRide(sizeOf(pc), sizeOf(a)) };
  });
  const riding = view.find((v) => v.state === "ridden" && ridden(pc, G().actors.get(v.id))) ?? null;
  const outdoors = !!scene && E.mapKind(scene.flags?.world ?? {}, scene.name) === "outdoor";
  return { pc: pc.id, animals: view, buttons: [...Fight.buttonsFor(pc, riding ? G().actors.get(riding.id) : null, scene), ...E.buttons({ riding, animals: view, outdoors }), ...sky], notes: land.notes };
}
function draw() {
  const host = globalThis.document?.getElementById?.("malus-dm");
  if (!host) return;
  let row = host.querySelector(".mdm-mount");
  const pc = currentPC();
  const r = pc ? rowFor(pc) : null;
  if (!r) { if (row) row.hidden = true; return; }
  if (!row) {
    row = globalThis.document.createElement("div");
    row.className = "mdm-mount";
    const input = host.querySelector(".mdm-input");
    if (input) input.before(row); else host.appendChild(row);
    row.addEventListener("click", (ev) => {
      const b = ev.target.closest?.("button[data-mount-op]");
      if (!b) return;
      const place = row.querySelector(`input[data-mount-place="${b.dataset.mountId}"]`)?.value ?? "";
      const of = (box) => row.querySelector(`[data-mount-${box}="${b.dataset.mountOp}:${b.dataset.mountId}"]`)?.value ?? "";
      run(b.dataset.mountOp, { animal: b.dataset.mountId, place, value: of("for"), with: b.dataset.mountWith ?? null, item: of("item"), amount: of("amount") });
    });
    row.addEventListener("change", (ev) => {
      const s = ev.target.closest?.("select[data-mount-care]");
      if (s) run("care", { animal: s.dataset.mountCare, carer: s.value });
    });
  }
  const hires = hirelingNames(spaceOf(pc));
  const parts = [];
  for (const b of r.buttons) {
    const a = r.animals.find((x) => x.id === b.id);
    if (b.op === "care") {
      const opts = ["owner", "stable", "nobody", ...hires];
      if (!opts.includes(a.carer)) opts.push(a.carer);
      parts.push(`<select data-mount-care="${esc(b.id)}" title="${esc(b.title)}">${opts.map((o) => `<option value="${esc(o)}"${o === a.carer ? " selected" : ""}>${esc(a.name)}: cared for by ${esc(o === "owner" ? first(G().actors.get(r.pc)?.name) : o === "stable" ? "the stable" : o)}</option>`).join("")}</select>`);
    } else if (b.options) {   // a pick: what of a sheet's goes on or off a vehicle and how many, the part an attack goes for (#131)
      const key = `${esc(b.op)}:${esc(b.id)}`;
      parts.push(`<select data-mount-item="${key}" title="${esc(b.title)}">${b.options.map((o) => `<option value="${esc(o.id)}"${o.id === b.pick ? " selected" : ""}>${esc(o.name)}${o.n > 1 ? ` (${o.n})` : ""}</option>`).join("")}</select>` +
        `${b.amount ? `<input data-mount-amount="${key}" placeholder="all" size="3" title="How many; empty for all of them">` : ""}<button data-mount-op="${esc(b.op)}" data-mount-id="${esc(b.id)}" title="${esc(b.title)}">${esc(b.label)}</button>`);
    } else if (b.op === "leave" || b.place) {
      parts.push(`<input data-mount-place="${esc(b.id)}" placeholder="where (stabled at ...)" size="14"><button data-mount-op="${esc(b.op)}" data-mount-id="${esc(b.id)}" title="${esc(b.title)}">${esc(b.label)}</button>`);
    } else if (b.input) {   // a height in yards (Build 3)
      parts.push(`<input data-mount-for="${esc(b.op)}:${esc(b.id)}" placeholder="yards" size="4"><button data-mount-op="${esc(b.op)}" data-mount-id="${esc(b.id)}" title="${esc(b.title)}">${esc(b.label)}</button>`);
    } else parts.push(`<button data-mount-op="${esc(b.op)}" data-mount-id="${esc(b.id)}"${b.with ? ` data-mount-with="${esc(b.with)}"` : ""} title="${esc(b.title)}">${esc(b.label)}</button>`);
  }
  const left = [...r.animals.filter((a) => a.state === "left").map((a) => `${a.name} waits ${a.place}`), ...r.notes];
  const html = parts.join("") + (left.length ? `<span>${esc(left.join("; "))}</span>` : "") + (lastSaid ? `<span class="mdm-mount-said">${esc(lastSaid)}</span>` : "");
  if (row.innerHTML !== html) row.innerHTML = html;
  row.hidden = false;
}
async function run(op, args) {
  const pc = currentPC();
  let line;
  try { line = await press(pc, op, args); } catch (e) { line = `That did not work: ${String(e?.message ?? e).slice(0, 120)}`; console.warn("Malus mount | press", e); }
  lastSaid = line;
  try { globalThis.ui?.notifications?.info?.(line); } catch {}
  drawSoon();
  return line;
}

// ---------------------------------------------------------------- buying, selling, a dead mount (the table GM's window)
let SHEETS = null;
async function sheetIndex() {
  if (SHEETS) return SHEETS;
  const out = [];
  for (const key of E.STEED_PACKS) {
    const p = G().packs.get(key);
    if (!p) continue;
    try { for (const e of await p.getIndex({ fields: ["type"] })) out.push({ pack: key, id: e._id, name: e.name, type: e.type }); }
    catch (e) { console.warn("Malus mount | a sheet pack", key, e); }
  }
  return (SHEETS = out);
}
async function folderFor(space) {
  const name = space === "sandbox" ? "Sandbox" : "Mounts";
  const f = G().folders.find((x) => x.type === "Actor" && x.name === name);
  return (f ?? await globalThis.Folder.create({ name, type: "Actor", ...(space === "sandbox" ? { flags: { world: { sandbox: true } } } : {}) })).id;
}
// Pay landed for a thing on a PC's sheet (shop.js onItem). An animal: its creature made from the owned sheet, the
// player's, linked to the PC (not mounted); the bought item stays as its packs and is flagged to it. Several bought on one
// card (a team) are an animal each. -> the first of them | null
export async function paid(pc, item) {
  if (!tableGM() || !pc || !item) return null;
  const index = await sheetIndex(), sheet = E.animalOf(item, index), space = spaceOf(pc);
  if (!sheet) {
    if (E.looksAnimal(item)) say(E.L.noSheet(pc.name, item.name, E.nearSheets(item.name, index)), space);
    return null;
  }
  const src = await G().packs.get(sheet.pack).getDocument(sheet.id), many = Math.max(1, Math.min(8, Math.floor(Number(item.system?.quantity?.value) || 1)));
  let made = null;
  for (let i = 0; i < many; i++) {
    const { animal, quad } = await makeAnimal(pc, { item: item.id, sheet, data: src.toObject(), space });
    try { await item.update({ "flags.world.malusMountOf": animal.id }); } catch (e) { console.warn("Malus mount | the packs' mark", e); }
    say(E.L.paid({ pc: pc.name, animal: animal.name, sheet: sheet.name, from: E.PACK_TITLE[sheet.pack] ?? sheet.pack, item: item.name, quad }), space);
    await whisper(pc, E.L.givenPC(pc.name, animal.name));
    note("paid", { pc: pc.name, animal: animal.name });
    made ??= animal;
  }
  return made;
}
// an animal of this PC's own from a creature's sheet data: the player's, linked to the PC (not mounted). sheet: {name, pack};
// item: the id of the packs it was bought with | null; named: its own name; more: what else its flag keeps (mount-steed.js)
// -> {animal, quad}
async function makeAnimal(pc, { item = null, sheet, data, space, named = null, more = {} }) {
  delete data._id;
  const name = E.freeName(named || E.animalName(pc.name, sheet.name), G().actors.map((a) => a.name)), quad = E.fourLegged(sheet.name);
  const OWNER = globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3;
  data.name = name;
  data.folder = await folderFor(space);
  data.ownership = { default: 0, ...Object.fromEntries(readersOf(pc).filter((id) => !G().users.get(id)?.isGM).map((id) => [id, OWNER])) };
  data.prototypeToken = { ...(data.prototypeToken ?? {}), name, actorLink: true, disposition: 1 };
  if (quad) globalThis.foundry.utils.setProperty(data, "system.details.hitLocationTable.value", E.QUADRUPED);
  data.flags = { ...(data.flags ?? {}), world: { ...(data.flags?.world ?? {}), ...(space === "sandbox" ? { sandbox: true } : {}),
    [FLAG]: { owner: pc.id, state: "led", carer: "owner", item, space, made: Date.now(), sheet: sheet.name, from: sheet.pack, ...more } } };
  const animal = await globalThis.Actor.create(data);
  const rideable = E.mayRide(sizeOf(pc), E.sizeOfData(data));   // a dog is owned, fed and led, never ridden
  if (rideable && (!linkOf(pc).id || !G().actors.get(linkOf(pc).id))) await pc.update({ "system.status.mount.id": animal.id, "system.status.mount.mounted": false, "system.status.mount.isToken": false });
  return { animal, quad };
}
async function bin(d, by) {
  const all = G().folders.filter((f) => f.type === "Actor" && f.name === "Build bin");
  const folder = (all.find((f) => f.getFlag?.("world", "buildBin")) ?? all[0]
    ?? await globalThis.Folder.create({ name: "Build bin", type: "Actor", color: "#5a3a1a", flags: { world: { buildBin: true } } })).id;
  const world = { ...(d.flags?.world ?? {}) };
  delete world.buildBin;
  const own = { ...(d.ownership ?? {}) };
  const p = { name: `(bin) ${d.name}`, folder, "flags.world.buildBin": { name: d.name, folder: d.folder?.id ?? null, by, at: new Date().toISOString().slice(0, 10), world, ownership: own },
    ownership: Object.fromEntries([["default", 0], ...Object.keys(own).filter((k) => k !== "default").map((k) => [k, 0])]) };
  for (const k of Object.keys(world)) p[`flags.world.-=${k}`] = null;
  await d.update(p);
}
async function unlink(pc, animal) {
  if (linkOf(pc).id !== animal.id) return;
  await getOff(pc, animal);
  await pc.update({ "system.status.mount.id": "" });
}
// a sale went through (shop.js onActor, after the player's own Sell): the animal whose packs were sold is binned
export async function sold(pc, sale) {
  if (!tableGM() || !pc || !sale) return null;
  const animal = G().actors.find((a) => { const f = a.getFlag?.("world", FLAG); return f?.owner === pc.id && (f.item === sale.itemId || (f.item && !pc.items.get(f.item) && lc(f.sheet) === lc(sale.name))); });
  if (!animal) return null;
  const name = animal.name;   // before the bin renames it "(bin) ..." (PC run 2)
  await unlink(pc, animal);
  for (const s of G().scenes) await stow(s, animal);
  await bin(animal, "mounts: sold");
  say(E.L.sold(pc.name, name), spaceOf(pc));
  return animal;
}
const dying = new Set();   // a death being written: the Dead condition's hook and a collapse's own call come together
async function onDead(animal) {
  const f = animal?.getFlag?.("world", FLAG);
  if (!f || f.dead || dying.has(animal.id) || !tableGM()) return;
  dying.add(animal.id);
  try {
    await animal.update({ [`flags.world.${FLAG}.dead`]: true });
    const pc = G().actors.get(f.owner);
    if (pc) { await unlink(pc, animal); say(E.L.dead(pc.name, animal.name), spaceOf(pc)); }
  } finally { dying.delete(animal.id); }
}

// ---------------------------------------------------------------- a day's care (food.js, at each counted dawn)
const hasSkill = (a, name) => (a?.itemTypes?.skill ?? a?.items?.filter?.((i) => i.type === "skill") ?? []).some((s) => s.name === name && Number(s.system?.advances?.value ?? 0) > 0);
function carerOf(st, owner, space) {
  const c = lc(st.carer);
  if (c === "owner") return owner;
  if (c === "stable" || c === "nobody") return null;
  return G().actors.find((a) => lc(a.name) === c && spaceOf(a) === space) ?? G().actors.find((a) => lc(a.name).startsWith(c) && spaceOf(a) === space) ?? null;
}
const tests = () => globalThis.MalusTests;
async function neglected(animal, why) {
  const r = await tests()?.rollNPC?.(animal, { skill: "Endurance", difficulty: "challenging", why: `${why}: neglected care (Up in Arms)` });
  if (r?.state !== "rolled") return `${animal.name}: its Endurance test for neglected care could not be rolled (${r?.why ?? "the test engine is not loaded"}): roll it yourself`;
  const st = stateOf(animal), step = E.neglectStep(st.neglect, r.result.ok);
  await setState(animal, { neglect: step.neglect });
  if (step.fatigued) { try { await animal.addCondition("fatigued"); } catch {} }
  if (r.result.ok) return `${animal.name} (${why}): passed its Endurance test`;
  return step.fatigued ? `${animal.name} (${why}): failed its Endurance test, Fatigued`
    : `${animal.name} (${why}): failed its Endurance test again: worse is developing (the book's list: ${E.WORSE}); pick one in the story`;
}
// people: food.js people() list; hard: the DM's food {op: "care"} ("average" | "challenging" | null) -> lines
export async function careDawn({ people = [], hard = null } = {}) {
  const out = [];
  for (const p of people) {
    const animal = p.actor;
    if (p.kind !== "animal" || !owned(animal) || p.here === false) continue;
    const st = stateOf(animal);
    if (st.dead || st.spell) continue;   // (a spell feeds what it calls up: #176)
    const owner = G().actors.get(st.owner), space = spaceOf(animal), carer = carerOf(st, owner, space);
    const c = E.careOf({ state: st.state, carer: st.carer, has: hasSkill(carer, "Animal Care"), hard, place: st.place, auto: !!st.auto, away: !!st.away });
    if (c.kind === "stable" || c.kind === "ok") { if (st.neglect) await setState(animal, { neglect: 0 }); continue; }
    if (c.kind === "endurance") { out.push(await neglected(animal, c.why)); continue; }
    const why = `${animal.name}'s care today (onerous going)`;
    if (carer?.type === "character" && isPC(carer)) {
      const r = await tests()?.giveTest?.(carer, { skill: "Animal Care", difficulty: c.difficulty, why, asker: "mountCare", data: { animal: animal.id } });
      out.push(r?.state === "owed" ? `${first(carer.name)} owes an Animal Care test for ${animal.name} (${c.difficulty}); a failure is the animal's Endurance test`
        : r?.state === "away" ? `${first(carer.name)}'s player is away: ${animal.name} was not cared for today` : `${animal.name}: the Animal Care test could not be given (${r?.why ?? "no test engine"})`);
      if (r?.state === "away") out.push(await neglected(animal, "its carer is away"));
      continue;
    }
    const r = await tests()?.rollNPC?.(carer, { skill: "Animal Care", difficulty: c.difficulty, why });
    if (r?.state === "rolled" && r.result.ok) { if (st.neglect) await setState(animal, { neglect: 0 }); out.push(`${carer.name} cared for ${animal.name} (Animal Care passed)`); continue; }
    out.push(await neglected(animal, `${carer?.name ?? "its carer"} failed its care`));
  }
  return out.filter(Boolean);
}
async function onCareResult({ entry, result }) {
  const animal = G().actors.get(entry?.data?.animal);
  if (!animal) return "The animal is gone.";
  if (result?.ok) { if (stateOf(animal).neglect) await setState(animal, { neglect: 0 }); return `${animal.name} is cared for today.`; }
  return `${await neglected(animal, "its carer's Animal Care failed")}.`;
}

// ---------------------------------------------------------------- journeys (the DM Helper's travel)
// what a PC rides on a journey: the mount it is on, or its own linked one that walks beside it (not left, not dead, big
// enough to carry it); else nothing (on foot)
export function mountFor(pc) {
  const l = linkOf(pc), m = l.id && !l.isToken ? G().actors.get(l.id) : null;
  if (!m) return null;
  const st = stateOf(m);
  if (st.dead || st.state === "hitched" || !E.mayRide(sizeOf(pc), sizeOf(m))) return null;   // one in harness pulls
  if (!owned(m) || st.owner !== pc.id) return l.mounted ? m : null;
  if (st.state === "left" && !l.mounted) return null;
  return m;
}
const moveOf = (a) => Number(a?.system?.details?.move?.value ?? 4) || 0;
const tbOf = (a) => Number(a?.system?.characteristics?.t?.bonus ?? 0) || 0;
export function ridersOf(pcs = []) {
  const r = E.riders(pcs.map((p) => { const m = mountFor(p); return { name: p.name, move: moveOf(p), mount: m ? { name: m.name, move: moveOf(m) } : null }; }));
  return { ...r, line: E.ridersLine(r) };
}
const fatiguedOf = (a) => { try { return Number(a.hasCondition?.("fatigued")?.conditionValue ?? 0) || 0; } catch { return 0; } };
const BROKEN_BONE = "Compendium.wfrp4e-core.items.2iult41Jehz0F1O8";   // Broken Bone (Major), as Enemy in Shadows' Broken Leg says
// the hours an animal is pushed past its limit, one by one: Fatigued, its Endurance, a Riding Mishap on a failure. rider: the PC
// on it | null; at: "at a trot" -> lines
async function pushed(animal, rider, over, { at, drawMishap = null, mode = "campaign" }) {
  const lines = [], tb = tbOf(animal);
  for (let h = 1; h <= over; h++) {
    const before = fatiguedOf(animal);
    try { await animal.addCondition("fatigued"); } catch {}
    const r = await tests()?.rollNPC?.(animal, { skill: "Endurance", difficulty: "challenging", why: `pushed hour ${h} ${at} (Enemy in Shadows)` });
    if (r?.state !== "rolled") { lines.push(`  hour ${h}: Fatigued; its Endurance test could not be rolled (${r?.why ?? "no test engine"}): roll it yourself`); break; }
    const step = E.pushHour({ fatigued: before, tb, passed: r.result.ok });
    let bit = `  hour ${h}: Fatigued, Endurance ${r.result.ok ? "passed" : "failed"}`;
    if (step.mishap) {
      try { await animal.addCondition("fatigued"); } catch {}
      const text = drawMishap ? String((await drawMishap()) ?? "") : "";
      const kind = E.mishapKind(text);
      bit += `, another Fatigued and a Riding Mishap: ${text || "the table could not be drawn: roll Riding Mishaps yourself"}`;
      if ((kind === "tack" || kind === "shoe") && rider) {
        const g = await tests()?.giveTest?.(rider, { ...Spell.rideOf({ actor: animal }, rider), difficulty: E.MISHAP_RIDE.difficulty, why: `${kind === "tack" ? "Broken Tack" : "Cast Shoe"}: stay in the saddle or fall`, asker: "mountMishap", data: { animal: animal.id, yards: E.fallYards(sizeOf(animal)), mode } });
        bit += g?.state === "owed" ? `; ${first(rider.name)} owes a Difficult (-10) Ride test (a failure is the fall line)` : `; ${first(rider.name)}'s Ride test could not be given (${g?.state === "away" ? "their player is away" : g?.why ?? "no test engine"})`;
      }
      if (kind === "lame") {
        await animal.createEmbeddedDocuments("ActiveEffect", [{ name: "Lame (Riding Mishap)", img: "icons/svg/downgrade.svg", description: text,
          changes: [{ key: "system.details.move.value", mode: 1, value: "0.5" }], flags: { world: { malusMountLame: true } } }]).catch(() => {});
        if (rider) await getOff(rider, animal);
        bit += `; lame: half its Walk and it can carry no rider and pull nothing, set on its sheet`;
      }
      if (kind === "leg") {
        try { const bone = await globalThis.fromUuid(BROKEN_BONE); if (bone) await animal.createEmbeddedDocuments("Item", [bone.toObject()]); bit += "; Broken Bone (Major) put on its sheet"; }
        catch { bit += "; put Broken Bone (Major) on its sheet yourself"; }
        if (rider) await getOff(rider, animal);
      }
    }
    lines.push(bit);
    if (step.collapse) {
      try { await animal.addCondition("stunned"); await animal.addCondition("prone"); } catch {}
      const last = await tests()?.rollNPC?.(animal, { skill: "Endurance", difficulty: "challenging", why: "collapsed: the final test (Enemy in Shadows)" });
      if (last?.state === "rolled" && !last.result.ok) {
        try { await animal.addCondition("dead"); } catch {}
        await onDead(animal);
        lines.push(`  it collapses (Fatigued past its TB), Stunned and Prone, and fails the final Endurance test: ${animal.name} is dead`);
      } else lines.push(`  it collapses (Fatigued past its TB), Stunned and Prone; it passed the final Endurance test and lives`);
      break;
    }
  }
  return lines;
}
// pcs: the travellers; drawMishap: async () => the Riding Mishap table's text (the DM Helper's table finder) -> lines
// animals: a vehicle's team in place of the PCs' own (vehicle-road.js), all at one Move (the slowest's); how: "in harness"
export async function pace({ pcs = [], animals = null, move = null, how = "led", pace: p = "walk", hours = 0, rests = 0, drawMishap = null, mode = "campaign" } = {}) {
  const lines = [], seen = new Set();
  for (const pc of animals ? [null] : pcs) {
    for (const animal of (animals ?? [mountFor(pc), ...animalsOf(pc).filter((a) => owned(a) && stateOf(a).state === "led")]).filter(Boolean)) {
      if (seen.has(animal.id)) continue;
      seen.add(animal.id);
      const rider = pc && ridden(pc, animal) ? pc : null, tb = tbOf(animal);
      const ph = E.paceHours({ pace: p, hours, tb, move: move ?? moveOf(animal), rests });
      lines.push(`${animal.name}${rider ? ` (ridden by ${first(pc.name)})` : ` (${how})`}: ${ph.pace} at ${ph.mph} mph, ${ph.miles} miles in ${hours} h; it keeps a ${ph.pace} ${ph.limit} h (TB ${tb})${ph.over ? `; ${ph.over} hour${ph.over === 1 ? "" : "s"} pushed past it:` : "."}`);
      lines.push(...await pushed(animal, rider, ph.over, { at: `at a ${ph.pace}`, drawMishap, mode }));
    }
  }
  return lines;
}
// ---------------------------------------------------------------- a journey on flying mounts (the DM Helper's travel, #214)
const winged = (a) => !!a && Sky.flightOf(a);
// does "by" name somebody's flying mount here: its name, its sheet's, or how its name starts
const answers = (a, by) => { const n = lc(by), f = a.getFlag?.("world", FLAG) ?? {}; return !!n && (lc(a.name).startsWith(n) || lc(f.sheet) === n); };
const fliersOf = (pc) => [...new Set([mountFor(pc), ...animalsOf(pc).filter((a) => !stateOf(a).dead && ["led", "ridden"].includes(stateOf(a).state))])].filter((a) => winged(a) && E.mayRide(sizeOf(pc), sizeOf(a)));
export const flies = (by, space = "campaign") => G().actors.some((p) => p.type === "character" && spaceOf(p) === space && fliersOf(p).some((a) => answers(a, by)));
// pcs: who flies; miles: the straight way; hours: flown today (null: the plan alone, no dice) -> lines
export async function flight({ pcs = [], by = "", miles = 0, hours = null, drawMishap = null, mode = "campaign" } = {}) {
  const pairs = pcs.map((pc) => { const mine = fliersOf(pc), a = mine.find((x) => answers(x, by)) ?? mine[0] ?? null; return { pc, a, move: moveOf(a) }; });
  const none = pairs.filter((p) => !p.a);
  if (!pairs.length || none.length) return [`travel by: ${none.length ? E.L.flightNot(none.map((p) => first(p.pc.name)), by) : "nobody to fly"}`];
  const d = E.flightDays({ miles, move: Math.min(...pairs.map((p) => p.move)), hours });
  if (!d) return ["travel miles: give the miles, as the crow flies"];
  const lines = [E.L.flight({ miles, pairs: pairs.map((p) => ({ pc: p.pc.name, animal: p.a.name, move: p.move })), d })];
  if (hours === null) return [...lines, E.L.flightPlan(d, `travel {miles: ${miles}, by: "${by}", hours: 8}`)];
  lines.push(E.L.flightDay(d, hours));
  for (const p of pairs) if (d.over) lines.push(`${p.a.name} (ridden by ${first(p.pc.name)}):`, ...await pushed(p.a, p.pc, d.over, { at: "in the air", drawMishap, mode }));
  return lines;
}
async function onMishapResult({ entry, actor, result }) {
  const yards = Number(entry?.data?.yards) || 2, animal = G().actors.get(entry?.data?.animal);
  if (!actor || !animal || !ridden(actor, animal)) return `${first(actor?.name)} rides it no more: nothing comes of it, no fall.`;   // (#232: a fall with no horse under him)
  if (result?.ok) return `${first(actor?.name)} stays in the saddle.`;
  await getOff(actor, animal);
  const scene = G().scenes.active, td = scene ? tokenOn(scene, actor, { live: true }) : null;
  const dragged = E.seatResult(result).dragged ? " An Astounding Failure: the book's Being Dragged applies (Enemy in Shadows), yours to run." : "";
  if (td && globalThis.MalusFight?.damage) {
    try { await globalThis.MalusFight.damage(`> Damage: ${td.name}, fall of ${yards} yards`, entry?.data?.mode ?? "campaign"); return `${first(actor?.name)} falls ${yards} yards (the fall rolled by code).${dragged}`; }
    catch (e) { console.warn("Malus mount | fall", e); }
  }
  return `${first(actor?.name)} falls from the saddle: write "> Damage: ${first(actor?.name)}, fall of ${yards} yards".${dragged}`;
}

// ---------------------------------------------------------------- the DM's NPC riders (do.js)
// form "mount" {rider, mount} | "dismount" {rider}; env: {scene, isPlayerToken, pick (do.js's name finder)}
export async function line(form, a, { scene, isPlayerToken, pick } = {}) {
  if (!scene) return "failed: no map is up for the players";
  if (typeof isPlayerToken !== "function" || typeof pick !== "function") return "failed: no way to tell a player's token here (Rule Zero): nothing done";
  const find = (name) => pick([...scene.tokens], name, "token", ` on "${scene.name}"`);
  const r = find(a.rider);
  if (r.error) return `failed: ${r.error}`;
  const rider = r.hit;
  if (isPlayerToken(rider)) return `refused: ${E.L.ruleZero(rider.name)}`;
  if (form === "dismount" && Aboard.aboardOf(rider)) return Aboard.npcAlight(rider);   // off a vehicle
  if (form === "dismount") {
    const on = ridesOn(rider) ?? rider.flags?.wfrp4e?.mount, m = on ? scene.tokens.get(on) : null;
    if (!m) return `refused: ${rider.name} is on no mount`;
    if (Sky.up(m)) return `refused: ${m.name} is in the air: bring it down first ("> Move: ${m.name} to here, land")`;
    const taken = [...scene.tokens].filter((t) => t.id !== rider.id && t.id !== m.id && !gone(t)).map(boxOf);
    const spot = E.freeBeside({ box: boxOf(m), size: { w: boxOf(rider).w, h: boxOf(rider).h }, S: S_OF(scene), bounds: boundsOf(scene), taken, walls: wallsOf(scene), rings: 2 });
    if (!spot) return `failed: no free square beside ${m.name}: move someone first`;
    await rider.actor.update({ "system.status.mount.mounted": false }, { malusMount: true });
    await rider.update({ "flags.wfrp4e.-=mount": null }, { malusMount: true });
    await moveTo(scene.tokens.get(rider.id) ?? rider, spot.x, spot.y);
    return `ok: ${E.L.npcDismounted(rider.name, m.name)}`;
  }
  const f = find(a.mount);
  if (f.error) return `failed: ${f.error}`;
  const m = f.hit;
  if (m.id === rider.id) return "failed: a token cannot ride itself";
  if (Aboard.kindOf(m)) return Aboard.npcBoard(rider, m);   // aboard a vehicle
  if (isPlayerToken(m) || owned(m.actor)) return `refused: ${m.name} is a player's animal: only its own player's PC rides it (Rule Zero)`;
  if (!E.mayRide(sizeOf(rider.actor), sizeOf(m.actor))) return `refused: ${m.name} is smaller than ${rider.name}: a mount is never smaller than its rider`;
  if (Sky.up(m) !== Sky.up(rider)) return `refused: ${(Sky.up(m) ? m : rider).name} is in the air: it comes down first ("> Move: ${(Sky.up(m) ? m : rider).name} to here, land")`;
  if (!E.touching(boxOf(rider), boxOf(m), S_OF(scene))) return `refused: ${rider.name} is not beside ${m.name}: walk them there first ("> Move: ${rider.name} to ${m.name}")`;
  await seatNPC(rider, m);
  return `ok: ${E.L.npcMounted(rider.name, m.name)}`;
}
// an NPC's token put on a mount's token (the DM's "> Do: mount", Scene Maker's cast {on}): linked as the system links
// an unlinked token (isToken, tokenData), the rider on the mount's corner, a four-legged mount's hit table set
// -> true when the four-legged table was set or stood already
async function seatNPC(rider, m) {
  const scene = rider.parent;
  let quad = false;
  if (E.fourLegged(m.actor?.name ?? m.name)) {
    quad = true;
    if (m.actor?.system?.details?.hitLocationTable?.value !== E.QUADRUPED) {
      try { await m.actor.update({ "system.details.hitLocationTable.value": E.QUADRUPED }); } catch (e) { quad = false; console.warn("Malus mount | the four-legged table", e); }
    }
  }
  await rider.actor.update({ "system.status.mount.id": m.actorLink ? m.actorId : m.actor?.id ?? m.actorId, "system.status.mount.mounted": true,
    "system.status.mount.isToken": !m.actorLink, "system.status.mount.tokenData": { scene: scene.id, token: m.id } });
  await rider.update({ "flags.wfrp4e.mount": m.id }, { malusMount: true });
  await moveTo(scene.tokens.get(rider.id) ?? rider, posOf(m).x, posOf(m).y);
  await carryPair(scene.tokens.get(rider.id) ?? rider, scene.tokens.get(m.id) ?? m, "rider");
  return quad;
}
// Scene Maker's cast {on}: the rider's and the mount's tokens it has just made (ids on one scene). An NPC only.
// -> {line} | {error}
export async function pair(sceneId, riderId, mountId) {
  const scene = G().scenes.get(sceneId), rider = scene?.tokens?.get(riderId), m = scene?.tokens?.get(mountId);
  if (!rider?.actor || !m?.actor) return { error: "no such tokens on that map" };
  if (playsPC(rider.actor) || isPC(rider.actor)) return { error: E.L.ruleZero(rider.name) };
  if (owned(m.actor)) return { error: `${m.name} is a player's animal: only its own player's PC rides it (Rule Zero)` };
  if (!E.mayRide(sizeOf(rider.actor), sizeOf(m.actor))) return { error: `${m.name} is smaller than ${rider.name}: a mount is never smaller than its rider` };
  const quad = await seatNPC(rider, m);
  return { line: E.F.castOn(rider.name, m.name, quad) };
}

// ---------------------------------------------------------------- wiring
export function initMount() {
  const H = globalThis.Hooks;
  if (!H || initMount.done) return globalThis.MalusMount;
  initMount.done = true;
  const d = globalThis.document;
  if (d) { const st = d.createElement("style"); st.textContent = CSS; d.head.appendChild(st); }
  H.on("updateToken", (td, ch, opts, userId) => { onUpdateToken(td, ch, opts, userId); if (["x", "y", "hidden", "elevation", "flags"].some((k) => k in (ch ?? {}))) drawSoon(); });
  H.on("createToken", (td, opts) => {
    drawSoon();
    if (opts?.malusMount || !tableGM() || !playsPC(td.actor)) return;
    if (!animalsOf(td.actor).length) return;
    setTimeout(() => arrive(td).catch((e) => { note("arrive failed", { error: String(e?.message ?? e) }); console.warn("Malus mount | a new map", e); }), ARRIVE_MS);
  });
  H.on("preMoveToken", onPreMove);
  for (const h of ["deleteToken", "updateActor", "canvasReady", "updateCombat", "deleteCombat", "updateJournalEntry", "createActiveEffect", "deleteActiveEffect", "targetToken"]) H.on(h, drawSoon);
  H.on("createActiveEffect", (e) => { const a = e?.parent; if (a?.documentName === "Actor" && e.statuses?.has?.("dead") && owned(a)) onDead(a).catch((x) => console.warn("Malus mount | dead", x)); });
  onPress("mountAsk", onAsk);
  try { tests()?.onResult?.("mountCare", onCareResult); tests()?.onResult?.("mountMishap", onMishapResult); } catch (e) { console.warn("Malus mount | test handlers", e); }
  // mounted fights (Build 2): mount-fight.js works through this file's own hands
  const K = { tableGM, say, whisper, note, linkOf, stateOf, owned, ridden, tokenOn, ridesOn, riderOf, boxOf, posOf, squaresOf, sizeOf, S_OF, wallsOf, boundsOf,
    sayHere: (line, space) => { try { globalThis.DMHelperWatch?.say?.(line, modeOfSpace(space)); } catch (e) { console.warn("Malus mount | digest", e); } },
    bringBeside, unlink, gone, moveTo, carryPair, getOff, spaceOf, playsPC, pathOf, drawSoon, modeOf: (space) => modeOfSpace(space), testing: () => T.test,
    playedBy, readersOf, folderFor, carriesPC, methodOf, setState, stow, placeAt, bin, animalsOf, makeAnimal, sheetIndex };
  let fight = {};
  try { fight = Fight.initMountFight(K) ?? {}; } catch (e) { console.error("Malus mount | mounted fights failed to load", e); }
  let spell = {};
  try { spell = Spell.initMountSpell(K); } catch (e) { console.error("Malus mount | a spell's steeds failed to load", e); }
  Steed.initSteed(K);
  try { Aboard.initAboard(K); } catch (e) { console.error("Malus mount | people aboard failed to load", e); }
  try { Sky.initSky(K); } catch (e) { console.error("Malus mount | skycraft failed to load", e); }
  try { Fall.initFall(K, { off: Fight.off, stepAside: Fight.stepAside, pairOf: Fight.pairNow, flightOf: Sky.flightOf, under: Sky.under }); } catch (e) { console.error("Malus mount | falls from the air failed to load", e); }
  try { Land.initVehicle(K); Own.initOwn(K); Road.initRoad(K); Wreck.initWreck(K); Boat.initBoat(K); Ships.initShips(K); } catch (e) { console.error("Malus mount | vehicles failed to load", e); }
  globalThis.MalusMount = {
    ...fight, ...spell, pair, steed: Steed.line,
    build: E.BUILD, engine: E, linkOf, animalsOf, rowFor, press, paid, sold, careDawn, ridersOf, mountFor, pace, flies, flight, line, arrive,
    state: (id) => stateOf(G().actors.get(id)), carrier: () => !!tableGM(),
    // the PC step (dm-kit/build-test/mounts): a GM login may press for a sandbox copy; what this window did and said
    test: { on: (v = true) => { T.test = !!v; return T.test; }, log: () => T.log.slice(), said: () => T.said.slice(), carried: () => T.carried, sheets: () => sheetIndex() },
  };
  setTimeout(drawSoon, 3000);
  console.log(`Malus DM | mounts ready (${E.BUILD})`);
  return globalThis.MalusMount;
}
