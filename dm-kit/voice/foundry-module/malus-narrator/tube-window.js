// Malus Narrator: the Foundry Tube player comes back after a reload the way this window left it (2026-11-20,
// brief project-files/briefs/tube-window.md; Dustin: "yes" to the player coming back open by itself).
// Foundry Tube 1.5.0 hides its player after every load ("Hide on Startup"). On every client, this file
// remembers the player's state in this browser's localStorage ("malus.tubeWindow": shown, minimized, top,
// left) and puts it back after a load. A window that never touched the player keeps Foundry Tube's default
// (hidden), so players see no change. Foundry Tube's files and settings are left alone.
// Loaded from narrator.js's ready hook. The "tube" op in soundscape.js reads and sets it.
import { setTimeout, setInterval, clearTimeout, clearInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
const KEY = "malus.tubeWindow";
const MIN_H = 58;                     // Foundry Tube's minimized height
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- this browser's saved state ----------
const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Math.round(Number(v)));
export function clean(v) {
  if (!v || typeof v !== "object") return null;
  return { shown: !!v.shown, minimized: !!v.minimized, top: num(v.top), left: num(v.left) };
}
export const STORE = {
  get() { try { return clean(JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "null")); } catch { return null; } },
  set(v) { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(clean(v))); return true; } catch { return false; } },
};
const same = (a, b) => !!a && !!b && a.shown === b.shown && a.minimized === b.minimized && a.top === b.top && a.left === b.left;

// ---------- pure helpers (tested on mocks: tools/test/tube-window.test.mjs) ----------
const isMin = (app) => !!(app.isCustomMinimized ?? app.element?.classList?.contains?.("custom-minimized"));
const px = (s) => num(parseFloat(String(s ?? "")));

// The player as it is now, or null when Foundry Tube hasn't drawn it.
export function snapshot(app) {
  const el = app?.element;
  if (!app?.rendered || !el) return null;
  const p = app.position ?? {};
  return { shown: el.style.display !== "none", minimized: isMin(app), top: num(p.top) ?? px(el.style.top), left: num(p.left) ?? px(el.style.left) };
}

// Top and left kept inside the window (Foundry's setPosition clamps the whole window again).
export function clampPos(top, left, { width = 580, height = 360 } = {}, view = globalThis) {
  const W = Number(view?.innerWidth) || 1920, H = Number(view?.innerHeight) || 1080;
  const c = (v, hi) => Math.min(Math.max(0, v), Math.max(0, hi));
  return { top: c(top, H - height), left: c(left, W - width) };
}

// Puts the player the way `saved` says. Returns what it changed (empty when nothing was to do).
// Order: minimize first (Foundry Tube measures the element then, so a hidden one is made measurable without
// showing it), then the position (a minimized window is 58 high), then shown or hidden.
export async function restore(app, saved, view = globalThis) {
  const el = app?.element, s = clean(saved);
  if (!el || !s) return [];
  const done = [];
  if (s.minimized !== isMin(app) && typeof app.minimize === "function") {
    const hidden = el.style.display === "none";
    if (hidden) { el.style.visibility = "hidden"; el.style.display = ""; }
    try { await app.minimize(); done.push(s.minimized ? "minimized" : "un-minimized"); }
    catch (e) { console.warn("Malus DM | tube window: minimize failed", e); }
    finally { if (hidden) { el.style.display = "none"; el.style.visibility = ""; } }
  }
  if (s.top !== null && s.left !== null && typeof app.setPosition === "function") {
    const size = { width: Number(app.position?.width) || 580, height: isMin(app) ? MIN_H : Number(app.position?.height) || 360 };
    const at = clampPos(s.top, s.left, size, view);
    const now = snapshot(app);
    if (now?.top !== at.top || now?.left !== at.left) {
      try { app.setPosition(at); done.push(`moved to top ${at.top}, left ${at.left}`); } catch (e) { console.warn("Malus DM | tube window: setPosition failed", e); }
    }
  }
  if (s.shown && el.style.display === "none") { el.style.display = ""; done.push("shown"); }
  else if (!s.shown && el.style.display !== "none") { el.style.display = "none"; done.push("hidden"); }
  if (s.shown) { try { app.bringToFront?.(); } catch {} }
  return done;
}

// ---------- restore, then watch (one per page) ----------
const W = { app: null, el: null, obs: null, timer: null, beat: null, watching: false, store: STORE, last: null, restored: [] };

function saveNow() {
  clearTimeout(W.timer); W.timer = null;
  const s = snapshot(W.app);
  if (!s || same(s, W.last)) return false;
  if (W.store.set(s)) W.last = s;
  return true;
}

function observe(app, Observer, debounceMs) {
  W.obs?.disconnect?.();
  W.el = app.element;
  W.obs = new Observer(() => { clearTimeout(W.timer); W.timer = setTimeout(saveNow, debounceMs); W.timer?.unref?.(); });
  W.obs.observe(W.el, { attributes: true, attributeFilter: ["style", "class"] });
}

// The whole sequence: wait for Foundry Tube's player, put it back as saved, then save every change.
// Options are for the mock tests; the defaults are the real ones.
export async function keep({
  getApp = () => globalThis.tubeApp, store = STORE, view = globalThis, Observer = globalThis.MutationObserver,
  hideOnStartup = () => { try { return !!game.settings.get("foundry-tube", "hideOnStartup"); } catch { return true; } },
  pollMs = 250, maxMs = 20000, hideWaitMs = 5000, settleMs = 600, recheckMs = 1500, debounceMs = 500, beatMs = 5000,
} = {}) {
  stop();
  W.store = store;
  const ready = () => { const a = getApp(); return a?.rendered && a.element ? a : null; };
  let app = null;
  for (let t = 0; !(app = ready()) && t < maxMs; t += pollMs) await wait(pollMs);
  if (!app) return { ok: false, why: "Foundry Tube's player was not drawn in time" };
  // Foundry Tube hides the player right after its first render; let that land before putting it back
  if (hideOnStartup()) for (let t = 0; app.element.style.display !== "none" && t < hideWaitMs; t += pollMs) await wait(pollMs);
  await wait(settleMs);
  app = ready() ?? app;
  W.app = app;
  const saved = store.get();
  W.last = saved;
  W.restored = saved ? await restore(app, saved, view) : [];
  if (saved) {
    await wait(recheckMs);                                   // a late first render elsewhere may hide it again
    if (snapshot(app)?.shown !== saved.shown) W.restored.push(...(await restore(app, saved, view)).map((x) => `${x} (again)`));
  }
  if (typeof Observer === "function") observe(app, Observer, debounceMs);
  // a forced close and a new render make a new element: watch that one instead
  W.beat = setInterval(() => { const a = ready(); if (a && (a !== W.app || a.element !== W.el) && typeof Observer === "function") { W.app = a; observe(a, Observer, debounceMs); } }, beatMs);
  W.beat?.unref?.();
  W.watching = true;
  return { ok: true, saved, restored: W.restored };
}

export function stop() {
  W.obs?.disconnect?.(); W.obs = null;
  clearTimeout(W.timer); W.timer = null;
  clearInterval(W.beat); W.beat = null;
  W.watching = false; W.app = null; W.el = null;
}

// For op "tube": the player now, what this browser has saved, and whether changes are being saved; with the
// login and the page's load time, so the PC test knows which window answered and that it was reloaded.
export function state(app = globalThis.tubeApp) {
  return {
    ...(snapshot(app) ?? { shown: false, minimized: false, top: null, left: null }), saved: W.store.get(), watching: W.watching,
    restored: W.restored, user: globalThis.game?.user?.name ?? null, loaded: globalThis.performance?.timeOrigin ?? null,
  };
}

// A change waiting for its debounce is saved now (on pagehide, so a change made just before F5 is kept).
export function flush() { return W.timer ? saveNow() : false; }

// For op "tube" with show / minimized / top / left: change the player and save it at once.
export async function set(app = globalThis.tubeApp, a = {}, view = globalThis) {
  const now = snapshot(app);
  if (!now) return "Foundry Tube hasn't drawn its player in this window yet (try again in a few seconds)";
  const want = {
    shown: a.show !== undefined ? a.show === true || a.show === "true" : now.shown,
    minimized: a.minimized !== undefined ? a.minimized === true || a.minimized === "true" : now.minimized,
    top: a.top !== undefined ? num(a.top) : now.top, left: a.left !== undefined ? num(a.left) : now.left,
  };
  await restore(app, want, view);
  if (W.watching && W.app === app) saveNow();
  else if (W.store.set(snapshot(app))) W.last = snapshot(app);
  return state(app);
}

export function initTubeWindow() {
  if (!game.modules.get("foundry-tube")?.active) return;
  globalThis.addEventListener?.("pagehide", flush);
  keep().then((r) => {
    if (!r.ok) console.warn(`Malus DM | tube window: ${r.why}`);
    else console.log(`Malus DM | tube window ready${r.restored.length ? ` (${r.restored.join(", ")})` : r.saved ? "" : " (nothing saved yet: Foundry Tube's default)"}`);
  }).catch((e) => console.error("Malus DM | tube window failed", e));
}
