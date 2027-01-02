// Malus Narrator: a steed a spell calls up (Shadowsteed, Summon Mount; issue #176, brief project-files/briefs/summoning.md
// "Steeds and beasts"). summon.js says when it comes and when it goes; this file makes it a mount like any other (mount.js):
// - A player's: an animal of their own with its own sheet, so the panel's Mount and Dismount work, it comes along to new maps
//   and it fights as a mount does. No price, no food (food.js) and no day's care: a spell feeds it.
// - An NPC's: a token beside them, on the Scene Maker's sheet; the DM seats them with "> Do: mount <rider> on <steed>".
// - Ride on it by the spell's own words (rideOf): another skill in Ride's place, or a modifier for a Talent held or not.
// - Its end: whoever sits on it falls as from any mount (mount-fight.js thrown), then it goes; a player's sheet to the Build bin.
// Campaign-neutral. On a mock: tools/test/summon-steeds.test.mjs.
import * as E from "./mount-engine.js";

const MOD = "malus-narrator";
const G = () => globalThis.game;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const warn = (e, what) => console.warn(`Malus mount | ${what}`, e);
let K = null;                          // mount.js's own hands (its kit)
export const initMountSpell = (kit) => { K = kit; return { spellSteed, spellSteedEnds }; };

const ridingOf = (token, actor) => token?.flags?.[MOD]?.summon?.ride ?? actor?.getFlag?.("world", E.FLAG)?.ride ?? actor?.flags?.world?.[E.FLAG]?.ride ?? null;
const holds = (actor, talent) => [...(actor?.itemTypes?.talent ?? [...(actor?.items ?? [])].filter((i) => i.type === "talent"))].some((t) => lc(t.name) === lc(talent));
// the Ride speciality for this very mount (Ride (Pegasus), Ride (Griffon)), when its rider has it: every Ride Test on it asks
// for that (#214; mount-engine.js rideFor) -> the skill's name | null
function rideSkill(rider, { token, actor }) {
  const names = [token?.name, actor?.name, actor?.flags?.world?.[E.FLAG]?.sheet, G()?.actors?.get?.(token?.actorId)?.name].filter(Boolean).join(" / ");
  const skills = [...(rider?.itemTypes?.skill ?? [...(rider?.items ?? [])].filter((i) => i.type === "skill"))].map((s) => String(s.name ?? ""));
  return E.rideFor(skills, names);
}
// a rider's Ride Test on that mount: what replaces {skill: "Ride"} -> {skill, modifier?}. mount: {token, actor}
export function rideOf({ token = null, actor = token?.actor ?? null } = {}, rider = null) {
  const r = ridingOf(token, actor);
  if (r?.skill && (!r.by || r.by === rider?.id)) return { skill: r.skill };       // its caster's own way of riding it
  const own = r ? null : rideSkill(rider, { token, actor });
  if (own) return { skill: own };
  const n = r?.talent ? Number(holds(rider, r.talent) ? r.with : r.without) || 0 : 0;
  return { skill: "Ride", ...(n ? { modifier: n } : {}) };
}

// ct: the caster's token; sheet: the creature's actor, made ready by the Scene Maker; ride: the spell's words for riding it;
// flag: the summons record's mark -> {actorId | tokenId, name, beside, outside, rideMod} | {error}
export async function spellSteed({ scene, ct, sheet, name, ride = null, flag }) {
  if (!K?.tableGM()) return { error: "the mounts code is not running in the table's window" };
  if (!ct?.actor || !sheet) return { error: "its caster's token or its sheet is gone" };
  const who = ct.actor, outdoor = E.mapKind(scene.flags?.world ?? {}, scene.name) === "outdoor", hold = ride ? { ...ride, by: who.id } : null;
  const data = sheet.toObject(), quad = E.fourLegged(sheet.name) || E.fourLegged(name) || data.system?.details?.hitLocationTable?.value === E.QUADRUPED;
  if (!K.playsPC(who)) {
    const m = await K.bringBeside(scene, ct, sheet, { link: false, fresh: true, more: { name, disposition: ct.disposition, flags: { [MOD]: { summon: { ...flag, ride: hold } } } } });
    return m ? { tokenId: m.id, name: m.name, beside: true, rideMod: rideOf({ token: m }, who).modifier ?? 0 } : { error: `no free square beside ${ct.name}` };
  }
  const space = K.spaceOf(who), OWNER = globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3;
  delete data._id; delete data.sort; delete data._stats;
  data.name = E.freeName(E.animalName(who.name, name), G().actors.map((a) => a.name));
  data.folder = await K.folderFor(space);
  data.ownership = { default: 0, ...Object.fromEntries(K.readersOf(who).filter((id) => !G().users.get(id)?.isGM).map((id) => [id, OWNER])) };
  data.prototypeToken = { ...(data.prototypeToken ?? {}), name: data.name, actorLink: true, disposition: ct.disposition ?? 1 };
  if (quad) globalThis.foundry.utils.setProperty(data, "system.details.hitLocationTable.value", E.QUADRUPED);
  // (the Scene Maker's own mark on the sheet stays off this copy: it would find it as the sheet for everybody's)
  data.flags = { [MOD]: { summonedBy: flag.id }, world: { ...(space === "sandbox" ? { sandbox: true } : {}),
    [E.FLAG]: { owner: who.id, state: outdoor ? "led" : "left", ...(outdoor ? {} : { place: E.outsidePlace(""), auto: true }), carer: "nobody", item: null, space, made: Date.now(), sheet: `${name}, by a spell`, spell: flag.id, ride: hold } } };
  const steed = await globalThis.Actor.create(data);
  if (!steed) return { error: "its sheet could not be made" };
  const l = K.linkOf(who);
  if (!l.id || !G().actors.get(l.id)) await who.update({ "system.status.mount.id": steed.id, "system.status.mount.mounted": false, "system.status.mount.isToken": false });
  const m = outdoor ? await K.bringBeside(scene, ct, steed) : null;
  K.note("a spell's steed", { pc: who.name, animal: steed.name, beside: !!m });
  K.drawSoon();
  return { actorId: steed.id, name: steed.name, beside: !!m, outside: !outdoor, rideMod: rideOf({ actor: steed }, who).modifier ?? 0 };
}

// it goes: actorId (a player's) or tokens (an NPC's) -> the words of who fell, or ""
export async function spellSteedEnds({ actorId = null, tokens = [], why = "the spell's end", look = null } = {}) {
  if (!K) return "";
  const steed = actorId ? G().actors.get(actorId) ?? null : null, said = [];
  const toks = steed ? [...(G().scenes ?? [])].flatMap((s) => [...(s.tokens ?? [])].filter((t) => t.actorId === steed.id && !K.gone(t))) : tokens;
  for (const td of toks) {
    const rider = K.riderOf(td);
    if (rider) { try { const t = await globalThis.MalusMount?.fight?.thrown?.({ rider, mount: td, as: "rider" }, `${why} is over`, { aside: false, notice: false, stays: false }); if (t) said.push(t); } catch (e) { warn(e, "a rider's fall at a spell's end"); } }
    look?.(td);
    try { if (globalThis.MalusNPC?.putAway) await globalThis.MalusNPC.putAway(td, { by: "summon", way: why }); else await td.update({ hidden: true }); } catch (e) { warn(e, "a steed put away"); }
  }
  if (steed) {
    const pc = G().actors.get(steed.getFlag("world", E.FLAG)?.owner);
    if (pc) await K.unlink(pc, steed);
    await K.bin(steed, "summoning: the spell is over");
    K.drawSoon();
  }
  return said.join(" ");
}
