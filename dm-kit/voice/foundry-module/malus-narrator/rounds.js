// Malus Narrator: the round counter outside a fight (2026-11-26, issue #75 Build 2, brief project-files/briefs/round-end.md,
// "Build 2: the round counter"; decided in #66 and answer 9). When a rule counts rounds outside a fight (Bleeding,
// Poisoned, Ablaze, Stunned, Broken, Blinded, Deafened, a real Fear), the rounds are counted on one encounter on the
// players' scene, flagged as the counter (flags["malus-narrator"].counter): no initiative, no turn order, no Advantage,
// no fight engine, no fight banner or music. Build 1's round end (round-end.js) runs on it unchanged: the system does not
// ask who is in an encounter (#61), so the cards are pressed, NPC tests rolled in the open and PC tests opened for their
// players, and the DM gets the round's line.
//
// What runs where:
//   - The active GM's window (where the round end's pass runs; the hidden Claude login whenever Malus runs): opens the
//     counter when something that ticks is on a token of the players' scene that goes on it (an NPC, a PC in the game)
//     and no fight runs there, with the PCs in the game on that scene and each NPC with something ticking; takes on
//     anyone who starts ticking later; closes a counter code opened once nothing on it ticks (never while one of its
//     rounds is ending); opens one at once, at the fight's round, when a fight ends with something still ticking, so
//     Blinded and Deafened keep their count. It moves rounds only on the DM's line ("> Do: round next"): each round steps
//     through every turn unseen (rules scripted on a turn's start or end fire for everyone), waits for the round end's
//     pass, and several rounds stop after a round in which someone fell, or one that left a PC's round-end test open.
//   - The table GM's window: do.js hands it the DM's "> Do: round" lines; it asks the active GM's window to run them.
//   - Every window: the quiet strip ("Round 3 · Bandit: Bleeding · Miri: Poisoned"), only while the counter is open on
//     the scene that window looks at.
// "> Combat: start" on a scene whose counter is open takes that encounter over (combat.js): the flag comes off, initiative
// is rolled, the round count carries on. DM Helper pass is refused while something ticks (dm-helper.js asks ticking()).
// Spend reminders #99 Build 2 (brief project-files/briefs/spend-reminders.md): a Resolve spend for a round (its mark,
// resolve-mark.js) ticks like the rest, so the counter opens for it, with no cost to warn of.
// Rule Zero: nothing here rolls, acts or decides for a PC. Campaign-neutral: no scene, actor or plot name in this file.
// Pure parts: rounds-engine.js (tools/test/round-end-counter.test.mjs). PC step: dm-kit/build-test/round-end/; the
// Resolve mark's: dm-kit/build-test/spend-reminders/test-timed.mjs.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { inGame, isPC } from "./party.js";
import { sceneSpace, modeOfSpace } from "./space.js";
import * as K from "./rounds-engine.js";
import { marksOf } from "./resolve-mark.js";   // spend reminders #99 Build 2: a Resolve spend for a round ticks too

export const BUILD = "rounds 2026-12-14, the round counter, moved by its round alone, Resolve marks tick";
const CHANNEL = "module.malus-narrator";
const BRIDGE = "http://127.0.0.1:30777";
// soon: a look at a scene this long after the last change; pass: a round's end not finished by then stops a "next N";
// ask: the active GM's window answers a line by then; strip: the strip is drawn this long after a change
export const T = { soon: 600, pass: 120000, ask: 8000, strip: 200 };
const G = () => globalThis.game;
const rid = () => Math.random().toString(36).slice(2, 10);
const isActiveGM = () => !!G()?.users?.activeGM?.isSelf;
const spare = (t) => /^\[\d\+\s*players?\]/i.test(t?.name ?? "");   // solo-tuned spares stay out (combat.js)

// MalusRounds.hold: this window opens, takes on and closes nothing by itself (the PC step's scripted fights)
const R = { build: BUILD, hold: false, log: [], lines: [], moving: null };
const say = (what) => { R.log = [...R.log, { at: Date.now(), what }].slice(-60); };

// ---------------------------------------------------------------- who ticks
function condsOf(a) {
  const out = {};
  for (const e of a?.effects ?? []) if (e.isCondition && e.conditionId) out[e.conditionId] = e.isNumberedCondition ? Number(e.conditionValue) || 0 : true;
  return out;
}
const fearsOf = (a) => [...(a?.items ?? [])].filter((i) => i.type === "extendedTest" && i.flags?.wfrp4e?.fear).length;
export const ticksOf = (a) => K.ticksOf({ conds: condsOf(a), fears: fearsOf(a), resolve: marksOf(a).length });
// effects timed in rounds (answer 9: they never open the counter or hold it open, but its strip names them)
function timedOf(a) {
  const out = [];
  for (const e of a?.effects ?? []) {
    try {
      if (e.isCondition || e.disabled) continue;
      const src = e._source?.duration ?? {};
      if (!(Number(src.rounds) > 0 || Number(src.turns) > 0)) continue;
      const d = e.duration ?? {}, rt = Number(globalThis.CONFIG?.time?.roundTime) || 6;
      const left = d.type === "turns" ? Math.ceil(Number(d.remaining)) : d.type === "seconds" ? Math.ceil(Number(d.remaining) / rt) : NaN;
      if (left > 0 && left <= 100) out.push({ name: e.name, left });
    } catch { /* an effect this build cannot read: left off the strip */ }
  }
  return out;
}
function labels() {
  const g = G(), L = {};
  try { for (const [id, k] of Object.entries(g.wfrp4e?.config?.conditions ?? {})) L[id] = g.i18n.localize(k); } catch {}
  try { L.fear = g.i18n.localize("NAME.Fear"); } catch {}
  L.resolve = "Resolve spent";
  return L;
}
// a token that goes on the counter: an NPC, or a PC whose player is in the game (#66 answer 8)
const goesOn = (t) => !!t?.actor && !spare(t) && (isPC(t.actor) ? inGame(t.actor) : true);
const nameOf = (t) => t?.name ?? t?.actor?.name ?? "someone";
const playersScene = () => G()?.scenes?.active ?? null;
const sceneOf = (c) => c?.scene ?? G()?.scenes?.get?.(c?.sceneId) ?? null;
export const fightOn = (scene) => G()?.combats?.find?.((c) => K.isFight(c) && sceneOf(c)?.id === scene?.id) ?? null;
export const counterOn = (scene) => G()?.combats?.find?.((c) => K.isCounter(c) && sceneOf(c)?.id === scene?.id) ?? null;
const tickers = (scene) => [...(scene?.tokens ?? [])].filter((t) => goesOn(t) && ticksOf(t.actor).length);
const onCounter = (c) => [...(c?.combatants ?? [])].filter((cb) => cb.actor);
const tickingOn = (c) => onCounter(c).filter((cb) => ticksOf(cb.actor).length);
const people = (cbs) => cbs.map((cb) => ({ name: cb.name ?? nameOf(cb.token), ticks: ticksOf(cb.actor) }));
// a round of this counter is ending (Build 1's pass has not finished) or being moved: nothing closes it meanwhile
const busy = (c) => !!c && (passing.has(c.id) || (globalThis.MalusRoundEnd?.passes?.() ?? []).some((p) => p.combatId === c.id && !p.done));

// what still ticks on the players' scene, in words ("" when nothing): DM Helper pass is refused while it is not empty.
// space: the DM Helper's ("campaign" or "sandbox"); a players' scene of the other space is not this pass's business.
export function ticking(space) {
  const scene = playersScene();
  if (!scene || (space && sceneSpace(scene) !== space)) return "";
  return K.tickWords(tickers(scene).map((t) => ({ name: nameOf(t), ticks: ticksOf(t.actor) })), labels());
}

// ---------------------------------------------------------------- open, add, close (the active GM's window)
// the combatants to make for these tokens: each token once (a PC in the game who also ticks is in both lists; the PC
// step, 2026-11-26, found one on the counter twice), none already on it
function addList(c, scene, tokens) {
  const have = new Set(onCounter(c).map((cb) => cb.tokenId));
  return tokens.filter((t) => !have.has(t.id) && have.add(t.id))
    .map((t) => ({ tokenId: t.id, sceneId: scene.id, actorId: t.actorId, hidden: t.hidden }));
}
async function open(scene, { by, why, round = 1 }) {
  const C = globalThis.Combat?.implementation ?? globalThis.CONFIG?.Combat?.documentClass;
  // made unstarted, then moved to its round without startCombat: no combatStart, so no fight-start lists and no
  // startCombat scripts (not a fight); no direction, so no round end runs on it. (Made already started, Foundry's own
  // Combat#_onCreate threw in the active GM's window: its turn events read a previous state a new encounter lacks; the
  // PC step, 2026-11-26.) Foundry's turn events are left out of the move too: nothing on it has started a turn.
  // The move sends the round alone (turn 0 is set at the making): warhammer-lib's own updateCombat hook takes {round: 1,
  // turn: 0} with no direction for a fight starting, runs startCombat scripts and then fails on an encounter with nobody
  // on it yet ("setting 'startRound'"; the PC step, 2026-11-26).
  const r = Math.max(1, Number(round) || 1);
  const c = await C.create({ scene: scene.id, active: true, turn: 0, flags: { [K.SCOPE]: { counter: { by, why: why ?? null, at: Date.now() } } } });
  await c.update({ round: r }, { turnEvents: false });
  const pcs = [...scene.tokens].filter((t) => t.actor && !t.hidden && isPC(t.actor) && goesOn(t));
  const add = addList(c, scene, [...pcs, ...tickers(scene)]);
  if (add.length) await c.createEmbeddedDocuments("Combatant", add);
  say(`opened ${c.id} on ${scene.name} at round ${c.round} by ${by}: ${onCounter(c).map((cb) => cb.name).join(", ")}`);
  return c;
}
async function close(c, why) {
  const round = c.round;
  say(`closing ${c.id} after round ${round}: ${why}`);
  await c.delete();
  return round;
}
// the DM's lines from here ride on its next prompt, as the round end's line does
async function tell(scene, text) {
  let mode = "campaign";
  try { mode = modeOfSpace(sceneSpace(scene ?? playersScene())); } catch {}
  R.lines = [...R.lines, { at: Date.now(), mode, text }].slice(-30);
  if (globalThis.MalusRoundEnd?.quiet) return;     // the PC step's scripted rounds: kept here for its checks
  try {
    await fetch(BRIDGE + "/round-end", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, mode, now: false }) });
  } catch (e) { console.warn("Malus rounds | couldn't reach the DM", e); }
}

const passing = new Set();   // counter ids whose round is ending or being moved: nothing closes them meanwhile
const due = new Map();       // scene id -> {timer, round}: a look soon
function soon(scene, opts = {}) {
  if (!scene || R.hold || !isActiveGM()) return;
  const d = due.get(scene.id);
  if (d) { clearTimeout(d.timer); opts = { ...d.opts, ...opts }; }
  due.set(scene.id, { opts, timer: setTimeout(() => { due.delete(scene.id); look(scene, opts).catch((e) => console.warn("Malus rounds | look", e)); }, T.soon) });
}
// the opening and closing rule, on one scene (the players'): opts.round: a fight there just ended at that round
export async function look(scene, opts = {}) {
  if (!scene || R.hold || !isActiveGM() || scene.id !== playersScene()?.id) return null;
  const c = counterOn(scene), fight = fightOn(scene);
  const tick = tickers(scene), have = new Set(onCounter(c).map((cb) => cb.tokenId));
  const act = K.onScene({ fight: !!fight, counter: !!c, by: K.counterOf(c)?.by, ticking: tick.length,
    missing: tick.filter((t) => !have.has(t.id)).length, tickingOnIt: tickingOn(c).length > 0, busy: busy(c) });
  if (act === "open") {
    const why = K.whyWords(tick.map((t) => ({ name: nameOf(t), ticks: ticksOf(t.actor) })), labels());
    const n = await open(scene, { by: "code", why, round: opts.round ?? 1 });
    const pcs = onCounter(n).filter((cb) => isPC(cb.actor)).map((cb) => ({ name: cb.name ?? nameOf(cb.token), ticks: ticksOf(cb.actor),
      wounds: cb.actor.system?.status?.wounds?.value, max: cb.actor.system?.status?.wounds?.max }));
    await tell(scene, K.openedLine({ scene: scene.name, round: n.round, on: onCounter(n).map((cb) => cb.name), why, carried: !!opts.round,
      pcs, labels: labels() }));
  } else if (act === "add") {
    const add = addList(c, scene, tick);
    await c.createEmbeddedDocuments("Combatant", add);
    say(`took on ${add.length} on ${c.id}`);
  } else if (act === "close") {
    const round = await close(c, "nothing on it ticks");
    await tell(scene, K.closedLine({ round, why: "nothing on it ticks any more" }));
  }
  return act;
}

// ---------------------------------------------------------------- moving rounds (the active GM's window)
const waits = new Map();     // `${combatId}:${round}` -> resolve: the round end's pass for that round is done
function onPassEnd(r) {
  const k = `${r?.combatId}:${r?.round}`;
  waits.get(k)?.(r);
  waits.delete(k);
  const c = G()?.combats?.get?.(r?.combatId);
  if (c && K.isCounter(c) && !passing.has(c.id)) soon(sceneOf(c));   // a round moved by hand on the tracker
}
function passDone(c, round) {
  return new Promise((resolve) => {
    const k = `${c.id}:${round}`;
    const t = setTimeout(() => { waits.delete(k); resolve(null); }, T.pass);
    waits.set(k, (r) => { clearTimeout(t); resolve(r); });
  });
}
// one round: every turn stepped through unseen (turn-start and turn-end scripts fire), the last one ends the round
async function oneRound(c) {
  const r0 = c.round, done = passDone(c, r0);
  for (let k = 0; c.round === r0 && k < (c.turns?.length ?? 0) + 2; k++) await c.nextTurn();
  if (c.round === r0) return { moved: false };
  return { moved: true, ended: r0, res: await done };
}
async function moveRounds(c, n, scene) {
  if (R.moving) return;
  R.moving = { combatId: c.id, asked: n, moved: 0 };
  passing.add(c.id);
  let why = null, at = c.round, idle = false;
  try {
    for (let i = 0; i < n; i++) {
      const r = await oneRound(c);
      if (!r.moved) { why = "the round did not move"; break; }
      R.moving.moved = i + 1;
      at = c.round;
      why = K.stopWhy(r.res, { gone: !G().combats?.get?.(c.id) });
      if (why) break;
      // a counter code opened, with nothing on it ticking now: it closes (its own line says so), no more rounds
      if (i < n - 1 && K.shouldClose({ by: K.counterOf(c)?.by, ticking: tickingOn(c).length > 0 })) { idle = true; break; }
    }
  } catch (e) { why = `moving it failed (${String(e?.message ?? e).slice(0, 120)})`; }
  finally {
    passing.delete(c.id);
    const moved = R.moving.moved;
    R.moving = null;
    say(`moved ${moved} of ${n} on ${c.id}${why ? `: ${why}` : idle ? ": nothing ticks" : ""}`);
    if (why && moved < n) await tell(scene, K.stoppedLine({ moved, asked: n, round: at, why }));
    if (G().combats?.get?.(c.id)) soon(scene);   // the closing rule, now that its rounds are done
  }
}

// ---------------------------------------------------------------- the DM's lines (do.js -> here)
// {op: "start" | "add" | "next" | "end", why?, n?, tokenId?, sceneId} -> a Do line's result ("ok", "ok: ...", "failed: ...",
// "refused: ...")
async function runHere(q) {
  const scene = G().scenes?.get?.(q.sceneId) ?? playersScene();
  if (!scene) return "failed: no map is up for the players";
  const fight = fightOn(scene), c = counterOn(scene);
  if (fight) return `refused: a fight runs on "${scene.name}": its "> Combat:" lines move its rounds`;
  const L = labels();
  if (q.op === "start") {
    if (c) {
      await c.update({ [`flags.${K.SCOPE}.counter`]: { ...K.counterOf(c), by: "dm", why: q.why ?? K.counterOf(c).why } });
      return K.startAnswer({ round: c.round, on: onCounter(c).map((cb) => cb.name), already: true });
    }
    const n = await open(scene, { by: "dm", why: q.why ?? "the DM's word" });
    return K.startAnswer({ round: n.round, on: onCounter(n).map((cb) => cb.name) });
  }
  if (!c) {
    if (q.op === "end") return "ok: no round counter was open";
    return `failed: no round counter is open on "${scene.name}" (nothing ticks there): "> Do: round start <why>" opens one`;
  }
  if (q.op === "add") {
    const t = scene.tokens.get?.(q.tokenId) ?? [...scene.tokens].find((x) => x.id === q.tokenId);
    if (!t?.actor) return "failed: that token has no actor to put on the counter";
    const add = addList(c, scene, [t]);
    if (!add.length) return `ok: ${t.name} was already on it`;
    await c.createEmbeddedDocuments("Combatant", add);
    return "ok";
  }
  if (q.op === "next") {
    if (R.moving) return `failed: the counter is still moving the rounds you asked for (${R.moving.moved} of ${R.moving.asked} done)`;
    const n = K.roundsToMove(q.n);
    moveRounds(c, n, scene).catch((e) => console.warn("Malus rounds | next", e));
    return `ok: round ${c.round} is ending${n > 1 ? `, then up to ${n - 1} more` : ""}; what each round's end does comes in its own line`;
  }
  if (q.op === "end") {
    const still = K.tickWords(people(tickingOn(c)), L);
    if (still) return `refused: something on it still ticks: ${still}. Move the rounds, or take the Condition off when a rule ends it`;
    await close(c, "the DM ended it");
    return "ok";
  }
  return `failed: no such round line "${q.op}"`;
}
// do.js calls this in the table GM's window: run here when this is the active GM's, else ask that window
const asks = new Map();
export async function line(q) {
  if (isActiveGM()) return runHere(q);
  const gm = G().users?.activeGM;
  if (!gm) return "failed: no GM window is in to count the rounds";
  const id = rid();
  const got = await new Promise((resolve) => {
    const t = setTimeout(() => { asks.delete(id); resolve(null); }, T.ask);
    asks.set(id, (m) => { clearTimeout(t); asks.delete(id); resolve(m.result); });
    G().socket.emit(CHANNEL, { rounds: { kind: "line", id, from: G().user.id, to: gm.id, q } });
  });
  return got ?? `failed: ${gm.name}'s window, which counts the rounds, did not answer (press F5 there)`;
}
function onSocket(msg) {
  const m = msg?.rounds;
  if (!m) return;
  const g = G();
  if (m.kind === "reply") { if (m.to === g.user.id) asks.get(m.id)?.(m); return; }
  if (m.kind === "line" && m.to === g.user.id) {
    runHere(m.q).catch((e) => `failed: ${String(e?.message ?? e).slice(0, 200)}`)
      .then((result) => g.socket.emit(CHANNEL, { rounds: { kind: "reply", id: m.id, to: m.from, result } }));
  }
}

// the DM Helper's status line for the players' scene, or null when no counter is open there
export function statusLine(scene) {
  const c = counterOn(scene);
  if (!c) return null;
  const k = K.counterOf(c), L = labels();
  const tick = K.tickWords(people(tickingOn(c)), L);
  return `Round counter (no fight): round ${c.round}, opened by ${k.by === "dm" ? `you (${k.why ?? "your word"})` : "code"}. ` +
    `On it: ${onCounter(c).map((cb) => cb.name).join(", ") || "nobody"}. Ticking: ${tick || "nothing"}.`;
}
// DM Helper pass with nothing ticking: an open counter on the players' scene closes
export async function closeIdle(space) {
  const scene = playersScene();
  if (!scene || (space && sceneSpace(scene) !== space)) return null;
  const c = counterOn(scene);
  if (!c || tickingOn(c).length || busy(c)) return null;
  return close(c, "time passed with nothing ticking");
}

// ---------------------------------------------------------------- the strip (every window)
let stripTimer = null;
const DOC = () => globalThis.document ?? null;
function strip() {
  const d = DOC();
  if (!d) return null;
  let el = d.getElementById("malus-rounds");
  if (!el) { el = d.createElement("div"); el.id = "malus-rounds"; d.body.appendChild(el); }
  return el;
}
function drawStrip() {
  stripTimer = null;
  const el = strip();
  if (!el) return;
  const scene = globalThis.canvas?.scene ?? playersScene();
  const c = counterOn(scene);
  if (!c || fightOn(scene)) { el.hidden = true; el.textContent = ""; return; }
  const gm = !!G().user?.isGM;
  const ps = onCounter(c).map((cb) => ({ name: cb.name ?? nameOf(cb.token), shown: gm || (!cb.hidden && !cb.token?.hidden),
    ticks: ticksOf(cb.actor), timed: timedOf(cb.actor) }));
  el.hidden = false;
  el.textContent = K.stripText({ round: c.round, people: ps, labels: labels() });
}
const redraw = () => { if (!stripTimer) stripTimer = setTimeout(drawStrip, T.strip); };
const CSS = `
  #malus-rounds{position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:64;max-width:calc(100vw - 640px);min-width:200px;
    padding:3px 12px;background:#1b1410e0;color:#e8dcc4;border:1px solid #6a4a3a;border-radius:8px;font-family:Signika,sans-serif;
    font-size:13px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;box-shadow:0 2px 8px #0008}
  #malus-rounds[hidden]{display:none}`;

// ---------------------------------------------------------------- wiring
// something that ticks may have come or gone: a look at the players' scene, if that actor stands on it
function actorChanged(a) {
  try {
    if (R.hold || !isActiveGM() || a?.documentName !== "Actor") return;
    const scene = playersScene();
    if (!scene) return;
    const on = a.isToken ? a.token?.parent?.id === scene.id : [...scene.tokens].some((t) => t.actorLink && t.actorId === a.id);
    if (on) soon(scene);
  } catch (e) { console.warn("Malus rounds | change", e); }
}
const parentActor = (doc) => (doc?.parent?.documentName === "Actor" ? doc.parent : doc?.parent?.parent?.documentName === "Actor" ? doc.parent.parent : null);
export function initRounds() {
  const H = globalThis.Hooks, d = DOC();
  if (d) { const style = d.createElement("style"); style.textContent = CSS; d.head.appendChild(style); }
  for (const h of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect", "createItem", "deleteItem"]) {
    H.on(h, (doc) => { actorChanged(parentActor(doc)); redraw(); });
  }
  for (const h of ["createCombat", "updateCombat", "createCombatant", "updateCombatant", "deleteCombatant", "canvasReady", "updateToken"]) H.on(h, redraw);
  H.on("deleteCombat", (c) => {
    redraw();
    try {   // a fight that ends with something still ticking: the counter opens at once, at the fight's round
      if (!K.isCounter(c) && c.started && !R.hold && isActiveGM()) soon(sceneOf(c), { round: c.round });
    } catch (e) { console.warn("Malus rounds | fight end", e); }
  });
  H.on("updateScene", (s, ch) => { if ("active" in (ch ?? {}) && s.active) { soon(s); redraw(); } });
  H.on("malusRoundEnd", onPassEnd);
  G().socket.on(CHANNEL, onSocket);
  globalThis.MalusRounds = Object.assign(R, { line, ticking, statusLine, closeIdle, look, ticksOf: (a) => ticksOf(a),
    counterOn: (s) => counterOn(s ?? playersScene())?.id ?? null, strip: () => DOC()?.getElementById("malus-rounds")?.textContent ?? "" });
  drawStrip();
  console.log("Malus rounds | ready");
}
