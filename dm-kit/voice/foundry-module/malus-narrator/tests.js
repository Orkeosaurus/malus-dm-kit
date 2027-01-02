// Malus Narrator: the test engine, the Foundry part (2026-12-13, issue #90 Build 1, brief project-files/briefs/tests-by-code.md).
// The one place in our code that gives a test to a character because a rule demands it.
//   giveTest(actor, spec)   an NPC's (a creature, a hireling, a character nobody plays) is rolled at once by the system,
//                           no dialog, in the open, and the result goes back to the caller; a PC's whose player is in
//                           the game opens in the window that plays them and is OWED until they roll it; a PC's whose
//                           player is away is neither opened nor rolled ("away").
//   onResult(asker, fn)     a rule's code registers by name what to do when its owed test is rolled (a name, not a
//                           closure, so it survives a reload); it runs once, in the table GM's window. A string it
//                           answers rides on the DM's line; {quiet: true}: the rule's code tells the DM itself.
//   owed / dropOwed         the owed list: a world setting, so it survives a reload. While an entry stands the player has
//                           a gold button (panel.js) that opens the test again, and the DM's table state says who owes
//                           what (the DM Helper's status). Nothing times out. A fight's end drops what was asked with
//                           that fight's scope and tells the DM.
//   dmRoll                  the DM Helper's "roll" action: any roll of an NPC's that is not an attack, with Foundry's
//                           dice, in the open; hidden: to the hidden Claude login alone.
// What runs where: giveTest is called in a GM's window (it writes the world setting). The window that plays the PC opens
// the test and sends what the dice gave over the module's socket; the table GM's window (the Gamemaster login, else the
// hidden Claude login) takes the entry off, runs the rule's handler and tells the DM (bridge POST /round-end: a turn of
// its own, or riding on the next prompt when the spec says turn: false).
// Build 2 (2026-12-15):
//   opposed                 a "> Test for <PC>: ..., against <someone>'s <test>" roll, sent here by the panel: the table
//                           GM's window rolls the NPC's side (once a line, so several PCs and a Fortune reroll meet the same
//                           roll), compares by Core p. 153 and sends the DM one roll turn with both. Another PC's side is
//                           owed in their player's window (asker "opposed"): the outcome comes when they roll it.
//   extendedRoll            an "extended N" line's button: the system's Extended Test item on the sheet (made from the line
//                           once, carried on by a second line of the same name), rolled; extendedResult reads the total.
//   notice                  the DM Helper's unseen roll: Perception, Intuition or a talent whose text says the GM rolls
//                           (unseen-rolls.json), with the PC's real numbers, to the hidden Claude login alone.
//   NPC rule windows        a test window a rule's script opens for an NPC in the table GM's window (its title names an
//                           effect on it) is rolled as it stands, in the open; one a person opens from a sheet is left.
// Rule Zero: no PC's test is ever rolled or failed by code. Dice are open unless the DM says hidden. An unseen roll is the
// GM's roll out of the player's sight the book allows (Core pp. 140, 145), only for noticing, and decides only what the DM tells.
// Campaign-neutral: no scene, actor or plot name here. Pure parts: tests-engine.js (tools/test/tests-engine.test.mjs);
// this file on a mock: tools/test/tests-foundry.test.mjs. PC step: dm-kit/build-test/tests-by-code/.
import { inGame, playersOf, gmPC, isPC, isTutorialCopy, claimUserOf, isPlayCopy, isLent } from "./party.js";
import { isSandboxActor, modeOfSpace, sceneSpace } from "./space.js";
import * as E from "./tests-engine.js";
import { holdModifiers } from "./limits-engine.js";
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableUser, tableGM as isTable, press, onPress } from "./table.js";   // which window acts as the table (#135)
import { namesEffect } from "./round-end-engine.js";
import { take } from "./taken.js";                       // one mark per test window, shared with round-end.js and fight.js

export const BUILD = "tests-by-code 2027-01-02 b2r13, one button for a test that waits #231, a reset voids what was owed #232, a hidden side's numbers are not told #219, a Skill of two kinds is asked about #220, a value read back from a roll the book's limit held (#156), a player's summoned creature is no PC (#176), an NPC mends a vehicle, patches a boat (#131), a rule may leave part of a result to the DM (#93), a PC's rule window owed (#94)";
const MOD = "malus-narrator";
const KEY = "owedTests";
const CHANNEL = "module.malus-narrator";
const BRIDGE = "http://127.0.0.1:30777";
const ROLL_MS = 20000;            // a test set up here is rolled within this
const EXTENDED_MS = 120000;       // an Extended Test's window: the system rolls it itself, so its roll is known by the actor
const G = () => globalThis.game;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const rid = () => Math.random().toString(36).slice(2, 10);
// read and set by the PC step (globalThis.MalusTests): quiet keeps the DM's lines here; forced sets the d100 of the next
// rolls made by code ([{roll}]); both empty in play
const T = { build: BUILD, lines: [], rolls: [], quiet: false, forced: [], log: [] };
const say = (what) => { T.log = [...T.log, { at: Date.now(), what }].slice(-60); };

// ---------------------------------------------------------------- who plays a PC
// The window that plays a PC: a player of theirs who is in (their assigned character first), else the Gamemaster
// window when it plays them (party.js "PC played from the GM login"); null when nobody in the game plays them.
export function windowOf(actor) {
  const g = G();
  if (!actor || actor.type !== "character") return null;
  if (isPlayCopy(actor)) { const u = claimUserOf(actor); return u?.active ? u : null; }   // the tutorial: who claimed it (#101)
  const base = isTutorialCopy(actor) ? g.actors.get(actor.getFlag("world", "tutorialOf")) ?? actor : actor;
  const ps = [...new Set([...playersOf(actor), ...playersOf(base)])].filter((u) => u.active);
  const p = ps.find((u) => u.character?.id === actor.id || u.character?.id === base.id) ?? ps[0];
  if (p) return p;
  if (base.id === gmPC()?.id) return g.users.find((u) => u.isGM && u.name !== "Claude" && u.active) ?? null;
  return null;
}
// a player's character (a sandbox copy and a claimed tutorial character too): its tests are its player's own
export const isPlayers = (actor) => !!actor && actor.type === "character" && !!isPC(actor);
export const playerAway = (actor) => isPlayers(actor) && !windowOf(actor);
const spaceOf = (actor) => (isSandboxActor(actor) ? "sandbox" : "campaign");
const firstOf = (name) => String(name ?? "").split(/\s+/)[0];   // "Miri Starling (Tutorial)" -> "Miri"
const nameOf = (a) => a?.token?.name ?? a?.name ?? "someone";
const actorOf = (e) => { try { return (e.actorUuid ? globalThis.fromUuidSync?.(e.actorUuid) : null) ?? G().actors.get(e.actorId) ?? null; } catch { return G().actors.get(e.actorId) ?? null; } };

// ---------------------------------------------------------------- the owed list (a world setting)
export function registerTestsSettings() {
  G().settings.register(MOD, KEY, { name: "Owed tests", scope: "world", config: false, type: Array, default: [],
    onChange: () => { try { globalThis.Hooks.callAll("malusOwed"); } catch {} } });
  // the session whose start reset Fortune, and who has had theirs (ready.js): {id, at, sandbox, done: [actor ids]}
  G().settings.register(MOD, "fortuneSession", { name: "Fortune session", scope: "world", config: false, type: Object, default: {} });
}
function list() { try { return [...(G().settings.get(MOD, KEY) ?? [])]; } catch { return []; } }
async function save(next) { await G().settings.set(MOD, KEY, next); try { globalThis.Hooks.callAll("malusOwed"); } catch {} }
const q = (o = {}) => ({ id: o.id, actorId: o.actor?.id ?? o.actorId, asker: o.asker, scope: o.scope, space: o.space, test: o.test });
// the entries a question means: {actor?, asker?, scope?, space?, test?, id?}; none: all of them
export const owed = (o = {}) => E.findOwed(list(), q(o));
export const owedFor = (actor) => (actor ? E.findOwed(list(), { actorId: actor.id }) : []);
export const owedLine = (space) => E.owedLine(E.findOwed(list(), space ? { space } : {}));
// drop what a question means (a GM's window): the entries dropped
export async function dropOwed(o = {}) {
  const r = E.dropOwed(list(), q(o));
  if (r.dropped.length) { await save(r.list); say(`dropped ${r.dropped.map((e) => e.id).join(", ")}`); }
  return r.dropped;
}

// ---------------------------------------------------------------- handlers: what a rule does with its test's result
const handlers = new Map();
export function onResult(asker, fn) { if (asker && typeof fn === "function") handlers.set(String(asker), fn); }

// ---------------------------------------------------------------- telling the DM
function emit(m) { try { G().socket.emit(CHANNEL, { tests: m }); } catch (e) { console.warn("Malus tests | socket", e); } }
export async function tell(text, space, now) {
  const mode = modeOfSpace(space);
  T.lines = [...T.lines, { at: Date.now(), mode, now: !!now, text }].slice(-30);
  if (T.quiet) return;   // the PC step: kept here for its checks, nothing to the DM
  try {
    await fetch(BRIDGE + "/round-end", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, mode, now: !!now }) });
  } catch (e) { console.warn("Malus tests | couldn't reach the DM", e); }
}

// ---------------------------------------------------------------- rolling by code (an NPC's)
const engineTests = new WeakSet();   // tests this engine set up: never a roll turn of their own
const unseenTests = new WeakSet();   // rolled hidden here (the DM Helper's roll or notice): no window but the Claude login's
export const isUnseen = (test) => !!test && unseenTests.has(test);   // panel.js, options.js: never a note, a tip or a turn
const expecting = new Map();         // actor uuid -> {id?, until}: its next test rolled here is the engine's
const hiddenNext = new Map();        // actor id or alias -> until: its next chat message goes to the Claude login alone
export function isEngineTest(test) {
  if (!test) return false;
  if (engineTests.has(test)) return true;
  const x = expecting.get(test.actor?.uuid);
  if (!x || Date.now() > x.until) return false;
  // just after an owed roll only that same roll counts (another hook's copy of it), never the PC's next test (an
  // Extended Test rolled 0.6 s after an owed one went untold, #90 Build 2 PC step)
  return !!x.id || x.roll == null || Number(test.result?.roll) === x.roll;
}
const claude = () => G().users.find((u) => u.name === "Claude") ?? null;
const forcedDie = () => (T.forced?.length ? T.forced.shift() : null);
// a rule's own options (tests-engine.js cleanOptions: corruption, mutate) go in the context's top level, where the system
// reads them into the test's options (Corruption #92: the system then works out and writes the points itself)
function context(spec, extra = {}) {
  return { fields: { difficulty: spec.difficulty, modifier: spec.modifier, ...(spec.slBonus ? { slBonus: spec.slBonus } : {}), ...(extra.fields ?? {}) },
    skipTargets: true, malusOwed: true, ...(spec.title || spec.why ? { appendTitle: ` - ${spec.title || spec.why}` } : {}), ...(spec.options ?? {}), ...(extra.rest ?? {}) };
}
async function setup(actor, spec, extra) {
  const ctx = context(spec, extra);
  if (spec.extended) return actor.setupExtendedTest(actor.items.get(spec.extended), ctx);
  if (spec.characteristic) return actor.setupCharacteristic(spec.characteristic, ctx);
  const { name, many } = E.pickSkill(skillsOn(actor), spec.skill);
  return actor.setupSkill(name ?? many?.[0] ?? spec.skill, ctx);   // not on the sheet: the system rolls its characteristic
}
// a sheet's skills as tests-engine.js pickSkill reads them
export const skillsOn = (actor) => [...(actor?.itemTypes?.skill ?? actor?.items?.filter?.((i) => i.type === "skill") ?? [])]
  .map((i) => ({ name: i.name, advances: i.system?.advances?.value ?? null }));
// why code rolls nothing on a name of the DM's: the sheet has several kinds of that Skill (#220), or null
const whichKind = (actor, name) => {
  const { many } = actor && name != null && !E.charKey(name) ? E.pickSkill(skillsOn(actor), name) : {};
  return many ? `${E.kindsText([{ name: nameOf(actor), many }])}: name the one it is` : null;
};
// An NPC's test, rolled at once: the system's own roll, no dialog, public (hidden: to the Claude login alone).
// {state: "rolled", result} or {state: "refused", why}
export async function rollNPC(actor, given, { roll: dice = null } = {}) {
  const spec = E.cleanSpec(given);
  if (spec.error) return { state: "refused", why: spec.error };
  const g = G();
  const hide = !!spec.hidden;
  if (hide && !claude()) return { state: "refused", why: "no hidden Claude login to keep the roll for" };
  const mark = (key) => { if (hide && key) hiddenNext.set(key, Date.now() + ROLL_MS); };
  try {
    if (spec.target != null) {
      const f = dice != null ? { roll: dice } : forcedDie();
      const roll = await new globalThis.Roll(f?.roll != null ? String(Number(f.roll)) : "1d100").evaluate();
      const result = E.d100Result(roll.total, spec.target);
      const alias = nameOf(actor) === "someone" ? String(given?.who ?? "Someone") : nameOf(actor);
      const flavor = `${alias}${spec.why ? `, ${spec.why}` : ""}: ${E.d100Text(result)}`;
      await roll.toMessage({ speaker: actor ? globalThis.ChatMessage.getSpeaker({ actor }) : { alias }, flavor,
        ...(hide ? { whisper: [claude().id], flags: { [MOD]: { hiddenRoll: true } } } : {}) }, { rollMode: hide ? "gmroll" : "publicroll" });
      return { state: "rolled", result };
    }
    if (!actor) return { state: "refused", why: "no sheet to roll on: give target" };
    if (spec.extended && !actor.items.get(spec.extended)) return { state: "refused", why: "no such Extended Test on the sheet" };
    mark(actor.id); mark(actor.token?.id);
    const t = await setup(actor, spec, { fields: { rollMode: hide ? "gmroll" : "publicroll" }, rest: { skipDialog: true } });
    if (!t) return { state: "refused", why: "the system set up no test" };
    engineTests.add(t);
    if (hide) unseenTests.add(t);
    const f = dice != null ? { roll: dice } : forcedDie();
    if (f?.roll != null && t.preData) t.preData.roll = Number(f.roll);
    await t.roll();
    const r = t.result ?? {};
    return { state: "rolled", result: E.resultOf({ ...r, succeeded: t.succeeded, title: t.context?.title }) };
  } catch (e) {
    console.warn("Malus tests | an NPC's roll failed", e);
    return { state: "refused", why: `rolling it failed (${String(e?.message ?? e).slice(0, 120)})` };
  } finally { if (hide && actor) setTimeout(() => { hiddenNext.delete(actor.id); hiddenNext.delete(actor.token?.id); }, 3000); }
}
// a hidden roll's card: whispered to the hidden Claude login alone, so no window at the table shows it
function onPreCreate(doc) {
  try {
    if (!hiddenNext.size) return;
    const sp = doc.speaker ?? {};
    const key = [sp.token, sp.actor].find((k) => k && hiddenNext.has(k));
    if (!key || Date.now() > hiddenNext.get(key)) return;
    const c = claude();
    if (c) doc.updateSource({ whisper: [c.id], blind: false, flags: { [MOD]: { hiddenRoll: true } } });
  } catch (e) { console.warn("Malus tests | hidden roll", e); }
}
// and it stays so: a later update of that card (the system redraws a test's card) may not widen who sees it
function onPreUpdate(doc, change) {
  try {
    if (!doc.flags?.[MOD]?.hiddenRoll || !change || !("whisper" in change || "blind" in change)) return;
    const c = claude();
    if (c) { change.whisper = [c.id]; change.blind = false; }
  } catch (e) { console.warn("Malus tests | hidden roll kept", e); }
}

// Foundry draws a whispered roll for every login as a "private roll" card with its numbers covered (ChatMessage
// #visible is true for any roll); a hidden roll is to leave no card at the table at all, so every other window takes
// the card's element out of its chat log (PC step, 2026-12-14)
function onRenderCard(msg, el) {
  try { voidCard(msg, el); } catch (e) { console.warn("Malus tests | a card from before the reset", e); }
  try {
    if (!msg?.flags?.[MOD]?.hiddenRoll || G().user?.name === "Claude") return;
    const node = el?.[0] ?? el;
    if (node?.style) { node.style.display = "none"; node.classList?.add("malus-hidden-roll"); }
  } catch (e) { console.warn("Malus tests | hidden roll card", e); }
}

// the chat log is drawn before "ready", when this file starts: the cards already there are taken out once
function sweepHidden() {
  try {
    if (G().user?.name === "Claude") return;
    for (const m of G().messages ?? []) {
      if (!m?.flags?.[MOD]?.hiddenRoll) continue;
      for (const node of globalThis.document?.querySelectorAll?.(`[data-message-id="${m.id}"]`) ?? []) onRenderCard(m, node);
    }
  } catch (e) { console.warn("Malus tests | hidden roll sweep", e); }
}

// ---------------------------------------------------------------- giving a test
// {state: "rolled", result} (an NPC: rolled now), {state: "owed", id} (a PC: open in their player's window),
// {state: "away"} (a PC whose player is not in: nothing opened), {state: "refused", why}
export async function giveTest(actor, given) {
  const spec = E.cleanSpec(given);
  if (spec.error) return { state: "refused", why: spec.error };
  const pc = isPlayers(actor);
  if (!actor && spec.target == null) return { state: "refused", why: "no actor" };
  const w = pc ? windowOf(actor) : null;
  const who = E.whoRolls({ pc, window: w });
  if (who === "npc") return rollNPC(actor, spec);
  if (who === "away") return { state: "away" };
  if (spec.target != null) return { state: "refused", why: "a player's character rolls on their sheet, never against a bare number" };
  if (!G().user.isGM) return { state: "refused", why: "a test is given from a GM's window" };
  const item = spec.extended ? actor.items.get(spec.extended) : null;
  if (spec.extended && !item) return { state: "refused", why: "no such Extended Test on the sheet" };
  const r = E.addOwed(list(), E.entryOf({ id: rid(), actor, spec, space: spaceOf(actor), at: Date.now(), extendedName: item?.name }));
  if (r.added) await save(r.list);
  say(`${r.added ? "owed" : "already owed"} ${r.entry.name}: ${E.owedText(r.entry)} (${w.name}'s window)`);
  if (w.id === G().user.id) openOwed(r.entry.id).catch((e) => console.warn("Malus tests | open", e));
  else emit({ kind: "open", to: w.id, entry: r.entry });
  return { state: "owed", id: r.entry.id };
}

// ---------------------------------------------------------------- the player's window: the owed test, opened
const open = new Set();              // entry ids whose window is open here
// Opens an owed test in this window (the gold button, or the engine's ask). Closing it leaves it owed.
export async function openOwed(id, sent = null) {
  const entry = list().find((e) => e.id === id) ?? sent;
  if (!entry) return "not owed";
  const actor = actorOf(entry);
  if (!actor?.isOwner) return "not yours";
  // a window closed with its X never settles the system's set-up, so the mark would stay for good and the gold button
  // would open nothing until F5 (Psychology's PC step, 2026-12-14): the mark counts only while that window is up
  if (open.has(entry.id)) {
    const up = [...(globalThis.foundry?.applications?.instances?.values?.() ?? [])].some((a) => typeof a?.bypass === "function" && a.actor?.id === actor.id);
    if (up) return "open";
    open.delete(entry.id);
  }
  open.add(entry.id);
  try {
    const spec = { ...entry.test, why: entry.why };
    if (spec.extended) expecting.set(actor.uuid, { id: entry.id, until: Date.now() + EXTENDED_MS });
    const t = await setup(actor, spec);
    if (!t) return "closed";         // closed unrolled: still owed, the button stays
    engineTests.add(t);
    expecting.set(actor.uuid, { id: entry.id, until: Date.now() + ROLL_MS });
    const f = forcedDie();           // the PC step's die in this window (empty in play: the player's own dice)
    if (f?.roll != null && t.preData && !t.result?.roll) t.preData.roll = Number(f.roll);
    if (!t.result?.roll) await t.roll?.();
    return "rolled";
  } catch (e) {
    if (e) console.warn("Malus tests | an owed test was closed or failed", e);
    return "closed";
  } finally { open.delete(entry.id); }
}
// the system's test windows open here for an actor
const windowsOf = (actor) => [...(globalThis.foundry?.applications?.instances?.values?.() ?? [])].filter((a) => typeof a?.bypass === "function" && a.rendered && a.actor?.id === actor?.id);
// The tests that wait for this PC in this window (#231): the owed list's, and a rule's own windows that stand open here (a
// Critical Wound's, a round end's: the system names the rule in the title, "Endurance Test - Clean Break"). A window
// somebody opened from a sheet names no rule, and a blow's or a spell's is no test the DM means: [{test, difficulty, title?, id?, app?}].
export function waitingTests(actor) {
  if (!actor) return [];
  const up = windowsOf(actor).filter((a) => !a.weapon && !a.trait && !a.spell && !a.prayer && /\S\s+-\s+\S/.test(a.context?.title ?? ""));
  return [...owedFor(actor).map((e) => ({ id: e.id, test: e.test?.name ?? "", difficulty: e.test?.difficulty })),
    ...up.map((a) => ({ app: a, title: a.context.title, test: a.data?.skill?.name ?? E.CHAR_LABEL[a.data?.characteristic] ?? "", difficulty: a.fields?.difficulty }))];
}
// every window: a test rolled here that the engine opened is reported once, to the table GM's window
function onRollTest(test) {
  try {
    const a = test?.actor;
    const x = a?.uuid ? expecting.get(a.uuid) : null;
    if (!x || Date.now() > x.until || !x.id) return;
    const r = test.result ?? {};
    expecting.set(a.uuid, { until: Date.now() + 3000, roll: r.roll == null ? null : Number(r.roll) });   // the panel's hook may run after this one
    engineTests.add(test);
    const m = { kind: "rolled", id: x.id, result: E.resultOf({ ...r, succeeded: test.succeeded, title: test.context?.title }), by: G().user.id };
    press("testsRolled", m, { what: "your roll", old: { tests: m } });
  } catch (e) { console.warn("Malus tests | roll", e); }
}

// ---------------------------------------------------------------- the table GM's window: a result lands
const landed = new Set();
async function land(m) {
  if (landed.has(m.id)) return;
  landed.add(m.id);
  const entry = list().find((e) => e.id === m.id);
  if (!entry) return;
  await save(list().filter((e) => e.id !== m.id));
  const actor = actorOf(entry);
  if (!actor) { say(`rolled ${entry.name}: ${E.owedText(entry)}, and they are gone: nothing comes of it`); return; }
  const fn = entry.asker ? handlers.get(entry.asker) : null;
  let extra = "", handled = false, quiet = false, left = false;
  if (fn) {
    try {
      const out = await fn({ entry, actor, result: m.result }); handled = true;
      if (typeof out === "string") extra = out;
      else if (out?.quiet) quiet = true;      // the rule's code tells the DM itself (Corruption #92: one line for a group)
      else if (out?.text) { extra = out.text; left = !!out.left; }   // left: part of it is the DM's to apply (#93)
    } catch (e) { console.error("Malus tests | a rule's handler failed", e); extra = `The rule's code failed on it (${String(e?.message ?? e).slice(0, 100)}): apply it yourself.`; }
  }
  say(`rolled ${entry.name}: ${E.owedText(entry)} ${m.result.roll}/${m.result.target}`);
  try { globalThis.Hooks.callAll("malusOwedRolled", { entry, actor, result: m.result }); } catch {}
  if (!quiet) await tell(E.resultLine({ entry, result: m.result, extra, handled, left }), entry.space, entry.turn !== false);
}
function onSocket(msg) {
  try {
    if (msg?.testsAsk) onAsk(msg.testsAsk).catch((e) => console.warn("Malus tests | ask", e));
    if (msg?.testsReply?.to === G().user.id) asked.get(msg.testsReply.id)?.(msg.testsReply);
    const m = msg?.tests;
    if (!m) return;
    if (m.kind === "open") { if (m.to === G().user.id) openOwed(m.entry?.id, m.entry).catch((e) => console.warn("Malus tests | open", e)); return; }
    if (m.kind === "rolled") { if (isTable()) land(m).catch((e) => console.warn("Malus tests | land", e)); }   // from a window before #135 (press)
    if (m.kind === "opposed") { if (isTable()) takeOpposed(m).catch((e) => console.warn("Malus tests | opposed", e)); }
    if (m.kind === "opposedTaken" && m.to === G().user.id) opposedAcks.get(m.id)?.();
  } catch (e) { console.warn("Malus tests | socket", e); }
}
// An actor is gone, or made new under its old id (a sandbox copy at a reset): what waited on the old one is void (#232: a
// Bleeding test of the last practice fight killed the new copy in the next). Every window shuts its test windows, with no
// answer, so the script that waits on one gives nothing; the table takes its owed tests off the list.
async function shutUnanswered(app, why) {
  if (app.options) app.options.resolveClose = false;
  app.__malusClosing = true;
  await app.close({ animate: false });
  say(`closed ${app.actor?.name}'s window, ${why}: ${app.context?.title ?? "a test"}`);
}
async function onActorGone(a) {
  try {
    const gone = isTable() ? dropOwed({ actor: a }) : null;
    for (const app of windowsOf(a)) await shutUnanswered(app, "they were made new");
    await gone;
  } catch (e) { console.warn("Malus tests | an actor made new", e); }
}
// a sandbox reset (sandbox.js): everything still owed in that space goes -> the line of its report, or ""
export async function dropSpace(space) {
  const gone = list().filter((e) => e.space === space);
  if (gone.length) await save(list().filter((e) => e.space !== space));
  return gone.length ? `Tests still owed from before it dropped: ${gone.map((e) => `${firstOf(e.name)}'s ${E.owedText(e)}`).join("; ")}.` : "";
}
// A Critical Wound taken off again while its own test still stands open here ("Endurance Test - Clean Break"): shut, nothing comes of it
async function onWoundGone(it) {
  if (it?.type !== "critical") return;
  for (const app of windowsOf(it.parent)) if (E.ruleTitle(app.context?.title)?.tail === it.name) await shutUnanswered(app, "its wound is off the sheet");
}
// A sandbox card from before its characters were made new (sandbox.js makeCopy and makePlay mark when): its buttons would act on
// the new ones. A character's own card goes by their own mark; any other by the oldest of those in play (a tutorial's, while one runs)
const madeAt = (id) => {
  const mark = (a) => Number(a.getFlag("world", "madeAt")) || 0, own = id ? G().actors?.get?.(id) : null;
  if (own?.getFlag?.("world", "tutorialCopy")) return mark(own);
  const copies = [...(G().actors ?? [])].filter((a) => a.getFlag?.("world", "tutorialCopy")), plays = copies.filter((a) => a.getFlag("world", "tutorialPlay"));
  return copies.length ? Math.min(...(plays.length ? plays : copies).map(mark)) : 0;
};
function voidCard(msg, el) {
  const node = el?.[0] ?? el, sp = msg?.speaker ?? {};
  if (!node?.querySelectorAll || !(Number(msg?.timestamp) < madeAt(sp.actor))) return;
  if (sceneSpace(G().scenes?.get?.(sp.scene)) !== "sandbox" && !isSandboxActor(G().actors?.get?.(sp.actor))) return;
  for (const b of node.querySelectorAll("button, a.chat-button, a[data-action]")) {
    b.disabled = true; b.title = "From before the sandbox was reset.";
    if (b.style) { b.style.pointerEvents = "none"; b.style.opacity = "0.5"; }
  }
}
function voidCards() {
  for (const el of globalThis.document?.querySelectorAll?.(".chat-message[data-message-id]") ?? []) { try { voidCard(G().messages?.get?.(el.dataset.messageId), el); } catch {} }
}
// a fight's end drops what that fight alone asked for, and says which
async function onCombatEnd(c) {
  try {
    if (!isTable()) return;
    const dropped = await dropOwed({ scope: `combat:${c.id}` });
    const line = E.dropLine(dropped, "the fight is over");
    if (line) await tell(line, dropped[0].space, false);
  } catch (e) { console.warn("Malus tests | a fight's end", e); }
}

// ---------------------------------------------------------------- "> Do: owed drop <PC>[, <test>]" (do.js, the table GM's window)
export async function line({ op, actor, test }) {
  if (op !== "drop") return `failed: "${op}" is not an owed op (drop)`;
  if (!actor) return "failed: the line names no PC";
  const dropped = await dropOwed({ actor, test: test || undefined });
  return E.dropAnswer(actor.name, dropped);
}

// ---------------------------------------------------------------- the DM Helper's "roll" action
// roll {who, test | target, difficulty?, mod?, why?, hidden?}: an NPC's roll that is not an attack. who: a token on
// the players' scene first, then a world actor of that space by name. Answers one line. why "mending <vehicle>": it mends it.
const pick = (things, name) => {
  const n = lc(name).replace(/^the\s+/, "");
  const all = [...(things ?? [])];
  const exact = all.filter((t) => lc(t.name).replace(/^the\s+/, "") === n);
  const hits = exact.length ? exact : all.filter((t) => lc(t.name).replace(/^the\s+/, "").startsWith(n));
  return hits.length === 1 ? { hit: hits[0] } : { many: hits.map((t) => t.name) };
};
export async function dmRoll(a = {}, { scene = null, space = null } = {}) {
  const who = String(a.who ?? "").trim();
  if (!who) return "refused: roll needs who (a token on the map, or an actor's name)";
  const sp = space ?? (scene ? sceneSpace(scene) : "campaign");
  if (a.test != null && a.target != null) return "refused: give test (a skill or characteristic on the sheet) or target (a bare number), not both";
  if (a.test == null && a.target == null) return 'refused: roll needs test ("Cool") or, for someone with no sheet, target (35)';
  if (a.test != null && E.isAttack(a.test)) return "refused: an attack is an `> Attack:` line, never this roll";
  let actor = null, name = who;
  const tok = pick([...(scene?.tokens ?? [])], who);
  if (tok.hit) { actor = tok.hit.actor; name = tok.hit.name; }
  else if (tok.many?.length > 1) return `refused: ${tok.many.length} tokens answer to "${who}" (${tok.many.slice(0, 8).join(", ")}): name one`;
  else {
    const act = pick([...G().actors].filter((x) => (sp === "sandbox") === !!isSandboxActor(x)), who);
    if (act.hit) { actor = act.hit; name = act.hit.name; }
    else if (act.many?.length > 1) return `refused: ${act.many.length} actors answer to "${who}" (${act.many.slice(0, 8).join(", ")}): name one`;
  }
  if (actor && isPlayers(actor)) return `refused: ${name} is a player's character: a PC's test is the player's own (a \`> Test for ${name.split(/\s+/)[0]}:\` line)`;
  if (actor?.type === "character" && !isPlayers(actor) && inGame(actor)) return `refused: ${name} is played by someone in the game`;
  if (!actor && a.target == null) return `refused: no token or actor "${who}" in the ${sp}: for someone with no sheet give target (their chance, 1 to 100) in place of test`;
  if (actor && a.test != null && [...(actor.itemTypes?.weapon ?? [])].some((w) => lc(w.name) === lc(a.test))) return "refused: an attack is an `> Attack:` line, never this roll";
  const spec = E.cleanSpec({ ...(a.target != null ? { target: a.target } : { skill: a.test }), difficulty: a.difficulty, modifier: a.mod ?? a.modifier, why: a.why, hidden: a.hidden });
  if (spec.error) return `refused: ${spec.error}`;
  const which = whichKind(actor, a.test);
  if (which) return `refused: ${which}`;
  const r = await rollNPC(a.target != null && !actor ? null : actor, { ...spec, who: name });
  if (r.state !== "rolled") return `failed: ${r.why}`;
  const test = a.target != null ? "d100" : E.testName(spec);
  const said = E.npcAnswer({ name, test, result: r.result, hidden: spec.hidden }), V = globalThis.MalusVehicle, work = V?.engine?.workOn?.(spec.why) ?? null;
  if (!work || !V.mend) return said;
  // #131: a smith or a cartwright mending a vehicle (why: "mending <vehicle>"; a river boat also "patching <boat>", "pulling
  // <boat> off"): the vehicle's sheet gets what the Test gave
  const done = await V.mend({ who: name, id: actor?.id ?? name, op: work.op, vehicle: work.what, skill: test, ok: !!r.result.ok, sl: r.result.sl, space: sp });
  return done ? `${said}. ${done}` : said;   // (""): the reason only sounded like work on a vehicle
}


// ================================================================ Build 2 (2026-12-15, issue #90)
// ---------------------------------------------------------------- telling the DM a roll
// One roll turn, as the panel's own (POST /say kind "roll"): the roll desk, the gate and the buttons read it so. src
// "opposed" or "extended": always the DM's own turn (the desk's is "test" only). user_id: the roller's login.
async function sendRoll(text, fields, userId, space) {
  const mode = modeOfSpace(space);
  T.rolls = [...T.rolls, { at: Date.now(), mode, src: fields?.src ?? null, text }].slice(-30);
  if (T.quiet) return;
  try {
    await fetch(BRIDGE + "/say", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...(fields ?? {}), text, kind: "roll", ...(userId ? { user_id: userId } : {}), mode }) });
  } catch (e) { console.warn("Malus tests | couldn't reach the DM", e); }
}

// the Skill or Characteristic tested, its value (the Opposed Test's tie-break, Core p. 153); null: not on the sheet
export function testedValue(actor, name) {
  try {
    const k = E.charKey(name);
    if (k) return Number(actor?.system?.characteristics?.[k]?.value) || null;
    const skills = [...(actor?.itemTypes?.skill ?? actor?.items?.filter?.((i) => i.type === "skill") ?? [])];
    const on = E.pickSkill(skillsOn(actor), name).name;
    const it = on ? skills.find((i) => i.name === on) : null;
    return Number(it?.system?.total?.value ?? it?.system?.value) || null;
  } catch { return null; }
}
const sizeOf = (actor) => actor?.system?.details?.size?.value ?? null;
// the scene a PC's token stands on (the active one first), else the active scene
function sceneOf(actor) {
  const g = G(), all = [...(g.scenes ?? [])];
  const has = (s) => [...(s?.tokens ?? [])].some((t) => (t.actorId ?? t.actor?.id) === actor?.id);
  return (has(g.scenes?.active) ? g.scenes.active : all.find(has)) ?? g.scenes?.active ?? null;
}
// someone the DM named, as dmRoll finds them: a token on that scene first, then a world actor of the same space
function someone(who, { scene, space }) {
  const tok = pick([...(scene?.tokens ?? [])], who);
  if (tok.hit) return { actor: tok.hit.actor, name: tok.hit.name };
  if (tok.many?.length > 1) return { error: `${tok.many.length} tokens answer to "${who}" (${tok.many.slice(0, 6).join(", ")})` };
  const act = pick([...G().actors].filter((x) => (space === "sandbox") === !!isSandboxActor(x)), who);
  if (act.hit) return { actor: act.hit, name: act.hit.name };
  if (act.many?.length > 1) return { error: `${act.many.length} actors answer to "${who}" (${act.many.slice(0, 6).join(", ")})` };
  return { error: `no token or actor "${who}" in the ${space}` };
}

// ---------------------------------------------------------------- the Opposed Test outside a fight (Core p. 153)
// The player's window (panel.js): a roll of a line that says "against ...". It goes to the table GM's window, which
// answers it was taken; no answer in 8 s (that window runs an older module): "none", and the panel sends the plain roll.
const opposedAcks = new Map();
export async function opposed(test, offer, { text, fields = {}, reroll = false } = {}) {
  const a = test?.actor;
  if (!a || !offer?.against) return "none";
  const skill = String(fields.skill || test.context?.title || "").replace(/\s+-\s+.*$/, "").replace(/\s+test$/i, "").trim();
  const r = E.resultOf({ ...(test.result ?? {}), succeeded: test.succeeded, title: test.context?.title });
  const m = { kind: "opposed", id: rid(), by: G().user.id, actorId: a.id, actorUuid: a.uuid, name: a.name, test: skill, text, fields,
    result: { ...r, critical: !!fields.critical }, value: testedValue(a, skill), size: sizeOf(a), reroll: !!reroll, space: spaceOf(a),
    offer: { line: String(offer.line ?? ""), at: offer.at ?? null, against: offer.against, them: offer.them ?? null, hidden: !!offer.hidden,
      difficulty: offer.difficulty ?? "challenging" } };
  if (isTable()) { await takeOpposed(m); return "taken"; }
  return new Promise((resolve) => {
    const t = setTimeout(() => { opposedAcks.delete(m.id); resolve("none"); }, 8000);
    opposedAcks.set(m.id, () => { clearTimeout(t); opposedAcks.delete(m.id); resolve("taken"); });
    emit(m);
  });
}
const SIDES_MS = 30 * 60000;
const otherSides = new Map();        // a line's key -> {at, b, hidden, byCode, size}: its other side, rolled once
const keyOf = (offer) => `${offer?.at ?? ""}|${String(offer?.line ?? "").replace(/\s+/g, " ").trim()}`;
function sideKept(key) {
  const x = otherSides.get(key);
  if (x && Date.now() - x.at <= SIDES_MS) return x;
  otherSides.delete(key);
  return null;
}
const aSide = (m) => ({ name: m.name, test: m.test, sl: m.result.sl, ok: m.result.ok, roll: m.result.roll, target: m.result.target,
  value: m.value, critical: m.result.critical, size: m.size });
const strength = (name) => E.charKey(name) === "s";
// the Skill or Characteristic a roll was tested on, from its target (a skill the NPC lacks: the system rolled its
// characteristic): the target less the difficulty and the modifier the line set, as far as the book's limit let them
// through (limits.js) (Core p. 153's tie-break)
function baseOf(target, { difficulty, modifier } = {}) {
  const d = Number(G()?.wfrp4e?.config?.difficultyModifiers?.[difficulty]) || 0;
  const v = Number(target) - d - (Number(modifier) || 0) - holdModifiers({ modifier, difficulty: d }).add;
  return Number.isFinite(v) ? v : target;
}
async function takeOpposed(m) {
  try { if (m.by && m.by !== G().user.id) G().socket.emit(CHANNEL, { tests: { kind: "opposedTaken", id: m.id, to: m.by } }); } catch {}
  const fields = { ...(m.fields ?? {}), src: "opposed" };
  const fail = (why) => sendRoll(`${m.text}\n[Opposed Test: code could not roll the other side (${why}). Roll it with the DM Helper's roll and compare by Core p. 153: the higher SL wins, even when both failed. Nobody typed this.]`, fields, m.by, m.space);
  try {
    const key = keyOf(m.offer), ag = m.offer.against ?? {}, a = aSide(m);
    const me = G().actors.get(m.actorId) ?? null;
    let kept = sideKept(key);
    if (!kept) {
      let b = null, actor = null, name = "the other side";
      const them = { difficulty: m.offer.them?.difficulty ?? m.offer.difficulty ?? "challenging", modifier: m.offer.them?.modifier ?? 0 };
      if (ag.target != null) {
        const r = await rollNPC(null, { target: ag.target, hidden: m.offer.hidden, why: `against ${E.testName({ skill: m.test })}`, who: name });
        if (r.state !== "rolled") return fail(r.why);
        b = { name, test: "d100", bare: true, ...r.result, value: ag.target };
      } else {
        const who = someone(ag.who, { scene: sceneOf(me), space: m.space });
        if (who.error) return fail(who.error);
        if (isPlayers(who.actor)) return pcAgainstPc(m, a, who);
        actor = who.actor; name = who.name;
        const which = whichKind(actor, ag.test);
        if (which) return fail(which);
        const r = await rollNPC(actor, { skill: ag.test, ...them, hidden: m.offer.hidden, why: `against ${firstOf(m.name)}'s ${m.test}` });
        if (r.state !== "rolled") return fail(r.why);
        b = { name, test: E.testName(E.cleanSpec({ skill: ag.test })), ...r.result, value: testedValue(actor, ag.test) ?? baseOf(r.result.target, them) };
      }
      const size = actor && strength(m.test) && strength(ag.test) ? { a: m.size, b: sizeOf(actor) } : null;
      kept = { at: Date.now(), b, hidden: !!m.offer.hidden, byCode: true, size };
      otherSides.set(key, kept);
    }
    const out = E.opposedOutcome(a, kept.b, kept.size ? { size: kept.size } : {});
    const again = m.reroll ? ` (A Fortune reroll of ${firstOf(m.name)}'s side: the other side's roll stands.)` : "";
    say(`opposed ${m.name}: ${m.test} ${a.sl} against ${kept.b.name} ${kept.b.sl}`);
    return sendRoll(`${m.text}\n${E.opposedText({ a, b: kept.b, out, byCode: kept.byCode, hidden: kept.hidden, size: kept.size })}${again}`, fields, m.by, m.space);
  } catch (e) {
    console.warn("Malus tests | opposed", e);
    return fail(`it failed: ${String(e?.message ?? e).slice(0, 100)}`);
  }
}
// The other side is a PC (pc-vs-pc.md): never rolled by code. Their test is owed in their player's window (one roll a
// line: a second named PC joins the standing entry), and the rule's handler gives the outcome when they roll it.
async function pcAgainstPc(m, a, who) {
  const key = keyOf(m.offer), ag = m.offer.against ?? {}, fields = { ...(m.fields ?? {}), src: "opposed" };
  const B = firstOf(who.name), A = firstOf(m.name);
  const done = sideKept(`${key}|pc`);
  if (done) {
    const size = strength(a.test) && strength(done.b.test) ? { a: a.size, b: done.b.size } : null;
    const out = E.opposedOutcome(a, done.b, size ? { size } : {});
    return sendRoll(`${m.text}\n${E.opposedText({ a, b: done.b, out, size })}`, fields, m.by, m.space);
  }
  const standing = owed({ actor: who.actor, asker: "opposed" }).find((e) => e.data?.key === key);
  if (standing) {
    const sides = [...(standing.data.sides ?? []).filter((s) => s.name !== m.name), a];
    await save(list().map((e) => (e.id === standing.id ? { ...e, why: `Opposed Test: against ${sides.map((s) => `${firstOf(s.name)}'s`).join(" and ")} ${m.test}`, data: { ...e.data, sides } } : e)));
  } else {
    const which = whichKind(who.actor, ag.test);
    const r = which ? { why: which } : await giveTest(who.actor, { skill: ag.test, difficulty: m.offer.them?.difficulty ?? m.offer.difficulty ?? "challenging",
      modifier: m.offer.them?.modifier ?? 0, why: `Opposed Test: against ${A}'s ${m.test}`, asker: "opposed", data: { key, sides: [a] } });
    if (r.state === "away") return sendRoll(`${m.text}\n[Opposed Test, Core p. 153: the other side is ${B}'s ${ag.test}, and ${B}'s player is away: nobody rolls it. Rule it when they are back, or call it another way. Nobody typed this.]`, fields, m.by, m.space);
    if (r.state !== "owed") return sendRoll(`${m.text}\n[Opposed Test: ${B}'s side could not be given (${r.why ?? r.state}): call it as their own > Test line and compare by Core p. 153. Nobody typed this.]`, fields, m.by, m.space);
  }
  return sendRoll(`${m.text}\n[Opposed Test, Core p. 153: the other side is ${B}'s ${ag.test}, a player's to roll: it is owed in their window (a gold button), and the outcome comes when they roll it. Tell no outcome yet. Nobody typed this.]`, fields, m.by, m.space);
}
// the owed side of a PC against a PC was rolled: the outcome for each side that waited on it
async function onOpposedRolled({ entry, actor, result }) {
  const b = { name: entry.name, test: entry.test?.name, sl: result.sl, ok: result.ok, roll: result.roll, target: result.target,
    value: testedValue(actor, entry.test?.name) ?? result.target, size: sizeOf(actor) };
  const sides = [...(entry.data?.sides ?? [])];
  const lines = sides.map((a) => {
    const size = strength(a.test) && strength(b.test) ? { a: a.size, b: b.size } : null;
    return E.opposedText({ a, b, out: E.opposedOutcome(a, b, size ? { size } : {}), size });
  });
  if (entry.data?.key) otherSides.set(`${entry.data.key}|pc`, { at: Date.now(), b });
  return lines.join(" ") || "Nobody's side waited on it: tell what it shows.";
}

// ---------------------------------------------------------------- the Extended Test (Core p. 154)
const XFLAG = "extended";
const known = new Map();             // an Extended Test item's id -> {id, flag, target}: read again once it is off the sheet
export function extendedOn(actor) {
  const out = [...(actor?.items ?? [])].filter((i) => i.type === "extendedTest" && i.flags?.[MOD]?.[XFLAG]);
  for (const i of out) known.set(i.id, { id: i.id, flag: i.flags[MOD][XFLAG], target: Number(i.system?.SL?.target) || 1 });
  return out;
}
export const extendedFind = (actor, name) => extendedOn(actor).find((i) => E.sameExtended(i.flags[MOD][XFLAG].name, name) || E.sameExtended(i.name, name)) ?? null;
// what the player's button says: "Pick Lock: the strongroom lock, 2 of 5"
export function extendedLabel(item) {
  const f = item.flags[MOD][XFLAG], name = E.sameExtended(f.name, f.test) ? "" : `: ${f.name}`;
  return `${f.test}${name}, ${Number(item.system?.SL?.current) || 0} of ${Number(item.system?.SL?.target) || 1}`;
}
// The table GM's window, as the DM's reply comes in (panel.js trackPending): a line "extended N, <name>" puts the system's
// item on each PC it names at once, so the test waits on the sheet (a gold button there) whatever the next reply says.
// Once a line: its key is kept in this browser, and a line older than 10 minutes (a reload replaying the history) makes
// nothing. A PC who already has one of that name carries it on. put: [{actor, x}], each PC the line names with its
// extendedItem spec. -> the names it was put on
const MADE_KEY = "malus-narrator.extendedMade";
const madeHere = new Set();
function madeBefore(key) {
  if (madeHere.has(key)) return true;
  madeHere.add(key);
  try {
    const all = JSON.parse(globalThis.localStorage?.getItem(MADE_KEY) ?? "[]");
    if (all.includes(key)) return true;
    globalThis.localStorage?.setItem(MADE_KEY, JSON.stringify([...all, key].slice(-100)));
  } catch {}
  return false;
}
export async function extendedFromLine({ at = null, line = "", put: each = [] } = {}) {
  if (!isTable() || !each.length) return [];
  const sec = Number(at) > 1e12 ? Number(at) / 1000 : Number(at);
  if (Number.isFinite(sec) && sec > 0 && Date.now() / 1000 - sec > 600) return [];
  if (madeBefore(`${at}|${String(line).replace(/\s+/g, " ").trim()}`)) return [];
  const put = [];
  for (const { actor, x } of each) {
    if (!actor || !x?.test || !x?.target || extendedFind(actor, x.name || x.test)) continue;
    try { const [item] = await actor.createEmbeddedDocuments("Item", [E.extendedItem(x)]); if (item) put.push(actor.name); }
    catch (e) { console.warn("Malus tests | extended", e); }
    extendedOn(actor);
  }
  if (put.length) say(`extended ${each[0].x.name || each[0].x.test}: on ${put.join(", ")}`);
  return put;
}
// The player's window (the button): the named Extended Test on this sheet, made from the line when it is not there yet
// (a second line of the same name carries it on), then rolled by the system with no dialog at the line's settings.
// x: {name, test, target, difficulty, modifier, slBonus}. roll: the PC step's forced die. -> "rolled" | a refusal
export async function extendedRoll(actor, x = {}, { roll = null } = {}) {
  if (!actor?.isOwner) return "not yours";
  let item = extendedFind(actor, x.name || x.test);
  if (!item) {
    if (!x.test || !x.target) return "no such Extended Test on the sheet";
    try { [item] = await actor.createEmbeddedDocuments("Item", [E.extendedItem(x)]); } catch (e) { console.warn("Malus tests | extended", e); }
    if (!item) return "the system made no Extended Test";
    extendedOn(actor);
  }
  const f = item.flags[MOD][XFLAG];
  // the system's setupExtendedTest replaces context.fields (difficulty from the item): the line's modifier and SL bonus ride
  // in malusFields, which panel.js patchSetup puts back into the fields (#90 Build 2 PC step, system 10.1.2)
  const more = { modifier: Number(f.modifier) || 0, ...(f.slBonus ? { slBonus: f.slBonus } : {}) };
  const ctx = { skipDialog: true, skipTargets: true, malusOwed: true, fields: { ...more }, malusFields: more };
  const die = roll ?? forcedDie()?.roll ?? null;
  if (die != null) ctx.malusForce = Number(die);   // panel.js puts it on the test before the system rolls it
  try { await actor.setupExtendedTest(item, ctx); return "rolled"; }
  catch (e) { if (e) console.warn("Malus tests | extended roll", e); return "closed"; }
}
const itemRef = (test) => {
  // WFRP4e 10.1.2's SkillTest (class TestWFRP) keeps its setup context as preData.options, read as test.options (its
  // handleExtendedTest reads this.options.extended); context.extended is the other class's (#90 Build 2 PC step run 2)
  const ref = test?.options?.extended ?? test?.preData?.options?.extended ?? test?.data?.preData?.options?.extended
    ?? test?.context?.extended ?? test?.preData?.extended ?? null;
  return ref ? String(ref).split(".").pop() : null;
};
// is this roll one of the DM's Extended Tests (our flag)? (panel.js, at once, before it waits for the total)
export const isExtended = (test) => { const id = itemRef(test); return !!id && (known.has(id) || !!test?.actor?.items?.get?.(id)?.flags?.[MOD]?.[XFLAG]); };
// the total after a roll: the system's own update of the item is waited for (at most ms), then the sheet is read; an
// item gone is a test done (the system takes it off at its target)
export async function extendedResult(test, { ms = 1500 } = {}) {
  const a = test?.actor, id = itemRef(test);
  if (!a || !id) return null;
  const now = a.items?.get?.(id);
  const k = now?.flags?.[MOD]?.[XFLAG] ? { id, flag: now.flags[MOD][XFLAG], target: Number(now.system?.SL?.target) || 1 } : known.get(id);
  if (!k) return null;
  await new Promise((resolve) => {
    const H = globalThis.Hooks, ids = [];
    const fin = () => { for (const [h, n] of ids) H?.off?.(h, n); clearTimeout(t); resolve(); };
    const t = setTimeout(fin, ms);
    for (const h of ["updateItem", "deleteItem"]) { const fn = (it) => { if (it?.id === id) fin(); }; H?.on?.(h, fn); ids.push([h, fn]); }
  });
  const sl = E.resultOf(test.result ?? {}).sl, item = a.items?.get?.(id);
  if (!item) { known.delete(id); return { name: k.flag.name, test: k.flag.test, sl, total: k.target, target: k.target, done: true }; }
  return { name: k.flag.name, test: k.flag.test, sl, total: Number(item.system?.SL?.current) || 0, target: Number(item.system?.SL?.target) || k.target, done: false };
}
// "> Do: extended drop <PC>[, <name>]" (do.js, the table GM's window): the DM ends one; no name: the only one there is
export async function extendedLine({ op, actor, name }) {
  if (op !== "drop") return `failed: "${op}" is not an extended op (drop)`;
  if (!actor) return "failed: the line names no PC";
  const all = extendedOn(actor), who = firstOf(actor.name);
  const hit = name ? all.filter((i) => E.sameExtended(i.flags[MOD][XFLAG].name, name) || E.sameExtended(i.name, name)) : all;
  if (!hit.length) return `ok: ${who} has no such Extended Test${all.length ? ` (on the sheet: ${all.map((i) => i.flags[MOD][XFLAG].name).join(", ")})` : ""}`;
  if (!name && hit.length > 1) return `failed: ${who} has ${hit.length} (${hit.map((i) => i.flags[MOD][XFLAG].name).join(", ")}): name one`;
  await actor.deleteEmbeddedDocuments("Item", hit.map((i) => i.id));
  return `ok: dropped ${who}'s ${hit.map((i) => `${i.flags[MOD][XFLAG].name} (${Number(i.system?.SL?.current) || 0} of ${Number(i.system?.SL?.target) || 1})`).join(", ")}`;
}

// ---------------------------------------------------------------- the unseen roll (decision 6; Core pp. 140, 145)
// unseen-rolls.json beside the DM Helper (deployed to the world's dm-helper folder); this list stands in when it is not
const ALLOW_DEFAULT = { tests: ["Perception", "Intuition"], talents: [{ name: "Sixth Sense", test: "Intuition" }, { name: "Nose for Trouble", test: "Intuition" }] };
let allowRead = null;
async function allowList() {
  if (allowRead) return allowRead;
  try {
    const r = await fetch(`worlds/${G().world?.id}/dm-helper/unseen-rolls.json?t=${Date.now()}`, { cache: "no-store" });
    const j = r.ok ? await r.json() : null;
    if (Array.isArray(j?.tests)) allowRead = j;
  } catch {}
  return allowRead ?? ALLOW_DEFAULT;
}
// notice {who, test, difficulty?, mod?, why?, cost: false}: who is a PC, several, or "everyone" (each PC in the game with
// a token on the players' scene). Each is rolled with their own sheet, whispered to the Claude login alone.
export async function notice(a = {}, { scene = null, space = null } = {}) {
  const sp = space ?? (scene ? sceneSpace(scene) : "campaign");
  const no = E.noticeRefusal({ cost: a.cost });
  if (no) return `refused: ${no}`;
  const t = E.unseenTest(a.test, await allowList());
  if (t.error) return `refused: ${t.error}`;
  if (!claude()) return "refused: no hidden Claude login to keep the roll for";
  const w = E.whoList(a.who);
  if (!w.everyone && !w.names.length) return 'refused: notice needs who (a PC, several, or "everyone")';
  const pcs = [...G().actors].filter((x) => isPlayers(x) && (sp === "sandbox") === !!isSandboxActor(x));
  const onScene = (x) => !scene || [...(scene.tokens ?? [])].some((k) => (k.actorId ?? k.actor?.id) === x.id);
  const first = (n) => lc(n).replace(/\s*\(tutorial\)$/, "").split(/\s+/)[0];
  const rows = [], who = w.everyone ? pcs.filter((x) => windowOf(x) && onScene(x)).map((x) => ({ name: x.name, actor: x }))
    : w.names.map((n) => {
      const hits = pcs.filter((x) => lc(x.name) === lc(n) || first(x.name) === first(n));
      return hits.length === 1 ? { name: hits[0].name, actor: hits[0] } : { name: n, why: hits.length ? "more than one PC by that name" : "no PC by that name" };
    });
  if (!who.length) return "refused: no PC of the players' scene is in the game";
  for (const x of who) {
    if (!x.actor) { rows.push(x); continue; }
    if (!windowOf(x.actor)) { rows.push({ name: x.name, state: "away" }); continue; }
    if (t.talent && ![...(x.actor.itemTypes?.talent ?? x.actor.items?.filter?.((i) => i.type === "talent") ?? [])].some((i) => lc(i.name) === lc(t.talent))) {
      rows.push({ name: x.name, why: `no ${t.talent}` }); continue;
    }
    const r = await rollNPC(x.actor, { skill: t.test, difficulty: a.difficulty, modifier: a.mod ?? a.modifier, why: a.why ? `unseen: ${a.why}` : "unseen", hidden: true });
    rows.push(r.state === "rolled" ? { name: x.name, result: r.result } : { name: x.name, why: r.why });
  }
  say(`notice ${t.test}: ${rows.map((r) => `${r.name} ${r.result ? r.result.roll : r.state ?? r.why}`).join(", ")}`);
  return E.noticeAnswer({ test: t.talent ? `${t.test} (${t.talent})` : t.test, why: a.why, rows });
}

// ---------------------------------------------------------------- NPC rule windows (#68's "code presses NPC cards")
// A test window a rule's script opens (a poison, a spell, a Condition: the system's appendTitle names the effect) for
// an actor no player owns, in the table GM's window or the hidden Claude login's, is rolled as it stands, in the open.
// One opened by a person from a sheet names no effect, and is left alone; round-end.js and fight.js take theirs first.
function effectNames(a) {
  const fx = [];
  try { for (const e of a?.allApplicableEffects?.() ?? a?.effects ?? []) fx.push({ name: e.name }); } catch {}
  for (const i of a?.items ?? []) for (const e of i.effects ?? []) fx.push({ name: e.name });
  return fx;
}
const playerOwned = (a) => !isLent(a) && [...(G().users ?? [])].some((u) => !u.isGM && (a?.testUserPermission?.(u, "OWNER") ?? false));
function submitOpen(app) {
  try { if (app.fields) app.fields.rollMode = "publicroll"; if (app.userEntry) app.userEntry.rollMode = "publicroll"; } catch {}
  try {
    const f = app.form ?? app.element;
    if (typeof f?.requestSubmit === "function") f.requestSubmit();
    else app.constructor?.submit?.call(app, null);
  } catch (e) { console.warn("Malus tests | a rule's window", e); }
}
// The map's effects: a poisoned blade's effect is on the attacker's weapon, so the target's own effects do not name it.
function mapEffectNames() {
  const out = [];
  const seen = new Set();
  try {
    const g = G();
    const actors = [...(globalThis.canvas?.scene?.tokens ?? []).map((t) => t.actor), ...[...(g.combat?.combatants ?? [])].map((c) => c.actor)];
    for (const a of actors) {
      if (!a || seen.has(a.uuid ?? a.id)) continue;
      seen.add(a.uuid ?? a.id);
      for (const e of effectNames(a)) out.push(e.name);
    }
  } catch {}
  return out;
}
// round-end.js hands its closer over at start (it imports this file): the window answered empty, so its script ends
let closeUnrolled = null;
export function setRuleCloser(fn) { closeUnrolled = typeof fn === "function" ? fn : null; }
// A PC's rule window (a poison's resist, #94) that opened in a GM's window which does not play them: never rolled
// there. It is closed unrolled (the script then does nothing) and the test is owed in their player's window.
async function owePCRule(app, a, title, effect) {
  const spec = E.ruleSpec(title, { skill: app.skill?.name ?? app.data?.skill?.name, characteristic: app.characteristic ?? app.data?.characteristic,
    difficulty: app.fields?.difficulty }, effect);
  if (!spec || !closeUnrolled) return;
  await closeUnrolled(app);
  if (app.rendered) { try { await app.close({ animate: false }); } catch (e) { console.warn("Malus tests | a PC's rule window would not close", e); } }
  const r = await giveTest(a, spec);
  say(`a PC's rule window closed unrolled: ${a.name}, ${title} (${r.state}${r.why ? `: ${r.why}` : ""})`);
  if (r.state === "away") await tell(E.ruleAwayLine(a.name, spec), spaceOf(a), false);
  else if (r.state === "refused") await tell(`[A rule's test, from the DM Helper: ${firstOf(a.name)}'s ${title} could not be given (${r.why}): call it as their own > Test line. Nobody typed this.]`, spaceOf(a), false);
}
async function onRuleRolled({ entry, result }) {
  await tell(E.ruleResultLine({ entry, result }), entry.space, entry.turn !== false);
  return { quiet: true };
}
export function onRuleWindow(app) {
  try {
    if (typeof app?.bypass !== "function" || !app.actor) return false;
    const g = G();
    if (!g.user?.isGM || !(isTable() || g.user.name === "Claude")) return false;
    const a = app.actor;
    const title = String(app.title ?? app.options?.window?.title ?? "");
    const pc = isPlayers(a) || playerOwned(a);
    if (pc) {
      if (windowOf(a)?.id === g.user.id) return false;      // this window plays them: theirs to roll here
      const x = expecting.get(a.uuid);
      if (x && Date.now() <= x.until) return false;         // a test this engine opened
      const effect = E.ruleEffect(title, [...effectNames(a).map((e) => e.name), ...mapEffectNames()]);
      if (!effect) return false;
      setTimeout(() => {
        if (!take(app)) return;        // round-end.js or fight.js has it
        owePCRule(app, a, title, effect).catch((e) => console.warn("Malus tests | a PC's rule window", e));
      }, 0);
      return true;
    }
    if (!namesEffect(title, effectNames(a)) && !E.ruleEffect(title, mapEffectNames())) return false;
    setTimeout(() => {
      if (!take(app)) return;          // round-end.js or fight.js has it
      say(`rolled ${a.name}'s rule window: ${title}`);
      submitOpen(app);
    }, 0);
    return true;
  } catch (e) { console.warn("Malus tests | a rule's window", e); return false; }
}

// ---------------------------------------------------------------- the PC step's test (dm-kit/build-test/tests-by-code)
// It runs in the hidden Claude login and asks the table GM's window (which lands results and tells the DM), wherever
// that is, over the socket. Only a GM login's asking is answered.
const TEST_RUNS = {
  // quiet: this window's lines for the DM stay here (a late joiner's Fortune line too, ready.js)
  quiet: (on) => { T.quiet = !!on; if (on) { T.lines = []; T.rolls = []; } const fo = globalThis.MalusReady?.fortune; if (fo) fo.quiet = !!on; return T.quiet; },
  state: () => ({ build: BUILD, user: G().user.name, quiet: !!T.quiet, lines: T.lines, rolls: T.rolls, log: T.log, took: T.took ?? [], owed: list(), handlers: [...handlers.keys()],
    fortune: { last: globalThis.MalusReady?.fortune?.last ?? null, lines: globalThis.MalusReady?.fortune?.lines ?? [] } }),
  // a rule's handler stood in for by the test: it keeps what it was given and answers one sentence
  handler: (asker) => { T.took = []; onResult(asker, ({ entry, result }) => { T.took.push({ id: entry.id, roll: result.roll, ok: result.ok }); return "The test's own handler took it."; }); return true; },
  unhandle: (asker) => handlers.delete(String(asker)),
  forget: () => { otherSides.clear(); return true; },   // a fresh Opposed Test: no other side kept from an earlier check
  force: (rolls) => { T.forced = [...(rolls ?? [])].map((r) => ({ roll: Number(r) })); return T.forced.length; },
  vehicles: (a) => globalThis.MalusVehicle?.test?.table?.(a ?? {}) ?? null,   // runaways and crashes (vehicle-wreck.js initWreck, #131)
  grudges: (a) => globalThis.MalusGrudges?.test?.(a ?? {}) ?? null,           // the Book of Grudges' lines (grudges.js)
};
const asked = new Map();
export async function ask(run, args) {
  if (isTable()) return TEST_RUNS[run](args);
  const id = rid();
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { asked.delete(id); reject(new Error("the table's window did not answer (is it reloaded since the push?)")); }, 15000);
    asked.set(id, (r) => { clearTimeout(t); asked.delete(id); r.error ? reject(new Error(r.error)) : resolve(r.value); });
    G().socket.emit(CHANNEL, { testsAsk: { id, run, args, from: G().user.id } });
  });
}
async function onAsk(qn) {
  if (!isTable() || !G().users.get(qn?.from)?.isGM || !TEST_RUNS[qn.run]) return;
  let reply;
  try { reply = { value: await TEST_RUNS[qn.run](qn.args) }; } catch (e) { reply = { error: String(e?.message ?? e) }; }
  G().socket.emit(CHANNEL, { testsReply: { id: qn.id, to: qn.from, ...reply } });
}

// ---------------------------------------------------------------- start
let started = false;
export function initTests() {
  if (started) return;
  started = true;
  const H = globalThis.Hooks;
  H.on("wfrp4e:rollTest", onRollTest);
  H.on("preCreateChatMessage", onPreCreate);
  H.on("preUpdateChatMessage", onPreUpdate);
  H.on("renderChatMessageHTML", onRenderCard);
  sweepHidden();
  H.on("deleteCombat", onCombatEnd);
  H.on("deleteActor", onActorGone);
  H.on("deleteItem", (it) => { onWoundGone(it).catch((e) => console.warn("Malus tests | a wound taken off", e)); });
  H.on("createActor", (a) => { if (a?.getFlag?.("world", "tutorialCopy")) voidCards(); });
  H.on("renderApplicationV2", onRuleWindow);
  onResult("opposed", onOpposedRolled);
  onResult("rule", onRuleRolled);
  onPress("testsRolled", land);
  G().socket.on(CHANNEL, onSocket);
  globalThis.MalusTests = Object.assign(T, { ask, giveTest, rollNPC, onResult, owed, owedFor, owedLine, dropOwed, dropSpace, openOwed, windowOf, playerAway,
    isEngineTest, tell, dmRoll, line, label: E.label, statusLine: (space) => owedLine(space), handlers: () => [...handlers.keys()],
    isUnseen, opposed, extendedOn, extendedFind, extendedLabel, extendedRoll, extendedFromLine, isExtended, extendedResult, extendedLine, extendedText: E.extendedText,
    notice, testedValue, onRuleWindow,
    table: () => tableUser()?.name ?? null });
  console.log("Malus tests | ready");
}
