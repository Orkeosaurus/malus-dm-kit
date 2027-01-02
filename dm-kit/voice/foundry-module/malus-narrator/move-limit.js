// Malus Narrator: a player's character cannot be moved past its combat move (issue #115; brief
// project-files/briefs/combat-move-limit.md). Three parts:
//   - the count (decision D), every window: Foundry 14 records a fighter's path in a fight by itself (the token's
//     movement history, each waypoint with its cost) and clears EVERY fighter's at EVERY turn start
//     (Combat#_clearMovementHistoryOnStartTurn, a method made to be overridden). Here it clears only the fighter whose
//     Turn starts, so a path stands for the Round: until that fighter's own next Turn. The WFRP4e system's ruler
//     (green to Walk, yellow to Run, red past it) then shows the Round's path too.
//   - the wall (decisions A, B, C, E), every window: Foundry's preMoveToken runs on the window that started a move and
//     can only refuse it. A player's own move of their PC's token (or of the mount their PC rides) in a fight on a
//     battle map is refused when the Round's yards and this move's would pass the fighter's allowance (npc-rules.js:
//     Run, the Conditions' cuts, Core p. 165; off the ground a flier's Flight rating, #214), and that player alone sees one line with the yards left. A Gamemaster's
//     window is never held, but for the PC played from it when moved by hand. Code never picks where a PC stops and
//     never moves one: the whole move is refused (as the taken square is, #106).
//   - the DM's "> Do: yards" line (decision F), the table GM's window: a sprint's Run + SL, yards a ruling gives, or
//     the count started again. Extra yards sit on the PC's token (flag world.malusMove) until its next Turn starts.
//   - a vehicle on the ground (#131, vehicle.js): its driver's player drags it, and the way it goes is held to the pace of
//     its team and counted on the driver; nobody carried on it spends a yard of their own.
//   - the Move as a price (Furious Assault, Core p. 138, #179): is it still whole, and the mark that it is given away, on
//     any fighter's token, an NPC's too, until its next Turn (whole, spend; npc.js planMove reads the mark).
//   - an undo (Foundry's own) gives a move's yards back, for a player only until the tracker steps on (as before):
//     a later one is refused whole (preUpdateToken).
// Pure parts: move-limit-engine.js (tools/test/move-limit.test.mjs); the glue is proved in the PC step
// (dm-kit/build-test/move-limit/test-move-limit.mjs). Campaign-neutral: no scene, actor or player name here.
import * as E from "./move-limit-engine.js";
import { tableGM } from "./table.js";   // which window acts as the table (#135)
import { allowanceFor, allowanceOf, fightOn, isPCToken, tally } from "./npc.js";
import { battleMap, mountOf } from "./stack.js";
import { gmPC, isTutorialCopy, claimUserOf, isLent } from "./party.js";
import { groupLines } from "./group-turn.js";   // a spell's creatures act on one turn (#176)
import { isFight } from "./rounds-engine.js";

const MOD = "malus-narrator";
const SOCKET = `module.${MOD}`;
const G = () => globalThis.game;
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const r1 = (n) => Math.round(num(n) * 10) / 10;
const flagOf = (td) => { try { return td?.getFlag?.("world", E.FLAG) ?? td?.flags?.world?.[E.FLAG] ?? null; } catch { return td?.flags?.world?.[E.FLAG] ?? null; } };

// ---------------------------------------------------------------- the count (decision D)
// -> true when the override is in (or was already)
export function keepRoundHistory(cls = globalThis.CONFIG?.Combat?.documentClass) {
  const proto = cls?.prototype;
  const core = proto?._clearMovementHistoryOnStartTurn;
  if (typeof core !== "function") return false;
  if (core._malusMoveLimit) return true;
  const mine = async function (combatant, context) {
    // a fight only: the round counter outside a fight (#75) and anything else keep Foundry's own way
    if (!isFight(this) || !combatant || typeof this.clearMovementHistories !== "function") return core.call(this, combatant, context);
    const whose = groupLines(this, combatant);              // a summoned group's turn starts for all of them at once (#176)
    const out = await this.clearMovementHistories(whose);
    for (const cb of whose) await dropBonus(cb.token);      // yards the DM gave end with the path they were added to
    return out;
  };
  mine._malusMoveLimit = true;
  proto._clearMovementHistoryOnStartTurn = mine;
  return true;
}

// ---------------------------------------------------------------- whose yards a move spends
// A move of a PC's token spends that PC's yards; so does a move of the mount a PC rides. -> {pc, mount} | null
// A creature a player's spell called up spends its own (#176): it is held as their character is, by its own sheet.
// A vehicle a PC drives: {pc: the driver, vehicle}.
export function moverOf(td) {
  const scene = td?.parent;
  if (!scene) return null;
  if (globalThis.MalusVehicle?.isDriven?.(td)) { const d = globalThis.MalusAboard?.driver?.(td); return d && isPCToken(d) ? { pc: d, mount: null, vehicle: td } : null; }
  if (isLent(td)) return { pc: td, mount: null };
  if (isPCToken(td)) { const m = mountOf(td); return { pc: td, mount: m ? scene.tokens?.get?.(m) ?? null : null }; }
  const rider = [...(scene.tokens ?? [])].find((r) => r.id !== td.id && isPCToken(r) && mountOf(r) === td.id);
  return rider ? { pc: rider, mount: td } : null;
}
// the fight the PC is in: running on its map, the PC on its tracker
export function fightOf(pc) {
  const c = fightOn(pc?.parent);
  if (!c) return null;
  return [...(c.combatants ?? [])].some((x) => (x.tokenId ?? x.token?.id) === pc.id) ? c : null;
}
// is this the PC played from this Gamemaster window? (the Malus Narrator setting; in the sandbox, its copy or the one
// this login claimed)
function ownPC(actor) {
  try {
    if (claimUserOf(actor)?.id === G().user?.id) return true;
    const base = isTutorialCopy(actor) ? G().actors.get(actor.getFlag("world", "tutorialOf")) ?? actor : actor;
    const mine = gmPC();
    return !!mine && base.id === mine.id;
  } catch { return false; }
}
// A path's legs, each {yards, action}: its length as Foundry measures it on this map (the grid's diagonals as the
// ruler counts them) and the movement action it was made by. Foundry's own cost is not used (move-limit-engine.js).
// up: the leg began or ended off the ground (#214). flat: a flier's, whose climb and landing cost it no yards (Core p. 339
// counts what is flown across the map).
const heightOf = (w, td) => num(w?.elevation ?? td?._source?.elevation ?? td?.elevation, 0);
export function legsOf(td, waypoints, { flat = false } = {}) {
  const h = [...(waypoints ?? [])].map((w) => (flat ? { ...w, elevation: 0, up: heightOf(w, td) > 0 } : { ...w, up: heightOf(w, td) > 0 }));
  if (h.length < 2) return [];
  let m = null;
  try { m = td.measureMovementPath?.(h) ?? null; } catch { m = null; }
  const scene = td.parent, per = num(scene?.grid?.distance, 2) / (num(scene?.grid?.size, 100) || 100);
  return h.slice(1).map((w, i) => {
    const d = Number(m?.waypoints?.[i + 1]?.backward?.distance);
    return { yards: Number.isFinite(d) ? Math.max(0, d) : Math.hypot(num(w.x) - num(h[i].x), num(w.y) - num(h[i].y)) * per, action: w.action ?? "walk", up: w.up || h[i].up };
  });
}
// the legs of a token's recorded path: what it has moved since its own Turn began (the count, above)
export const historyLegs = (td, o) => legsOf(td, td?.movementHistory ?? td?._source?._movementHistory ?? [], o);
const flies = (al) => num(al?.fly) > 0;
// each leg by the height it was made at, for a mover that flies; anyone else's stays as Foundry has it
const flown = (legs, al) => (legs ?? []).map((l) => ({ ...l, action: E.actionAt(l.action, { flight: al?.fly, up: l.up }) }));
const amphibious = (actor) => { try { return [...(actor?.items ?? [])].some((i) => i.type === "trait" && !i.system?.disabled && /^amphibious\b/i.test(i.name)); } catch { return false; } };
const actionOf = (td, movement) => {
  const last = movement?.pending?.waypoints?.at?.(-1) ?? movement?.passed?.waypoints?.at?.(-1) ?? null;
  return last?.action ?? td?.movementAction ?? "walk";
};
// this move's own legs: the path about to be walked and what is still to come after it
function moveLegs(td, movement, { flat = false } = {}) {
  const from = movement?.origin ?? td?._source, mid = movement?.passed?.waypoints?.at?.(-1) ?? from;
  // a flier's climb on the way costs no yards here either (#214)
  const across = (s, at) => { const w = [...(s?.waypoints ?? [])]; return flat && at && w.length ? legsOf(td, [at, ...w], { flat }).reduce((n, l) => n + l.yards, 0) : num(s?.distance); };
  const leg = (s, at) => { const w = s?.waypoints?.at?.(-1); return { yards: Math.max(0, across(s, at)), action: w?.action ?? td?.movementAction ?? "walk", up: heightOf(null, td) > 0 || heightOf(w, td) > 0 }; };
  if (movement?.passed || movement?.pending) return [leg(movement.passed, from), leg(movement.pending, mid)].filter((l) => l.yards > 0);
  const o = movement?.origin ?? td?._source, d = movement?.destination;
  if (!o || !d) return [];
  return legsOf({ parent: td.parent, elevation: heightOf(null, td) }, [{ x: o.x, y: o.y }, { x: d.x, y: d.y, action: td?.movementAction ?? "walk" }]);
}

// Where a PC's movement stands this Round, in yards of one movement action. who: moverOf(); c: its fight;
// o: {action: the movement action to tell it in (walk), legs: this move's own, to add up as `pending`}
// -> {name, limit, base, bonus, why, spent, left, mounted, pending}
export function stateOf(who, c, o = {}) { const { exact, ...st } = measure(who, c, o); return st; }
function measure(who, c, o = {}) {
  if (who.vehicle) return measureDriven(who, c, o);
  const from = who.mount ?? who.pc;                       // a mounted PC goes by its mount's allowance (decision C)
  const al = allowanceFor(who.pc, from.actor), act = E.actionAt(o.action, { flight: al.fly, up: o.up ?? heightOf(null, from) > 0 }), opt = { action: act, amphibious: amphibious(from.actor) };
  const bonus = E.bonusOf(flagOf(who.pc), c?.id), all = E.limitOf(al, { ...opt, bonus, paid: E.paidOf(flagOf(who.pc), c?.id) });
  // one that stood up with its Move has only what a rule gives it on top (#176)
  const l = E.stoodOf(flagOf(who.pc), c?.id) ? { ...all, limit: all.bonus, base: 0, why: "it stood up with its Move" } : all;
  // a mount that is not on the tracker has no path of its own: its rider's counts, whichever token is moved. The yards a
  // vehicle carried the PC are not theirs; what they drove one is, as much of the Round as it took
  const flag = flagOf(who.pc), own = E.yardsIn(flown(historyLegs(who.pc, { flat: flies(al) }), al), al, opt) - E.yardsIn([{ yards: E.carriedOf(flag, c?.id), action: "walk" }], al, opt);
  const spent = Math.max(0, own) + droveOf(who.pc, c).share * E.reachOf(al, act, opt), pending = E.yardsIn(flown(o.legs, al), al, opt);
  return { name: who.pc.name, ...l, spent: r1(spent), left: r1(Math.max(0, l.limit - spent)), mounted: !!who.mount, pending: r1(pending), exact: { spent, pending } };
}

// The same for a vehicle's driver: the yards of its team's fastest pace, less the share of the Round the driver has walked.
// A boat has no Run: what its rower or steersman has walked comes off their Move. Its yards are those
// it would have made in still water (flow: the river's help or hindrance on this move)
function measureDriven(who, c, o = {}) {
  const paces = globalThis.MalusVehicle.pacesOf(who.vehicle), most = Math.max(0, ...Object.values(paces)), al = allowanceOf(who.pc.actor);
  const own = Math.max(0, E.yardsIn(historyLegs(who.pc), al) - E.carriedOf(flagOf(who.pc), c?.id)), of = globalThis.MalusVehicle.isBoat?.(who.vehicle) ? al.walk : al.run, walked = E.paidOf(flagOf(who.pc), c?.id) ? 1 : num(of) > 0 ? Math.min(1, own / of) : 0;
  const limit = r1(most * (1 - walked)), spent = droveOf(who.pc, c).yards, pending = (o.legs ?? []).reduce((n, l) => n + Math.max(0, num(l.yards)), 0) / (o.flow ?? 1);
  return { name: who.vehicle.name, limit, base: r1(most), bonus: 0, why: null, spent: r1(spent), left: r1(Math.max(0, limit - spent)), mounted: false, paces, pending: r1(pending), exact: { spent, pending } };
}

// the river's share in a boat's move (vehicle.js flowOf): 1 on land, on still water and across the stream
const flowOf = (v, m) => num(globalThis.MalusVehicle.flowOf?.(v, m?.origin ?? v._source ?? v, m?.destination), 1) || 1;

// ---------------------------------------------------------------- driving and being carried (vehicle.js, aboard.js: #131)
// This window's own count of what a driver has driven, for the moment before the table's window has written it: the
// driver's player may drag again at once. It ends with the driver's flag, at their next Turn.
const drivenHere = new Map();         // the driver's token id -> {combat, yards, share}
// what this driver has driven since their Turn began -> {yards, share, test}. kept: only what the table's window wrote
export function droveOf(td, c, { kept = false } = {}) {
  const d = E.droveOf(flagOf(td), c?.id), h = kept ? null : drivenHere.get(td?.id);
  return h && h.combat === c?.id && h.yards > d.yards ? { ...d, yards: h.yards, share: h.share } : d;
}
export const drove = (td, c, d) => td.setFlag("world", E.FLAG, E.droveAfter(flagOf(td), c.id, d));
// a move a vehicle makes of someone's token (go): what Foundry adds to their path by it is not their own movement
export async function carried(td, go) {
  const c = isPCToken(td) ? fightOf(td) : null, flat = c ? flies(allowanceFor(td)) : false, yards = () => historyLegs(td.parent?.tokens?.get?.(td.id) ?? td, { flat }).reduce((n, l) => n + l.yards, 0);
  if (!c) return go();
  const before = yards(), out = await go(), more = yards() - before;
  if (more > 0.05) await td.setFlag("world", E.FLAG, E.carriedAfter(flagOf(td), c.id, more));
  return out;
}

// ---------------------------------------------------------------- the Move as a price (Furious Assault, #179)
// Has this fighter its Move of the Round still whole? A step, a charge, getting on or off a mount (the token is moved),
// a vehicle driven: each has used it. td: any token on the fight's tracker
export function whole(td) {
  const c = fightOf(td), flag = flagOf(td);
  if (!c) return false;
  const al = allowanceFor(td);
  return E.moveWhole({ a: al, legs: historyLegs(td, { flat: flies(al) }), carried: E.carriedOf(flag, c.id), drove: droveOf(td, c).yards, tally: tally(td).moved, paid: E.paidOf(flag, c.id) || E.stoodOf(flag, c.id) });
}
export async function spend(td) {
  const c = fightOf(td);
  if (c) await td.setFlag("world", E.FLAG, E.paidAfter(flagOf(td), c.id));
}

// ---------------------------------------------------------------- the wall (every window)
const hooks = { preMove: 0, judged: 0, last: null, refused: [], patched: false };
const movedAt = new Map();            // PC token id -> this window's clock at its last move (not an undo)
let stepAt = 0;                       // this window's clock when a fight's tracker last stepped
let toldAt = 0, toldLine = "";
function tell(line) {
  const now = Date.now();
  if (line === toldLine && now - toldAt < 1500) return;      // an arrow key held down: one line, not ten
  toldAt = now; toldLine = line;
  try { globalThis.ui?.notifications?.info?.(line); } catch {}
}
// the verdict on this window's user making this move: {held, ...state, ok, line?} | null (not held)
export function judge(td, movement, operation, user = G()?.user) {
  const who = moverOf(td);
  if (!who || globalThis.MalusAboard?.notWalk?.(td, movement?.destination)) return null;   // a seat, or the vehicle's own move: judged as that
  const c = fightOf(who.pc);
  const method = movement?.method ?? operation?.movement?.[td.id]?.method ?? operation?.method;
  const gm = !!user?.isGM;
  const held = E.held({ fight: !!c, battleMap: battleMap(td.parent), pc: true, gm, claude: user?.name === "Claude", ownPC: gm ? ownPC(who.pc.actor) : false, method });
  if (!held) return null;
  const { exact, ...st } = measure(who, c, { action: actionOf(td, movement), up: heightOf(movement?.destination, td) > 0, legs: moveLegs(td, movement, { flat: !who.vehicle && flies(allowanceFor(who.pc, (who.mount ?? who.pc).actor)) }), flow: who.vehicle ? flowOf(who.vehicle, movement) : 1 });
  const v = E.verdict({ name: st.name, limit: st.limit, spent: exact.spent, pending: exact.pending, why: st.why });
  if (who.vehicle && !v.ok) v.line = `${v.line} ${globalThis.MalusVehicle.paceWords(who.vehicle, st.paces)}.`;
  return { held, method: method ?? null, ...st, ...v };
}
function onPreMove(td, movement, operation) {
  hooks.preMove++;
  let v = null;
  try { v = judge(td, movement, operation); } catch (e) { console.warn("Malus move limit | verdict", e); return undefined; }
  if (!v) return undefined;
  hooks.judged++;
  hooks.last = { token: td.name, at: Date.now(), ok: v.ok, held: v.held, method: v.method, spent: v.spent, pending: v.pending, limit: v.limit };
  if (v.ok) return undefined;
  hooks.refused.push({ token: td.name, name: v.name, line: v.line, method: v.method, spent: v.spent, pending: v.pending, limit: v.limit, left: v.left, at: Date.now() });
  if (hooks.refused.length > 20) hooks.refused.shift();
  tell(v.line);
  return false;
}

// A player's undo of a move made before the tracker last stepped is refused, here and not in preMoveToken: a pre-move
// refusal only takes the place out of an undo's update and lets its rewritten path through (v14.370 token.mjs, "delete
// changed[k]" for the movement fields alone), which would hand the yards back with the token left standing. Refusing
// the whole update keeps path and place together. (PC step 2026-12-17, check 4.)
function onPreUpdate(td, changed, options) {
  if (options?.isUndo !== true) return undefined;
  try {
    const user = G()?.user;
    if (!user || user.isGM) return undefined;
    const who = moverOf(td), c = who ? fightOf(who.pc) : null;
    if (!c || !battleMap(td.parent) || !E.undoStale({ movedAt: movedAt.get(who.pc.id), stepAt })) return undefined;
    const line = E.undoLine(who.pc.name);
    hooks.refused.push({ token: td.name, name: who.pc.name, line, method: "undo", at: Date.now() });
    if (hooks.refused.length > 20) hooks.refused.shift();
    tell(line);
    return false;
  } catch (e) { console.warn("Malus move limit | undo", e); return undefined; }
}

// ---------------------------------------------------------------- the DM's "> Do: yards" line (the table GM's window)
// td: the token the line named; a: {sprint: SL} | {by: N} | {again: true}. -> the line's answer
export async function yards(td, a = {}) {
  const who = moverOf(td);
  if (!who) return `refused: ${td?.name ?? "that"} is not a player character's token: an NPC's moves are yours to make ("> Move:")`;
  const c = fightOf(who.pc);
  if (!c) return `refused: a PC's movement is only counted in a fight, and ${who.pc.name} is in none on this map`;
  const from = who.mount ?? who.pc, al = allowanceFor(who.pc, from.actor);
  if (a.again) {
    drivenHere.delete(who.pc.id);
    try { await who.pc.clearMovementHistory?.(); } catch (e) { return `failed: ${who.pc.name}'s path could not be cleared (${e?.message ?? e})`; }
    try { if (flagOf(who.pc)) await who.pc.unsetFlag("world", E.FLAG); } catch (e) { console.warn("Malus move limit | flag", e); }
    return E.againLine({ name: who.pc.name, limit: stateOf(who, c).limit });
  }
  if (al.move === "none") return `refused: ${who.pc.name} cannot move this Turn (${al.notes.join("; ")})`;
  let add, sprint = null;
  if (a.sprint !== undefined && a.sprint !== null) {
    if (al.action === false) return `refused: a sprint is the Action, and ${who.pc.name} has none this Turn (${al.notes.join("; ")})`;
    sprint = Math.trunc(num(a.sprint));
    add = E.sprintYards(al.run, sprint);
  } else add = Math.max(0, num(a.by));
  if (!(add > 0)) return sprint === null ? "failed: no yards to give" : `ok: ${who.pc.name}'s sprint comes to nothing (Run ${al.run} yd and ${sprint} SL)`;
  try { await who.pc.setFlag("world", E.FLAG, E.bonusAfter(flagOf(who.pc), c.id, add)); }
  catch (e) { return `failed: the yards could not be kept on ${who.pc.name}'s token (${e?.message ?? e})`; }
  return E.gaveLine({ name: who.pc.name, yards: add, sprint, run: al.run, left: stateOf(who, c).left });
}
// A summoned group's hands (summon-fight.js, #176): a free Move's yards, and a Move spent on standing up. -> were they kept?
export async function free(td, yardsMore) {
  const c = fightOf(td);
  if (c && yardsMore > 0) await td.setFlag("world", E.FLAG, E.bonusAfter(flagOf(td), c.id, yardsMore));
  return !!c;
}
export async function stood(td) {
  const c = fightOf(td);
  if (c) await td.setFlag("world", E.FLAG, E.stoodAfter(flagOf(td), c.id));
  return !!c;
}
// a PC's extra yards end where its path is cleared (its own next Turn's start: keepRoundHistory), and with the fight
async function dropBonus(td) {
  try { if (td && flagOf(td)) await td.unsetFlag("world", E.FLAG); } catch (e) { console.warn("Malus move limit | flag", e); }
}
function onMoveToken(td, movement, operation) {
  if ((movement?.method ?? null) === "undo") return;
  const who = moverOf(td);
  if (!who) return;
  movedAt.set(who.pc.id, Date.now());
  const c = who.vehicle && ![operation, movement].some((o) => o?.malusAboard) ? fightOf(who.pc) : null, yards = who.vehicle ? num(movement?.passed?.distance) / flowOf(who.vehicle, movement) : 0;
  if (!c || !(yards > 0)) return;
  const was = droveOf(who.pc, c), run = Math.max(0.1, num(globalThis.MalusVehicle.runOf?.(td), 0));
  drivenHere.set(who.pc.id, { combat: c.id, yards: r1(was.yards + yards), share: Math.min(1, (was.yards + yards) / run) });
}
function onUpdateCombat(c, changed) {
  if (!isFight(c)) return;
  if ("turn" in (changed ?? {}) || "round" in (changed ?? {})) { stepAt = Date.now(); drivenHere.delete(c.combatant?.tokenId ?? c.combatant?.token?.id); }
  // the round counter became the fight ("> Combat: start" on it): what was walked while it counted is not the fight's
  const f = changed?.flags?.[MOD];
  if (tableGM() && f && "counter" in f && !f.counter) Promise.resolve(c.clearMovementHistories?.()).catch((e) => console.warn("Malus move limit | takeover", e));
}
function onDeleteCombat(c) {
  if (!tableGM()) return;
  for (const cb of c?.combatants ?? []) dropBonus(cb.token);
}

// ---------------------------------------------------------------- the PC step's questions
// The table's window has no debug port, so the PC test asks over the socket, from the hidden Claude login only (as
// hands.js): "state" (this build, the override, what was refused), or "judge" a move of a token as this window's user
// would make it by `how` (dragging | keyboard | api), without moving anything.
export function ask(q = {}) {
  let did = null;
  try {
    const td = q.token ? G().scenes?.get?.(q.scene)?.tokens?.get?.(q.token) : null;
    if (q.op === "judge") {
      if (!td) did = { error: "no such token" };
      else {
        const per = num(td.parent?.grid?.distance, 2) / num(td.parent?.grid?.size, 100);
        const d = Math.hypot(num(q.x) - num(td._source?.x ?? td.x), num(q.y) - num(td._source?.y ?? td.y)) * per;
        const v = judge(td, { method: q.how, passed: { cost: d, distance: d }, pending: { cost: 0, distance: 0 } }, {});
        did = v ? { held: v.held, ok: v.ok, line: v.line ?? null, limit: v.limit, spent: v.spent, pending: v.pending } : { held: null };
      }
    } else if (td) { const who = moverOf(td), c = who ? fightOf(who.pc) : null; did = who ? { ...stateOf(who, c), fight: !!c } : { pc: false }; }
  } catch (e) { did = { error: String(e?.message ?? e) }; }
  return { id: q.id ?? null, build: E.BUILD, user: G().user?.name ?? null, patched: hooks.patched, refused: hooks.refused.slice(-8), did };
}

export function initMoveLimit(H = globalThis.Hooks) {
  if (!H || initMoveLimit.done) return globalThis.MalusMoveLimit;
  initMoveLimit.done = true;
  try { hooks.patched = keepRoundHistory(); } catch (e) { console.warn("Malus move limit | the Round's history", e); }
  if (!hooks.patched) console.warn("Malus move limit | Foundry's turn-start clearing was not found: a PC's yards count from the last tracker step only");
  H.on("preMoveToken", onPreMove);
  H.on("preUpdateToken", onPreUpdate);
  H.on("moveToken", onMoveToken);
  H.on("updateCombat", onUpdateCombat);
  H.on("deleteCombat", onDeleteCombat);
  try {
    G().socket?.on?.(SOCKET, (m) => {
      if (m?.moveLimitAsk && tableGM() && G().users?.get?.(m.moveLimitAsk.from)?.name === "Claude") {
        try { G().socket.emit(SOCKET, { moveLimitState: ask(m.moveLimitAsk) }); } catch (e) { console.warn("Malus move limit | test", e); }
      }
    });
  } catch (e) { console.warn("Malus move limit | socket", e); }
  globalThis.MalusMoveLimit = {
    build: E.BUILD, get patched() { return hooks.patched; }, yards, ask, carried, whole, spend, free, stood,
    // where a token's PC stands this Round: {name, limit, base, bonus, why, spent, left, mounted, fight} | null
    state: (td) => { const who = moverOf(td); if (!who) return null; const c = fightOf(who.pc); return { ...stateOf(who, c), fight: !!c }; },
    hooks: () => ({ preMove: hooks.preMove, judged: hooks.judged, last: hooks.last }),
    refused: () => hooks.refused.slice(),
  };
  console.log(`Malus DM | combat move limit ready (${E.BUILD})`);
  return globalThis.MalusMoveLimit;
}

// for tools/test/move-limit.test.mjs (Foundry mocks)
export const _test = { onPreMove, onPreUpdate, onMoveToken, onUpdateCombat, onDeleteCombat, hooks };
