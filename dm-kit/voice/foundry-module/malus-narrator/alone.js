// Malus NPC state, a part: a fight with no player character standing in it (#226, brief project-files/briefs/fights-without-players.md).
// Four soldiers against five Greenskins, nobody's character on the map: no player's turn ever comes, so nothing but the DM's own turns
// takes such a fight on. Three things hang on it, and all ask aloneFight():
//   - fight-table.js wake(): the DM gets its next turn after a turn with no blow too, not only after a blow code told;
//   - npc.js sheetsFor(): a turn sheet for the fighters of both sides, each with who of the other side is nearest;
//   - deeds: the count that ends it. Once every fighter has let a whole turn go by with nobody moving, striking or casting, or after
//     QUIET_ROUNDS with no blow and no spell, the DM is given no more turns and the table is told so.
// A fight a character stands in, or a creature lent to a player (#176), is none of this: their players are waited for, as ever.
// Campaign-neutral: no campaign, map, PC or player name in this file. Tests: tools/test/alone.test.mjs.
import { isLent } from "./party.js";
import { QUIET_ROUNDS } from "./blows-engine.js";   // the words for the DM and the table stand there too
import { groupLines } from "./group-turn.js";   // a spell's creatures act on one turn (#176)
import { OUT, isDown, isPCToken, loose, pcTokens, side } from "./npc.js";

const num = (v) => Number(v) || 0;
const idOf = (cb) => cb?.tokenId ?? cb?.token?.id ?? null;
// a player's: their character (one with no login yet too, as fight-table.js isPCActor), or a creature lent to them
const playersOwn = (td) => isPCToken(td) || isLent(td) || (td?.actor?.type === "character" && !td.actor.getFlag?.("world", "fallen"));
const stands = (cb) => !(cb.isDefeated ?? cb.defeated) && num(cb.token.actor.system?.status?.wounds?.value) > 0 && !isDown(cb.token);
// "Imperial soldier 2" -> "imperial soldier"
const kindOf = (td) => String(td?.name ?? "").toLowerCase().replace(/[\s#(]*\d+\)?\s*$/, "").trim();

// -> null, or {pcs, fighters, against}: fighters, the tokens that stand; against(a, b), are they on two sides; pcs: a player has a
// character on the tracker all the same, down, or out of this encounter by a Fate point.
// Two sides: the hostile tokens and all others. Where no character is even on the map and every token is set alike (the DM cast both
// sides as hostile), one kind of fighter against another. One side alone is no fight to go on with (#138): null.
export function aloneFight(c) {
  const lines = [...(c?.turns ?? [])].filter((cb) => cb?.token?.actor), own = lines.filter((cb) => playersOwn(cb.token));
  if (!lines.length || own.some(stands)) return null;
  const pcs = own.length > 0 || Object.values(c.getFlag?.("world", OUT) ?? {}).some(Boolean);
  const fighters = lines.filter((cb) => !own.includes(cb) && stands(cb)).map((cb) => cb.token);
  const two = (key) => new Set(fighters.map(key)).size > 1;
  let key = (td) => (loose(td) ? `its own: ${td.id}` : side(td) < 0 ? "hostile" : "other");
  if (!two(key)) {
    if (pcs || pcTokens(fighters[0]?.parent).length || !two(kindOf)) return null;
    key = kindOf;
  }
  return { pcs, fighters, against: (a, b) => key(a) !== key(b) };
}

// What the fighters do, turn by turn, in the running fight (the table's window). did(c, {blow}): somebody moved, struck or cast;
// turned(c): the tracker stands somewhere else now; still(c, fighters): has it come to nothing? -> null | "idle" | "quiet", and the
// count starts again, so that a word from the table buys another Round.
export function createDeeds() {
  let fight = null, up = { key: null, ids: [] }, done = false, quiet = 1;
  const idle = new Set();
  const now = (c) => ({ key: `${c.round || 1}:${idOf(c.combatant)}`, ids: c.combatant ? groupLines(c, c.combatant).map(idOf) : [] });
  const begin = (c) => { fight = c.id; up = now(c); done = false; idle.clear(); quiet = c.round || 1; };
  return {
    turned(c) {
      if (!c) return;
      if (fight !== c.id) return begin(c);
      const next = now(c);
      if (next.key === up.key) return;
      if (!done) for (const id of up.ids) idle.add(id);
      done = false; up = next;
    },
    did(c, { blow = false } = {}) {
      if (!c) return;
      if (fight !== c.id) begin(c);
      done = true; idle.clear();
      if (blow) quiet = c.round || 1;
    },
    still(c, fighters) {
      const why = fighters.every((td) => idle.has(td.id)) ? "idle" : (c.round || 1) - quiet >= QUIET_ROUNDS ? "quiet" : null;
      if (why) { idle.clear(); quiet = c.round || 1; }
      return why;
    },
  };
}
export const deeds = createDeeds();
