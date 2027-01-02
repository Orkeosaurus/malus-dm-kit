// Malus Narrator: the round end in a fight, done by code (2026-11-26, issue #75 Build 1, brief
// project-files/briefs/round-end.md). At the end of every round each rule the book hangs on a round's end happens once
// and by the book, with nobody pressing anything for an NPC, and the DM gets one line that says what happened.
//
// How WFRP4e 10.1.2 does its round end (read at the 10.1.2 tag and warhammer-lib 3.5.1, tried in #67): on a forward
// round change the library awaits every combatant's endRound scripts in the window of that actor's owner (an NPC's, and
// a PC's whose player is out, in the first GM in the user list): Stunned's Endurance Test, a real Fear's Extended Test and
// a creature's own scripts open their test windows there, and the rest of that window's round end waits on them. A
// window closed without its library flag leaves the script waiting for good, and one closed with it gives the script no
// test, so it throws. Only after every combatant's scripts, in the active GM's window, the
// system posts one card per Bleeding, Poisoned and Ablaze combatant, which does nothing until pressed, and counts
// Blinded and Deafened down by a round mark; and every window posts a Fear reminder. A card's button reads the encounter
// the pressing window views (game.combat), and its Up in Arms Bleeding test opens in the pressing window.
//
// What runs where (no login is named: the pass follows Foundry's active GM, as the system's own steps do):
//   - Every window, for a little while after a round change and after each card it presses: a test window that opens
//     for a combatant of that encounter is handled at once. In a GM window an NPC's is rolled as it stands, in the open;
//     a PC's whose player is not in the game is closed unrolled (its script gets a test that rolled nothing, and ends:
//     the "did not try"); a PC's that this window plays is left to its player; a PC's that another window plays is
//     closed here and opened there again when code can (Stunned, a real Fear), else closed unrolled. In a player's
//     window its own PC's windows are its player's; one still open when the next round ends is closed as "did not try".
//   - The active GM's window: each card the system posts for the round is pressed in turn, an NPC's here and a PC's in
//     the window that plays them (no answer in 3 s: here); an NPC still Poisoned rolls its Endurance Test here, in the
//     open; a PC still Poisoned gets the roll opened in their window (closing it is their "no"); Blinded and Deafened get
//     the right round mark; and when the round's work is done, one line goes to the DM: on its next prompt, or at once
//     when someone fell Unconscious or died.
//   - Every window: the system's Fear reminder is dropped before it is made (a real Fear opens its own test each round).
//   - Every window: two holes in the system are patched (patchSystem, below): a round-end script that throws no longer
//     stops the round end for everyone, and a round-end test window closed unrolled gives its script a test that rolled
//     nothing instead of none.
// The rules themselves are the system's: code presses and answers, it does not redo them. The two it adds are Poisoned's
// Endurance Test (the system never asks for it) and opening a relayed Stunned or Fear test in the PC's own window.
// The round counter outside a fight (Build 2, rounds.js) is an encounter like any other to this file: its rounds end here
// the same way, the DM's line says "on the round counter", and the hook "malusRoundEnd" tells rounds.js, and the areas in the table's window, each pass is done.
// A Resolve spend's mark (spend reminders #99 Build 2, resolve-mark.js) ends here too, in the active GM's window: one that
// ignores Critical Wound penalties at the pass's start (the start of the next round), one that makes a PC immune to
// Psychology at its finish (with the next round's end, after the system's own round-end scripts ran); the line says so.
// Rule Zero: no PC's test is ever rolled by code. Dice are open. Campaign-neutral: no scene, actor or plot name here.
// Pure parts: round-end-engine.js (tools/test/round-end.test.mjs). PC step: dm-kit/build-test/round-end/.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { take } from "./taken.js";
import { inGame } from "./party.js";
import { sceneSpace, modeOfSpace } from "./space.js";
import * as E from "./round-end-engine.js";
import { isCounter } from "./rounds-engine.js";
import { windowOf, rollNPC, setRuleCloser } from "./tests.js";   // the test engine (#90): who plays a PC, an NPC's test rolled by code
import { initRounds } from "./rounds.js";
import { endDue, markedFor } from "./resolve-mark.js";
// the Resolve marks of this use that encounter c's round end takes off (#99 Build 2); a failure is said, never thrown
const endMarks = (c, round, use) => endDue(markedFor(c), round, use, c).catch((e) => { console.warn("Malus round end | Resolve marks", e); return []; });

export const BUILD = "round-end 2027-01-02 (a test whose Condition is gone is shut #232; the next Round's first blow is no Round's end, #211; the end told to every window, #178 B1), round counter, Resolve marks, outnumbered, Swarm and Unstable (#85 B2), Surprised ends with the Round (#123)";
const CHANNEL = "module.malus-narrator";
const BRIDGE = "http://127.0.0.1:30777";
// the times the pass keeps (the node tests shorten them): quiet, ask, press from the engine; cap: a pass ends by then
// whatever it still waits on; settle: a test rolled a moment ago may still be taking its Condition off; late: a late
// test's own changes land this long after its roll
export const T = { quiet: E.QUIET_MS, ask: E.ASK_MS, press: E.PRESS_MS, cap: 90000, settle: 500, late: 1500, harm: 5000 };
const NEXT_MS = 20000;           // a round-end window's test is rolled within this after it is submitted
const G = () => globalThis.game;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rid = () => Math.random().toString(36).slice(2, 10);
const isActiveGM = () => !!G()?.users?.activeGM?.isSelf;
const isPCActor = (a) => !!a && a.type === "character" && !a.getFlag?.("world", "fallen");   // Rule Zero covers every character, one with no player yet too
const wounds = (a) => Number(a?.system?.status?.wounds?.value ?? 0);
const sameActor = (a, b) => !!a && !!b && (a === b || (!!a.uuid && a.uuid === b.uuid));
const nameOf = (cb, a) => cb?.name ?? a?.token?.name ?? a?.prototypeToken?.name ?? a?.name ?? "someone";
// read and set by the PC step (globalThis.MalusRoundEnd): quiet keeps the lines here; forced sets the d100 of the next
// NPC Poisoned tests ([{roll}], as fight.js's own forced dice); both empty in play
const R = { build: BUILD, lines: [], quiet: false, log: [], forced: [], patched: false, failed: [] };
const say = (what) => { R.log = [...R.log, { at: Date.now(), what }].slice(-60); };
async function until(fn, ms, step = 100) {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { if (fn()) return true; } catch {} await sleep(step); }
  try { return !!fn(); } catch { return false; }
}
function emit(m) { try { G().socket.emit(CHANNEL, { roundEnd: m }); } catch (e) { console.warn("Malus round end | socket", e); } }

// The window that plays a PC lives in the test engine now (tests.js, #90); kept exported here for its callers.
export { windowOf };

const startedWith = (actor) => G().combats?.find((c) => c.started && c.combatants.some((cb) => sameActor(cb.actor, actor))) ?? null;
const combatantOf = (c, actor) => c?.combatants?.find?.((cb) => sameActor(cb.actor, actor)) ?? null;
function labels() {
  const conds = G().wfrp4e?.config?.conditions ?? {};
  const out = {};
  for (const [k, v] of Object.entries(conds)) { try { out[k] = G().i18n.localize(v); } catch { out[k] = v; } }
  return out;
}
// the system's Engaged status is no Condition of the book (#85): it is left out of every snapshot
const condList = (a) => [...(a?.effects ?? [])].filter((e) => e.isCondition && e.conditionId && e.conditionId !== "engaged")
  .map((e) => ({ id: e.conditionId, value: e.conditionValue, numbered: !!e.isNumberedCondition }));
// Engaged with someone now, by the fight's record (#85, Core p. 168: no rally from Broken while Engaged); null when
// the Engaged status is switched off or not loaded (the line then says "not if Engaged", as before)
function engagedNow(cb) {
  try {
    const N = globalThis.MalusNPC;
    if (!N?.engagedStatusOn?.() || !cb?.token) return null;
    return N.engagedWith(cb.token).length > 0;
  } catch { return null; }
}
const snapOne = (cb) => ({ name: nameOf(cb, cb.actor), pc: isPCActor(cb.actor), wounds: wounds(cb.actor), conds: E.condsOf(condList(cb.actor)), engaged: engagedNow(cb) });
function snapAll(c) {
  const m = new Map();
  for (const cb of c?.combatants ?? []) if (cb.actor) m.set(cb.id, snapOne(cb));
  return m;
}
// the effects a test window's title may name: the actor's own (a Condition's id as its kind) and those on its Extended
// Test items (a real Fear: its effect sits on the item)
function effectsOf(a) {
  const own = [...(a?.effects ?? [])].map((e) => ({ name: e.name, kind: e.conditionId ?? null }));
  const ext = [...(a?.items ?? [])].filter((i) => i.type === "extendedTest")
    .flatMap((i) => [...(i.effects ?? [])].map((e) => ({ name: e.name, kind: "fear", itemId: i.id })));
  return [...own, ...ext];
}

// ---------------------------------------------------------------- the viewed encounter
// The card's button and the system's round mark read the encounter this window views. Make it this one: the tracker's
// viewed encounter (activating an encounter does not move the view, #67); activate it only when nothing else did.
export async function view(c) {
  const g = G();
  if (!c || g.combat?.id === c.id) return !!c;
  try { if (globalThis.ui?.combat) globalThis.ui.combat.viewed = c; } catch {}
  if (g.combat?.id !== c.id) { try { await globalThis.ui?.combat?.initialize?.({ combat: c }); } catch {} }
  if (g.combat?.id !== c.id) { try { await c.activate?.(); await until(() => g.combat?.id === c.id, 2000); } catch {} }
  return g.combat?.id === c.id;
}

// ---------------------------------------------------------------- two holes in the system, patched in every window
// 1. The library awaits each combatant's endRound scripts in turn and only then posts the round's cards
//    (checkEndRoundConditions) and counts Blinded and Deafened down: one script that throws ends that loop, and that round
//    nobody gets a card. WFRP4e 10.1.2's own Fear script always throws (setupExtendedTest rolls the test but returns
//    nothing, and the script then calls .roll() on that), and so did every script whose test window was closed unrolled.
//    PC step 2026-11-26: with a real Fear in the fight, no Bleeding, Poisoned or Ablaze card came at all. So a failed
//    round-end script is caught here and noted (MalusRoundEnd.failed), and the round end goes on.
// 2. A round-end test window this code closes unrolled (a PC nobody in the game plays, one opened again in the
//    player's window, a player's "no") gives its script a test that rolls nothing and neither passed nor failed, so the
//    script ends as if no test was taken (Stunned stays on; Up in Arms Bleeding at 0 Wounds does not knock them out)
//    instead of throwing half-way, which in a card's script would leave its card unfinished.
const unrolled = new Map();      // actor uuid -> until: its next test that comes back empty was closed unrolled by us
function markUnrolled(actor, ms = 5000) { if (actor?.uuid) unrolled.set(actor.uuid, Date.now() + ms); }
export function notRolledTest(actor) {
  const t = { notRolled: true, actor, succeeded: false, failed: false, result: { SL: 0, roll: null, target: null, outcome: null },
    data: {}, options: {}, context: {}, preData: {} };
  t.roll = async () => t;
  return t;
}
export function patchSystem(proto) {
  if (!proto || proto.__malusRoundEnd) return !!proto;
  Object.defineProperty(proto, "__malusRoundEnd", { value: true });
  const run = proto.runScripts;
  if (typeof run === "function") {
    proto.runScripts = function (trigger, ...rest) {
      const out = run.call(this, trigger, ...rest);
      if (trigger !== "endRound" || !Array.isArray(out)) return out;
      return out.map((x) => Promise.resolve(x).catch((e) => {
        const what = `${this?.name ?? "someone"}: ${String(e?.message ?? e).slice(0, 160)}`;
        R.failed = [...R.failed, { at: Date.now(), what }].slice(-20);
        say(`a round-end script failed, the round end goes on (${what})`);
        console.warn("Malus round end | a round-end script failed; the round end goes on", e);
        return undefined;
      }));
    };
  }
  const setup = proto._setupTest;
  if (typeof setup === "function") {
    proto._setupTest = async function (...args) {
      const t = await setup.apply(this, args);
      if (t) return t;
      const until = unrolled.get(this?.uuid);
      if (until == null) return t;
      unrolled.delete(this.uuid);
      return Date.now() <= until ? notRolledTest(this) : t;
    };
  }
  return true;
}

// ---------------------------------------------------------------- test windows (every window)
const armed = new Map();        // combat id -> {until, round}: this window handles test windows for that encounter
const mine = [];                // round-end windows this window leaves to its player: {app, round, combatId, title, actorUuid}
const nextTest = new Map();     // actor uuid -> {until, combatId, round, name, title}: its next test here is a round end's
const ours = new Map();         // actor uuid -> until: the next test window for that actor is one our own code opens here
function expect(actor, ms = T.press) { if (actor?.uuid) ours.set(actor.uuid, Date.now() + ms); }
const roundTests = new WeakSet();
export function arm(c, round, ms = T.quiet) {
  if (c?.id) armed.set(c.id, { until: Date.now() + ms, round: Number(round) || c.round || 0 });
}
function armedFor(actor) {
  for (const [id, a] of [...armed]) {
    if (Date.now() > a.until) { armed.delete(id); continue; }
    const c = G().combats?.get(id);
    if (!c) { armed.delete(id); continue; }
    const cb = combatantOf(c, actor);
    if (cb) return { c, cb, round: a.round };
  }
  return null;
}
function noteNext(actor, where) { if (actor?.uuid) nextTest.set(actor.uuid, { ...where, until: Date.now() + NEXT_MS }); }
// panel.js: a PC's round-end test result is the round's own, never a roll turn for the DM or an "unasked roll"
export function isRoundEndTest(test) {
  if (!test) return false;
  if (roundTests.has(test)) return true;
  const n = nextTest.get(test.actor?.uuid);
  return !!n && Date.now() <= n.until;
}
// a test window answered as it stands (the dice in the open), the way its Roll button does
function submit(app) {
  try { if (app.fields) app.fields.rollMode = "publicroll"; if (app.userEntry) app.userEntry.rollMode = "publicroll"; } catch {}
  setTimeout(() => {
    try {
      const f = app.form ?? app.element;
      if (typeof f?.requestSubmit === "function") f.requestSubmit();
      else app.constructor?.submit?.call(app, null);
    } catch (e) {
      console.warn("Malus round end | submit", e);
      try { app.constructor?.submit?.call(app, null); } catch {}
    }
  }, 0);
}
// a test window closed unrolled: the library's resolveClose answers it, and patchSystem turns the empty answer into a
// test that rolled nothing, so its script ends and the rest of the round end goes on (a plain close leaves the script
// waiting for good, #67; an empty answer alone made it throw, the PC step of 2026-11-26)
export async function closeUnrolled(app) {
  app.__malusClosing = true;
  markUnrolled(app.actor);
  try { if (app.options) app.options.resolveClose = true; } catch {}
  try { await app.close(); } catch (e) { console.warn("Malus round end | close", e); }
  try { app.resolve?.(undefined); } catch {}
}
// a window left to its player: the test it rolls, if they roll it, is the round end's; closing it is their "no", and
// the rest of that window's round end goes on (a plain close would leave its script waiting for good, #67)
function track(app, where) {
  mine.push({ app, round: where.round, combatId: where.combatId, title: where.title, actorUuid: where.actorUuid, name: where.name });
  try { if (app.options) app.options.resolveClose = true; } catch {}
  const r = app.resolve;
  if (typeof r === "function" && !app.__malusRoundEnd) {
    app.__malusRoundEnd = true;
    let once = false;
    app.resolve = (d) => {
      if (!once) {
        once = true;
        if (d) noteNext(app.actor, where);
        else {
          markUnrolled(app.actor);
          if (!app.__malusClosing) report({ kind: "notRolled", ...where, what: where.title || "test", why: "its player closed it" });
        }
      }
      return r.call(app, d);
    };
  }
}
function onRender(app) {
  try {
    if (typeof app?.bypass !== "function" || !app.actor) return;
    const a = app.actor;
    const mark = ours.get(a.uuid), opened = !!mark && Date.now() <= mark;
    const hit = armedFor(a);
    if (!hit) return;
    const g = G(), pc = isPCActor(a);
    const title = String(app.title ?? app.options?.window?.title ?? "");
    const fx = effectsOf(a);
    // a card's press or a test opened again by this code, or a round end's script (its title names the effect); a test
    // someone opens from a sheet in the same seconds is theirs, and left alone
    if (!opened && !E.namesEffect(title, fx)) return;
    if (opened) ours.delete(a.uuid);
    const w = pc ? windowOf(a) : null;
    const kind = E.testKind(title, fx);
    const act = E.windowAction({ gm: !!g.user.isGM, pc, inGame: pc && inGame(a), theirs: !!w && w.id === g.user.id, owner: !!a.isOwner, kind });
    if (!act || !take(app)) return;    // not this window's, or fight.js has it (a Critical Wound's own test)
    arm(hit.c, hit.round);             // more may follow: the watcher stays up
    const where = { combatId: hit.c.id, round: hit.round, actorUuid: a.uuid, name: nameOf(hit.cb, a), title };
    say(`${act.act} ${where.name}: ${title}`);
    report({ kind: "seen", ...where });
    if (act.act === "submit") { noteNext(a, where); submit(app); }
    else if (act.act === "leave") track(app, where);
    else if (act.act === "close") {
      closeUnrolled(app);
      report({ kind: "notRolled", ...where, what: title || "test", why: act.why });
    } else if (act.act === "relay") {
      closeUnrolled(app);
      const fear = kind === "fear" ? fx.find((e) => e.kind === "fear" && lc(title).endsWith(lc(e.name))) : null;
      relay(w, a, kind, fear?.itemId ?? null, where).catch((e) => console.warn("Malus round end | relay", e));
    }
  } catch (e) { console.warn("Malus round end | window", e); }
}
// a player's round-end windows still open when a later round of that encounter ends: closed as "did not try"
async function closeStale(c, round) {
  const old = mine.filter((m) => m.combatId === c.id);
  const ids = new Set(E.staleWindows(old.map((m, i) => ({ id: i, round: m.round })), round));
  for (const [i, m] of old.entries()) {
    if (!ids.has(i)) continue;
    mine.splice(mine.indexOf(m), 1);
    if (!m.app.rendered) continue;
    say(`closed ${m.name}'s old window: ${m.title}`);
    await closeUnrolled(m.app);
    report({ kind: "notRolled", combatId: c.id, round: round, actorUuid: m.actorUuid, name: m.name, what: m.title || "test",
      why: "its window was still open when the next round ended: closed as did not try" });
  }
  for (let i = mine.length - 1; i >= 0; i--) if (!mine[i].app.rendered) mine.splice(i, 1);
}

// A Condition has come off while the test it asked for still stands open here: shut, nothing comes of it (#232)
async function causeGone(e) {
  const a = e?.parent, id = e?.conditionId;
  if (!id || !a?.uuid || a.hasCondition?.(id)) return;
  for (const m of mine.filter((x) => x.actorUuid === a.uuid && x.app.rendered && E.namesEffect(x.title, [{ name: e.name }]))) {
    mine.splice(mine.indexOf(m), 1);
    say(`closed ${m.name}'s window, its cause is gone: ${m.title}`);
    await closeUnrolled(m.app);
  }
}

// every window: a round end's test, rolled here, goes to the pass in the active GM's window
function onRollTest(test) {
  try {
    const a = test?.actor;
    const n = a?.uuid ? nextTest.get(a.uuid) : null;
    if (!n || Date.now() > n.until) return;
    nextTest.delete(a.uuid);
    roundTests.add(test);
    const r = test.result ?? {};
    report({ kind: "test", combatId: n.combatId, round: n.round, actorUuid: a.uuid, name: n.name,
      test: { title: test.context?.title ?? n.title, roll: r.roll, target: r.target, sl: r.SL, ok: !!test.succeeded } });
  } catch (e) { console.warn("Malus round end | test", e); }
}

// ---------------------------------------------------------------- the PC's own window: a test opened again, or Poisoned's
// kind "stunned" or "poisoned": the Endurance Test (Challenging), passed: 1 + SL come off. "fear": the Fear's own Extended
// Test. Closed: nothing happens (the player's "no"). The window is armed, so it is tracked as a round-end window.
async function openTest(a, kind, itemId, where) {
  const g = G();
  if (kind === "fear") {
    const item = a.items.get(itemId);
    if (!item) return;
    const eff = [...(item.effects ?? [])][0];
    expect(a);
    let t;
    try { t = await a.setupExtendedTest(item, { fields: { difficulty: "challenging" }, skipTargets: true, appendTitle: ` - ${eff?.name ?? item.name}` }); }
    finally { ours.delete(a.uuid); }
    await t?.roll?.();
    return;
  }
  const eff = a.hasCondition?.(kind);
  if (!eff) return;
  expect(a);
  let t;
  try { t = await a.setupSkill(g.i18n.localize("NAME.Endurance"), { fields: { difficulty: "challenging" }, skipTargets: true, appendTitle: ` - ${eff.name}` }); }
  finally { ours.delete(a.uuid); }   // its window has come and gone: the player's next one is their own
  if (!t) return;
  await t.roll();
  const n = E.shakeOff({ succeeded: t.succeeded, sl: t.result?.SL });
  if (n && a.hasCondition?.(kind)) await a.removeCondition(kind, n);
}
const asks = new Map();           // ask id -> what to do with its replies
function ask(to, q, takeMs = T.ask, done = T.press) {
  const id = rid();
  return new Promise((resolve) => {
    let got = false;
    const end = (v) => { asks.delete(id); clearTimeout(t1); clearTimeout(t2); resolve(v); };
    const t1 = setTimeout(() => { if (!got) end("none"); }, takeMs);
    const t2 = setTimeout(() => end("waiting"), done);
    asks.set(id, (m) => { if (m.taken) { got = true; if (q.kind === "test") end("taken"); } if (m.done) end(m.error ? `failed: ${m.error}` : "done"); });
    emit({ ...q, id, to: to.id, from: G().user.id });
  });
}
// a test opened again (or for the first time, Poisoned's) in the window that plays the PC
async function relay(w, a, kind, itemId, where) {
  const g = G();
  if (w?.id === g.user.id) { arm(g.combats.get(where.combatId), where.round); openTest(a, kind, itemId, where).catch((e) => console.warn("Malus round end | test", e)); return "taken"; }
  if (!w) {
    report({ kind: "notRolled", ...where, what: where.title, why: "no player of theirs is in the game" });
    return "none";
  }
  const got = await ask(w, { kind: "test", test: kind, itemId, actorUuid: a.uuid, where });
  if (got !== "taken") report({ kind: "notRolled", ...where, what: where.title, why: `${w.name}'s window did not answer (not reloaded since the push?)` });
  else report({ kind: "open", ...where, what: where.title });
  return got;
}

// ---------------------------------------------------------------- pressing a card
async function pressHere(msg, card, c) {
  const viewed = await view(c);
  if (!viewed) throw new Error("this window could not view the encounter");
  const target = { dataset: { action: "conditionScript", combatantId: card.combatantId, condId: card.condId } };
  const ev = new globalThis.MouseEvent("click");
  const fn = msg.constructor?.actions?.conditionScript;
  const a = c.combatants?.get?.(card.combatantId)?.actor;
  expect(a);   // a test the press opens (Up in Arms Bleeding at 0 Wounds) is the round end's
  try {
    if (typeof fn === "function") await fn.call(msg, ev, target);
    else await msg.onChatAction(ev, target);
  } finally { if (a?.uuid) ours.delete(a.uuid); }
}
const limited = (p, ms) => Promise.race([p.then(() => "done"), sleep(ms).then(() => "timeout")]);
async function onPressAsk(q) {
  const g = G();
  if (q.to !== g.user.id) return;
  const reply = (x) => emit({ kind: "reply", id: q.id, to: q.from, ...x });
  const msg = g.messages.get(q.msgId), c = g.combats.get(q.combatId);
  const a = c?.combatants?.get(q.card?.combatantId)?.actor;
  if (!msg || !c || !a?.isOwner) return;   // no word: the active GM presses it itself
  reply({ taken: true });
  arm(c, q.round);
  try {
    const r = await limited(pressHere(msg, q.card, c), T.press);
    reply(r === "done" ? { done: true } : { done: true, error: "it did not finish in 15 seconds" });
  } catch (e) { reply({ done: true, error: String(e?.message ?? e).slice(0, 120) }); }
}
async function onTestAsk(q) {
  const g = G();
  if (q.to !== g.user.id) return;
  const a = globalThis.fromUuidSync?.(q.actorUuid);
  if (!a?.isOwner) return;
  emit({ kind: "reply", id: q.id, to: q.from, taken: true });
  const c = g.combats.get(q.where?.combatId);
  if (c) arm(c, q.where.round);
  openTest(a, q.test, q.itemId, q.where).catch((e) => console.warn("Malus round end | test", e));
}

// ---------------------------------------------------------------- the pass (the active GM's window)
const passes = new Map();         // combat id -> the pass for its latest round end
function person(p, cbId) {
  if (!p.people.has(cbId)) p.people.set(cbId, { losses: [], tests: [], open: [], notRolled: [], notPressed: [] });
  return p.people.get(cbId);
}
function bump(p) { if (p.done) return; clearTimeout(p.timer); p.timer = setTimeout(() => settle(p), T.quiet); }
function settle(p) {
  if (p.done) return;
  if ((p.pressing || p.queue.length) && Date.now() - p.started < T.cap) { bump(p); return; }
  finish(p).catch((e) => console.error("Malus round end | finish", e));
}
function startPass(c, ended) {
  const old = passes.get(c.id);
  if (old && !old.done) finish(old).catch(() => {});
  const p = { id: rid(), combat: c, round: ended, started: Date.now(), before: snapAll(c), queue: [], pressing: false,
    people: new Map(), done: false, timer: null, after: null, harm: new Set(), harms: [] };
  // a Resolve spend that ignores Critical Wound penalties ends now, the next round's start (#99 Build 2)
  p.crits = endMarks(c, ended, "crit");
  // Swarm and Unstable (#85 Build 2): the Wounds a melee costs at the Round's end, taken now; the line names them
  p.melee = meleeEnd(p).catch((e) => { console.warn("Malus round end | Swarm, Unstable", e); });
  // Surprised ends with the Round (Core p. 169, #123): taken off now, after the pass's first look, so the line says so
  p.surprise = endSurprise(p).catch((e) => { console.warn("Malus round end | Surprised", e); });
  passes.set(c.id, p);
  say(`pass for ${c.id}, round ${ended}`);
  bump(p);
  return p;
}
// Swarm (Core p. 342): everyone Engaged with one loses 1 Wound, no Toughness, no armour. Unstable (p. 343): the
// difference to the highest Advantage Engaged with it. engaged.js reads the record at the Round that ended and leaves
// out a creature whose own trait already acts at a Round's end; here the Wounds are taken, a PC's too (as Bleeding's).
async function meleeEnd(p) {
  const c = p.combat, N = globalThis.MalusNPC;
  if (!N?.roundEndMelee || isCounter(c)) return;
  const facts = N.roundEndMelee(c, { round: p.round });
  const take = async (x, cond) => {
    const cb = c.combatants.find((k) => k.tokenId === x.id), a = cb?.actor;
    if (!a) return;
    const before = wounds(a), after = Math.max(0, before - Number(x.n || 0));
    if (after !== before) await a.update({ "system.status.wounds.value": after });
    const me = person(p, cb.id);
    me.losses.push({ cond, n: before - after });
    if (cond === "unstable" && after <= 0) (me.also ??= []).push("is at 0 Wounds: Unstable destroys it (Core p. 343), yours to tell");
    say(`${cond}: ${nameOf(cb, a)} Wounds ${before} -> ${after}`);
  };
  for (const x of facts.swarm ?? []) await take(x, "swarm");
  for (const x of facts.unstable ?? []) await take(x, "unstable");
  if ((facts.system ?? []).length) say(`left to the system's own trait: ${facts.system.join(", ")}`);
  bump(p);
}
// Surprised off everyone on the tracker at the Round's end (Core p. 169), a PC too (the book's rule, no choice of
// theirs); one that will not come off is said in the line
async function endSurprise(p) {
  for (const cb of p.combat?.combatants ?? []) {
    const a = cb.actor;
    if (!a?.hasCondition?.("surprised")) continue;
    try { await a.removeCondition("surprised"); say(`Surprised off ${nameOf(cb, a)}`); }
    catch (e) { (person(p, cb.id).also ??= []).push(E.stillOn(labels().surprised ?? "Surprised", e?.message ?? e)); }
  }
  bump(p);
}
function onCard(m) {
  try {
    if (!isActiveGM()) return;
    const card = E.parseCard(m.content);
    if (!card || !E.CARD_CONDITIONS.includes(card.condId)) return;
    const p = [...passes.values()].find((x) => !x.done && x.combat.combatants?.get?.(card.combatantId));
    if (!p) return;
    p.queue.push({ msg: m, card });
    bump(p);
    pump(p).catch((e) => console.error("Malus round end | cards", e));
  } catch (e) { console.warn("Malus round end | card", e); }
}
async function pump(p) {
  if (p.pressing) return;
  p.pressing = true;
  try { while (p.queue.length) await pressOne(p, p.queue.shift()); }
  finally { p.pressing = false; bump(p); }
}
async function pressOne(p, { msg, card }) {
  const g = G(), c = p.combat;
  const cb = c.combatants.get(card.combatantId), a = cb?.actor;
  if (!a) return;
  const me = person(p, cb.id);
  const before = wounds(a);
  const pc = isPCActor(a), w = pc ? windowOf(a) : null;
  let where = E.pressWhere({ pc, window: w?.id ?? null, self: g.user.id });
  let pressed = false, why = null;
  if (where === "there") {
    const got = await ask(w, { kind: "press", msgId: msg.id, card, combatId: c.id, round: p.round });
    if (got === "none") where = "here";
    else if (got === "done") pressed = true;
    else why = got === "waiting" ? `it is still open in ${w.name}'s window` : `${w.name}'s window: ${got.replace(/^failed: /, "")}`;
  }
  if (where === "here") {
    arm(c, p.round);
    try {
      const r = await limited(pressHere(msg, card, c), T.press);
      if (r === "done") pressed = true; else why = "it did not finish in 15 seconds";
    } catch (e) { why = `pressing it failed (${String(e?.message ?? e).slice(0, 100)})`; }
  }
  bump(p);
  // the loss lands here a moment later when another window pressed it
  await until(() => wounds(a) !== before, where === "there" ? 2000 : 300);
  me.losses.push({ cond: card.condId, n: Math.max(0, before - wounds(a)) });
  if (!pressed) me.notPressed.push({ cond: card.condId, why: why ?? "nobody pressed it" });
  say(`${pressed ? "pressed" : "not pressed"} ${nameOf(cb, a)}'s ${card.condId} ${where}: Wounds ${before} -> ${wounds(a)}`);
  if (card.condId === "poisoned" && a.hasCondition?.("poisoned")) await poisoned(p, cb, a, w, me);
}
// Poisoned (Core p. 169): an Endurance Test may take 1 + SL off; the system never asks for it. An NPC's is rolled here,
// in the open; a PC's opens in their window, theirs to roll or close.
async function poisoned(p, cb, a, w, me) {
  const g = G();
  const eff = a.hasCondition("poisoned");
  const title = `${g.i18n.localize("NAME.Endurance")} - ${eff?.name ?? "Poisoned"}`;
  if (!isPCActor(a)) {
    try {
      const f = R.forced?.length ? R.forced.shift() : null;
      const got = await rollNPC(a, { skill: g.i18n.localize("NAME.Endurance"), why: eff?.name ?? "Poisoned" }, { roll: f?.roll });
      if (got.state !== "rolled") { me.notRolled.push({ what: title, why: got.why ?? "the system set up no test" }); return; }
      const r = got.result;
      me.tests.push({ title: r.title || title, roll: r.roll, target: r.target, sl: r.sl, ok: r.ok });
      const n = E.shakeOff({ succeeded: r.ok, sl: r.sl });
      if (n && a.hasCondition("poisoned")) await a.removeCondition("poisoned", n);
    } catch (e) { me.notRolled.push({ what: title, why: `rolling it failed (${String(e?.message ?? e).slice(0, 100)})` }); }
    return;
  }
  const where = { combatId: p.combat.id, round: p.round, actorUuid: a.uuid, name: nameOf(cb, a), title };
  if (!w) { me.notRolled.push({ what: title, why: "no player of theirs is in the game" }); return; }
  const got = await relay(w, a, "poisoned", null, where);
  if (got === "taken" && w.id === g.user.id) me.open.push(`an ${title} roll`);
}
// what the other windows said: a window they handled, a test rolled there, one not rolled; harm that is no round end's
function onReport(m) {
  const p = passes.get(m.combatId);
  if (!p) return;
  const c = p.combat, cb = c.combatants?.find?.((x) => x.actor?.uuid === m.actorUuid);
  if (!cb) return;
  if (m.kind === "harm") {
    if (!m.now) p.harm.add(m.key);
    else if (p.harm.delete(m.key)) p.harms.push({ id: cb.id, was: m.was, now: m.now });
    return;
  }
  if (p.done) {
    if (m.kind === "test" || m.kind === "notRolled") late(p, cb, m).catch((e) => console.warn("Malus round end | late", e));
    return;
  }
  const me = person(p, cb.id);
  if (m.kind === "test") me.tests.push(m.test);
  else if (m.kind === "notRolled") me.notRolled.push({ what: m.what, why: m.why });
  else if (m.kind === "open") me.open.push(`an ${m.what} roll`);
  bump(p);
}
// A blow, a shot or a spell is about to harm these (the fight engine, in the table's window): the next Round's first one lands
// while the pass still gathers, and its Critical Wound was told as the Round's end (#211). -> call it once the harm is on
const harming = new Set();   // actor uuids: one inside another (a Blast within its throw) is the outer one's
function harmed(actors) {
  const look = (a) => ({ wounds: wounds(a), conds: E.condsOf(condList(a)) });
  const on = [...new Set(actors)].filter((a) => a?.uuid && !harming.has(a.uuid))
    .map((a) => ({ a, c: startedWith(a), key: rid(), was: look(a) })).filter((x) => x.c);
  for (const x of on) { harming.add(x.a.uuid); report({ kind: "harm", combatId: x.c.id, actorUuid: x.a.uuid, key: x.key }); }
  let over = !on.length;
  return () => {
    if (over) return;
    over = true;
    setTimeout(() => {                   // what a Critical Wound brings with it comes on a moment after
      for (const x of on) { harming.delete(x.a.uuid); report({ kind: "harm", combatId: x.c.id, actorUuid: x.a.uuid, key: x.key, was: x.was, now: look(x.a) }); }
    }, T.settle);
  };
}
function report(m) {
  if (isActiveGM()) onReport(m);
  else emit({ ...m, report: true });
}
// The hook malusRoundEnd, in this window. The pass runs in the active GM's window only (often the hidden Claude login);
// the others hear of its end over the socket and call the hook themselves.
function passEnded(told) {
  try { globalThis.Hooks?.callAll?.("malusRoundEnd", told); } catch (e) { console.warn("Malus round end | hook", e); }
}
async function finish(p) {
  if (p.done) return;
  p.done = true;
  clearTimeout(p.timer);
  await sleep(T.settle);
  // Resolve marks (#99 Build 2): the Critical Wound one ended at the pass's start; immunity to Psychology ends now, after
  // the system's round-end scripts (a Fear's test) ran with it still on
  const ended = [...(await (p.crits ?? Promise.resolve([]))), ...(await endMarks(p.combat, p.round, "psych"))];
  await (p.melee ?? Promise.resolve());
  await (p.surprise ?? Promise.resolve());
  await until(() => !p.harm.size, T.harm);   // a blow landing just now: its harm is told in its own line
  const after = snapAll(p.combat);
  p.after = after;
  // who lost their point for ending this Round outnumbered (fight.js wrote it on the Combat, #85 Build 2)
  const odds = (() => { try { const f = p.combat.getFlag?.("world", "malusOutnumbered"); return Number(f?.round) === Number(p.round) ? f.lost ?? [] : []; } catch { return []; } })();
  const oddsOf = (id) => { const t = p.combat.combatants?.get?.(id)?.tokenId, o = odds.find((x) => x.id === t); return o ? { outnumbered: { ratio: o.ratio } } : {}; };
  const people = [];
  const endedOf = (uuid) => ended.filter((x) => x.actor?.uuid === uuid).map((x) => x.words);
  const seen = new Set();
  for (const [id, b] of p.before) {
    const x = p.people.get(id) ?? {};
    const uuid = p.combat.combatants?.get?.(id)?.actor?.uuid;
    if (uuid) seen.add(uuid);
    people.push({ ...x, name: b.name, before: b, after: p.harms.filter((h) => h.id === id).reduce((s, h) => E.without(s, h.was, h.now), after.get(id) ?? b), ended: uuid ? endedOf(uuid) : [], ...oddsOf(id) });
  }
  for (const x of ended) {        // a mark on someone on the map who is not on the tracker
    if (!x.actor?.uuid || seen.has(x.actor.uuid)) continue;
    seen.add(x.actor.uuid);
    const snap = { name: x.actor.token?.name ?? x.actor.prototypeToken?.name ?? x.actor.name, wounds: wounds(x.actor), conds: {} };
    people.push({ name: snap.name, before: snap, after: snap, ended: endedOf(x.actor.uuid) });
  }
  const line = E.factsLine({ round: p.round, people, labels: labels(), counter: isCounter(p.combat) });
  say(`finished round ${p.round}: ${line ?? "no line"}`);
  // the round counter (rounds.js) waits on this to move its next round, and to close once nothing ticks
  const fellList = people.map((x) => ({ name: x.name, how: E.fell(x) })).filter((x) => x.how);
  const openList = people.filter((x) => (x.open ?? []).length).map((x) => x.name);
  const told = { combatId: p.combat.id, round: p.round, fell: fellList, open: openList, line };
  passEnded(told);
  emit({ kind: "passEnd", told });   // the areas (#178) are the table's window's, and that is not always this one
  if (line) await tell(p, line, E.urgent(people));
}
async function late(p, cb, m) {
  await sleep(T.late);
  const before = p.after?.get(cb.id) ?? snapOne(cb), now = snapOne(cb);
  p.after?.set(cb.id, now);
  const who = { name: before.name, before, after: now, tests: m.kind === "test" ? [m.test] : [],
    notRolled: m.kind === "notRolled" ? [{ what: m.what, why: m.why }] : [] };
  const line = E.lateLine({ round: p.round, people: [who], labels: labels() });
  if (line) await tell(p, line, E.urgent([who]));
}
// to the DM (bridge POST /round-end): on its next prompt, or at once when someone fell Unconscious or died (now)
async function tell(p, text, now) {
  let mode = "campaign";
  try { mode = modeOfSpace(sceneSpace(p.combat.scene ?? G().scenes.active)); } catch {}
  R.lines = [...R.lines, { at: Date.now(), round: p.round, combatId: p.combat.id, mode, now, text }].slice(-30);
  if (R.quiet) return;   // the PC step's scripted rounds: kept here for its checks, nothing to the DM
  try {
    await fetch(BRIDGE + "/round-end", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, mode, now: !!now }) });
  } catch (e) { console.warn("Malus round end | couldn't reach the DM", e); }
}

// ---------------------------------------------------------------- the round mark on Blinded and Deafened (bug 8)
// The active GM's window: given to a combatant of a started encounter, the mark is that encounter's round; at a start and
// a join a missing mark is filled in, so the system's countdown never meets one missing.
async function mark(effect, c, given) {
  const id = effect?.conditionId ?? [...(effect?.statuses ?? [])][0];
  const r = E.markFix({ conditionId: id, flag: effect?.flags?.wfrp4e?.roundReceived, round: c?.round, given });
  if (r === null) return;
  try { await effect.update({ "flags.wfrp4e.roundReceived": r }); say(`round mark ${r} on ${id}`); }
  catch (e) { console.warn("Malus round end | round mark", e); }
}
function markAll(c, cbs = c?.combatants ?? []) {
  for (const cb of cbs) for (const e of [...(cb.actor?.effects ?? [])]) if (e.isCondition) mark(e, c, false);
}
function onEffect(e) {
  try {
    if (!isActiveGM() || e?.parent?.documentName !== "Actor") return;
    const c = startedWith(e.parent);
    if (c) mark(e, c, true);
  } catch (e2) { console.warn("Malus round end | effect", e2); }
}

// ---------------------------------------------------------------- the Fear reminder (bug 7)
function dropFearReminder(doc, data) {
  try {
    const i18n = G().i18n;
    const content = doc?.content ?? data?.content, alias = doc?.speaker?.alias ?? data?.speaker?.alias;
    if (E.isFearReminder({ content, alias }, { fearAlias: i18n.localize("CHAT.Fear"), reminderText: i18n.localize("CHAT.FearReminder") })) {
      say("dropped the system's Fear reminder");
      return false;
    }
  } catch (e) { console.warn("Malus round end | fear reminder", e); }
}

// ---------------------------------------------------------------- wiring
const lastRound = new Map();
function onCombat(c, changed) {
  try {
    if (!("round" in (changed ?? {}))) return;
    const was = c.previous?.round ?? lastRound.get(c.id);
    lastRound.set(c.id, c.round);
    if (!c.started) return;
    if (!(was >= 1) || !(c.round > was)) {
      if (c.round === 1 && isActiveGM()) markAll(c);   // the encounter just started
      return;
    }
    closeStale(c, was).catch((e) => console.warn("Malus round end | old windows", e));
    arm(c, was);
    if (isActiveGM()) { startPass(c, was); markAll(c); }
  } catch (e) { console.warn("Malus round end | round", e); }
}
// the PC step: which windows run which build of this file (every window answers, players' too)
const pongs = new Map();
function ping(ms = 2000) {
  const id = rid(), got = [{ user: G().user.name, build: BUILD, activeGM: isActiveGM() }];
  pongs.set(id, got);
  emit({ kind: "ping", id, from: G().user.id });
  return sleep(ms).then(() => { pongs.delete(id); return got; });
}
function onSocket(msg) {
  const m = msg?.roundEnd;
  if (!m) return;
  try {
    const g = G();
    if (m.kind === "ping") { emit({ kind: "pong", id: m.id, to: m.from, user: g.user.name, build: BUILD, activeGM: isActiveGM() }); return; }
    if (m.kind === "pong") { if (m.to === g.user.id) pongs.get(m.id)?.push({ user: m.user, build: m.build, activeGM: m.activeGM }); return; }
    if (m.kind === "reply") { if (m.to === g.user.id) asks.get(m.id)?.(m); return; }
    if (m.kind === "passEnd") { passEnded(m.told); return; }
    if (m.report) { if (isActiveGM()) onReport(m); return; }
    if (m.kind === "press") onPressAsk(m).catch((e) => console.warn("Malus round end | press", e));
    else if (m.kind === "test") onTestAsk(m).catch((e) => console.warn("Malus round end | ask", e));
  } catch (e) { console.warn("Malus round end | socket", e); }
}
export function initRoundEnd() {
  setRuleCloser(closeUnrolled);   // a PC's rule window in a GM's window (#94): closed the same way, then owed
  const H = globalThis.Hooks;
  H.on("renderApplicationV2", onRender);
  H.on("wfrp4e:rollTest", onRollTest);
  H.on("updateCombat", onCombat);
  H.on("deleteCombat", (c) => { armed.delete(c.id); const p = passes.get(c.id); if (p && !p.done) finish(p).catch(() => {}); });
  H.on("createChatMessage", onCard);
  H.on("preCreateChatMessage", dropFearReminder);
  H.on("createActiveEffect", onEffect);
  H.on("deleteActiveEffect", (e) => { causeGone(e).catch((x) => console.warn("Malus round end | a Condition gone", x)); });
  H.on("createCombatant", (cb) => { try { if (isActiveGM() && cb.combat?.started) markAll(cb.combat, [cb]); } catch {} });
  G().socket.on(CHANNEL, onSocket);
  try { R.patched = patchSystem(globalThis.CONFIG?.Actor?.documentClass?.prototype); }
  catch (e) { console.error("Malus round end | the system patch failed", e); }
  try { initRounds(); } catch (e) { console.error("Malus round end | the round counter failed to load", e); }
  globalThis.MalusRoundEnd = Object.assign(R, {
    passes: () => [...passes.values()].map((p) => ({ combatId: p.combat.id, round: p.round, done: p.done, queue: p.queue.length, pressing: p.pressing })),
    armed: () => [...armed].map(([id, a]) => ({ id, ...a })),
    mine: () => mine.map((m) => ({ round: m.round, combatId: m.combatId, title: m.title, open: !!m.app.rendered })),
    harmed, view, windowOf: (a) => windowOf(a)?.name ?? null, activeGM: isActiveGM, ping,
  });
  console.log("Malus round end | ready");
}
