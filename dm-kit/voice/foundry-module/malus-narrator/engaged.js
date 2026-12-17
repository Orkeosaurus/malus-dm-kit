// Malus Engaged status (2026-12-13, issue #85 Build 1, brief project-files/briefs/engaged-status.md).
// The table already keeps the book's record of who is Engaged with whom (npc.js, flag world.malusEngaged on the
// Combat: a melee attack this Round or last, Core p. 159). This file shows that record as the WFRP4e system's own
// "engaged" status on the tokens, and takes the DM's rulings on it:
//   - syncEngaged(): one pass on the table GM's window. Who is Engaged now (npc-rules.js engagedPairs: the record, in
//     reach, nobody who is down) against who carries the status; only the difference is changed, with the system's own
//     actor.addCondition("engaged") and removeCondition("engaged"). Code owns the icon (decision 3): a hand's click
//     that disagrees with the record is put back by the pass that click itself starts.
//   - syncSoon(): the pass, gathered a moment later, after a melee attack (the record changes on the Combat), a token
//     of a fight's scene moving, appearing or going, the tracker's Round or Turn, a combatant defeated, joining or
//     leaving, Dead or Unconscious gained or lost, a ruling, a fight ending, the setting, and the world loading.
//   - engagedLine(): the DM's "> Do: engaged <A> with <B>" and "> Do: not engaged <A>[ with <B>]" (do.js runs them).
//   - Build 2 (2026-12-17): outnumberFor(), outnumberedOf() and roundEndMelee() answer what the count feeds: the +20
//     and +40 to hit (fight.js afterSetup), the Round-end Advantage loss (fight.js), Swarm's and Unstable's Round-end
//     Wounds (round-end.js) and the turn sheet's words (npc.js). They read the record, not the status.
// The world setting malus-narrator.engagedStatus (default on) turns this build off: no status anywhere, and the rules
// of this build that read it (fight.js: no bow shot from inside a melee, the opposed Pistol shot; round-end.js: no
// rally test for the Engaged) stand back. The record and everything built on it before carry on.
// Engaged is the system's marker, not one of the book's Conditions (Core pp. 167-169): fight.js advantageLoss,
// watch.js, round-end.js and do.js skip it.
// Campaign-neutral: no campaign, map, PC or player name in this file. Tests: tools/test/engaged.test.mjs (this file
// with a small Foundry), tools/test/npc-rules.test.mjs (the set); the real check is dm-kit/build-test/engaged/.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import * as R from "./npc-rules.js";
import { ENGAGED, FLAG, engagedRecord, fightOn, inReach, gap, isGone, isDown, isPCToken, tableGM } from "./npc.js";
import { isFight } from "./rounds-engine.js";

export const BUILD = "engaged-status 2026-12-17 b2 (outnumbering, Swarm, Unstable)";
const MOD = "malus-narrator";
export const SETTING = "engagedStatus";
export const STATUS = "engaged";
export const PASS_MS = 250;      // the changes of one moment are gathered into one pass
const G = () => globalThis.game;
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

export function registerEngagedSettings() {
  G().settings.register(MOD, SETTING, {
    name: "Show who is Engaged on the tokens",
    hint: "Code puts the system's Engaged status on fighters who are in a melee (a melee attack this Round or last, still in reach) and takes it off again. With it on, an Engaged character cannot shoot a bow or crossbow (Pistols fire), and a Broken fighter who is Engaged is not offered a rally test.",
    scope: "world", config: true, type: Boolean, default: true,
    onChange: () => { try { syncSoon(); } catch {} },
  });
}
export function statusOn() { try { return G().settings.get(MOD, SETTING) !== false; } catch { return true; } }
export const hasStatus = (actor) => { try { return !!(actor?.statuses?.has?.(STATUS) || actor?.hasCondition?.(STATUS)); } catch { return false; } };

// ---------------------------------------------------------------- who is Engaged now
const sceneOf = (c) => c?.scene ?? G()?.scenes?.get?.(c?.sceneId) ?? null;
const fights = () => [...(G()?.combats ?? [])].filter((c) => isFight(c) && sceneOf(c));
const nameOf = (td) => (isPCToken(td) ? String(td?.name ?? "").split(/\s*\(/)[0].trim() || td?.name : td?.name) ?? "someone";
// The Engaged pairs of a fight, as token ids: the record, in reach, neither put away nor down
// (round: the Round to read the record at, for a Round's end read after the tracker moved on; default the Combat's)
export function pairsOf(combat, { round = null } = {}) {
  const scene = sceneOf(combat);
  if (!combat || !scene) return [];
  const toks = new Map([...(scene.tokens ?? [])].filter((t) => !isGone(t)).map((t) => [t.id, t]));
  const down = [...toks.values()].filter((t) => isDown(t)).map((t) => t.id);
  return R.engagedPairs({ record: engagedRecord(combat), round: round == null ? num(combat.round) : num(round), down,
    inReach: (a, b) => toks.has(a) && toks.has(b) && inReach(toks.get(a), toks.get(b)) });
}
// the same in words, for a ruling's answer and the PC test
export function engagedWords(combat) {
  const scene = sceneOf(combat);
  return R.engagedWords(pairsOf(combat), (id) => nameOf(scene?.tokens?.get?.(id)));
}

// ---------------------------------------------------------------- what the count feeds (Build 2: Core pp. 162, 164, 342, 343)
// These read the record only, so they answer in any window (a player's own roll too) and with the status switched off.
// Outnumbering for an attack on `target` (a token) by `attacker` (a token, who counts itself when it is just joining):
// -> {f, a, ratio: 0 | 2 | 3, bonus, by: [names of those on the attacker's side]}, or null with no fight on that map
export function outnumberFor(target, attacker = null) {
  const scene = target?.parent, c = fightOn(scene);
  if (!c || !target?.id || isGone(target)) return null;
  const o = R.outnumbering({ pairs: pairsOf(c), target: target.id, attacker: attacker?.id ?? null });
  return { ...o, by: o.f.map((id) => nameOf(scene.tokens.get(id))) };
}
// Who ends a Round outnumbered: [{id (a token's), name, ratio, by: [names]}]
export function outnumberedOf(combat, { round = null } = {}) {
  const scene = sceneOf(combat);
  if (!combat || !scene) return [];
  return R.outnumberedAll(pairsOf(combat, { round })).map((o) => ({ id: o.id, name: nameOf(scene.tokens.get(o.id)), ratio: o.ratio, by: o.f.map((id) => nameOf(scene.tokens.get(id))) }));
}
// Does the system's own trait item already act at a Round's end (a script with that trigger on one of its effects)?
// Then code stands back for that creature (Dustin's decision 7).
const scriptsOf = (e) => [...(e?.system?.scriptData ?? e?.flags?.wfrp4e?.scriptData ?? [])];
export const actsAtRoundEnd = (item) => { try { return [...(item?.effects ?? [])].some((e) => scriptsOf(e).some((sc) => /^end(?:Round|Combat)$/i.test(String(sc?.trigger ?? "")))); } catch { return false; } };
const traitOf = (actor, re) => [...(actor?.items ?? [])].find((i) => i.type === "trait" && !i.system?.disabled && re.test(i.name)) ?? null;
// Swarm and Unstable at a Round's end, as facts: the Wounds each fighter loses, nothing changed here.
// -> {swarm: [{id, name, n}], unstable: [{id, name, n, of: name}], system: [names of creatures whose own trait acts]}
export function roundEndMelee(combat, { round = null } = {}) {
  const scene = sceneOf(combat), out = { swarm: [], unstable: [], system: [] };
  if (!combat || !scene) return out;
  const pairs = pairsOf(combat, { round }), ids = R.engagedSet(pairs);
  const swarms = [], unstable = [], advantage = {};
  for (const id of ids) {
    const td = scene.tokens.get(id), a = td?.actor;
    advantage[id] = num(a?.system?.status?.advantage?.value);
    for (const [re, into] of [[/^swarm\b/i, swarms], [/^unstable\b/i, unstable]]) {
      const t = traitOf(a, re);
      if (!t) continue;
      if (actsAtRoundEnd(t)) out.system.push(`${nameOf(td)} (${t.name})`); else into.push(id);
    }
  }
  const name = (id) => nameOf(scene.tokens.get(id));
  out.swarm = R.swarmLosses({ pairs, swarms }).map((x) => ({ ...x, name: name(x.id) }));
  out.unstable = R.unstableLosses({ pairs, unstable, advantage }).map((x) => ({ ...x, name: name(x.id), of: name(x.of) }));
  return out;
}

// ---------------------------------------------------------------- the pass
const state = { build: BUILD, passes: 0, last: null, log: [] };
const changing = new Set();   // actor uuids whose status code is changing right now: code's own, not a hand's
const sweep = new Set();      // scene ids to look through once more (a fight that ended there, the world's load)
let timer = null, running = false, again = false;
const say = (what) => { state.log = [...state.log, { at: Date.now(), what }].slice(-40); };

// an unlinked token's own effects, read without making its actor (the load's sweep of every scene)
function deltaHas(td) {
  try { return [...(td?.delta?.effects ?? [])].some((e) => e?.statuses?.has?.(STATUS) || [...(e?.statuses ?? [])].includes(STATUS)); } catch { return false; }
}
// The actors that should carry the status, and the ones that do (among the world's actors, the fights' scenes and the
// scenes to sweep): {want: Map uuid -> actor, have: Map uuid -> actor}
export function reckon({ all = false } = {}) {
  const want = new Map(), have = new Map();
  const key = (a) => a?.uuid ?? a?.id;
  const look = (a) => { if (a && hasStatus(a)) have.set(key(a), a); };
  const scenes = new Map();
  if (statusOn()) {
    for (const c of fights()) {
      const scene = sceneOf(c);
      scenes.set(scene.id, scene);
      for (const id of R.engagedSet(pairsOf(c))) { const a = scene.tokens.get(id)?.actor; if (a) want.set(key(a), a); }
    }
  } else for (const c of fights()) scenes.set(sceneOf(c).id, sceneOf(c));
  for (const id of sweep) { const s = G()?.scenes?.get?.(id); if (s) scenes.set(s.id, s); }
  const active = G()?.scenes?.active;
  if (active) scenes.set(active.id, active);
  for (const a of G()?.actors ?? []) look(a);
  for (const s of scenes.values()) for (const t of s.tokens ?? []) look(t.actor);
  if (all) {   // the world's load: every other scene's unlinked tokens, by their own stored effects
    for (const s of G()?.scenes ?? []) {
      if (scenes.has(s.id)) continue;
      for (const t of s.tokens ?? []) if (!t.actorLink && deltaHas(t)) look(t.actor);
    }
  }
  return { want, have };
}

// One pass: the status put on those who are Engaged and lack it, taken off those who carry it and are not.
// -> {on, added: [names], removed: [names], engaged: [names]}
export async function syncEngaged({ all = false } = {}) {
  if (!tableGM()) return null;
  const { want, have } = reckon({ all });
  sweep.clear();
  const { add, remove } = R.statusDiff([...want.keys()], [...have.keys()]);
  const out = { on: statusOn(), added: [], removed: [], engaged: [...want.values()].map((a) => a.name).sort() };
  const change = async (id, actor, on) => {
    changing.add(id);
    try {
      if (on) await actor.addCondition(STATUS); else await actor.removeCondition(STATUS);
      (on ? out.added : out.removed).push(actor.name);
    } catch (e) { console.warn("Malus Engaged | status", actor?.name, e); }
    finally { changing.delete(id); }
  };
  for (const id of add) await change(id, want.get(id), true);
  for (const id of remove) await change(id, have.get(id), false);
  state.passes++;
  state.last = { at: Date.now(), ...out };
  if (out.added.length || out.removed.length) say(`on: ${out.added.join(", ") || "-"}; off: ${out.removed.join(", ") || "-"}`);
  return out;
}
async function pass(opts) {
  if (running) { again = true; return; }
  running = true;
  try { await syncEngaged(opts); } catch (e) { console.warn("Malus Engaged | pass", e); }
  finally {
    running = false;
    if (again) { again = false; syncSoon(); }
  }
}
export function syncSoon(opts) {
  if (!tableGM()) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { timer = null; pass(opts); }, PASS_MS);
}
// a pass now, awaited (a ruling's answer says who is Engaged afterwards)
export async function syncNow() {
  if (timer) { clearTimeout(timer); timer = null; }
  for (let i = 0; i < 40 && running; i++) await new Promise((r) => setTimeout(r, 50));
  running = true;
  try { return await syncEngaged(); } finally { running = false; }
}

// ---------------------------------------------------------------- the DM's rulings (decision 3)
// "> Do: engaged <A> with <B>" (a: {aId, bId}) and "> Do: not engaged <A>[ with <B>]" (a: {aId, bId?, off: true}).
// -> "ok: ...", "refused: ..." or "failed: ..."
export async function engagedLine(a, { scene } = {}) {
  const c = fightOn(scene);
  if (!c && a?.off) return `ok: no fight is running on "${scene?.name ?? "this map"}": nobody is Engaged`;
  if (!c) return `refused: no fight is running on "${scene?.name ?? "this map"}": Engaged is a fight's record (Core p. 159)`;
  const A = scene.tokens.get(a?.aId), B = a?.bId ? scene.tokens.get(a.bId) : null;
  if (!A || (a?.bId && !B)) return "failed: no such token on the fight's map";
  if (B && A.id === B.id) return `refused: ${A.name} cannot be Engaged with itself`;
  const after = async () => { const r = await syncNow(); return `Engaged now: ${engagedWords(c)}${r && !r.on ? " (the Engaged status is switched off in this world: no icon is shown)" : ""}`; };
  if (a.off) {
    const { record, gone } = R.forgetPairs(engagedRecord(c), A.id, B?.id ?? null);
    if (gone) await writeRecord(c, record);
    return `ok: ${A.name} ${B ? `and ${B.name} are not Engaged with each other` : "is Engaged with nobody"}${gone ? "" : " (the record had nothing to take out)"}. Their next melee attack makes them Engaged again. ${await after()}`;
  }
  if (!B) return 'failed: write it as "engaged <A> with <B>"';
  for (const t of [A, B]) if (isDown(t)) return `refused: ${t.name} is down (defeated, Dead or Unconscious): a fighter who is down is Engaged with nobody`;
  if (!inReach(A, B)) {
    const y = Math.round(gap(A, B) * 10) / 10;
    return `refused: ${A.name} and ${B.name} are not in reach of each other (${y} yd between them; in reach is a neighbouring square, or 2 yd on a map without squares). Move one of them first`;
  }
  await writeRecord(c, R.noteMelee(engagedRecord(c), A.id, B.id, num(c.round)));
  return `ok: ${await after()}`;
}
// the whole record written (setFlag merges, so a pair taken out is deleted by Foundry's "-=" key)
async function writeRecord(c, record) {
  const old = engagedRecord(c), out = { ...record };
  for (const k of Object.keys(old)) if (!(k in out)) out[`-=${k}`] = null;
  await c.setFlag("world", ENGAGED, out);
}

// ---------------------------------------------------------------- hooks (the table GM's window does the work)
const effectActor = (e) => (e?.parent?.documentName === "Actor" ? e.parent : null);
const DOWN = ["dead", "unconscious"];
function onEffect(e) {
  const a = effectActor(e);
  if (!a || !tableGM()) return;
  const st = [...(e.statuses ?? [])];
  if (st.includes(STATUS)) { if (!changing.has(a.uuid ?? a.id)) { say(`a hand's change on ${a.name}`); syncSoon(); } return; }
  if (st.some((s) => DOWN.includes(s))) syncSoon();
}
const has = (o, path) => { try { return globalThis.foundry?.utils?.hasProperty?.(o, path) ?? false; } catch { return false; } };
export function initEngaged() {
  const api = { syncEngaged, syncSoon, syncNow, engagedLine, engagedPairs: pairsOf, engagedWords, engagedStatusOn: statusOn,
    hasEngagedStatus: hasStatus, outnumberFor, outnumberedOf, roundEndMelee, engagedState: () => ({ ...state, on: statusOn(), changing: [...changing] }) };
  if (globalThis.MalusNPC) Object.assign(globalThis.MalusNPC, api);
  globalThis.MalusEngaged = { BUILD, ...api };
  const H = globalThis.Hooks;
  if (!H || !G()?.user?.isGM) return;
  H.on("updateCombat", () => syncSoon());                       // the record, the Round, the Turn, a start
  H.on("deleteCombat", (c) => { const s = c?.scene?.id ?? c?.sceneId; if (s) sweep.add(s); syncSoon(); });
  for (const ev of ["createCombatant", "updateCombatant", "deleteCombatant"]) H.on(ev, () => syncSoon());
  H.on("updateToken", (td, ch) => { if ("x" in ch || "y" in ch || "hidden" in ch || has(ch, `flags.world.${FLAG}`)) syncSoon(); });
  H.on("createToken", () => syncSoon());
  H.on("deleteToken", () => syncSoon());
  for (const ev of ["createActiveEffect", "deleteActiveEffect"]) H.on(ev, onEffect);
  if (tableGM()) syncSoon({ all: true });                       // the world's load: a status left with no fight running goes
  console.log(`Malus Engaged | ready (${BUILD})`);
}
