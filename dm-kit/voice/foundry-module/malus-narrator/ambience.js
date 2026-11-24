// Malus ambience: the playlists made by Malus DM\foundry\build-ambience.js carry the flag
// world.malusAmbience {kind: "ambience" | "tension"}. Only one of each kind plays at a time:
// when one starts (from the DM's control-playlist tool, the Ambience macro, the sidebar or a
// scene change), the active GM's client stops the others of the same kind. So the DM can
// switch ambience with a single "play", and Standoff/Combat replace each other over it.
import { setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
const kindOf = (p) => p?.getFlag?.("world", "malusAmbience")?.kind;

Hooks.on("updatePlaylist", async (playlist, changes) => {
  if (changes.playing !== true || !(game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf) return;
  const kind = kindOf(playlist);
  if (!kind) return;
  for (const other of game.playlists) {
    if (other !== playlist && other.playing && kindOf(other) === kind) {
      try { await other.stopAll(); } catch (e) { console.error("Malus ambience | stop failed", e); }
    }
  }
});

// Suno music (Malus DM\foundry\build-suno.js): a "Suno:" playlist of kind "music" replaces the
// music bed of whatever ambience is playing, but keeps its weather and room sounds. Every
// client does this locally (nothing is saved): while one plays, the music-channel sounds of
// playing kind "ambience" playlists are faded to silence, and faded back when it stops.
// The same while music plays on Foundry Tube layer 1 (the score, a theme, music asked for: score.js sets
// MalusScore.duck on every client), so two musics never play over each other (2026-11-19).
const ducked = new Set();
function syncDuck() {
  const sunoPlaying = game.playlists.some(p => p.playing && kindOf(p) === "music") || !!globalThis.MalusScore?.duck;
  for (const p of game.playlists) {
    if (kindOf(p) !== "ambience") continue;
    for (const ps of p.sounds) {
      if ((ps.channel || p.channel) !== "music") continue;
      const snd = ps.sound;
      if (!ps.playing || !snd?.playing) { ducked.delete(ps); continue; }
      if (sunoPlaying && !ducked.has(ps)) { ducked.add(ps); snd.fade(0, { duration: 3000 }); }
      else if (!sunoPlaying && ducked.has(ps)) { ducked.delete(ps); snd.fade(ps.volume, { duration: 3000 }); }
    }
  }
}
// sounds load a moment after a playlist starts, so check on changes and every 2 seconds
Hooks.once("ready", () => setInterval(() => { try { syncDuck(); } catch (e) { console.error("Malus ambience | duck", e); } }, 2000));
