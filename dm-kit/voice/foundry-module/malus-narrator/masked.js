// Malus Narrator: a foe hidden from the players keeps its name on the tracker (fifth practice night, 2027-01-02, #233; brief
// project-files/briefs/fifth-night-slips.md). WFRP4e 10.1.2 renames the combatant of a hidden token "???" with a
// question-mark picture (wfrp4e.js, its createCombatant and updateToken hooks, in every Gamemaster window; no setting for
// it), and did not give the name back when the token was shown. So code told the DM "It is ???'s turn: play it", and the DM
// guessed which goblin that was. Now the system's renaming is refused, and the combatant is hidden instead, Foundry's own
// way: the DM's side reads the real name, the players' tracker passes over it ("Someone unseen", combat.js), and it shows
// itself there as soon as its token does.
// Campaign-neutral. Tests: tools/test/masked.test.mjs.
import { tableGM as isTable } from "./table.js";

const MASK = "???";
const G = () => globalThis.game;
const warn = (e) => console.warn("Malus DM | a hidden foe on the tracker", e);
const isMask = (o) => o?.name === MASK;

// the real name and picture, for a combatant the system had masked already
const unmasked = (cb) => (isMask(cb) ? { name: cb.token?.name ?? cb.actor?.name ?? "someone", img: cb.token?.texture?.src ?? cb.actor?.img ?? null } : {});

// A combatant put right by what its token is now: {} when nothing is wrong
export function fix(cb) {
  const td = cb?.token;
  if (!td) return {};
  return { ...unmasked(cb), ...(!!td.hidden !== !!cb.hidden ? { hidden: !!td.hidden } : {}) };
}
async function put(cb) {
  const ch = fix(cb);
  if (Object.keys(ch).length) await cb.update(ch);
}

export function initMasked() {
  const H = globalThis.Hooks;
  // (false refuses the change, in the window that asks for it: the system asks in each of the Gamemasters')
  H.on("preUpdateCombatant", (cb, ch) => {
    if (!isMask(ch)) return undefined;
    if (isTable() && !cb.hidden) cb.update({ hidden: true }).catch(warn);
    return false;
  });
  H.on("updateToken", (td, ch) => {
    if (!isTable() || !("hidden" in (ch ?? {}))) return;
    for (const c of G().combats ?? []) for (const cb of c.combatants ?? []) if (cb.tokenId === td.id) put(cb).catch(warn);
  });
  // a fight that stood open when this came in
  if (isTable()) for (const c of G().combats ?? []) for (const cb of c.combatants ?? []) if (isMask(cb)) put(cb).catch(warn);
}
