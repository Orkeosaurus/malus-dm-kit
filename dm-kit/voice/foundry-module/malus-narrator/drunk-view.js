// Malus Narrator: being drunk, as it looks (issue #182, brief project-files/briefs/drunk-mode.md). Every login runs this;
// the rules are drunk.js (the table's window) and drunk-engine.js (pure). Nothing here changes a sheet or the map:
//   - the sway: while the character played in THIS window is drunk, this window's map turns and drifts a little, slowly,
//     more with each failed Test and most when Stinking Drunk. Only the picture: no token moves, the map still works the
//     same under the mouse (Foundry reads a click through the turned map), chat and sheets stand still. It rests while the
//     player drags, aims, picks a spot or has a token's buttons open, and it stops when they are sober, dead or on
//     another map, and at once by the switch;
//   - the slur: a line that drunk character SAYS carries how drunk they were (flag drunk, 1 to 4) beside the words as
//     typed; each window draws it slurred, in the chat and in the speech bubble (bubbles.js asks drawnText). The DM, the
//     action log and the voice have the typed words; the mouse over the chat line shows them. Never table talk, whispers, commands, emotes, names or numbers;
//   - the switch "Sway and slur when my character is drunk", each login's own, beside "Shake my screen ...", and a button
//     for it on the drunk player's own note, which also carries the 1d10 of Stinking Drunk (the player's own roll).
// Tests on a stand-in window: tools/test/drunk.test.mjs. In Foundry: dm-kit/build-test/drunk-mode/test-drunk.mjs.
import * as E from "./drunk-engine.js";
import { understood } from "./bubbles.js";   // a line in a language this player does not know is Polyglot's to draw (#185)
import { press } from "./table.js";   // a press reaches the table's window (#135)

const MOD = "malus-narrator";
const KEY = "drunkView";
const SOFT_MS = 2500;      // this long to sway a degree more, so the first drink never jolts the map
const FRAME_MS = 30;       // about 33 pictures a second are enough for so slow a turn
const G = () => globalThis.game;
const clock = () => globalThis.performance?.now?.() ?? Date.now();
export const flagOf = (a) => a?.getFlag?.("world", E.FLAG) ?? a?.flags?.world?.[E.FLAG] ?? null;
export const isDead = (a) => !!a?.statuses?.has?.("dead") || !!a?.hasCondition?.("dead");
const windowOf = (a) => globalThis.MalusTests?.windowOf?.(a) ?? null;

// what the PC step reads: degree (the character's here), on (the map is swaying now), soft (how far it has grown), dice
// (the PC step's forced 1d10s, empty in play)
export const V = { degree: 0, on: false, soft: 0, ms: 0, at: 0, drawn: 0, base: null, put: null, held: false, dice: [] };

// ---------------------------------------------------------------- the switch
export function registerDrunkSetting() {          // effects.js, right under "Shake my screen ..."
  G().settings.register(MOD, KEY, {
    name: "Sway and slur when my character is drunk",
    hint: "While your character is drunk the map sways a little on your screen, and a drunk character's spoken lines look slurred in chat. Off: your map stands still and you read every line as it was typed. The rules stay the same.",
    scope: "client", config: true, type: Boolean, default: true, onChange: () => { look(); redraw(); },
  });
}
export const viewOn = () => { try { return G().settings.get(MOD, KEY) !== false; } catch { return true; } };

// ---------------------------------------------------------------- the sway
// how drunk the character played in this window is, on the map this window shows (0: nobody, sober, dead or elsewhere)
export function degreeHere(scene = globalThis.canvas?.scene) {
  let best = 0;
  for (const t of scene?.tokens ?? []) {
    const a = t.actor;
    if (a?.type !== "character") continue;
    const d = E.degreeOf(flagOf(a));
    if (d > best && windowOf(a)?.id === G().user.id && !isDead(a)) best = d;
  }
  return best;
}
const viewOf = (canvas) => canvas?.app?.view ?? canvas?.app?.canvas ?? null;
const AIMS = ["target", "ruler"];
export function resting(canvas = globalThis.canvas) {
  return V.held || !!canvas?.currentMouseManager?.isDragging || !!globalThis.MalusMapPoint?.picking?.() || AIMS.includes(G()?.activeTool)
    || !!canvas?.activeLayer?.preview?.children?.length || !!canvas?.hud?.token?.rendered;
}
// Where the map stands without the sway. Foundry keeps the stage in the middle of the screen; another module may have
// turned it (an isometric map): that turn stays under ours.
function baseNow(canvas) {
  const s = canvas.app?.screen ?? canvas.app?.renderer?.screen ?? null, b = V.base;
  return b.middle && s ? { x: s.width / 2, y: s.height / 2, r: b.r } : b;
}
function capture(canvas) {
  const st = canvas.stage, s = canvas.app?.screen ?? canvas.app?.renderer?.screen ?? null;
  V.base = { x: st.position.x, y: st.position.y, r: st.rotation, middle: !!s && Math.abs(st.position.x - s.width / 2) < 1 && Math.abs(st.position.y - s.height / 2) < 1 };
  V.put = null;
}
function place(canvas, { turn, x, y }) {
  const st = canvas.stage;
  if (V.put && st.rotation !== V.put.r) V.base.r = st.rotation;            // turned afresh by somebody else since
  if (V.put && !V.base.middle && (st.position.x !== V.put.x || st.position.y !== V.put.y)) Object.assign(V.base, { x: st.position.x, y: st.position.y });
  const b = baseNow(canvas);
  V.put = { r: b.r + turn, x: b.x + x, y: b.y + y };
  st.rotation = V.put.r;
  st.position.set(V.put.x, V.put.y);
  // as Foundry's own pan does: what was drawn for the old place is drawn again, and the map's buttons and bubbles follow
  canvas.hidden?.invalidateMasks?.();
  canvas.effects?.illumination?.invalidateDarknessLevelContainer?.();
  canvas.hud?.align?.();
  const hud = canvas.hud?.element;
  if (hud?.style) hud.style.rotate = turn ? `${turn}rad` : "";
}
function frame() {
  const canvas = globalThis.canvas;
  if (!V.on || !canvas?.ready || !canvas.stage) return;
  const now = clock(), dt = Math.max(0, Math.min(100, now - V.at));
  V.at = now;
  if (resting(canvas)) return;                                             // it stays as it stands until the hand is free
  V.ms += dt;
  V.soft = V.soft < V.degree ? Math.min(V.degree, V.soft + dt / SOFT_MS) : Math.max(V.degree, V.soft - dt / SOFT_MS);
  if (now - V.drawn < FRAME_MS) return;
  V.drawn = now;
  try { place(canvas, E.swayAt(V.ms, V.soft)); } catch (e) { console.warn("Malus drunk | sway", e); stop(); }
}
function start() {
  const canvas = globalThis.canvas;
  if (V.on || !canvas?.ready || !canvas.stage) return;
  capture(canvas);
  Object.assign(V, { on: true, soft: 0, ms: 0, at: clock(), drawn: 0 });
  canvas.app?.ticker?.add?.(frame);
}
function stop() {
  if (!V.on) return;
  V.on = false;
  const canvas = globalThis.canvas;
  try { canvas?.app?.ticker?.remove?.(frame); } catch { /* the map is gone */ }
  try { if (canvas?.stage) place(canvas, { turn: 0, x: 0, y: 0 }); } catch (e) { console.warn("Malus drunk | the map set straight", e); }
  V.put = null; V.base = null; V.soft = 0;
}
// does the map sway now, and how much
export function look() {
  try { V.degree = viewOn() ? degreeHere() : 0; } catch (e) { console.warn("Malus drunk | who is drunk here", e); V.degree = 0; }
  if (V.degree) start(); else stop();
  return V.degree;
}
function hands() {
  const w = globalThis.window;
  if (!w?.addEventListener) return;
  w.addEventListener("pointerdown", (ev) => { if (ev.target === viewOf(globalThis.canvas)) V.held = true; }, true);
  for (const k of ["pointerup", "pointercancel"]) w.addEventListener(k, () => { V.held = false; }, true);
  w.addEventListener("blur", () => { V.held = false; });
  w.addEventListener("pointermove", (ev) => { if (V.held && !ev.buttons) V.held = false; }, true);   // let go outside the window
}

// ---------------------------------------------------------------- the slur
// the speaker's window: the line keeps its words, and how drunk its speaker was goes beside them
export function onPreCreate(doc) {
  try {
    if (doc?.flags?.world?.malusLine?.kind !== "say" || doc.whisper?.length) return;
    const a = G().actors?.get?.(doc.speaker?.actor);
    const degree = a && !isDead(a) ? E.degreeOf(flagOf(a)) : 0;
    if (degree) doc.updateSource({ flags: { [MOD]: { drunk: degree } } });
  } catch (e) { console.warn("Malus drunk | a line", e); }
}
let named = { at: -Infinity, list: [] };
function namesHere() {
  if (clock() - named.at > 10000) {
    named = { at: clock(), list: [...(G().actors ?? []), ...(globalThis.canvas?.scene?.tokens ?? []), ...(G().users ?? []), ...(G().scenes ?? [])].map((x) => x?.name).filter(Boolean) };
  }
  return named.list;
}
function texts(node, out = []) {
  for (const c of node?.childNodes ?? []) { if (c.nodeType === 3) out.push(c); else texts(c, out); }
  return out;
}
// how slurred this window draws a line: 0 for a sober speaker, with the switch off, or in a language not known here
const slurOf = (msg) => { const d = msg?.flags?.[MOD]?.drunk; return d && viewOn() && understood(msg) ? d : 0; };
// a line's words as this window draws them, part: which piece of text of the line (a plain line has one)
export function drawnText(msg, text, part = 0) {
  const degree = slurOf(msg);
  return degree ? E.slur(text, degree, { seed: `${msg.id}.${part}`, names: namesHere() }) : text;
}
export function drawLine(msg, el) {
  const degree = slurOf(msg);
  if (!degree) return;
  const body = (el?.[0] ?? el)?.querySelector?.(".message-content");
  if (!body || body.dataset.malusSlur) return;
  body.dataset.malusSlur = String(degree);
  body.title = `As typed: ${String(body.textContent ?? "").trim()}`;
  for (const [i, t] of texts(body).entries()) t.textContent = drawnText(msg, t.textContent, i);
}

// ---------------------------------------------------------------- the player's note: its buttons (drunk.js writes it)
export const noteHtml = ({ roll = false } = {}) => `<p>${roll ? '<button type="button" data-malus-drunk="roll">Roll 1d10: Stinking Drunk</button> ' : ""}` +
  '<button type="button" data-malus-drunk="view">Stop the sway and the slur on my screen</button></p>';
const actorOf = (uuid) => { try { return globalThis.fromUuidSync?.(uuid) ?? null; } catch { return null; } };
const mayRoll = (a) => !!flagOf(a)?.stink?.owed && windowOf(a)?.id === G().user.id;
export function drawNote(msg, el) {
  const note = msg?.flags?.[MOD]?.drunkNote, node = el?.[0] ?? el;
  if (!note || !node?.querySelectorAll) return;
  for (const b of node.querySelectorAll("button[data-malus-drunk]")) {
    if (b.dataset.malusDrunk === "view") {
      if (!viewOn()) b.textContent = "Sway and slur on my screen again";
      b.addEventListener("click", (ev) => { ev.preventDefault(); G().settings.set(MOD, KEY, !viewOn()); });
    } else if (!mayRoll(actorOf(note.actor))) { b.disabled = true; b.title = "Nothing to roll now"; }
    else b.addEventListener("click", (ev) => { ev.preventDefault(); b.disabled = true; rollDie(actorOf(note.actor)).catch((e) => { console.warn("Malus drunk | the 1d10", e); b.disabled = false; }); });
  }
}
// The 1d10 in the open, with the table's own card where the world has it (key stinking-drunk); -> the number
export async function throwDie(a, name = E.first(a?.name)) {
  const forced = V.dice.shift();
  const roll = await new globalThis.Roll(forced === undefined ? "1d10" : String(Number(forced))).evaluate();
  const n = Number(roll.total), table = [...(G().tables ?? [])].find((t) => t.flags?.wfrp4e?.key === "stinking-drunk");
  const made = { speaker: { alias: name }, flavor: `Stinking Drunk (Core p. 121): ${E.stinkOf(n)?.name ?? ""}`, flags: { [MOD]: { machine: true } } };
  try {
    const found = table?.getResultsForRoll?.(n) ?? [];
    if (found.length) { await table.toMessage(found, { roll, messageData: made, messageOptions: { rollMode: "publicroll" } }); return n; }
  } catch (e) { console.warn("Malus drunk | the table's card", e); }
  try { await roll.toMessage(made, { rollMode: "publicroll" }); } catch (e) { console.warn("Malus drunk | the 1d10's card", e); }
  return n;
}
export async function rollDie(a) {
  if (!a || !mayRoll(a)) return null;
  const die = await throwDie(a);
  press("drunkDie", { actorUuid: a.uuid, die }, { what: "your Stinking Drunk roll", once: true });
  return die;
}
const draw = (msg, el) => { try { drawLine(msg, el); drawNote(msg, el); } catch (e) { console.warn("Malus drunk | a message", e); } };
// the notes (of one character, or all) and the drunk lines that this window has in its chat: [[message, its element]]
function drawnHere(only = null) {
  return [...(G()?.messages ?? [])].filter((m) => { const f = m.flags?.[MOD]; return only ? f?.drunkNote?.actor === only : f?.drunkNote || f?.drunk; })
    .flatMap((m) => [...(globalThis.document?.querySelectorAll?.(`[data-message-id="${m.id}"]`) ?? [])].map((node) => [m, node]));
}
// the switch was changed, or the 1d10 rolled: they are drawn again (one that is not in the log would be put at its end)
export function redraw(only = null) {
  for (const m of new Set(drawnHere(only).map(([x]) => x))) { try { globalThis.ui?.chat?.updateMessage?.(m); } catch { /* not drawn here */ } }
}

// ---------------------------------------------------------------- start (every login)
export function initDrunkView() {
  const H = globalThis.Hooks;
  hands();
  H.on("preCreateChatMessage", onPreCreate);
  H.on("renderChatMessageHTML", draw);
  H.on("canvasReady", look);
  H.on("canvasTearDown", stop);
  H.on("updateActor", (a, change) => {
    const w = change?.flags?.world;
    if (!w || !(E.FLAG in w || `-=${E.FLAG}` in w)) return;
    look(); redraw(a.uuid);
  });
  for (const k of ["createToken", "deleteToken", "updateUser", "userConnected"]) H.on(k, () => look());
  for (const k of ["createActiveEffect", "deleteActiveEffect"]) H.on(k, (e) => { if (e?.statuses?.has?.("dead")) look(); });
  for (const [m, node] of drawnHere()) draw(m, node);      // the log was drawn before this file started (after an F5)
  look();
}
