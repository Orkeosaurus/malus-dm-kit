// Malus Narrator: which window acts as the table, and a player's press that reaches it (issue #135, brief
// project-files/briefs/table-while-loading.md).
// THE TABLE'S WINDOW is the one that does what only one window may do: the first Gamemaster login that is in and is not
// the hidden Claude login, else the hidden login. Foundry counts a login as active the moment it connects, but its page
// needs 25 to 30 seconds more before this module's parts run. So active is not enough here: a Gamemaster window counts
// from the moment it says its scripts are in, and until then the window that was the table stays the table. Every file
// of the module asks here (tableGM, tableUser); none keeps a check of its own (tools/test/table.test.mjs looks).
// The words on this module's socket, { malusTable: { op, to?, state? } }, the sender by Foundry's own id:
//   "in"    this Gamemaster window's scripts are in (said when they are, and to anyone who asks after that)
//   "ask"   is the window of login `to` in? No answer while it loads; asked again every 5 s until it is
//   "over"  the window that was the table hands it to login `to`, with what its parts want the next one to know
//           (handOver: the replies already in chat); a new window starts as the table once it has this, or after 1.5 s
// A login that says nothing for 90 s counts as in: a window that runs the module from before this build never speaks.
// A PLAYER'S PRESS (press, onPress) goes to the table's window over the same socket as { [key]: m, malusPress: { id,
// from, key, m } }, is answered { malusTook: { id, to } } as it is taken, and is sent again until then: a press while
// no window is the table waits for the next one, and the player is told so. After 60 s it is given up, in words.
// AT THE START (onStart): what a part does once, when the page has loaded and it is the table, waits for scriptsIn.
// Tests: tools/test/table.test.mjs. In Foundry: dm-kit/build-test/table-window/test-table-window.mjs.
import { setTimeout, clearTimeout, setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)

export const BUILD = "table-window 2026-12-26a";
const CHANNEL = "module.malus-narrator";
export const SILENT_MS = 90000, ASK_MS = 5000, OVER_MS = 1500;       // a login's silence, the next ask, the wait for "over"
export const PATIENCE_MS = 3000, GIVE_UP_MS = 60000;                 // a press: sent again this often, given up after this
const SETTLE_MS = 300;                                               // from a window's "in" to its start as the table

// Foundry, the clock and the page's notices handed in (tested on mocks); the module's own one is at the end.
export function createTable({ G, now, later, cancel, every, tell, on, log }) {
  let away = null;                   // since when this page has been loading; null: its scripts are in (or a test's mock)
  const out = new Map();             // Gamemaster logins connected but not in yet: id -> since when
  const spoke = new Set();           // logins whose window runs this file: they answer a press
  const starts = [], hands = new Map(), presses = new Map(), waiting = new Map(), taken = new Set();
  let listening = null, asking = null, over = null, next = null;

  const loadingSince = (at) => at !== null && at !== undefined && now() - at <= SILENT_MS;
  const self = (u) => !!u && (u.isSelf ?? u.id === G()?.user?.id);
  const isIn = (u) => !loadingSince(self(u) ? away : out.get(u.id));
  const emit = (m) => { try { G()?.socket?.emit?.(CHANNEL, m); } catch (e) { console.warn("Malus table | socket", e); } };

  // ---------------------------------------------------------------- who is the table
  // the login whose window is the table now; null while every Gamemaster window is still loading, or none is open
  function tableUser() {
    const us = G()?.users;
    const first = us?.find?.((u) => u.active && u.isGM && u.name !== "Claude" && isIn(u));
    if (first) return first;
    const gm = us?.activeGM;
    if (!gm || isIn(gm)) return gm ?? null;
    return us.find?.((u) => u.active && u.isGM && isIn(u)) ?? null;      // Foundry's own pick still loads: the hidden login
  }
  const tableGM = () => self(tableUser());
  // a Gamemaster window is open, in or still loading: one will take what is left for it (a card in chat)
  const tableDue = () => !!(tableUser() ?? G()?.users?.activeGM);

  const ask = (id) => emit({ malusTable: { op: "ask", to: id } });
  function wait(u) {                                    // a Gamemaster login that has connected: loading until it says "in"
    out.set(u.id, now());
    ask(u.id);
    asking ??= every(() => { for (const [id, at] of [...out]) if (loadingSince(at)) ask(id); else out.delete(id); }, ASK_MS);
  }
  function onConnected(u, there) {
    if (!u?.isGM || self(u)) return;
    out.delete(u.id);
    if (there) wait(u);
  }
  function heard(m, from) {
    const me = G()?.user;
    if (m.op === "ask" && m.to === me?.id && me.isGM && away === null) emit({ malusTable: { op: "in" } });
    if (m.op === "over" && m.to === me?.id) over?.(m.state ?? null);
    if (m.op !== "in" || !G()?.users?.get?.(from)?.isGM) return;
    const was = tableGM();
    spoke.add(from);
    const came = out.delete(from);
    if (waiting.size) later(sendAll, SETTLE_MS);        // the presses that waited: once the new window has started as the table
    if (!came) return;                                  // known to be in already: it answered somebody's ask
    if (was) {
      const state = {};
      if (!tableGM()) for (const [key, h] of hands) { try { state[key] = h.give(); } catch (e) { console.warn("Malus table | hand over", key, e); } }
      emit({ malusTable: { op: "over", to: from, state } });
      if (!tableGM()) log(`this window hands the table to ${G().users.get(from)?.name}`);
    }
  }

  // ---------------------------------------------------------------- this page's own start
  const loading = () => { away = now(); };              // at Foundry's init: the page has only begun
  function start() {                                    // at Foundry's ready: who else is here, and are they in?
    listen();
    for (const u of G()?.users ?? []) if (u.active && u.isGM && !self(u)) wait(u);
  }
  // every part of the module is loaded (narrator.js): this window counts from now
  async function scriptsIn() {
    listen();
    if (G()?.user?.isGM) {
      const before = tableUser();
      const state = before ? new Promise((done) => { const t = later(() => done(null), OVER_MS); over = (x) => { cancel(t); done(x); }; }) : null;
      emit({ malusTable: { op: "in" } });
      const got = await state;
      over = null;
      for (const [key, h] of hands) if (got && key in got) { try { h.take(got[key]); } catch (e) { console.warn("Malus table | taken over", key, e); } }
    }
    if (away !== null) log(`this window's scripts are in, ${Math.round((now() - away) / 1000)} s after the page began`);
    away = null;
    for (const fn of starts.splice(0)) begin(fn);
  }
  const begin = (fn) => { try { fn(); } catch (e) { console.error("Malus table | a start", e); } };
  const onStart = (fn) => { if (away === null) begin(fn); else starts.push(fn); };
  const handOver = (key, give, take) => { hands.set(key, { give, take }); };

  // ---------------------------------------------------------------- a player's press
  // key: which part takes it (onPress); m: what it needs; what: the words for it ("your press"); old: the message a
  // window from before this build reads (its shape then), { [key]: m } unless said.
  function press(key, m, { what = "your press", old = { [key]: m } } = {}) {
    if (tableGM()) return void run(key, m);
    const table = tableUser();
    if (table && !spoke.has(table.id)) return void emit(old);            // it cannot answer: sent once, as it always was
    const same = JSON.stringify([key, m]);
    if ([...waiting.values()].some((p) => p.same === same)) return;      // pressed again while it waits
    const p = { id: `${G()?.user?.id}-${now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, key, m, old, what, same, at: now(), told: false };
    waiting.set(p.id, p);
    if (table) sendAll(); else tellWaiting(p);
    next ??= later(again, PATIENCE_MS);
  }
  const Cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function tellWaiting(p) {
    if ([...waiting.values()].some((x) => x.told)) return void (p.told = true);   // one line for all that wait
    p.told = true;
    tell(`${tableUser() ? "The Gamemaster's window has not answered yet" : "The Gamemaster's window is still loading"}: ${p.what} goes through by itself as soon as it can.`, "info");
  }
  // every press that waits, oldest first, so two never change places; the table takes each one once
  function sendAll() {
    if (tableGM()) { for (const p of [...waiting.values()]) { waiting.delete(p.id); run(p.key, p.m); } return; }
    for (const p of waiting.values()) emit({ ...p.old, malusPress: { id: p.id, from: G()?.user?.id, key: p.key, m: p.m } });
  }
  function again() {
    next = null;
    for (const p of [...waiting.values()]) if (now() - p.at >= GIVE_UP_MS) {
      waiting.delete(p.id);
      tell(`No Gamemaster window answered: ${p.what} did not reach the table. Try it again in a moment.`, "warn");
    }
    if (!waiting.size) return;
    for (const p of waiting.values()) if (!p.told) tellWaiting(p);
    sendAll();
    if (waiting.size) next = later(again, PATIENCE_MS);
  }
  function took(id) {
    const p = waiting.get(id);
    if (!p) return;
    waiting.delete(id);
    if (p.told && ![...waiting.values()].some((x) => x.told)) tell(`${Cap(p.what)} has gone through.`, "info");
  }
  const onPress = (key, fn) => { listen(); presses.set(key, fn); };
  function run(key, m) {
    const bad = (e) => console.warn("Malus table | a press", key, e);
    try { Promise.resolve(presses.get(key)?.(m)).catch(bad); } catch (e) { bad(e); }
  }
  function heardPress(msg) {
    const p = msg.malusPress;
    if (!p) { for (const key of presses.keys()) if (msg[key] !== undefined && tableGM()) run(key, msg[key]); return; }   // a window from before this build
    if (!tableGM() || !presses.has(p.key)) return;
    emit({ malusTook: { id: p.id, to: p.from } });      // taken, not yet done: what it does is told as it always was
    if (taken.has(p.id)) return;
    taken.add(p.id);
    if (taken.size > 500) taken.delete(taken.values().next().value);
    run(p.key, p.m);
  }

  function listen() {
    const s = G()?.socket;
    if (!s?.on || listening === s) return;
    listening = s;
    s.on(CHANNEL, (msg, sender) => { try {
      if (!msg) return;
      if (msg.malusTable) heard(msg.malusTable, sender);
      else if (msg.malusTook) { if (msg.malusTook.to === G()?.user?.id) took(msg.malusTook.id); }
      else heardPress(msg);
    } catch (e) { console.warn("Malus table | socket", e); } });
  }
  on("userConnected", onConnected);
  return { tableUser, tableGM, tableDue, loading, start, scriptsIn, onStart, handOver, press, onPress,
    state: () => ({ build: BUILD, user: G()?.user?.name ?? null, table: tableUser()?.name ?? null, me: tableGM(), in: away === null,
      loading: [...out].filter(([, at]) => loadingSince(at)).map(([id]) => G()?.users?.get?.(id)?.name ?? id), waiting: waiting.size }) };
}

// The module's own, one for this page: Foundry's hooks start it, narrator.js says when every part is loaded.
const T = createTable({
  G: () => globalThis.game, now: () => Date.now(), later: setTimeout, cancel: clearTimeout, every: setInterval,
  tell: (text, how) => { try { if (globalThis.game?.user?.name !== "Claude") globalThis.ui?.notifications?.[how]?.(text); } catch {} },
  on: (h, fn) => globalThis.Hooks?.on?.(h, fn), log: (text) => console.log(`Malus table | ${text}`),
});
export const { tableUser, tableGM, tableDue, scriptsIn, onStart, handOver, press, onPress } = T;
globalThis.Hooks?.once?.("init", () => T.loading());
globalThis.Hooks?.once?.("ready", () => { try { T.start(); } catch (e) { console.error("Malus table | failed to start", e); } });
globalThis.MalusTable = T;
