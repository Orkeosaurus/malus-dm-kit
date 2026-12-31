// Malus Narrator: the guided tutorial's Tips box (issue #101 Build 2, brief project-files/briefs/tutorial-adventure.md,
// section 7). The rule is tips-engine.js (pure, tested); this file is its hands in Foundry.
//   - The box: a small box at the top of Foundry's right column, under the GM screen strip (gm-screen.js), at the
//     sidebar's width. One tip at a time (a title, two or three short lines, the page). "Got it" folds it; "Tips" opens
//     the list of every tip this login has had; the fold button folds the box to one small bar (each browser remembers,
//     "malus.tips" in localStorage, with what it has folded with Got it). Shown only while a tutorial runs and this
//     window's map is the sandbox's, and never on the hidden "Claude" login. A host tip shows only where the game's owner is (party.js ownerHere: a
//     Gamemaster window, else the owner's seat, #168).
//   - The signals: each window watches what Foundry gives it (its own rolls, chat lines, sheet, token, papers, whispers,
//     Wounds, lights, maps; the host window its own host moments) and turns them into events (tips-engine.js). The one
//     table window (the hub, table.js: the hidden login's while no Gamemaster window is in) also watches the table's own events
//     (doors, strangers known, opposed cards, a fight starting). A tip shows at once on the window that saw it.
//   - The record: marks go to the hub (a socket message), which writes them to the world setting "tutorialTips" (every
//     window reads it: the Tips list survives a reload) and to the bridge (POST /tutorial {op: "seen"}: the run's report).
//     The hub mirrors the bridge's run (GET /tutorial) into the setting every 10 s, so a start, reset or end shows
//     everywhere. Players never reach the bridge themselves.
// Tips are fixed text (sandbox/tutorial/tips.json, deployed beside the sandbox's data); a tip costs no DM turn.
// globalThis.MalusTips: the PC step's handle (dm-kit/build-test/tutorial/test-tips.mjs). Generic: no player, PC or story name.
import { setTimeout, setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, hostUser, onStart } from "./table.js";   // which window acts as the table (#135)
import * as E from "./tips-engine.js";
import { tutorialRunning, playCopyOf, playCopies, ownerHere } from "./party.js";
import { isFight } from "./rounds-engine.js";

const MOD = "malus-narrator", SETTING = "tutorialTips", CH = "module.malus-narrator";
const BRIDGE = "http://127.0.0.1:30777";
const KEY = "malus.tips", ID = "malus-tips";
const POLL_MS = 10000;
const S = { T: null, tips: null, test: false, pending: {}, host: {}, lastScene: null, wounds: new Map(), el: null, list: false,
  wasRunning: false, lastBeat: null, queue: Promise.resolve(), last: [] };

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const isClaude = () => game.user?.name === "Claude";
const takesPart = () => !isClaude() || S.test;
const hubWin = () => tableGM() || (S.test && isClaude() && !hostUser());
const hostWin = () => ownerHere(game.user) || (isClaude() && S.test);
const sandboxScene = (s) => !!s?.getFlag?.("world", "tutorial");
const state = () => { try { return game.settings.get(MOD, SETTING) ?? {}; } catch { return {}; } };
const running = () => tutorialRunning() && !!state().started;
const myPlay = () => playCopyOf(game.user);
const seenNow = () => {
  const st = state();
  if (S.pending.started !== st.started) S.pending = { started: st.started, seen: {} };
  const out = JSON.parse(JSON.stringify(st.seen ?? {}));
  for (const [lid, got] of Object.entries(S.pending.seen)) { out[lid] ??= {}; for (const [w, x] of Object.entries(got)) out[lid][w] ??= x; }
  return out;
};
const ctx = (extra = {}) => ({ user: game.user.name, plays: !!myPlay(), host: hostWin(), hub: hubWin(), ...extra });

// this browser's own memory: which run, what it folded with "Got it", whether the box is folded
const store = {
  get() { try { return JSON.parse(localStorage.getItem(KEY) ?? "null") ?? {}; } catch { return {}; } },
  set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } },
};
function mine() {
  const v = store.get(), started = state().started ?? null;
  return v.started === started ? { got: v.got ?? [], folded: !!v.folded, started } : { got: [], folded: !!v.folded, started };
}

async function bridge(path, body) {
  try {
    const r = await fetch(BRIDGE + path, body === undefined ? { cache: "no-store" }
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return await r.json();
  } catch (e) { return { ok: false, error: e?.message ?? "the bridge did not answer" }; }
}

// ---------- marks ----------
// events seen on this window -> the marks they earn -> shown here at once, recorded by the hub
function local(evs, extra = {}) {
  if (!(takesPart() || hubWin()) || !S.T || !running()) return [];
  const marks = [];
  for (const ev of [evs].flat()) {
    if (!ev) continue;
    for (const m of E.due(S.T, seenNow(), ev, ctx(extra))) if (!marks.some((x) => x.id === m.id)) marks.push(m);
  }
  if (!marks.length) return marks;
  S.pending.seen = E.addSeen(S.pending.seen, marks, Date.now() / 1000);
  S.last = marks;
  draw();
  if (hubWin()) apply(marks, extra.user ?? game.user.name);
  else game.socket.emit(CH, { malusTips: { marks, from: game.user.id } });
  return marks;
}

// on the hub: into the world setting, then the bridge (one at a time, with the mirror)
function apply(marks, from, any = false) {
  const ok = (marks ?? []).filter((m) => m && typeof m.id === "string" && (any || m.who === E.TABLE || m.who === from));
  if (!ok.length) return S.queue;
  S.queue = S.queue.then(async () => {
    const st = state();
    if (!st.started) return;
    const seen = E.addSeen(st.seen, ok, Date.now() / 1000);
    if (JSON.stringify(seen) !== JSON.stringify(st.seen ?? {})) await game.settings.set(MOD, SETTING, { ...st, seen });
    for (const m of ok) await bridge("/tutorial", { op: "seen", id: m.id, who: m.who });
  }).catch((e) => console.warn("Malus DM | tips: recording a mark failed", e));
  return S.queue;
}

// on the hub: the bridge's run into the world setting (a start, a reset, the DM's beat marks, the end)
function mirror() {
  S.queue = S.queue.then(async () => {
    const r = await bridge("/tutorial");
    const st = state();
    let next;
    if (r.error) next = tutorialRunning() ? st : {};   // no bridge: keep what is while a tutorial runs
    else next = E.fromBridge(r);
    if (next.started && !tutorialRunning()) next = {};
    if (JSON.stringify(next) !== JSON.stringify(st)) await game.settings.set(MOD, SETTING, next);
  }).catch((e) => console.warn("Malus DM | tips: mirror failed", e));
  return S.queue;
}

// ---------- the box ----------
const CSS = `
#${ID}{flex:none;order:-1;position:relative;width:var(--sidebar-width,300px);pointer-events:all;margin-top:4px;
  background:#1d1a14ee;color:#eadfc8;border:1px solid #8a6d3b;border-radius:6px;box-shadow:0 0 10px #000;font-size:13px;line-height:1.35}
#${ID}.floating{position:fixed;top:16px;right:340px;z-index:65}
#${ID}[hidden]{display:none}
#${ID} .mt-head{display:flex;align-items:center;gap:6px;padding:4px 8px;border-bottom:1px solid #5a4a30}
#${ID} .mt-head b{flex:1;color:#f0d9a0;font-size:12px;letter-spacing:.04em;text-transform:uppercase}
#${ID} button{flex:none;width:auto;line-height:18px;padding:1px 8px;font-size:12px;background:#2c241a;color:#f1d79a;border:1px solid #7a6440}
#${ID} .mt-body{padding:6px 10px 8px}
#${ID} .mt-title{font-weight:bold;color:#f0d9a0;margin-bottom:2px}
#${ID} .mt-page{margin-top:4px;font-size:11px;opacity:.7}
#${ID} .mt-host{font-size:11px;color:#9fc3e8}
#${ID} .mt-list{max-height:40vh;overflow:auto;padding:4px 10px 8px}
#${ID} .mt-list details{border-top:1px solid #3a3022;padding:3px 0}
#${ID} .mt-list summary{cursor:pointer;color:#f0d9a0}
#${ID}.folded .mt-body,#${ID}.folded .mt-list{display:none}
`;
function mount() {
  document.getElementById(ID)?.remove();
  if (!document.getElementById(`${ID}-css`)) {
    const st = document.createElement("style"); st.id = `${ID}-css`; st.textContent = CSS; document.head.append(st);
  }
  const el = document.createElement("section");
  el.id = ID; el.hidden = true; el.setAttribute("aria-label", "Tips");
  const host = document.getElementById("ui-right-column-1");
  const screen = document.getElementById("malus-gm-screen");
  if (screen && screen.parentElement === host) screen.after(el);
  else if (host) host.prepend(el);
  else { el.classList.add("floating"); document.body.append(el); }
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const m = mine();
    if (b.dataset.act === "got") store.set({ ...m, got: [...new Set([...m.got, b.dataset.id])] });
    if (b.dataset.act === "list") S.list = !S.list;
    if (b.dataset.act === "fold") store.set({ ...m, folded: !m.folded });
    draw();
  });
  S.el = el;
}

const me = () => ({ name: game.user.name, plays: !!myPlay(), host: hostWin() });
export function view() {
  if (!S.T || !S.tips) return { shown: false, why: "no data" };
  if (!takesPart()) return { shown: false, why: "the hidden login" };
  if (!running()) return { shown: false, why: "no tutorial running" };
  if (!sandboxScene(canvas?.scene)) return { shown: false, why: "not on a sandbox map" };
  const list = E.tipsFor(S.T, S.tips, seenNow(), me());
  if (!list.length) return { shown: false, why: "no tip yet", list };
  const m = mine();
  return { shown: true, list, now: E.current(list, m.got), folded: m.folded, open: S.list };
}

function draw() {
  if (!S.el && typeof document !== "undefined") mount();
  const el = S.el;
  if (!el) return;
  const v = view();
  el.hidden = !v.shown;
  if (!v.shown) return;
  el.classList.toggle("folded", v.folded);
  const t = v.now;
  el.innerHTML = `<div class="mt-head"><b>Tips</b>
      <button data-act="list" title="Every tip you have had">${v.open ? "Close list" : `Tips (${v.list.length})`}</button>
      <button data-act="fold" title="${v.folded ? "Show the tips box" : "Fold the tips box"}">${v.folded ? "+" : "–"}</button></div>`
    + (v.open ? `<div class="mt-list">${v.list.map((x) => `<details><summary>${esc(x.title)}${x.host ? ' <span class="mt-host">(host)</span>' : ""}</summary>
        <div>${esc(x.text)}</div><div class="mt-page">${esc(x.page)}</div></details>`).join("")}</div>`
      : t ? `<div class="mt-body">${t.host ? '<div class="mt-host">For you as host</div>' : ""}<div class="mt-title">${esc(t.title)}</div>
        <div>${esc(t.text)}</div><div class="mt-page">${esc(t.page)}</div>
        <div style="text-align:right;margin-top:6px"><button data-act="got" data-id="${esc(t.id)}">Got it</button></div></div>` : "");
}

// ---------- the signals ----------
function onState() {
  const st = state();
  const run = running();
  if (run && !S.wasRunning) local({ kind: "host", what: "open" });          // the host window opens with a tutorial on
  if (run && st.beat === "end" && S.lastBeat !== "end") local({ kind: "host", what: "end" });   // the DM marked the end
  S.wasRunning = run; S.lastBeat = st.beat ?? null;
  const p = myPlay();
  if (p && !S.wounds.has(p.id)) S.wounds.set(p.id, p.system?.status?.wounds?.value);
  draw();
}

function wire() {
  game.socket.on(CH, (msg) => {
    const t = msg?.malusTips;
    if (!t?.marks || !hubWin()) return;
    const u = game.users.get(t.from);
    apply(t.marks, u?.name ?? "", !!u?.isGM);   // a Gamemaster login (a PC test on the hidden one) may mark for anyone
  });
  // rolls on this window (panel.js passes the DM's test line it answers)
  Hooks.on("malusRoll", ({ test, line } = {}) => { if (test?.actor && test.actor.id === myPlay()?.id) local(E.rollEvents(test, line)); });
  Hooks.on("malusBegin", () => local({ kind: "host", what: "begin" }));
  for (const h of ["renderActorSheet", "renderActorSheetV2"]) Hooks.on(h, (app) => {
    const a = app?.document ?? app?.actor ?? app?.object;
    if (a && a.id === myPlay()?.id) local({ kind: "sheet" });
  });
  for (const h of ["renderJournalEntrySheet", "renderJournalSheet"]) Hooks.on(h, (app) => {
    const j = app?.document ?? app?.object;
    if (j?.getFlag?.("world", "handout")) local({ kind: "paper" });
  });
  Hooks.on("updateToken", (td, ch, opts, userId) => {
    if (!sandboxScene(td.parent)) return;
    if (userId === game.user.id && td.actor?.id && td.actor.id === myPlay()?.id && ("x" in ch || "y" in ch))
      local({ kind: Array.isArray(td.parent?.flags?.world?.travel?.m) ? "travel" : "token" });
    if (!hubWin()) return;
    if (ch.hidden === false) local({ kind: "reveal" });
    if (ch.flags?.world?.malusLook?.known === true) local({ kind: "known" });
  });
  Hooks.on("updateWall", (w, ch) => { if (hubWin() && ch.ds === 1 && sandboxScene(w.parent)) local({ kind: "door" }); });
  Hooks.on("updateActor", (a, ch) => {
    const p = myPlay();
    if (!p || a.id !== p.id) return;
    const w = ch?.system?.status?.wounds?.value;
    if (w !== undefined) { local(E.woundEvents(S.wounds.get(a.id), w)); S.wounds.set(a.id, w); }
    if (ch?.flags?.world?.malusLight && a.getFlag?.("world", "malusLight")?.lit) local({ kind: "light" });
  });
  Hooks.on("updateCombat", (c, ch) => {
    if ("round" in (ch ?? {}) && c.round === 1 && isFight(c) && sandboxScene(c.scene)) local({ kind: "fight", what: "start" });
  });
  Hooks.on("createChatMessage", (msg) => {
    if (msg.flags?.world?.malusWhisper?.to === game.user.id) local({ kind: "whisper" });
    if (hubWin()) {
      const c = game.combats?.active;
      local(E.messageEvents(msg, !!c && isFight(c) && sandboxScene(c.scene)));
    }
  });
  Hooks.on("canvasReady", (cv) => {
    const sc = cv?.scene;
    if (sandboxScene(sc)) {
      const ev = { kind: "map", tokens: (sc.tokens?.size ?? 0) > 0,
        made: !sc.getFlag("world", "sandboxFixed") && !Array.isArray(sc.flags?.world?.travel?.m) };
      if (S.lastScene && S.lastScene !== sc.id) local(ev);
      else if (!S.lastScene) local(ev, { only: "host" });   // the first map at load teaches only the host's rebuild tip
    }
    S.lastScene = sc?.id ?? null;
    draw();
  });
  Hooks.on("userConnected", (u, on) => { if (on && !u.isGM) local({ kind: "host", what: "join" }); });
  Hooks.on("malusState", (st) => {
    if (!hostWin()) return;
    const begun = !!state().seen?.welcome;
    local(E.hostTick(S.host, st, Date.now(), begun));
  });
  for (const h of ["createActor", "deleteActor"]) Hooks.on(h, () => setTimeout(onState, 300));
  Hooks.on("updateActor", (a, ch) => { if (ch?.flags?.world) setTimeout(onState, 300); });
}

async function loadData() {
  const dir = `worlds/${game.world.id}/dm-helper/sandbox/tutorial`;
  const get = async (n) => { const r = await fetch(`${dir}/${n}?t=${Date.now()}`, { cache: "no-store" }); return r.ok ? r.json() : null; };
  try { [S.T, S.tips] = await Promise.all([get("tutorial.json"), get("tips.json")]); }
  catch (e) { console.warn("Malus DM | tips: the tutorial's data could not be read", e); }
}

// at init (narrator.js): the setting, and the chat hook first, before a command handler can stop it
export function registerTipsSettings() {
  game.settings.register(MOD, SETTING, { scope: "world", config: false, type: Object, default: {}, onChange: () => onState() });
  Hooks.on("chatMessage", (log, message) => { try { local(E.chatEvent(message)); } catch (e) { console.warn("Malus DM | tips: chat", e); } });
}

export async function initTips() {
  await loadData();
  wire();
  S.lastScene = canvas?.scene?.id ?? null;
  if (sandboxScene(canvas?.scene)) local({ kind: "map", tokens: (canvas.scene.tokens?.size ?? 0) > 0 }, { only: "host" });
  setInterval(() => { if (hubWin()) mirror(); }, POLL_MS);
  onStart(() => { if (hubWin()) mirror(); });
  onState();
  globalThis.MalusTips = {
    build: "tutorial-tips 2026-12-30",
    get test() { return S.test; },
    set test(v) { S.test = !!v; onState(); },          // the hidden login takes part (a PC test only)
    state: () => state(),
    mirror: () => mirror(),
    reload: () => loadData().then(() => onState()),
    view: () => view(),
    // what a login's box would hold now (a PC test asks for each login; nothing is shown)
    viewFor: (userId) => {
      const u = game.users.get(userId);
      if (!u || !S.T || !S.tips) return null;
      return E.tipsFor(S.T, S.tips, state().seen ?? {}, { name: u.name, plays: !!playCopyOf(u), host: ownerHere(u) }).map((t) => t.id);
    },
    // an event as if seen on this window (ctx extra: {plays, host, hub}); answers the marks it made
    fire: (ev, extra = {}) => local(ev, extra),
    last: () => S.last,
    plays: () => playCopies().map((a) => a.name),
  };
  console.log("Malus DM | tutorial tips ready");
}
