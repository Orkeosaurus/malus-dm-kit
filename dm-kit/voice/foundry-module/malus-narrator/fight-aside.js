// Fights by code (fight.js), a part: a roll that is no defence never answers a blow that waits (third practice night, #209).
// fight.js holds the map of the parts and passes on what other files import.
//
// While an attack waits on somebody the system takes whatever they roll next as their defence: a Charm roll the DM asked for
// (a parley with the very goblin whose knife was up) was opposed to the knife, and the goblin hit. So a roll that is no
// defence goes round the waiting blow: for the moment the system looks (handleOpposed, right after every roll), it sees no
// attack on them. The blow waits on, and the next Dodge or parry answers it. In the window that rolls, every login's.
import { rerolled } from "./late-spend.js";
import { isAttack, openHandler } from "./fight-table.js";

// what opposes a blow of itself: a weapon, Melee or Dodge; in the saddle or on the box the one who steers may use that Skill.
// Any other Skill (Charm, Intimidate, Leadership) does when the DM thinks it fits (Core p. 159): the line that asks for it says
// so, "> Test for <PC>: Charm, as a defence"
const DEFENCE = /^(?:dodge|melee)\b/i, STEERS = /^(?:ride|drive|sail|row)\b/i;
const SAID = /^(?:(?:as|is|for)\s+)?(?:(?:an?|the|their|his|her|its)\s+)?defen[cs]e$|^(?:to\s+)?defend(?:s|ing)?$/i;
// what the DM's line or a rule makes of a test, kept on it: owed (a rule asks for it, tests.js), asked (the DM's line does), defence
export const asideMark = ({ owed = false, offer = null } = {}) => (owed ? "owed" : !offer ? null : (offer.notes ?? []).some((n) => SAID.test(String(n).trim())) ? "defence" : "asked");
// is this test one that could be their defence? Pure. t: {kind: the item's type, name, mark, again: a Fortune reroll or +1 SL:
// it belongs to the roll it is of}
export function couldDefend({ kind = "", name = "", mark = null, again = false } = {}) {
  if (mark === "owed" || again) return false;
  if (mark === "defence" || kind === "weapon" || kind === "trait") return true;
  return kind === "skill" && (DEFENCE.test(name) || (!mark && STEERS.test(name)));
}
const factsOf = (test) => ({ kind: test.item?.type ?? "", name: String(test.item?.name ?? ""), again: rerolled(test),
  mark: test.context?.malusAside ?? test.preData?.options?.malusAside ?? null });
// -> the id of the attack that waits on this roller and that this roll does not answer, or null
export function goesAside(test) {
  try {
    if (!test?.actor || test.context?.unopposed) return null;
    const id = test.actor.flags?.oppose?.opposeMessageId, m = openHandler(id);
    if (!m || !isAttack(m.system?.opposedHandler?.attackerTest)) return null;   // none, or an Opposed Test of the system's own: as ever
    return couldDefend(factsOf(test)) ? null : id;
  } catch (e) { console.warn("Malus fight | a roll beside a blow", e); return null; }
}
// fn (the system's look at who is opposed) with the waiting attack out of its sight, and the flag back as it was after
async function pastBlow(actor, id, fn) {
  const kept = actor.flags.oppose;
  delete actor.flags.oppose;                      // this window's copy alone: nobody else sees it gone
  if (actor.isOpposing) await actor.clearOpposed?.();
  try { return await fn(); } finally {
    if (actor._source?.flags?.oppose) actor.flags.oppose ??= kept;
    else if (openHandler(id)) await actor.update({ "flags.oppose": { opposeMessageId: id } });   // the system took it off the sheet
  }
}
export function patchAside() {
  const proto = globalThis.game?.wfrp4e?.rolls?.TestWFRP?.prototype, name = typeof proto?.handleOpposed === "function" ? "handleOpposed" : "roll", was = proto?.[name];
  if (typeof was !== "function" || was.malusAside) return false;
  proto[name] = function (...args) {
    const id = goesAside(this);
    return id ? pastBlow(this.actor, id, () => was.apply(this, args)) : was.apply(this, args);
  };
  proto[name].malusAside = true;
  return name;
}
