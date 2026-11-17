// Build the Malus ambient-sound playlists (Night of Blood), bind them to the scenes, and
// create the "Ambience" switcher macro. Safe to run again: it replaces only the playlists
// and macro it made (flag world.malusAmbience). Sounds live in Data/assets/malus-ambient
// (all CC0, see CREDITS.md there).
//
// Style: grimdark and Diablo-like (Dustin, 2026-11-14): weather and room sounds under dark
// ambient music. Levels: each file's loudness was measured and the volumes below put the beds
// at roughly -34 to -44 dB and music at about -38 dB after Foundry's 50% channel sliders, well
// under the narrator voice (interface channel, played at 0.9). Combat sits a little higher.
// Spare files not used yet: inn/old-tower-inn-loop.wav and inn/tavern-tune.ogg (cheerful inn
// tunes), cellar/lurking-evil.ogg, combat/medieval-battle.mp3 and combat/medieval-standoff.wav.
const A = "assets/malus-ambient/";
const FADE = 3000;
const env = (name, path, volume) => ({ name, path: A + path, volume, repeat: true, fade: FADE, channel: "environment" });
const mus = (name, path, volume) => ({ name, path: A + path, volume, repeat: true, fade: FADE, channel: "music" });

const PLAYLISTS = [
  { key: "road", name: "Ambience: Storm on the road", scene: "Night of Blood 1: Reikwald road", kind: "ambience",
    description: "Heavy rain, rolling thunder and wind in the trees, under a bleak drone.",
    sounds: [env("Rain and thunder", "storm/rain-thunder.ogg", 0.55), env("Wind", "storm/wind.ogg", 0.11),
             mus("Dirty rain (music)", "music/dirty-rain.flac", 0.28)] },
  { key: "taproom", name: "Ambience: Hooded Man taproom", scene: "Night of Blood 2: The Hooded Man", kind: "ambience",
    description: "Fire in the hearth, the storm muffled outside, a brooding guitar.",
    sounds: [env("Fireplace", "inn/fireplace.wav", 0.5), env("Storm outside", "storm/rain-thunder.ogg", 0.17),
             mus("Dark forest (music)", "music/dark-forest.mp3", 0.20)] },
  { key: "upstairs", name: "Ambience: Upstairs", scene: "Night of Blood 3: Upstairs", kind: "ambience",
    description: "Rain on the roof, wind at the shutters, something wrong in the dark.",
    sounds: [env("Rain on the roof", "storm/rain-thunder.ogg", 0.28), env("Wind at the shutters", "storm/wind.ogg", 0.056),
             mus("Echoes of the past (music)", "music/echoes-of-the-past.wav", 0.18)] },
  { key: "cellar", name: "Ambience: Cellar and shrine", scene: "Night of Blood 4: Cellar and shrine", kind: "ambience",
    description: "Dripping stone, a deep drone and an industrial horror pulse.",
    sounds: [env("Dripping water", "cellar/basement-drips.wav", 1.0), env("Deep drone", "cellar/ancient-caverns.ogg", 0.10),
             mus("Omen (music)", "music/omen.mp3", 0.08)] },
  { key: "grim", name: "Ambience: Grim music only", kind: "ambience", mode: CONST.PLAYLIST_MODES.SHUFFLE,
    description: "Dark ambient music with no weather, for travel, towns at night or anywhere else. Shuffles.",
    sounds: [mus("The world fell silent", "music/world-fell-silent.flac", 0.35), mus("Eternal sleep", "music/eternal-sleep.ogg", 0.26),
             mus("Menacing otherworld", "music/menacing-otherworld.mp3", 0.10), mus("Dark cavern", "music/dark-cavern.ogg", 0.14)] },
  { key: "standoff", name: "Tension: Standoff", kind: "tension",
    description: "Before blows: war horns, drawn steel, nobody moving yet. Plays over the scene's ambience.",
    sounds: [mus("War horns", "music/war-horns.mp3", 0.23)] },
  { key: "combat", name: "Tension: Combat", kind: "tension", mode: CONST.PLAYLIST_MODES.SEQUENTIAL,
    description: "A fight: symphonic black metal. Plays over the scene's ambience; stop it when the fight ends.",
    sounds: [mus("Some must fall", "music/some-must-fall.ogg", 0.22)] },
];

// ---- clear out what an earlier run made ----
for (const p of game.playlists.filter(p => p.getFlag("world", "malusAmbience") && !p.getFlag("world", "malusAmbience").suno)) await p.delete();
for (const m of game.macros.filter(m => m.getFlag("world", "malusAmbience"))) await m.delete();

let folder = game.folders.find(f => f.type === "Playlist" && f.name === "Ambience");
folder ??= await Folder.create({ name: "Ambience", type: "Playlist", color: "#4a3b2a", sorting: "m" });

const made = {};
let sort = 0;
for (const def of PLAYLISTS) {
  const p = await Playlist.create({
    name: def.name, description: def.description, folder: folder.id, sort: (sort += 100),
    mode: def.mode ?? CONST.PLAYLIST_MODES.SIMULTANEOUS, fade: FADE, channel: def.sounds[0].channel,
    flags: { world: { malusAmbience: { key: def.key, kind: def.kind } } },
  });
  // in a shuffle playlist each track plays once and the playlist moves on (and loops)
  const shuffle = def.mode === CONST.PLAYLIST_MODES.SHUFFLE;
  await p.createEmbeddedDocuments("PlaylistSound", def.sounds.map(s => shuffle ? { ...s, repeat: false } : s));
  made[def.key] = p;
  if (def.scene) {
    const s = game.scenes.getName(def.scene);
    if (s) await s.update({ playlist: p.id, playlistSound: null });
  }
}

// ---- the switcher macro (for Dustin at the table; the DM uses control-playlist) ----
const MACRO = String.raw`// Ambience switcher: pick the scene's ambience (only one plays at a time) and
// layer tension or combat music over it. Made by Malus DM\foundry\build-ambience.js.
const ours = game.playlists.filter(p => p.getFlag("world", "malusAmbience"));
const kind = p => p.getFlag("world", "malusAmbience").kind;
async function play(p) {
  for (const o of ours) {
    if (o !== p && kind(o) === kind(p) && o.playing) await o.stopAll();
  }
  if (!p.playing) await p.playAll();
}
const buttons = ours.map(p => ({ action: p.id, label: (p.playing ? "■ " : "") + p.name.replace(/^\w+: /, ""),
  callback: () => p.playing ? p.stopAll() : play(p) }));
buttons.push({ action: "stop", label: "Silence", callback: () => Promise.all(ours.filter(p => p.playing).map(p => p.stopAll())) });
foundry.applications.api.DialogV2.wait({
  window: { title: "Ambience" }, rejectClose: false,
  content: "<p>Ambience plays one at a time. Standoff or Combat plays on top. Click a playing one (■) to stop it.</p>",
  buttons,
});`;
await Macro.create({ name: "Ambience", type: "script", img: "icons/svg/sound.svg", command: MACRO,
  flags: { world: { malusAmbience: true } } });

({ playlists: Object.fromEntries(Object.entries(made).map(([k, p]) => [k, p.id])),
   scenes: game.scenes.filter(s => s.playlist).map(s => [s.name, s.playlist.name]) });
