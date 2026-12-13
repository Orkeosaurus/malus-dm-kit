// Malus Narrator: a sandbox copy follows its real PC's owners (2026-11-27, issue #37 gap 1).
// A copy ("<PC> (Tutorial)", flag world.tutorialOf = the real PC) is made with its real PC's owners at a sandbox build
// or reset, but a player login given the real PC later (2026-11-20: a new player's login came after the build, and
// their copy showed them nothing) had to be added to the copy by hand. Now the table's GM window keeps them the same:
// when a real PC's ownership changes, and once at load for every copy (an owner added while no GM window ran).
// Only the copy's ownership changes: its sheet, tokens and flags stay as the sandbox left them.
const lc = (s) => String(s ?? "");
const isCopy = (a) => !!a?.getFlag?.("world", "tutorialCopy");

// The update that makes the copy's ownership the real PC's, or null when they already agree. Pure: tested by
// tools/test/copy-owners.test.mjs. A user the copy has and the real PC does not is left as they are: the gap was a
// missing owner, and a reset or "Restore <PC>" makes the copy match its real sheet in full.
export function ownershipUpdate(realOwn = {}, copyOwn = {}) {
  const out = {};
  for (const [id, lvl] of Object.entries(realOwn ?? {})) if (copyOwn?.[id] !== lvl) out[`ownership.${id}`] = lvl;
  return Object.keys(out).length ? out : null;
}

const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
// (a copy that fell to Chaos in the sandbox, #82, is nobody's until a reset or an undo: it follows no owner)
const copiesOf = (real) => game.actors.filter((a) => isCopy(a) && !a.getFlag("world", "fallen") && lc(a.getFlag("world", "tutorialOf")) === real.id);

export async function followOwners(real) {
  if (!real || isCopy(real)) return 0;
  let n = 0;
  for (const copy of copiesOf(real)) {
    const up = ownershipUpdate(real.ownership, copy.ownership);
    if (!up) continue;
    try { await copy.update(up); n++; } catch (e) { console.warn("Malus copy owners |", copy.name, e); }
  }
  return n;
}

export async function sweepOwners() {
  let n = 0;
  const reals = new Set(game.actors.filter(isCopy).map((c) => c.getFlag("world", "tutorialOf")));
  for (const id of reals) n += await followOwners(game.actors.get(id));
  return n;
}

Hooks.on("updateActor", (actor, changes) => {
  if (!game.user.isGM || !tableGM() || !("ownership" in (changes ?? {})) || isCopy(actor)) return;
  followOwners(actor);
});
Hooks.once("ready", () => {
  if (!game.user.isGM || !tableGM()) return;
  sweepOwners().then((n) => { if (n) console.log(`Malus copy owners | ${n} sandbox cop${n === 1 ? "y" : "ies"} given their real PC's owners`); });
});
globalThis.MalusCopyOwners = { ownershipUpdate, followOwners, sweepOwners };   // the PC step's test calls these
