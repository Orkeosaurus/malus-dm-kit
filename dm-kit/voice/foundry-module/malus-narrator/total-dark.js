// Malus Narrator: on a map in total darkness, every token's own sight goes to 0 yards (total-dark-engine.js: Night
// Vision needs at least a faint light, Core p. 141); on any other map it comes back. The range taken away is kept on
// the token (flags.world.malusDarkRange) and given back when the map is lit again or the token is on a lit map.
// Table GM's window only (else the active GM): a token placed, a map's lighting changed, and at load the maps in view.
// #78: a token inside a light's dim reach (an opening to the sky, a lamp, someone's torch) is in faint light and keeps
// its own sight: on a dark map a token's move, a carried light and a map light changing sync the whole map again.
import * as E from "./total-dark-engine.js";
import { setTimeout, clearTimeout } from "./clock.js";

const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
const KEY = "malusDarkRange";

async function syncToken(t, dark) {
  const ch = E.darkChange(t.sight, t.getFlag("world", KEY), dark);
  if (!ch) return;
  await t.update({ "sight.range": ch.range, [`flags.world.${ch.keep == null ? `-=${KEY}` : KEY}`]: ch.keep }, { malusTotalDark: true, animate: false });
}
function faintLights(s) {
  const size = s.grid?.size ?? 100, out = [];
  for (const l of s.lights) if (!l.hidden) out.push({ x: l.x, y: l.y, dim: l.config?.dim ?? 0 });
  for (const t of s.tokens) if (!t.hidden && t.light?.dim > 0) out.push({ x: t.x + (t.width ?? 1) * size / 2, y: t.y + (t.height ?? 1) * size / 2, dim: t.light.dim });
  return out;
}
const centre = (t, s) => { const size = s.grid?.size ?? 100; return { x: t.x + (t.width ?? 1) * size / 2, y: t.y + (t.height ?? 1) * size / 2 }; };
async function syncScene(s) {
  if (!s) return;
  const dark = E.totalDark(s.environment);
  const lights = dark ? faintLights(s) : [], ppu = (s.grid?.size ?? 100) / (s.grid?.distance || 2);
  for (const t of s.tokens) await syncToken(t, dark && !E.inFaintLight(centre(t, s), lights, ppu));
}
const run = (f) => { if (tableGM()) f().catch((e) => console.error("Malus total dark |", e)); };
// moves and lights come in bursts (a token walks, a torch is lit): one sync per map after the burst settles
const waits = new Map();
const soon = (s) => {
  if (!s || !tableGM()) return;
  clearTimeout(waits.get(s.id));
  waits.set(s.id, setTimeout(() => { waits.delete(s.id); run(() => syncScene(s)); }, 250));
};

export function initTotalDark() {
  globalThis.MalusTotalDark = { syncScene, totalDark: (s) => E.totalDark(s?.environment) };
  run(async () => {
    const ids = new Set([game.scenes.active?.id, ...game.users.filter((u) => u.active).map((u) => u.viewedScene)].filter(Boolean));
    for (const id of ids) await syncScene(game.scenes.get(id));
  });
  const darkMap = (s) => s && E.totalDark(s.environment);
  Hooks.on("createToken", (t, o) => { if (!o?.malusTotalDark) soon(t.parent); });
  Hooks.on("updateToken", (t, ch, o) => {
    if (o?.malusTotalDark || !darkMap(t.parent) || !("x" in ch || "y" in ch || ch.light || "hidden" in ch)) return;
    soon(t.parent);
  });
  for (const h of ["createAmbientLight", "updateAmbientLight", "deleteAmbientLight"]) Hooks.on(h, (l) => { if (darkMap(l.parent)) soon(l.parent); });
  Hooks.on("updateScene", (s, ch) => { if (ch?.environment || ch?.active) run(() => syncScene(s)); });
}
