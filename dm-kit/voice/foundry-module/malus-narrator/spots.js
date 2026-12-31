// Malus Narrator: sounds at a spot on the map, in each window (background sounds #174, Build 3; brief
// project-files/briefs/background-sounds.md). The Scene Maker makes them, as Foundry's own AmbientSounds flagged
// world.sceneMaker.spot (spots-engine.js says which and where), and Foundry plays them: louder as a token this window
// hears by comes near, muffled through a wall, on the player's own Environment slider. This file decides when one of
// ours is heard at all:
//   - "Background sounds" off, a test's mute or the DM's "> Do: sound off" silences them like the beds (beds.js hands
//     that in as quiet);
//   - a fire's sound follows its light: put out it stops, lit again it starts. Every window reads that from the light
//     itself, so nothing is written to the world for it.
// It also tells beds.js which layers the map sounds itself (covered), so a river or a fire is heard once. An
// AmbientSound that is not ours is never touched. globalThis.MalusSpots: engine, heard, state, trial.
import * as E from "./spots-engine.js";

const flagOf = (d) => d?.flags?.world?.sceneMaker ?? {};
const sizeOf = (scene) => Number(scene?.dimensions?.size ?? scene?.grid?.size) || 100;
const S = { quiet: () => false, changed: () => {}, trial: false, listening: false };

const ofScene = (scene) => [...(scene?.sounds ?? [])].filter((d) => flagOf(d).spot);
export function heard(d) {
  const f = flagOf(d), scene = d?.parent;
  if (!f.spot) return true;
  if (!S.trial && S.quiet(scene)) return false;
  return !f.fire || E.burning(d, scene?.lights, sizeOf(scene));
}
// the bed layers this window leaves to the map it shows. Only a window with a token to hear by hears the map: the
// Gamemaster window with none chosen keeps the bed's own river
export function covered(scene, data) {
  const listening = S.listening && globalThis.canvas?.scene?.id === scene?.id;
  return E.covered(ofScene(scene).map((d) => ({ kind: flagOf(d).spot, x: d.x, y: d.y })), scene?.lights, data, { listening, size: sizeOf(scene) });
}
// a change Foundry does not see by itself (the switch, the DM's word, a fire's light): it looks at each of ours again
export function refresh() {
  for (const p of globalThis.canvas?.sounds?.placeables ?? [])
    if (flagOf(p.document).spot && p.source && !!p.source.data?.disabled === p.isAudible) p.initializeSoundSource();
}

export function state() {
  const scene = globalThis.canvas?.scene;
  return { build: E.BUILD, listening: S.listening, trial: S.trial, scene: scene?.name ?? null,
    spots: (globalThis.canvas?.sounds?.placeables ?? []).filter((p) => flagOf(p.document).spot).map((p) => ({ id: p.document.id, kind: flagOf(p.document).spot, heard: p.isAudible, playing: !!p.sound?.playing })) };
}
// the PC step's: this one window hears them though the switch is off (with its Environment slider at 0, so silently)
function trial(on) { S.trial = !!on; refresh(); return S.trial; }

// at init, before a scene is drawn. quiet(scene): are background sounds silent there now
export function registerSpots(quiet) {
  S.quiet = quiet;
  const C = globalThis.CONFIG?.AmbientSound;
  if (!C?.objectClass) return;
  C.objectClass = class AmbientSound extends C.objectClass {
    get isAudible() { return super.isAudible && heard(this.document); }
  };
}
// changed(): what this window should hear may be another thing now
export function initSpots(changed) {
  S.changed = changed;
  const H = globalThis.Hooks;
  globalThis.MalusSpots = { build: E.BUILD, engine: E, heard, state, trial };
  for (const h of ["createAmbientLight", "deleteAmbientLight", "updateAmbientLight", "createAmbientSound", "deleteAmbientSound"]) H.on(h, () => S.changed());
  H.on("soundsRefresh", (layer, listeners) => {
    const now = !!listeners?.length;
    if (now !== S.listening) { S.listening = now; S.changed(); }
  });
}
