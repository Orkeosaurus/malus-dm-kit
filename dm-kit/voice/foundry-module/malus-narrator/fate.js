// Malus Narrator: a Fate point spent to live (issue #138; brief project-files/briefs/die-another-day.md; Core p. 170).
// The choice is the player's, told to the DM in words (options.js shows them both options); the DM writes it as a line and
// code, in the table GM's window, does what the option says:
//   "> Do: fate <PC>, another day"   Die Another Day: alive, and no further part in this encounter. The PC leaves the
//                                    tracker and a mark goes on the fight (npc.js OUT, isOut): no attack line at them is
//                                    played (fight-attack.js, magic.js), no "> Combat: add" brings them back (combat.js),
//                                    no foe's turn sheet names them, they are Engaged with nobody. The mark ends with the fight
//   "> Do: fate <PC>, missed"        How Did That Miss?: the blow never landed, the PC fights on; the DM puts back what it did
//   ", spent"                        the player took the point off the sheet themselves: none is taken here
//   "> Do: fate <PC>, undo"          a line written by mistake: the mark goes, and the point it took comes back
// Either way a Critical Wound that was Death goes off the sheet, and so does the dead mark: the PC lives. A hit still
// waiting to land (a Fortune spend's wait) is let go (fight-settle.js letGo), so the point is never paid and the blow taken.
// Tests: tools/test/fate.test.mjs. Campaign-neutral: no scene, actor or player name here.
import { OUT, fightOn, isDown, isOut, pcTokens } from "./npc.js";
import { isPC, inGame } from "./party.js";
import { fateLines } from "./fight.js";

export const BUILD = "fate 2026-12-30 #138, How Did That Miss? takes the blow off the infection record #171";
const first = (a) => String(a?.name ?? "").split(/\s+/)[0] || a?.name || "?";
const fateOf = (a) => Number(a?.system?.status?.fate?.value ?? 0) || 0;
const setFate = (a, n) => a.update({ "system.status.fate.value": n });
const tokenOn = (actor, scene) => [...(scene?.tokens ?? [])].find((t) => t.actorId === actor.id) ?? null;
const already = (name) => `${name} is out of this encounter already, by an earlier Fate point (Core p. 170): nothing can hurt them in it, so no other point is spent`;
const onTracker = (c, td) => [...(c?.combatants ?? [])].find((x) => x.tokenId === td?.id) ?? null;

// what would have killed them: off the sheet. -> {died: there was something, text: its names told, items: their ids}
async function takeDeathOff(actor) {
  const dead = !!actor.hasCondition?.("dead");
  if (dead) await actor.removeCondition("dead");
  const deaths = [...(actor.items ?? [])].filter((i) => i.type === "critical" && /^\s*death\s*$/i.test(String(i.system?.wounds?.value ?? "")));
  if (deaths.length) await actor.deleteEmbeddedDocuments("Item", deaths.map((i) => i.id));
  return { died: dead || !!deaths.length, items: deaths.map((i) => i.id), text: deaths.length ? ` The Critical Wound that was Death (${deaths.map((i) => i.name).join(", ")}) is off the sheet.` : "" };
}
// the blow never landed: no infection test after the fight for it (sick.js, #171). -> what came off the fight's record, or null
const noInfection = async (td, items) => { try { return (td && (await globalThis.MalusSick?.missed?.(td, items))) || null; } catch (e) { console.warn("Malus DM | the infection record", e); return null; } };
const letGo = async (td, how) => { try { return (td && (await globalThis.MalusFight?.letGo?.(td, how))) || 0; } catch (e) { console.warn("Malus DM | a waiting hit", e); return 0; } };
// what would still kill them once the fight's rounds are counted again (rounds.js): the DM takes it off, by a line each
const KILLS = ["Bleeding", "Poisoned", "Ablaze"];
function stillOn(actor, name) {
  const on = KILLS.filter((k) => actor.hasCondition?.(k.toLowerCase()));
  return on.length ? ` Still on them: ${on.join(", ")}. They survive, so it may not kill them after the fight: ${on.map((k) => `"> Do: condition ${name}, ${k}, off"`).join(", ")}.` : "";
}
const tableLine = (actor, words) => globalThis.ChatMessage.create({ speaker: { alias: actor.name }, content: `<p><i>${first(actor)} spends a Fate point: ${words}</i></p>`,
  style: globalThis.CONST?.CHAT_MESSAGE_STYLES?.OOC ?? 1, flags: { world: { malusSpend: true } } });

// How Did That Miss? leaves no mark on the fight: what an undo needs is kept on the character, and holds an hour
const MISSED = "malusFateMissed", UNDO_MS = 3600e3;
const missedMark = (actor, mark) => actor.update({ [`flags.world.${MISSED}`]: mark });

async function undo(actor, td, c) {
  const mark = td && isOut(td) ? c?.getFlag?.("world", OUT)?.[td.id] : null;
  const missed = mark ? null : { ...actor.getFlag?.("world", MISSED) };
  if (missed?.at && Date.now() - missed.at < UNDO_MS) {
    await missedMark(actor, { at: 0, took: false, sick: null });
    if (missed.sick) await globalThis.MalusSick?.missedBack?.(missed.sick);
    if (missed.took) await setFate(actor, fateOf(actor) + 1);
    const name = td?.name ?? actor.name;
    return `ok: ${name}'s How Did That Miss? is taken back${missed.took ? `, and the Fate point is back (${fateOf(actor)})` : ""}. The blow landed after all: write what it did, "> Damage: ${name}, N" and what else came off the sheet for it.`;
  }
  if (!mark) return `failed: ${actor.name} is not out of a fight by a Fate point, and no How Did That Miss? of the last hour is theirs, so there is nothing to undo`;
  await c.setFlag("world", OUT, { [td.id]: null });
  if (mark.took) await setFate(actor, fateOf(actor) + 1);
  return `ok: ${actor.name} is not out of this encounter any more${mark.took ? `, and the Fate point is back (${fateOf(actor)})` : ""}. "> Combat: add ${td.name}" puts them on the tracker.`;
}

// do.js, form "fate": {how: "another day" | "missed" | "undo", spent?} -> the line's answer
export async function line(actor, { how, spent = false }, { scene }) {
  if (!isPC(actor)) return `refused: ${actor.name} is no player's character: a line spends Fate for nobody else`;
  if (!inGame(actor)) return `refused: ${actor.name}'s player is not in the game: nothing is spent for them`;
  const c = fightOn(scene), td = tokenOn(actor, scene), name = td?.name ?? actor.name;
  if (how === "undo") return undo(actor, td, c);
  if (td && isOut(td)) return `refused: ${already(name)}`;
  const had = fateOf(actor);
  if (!spent && had < 1) return `refused: ${name} has no Fate left: nothing was spent`;
  if (!spent) await setFate(actor, had - 1);
  const { died, items, text: wound } = await takeDeathOff(actor), day = how === "another day";
  const head = `ok: ${name} spent 1 Fate (${fateOf(actor)} left) on ${day ? "Die Another Day" : "How Did That Miss?"} (Core p. 170)`;
  if (!day) {
    const cb = onTracker(c, td);
    if (cb?.defeated) await cb.update({ defeated: false });
    // a point that answers a death answers the blow that killed them: a later one on its way still comes
    const waited = died ? 0 : await letGo(td, { waiting: false });
    const sick = waited ? null : await noInfection(td, items);
    await missedMark(actor, { at: Date.now(), took: !spent, sick });
    // a Critical Wound of that blow's that was not Death is on the sheet still: no line takes one off (guide injuries.md)
    const also = (sick?.off ?? []).map((x) => (x.item ? actor.items?.get?.(x.item)?.name : null)).filter(Boolean);
    await tableLine(actor, "How Did That Miss? The blow never landed.");
    if (waited) return `${head}: the blow never landed, and they carry on. The hit still waiting to land is gone: nothing to put back.`;
    return `${head}: the blow never landed, and they carry on.${wound} Put back what else it did: Wounds with "> Heal: ${name}, N, it missed", a Condition with "> Do: condition ${name}, <Condition>, off"${also.length ? `, its Critical Wound (${also.join(", ")}) by taking it off their sheet` : ""}.${sick ? " Code takes the infection test it would have brought off the fight's record." : ""}`;
  }
  let out = "";
  if (c && td) {
    const cb = onTracker(c, td), theirs = !!cb && c.combatant?.tokenId === td.id;
    await c.setFlag("world", OUT, { [td.id]: { round: c.round, took: !spent } });
    await letGo(td);
    if (cb) await c.deleteEmbeddedDocuments("Combatant", [cb.id]);
    passed = theirs && c.combatant ? { name, turn: turnOf(c), at: Date.now() } : null;
    const left = pcTokens(scene).some((t) => onTracker(c, t) && !isDown(t));
    out = ` They are off the tracker until this encounter ends, and no attack on them is played. ${left ? "" : 'Nobody of the party is left in the fight: tell how it ends, then "> Combat: end". '}${c.combatant ? `It is ${c.combatant.name ?? c.combatant.actor?.name}'s turn.` : ""}`.trimEnd();
  }
  await tableLine(actor, "Die Another Day. Alive, and out of this encounter.");
  return `${head}: alive, and no further part in this encounter.${wound}${stillOn(actor, name)} Tell how (knocked out, left for dead, swept away); every foe turns from them.${out}`;
}

// Taken off the tracker on their own turn, they pass it on to the next fighter: a "> Combat: next" the same reply wrote to
// end that turn would pass over that one. combat.js asks here before it moves; -> their name, once, or null
const PASSED_MS = 15e3;       // a reply's lines are played within seconds; the DM's next reply takes longer
let passed = null;
const turnOf = (c) => `${c.id}:${c.round}:${c.combatant?.tokenId}`;
export function passedOn(c) {
  const p = passed;
  passed = null;
  return p && p.turn === turnOf(c) && Date.now() - p.at < PASSED_MS ? p.name : null;
}

// do.js, form "sheet": why a line may not simply lower this PC's Fate now, or "". In a fight the option matters (#138)
export const byLine = (actor, scene) => {
  const c = fightOn(scene), td = c && isPC(actor) ? tokenOn(actor, scene) : null;
  if (td && isOut(td)) return already(td.name);
  return onTracker(c, td) ? `in a fight a Fate point goes by the option its player chose: ${fateLines(td.name)}, Core p. 170. If they named none, ask which` : "";
};

export function initFate() {
  globalThis.MalusFate = { build: BUILD, line, byLine, passedOn };
  console.log(`Malus DM | Fate by a line ready (${BUILD})`);
}
