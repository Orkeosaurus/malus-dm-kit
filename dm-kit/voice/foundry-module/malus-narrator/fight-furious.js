// Fights by code (fight.js), a part: Furious Assault (Core p. 138, #179): one more attack after a melee hit, for 1 Advantage or the Move.
// fight.js holds the map of the parts and passes on what other files import.
//
// A melee hit by one who has the talent, on their own Turn of a fight, opens it (settle, the table's window). The record
// stands on the attacker's actor (flag FURIOUS_FLAG {turn, used, item}), so any window can read it and it outlives a change
// of the table. An NPC's hit says so to the DM, whose "> Attack: <NPC> on <token>, furious assault[, by move]" takes it
// (fight-attack.js). A PC's player gets a private note with a button for each way to pay (options.js), or says it in words
// and the DM's "> Test for" line carries it (panel.js): theirs alone (Rule Zero). Either way the test carries malusFurious,
// by which its result knows it: no second Action, no Deathblow attack.
import { furiousNote, furiousName, openAt, payOf, paysWith, recordAfter } from "./furious-engine.js";
import { turnKey, turnKeyOf } from "./fight-chain.js";
import { attackWeapon } from "./fight-rules.js";
import { MOD, advOf, fightOn, G, isDown, isPCActor, isRanged, localized, setupAttack, tokenOf } from "./fight-table.js";
import { tellPlayer } from "./options.js";

export const FURIOUS_FLAG = "furious";
const talentName = () => localized("NAME.FuriousAssault", "Furious Assault");
export const hasFurious = (actor) => !!actor?.has?.(talentName(), "talent");
// is this test the extra attack? -> how it was paid ("advantage" | "move"), or null
export const furiousTest = (test) => test?.options?.malusFurious ?? test?.preData?.options?.malusFurious ?? null;
// what the extra attack's roll is set up with: its mark, and its name on the card
export const furiousContext = (pay) => ({ malusFurious: pay, appendTitle: ` (${talentName()})` });

const recordOn = (actor) => actor?.flags?.[MOD]?.[FURIOUS_FLAG] ?? null;
// this fighter's record while the tracker stands where it opened: {turn, at, used, item}, or null
export function furiousOf(td) {
  const c = fightOn(td?.parent), d = recordOn(td?.actor);
  return c && openAt(d, turnKey(c)) ? d : null;
}
// what this fighter can pay with now, a hit or not
export function purse(td) {
  let move = false;
  try { move = !!globalThis.MalusMoveLimit?.whole?.(td); } catch (e) { console.warn("Malus fight | the Move", e); }
  return paysWith({ advantage: advOf(td?.actor), move });
}
// ... and what may pay for an extra attack now: nothing before a hit or after the one of this Round (the note's buttons)
export function furiousPays(actor, td = tokenOf(actor)) {
  const d = furiousOf(td);
  return d && !d.used ? purse(td) : [];
}

// Sets an extra attack up (setup: -> the test, or nothing when none was made), paid for. An Advantage goes before the roll
// is set up, or it would still count in it, and comes back when no roll is made; the Move, which counts in no roll, goes
// once there is one. While one is set up here a second asks for nothing. -> the test, or null
const settingUp = new Set();   // actors' uuids
export async function paidFor(td, pay, setup) {
  const actor = td.actor;
  if (settingUp.has(actor.uuid)) return null;
  settingUp.add(actor.uuid);
  try {
    if (pay === "advantage") await actor.modifyAdvantage(-1);
    let test = null;
    try { test = (await setup()) ?? null; } finally { if (!test && pay === "advantage") await actor.modifyAdvantage(1); }
    if (!test) return null;
    if (pay === "move") await globalThis.MalusMoveLimit?.spend?.(td);
    const d = furiousOf(td);
    if (d) await actor.setFlag(MOD, FURIOUS_FLAG, recordAfter(d, { turn: d.turn, at: d.at, spent: true }));
    return test;
  } finally { settingUp.delete(actor.uuid); }
}

// After an attack's Advantage moved (settle): what it opens, or leaves open, on the DM's line and to the PC's player.
// own: the Turn the attack was made in (late-spend.js turnOf). Nothing for one who can strike no more (the defender's
// Critical), nor in another's Turn
export async function furiousStep({ A, atk, f, scene, melee, own, late = false }) {
  const pay = furiousTest(A);
  if (pay) { f.by = furiousName(pay); return; }
  const td = scene?.tokens?.get?.(A.context?.speaker?.token) ?? null, c = fightOn(scene), pc = isPCActor(atk);
  if (!td || !c || !own || c.combatants?.get?.(own.who)?.tokenId !== td.id || !hasFurious(atk)) return;
  if (["dead", "unconscious"].some((k) => atk.hasCondition?.(k)) || (!pc && isDown(td))) return;
  const was = recordOn(atk), now = recordAfter(was, { turn: turnKeyOf(own), at: turnKey(c), melee, hit: f.winner === "attacker" && !!f.hit, item: A.item?.id ?? null });
  if (now && now !== was) await atk.setFlag(MOD, FURIOUS_FLAG, now);
  const pays = now && !now.used && openAt(now, turnKey(c)) ? purse(td) : [];
  if (!pays.length) return;
  f.notes.push(furiousNote({ attacker: f.attacker, pays, pc, late }));
  if (pc) tellPlayer({ actorUuid: atk.uuid, kind: "furious", turn: now.turn, pays });
}

const notMelee = () => `${talentName()} is an attack in close combat: take a melee weapon in hand first.`;
// The player's click (options.js, their own window): their targets, the system's own dialog, their roll.
// -> {test} | {why: words for them} | {} (they closed the dialog: nothing is paid)
export async function furiousAttack(actor, pay) {
  if (settingUp.has(actor?.uuid)) return {};
  const td = tokenOf(actor);
  if (!furiousPays(actor, td).includes(pay)) return { why: "That is no longer available." };
  if (!(G().user?.targets?.size > 0)) return { why: "Point at the foe first (hover over it and press T), then press the button again." };
  const item = actor.items?.get?.(furiousOf(td).item) ?? attackWeapon(actor, "attack");
  if (!item || isRanged(item)) return { why: notMelee() };
  // resolveClose: the library's dialog answers nobody when it is closed, unless it is asked to
  const test = await paidFor(td, pay, () => setupAttack(actor, item, furiousContext(pay), { resolveClose: true }));
  if (!test) return {};
  await test.roll();
  return { test };
}
// The DM's "> Test for <PC>: Attack on <token>, furious assault[, by move]", where the player said it in words (panel.js, their
// own window): -> {pay, td, ctx: what the roll is set up with} | {why: words for them}
export function furiousWord(actor, item, { byMove = false } = {}) {
  const td = tokenOf(actor), pay = payOf({ pays: furiousPays(actor, td), byMove });
  if (!pay) return { why: `${talentName()} is not open now: it comes on a hit in close combat, once a Round, for 1 Advantage or a Move not yet used.` };
  return isRanged(item) ? { why: notMelee() } : { pay, td, ctx: furiousContext(pay) };
}
