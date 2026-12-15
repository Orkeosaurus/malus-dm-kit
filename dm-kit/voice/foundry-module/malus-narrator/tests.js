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
// Rule Zero: no PC's test is ever rolled or failed by code. Dice are open unless the DM says hidden.
// Campaign-neutral: no scene, actor or plot name here. Pure parts: tests-engine.js (tools/test/tests-engine.test.mjs);
// this file on a mock: tools/test/tests-foundry.test.mjs. PC step: dm-kit/build-test/tests-by-code/.
import { inGame, playersOf, gmPC, isPC, isTutorialCopy, claimUserOf, isPlayCopy } from "./party.js";
import { isSandboxActor, modeOfSpace, sceneSpace } from "./space.js";
import * as E from "./tests-engine.js";
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)

export const BUILD = "tests-by-code 2026-12-15, Corruption options";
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
const T = { build: BUILD, lines: [], quiet: false, forced: [], log: [] };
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
// the window that takes results and tells the DM: the table's Gamemaster login, else the hidden Claude login
const tableUser = () => G().users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? G().users.find((u) => u.active && u.name === "Claude") ?? null;
const isTable = () => tableUser()?.id === G().user.id;
const spaceOf = (actor) => (isSandboxActor(actor) ? "sandbox" : "campaign");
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
async function tell(text, space, now) {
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
const expecting = new Map();         // actor uuid -> {id?, until}: its next test rolled here is the engine's
const hiddenNext = new Map();        // actor id or alias -> until: its next chat message goes to the Claude login alone
export function isEngineTest(test) {
  if (!test) return false;
  if (engineTests.has(test)) return true;
  const x = expecting.get(test.actor?.uuid);
  return !!x && Date.now() <= x.until;
}
const claude = () => G().users.find((u) => u.name === "Claude") ?? null;
const forcedDie = () => (T.forced?.length ? T.forced.shift() : null);
// a rule's own options (tests-engine.js cleanOptions: corruption, mutate) go in the context's top level, where the system
// reads them into the test's options (Corruption #92: the system then works out and writes the points itself)
function context(spec, extra = {}) {
  return { fields: { difficulty: spec.difficulty, modifier: spec.modifier, ...(spec.slBonus ? { slBonus: spec.slBonus } : {}), ...(extra.fields ?? {}) },
    skipTargets: true, malusOwed: true, ...(spec.why ? { appendTitle: ` - ${spec.why}` } : {}), ...(spec.options ?? {}), ...(extra.rest ?? {}) };
}
async function setup(actor, spec, extra) {
  const ctx = context(spec, extra);
  if (spec.extended) return actor.setupExtendedTest(actor.items.get(spec.extended), ctx);
  if (spec.characteristic) return actor.setupCharacteristic(spec.characteristic, ctx);
  const names = [...(actor.itemTypes?.skill ?? actor.items?.filter?.((i) => i.type === "skill") ?? [])].map((i) => i.name);
  return actor.setupSkill(E.skillOn(names, spec.skill) ?? spec.skill, ctx);   // not on the sheet: the system rolls its characteristic
}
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
// every window: a test rolled here that the engine opened is reported once, to the table GM's window
function onRollTest(test) {
  try {
    const a = test?.actor;
    const x = a?.uuid ? expecting.get(a.uuid) : null;
    if (!x || Date.now() > x.until || !x.id) return;
    expecting.set(a.uuid, { until: Date.now() + 3000 });   // the panel's own hook may run after this one: still the engine's
    engineTests.add(test);
    const r = test.result ?? {};
    const m = { kind: "rolled", id: x.id, result: E.resultOf({ ...r, succeeded: test.succeeded, title: test.context?.title }), by: G().user.id };
    if (isTable()) land(m).catch((e) => console.warn("Malus tests | land", e));
    else emit(m);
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
  const fn = entry.asker ? handlers.get(entry.asker) : null;
  let extra = "", handled = false, quiet = false;
  if (fn) {
    try {
      const out = await fn({ entry, actor, result: m.result }); handled = true;
      if (typeof out === "string") extra = out;
      else if (out?.quiet) quiet = true;      // the rule's code tells the DM itself (Corruption #92: one line for a group)
    } catch (e) { console.error("Malus tests | a rule's handler failed", e); extra = `The rule's code failed on it (${String(e?.message ?? e).slice(0, 100)}): apply it yourself.`; }
  }
  say(`rolled ${entry.name}: ${E.owedText(entry)} ${m.result.roll}/${m.result.target}`);
  try { globalThis.Hooks.callAll("malusOwedRolled", { entry, actor, result: m.result }); } catch {}
  if (!quiet) await tell(E.resultLine({ entry, result: m.result, extra, handled }), entry.space, entry.turn !== false);
}
function onSocket(msg) {
  try {
    if (msg?.testsAsk) onAsk(msg.testsAsk).catch((e) => console.warn("Malus tests | ask", e));
    if (msg?.testsReply?.to === G().user.id) asked.get(msg.testsReply.id)?.(msg.testsReply);
    const m = msg?.tests;
    if (!m) return;
    if (m.kind === "open") { if (m.to === G().user.id) openOwed(m.entry?.id, m.entry).catch((e) => console.warn("Malus tests | open", e)); return; }
    if (m.kind === "rolled") { if (isTable()) land(m).catch((e) => console.warn("Malus tests | land", e)); }
  } catch (e) { console.warn("Malus tests | socket", e); }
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
// the players' scene first, then a world actor of that space by name. Answers one line.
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
  const r = await rollNPC(a.target != null && !actor ? null : actor, { ...spec, who: name });
  if (r.state !== "rolled") return `failed: ${r.why}`;
  const test = a.target != null ? "d100" : E.testName(spec);
  return E.npcAnswer({ name, test, result: r.result, hidden: spec.hidden });
}

// ---------------------------------------------------------------- the PC step's test (dm-kit/build-test/tests-by-code)
// It runs in the hidden Claude login and asks the table GM's window (which lands results and tells the DM), wherever
// that is, over the socket. Only a GM login's asking is answered.
const TEST_RUNS = {
  // quiet: this window's lines for the DM stay here (a late joiner's Fortune line too, ready.js)
  quiet: (on) => { T.quiet = !!on; if (on) T.lines = []; const fo = globalThis.MalusReady?.fortune; if (fo) fo.quiet = !!on; return T.quiet; },
  state: () => ({ build: BUILD, user: G().user.name, quiet: !!T.quiet, lines: T.lines, log: T.log, took: T.took ?? [], owed: list(), handlers: [...handlers.keys()],
    fortune: { last: globalThis.MalusReady?.fortune?.last ?? null, lines: globalThis.MalusReady?.fortune?.lines ?? [] } }),
  // a rule's handler stood in for by the test: it keeps what it was given and answers one sentence
  handler: (asker) => { T.took = []; onResult(asker, ({ entry, result }) => { T.took.push({ id: entry.id, roll: result.roll, ok: result.ok }); return "The test's own handler took it."; }); return true; },
  unhandle: (asker) => handlers.delete(String(asker)),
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
  G().socket.on(CHANNEL, onSocket);
  globalThis.MalusTests = Object.assign(T, { ask, giveTest, rollNPC, onResult, owed, owedFor, owedLine, dropOwed, openOwed, windowOf, playerAway,
    isEngineTest, dmRoll, line, label: E.label, statusLine: (space) => owedLine(space), handlers: () => [...handlers.keys()],
    table: () => tableUser()?.name ?? null });
  console.log("Malus tests | ready");
}
