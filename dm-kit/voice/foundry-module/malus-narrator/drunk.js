// Malus Narrator: being drunk, by the book, in Foundry (issue #182, brief project-files/briefs/drunk-mode.md). The rules are
// drunk-engine.js (pure, tested); how it looks on the drunk player's own screen is drunk-view.js; this is the table's window:
//   - "> Do: drink <PC>, ale" (do.js) on the player's word: a Consume Alcohol Test after the drink (Core p. 121), owed in the
//     window that plays them, as Corruption's is; an NPC's is rolled in the open. Two drinks (or Bugman's, which counts as
//     four) are tested one after another;
//   - a failed one: the system's own effect on the sheet (consumealcohol1 to 3, never beside another of them), a private note
//     to the player, one line to the DM. As many as their Toughness Bonus: Stinking Drunk, whose 1d10 is the player's own
//     roll, by the button on that note; what each result does is told, and the one that leaves a Move or an Action goes in
//     the fight's turn sheets (npc.js reads the flag);
//   - the hours are the DM Helper's (its pass calls days(), as it does sick.js's; a hand on the calendar is caught here):
//     an hour after the last drink a Test falls due, by it the penalties wear off, then the hangover's Test and its Fatigued, which nobody can take off before
//     its time. A long pass is never stopped: each Test comes due at its own hour and lands however late it is rolled. A
//     player who is away has theirs when they are back;
//   - a Fortune reroll of one of these Tests is put right by code; a cure that takes the system's effect off (a potion)
//     leaves them sober.
// State: flags.world.malusDrunk on the actor (or the unlinked token's own). Two spaces (space.js): only the one whose clock
// runs moves on. Rule Zero: a drink is the DM's line on the player's word; code never makes a PC drink, roll or act.
// Campaign-neutral. Tests: tools/test/drunk.test.mjs; in Foundry dm-kit/build-test/drunk-mode/test-drunk.mjs.
import * as E from "./drunk-engine.js";
import { V, drawnText, flagOf, isDead, initDrunkView, noteHtml, throwDie, viewOn, rollDie } from "./drunk-view.js";
import { DAWN_HOUR, dawnsIn } from "./food-engine.js";
import { whisperPlayers } from "./fallen.js";
import { rerolled } from "./late-spend.js";
import { clockNow } from "./npc.js";
import { isPC } from "./party.js";
import { activeSpace, isSandboxActor, modeOfSpace } from "./space.js";
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, press, onPress } from "./table.js";   // which window acts as the table (#135)

export const BUILD = "drunk 2027-01-01 b, drinking by the book, the sway and the slur (#182)";
const BRIDGE = "http://127.0.0.1:30777";
const ASK = "drunk";                 // the test engine's asker
const CLOCK_MS = 1500;
const AGAIN_MS = 30 * 60000;         // a reroll this long after its Test landed is still that Test's
const G = () => globalThis.game;
const tests = () => globalThis.MalusTests ?? null;
const one = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
// read and set by the PC step (globalThis.MalusDrunk): quiet keeps the DM's lines here
const D = { lines: [], quiet: false };
const isPlayers = (a) => a?.type === "character" && !!isPC(a);
const nameOf = (a) => (isPlayers(a) ? E.first(a.name) : one(a?.token?.name ?? a?.name).replace(/\s*\(Tutorial\)$/i, "") || "Someone");
const spaceOf = (a) => (isSandboxActor(a) ? "sandbox" : "campaign");
const tbOf = (a) => Number(a?.system?.characteristics?.t?.bonus ?? 0);
const rid = () => Math.random().toString(36).slice(2, 10);

// every read-change-write of a state runs one at a time
let chain = Promise.resolve();
function serial(fn) { const run = chain.then(fn); chain = run.catch(() => {}); return run; }

// ---------------------------------------------------------------- the clock
function clockFacts() {
  const c = clockNow(), sph = c.day / 24, off = ((c.now - c.into) % c.day + c.day) % c.day;
  return { ...c, sph, dawnAfter: (t) => dawnsIn(t, t + c.day, c.day, off, DAWN_HOUR, sph)[0] ?? null };
}
const when = (t, c = clockFacts()) => E.whenText(t, c);

// ---------------------------------------------------------------- the state and the sheet
const stateOf = (a) => E.norm(flagOf(a));
const ours = new Set();              // actors whose effects code itself is changing now
async function change(a, fn) {
  ours.add(a.uuid);
  try { return await fn(); } finally { ours.delete(a.uuid); }
}
const keysOn = (a) => [...E.PENALTIES, E.COOL].filter((k) => [...(a?.effects ?? [])].some((e) => e.statuses?.has?.(k)));
// the sheet as the state has it: one penalty effect of the system's own, its +20 Cool, and a hangover's one Fatigued
async function save(a, st, { was = stateOf(a) } = {}) {
  if (!E.isEmpty(st)) await a.setFlag("world", E.FLAG, E.norm(st)); else if (flagOf(a)) await a.unsetFlag("world", E.FLAG);
  const want = [E.effectOf(st), E.coolEffect(st) ? E.COOL : null].filter(Boolean), have = keysOn(a);
  await change(a, async () => {
    for (const k of have) if (!want.includes(k)) await a.removeSystemEffect(k);
    for (const k of want) if (!have.includes(k)) await a.addSystemEffect(k);
    if (st.hang !== null && was.hang === null) await a.addCondition("fatigued");
    if (st.hang === null && was.hang !== null) await a.removeCondition("fatigued");
  });
}

// ---------------------------------------------------------------- telling the DM and the player
async function tell(text, a, now) {
  const mode = modeOfSpace(spaceOf(a)), line = `[Drinking, from the DM Helper: ${text} Nobody typed this.]`;
  D.lines = [...D.lines, { at: Date.now(), mode, now: !!now, text: line }].slice(-30);
  if (D.quiet) return;
  try {
    await fetch(BRIDGE + "/round-end", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: line, mode, now: !!now }) });
  } catch (e) { console.warn("Malus drunk | couldn't reach the DM", e); }
}
async function note(a, text, { buttons = false, roll = false } = {}) {
  if (!isPlayers(a)) return;
  await whisperPlayers(a, text, "Drink", buttons || roll ? { html: noteHtml({ roll }), flags: { drunkNote: { actor: a.uuid } } } : {});
}

// ---------------------------------------------------------------- a Test's result
const rolledText = (r) => `${r.roll} against ${r.target}, ${r.sl >= 0 && r.ok ? "+" : ""}${r.sl} SL, ${r.ok ? "passed" : "failed"}`;
const undo = new Map();              // actor uuid -> the Tests that landed, oldest first, for a Fortune reroll of one
const AGAINST = { drink: (n) => n.what, sober: () => "an hour without a drink", hangover: () => "the morning after", dawn: () => "How Did I Get Here?" };
// A failed drink is on the sheet: the player's note, the table's die if it brought it. -> the words for the DM
async function failed(a, st, stinking) {
  const gone = `${E.failsText(st.fails)}, ${E.penaltyText(st.fails)}`;
  await note(a, `${gone}: already on your sheet, until it wears off.${stinking ? " That is as many as your Toughness Bonus: you are Stinking Drunk. The roll is yours." : ""} ` +
    "1 Resolve puts the penalties aside until the end of the next round: tell the DM.", { buttons: true, roll: stinking });
  const now = `${gone}, on the sheet by code.`;
  if (!stinking) return now;
  if (isPlayers(a)) return `${now} As many as their Toughness Bonus: Stinking Drunk. Its 1d10 is their player's roll, by a button (owed: never roll it, never tell a result before it comes).`;
  return `${now} ${await landDie(a, await throwDie(a, nameOf(a)))}`;
}
// n: {kind, at, what?}; st0: the state without that Test. Changes the state and the sheet, notes it to the player;
// -> the words for the DM
async function land(a, n, r, st0) {
  const c = clockFacts(), who = nameOf(a), head = `${who}, ${AGAINST[n.kind]?.(n) ?? ""}: ${E.SKILL} ${rolledText(r)}`;
  const mark = (more = {}) => undo.set(a.uuid, [...(undo.get(a.uuid) ?? []), { kind: n.kind, at: n.at, what: n.what ?? null, ok: r.ok, sl: r.sl, landed: Date.now(), ...more }].slice(-12));
  if (n.kind === "drink") {
    const { st, stinking } = E.landDrink(st0, r.ok, tbOf(a), n.at);
    mark();
    await save(a, st);
    if (r.ok) return `${head}: ${st.fails ? `still at ${E.failsText(st.fails)}, ${E.penaltyText(st.fails)}` : "not drunk"}.`;
    return `${head}: ${await failed(a, st, stinking)}`;
  }
  if (n.kind === "sober") {
    const st = E.landSober(st0, r.sl, n.at, c.sph);
    mark();
    await save(a, st);
    const hours = Math.round((st.off - n.at) / c.sph);
    if (st.off > c.now) await note(a, `An hour without a drink: it wears off ${hours} hours after that, at ${when(st.off, c)}.`);
    return `${head}: it wears off in ${hours} hour${hours === 1 ? "" : "s"}, at ${when(st.off, c)}.`;
  }
  if (n.kind === "hangover") {
    const h = E.landHangover(st0, r.sl, n.at, c.sph);
    if (h.st.hang !== null && h.st.hang <= c.now) h.st.hang = null;                // it has passed already
    mark({ until: h.st.hang });
    await save(a, h.st);
    if (!h.hours) return `${head}: no hangover.`;
    if (h.st.hang === null) return `${head}: a hangover of ${h.hours} hour${h.hours === 1 ? "" : "s"}, which has passed by now.`;
    await note(a, `A hangover until ${when(h.st.hang, c)}: Fatigued, already on your sheet, and nothing takes it off before then.`);
    return `${head}: hungover for ${h.hours} hour${h.hours === 1 ? "" : "s"}, until ${when(h.st.hang, c)}: Fatigued, on the sheet by code, and it cannot come off before.`;
  }
  const st = E.landDawn(st0);
  mark();
  await save(a, st);
  if (r.ok) return `${head}: no worse than the hangover.`;
  await a.addCondition("poisoned");
  await note(a, "You feel far worse than hungover: Poisoned, already on your sheet.");
  return `${head}: Poisoned as well, on the sheet by code.`;
}
// Stinking Drunk's 1d10 has fallen. -> the words for the DM, or "" when none was owed
async function landDie(a, die) {
  const st0 = stateOf(a), r = E.stinkOf(die);
  if (!r || !st0.stink?.owed) return "";
  await save(a, E.landDie(st0, die, clockFacts().now));
  await note(a, `Stinking Drunk, ${die}: ${r.name} ${r.does.replace(/\btheir own\b/g, "your own").replace(/\btheir\b/g, "your").replace(/\bthey are\b/g, "you are").replace(/\bthey\b/g, "you")}.`, { buttons: true });
  return `${nameOf(a)} is Stinking Drunk, ${die}: ${r.name} ${r.does}.${isPlayers(a) ? " What they do with it is the player's." : ""}`;
}

// ---------------------------------------------------------------- what falls due
// an NPC the players can see now is rolled for in the open; one who is elsewhere to the hidden Claude login alone
function outOfSight(a) {
  if (isPlayers(a)) return false;
  return ![...(G().scenes?.active?.tokens ?? [])].some((t) => t.actor?.uuid === a.uuid && !t.hidden);
}
async function sober(a) {                                    // nothing of it is left: the state, the effects, the owed Test
  await tests()?.dropOwed?.({ actor: a, asker: ASK });
  undo.delete(a.uuid);
  await save(a, E.norm(null));
}
// Everything due for one person up to `now`, until a Test is out with their player. -> the DM's lines
async function advance(a, now = clockFacts().now) {
  const out = [], T = tests(), c = clockFacts(), who = nameOf(a);
  for (let i = 0; i < 40; i++) {
    let st = stateOf(a);
    if (E.isEmpty(st)) break;
    if (isDead(a)) { await sober(a); break; }
    if (st.owe && !(T?.owed?.({ actor: a, asker: ASK }) ?? []).some((e) => e.id === st.owe.id)) {   // dropped by the DM's line: as if never given
      st.owe = null; await save(a, st); st = stateOf(a);
    }
    const n = E.next(st, now, c);
    if (!n) break;
    if (n.do === "off") {
      await save(a, E.wearOff(st, n.at));
      await note(a, `Sober again at ${when(n.at, c)}: the penalties are off your sheet.`);
      out.push(`${who} is sober again at ${when(n.at, c)}: the penalties are off the sheet.`);
      continue;
    }
    if (n.do === "hangEnd") {
      await save(a, E.hangEnd(st));
      await note(a, "The hangover has passed: its Fatigued is off your sheet.");
      out.push(`${who}'s hangover has passed at ${when(n.at, c)}: its Fatigued is off the sheet.`);
      continue;
    }
    const spec = { skill: E.SKILL, difficulty: n.difficulty ?? "challenging", why: E.whyText(n), asker: ASK, hidden: n.kind !== "drink" && outOfSight(a),
      data: { kind: n.kind, at: n.at, what: n.what ?? null, round: n.round ?? null } };
    let r;
    try { r = (await T?.giveTest?.(a, spec)) ?? { state: "refused", why: "the test engine is not loaded" }; }
    catch (e) { r = { state: "refused", why: String(e?.message ?? e).slice(0, 120) }; }
    if (r.state === "away") break;                            // theirs when they are back
    if (r.state !== "owed" && r.state !== "rolled") { out.push(`${who}'s Test (${spec.why}) could not be given (${r.why}).`); break; }
    if (n.kind === "drink") st = E.taken(st);
    if (r.state === "rolled") { out.push(await land(a, spec.data, r.result, st)); continue; }
    await save(a, { ...st, owe: { ...spec.data, id: r.id } });
    if (n.kind !== "drink") out.push(`${who}'s ${E.SKILL} Test is owed in their player's window (${n.kind === "sober" ? `an hour without a drink, at ${when(n.at, c)}: by it code works out when it wears off`
      : n.kind === "hangover" ? "the morning after: by it code works out the hangover" : "How Did I Get Here?: failed, they are Poisoned as well"}).`);
    break;
  }
  return out;
}
// the test engine's handler: a PC's Test was rolled
async function onRolled({ entry, actor, result }) {
  if (!actor) return "";
  const n = entry.data ?? {}, text = await serial(async () => {
    const st = stateOf(actor);
    if (st.owe && st.owe.id !== entry.id) await tests()?.dropOwed?.({ id: st.owe.id });   // the same Test, given again meanwhile
    const words = [await land(actor, n, result, { ...st, owe: null })];
    return [...words, ...await advance(actor)].join(" ");
  });
  // one turn of the DM for a round of drinks: the line waits in the next prompt while another of that line still owes
  const others = n.round ? (tests()?.owed?.({ asker: ASK }) ?? []).some((e) => e.data?.round === n.round) : false;
  await tell(text, actor, (n.kind === "drink" || n.kind === "dawn") && !others);
  return { quiet: true };
}
// the player's 1d10
async function onDie(m) {
  const a = globalThis.fromUuidSync?.(m?.actorUuid);
  const text = a ? await serial(() => landDie(a, m.die)) : "";
  if (text) await tell(text, a, true);
}
// a Fortune reroll (or +1 SL) of a Test that has landed: what the first roll did is put right
async function onAgain(m) {
  const a = globalThis.fromUuidSync?.(m?.actorUuid);
  const text = !a ? "" : await serial(async () => {
    const was = E.sameTest(undo.get(a.uuid), { kind: m.kind, ...m.was }), r = m.result ?? {};
    if (!was || Date.now() - was.landed > AGAIN_MS) return "";
    const st0 = stateOf(a), c = clockFacts(), st = E.again(st0, was, r, { ...c, tb: tbOf(a) }), head = `${nameOf(a)}'s Test (${AGAINST[was.kind](was)}) rolled again with Fortune: ${rolledText(r)}`;
    if (!st) return `${head}. Too late to change anything: its time has passed.`;
    if (st.hang !== null && st.hang <= c.now) st.hang = null;
    Object.assign(was, { ok: r.ok, sl: r.sl, until: st.hang });
    if (st0.owe && !st.owe) await tests()?.dropOwed?.({ id: st0.owe.id });
    await save(a, st);
    if (st.fails > st0.fails) return `${head}. Put right by code: ${await failed(a, st, !!st.stink?.owed && !st0.stink)}`;
    if (was.kind === "dawn" && !was.ok && r.ok) await a.removeCondition("poisoned");
    const stands = E.dueText(st, { sph: c.sph, when: (t) => when(t, c) });
    return [`${head}. Put right by code: ${stands || "not drunk"}.`, ...await advance(a)].join(" ");
  });
  if (text) await tell(text, a, false);
}
// the player's window: their reroll of one of these Tests (the engine gave it its title, and a reroll keeps it)
function onRollTest(test) {
  try {
    const a = test?.actor;
    const kind = a && rerolled(test) ? E.kindOf(test.context?.title) : null;
    if (!kind) return;
    const slOf = (x) => { const sl = Number(String(x?.SL ?? 0).replace(/^\+/, "")); return Number.isFinite(sl) ? sl : 0; };
    const r = test.result ?? {}, was = test.context.previousResult ?? {};       // (the system keeps the first result, without its d100)
    press("drunkAgain", { actorUuid: a.uuid, kind, was: { ok: was.outcome === "success", sl: slOf(was) },
      result: { ok: !!(test.succeeded ?? r.outcome === "success"), sl: slOf(r), roll: Number(r.roll), target: Number(r.target) } }, { what: "your roll" });
  } catch (e) { console.warn("Malus drunk | a reroll", e); }
}

// ---------------------------------------------------------------- "> Do: drink ..." (do.js, the table's window)
// a: {what, strength?} | {op: "sober"}; actors: the drinkers do.js found
export async function line(a = {}, { actors = [] } = {}) {
  if (!tests()?.giveTest) return "failed: the test engine is not loaded in the table's window (press F5 there)";
  const join = (xs) => xs.join(", ");
  if (a.op === "sober") {
    for (const x of actors) await serial(() => sober(x));
    return `ok: ${join(actors.map(nameOf))} sober: the penalties, the hangover and any owed drinking Test are gone`;
  }
  const d = E.readDrink(a);
  if (d.error) return `failed: ${d.error}`;
  const round = rid(), open = [], away = [], said = [], dead = [];
  for (const x of actors) {
    if (isDead(x)) { dead.push(nameOf(x)); continue; }
    if (tests().playerAway?.(x)) { away.push(nameOf(x)); continue; }
    await serial(async () => {
      const r = E.drink(stateOf(x), d, clockFacts().now, round);
      if (r.drop) await tests().dropOwed?.({ id: r.drop });
      await save(x, r.st);
      const lines = await advance(x);
      if (isPlayers(x)) open.push(nameOf(x));
      said.push(...lines);
    });
  }
  const parts = [];
  if (open.length) parts.push(`${E.SKILL} Test for ${join(open)} (${d.what}, ${E.DIFF_TEXT[d.difficulty]}${d.tests > 1 ? `, ${d.tests} Tests: one mug counts as ${d.tests}` : ""}), owed in their player's window: the result comes by itself`);
  parts.push(...said);
  if (away.length) parts.push(`${join(away)} away: not counted`);
  if (dead.length) parts.push(`${join(dead)} dead: not counted`);
  return `ok: ${parts.join("; ")}`;
}

// ---------------------------------------------------------------- the DM Helper: pass and tick, due
// everyone with something of a night left, in one space: sheets, and unlinked tokens with a state of their own
function drinkers(space) {
  const out = [...(G().actors ?? [])].filter((a) => flagOf(a));
  for (const s of G().scenes ?? []) for (const t of s.tokens ?? []) if (!t.actorLink && t.delta?.flags?.world?.[E.FLAG] && t.actor) out.push(t.actor);
  return out.filter((a) => spaceOf(a) === space && !a.getFlag?.("world", "fallen") && !a.getFlag?.("world", "buildBin"));   // (a sheet put by: whoever came of it carries the state)
}
// The hours up to `to`, before the clock moves (the DM Helper's pass): [{t, line}]
export async function days(space, to) {
  const out = [];
  for (const a of drinkers(space)) {
    try { const lines = await serial(() => advance(a, to)); if (lines.length) out.push({ t: to, line: `Drinking: ${lines.join(" ")}` }); }
    catch (e) { console.warn("Malus drunk | the hours", a?.name, e); out.push({ t: to, line: `Drinking: ${nameOf(a)}'s hours were not counted (${String(e?.message ?? e).slice(0, 100)}).` }); }
  }
  return out;
}
export function dueText(a) { const c = clockFacts(); return E.dueText(flagOf(a), { sph: c.sph, when: (t) => when(t, c) }); }

// ---------------------------------------------------------------- what others may not undo, and what does
// a hangover's Fatigued stays its hours (Core p. 121): the window that would take it off leaves the last one on. The
// system takes a Condition off by lowering its number, then deletes it at 0; a hand on the token may delete it at once
function held(effect) {
  const a = effect?.parent, hang = Number(flagOf(a)?.hang ?? NaN);
  if (!effect?.statuses?.has?.("fatigued") || !(hang > Number(G().time?.worldTime ?? 0)) || ours.has(a.uuid)) return false;
  globalThis.ui?.notifications?.info?.(`${nameOf(a)} is hungover until ${when(hang)}: this Fatigued cannot be taken off before then (Core p. 121).`);
  return true;
}
const levelOf = (effect) => Number(effect.system?.condition?.value ?? effect.conditionValue ?? 1);
function onPreUpdate(effect, change) {
  const to = change?.system?.condition?.value;
  if (to === undefined || Number(to) >= 1 || !held(effect)) return true;
  change.system.condition.value = 1;
  return levelOf(effect) > 1;
}
function onPreDelete(effect) {
  if (!held(effect)) return true;
  if (levelOf(effect) > 1) effect.update({ "system.condition.value": 1 }).catch(() => {});
  return false;
}
// the penalty taken off by something else (a potion that cures it, a hand on the sheet): they are sober
function onDelete(effect) {
  const a = effect?.parent;
  if (!tableGM() || !a || ours.has(a.uuid) || !E.PENALTIES.some((k) => effect.statuses?.has?.(k))) return;
  serial(async () => {
    const st = stateOf(a);
    if (!st.fails) return;
    await tests()?.dropOwed?.({ actor: a, asker: ASK });
    undo.delete(a.uuid);
    await save(a, { ...E.norm(null), hang: st.hang });
  }).catch((e) => console.warn("Malus drunk | a cure", e));
}
// what is due by now, outside a pass: told to the DM's digest
async function catchUp(only, why) {
  if (!tableGM()) return;
  for (const a of drinkers(activeSpace()).filter(only)) {
    try { const lines = await serial(() => advance(a)); if (lines.length) await tell(lines.join(" "), a, false); } catch (e) { console.warn(`Malus drunk | ${why}`, e); }
  }
}
function onUserConnected(user, connected) {
  if (connected && !user?.isGM) setTimeout(() => catchUp(isPlayers, "a player back"), 5000);
}
// A hand on the calendar, or a clock that runs by itself: at most once every 1.5 s. After a pass nothing is left to do here;
// the date switch between the spaces is no time passing (space.js)
let soon = null;
function onClock() {
  if (soon || !tableGM()) return;
  soon = setTimeout(() => { soon = null; if (globalThis.MalusSpace?.jumping) onClock(); else catchUp(() => true, "the clock"); }, CLOCK_MS);
}

// a sheet taken away (the sandbox makes its copies anew, with the same id): what it owed goes with it
function onDeleteActor(a) {
  if (!tableGM()) return;
  undo.delete(a.uuid);
  tests()?.dropOwed?.({ actor: a, asker: ASK })?.catch?.((e) => console.warn("Malus drunk | a sheet gone", e));
}

// ---------------------------------------------------------------- start
export function initDrunk() {
  if (globalThis.MalusDrunk) return;             // the DM Helper loads it too
  initDrunkView();
  tests()?.onResult?.(ASK, onRolled);
  onPress("drunkDie", onDie);
  onPress("drunkAgain", onAgain);
  const H = globalThis.Hooks;
  H.on("wfrp4e:rollTest", onRollTest);
  H.on("preUpdateActiveEffect", onPreUpdate);
  H.on("preDeleteActiveEffect", onPreDelete);
  H.on("deleteActiveEffect", onDelete);
  H.on("deleteActor", onDeleteActor);
  H.on("userConnected", onUserConnected);
  H.on("updateWorldTime", onClock);
  globalThis.MalusDrunk = { build: BUILD, line, days, dueText, state: (a) => flagOf(a),
    drawnText,                                   // a line as this window draws it, for its speech bubble (bubbles.js)
    // the PC step (dm-kit/build-test/drunk-mode)
    lines: () => D.lines, quiet: (on) => { D.quiet = !!on; return D.quiet; }, view: V, viewOn, rollDie, settled: () => chain };
  console.log(`Malus drunk | ready (${BUILD})`);
}
