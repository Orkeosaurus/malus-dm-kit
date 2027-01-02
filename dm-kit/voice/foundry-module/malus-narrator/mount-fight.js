// Malus Narrator: mounted fights, in Foundry (mounts and skycraft #111, Build 2; brief project-files/briefs/mounts.md,
// "Mounted fights" and "NPC riders"). The rules are mount-engine.js (pure, tools/test/mount-engine.test.mjs); this file
// is their hands, and works through mount.js's own (the kit K it is handed: the carry, the marked moves, the digest).
//   - the tracker: a ridden mount takes no line of its own (a hand's add is refused, one whose rider gets on comes off);
//     combat.js leaves it out of "> Combat: start" and "add" and names it in the start message.
//   - the mount's attack: a PC's mount that is Trained (War) or not Skittish attacks on its rider's turn by the player's
//     panel button, once a turn, as the mount's own Action (fight.js rolls it like any "> Attack:" line).
//   - thrown riders (Up in Arms, "My Province for a Horse!"): a rider Prone, Unconscious or dead falls; a mount Prone,
//     Unconscious or dead throws its rider; Surprised and Stunned (and a Skittish mount Surprised or Entangled) are the
//     rider's Ride test (a PC's owed in their window, an NPC's rolled). A fall: the link cleared, the fall line for 2
//     yards and 1 more a size step above Average, Prone, and the MOUNT steps aside: the rider's token is not moved. From a
//     flier high in the air it is a fall from there, the rider's token brought down (flight-fall.js, #214).
//   - the bolting mount: a ridden mount that is Broken tests Cool on its rider's turn; still Broken, a PC's player is
//     offered Calm (a Challenging Ride test) and Jump off; still Broken after the choice or at the turn's end, code runs
//     it its Run (in the air its Flight) away from the nearest foe CARRYING ITS RIDER (one of Dustin's two exceptions to "code never moves a
//     PC"; the other is a runaway or crashing vehicle, vehicle-wreck.js).
//   - one Advantage pool: a Trained (War) mount and a rider with an advance in Ride show one number, a loss halves it
//     (fight.js asks poolLoss); a ridden mount without Trained (War) holds none.
//   - Shock Cavalry: a mounted pair whose mount has Trained (Shock Cavalry) and whose move in a fight passed over
//     smaller foes gives each a Challenging Dodge test or 4 + the mount's Strength Bonus.
// Everything here runs in the table GM's window, but the player's own button clicks (press) and the refusal of a hand's
// add to the tracker. Campaign-neutral: no scene, actor or player name here. Proved in the PC step
// (dm-kit/build-test/mounts/test-mounted-fights.mjs).
import * as E from "./mount-engine.js";
import * as Aboard from "./aboard.js";
import { touchesAdvantage } from "./advantage-engine.js";
import { isFight } from "./rounds-engine.js";
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { rideOf } from "./mount-spell.js";   // a spell's steed is ridden by the spell's own words (#176)
import * as Fall from "./flight-fall.js";    // a fall from the air (#214)

export const OPS = new Set(["attack", "calm", "jump"]);
export const TURN = "malusMountTurn";   // on a ridden mount's actor: {key, attacked, calmed} for the turn it is
const MEMO_MS = 1500, OFF_MS = 4000, JUMP_MS = 30000;
const F = E.F;
const G = () => globalThis.game;
const tests = () => globalThis.MalusTests;
const fights = () => globalThis.MalusFight;
let K = null;

// ---------------------------------------------------------------- reading the world
const has = (a, id) => { try { return !!(a?.statuses?.has?.(id) || a?.hasCondition?.(id)); } catch { return false; } };
const condN = (a, id) => { try { const c = a?.hasCondition?.(id); return c ? Number(c.conditionValue ?? 1) || 1 : 0; } catch { return 0; } };
const advOf = (a) => { const v = Math.floor(Number(a?.system?.status?.advantage?.value)); return Number.isFinite(v) && v > 0 ? v : 0; };
const same = (a, b) => !!a && !!b && (a === b || (!!a.uuid && a.uuid === b.uuid));
const down = (a) => has(a, "dead") || has(a, "unconscious");
// a sheet's traits with what stands in their brackets ("Trained (Broken, Mount, War)"), the switched-off ones left out
export function traitsOf(actor) {
  const off = new Set(actor?.system?.excludedTraits ?? []);
  const list = actor?.itemTypes?.trait ?? [...(actor?.items ?? [])].filter((i) => i.type === "trait");
  return [...list].filter((i) => !off.has(i.id) && i.system?.disabled !== true)
    .map((i) => { const spec = String(i.system?.specification?.value ?? "").trim(); return spec && !/\(/.test(i.name) ? `${i.name} (${spec})` : String(i.name); });
}
const rideAdvances = (a) => (a?.itemTypes?.skill ?? [...(a?.items ?? [])].filter((i) => i.type === "skill"))
  .filter((s) => /^ride\b/i.test(String(s.name ?? ""))).reduce((n, s) => Math.max(n, Number(s.system?.advances?.value ?? 0) || 0), 0);
const sceneOf = (c) => c?.scene ?? G()?.scenes?.get?.(c?.sceneId) ?? null;
const fightOn = (scene) => [...(G()?.combats ?? [])].find((c) => c.started && isFight(c) && sceneOf(c)?.id === scene?.id) ?? null;
const turnKey = (c) => `${c.id}:${c.round}:${c.turn}`;
const turnOf = (c) => c?.combatant ?? null;
const isTurnOf = (c, actor) => { const cb = turnOf(c); return !!cb && (same(cb.actor, actor) || cb.actorId === actor?.id); };
function scenesNow() {
  const out = new Map();
  for (const c of G()?.combats ?? []) { const s = sceneOf(c); if (s) out.set(s.id, s); }
  for (const s of [G()?.scenes?.active, globalThis.canvas?.scene]) if (s) out.set(s.id, s);
  return [...out.values()];
}
// the mounted pair an actor is half of, on a fight's map or the players': {rider, mount (tokens), as: "rider" | "mount"}
export function pairOf(actor) {
  if (!actor) return null;
  for (const scene of scenesNow()) {
    for (const td of scene.tokens ?? []) {
      if (!same(td.actor, actor) || K.gone(td)) continue;
      const on = K.ridesOn(td);
      if (on) { const m = scene.tokens.get(on); if (m) return { rider: td, mount: m, as: "rider" }; }
      const r = K.riderOf(td);
      if (r) return { rider: r, mount: td, as: "mount" };
    }
  }
  return null;
}
const midOf = (td) => { const b = K.boxOf(td); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; };
const sideOf = (td) => (K.playsPC(td.actor) ? 1 : Math.sign(Number(td.disposition) || 0));
const others = (scene, ...not) => [...(scene?.tokens ?? [])].filter((t) => t.actor && !not.some((n) => n?.id === t.id) && !K.gone(t));
// what this window did, step by step: mount.js's own log, and the test engine's (the PC step reads the table window's
// through MalusTests.ask("state"); nothing is written to the world)
function dbg(what, more = {}) {
  try { K.note(`fight: ${what}`, more); const t = tests(); if (t && Array.isArray(t.log)) t.log = [...t.log, { at: Date.now(), what: `mount ${what} ${JSON.stringify(more).slice(0, 300)}` }].slice(-60); } catch {}
}
const errOf = (e) => String(e?.message ?? e).slice(0, 120);
const tell = (lines, actor) => { const text = [].concat(lines).filter(Boolean).join(" "); if (text) { K.say(text, K.spaceOf(actor)); dbg("told", { text: text.slice(0, 240) }); } };

// ---------------------------------------------------------------- the tracker: no line for a ridden mount
// combat.js: a token that is a ridden mount -> {mount, rider} (names) | null
export function riddenMount(td) {
  try { const r = td ? K?.riderOf(td) : null; return r ? { mount: td.name, rider: r.name } : null; } catch { return null; }
}
export const startPart = (pairs) => F.startPart(pairs ?? []);
function onPreCreateCombatant(cb) {
  try {
    const scene = G().scenes.get(cb.sceneId) ?? sceneOf(cb.parent), td = scene?.tokens?.get?.(cb.tokenId);
    const p = riddenMount(td);
    if (!p) return undefined;
    K.sayHere(F.noLine(p.mount, p.rider), K.spaceOf(td.actor));   // only the window that adds runs this hook
    return false;
  } catch (e) { console.warn("Malus mount | the tracker", e); return undefined; }
}
// a rider got on a mount that has a line of its own: the line goes
async function offTracker(p) {
  const c = fightOn(p.mount.parent);
  const cb = c ? [...(c.combatants ?? [])].find((x) => x.tokenId === p.mount.id) : null;
  if (!cb) return;
  await c.deleteEmbeddedDocuments("Combatant", [cb.id]);
  tell(F.offTracker(p.mount.name, p.rider.name), p.rider.actor);
}

// ---------------------------------------------------------------- the player's buttons (every window that plays a PC)
const turnFlag = (animal) => animal?.getFlag?.("world", TURN) ?? animal?.flags?.world?.[TURN] ?? {};
export function buttonsFor(pc, animal, scene) {
  try {
    if (!pc || !animal || !scene) return [];
    const c = fightOn(scene);
    if (!c) return [];
    const f = turnFlag(animal), now = f.key === turnKey(c);
    return E.fightButtons({ myTurn: isTurnOf(c, pc), riding: { id: animal.id, name: animal.name, attacks: E.attacksForRider(traitsOf(animal)),
      attacked: now && !!f.attacked, calmed: now && !!f.calmed, broken: condN(animal, "broken"), fall: Fall.warning(K.tokenOn(scene, animal)) } });
  } catch (e) { console.warn("Malus mount | fight buttons", e); return []; }
}
const jumpAsked = new Map();        // PC id -> when this window last said what a jump from up there does
// the player's own click, in their window: what can be told at once; the table's window does the rest (onAsk)
export async function press(pc, animal, op, { scene, ask }) {
  const c = fightOn(scene);
  if (!c || !isTurnOf(c, pc)) return F.notYourTurn(pc.name);
  if (!K.ridden(pc, animal)) return `${E.first(pc.name)} is not riding ${animal.name}.`;
  const f = turnFlag(animal), now = f.key === turnKey(c), broken = condN(animal, "broken");
  if (op === "attack") {
    if (broken) return `${animal.name} is Broken: it will not attack.`;
    if (!E.attacksForRider(traitsOf(animal))) return F.untrained(animal.name);
    if (now && f.attacked) return F.attackedAlready(animal.name);
    const own = new Set([K.tokenOn(scene, pc)?.id, K.tokenOn(scene, animal)?.id]);
    const target = [...(G().user?.targets ?? [])].map((t) => t.document ?? t).find((t) => t?.parent?.id === scene.id && !own.has(t.id));
    if (!target) return F.noTarget;
    ask({ op: "attack", pc: pc.id, animal: animal.id, scene: scene.id, target: target.id });
    return `${animal.name} attacks ${target.name}: its own Action this turn.`;
  }
  if (!broken) return `${animal.name} is not Broken.`;
  if (op === "calm") {
    if (now && f.calmed) return `${E.first(pc.name)} has tried to calm ${animal.name} this turn.`;
    ask({ op: "calm", pc: pc.id, animal: animal.id, scene: scene.id });
    return `Roll the Ride Test that opens (or its gold button): a pass takes Broken off ${animal.name}.`;
  }
  // high up, the first press says what the fall does; the second is the jump (#214)
  const fall = Fall.warning(K.tokenOn(scene, animal)), asked = jumpAsked.get(pc.id) ?? 0;
  jumpAsked.delete(pc.id);
  if (fall && Date.now() - asked > JUMP_MS) { jumpAsked.set(pc.id, Date.now()); return F.jumpSure(animal.name, fall); }
  ask({ op: "jump", pc: pc.id, animal: animal.id, scene: scene.id });
  return `${E.first(pc.name)} jumps from the saddle.`;
}
async function markTurn(animal, c, patch) {
  const f = turnFlag(animal), key = turnKey(c);
  await animal.update({ [`flags.world.${TURN}`]: { ...(f.key === key ? f : {}), key, ...patch } });
}
// the table's window: mount.js has checked that this user plays the PC and owns the animal
export async function onAsk(m, { pc, animal }) {
  if (!K.tableGM()) return;
  const scene = G().scenes.get(m.scene), c = fightOn(scene);
  const rider = scene ? K.tokenOn(scene, pc, { live: true }) : null, mount = rider ? scene.tokens.get(K.ridesOn(rider)) : null;
  if (!c || !isTurnOf(c, pc) || !mount || !same(mount.actor, animal)) return;
  const f = turnFlag(animal), now = f.key === turnKey(c), broken = condN(animal, "broken");
  if (m.op === "attack") {
    const target = scene.tokens.get(m.target);
    if (broken || !target?.actor || target.id === rider.id || target.id === mount.id || !E.attacksForRider(traitsOf(animal)) || (now && f.attacked)) return;
    await markTurn(animal, c, { attacked: true });
    tell(F.attacked(pc.name, mount.name, target.name), pc);
    try {
      if (!fights()?.attack) throw new Error("fights by code is not loaded");
      await fights().attack(`> Attack: ${mount.name} on ${target.name}`, K.modeOf(K.spaceOf(pc)));
    } catch (e) { tell(`${mount.name}'s attack could not be rolled by code (${String(e?.message ?? e).slice(0, 100)}): roll it with "> Attack: ${mount.name} on ${target.name}".`, pc); }
    return;
  }
  if (!broken) return;
  const p = { rider, mount, as: "rider" };
  if (m.op === "calm") {
    if (now && f.calmed) return;
    await markTurn(animal, c, { calmed: true });
    const r = await tests()?.giveTest?.(pc, { ...rideOf({ token: mount }, pc), difficulty: "challenging", why: `calm ${mount.name} (Broken)`, asker: "mountCalm", data: { rider: rider.id, mount: mount.id, scene: scene.id } });
    if (r?.state === "owed") return tell(F.calmOwed(pc.name, mount.name), pc);
    if (r?.state === "rolled") return tell(await calmResult(p, r.result), pc);
    return tell(`${E.first(pc.name)}'s Ride Test to calm ${mount.name} could not be given (${r?.state === "away" ? "their player is away" : r?.why ?? "the test engine is not loaded"}): ${mount.name} bolts at the turn's end.`, pc);
  }
  if (m.op === "jump") {
    pending.delete(rider.id);
    const fell = await thrown(p, "jumped off", { aside: false, notice: false });
    const ran = await bolt(null, scene.tokens.get(mount.id) ?? mount, rider);
    tell([F.jumped(pc.name, mount.name), fell, ran], pc);
  }
}

// ---------------------------------------------------------------- thrown riders
const falling = new Set();          // rider token ids whose fall is being worked out: one fall, however many causes
const justOff = [];                 // riders the system (or a hand) took off a mount a moment ago: {rider, mount (actors), at}
export async function off(rider, mount) {
  const a = rider.actor;
  if (K.playsPC(a)) return K.getOff(a, mount.actor);
  await a.update({ "system.status.mount.mounted": false }, { malusMount: true });
  if (rider.flags?.wfrp4e?.mount) await rider.update({ "flags.wfrp4e.-=mount": null }, { malusMount: true });
  return null;
}
// the mount of a rider who is out of the saddle, one square off: they no longer share it -> did it find room
export async function stepAside(rider, mount) {
  const scene = mount.parent;
  try {
    const mb = K.boxOf(mount);
    const spot = E.freeBeside({ box: K.boxOf(rider), size: { w: mb.w, h: mb.h }, S: K.S_OF(scene), bounds: K.boundsOf(scene),
      taken: others(scene, mount).map(K.boxOf), walls: K.wallsOf(scene), rings: 3 });
    if (spot) await K.moveTo(scene.tokens.get(mount.id) ?? mount, spot.x, spot.y);
    dbg("thrown: aside", { spot: spot ? [spot.x, spot.y] : null, from: [mb.x, mb.y] });
    return !!spot;
  } catch (e) { dbg("thrown: aside failed", { error: errOf(e) }); console.warn("Malus mount | stepping aside", e); return false; }
}
// p: the pair; why: the cause in words. The rider's token is never moved: the mount steps aside. High in the air it is a
// fall from there, and the mount stays up (#214, flight-fall.js; stays: false, a spell's steed that goes with its rider).
// -> the DM's line
async function thrown(p, why, { dragged = false, aside: step = true, notice = true, stays = true } = {}) {
  const { rider, mount } = p, scene = rider.parent, ra = rider.actor, ma = mount.actor;
  if (falling.has(rider.id)) return null;
  falling.add(rider.id);
  try {
    if (Fall.highUp(mount)) {
      pending.delete(rider.id);
      const said = await Fall.thrownHigh(p, why, { dragged, stays });
      K.drawSoon();
      return said;
    }
    const pc = K.playsPC(ra), yards = E.fallYards(K.sizeOf(ma));
    dbg("thrown", { rider: rider.name, mount: mount.name, why, pc, yards });
    await off(rider, mount);
    pending.delete(rider.id);
    dbg("thrown: off", { mounted: !!K.linkOf(ra).mounted, flag: rider.flags?.wfrp4e?.mount ?? null });
    if (Fall.flier(mount)) await Aboard.put(rider, { elevation: 0 });      // a yard or two up: they come down with the fall, as from a saddle (#214)
    const aside = step && !down(ma) && await stepAside(rider, mount);   // a mount that lies there shares the square as a body does
    let fell = false;
    try { if (fights()?.damage) { await fights().damage(`> Damage: ${rider.name}, fall of ${yards} yards`, K.modeOf(K.spaceOf(ra))); fell = true; } }
    catch (e) { dbg("thrown: the fall failed", { error: errOf(e) }); console.warn("Malus mount | the fall", e); }
    try { if (!has(ra, "prone") && !has(ra, "dead")) await ra.addCondition("prone"); } catch (e) { dbg("thrown: Prone failed", { error: errOf(e) }); console.warn("Malus mount | Prone", e); }
    dbg("thrown: done", { fell, aside, prone: has(ra, "prone"), mounted: !!K.linkOf(ra).mounted });
    let noticed = null;
    if (notice && !down(ma)) {
      const r = await tests()?.rollNPC?.(ma, { skill: "Perception", difficulty: "average", why: `does it notice ${rider.name} fell? (Up in Arms)` });
      if (r?.state === "rolled") noticed = !!r.result.ok;
    }
    K.note("thrown", { rider: rider.name, mount: mount.name, why, yards, aside });
    K.drawSoon();
    return F.thrown({ rider: rider.name, mount: mount.name, why, yards, fell, aside, noticed, dragged, pc });
  } finally { setTimeout(() => falling.delete(rider.id), 3000); }
}
async function seatTest(p, c) {
  const { rider, mount } = p, ra = rider.actor;
  const r = await tests()?.giveTest?.(ra, { ...rideOf({ token: mount }, ra), difficulty: c.difficulty, why: `${c.why}: stay on ${mount.name}`, asker: "mountSeat",
    data: { rider: rider.id, mount: mount.id, scene: rider.parent.id, why: c.why } });
  if (r?.state === "owed") return F.seatOwed(rider.name, mount.name, c);
  if (r?.state === "rolled") { const s = E.seatResult(r.result); return s.fall ? thrown(p, `${c.why}, the Ride Test failed`, s) : F.seatKept(rider.name, mount.name); }
  if (r?.state === "away") return F.seatAway(rider.name, mount.name, c);
  return F.seatNoRoll(rider.name, mount.name, c, r?.why ?? "the test engine is not loaded");
}
function pairFromData(d) {
  const scene = G().scenes.get(d?.scene), rider = scene?.tokens?.get?.(d?.rider), mount = scene?.tokens?.get?.(d?.mount);
  return rider && mount && K.ridesOn(rider) === mount.id ? { rider, mount, as: "rider" } : null;
}
async function onSeatRolled({ entry, result }) {
  const p = pairFromData(entry?.data);
  dbg("seat rolled", { data: entry?.data ?? null, pair: !!p, roll: result?.roll, ok: result?.ok });
  if (!p) return "They are no longer in the saddle: nothing more.";
  const s = E.seatResult(result);
  return s.fall ? (await thrown(p, `${entry.data.why}, the Ride Test failed`, s)) ?? "" : F.seatKept(p.rider.name, p.mount.name);
}
// a rider the system took off as its mount went down (its own 0-Wounds unmount comes before the Condition's hook)
function recentPair(actor) {
  const now = Date.now();
  while (justOff.length && now - justOff[0].at > OFF_MS) justOff.shift();
  const hit = justOff.find((j) => same(j.mount, actor));
  if (!hit) return null;
  for (const scene of scenesNow()) {
    const mount = [...scene.tokens].find((t) => same(t.actor, actor)), rider = [...scene.tokens].find((t) => same(t.actor, hit.rider));
    if (mount && rider) return { rider, mount, as: "mount" };
  }
  return null;
}
// the pair it is half of, or was until the system took its rider off a moment ago
export const pairNow = (actor) => pairOf(actor) ?? recentPair(actor);
function onPreUpdateActor(actor, change, options) {
  try {
    if (!K.tableGM() || options?.malusMount) return;
    if (change?.system?.status?.mount?.mounted !== false && change?.["system.status.mount.mounted"] !== false) return;
    const p = pairOf(actor);
    if (p?.as === "rider") justOff.push({ rider: actor, mount: p.mount.actor, at: Date.now() });
  } catch (e) { console.warn("Malus mount | a rider taken off", e); }
}
async function onEffect(e) {
  const a = e?.parent;
  if (a?.documentName !== "Actor" || !K.tableGM()) return;
  const sts = [...(e.statuses ?? [])].filter((s) => E.SEAT_STATUSES.includes(s));
  if (!sts.length) return;
  const p = pairNow(a);
  if (!p || falling.has(p.rider.id)) return;
  // its mount down in the air: the pair falls together, as far as the DM says (flight-fall.js)
  if (p.as === "mount" && Fall.flier(p.mount) && sts.some((s) => Fall.DOWN_STATUSES.includes(s))) return;
  const shy = E.skittish(traitsOf(p.mount.actor));
  const cases = sts.map((st) => E.seatCase({ who: p.as, status: st, skittish: shy })).filter(Boolean);
  const c = cases.find((x) => x.kind === "fall") ?? cases[0];
  if (!c) return;
  tell(c.kind === "fall" ? await thrown(p, c.why) : await seatTest(p, c), p.rider.actor);
}

// ---------------------------------------------------------------- the bolting mount
const pending = new Map();          // rider token id -> {mount, scene, combat, key}: a PC's Broken mount waiting on its player
// its Run away from the nearest foe; rider: the token it carries (null: riderless); fled: whose foes it flees when riderless.
// In the air its Flight, straight, at the height it has, past walls outdoors (#214)
async function bolt(rider, mount, fled = null) {
  const scene = mount.parent, ma = mount.actor, S = K.S_OF(scene);
  const perSquare = Number(scene?.grid?.distance) || 2;
  const move = Number(ma?.system?.details?.move?.value) || 4, up = Fall.winged(mount) ? Aboard.elev(mount) : 0, wings = up > 0 ? Fall.airYards(mount) : 0;
  if (up > 0 && !(wings > 0)) return F.noBolt(mount.name, rider?.name ?? null, "that it cannot fly now");
  const run = wings || Number(ma?.system?.details?.move?.run) || move * 4;
  const side = sideOf(rider ?? fled ?? mount);
  const foes = others(scene, mount, rider).filter((t) => !t.hidden && !down(t.actor) && sideOf(t) !== 0 && sideOf(t) === -side);
  const spot = E.boltSpot({ box: K.boxOf(mount), foes: foes.map(midOf), S, squares: Math.floor(run / perSquare), bounds: K.boundsOf(scene),
    taken: others(scene, mount, rider).filter((t) => !wings || Aboard.elev(t) > 0).map(K.boxOf), walls: wings && globalThis.MalusSky?.over?.(mount) ? [] : K.wallsOf(scene) });
  dbg("bolt", { mount: mount.name, rider: rider?.name ?? null, run, side, foes: foes.map((t) => t.name), spot: spot ? [spot.x, spot.y, spot.squares] : null, from: [mount.x, mount.y] });
  if (!spot) return F.noBolt(mount.name, rider?.name ?? null, foes.length ? "no clear ground to run to" : "no foe on the map to run from");
  await K.moveTo(scene.tokens.get(mount.id) ?? mount, spot.x, spot.y);
  const pc = !!rider && K.playsPC(rider.actor);
  // the one move of a PC that code makes (Dustin, round 1 answer 4): the rider goes with the mount, marked as the carry's
  if (rider) await K.carryPair(scene.tokens.get(rider.id) ?? rider, scene.tokens.get(mount.id) ?? mount, "mount", { mayMoveRider: true });
  dbg("bolt: moved", { mount: [scene.tokens.get(mount.id)?.x, scene.tokens.get(mount.id)?.y], rider: rider ? [scene.tokens.get(rider.id)?.x, scene.tokens.get(rider.id)?.y] : null });
  K.note("bolted", { mount: mount.name, rider: rider?.name ?? null, to: { x: spot.x, y: spot.y }, squares: spot.squares, pc });
  return F.bolted({ mount: mount.name, rider: rider?.name ?? null, yards: Math.round(spot.squares * perSquare), foe: foes[spot.from].name, pc, up: wings ? up : 0 });
}
async function ease(actor, n, result) {
  const left = E.brokenLeft(n, result);
  if (left < n) { try { await actor.removeCondition("broken", n - left); } catch (e) { console.warn("Malus mount | Broken", e); return n; } }
  return left;
}
async function calmResult(p, result) {
  const { rider, mount } = p, n = condN(mount.actor, "broken");
  const left = await ease(mount.actor, n, result);
  pending.delete(rider.id);
  K.drawSoon();
  if (left <= 0) return F.calmed(rider.name, mount.name);
  return `${result?.ok ? F.calmPart(rider.name, mount.name, left) : F.calmFailed(rider.name, mount.name)} ${await bolt(rider, mount)}`;
}
async function onCalmRolled({ entry, result }) {
  const p = pairFromData(entry?.data);
  dbg("calm rolled", { data: entry?.data ?? null, pair: !!p, roll: result?.roll, ok: result?.ok, broken: p ? condN(p.mount.actor, "broken") : null });
  if (!p) return "They are no longer in the saddle: nothing more.";
  if (!condN(p.mount.actor, "broken")) { pending.delete(p.rider.id); return `${p.mount.name} is Broken no more.`; }
  return calmResult(p, result);
}
// a rider's turn starts on a Broken mount: its own Cool first, then the rider's part
async function brokenTurn(c, rider, mount) {
  const ra = rider.actor, ma = mount.actor, lines = [];
  let n = condN(ma, "broken");
  const cool = await tests()?.rollNPC?.(ma, { skill: "Cool", difficulty: "challenging", why: "to rally from Broken on its rider's turn (Up in Arms)" });
  if (cool?.state === "rolled") {
    const left = await ease(ma, n, cool.result);
    lines.push(cool.result.ok ? F.rallied(mount.name, left) : F.rallyFailed(mount.name, n));
    n = left;
  }
  if (n <= 0) return tell(lines, ra);
  if (K.playsPC(ra)) {
    pending.set(rider.id, { mount: mount.id, scene: rider.parent.id, combat: c.id, key: turnKey(c) });
    await K.whisper(ra, F.boltPlayer(mount.name, Fall.warning(mount)));
    K.drawSoon();
    return tell([...lines, F.bolting(ra.name, mount.name, n)], ra);
  }
  const ride = await tests()?.rollNPC?.(ra, { ...rideOf({ token: mount }, ra), difficulty: "challenging", why: `to calm ${mount.name} (Broken)` });
  if (ride?.state === "rolled") {
    const left = await ease(ma, n, ride.result);
    lines.push(left <= 0 ? F.calmed(rider.name, mount.name) : ride.result.ok ? F.calmPart(rider.name, mount.name, left) : F.calmFailed(rider.name, mount.name));
    n = left;
  }
  if (n > 0) lines.push(await bolt(rider, mount));
  return tell(lines, ra);
}
let turning = Promise.resolve();
function onUpdateCombat(c, changed) {
  if (!K.tableGM() || !isFight(c) || !c.started || !("turn" in (changed ?? {}) || "round" in (changed ?? {}))) return;
  turning = turning.then(() => turnChanged(c)).catch((e) => console.warn("Malus mount | a turn", e));
}
async function turnChanged(c) {
  const scene = sceneOf(c), key = turnKey(c);
  if (!scene) return;
  // a PC's turn ended with its mount still Broken and no choice made: it bolts with them
  for (const [id, w] of [...pending]) {
    if (w.combat !== c.id || w.key === key) continue;
    pending.delete(id);
    const rider = scene.tokens.get(id), mount = scene.tokens.get(w.mount);
    if (rider && mount && K.ridesOn(rider) === mount.id && condN(mount.actor, "broken")) tell(await bolt(rider, mount), rider.actor);
  }
  const cb = turnOf(c), rider = cb ? scene.tokens.get(cb.tokenId) : null;
  const mount = rider ? scene.tokens.get(K.ridesOn(rider)) : null;
  if (mount && condN(mount.actor, "broken") && !down(mount.actor)) await brokenTurn(c, rider, mount);
}
function onDeleteCombat(c) { for (const [id, w] of [...pending]) if (w.combat === c?.id) pending.delete(id); }

// ---------------------------------------------------------------- one Advantage pool
const lossMemo = new Map();         // rider token id -> {at, to}: one misfortune halves the pool once, by whichever road
const poolFacts = (p) => { const tr = traitsOf(p.mount.actor), war = E.warTrained(tr); return { war, shared: E.pooled({ war, rideAdvances: rideAdvances(p.rider.actor) }) }; };
// fight.js, where a fighter loses all Advantage: what it holds afterwards (null: not in a pool, so none)
export function poolLoss(actor) {
  try {
    const p = pairOf(actor);
    if (!p || !poolFacts(p).shared) return null;
    const n = advOf(actor), memo = lossMemo.get(p.rider.id);
    if (memo && Date.now() - memo.at < MEMO_MS) return Math.min(n, memo.to);
    const to = E.poolAfterLoss(n);
    lossMemo.set(p.rider.id, { at: Date.now(), to });
    if (n > 0 && K.tableGM()) tell(F.poolHalved(p.rider.name, p.mount.name, to), p.rider.actor);
    return to;
  } catch (e) { console.warn("Malus mount | the pool", e); return null; }
}
async function onAdvantage(actor) {
  const p = pairOf(actor);
  if (!p) return;
  const { war, shared } = poolFacts(p), v = advOf(actor), other = p.as === "rider" ? p.mount.actor : p.rider.actor;
  if (shared) {
    const w = E.poolMirror({ shared, value: v, other: advOf(other) });
    if (w !== null && typeof other.setAdvantage === "function") await other.setAdvantage(w);
    return;
  }
  if (p.as === "mount" && E.mountKeeps({ war, shared, value: v }) !== v && typeof actor.setAdvantage === "function") await actor.setAdvantage(0);
}
async function onActorUpdate(actor, change) {
  if (!K.tableGM()) return;
  try {
    if (touchesAdvantage(change)) await onAdvantage(actor);
    // a rider got on in a fight: the mount's own line comes off the tracker, and the pool starts as the rider's
    if (change?.system?.status?.mount?.mounted === true) {
      const p = pairOf(actor);
      if (p?.as === "rider") { await offTracker(p); await onAdvantage(actor); }
    }
  } catch (e) { console.warn("Malus mount | an actor's change", e); }
}

// ---------------------------------------------------------------- Shock Cavalry
async function shockHit(td, dmg, mode) {
  try { if (fights()?.damage) { await fights().damage(`> Damage: ${td.name}, ${dmg}, ridden through`, mode); return F.shockHit(td.name, dmg, true); } } catch (e) { console.warn("Malus mount | ridden through", e); }
  return F.shockHit(td.name, dmg, false);
}
async function onMoved(td, change, opts) {
  if (opts?.malusMount || !("x" in (change ?? {}) || "y" in (change ?? {})) || !K.tableGM()) return;
  const scene = td.parent;
  if (!scene || !fightOn(scene)) return;
  const on = K.ridesOn(td), rider = on ? td : K.riderOf(td), mount = on ? scene.tokens.get(on) : rider ? td : null;
  if (!rider || !mount || !E.shockCavalry(traitsOf(mount.actor))) return;
  if (Aboard.elev(mount) > 0) return;      // it flew over them (a Charge by air lands after its way, #214)
  const S = K.S_OF(scene), k = td.id === rider.id && K.sizeOf(rider.actor) === K.sizeOf(mount.actor) ? S / 4 : 0;
  // the way it went: Foundry v14 keeps the move on the token (origin, the waypoints passed and still to come)
  const mv = td.movement ?? {};
  const way = [mv.origin, ...(mv.passed?.waypoints ?? []), ...(mv.pending?.waypoints ?? []), mv.destination].filter((p) => Number.isFinite(Number(p?.x)) && Number.isFinite(Number(p?.y))).map((p) => ({ x: Number(p.x), y: Number(p.y) })).slice(0, 40);
  const path = [...(way.length ? way : K.pathOf(td)), K.posOf(td)].map((p) => ({ x: p.x + k, y: p.y + k }));
  const mb = K.boxOf(mount), side = sideOf(rider);
  const foes = others(scene, rider, mount).filter((t) => !t.hidden && !down(t.actor) && side !== 0 && sideOf(t) === -side);
  const ids = E.riddenThrough({ path, size: { w: mb.w, h: mb.h }, S, mountStep: E.sizeStep(K.sizeOf(mount.actor)),
    others: foes.map((t) => ({ id: t.id, box: K.boxOf(t), step: E.sizeStep(K.sizeOf(t.actor)) })) });
  if (!ids.length) return;
  const hit = ids.map((id) => scene.tokens.get(id)), dmg = E.shockDamage(mount.actor?.system?.characteristics?.s?.bonus), mode = K.modeOf(K.spaceOf(rider.actor));
  const lines = [F.shock(rider.name, mount.name, hit.map((t) => t.name), dmg)];
  for (const t of hit) {
    const r = await tests()?.giveTest?.(t.actor, { skill: "Dodge", difficulty: "challenging", why: `ridden through by ${mount.name}`, asker: "mountShock", data: { token: t.id, scene: scene.id, dmg, mode } });
    if (r?.state === "owed") lines.push(F.shockOwed(t.name));
    else if (r?.state === "rolled") lines.push(r.result.ok ? F.shockDodged(t.name) : await shockHit(t, dmg, mode));
    else lines.push(`${t.name}'s Dodge Test could not be given (${r?.state === "away" ? "their player is away" : r?.why ?? "the test engine is not loaded"}): rule it yourself.`);
  }
  K.note("ridden through", { rider: rider.name, mount: mount.name, hit: hit.map((t) => t.name), dmg });
  tell(lines, rider.actor);
}
async function onShockRolled({ entry, result }) {
  const td = G().scenes.get(entry?.data?.scene)?.tokens?.get?.(entry?.data?.token);
  if (!td) return "That token is gone: nothing more.";
  return result?.ok ? F.shockDodged(td.name) : shockHit(td, Number(entry.data.dmg) || 4, entry.data.mode ?? "campaign");
}

// ---------------------------------------------------------------- wiring (mount.js initMount hands the kit over)
export function initMountFight(kit) {
  K = kit;
  const H = globalThis.Hooks;
  if (!H || initMountFight.done) return initMountFight.api ?? {};
  initMountFight.done = true;
  H.on("preCreateCombatant", onPreCreateCombatant);
  H.on("createActiveEffect", (e) => { onEffect(e).catch((x) => console.warn("Malus mount | a Condition", x)); });
  H.on("preUpdateActor", onPreUpdateActor);
  H.on("updateActor", (a, ch) => { onActorUpdate(a, ch); });
  H.on("updateActorDelta", (d, ch) => { const a = d?.syntheticActor ?? d?.parent?.actor; if (a) onActorUpdate(a, ch); });
  H.on("updateToken", (td, ch, opts) => { onMoved(td, ch, opts).catch((x) => console.warn("Malus mount | ridden through", x)); });
  H.on("updateCombat", onUpdateCombat);
  H.on("deleteCombat", onDeleteCombat);
  try { tests()?.onResult?.("mountSeat", onSeatRolled); tests()?.onResult?.("mountCalm", onCalmRolled); tests()?.onResult?.("mountShock", onShockRolled); }
  catch (e) { console.warn("Malus mount | fight test handlers", e); }
  initMountFight.api = { riddenMount, startPart, poolLoss, pairOf, traitsOf, buttonsFor,
    fight: { pending: () => [...pending].map(([rider, w]) => ({ rider, ...w })), bolt, thrown, turn: (c) => turnChanged(c) } };
  return initMountFight.api;
}
