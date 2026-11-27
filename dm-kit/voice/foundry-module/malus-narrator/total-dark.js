// Malus Narrator: on a map in total darkness, every token's own sight goes to 0 yards (total-dark-engine.js: Night
// Vision needs at least a faint light, Core p. 141); on any other map it comes back. The range taken away is kept on
// the token (flags.world.malusDarkRange) and given back when the map is lit again or the token is on a lit map.
// Table GM's window only (else the active GM): a token placed, a map's lighting changed, and at load the maps in view.
import * as E from "./total-dark-engine.js";

const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
const KEY = "malusDarkRange";

async function syncToken(t, dark) {
  const ch = E.darkChange(t.sight, t.getFlag("world", KEY), dark);
  if (!ch) return;
  await t.update({ "sight.range": ch.range, [`flags.world.${ch.keep == null ? `-=${KEY}` : KEY}`]: ch.keep }, { malusTotalDark: true, animate: false });
}
async function syncScene(s) {
  if (!s) return;
  const dark = E.totalDark(s.environment);
  for (const t of s.tokens) await syncToken(t, dark);
}
const run = (f) => { if (tableGM()) f().catch((e) => console.error("Malus total dark |", e)); };

export function initTotalDark() {
  globalThis.MalusTotalDark = { syncScene, totalDark: (s) => E.totalDark(s?.environment) };
  run(async () => {
    const ids = new Set([game.scenes.active?.id, ...game.users.filter((u) => u.active).map((u) => u.viewedScene)].filter(Boolean));
    for (const id of ids) await syncScene(game.scenes.get(id));
  });
  Hooks.on("createToken", (t, o) => { if (!o?.malusTotalDark) run(() => syncToken(t, E.totalDark(t.parent?.environment))); });
  Hooks.on("updateScene", (s, ch) => { if (ch?.environment || ch?.active) run(() => syncScene(s)); });
}
