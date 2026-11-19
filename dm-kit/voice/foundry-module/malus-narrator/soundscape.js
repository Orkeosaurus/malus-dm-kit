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
const LAYER = 1;                 // Foundry Tube tab index 1 = layer 2
const VOLUME = 30;
const CONFIRM_MS = 10000;
const JOURNAL = "DM Helper";
const CHANNEL = "module.malus-narrator";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const lc = (s) => String(s ?? "").trim().toLowerCase();
const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;

const S = { override: null, stopped: false, failure: null, lastOk: null, sceneId: null };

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
async function moods() {
  const j = helperJournal();
  const cfg = j?.getFlag("world", "dmHelperConfig") ?? {};
  if (cfg.soundscapes && Object.keys(cfg.soundscapes).length) return cfg.soundscapes;
  let seed = {};
  try {
    const r = await fetch(`worlds/${game.world.id}/dm-helper/soundscape-moods.json?t=${Date.now()}`, { cache: "no-store" });
    if (r.ok) seed = (await r.json()).moods ?? {};
  } catch {}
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
    if (cur?.id === track.id && cur.playing) {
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
  if (S.stopped) return "stopped by hand (resume to restart)";
  const b = binding(scene);
  if (!b) {
    const app = tube();
    if (app && layerNow(app)?.playing) stopLayer();
    return `"${scene?.name ?? "?"}" has no soundscape: the built-in ambience plays`;
  }
  let track;
  try { track = await resolve(b); } catch (e) { return fail(e.message, null, scene); }
  return play(track, scene);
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
  };
  Promise.resolve(game.audio?.unlock).then(go, () => {});
  for (const ev of ["pointerdown", "keydown"]) document.addEventListener(ev, go, { once: true, capture: true });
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
    failure: S.failure, tube: !!app,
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
  const bound = s.binding ? (s.binding.mood ? `mood "${s.binding.mood}"` : `"${s.binding.title ?? s.binding.url}"`) : "none (built-in ambience)";
  return `Soundscape: ${what}; this scene's soundscape: ${bound}; built-in ambience playing: ${s.ambience.join(", ") || "none"}.${fail}${musicNote()}`;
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
  return M.theme ? ` Theme "${M.theme}" is on layer 1: end it when the moment is over (YouTube Music {action: "theme", end: true}).` : "";
}

async function library() {
  try {
    const r = await fetch(`worlds/${game.world.id}/dm-helper/music-library.json?t=${Date.now()}`, { cache: "no-store" });
    if (r.ok) { const j = await r.json(); return { music: j.music ?? {}, themes: j.themes ?? {} }; }
  } catch {}
  return { music: {}, themes: {} };
}

// The theme whose tracks layer 1 holds, exactly, or null. After the Gamemaster window is reloaded during
// a theme, M is empty while the theme still plays for everyone; this finds it again.
function themeOnLayer(lib, st) {
  const ids = new Set((st?.playlist ?? []).map((x) => x.id));
  if (!ids.size) return null;
  return Object.keys(lib.themes).find((k) => {
    const t = (lib.themes[k].tracks ?? []).map((x) => videoId(x?.id ?? x));
    return t.length === ids.size && t.every((id) => ids.has(id));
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
  const own = (e.tracks ?? []).map((x) => ({ id: videoId(x?.id ?? x), title: x?.title })).filter((x) => x.id).map((x) => item(x.id, x.title));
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
  if (e.skipThemes !== false) {
    const theirs = new Set(Object.values(lib.themes).flatMap((t) => (t.tracks ?? []).map((x) => videoId(x?.id ?? x))));
    list = list.filter((x) => !theirs.has(x.id));
  }
  if (!list.length) return `music "${key}" has no tracks to play`;
  if (e.shuffle !== false) list = shuffled(list);
  const ended = M.theme;
  M.theme = null; M.before = null; M.playing = key; M.ids = new Set(list.map((x) => x.id));
  await startQueue(app, list, { volume: a.volume ?? e.volume ?? VOLUME });
  const now = await started(app, M.ids);
  if (!now) { M.playing = null; M.ids = null; return notStarted(`music "${key}"`); }
  return `layer 1: music "${key}" playing, ${list.length} tracks${e.shuffle !== false ? " shuffled" : ""}${live ? "" : " (YouTube couldn't be read, so the library's saved track list)"}; now "${now.title}"${ended ? `; theme "${ended}" ended` : ""}`;
}

async function theme(a) {
  const app = tube();
  if (!app) return "Foundry Tube is switched off, so no theme can play";
  const lib = await library();
  // pc, not "for": Foundry's Macro.execute and the MCP bridge make every args key a parameter name
  const key = keyOf(lib.themes, a.name) ?? (a.pc ? Object.keys(lib.themes).find((k) => lc(lib.themes[k].for) === lc(a.pc)) : null);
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
  if (!M.theme) {
    // what layer 1 had, to put back at theme end
    const st = app.tabsState[MUSIC], p = app.players?.[MUSIC];
    // (music: its name only while layer 1 still holds that music's queue, not a track played since by hand)
    const ours = !!M.playing && st.playlist.length > 0 && st.playlist.every((x) => M.ids?.has(x.id));
    M.before = st.playlist.length && st.currentIndex >= 0
      ? { playlist: [...st.playlist], index: st.currentIndex, time: p?.getCurrentTime?.() ?? 0, playing: p?.getPlayerState?.() === 1, loop: !!st.isLooping, volume: app.tabVolumes?.[MUSIC] ?? VOLUME, music: ours ? M.playing : null, ids: ours ? M.ids : null }
      : null;
  }
  M.theme = key;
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
  M.theme = null; M.before = null; M.playing = b?.music ?? null; M.ids = b?.ids ?? null;
  if (!app) return `theme "${was}" ended`;
  if (!b) { await clearLayer(app, MUSIC); return `theme "${was}" ended; layer 1 is quiet${note}`; }
  await startQueue(app, b.playlist, { volume: b.volume, loop: b.loop, index: b.index, time: b.time, play: b.playing });
  return `theme "${was}" ended; layer 1 ${b.playing ? "plays" : "has back, stopped,"} ${b.music ? `music "${b.music}"` : `"${b.playlist[b.index].title}"`}`;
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
      const track = await resolve(spec);
      S.override = track; S.stopped = false;
      return play(track, game.scenes.active);
    }
    case "resume": S.override = null; S.stopped = false; return apply();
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
    default:
      return "soundscape ops: status | play {mood | url} | resume | stop | set {scene?, mood | url, title?, volume?} | keep {scene?} | clear {scene?} | moods | mood {name, url, title?, volume?}; layer 1: music {name} | theme {name | pc} | theme {end: true} | library";
  }
}

export function initSoundscape() {
  // reading never waits behind a track that is starting; changes go one at a time
  const READ = ["status", "state", "statusline", "moods", "library"];
  const api = { handle: (a) => (READ.includes(lc(a?.op ?? "status")) ? handle(a) : serial(() => handle(a))), state, statusLine, videoId };
  globalThis.MalusSoundscape = api;
  // a GM client that isn't the table GM (the hidden Claude login running the DM Helper) asks here
  game.socket.on(CHANNEL, async (msg) => {
    const q = msg?.soundscape;
    if (!q || !tableGM()) return;
    let reply;
    try { reply = { result: await api.handle(q.args ?? {}) }; } catch (e) { reply = { error: String(e?.message ?? e) }; }
    game.socket.emit(CHANNEL, { soundscapeReply: { id: q.id, to: q.from, ...reply } });
  });
  Hooks.on("updateScene", (scene, change) => {
    if (!tableGM()) return;
    if (change.active === true) schedule();
    else if (scene.active && foundry.utils.hasProperty(change, "flags.world") && !S.override) schedule();
  });
  if (tableGM()) setTimeout(() => serial(() => apply()), 4000);   // after a reload: the active scene's track
  console.log("Malus DM | soundscape ready");
}

// Used by the DM Helper on any GM client: run here if this is the table GM, else ask the table GM.
export function request(args, timeout = 20000) {
  if (tableGM()) return globalThis.MalusSoundscape.handle(args);
  const gm = game.users.find((u) => u.active && u.isGM && u.name !== "Claude");
  if (!gm) return Promise.resolve("no Gamemaster window is open, so no sound can be switched");
  const id = foundry.utils.randomID();
  return new Promise((resolve) => {
    const done = (v) => { clearTimeout(t); game.socket.off?.(CHANNEL, on); resolve(v); };
    const on = (msg) => { const r = msg?.soundscapeReply; if (r?.id === id) done(r.error ? `error: ${r.error}` : r.result); };
    const t = setTimeout(() => done("the Gamemaster window didn't answer (press F5 there)"), timeout);
    game.socket.on(CHANNEL, on);
    game.socket.emit(CHANNEL, { soundscape: { id, from: game.user.id, args } });
  });
}
