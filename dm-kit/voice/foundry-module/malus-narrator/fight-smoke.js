// Fights by code (fight.js), a part: The smoke of a creature's Breath: a ring everyone sees for its Rounds, with walls that stop sight and nothing else (#178 Build 2).
// fight.js holds the map of the parts and passes on what other files import.
import { circle } from "./area-engine.js";
import * as S from "./area-lasting.js";
import { perYard } from "./fight-blast.js";
import { G, MOD, isTableGM } from "./fight-table.js";

const SIDES = 16;
// the walls of a ring, as [x0, y0, x1, y1] each (px)
export function ringOf(at, px, sides = SIDES) {
  const p = Array.from({ length: sides }, (_, i) => { const a = (2 * Math.PI * i) / sides; return [Math.round(at.x + Math.cos(a) * px), Math.round(at.y + Math.sin(a) * px)]; });
  return p.map((q, i) => [...q, ...p[(i + 1) % sides]]);
}
const mine = (scene, id = null) => [...(scene?.walls ?? [])].filter((w) => { const s = w.flags?.[MOD]?.smoke; return s && (id === null || s === id); });
async function clear(scene, walls) {
  const ids = walls.map((w) => w.id).filter((id) => scene.walls?.get?.(id));
  if (ids.length) { try { await scene.deleteEmbeddedDocuments("Wall", ids); } catch (e) { console.warn("Malus fight | the smoke's walls", e); } }
}
// Smoke fills its area for as many Rounds as the creature's Toughness Bonus, and nobody sees through it (Core p. 338).
// The ring is an area like a spell's (area-lasting.js ends it); its walls stop sight, never a step, a sound or a shot
export async function smokeStands({ scene, by, at, z = 0, r, rounds, x }) {
  const made = await S.make(scene, circle(at, r, z), x, { colour: "#8d8d8d", lore: "smoke", time: { n: rounds, unit: "round" }, caster: by?.name });
  if (!made) return null;
  const T = globalThis.CONST ?? {}, none = T.WALL_SENSE_TYPES?.NONE ?? 0, normal = T.WALL_SENSE_TYPES?.NORMAL ?? 20;
  await scene.createEmbeddedDocuments("Wall", ringOf(at, r * perYard(scene)).map((c) => ({ c, move: T.WALL_MOVEMENT_TYPES?.NONE ?? 0, sight: normal, light: none, sound: none, flags: { [MOD]: { smoke: made.region.id } } })));
  return made;
}
// its ring is gone, however it went: so are its walls. In the table's window
export function smokeGone(region) { if (isTableGM() && region?.parent) return clear(region.parent, mine(region.parent, region.id)); return null; }
// a ring that went while no table was there: its walls go when one opens
export async function smokeSwept() {
  if (!isTableGM()) return;
  for (const scene of G().scenes ?? []) { const old = mine(scene).filter((w) => !scene.regions?.get?.(w.flags[MOD].smoke)); if (old.length) await clear(scene, old); }
}
