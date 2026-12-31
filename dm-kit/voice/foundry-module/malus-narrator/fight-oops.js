// Fights by code (fight.js), a part: What an Oops! costs in a Round to come (#199): kept on the tracker, the order put right at a Round's start, its -10 on an attack.
// fight.js holds the map of the parts and passes on what other files import. The rules and the words: oops-engine.js.
import { MOD, DUE_FLAG, dueOf, isDue, keeps, dueRound, keepDue, keptWords, orderStep } from "./oops-engine.js";
import { sayModifier } from "./fight-odds.js";
import { fightOn, hasActed, isPCActor, isTableGM, nameOf, rollerToken } from "./fight-table.js";

const lineOf = (c, tokenId) => [...(c?.combatants ?? [])].find((cb) => cb.tokenId === tokenId) ?? null;
// what is due from this fighter now -> {last, minus, move, action} as true or false, null outside a fight
export function oopsDue(td) {
  const c = fightOn(td?.parent), due = c ? dueOf(lineOf(c, td.id)) : null;
  return due ? Object.fromEntries(["last", "minus", "move", "action"].map((k) => [k, isDue(due, k, c.round || 1)])) : null;
}
// Has it moved this Round? An NPC's Turn is tallied (npc.js), a PC's path is counted (move-limit.js)
function hasMoved(td) {
  try { return isPCActor(td.actor) ? Number(globalThis.MalusMoveLimit?.state?.(td)?.spent) > 0.05 : Number(globalThis.MalusNPC?.tally?.(td)?.moved) > 0.05; }
  catch { return false; }
}
// An Oops! of this kind has come up for the fighter on this token. acted: the roll that fumbled was their Action.
// -> {round, words} when code keeps it, null when it is the DM's to play (or nobody on the tracker rolled it)
export async function keepOops(td, id, { acted = false } = {}) {
  const c = fightOn(td?.parent), cb = lineOf(c, td?.id);
  if (!cb || !keeps(id)) return null;
  const round = c.round || 1, i = (c.turns ?? []).findIndex((t) => t.id === cb.id), turn = Number(c.turn) || 0;
  const due = dueRound(id, { round, place: i < turn ? "past" : i === turn ? "now" : "later", acted: acted || hasActed(c, td.id), moved: hasMoved(td) });
  try { await cb.setFlag(MOD, DUE_FLAG, keepDue(dueOf(cb), id, due)); }
  catch (e) { console.warn("Malus fight | what an Oops! costs", e); return null; }
  return { round: due, words: keptWords(id, due, cb.name ?? nameOf(td.actor)) };
}

// -------- the order, at a Round's start (the table's window): one step for each fight, shared by all who wait for it
const setting = new Map();   // combat id -> the step under way
export function orderSet(c) {
  if (!c?.id || !isTableGM()) return Promise.resolve(false);
  const step = (setting.get(c.id) ?? Promise.resolve()).then(() => putOrder(c)).catch((e) => { console.warn("Malus fight | the order after an Oops!", e); return false; });
  setting.set(c.id, step);
  return step.finally(() => { if (setting.get(c.id) === step) setting.delete(c.id); });
}
async function putOrder(c) {
  const out = (t) => !!(t.isDefeated ?? t.defeated);
  const ch = orderStep({ round: c.round || 1, at: Number(c.turn) || 0, turns: (c.turns ?? []).map((t) => ({ id: t.id, initiative: t.initiative, out: out(t), due: dueOf(t) })) });
  if (!ch.length) return false;
  await c.updateEmbeddedDocuments("Combatant", ch.map((x) => ({ _id: x.id, ...(x.initiative !== undefined ? { initiative: x.initiative } : {}), [`flags.${MOD}.${DUE_FLAG}`]: x.due })));
  const first = (c.turns ?? []).findIndex((t) => !out(t));   // the Round begins with the first who stands, by the new order
  if (first >= 0 && first !== c.turn) await c.update({ turn: first });
  return true;
}

// -------- the -10 on this Round's Action: on an attack of their own Turn, once a test (afterSetup, every window)
export function oopsOdds(test) {
  try {
    const o = test?.preData?.options;
    if (!o || o.malusOops != null || test.context?.defending || test.actor?.isOpposing) return 0;
    const td = rollerToken(test), c = fightOn(td?.parent);
    if (!c || c.combatant?.tokenId !== td.id || !oopsDue(td)?.minus) return 0;
    o.malusOops = -10;
    test.preData.testModifier = (Number(test.preData.testModifier) || 0) - 10;
    sayModifier(test, -10, "Oops! last Round (Core p. 160)");
    return -10;
  } catch (e) { console.warn("Malus fight | an Oops!'s -10", e); return 0; }
}
