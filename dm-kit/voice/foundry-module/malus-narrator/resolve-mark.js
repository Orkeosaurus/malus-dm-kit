// Malus Narrator: the Resolve mark (issue #99 Build 2, brief project-files/briefs/spend-reminders.md, "Build 2").
// A player's click on the options note's "Spend 1 Resolve: immune to Psychology until the end of next round" or "Spend
// 1 Resolve: ignore Critical Wound penalties until the start of next round" (options.js) puts one marked effect on their
// PC. It keeps the spend, the last round it covers (options-engine.js timedUntil) and which of the PC's own item effects
// code switched off for it:
//   - "psych": the PC's Fears. The system's Fear (an Extended Test item) keeps its -1 SL and its round-end test in one
//     effect on the item; WFRP4e 10.1.2 with warhammer-lib 3.5.1 runs no script of a disabled effect (getScripts), so
//     with it switched off neither runs. psych.js reads the mark (psych-engine.js immuneNow): a Fear or Terror that
//     starts skips the PC, and Fear's side rules and our own -1 SL are off while it lasts.
//   - "crit": the effects on the PC's Critical Wound items that only modify (Core p. 171 "all modifiers"): changes, and
//     scripts on a test's dialog, a roll or the sheet's numbers (MODIFIES). One that also does something else (at a
//     round's end, on damage, a button) stays on, and only its modifying scripts are held (issue #107: Concussive Blow,
//     Cleft Hand and Bleeding Hand keep their roll-window penalty in such an effect): each one's trigger is renamed
//     HELD + trigger, so no roll window or sheet collects it (WFRP4e 10.1.2 and warhammer-lib 3.5.1 gather every script
//     by its trigger's name: getScripts, the roll dialog's _setupDialogData), and ending puts the name back. An update
//     to scriptData runs no immediate script (warhammer-lib runs those on create only), and a manual script's sheet
//     button counts manual scripts alone, so the effect's button stays where it is. The DM is told to waive what every
//     wound says only in words. A Critical Wound's immediate scripts ran when it landed and do not run again when it is
//     switched back on; an immediate script is never held. A held trigger left with no mark to give it back (the mark
//     deleted where no window saw it, the wound dragged to another sheet mid-spend) is given back by the next spend on
//     that PC, by a wound that lands with one, and in the active GM's window when the game loads (release).
// Never switched off: an effect that is a Condition, or one that reaches beyond the PC (target, aura, area, zone).
// The mark counts as something that ticks (rounds.js), so the round counter opens outside a fight. The round end's pass
// (round-end.js, the active GM's window) ends it: "crit" at the pass's start (the start of the next round), "psych" at the
// pass's finish (with the next round's end, after the system's own round-end scripts ran), and its line says so. Only
// the mark's own encounter's rounds count: one spent where none ran yet is taken by the first encounter whose round
// ends with it on, and an encounter that hands the PC on (a fight's end opening the round counter) hands the mark too.
// Ending deletes the mark; whoever deletes it (code here, or the DM on the sheet) switches back on what it switched off.
// An encounter that ends with no other one taking the PC on ends the mark with it (the DM is told). A Critical Wound or a
// Fear that lands while a mark of its kind runs is switched off or held too.
// Rule Zero: only the PC's own player's click makes one (options.js checks it again at the click). Campaign-neutral.
// Pure parts: options-engine.js (tools/test/options.test.mjs); this file on a mock: tools/test/resolve-mark.test.mjs.
// PC step: dm-kit/build-test/spend-reminders/test-timed.mjs.
import { timedUntil, timedEnds, markName, timedEnded } from "./options-engine.js";
import { BOOK_CONDITIONS } from "./round-end-engine.js";
import { sceneSpace, modeOfSpace } from "./space.js";
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)

export const BUILD = "resolve-mark 2026-12-19, held scripts (#107)";
const MOD = "malus-narrator";
const KEY = "resolveMark";
const BRIDGE = "http://127.0.0.1:30777";
const IMG = { psych: "icons/svg/aura.svg", crit: "icons/svg/regen.svg" };   // Foundry's own icons
export const T = { late: 5000 };   // after an encounter ends: another (the round counter) has taken the PC on by then
const G = () => globalThis.game;
const isActiveGM = () => !!G()?.users?.activeGM?.isSelf;
// read by the PC step (globalThis.MalusResolve): what code did, and the lines it sent the DM
const R = { build: BUILD, log: [], lines: [] };
const say = (what) => { R.log = [...R.log, { at: Date.now(), what }].slice(-60); };

// ---------------------------------------------------------------- reading the mark
export const markData = (e) => e?.flags?.[MOD]?.[KEY] ?? null;
export const marksOf = (actor) => [...(actor?.effects ?? [])].filter((e) => markData(e));
export const markOf = (actor, use) => marksOf(actor).find((e) => markData(e).use === use) ?? null;
// the last round a spend of this use covers, or null when none runs
export const untilOf = (actor, use) => { const m = markOf(actor, use); return m ? Number(markData(m).until) : null; };
// the encounter whose rounds a spend of this use counts by, or null (none yet, or gone)
export const encounterOfMark = (actor, use) => { const id = markData(markOf(actor, use))?.combatId; return id ? G()?.combats?.get?.(id) ?? null : null; };
export const running = (actor) => ({ psych: !!markOf(actor, "psych"), crit: !!markOf(actor, "crit") });
export const immuneByTrait = (actor) => [...(actor?.items ?? [])].some((i) => i.type === "trait" && !i.system?.disabled
  && /^immunity to psychology\b/i.test(String(i.name ?? "")));

// ---------------------------------------------------------------- what a use switches off
export const isFear = (i) => i?.type === "extendedTest" && !!(i.flags?.wfrp4e?.fear || i.flags?.wfrp4e?.fearName !== undefined || i.flags?.[MOD]?.fearKind);
const itemsFor = (actor, use) => [...(actor?.items ?? [])].filter((i) => (use === "crit" ? i.type === "critical" : isFear(i)));
export const critsOf = (actor) => itemsFor(actor, "crit");
const OWN = [undefined, null, "", "document"];          // warhammer-lib's transferData.type for an effect on its own bearer
// the script triggers of WFRP4e 10.1.2 (config scriptTriggers) that only modify a test or the sheet's numbers; an
// immediate script ran once, when the wound landed
export const MODIFIES = new Set(["immediate", "dialog", "prePrepareData", "prePrepareItems", "prepareData", "prepareOwned",
  "prePrepareItem", "prepareItem", "computeCharacteristics", "preRollTest", "preRollWeaponTest", "preRollCastTest",
  "preChannellingTest", "preRollPrayerTest", "preRollTraitTest", "rollTest", "rollWeaponTest", "rollCastTest",
  "rollChannellingTest", "rollPrayerTest", "rollTraitTest"]);
const triggersOf = (e) => (e?.system?.scriptData ?? e?.scripts ?? []).map((x) => x?.trigger).filter(Boolean);
// a held script's trigger: no roll window or sheet asks for it (#107)
export const HELD = "malusHeld:";
export const HOLDS = new Set([...MODIFIES].filter((t) => t !== "immediate"));
const isHeld = (x) => String(x?.trigger ?? "").startsWith(HELD);
const hold = (x) => ({ ...x, trigger: HELD + x.trigger });
const unhold = (x) => (isHeld(x) ? { ...x, trigger: x.trigger.slice(HELD.length) } : x);
// an effect's scripts as stored (what an update of system.scriptData replaces)
const storedScripts = (e) => e?._source?.system?.scriptData ?? (Array.isArray(e?.system?.scriptData) ? e.system.scriptData : []);
// what a use does to one effect: "off" (switched off whole), the indices of the scripts it holds (the effect stays on:
// it also does more than modify), or null (left alone). "psych" switches off a Fear's whole effect (its -1 SL, name and
// round-end test are one); "crit" switches off one that only modifies, and holds the modifying scripts of one that does more
export function spendPlan(e, use = "psych") {
  if (!e || e.disabled) return null;
  if ([...(e.statuses ?? [])].some((s) => BOOK_CONDITIONS.includes(s) || s === "dead")) return null;
  if (!OWN.includes(e.system?.transferData?.type)) return null;
  if (use !== "crit" || triggersOf(e).every((t) => MODIFIES.has(t))) return "off";
  const scripts = storedScripts(e).flatMap((x, n) => (HOLDS.has(x?.trigger) ? [n] : []));
  return scripts.length ? scripts : null;
}
export const switchable = (e, use = "psych") => spendPlan(e, use) === "off";
// the item effects a use would switch off or hold now: [{item, effect}], with scripts: [indices] for one it holds
export function offFor(actor, use) {
  const out = [];
  for (const i of itemsFor(actor, use)) for (const e of i.effects ?? []) {
    const p = spendPlan(e, use);
    if (p === "off") out.push({ item: i, effect: e });
    else if (p) out.push({ item: i, effect: e, scripts: p });
  }
  return out;
}
const itemName = (i, use) => (use === "psych" ? i.flags?.wfrp4e?.fearName || i.name : i.name);
// switch off or hold what a use ignores on one item: -> the mark's record of each, [{itemId, effectId, name, held?:
// [the triggers it held]}]
async function switchOff(item, use) {
  const done = [];
  for (const e of item?.effects ?? []) {
    const p = spendPlan(e, use);
    if (!p) continue;
    const one = { itemId: item.id, effectId: e.id, name: itemName(item, use) };
    try {
      if (p === "off") { await e.update({ disabled: true }); done.push(one); continue; }
      const src = storedScripts(e);
      await e.update({ "system.scriptData": src.map((x, n) => (p.includes(n) ? hold(x) : x)) });
      done.push({ ...one, held: p.map((n) => src[n].trigger) });
    } catch (x) { console.warn("Malus Resolve | switching off", item?.name, x); }
  }
  return done;
}
// give back every held trigger on these items' effects (one record of the mark, or one left with no mark): -> how many
// effects got theirs back
export async function release(items) {
  let n = 0;
  for (const i of items ?? []) for (const e of i?.effects ?? []) {
    const src = storedScripts(e);
    if (!src.some(isHeld)) continue;
    try { await e.update({ "system.scriptData": src.map(unhold) }); n++; } catch (x) { console.warn("Malus Resolve | giving a held script back", i?.name, x); }
  }
  return n;
}

// ---------------------------------------------------------------- where rounds are counted for a PC
const sceneOf = (c) => c?.scene ?? G()?.scenes?.get?.(c?.sceneId) ?? null;
const started = () => [...(G()?.combats ?? [])].filter((c) => c?.started);
const sameActor = (a, b) => !!a && !!b && (a === b || (!!a.uuid && a.uuid === b.uuid));
export const isIn = (c, actor) => !!c?.combatants?.some?.((cb) => sameActor(cb.actor, actor));
export function standsOn(actor, scene) {
  if (!actor || !scene) return false;
  if (actor.isToken) return actor.token?.parent?.id === scene.id;
  return [...(scene.tokens ?? [])].some((t) => t.actorId === actor.id || sameActor(t.actor, actor));
}
// the started encounter (a fight or the round counter) that counts this PC's rounds: one they are in, else one on a map
// they stand on; null when none runs yet
export function encounterFor(actor) {
  const list = started();
  return list.find((c) => isIn(c, actor)) ?? list.find((c) => standsOn(actor, sceneOf(c))) ?? null;
}
// rounds are counted for them now, or will be: an encounter runs for them, or they stand on the players' map, where the
// round counter opens once the mark ticks (rounds.js)
export const timedHere = (actor) => !!encounterFor(actor) || standsOn(actor, G()?.scenes?.active);

// ---------------------------------------------------------------- making and ending
// -> {until, off: [names whose effects went off], held: [names of wounds with an effect held: the rest of them still
// works], words: [every Critical Wound, for what it says only in words], fears: [names]}
export async function make(actor, use) {
  if (!actor || !["psych", "crit"].includes(use)) throw new Error("no such Resolve use");
  if (markOf(actor, use)) throw new Error("that spend already runs");
  if (use === "crit" && await release(critsOf(actor))) say(`${actor.name}: held scripts left from an earlier spend given back`);
  const enc = encounterFor(actor);
  const until = timedUntil(use, enc?.round ?? null);
  const done = [];
  for (const item of itemsFor(actor, use)) done.push(...await switchOff(item, use));
  const data = { name: markName(use, until), img: IMG[use], flags: { [MOD]: { [KEY]: { use, until, off: done, combatId: enc?.id ?? null } } } };
  try { await actor.createEmbeddedDocuments("ActiveEffect", [data]); }
  catch (e) { await restore(actor, done); throw e; }
  say(`${actor.name}: ${use} until round ${until}${enc ? ` (${enc.id}, round ${enc.round})` : " (no encounter yet)"}; off: ${done.map((d) => `${d.name}${d.held ? ` (held: ${d.held.join(", ")})` : ""}`).join(", ") || "nothing"}`);
  const names = [...new Set(done.map((d) => d.name))];
  // a wound with an effect held is named once, as held: the rest of it still works
  const held = [...new Set(done.filter((d) => d.held).map((d) => d.name))];
  const words = use === "crit" ? [...new Set(critsOf(actor).map((i) => i.name))] : [];
  return { until, off: use === "crit" ? names.filter((n) => !held.includes(n)) : [], held, words, fears: use === "psych" ? names : [] };
}
// switch back on what a mark switched off, and give a held script its trigger back (only what is still there and still
// off or held)
export async function restore(actor, off) {
  for (const o of off ?? []) {
    const item = actor?.items?.get?.(o.itemId), e = item?.effects?.get?.(o.effectId);
    if (!e) continue;
    if (o.held) { await release([{ name: item.name, effects: [e] }]); continue; }
    if (!e.disabled) continue;
    try { await e.update({ disabled: false }); } catch (x) { console.warn("Malus Resolve | switching back on", o.name, x); }
  }
}
// end one mark: what it switched off goes back on, the mark goes. -> {use, words} for the DM's line, or null
export async function end(effect, { why = null } = {}) {
  const d = markData(effect), actor = effect?.parent;
  if (!d || !actor) return null;
  await restore(actor, d.off);
  try { await effect.delete({ malusRestored: true }); } catch (e) { console.warn("Malus Resolve | ending", e); return null; }
  say(`${actor.name}: ${d.use} ended${why ? ` (${why})` : ""}`);
  return { use: d.use, words: timedEnded({ use: d.use, fears: d.use === "psych" ? [...new Set((d.off ?? []).map((o) => o.name))] : [], why }) };
}
// the round end's pass of encounter c: every mark of this use on these actors that counts by c (or by none yet: c
// takes it) and whose last round has ended. -> [{actor, use, words}]
export async function endDue(actors, endedRound, use, c = null) {
  const out = [];
  for (const a of actors ?? []) {
    for (const m of marksOf(a)) {
      const d = markData(m);
      if (d.use !== use) continue;
      if (c?.id && d.combatId && d.combatId !== c.id) continue;        // another encounter's rounds
      if (c?.id && !d.combatId) await take(m, c);
      if (!timedEnds(d.until, endedRound)) continue;
      const r = await end(m);
      if (r) out.push({ actor: a, ...r });
    }
  }
  return out;
}
// a mark now counts by encounter c
async function take(m, c) {
  try { await m.update({ [`flags.${MOD}.${KEY}.combatId`]: c.id }); } catch (e) { console.warn("Malus Resolve | a mark taken on", e); }
}
// the actors an encounter's round end looks at for marks: its combatants, and anyone with a mark on its map
export function markedFor(c) {
  const out = new Map();
  for (const cb of c?.combatants ?? []) if (cb.actor && marksOf(cb.actor).length) out.set(cb.actor.uuid, cb.actor);
  for (const t of sceneOf(c)?.tokens ?? []) if (t.actor && marksOf(t.actor).length && !out.has(t.actor.uuid)) out.set(t.actor.uuid, t.actor);
  return [...out.values()];
}

// ---------------------------------------------------------------- telling the DM (an encounter's end)
async function tell(text, scene) {
  let mode = "campaign";
  try { mode = modeOfSpace(sceneSpace(scene ?? G().scenes?.active)); } catch {}
  R.lines = [...R.lines, { at: Date.now(), mode, text }].slice(-30);
  if (globalThis.MalusRoundEnd?.quiet) return;     // the PC step's scripted rounds: kept here for its checks
  try {
    await fetch(BRIDGE + "/round-end", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, mode, now: false }) });
  } catch (e) { console.warn("Malus Resolve | couldn't reach the DM", e); }
}

// ---------------------------------------------------------------- hooks
// a mark deleted by hand (the DM on the sheet): what it switched off goes back on, in the window that deleted it
function onDelete(effect, options, userId) {
  try {
    const d = markData(effect);
    if (!d || options?.malusRestored || userId !== G().user?.id) return;
    restore(effect.parent, d.off).catch((e) => console.warn("Malus Resolve | restore", e));
    say(`${effect.parent?.name}: ${d.use} mark deleted by hand: switched back on`);
  } catch (e) { console.warn("Malus Resolve | a mark deleted", e); }
}
// a Critical Wound or a Fear that lands while a mark of its kind runs: switched off too (the active GM's window)
async function onNewItem(item) {
  try {
    if (!isActiveGM()) return;
    const actor = item?.parent;
    if (actor?.documentName !== "Actor") return;
    const use = item.type === "critical" ? "crit" : isFear(item) ? "psych" : null;
    // a wound that comes with a script held (dragged from another sheet mid-spend) gets it back first
    if (use === "crit" && await release([item])) say(`${actor.name}: ${item.name} came with held scripts: given back`);
    const m = use ? markOf(actor, use) : null;
    if (!m) return;
    const add = await switchOff(item, use);
    if (add.length) await m.update({ [`flags.${MOD}.${KEY}.off`]: [...(markData(m).off ?? []), ...add] });
    say(`${actor.name}: ${item.name} came while ${use} runs: ${add.length ? `switched off${add.some((a) => a.held) ? " or held" : ""}` : "nothing to switch off"}`);
  } catch (e) { console.warn("Malus Resolve | a new item", e); }
}
// an encounter's end: a PC that another encounter took on (the round counter opens at once, at the fight's round, when
// something ticks) has the mark handed on with them; one that none took on has no rounds counted any more, so the mark
// ends with it
function onCombatGone(c) {
  try {
    if (!isActiveGM()) return;
    const mine = (a) => marksOf(a).filter((m) => !markData(m).combatId || markData(m).combatId === c?.id);
    const who = [...(c?.combatants ?? [])].filter((cb) => cb.actor && mine(cb.actor).length).map((cb) => ({ actor: cb.actor, name: cb.name ?? cb.actor.name }));
    if (!who.length) return;
    const scene = sceneOf(c);
    setTimeout(async () => {
      const said = [];
      for (const { actor, name } of who) {
        const next = started().find((x) => isIn(x, actor));
        if (next) { for (const m of mine(actor)) await take(m, next); continue; }
        for (const m of mine(actor)) { const r = await end(m, { why: "the encounter ended" }); if (r) said.push(`${name} ${r.words}.`); }
      }
      if (said.length) await tell(`[Spend, from the DM Helper: the encounter ended with no round counted after it. ${said.join(" ")} Done by code: change nothing.]`, scene);
    }, T.late);
  } catch (e) { console.warn("Malus Resolve | an encounter's end", e); }
}

// the game loads (the active GM's window): held scripts on a PC with no wound spend running are given back (a mark
// deleted where no window of ours saw it)
export async function releaseStray(actors) {
  let n = 0;
  for (const a of actors ?? []) if (!markOf(a, "crit")) n += await release(critsOf(a));
  if (n) say(`held scripts with no spend running given back: ${n}`);
  return n;
}

let on = false;
export function initMarks() {
  if (on) return;
  on = true;
  const H = globalThis.Hooks;
  H.on("deleteActiveEffect", onDelete);
  H.on("createItem", (item) => { onNewItem(item); });
  H.on("deleteCombat", onCombatGone);
  setTimeout(() => { if (isActiveGM()) releaseStray([...(G()?.actors ?? [])]).catch((e) => console.warn("Malus Resolve | stray held scripts", e)); }, T.late);
  globalThis.MalusResolve = Object.assign(R, { markOf, marksOf, markData, untilOf, encounterOfMark, running, offFor, switchable, spendPlan, HELD, HOLDS,
    critsOf, encounterFor, timedHere, make, end, endDue, release, releaseStray });
}
