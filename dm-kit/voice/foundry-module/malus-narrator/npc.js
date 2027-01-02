// Malus NPC state (2026-11-26, issue #24, brief project-files/briefs/npc-state-movement.md, Build 1).
// Every NPC on a map has a state the DM cannot lose: where it is (read off the map each time), what it is doing, what
// it does next and what would set that off. The DM decides; code remembers and works out what the rules allow (Q2).
// The rules themselves are pure, in npc-rules.js; this file is their hands in Foundry.
//
// On every client: globalThis.MalusNPC, so the Scene Maker (cast, move, where) and the fight engine can call it:
//   stateOf(token), setState(scene, who, patch, {by}), noteMelee(a, b, round), engagedWith(token), chargedThisTurn(token),
//   tally(token), addMoved(token, yards, how), turnSheet(token), sheetsFor(combat), runLine(form, args, env), ran(seq).
// On the table GM's client (the active GM login that isn't "Claude", else the Claude login) only:
//   - the Engaged record (Core p. 159): every melee attack the fight engine resolves (hook "malusMeleeResolved", one
//     place in fight.js for the DM's "> Attack:" lines and the players' own rolls) is noted on the Combat, flag
//     world.malusEngaged: {"<token id>|<token id>": the Round of their last melee attack};
//   - the Turn's tally: when the tracker reaches an NPC its malusState.turn starts again at 0 yards;
//   - players' tokens in a fight (R2-2): never blocked or put back; two facts go quietly to the DM's digest, each once
//     per PC per Turn (a move past its Run, and leaving a foe's reach while Engaged with it);
//   - "Who is here": the players' scene's NPCs posted to the bridge (POST /roster) when the list changes, at most once
//     every two seconds (panel\roster.py builds the DM's block from it).
// A state is the DM's own note: on the token's flag only, never in a name, a tooltip or anything a player's client draws.
// Build 2 (2026-11-27): a routine on the state (follow, a beat, a timed step; set only by the DM's "> NPC:" line, walked
// by routines.js on the table GM's window), a hireling's "wait here" (stay), and named people who leave a map
// remembered on the DM Helper journal (flag world.dmHelperPeople; the sandbox's on its own twin): putAway writes them,
// cameBack (the Scene Maker's cast) answers with the last known line and takes them off the list.
// Campaign-neutral: no campaign, map, PC or player name in this file. Tests: tools/test/npc-rules.test.mjs (the rules),
// tools/test/npc-roster.test.mjs (this file with a small Foundry), tools/test/turn-sheet.test.mjs (Engaged and the turn sheet), tools/test/routines.test.mjs (the routines).
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, onStart } from "./table.js";   // which window acts as the table (#135)
import { isPC, playsNameOf, playersOf, summonOf, isLent } from "./party.js";
import { skips } from "./group-turn.js";   // a spell's creatures act on one turn (#176)
import * as R from "./npc-rules.js";
import { FLAG as DRUNK, wobbles, turnNote } from "./drunk-engine.js";   // Stinking Drunk: a Move or an Action, not both (#182)
import { isFight } from "./rounds-engine.js";   // the round counter (#75 Build 2) is no fight
import { sceneSpace, helperJournalName } from "./space.js";
import { dueNow } from "./oops-engine.js";   // what an Oops! costs a fighter (#199)
import { FLAG as MOVE_FLAG, bonusOf as moveBonus, paidOf, PAID_WHY } from "./move-limit-engine.js";   // yards the DM gave a PC this Round (#115); a Move given away (#179)
import { turnLineFor as nemesisLine } from "./nemesis.js";   // a greenskin leader's nemesis traits and Luck (#98)
import { mountOf } from "./stack.js";   // a rider stands on its mount's squares (mounts #111 Build 2)
import { aloneFight, deeds } from "./alone.js";   // a fight no player character stands in (#226)

export const BUILD = "npc-state 2027-01-02 c, a spell's jump is no walk #214 B2, a flier goes by its Flight and lands on free ground #214, a fight no player character stands in: both sides' turn sheets, who did something (#226), what a spell called up follows its caster, moves as one group and is never moved for its player #176, no Move after one paid for a Furious Assault (#179), what an Oops! costs a fighter this Round #199, what keeps a foe out of reach and how far it can still go #197, what a PC who leaves a foe's reach owes, with the line to write #173, a PC out by Die Another Day and one measure of how far (#138), one measure of reach for Engaged and the turn sheet, by where the tokens stand (#133), an announced killing blow on the turn sheet (#113), a vehicle's move (#131)";
const BRIDGE = "http://127.0.0.1:30777";
export const FLAG = "malusState";
export const ENGAGED = "malusEngaged";
const POST_MS = 2000;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const bare = (s) => lc(s).replace(/^the\s+/, "");   // "The Ferryman" and "Ferryman" name the same token
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const G = () => globalThis.game;
export { tableGM };
const sceneMode = (scene) => (scene?.getFlag?.("world", "tutorial") ? "tutorial" : "campaign");
const yardsPerPx = (scene) => num(scene?.grid?.distance, 2) / num(scene?.grid?.size, 100);

// ---------------------------------------------------------------- reading a token
export const stateOf = (td) => td?.getFlag?.("world", FLAG) ?? td?.flags?.world?.[FLAG] ?? null;
// Foundry merges a flag's object into the one stored, so a key left out stays: each key the new state drops is
// written as null (every reader takes null as unset)
// Foundry merges a flag update into what is there, so a key the new state drops is written null, and a nested object
// (a routine) loses the keys the old one had and the new one lacks by Foundry's "-=" deletion keys.
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
export function writeState(td, next) {
  const old = stateOf(td) ?? {}, out = { ...next };
  for (const k of Object.keys(old)) {
    if (out[k] === undefined) out[k] = null;
    else if (plain(old[k]) && plain(out[k])) {
      const gone = Object.keys(old[k]).filter((j) => !j.startsWith("-=") && out[k][j] === undefined);
      if (gone.length) out[k] = { ...out[k], ...Object.fromEntries(gone.map((j) => [`-=${j}`, null])) };
    }
  }
  return td.setFlag("world", FLAG, out);
}
export const isGone = (td) => !!stateOf(td)?.gone;
export const isPCToken = (td) => !!td?.actor && isPC(td.actor);
// Down (issue #85): defeated on the tracker, Dead, Unconscious, or out of the encounter by a Fate point (#138). A fighter who is down is Engaged with nobody, and
// nobody with it (brief engaged-status.md part 1). At 0 Wounds an NPC is marked defeated by the fight engine; a PC at
// 0 Wounds who is still awake (Prone, Core p. 172) is not down.
const hasStatus = (a, id) => { try { return !!(a?.statuses?.has?.(id) || a?.hasCondition?.(id)); } catch { return false; } };
// Out of the encounter by a Fate point, Die Another Day (#138, fate.js): the mark is on the fight, by token id, so it ends with it
export const OUT = "malusOut";
export const isOut = (td) => [...(G()?.combats ?? [])].some((c) => !!(c.getFlag?.("world", OUT) ?? c.flags?.world?.[OUT])?.[td?.id]);
export function isDown(td) {
  const a = td?.actor;
  if (!a || isOut(td)) return true;
  if (hasStatus(a, "dead") || hasStatus(a, "unconscious")) return true;
  return [...(G()?.combats ?? [])].some((c) => [...(c.combatants ?? [])].some((cb) => cb.tokenId === td.id && (cb.isDefeated ?? cb.defeated)));
}
export const npcTokens = (scene) => [...(scene?.tokens ?? [])].filter((t) => t.actor && !isPCToken(t) && !isGone(t));
export const pcTokens = (scene) => [...(scene?.tokens ?? [])].filter((t) => isPCToken(t) && !t.hidden);
// While mounted, a rider stands on every square of its mount (mounts #111): reach, Engaged, the gap and distances
// measure from the mount's squares
function seatOf(td) {
  try {
    if (!td?.actor?.system?.status?.mount?.mounted) return null;
    const id = mountOf(td);
    return id ? td.parent?.tokens?.get?.(id) ?? null : null;
  } catch { return null; }
}
// Where a token stands is its stored place (_source). A window nobody sees (the table's, covered) draws no walk to its
// end, so td.x and td.width stay one move behind there, and a sheet read from them put fighters where they had been (#133)
const placeOf = (td) => Object.fromEntries(["x", "y", "width", "height"].map((k) => [k, td?._source?.[k] ?? td?.[k]]));
const spotOf = (td) => { const p = placeOf(td); return { x: num(p.x), y: num(p.y) }; };
export function box(td) {
  const size = num(td?.parent?.grid?.size, 100), on = placeOf(seatOf(td) ?? td);
  return { id: td.id, x: num(on.x), y: num(on.y), w: num(on.width, 1) * size, h: num(on.height, 1) * size };
}
const centre = (td) => { const b = box(td); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; };
export const distYards = (a, b) => Math.hypot(centre(a).x - centre(b).x, centre(a).y - centre(b).y) * yardsPerPx(a.parent);
// the gap between two tokens' edges in yards (npc-rules gapYards, at this scene's scale)
export const gap = (a, b) => R.gapYards(box(a), box(b), 1 / yardsPerPx(a.parent));
// a wall that stops movement between two tokens' centres (the canvas's own test, when this client has the scene drawn).
// Foundry's test leaves out a wall whose line the walk starts on and counts one it only touches at its end, so for a
// fighter in a doorway the answer hung on who was asked first (#133): each asks just past the middle between them
function wallBetween(a, b) {
  try {
    const backend = globalThis.CONFIG?.Canvas?.polygonBackends?.move;
    if (!backend?.testCollision || G()?.canvas?.scene?.id !== a.parent?.id) return false;
    const stops = (p, q) => !!backend.testCollision(p, { x: p.x + 0.51 * (q.x - p.x), y: p.y + 0.51 * (q.y - p.y) }, { type: "move", mode: "any" });
    return stops(centre(a), centre(b)) || stops(centre(b), centre(a));
  } catch { return false; }
}
// the scene's squares, for reach (square grid build, 2026-11-30): {square, size} | null on a gridless scene
export const gridOf = (scene) => (num(scene?.grid?.type, 0) === 1 ? { square: true, size: num(scene?.grid?.size, 100) } : null);
// a token in the air (an elevation above 0) and one on the ground are never in reach (mounts and skycraft #111, Build 3)
const upOf = (t) => num(t?._source?.elevation ?? t?.elevation, 0) > 0;
const scaleOf = (scene) => ({ pxPerYard: 1 / yardsPerPx(scene), grid: gridOf(scene) });
export const inReach = (a, b) => upOf(a) === upOf(b) && R.inReach(box(a), box(b), { wallBetween: wallBetween(a, b), ...scaleOf(a.parent) });
// How far one token is from another as the table is told it: {reach, yards}. The yards run between the nearest squares of
// the two, so what is said of a Large foe is no more than a token's walk to it (#138)
export const apart = (a, b) => ({ reach: inReach(a, b), yards: R.squareYards(box(a), box(b), scaleOf(a.parent)) });
// What keeps two tokens out of reach of each other (#197): null when they are in reach, else {yards, why: "far", "wall" (a
// wall, gate or shut door stands between two who are side by side) or "air" (one flies, the other stands)}
export function reachGap(a, b) {
  if (inReach(a, b)) return null;
  return { yards: R.squareYards(box(a), box(b), scaleOf(a.parent)), why: upOf(a) !== upOf(b) ? "air" : R.yardsToReach(box(a), box(b), scaleOf(a.parent)) <= 0.05 ? "wall" : "far" };
}
// Foes by disposition: hostile against friendly and PCs. Neutral tokens are nobody's foe (section 5).
const HOSTILE = -1, FRIENDLY = 1;
export const side = (td) => (isPCToken(td) ? FRIENDLY : num(td.disposition, 0));
export const loose = (td) => summonOf(td)?.hold === "feral";   // a spell's creature nobody controls: everyone's foe (#176)
export const foes = (a, b) => { const x = side(a), y = side(b); if (loose(a) || loose(b)) return true; return (x === HOSTILE && y === FRIENDLY) || (x === FRIENDLY && y === HOSTILE); };

// What the rules need off the live actor (never copied into the flag)
export function actorFacts(actor) {
  const s = actor?.system ?? {};
  const items = [...(actor?.items ?? [])];
  const traits = items.filter((i) => i.type === "trait" && !i.system?.disabled);
  const tname = (t) => (t.system?.specification?.value ? `${t.name.replace(/\s*\(.*$/, "")} (${t.system.specification.value})` : t.name);
  const trait = (re) => traits.find((t) => re.test(t.name));
  const rating = (t) => num(String(t?.system?.specification?.value ?? t?.name ?? "").match(/(\d+)/)?.[1], 0);
  const flight = trait(/^flight\b/i);
  const rel = items.find((i) => i.type === "talent" && /^relentless\b/i.test(i.name));
  const conditions = {};
  for (const c of R.CONDITIONS) {
    try { const h = actor?.hasCondition?.(c); if (h) conditions[c] = num(h.conditionValue ?? h.system?.condition?.value, 1) || 1; } catch {}
  }
  // The WFRP4e system halves a Stunned actor's Movement itself (its Stunned effect: "Half Movement", move.value /= 2),
  // and npc-rules.js allowance() halves a Stunned fighter's yards: read here the Movement before that cut, or a Stunned
  // fighter would get a quarter (seen in #115's PC step, 2026-12-17: Move 3, Stunned, 3 yd for 6).
  const stunCut = conditions.stunned ? 2 : 1;
  return {
    movement: num(s.details?.move?.value, 4) * stunCut, wounds: { value: num(s.status?.wounds?.value), max: num(s.status?.wounds?.max) },
    advantage: num(s.status?.advantage?.value), size: s.details?.size?.value ?? "avg",
    traits: traits.map(tname), stride: !!trait(/^stride\b/i), flight: flight ? rating(flight) : 0,
    ethereal: !!trait(/^ethereal\b/i), swarm: !!trait(/^swarm\b/i), relentless: rel ? num(rel.system?.advances?.value, 1) : 0,
    conditions, wobble: wobbles(actor?.getFlag?.("world", DRUNK)),
  };
}
export const allowanceOf = (actor) => { const f = actorFacts(actor); return R.allowance(f); };
// the same for a token in a fight, with what an Oops! costs it this Round (Core p. 160, #199); actor: a rider's mount goes for them
function oopsNow(td) {
  const c = fightOn(td?.parent);
  return c ? dueNow([...(c.combatants ?? [])].find((x) => (x.tokenId ?? x.token?.id) === td.id), c.round || 1) : null;
}
// (the system gives a rider its mount's Movement; its mount's Flight it has from here, #214)
const mountActor = (td) => { const m = mountOf(td); return m ? td.parent?.tokens?.get?.(m)?.actor ?? null : null; };
export function allowanceFor(td, actor = td?.actor) {
  const f = actorFacts(actor), m = actor === td?.actor ? mountActor(td) : null;
  return R.allowance({ ...f, ...(m ? { flight: actorFacts(m).flight } : {}), oops: oopsNow(td) });
}
// off the ground on its own wings or its mount's (#214): what it goes now, it flies
export const aloft = (td, a = allowanceFor(td)) => upOf(td) && a.fly > 0;
// what is left of a Turn's allowance once the tally's yards are gone, walked and flown sharing the one Move
const leftOf = (a, t) => { const foot = R.usedFor(t, a), air = R.usedFor(t, a, true); return { ...a, walk: Math.max(0, a.walk - foot), run: Math.max(0, a.run - foot), fly: Math.max(0, Math.round((a.fly - air) * 10) / 10) }; };
// how far this NPC can still go this Turn: {moved, walk, run, fly, move, action, ...} (npc-rules.js allowance)
export const moveLeft = (td) => { const t = tally(td); return { ...leftOf(allowanceFor(td), t), moved: num(t.moved) }; };

// ---------------------------------------------------------------- the clock, the helper's journal, hirelings (Build 2)
// The world time, the seconds since midnight and the seconds in a day, from the calendar (Calendaria, else Foundry's own)
export function clockNow() {
  const now = num(G()?.time?.worldTime);
  let day = 86400, into = null;
  try { const d = G()?.time?.calendar?.days; if (num(d?.hoursPerDay) > 0) day = d.hoursPerDay * num(d.minutesPerHour, 60) * num(d.secondsPerMinute, 60); } catch {}
  try { const c = globalThis.CALENDARIA?.api?.getCurrentDateTime?.(); if (c && Number.isFinite(Number(c.hour))) into = num(c.hour) * 3600 + num(c.minute) * 60 + num(c.second); } catch {}
  if (into === null) { try { const c = G()?.time?.components; if (c && Number.isFinite(Number(c.hour))) into = num(c.hour) * 3600 + num(c.minute) * 60 + num(c.second); } catch {} }
  if (into === null) into = ((now % day) + day) % day;
  return { now, into, day };
}
// The DM Helper journal of the scene's space (the campaign's, or the sandbox's twin)
export const helperJournal = (scene) => G()?.journal?.getName?.(helperJournalName(sceneSpace(scene))) ?? null;
// An employed hireling's ledger entry for this token (wages employ), or null. Hirelings' tokens are linked to their
// actor (hire makes them so): matched by the actor; an unlinked token by its name.
export function hirelingOf(td) {
  if (!td?.actor || isPCToken(td)) return null;
  const list = (helperJournal(td.parent)?.getFlag?.("world", "dmHelperLedger") ?? []).filter((h) => h?.status === "employed");
  return list.find((h) => td.actorLink && h.actorId && h.actorId === td.actorId)
    ?? list.find((h) => !td.actorLink && lc(h.name) && lc(td.name) === lc(h.name)) ?? null;
}
// A move's to names the hireling's employer: {near: its token's id or name}, or its name (a PC by its first name too)
function movedToEmployer(td, h, to) {
  const emp = employerToken(td, h);
  if (!emp || to == null) return false;
  const words = typeof to === "object" ? String(to.near ?? "") : String(to).replace(/^(?:beside|next\s+to|near|by)\s+/i, "");
  if (words === emp.id) return true;
  const w = bare(words);
  return !!w && [emp.name, emp.actor?.name, pcName(emp)].some((n) => bare(n) === w || bare(n).startsWith(`${w} `));
}
// The employer's token on the hireling's map (a PC's token by the employer's name), or null
export function employerToken(td, h = hirelingOf(td)) {
  if (!h?.employer) return null;
  const want = lc(h.employer);
  return pcTokens(td.parent).find((p) => lc(p.actor?.name) === want || lc(p.name) === want) ?? null;
}
// The routine a token walks now: its own (set by the DM), else a hireling's following of its employer (R2-5) while the
// employer is on the map and nobody told it to wait. -> the routine or null
export function routineOf(td) {
  const st = stateOf(td) ?? {};
  if (st.routine) return st.routine;
  if (st.stay || st.gone) return null;
  const by = summonOf(td) ? globalThis.MalusSummon?.followsOf?.(td) : null;   // what a spell called up follows its caster (#176)
  if (by) return { kind: "follow", who: by.id, name: isPCToken(by) ? pcName(by) : by.name, spell: true };
  const h = hirelingOf(td), emp = h ? employerToken(td, h) : null;
  return emp ? { kind: "follow", who: emp.id, name: pcName(emp), hire: true } : null;
}

// ---------------------------------------------------------------- the fight's state
export function fightOn(scene) {
  return G()?.combats?.find?.((c) => isFight(c) && (c.scene?.id ?? c.sceneId) === scene?.id) ?? null;
}
const nowOf = (c) => (c ? { combat: c.id, round: num(c.round), turn: num(c.turn) } : null);
export function engagedRecord(combat) { return combat?.getFlag?.("world", ENGAGED) ?? combat?.flags?.world?.[ENGAGED] ?? {}; }
// the tokens td is Engaged with now: a melee attack this Round or last, still in reach (Core p. 159), neither down (#85)
export function engagedWith(td) {
  const c = fightOn(td?.parent);
  if (!c || isDown(td)) return [];
  const others = [...(td.parent?.tokens ?? [])].filter((o) => o.id !== td.id && !isGone(o) && !isDown(o) && inReach(td, o));
  const ids = R.engagedWith(engagedRecord(c), td.id, num(c.round), others.map((o) => o.id));
  return others.filter((o) => ids.includes(o.id));
}
export async function noteMelee(a, b, round, combat = null) {
  const c = combat ?? fightOn(a?.parent ?? b?.parent);
  if (!c || !a?.id || !b?.id) return false;
  await c.setFlag("world", ENGAGED, R.noteMelee(engagedRecord(c), a.id, b.id, round ?? c.round));
  return true;
}
// The Turn's tally on an NPC (malusState.turn): yards moved since the tracker reached it, and how
export function tally(td) {
  const c = fightOn(td?.parent), t = stateOf(td)?.turn;
  return c && R.sameTurn(t, nowOf(c)) ? t : { moved: 0, how: null };
}
export const chargedThisTurn = (td) => R.chargedThisTurn(stateOf(td)?.turn, nowOf(fightOn(td?.parent)));
export async function addMoved(td, yards, how = null, flown = false) {
  const c = fightOn(td?.parent);
  if (!c) return null;
  const now = nowOf(c), t = stateOf(td)?.turn, at = spotOf(td);
  const turn = R.sameTurn(t, now) ? { ...t } : { ...now, moved: 0, how: null, from: [at.x, at.y] };
  turn.moved = Math.round((num(turn.moved) + num(yards)) * 10) / 10;
  if (flown) turn.flew = Math.round((num(turn.flew) + num(yards)) * 10) / 10;   // by air (#214)
  if (how === "charge" || !turn.how) turn.how = how ?? turn.how;
  await td.setFlag("world", FLAG, { ...(stateOf(td) ?? {}), turn });
  return turn;
}

// ---------------------------------------------------------------- free attacks (Core p. 165)
// The Combat's record of free attacks (flag world.malusFree): {"<attacker id>><target id>": {combat, round, turn}},
// written when the fight engine resolves an attack with the word "free". A flee checks it for the fleer's Turn.
export const FREE = "malusFree";
const freeRecord = (c) => c?.getFlag?.("world", FREE) ?? c?.flags?.world?.[FREE] ?? {};
export async function noteFree(attacker, target, combat = null) {
  const c = combat ?? fightOn(attacker?.parent ?? target?.parent);
  if (!c || !attacker?.id || !target?.id) return false;
  await c.setFlag("world", FREE, { ...freeRecord(c), [`${attacker.id}>${target.id}`]: nowOf(c) });
  return true;
}
const hadFree = (c, attacker, target) => R.sameTurn(freeRecord(c)[`${attacker.id}>${target.id}`], nowOf(c));

// ---------------------------------------------------------------- the walk (sections 4, 5, 7)
// The Scene Maker's move hands each route here before the token walks. td: the NPC's token; rt: the placement
// engine's route {path: centres in px, yards, doors}; a: the move's args (walk | run | charge | disengage | flee | fly |
// won | noFree: true, engaged: false, to). Out of a fight the whole route is walked. In a fight: the Turn's
// allowance (a route past Run is cut there), a charge's +1 Advantage, and leaving a foe it is Engaged with.
// -> {ok: false, why} (nothing moves) | {ok, path, yards, doors, short, as, speed, chargeAdv?, leave?, notes}
const dirWord = (a) => ["charge", "flee", "fly", "run", "walk"].find((k) => a?.[k]) ?? null;
export function planMove(td, rt, a = {}) {
  const scene = td?.parent, per = yardsPerPx(scene), sq = num(scene?.grid?.distance, 2);
  const pace = dirWord(a), notes = [];
  const drive = globalThis.MalusVehicle?.planMove?.(td, rt, a);   // a cart, a wagon, a coach: its team's pace, its whole length (#131)
  if (drive) return { ...drive, ...(drive.ok ? { speed: R.paceSpeed(drive.as, drive.yards, sq) } : {}) };
  // the book's limits hold for a fighter on the tracker; anyone else in the room walks as out of a fight
  const c0 = fightOn(scene), c = c0 && [...(c0.combatants ?? [])].some((x) => (x.tokenId ?? x.token?.id) === td.id) ? c0 : null;
  if (!c) {
    const as = pace && pace !== "walk" ? pace : "walk";
    return { ok: true, path: rt.path, yards: num(rt.yards), doors: rt.doors ?? [], short: 0, as, speed: R.paceSpeed(as, rt.yards, sq), notes };
  }
  if (paidOf(td.flags?.world?.[MOVE_FLAG], c.id)) return { ok: false, why: `it cannot move this Turn: ${PAID_WHY}` };
  const f = actorFacts(td.actor), al = allowanceFor(td), air = aloft(td, al) || (!!a.fly && al.fly > 0);   // by air: its Flight rating (#214)
  const used = R.usedFor(tally(td), al, air);
  const m = R.measureMove({ yards: rt.yards, allowance: al, used, how: pace, aloft: air });
  if (num(rt.yards) > 0 && m.allowed <= 0) {
    if (m.as === "none") return { ok: false, why: `it cannot move this Turn: ${al.notes.join("; ")}` };
    return { ok: false, why: `it has already moved ${num(tally(td).moved)} yd this Turn (${air ? `Flight ${al.fly} yd, Core p. 339` : `Walk ${al.walk}, Run ${al.run} yd, Core p. 165`})` };
  }
  let path = rt.path, doors = rt.doors ?? [];
  if (m.short > 0) {
    path = R.cutPath(rt.path, m.allowed / per).path;
    const len = m.allowed / per + 1;
    doors = doors.filter((d) => R.alongPath(rt.path, { x: (d.c[0] + d.c[2]) / 2, y: (d.c[1] + d.c[3]) / 2 }) <= len);
    notes.push(`its ${m.flown ? "Flight" : m.as === "walk" ? "Walk" : m.as === "crawl" ? "crawl" : "Run"} is ${m.limit} yd${used ? ` and it had moved ${num(tally(td).moved)} already` : ""} (Core p. ${m.flown ? 339 : 165})`);
  }
  // leaving the reach of the foes it is Engaged with (Core p. 165): the end of the walk, against each of them
  const b = box(td), end = path[path.length - 1], endBox = { ...b, x: end.x - b.w / 2, y: end.y - b.h / 2 };
  const ppy = 1 / per, engaged = a.engaged === false ? [] : engagedWith(td).filter((o) => foes(td, o));
  const left = engaged.filter((o) => !R.inReach(endBox, box(o), { pxPerYard: ppy, grid: gridOf(scene) }));
  const leave = R.leaveCheck({
    mover: { name: td.name, advantage: f.advantage, relentless: f.relentless, size: f.size, swarm: f.swarm },
    foes: left.map((o) => ({ id: o.id, name: o.name, advantage: num(o.actor?.system?.status?.advantage?.value), size: actorFacts(o.actor).size,
      pc: isPCToken(o), free: hadFree(c, o, td) })),
    how: { disengage: !!a.disengage, won: !!a.won, flee: !!a.flee, noFree: !!a.noFree, charge: !!a.charge, run: !!a.run },
  });
  if (!leave.ok) {
    // a charge out of a fight it is in: the Charge rule says why (Core p. 165)
    const ch = a.charge && !a.disengage && !a.flee ? R.chargeCheck({ yards: rt.yards, movement: f.movement, allowance: al, engaged: engaged.map((o) => o.name) }) : null;
    return { ok: false, why: ch && !ch.ok ? ch.why : leave.why };
  }
  if (leave.note) notes.push(leave.note);
  let chargeAdv;
  if (a.charge) {
    const target = targetOf(td, a.to);
    if (!target) return { ok: false, why: `a Charge needs a token to charge at ("${a.to ?? ""}" is not one, Core p. 165)` };
    // Engaged and not leaving by a Disengage (or a Size, a Swarm): no Charge
    const ch = R.chargeCheck({ yards: rt.yards, movement: f.movement, allowance: al, engaged: (leave.kind === "free" ? engaged : []).map((o) => o.name), flown: !!m.flown });
    if (!ch.ok) return { ok: false, why: ch.why };
    chargeAdv = ch.advantage;
  }
  const as = m.as === "none" ? "walk" : m.as;
  return { ok: true, fight: true, path, yards: m.allowed, doors, short: m.short, as, speed: R.paceSpeed(as, m.allowed, sq), notes, ...(m.flown ? { flown: true } : {}),
    ...(a.charge ? { chargeAdv } : {}), ...(left.length ? { leave } : {}) };
}
function targetOf(td, to) {
  const want = lc(to);
  if (!want) return null;
  const all = [...(td.parent?.tokens ?? [])].filter((o) => o.id !== td.id && !isGone(o));
  return all.find((o) => lc(o.name) === want) ?? all.find((o) => R.answersTo(o.name, want)) ?? null;
}
// After the walk: the Turn's tally, Advantage moved by a Disengage or a waived free attack, the state the line set.
// -> words for the move's answer ("" when there is nothing to tell)
export async function afterMove(td, plan, a = {}) {
  const said = [];
  if (plan.fight) await addMoved(td, plan.yards, plan.as === "charge" ? "charge" : plan.as, !!plan.flown);
  const lv = plan.leave;
  if (lv && Number.isFinite(lv.setAdvantage) && num(td.actor?.system?.status?.advantage?.value) !== lv.setAdvantage) {
    try { await td.actor.setAdvantage(lv.setAdvantage); said.push(`${td.name}'s Advantage is now ${lv.setAdvantage} (Disengage, Core p. 165).`); }
    catch (e) { said.push(`${td.name}'s Advantage could not be set to ${lv.setAdvantage} (${e.message}): set it by hand.`); }
  }
  for (const id of lv?.foesGain ?? []) {
    const o = td.parent?.tokens?.get?.(id) ?? [...(td.parent?.tokens ?? [])].find((x) => x.id === id);
    if (!o?.actor) continue;
    try { await o.actor.modifyAdvantage(1); said.push(`${o.name} +1 Advantage (${td.name} fled, Core p. 165).`); }
    catch (e) { said.push(`${o.name}'s +1 Advantage could not be given (${e.message}).`); }
  }
  if (plan.chargeAdv) said.push(`Charge: +1 Advantage on its attack this Turn (Core p. 165).`);
  const by = a.by ?? "dm";
  if (a.doing) {
    const r = await setState(td.parent, td.name, { doing: a.doing }, { by, tokens: [td] });
    if (!r.ok) said.push(r.text);
  } else if (by !== "routine") {
    // the DM moved it (Build 2): a follow or a beat ends; a hireling waits there until "follows" again (R2-5), unless
    // it was moved to its employer, which has it follow again. A move in a fight is the fight's, and leaves a hireling
    // to follow again after it.
    const st = stateOf(td) ?? {};
    const ends = st.routine && ["follow", "beat"].includes(st.routine.kind);
    const h = !plan.fight && !fightOn(td.parent) ? hirelingOf(td) : null, toEmp = !!h && movedToEmployer(td, h, a.to);
    const stay = !!h && !toEmp && !st.stay, unstay = toEmp && !!st.stay;
    if (ends || stay || unstay) {
      const { routine, stopped, stay: was, ...rest } = st;
      await writeState(td, { ...rest, ...(ends ? {} : routine ? { routine } : {}), ...(stay || (was && !unstay) ? { stay: true } : {}) });
    }
  }
  noteBy(td.id, by);
  return said.join(" ");
}
// Going out (section 7): hidden, malusState.gone, off the tracker, its watch and routine dropped. Never deleted.
// A named person (Build 2, Q8) is remembered on the helper's journal: where they went, what they were doing.
export async function putAway(td, { by = "dm", way = null } = {}) {
  const st = stateOf(td) ?? {};
  try { await rememberLeaving(td, { way }); } catch (e) { console.warn("Malus NPC | people", e); }
  await td.update({ hidden: true }, { malusNpc: by, animate: false });
  if (st.watch) { try { await helperRun({ action: "watch", op: "remove", id: st.watch }); } catch (e) { console.warn("Malus NPC | drop watch", e); } }
  const { watch, routine, stopped, ...rest } = st;
  await writeState(td, { ...rest, gone: true });
  for (const c of G()?.combats ?? []) {
    const ids = [...(c.combatants ?? [])].filter((x) => (x.tokenId ?? x.token?.id) === td.id).map((x) => x.id);
    if (ids.length) { try { await c.deleteEmbeddedDocuments("Combatant", ids); } catch (e) { console.warn("Malus NPC | tracker", e); } }
  }
  noteBy(td.id, by);
  rosterSoon();
}
// Coming back (section 7): the same token, its Wounds, Conditions and look kept.
export async function bringBack(td, { by = "dm", hidden = false } = {}) {
  const { gone, ...rest } = stateOf(td) ?? {};
  await writeState(td, rest);
  await td.update({ hidden: !!hidden }, { malusNpc: by, animate: false });
  noteBy(td.id, by);
  rosterSoon();
}
// ---------------------------------------------------------------- people who left the map (Build 2, Q8)
// Anyone with a name keeps where they went and what they were doing; crowds and nameless foes are forgotten. A name:
// a token tied to an NPC card (flags.world.malusLook.card) or a token linked to its own actor (a hireling, a carded
// person's own actor). The record, on the scene's helper journal (flag world.dmHelperPeople), newest first:
//   {key, name, card?, actorId?, actor, scene, sceneId, place, way?, doing?, next?, at: world time, real: ms}
export const PEOPLE = "dmHelperPeople";
const cardOf = (td) => String(td?.getFlag?.("world", "malusLook")?.card ?? td?.flags?.world?.malusLook?.card ?? "").trim();
export function personKey(td) {
  const card = cardOf(td);
  if (card) return `card:${card}`;
  return td?.actorLink && td.actorId ? `actor:${td.actorId}` : null;
}
export async function rememberLeaving(td, { way = null } = {}) {
  const key = personKey(td), j = helperJournal(td?.parent);
  if (!key || !j) return null;
  const st = stateOf(td) ?? {}, card = cardOf(td);
  const rec = { key, name: td.name, ...(card ? { card } : {}), ...(td.actorLink ? { actorId: td.actorId } : {}), actor: td.actor?.name ?? "",
    scene: td.parent?.name ?? "", sceneId: td.parent?.id ?? "", place: placeWords(td), ...(way ? { way: String(way) } : {}),
    ...(st.doing ? { doing: st.doing } : {}), ...(st.next ? { next: st.next } : {}), at: clockNow().now, real: Date.now() };
  const list = (j.getFlag?.("world", PEOPLE) ?? []).filter((x) => x?.key !== key);
  await j.setFlag("world", PEOPLE, [rec, ...list].slice(0, 100));
  return rec;
}
// The last known line of a person, in words: 'Wilma Rook, 2 days ago: left "The Red Moon" by the yard gate; doing ...'
export function personLine(p, now = clockNow()) {
  const ago = R.agoWords(now.now - num(p.at), now.day);
  const where = `left "${p.scene}"${p.way ? ` by ${p.way}` : p.place ? ` from ${p.place}` : ""}`;
  return `${p.name}, ${ago}: ${where}${p.doing ? `; doing ${p.doing}` : ""}${p.next ? `; next ${p.next}` : ""}`;
}
// A cast brought a named person onto a map (the same token back, or a new one of the same card or actor): their last
// known line, and they are off the "Away" list. -> words or ""
export async function cameBack(td, { card = null } = {}) {
  const j = helperJournal(td?.parent);
  if (!j) return "";
  const keys = new Set([personKey(td), card ? `card:${card}` : null].filter(Boolean));
  if (!keys.size) return "";
  const list = j.getFlag?.("world", PEOPLE) ?? [];
  const hit = list.find((x) => keys.has(x?.key));
  if (!hit) return "";
  await j.setFlag("world", PEOPLE, list.filter((x) => x !== hit));
  return `Last known: ${personLine(hit)}.`;
}

// ---------------------------------------------------------------- the walks' own notes (Build 2: the open note of Build 1)
// The Scene Maker's walkToken notes each walk here: whether Foundry's move() walked it, how far, and why it stopped when it
// did not. The table GM's window posts the last few in its health report (health.js), so a PC test can read them.
const walkLog = [];
export function noteWalk(w) { walkLog.push({ at: Date.now(), ...w }); if (walkLog.length > 8) walkLog.shift(); }
export const walks = () => walkLog.slice();

// A scene the players were moved to less than a minute ago (cast may put tokens straight on their spots)
const shownAt = new Map();
export const freshScene = (scene, now = Date.now()) => now - num(shownAt.get(scene?.id), -Infinity) < 60e3;

// ---------------------------------------------------------------- the turn sheet (section 6)
const pcName = (td) => String(td?.name ?? "").split(/\s*\(/)[0].trim() || td?.name;
// alone: a fight no player character stands in (alone.js, #226): who is near are the NEAREST of the other side on the tracker
const NEAREST = 3;
export function sheetFacts(td, { routeYards = null, alone = null } = {}) {
  const f = actorFacts(td.actor);
  const a = allowanceFor(td);
  const eng = engagedWith(td).filter((o) => foes(td, o) || alone?.against(td, o));
  const t = tally(td), used = num(t.moved), air = aloft(td, a);
  const left = leftOf(a, t);
  const others = alone ? alone.fighters.filter((o) => alone.against(td, o)) : pcTokens(td.parent).filter((p) => foes(td, p) && !isOut(p));
  const reach = others.map((p) => {
    // one measure with Engaged: "in reach" on the sheet is inReach's answer (#133)
    const near = inReach(td, p), r = near ? 0 : routeYards?.(td, p);
    return { name: alone ? p.name : pcName(p), yards: Number.isFinite(r) ? r : R.yardsToReach(box(td), box(p), scaleOf(td.parent)),
      apart: near ? "" : upOf(td) === upOf(p) ? "a wall between" : "one of them is in the air", ...(air && !near ? { aloft: true } : {}) };
  }).sort((x, y) => x.yards - y.yards).slice(0, alone ? NEAREST : undefined);
  return {
    name: td.name, wounds: f.wounds, advantage: f.advantage, movement: f.movement, allowance: used ? left : a,
    engaged: eng.map((o) => ({ name: isPCToken(o) ? pcName(o) : o.name, advantage: num(o.actor?.system?.status?.advantage?.value) })),
    reach, traits: f.traits, next: stateOf(td)?.next ?? "",
    larger: eng.length > 0 && eng.every((o) => R.sizeStep(f.size) > R.sizeStep(o.actor?.system?.details?.size?.value)),
    ...oddsFacts(td, eng),
  };
}
// #85 Build 2: who this NPC outnumbers among its Engaged foes, and whether it is outnumbered itself (engaged.js counts)
function oddsFacts(td, eng) {
  try {
    const N = globalThis.MalusNPC;
    if (!N?.outnumberFor || !eng.length) return {};
    const nm = (o) => (isPCToken(o) ? pcName(o) : o.name);
    const outnumbers = eng.map((o) => ({ name: nm(o), ratio: N.outnumberFor(o, td)?.ratio ?? 0 })).filter((x) => x.ratio);
    const me = N.outnumberFor(td);
    return { ...(outnumbers.length ? { outnumbers } : {}), ...(me?.ratio ? { outnumbered: { ratio: me.ratio, by: me.by } } : {}) };
  } catch (e) { console.warn("Malus NPC | outnumbering", e); return {}; }
}
export function turnSheet(td, opts) {
  const sheet = R.turnSheet(sheetFacts(td, opts));
  // a kept greenskin leader (#98): his trait names and Luck, from the DM Helper's record for this map's space
  const nem = nemesisLine(sceneSpace(td.parent), [td.name], { card: td.flags?.world?.malusLook?.card, actor: td.actorLink ? td.actor?.name : "" });
  let threat = "";      // a killing blow it has announced at a PC who lies Unconscious (#113, fight-finish.js)
  try { threat = globalThis.MalusFight?.threatLine?.(td) ?? ""; } catch (e) { console.warn("Malus NPC | a threat", e); }
  return [sheet, nem, threat].filter(Boolean).join(" ");
}
// The sheets for the NPC turns that come before the next PC's turn (allied NPCs and hirelings get none: section 6). In a fight no
// player character stands in, both sides' (#226)
export function sheetsFor(combat, opts = {}) {
  const turns = combat?.turns ?? [];
  const n = turns.length;
  if (!n) return [];
  const out = [], past = skips(combat);
  const start = opts.from ?? num(combat.turn), alone = aloneFight(combat);
  for (let s = 0; s < n; s++) {
    const cb = turns[(start + s) % n];
    const td = cb?.token;
    if (!td || cb.isDefeated || cb.defeated || past[(start + s) % n] || summonOf(td)?.hold === "swarm") continue;   // (a swarm's turn is code's)
    if (isPCToken(td) || isLent(td)) {
      if (isPCToken(td) && wobbles(td.actor?.getFlag?.("world", DRUNK))) out.push(turnNote(pcName(td)));
      if (s > 0 || !opts.includeCurrent) break;
      continue;
    }
    if (side(td) !== HOSTILE && !alone) continue;
    try { out.push(turnSheet(td, { ...opts, alone })); } catch (e) { console.warn("Malus NPC | turn sheet", td.name, e); }
  }
  return out;
}

// ---------------------------------------------------------------- setting a state (sections 1, 2, 8)
const helper = () => G()?.macros?.getName?.("DM Helper");
async function helperRun(args) { const m = helper(); if (!m) throw new Error("no DM Helper macro"); return String((await m.execute({ args, ...args })) ?? ""); }
// The watch a "when" arms (section 8): code-owned, once, its note the NPC's next.
export function watchArgs(spec, { scene, tokens, next, label }) {
  const names = tokens.map((t) => t.name);
  const who = label ?? (names.length > 1 ? R.groupName(names) : names[0]);
  const base = { op: "add", once: true, scene: scene?.name, note: `${who}'s next: ${next}`, owner: tokens.map((t) => t.id), label: `${who}'s next` };
  if (spec.kind === "near") return { ...base, kind: "near", target: spec.target ?? (label ?? names[0]), within: spec.within, los: !!spec.los, who: spec.who };
  if (spec.kind === "area") return { ...base, kind: "area", region: spec.place, who: spec.who };
  if (spec.kind === "door") return { ...base, kind: "door", door: spec.door, on: spec.on ?? "open" };
  const one = tokens[0];
  const owner = { tokenId: one?.id, actor: one?.actor?.name };
  if (spec.kind === "vital") {
    const w = one?.actor?.system?.status?.wounds ?? {};
    const atOrBelow = spec.atOrBelow ?? (spec.below === "half" ? Math.ceil(num(w.max) / 2) - 1 : num(w.value) - 1);
    return { ...base, kind: "vital", field: "wounds", atOrBelow, who: owner.actor, ...owner };
  }
  if (spec.kind === "condition") return { ...base, kind: "condition", name: spec.name, who: owner.actor, ...owner };
  return null;
}
// scene: where; who: a group, a token's name or a prefix; patch: {doing?, next?, when?}; -> {ok, text}
export async function setState(scene, who, patch = {}, { by = "dm", tokens: given = null } = {}) {
  const pool = given ?? npcTokens(scene);
  const picked = R.pickTokens(pool.map((t) => ({ id: t.id, name: t.name, state: stateOf(t), td: t })), who);
  if (!picked.length) {
    return { ok: false, text: `no NPC token "${who}" on "${scene?.name ?? "the map"}" (NPC tokens: ${pool.map((t) => t.name).slice(0, 12).join(", ") || "none"})` };
  }
  const now = G()?.time?.worldTime ?? 0;
  const tds = picked.map((p) => p.td);
  // a routine (Build 2): read on this map before anything is written. follows: a token on this map (a PC by its first
  // name too), never itself; at: the world time it falls due
  let routine = patch.routine, target = null;
  if (routine?.kind === "bad") return { ok: false, text: routine.why };
  if (routine?.kind === "follow") {
    const want = bare(routine.who), others = [...(scene?.tokens ?? [])].filter((t) => !isGone(t) && !tds.some((x) => x.id === t.id));
    target = others.find((t) => bare(t.name) === want) ?? others.find((t) => bare(pcName(t)) === want)
      ?? others.find((t) => bare(t.name).startsWith(want)) ?? null;
    if (!target) return { ok: false, text: `no token "${routine.who}" on "${scene?.name ?? "the map"}" to follow` };
    routine = { kind: "follow", who: target.id, name: isPCToken(target) ? pcName(target) : target.name };
  }
  if (routine?.kind === "at") { const c = clockNow(); routine = { ...routine, due: R.dueAt(c.now, c.into, routine.hour, routine.minute, c.day) }; }
  const fight = !!fightOn(scene);
  let dropped = new Set(), merged = null;
  for (const p of picked) {
    const own = { ...patch, ...(routine !== undefined ? { routine } : {}), ...(p.ownName && p.state?.group ? { group: null } : {}) };
    // a hireling (R2-5): told to follow its own employer, it follows by itself again; "stop", or a doing of the DM's
    // outside a fight, and it waits where it is
    const h = by === "dm" ? hirelingOf(p.td) : null;
    if (h) {
      // (any routine of its own is dropped: its following is the computed one, routineOf)
      if (routine?.kind === "follow" && employerToken(p.td, h)?.id === routine.who) { own.routine = null; own.stay = false; }
      else if (routine === null || (routine === undefined && !fight && String(patch.doing ?? "").trim())) own.stay = true;
      else if (routine) own.stay = false;
    }
    const m = R.mergeState(p.state, own, { now, by });
    if (m.dropWatch) dropped.add(m.dropWatch);
    merged = merged ?? m;
    await writeState(p.td, m.state);
  }
  for (const id of dropped) { try { await helperRun({ action: "watch", op: "remove", id }); } catch (e) { console.warn("Malus NPC | drop watch", e); } }
  const st = stateOf(tds[0]) ?? merged.state;
  let watched = "";
  if (merged.nextChanged && st.next && st.when) {
    const spec = R.parseWhen(st.when);
    const args = spec && spec.kind !== "words" ? watchArgs(spec, { scene, tokens: tds, next: st.next, label: picked.length > 1 && !picked[0].ownName ? who : null }) : null;
    if (args) {
      let said = "";
      try { said = await helperRun({ action: "watch", ...args }); } catch (e) { said = `failed: ${e.message}`; }
      const id = said.match(/\badded\s+(w\d+)\b/)?.[1] ?? said.match(/\b(w\d+)\b/)?.[1];
      if (id && /^added/i.test(said)) {
        for (const t of tds) await t.setFlag("world", FLAG, { ...(stateOf(t) ?? {}), watch: id });
        watched = ` (watched)`;
      } else watched = ` (not watched: ${said.split("\n")[0] || "the DM Helper did not answer"}; yours to notice)`;
    } else watched = " (not watched, yours to notice)";
  }
  const name = picked.length > 1 ? R.groupName(picked.map((p) => p.name)) : picked[0].name;
  const rt = routineOf(tds[0]);
  const words = [st.doing ? `doing ${st.doing}` : "", st.next ? `next ${st.next}${st.when ? `, when ${st.when}` : ""}${watched}` : "",
    rt ? R.routineWords(rt) : merged?.routineEnded ? `no routine now (it was: ${R.routineWords(merged.routineEnded)})` : "",
    st.stay ? "waits here (a hireling: \"follows <employer>\" to follow again)" : ""].filter(Boolean).join("; ");
  rosterSoon();
  try { globalThis.MalusRoutines?.changed?.(tds); } catch (e) { console.warn("Malus NPC | routines", e); }
  return { ok: true, text: `${name}: ${words || "no state"}` };
}

// ---------------------------------------------------------------- the DM's lines, run from a "do" chore (do.js)
const doneSeqs = new Set(), waiting = new Map();
export function markRan(seq) {
  if (seq === undefined || seq === null) return;
  doneSeqs.add(String(seq));
  if (doneSeqs.size > 200) doneSeqs.delete(doneSeqs.values().next().value);
  for (const r of waiting.get(String(seq)) ?? []) r(true);
  waiting.delete(String(seq));
}
// A reply's moves have run (the fight engine waits on it before an "> Attack:" of the same reply); false after ms.
export function ran(seq, ms = 20000) {
  if (seq === undefined || seq === null || doneSeqs.has(String(seq))) return Promise.resolve(true);
  return new Promise((res) => {
    const list = waiting.get(String(seq)) ?? [];
    list.push(res);
    waiting.set(String(seq), list);
    setTimeout(() => res(false), ms);
  });
}
// the NPC on the tracker who sits on the mount of this name, or null: a ridden mount has no line there and acts on its rider's
// Turn (#111), so a Move of it in a fight is held to the rider's tally
function riderInFight(scene, who) {
  const n = bare(who), m = [...(scene?.tokens ?? [])].filter((t) => bare(t.name) === n), c = fightOn(scene);
  const r = c && m.length === 1 ? [...scene.tokens].find((t) => seatOf(t)?.id === m[0].id) : null;
  return r && !isPCToken(r) && [...(c.combatants ?? [])].some((x) => (x.tokenId ?? x.token?.id) === r.id) ? r : null;
}
// form "npc": {text: the "> NPC:" line}; form "move": {text: the "> Move:" line}. -> "ok" | "ok: <fact>" | "failed: <why>"
export async function runLine(form, args, env = {}) {
  const scene = env.scene ?? null;
  if (!scene) return "failed: no map is up for the players";
  if (form === "npc") {
    const p = R.parseNpcLine(args?.text);
    if (!p) return `failed: not an NPC line ("> NPC: <who>, doing <words>[; next <words>][; when <trigger>]", or a routine: "follows <token>", "beat <spot>, <spot>", "at 23:00 to <place>", "stop")`;
    const r = await setState(scene, p.who, { doing: p.doing, next: p.next, when: p.when, ...(p.routine !== undefined ? { routine: p.routine } : {}) }, { by: "dm" });
    if (!r.ok) return `failed: ${r.text}`;
    return /\(not watched\b/.test(r.text) ? `ok: ${r.text}` : "ok";   // the DM hears only what code could not do
  }
  if (form === "move") {
    const p = R.parseMoveLine(args?.text);
    if (!p) return `failed: not a Move line ("> Move: <who> to <place>[, walk | run | charge | disengage | flee | fly][, then <doing>]")`;
    const m = env.macro?.("Scene Maker") ?? G()?.macros?.getName?.("Scene Maker");
    if (!m) return "failed: no Scene Maker macro";
    // what a spell called up (#176): a player's own to move, never the DM's; "the Skeletons of <caster>" is the whole group
    const called = globalThis.MalusSummon?.fight?.moveWho?.(scene, p.who) ?? null;
    if (called?.refuse) return `failed: [Move] refused: ${called.refuse}`;
    const up = called ? null : riderInFight(scene, p.who);   // an NPC's mount named in a fight: its rider's Move (#214)
    // an afraid NPC sent at the creature it fears tests first (Core p. 190; psych.js, #91): a fail refuses the move
    try {
      const ps = env.psych === undefined ? globalThis.MalusPsych : env.psych;
      const mover = ps?.beforeMove ? up ?? [...(scene.tokens ?? [])].find((t) => String(t.name ?? "").toLowerCase() === String(p.who ?? "").toLowerCase()) : null;
      const no = mover ? await ps.beforeMove(scene, mover, p.to) : null;
      if (no) return `failed: [Move] refused: ${no}`;
    } catch (e) { console.warn("Malus NPC | Fear before a move", e); }
    // "by": who moved it (the DM); "way": the route the line named ("by the back stairs")
    // quiet (Build 2): a walk that did what the line said answers "ok" alone, so it sends nothing back (brief section 4);
    // only the rules' facts it changed (Advantage) come on the DM's next prompt. env.verbose (a PC test): the walk words.
    const { up: _up, land: _land, noTest: _noTest, ...how } = p.how;
    const a = { action: "move", who: called?.ids ?? up?.id ?? p.who, to: p.to, ...(p.by ? { way: p.by } : {}), ...how, open: true, key: p.key, shut: p.shut,
      ...(p.how.notEngaged ? { engaged: false } : {}), ...(p.then ? { doing: p.then } : {}), line: true, by: "dm", ...(env.verbose ? {} : { quiet: true }) };
    // more: {lands: true} from sky.js, a flier that comes down where its walk ends
    const walk = async (more = {}) => {
      const b = { ...a, ...more }, said = String((await m.execute({ args: b, ...b })) ?? "");
      // the move answers "ok" first when it did what the line said; anything else goes back as a [Move] note
      if (/^ok\b/i.test(said)) return said.replace(/^ok\b[:\s]*/i, "").trim() ? `ok: ${said.replace(/^ok\b[:\s]*/i, "")}` : "ok";
      return `failed: [Move] ${said || "the Scene Maker gave no answer"}`;
    };
    // a skycraft or a flier (mounts #111 Build 3, sky.js): "N yards up" or "land", a craft's take-off and landing tests
    const sky = env.sky === undefined ? globalThis.MalusSky : env.sky;
    if (sky?.moveLine) {
      try { const r = await sky.moveLine(scene, p, walk); if (r != null) return r; }
      catch (e) { console.warn("Malus NPC | a flying move", e); return `failed: [Move] ${String(e?.message ?? e).slice(0, 160)}`; }
    }
    // a cart, a wagon, a coach an NPC drives (#131, vehicle.js)
    const land = env.vehicle === undefined ? globalThis.MalusVehicle : env.vehicle;
    if (land?.moveLine) {
      try { const r = await land.moveLine(scene, p, walk); if (r != null) return r; }
      catch (e) { console.warn("Malus NPC | a vehicle's move", e); return `failed: [Move] ${String(e?.message ?? e).slice(0, 160)}`; }
    }
    return walk();
  }
  return `failed: unknown form "${form}"`;
}

// ---------------------------------------------------------------- "Who is here" (section 3)
const lastBy = new Map();                 // token id -> who moved or changed it last ("dm" | "gm" | "trigger" | "other")
export function noteBy(id, by) { if (id) lastBy.set(id, by); }
function placeWords(td) {
  try {
    const p = globalThis.MalusPlacement?.placeOf?.(td);
    if (p) return p;
  } catch {}
  try { return String(globalThis.DMHelperWatch?.where?.(td) ?? "").replace(/^in\s+/, "").replace(/"/g, ""); } catch { return ""; }
}
// The players' scene's NPCs as the bridge's roster wants them: {entries: [{key, line, by, yards}], stateless: [...]}
// Build 2: each line says the routine it walks (a hireling's following too) or that a fight stopped it, and a state set
// over an hour of game time ago says how old it is ("Set 2 days ago"), so the DM sets it for the hour.
export function rosterOf(scene) {
  const pcs = pcTokens(scene), clock = clockNow();
  const raw = [], called = new Set();
  for (const td of npcTokens(scene)) {
    const sm = summonOf(td);
    if (sm) { if (!sm.remains) called.add(sm.id); continue; }   // what a spell called up: one line for them all (#176)
    if (td.flags?.world?.malusTeam && !td.flags.world.malusTeam.hand) continue;   // an animal in harness is part of its vehicle (#131)
    const st = stateOf(td) ?? {};
    let near = null;
    for (const p of pcs) { const d = apart(td, p); if (!near || d.yards < near.yards) near = { name: pcName(p), ...d }; }
    const rt = routineOf(td), old = Number.isFinite(Number(st.since)) && st.since !== null ? clock.now - num(st.since) : 0;
    raw.push({ id: td.id, name: td.name, group: st.group ?? null, hidden: !!td.hidden, place: placeWords(td), nearest: near,
      doing: st.doing ?? "", next: st.next ?? "", watched: !!st.watch, by: lastBy.get(td.id) ?? st.by ?? "other",
      routine: rt ? R.routineWords(rt) : "", stopped: st.stopped ?? "", age: old >= R.AGE_SHOWN ? R.agoWords(old, clock.day) : "" });
  }
  const stateless = raw.filter((e) => !e.doing && !e.next && !e.routine && !e.stopped);
  const entries = R.foldRoster(raw.filter((e) => e.doing || e.next || e.routine || e.stopped)).map((e) => ({
    key: [e.ids.slice().sort().join(","), e.place, lc(e.doing), lc(e.next), e.hidden, e.watched, lc(e.routine), lc(e.stopped)].join("|"),
    line: R.rosterLine(e), by: e.by ?? "other", yards: e.nearest?.yards ?? null }));
  for (const id of called) { const line = globalThis.MalusSummon?.rosterLine?.(id); if (line) entries.push({ key: `summon:${id}:${line}`, line, by: "other", yards: null }); }
  return { entries, stateless: stateless.map((e) => ({ key: e.id, name: e.name, place: e.place })) };
}
// The map the players are on (hand.js: the one most of them view, else the active one). Build 2: hand.js's playersScene
// takes the users and the scenes; Build 1 called it with neither, which threw, so no roster ever reached the bridge.
export function playersSceneNow() {
  try { const s = globalThis.MalusHand?.playersScene?.(G()?.users ?? [], G()?.scenes); if (s) return s; } catch {}
  return G()?.scenes?.active ?? null;
}
let rosterTimer = null, rosterLast = "", rosterAt = 0, fullDue = false;
export function rosterSoon(full = false) {
  fullDue = fullDue || full;
  if (rosterTimer || !tableGM()) return;
  const wait = Math.max(200, POST_MS - (Date.now() - rosterAt));
  rosterTimer = setTimeout(() => { rosterTimer = null; postRoster().catch((e) => console.warn("Malus NPC | roster", e)); }, wait);
}
async function postRoster() {
  const scene = playersSceneNow();
  if (!scene) return;
  const r = rosterOf(scene);
  const body = { mode: sceneMode(scene), scene: scene.id, sceneName: scene.name, ...r, full: fullDue };
  const sig = JSON.stringify(body);
  if (sig === rosterLast) return;
  rosterAt = Date.now();
  try {
    const res = await fetch(`${BRIDGE}/roster`, { method: "POST", headers: { "Content-Type": "application/json" }, body: sig });
    if (res.ok) { rosterLast = sig; fullDue = false; }
  } catch { /* the bridge is not running: the next change tries again */ }
}

// ---------------------------------------------------------------- players' tokens in a fight (R2-2, section 9)
const pcTurn = new Map();                 // token id -> {now: {combat, round, turn}, moved, told: Set}
// A PC's token moved `yards` from `from` (its box before) during a fight: the digest facts owed, as lines.
export function pcMoved(td, yards, fromBox, { now, combat } = {}) {
  if (!now) return [];
  let t = pcTurn.get(td.id);
  if (!t || !R.sameTurn(t.now, now)) { t = { now, moved: 0, flew: 0, told: new Set() }; pcTurn.set(td.id, t); }
  const out = [];
  const who = `${pcName(td)}${playerName(td) ? ` (${playerName(td)})` : ""}`;
  const a = allowanceFor(td), air = aloft(td, a);
  t.moved = Math.round((t.moved + num(yards)) * 10) / 10;
  if (air) t.flew = Math.round((t.flew + num(yards)) * 10) / 10;
  const gone = R.usedFor(t, a, air), limit = air ? a.fly : a.run;
  // a player's own move cannot pass the Run (move-limit.js, #115): this line is left for a Gamemaster's hand. Yards
  // the DM gave this Round (a sprint, a ruling) are the book's, not "past their Run"
  const given = moveBonus(td.flags?.world?.[MOVE_FLAG], now.combat ?? combat?.id);
  if (gone > limit + given + 0.5 && !t.told.has("far")) {
    t.told.add("far");
    out.push(`${who} has moved ${Math.round(t.moved)} yd this Turn. ${air ? `Flight ${a.fly} yd (Core p. 339)` : `Walk ${a.walk}, Run ${a.run} yd (Core p. 165)`}: settle it in words.`);
  }
  if (combat && fromBox) {
    const rec = engagedRecord(combat), left = [];
    for (const o of [...(td.parent?.tokens ?? [])]) {
      if (o.id === td.id || isGone(o) || isDown(o) || !foes(td, o) || t.told.has(`left:${o.id}`)) continue;
      const wasNear = R.inReach(fromBox, box(o), scaleOf(td.parent));
      if (!wasNear || inReach(td, o)) continue;
      if (!R.engagedWith(rec, td.id, num(combat.round), [o.id]).length) continue;
      t.told.add(`left:${o.id}`);
      left.push(o);
    }
    if (left.length) out.push(...leftWords(td, who, left));
  }
  return out;
}
// What leaving costs, by the numbers (npc-rules.js leaveCheck), and the line to write for it: asked in general the DM let a
// PC go for nothing (#173). Code takes nothing itself: the player may have spent their Action on it.
function leftWords(td, who, left) {
  const f = actorFacts(td.actor), pc = pcName(td);
  const foes = left.map((o) => ({ id: o.id, name: o.name, advantage: num(o.actor?.system?.status?.advantage?.value), size: o.actor?.system?.details?.size?.value }));
  const lv = R.leaveCheck({ mover: { ...f, name: td.name }, foes, how: { disengage: true } });
  if (lv.ok && lv.kind !== "disengage") return [];           // larger than all of them, or a Swarm: no Disengage is owed
  const them = foes.map((x) => x.name).join(" and "), one = foes.length === 1;
  const head = `${who} moved out of ${them}'s reach while Engaged with ${one ? "it" : "them"} (Advantage: ${pc} ${num(f.advantage)}, ${foes.map((x) => `${x.name} ${x.advantage}`).join(", ")}).`;
  if (lv.ok) {
    return [`${head} That is a Disengage and costs their Advantage (Core p. 165): write "> Do: advantage ${td.name}, ${lv.setAdvantage}", unless their Action went on an Opposed Dodge or Melee Test for it.`];
  }
  return [`${head} With no more Advantage than ${one ? "it has" : "each of them"}, leaving takes their Action (an Opposed Dodge or Melee Test), or is a Flee, and ${one ? "it" : "each"} attacks first ` +
    `(${foes.map((x) => `"> Attack: ${x.name} on ${td.name}, free"`).join(", ")}). Ask ${playerName(td) || pc} which, or have the token put back (Core p. 165).`];
}
function playerName(td) { try { const u = playersOf(td.actor).find((x) => x.active) ?? playersOf(td.actor)[0]; return u?.name ?? ""; } catch { return ""; } }

// ---------------------------------------------------------------- hooks (the table GM's client)
function onUpdateToken(td, changes, opts, userId) {
  if (!("x" in changes || "y" in changes || "hidden" in changes || foundryHas(changes, `flags.world.${FLAG}`))) return;
  const u = G()?.users?.get?.(userId);
  const by = opts?.malusNpc ? String(opts.malusNpc) : u?.name === "Claude" ? "dm" : u?.isGM ? "gm" : "other";
  // a step off a taken square (stack.js, #106) is nobody's doing: the roster's "by" stays as it was
  if ((("x" in changes || "y" in changes) && !opts?.malusStack) || "hidden" in changes) noteBy(td.id, by);
  if (tableGM()) rosterSoon();
  if (!("x" in changes || "y" in changes) || !tableGM()) return;
  if (!opts?.malusStack && takesPart(td)) deeds.did(fightOn(td.parent));
  if (!(isPCToken(td) || isLent(td))) return;
  const c = fightOn(td.parent);
  if (!c) return;
  if (opts?.malusHop) { prevPos.set(td.id, spotOf(td)); return; }   // a spell's one jump (hop.js, #214): no walk, and no leaving of a fight
  const prev = prevPos.get(td.id);
  const at = spotOf(td);
  prevPos.set(td.id, at);
  if (!prev) return;
  const fromBox = { ...box(td), x: prev.x, y: prev.y };
  const yards = Math.hypot(at.x - prev.x, at.y - prev.y) * yardsPerPx(td.parent);
  const passed = opts?.movement?.[td.id]?.passed?.distance;      // the walked path, when Foundry measured it
  for (const line of pcMoved(td, Number.isFinite(passed) && passed > 0 ? passed : yards, fromBox, { now: nowOf(c), combat: c })) {
    try { globalThis.DMHelperWatch?.say?.(line, sceneMode(td.parent)); } catch (e) { console.warn("Malus NPC | digest", e); }
  }
}
// somebody in the fight, or a vehicle, which has no line of its own on the tracker
const takesPart = (td) => td.actor?.type === "vehicle" || [...(fightOn(td.parent)?.combatants ?? [])].some((cb) => (cb.tokenId ?? cb.token?.id) === td.id);
const prevPos = new Map();
const foundryHas = (o, path) => { try { return globalThis.foundry?.utils?.hasProperty?.(o, path) ?? false; } catch { return false; } };
async function onUpdateCombat(c, changed) {
  if (!tableGM() || !("turn" in (changed ?? {}) || "round" in (changed ?? {}))) return;
  if (isFight(c)) deeds.turned(c);
  const td = c.combatant?.token;
  if (!td || isPCToken(td)) return;
  const st = stateOf(td) ?? {}, at = spotOf(td);
  try { await td.setFlag("world", FLAG, { ...st, turn: { ...nowOf(c), moved: 0, how: null, from: [at.x, at.y] } }); }
  catch (e) { console.warn("Malus NPC | tally", e); }
}
function tokenOfActor(actor, scene) {
  if (actor?.token) return actor.token;
  return [...(scene?.tokens ?? [])].find((t) => t.actorId === actor?.id) ?? null;
}
async function onMelee(info) {
  if (!tableGM()) return;
  const a = tokenOfActor(info?.attacker, info?.scene), b = tokenOfActor(info?.defender, info?.scene);
  try { await noteMelee(a, b, null); } catch (e) { console.warn("Malus NPC | Engaged record", e); }
  if (info?.free) { try { await noteFree(a, b); } catch (e) { console.warn("Malus NPC | free attack record", e); } }
}

export function initNPC() {
  globalThis.MalusNPC = {
    BUILD, rules: R, stateOf, setState, noteMelee, engagedWith, chargedThisTurn, tally, addMoved, turnSheet, sheetsFor,
    sheetFacts, actorFacts, allowanceOf, allowanceFor, runLine, ran, markRan, rosterOf, rosterSoon, noteBy, isPCToken, npcTokens, foes,
    inReach, apart, reachGap, moveLeft, aloft, gap, planMove, afterMove, putAway, bringBack, freshScene, noteFree, isGone, fightOn, isDown, isOut, engagedRecord,
    // Build 2: routines, hirelings, people who left, the walks' notes
    writeState, clockNow, helperJournal, hirelingOf, employerToken, routineOf, rememberLeaving, cameBack, personLine, personKey,
    noteWalk, walks, pcTokens, distYards, playersSceneNow,
    // the square grid build (2026-11-30): a scene's squares for reach, and a PC's move read as the hook reads it (tests)
    gridOf, pcMoved,
    alone: aloneFight, deeds,   // a fight no player character stands in (#226): fight-table.js wake, combat.js
  };
  const H = globalThis.Hooks;
  if (!H || !G()?.user?.isGM) return;
  H.on("updateToken", onUpdateToken);
  H.on("createToken", (td) => { prevPos.set(td.id, spotOf(td)); if (tableGM()) rosterSoon(); });
  H.on("deleteToken", () => { if (tableGM()) rosterSoon(); });
  H.on("updateCombat", onUpdateCombat);
  H.on("malusMeleeResolved", (info) => { const noted = onMelee(info); info?.waits?.push(noted); });   // the sheets wait for it
  H.on("canvasReady", () => { if (tableGM()) rosterSoon(true); });
  H.on("updateScene", (s, ch) => { if (ch?.active) shownAt.set(s.id, Date.now()); if (ch?.active && tableGM()) rosterSoon(true); });
  H.on("updateUser", (u, ch) => {
    if (!("viewedScene" in (ch ?? {})) || u.isGM) return;
    if (ch.viewedScene) shownAt.set(ch.viewedScene, Date.now());      // a map the players were pulled to is fresh too
    if (tableGM()) rosterSoon(true);
  });
  for (const s of G()?.scenes ?? []) for (const t of s.tokens ?? []) prevPos.set(t.id, spotOf(t));
  onStart(() => rosterSoon(true));
  console.log(`Malus NPC | ready (${BUILD})`);
}
