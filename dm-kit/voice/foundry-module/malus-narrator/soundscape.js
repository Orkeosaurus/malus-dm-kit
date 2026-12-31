// Malus Narrator: scene soundscapes (2026-11-18).
// Each scene can carry a YouTube ambience track (scene flag world.soundscape: {mood} or {url, title},
// optional volume). On the table GM's client only, when the active scene changes, this plays the
// scene's track on Foundry Tube layer 2 (layer 1 stays free for music Dustin asks for). Once it is
// really playing, the built-in ambience playlists stop; "tension" playlists are never touched.
// If it fails (Foundry Tube off, no internet, a dead or blocked video), layer 2 stops, the scene's
// built-in playlist plays instead and the failure is kept for the DM Helper's status.
// The mood library is the DM Helper config's "soundscapes" (seeded from
// worlds/<world>/dm-helper/soundscape-moods.json when empty). The DM Helper action "soundscape"
// and the "Soundscape" macro send their requests here: globalThis.MalusSoundscape.handle(args).
// Layer 1 (2026-11-19): named music playlists and character themes from
// worlds/<world>/dm-helper/music-library.json (ops music, theme, library; the "YouTube Music" macro
// sends them here). See "music and character themes" below.
// The score (2026-11-19, score.js): music that fits the moment starts on layer 1 by itself (op score).
// Night and weather (2026-11-19): a scene's mood turns into its night or weather mood by itself, from the
// tables in soundscape-moods.json; a mood switched by hand (play) stays until resume or the next scene.
// The player window (2026-11-20, tube-window.js keeps it as it was left across reloads): op tube reads or sets it.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, tableUser, onStart } from "./table.js";   // which window acts as the table (#135)
import { createScore, initLevels, onLevels, findIn, themeIds, openingTracks, overlay } from "./score.js";
import { isPC } from "./party.js";
import * as Beds from "./beds.js";   // background sounds (#174): a mood with a sound bed starts no YouTube track
const LAYER = 1;                 // Foundry Tube tab index 1 = layer 2
const VOLUME = 30;
const CONFIRM_MS = 10000;
const PAUSE_MS = 3000;           // YouTube still says "playing" for a moment after it is told to pause
const JOURNAL = "DM Helper";
const CHANNEL = "module.malus-narrator";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const lc = (s) => String(s ?? "").trim().toLowerCase();

const S = { override: null, stopped: false, failure: null, lastOk: null, sceneId: null, variant: null, night: null, pausedAt: 0 };

function tube() {
  return game.modules.get("foundry-tube")?.active ? window.tubeApp ?? null : null;
}

export function videoId(url) {
  const u = String(url ?? "").trim();
  if (/^[\w-]{11}$/.test(u)) return u;
  const m = u.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

function layerNow(app, tab = LAYER) {
  const s = app?.tabsState?.[tab];
  const v = s?.playlist?.[s.currentIndex];
  if (!v) return null;
  return { id: v.id, title: v.title, playing: app.players?.[tab]?.getPlayerState?.() === 1 };
}

async function ready(app) {
  if (!app.rendered) {
    await app.render({ force: true });
    await wait(1500);
    if (game.settings.get("foundry-tube", "hideOnStartup") && app.element) app.element.style.display = "none";
  }
}

async function clearLayer(app, tab = LAYER) {
  const st = app.tabsState[tab];
  app.pauseVideo(tab);
  app.emitSocket("pause", { tabId: tab });
  st.playlist = []; st.currentIndex = -1;
  await app._syncPlaylistState(tab);
  app.updateTrackTitle(tab, "No Video");
}

function stopLayer() {
  const app = tube();
  if (!app) return;
  S.pausedAt = Date.now();
  try { app.pauseVideo(LAYER); app.emitSocket("pause", { tabId: LAYER }); } catch {}
}

function setLoop(app, on, tab = LAYER) {
  const st = app.tabsState[tab];
  st.isLooping = !!on;
  app.emitSocket("syncLoop", { isLooping: st.isLooping, tabId: tab });
  app.element?.querySelector(`.tube-instance[data-tab-index="${tab}"] [data-action="toggleLoop"]`)?.classList.toggle("active", st.isLooping);
}

async function setVolume(app, v, tab = LAYER) {
  v = Math.min(100, Math.max(0, Math.round(Number(v))));
  app.tabVolumes[tab] = v;
  app._applyVolume(tab);
  const s = game.settings.get("foundry-tube", "tabVolumes") || {};
  s[tab] = v;
  await game.settings.set("foundry-tube", "tabVolumes", s);
  app.emitSocket("syncVolume", { tabId: tab, mix: v });
}

// ---------- the mood library ----------
const helperJournal = () => game.journal.getName(JOURNAL);
let MF = null;   // worlds/<world>/dm-helper/soundscape-moods.json, read at most once a minute: moods, made, night, weather
async function moodsFile() {
  if (MF && Date.now() - MF.at < 60000) return MF.data;
  let data = {};
  try {
    const r = await fetch(`worlds/${game.world.id}/dm-helper/soundscape-moods.json?t=${Date.now()}`, { cache: "no-store" });
    if (r.ok) data = await r.json();
  } catch {}
  MF = { at: Date.now(), data };
  return data;
}
async function moods() {
  const j = helperJournal();
  const cfg = j?.getFlag("world", "dmHelperConfig") ?? {};
  const seed = (await moodsFile()).moods ?? {};
  // the config is the live copy; a mood the file has and the config doesn't (added to the file later) joins it
  if (cfg.soundscapes && Object.keys(cfg.soundscapes).length) return { ...seed, ...cfg.soundscapes };
  if (j && Object.keys(seed).length) {
    const next = foundry.utils.mergeObject(foundry.utils.deepClone(cfg), { soundscapes: seed }, { inplace: false });
    await j.unsetFlag("world", "dmHelperConfig");
    await j.setFlag("world", "dmHelperConfig", next);
  }
  return seed;
}

async function saveMood(name, entry) {
  const j = helperJournal();
  if (!j) throw new Error('the "DM Helper" journal is missing (run the DM Helper once)');
  const cfg = foundry.utils.deepClone(j.getFlag("world", "dmHelperConfig") ?? {});
  cfg.soundscapes = { ...(await moods()), [lc(name)]: entry };
  await j.unsetFlag("world", "dmHelperConfig");
  await j.setFlag("world", "dmHelperConfig", cfg);
}

// {mood} | {url, title} -> {url, id, title, volume, mood?}
async function resolve(spec) {
  if (!spec) return null;
  if (spec.mood) {
    const lib = await moods();
    const m = lib[lc(spec.mood)];
    if (!m) throw new Error(`no mood "${spec.mood}" (moods: ${Object.keys(lib).join(", ") || "none"})`);
    return { url: m.url, id: videoId(m.url), title: m.title ?? spec.mood, volume: spec.volume ?? m.volume ?? VOLUME, mood: lc(spec.mood) };
  }
  const id = videoId(spec.url);
  if (!id) throw new Error(`"${spec.url}" is not a YouTube video link`);
  return { url: spec.url, id, title: spec.title ?? spec.url, volume: spec.volume ?? VOLUME };
}

const describe = (t) => (t ? `${t.mood ? `mood "${t.mood}": ` : ""}${t.title}` : "none");
const binding = (scene) => scene?.getFlag("world", "soundscape") ?? null;

// ---------- night and weather (2026-11-19) ----------
// The mood that plays for a scene's own mood now: its weather mood on an outdoor scene with that weather (the
// DM Tools fx preset, kept in the scene flag world.weather; a preset counts when it contains the word), else
// its night mood from 22:00 to 05:00, else itself. file: soundscape-moods.json ({night, weather}).
export function moodNow(base, { night = false, weather = null, outdoor = true } = {}, file = {}) {
  const b = lc(base);
  if (outdoor && weather) {
    const w = lc(weather), k = Object.keys(file.weather ?? {}).find((x) => w.includes(lc(x)));
    if (k) return { mood: lc(file.weather[k]), why: lc(weather) };
  }
  if (night && file.night?.[b]) return { mood: lc(file.night[b]), why: "night" };
  return { mood: b, why: null };
}
function hourNow() {
  try { const cal = globalThis.CALENDARIA?.api; if (cal?.timestampToDate) { const h = Number(cal.timestampToDate(game.time.worldTime).hour); if (Number.isFinite(h)) return h; } } catch {}
  const t = Number(game.time?.worldTime ?? 43200);
  return Math.floor((((t % 86400) + 86400) % 86400) / 3600);
}
export const isNight = (h) => h >= 22 || h < 5;
// a place the Scene Maker made: its mood from soundscape-moods.json "made" (now, then by, then kind), or null
export function madeMoodFrom(make, made = {}) {
  for (const f of ["now", "by", "kind"]) { const v = lc(make?.[f]); if (v && made[f]?.[v]) return lc(made[f][v]); }
  return null;
}
export async function madeMood(make) { return madeMoodFrom(make, (await moodsFile()).made ?? {}); }
const weatherOf = (scene) => scene?.getFlag?.("world", "weather") ?? null;
function outdoorScene(scene) {
  const f = scene?.getFlag?.("world", "sceneMaker") ?? {};
  return !(f.indoor || f.underground || f.rec?.indoor || f.rec?.underground);
}

// ---------- the built-in ambience ----------
const kindOf = (p) => p?.getFlag("world", "malusAmbience")?.kind ?? null;
async function stopAmbience(scene) {
  for (const p of game.playlists) {
    if (!p.playing) continue;
    if (kindOf(p) === "ambience" || (p.id === scene?.playlist?.id && kindOf(p) !== "tension")) {
      try { await p.stopAll(); } catch {}
    }
  }
}
async function builtIn(scene) {
  const p = scene?.playlist;
  if (p && !p.playing) { try { await p.playAll(); } catch {} }
}

// ---------- playing ----------
async function play(track, scene) {
  const app = tube();
  if (!app) return fail("Foundry Tube is switched off", track, scene);
  if (game.audio?.locked) {
    // Browsers start sound only after a click or key press in this window. Never wait here (that
    // would hold every other request): play the active scene's track once the window is unlocked.
    waitForUnlock();
    return "waiting: sound is locked in the Gamemaster window until someone clicks in it; the track starts then";
  }
  try {
    await ready(app);
    const cur = layerNow(app);
    if (cur?.id === track.id && cur.playing && Date.now() - S.pausedAt > PAUSE_MS) {   // not one a stop is just reaching
      await stopAmbience(scene);
      S.lastOk = { t: Date.now(), track };
      return `already playing ${describe(track)}`;
    }
    await clearLayer(app);
    setLoop(app, true);
    await app._handleImport(LAYER, track.url);
    await setVolume(app, track.volume ?? VOLUME);
  } catch (e) {
    return fail(`Foundry Tube error (${e?.message ?? e})`, track, scene);
  }
  const end = Date.now() + CONFIRM_MS;
  while (Date.now() < end) {
    await wait(500);
    const now = layerNow(app);
    if (now?.playing && now.id === track.id) {
      await stopAmbience(scene);
      S.failure = null;
      S.lastOk = { t: Date.now(), track };
      return `playing ${describe(track)} on layer 2`;
    }
  }
  return fail("the video didn't start within 10 seconds (no internet, or the video is gone or can't be embedded)", track, scene);
}

async function fail(why, track, scene) {
  stopLayer();
  await builtIn(scene);
  S.failure = { t: Date.now(), why, track: track ? describe(track) : "", scene: scene?.name ?? "" };
  console.warn(`Malus DM | soundscape failed: ${why}`);
  return `FAILED: ${why}. ${scene?.playlist ? `The built-in ambience "${scene.playlist.name}" plays instead.` : "No built-in ambience on this scene."}`;
}

// The active scene's own soundscape, or silence on layer 2 (the built-in ambience plays as usual).
async function apply(scene = game.scenes.active) {
  S.sceneId = scene?.id ?? null;
  S.night = isNight(hourNow());
  if (S.stopped) return "stopped by hand (resume to restart)";
  const b = binding(scene);
  if (!b) {
    const app = tube();
    if (app && layerNow(app)?.playing) stopLayer();
    return `"${scene?.name ?? "?"}" has no soundscape: the built-in ambience plays`;
  }
  let track;
  S.variant = null;
  // background sounds (#174): a mood with a sound bed plays in every window by beds.js, so layer 2 falls silent; a
  // people place keeps its track, and its weather is beds.js's layer, not another track
  const beds = Beds.bedsOn();
  const word = beds ? scene?.getFlag("world", "soundBed") ?? null : null;      // the DM's word: a bed, or silence
  if (beds && (word?.bed || word?.off || (b.mood && Beds.bedOfMood(b.mood, await moodsFile())))) {
    stopLayer();
    await stopAmbience(scene);
    S.failure = null;
    return word?.off ? `"${scene?.name ?? "?"}": sounds are off by the DM's word` : word?.bed ? `"${scene?.name ?? "?"}" plays the sound bed "${word.bed}" by the DM's word: no YouTube track on layer 2`
      : `"${scene?.name ?? "?"}" has a sound bed (mood "${lc(b.mood)}"): no YouTube track on layer 2`;
  }
  if (b.mood) {
    const v = moodNow(b.mood, { night: S.night, weather: beds ? null : weatherOf(scene), outdoor: outdoorScene(scene) }, await moodsFile());
    if (v.why && v.mood !== lc(b.mood)) {
      try { track = await resolve({ ...b, mood: v.mood }); S.variant = { base: lc(b.mood), mood: v.mood, why: v.why }; }
      catch { track = null; }                                // no such mood in the library: the scene's own
    }
  }
  if (!track) { try { track = await resolve(b); } catch (e) { return fail(e.message, null, scene); } }
  return play(track, scene);
}
// the world clock crossed into or out of night, or the weather changed: the scene's own mood again (not a hand pick)
function reapply() {
  if (!tableGM()) return;
  serial(() => (S.override || S.stopped ? null : apply()));
}

let unlockWaiting = false;
function waitForUnlock() {
  if (unlockWaiting) return;
  unlockWaiting = true;
  const go = () => {
    if (!unlockWaiting) return;
    unlockWaiting = false;
    setTimeout(() => serial(() => (S.override ? play(S.override, game.scenes.active) : apply())), 500);
    setTimeout(() => { const p = M.pending; M.pending = null; if (p && Date.now() - p.at < PENDING_MS) serial(p.job); }, 1000);   // music or a theme asked for meanwhile (not a stale one)
    setTimeout(() => SC?.onUnlock(), 1500);                  // score music asked for meanwhile, while its moment lasts
  };
  Promise.resolve(game.audio?.unlock).then(go, () => {});
  for (const ev of ["pointerdown", "keydown"]) document.addEventListener(ev, go, { once: true, capture: true });
}

// Nobody clicks in the hidden login's window, and with no Gamemaster window open it is the one that runs the music (#168).
// Its Edge lets a video start without a click (login-edge.mjs); what is left is Foundry's own wait for a first click or
// key, so it gets a key no one has bound. -> did it have to
export function wakeSound() {
  if (game.user?.name !== "Claude" || !game.audio?.locked) return false;
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "F24", code: "F24", bubbles: true }));
  return true;
}

let chain = Promise.resolve();
const serial = (fn) => (chain = chain.then(fn, fn));
let timer = null;
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => serial(() => { S.override = null; S.stopped = false; return apply(); }), 2000);
}

function findScene(s) {
  if (!s) return game.scenes.active ?? canvas?.scene ?? null;
  return game.scenes.get(s) ?? game.scenes.find((x) => lc(x.name) === lc(s)) ?? game.scenes.find((x) => lc(x.name).includes(lc(s))) ?? null;
}

export function state() {
  const scene = game.scenes.active;
  const app = tube();
  const now = app ? layerNow(app) : null;
  return {
    scene: scene?.name ?? null, binding: binding(scene), override: S.override ? describe(S.override) : null,
    stopped: S.stopped, layer2: now ? { title: now.title, url: `https://youtu.be/${now.id}`, playing: now.playing } : null,
    ambience: game.playlists.filter((p) => p.playing && kindOf(p) !== "tension").map((p) => p.name),
    tension: game.playlists.filter((p) => p.playing && kindOf(p) === "tension").map((p) => p.name),
    failure: S.failure, tube: !!app, tags: SC?.tagCounts?.() ?? null,
  };
}

export function statusLine() {
  const s = state();
  const fail = s.failure && Date.now() - s.failure.t < 6 * 3600e3
    ? ` Last failure ${new Date(s.failure.t).toLocaleTimeString()}: ${s.failure.why}${s.failure.track ? ` (${s.failure.track})` : ""}.` : "";
  if (!s.tube) return `Soundscape: Foundry Tube is off; built-in ambience ${s.ambience.join(", ") || "none"}.${fail}`;
  if (unlockWaiting) return `Soundscape: waiting for a click in the Gamemaster window (sound is locked until then); this scene's soundscape: ${s.binding ? (s.binding.mood ? `mood "${s.binding.mood}"` : `"${s.binding.title ?? s.binding.url}"`) : "none"}.${fail}${musicNote()}`;
  const what = s.layer2?.playing ? `playing "${s.layer2.title}"${s.override ? " (a mood change by hand)" : ""}`
    : s.stopped ? "stopped by hand" : "nothing on layer 2";
  const bound = s.binding ? (s.binding.mood ? `mood "${s.binding.mood}"${S.variant ? ` (${S.variant.why}: "${S.variant.mood}")` : ""}` : `"${s.binding.title ?? s.binding.url}"`) : "none (built-in ambience)";
  return `Soundscape: ${what}; this scene's soundscape: ${bound}; built-in ambience playing: ${s.ambience.join(", ") || "none"}.${fail}${Beds.statusPart()}${musicNote()}`;
}

// ---------- music and character themes on layer 1 (2026-11-19) ----------
// The library (worlds/<world>/dm-helper/music-library.json, read fresh each time) has "music": named
// YouTube playlists, and "themes": a few tracks for one character's moment. Both play on Foundry Tube
// layer 1 (tab 0) at the volume the library gives. A playlist is read live, the whole list, from its
// watch page through Foundry Tube's web proxies (the playlist page stops at 100), shuffled here (Foundry
// Tube's own shuffle can pick a track that isn't there), leaving out theme tracks; the library's track
// list is the fallback. A theme remembers what layer 1 had and "theme end" puts that back. A track
// YouTube refuses (gone, can't be embedded) is skipped. Runs on the table GM's window like the rest.
const MUSIC = 0;                 // Foundry Tube tab index 0 = layer 1
const M = { theme: null, before: null, playing: null, ids: null, pending: null };   // playing: the music's name, ids: its queue
const PENDING_MS = 10 * 60e3;    // music or a theme asked for while sound is locked starts on the click only within this
// pending: {job, what, at}, one request waiting for that click; a newer music, theme or theme end replaces or cancels it

function musicNote() {
  const theme = M.theme ? ` Theme "${M.theme}" is on layer 1: end it when the moment is over (YouTube Music {action: "theme", end: true}).` : "";
  const score = SC?.statusNote() ?? "";
  return `${theme}${score ? ` ${score}` : ""}`;
}

async function library() {
  try {
    const r = await fetch(`worlds/${game.world.id}/dm-helper/music-library.json?t=${Date.now()}`, { cache: "no-store" });
    if (r.ok) { const j = await r.json(); return { music: j.music ?? {}, themes: j.themes ?? {}, score: overlay(j.score ?? {}, keptScore()), opening: j.opening ?? {} }; }
  } catch {}
  return { music: {}, themes: {}, score: overlay({}, keptScore()), opening: {} };
}
// Tags made in play (score.js upkeep, #38): the DM Helper config's "score" {tags}, laid over the file's line by line.
function keptScore() { try { return helperJournal()?.getFlag("world", "dmHelperConfig")?.score ?? {}; } catch { return {}; } }
async function keepTag(key, line) {
  const j = helperJournal();
  if (!j) throw new Error('the "DM Helper" journal is missing (run the DM Helper once)');
  const cfg = foundry.utils.deepClone(j.getFlag("world", "dmHelperConfig") ?? {});
  cfg.score = { ...(cfg.score ?? {}), tags: { ...(cfg.score?.tags ?? {}), [key]: line } };
  // unset, then set, as saveMood: setFlag alone deep-merges, and a field the new line drops (wrong, asked) would stay
  await j.unsetFlag("world", "dmHelperConfig");
  await j.setFlag("world", "dmHelperConfig", cfg);
}

// The live playlist as last read ({id, title}), for tracks named by title (find) until their id is pinned in
// the library. Read in the background after a reload and whenever music reads it; until then the library's saved list.
const LIVE = { list: null, at: 0, reading: null };
async function readLive(app) {
  const lib = await library();
  const e = Object.values(lib.music).find((x) => listId(x.url));
  if (!e || !app) return null;
  const list = await livePlaylist(app, e.url);
  if (list) { LIVE.list = list; LIVE.at = Date.now(); }
  return list;
}
export async function liveList({ wait: must = false } = {}) {
  const app = tube();
  if (!LIVE.list && app && (must || !LIVE.reading)) {
    LIVE.reading ??= readLive(app).finally(() => { LIVE.reading = null; });
    if (must) await LIVE.reading;
  }
  if (LIVE.list) return LIVE.list;
  const lib = await library();
  return Object.values(lib.music).flatMap((x) => x.tracks ?? []).map((x) => ({ id: videoId(x?.id ?? x), title: x?.title ?? "" })).filter((x) => x.id);
}
// a track of a theme or music entry: {id} or {find} (its title in the live playlist)
function trackId(x, live) {
  const id = videoId(x?.id ?? (typeof x === "string" ? x : null));
  return id ?? (x?.find ? findIn(live, x.find)?.id ?? null : null);
}

// The theme whose tracks layer 1 holds, exactly, or null. After the Gamemaster window is reloaded during
// a theme, M is empty while the theme still plays for everyone; this finds it again.
function themeOnLayer(lib, st) {
  const ids = new Set((st?.playlist ?? []).map((x) => x.id));
  if (!ids.size) return null;
  const known = [...(st?.playlist ?? []), ...(LIVE.list ?? [])];
  return Object.keys(lib.themes).find((k) => {
    const t = (lib.themes[k].tracks ?? []).map((x) => trackId(x, known));
    return t.length === ids.size && t.every((id) => id && ids.has(id));
  }) ?? null;
}

const keyOf = (lib, name) => Object.keys(lib).find((k) => lc(k) === lc(name)) ?? null;
const listId = (url) => String(url ?? "").match(/[?&]list=([\w-]+)/)?.[1] ?? null;
const item = (id, title, author = "YouTube", duration = "") => ({ id, title: title || "Video", author, thumb: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, duration });
function shuffled(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// The JSON object that starts at text[from] (strings and escapes respected), or null.
function objectAt(text, from) {
  let depth = 0, str = false, esc = false;
  for (let k = from; k < text.length; k++) {
    const c = text[k];
    if (str) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') str = false; continue; }
    if (c === '"') str = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) { try { return JSON.parse(text.slice(from, k + 1)); } catch { return null; } }
  }
  return null;
}

// Every track of a YouTube playlist, read now, or null.
async function livePlaylist(app, url) {
  const list = listId(url);
  if (!list) return null;
  const v = videoId(url);
  let text = null;
  try { text = await Promise.race([app._fetchText(`https://www.youtube.com/watch?${v ? `v=${v}&` : ""}list=${list}`), wait(15000).then(() => null)]); } catch {}
  const at = text ? text.indexOf("ytInitialData") : -1;
  const data = at < 0 ? null : objectAt(text, text.indexOf("{", at));
  const pl = data?.contents?.twoColumnWatchNextResults?.playlist?.playlist;
  const items = (pl?.contents ?? []).map((c) => c.playlistPanelVideoRenderer).filter((x) => x?.videoId)
    .map((x) => item(x.videoId, x.title?.simpleText ?? x.title?.runs?.map((r) => r.text).join(""), x.shortBylineText?.runs?.[0]?.text, x.lengthText?.simpleText));
  return items.length ? items : null;
}

// {list, live}: a playlist link is read live; else (or if that fails) the entry's own tracks; else its one video.
async function tracksOf(app, e) {
  if (listId(e.url) && e.live !== false) {
    const live = await livePlaylist(app, e.url);
    if (live) return { list: live, live: true };
  }
  const finds = (e.tracks ?? []).some((x) => x?.find && !x?.id);
  const known = finds ? await liveList({ wait: true }) : [];
  const own = (e.tracks ?? []).map((x) => {
    const id = trackId(x, known);
    return { id, title: (x?.find && known.find((y) => y.id === id)?.title) || x?.title };
  }).filter((x) => x.id).map((x) => item(x.id, x.title));
  if (own.length) return { list: own, live: false };
  const one = videoId(e.url);
  return { list: one ? [item(one, e.title)] : [], live: false };
}

// Skip a track YouTube won't play (the player is made lazily, so this is called while confirming too).
function skipErrors(app) {
  const p = app.players?.[MUSIC];
  if (!p?.addEventListener || p.__malusSkip) return;
  p.__malusSkip = true;
  p.addEventListener("onError", (e) => {
    if (!tableGM()) return;
    console.warn(`Malus DM | layer 1: YouTube can't play "${layerNow(app, MUSIC)?.title ?? "?"}" (error ${e?.data}), next track`);
    app.playNext(MUSIC);
  });
}

// Put a queue on layer 1 and start it at list[index] (time in seconds), or only cue it (play false).
async function startQueue(app, list, { volume, loop = false, index = 0, time = 0, play: go = true } = {}) {
  const st = app.tabsState[MUSIC];
  app.pauseVideo(MUSIC);
  app.emitSocket("pause", { tabId: MUSIC });
  if (st.isShuffling) { st.isShuffling = false; app.emitSocket("syncShuffle", { isShuffling: false, tabId: MUSIC }); }
  st.playlist = list; st.currentIndex = index;
  setLoop(app, loop, MUSIC);
  await app._syncPlaylistState(MUSIC);
  if (volume !== undefined) await setVolume(app, volume, MUSIC);
  const v = list[index];
  app.updateTrackTitle(MUSIC, v.title);
  if (go) {
    app.broadcastState(MUSIC, v.id, time, true);
    if (time > 1) setTimeout(() => { app.playVideo(MUSIC, time); app.emitSocket("play", { time, tabId: MUSIC }); }, 1500);
  } else {
    st.localVideoId = v.id;
    app.players?.[MUSIC]?.cueVideoById?.(v.id, time);
    app.emitSocket(null, { action: "syncState", tabId: MUSIC, videoId: v.id, time, isPlaying: false, isLooping: !!loop, isShuffling: false, sentAt: Date.now() });
  }
  skipErrors(app);
}

async function started(app, ids) {
  const end = Date.now() + CONFIRM_MS;
  while (Date.now() < end) {
    await wait(500);
    skipErrors(app);
    const now = layerNow(app, MUSIC);
    if (now?.playing && ids.has(now.id)) return now;
  }
  return null;
}

const lockedNote = (what) => `waiting: sound is locked in the Gamemaster window until someone clicks in it; ${what} starts then`;
const notStarted = (what) => `FAILED: ${what} didn't start within 10 seconds (no internet, YouTube refused the track, or the Gamemaster window is closed). Nothing else changed.`;

async function music(a) {
  const app = tube();
  if (!app) return "Foundry Tube is switched off, so no music can play";
  const lib = await library();
  const key = keyOf(lib.music, a.name);
  if (!key) return `no music "${a.name ?? ""}" (music: ${Object.keys(lib.music).join(", ") || "none"})`;
  if (game.audio?.locked) { M.pending = { job: () => music(a), what: `music "${key}"`, at: Date.now() }; waitForUnlock(); return lockedNote(`music "${key}"`); }
  M.pending = null;
  const e = lib.music[key];
  await ready(app);
  const cur = layerNow(app, MUSIC);
  if (!M.theme && M.playing === key && cur?.playing && M.ids?.has(cur.id)) return `music "${key}" is already playing ("${cur.title}"); {action: "next"} skips a track`;
  let { list, live } = await tracksOf(app, e);
  if (live) { LIVE.list = list; LIVE.at = Date.now(); }
  if (e.skipThemes !== false) {
    const theirs = themeIds(lib.themes, list);              // a theme track named by title is found in this list
    for (const x of openingTracks(lib.opening, list)) theirs.add(x.id);   // and the session opening's, the same way
    list = list.filter((x) => !theirs.has(x.id));
  }
  if (!list.length) return `music "${key}" has no tracks to play`;
  if (e.shuffle !== false) list = shuffled(list);
  const ended = M.theme;
  M.theme = null; M.before = null; M.playing = key; M.ids = new Set(list.map((x) => x.id));
  await startQueue(app, list, { volume: a.volume ?? e.volume ?? VOLUME });
  const now = await started(app, M.ids);
  if (!now) { M.playing = null; M.ids = null; return notStarted(`music "${key}"`); }
  SC?.onMusic();                                            // the whole shuffle holds the score until it is stopped
  return `layer 1: music "${key}" playing, ${list.length} tracks${e.shuffle !== false ? " shuffled" : ""}${live ? "" : " (YouTube couldn't be read, so the library's saved track list)"}; now "${now.title}"${ended ? `; theme "${ended}" ended` : ""}`;
}

async function theme(a) {
  const app = tube();
  if (!app) return "Foundry Tube is switched off, so no theme can play";
  const lib = await library();
  // pc, not "for": Foundry's Macro.execute and the MCP bridge make every args key a parameter name
  let key = keyOf(lib.themes, a.name);
  if (!key && a.pc) {
    const theirs = Object.keys(lib.themes).filter((k) => lc(lib.themes[k].for) === lc(a.pc));
    if (theirs.length > 1) return `${a.pc} has ${theirs.length} themes: ${theirs.map((k) => `"${k}" (when: ${lib.themes[k].when ?? "?"})`).join("; ")}. Ask for one by name.`;
    key = theirs[0] ?? null;
  }
  if (!key) return `no theme "${a.name ?? a.pc ?? ""}" (themes: ${Object.entries(lib.themes).map(([k, t]) => `${k}${t.for ? ` (${t.for})` : ""}`).join(", ") || "none"})`;
  if (game.audio?.locked) { M.pending = { job: () => theme(a), what: `theme "${key}"`, at: Date.now() }; waitForUnlock(); return lockedNote(`theme "${key}"`); }
  M.pending = null;
  const e = lib.themes[key];
  await ready(app);
  const { list } = await tracksOf(app, e);
  if (!list.length) return `theme "${key}" has no tracks to play`;
  if (!M.theme) { const left = themeOnLayer(lib, app.tabsState[MUSIC]); if (left) { M.theme = left; M.before = null; } }
  const cur = layerNow(app, MUSIC);
  if (M.theme === key && cur?.playing && list.some((x) => x.id === cur.id)) return `theme "${key}" is already playing ("${cur.title}")`;
  if (!M.theme) M.before = snapshot(app);                    // what layer 1 had, to put back at theme end
  M.theme = key;
  SC?.onTheme(true);
  await startQueue(app, e.shuffle ? shuffled(list) : list, { volume: a.volume ?? e.volume ?? VOLUME });
  const now = await started(app, new Set(list.map((x) => x.id)));
  if (!now) { await endTheme(); return notStarted(`theme "${key}"`); }
  const b = M.before;
  return `layer 1: theme "${key}" playing ("${now.title}"). End it when the moment is over with {action: "theme", end: true}; that ${b?.playing ? `brings back ${b.music ? `music "${b.music}"` : `"${b.playlist[b.index].title}"`}` : "stops layer 1"}.`;
}

async function endTheme() {
  const app = tube();
  const queued = M.pending?.what ?? null;
  M.pending = null;
  const cancelled = queued ? `${queued} hadn't started (sound is locked in the Gamemaster window) and won't start now` : "";
  let note = "";
  if (!M.theme) {
    // The Gamemaster window was reloaded during a theme: end it all the same, and go quiet.
    const key = themeOnLayer(await library(), app?.tabsState?.[MUSIC]);
    if (!key) return cancelled || "no theme is playing";
    M.theme = key; M.before = null;
    note = " (the Gamemaster window was reloaded since it started, so what played before can't come back)";
  }
  const was = M.theme, b = M.before;
  M.theme = null; M.before = null;
  if (!app) return `theme "${was}" ended`;
  if (!b) { await clearLayer(app, MUSIC); SC?.onTheme(false); return `theme "${was}" ended; layer 1 is quiet${note}`; }
  await restore(app, b);
  SC?.onTheme(!!b.playing);
  return `theme "${was}" ended; layer 1 ${b.playing ? "plays" : "has back, stopped,"} ${b.music ? `music "${b.music}"` : `"${b.playlist[b.index].title}"`}`;
}

// What layer 1 holds now, to bring back later (a theme, the score), or null when it is empty. music: the named
// music's name, only while layer 1 still holds that music's queue (not a track played since by hand).
function snapshot(app) {
  const st = app.tabsState[MUSIC], p = app.players?.[MUSIC];
  if (!st.playlist.length || st.currentIndex < 0) return null;
  const ours = !!M.playing && st.playlist.every((x) => M.ids?.has(x.id));
  return { playlist: [...st.playlist], index: st.currentIndex, time: p?.getCurrentTime?.() ?? 0, playing: p?.getPlayerState?.() === 1,
    loop: !!st.isLooping, volume: app.tabVolumes?.[MUSIC] ?? VOLUME, music: ours ? M.playing : null, ids: ours ? [...M.ids] : null };
}
async function restore(app, b) {
  M.playing = b?.music ?? null; M.ids = b?.ids ? new Set(b.ids) : null;
  await startQueue(app, b.playlist, { volume: b.volume, loop: b.loop, index: b.index, time: b.time, play: b.playing });
}

async function listLibrary() {
  const lib = await library();
  const m = Object.entries(lib.music).map(([k, e]) => `music "${k}": ${e.title ?? e.url} (${e.tracks?.length ?? "?"} tracks saved${e.shuffle !== false ? ", shuffled" : ""}). When: ${e.when ?? "when asked"}`);
  const t = Object.entries(lib.themes).map(([k, e]) => `theme "${k}"${e.for ? ` for ${e.for}` : ""}: ${e.title ?? `${e.tracks?.length ?? 1} tracks`}. When: ${e.when ?? "?"}`);
  return [...m, ...t].join("\n") || "the music library is empty (worlds/<world>/dm-helper/music-library.json)";
}

// ---------- requests (DM Helper action "soundscape", the Soundscape macro) ----------
export async function handle(a = {}) {
  const op = lc(a.op ?? "status");
  const spec = a.mood ? { mood: a.mood, volume: a.volume } : a.url ? { url: a.url, title: a.title, volume: a.volume } : null;
  switch (op) {
    case "status": {
      const lib = await moods();
      return `${statusLine()}\nMoods: ${Object.keys(lib).sort().join(", ") || "none"}.`;
    }
    case "state": return state();
    case "statusline": return statusLine();
    case "play": {
      if (!spec) return "play needs mood or url";
      const bed = spec.mood && Beds.bedsOn() ? Beds.bedOfMood(spec.mood, await moodsFile()) : null;
      if (bed) {                                               // a mood with a sound bed: the bed by the DM's word (#174)
        const r = await Beds.pick(bed);
        if (!/^ok/.test(r)) return r;
        S.override = null; S.stopped = false; stopLayer();
        return `sound bed "${bed}" plays (mood "${lc(spec.mood)}"; no YouTube track) until resume or the next scene`;
      }
      const track = await resolve(spec);
      S.override = track; S.stopped = false;
      return play(track, game.scenes.active);
    }
    case "resume": S.override = null; S.stopped = false; await Beds.resume(); return apply();
    case "stop": S.stopped = true; stopLayer(); return "soundscape layer stopped (resume to restart; a scene change restarts it too)";
    case "set": {
      if (!spec) return "set needs mood or url";
      const scene = findScene(a.scene);
      if (!scene) return `no scene "${a.scene}"`;
      const track = await resolve(spec);                       // throws on an unknown mood or a bad link
      const flag = spec.mood ? { mood: track.mood } : { url: track.url, title: track.title };
      if (a.volume !== undefined) flag.volume = Number(a.volume);
      await scene.unsetFlag("world", "soundscape");
      await scene.setFlag("world", "soundscape", flag);
      if (!scene.active) return `"${scene.name}" now has ${describe(track)} (it starts when the scene is activated)`;
      clearTimeout(timer);
      S.override = null; S.stopped = false;
      return `"${scene.name}" now has ${describe(track)}: ${await apply(scene)}`;
    }
    case "keep": {
      const app = tube();
      const now = app ? layerNow(app) : null;
      if (!now) return "nothing is on layer 2 of Foundry Tube to keep";
      const scene = findScene(a.scene);
      if (!scene) return `no scene "${a.scene}"`;
      const flag = { url: `https://youtu.be/${now.id}`, title: now.title, volume: app.tabVolumes?.[LAYER] ?? VOLUME };
      await scene.unsetFlag("world", "soundscape");
      await scene.setFlag("world", "soundscape", flag);
      S.override = null;
      return `kept "${now.title}" as the soundscape of "${scene.name}"`;
    }
    case "clear": {
      const scene = findScene(a.scene);
      if (!scene) return `no scene "${a.scene}"`;
      await scene.unsetFlag("world", "soundscape");
      if (scene.active) { clearTimeout(timer); S.override = null; S.stopped = false; await apply(scene); await builtIn(scene); }
      return `"${scene.name}" has no soundscape now: it uses the built-in ambience${scene.playlist ? ` ("${scene.playlist.name}")` : " (none set)"}`;
    }
    case "moods": {
      const lib = await moods();
      return Object.entries(lib).sort().map(([k, m]) => `${k}: ${m.title} ${m.url}${m.volume ? ` (volume ${m.volume})` : ""}`).join("\n") || "no moods yet";
    }
    case "mood": {
      if (!a.name || !videoId(a.url)) return "mood needs name and a YouTube url (title optional)";
      await saveMood(a.name, { url: a.url, title: a.title ?? a.name, ...(a.volume !== undefined ? { volume: Number(a.volume) } : {}) });
      return `mood "${lc(a.name)}" is now ${a.title ?? a.url}`;
    }
    // layer 1: music and character themes
    case "music": return a.name ? music(a) : listLibrary();
    case "theme": return a.end ? endTheme() : (a.name || a.pc) ? theme(a) : listLibrary();
    case "library": return listLibrary();
    case "score": return SC ? SC.hand(a) : "the score isn't loaded (press F5 in the Gamemaster window)";
    case "levels": {
      // this window's levels for layers 1 and 2 (the PC test reads them): gains, the dip, the duck, the volumes it set
      const app = tube();
      return JSON.stringify({ ...(globalThis.MalusScore?.levels?.() ?? {}), vol1: app?.players?.[MUSIC]?.getVolume?.() ?? null,
        vol2: app?.players?.[LAYER]?.getVolume?.() ?? null, mix1: app?.tabVolumes?.[MUSIC] ?? null, mix2: app?.tabVolumes?.[LAYER] ?? null,
        locked: !!game.audio?.locked, score: SC ? { cur: SC.S.cur?.cue ?? null, level: SC.S.cur?.level ?? null, hold: SC.S.hold, fight: SC.S.fight?.cue ?? null, waiting: !!SC.S.fight?.waiting, opening: SC.S.opening ?? null, note: SC.statusNote(), trail: SC.trail() } : null });
    }
    case "tube": {
      // the Foundry Tube player in this window, which tube-window.js keeps as it was left across reloads:
      // no args reads it; show, minimized, top, left (pixels) change it and save it at once (JSON text, like levels)
      const app = tube();
      if (!app) return "Foundry Tube is switched off";
      let tw;
      try { tw = await import("./tube-window.js"); } catch { return "tube-window.js isn't loaded (press F5 in the Gamemaster window)"; }
      if (["show", "minimized", "top", "left"].some((k) => a[k] !== undefined)) {
        const r = await tw.set(app, a);
        return typeof r === "string" ? r : JSON.stringify(r);
      }
      return JSON.stringify(tw.state(app));
    }
    case "stopped": {
      // the YouTube Music macro stopped layer 1 by hand: a theme, music or a cue on it is over, nothing comes back
      const t = M.theme;
      M.theme = null; M.before = null; M.playing = null; M.ids = null; M.pending = null;
      if (t && tube()) await clearLayer(tube(), MUSIC);          // a stopped theme is over: theme end or a reload can't find it again
      const r = SC?.onStopped() ?? "";
      return [t ? `theme "${t}" ended` : "", r].filter(Boolean).join("; ") || "layer 1 stopped";
    }
    default:
      return "soundscape ops: status | play {mood | url} | resume | stop | set {scene?, mood | url, title?, volume?} | keep {scene?} | clear {scene?} | moods | mood {name, url, title?, volume?}; layer 1: music {name} | theme {name | pc} | theme {end: true} | library | score {cue?, flavour?, foe?, end?, next?, keep?, hold?, want?, untagged?, tag?, wrong?, kept?}; the player: tube {show?, minimized?, top?, left?}";
  }
}

// The score's hands on layer 1: the same queue code music and themes use (score.js has none of its own).
let SC = null;
function makeScore() {
  SC = createScore({
    tube, ready, layerNow, startQueue, clearLayer, started, library, snapshot, restore, item, M, MUSIC, serial, wait, tableGM, isPC,
    live: (o) => liveList(o), waitForUnlock, keepTag, kept: keptScore,
    emit: (m) => game.socket.emit(CHANNEL, m),
    mood: (scene) => binding(scene)?.mood ?? null,
  });
  return SC;
}
export const score = () => SC;

export function initSoundscape() {
  // reading never waits behind a track that is starting; changes go one at a time
  const READ = ["status", "state", "statusline", "moods", "library", "levels"];
  const bare = (a, op) => lc(a?.op) === op && Object.keys(a).every((k) => k === "op");
  const isRead = (a) => READ.includes(lc(a?.op ?? "status")) || bare(a, "score") || bare(a, "tube");
  const api = { handle: (a) => (isRead(a) ? handle(a) : serial(() => handle(a))), state, statusLine, videoId, moodNow,
    bedsChanged: () => { if (tableGM()) serial(() => (S.override || S.stopped ? null : apply())); } };   // "Background sounds" switched (#174)
  globalThis.MalusSoundscape = api;
  initLevels();                                              // every client: fades, the dip under the narrator, layer 2 at half
  makeScore();
  if (game.user.isGM) SC.init();
  // a GM client that isn't the table GM (the hidden Claude login running the DM Helper) asks here
  game.socket.on(CHANNEL, async (msg) => {
    if (msg?.score) onLevels(msg.score);                     // the table GM's levels, on every client
    const q = msg?.soundscape;
    if (!q || !tableGM()) return;
    let reply;
    try { reply = { result: await api.handle(q.args ?? {}) }; } catch (e) { reply = { error: String(e?.message ?? e) }; }
    game.socket.emit(CHANNEL, { soundscapeReply: { id: q.id, to: q.from, ...reply } });
  });
  Hooks.on("updateScene", (scene, change) => {
    if (!tableGM()) return;
    if (change.active === true) {
      schedule();
      setTimeout(() => serial(() => SC.arrive(scene)), 3500);   // arrival music once the soundscape has settled
    } else if (scene.active && foundry.utils.hasProperty(change, "flags.world") && !S.override) schedule();
  });
  Hooks.on("updateWorldTime", () => {
    if (!tableGM() || S.night === null) return;
    const n = isNight(hourNow());
    if (n !== S.night) { S.night = n; reapply(); }
  });
  wakeSound();
  onStart(() => {
    if (!tableGM()) return;
    setTimeout(() => serial(() => apply()), 4000);              // after a reload: the active scene's track
    setTimeout(() => { if (!LIVE.list) liveList(); }, 20000)?.unref?.();   // the live playlist, for tracks named by title (unref: Node tests)
  });
  console.log("Malus DM | soundscape ready");
}

// Used by the DM Helper on any GM client: run here if this is the table GM, else ask the table GM.
export function request(args, timeout = 20000) {
  if (tableGM()) return globalThis.MalusSoundscape.handle(args);
  if (!tableUser()) return Promise.resolve("no Gamemaster window is open, so no sound can be switched");
  const id = foundry.utils.randomID();
  return new Promise((resolve) => {
    const done = (v) => { clearTimeout(t); game.socket.off?.(CHANNEL, on); resolve(v); };
    const on = (msg) => { const r = msg?.soundscapeReply; if (r?.id === id) done(r.error ? `error: ${r.error}` : r.result); };
    const t = setTimeout(() => done("the Gamemaster window didn't answer (press F5 there)"), timeout);
    game.socket.on(CHANNEL, on);
    game.socket.emit(CHANNEL, { soundscape: { id, from: game.user.id, args } });
  });
}
