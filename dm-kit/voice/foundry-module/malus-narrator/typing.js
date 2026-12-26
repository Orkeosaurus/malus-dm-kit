// Malus Narrator: who is typing a line for the table (2026-11-25, brief project-files/briefs/gather-table.md section
// 1, issue #57). Each window tells the bridge when its player is typing a line that would reach the DM, so a line
// sent a moment earlier by another player waits a few seconds and the DM answers them both in one turn
// (panel\gather.py). Nothing of what is typed is ever sent, only that someone is typing.
//   Typing: a keystroke in the box within the last 4 seconds, with at least two characters in it. "on" goes when
//   that starts and again every 2 seconds while it lasts; "off" when the box is emptied, the line stops being one
//   for the table (Private, Rules or Bug; a skipped chat command) or 6 seconds pass with no keystroke. A line that
//   is sent needs no "off": the line itself tells the bridge (bridge.say), and an "off" racing it over the relay
//   could let the other player's line go a moment too early. Text left sitting in a box is not typing.
//   Boxes: the panel's typing box and Foundry's chat box. Not counted: the panel's Private, Rules and Bug modes,
//   a chat command other than /ic, /ooc, /emote and /me (whispers, rolls, /rules, /bug, /map, /look, /ready, ...),
//   the Claude login and a login with no PC in this mode (panel.js decides, through may()).
// Pure parts (forTable, Typer, waitingLine, statusLine) and the listeners (startTyping, given its world by panel.js); tests:
// tools/test/typing.test.mjs. Campaign-neutral.
import { setInterval } from "./clock.js";   // a covered window keeps time (#52)
import { stripLine } from "./dm-stopped.js";

export const FRESH_MS = 4000;   // a keystroke this recent is typing
export const EVERY_MS = 2000;   // "on" again this often while it lasts
export const IDLE_MS = 6000;    // "off" after this long with no keystroke
export const MIN_CHARS = 2;
const CHAT_SAYS = new Set(["ic", "ooc", "emote", "me"]);   // chat commands whose line still reaches the table

// Is a box's text, as it stands, a line for the table? box: "panel" or "chat"; quiet: the panel is in Private, Rules
// or Bug mode (its line goes to the DM alone, the clerk or the findings file).
export function forTable(text, { box = "panel", quiet = false } = {}) {
  const t = String(text ?? "").trim();
  if (t.length < MIN_CHARS) return false;
  if (box !== "chat") return !quiet;
  const m = /^\/(\S*)/.exec(t);
  return !m || CHAT_SAYS.has(m[1].toLowerCase());
}

// When to send what. send(on) is called with true or false; now() is the time in ms.
export class Typer {
  constructor(send, now = () => Date.now()) {
    this.send = send;
    this.now = now;
    this.on = false;
    this.last = 0;     // the last keystroke that counted
    this.at = 0;       // the last "on" sent
  }

  key(text, opts) {    // a keystroke in a box: its text after it
    const t = this.now();
    if (!forTable(text, opts)) return this.stop();
    this.last = t;
    if (!this.on || t - this.at >= EVERY_MS) this.#say(t);
  }

  tick() {             // about once a second
    if (!this.on) return;
    const t = this.now();
    if (t - this.last >= IDLE_MS) return this.stop();
    if (t - this.last < FRESH_MS && t - this.at >= EVERY_MS) this.#say(t);
  }

  sent() {             // the line went: the bridge hears it from the line itself
    this.on = false;
    this.last = 0;
  }

  stop() {
    if (!this.on) return;
    this.on = false;
    this.send(false);
  }

  #say(t) {
    this.on = true;
    this.at = t;
    this.send(true);
  }
}

// The status line while the DM waits (GET /state "waiting"), as this login sees it: the one typing sees "you", never
// their own name. "waiting for Riki to finish typing", "waiting for you and Sable ...", three or more: "the others".
// null when nobody is named (the hold's short grace: panel.js shows "thinking").
export function waitingLine(waiting, me) {
  if (!waiting) return null;
  if (!Array.isArray(waiting.typing)) return waiting.line ?? null;          // an older bridge
  const mine = waiting.typing.some((w) => w.id === me);
  const others = [...new Set(waiting.typing.filter((w) => w.id !== me).map((w) => w.name).filter(Boolean))];
  const names = (mine ? ["you"] : []).concat(others);
  if (!names.length) return null;
  const who = names.length === 1 ? names[0] : names.length === 2 ? `${names[0]} and ${names[1]}` : "the others";
  return `waiting for ${who} to finish typing`;
}

// The panel's status line for a GET /state, as this login sees it: {text, busy, err?}. A MAGI vote (#113) has words of its own,
// also while the DM is not at work (a foe's blow code holds); the bridge never says "voting" for a plot vote.
// A DM that has stopped (#137) is said until it answers again: nobody waits for a reply that is not coming.
export function statusLine(st, me, now = Date.now() / 1000) {
  if (st.voting) return { text: "The MAGI are voting…", busy: true };
  if (st.busy) return { text: `The DM is ${st.status}…`, busy: true };
  if (st.waiting) return { text: `The DM is ${waitingLine(st.waiting, me) ?? "thinking"}…`, busy: true };
  if (st.stopped) return { text: stripLine(st.stopped, now), busy: false, err: true };
  return { text: "Your move.", busy: false };
}

// Foundry's chat box, whichever element an event came from (v12 to v14: textarea#chat-message in the chat form).
export function chatBox(el) {
  const box = el?.closest?.("#chat-message, textarea[name='chat-message'], .chat-form textarea, #chat-form textarea");
  return box ?? null;
}
const textOf = (box) => (typeof box.value === "string" ? box.value : box.textContent ?? "");

// The two listeners. send(on): to the bridge (panel.js api("/typing")); panelBox: the panel's textarea; quiet(): the
// panel is in Private, Rules or Bug mode; may(): this login plays a PC in this mode. doc, hooks, every: the page's
// (tests pass their own). Returns the Typer: panel.js calls sent() when the panel sends and stop() on a mode change.
export function startTyping({ send, panelBox = null, quiet = () => false, may = () => true, doc = globalThis.document,
  hooks = globalThis.Hooks, every = setInterval } = {}) {
  const typer = new Typer((on) => { try { send(on); } catch (e) { console.warn("Malus DM | typing", e); } });
  const key = (text, box) => {
    try { if (may()) typer.key(text, { box, quiet: box === "panel" && quiet() }); else typer.stop(); }
    catch (e) { console.warn("Malus DM | typing", e); }
  };
  panelBox?.addEventListener?.("input", () => key(panelBox.value, "panel"));
  doc?.addEventListener?.("input", (ev) => { const b = chatBox(ev.target); if (b) key(textOf(b), "chat"); }, true);
  doc?.addEventListener?.("keydown", (ev) => {
    if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing && chatBox(ev.target)) typer.sent();
  }, true);
  hooks?.on?.("chatMessage", () => { typer.sent(); });   // returns nothing: never stops the message
  every(() => typer.tick(), 1000);
  return typer;
}
