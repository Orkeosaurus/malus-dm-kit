// Malus Narrator: a PC's turn and token are its player's (Rule Zero slips, issue #110; brief
// project-files/briefs/rule-zero-slips.md, decisions A and B). The pure half is hands-engine.js.
//   A. The table GM's window: a "> Combat: next" (turn, round) that would leave a PC's turn with no word from its
//      player is held (combat.js asks holdFor), the player is shown it, and a player who ends their own turn (the
//      banner's End my turn button, or Foundry's own control) moves the tracker on and wakes the DM.
//   B. The table GM's window: a move of a PC's token there that is no person's hand (foundry-mcp's move-token or
//      update-token, a macro) and carries no Malus code mark is refused, and the DM is told on its digest.
// Every window: the End my turn button's click, and the line a held player sees.
// Test: tools/test/hands.test.mjs.
import * as E from "./hands-engine.js";
import { isPC, inGame, playersOf, gmPC, gmUser, isTutorialCopy, isPlayCopy, claimUserOf, isLent } from "./party.js";
import { groupLines } from "./group-turn.js";   // the creatures a player's spell called up: one turn, that player's (#176)
import { isFight } from "./rounds-engine.js";
import { setTimeout } from "./clock.js";
import { cardTest, cardContext } from "./card-test.js";
import { tableGM, press, onPress } from "./table.js";   // which window acts as the table (#135)
import { sceneSpace, modeOfSpace } from "./space.js";   // timers that keep time in a covered window (#52)

const MOD = "malus-narrator";
const SOCKET = `module.${MOD}`;
const BRIDGE = "http://127.0.0.1:30777";
const G = () => globalThis.game;
// (the table's own window, tableGM: the window that plays the fight also ends a turn on End my turn, and a second GM
// window never moves the tracker twice)
// any GM window a person or the DM's tools act in (the token guard: a move is refused in the window that makes it). Never
// the hidden Claude login, where code and the build tests move tokens, unless the PC test asks for a moment (guardHere)
let guardUntil = 0;
const gmWindow = () => !!G()?.user?.isGM && (G().user.name !== "Claude" || now() < guardUntil);
export function guardHere(ms = 10000) { guardUntil = ms > 0 ? now() + ms : 0; return guardUntil > 0; }
const sceneMode = (scene) => modeOfSpace(sceneSpace(scene ?? G()?.scenes?.active));   // the bridge's conversation, as fight.js
const now = () => Date.now();

// ---------------------------------------------------------------- who plays a PC
// Every login that plays this PC: its owners (and its real PC's owners for a sandbox copy), the claim for a tutorial
// play copy, and the table's Gamemaster login for the PC played from that window. Never the hidden Claude login.
export function playersAt(actor) {
  if (!actor) return [];
  if (isPlayCopy(actor)) { const u = claimUserOf(actor); return u ? [u] : []; }
  const base = isTutorialCopy(actor) ? G().actors?.get?.(actor.getFlag("world", "tutorialOf")) ?? actor : actor;
  const out = [...playersOf(actor), ...(base !== actor ? playersOf(base) : [])];
  if (base?.id && base.id === gmPC()?.id) { const gm = gmUser(); if (gm) out.push(gm); }
  return [...new Map(out.filter((u) => u && u.name !== "Claude").map((u) => [u.id, u])).values()];
}
const plays = (actor, userId) => playersAt(actor).some((u) => u.id === userId);

// ---------------------------------------------------------------- A. a PC's turn
// when each combat's current turn began (this window's clock), and the one before it: hands-engine's sinceOf
const starts = new Map();
const lastCb = new Map();   // combat id -> the combatant whose turn it was, as last seen
const turnKey = (c) => `${c.round}:${c.turn}:${c.combatant?.id ?? ""}`;
const cbOf = (c) => (c.combatant ? { id: c.combatant.id, name: c.combatant.name, actor: c.combatant.actor } : null);
export function noteTurn(c, userId = null) {
  if (!c?.id) return;
  const key = turnKey(c), was = starts.get(c.id);
  if (was?.key === key) return;
  // the same step with another fighter in its place: the order was put right after an Oops! (fight-oops.js, #199), nobody's turn ended
  const sameStep = !!was && was.key.split(":", 2).join(":") === key.split(":", 2).join(":");
  starts.set(c.id, sameStep ? { ...was, key } : { key, at: now(), prevAt: was?.at ?? null });
  const before = lastCb.get(c.id);
  lastCb.set(c.id, cbOf(c));
  if (sameStep) return;
  // a player ended their own PC's turn with Foundry's own control (the button's route tells the DM itself)
  if (!tableGM() || !userId || !before?.actor || !isFight(c)) return;
  const u = G().users?.get?.(userId);
  if (!u || u.isGM || !plays(before.actor, u.id)) return;
  tellEnded(c, u, before.name, "tracker").catch((e) => console.warn("Malus hands | ended", e));
}

// what the PC's players did since `since` (ms): their rolls (a defence is no Action, so not those; nor a reroll, which is
// Fortune on a roll that counted in its own turn, #169), and the lines they typed. A roll's card is marked "code" by
// made-by.js (nobody typed it), so rolls are read before that mark.
function actsSince(actor, users, since) {
  const ids = new Set(users.map((u) => u.id));
  const base = isTutorialCopy(actor) ? actor.getFlag("world", "tutorialOf") : null;
  const out = [];
  for (const m of G().messages?.contents ?? []) {
    if (!(Number(m.timestamp) >= since)) continue;
    const author = m.author ?? G().users?.get?.(m.user);
    if (!author || !ids.has(author.id)) continue;
    // from the Gamemaster window only what that PC itself said or rolled: the DM's own posts come from that login too
    if (author.isGM && ![actor.id, base].includes(m.speaker?.actor)) continue;
    if (m.isRoll || m.type === "test" || cardTest(m) || (m.rolls?.length ?? 0) > 0) {
      const ctx = cardContext(m);   // (a card that cannot be read, its pistol blown up, is a roll all the same, #194)
      if (!ctx.defending && !ctx.previousMessage) out.push({ roll: true });
      continue;
    }
    if (m.flags?.[MOD]?.by === "code" || m.flags?.[MOD]?.machine) continue;
    out.push({ text: String(m.content ?? "") });
  }
  return out;
}

// May the turn the tracker stands on be left? (hands-engine.js turnVerdict)
export function turnOver(c, moved = 0) {
  const cb = c?.combatant, a = cb?.actor, lent = isLent(cb);
  if (!a || !isFight(c) || !(isPC(a) || lent)) return true;
  const users = playersAt(a);
  const group = lent ? groupLines(c, cb) : [cb], acted = lent && group.some((x) => globalThis.MalusFight?.hasActed?.(c, x.tokenId));   // (code rolls a group's blows, so no roll of the player's shows them)
  if (starts.get(c.id)?.key !== turnKey(c)) noteTurn(c);   // the tracker's hook not seen yet: this turn begins now
  // a turn this same "next N" reached is new: the turn before (an NPC's, its defence rolls) is never counted for it
  const start = starts.get(c.id);
  const since = moved ? start.at : E.sinceOf(start, now());
  return E.turnVerdict({ pc: true, playerIn: playedBy(cb), second: strikeOpen(c), canAct: group.some(able),
    acts: [...actsSince(a, users, since - 2000), ...(acted ? [{ roll: true }] : [])] }).leave;
}
// is somebody in to play them, and can they do anything with a turn: a PC, or a creature lent to its caster's player (#176)
const playedBy = (cb) => (isLent(cb) ? playersAt(cb.actor).some((u) => u.active) : inGame(cb?.actor));
const able = (x) => E.canAct({ statuses: [...(x?.actor?.statuses ?? [])], defeated: !!(x?.isDefeated ?? x?.defeated) });
// has this one no turn to wait for, wherever they stand in the order? Nobody in to play them, or nothing they can do with it (#203)
export const noTurn = (cb, c = null) => !playedBy(cb) || laidOut(cb, c);
// ... and nothing they could do with it, whoever plays them: code goes on past that one (a player who reloads their window keeps the turn, #235)
export const laidOut = (cb, c = null) => !(isLent(cb) ? groupLines(c, cb) : [cb]).some(able);
const strikeOpen = (c) => { try { return globalThis.MalusFight?.strikeToCome?.(c, c.combatant?.tokenId) ?? null; } catch { return null; } };   // (#195, #179)
// The note combat.js returns instead of moving the tracker, or null when the turn may be left.
export async function holdFor(c, cmd = "next", moved = 0) {
  if (turnOver(c, moved)) return null;
  const cb = c.combatant, active = playersAt(cb.actor).filter((u) => u.active);
  shown(c, active, cb.name);
  event({ what: "held", who: cb.name, cmd });
  return E.heldNote({ cmd, pc: cb.name, players: active.map((u) => u.name), moved, second: strikeOpen(c) });
}
export const isHeld = (note) => /did nothing: it is still .+'s turn/.test(String(note ?? ""));

// the held player's window: a line and the banner's button lit
function shown(c, users, pc) {
  const ids = users.map((u) => u.id);
  if (!ids.length) return;
  const msg = { malusTurnHeld: { to: ids, pc, combat: c.id } };
  try { G().socket.emit(SOCKET, msg); } catch {}
  if (ids.includes(G().user.id)) heldHere(msg.malusTurnHeld);
}
function heldHere(m) {
  if (!m?.to?.includes?.(G().user.id)) return;
  const line = `The DM is ready to move on from ${m.pc}'s turn. Press End my turn on the banner when you are done, or say what ${m.pc} does.`;
  try { globalThis.ui?.notifications?.info?.(line); } catch {}
  try { document.querySelector("#malus-combat .mc-end")?.classList.add("mc-asked"); } catch {}
  held.push({ at: now(), ...m });
  if (held.length > 20) held.shift();
}
const held = [];

// The banner's End my turn: this window's player ends their own PC's turn. The table GM's window does the move.
export function endMyTurn() {
  const c = currentFight(), cb = c?.combatant;
  if (!cb?.actor) return "refused: no fight";
  if (!plays(cb.actor, G().user.id)) return "refused: it is not your turn";
  const m = { combat: c.id, round: c.round, turn: c.turn, combatant: cb.id, from: G().user.id };
  press("malusEndTurn", m, { once: true });
  return "asked";
}
const currentFight = () => G().combats?.find?.((x) => x.active && isFight(x)) ?? G().combats?.find?.((x) => isFight(x) && x.scene?.id === globalThis.canvas?.scene?.id) ?? null;

async function onEndTurn(m) {
  if (!tableGM()) return;
  const c = G().combats?.get?.(m.combat), cb = c?.combatant;
  // the same turn still, and the asker plays it
  if (!cb || c.round !== m.round || c.turn !== m.turn || cb.id !== m.combatant) return;
  const u = G().users?.get?.(m.from);
  if (!u || !plays(cb.actor, u.id)) return;
  const name = cb.name;
  await c.nextTurn();   // (tellEnded waits for the order; its updateCombat comes from this GM login: noteTurn tells nothing for it)
  await tellEnded(c, u, name, "button");
}

async function tellEnded(c, u, pc, how) {
  await globalThis.MalusFight?.orderSet?.(c);   // who is next, once an Oops! of last Round has had its say (#199)
  const nx = c.combatant;
  const line = E.endedNote({ player: u.name, pc, next: nx?.name ?? null, nextPC: !!nx?.actor && (isPC(nx.actor) || isLent(nx)), idle: !!nx && noTurn(nx, c),
    acted: !!globalThis.MalusFight?.hasActed?.(c, nx?.tokenId) });
  event({ what: "ended", who: pc, by: u.name, how });
  let sheets = [];
  try { if (nx && !isPC(nx.actor) && !isLent(nx)) sheets = globalThis.MalusNPC?.sheetsFor?.(c) ?? []; } catch {}
  const text = `[Fight, from the DM Helper.] ${line}` +
    (sheets.length ? `\n[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]\n${sheets.join("\n")}` : "");
  const mode = sceneMode(c.scene);
  const F = globalThis.MalusFight;
  if (F?.quiet) { F.lines = [...(F.lines ?? []), { at: now(), mode, text }].slice(-30); return; }   // a PC step's scripted fight: no DM turn
  await globalThis.MalusHand?.flush?.();   // the bridge knows whose turn it is before the DM's prompt is made (#141)
  try {
    await fetch(BRIDGE + "/say", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, kind: "roll", mode }) });
  } catch (e) { console.warn("Malus hands | couldn't reach the DM", e); }
}

// ---------------------------------------------------------------- B. a PC's token
// Malus code that moves a PC's token on purpose says so first (Scene Maker's placing and walks, the travel map, a fallen
// PC's undo): MalusHands.allow(tokenId) lets that token's moves through for a few seconds (5 by default). The travel map
// also passes its own mark (malusTravel) in the options.
const allowed = new Map();
export function allow(id, ms = 5000) { if (id) allowed.set(String(id), now() + ms); return true; }
const isAllowed = (id) => { const t = allowed.get(String(id)); if (!t) return false; if (t < now()) { allowed.delete(String(id)); return false; } return true; };

const refused = [];
const toldAt = new Map();
// preMoveToken(document, movement, operation): false refuses (Foundry 14.370, found in #106). In v14 it fires for
// move(), a drag, the arrow keys and a plain update of x and y.
export function onPreMove(td, movement, operation) {
  if (!gmWindow()) return undefined;
  const actor = td?.actor;
  const pcToken = !!actor && (isPC(actor) || isLent(td));   // (a creature their spell called up is theirs to move too, #176)
  if (!pcToken) return undefined;
  // Foundry 14 runs this hook for width, height and shape too: a change that leaves the token on its spot is no move
  // (practice night 2026-12-15_2354: 47 such refusals at fight moments, none a move across the map)
  const from = spot(movement?.origin) ?? spot(td?._source), to = spot(movement?.destination);
  if (to && from && to.x === from.x && to.y === from.y) return undefined;
  const method = movement?.method ?? operation?.movement?.[td.id]?.method ?? operation?.method;
  // (what a spell called up follows its caster by the walk of a hireling's: routines.js, #176)
  const marked = [operation, movement, movement?.options, operation?.options].some((o) => E.markedOp(o) || (o?.malusNpc === "routine" && isLent(td)));
  const v = E.moveVerdict({ gmWindow: true, pcToken, method, marked, allowed: isAllowed(td.id) });
  if (v !== "refuse") return undefined;
  const players = playersAt(actor).filter((u) => !u.isGM).map((u) => u.name);
  const by = caller();
  refused.push({ at: now(), token: td.name, method: method ?? null, from, to, by });
  if (refused.length > 20) refused.shift();
  event({ what: "refused", who: td.name, method: method ?? null, from, to, by });
  const last = toldAt.get(td.id) ?? 0;
  if (now() - last > 20000) {
    toldAt.set(td.id, now());
    try { globalThis.DMHelperWatch?.say?.(E.refusedMoveLine({ pc: td.name, players }), sceneMode(td.parent)); } catch {}
  }
  return false;
}

const spot = (p) => (p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)) ? { x: Number(p.x), y: Number(p.y) } : null);
// which code asked for a refused move: the first frames of the stack that are a module's or the system's, for the
// practice record (a tool's call shows none of them)
function caller() {
  try {
    return String(new Error().stack ?? "").split("\n").map((l) => l.trim())
      .filter((l) => /\/(modules|systems)\//.test(l) && !/malus-narrator\/hands\.js/.test(l)).slice(0, 3)
      .map((l) => l.replace(/^at\s+/, "").replace(/https?:\/\/[^/]+\//, "")).join(" < ");
  } catch { return ""; }
}

// ---------------------------------------------------------------- the practice night's record
// held, ended and refused go to the hidden Claude login's recorder (practice.js): over the socket from another window, or
// straight to it when this window is the hidden login itself (the table when it is the only Gamemaster in), as stack.js
function event(e) {
  const ev = { ...e, at: now() / 1000 };
  try { globalThis.MalusPractice?.hands?.(ev); } catch {}
  try { G().socket.emit(SOCKET, { handsEvent: ev }); } catch {}
}

// ---------------------------------------------------------------- the PC step's questions
// The table's window has no debug port (the desktop app), so the PC test asks over the socket, from the hidden Claude
// login only: "state" (this build, what was held and refused), or "move" a token here as a tool would ("update": x and
// y written, as foundry-mcp's move-token does) or as a hand would ("dragging"), and where it stands after. When the
// hidden login is the table itself (no other Gamemaster in) the test asks it here, with MalusHands.ask.
export async function ask(q = {}) {
  let did = null;
  if (q.op === "move") {
    const td = G().scenes?.get?.(q.scene)?.tokens?.get?.(q.token);
    if (!td) did = { error: "no such token" };
    else {
      const at = { x: td._source.x, y: td._source.y };
      try {
        if (q.how === "update") await td.update({ x: q.x, y: q.y }, { animate: false });
        else await td.move([{ x: q.x, y: q.y }], { method: q.how, animate: false, showRuler: false, constrainOptions: { ignoreWalls: true, ignoreCost: true } });
      } catch (e) { did = { error: String(e?.message ?? e) }; }
      await new Promise((r) => setTimeout(r, 800));
      const to = { x: td._source.x, y: td._source.y };
      did = { ...did, from: at, to, moved: to.x !== at.x || to.y !== at.y };
    }
  }
  return { id: q.id ?? null, build: E.BUILD, user: G().user.name, held: held.slice(), refused: refused.slice(), did };
}
const answerTest = async (q) => G().socket.emit(SOCKET, { handsState: await ask(q) });

export function initHands(H = globalThis.Hooks) {
  H.on("preMoveToken", onPreMove);
  H.on("updateCombat", (c, ch, o, uid) => { if (("turn" in (ch ?? {})) || ("round" in (ch ?? {}))) noteTurn(c, uid); });
  H.on("updateCombatant", (cb, ch) => { if ("initiative" in (ch ?? {})) noteTurn(cb.combat ?? cb.parent); });
  H.on("createCombat", (c) => noteTurn(c));
  onPress("malusEndTurn", onEndTurn);
  try {
    G().socket.on(SOCKET, (m) => {
      if (m?.malusTurnHeld) heldHere(m.malusTurnHeld);
      if (m?.handsAsk && tableGM() && G().users?.get?.(m.handsAsk.from)?.name === "Claude") answerTest(m.handsAsk).catch((e) => console.warn("Malus hands | test", e));
    });
  } catch (e) { console.warn("Malus hands | socket", e); }
  // a reload in the middle of a fight: the turn's start is not known, so the player's word counts from ten minutes back
  for (const c of G().combats ?? []) {
    if (!c?.id) continue;
    starts.set(c.id, { key: turnKey(c), at: NaN, prevAt: null });
    lastCb.set(c.id, cbOf(c));
  }
  globalThis.MalusHands = { build: E.BUILD, allow, endMyTurn, turnOver, noTurn, laidOut, held: () => held.slice(), refused: () => refused.slice(),
    starts: () => Object.fromEntries(starts), ask, guardHere };   // (ask, guardHere: the PC test's, in the hidden login)
  console.log("Malus DM | hands ready");
}

// for tools/test/hands.test.mjs (Foundry mocks)
export const _test = { actsSince, starts, lastCb, allowed, refused, held, onEndTurn };
