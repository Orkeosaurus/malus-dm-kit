// Malus Narrator: Psychology, the Foundry half (issue #91, brief project-files/briefs/psychology.md). How a Fear or a
// Terror starts, without the DM doing anything by hand and without anyone forgetting it:
//   - a fight's start, a joiner, a token shown: code makes the list the system only whispers (the creatures' Fear and
//     Terror traits, Size between unlike sides), drops that whisper, and starts each one (combat.js asks fightStart
//     and joined; the updateToken hook here sees a token shown);
//   - outside a fight the DM starts one by a line: "> Do: fear 2, Troll", "> Do: terror 3, the thing in the well, on
//     Miri and Lambert"; "> Do: fear hold, <token>" keeps a disguised creature back, "fear free" lets it go (do.js);
//   - every start opens with one line to the table (the warning: what it causes, what a fail costs) before any test
//     window; a Terror also shows on its creature and sounds one sting (effects.js terror, sting);
//   - a Fear is the system's own (its Extended Test item with the source's name, so the round end, #75, carries it on);
//     its first Cool Test, and a Terror's one Cool Test, go through the test engine (tests.js, #90): a PC's is owed in
//     their player's window, an NPC's is rolled in the open. A failed Terror gives Broken by code (the rating plus the
//     SL below 0, Core p. 191), then the Fear starts either way. The system's own Terror is not used: it loses the
//     source's name and breaks on a closed window (research/foundry-automation/system-outside-attacks.md, bugs 5, 6);
//   - Fear's side rules when a token moves (Core p. 190), in a fight or under the round counter: the source ends a
//     move nearer to someone afraid of it (a Challenging Cool Test or 1 Broken); an afraid PC's token ends nearer to
//     what it fears (the Cool Test opens at once, the DM gets the result; the token is never blocked or put back);
//   - the -1 SL against the feared kind where the system does not take it (slFix, asked by fight.js and panel.js).
// What runs where: everything here runs in the table GM's window (the Gamemaster login, else the hidden Claude login),
// as the test engine's results do. The result handlers are registered in every window, by name.
// Rule Zero: code never rolls a PC's test, never moves, blocks or turns a PC's token, and says only what Broken stops:
// how a PC runs or hides is their player's. Campaign-neutral: nothing here knows a campaign, a creature or a PC.
// Spend reminders #99 Build 2 (brief project-files/briefs/spend-reminders.md): a PC immune by a Resolve spend (its mark,
// resolve-mark.js) is skipped by a Fear or Terror that starts, and Fear's side rules and -1 SL are off while it lasts;
// owedOf, dropOwedOf and playedByDM are what the options note's spend asks of this file.
// Pure parts: psych-engine.js (tools/test/psych-engine.test.mjs); this file on a mock: tools/test/psych-foundry.test.mjs.
// PC step: dm-kit/build-test/psychology/; the Resolve immunity's: dm-kit/build-test/spend-reminders/test-timed.mjs.
import * as E from "./psych-engine.js";
import { isPC, playersOf } from "./party.js";
import { sceneSpace, modeOfSpace } from "./space.js";
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM } from "./table.js";   // which window acts as the table (#135)
import { untilOf, encounterOfMark } from "./resolve-mark.js";   // a Resolve spend's immunity (spend reminders #99 Build 2)

export const BUILD = "psychology 2026-12-31 c, a nerve tested after a blow (one hit while fleeing #153, a blackpowder weapon's target #154), an overcome Fear is remembered, a Swarm neither tests nor frightens by its Size (#176), a PC out by Die Another Day tests nothing (#138), Resolve immunity, no vehicle tests or frightens (#129)";
const MOD = "malus-narrator";
const BRIDGE = "http://127.0.0.1:30777";
const HOLD = "malusFearHold";        // a token's world flag: the DM holds its Fear or Terror back
const MEMORY = "malusPsych";         // a scene's world flag: the encounter's memory (psych-engine.js emptyMemory)
const MOVE_QUIET_MS = 1500;          // a walk is several steps: its end is this long after the last one
const MACHINE = { [MOD]: { machine: true } };   // a post no person typed: never forwarded to the DM as table chat
// whether the system takes its own -1 SL when code rolls with no dialog against the creature its Fear names (the PC
// step's probe sets what is true here; psych-engine.js slAgainst never takes it twice)
export const SYSTEM_TAKES_SL = true;
const G = () => globalThis.game;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const tests = () => globalThis.MalusTests ?? null;
// read and set by the PC step (globalThis.MalusPsych): quiet keeps the DM's lines here; log says what code did
const P = { build: BUILD, lines: [], quiet: false, log: [], table: [] };
const say = (what) => { P.log = [...P.log, { at: Date.now(), what }].slice(-80); };
export const isTable = tableGM;

// ---------------------------------------------------------------- reading the world
const normName = (s) => lc(s).replace(/[*_`"“”']/g, "").replace(/^the\s+/, "").replace(/\s+/g, " ").trim();
const rating = (item) => num(String(item?.system?.specification?.value ?? item?.specification?.value ?? "").match(/(\d+)/)?.[1], 0) || num(String(item?.name ?? "").match(/(\d+)/)?.[1], 0);
function traitOf(actor, word) {
  const items = [...(actor?.items ?? [])].filter((i) => i.type === "trait" && !i.system?.disabled);
  const re = new RegExp(`^${word}\\b`, "i");
  return items.find((i) => re.test(String(i.name ?? ""))) ?? null;
}
// the actor a token stands for, as a "kind": six goblins of one actor are one kind (an unlinked token's base actor)
export const kindOf = (td) => `actor:${td?.actorId ?? td?.actor?.id ?? td?.id}`;
// the Fears an actor has now: the system's Extended Test items that keep a source's name
export function fearsOf(actor) {
  return [...(actor?.items ?? [])].filter((i) => i.type === "extendedTest" && (i.flags?.wfrp4e?.fearName !== undefined || i.flags?.[MOD]?.fearKind))
    .map((i) => ({ id: i.id, name: i.flags?.wfrp4e?.fearName ?? null, kind: i.flags?.[MOD]?.fearKind ?? null,
      rating: num(i.system?.SL?.target), sl: num(i.system?.SL?.current) }));
}
function sizeOf(actor) {
  const n = Number(actor?.sizeNum);
  return Number.isFinite(n) && n > 0 ? n : E.SIZE_NUMS[actor?.system?.details?.size?.value] ?? 3;
}
const cond = (actor, id) => { try { return actor?.hasCondition?.(id) ?? null; } catch { return null; } };
const playerOf = (actor) => { try { return tests()?.windowOf?.(actor)?.name ?? playersOf(actor).find((u) => u.active)?.name ?? playersOf(actor)[0]?.name ?? null; } catch { return null; } };
const isPlayers = (actor) => !!actor && actor.type === "character" && !!isPC(actor);
// immune to Psychology now by a Resolve spend (#99 Build 2): until the end of the round its mark names, counted by the
// mark's own encounter (else the one on that map; none: while the mark stands). The trait is facts()'s.
export function resolveImmune(actor, scene = null) {
  const until = untilOf(actor, "psych");
  if (until == null) return false;
  const c = encounterOfMark(actor, "psych") ?? encounterOn(scene ?? actor?.token?.parent ?? G().scenes?.active);
  return !!E.immuneNow({ immuneUntil: until }, c?.round ?? null);
}
export const memoryOf = (scene) => scene?.getFlag?.("world", MEMORY) ?? scene?.flags?.world?.[MEMORY] ?? E.emptyMemory();
const setMemory = (scene, m) => scene?.setFlag?.("world", MEMORY, m);
export const encounterOn = (scene) => G().combats?.find?.((c) => c.scene?.id === scene?.id && c.started) ?? G().combats?.find?.((c) => c.scene?.id === scene?.id) ?? null;
const fightOn = (scene) => { const c = encounterOn(scene); return c && !c.getFlag?.("world", "counter") && !c.flags?.world?.counter ? c : null; };

// One token as psych-engine.js reads it.
export function facts(td, { combat = null, memory = null } = {}) {
  const a = td?.actor ?? null;
  const pc = isPlayers(a);
  const size = num(td?.parent?.grid?.size, 100);
  const im = traitOf(a, "immunity to psychology");
  const fearless = [...(a?.items ?? [])].filter((i) => i.type === "talent" && /^fearless\b/i.test(String(i.name ?? "")))
    .map((i) => (i.system?.specification?.value && !/\(/.test(i.name) ? `${i.name} (${i.system.specification.value})` : i.name));
  const fear = traitOf(a, "fear"), terror = traitOf(a, "terror"), swarm = !!traitOf(a, "swarm");
  const mem = memory ?? memoryOf(td?.parent);
  return {
    id: td.id, name: td.name, kind: kindOf(td), side: pc ? E.FRIENDLY : Math.sign(num(td.disposition, 0)), size: sizeOf(a),
    fear: fear ? Math.max(1, rating(fear)) : 0, terror: terror ? Math.max(1, rating(terror)) : 0,
    hidden: !!td.hidden, held: !!(td.getFlag?.("world", HOLD) ?? td.flags?.world?.[HOLD]),
    down: !a || !!cond(a, "dead") || !!cond(a, "unconscious") || !!globalThis.MalusNPC?.isGone?.(td) || !!globalThis.MalusNPC?.isOut?.(td),
    pc, player: pc ? playerOf(a) : null, away: pc && !!tests()?.playerAway?.(a),
    // a Resolve spend's mark (#99 Build 2), read by its own encounter's rounds, so the words carry its last round
    // (a Swarm ignores the Psychology rules, Core p. 342, and the Size trait's, its errata)
    swarm, immune: im ? "Immunity to Psychology" : swarm ? "a Swarm" : resolveImmune(a, td?.parent) ? E.immuneNow({ immuneUntil: untilOf(a, "psych") }) : null,
    fearless, afraid: fearsOf(a).map((f) => f.kind).filter(Boolean), overcame: mem?.overcame?.[E.memKey(a?.uuid)] ?? [],
    inTracker: !!combat?.combatants?.some?.((cb) => cb.tokenId === td.id),
    x: num(td.x), y: num(td.y), w: num(td.width, 1) * size, h: num(td.height, 1) * size,
  };
}
// every creature on the map; a vehicle has no mind to test, and is no creature whose Size causes Fear (Core p. 341)
export function sceneFacts(scene, combat = encounterOn(scene)) {
  const memory = memoryOf(scene);
  return [...(scene?.tokens ?? [])].filter((t) => t.actor && t.actor.type !== "vehicle").map((t) => facts(t, { combat, memory }));
}
// "Causes Terror 3 (trait)" for one token, the way a start works it out (status, cast and open's bring carry it)
export function causesOf(td) {
  const scene = td?.parent;
  const all = sceneFacts(scene);
  const me = all.find((t) => t.id === td.id);
  if (!me || me.side === E.FRIENDLY) return "";
  return E.causesFact(me, E.partySide(all).filter((t) => !t.hidden));
}
export function causesOn(scene) {
  const out = [];
  for (const td of scene?.tokens ?? []) { if (!td.actor) continue; const f = causesOf(td); if (f) out.push({ id: td.id, name: td.name, hidden: !!td.hidden, fact: f }); }
  return out;
}
// the Psychology traits and talents on a sheet, for status's one line a PC
export function psychTraits(actor) {
  const re = /^(?:animosity|hatred|prejudice|frenzy|fear|terror|fearless|immunity to psychology|afraid|phobia)\b/i;
  return [...(actor?.items ?? [])].filter((i) => ["trait", "talent", "psychology"].includes(i.type) && !i.system?.disabled && re.test(String(i.name ?? "")))
    .map((i) => (i.system?.specification?.value && !/\(/.test(i.name) ? `${i.name} (${i.system.specification.value})` : i.name));
}
// ---------------------------------------------------------------- for a Resolve spend (spend reminders #99 Build 2)
// this file's tests in the test engine (#90): a Fear's or a Terror's first Cool Test, and the side rules' Cool Tests
export const ASKERS = ["fear", "terror", "fear-near", "fear-close"];
export const owedOf = (actor) => { try { return ASKERS.flatMap((asker) => tests()?.owed?.({ actor, asker }) ?? []); } catch { return []; } };
export async function dropOwedOf(actor) {
  for (const asker of ASKERS) { try { await tests()?.dropOwed?.({ actor, asker }); } catch (e) { console.warn("Malus psychology | owed drop", e); } }
}
// the Psychology on a sheet that code does not play: immunity holds it off too, and the DM plays it
export const playedByDM = (actor) => psychTraits(actor).filter((t) => /^(animosity|hatred|prejudice|frenzy)\b/i.test(t));

// ---------------------------------------------------------------- telling the table and the DM
async function tableLine(text) {
  P.table = [...P.table, { at: Date.now(), text }].slice(-30);
  try { await globalThis.ChatMessage.create({ content: `<p>${esc(text)}</p>`, speaker: { alias: "Fear and Terror" }, flags: MACHINE }); }
  catch (e) { console.warn("Malus psychology | table line", e); }
}
const HEAD = "[Fear and Terror, from the DM Helper:";
const TAIL = "Already done by code: don't apply any of it again. Nobody typed this.]";
export const dmText = (lines) => `${HEAD} ${lines.filter(Boolean).join(" ")} ${TAIL}`;
async function tell(lines, scene, now = true) {
  const text = dmText(lines), mode = modeOfSpace(sceneSpace(scene));
  P.lines = [...P.lines, { at: Date.now(), mode, now, text }].slice(-30);
  if (P.quiet) return;
  try {
    await fetch(BRIDGE + "/round-end", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, mode, now: !!now }) });
  } catch (e) { console.warn("Malus psychology | couldn't reach the DM", e); }
}

// ---------------------------------------------------------------- Broken, by code
async function addBroken(actor, n, td = null) {
  const name = td?.name ?? actor?.name ?? "someone";
  try { await actor.addCondition("broken", Math.max(1, n)); }
  catch (e) { console.warn("Malus psychology | Broken", e); return `${name}: Broken ${n} could not be set (${String(e?.message ?? e).slice(0, 80)}): set it with "> Do: condition ${name}, Broken ${n}".`; }
  const has = cond(actor, "broken");
  const pc = isPlayers(actor);
  return E.brokenLimit({ name, n: num(has?.conditionValue, n) || n, pc, player: pc ? playerOf(actor) : null });
}

// ---------------------------------------------------------------- starting a Fear
// The system's own Fear, made as actor.applyFear makes it (its Extended Test item, the rating as its target, the
// source's name kept), without the window applyFear opens by itself in whichever window called it: the first Cool Test
// goes through the test engine instead.
async function makeFear(actor, { rating: r, sourceName, sourceKind }) {
  const base = G().wfrp4e?.config?.systemItems?.fear;
  if (!base) throw new Error("the system has no Fear item (game.wfrp4e.config.systemItems.fear)");
  const fear = globalThis.foundry.utils.duplicate(base);
  globalThis.foundry.utils.setProperty(fear, "system.SL.target", r);
  globalThis.foundry.utils.setProperty(fear, "flags.wfrp4e.fearName", sourceName || undefined);
  globalThis.foundry.utils.setProperty(fear, `flags.${MOD}`, { fearKind: sourceKind, fearRating: r });
  const [item] = await actor.createEmbeddedDocuments("Item", [fear], { condition: true });
  return item ?? null;
}
const fearGone = async (actor, itemId, ms = 1500) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (!actor.items.get(itemId)) return true; await sleep(100); }
  return !actor.items.get(itemId);
};
// -> {state: "owed" | "rolled" | "away" | "refused", overcame?, why?}
export async function startFear(actor, d) {
  if (isPlayers(actor) && tests()?.playerAway?.(actor)) return { state: "away" };
  let item;
  try { item = await makeFear(actor, d); } catch (e) { return { state: "refused", why: String(e?.message ?? e).slice(0, 120) }; }
  if (!item) return { state: "refused", why: "the Fear could not be put on the sheet" };
  const spec = { extended: item.id, difficulty: d.difficulty ?? "challenging", modifier: d.modifier ?? 0, why: `Fear ${d.rating}: ${d.sourceName}`,
    asker: "fear", data: { itemId: item.id, rating: d.rating, sourceName: d.sourceName, sourceKind: d.sourceKind, sceneId: d.sceneId ?? null, tokenId: d.tokenId ?? null },
    ...(d.scope ? { scope: d.scope } : {}) };
  const T = tests();
  if (!T?.giveTest) return { state: "refused", why: "the test engine is not loaded in this window (press F5 there)" };
  const r = await T.giveTest(actor, spec);
  if (r.state === "owed" || r.state === "away") return r;
  // an NPC's: rolled in the open. The system's Extended Test hands no test back, so the sheet says how it went: the
  // Fear's item is gone once its SL reached the rating
  const overcame = await fearGone(actor, item.id);
  if (overcame) await overcameIt(actor, d.sourceKind, d.sceneId);
  return { state: "rolled", overcame };
}
async function overcameIt(actor, kind, sceneId) {
  const scene = G().scenes?.get?.(sceneId) ?? actor?.token?.parent ?? G().scenes?.active;
  if (!scene || !kind || !actor?.uuid) return;
  try { await setMemory(scene, E.remember(memoryOf(scene), { overcame: { who: actor.uuid, kind } })); } catch (e) { console.warn("Malus psychology | memory", e); }
}
// the test engine's handler: a PC's first Cool Test against a Fear was rolled
async function onFearRolled({ entry, actor }) {
  const d = entry.data ?? {};
  const gone = await fearGone(actor, d.itemId);
  const who = String(entry.name ?? actor?.name ?? "").split(/\s*\(/)[0];
  if (gone) { await overcameIt(actor, d.sourceKind, d.sceneId); return `${who} overcame the Fear of ${d.sourceName} at once.`; }
  const f = fearsOf(actor).find((x) => x.id === d.itemId);
  return `${who} is afraid of ${d.sourceName} (${Math.max(0, f?.sl ?? 0)} of ${d.rating} SL): -1 SL against it, and a Cool Test to go closer. The round end tests it again.`;
}

// ---------------------------------------------------------------- starting a Terror
// -> {state: "owed" | "rolled" | "away" | "refused", broken?, text?}
export async function startTerror(actor, d) {
  const T = tests();
  if (!T?.giveTest) return { state: "refused", why: "the test engine is not loaded in this window (press F5 there)" };
  const r = await T.giveTest(actor, { skill: "Cool", difficulty: d.difficulty ?? "challenging", modifier: d.modifier ?? 0,
    why: `Terror ${d.rating}: ${d.sourceName}`, asker: "terror",
    data: { rating: d.rating, sourceName: d.sourceName, sourceKind: d.sourceKind, sceneId: d.sceneId ?? null, tokenId: d.tokenId ?? null, scope: d.scope ?? null },
    ...(d.scope ? { scope: d.scope } : {}) });
  if (r.state !== "rolled") return r;
  const after = await afterTerror(actor, d, r.result);
  return { state: "rolled", ok: !!r.result?.ok, broken: after.broken, text: after.text };
}
// A Terror's Cool Test is in: Broken on a fail, then the Fear at the same rating, pass or fail (Core p. 191). The
// Cool Test just rolled does not count toward that Fear; the Fear's own first test follows.
async function afterTerror(actor, d, result) {
  const td = actor?.token ?? null;
  const n = E.brokenFromTerror(d.rating, result);
  const parts = [];
  if (n) parts.push(await addBroken(actor, n, td));
  const f = await startFear(actor, d);
  const who = td?.name ?? String(actor?.name ?? "").split(/\s*\(/)[0];
  if (f.state === "owed") parts.push(`Then Fear ${d.rating} of ${d.sourceName}: its own Cool Test is owed.`);
  else if (f.state === "rolled") parts.push(f.overcame ? `Then Fear ${d.rating}: ${who} overcame it at once.` : `Then Fear ${d.rating}: ${who} is afraid of ${d.sourceName}.`);
  else if (f.state === "refused") parts.push(`The Fear ${d.rating} that follows could not start (${f.why}): start it with "> Do: fear ${d.rating}, ${d.sourceName}, on ${who}".`);
  return { broken: n, text: parts.join(" ") };
}
async function onTerrorRolled({ entry, actor, result }) {
  const d = entry.data ?? {};
  const after = await afterTerror(actor, { ...d, scope: d.scope ?? entry.scope ?? null }, result);
  const who = String(entry.name ?? actor?.name ?? "").split(/\s*\(/)[0];
  return `${result.ok ? `${who} held against the Terror: no Broken.` : ""} ${after.text}${result.ok ? "" : ` Ask ${playerOf(actor) ?? "their player"} what we see of ${who} (Rule Zero).`}`.trim();
}

// ---------------------------------------------------------------- a nerve tested by a blow or a shot (#153, #154)
// td: whose nerve; kind: psych-engine.js NERVES; by: the attacker's name; wounded: the shot wounded them (Unshakable: only
// then, Core p. 147). fight-nerve.js asks, in the table GM's window. -> the note for the DM's line, "" when they
// held, null when there is nothing for them to test
export async function nerve(td, kind, { by = "someone", wounded = false, scope = null, round = null } = {}) {
  const actor = td?.actor, n = E.NERVES[kind], T = tests();
  if (!actor || actor.type === "vehicle" || !n) return null;
  if (traitOf(actor, "construct")) return null;     // it has no Willpower, and never tests it (Core p. 339)
  if (kind === "powder" && !wounded && [...(actor.items ?? [])].some((i) => i.type === "talent" && /^unshakable\b/i.test(i.name))) return null;
  const why = n.why(by), what = `${n.test} (${why}, Core p. ${n.page}`;
  // the Round in its reason: a shot in each Round is a test of its own, not the one still owed
  const r = await (T?.giveTest?.(actor, { skill: "Cool", difficulty: n.difficulty, why: `${why}${round ? `, Round ${round}` : ""}`, asker: "nerve",
    data: { kind }, ...(scope ? { scope } : {}) })) ?? { state: "refused", why: "the test engine is not loaded" };
  if (r.state === "owed") return `${td.name} owes ${n.a} ${what}; a fail is Broken): it is in their player's window.`;
  if (r.state !== "rolled") return `${td.name}'s ${what}) was not given: ${r.state === "away" ? "no player of theirs is in the game" : r.why}.`;
  if (r.result.ok) return "";
  return `${td.name}'s nerve breaks: ${n.test}, ${r.result.roll} against ${r.result.target}, ${r.result.sl} SL (${why}, Core p. ${n.page}). ${await addBroken(actor, E.brokenFromNerve(kind, r.result), td)}`;
}
async function onNerveRolled({ entry, actor, result }) {
  const who = String(entry.name ?? actor?.name ?? "").split(/\s*\(/)[0].split(" ")[0], broken = E.brokenFromNerve(entry.data?.kind, result);
  if (!broken) return `${who} held their nerve: no Broken.`;
  return `${await addBroken(actor, broken, actor?.token ?? null)} Ask ${playerOf(actor) ?? "their player"} what we see of ${who} (Rule Zero).`;
}

// ---------------------------------------------------------------- Fear's side rules: the handlers
async function onNearRolled({ entry, actor, result }) {     // the source came closer: a fail is 1 Broken
  const who = String(entry.name ?? actor?.name ?? "").split(/\s*\(/)[0];
  if (result.ok) return `${who} stands as ${entry.data?.sourceName ?? "it"} comes closer.`;
  return await addBroken(actor, 1, actor?.token ?? null);
}
function onCloseRolled({ entry, actor, result }) {          // an afraid PC went closer: the DM says, the player chooses
  const who = String(entry.name ?? actor?.name ?? "").split(/\s*\(/)[0];
  const src = entry.data?.sourceName ?? "what they fear";
  if (result.ok) return `${who} may go closer to ${src} this turn.`;
  return `${who} cannot go closer to ${src} this turn (Core p. 190): say so, and ${playerOf(actor) ?? "their player"} picks another move. Code did not move the token.`;
}

// ---------------------------------------------------------------- running starts
const tokenOn = (scene, id) => scene?.tokens?.get?.(id) ?? null;
// starts: psych-engine.js listStarts or lineStart. One warning to the table for each, the drama for the Terrors, then
// each victim's test. -> the DM's lines, one a start.
export async function runStarts(scene, starts, { difficulty = "challenging", modifier = 0 } = {}) {
  const list = (starts ?? []).filter((s) => s.victims.length || s.away.length || s.immune.length);
  if (!list.length) return [];
  const combat = encounterOn(scene);
  const scope = combat ? `combat:${combat.id}` : null;
  let mem = memoryOf(scene);
  // 1. the warning, before any window: once an encounter for a kind of creature and what it causes
  for (const s of list) {
    const key = `${s.sourceKind}|${s.kind}|${s.rating}`;
    if (mem.warned?.includes(key)) continue;
    await tableLine(E.warning({ kind: s.kind, rating: s.rating, name: s.sourceName }));
    mem = E.remember(mem, { warned: [key] });
  }
  // 2. Terror's drama: an animation on each creature, one sting, once an encounter for a source
  const dr = E.drama(list, mem.met ?? []);
  if (dr.sting || dr.tokens.length) {
    try {
      const fx = globalThis.MalusEffects;
      for (const id of dr.tokens) { const td = tokenOn(scene, id); if (td && !td.hidden) fx?.terror?.(td); }
      if (dr.sting) fx?.sting?.(scene);
    } catch (e) { console.warn("Malus psychology | Terror's drama", e); }
    mem = E.remember(mem, { met: dr.met });
  }
  try { await setMemory(scene, mem); } catch (e) { console.warn("Malus psychology | memory", e); }
  // 3. the tests
  const names = Object.fromEntries([...(scene?.tokens ?? [])].map((t) => [t.id, t.name]));
  const out = [];
  for (const s of list) {
    const tested = [];
    for (const id of s.victims) {
      const td = tokenOn(scene, id), actor = td?.actor;
      if (!actor) continue;
      const d = { rating: s.rating, sourceName: s.sourceName, sourceKind: s.sourceKind, sceneId: scene.id, tokenId: s.sourceId, scope, difficulty, modifier };
      let r;
      try { r = s.kind === "terror" ? await startTerror(actor, d) : await startFear(actor, d); }
      catch (e) { console.warn("Malus psychology | start", e); r = { state: "refused", why: String(e?.message ?? e).slice(0, 100) }; }
      tested.push({ ...r, id });
      say(`${s.kind} ${s.rating} ${s.sourceName} -> ${td.name}: ${r.state}${r.broken ? `, Broken ${r.broken}` : ""}${r.overcame ? ", overcame" : ""}`);
    }
    let line = E.startLine(s, tested, names);
    // an NPC's Broken: its limit, and that it is the DM's to move
    for (const t of tested.filter((x) => x.state === "rolled" && x.broken)) line += ` ${E.brokenLimit({ name: names[t.id], n: t.broken })}`;
    out.push(line);
  }
  return out;
}

// ---------------------------------------------------------------- a fight's start, a joiner, a token shown
// combat.js: the part the "Combat started" message gains ("" for none). made: the combatants this line added, null
// for all of them.
export async function fightStart(combat, scene, made = null) {
  if (!scene || !combat) return "";
  const tokens = sceneFacts(scene, combat);
  const ids = made ? made.map((cb) => cb.tokenId).filter(Boolean) : null;
  let starts = E.listStarts(tokens, { fight: true, sources: ids, round: combat.round });
  if (ids) {     // a joiner also tests against what already stands there
    const more = E.listStarts(tokens, { fight: true, victims: ids, round: combat.round });
    const have = new Set(starts.map((s) => `${s.sourceKind}|${s.kind}|${s.rating}`));
    starts = [...starts, ...more.filter((s) => !have.has(`${s.sourceKind}|${s.kind}|${s.rating}`))];
  }
  return E.combatPart(await runStarts(scene, starts));
}
// a hidden token was shown (in a fight or under the round counter): the warning first, then its tests
async function onShown(td) {
  const scene = td.parent, combat = encounterOn(scene);
  if (!combat) return;                                    // outside an encounter the DM starts it by a line
  const starts = E.listStarts(sceneFacts(scene, combat), { fight: !!fightOn(scene), sources: [td.id], round: combat.round });
  const lines = await runStarts(scene, starts);
  if (lines.length) await tell(lines, scene);
}

// ---------------------------------------------------------------- the DM's line (do.js)
// a: psych-engine.js readLine's input. env: {scene, isPlayerToken}. -> "ok: ..." | "failed: ..." | "refused: ..."
export async function line(a, env = {}) {
  const scene = env.scene ?? null;
  if (!scene) return "failed: no map is up for the players";
  const L = E.readLine(a);
  if (L.error) return `failed: ${L.error}`;
  const all = [...(scene.tokens ?? [])].filter((t) => t.actor);
  const named = (name) => {
    const n = normName(name);
    const exact = all.filter((t) => normName(t.name) === n);
    const hits = exact.length ? exact : all.filter((t) => normName(t.name).startsWith(n));
    return hits;
  };
  if (L.op === "hold" || L.op === "free") {
    const hits = named(L.source);
    if (!hits.length) return `failed: no token "${L.source}" on "${scene.name}"`;
    for (const t of hits) await (L.op === "hold" ? t.setFlag("world", HOLD, true) : t.unsetFlag("world", HOLD));
    const who = E.listWords(hits.map((t) => t.name));
    return L.op === "hold" ? `ok: ${who} held: code starts no Fear or Terror from it until your line starts one or "> Do: fear free, ${hits[0].name}"`
      : `ok: ${who} is free: its Fear or Terror starts by itself at a fight's start, or by your line`;
  }
  const srcHits = named(L.source);
  const src = srcHits.find((t) => !t.hidden) ?? srcHits[0] ?? null;      // a token where there is one, else free words
  if (src?.hidden) return `refused: "${src.name}" is hidden from the players: nothing starts until it shows itself ("> Do: show ${src.name}" first)`;
  if (src && (src.getFlag?.("world", HOLD) ?? src.flags?.world?.[HOLD])) await src.unsetFlag("world", HOLD);   // the line lifts the hold
  const combat = encounterOn(scene);
  const tokens = sceneFacts(scene, combat);
  let victims = null;
  if (L.on) {
    victims = [];
    for (const name of L.on) {
      const hits = named(name);
      if (!hits.length) return `failed: no token "${name}" on "${scene.name}" to test`;
      for (const h of hits) { const f = tokens.find((t) => t.id === h.id); if (f) victims.push(f); }
    }
  }
  const start = E.lineStart({ kind: L.kind, rating: L.rating, source: src ? tokens.find((t) => t.id === src.id) : null, sourceName: L.source,
    tokens, victims, round: combat?.round ?? null });
  if (!start.victims.length && !start.away.length && !start.immune.length) return `ok: ${E.startLine(start, [], {})}`;
  const lines = await runStarts(scene, [start], { difficulty: L.difficulty, modifier: L.modifier });
  return `ok: ${lines.join(" ")}`;
}

// ---------------------------------------------------------------- the -1 SL (fight.js, panel.js)
// What code adds to the SL of actor's roll against the token target: -1 when actor fears target's kind and the system
// will not take it itself; else 0. {sl, why}
export function slFix(actor, targetTd) {
  if (!actor || !targetTd || resolveImmune(actor, targetTd.parent)) return { sl: 0, why: "" };
  const sl = E.slAgainst(fearsOf(actor), { kind: kindOf(targetTd), name: targetTd.name }, { systemTakes: SYSTEM_TAKES_SL });
  return { sl, why: sl ? `-1 SL Fear of ${targetTd.name}'s kind` : "" };
}

// A roll's context with that -1 SL in it (panel.js's wrapper of setupWeapon, fight.js's trait attacks): the first
// target the context names, else the first this window's user has targeted. The context is handed back unchanged
// when nothing applies.
export function withFear(actor, context = {}) {
  try {
    const t = context?.targets?.[0] ?? [...(G().user?.targets ?? [])][0] ?? null;
    const td = t?.document ?? t ?? null;
    const fix = slFix(actor, td?.actor ? td : null);
    if (!fix.sl) return context;
    say(`${actor?.name}: ${fix.why}`);
    return { ...context, fields: { ...(context.fields ?? {}), slBonus: num(context.fields?.slBonus) + fix.sl } };
  } catch (e) { console.warn("Malus psychology | the -1 SL", e); return context; }
}

// ---------------------------------------------------------------- Fear's side rules, when a token moves
const places = new Map();            // token id -> its box where it last stood
const moving = new Map();            // token id -> {from, timer}: a walk under way
const tested = new Set();            // NPC token ids whose "> Move:" was tested before it began (beforeMove)
// Where a token stands is its stored place (_source), not td.x: in a window nobody sees (the table's, covered) a walk's
// td.x stayed one move behind (PC step, run 5). A move's own change is the newest word of all.
const boxOf = (td, at = null) => { const s = num(td?.parent?.grid?.size, 100);
  return { x: num(at?.x ?? td?._source?.x ?? td.x), y: num(at?.y ?? td?._source?.y ?? td.y), w: num(td.width, 1) * s, h: num(td.height, 1) * s }; };
function onMove(td, changes = null) {
  const now = boxOf(td, changes), was = places.get(td.id);
  places.set(td.id, now);
  if (isTable()) say(`${td.name} moved${was ? "" : " (no place known before)"}${encounterOn(td.parent) ? "" : ", no encounter on its map"}`);
  if (!was || !isTable() || !encounterOn(td.parent)) return;
  const m = moving.get(td.id);
  if (m) clearTimeout(m.timer);
  const from = m?.from ?? was;
  moving.set(td.id, { from, timer: setTimeout(() => { moving.delete(td.id); moved(td, from, places.get(td.id)).catch((e) => console.warn("Malus psychology | a move", e)); }, MOVE_QUIET_MS) });
}
// One move, ended. from: the box it started in; to: the box it ended in (the last change's), else where it stands.
export async function moved(td, from, to = null) {
  const scene = td.parent, actor = td.actor;
  if (!scene || !actor || td.hidden) return;
  const combat = encounterOn(scene);
  const scope = combat ? `combat:${combat.id}` : null;
  const after = to ?? boxOf(td), kind = kindOf(td);
  const lines = [];
  const T = tests();
  say(`${td.name} ended a move: from ${Math.round(from.x)},${Math.round(from.y)} to ${Math.round(after.x)},${Math.round(after.y)}; its own Fears: ${fearsOf(actor).length}`);
  // 1. the source came closer to someone afraid of its kind: a Challenging Cool Test or 1 Broken, once a move
  for (const o of scene.tokens ?? []) {
    if (o.id === td.id || !o.actor || o.hidden || !fearsOf(o.actor).some((f) => f.kind === kind) || resolveImmune(o.actor, scene)) continue;
    if (cond(o.actor, "dead") || cond(o.actor, "unconscious") || !E.nearer(from, after, boxOf(o))) continue;
    const r = await T?.giveTest?.(o.actor, { skill: "Cool", difficulty: "challenging", why: `${td.name} comes closer (Fear)`, asker: "fear-near",
      data: { sourceName: td.name, sourceKind: kind, sceneId: scene.id }, ...(scope ? { scope } : {}) });
    if (!r) continue;
    if (r.state === "owed") lines.push(`${td.name} came closer to ${o.name}, who fears it: ${o.name} owes a Challenging Cool Test (a fail is 1 Broken).`);
    else if (r.state === "away") lines.push(`${td.name} came closer to ${o.name}, who fears it: not tested (no player of theirs in the game).`);
    else if (r.state === "rolled") lines.push(r.result.ok ? `${td.name} came closer to ${o.name}, who fears it: ${o.name} held.` : `${td.name} came closer to ${o.name}, who fears it: ${await addBroken(o.actor, 1, o)}`);
  }
  // 2. an afraid character went closer to what it fears. A PC's test opens at once and the DM gets the result; the
  //    token stays where its player put it. An NPC moved closer is tested here too, after the fact (a "> Move:" at a
  //    feared token is tested first, npc.js beforeMove): on a fail the DM moves it back.
  const mine = resolveImmune(actor, scene) ? [] : fearsOf(actor);   // immune by Resolve: no side rule while it lasts
  if (mine.length) {
    const feared = [...(scene.tokens ?? [])].filter((o) => o.id !== td.id && o.actor && !o.hidden && mine.some((f) => f.kind === kindOf(o)) && E.nearer(from, after, boxOf(o)));
    const src = feared[0];
    say(`${td.name} fears ${mine.map((f) => f.name ?? f.kind).join(", ")}: nearer to ${src?.name ?? "none of them"}`);
    if (src && (isPlayers(actor) || !tested.has(td.id))) {
      const r = await T?.giveTest?.(actor, { skill: "Cool", difficulty: "challenging", why: `going closer to ${src.name} (Fear)`, asker: "fear-close",
        data: { sourceName: src.name, sourceKind: kindOf(src), sceneId: scene.id }, ...(scope ? { scope } : {}) });
      say(`${td.name}'s Cool Test to go closer: ${r?.state ?? "no answer"}${r?.why ? ` (${r.why})` : ""}`);
      if (r?.state === "owed") lines.push(`${td.name} moved closer to ${src.name}, whom they fear: the Challenging Cool Test is open for ${playerOf(actor) ?? "their player"}; its result follows. The token stays where it was put.`);
      else if (r?.state === "rolled") lines.push(r.result.ok ? `${td.name} moved closer to ${src.name}, which it fears: it passed its Cool Test and may.`
        : `${td.name} moved closer to ${src.name}, which it fears, and failed its Cool Test (Core p. 190): it may not close this turn. Move it back ("> Move:").`);
    }
    tested.delete(td.id);
  }
  if (lines.length) await tell(lines, scene, false);
}
// npc.js, before a "> Move:" walks an afraid NPC at a token of the kind it fears: tested by code first, in the open.
// -> null (go), or why the move is refused.
export async function beforeMove(scene, td, toName) {
  const actor = td?.actor;
  if (!actor || isPlayers(actor) || !encounterOn(scene)) return null;
  const mine = fearsOf(actor);
  if (!mine.length) return null;
  const n = normName(toName);
  const at = [...(scene.tokens ?? [])].find((o) => o.id !== td.id && o.actor && !o.hidden && mine.some((f) => f.kind === kindOf(o))
    && (normName(o.name) === n || normName(o.name).startsWith(n)));
  if (!at) return null;
  const r = await tests()?.rollNPC?.(actor, { skill: "Cool", difficulty: "challenging", why: `going closer to ${at.name} (Fear)` });
  if (r?.state !== "rolled") return null;
  if (r.result.ok) { tested.add(td.id); return null; }
  return `${td.name} fears ${at.name} and failed its Cool Test to go closer (${r.result.roll} against ${r.result.target}, Core p. 190): it may not close this turn`;
}

// ---------------------------------------------------------------- hooks
// the system's own "Fear & Terror" whisper at a fight's start is dropped before it is made: nobody presses its links,
// and code has started each one
function dropWhisper(doc) {
  try {
    if (lc(doc?.speaker?.alias) !== "fear & terror") return true;
    if (!/@(?:Fear|Terror)\[/.test(String(doc.content ?? ""))) return true;
    say("dropped the system's Fear & Terror whisper");
    return false;
  } catch { return true; }
}
function onUpdateToken(td, changes) {
  try {
    if ("x" in changes || "y" in changes) onMove(td, changes);
    if ("hidden" in changes && changes.hidden === false && isTable()) onShown(td).catch((e) => console.warn("Malus psychology | a token shown", e));
  } catch (e) { console.warn("Malus psychology | token", e); }
}
// an encounter's end ends its memory (who overcame what, which Terrors showed)
async function onCombatEnd(c) {
  try {
    if (!isTable()) return;
    const scene = c?.scene;
    if (scene?.getFlag?.("world", MEMORY)) await scene.unsetFlag("world", MEMORY);
  } catch (e) { console.warn("Malus psychology | an encounter's end", e); }
}
// a Fear overcome at a round's end (its item deletes itself): remembered for the encounter
function onDeleteItem(item) {
  try {
    if (!isTable() || item?.type !== "extendedTest" || !item.flags?.[MOD]?.fearKind) return;
    if (num(item.system?.SL?.current) < num(item.system?.SL?.target)) return;      // taken off by hand, not overcome
    const actor = item.parent;
    overcameIt(actor, item.flags[MOD].fearKind, actor?.token?.parent?.id ?? G().scenes?.active?.id);
  } catch (e) { console.warn("Malus psychology | a Fear gone", e); }
}

// ---------------------------------------------------------------- the PC step's test (dm-kit/build-test/psychology)
const RUNS = {
  state: () => ({ build: BUILD, user: G().user.name, table: isTable(), lines: P.lines, tableLines: P.table, log: P.log,
    systemTakesSl: SYSTEM_TAKES_SL }),
  reset: () => { P.lines = []; P.table = []; P.log = []; return true; },
  quiet: (on) => { P.quiet = !!on; return P.quiet; },
  line: (a) => line(a ?? {}, { scene: G().scenes?.active }),
  causes: () => causesOn(G().scenes?.active),
  forced: (list) => { const T = tests(); if (T) T.forced = [...(list ?? [])]; return T?.forced?.length ?? 0; },   // the next NPC rolls' d100
  combat: (cmd) => globalThis.MalusCombat?.line?.(String(cmd)),                    // a "> Combat:" line run here, its note back
  fx: () => ({ plays: (globalThis.MalusEffects?.plays ?? []).filter((r) => r.kind === "terror" || r.kind === "sting"), stings: globalThis.MalusEffects?.stings ?? [] }),
  mute: (on) => { if (globalThis.MalusEffects) globalThis.MalusEffects.mute = !!on; return !!on; },
  memory: () => memoryOf(G().scenes?.active),
};
const asked = new Map();
export async function ask(run, args) {
  if (isTable()) return RUNS[run](args);
  const id = Math.random().toString(36).slice(2);
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { asked.delete(id); reject(new Error("the table's window did not answer (is it reloaded since the push?)")); }, 60000);
    asked.set(id, (r) => { clearTimeout(t); asked.delete(id); r.error ? reject(new Error(r.error)) : resolve(r.value); });
    G().socket.emit(`module.${MOD}`, { psychAsk: { id, run, args, from: G().user.id } });
  });
}
async function onAsk(q) {
  if (!isTable() || !G().users.get(q?.from)?.isGM || !RUNS[q.run]) return;
  let reply;
  try { reply = { value: await RUNS[q.run](q.args) }; } catch (e) { reply = { error: String(e?.message ?? e) }; }
  G().socket.emit(`module.${MOD}`, { psychReply: { id: q.id, to: q.from, ...reply } });
}

// ---------------------------------------------------------------- start
let started = false;
export function initPsych() {
  if (started) return;
  started = true;
  const H = globalThis.Hooks, T = tests();
  // by name, in every window: the table GM's runs them when an owed test is rolled
  T?.onResult?.("fear", onFearRolled);
  T?.onResult?.("terror", onTerrorRolled);
  T?.onResult?.("fear-near", onNearRolled);
  T?.onResult?.("nerve", onNerveRolled);
  T?.onResult?.("fear-close", onCloseRolled);
  H.on("preCreateChatMessage", dropWhisper);
  G().socket.on(`module.${MOD}`, (msg) => {
    if (msg?.psychAsk) onAsk(msg.psychAsk);
    if (msg?.psychReply?.to === G().user.id) asked.get(msg.psychReply.id)?.(msg.psychReply);
  });
  globalThis.MalusPsych = Object.assign(P, { ask, line, fightStart, causesOf, causesOn, psychTraits, slFix, withFear, beforeMove, moved, facts, sceneFacts,
    fearsOf, startFear, startTerror, nerve, runStarts, memoryOf, isTable, owedOf, dropOwedOf, playedByDM, engine: E });
  if (!G().user?.isGM) return;
  H.on("updateToken", onUpdateToken);
  H.on("createToken", (td) => places.set(td.id, boxOf(td)));
  H.on("deleteCombat", onCombatEnd);
  H.on("deleteItem", onDeleteItem);
  for (const s of G().scenes ?? []) for (const t of s.tokens ?? []) places.set(t.id, boxOf(t));
  console.log(`Malus psychology | ready (${BUILD})`);
}
