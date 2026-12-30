// Fights by code (fight.js), a part: who tests their nerve after an attack (#153, #154): one who flees and is hit by the
// free attack (Core p. 165), and one a Blackpowder weapon was aimed at, hit or miss (Core p. 297). The Cool Test and its
// Broken are psych.js's (a PC's Test is their player's). fight.js holds the map of the parts.
import { engineOn, fightOn, isDown, isOut, isPCActor, isRanged, nameOf, isVehicle } from "./fight-table.js";

// the Blackpowder Quality, as the system names it on a weapon's own list: "All Blackpowder and Engineering weapons have
// the Blackpowder and Damaging Qualities" (Core p. 295), and it marks the Engineering ones with a quality of their own
const isPowder = (item) => { const q = item?.system?.properties?.qualities ?? item?.properties?.qualities ?? {}; return isRanged(item) && !!(q.blackpowder ?? q.engineering); };
// past testing: out of the encounter, dead or unconscious; a foe at 0 Wounds too, not a PC there, who is still awake
const past = (td) => (isPCActor(td.actor) ? isOut(td) || !!td.actor.hasCondition?.("dead") : isDown(td)) || !!td.actor.hasCondition?.("unconscious");
// the shots someone was asked to test their nerve for, by card and target. A shot rolled again (Fortune, a Dark Deal) is the
// same shot: its card names the one before it, and +1 SL writes the same card again
const asked = new Set();
function askedFor(A, td) {
  const key = (id) => `${id}>${td.id}`, now = A.context?.messageId, before = A.context?.previousMessage;
  if (now && before && asked.has(key(before))) asked.add(key(now));
  return { was: asked.has(key(now)), note: () => { if (now) asked.add(key(now)); } };
}

// A: the attack's test; td: the token it was aimed at; fled: it was the free attack on one who flees, and hit; aimed: false
// for a stray shot's victim, whom nobody targeted. -> notes for the DM's line
export async function nerveNotes(A, td, { fled = false, aimed = true, wounded = false } = {}) {
  const actor = td?.actor;
  if (!actor || isVehicle(actor) || past(td)) return [];
  const shot = askedFor(A, td), powder = aimed && isPowder(A.item) && !shot.was;
  const c = fightOn(td.parent), o = { by: A.context?.speaker?.alias ?? nameOf(A.actor), wounded, round: c?.round ?? null, scope: c ? `combat:${c.id}` : null };
  const out = [];
  for (const kind of [fled && "fled", powder && "powder"].filter(Boolean)) {
    try {
      const note = await globalThis.MalusPsych?.nerve?.(td, kind, o) ?? null;   // null: this one tests nothing (Unshakable and not wounded)
      if (kind === "powder" && note !== null) shot.note();
      out.push(note);
    } catch (e) { console.warn("Malus fight | nerve", e); }
  }
  return out.filter(Boolean);
}

// The system puts its own button for the same Test ("Blackpowder Shock") on such a weapon's card, and one press would ask
// for it a second time: the two Qualities lose it as the game starts. At i18nInit: the system fills this list then, and every
// weapon is made ready right after (as in ranged-skill.js). With fights by code off the button stays: nothing else asks.
export function dropShock(config, on = engineOn()) {
  if (!on) return;
  for (const q of ["blackpowder", "engineering"]) delete config?.propertyEffects?.[q];
}
globalThis.Hooks?.once?.("i18nInit", () => { try { dropShock(globalThis.game?.wfrp4e?.config); } catch (e) { console.warn("Malus fight | Blackpowder Shock", e); } });
