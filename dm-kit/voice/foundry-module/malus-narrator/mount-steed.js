// Malus Narrator: a mount of a PC's own that no market sells (flying mounts #214 Build 1, brief
// project-files/briefs/flying-and-hops.md, "One of your own"): a Griffon reared from the egg, a Demigryph broken to the saddle.
// The DM's "> Do: steed <PC>, <creature>[, "<its name>"][, war], <how it came>" (do.js) makes it as a bought one is made
// (mount.js makeAnimal): the player's, linked, not mounted, Trained (Broken, Mount), and (War) with "war".
//   - <creature> is a token of that very name on the players' map: that very creature, its Wounds and Conditions kept. Its own
//     token is put away, never deleted, and the PC's stands in its place.
//   - else an owned book's sheet of that name, the Imperial Zoo's too after the others (mount-engine.js STEED_PACKS).
//   - how it came stays on its sheet (flag world.malusMount.how), and the line in the bridge's own log of Do lines.
// "> Do: steed undo <PC>" puts the newest one made this way in the Build bin, and the creature's own token back.
// Campaign-neutral. On a mock: tools/test/mount-steed.test.mjs; proved in the PC step (dm-kit/build-test/flying/test-flying.mjs).
import * as E from "./mount-engine.js";
import * as Aboard from "./aboard.js";

const G = () => globalThis.game;
const first = E.first;
const lc = (s) => String(s ?? "").trim().toLowerCase().replace(/^the\s+/, "");
let K = null;                          // mount.js's own hands (its kit)
export const initSteed = (kit) => { K = kit; };
const flagOf = (a) => a?.getFlag?.("world", E.FLAG) ?? null;

// a wild or an NPC's creature on this map by its exact name -> {token} | {refused} | null (no such token: a sheet's name)
function onMap(scene, name, pc, isPlayerToken) {
  const hits = [...(scene?.tokens ?? [])].filter((t) => t.actor && !K.gone(t) && lc(t.name) === lc(name));
  if (!hits.length) return null;
  if (hits.length > 1) return { refused: `${hits.length} tokens on the map are called "${name}": rename the one that is meant` };
  const t = hits[0], a = t.actor, r = K.riderOf(t);
  if (isPlayerToken(t) || K.playsPC(a)) return { refused: `${t.name} is a player's (Rule Zero)` };
  if (K.owned(a)) return { refused: `${t.name} is a player's own animal already` };
  if (a.type !== "creature") return { refused: `${t.name} is no creature to ride (its sheet is a ${a.type}'s)` };
  if (r) return { refused: `${r.name} is on it: "> Do: dismount ${r.name}" first` };
  if (a.statuses?.has?.("dead")) return { refused: `${t.name} is dead` };
  if (Aboard.elev(t) > 0) return { refused: `${t.name} is in the air: bring it down first ("> Move: ${t.name} to here, land")` };
  if ([...(G().combats ?? [])].some((c) => c.started && [...(c.combatants ?? [])].some((x) => x.tokenId === t.id))) return { refused: `${t.name} is in the fight: write the line when it is over` };
  return { token: t };
}
async function fromSheet(name) {
  const index = await K.sheetIndex(), sheet = E.sheetFor(name, index, E.STEED_PACKS);
  if (!sheet) {
    const near = E.nearSheets(name, index, E.STEED_PACKS);
    return { refused: `no owned book has a creature sheet called "${name}"${near.length ? ` (like it: ${near.join(", ")})` : ""}` };
  }
  return { sheet, data: E.byTheBook((await G().packs.get(sheet.pack).getDocument(sheet.id)).toObject(), sheet), from: `the ${sheet.pack === E.ZOO ? "Imperial Zoo" : E.PACK_TITLE[sheet.pack] ?? sheet.pack} sheet` };
}
async function fromToken(t) {
  const data = t.actor.toObject(), at = /^Compendium\.([\w-]+\.[\w-]+)\.(?:Actor\.)?(\w+)$/.exec(t.actor._stats?.compendiumSource ?? G().actors.get(t.actorId)?._stats?.compendiumSource ?? "");
  const sheet = at ? (await K.sheetIndex()).find((s) => s.pack === at[1] && s.id === at[2]) : null;   // the sheet it was cast from
  if (sheet) E.byTheBook(data, sheet);
  // what code kept on the creature's own sheet (the Scene Maker's mark, its state) is no part of the PC's animal
  data.flags = data.flags?.wfrp4e ? { wfrp4e: data.flags.wfrp4e } : {};
  delete data.sort; delete data._stats;
  const src = t.texture?.src;
  data.prototypeToken = { ...(data.prototypeToken ?? {}), width: t._source?.width ?? t.width, height: t._source?.height ?? t.height, ...(src ? { texture: { ...(data.prototypeToken?.texture ?? {}), src } } : {}) };
  return { sheet: { name: G().actors.get(t.actorId)?.name ?? t.name, pack: null }, data, from: `${t.name} on the map, its Wounds and Conditions kept` };
}
// where it stands afterwards -> words for the line
async function stand(scene, pc, animal, t) {
  if (t) {
    const p = K.posOf(t);
    await globalThis.MalusNPC?.putAway?.(t, { by: "steed", way: `it is ${first(pc.name)}'s now` });
    if (!K.gone(t)) await t.update({ hidden: true });
    return (await K.placeAt(scene, animal, p.x, p.y)) ? ", where it stood" : "";
  }
  const td = scene ? K.tokenOn(scene, pc, { live: true }) : null;
  if (!td || E.mapKind(scene.flags?.world ?? {}, scene.name) !== "outdoor") return "";
  return (await K.bringBeside(scene, td, animal)) ? `, beside ${first(pc.name)} on the map` : "";
}
async function undo(pc) {
  const mine = K.animalsOf(pc).filter((a) => flagOf(a)?.how).sort((a, b) => Number(flagOf(b).made) - Number(flagOf(a).made)), animal = mine[0];
  if (!animal) return `refused: no steed line made ${first(pc.name)} a mount`;
  const toks = [...G().scenes].flatMap((s) => [...s.tokens].filter((t) => t.actorId === animal.id));
  if (toks.some((t) => !K.gone(t) && Aboard.elev(t) > 0)) return `refused: ${animal.name} is in the air: it must be down first`;
  const name = animal.name, was = flagOf(animal).was;
  await K.unlink(pc, animal);
  for (const s of G().scenes) await K.stow(s, animal);
  await K.bin(animal, "mounts: a steed line undone");
  const own = was ? G().scenes.get(was.scene)?.tokens?.get(was.token) : null;
  if (own) { if (globalThis.MalusNPC?.bringBack) await globalThis.MalusNPC.bringBack(own, { by: "steed" }); else await own.update({ hidden: false }); }
  K.note("steed undone", { pc: pc.name, animal: name });
  K.drawSoon();
  return `ok: ${E.L.givenBack(pc.name, name, own?.name ?? null)}`;
}
// do.js: pc is the PC's sheet, checked to be a player's. a: {creature, name?, war?, how} | {undo: true}. -> the line's answer
export async function line(pc, a = {}, { scene = null, isPlayerToken = () => false } = {}) {
  if (!K?.tableGM()) return "failed: mounts are not loaded in the table's window (press F5 there)";
  if (a.undo) return undo(pc);
  const hit = scene ? onMap(scene, a.creature, pc, isPlayerToken) : null;
  if (hit?.refused) return `refused: ${hit.refused}`;
  const src = hit ? await fromToken(hit.token) : await fromSheet(a.creature);
  if (src.refused) return `refused: ${src.refused}`;
  if (!E.mayRide(K.sizeOf(pc), E.sizeOfData(src.data))) return `refused: a ${src.sheet.name} is smaller than ${first(pc.name)}: a mount is never smaller than its rider`;
  const how = String(a.how ?? "").trim().slice(0, 200);
  const data = E.breakIn(src.data, { war: !!a.war }), trained = E.trainedWords(data);
  const { animal } = await K.makeAnimal(pc, { sheet: src.sheet, data, space: K.spaceOf(pc), named: a.name || null,
    more: { how, ...(hit ? { was: { scene: scene.id, token: hit.token.id } } : {}) } });
  const where = await stand(scene, pc, animal, hit?.token ?? null);
  await K.whisper(pc, E.L.givenPC(pc.name, animal.name));
  K.note("steed", { pc: pc.name, animal: animal.name, from: src.from, how });
  K.drawSoon();
  return `ok: ${E.L.given({ pc: pc.name, animal: animal.name, sheet: src.sheet.name, from: src.from, trained, where, how })}`;
}
