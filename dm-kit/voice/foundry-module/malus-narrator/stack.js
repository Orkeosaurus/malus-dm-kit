// Malus Narrator: two tokens never share a square (token stacking, issue #106; brief
// project-files/briefs/token-stacking.md). Three parts:
//   - every window, a player's own move (decision B): Foundry's preMoveToken runs on the window that started the move,
//     before anything changes, and can only refuse it. A player (never a GM) who drops a token on a square where a
//     token they can see is standing is refused, and that player alone sees one line ("<name> is standing there.").
//     Only the end counts: walking through anyone is as free as ever. A hidden NPC's square is allowed (a refusal
//     would give it away), and so is a body's, a mount's and a cart's. A practice player is a player.
//   - the watcher (decision C), on the window that runs the routines (the table's Gamemaster window, else the Claude
//     login): when a token is made, a move of it has finished, it is shown, its size changes or a body stands up, and
//     it is stacked, the Scene Maker's `unstack` makes the NPC step to the nearest free square (the placement engine's
//     plan; its moves carry the option malusStack, so nothing reads them as the NPC acting). A player's token is never
//     moved: two PCs are told, a PC on a hidden NPC is the DM's to know. The DM hears each quietly, on the digest.
//   - the look (decision D): the whole map once when a battle map becomes the players' map, at a fight's start
//     (combat.js), after a sandbox reset and a map rebuild; and what is drawn on top (decision F): a player's token
//     above every NPC, the living above a body, a rider above its mount, anyone above the cart they ride.
// Never on a travel map, a town map or the GM screen (travel.js keeps its ring there).
// The rule itself is dm-kit/foundry/placement.js's (stacked, mayShare, stackPlan): fetched here as the Scene Maker
// fetches it. Pure parts: stack-engine.js (tools/test/stack.test.mjs); the glue is proved in the PC step
// (dm-kit/build-test/token-stacking/test-stacking.mjs). Campaign-neutral: no scene, actor or player name here.
import * as E from "./stack-engine.js";
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { playersOf, gmPC, gmUser, isTutorialCopy } from "./party.js";
import { sceneSpace } from "./space.js";

const MOD = "malus-narrator";
const SOCKET = `module.${MOD}`;
const G = () => globalThis.game;
const SETTLE_MS = 400;          // after the last change on a map, before the watcher looks
const WALK_MS = 500;            // a walk still playing: look again this much later
const WALK_TRIES = 30;
const tableGM = () => (G()?.users?.find?.((u) => u.active && u.isGM && u.name !== "Claude") ?? G()?.users?.activeGM)?.isSelf;
const sceneMode = (scene) => (scene?.getFlag?.("world", "tutorial") ? "tutorial" : "campaign");

// ---------------------------------------------------------------- the rule (placement.js, as the Scene Maker loads it)
let P = null, loading = null;
async function loadRule() {
  if (P) return P;
  if (globalThis.MalusPlacement?.stacked) return (P = globalThis.MalusPlacement);
  loading = loading ?? (async () => {
    const r = await fetch(`worlds/${G().world.id}/dm-helper/placement.js?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) throw new Error(`placement.js not found (${r.status})`);
    const had = globalThis.MalusPlacement;
    new Function(await r.text())();          // sets globalThis.MalusPlacement
    const got = globalThis.MalusPlacement;
    if (had?.loadedAt && !got.loadedAt) got.loadedAt = had.loadedAt;
    if (!got?.stacked) throw new Error("placement.js has no stacking rule (an old copy is deployed)");
    return got;
  })();
  try { P = await loading; } catch (e) { console.warn("Malus stack | the rule did not load", e); } finally { loading = null; }
  return P;
}

// ---------------------------------------------------------------- a map and its tokens as the rule wants them
const flagOf = (doc, scope, key) => { try { return doc?.getFlag?.(scope, key) ?? doc?.flags?.[scope]?.[key]; } catch { return doc?.flags?.[scope]?.[key]; } };
export function battleMap(scene) {
  if (!scene) return false;
  if (flagOf(scene, "world", "travel") || flagOf(scene, "world", "gmScreen") || /^GM Screen\b/i.test(String(scene.name ?? ""))) return false;
  const sm = flagOf(scene, "world", "sceneMaker") ?? {};
  return !(sm.journey || sm.town);
}
const gridOf = (scene) => (Number(scene?.grid?.type) === 1 ? { square: true, size: Number(scene.grid.size) || 100, x: 0, y: 0 } : null);
const isPlayerToken = (td) => { const a = G()?.actors?.get?.(td.actorId) ?? td.actor; return !!a && !a.getFlag?.("world", "fallen") && (a.type === "character" || !!a.hasPlayerOwner); };
function isBody(td) {
  if (isPlayerToken(td)) return false;
  try {
    const a = td.actor;
    if (a?.hasCondition?.("dead") || a?.statuses?.has?.("dead")) return true;
    return [...(G()?.combats ?? [])].some((c) => [...(c.combatants ?? [])].some((cb) => cb.tokenId === td.id && cb.defeated));
  } catch { return false; }
}
// where a token stands: the end of its walk while one is still playing
function standAt(td) {
  try {
    const m = td.movement, last = m?.state === "pending" ? (m.pending?.waypoints?.at?.(-1) ?? m.destination ?? null) : null;
    if (last && Number.isFinite(Number(last.x)) && Number.isFinite(Number(last.y))) return { x: Number(last.x), y: Number(last.y) };
  } catch {}
  // the saved place, not the drawn one: a window that is not on screen plays no walk, and there the document's own x
  // and y stay where the walk began (the PC step's fourth run: Dustin's Gamemaster window, behind another, saw a
  // player's token a square short). watch.js reads a move the same way.
  return { x: Number(td._source?.x ?? td.x) || 0, y: Number(td._source?.y ?? td.y) || 0 };
}
// at: the token's top-left corner, when it is not where the document has it (the end of a move not made yet)
// The mount a token's rider sits on, as WFRP4e 10.1.2 keeps it (read in the PC step, 2026-12-13): the rider's ACTOR has
// system.status.mount {id, mounted, isToken, tokenData: {scene, token}}: a token of this scene when isToken, else the
// mount's actor id (then its token on this scene). A token flag wfrp4e.mount is read too. -> the mount's token id | null
export function mountOf(td) {
  const scene = td?.parent, has = (id) => (id && id !== td.id && scene?.tokens?.get?.(id) ? id : null);
  try {
    const flag = has(td.flags?.wfrp4e?.mount);
    if (flag) return flag;
    const m = td.actor?.system?.status?.mount;
    if (!m?.mounted) return null;
    if (m.isToken) return m.tokenData?.scene === scene?.id ? has(m.tokenData?.token) : null;
    const t = m.id ? [...(scene?.tokens ?? [])].find((o) => o.id !== td.id && o.actorId === m.id) : null;
    return t?.id ?? null;
  } catch { return null; }
}
export function dataOf(td, at = null) {
  const S = Number(td.parent?.grid?.size) || 100, w = (Number(td.width) || 1) * S, h = (Number(td.height) || 1) * S, p = at ?? standAt(td);
  const rides = mountOf(td);
  return { id: td.id, name: td.name, x: p.x + w / 2, y: p.y + h / 2, w, h, pc: isPlayerToken(td), hidden: !!td.hidden,
    gone: !!td.flags?.world?.malusState?.gone, body: isBody(td), vehicle: (G()?.actors?.get?.(td.actorId) ?? td.actor)?.type === "vehicle",
    rides, ...((Number(td._source?.elevation ?? td.elevation) || 0) > 0 ? { up: true } : {}),   // skycraft (#111 Build 3): the air and the ground
    ...(td.flags?.world?.malusAboard?.craft ? { aboard: td.flags.world.malusAboard.craft } : {}), ...(td.flags?.world?.malusTeam ? { fixed: true } : {}) };
}
// a rider stands on its mount's squares (mounts #111: placement.js pairUp; an older placement.js without it: as before)
const paired = (list, moved = null) => (P?.pairUp ? P.pairUp(list, moved) : list);
const pairsOn = (scene) => {
  if (!P) return null;
  const list = paired([...(scene.tokens ?? [])].map((t) => dataOf(t))), grid = gridOf(scene), out = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (P.stacked(list[i], list[j], grid)) out.push([list[i], list[j]]);
  return out;
};

// ---------------------------------------------------------------- a player's own move (every window; decision B)
const hooks = { preMove: 0, preUpdate: 0, lastEnd: null, refused: [], told: [] };
// does this window show that token to its user?
export function seenHere(o) {
  if (o.hidden) return false;
  try { if (globalThis.canvas?.scene?.id === o.parent?.id && o.object) return o.object.visible !== false; } catch {}
  return true;
}
// the verdict on this user's token ending with its top-left corner at `end`: {refuse: name} | {ok, hidden} | null (not judged)
export function verdict(td, end) {
  const scene = td?.parent;
  if (!P || !scene || !battleMap(scene)) return null;
  const all = paired([dataOf(td, { x: Number(end.x), y: Number(end.y) }), ...[...(scene.tokens ?? [])].filter((o) => o.id !== td.id).map((o) => ({ ...dataOf(o), seen: seenHere(o) }))], td.id);
  // a mount dragged with its rider on: the rider comes along (mount.js), so it is no one standing there
  const others = all.slice(1).filter((o) => o.rides !== td.id);
  return E.dropVerdict(P, all[0], others, gridOf(scene));
}
// the name of the one standing where this user's token would end, or null: for a practice player's own check
export const wouldRefuse = (td, end) => (G()?.user?.isGM ? null : verdict(td, end)?.refuse ?? null);
function judge(td, end, how) {
  hooks.lastEnd = { how, x: Number(end?.x), y: Number(end?.y), at: Date.now() };
  if (G()?.user?.isGM) return undefined;                     // the Gamemaster's own hand is never refused
  let v = null;
  try { v = verdict(td, end); } catch (e) { console.warn("Malus stack | verdict", e); }
  if (!v?.refuse) return undefined;
  const line = E.refusedLine(v.refuse);
  hooks.refused.push({ token: td.name, name: v.refuse, line, how, at: Date.now() });
  if (hooks.refused.length > 20) hooks.refused.shift();
  try { globalThis.ui?.notifications?.info?.(line); } catch {}
  return false;
}
// the end of a move as preMoveToken gets it: the last waypoint still to come, else its destination
function endOfMove(td, movement) {
  const w = movement?.pending?.waypoints;
  const last = (Array.isArray(w) && w.length ? w[w.length - 1] : null) ?? movement?.destination ?? null;
  return last && Number.isFinite(Number(last.x)) && Number.isFinite(Number(last.y)) ? { x: Number(last.x), y: Number(last.y) } : null;
}
function onPreMove(td, movement) {
  hooks.preMove++;
  const end = endOfMove(td, movement);
  if (end && globalThis.MalusAboard?.notWalk?.(td, end)) return undefined;   // another seat, or the vehicle driven by its driver's token (#131)
  return end ? judge(td, end, "preMoveToken") : undefined;
}
// the fall-back, only for a Foundry in which preMoveToken never fires: a plain change of x and y
function onPreUpdate(td, changes) {
  if (!("x" in (changes ?? {}) || "y" in (changes ?? {}))) return undefined;
  hooks.preUpdate++;
  if (hooks.preMove > 0) return undefined;
  return judge(td, { x: changes.x ?? td._source?.x ?? td.x, y: changes.y ?? td._source?.y ?? td.y }, "preUpdateToken");
}

// ---------------------------------------------------------------- telling (the watcher's window)
const toldKeys = new Set();
const once = (key) => { if (toldKeys.has(key)) return false; toldKeys.add(key); if (toldKeys.size > 300) toldKeys.delete(toldKeys.values().next().value); return true; };
const posKey = (scene, id) => { const t = scene.tokens?.get?.(id); return t ? `${t._source?.x ?? t.x},${t._source?.y ?? t.y}` : ""; };
const log = [], said = [], trace = [];
// what the watcher did, newest last (the PC test asks for it: this window has no debug port)
const note = (what, more = {}) => { trace.push({ at: Date.now(), what, ...more }); if (trace.length > 40) trace.shift(); };
// a line for the DM's digest; kept here and sent to the other windows too, so the PC test can read it from any login
const say = (scene, line) => {
  // only the table's Gamemaster window sends the digest (watch.js flush): from any other window (the Scene Maker run
  // on the Claude login) the line is handed to that window over the socket
  const mine = !!tableGM(), mode = sceneMode(scene);
  if (mine) { try { globalThis.DMHelperWatch?.say?.(line, mode); } catch (e) { console.warn("Malus stack | digest", e); } }
  const e = { scene: scene.name, line, at: Date.now(), ...(mine ? {} : { push: mode }) };
  said.push(e);
  if (said.length > 30) said.shift();
  try { G().socket.emit(SOCKET, { stackSaid: e }); } catch {}
};
function event(scene, ev) {
  const e = { scene: scene.name, ...ev };
  log.push({ at: Date.now(), ...e });
  if (log.length > 30) log.shift();
  try { globalThis.MalusPractice?.stack?.(e); } catch {}
  try { G().socket.emit(SOCKET, { stackEvent: e }); } catch {}
}
// who plays a PC's token and is at the table: its player logins, and the table's GM for the PC played from that window
function playersAtTable(td) {
  const a = td?.actor;
  if (!a) return [];
  const base = isTutorialCopy(a) ? G().actors.get(a.getFlag("world", "tutorialOf")) ?? a : a;
  const out = playersOf(a).filter((u) => u.active).map((u) => u.id);
  if (base.id === gmPC()?.id && gmUser()?.active) out.push(gmUser().id);
  return [...new Set(out)];
}
function tellPlayers(ids, text) {
  if (!ids.length) return;
  try { G().socket.emit(SOCKET, { stackTell: { to: ids, text } }); } catch {}
  if (ids.includes(G().user.id)) heard({ to: ids, text });
}
function heard(m) {
  if (!m?.to?.includes?.(G().user.id)) return;
  hooks.told.push({ text: m.text, at: Date.now() });
  if (hooks.told.length > 20) hooks.told.shift();
  try { globalThis.ui?.notifications?.info?.(m.text, { permanent: false }); } catch {}
}
// What a plan did and could not do, told: the DM's digest (quietly, no wake), the two players of two stacked PCs, and
// the practice night's record. The Scene Maker's reveal calls it with its own plan.
export function told(scene, plan, route = "a move") {
  if (!scene || !plan || plan.skip) return;
  for (const m of plan.moved ?? []) {
    say(scene, E.asideLine(m));
    event(scene, { tokens: [m.name, m.on], cleared: true, route, why: m.how });
  }
  for (const x of plan.hidden ?? []) {
    if (!once(E.pairKey(x.pc.id, x.npc.id, posKey(scene, x.pc.id)))) { note("told already", { pc: x.pc.name, npc: x.npc.name }); continue; }
    say(scene, E.hiddenLine(x.pc.name, x.npc.name));
  }
  for (const m of plan.stuck ?? []) {
    if (!once(E.pairKey(m.id, m.on, posKey(scene, m.id)))) continue;
    say(scene, E.stuckLine(m));
    event(scene, { tokens: [m.name, m.on], cleared: false, route, why: m.why });
  }
  for (const x of plan.pcs ?? []) {
    if (!once(E.pairKey(x.a.id, x.b.id, `${posKey(scene, x.a.id)};${posKey(scene, x.b.id)}`))) continue;
    const ta = scene.tokens.get(x.a.id), tb = scene.tokens.get(x.b.id);
    tellPlayers(playersAtTable(ta), E.youAndLine(x.b.name));
    tellPlayers(playersAtTable(tb), E.youAndLine(x.a.name));
    say(scene, E.pcsLine(x.a.name, x.b.name));
    event(scene, { tokens: [x.a.name, x.b.name], cleared: false, route, why: "two player characters" });
  }
}

// ---------------------------------------------------------------- clearing a map's stacks (the Scene Maker's unstack)
const EMPTY = () => ({ moved: [], pcs: [], hidden: [], stuck: [] });
async function clear(scene, arrived = [], route = "a move") {
  await loadRule();
  if (!P) return { ...EMPTY(), error: "the stacking rule (placement.js) did not load" };   // loadRule warned; no macro run for every move
  const pairs = pairsOn(scene);
  note("pairs", { pairs: pairs.map(([a, b]) => `${a.name} + ${b.name}`) });
  if (!pairs.length) return EMPTY();
  // in a fight a foe that steps aside stays in reach of those it is Engaged with, when a square allows
  const keep = {};
  try {
    const NPC = globalThis.MalusNPC;
    if (NPC?.fightOn?.(scene)) for (const [a, b] of pairs ?? []) for (const t of [a, b]) {
      if (t.pc || keep[t.id]) continue;
      const td = scene.tokens.get(t.id);
      const ids = td ? (NPC.engagedWith?.(td) ?? []).map((o) => o.id) : [];
      if (ids.length) keep[t.id] = ids;
    }
  } catch (e) { console.warn("Malus stack | Engaged", e); }
  // nothing an NPC can step off (two PCs, a PC on a hidden NPC): told without the Scene Maker
  if (pairs?.length) {
    const plans = pairs.map(([a, b]) => P.stackPlan(a, b, arrived));
    if (plans.every((p) => p.kind !== "npc")) {
      const nm = (t) => ({ id: t.id, name: t.name });
      const plan = { ...EMPTY(), pcs: plans.filter((p) => p.kind === "pcs").map((p) => ({ a: nm(p.a), b: nm(p.b) })),
        hidden: plans.filter((p) => p.kind === "hidden").map((p) => ({ pc: nm(p.pc), npc: nm(p.npc) })) };
      told(scene, plan, route);
      return plan;
    }
  }
  const m = G().macros?.getName?.("Scene Maker");
  if (!m) { console.warn("Malus stack | no Scene Maker macro: stacks left as they are"); return { ...EMPTY(), error: "no Scene Maker macro" }; }
  const args = { action: "unstack", space: sceneSpace(scene), place: scene.id, arrived, keep, json: true };
  let plan;
  try { plan = JSON.parse(String(await m.execute({ args, ...args }))); } catch (e) { console.warn("Malus stack | unstack", e); return { ...EMPTY(), error: String(e?.message ?? e) }; }
  if (plan?.error) { console.warn("Malus stack | unstack:", plan.error); return { ...EMPTY(), error: plan.error }; }
  told(scene, plan, route);
  return plan;
}

// ---------------------------------------------------------------- what is drawn on top (decision F)
// Foundry 14.370 keeps a token's own `sort` as a rank it works out itself (read in the PC step, 2026-12-13: a value
// written to the document is kept in its source but never drawn by), and each token's picture takes that rank
// (Token#_refreshState: mesh.sort = document.sort). So the order is set where it is drawn, on every window: after a
// token is refreshed its picture's sort is its rank plus what kind of token it is (stack-engine.js SORT). No document
// is changed.
const sortField = (td) => { try { return td?.schema?.has?.("sort") || "sort" in (td?._source ?? {}) ? "sort" : null; } catch { return null; } };
const biasOf = (td) => {
  try {
    const ridden = [...(td.parent?.tokens ?? [])].some((o) => o.id !== td.id && mountOf(o) === td.id);
    return E.sortFor({ ...dataOf(td), mount: ridden });
  } catch { return 0; }
};
// Foundry writes the rank to the picture from more than one place (run 3 of the PC step: an order set after a
// refresh did not last), so the picture's own `sort` is given a setter that adds the token's kind to whatever rank
// is written. A value already carrying a kind (a read written back) is taken down to its rank first.
function arm(token) {
  const mesh = token?.mesh;
  if (!mesh || mesh._malusStack === token) return;
  let desc = null;
  for (let o = Object.getPrototypeOf(mesh); o && !desc; o = Object.getPrototypeOf(o)) desc = Object.getOwnPropertyDescriptor(o, "sort") ?? null;
  const acc = desc && (desc.get || desc.set) ? desc : null;
  let store = Number(mesh.sort) || 0;
  Object.defineProperty(mesh, "sort", {
    configurable: true, enumerable: true,
    get() { return acc?.get ? acc.get.call(this) : store; },
    set(v) {
      const n = Number(v) || 0, rank = Math.abs(n) >= E.SORT_STEP / 2 ? n - Math.round(n / E.SORT_STEP) * E.SORT_STEP : n;
      const w = rank + biasOf(token.document);
      if (acc?.set) acc.set.call(this, w); else store = w;
      const prim = globalThis.canvas?.primary;
      if (prim) prim.sortDirty = true;
    },
  });
  mesh._malusStack = token;
}
function drawOrder(token) {
  try {
    const td = token?.document, mesh = token?.mesh;
    if (!td || !mesh || !battleMap(td.parent)) return false;
    arm(token);
    const was = mesh.sort;
    mesh.sort = Number(td.sort) || 0;
    return mesh.sort !== was;
  } catch (e) { console.warn("Malus stack | draw order", e); return false; }
}
// this window's pictures of a scene's tokens, put in order (only: those token ids)
function drawScene(scene, only = null) {
  if (!scene || globalThis.canvas?.scene?.id !== scene.id) return 0;
  let n = 0;
  for (const t of scene.tokens ?? []) if ((!only || only.includes(t.id)) && t.object && drawOrder(t.object)) n++;
  return n;
}
// every window puts them in order: this one now, the others over the socket
export async function sortScene(scene, only = null) {
  if (!scene || !battleMap(scene)) return 0;
  try { G().socket.emit(SOCKET, { stackDraw: { scene: scene.id, only } }); } catch {}
  return drawScene(scene, only);
}

// ---------------------------------------------------------------- the look (decision D)
// The whole map once: stacks left from before are cleared as the watcher clears them, and the draw order is set.
// -> the plan ({moved, pcs, hidden, stuck}; a fight's start names pcs and stuck), or {skip}
export async function look(scene, { why = "a look over the map" } = {}) {
  if (!G()?.user?.isGM) return { ...EMPTY(), skip: "not a Gamemaster's window" };
  if (!battleMap(scene)) return { ...EMPTY(), skip: "not a battle map" };
  const plan = await clear(scene, [], why);
  await sortScene(scene);
  return plan;
}

// ---------------------------------------------------------------- the watcher (decision C)
const waiting = new Map();      // scene id -> {ids: Set, route, timer, tries}
function soon(scene, td, route) {
  if (!scene || !tableGM() || !battleMap(scene)) { note("not looked at", { token: td?.name, table: !!tableGM(), battle: !!(scene && battleMap(scene)) }); return; }
  note("change", { token: td?.name, route });
  const w = waiting.get(scene.id) ?? { ids: new Set(), route, timer: null, tries: 0 };
  if (td?.id) w.ids.add(td.id);
  w.route = route ?? w.route;
  waiting.set(scene.id, w);
  if (w.timer) return;
  const fire = async () => {
    w.timer = null;
    // a walk still playing holds its end (standAt), but an NPC it would push aside moves only once it has stopped
    // (only the tokens that changed: someone else's walk across the map holds nothing up)
    const walking = [...w.ids].some((id) => { try { return scene.tokens.get(id)?.movement?.state === "pending"; } catch { return false; } });
    if (walking && w.tries++ < WALK_TRIES) { if (w.tries === 1) note("waits for a walk"); w.timer = setTimeout(fire, WALK_MS); return; }
    waiting.delete(scene.id);
    try {
      const plan = await clear(scene, [...w.ids], w.route);
      note("looked", { error: plan.error ?? null, moved: plan.moved.length, pcs: plan.pcs.length, hidden: plan.hidden.length, stuck: plan.stuck.length });
      await sortScene(scene, [...w.ids]);
    } catch (e) { note("failed", { error: String(e?.message ?? e) }); console.warn("Malus stack | watcher", e); }
  };
  w.timer = setTimeout(fire, SETTLE_MS);
}
const userOf = (id) => G()?.users?.get?.(id) ?? null;
function tokensOfActor(actor) {
  if (actor?.token) return [actor.token];
  const out = [];
  for (const s of G()?.scenes ?? []) for (const t of s.tokens ?? []) if (t.actorId === actor?.id && t.actorLink) out.push(t);
  return out;
}
function initWatcher() {
  const H = globalThis.Hooks;
  H.on("createToken", (td, opts, uid) => { if (!opts?.malusStack) soon(td.parent, td, E.routeOf({ opts, user: userOf(uid), made: true })); });
  H.on("updateToken", (td, ch, opts, uid) => {
    if (opts?.malusStack) return;
    const moved = "x" in ch || "y" in ch, shown = ch.hidden === false, sized = "width" in ch || "height" in ch;
    if (!moved && !shown && !sized) return;
    soon(td.parent, td, shown && !moved ? "a hidden token shown" : sized && !moved ? "a token's size changed" : E.routeOf({ opts, user: userOf(uid) }));
  });
  // a foe goes down (drawn underneath, takes no square) or stands up again (takes its square: it steps aside)
  const dead = (on) => (e) => {
    const a = e?.parent;
    if (a?.documentName !== "Actor" || !e.statuses?.has?.("dead")) return;
    for (const td of tokensOfActor(a)) {
      if (!tableGM()) return;
      if (on) sortScene(td.parent, [td.id]); else soon(td.parent, td, "a body stood up");
    }
  };
  H.on("createActiveEffect", dead(true));
  H.on("deleteActiveEffect", dead(false));
  H.on("updateCombatant", (cb, ch) => {
    if (!("defeated" in (ch ?? {})) || !tableGM()) return;
    const td = cb.token;
    if (!td) return;
    if (ch.defeated) sortScene(td.parent, [td.id]); else soon(td.parent, td, "a body stood up");
  });
  // a fight ends, or a combatant leaves it: one marked defeated on the tracker (and not Dead) is no body any more
  const up = (cb) => { const td = cb?.token; if (cb?.defeated && td && tableGM()) { soon(td.parent, td, "a fight's end"); sortScene(td.parent, [td.id]); } };
  H.on("deleteCombat", (c) => { for (const cb of c?.combatants ?? []) up(cb); });
  H.on("deleteCombatant", up);
  // a battle map becomes the players' map
  const lookSoon = (scene) => { if (scene && tableGM() && battleMap(scene)) setTimeout(() => look(scene, { why: "a map opened" }).catch((e) => console.warn("Malus stack | look", e)), 1500); };
  H.on("updateScene", (s, ch) => { if (ch?.active === true) lookSoon(s); });
  H.on("updateUser", (u, ch) => { if ("viewedScene" in (ch ?? {}) && !u.isGM && ch.viewedScene) lookSoon(G().scenes.get(ch.viewedScene)); });
}

export function initStack() {
  const H = globalThis.Hooks;
  if (!H || initStack.done) return;
  initStack.done = true;
  H.on("preMoveToken", onPreMove);
  H.on("preUpdateToken", onPreUpdate);
  H.on("refreshToken", (token) => { drawOrder(token); });       // every window: Foundry has just set the picture's sort to its own rank
  G().socket?.on?.(SOCKET, (m) => {
    if (m?.stackTell) heard(m.stackTell);
    // the PC test asks the watcher's window what it did (it has no debug port of its own)
    if (m?.stackAsk && tableGM()) { try { G().socket.emit(SOCKET, { stackState: { ask: m.stackAsk, user: G().user.name, said: said.slice(-8), log: log.slice(-8), rule: !!P, trace: trace.slice(-25).map((t) => ({ ...t, at: t.at % 1000000 })),
      tokens: (() => { try { const sc = G().scenes.get(m.stackAsk?.scene); return sc ? [...sc.tokens].map((t) => { const d = dataOf(t); return `${d.name} ${d.x},${d.y}${d.pc ? " pc" : ""}${d.hidden ? " hidden" : ""}${d.gone ? " gone" : ""}${d.body ? " body" : ""}${d.rides ? " rides" : ""}`; }) : null; } catch (e) { return String(e?.message ?? e); } })(),
      waiting: [...waiting.entries()].map(([id, w]) => ({ scene: id, ids: [...w.ids], tries: w.tries, route: w.route })),
      moving: [...(globalThis.canvas?.scene?.tokens ?? [])].filter((t) => t.movement?.state && t.movement.state !== "completed").map((t) => `${t.name}: ${t.movement.state}`) } }); } catch {} }
    if (m?.stackDraw) drawScene(G().scenes.get(m.stackDraw.scene), m.stackDraw.only ?? null);
    if (m?.stackSaid?.push && tableGM()) { try { globalThis.DMHelperWatch?.say?.(m.stackSaid.line, m.stackSaid.push); } catch (e) { console.warn("Malus stack | digest", e); } }
  });
  if (G().user.isGM) initWatcher();
  loadRule();
  globalThis.MalusStack = {
    build: E.BUILD, get ready() { return !!P; }, load: loadRule, battleMap, look, told, sortScene, wouldRefuse, verdict,
    pairs: (sceneId) => { const s = G().scenes.get(sceneId) ?? globalThis.canvas?.scene; return (pairsOn(s) ?? []).map(([a, b]) => [a.name, b.name]); },
    // for the PC step's probe: how often each hook fired here, the last end judged, what was refused and told, the log
    hooks: () => ({ preMove: hooks.preMove, preUpdate: hooks.preUpdate, lastEnd: hooks.lastEnd }),
    drawn: (id) => { const t = globalThis.canvas?.tokens?.get?.(id); return t?.mesh ? { mesh: t.mesh.sort, rank: t.document.sort } : null; },
    refused: () => hooks.refused.slice(), heard: () => hooks.told.slice(), log: () => log.slice(), said: () => said.slice(),
    sortField: () => sortField([...(globalThis.canvas?.scene?.tokens ?? G().scenes.active?.tokens ?? [])][0]),
    watcher: () => !!tableGM(),
  };
  console.log(`Malus DM | token stacking ready (${E.BUILD})`);
}

// for tools/test/stack.test.mjs (Foundry mocks)
export const _test = { drawOrder, onPreMove, onPreUpdate, endOfMove, hooks, setRule: (x) => { P = x; }, clear, playersAtTable };
