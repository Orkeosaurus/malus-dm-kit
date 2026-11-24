// Malus Narrator: /map for players (2026-11-20, thread "Build region-map travel"; Dustin: "could there be a /map
// command for players"). Brief: project-files/briefs/region-travel.md, "6. /map for players".
//   /map            the map with the party on it (the one journey show would pick: a book town's map in that town)
//   /map out | in   the next wider or closer map that holds the party
//   /map <name>     a map by name or id ("empire", "reikland", "old world"); an unclear name lists the choices
//   /map back       back to the scene the table is on
// On that player's screen only, as /rules works: it views a scene (never activates one), posts nothing and the DM is
// not told. A travel scene nobody has opened yet is made by the table GM window on request (travel.js); with no GM
// window on, it says so. The panel's Map button runs /map, and a second press /map back.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import * as G from "./travel-geo.js";
import { party, readState, tf, loadChain, spaceOf, mapScenes } from "./travel.js";

const CH = "module.malus-narrator";
const waits = new Map();
let lastAsk = { text: "", t: 0 };
let backTo = null;                   // the scene this window looked at before /map

const say = (t) => ui.notifications.info(t);
const warn = (t) => ui.notifications.warn(t);

function askGM(mapId, space) {
  const gm = game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.find((u) => u.active && u.isGM);
  if (!gm) return Promise.resolve({ error: "No Gamemaster window is open, so a map nobody has opened yet can't be made now." });
  const id = foundry.utils.randomID();
  return new Promise((resolve) => {
    const timer = setTimeout(() => { waits.delete(id); resolve({ error: "The Gamemaster window didn't answer in time." }); }, 20000);
    waits.set(id, { resolve, timer });
    game.socket.emit(CH, { malusTravel: { make: mapId, space, id, from: game.user.id } });
  });
}

// The space whose maps this window is about: the scene it is looking at, else the active one.
const viewing = () => canvas?.scene ?? game.scenes.get(game.user.viewedScene) ?? null;
const spaceNow = () => spaceOf(viewing() ?? game.scenes.active);

export async function mapCommand(text) {
  text = String(text ?? "").trim();
  if (game.user.name === "Claude" && !globalThis.MalusTravel?.testing) return null;   // the hidden login, except in the build test
  if (text === lastAsk.text && Date.now() - lastAsk.t < 1500) return null;   // Chat Commander and the core hook both see it
  lastAsk = { text, t: Date.now() };
  const cmd = G.parseMapCommand(text);
  const viewed = viewing();
  if (cmd.op === "back") {
    const to = (backTo && game.scenes.get(backTo)) || game.scenes.active;
    backTo = null;
    if (to && to.id !== viewed?.id) await to.view();
    return { back: to?.id ?? null };
  }
  const space = spaceNow(), ch = await loadChain(), st = readState(space);
  const maps = ch.maps;
  const pts = party(space).map((a) => st.pcs?.[a.id]?.w).filter(Boolean);
  const current = tf(viewed)?.map ?? null;
  const r = G.chooseMap(cmd, { maps, pts, current });
  if (r.error) { warn(r.error); return r; }
  if (r.choices) { say(`Which map? ${r.choices.join("; ")}`); return r; }
  let scene = mapScenes(space).find((s) => tf(s).map === r.id) ?? null;
  if (!scene) {
    if (game.user.isGM && globalThis.MalusTravel) { scene = await globalThis.MalusTravel.sceneForMap(r.id, space, { make: true }); if (scene) await globalThis.MalusTravel.sync(scene); }
    else {
      say(`Opening "${r.title}"…`);
      const a = await askGM(r.id, space);
      if (a.error) { warn(a.error); return a; }
      scene = game.scenes.get(a.scene) ?? null;
    }
  }
  if (!scene) { warn(`"${r.title}" can't be opened.`); return { error: "no scene" }; }
  if (!tf(viewed)?.map && viewed) backTo = viewed.id;
  if (scene.id !== viewed?.id) await scene.view();
  return { id: r.id, scene: scene.id };
}

// The panel's Map button: /map, or /map back while this window is on a travel map it opened.
export function toggleMap() {
  return mapCommand(tf(viewing())?.map && backTo ? "/map back" : "/map");
}

export function initMapCommand() {
  Hooks.on("chatMessage", (log, message) => {
    if (!G.isMapCommand(message)) return;
    mapCommand(String(message)).catch((e) => console.error("Malus DM | /map", e));
    return false;
  });
  const register = (cc) => {
    try {
      cc?.register?.({ name: "/map", module: "malus-narrator", description: "Look at the map with the party on it (only you)",
        icon: "<i class='fas fa-map'></i>", requiredRole: "NONE",
        callback: (chat, parameters) => { mapCommand(`/map ${parameters ?? ""}`).catch(() => {}); return {}; } });
    } catch (e) { console.warn("Malus DM | /map not registered with Chat Commander", e); }
  };
  if (game.chatCommands) register(game.chatCommands);
  Hooks.on("chatCommandsReady", register);
  game.socket.on(CH, async (msg) => {
    const a = msg?.malusTravelMade;
    if (!a || a.to !== game.user.id) return;
    const w = waits.get(a.id);
    if (!w) return;
    waits.delete(a.id); clearTimeout(w.timer);
    // the scene document reaches this window a moment after the GM made it
    for (let i = 0; i < 20 && a.scene && !game.scenes.get(a.scene); i++) await new Promise((r) => setTimeout(r, 150));
    w.resolve(a.error ? { error: a.error } : { scene: a.scene });
  });
  globalThis.MalusMap = { command: mapCommand, toggle: toggleMap };
  console.log("Malus DM | /map ready");
}
