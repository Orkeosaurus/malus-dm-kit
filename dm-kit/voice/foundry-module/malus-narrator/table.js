// Malus Narrator: which window acts as the table, and a player's press that reaches it (issue #135, brief
// project-files/briefs/table-while-loading.md).
// THE TABLE'S WINDOW (the table GM's, CONTEXT.md) does what only one window may do: it is the first Gamemaster login that
// is in and is not the hidden Claude login, else the hidden login. Foundry counts a login as active the moment it connects,
// but its page needs 25 to 30 seconds more before this module's parts run. So active is not enough here: a Gamemaster window
// counts once its scripts are in, and until then the window that was the table stays the table. Every file of the module
// asks here (tableGM, tableUser); none keeps a check of its own (tools/test/table.test.mjs looks).
// The words on this module's socket, { malusTable: { op, to?, state?, known? } }, the sender by Foundry's own id:
//   "knock"  this Gamemaster window's scripts are in: may it start?
//   "busy"   to `to`, from the table: not yet, a part of it is in the middle of something it alone holds (busy: a hit held
//            for a player's Fortune, a cast, a Crew Test's sum, a run of the DM's lines). It knocks again a second later
//   "over"   to `to`, from the table, which stops being it: with what the next one must know (bookmark, handOver)
//   "in"     this window counts from now (after "over", or 5 s without a word), and the answer to "ask" ever after
//   "ask"    is the window of login `to` in? It answers "loading" or "in", and is asked again every 5 s until it is in
//   "mark"   how far the table has come in something it reads on (bookmark)
// A login that has said nothing for 90 s counts as in: a window that runs the module from before this build never speaks.
// A PLAYER'S PRESS (press, onPress) goes to the table's window over the same socket as { malusPress: { id, from, key, m } },
// is answered { malusTook: { id, to } } as it is taken, and is sent again until then: a press while no window is the table
// waits for the next one, and the player is told so. After 60 s it is given up, in words; after three minutes where no
// Gamemaster login was in at all, as the bridge is bringing the hidden one back (login_watch.py). What takes it hears who sent it
// by Foundry's own id, never by the message's word (the owner's seat, owner.js, #168, rests on that).
// AT THE START (onStart): what a part does once, when the page has loaded and it is the table, waits until this window is in.
// Tests: tools/test/table.test.mjs. In Foundry: dm-kit/build-test/table-window/test-table-window.mjs.
import { setTimeout, clearTimeout, setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)

export const BUILD = "table-window 2026-12-30";
const CHANNEL = "module.malus-narrator";
const SILENT_MS = 90000, ASK_MS = 5000;               // a login's silence, and the next ask
const ANSWER_MS = 5000, KNOCK_MS = 1000;              // a knock: no word for this long and the window starts; after "busy" it knocks again
const BUSY_MS = 330000;                               // and the table gives way after this all the same (the longest hold is 5 minutes, fight-luck.js)
const PATIENCE_MS = 3000, GIVE_UP_MS = 60000;         // a press: sent again this often, given up after this
const GONE_MS = 180000;                               // and after this where no Gamemaster login was in meanwhile
const SETTLE_MS = 300;                                // from a window's "in" to its start as the table
const HANG_MS = 180000;                               // from Foundry's ready: a part that never ends its loading holds the window up no longer

// THE DM'S REPLIES, read on by the table's window (combat.js, fight-run.js, panel.js), each with its own bookmark. from: how
// far this window or the one that handed it the table has come; undefined where nobody told it, as the window before it went
// without a word: the bridge knows then where the table last read (bridge_seat.py table_replies), so each line is done once.
export const repliesPath = (reader, mode, from) => `/state?mode=${mode}&table=${reader}${from === undefined ? "" : `&since=${from}`}`;
export const newReplies = (st, from) => ((from === undefined ? st?.left === undefined : st.count < from) ? [] : st.history ?? []);   // a bridge from before this, a new session: none

// Foundry, the clock and the page's notices handed in (tested on mocks); the module's own one is at the end.
export function createTable({ G, now, later, cancel, every, tell, on, log }) {
  let loadingFrom = null, begun = false;   // since when this page has been loading; null: it is in (or a test's mock)
  const loadingLogins = new Map();   // the other Gamemaster logins connected but not in yet: id -> when last heard of
  const spoke = new Set();           // logins whose window runs this file: they answer a press
  const starts = [], hands = new Map(), holds = new Map(), marks = new Map(), knocks = new Map();
  let listening = null, asking = null, answered = null;

  const stillLoading = (at) => at !== undefined && now() - at <= SILENT_MS;   // at: when it was last heard, or connected
  const self = (u) => !!u && (u.isSelf ?? u.id === G()?.user?.id);
  const isIn = (u) => (self(u) ? loadingFrom === null : !stillLoading(loadingLogins.get(u.id)));
  const emit = (m) => { try { G()?.socket?.emit?.(CHANNEL, m); } catch (e) { console.warn("Malus table | socket", e); } };
  const say = (op, more = {}) => emit({ malusTable: { op, ...more } });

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
  // the first Gamemaster login a person sits at, in or still loading (never the hidden one); null: nobody's is open
  const hostUser = () => G()?.users?.find?.((u) => u.active && u.isGM && u.name !== "Claude") ?? null;

  // ---------------------------------------------------------------- the other Gamemaster windows
  const ask = (id) => say("ask", { to: id });
  function watchLogin(u) {                              // it has connected: loading until it says "in"
    loadingLogins.set(u.id, now());
    ask(u.id);
    asking ??= every(() => { for (const [id, at] of [...loadingLogins]) {
      if (stillLoading(at)) { ask(id); continue; }
      loadingLogins.delete(id);
      if (!spoke.has(id)) marks.clear();                // an old module: it never says how far it comes, so ours would be stale
    } }, ASK_MS);
  }
  function onConnected(u, there) {
    if (!u?.isGM || self(u)) return;
    loadingLogins.delete(u.id); knocks.delete(u.id); spoke.delete(u.id);   // a new page may run another module
    if (there) watchLogin(u);
  }
  const heldBy = () => (doing > 0 ? "a player's press" : [...holds].find(([key, fn]) => { try { return fn(); } catch (e) { console.warn("Malus table | busy", key, e); return false; } })?.[0] ?? null);
  // what the next table must know. all: it takes the table from this window, not only a seat beside it
  function giveOver(to, all) {
    const state = { marks: [...marks], taken: [...taken].slice(-50), hands: {} };
    if (all) for (const [key, h] of hands) { try { state.hands[key] = h.give(); } catch (e) { console.warn("Malus table | hand over", key, e); } }
    say("over", { to, state });
    if (all) log(`this window hands the table to ${G().users.get(to)?.name}`);
  }
  function takeOver(state) {
    for (const [key, v] of state?.marks ?? []) marks.set(key, v);
    for (const id of state?.taken ?? []) taken.add(id);
    for (const [key, h] of hands) if (state?.hands && key in state.hands) { try { h.take(state.hands[key]); } catch (e) { console.warn("Malus table | taken over", key, e); } }
  }
  function onKnock(from) {
    if (!loadingLogins.has(from) || !tableGM()) { if (loadingLogins.has(from)) loadingLogins.set(from, now()); return; }
    loadingLogins.delete(from);
    if (tableGM()) return giveOver(from, false);        // this window stays the table with that one in
    if (!knocks.has(from)) knocks.set(from, now());
    const held = now() - knocks.get(from) < BUSY_MS ? heldBy() : null;
    if (!held) { knocks.delete(from); return giveOver(from, true); }
    loadingLogins.set(from, now());
    say("busy", { to: from });
  }
  function onIn(from, known) {
    const was = tableGM();
    spoke.add(from);
    loadingLogins.delete(from); knocks.delete(from);
    // the logins it counts as in: a window on the old module answers nobody, but somebody has waited its 90 s already
    for (const id of known ?? []) if (id !== G()?.user?.id) loadingLogins.delete(id);
    if (waiting.size) later(sendAll, SETTLE_MS);        // the presses that waited: once the new window has started as the table
    if (was && !tableGM()) giveOver(from, true);        // it did not knock (its connection came back, its page never went)
  }
  function heard(m, from) {
    const me = G()?.user, gm = !!G()?.users?.get?.(from)?.isGM;
    if (!gm && m.op !== "ask") return;
    if (m.op === "ask" && m.to === me?.id) loadingFrom === null ? sayIn() : say("loading");
    if (m.op === "loading" || m.op === "knock") spoke.add(from);
    if (m.op === "loading" && loadingLogins.has(from)) loadingLogins.set(from, now());
    if (m.op === "knock") onKnock(from);
    if (m.op === "in") onIn(from, m.known);
    if (m.op === "mark" && me?.isGM) marks.set(m.key, m.value);
    if ((m.op === "over" || m.op === "busy") && m.to === me?.id) { if (answered) answered(m); else if (m.op === "over") takeOver(m.state); }
  }
  const sayIn = () => say("in", { known: [...(G()?.users ?? [])].filter((u) => u.active && u.isGM && !self(u) && isIn(u)).map((u) => u.id) });

  // ---------------------------------------------------------------- this page's own start
  const loading = () => { loadingFrom = now(); listen(); };   // at Foundry's init: the page has only begun
  function start() {                                    // at Foundry's ready: who else is here, and are they in?
    listen();
    for (const u of G()?.users ?? []) if (u.active && u.isGM && !self(u)) watchLogin(u);
    later(() => { if (!begun) { log("a part of this window never finished loading: it starts without it"); scriptsIn(); } }, HANG_MS);
  }
  // may this window start? -> what the table hands it; null: no window is the table, or none answers
  async function knock() {
    for (let told = false; tableUser() && !tableGM();) {
      const answer = await new Promise((done) => { const t = later(() => done(null), ANSWER_MS); answered = (m) => { cancel(t); done(m); }; say("knock"); });
      answered = null;
      if (answer?.op !== "busy") return answer?.state ?? null;
      if (!told) { told = true; log(`${tableUser()?.name}'s window is in the middle of something: this one waits for it`); }
      await new Promise((done) => later(done, KNOCK_MS));
    }
    return null;
  }
  // every part of the module is loaded (narrator.js): this window starts
  async function scriptsIn() {
    if (begun) return;
    begun = true;
    listen();
    const from = loadingFrom;
    if (G()?.user?.isGM) { const state = await knock(); if (state) takeOver(state); }
    loadingFrom = null;
    if (G()?.user?.isGM) sayIn();
    if (from !== null) log(`this window is in, ${Math.round((now() - from) / 1000)} s after its page began${tableGM() ? ", and is the table" : ""}`);
    for (const fn of starts.splice(0)) begin(fn);
  }
  const begin = (fn) => { try { fn(); } catch (e) { console.error("Malus table | a start", e); } };
  const onStart = (fn) => { if (loadingFrom === null) begin(fn); else starts.push(fn); };

  // ---------------------------------------------------------------- what the next table must know
  // give() -> what a part keeps in the table's window alone; take(it) in the next one, before it starts
  const handOver = (key, give, take) => { hands.set(key, { give, take }); };
  // fn() -> true while a part holds something it alone can finish: the table does not change hands then
  const busy = (key, fn) => { holds.set(key, fn); };
  // How far the table has come in something it reads on (the DM's replies): the next table goes on from there, whether it
  // was handed the table or the old one's page has gone. get() -> undefined when nobody knows: then from what is new now.
  const bookmark = (key) => ({ get: () => marks.get(key), set(value) {
    if (marks.get(key) === value) return;
    marks.set(key, value);
    if (tableGM()) say("mark", { key, value });
  } });

  // ---------------------------------------------------------------- a player's press
  const presses = new Map(), waiting = new Map(), taken = new Set();
  let next = null, doing = 0;
  // key: which part takes it (onPress); m: what it needs; what: the words for it ("your press"); old: the message a window
  // from before this build reads. once: a button, so the same press again while one waits is the same press (not so for two
  // shots of one gun). took(id): that login's window has it; lost(): it was given up, nothing took it
  function press(key, m, { what = "your press", old = { [key]: m }, once = false, took = null, lost = null } = {}) {
    if (tableGM()) return void run(key, m, G()?.user?.id);
    const table = tableUser();
    if (table && !spoke.has(table.id)) return void emit(old);            // it cannot answer: sent once, as it always was
    const same = JSON.stringify([key, m]);
    if (once && [...waiting.values()].some((p) => p.same === same)) return;
    const p = { id: `${G()?.user?.id}-${now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, key, m, what, same, took, lost, at: now(), told: false, gone: !tableDue() };
    waiting.set(p.id, p);
    if (table) sendAll(); else tellWaiting(p);
    next ??= later(again, PATIENCE_MS);
  }
  const Cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function tellWaiting(p) {
    if ([...waiting.values()].some((x) => x.told)) return void (p.told = true);   // one line for all that wait
    p.told = true;
    tell(`${tableUser() ? "The Gamemaster's window has not answered yet" : tableDue() ? "The Gamemaster's window is still loading" : "The table's window is gone for the moment"}: ${p.what} goes through by itself as soon as it can.`, "info");
  }
  // every press that waits, oldest first, so two never change places; the table takes each one once
  function sendAll() {
    if (tableGM()) { for (const p of [...waiting.values()]) { waiting.delete(p.id); run(p.key, p.m, G()?.user?.id); } return; }
    for (const p of waiting.values()) emit({ malusPress: { id: p.id, from: G()?.user?.id, key: p.key, m: p.m } });
  }
  function again() {
    next = null;
    for (const p of waiting.values()) p.gone ||= !tableDue();
    for (const p of [...waiting.values()]) if (now() - p.at >= (p.gone ? GONE_MS : GIVE_UP_MS)) {
      waiting.delete(p.id);
      tell(`No Gamemaster window answered: ${p.what} did not reach the table. Try it again in a moment.`, "warn");
      try { p.lost?.(); } catch (e) { console.warn("Malus table | a press given up", p.key, e); }
    }
    if (!waiting.size) return;
    for (const p of waiting.values()) if (!p.told) tellWaiting(p);
    sendAll();
    if (waiting.size) next = later(again, PATIENCE_MS);
  }
  function took(id, by) {
    const p = waiting.get(id);
    if (!p) return;
    waiting.delete(id);
    try { p.took?.(by); } catch (e) { console.warn("Malus table | a press taken", p.key, e); }
    if (p.told && ![...waiting.values()].some((x) => x.told)) tell(`${Cap(p.what)} has gone through.`, "info");
  }
  // fn(m, from): from, the login that pressed (Foundry's own id for the socket's sender; undefined when it gave none)
  const onPress = (key, fn) => { listen(); presses.set(key, fn); };
  async function run(key, m, from) {
    doing++;
    try { await presses.get(key)?.(m, from); } catch (e) { console.warn("Malus table | a press", key, e); } finally { doing--; }
  }
  function heardPress(msg, sender) {
    const p = msg.malusPress;
    if (!p) { for (const key of presses.keys()) if (msg[key] !== undefined && tableGM()) run(key, msg[key], sender); return; }   // a window from before this build
    if (!tableGM() || !presses.has(p.key)) return;
    emit({ malusTook: { id: p.id, to: p.from } });      // taken, not yet done: what it does is told as it always was
    if (taken.has(p.id)) return;
    taken.add(p.id);
    if (taken.size > 500) taken.delete(taken.values().next().value);
    run(p.key, p.m, sender);
  }

  function listen() {
    const s = G()?.socket;
    if (!s?.on || listening === s) return;
    listening = s;
    s.on(CHANNEL, (msg, sender) => { try {
      if (!msg) return;
      if (msg.malusTable) heard(msg.malusTable, sender);
      else if (msg.malusTook) { if (msg.malusTook.to === G()?.user?.id) took(msg.malusTook.id, sender); }
      else heardPress(msg, sender);
    } catch (e) { console.warn("Malus table | socket", e); } });
  }
  on("userConnected", onConnected);
  return { tableUser, tableGM, tableDue, hostUser, loading, start, scriptsIn, onStart, handOver, busy, bookmark, press, onPress,
    state: () => ({ build: BUILD, user: G()?.user?.name ?? null, table: tableUser()?.name ?? null, me: tableGM(), in: loadingFrom === null, held: heldBy(),
      loading: [...loadingLogins].filter(([, at]) => stillLoading(at)).map(([id]) => G()?.users?.get?.(id)?.name ?? id), waiting: waiting.size }) };
}

// The module's own, one for this page: Foundry's hooks start it, narrator.js says when every part is loaded.
const T = createTable({
  G: () => globalThis.game, now: () => Date.now(), later: setTimeout, cancel: clearTimeout, every: setInterval,
  tell: (text, how) => { try { if (globalThis.game?.user?.name !== "Claude") globalThis.ui?.notifications?.[how]?.(text); } catch {} },
  on: (h, fn) => globalThis.Hooks?.on?.(h, fn), log: (text) => console.log(`Malus table | ${text}`),
});
export const { tableUser, tableGM, tableDue, hostUser, scriptsIn, onStart, handOver, busy, bookmark, press, onPress } = T;
globalThis.Hooks?.once?.("init", () => T.loading());
globalThis.Hooks?.once?.("ready", () => { try { T.start(); } catch (e) { console.error("Malus table | failed to start", e); } });
globalThis.MalusTable = T;
