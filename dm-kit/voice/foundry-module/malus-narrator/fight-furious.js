// Fights by code (fight.js), a part: Furious Assault (Core p. 138, #179): one more attack after a melee hit, for 1 Advantage or the Move.
// fight.js holds the map of the parts and passes on what other files import.
//
// A melee hit by one who has the talent, on their own Turn of a fight, opens it (settle, the table's window). The record
// stands on the attacker's actor (flag FURIOUS_FLAG {turn, used, item}), so any window can read it and it outlives a change
// of the table. An NPC's hit says so to the DM, whose "> Attack: <NPC> on <token>, furious assault[, by move]" takes it
// (fight-attack.js). A PC's player gets a private note with a button for each way to pay (options.js): theirs alone (Rule
// Zero). Either way the test carries malusFurious, by which its result knows it: no second Action, no Deathblow attack.
import { furiousNote, furiousName, paysWith, recordAfter } from "./furious-engine.js";
import { turnKey } from "./fight-chain.js";
import { attackWeapon } from "./fight-rules.js";
import { MOD, advOf, fightOn, G, isPCActor, isRanged, localized, tokenOf } from "./fight-table.js";
import { tellPlayer } from "./options.js";

export const FURIOUS_FLAG = "furious";
export const hasFurious = (actor) => !!actor?.has?.(localized("NAME.FuriousAssault", "Furious Assault"), "talent");
// is this test the extra attack? -> how it was paid ("advantage" | "move"), or null
export const furiousTest = (test) => test?.options?.malusFurious ?? test?.preData?.options?.malusFurious ?? null;

// this fighter's Turn of the fight, or null when it is not theirs
function ownTurn(td) {
  const c = fightOn(td?.parent);
  return c && c.combatant?.tokenId === td.id ? turnKey(c) : null;
}
// the record of this Turn: {turn, used, item}, or null
export function furiousOf(td) {
  const turn = ownTurn(td), d = td?.actor?.flags?.[MOD]?.[FURIOUS_FLAG];
  return turn && d?.turn === turn ? d : null;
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

// The price. An Advantage goes before the roll is set up, or it would still count in it (undo gives it back when no roll is
// made); the Move, which counts in no roll, once there is one.
async function takePay(td, pay) {
  if (pay === "advantage") { await td.actor.modifyAdvantage(-1); return async () => td.actor.modifyAdvantage(1); }
  return async () => {};
}
async function made(td, pay) {
  const turn = ownTurn(td);
  if (pay === "move") await globalThis.MalusMoveLimit?.spend?.(td);
  if (turn) await td.actor.setFlag(MOD, FURIOUS_FLAG, recordAfter(null, { turn, spent: true }));
}
// Sets an extra attack up (setup: -> the test, or nothing when none was made), paid for. -> the test, or null
export async function paidFor(td, pay, setup) {
  const undo = await takePay(td, pay);
  let test = null;
  try { test = (await setup()) ?? null; } finally { if (!test) await undo(); }
  if (test) await made(td, pay);
  return test;
}

// After an attack's Advantage moved (settle): what it opens, or leaves open, on the DM's line and to the PC's player
export async function furiousStep({ A, atk, f, scene, melee }) {
  const td = scene?.tokens?.get?.(A.context?.speaker?.token) ?? null, turn = ownTurn(td), pay = furiousTest(A);
  if (pay) f.by = furiousName(pay);
  if (!turn || !hasFurious(atk)) return;
  const was = furiousOf(td), now = recordAfter(was, { turn, melee, hit: f.winner === "attacker" && !!f.hit, spent: !!pay, item: A.item?.id ?? null });
  if (now && (!was || now.used !== was.used)) await atk.setFlag(MOD, FURIOUS_FLAG, now);
  if (!now || now.used) return;
  const pays = purse(td);
  if (!pays.length) return;
  f.notes.push(furiousNote({ attacker: f.attacker, pays, pc: isPCActor(atk) }));
  if (isPCActor(atk)) tellPlayer({ actorUuid: atk.uuid, kind: "furious", turn, pays });
}

// The player's click (options.js, their own window): their targets, the system's own dialog, their roll.
// -> {test} | {why: words for them} | {} (they closed the dialog: nothing is paid)
const open = new Set();   // actors whose extra attack is being set up here: a second click opens no second one
export async function furiousAttack(actor, pay) {
  const td = tokenOf(actor), name = localized("NAME.FuriousAssault", "Furious Assault");
  if (open.has(actor?.uuid)) return {};
  if (!furiousPays(actor, td).includes(pay)) return { why: "That is no longer available." };
  if (!(G().user?.targets?.size > 0)) return { why: "Point at the foe first (hover over it and press T), then press the button again." };
  const item = actor.items?.get?.(furiousOf(td).item) ?? attackWeapon(actor, "attack");
  if (!item || isRanged(item)) return { why: `${name} is an attack in close combat: take a melee weapon in hand first.` };
  open.add(actor.uuid);
  try {
    const ctx = { malusFurious: pay, appendTitle: ` (${name})` };
    const test = await paidFor(td, pay, () => (item.type === "trait" ? actor.setupTrait(item, ctx) : actor.setupWeapon(item, ctx)));
    if (!test) return {};
    await test.roll();
    return { test };
  } finally { open.delete(actor.uuid); }
}
