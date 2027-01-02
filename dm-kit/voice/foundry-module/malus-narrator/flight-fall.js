// Malus Narrator: a flier that comes down hard, in Foundry (issue #214 Build 1; brief project-files/briefs/flying-and-hops.md,
// "Falling"). The rules are sky-engine.js's (grounded, drop, fallDamage); this file is their hands, in the table GM's window:
//   - a flier off the ground that can no longer fly (Core p. 339): dead, Unconscious, Prone or its Flight gone, told at once;
//     no Move this Turn (Entangled, Surprised, an Oops!), told as its Turn starts (a mount's is its rider's). Code drops
//     nothing by itself: the line says who, how high and why, and asks the DM how far.
//   - "> Do: falls <token>, <N> yards | all the way" (do.js) brings it down, its rider with it; refused for one that can fly
//     (Rule Zero: no line of the DM's grounds a PC's sound mount). Only the ground hurts: the flier's fall is rolled for
//     all the yards it fell since it could fly no more, and so is an NPC rider's; a PC's is held for their player (the
//     fall, or a Fate point), as an overboard PC's is (#148).
//   - a rider thrown FALL_FROM yards up or more (mount-fight.js thrown) falls from there; the mount stays up, riderless.
//   - a Flight that ends with the Round (a spell's) is told to its player and the DM a Round before.
// A flier that stays over its square is circling: that is flying, and nothing here calls it anything else.
// What the token keeps while it is in trouble up there: flag world.malusFall {why, lost: its Flight is gone, fell: yards fallen
// so far, rider: the token that was on it}, since the system takes a rider off a mount at 0 Wounds before anybody has fallen.
// Campaign-neutral: no scene, actor or player name here. On a mock: tools/test/flight-fall.test.mjs; proved in the PC step
// (dm-kit/build-test/flying/test-flying.mjs).
import * as E from "./sky-engine.js";
import * as Aboard from "./aboard.js";
import { allowanceFor } from "./npc.js";
import { isFight } from "./rounds-engine.js";
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)

export const FLAG = "malusFall";
const SETTLE_MS = 300;              // a trait taken off by a spell's end: the sheet has settled after this
const G = () => globalThis.game;
const fights = () => globalThis.MalusFight;
const { elev, put, aboardOf } = Aboard;
export const DOWN_STATUSES = E.DOWN_STATUSES;
let K = null, H = {};               // mount.js's kit; the hands handed over: {off, stepAside, pairOf, flightOf, under}

const has = (a, id) => { try { return !!(a?.statuses?.has?.(id) || a?.hasCondition?.(id)); } catch { return false; } };
const up = (td) => E.upOf(elev(td));
const flagOf = (td) => td?.flags?.world?.[FLAG] ?? null;
const live = (td) => td?.parent?.tokens?.get?.(td.id) ?? td;
const joined = (...xs) => xs.filter(Boolean).join(" ");
const dbg = (what, more) => { try { K.note(`fall: ${what}`, more); const t = globalThis.MalusTests; if (t && Array.isArray(t.log)) t.log = [...t.log, { at: Date.now(), what: `fall ${what} ${JSON.stringify(more).slice(0, 300)}` }].slice(-60); } catch {} };
const tell = (line, actor) => { if (!line) return; K.say(line, K.spaceOf(actor)); dbg("told", { text: line.slice(0, 240) }); };
// (a height that is the ground's own, a horse on a roof, is no flight)
export const highUp = (td) => E.high(elev(td)) && flier(td);
// what a fall from where it is does, for its player, or "" (low: a saddle's own fall)
export const warning = (td) => (td && highUp(td) ? E.fallWarning(Math.round(elev(td))) : "");
export const winged = (td) => !!H.flightOf?.(td?.actor);
// the yards its Flight takes it this Turn
export const airYards = (td) => { try { return Number(allowanceFor(td).fly) || 0; } catch { return 0; } };

// ---------------------------------------------------------------- who is up there
// a token that flies, or flew until its Flight went: no vehicle, nobody aboard one, no rider (the mount is the flier)
export const flier = (td) => !!td?.actor && !K.gone(td) && up(td) && !Aboard.kindOf(td) && !aboardOf(td) && !K.ridesOn(td) && (H.flightOf(td.actor) || !!flagOf(td)?.lost);
// its tokens in play: on the players' map and where a fight of its is on. Its tokens on maps put away (the Build bin's too)
// stay as they were left and are no news
function tokensOf(actor) {
  if (actor?.isToken && actor.token) return [actor.token];
  const now = G()?.scenes?.active?.id;
  return [...(G()?.scenes ?? [])].flatMap((s) => {
    const c = fightOf(s), fights = new Set([...(c?.combatants ?? [])].map((x) => x.tokenId));
    return [...(s.tokens ?? [])].filter((t) => t.actorId === actor?.id && t.actorLink && (s.id === now || fights.has(t.id)));
  });
}
// the one on its back: its rider, or whoever the system took off it as it went down and who is up there still
function riderWith(t) {
  const r = K.riderOf(t);
  if (r) return r;
  const was = t.parent?.tokens?.get?.(flagOf(t)?.rider);
  return was && up(was) && !K.ridesOn(was) && !aboardOf(was) ? was : null;
}
// why it cannot fly now (or take to the air), in words | null. turn: the fighter whose Turn it is (a mount's rider: an Oops! is theirs)
export function unable(t, turn = t) {
  const a = allowanceFor(turn, t.actor);
  return E.grounded({ down: E.DOWN_STATUSES.filter((s) => has(t.actor, s)), flight: H.flightOf(t.actor), fly: ["none", "stand"].includes(a.move) ? 0 : 1, note: a.notes?.[0] });
}

// ---------------------------------------------------------------- telling the DM
const toldOf = new Map();           // the flier's token id -> what was told of it, and on which Turn
const turnKey = (c) => (c ? `${c.id}:${c.round}:${c.turn}` : "no fight");
const fightOf = (scene) => [...(G()?.combats ?? [])].find((c) => c.started && isFight(c) && (c.scene?.id ?? c.sceneId) === scene?.id) ?? null;
async function trouble(t, why, { rider = riderWith(t), lost = false } = {}) {
  const key = `${why}|${turnKey(fightOf(t.parent))}`;
  if (toldOf.get(t.id) === key) return;
  toldOf.set(t.id, key);
  const was = flagOf(t) ?? {};
  await t.setFlag("world", FLAG, { why, lost: lost || !!was.lost, fell: Number(was.fell) || 0, rider: rider?.id ?? null });
  tell(E.S.grounded({ who: t.name, yards: elev(t), why, rider: rider?.name ?? null }), rider?.actor ?? t.actor);
}
// it is down: nothing is owed
async function clear(td) {
  const t = live(td);
  toldOf.delete(t.id);
  if (flagOf(t)) await t.unsetFlag("world", FLAG);
}
async function onEffect(e) {
  const a = e?.parent;
  if (a?.documentName !== "Actor" || !K?.tableGM() || ![...(e.statuses ?? [])].some((s) => E.DOWN_STATUSES.includes(s))) return;
  const p = H.pairOf(a);              // read at once: the system may have taken the rider off already
  for (const t of tokensOf(a)) if (flier(t) && !falling.has(t.id)) await trouble(t, unable(t) ?? "it is down", p?.mount?.id === t.id ? { rider: p.rider } : {});
}
function onFlightGone(item) {
  const a = item?.parent;
  if (!K?.tableGM() || item?.type !== "trait" || !E.hasFlight([item.name]) || a?.documentName !== "Actor") return;
  setTimeout(() => {
    if (H.flightOf(a)) return;        // it has another: its own, under a spell's
    Promise.all(tokensOf(a).filter((t) => up(t) && !K.gone(t) && !Aboard.kindOf(t) && !aboardOf(t) && !K.ridesOn(t)).map((t) => trouble(t, unable(t), { lost: true })))
      .catch((e) => console.warn("Malus flight | a Flight that ended", e));
  }, SETTLE_MS);
}

// ---------------------------------------------------------------- a Turn starts
// the Rounds a spell's Flight has left -> a number | null (none counts it, or the fight does not)
function flightLeft(actor) {
  try {
    const t = [...(actor?.items ?? [])].find((i) => i.type === "trait" && E.hasFlight([i.name]) && i.flags?.wfrp4e?.fromEffect);
    const e = t ? actor.effects?.get?.(t.flags.wfrp4e.fromEffect) ?? null : null;
    return e ? E.roundsLeft(e.duration, e._source?.duration, { roundTime: globalThis.CONFIG?.time?.roundTime }) : null;
  } catch { return null; }
}
const warned = new Set();           // the fights' Rounds an end was told in, by token
async function turnStarts(c) {
  const scene = c.scene ?? G().scenes.get(c.sceneId), id = c.combatant?.tokenId ?? c.combatant?.token?.id, td = scene?.tokens?.get?.(id);
  if (!td?.actor) return;
  const t = K.ridesOn(td) ? scene.tokens.get(K.ridesOn(td)) : td;
  if (!t || !flier(t)) return;
  const why = unable(t, td);
  if (why) { await trouble(t, why); return; }
  if (flagOf(t)) await clear(t);      // it flies again: what it fell is behind it
  await ending(t, td);
}
// a spell's Flight in its last Round, told once a Round to the DM and the player. t: the flier; td: whose Turn it flies on
export async function ending(t, td = t) {
  const c = fightOf(t.parent), key = `${c?.id ?? "no fight"}:${t.id}:${c?.round ?? 0}`;
  if (flightLeft(t.actor) !== 1 || warned.has(key)) return;
  warned.add(key);
  const line = E.S.endsSoon(t.name, elev(live(t)));
  tell(line, td.actor);
  if (K.playsPC(td.actor)) await K.whisper(td.actor, line, "In the air");
}
let turning = Promise.resolve();
function onUpdateCombat(c, changed) {
  if (!K?.tableGM() || !isFight(c) || !c.started || !("turn" in (changed ?? {}) || "round" in (changed ?? {}))) return;
  turning = turning.then(() => turnStarts(c)).catch((e) => console.warn("Malus flight | a Turn", e));
}

// ---------------------------------------------------------------- the ground
const falling = new Set();          // tokens coming down now: what the ground does to them is no new trouble
export const isFalling = (td) => falling.has(td?.id);
// what the ground does to one who fell so many yards -> the DM's words. A PC's waits for their player; a body feels nothing
async function strikes(td, yards) {
  const a = td.actor;
  if (K.playsPC(a)) {
    const who = E.first(td.name);
    if (has(a, "dead")) return E.S.deadPC(who, yards);
    await K.whisper(a, E.S.fallPlayer(who, yards), "Your fall");
    return E.S.fallPC({ who, full: td.name, yards });
  }
  if (has(a, "dead")) return "";
  const words = `fall of ${yards} yard${yards === 1 ? "" : "s"}`, r = fights()?.hurt ? await fights().hurt(td, words) : null;
  return r?.text ?? `${td.name}: "> Damage: ${td.name}, ${words}" (code could not roll it).`;
}
// "> Do: falls <token>, <N> yards | all the way" (do.js). a: {yards} | {all: true}. -> the line's answer
export async function line(named, a = {}) {
  if (!K) return "failed: flying is not loaded in the table's window (press F5 there)";
  const t = K.ridesOn(named) ? named.parent.tokens.get(K.ridesOn(named)) ?? named : named;   // a rider's name: the pair
  if (Aboard.kindOf(t)) return `refused: ${E.S.craftFalls(t.name)}`;
  if (aboardOf(t)) return `refused: ${E.S.aboardFalls(t.name, Aboard.on(t)?.name ?? "a craft")}`;
  if (!up(t)) return `refused: ${E.S.onGround(t.name)}`;
  const { fell, left } = E.drop(elev(t), a), rider = riderWith(t), was = flagOf(t), why = unable(t, rider ?? t);
  if (!why && !was) return `refused: ${E.S.canFly(t.name)}`;
  if (!(fell > 0)) return "failed: no yards to fall";
  const all = fell + (Number(was?.fell) || 0);       // all it fell since it could fly no more: what the ground counts
  dbg("falls", { token: t.name, rider: rider?.name ?? null, fell, left });
  if (left > 0) {
    await put(t, { elevation: left });
    if (rider) await put(rider, { elevation: left });
    await live(t).setFlag("world", FLAG, { why: was?.why ?? why, lost: !!was?.lost, rider: was?.rider ?? rider?.id ?? null, fell: all });
    toldOf.delete(t.id);
    return `ok: ${E.S.fellPart({ who: t.name, fell, left, rider: rider?.name ?? null })}`;
  }
  const both = [t, rider].filter(Boolean);
  for (const x of both) falling.add(x.id);
  try {
    const on = H.under(t).filter((x) => x.id !== rider?.id).map((x) => x.name);
    if (rider) await H.off(rider, t);
    for (const x of both) await put(x, { elevation: 0 });
    const own = await strikes(live(t), all), his = rider ? await strikes(live(rider), all) : "";
    if (rider && !has(t.actor, "dead") && !has(t.actor, "unconscious") && !has(t.actor, "prone")) await H.stepAside(live(rider), live(t));
    K.drawSoon();
    return `ok: ${joined(E.S.fellDown({ who: t.name, fell, all, rider: rider?.name ?? null, on }), own, his)}`;
  } finally { setTimeout(() => { for (const x of both) falling.delete(x.id); }, 3000); }
}
// a rider who leaves the saddle up there (mount-fight.js thrown): from where the token is, the mount left up, riderless
// -> the DM's line
export async function thrownHigh({ rider, mount }, why, { dragged = false, stays = true } = {}) {
  const yards = Math.round(elev(mount)), ra = rider.actor;
  await H.off(rider, mount);
  await put(rider, { elevation: 0 });
  const harm = await strikes(live(rider), yards);
  if (!K.playsPC(ra) && !has(ra, "prone") && !has(ra, "dead")) { try { await ra.addCondition("prone"); } catch (e) { console.warn("Malus flight | Prone", e); } }
  dbg("thrown", { rider: rider.name, mount: mount.name, yards });
  return joined(E.S.thrownHigh({ rider: rider.name, mount: mount.name, why, yards, dragged, stays }), harm);
}

// ---------------------------------------------------------------- wiring (mount.js initMount hands the kit over)
export function initFall(kit, hands = {}) {
  K = kit; H = hands;
  const Hk = globalThis.Hooks;
  if (!Hk || initFall.done) return;
  initFall.done = true;
  Hk.on("createActiveEffect", (e) => { onEffect(e).catch((x) => console.warn("Malus flight | a Condition", x)); });
  Hk.on("deleteItem", onFlightGone);
  Hk.on("updateItem", (i, ch) => { if (ch?.system?.disabled === true || ch?.["system.disabled"] === true) onFlightGone(i); });
  Hk.on("updateCombat", onUpdateCombat);
  Hk.on("updateToken", (td, ch) => { if (K.tableGM() && "elevation" in (ch ?? {}) && !up(td) && (toldOf.has(td.id) || flagOf(td))) clear(td).catch((x) => console.warn("Malus flight | landed", x)); });
}
