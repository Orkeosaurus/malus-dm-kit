// Malus Narrator: a PC test reloads the Gamemaster window itself, so nobody has to press F5 there (Dustin,
// 2026-11-23: "can claude press f5 itself", then "yes"). Thread "Let tests reload the Gamemaster window",
// brief project-files/briefs/reload-gm-window.md.
// The PC step's command (dm-kit/build-test/reload-gm/reload-gm.mjs) puts a message on this module's socket from the
// hidden Claude login: { malusReload: { op, id, to, from, why?, delay?, refresh? } }. Only the window of user `to` answers,
// with { malusReloadReply: { id, to, from, state, page, loadedAt, user, sender, why?, inMs? } }:
//   op "ping"    state "here": which page this is and when it loaded, so the command can tell a reloaded window
//                from the old one, and whether it runs files older than the ones on disk
//   op "reload"  state "soon": a notice with a "Not now" button, then location.reload() after `delay` (5 s);
//                or state "refused"; or, after "soon", state "stopped" (Not now pressed, or a player logged in).
//                Just before the reload the module's files are fetched again past the browser's cache (`refresh`: the
//                file names on disk, and those this page loaded), so the page that comes back runs the files on disk:
//                a reload alone can keep an old copy (the PC step of 2026-11-28, NPC state and movement Build 2).
// The guards are all here, in the window that reloads: the asker must be a GM user of this world (the sender id
// Foundry's socket gives, else `from`); only a GM window reloads; never while a player login is connected (checked
// when asked and again just before the reload). It saves nothing and changes nothing in the world.
// Imported first by narrator.js. Tests: tools/test/reload.test.mjs. In Foundry: the brief's PC step.
export const CHANNEL = "module.malus-narrator";
export const DELAY = 5000;
export const WHY = "so it runs the latest Malus files for a test";

// This page: a new id on every load; when the browser started loading it, by the wall clock the PC's file times use
// (now less the page's own elapsed time: performance.timeOrigin alone can drift from the wall clock after a sleep).
export const PAGE = {
  id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  loadedAt: Math.round(Date.now() - (Number(globalThis.performance?.now?.()) || 0)),
};

export const clampDelay = (ms) => {
  const n = Number(ms);
  return ms === undefined || ms === null || !Number.isFinite(n) ? DELAY : Math.min(30000, Math.max(1000, Math.round(n)));
};
const plainWhy = (s) => {
  const t = typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, 160).replace(/[\s.!?,;:]+$/, "") : "";
  return t || WHY;
};
export const players = (g) => g.users.filter((u) => u.active && !u.isGM).map((u) => u.name);

// The module's own files to fetch again before a reload: the names the asker sent (plain file names only, so nothing
// outside this module's folder) and the module files this page loaded (its resource entries' URLs).
export const MODULE_PATH = "modules/malus-narrator/";
const FILE = /^[A-Za-z0-9_][A-Za-z0-9_.-]*\.(?:m?js|json|css)$/;
export function refreshList(names, loaded = []) {
  const out = new Set();
  for (const n of (Array.isArray(names) ? names : []).slice(0, 300)) if (typeof n === "string" && FILE.test(n)) out.add(MODULE_PATH + n);
  for (const u of Array.isArray(loaded) ? loaded : []) {
    const m = String(u).match(/\/modules\/malus-narrator\/([^/?#]+)(?:[?#]|$)/);
    if (m && FILE.test(m[1])) out.add(MODULE_PATH + m[1]);
  }
  return [...out];
}
// Each fetched with cache "reload": past the browser's cache, which then keeps the fresh copy. ms at most: a fetch that
// hangs never holds the reload up. -> how many came back, or -1 when the time ran out
export async function refreshFiles(urls, fetchFn = globalThis.fetch, ms = 8000) {
  if (!urls?.length || typeof fetchFn !== "function") return 0;
  let timer = null;
  const all = Promise.allSettled(urls.map((u) => Promise.resolve().then(() => fetchFn(u, { cache: "reload" }))))
    .then((r) => r.filter((x) => x.status === "fulfilled").length);
  const n = await Promise.race([all, new Promise((r) => { timer = setTimeout(() => r(-1), ms); })]);
  clearTimeout(timer);
  return n;
}

// The decisions, with Foundry and the page handed in (tested on mocks).
export function createReload({ g, emit, reload, notice, later, cancel, page = PAGE }) {
  let wait = null;                                   // the reload counting down: { timer, shown, asker, id }
  const reply = (q, to, state, more = {}) => emit({ malusReloadReply: {
    id: q.id, to, from: g.user.id, state, page: page.id, loadedAt: page.loadedAt, user: g.user.name, ready: !!g.ready,
    narrator: !!globalThis.MalusNarrator, ...more } });
  const stop = (why) => {
    if (!wait) return;
    const w = wait;
    wait = null;
    cancel(w.timer);
    try { w.shown?.close(); } catch {}
    reply(w.q, w.asker, "stopped", { why });
  };
  function handle(msg, senderId) {
    const q = msg?.malusReload;
    if (!q || q.to !== g.user.id) return;
    const askerId = senderId || q.from;              // Foundry's own sender id wins over what the message says
    const asker = g.users.get(askerId);
    if (!asker?.isGM) return;
    const sender = senderId || null;
    if (q.op === "ping") return reply(q, askerId, "here", { sender });
    if (q.op !== "reload") return;
    if (!g.user.isGM) return reply(q, askerId, "refused", { sender, why: "only a GM window reloads this way" });
    const on = players(g);
    if (on.length) return reply(q, askerId, "refused", { sender, why: `a player is logged in (${on.join(", ")})` });
    if (wait) return reply(q, askerId, "soon", { sender, inMs: wait.ms });
    const ms = clampDelay(q.delay);
    const secs = Math.round(ms / 1000);
    wait = { q, asker: askerId, ms, timer: null, shown: null };
    wait.shown = notice(`Claude will reload this window in ${secs} second${secs === 1 ? "" : "s"}, ${plainWhy(q.why)}.`,
      () => stop("Not now was pressed in the window"));
    wait.timer = later(() => {
      if (!wait) return;
      const now = players(g);
      if (now.length) return stop(`a player logged in (${now.join(", ")})`);
      try { wait.shown?.close(); } catch {}
      const refresh = wait.q.refresh;
      wait = null;
      console.log(`Malus Narrator | reloading this window, as ${asker.name} asked (a PC test)`);
      reload(refresh);
    }, ms);
    return reply(q, askerId, "soon", { sender, inMs: ms });
  }
  return { handle, pending: () => !!wait, page };
}

// The notice at the top of the window, with its Not now button.
function showNotice(text, onNotNow) {
  const d = globalThis.document;
  if (!d?.body) return { close() {} };
  d.getElementById("malus-reload-notice")?.remove();
  const el = d.createElement("div");
  el.id = "malus-reload-notice";
  el.style.cssText = "position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:10000;display:flex;gap:14px;"
    + "align-items:center;padding:10px 16px;background:#1d1a16f5;color:#eadfc8;border:2px solid #c9a24a;border-radius:10px;"
    + "box-shadow:0 6px 30px #000c;font:15px/1.4 var(--font-body, serif);max-width:640px";
  const words = d.createElement("span");
  words.textContent = text;
  const button = d.createElement("button");
  button.type = "button";
  button.textContent = "Not now";
  button.style.cssText = "flex:0 0 auto;width:auto;padding:2px 12px;cursor:pointer";
  button.addEventListener("click", () => { el.remove(); onNotNow(); });
  el.append(words, button);
  d.body.append(el);
  return { close: () => el.remove() };
}

export function initReload(g = globalThis.game) {
  const r = createReload({
    g,
    emit: (m) => g.socket.emit(CHANNEL, m),
    // the module's files fetched again first (refreshList, refreshFiles), then the reload, whatever came back
    reload: (names) => {
      let loaded = [];
      try { loaded = globalThis.performance?.getEntriesByType?.("resource")?.map((e) => e.name) ?? []; } catch {}
      refreshFiles(refreshList(names, loaded)).catch(() => 0).then((n) => {
        if (n < 0) console.warn("Malus Narrator | the module's files took too long to fetch again: reloading all the same");
        globalThis.location?.reload();
      });
    },
    notice: showNotice,
    later: (fn, ms) => setTimeout(fn, ms),           // one timer, no chain: a window in the background still fires it
    cancel: (t) => clearTimeout(t),
  });
  g.socket.on(CHANNEL, (msg, senderId) => {
    try { r.handle(msg, typeof senderId === "string" ? senderId : undefined); }
    catch (e) { console.error("Malus Narrator | reload by command", e); }
  });
  globalThis.MalusReload = { page: PAGE.id, loadedAt: PAGE.loadedAt, pending: r.pending };
  return r;
}

globalThis.Hooks?.once?.("ready", () => { try { initReload(); } catch (e) { console.error("Malus Narrator | reload by command failed to load", e); } });
