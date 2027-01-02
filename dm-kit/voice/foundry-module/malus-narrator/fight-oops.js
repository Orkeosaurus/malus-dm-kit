// Fights by code (fight.js), a part: What an Oops! costs in a Round to come (#199): kept on the tracker, the order put right at a Round's start, its -10 on an attack.
// fight.js holds the map of the parts and passes on what other files import. The rules and the words: oops-engine.js.
import { MOD, DUE_FLAG, dueOf, dueNow, keeps, dueRound, keepDue, unkeepDue, keptWords, orderStep } from "./oops-engine.js";
import { besideAction } from "./fight-area.js";
import { sayModifier } from "./fight-odds.js";
import { oopsBack } from "./fight-words.js";
import { MACHINE, fightOn, hasActed, isPCActor, isTableGM, lineOf, nameOf, rollerToken, turnAt } from "./fight-table.js";
import { groupOf, isUp } from "./group-turn.js";   // a spell's creatures act on one turn (#176)
import { isLent } from "./party.js";

// Has it moved this Round? An NPC's Turn is tallied (npc.js), a PC's path is counted (move-limit.js)
function hasMoved(td) {
  try { return isPCActor(td.actor) || isLent(td) ? Number(globalThis.MalusMoveLimit?.state?.(td)?.spent) > 0.05 : Number(globalThis.MalusNPC?.tally?.(td)?.moved) > 0.05; }
  catch { return false; }
}
// An Oops! of this kind has come up for the fighter on this token. acted: the roll that fumbled was their Action.
// -> {round, words, undo: takes it off again (-> whether it did)} when code keeps it, null when it is the DM's to play (or nobody on the tracker rolled it)
export async function keepOops(td, id, { acted = false } = {}) {
  const c = fightOn(td?.parent), cb = lineOf(c, td?.id);
  if (!cb || !keeps(id) || (id === "last" && groupOf(cb))) return null;   // (one of a spell's group has no turn of its own to be put last)
  const round = c.round || 1, i = turnAt(c, td.id), turn = Number(c.turn) || 0;
  const due = dueRound(id, { round, place: isUp(c, td.id) ? "now" : i < turn ? "past" : "later", acted: acted || hasActed(c, td.id), moved: hasMoved(td) });
  const had = dueOf(cb)?.[id] ?? null;
  try { await cb.setFlag(MOD, DUE_FLAG, keepDue(dueOf(cb), id, due)); }
  catch (e) { console.warn("Malus fight | what an Oops! costs", e); return null; }
  const undo = async () => {
    const back = unkeepDue(dueOf(cb), id, due, { had, round: c.round || 1 });
    if (back) await cb.setFlag(MOD, DUE_FLAG, back);
    return !!back;
  };
  return { round: due, words: keptWords(id, due, cb.name ?? nameOf(td.actor)), undo };
}

// -------- one Oops! for one Fumble (#235). A roll is known by its card: a reroll is a new card that names the one before it
const fumbles = new Map();   // card -> {roll, o: fight-harm.js's record of its Oops!}
const cardOf = (test) => test?.message?.id ?? test?.context?.messageId ?? null;
// Has this Fumble had its Oops!? The same card again (the other side rolled anew), or the same dice with +1 SL
export function oopsTold(test) {
  const id = cardOf(test), prev = test?.context?.previousMessage ?? null, roll = Number(test?.result?.roll);
  const was = fumbles.get(id) ?? (prev && fumbles.get(prev)?.roll === roll ? fumbles.get(prev) : null);
  if (was && id) { fumbles.delete(prev); fumbles.set(id, was); }
  return !!was;
}
export function noteOops(test, o) {
  const id = cardOf(test);
  if (id) fumbles.set(id, { roll: Number(test?.result?.roll), o });
  if (fumbles.size > 50) fumbles.delete(fumbles.keys().next().value);
}
// A reroll stands in a Fumble's place: what its Oops! cost is taken back -> the words for the DM, or null
export async function takeBackOops(test) {
  const prev = test?.context?.previousMessage ?? null, was = prev ? fumbles.get(prev) : null;
  if (!was || was.roll === Number(test?.result?.roll)) return null;
  fumbles.delete(prev);
  let off = false;
  try { off = !!(await was.o.undo?.()); } catch (e) { console.warn("Malus fight | an Oops! taken back", e); }
  try {
    await globalThis.ChatMessage.create({ content: `<p><b>The Oops! no longer stands</b>: ${was.o.who} rolled again.${off ? ` Taken back: <em>${was.o.kept}.</em>` : ""}</p>`,
      speaker: { alias: was.o.who }, flags: MACHINE });
  } catch (e) { console.warn("Malus fight | an Oops! taken back", e); }
  return oopsBack({ who: was.o.who, roll: was.o.roll, kept: off ? was.o.kept : null });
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
    if (!o || o.malusOops != null || besideAction(test) || test.context?.defending || test.actor?.isOpposing) return 0;
    const td = rollerToken(test), c = fightOn(td?.parent);
    if (!c || !isUp(c, td.id) || !dueNow(lineOf(c, td.id), c.round || 1)?.minus) return 0;
    o.malusOops = -10;
    test.preData.testModifier = (Number(test.preData.testModifier) || 0) - 10;
    sayModifier(test, -10, "Oops! last Round (Core p. 160)");
    return -10;
  } catch (e) { console.warn("Malus fight | an Oops!'s -10", e); return 0; }
}
