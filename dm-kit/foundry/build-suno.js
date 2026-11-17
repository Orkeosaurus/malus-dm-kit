// Build the "Suno:" mood playlists from the tracks in Data/assets/malus-suno/<mood>/.
// Run it in a GM client (the Claude user) after adding or removing tracks. Safe to run again:
// it replaces only the Suno playlists it made, and only moods that have tracks get one.
// Moods, Suno style prompts and kinds live in Data/assets/malus-suno/moods.json.
//
// Levels: Suno tracks are mastered loud, so each track's loudness is measured here (gated RMS
// over the decoded audio) and its volume set to match the existing ambience track named in the
// mood's "ref", so the Suno music sits as far under the narrator as the CC0 music does.
// Measurements are cached on the "Suno music" folder so reruns only decode new files.
//
// The playlists carry flag world.malusAmbience {kind, suno: true}, so the malus-narrator
// module's ambience.js keeps one of each kind playing, ducks the scene ambience's music while
// a kind "music" Suno playlist plays, and the Ambience macro lists them.
const ROOT = "assets/malus-suno";
const FADE = 3000;
const AUDIO = /\.(mp3|wav|ogg|flac|m4a|opus|webm)$/i;

const { moods } = await (await fetch(`${ROOT}/moods.json`, { cache: "no-store" })).json();

let folder = game.folders.find(f => f.type === "Playlist" && f.name === "Suno music");
folder ??= await Folder.create({ name: "Suno music", type: "Playlist", color: "#5a1f1f", sorting: "m" });
const cache = foundry.utils.deepClone(folder.getFlag("world", "malusSunoLoudness") ?? {});

const ctx = new OfflineAudioContext(1, 1, 44100);
async function loudness(path) {
  if (cache[path] !== undefined) return cache[path];
  const buf = await ctx.decodeAudioData(await (await fetch(path)).arrayBuffer());
  // gated RMS: 400 ms blocks, blocks quieter than -60 dBFS (silence) left out
  const n = Math.floor(buf.sampleRate * 0.4), chans = [...Array(buf.numberOfChannels).keys()].map(c => buf.getChannelData(c));
  let sum = 0, count = 0;
  for (let i = 0; i + n <= buf.length; i += n) {
    let s = 0;
    for (const d of chans) for (let j = i; j < i + n; j++) s += d[j] * d[j];
    const ms = s / (n * chans.length);
    if (ms > 1e-6) { sum += ms; count++; }
  }
  const db = count ? 10 * Math.log10(sum / count) : -99;
  cache[path] = Math.round(db * 10) / 10;
  return cache[path];
}

// ---- clear out what an earlier run made ----
for (const p of game.playlists.filter(p => p.getFlag("world", "malusAmbience")?.suno)) {
  if (p.playing) await p.stopAll();
  await p.delete();
}

const made = {};
let sort = 0;
for (const mood of moods) {
  let files = [];
  try { files = (await foundry.applications.apps.FilePicker.implementation.browse("data", `${ROOT}/${mood.key}`)).files.filter(f => AUDIO.test(f)); }
  catch (e) { console.warn(`Malus Suno | no folder for ${mood.key}`, e); }
  sort += 100;
  if (!files.length) continue;
  const target = (await loudness(mood.ref.path)) + 20 * Math.log10(mood.ref.volume);
  const sounds = [];
  for (const path of files.sort()) {
    const db = await loudness(path);
    const volume = Math.min(1, Math.max(0.02, Math.round(10 ** ((target - db) / 20) * 1000) / 1000));
    const name = decodeURIComponent(path.split("/").pop()).replace(AUDIO, "").replace(/[-_]+/g, " ").trim();
    sounds.push({ name, path, volume, repeat: false, fade: FADE, channel: "music" });
  }
  const p = await Playlist.create({
    name: `Suno: ${mood.name}`, description: `Suno music for ${mood.when}.`, folder: folder.id, sort,
    mode: CONST.PLAYLIST_MODES.SHUFFLE, fade: FADE, channel: "music",
    flags: { world: { malusAmbience: { key: `suno-${mood.key}`, kind: mood.kind, suno: true } } },
  });
  await p.createEmbeddedDocuments("PlaylistSound", sounds);
  made[mood.key] = { playlist: p.name, tracks: sounds.map(s => `${s.name} @ ${s.volume}`) };
}
await folder.setFlag("world", "malusSunoLoudness", cache);
made;
