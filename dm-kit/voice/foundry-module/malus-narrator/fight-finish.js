// Fights by code (fight.js), a part: A foe's blow at a player character who lies Unconscious: the MAGI vote decides what the foe does, and a killing blow comes one Turn after its warning (#113).
// fight.js holds the map of the parts and passes on what other files import.
import { clearTimeout, setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { landsOn } from "./effects-sounds.js";
import { shortName } from "./fight-lines.js";
import { fightSettled, settledInfo } from "./fight-settle.js";
import { BRIDGE, combatantOf, engagedTokens, fateLeft, fightOn, isDown, isOut, isPCActor, noteActed, roundAndNext, tellDM, tokenFacts, withSheets, wounds } from "./fight-table.js";
import { blowDecided, blowHeld, blowLands, blowOff, blowWaits, refusedLine } from "./fight-words.js";
import { tellPlayer } from "./options.js";                 // the spend reminders (#99): a PC's death to its player's window
import { inGame } from "./party.js";

// The book leaves it to the game master what becomes of a character who lies Unconscious (Core pp. 169, 173), so the DM's
// "> Attack:" line at one is held and the bridge is asked (POST /magi, bridge_vote.py). What came of it is kept on the foe's
// token: {pc: the token it is about, out: the id of their Unconscious, does: finish | leave | take, standing, combat,
// round, at}. It holds while that character lies there and that fight goes on; one given before a fight goes into it.
const FLAG = "malusFinish";
const ASK_MS = 40e3;          // a vote's 15 s, one that ran before it, and some room
const CANNOT = { unconscious: "Unconscious", broken: "Broken", stunned: "Stunned" };      // no Action, or none but to run

const npc = () => globalThis.MalusNPC;
const lying = (td) => (isPCActor(td?.actor) && !td.actor.hasCondition?.("dead") && !isOut(td) ? td.actor.hasCondition?.("unconscious") || null : null);
const tokens = (scene) => scene?.tokens?.contents ?? [...(scene?.tokens ?? [])];
const forget = async (at) => { try { await at.unsetFlag?.("world", FLAG); } catch (e) { console.warn("Malus fight | a threat not cleared", e); } };

// What was decided for this foe, while it holds: {..., token: the character it is about}, else null
function decided(at) {
  const d = at?.getFlag?.("world", FLAG), scene = at?.parent, token = d ? scene?.tokens?.get?.(d.pc) : null, out = lying(token);
  return out && (out.id ?? "") === d.out && [null, fightOn(scene)?.id ?? null].includes(d.combat) ? { ...d, token } : null;
}
// who holds the foe in melee, but the one it would strike and whoever lies Unconscious themselves: they stop nobody
const holdersOf = (at, tt) => engagedTokens(at).filter((o) => o.id !== tt.id && !o.actor?.hasCondition?.("unconscious")).map((o) => shortName(o.name));
// npc.js, on the foe's turn sheet: the killing blow it has threatened, and what stands in its way now
export function threatLine(at) {
  const d = decided(at);
  if (d?.does !== "finish") return "";
  const pc = shortName(d.token.name), stop = stoppedBy(at, holdersOf(at, d.token));
  return stop ? `Its killing blow at ${pc} is stopped: ${stop}.` : `Its killing blow at ${pc} was announced: "> Attack: ${at.name} on ${d.token.name}" lands it on its next Turn.`;
}
// The party as the game has it, for the minds: [{name, wounds: "3/12", conditions: ["Prone"]}] (the DM Helper's `magi` too)
export function partyFacts(scene) {
  return (npc()?.pcTokens?.(scene) ?? []).map((t) => ({ name: shortName(t.name), wounds: `${wounds(t.actor)}/${t.actor.system?.status?.wounds?.max ?? "?"}`,
    conditions: [...(t.actor.effects ?? [])].filter((e) => e.isCondition).map((e) => String(e.name ?? "")).filter(Boolean) }));
}
// Everyone of the scene who is no player character: the DM's own death vote about one of them and a fallen character is code's
export const foeNames = (scene) => tokens(scene).filter((t) => !isPCActor(t.actor) && !isDown(t)).map((t) => t.name);
// who of the fallen one's side is still on their feet, their players in the game
const upright = (at, tt) => tokens(at.parent).filter((o) => o.id !== tt.id && o.id !== at.id && !o.hidden && !isDown(o) && !lying(o)
  && (!isPCActor(o.actor) || inGame(o.actor)) && !!npc()?.foes?.(at, o)).map((o) => shortName(o.name));

async function askMagi(body) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ASK_MS);
  try {
    const r = await fetch(`${BRIDGE}/magi`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal });
    return await r.json();
  } catch (e) { console.warn("Malus fight | the MAGI did not answer", e); return null; } finally { clearTimeout(t); }
}
// Why the threatened blow does not come after all, or "": the foe is held, or it cannot act
function stoppedBy(at, holders) {
  if (isDown(at)) return `${at.name} is down`;
  const cannot = Object.keys(CANNOT).find((k) => at.actor.hasCondition?.(k));
  if (cannot) return `${at.name} is ${CANNOT[cannot]}`;
  return holders.length ? `${at.name} is Engaged with ${holders.join(" and ")}` : "";
}
// null: it can strike from where it stands; else the yards still to go, and whether what is left of its Walk covers them
function farOff(at, tt) {
  const N = npc();
  if (!N?.inReach || N.inReach(at, tt)) return null;
  const yards = Math.max(1, Math.ceil(N.gap(at, tt) - N.rules.REACH_YARDS));
  return { yards, near: yards <= Number(N.sheetFacts(at).allowance?.walk ?? 0) };
}
// The threatened blow, on this line: it lands without a roll (Core p. 169), waits, or was stopped and is forgotten
async function finish({ what, at, tt, scene, mode, item, ranged, kept, holders }) {
  const pc = shortName(tt.name), c = fightOn(scene), next = roundAndNext(scene, at.id);
  const stop = stoppedBy(at, holders);
  if (stop) { await forget(at); return tellDM(mode, blowOff({ what, pc, why: stop })); }
  if (c && kept.combat === c.id) {
    if (!(c.round > kept.round)) return tellDM(mode, withSheets(blowWaits({ what, foe: at.name, pc, when: "on its next Turn", ...next }), next));
  } else if (!(await askMagi({ mode, by: "code", warned: kept.at }))?.heard) {      // warned with no fight on: no Turn to count by
    return tellDM(mode, withSheets(blowWaits({ what, foe: at.name, pc, when: "only after the warning is told and a player has answered it", ...next }), next));
  }
  if (c && combatantOf(at) && c.combatant?.tokenId !== at.id) return tellDM(mode, blowWaits({ what, foe: at.name, pc, when: `on its own Turn, and it is ${c.combatant?.name ?? "someone else"}'s now` }));
  const far = ranged ? null : farOff(at, tt);
  if (far?.near) return tellDM(mode, refusedLine(what, `${pc} is ${far.yards} yd out of reach. Put ${at.name} next to them with a "> Move:" line, then write this line again: the blow lands.`));
  if (far) { await forget(at); return tellDM(mode, blowOff({ what, pc, why: `${pc} is ${far.yards} yd out of ${at.name}'s reach, further than it can walk this Turn` })); }
  await forget(at);
  noteActed(scene, at.id);
  tellPlayer({ actorUuid: tt.actor.uuid, kind: "death", why: `${at.name} kills them where they lie` });
  fightSettled(() => settledInfo({ sceneId: scene.id, attacker: tokenFacts(scene, at.id), defender: tokenFacts(scene, tt.id), item, winner: "attacker", crits: [{ side: "defender", death: true }], down: true, struckOn: landsOn(tt.actor) }));
  return tellDM(mode, withSheets(blowLands({ foe: at.name, pc, weapon: item?.name, fate: fateLeft(tt.actor), ...next }), next));
}

// npcAttack, before anything is rolled. -> true: the line is answered here; false: it is no such blow, or no vote was held
// (switched off, only watched, no bridge, nobody answered in time), and it is rolled as ever
export async function blowAtFallen({ what, at, tt, scene, mode, item, ranged }) {
  const out = lying(tt);
  if (!out) return false;
  const pc = shortName(tt.name);
  if (!inGame(tt.actor)) { await tellDM(mode, refusedLine(what, `${pc}'s player is not at the table: nobody strikes their character.`)); return true; }
  const last = decided(at), kept = last?.pc === tt.id ? last : null, holders = holdersOf(at, tt);
  if (kept?.does === "finish") { await finish({ what, at, tt, scene, mode, item, ranged, kept, holders }); return true; }
  const standing = upright(at, tt);
  if (kept && kept.standing.join("|") === standing.join("|")) { await tellDM(mode, blowDecided({ what, foe: at.name, pc, does: kept.does })); return true; }
  const stop = stoppedBy(at, holders);      // no vote on a blow that could not land anyway (the bridge knows whether votes are on)
  let facts = "";
  try { facts = npc()?.turnSheet?.(at) ?? ""; } catch (e) { console.warn("Malus fight | a turn sheet for the MAGI", e); }
  const r = await askMagi({ mode, by: "code", foe: at.name, pc, standing, facts, pcs: partyFacts(scene), ...(stop ? { stopped: true } : {}) });
  if (!r?.ok || !r.does) return false;
  if (stop) { await tellDM(mode, blowOff({ what, pc, why: stop })); return true; }
  if (lying(tt)?.id !== out.id) { await tellDM(mode, blowOff({ what, pc, why: `${pc} is not Unconscious any more` })); return true; }      // healed meanwhile
  const c = fightOn(scene);
  await at.setFlag("world", FLAG, { pc: tt.id, out: out.id ?? "", does: r.does, standing, combat: c?.id ?? null, round: c?.round ?? 0, at: Date.now() });
  const next = r.does === "leave" ? {} : roundAndNext(scene, at.id);       // left lying: it still has its Action
  await tellDM(mode, withSheets(blowHeld({ what, text: r.text, ...next }), next));
  return true;
}
