// Fights by code (fight.js), a part: Advantage at the end of a Round, and all of it lost on a Condition or Wounds.
// fight.js holds the map of the parts and passes on what other files import.
import { condsOf, raised, loseAllAdvantage } from "./round-end-engine.js";
import { isFight } from "./rounds-engine.js";                 // the round counter (#75 Build 2) is no fight: the engine stays off
import { clearStaleOppose } from "./fight-attack.js";
import { decayAtRoundEnd, outnumberedLost, OUTNUMBERED, advantageAfterLoss } from "./fight-rules.js";
import { advOf, gained, advSeen, lastRound, G, wounds } from "./fight-table.js";

// -------- Advantage at round end, and stale flags when a fight ends
export function noteAdvantage(actor) {
  if (!actor?.uuid) return;
  const v = advOf(actor), was = advSeen.get(actor.uuid);
  // a fighter not seen before held none (a fight starts at 0): the DM's "> Do: advantage ..., +1" as a fighter's first
  // change this fight is a gain too, and is not taken back at the Round's end (#86)
  if (v > (was ?? 0)) gained.add(actor.uuid);
  advSeen.set(actor.uuid, v);
}
export async function onCombatUpdate(c, changed) {
  if (!("round" in (changed ?? {}))) return;
  const was = c.previous?.round ?? lastRound.get(c.id);
  lastRound.set(c.id, c.round);
  if (was === undefined || !(c.round > was)) { gained.clear(); return; }
  // who ended that Round outnumbered (#85 Build 2): read at the Round that ended, the tracker has moved on
  let odds = [];
  try { odds = globalThis.MalusNPC?.outnumberedOf?.(c, { round: was }) ?? []; } catch (e) { console.warn("Malus fight | outnumbered", e); }
  const list = c.combatants.map((cb) => ({ id: cb.actor?.uuid, adv: advOf(cb.actor), defeated: cb.isDefeated ?? cb.defeated, actor: cb.actor,
    tokenId: cb.tokenId, outnumbered: odds.find((x) => x.id === cb.tokenId) ?? null }));
  const lost = decayAtRoundEnd(list, gained);
  for (const id of lost) {
    const a = list.find((x) => x.id === id)?.actor;
    try { await a?.modifyAdvantage(-1); } catch {}
  }
  // the Round-end line (round-end.js, maybe another GM's window) names those whose point went while outnumbered
  const named = outnumberedLost(list, lost).map((id) => list.find((x) => x.id === id)).map((x) => ({ id: x.tokenId, ratio: x.outnumbered.ratio }));
  try { if (named.length || (c.getFlag?.("world", OUTNUMBERED)?.lost ?? []).length) await c.setFlag("world", OUTNUMBERED, { round: was, lost: named }); }
  catch (e) { console.warn("Malus fight | outnumbered flag", e); }
  gained.clear();
  for (const x of list) if (x.actor) advSeen.set(x.id, advOf(x.actor));
}
// -------- all Advantage lost on a Condition gained or Wounds lost in a fight (Core p. 164: "If you lose an Opposed Test
// during combat, suffer any Conditions or lose any Wounds, you lose all Advantage"). GM Toolkit's own automation is off
// (#75), so code does it once, by any route: an attack, a > Damage: line, a round-end card, a > Do: condition line.
const fightSeen = new Map();  // actor uuid -> {wounds, conds} as last seen while in a started encounter
// (the system's Engaged status is no Condition of the book, #85: gaining it never costs Advantage)
export const condsNow = (a) => condsOf([...(a?.effects ?? [])].filter((e) => e.isCondition && e.conditionId && e.conditionId !== "engaged")
  .map((e) => ({ id: e.conditionId, value: e.conditionValue, numbered: !!e.isNumberedCondition })));
const sameActor = (a, b) => !!a && !!b && (a === b || (!!a.uuid && a.uuid === b.uuid));
const inFight = (a) => !!a && !!G().combats?.some?.((c) => isFight(c) && c.combatants.some((cb) => sameActor(cb.actor, a)));
function seeFighter(a) { if (a?.uuid) fightSeen.set(a.uuid, { wounds: wounds(a), conds: condsNow(a) }); }
export function primeFight(c) {
  if (!isFight(c)) return;
  for (const cb of c.combatants ?? []) {
    if (!cb.actor) continue;
    if (!fightSeen.has(cb.actor.uuid)) seeFighter(cb.actor);
    // what a fighter holds when first seen (a reload in the middle of a fight) is not a gain of this Round (#86)
    if (!advSeen.has(cb.actor.uuid)) advSeen.set(cb.actor.uuid, advOf(cb.actor));
  }
}
export async function advantageLoss(a) {
  if (!a?.uuid) return;
  if (!inFight(a)) { fightSeen.delete(a.uuid); return; }
  const was = fightSeen.get(a.uuid);
  seeFighter(a);
  if (!was) return;   // first look at this one: nothing to compare with
  const now = fightSeen.get(a.uuid);
  if (!loseAllAdvantage({ adv: advOf(a), gained: raised(was.conds, now.conds), woundsBefore: was.wounds, woundsAfter: now.wounds })) return;
  try { await a.setAdvantage(advantageAfterLoss(a)); } catch (e) { console.warn("Malus fight | Advantage", e); }
}
export const effectActor = (e) => (e?.parent?.documentName === "Actor" ? e.parent : null);
export async function onCombatEnd(c) {
  for (const cb of c.combatants ?? []) { try { await clearStaleOppose(cb.actor); } catch {} }
  forget(c);
}
function forget(c) {
  lastRound.delete(c.id);
  for (const cb of c.combatants ?? []) if (cb.actor?.uuid) fightSeen.delete(cb.actor.uuid);
}
// -------- a Gamemaster window that is not the table keeps up and changes nothing, so what it goes by is right when the
// table passes to it in the middle of a fight (#135); the Advantage gained this Round comes with the table (fight.js)
export const keepUp = {
  actor(a) { if (!a?.uuid) return; noteAdvantage(a); if (inFight(a)) seeFighter(a); else fightSeen.delete(a.uuid); },
  combat(c, changed) { primeFight(c); if ("round" in (changed ?? {})) { lastRound.set(c.id, c.round); gained.clear(); } },
  end: forget,
};
