// Malus Narrator: the session opening's table side (issue #27, brief project-files/briefs/session-opening.md).
// When the session-start ready check closes, the bridge puts "opening": {id, recap, card, theme} in /state while
// the "Previously..." plays (panel/opening.py). The panel's poll hands the state here (Hooks "malusState"). The
// table's GM window (the voice's rule: the GM login, else the hidden Claude login) then shows the title card for
// everyone, with the Scene Transitions call the DM Tools macro's `card` uses, and starts the opening's theme
// through the score (score.js). When the opening leaves /state it ends the theme, which fades over 3 seconds.
// Once per id, also across an F5. The words and the clip come the usual way (panel.js, narrator.js).
// Test: tools/test/opening.test.mjs; in Foundry dm-kit/build-test/session-opening/.
import { setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, tableUser } from "./table.js";   // which window acts as the table (#135)
const SAVE = "malus-opening";
const GONE_MS = 120e3;          // no state of the opening's mode for this long (the bridge is down): its theme ends
const KEEP = 20;                // ids remembered
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- pure parts (tested in tools/test/opening.test.mjs) ----------
export const fresh = () => ({ seen: [], live: null });

// One look at the bridge's state. mem: {seen: [ids], live: {id, mode, at} | null}; st: /state, or null for a
// look with no state (the timer). Returns {mem, acts}: acts in order, each {do: "card", card} | {do: "theme", id,
// tracks?} | {do: "end", id}. tracks: the PC test's own (POST /opening), else the music library's play.
export function step(mem, st, now) {
  const m = { seen: [...(mem?.seen ?? [])], live: mem?.live ? { ...mem.live } : null };
  const acts = [];
  if (st && typeof st === "object") {
    const mode = String(st.mode ?? "campaign");
    const op = st.opening && typeof st.opening === "object" && st.opening.id ? st.opening : null;
    if (m.live && m.live.mode === mode && op?.id !== m.live.id) {      // over (or another one in its place)
      acts.push({ do: "end", id: m.live.id });
      m.live = null;
    }
    if (op && !m.seen.includes(op.id)) {
      m.seen = [...m.seen, op.id].slice(-KEEP);
      if (op.card) acts.push({ do: "card", card: op.card });
      if (op.theme) acts.push(Array.isArray(op.tracks) && op.tracks.length ? { do: "theme", id: op.id, tracks: op.tracks } : { do: "theme", id: op.id });
      m.live = { id: op.id, mode, at: now };
    } else if (op && m.live?.id === op.id) m.live.at = now;
  } else if (m.live && now - m.live.at > GONE_MS) {
    acts.push({ do: "end", id: m.live.id });
    m.live = null;
  }
  return { mem: m, acts };
}

// The title card as Scene Transitions takes it: the DM Tools macro's `card`, the card's own seconds.
export function cardOptions(card) {
  const secs = Number(card?.seconds);
  return {
    content: `<h1 style="font-family:serif">${esc(card?.title)}</h1>${card?.text ? `<p>${esc(card.text)}</p>` : ""}`,
    bgImg: "", bgColor: "#000000", fontColor: "#e8dcc0", fontSize: "28px",
    fadeIn: 800, delay: (Number.isFinite(secs) && secs > 0 ? secs : 5) * 1000, fadeOut: 800,
    skippable: true, gmHide: false, showUI: false,
  };
}

// ---------- in Foundry ----------
const load = () => { try { const j = JSON.parse(globalThis.localStorage?.getItem(SAVE) ?? "null"); return j && Array.isArray(j.seen) ? j : fresh(); } catch { return fresh(); } };
const keep = (m) => { try { globalThis.localStorage?.setItem(SAVE, JSON.stringify(m)); } catch {} };

let mem = null;
const trail = [];
const note = (what) => { trail.push(`${new Date().toTimeString().slice(0, 8)} ${what}`); if (trail.length > 30) trail.shift(); };

async function act(a) {
  if (a.do === "card") {
    const api = game.modules.get("scene-transitions")?.active ? game.modules.get("scene-transitions").api : null;
    if (!api?.macro) { note("card: Scene Transitions is not active"); return console.warn("Malus DM | opening: Scene Transitions is not active, so no title card"); }
    api.macro(cardOptions(a.card), true);
    note(`card "${a.card?.title ?? ""}"`);
    return;
  }
  const sound = globalThis.MalusSoundscape;
  if (!sound?.handle) { note(`${a.do}: the soundscape isn't loaded`); return; }
  const r = await sound.handle(a.do === "theme" ? { op: "score", opening: a.id, start: true, ...(a.tracks ? { tracks: a.tracks } : {}) }
    : { op: "score", opening: a.id, end: true });
  note(`${a.do} ${a.id}: ${r}`);
}

function look(st) {
  if (game.user?.isGM === false) return;         // a player's window never plays it
  if (!tableUser()) return;     // every Gamemaster window is still loading: it is looked at again once one is the table
  mem ??= load();
  const out = step(mem, st, Date.now());
  mem = out.mem;
  if (out.acts.length) keep(mem);
  if (!tableGM()) return;       // the table's window plays it; this one only keeps up, for when it is the table in the middle of one
  for (const a of out.acts) act(a).catch((e) => console.warn("Malus DM | opening failed", e));
}

export function initOpening() {
  Hooks.on("malusState", (st) => { try { look(st); } catch (e) { console.warn("Malus DM | opening failed", e); } });
  setInterval(() => { try { look(null); } catch {} }, 5000);
  globalThis.MalusOpening = { build: "session-opening 2026-11-21", state: () => ({ ...(mem ?? load()) }), trail: () => [...trail] };
  console.log("Malus DM | session opening ready");
}
