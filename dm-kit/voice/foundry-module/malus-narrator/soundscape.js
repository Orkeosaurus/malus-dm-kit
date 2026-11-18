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

function layerNow(app) {
  const s = app?.tabsState?.[LAYER];
  const v = s?.playlist?.[s.currentIndex];
  if (!v) return null;
  return { id: v.id, title: v.title, playing: app.players?.[LAYER]?.getPlayerState?.() === 1 };
}

async function ready(app) {
  if (!app.rendered) {
    await app.render({ force: true });
    await wait(1500);
    if (game.settings.get("foundry-tube", "hideOnStartup") && app.element) app.element.style.display = "none";
  }
}

async function clearLayer(app) {
  const st = app.tabsState[LAYER];
  app.pauseVideo(LAYER);
  app.emitSocket("pause", { tabId: LAYER });
  st.playlist = []; st.currentIndex = -1;
  await app._syncPlaylistState(LAYER);
  app.updateTrackTitle(LAYER, "No Video");
}

function stopLayer() {
  const app = tube();
  if (!app) return;
  try { app.pauseVideo(LAYER); app.emitSocket("pause", { tabId: LAYER }); } catch {}
}

function setLoop(app, on) {
  const st = app.tabsState[LAYER];
  st.isLooping = !!on;
  app.emitSocket("syncLoop", { isLooping: st.isLooping, tabId: LAYER });
  app.element?.querySelector(`.tube-instance[data-tab-index="${LAYER}"] [data-action="toggleLoop"]`)?.classList.toggle("active", st.isLooping);
}

async function setVolume(app, v) {
  v = Math.min(100, Math.max(0, Math.round(Number(v))));
  app.tabVolumes[LAYER] = v;
  app._applyVolume(LAYER);
  const s = game.settings.get("foundry-tube", "tabVolumes") || {};
  s[LAYER] = v;
  await game.settings.set("foundry-tube", "tabVolumes", s);
  app.emitSocket("syncVolume", { tabId: LAYER, mix: v });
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
  if (unlockWaiting) return `Soundscape: waiting for a click in the Gamemaster window (sound is locked until then); this scene's soundscape: ${s.binding ? (s.binding.mood ? `mood "${s.binding.mood}"` : `"${s.binding.title ?? s.binding.url}"`) : "none"}.${fail}`;
  const what = s.layer2?.playing ? `playing "${s.layer2.title}"${s.override ? " (a mood change by hand)" : ""}`
    : s.stopped ? "stopped by hand" : "nothing on layer 2";
  const bound = s.binding ? (s.binding.mood ? `mood "${s.binding.mood}"` : `"${s.binding.title ?? s.binding.url}"`) : "none (built-in ambience)";
  return `Soundscape: ${what}; this scene's soundscape: ${bound}; built-in ambience playing: ${s.ambience.join(", ") || "none"}.${fail}`;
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
    default:
      return "soundscape ops: status | play {mood | url} | resume | stop | set {scene?, mood | url, title?, volume?} | keep {scene?} | clear {scene?} | moods | mood {name, url, title?, volume?}";
  }
}

export function initSoundscape() {
  // reading never waits behind a track that is starting; changes go one at a time
  const READ = ["status", "state", "statusline", "moods"];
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
