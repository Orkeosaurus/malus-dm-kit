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
//     Run, the Conditions' cuts, Core p. 165), and that player alone sees one line with the yards left. A Gamemaster's
//     window is never held, but for the PC played from it when moved by hand. Code never picks where a PC stops and
//     never moves one: the whole move is refused (as the taken square is, #106).
//   - the DM's "> Do: yards" line (decision F), the table GM's window: a sprint's Run + SL, yards a ruling gives, or
//     the count started again. Extra yards sit on the PC's token (flag world.malusMove) until its next Turn starts.
// Pure parts: move-limit-engine.js (tools/test/move-limit.test.mjs); the glue is proved in the PC step
// (dm-kit/build-test/move-limit/test-move-limit.mjs). Campaign-neutral: no scene, actor or player name here.
import * as E from "./move-limit-engine.js";
import { allowanceOf, fightOn, isPCToken } from "./npc.js";
import { battleMap, mountOf } from "./stack.js";
import { gmPC, isTutorialCopy, claimUserOf } from "./party.js";
import { isFight } from "./rounds-engine.js";

const MOD = "malus-narrator";
const SOCKET = `module.${MOD}`;
const G = () => globalThis.game;
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const tableGM = () => (G()?.users?.find?.((u) => u.active && u.isGM && u.name !== "Claude") ?? G()?.users?.activeGM)?.isSelf;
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
    return this.clearMovementHistories([combatant]);
  };
  mine._malusMoveLimit = true;
  proto._clearMovementHistoryOnStartTurn = mine;
  return true;
}

// ---------------------------------------------------------------- whose yards a move spends
// A move of a PC's token spends that PC's yards; so does a move of the mount a PC rides. -> {pc, mount} | null
export function moverOf(td) {
  const scene = td?.parent;
  if (!scene) return null;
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
// the yards on a token's recorded path, as Foundry sums them for a move (each waypoint's cost); its length where a
// waypoint has no cost
export function historyYards(td) {
  const h = td?.movementHistory ?? td?._source?._movementHistory ?? [];
  if (!h.length) return 0;
  let cost = 0;
  for (const w of h) cost += w.cost === null || w.cost === undefined ? Infinity : Number(w.cost);
  if (Number.isFinite(cost)) return Math.max(0, cost);
  try { return E.yardsOf({ distance: td.measureMovementPath(h)?.distance }); } catch { return 0; }
}
const amphibious = (actor) => { try { return [...(actor?.items ?? [])].some((i) => i.type === "trait" && !i.system?.disabled && /^amphibious\b/i.test(i.name)); } catch { return false; } };
const actionOf = (td, movement) => {
  const last = movement?.pending?.waypoints?.at?.(-1) ?? movement?.passed?.waypoints?.at?.(-1) ?? null;
  return last?.action ?? td?.movementAction ?? "walk";
};
// this move's own yards: the path about to be walked and what is still to come after it
function pendingYards(td, movement) {
  if (movement?.passed || movement?.pending) return E.yardsOf(movement.passed) + E.yardsOf(movement.pending);
  const o = movement?.origin ?? td?._source, d = movement?.destination;
  if (!o || !d) return 0;
  const scene = td.parent, per = num(scene?.grid?.distance, 2) / num(scene?.grid?.size, 100);
  return Math.hypot(num(d.x) - num(o.x), num(d.y) - num(o.y)) * per;
}

// Where a PC's movement stands this Round. who: moverOf(); c: its fight; o: {action, spent}
// -> {name, limit, base, bonus, why, spent, left, mounted}
export function stateOf(who, c, o = {}) {
  const from = who.mount ?? who.pc;                       // a mounted PC goes by its mount's allowance (decision C)
  const l = E.limitOf(allowanceOf(from.actor), { action: o.action, amphibious: amphibious(from.actor), bonus: E.bonusOf(flagOf(who.pc), c?.id) });
  const spent = o.spent ?? historyYards(who.pc);
  return { name: who.pc.name, ...l, spent: Math.round(spent * 10) / 10, left: Math.round(Math.max(0, l.limit - spent) * 10) / 10, mounted: !!who.mount };
}

// ---------------------------------------------------------------- the wall (every window)
const hooks = { preMove: 0, judged: 0, last: null, refused: [], patched: false };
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
  if (!who) return null;
  const c = fightOf(who.pc);
  const method = movement?.method ?? operation?.movement?.[td.id]?.method ?? operation?.method;
  const gm = !!user?.isGM;
  const held = E.held({ fight: !!c, battleMap: battleMap(td.parent), pc: true, gm, claude: user?.name === "Claude", ownPC: gm ? ownPC(who.pc.actor) : false, method });
  if (!held) return null;
  // the moved token's own history comes with the move; a mount that is not on the tracker has none: its rider's counts
  const spent = td.id === who.pc.id && movement?.history?.recorded ? E.yardsOf(movement.history.recorded) : historyYards(who.pc);
  const st = stateOf(who, c, { action: actionOf(td, movement), spent });
  const pending = pendingYards(td, movement);
  return { held, method: method ?? null, pending: Math.round(pending * 10) / 10, ...st, ...E.verdict({ name: st.name, limit: st.limit, spent, pending, why: st.why }) };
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

// ---------------------------------------------------------------- the DM's "> Do: yards" line (the table GM's window)
// td: the token the line named; a: {sprint: SL} | {by: N} | {again: true}. -> the line's answer
export async function yards(td, a = {}) {
  const who = moverOf(td);
  if (!who) return `refused: ${td?.name ?? "that"} is not a player character's token: an NPC's moves are yours to make ("> Move:")`;
  const c = fightOf(who.pc);
  if (!c) return `refused: a PC's movement is only counted in a fight, and ${who.pc.name} is in none on this map`;
  const from = who.mount ?? who.pc, al = allowanceOf(from.actor);
  if (a.again) {
    try { await who.pc.clearMovementHistory?.(); } catch (e) { return `failed: ${who.pc.name}'s path could not be cleared (${e?.message ?? e})`; }
    try { if (flagOf(who.pc)) await who.pc.unsetFlag("world", E.FLAG); } catch (e) { console.warn("Malus move limit | flag", e); }
    return E.againLine({ name: who.pc.name, limit: stateOf(who, c, { spent: 0 }).limit });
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
// a PC's extra yards end when its own next Turn starts (the path is cleared then too), and with the fight
async function dropBonus(td) {
  try { if (td && flagOf(td)) await td.unsetFlag("world", E.FLAG); } catch (e) { console.warn("Malus move limit | flag", e); }
}
function onUpdateCombat(c, changed) {
  if (!tableGM() || !("turn" in (changed ?? {}) || "round" in (changed ?? {})) || !isFight(c)) return;
  dropBonus(c.combatant?.token);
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
    build: E.BUILD, get patched() { return hooks.patched; }, yards, ask,
    // where a token's PC stands this Round: {name, limit, base, bonus, why, spent, left, mounted, fight} | null
    state: (td) => { const who = moverOf(td); if (!who) return null; const c = fightOf(who.pc); return { ...stateOf(who, c), fight: !!c }; },
    hooks: () => ({ preMove: hooks.preMove, judged: hooks.judged, last: hooks.last }),
    refused: () => hooks.refused.slice(),
  };
  console.log(`Malus DM | combat move limit ready (${E.BUILD})`);
  return globalThis.MalusMoveLimit;
}

// for tools/test/move-limit.test.mjs (Foundry mocks)
export const _test = { onPreMove, onUpdateCombat, hooks };
