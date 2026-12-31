// Malus Narrator: background sounds in each window (spec #174, Build 1; brief project-files/briefs/background-sounds.md).
// Every window plays its own bed: it reads the facts from world state (the scene it shows, that scene's mood, weather
// and the DM's word on it, the world clock, who is aboard a boat there), asks beds-engine.js for the layers, and plays
// them on Foundry's Environment channel (each player's own slider) with a fade between beds. So a player who joins or
// reloads hears the bed at once, a covered Gamemaster window holds nothing back, and nothing is written to the world
// when the hour or the weather turns.
//   - The data: worlds/<world>/dm-helper/sound-beds.json (repo dm-kit/foundry/sound-beds.json) and the bed of each mood
//     in soundscape-moods.json beside it. The audio is in Data/assets/malus-ambient (tools/fetch-sounds.mjs, never the repo).
//   - The DM's word: scene flag world.soundBed {bed?, travel?, off?, battle?}, set by the table's window from a
//     "> Do: sound ..." line (line(), do.js) and taken off every other scene when the party arrives somewhere new.
//   - A named sound ("> Do: sound wolf howl") is asked of every window once, over the module's socket.
//   - Small harmless sounds come by the real clock in 20 second slots, reckoned alike in every window (shotsDue).
//   - World setting "Background sounds" (bedsOn): off, nothing here plays and soundscape.js does as it did before.
//   - On the move, the game picks only what it can see: a PC's token aboard a boat on the map (a river boat, or a ship
//     when that boat's voyage is under way). A cart, a coach and a skycraft are the DM's word until their journeys keep
//     a record of being under way.
//   - What the map sounds itself (a river, a campfire: spots.js, Build 3) is left out of the bed, and follows the same
//     switch, mute and DM's word.
// globalThis.MalusBeds: line, state, planFor, ask, decode, board, hear, mute. Campaign-neutral.
import { setTimeout, clearTimeout, setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM } from "./table.js";
import * as E from "./beds-engine.js";
import { registerSpots, initSpots, covered as leftToMap, refresh as refreshSpots } from "./spots.js";
import { bookOf } from "./vehicle-engine.js";
import { isLent } from "./party.js";

const MOD = "malus-narrator";
const CHANNEL = "module.malus-narrator";
const FLAG = "soundBed";
const G = () => globalThis.game;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const S = { plan: null, facts: null, scene: null, playing: new Map(), failed: new Map(), heard: [], shots: [], mute: false, waiting: false, slot: null, error: null };
let env = null;       // tests hand in {audio, json}; else Foundry's own

// ---------- reading ----------
const FILES = {};
async function file(name) {
  const c = FILES[name];
  if (c && Date.now() - c.at < 60000) return c.data;
  let data = c?.data ?? {};
  try {
    if (env?.json) data = (await env.json(name)) ?? {};
    else { const r = await fetch(`worlds/${G().world.id}/dm-helper/${name}?t=${Date.now()}`, { cache: "no-store" }); if (r.ok) data = await r.json(); }
  } catch { /* the last good copy */ }
  FILES[name] = { at: Date.now(), data };
  return data;
}
export const bedsData = () => file("sound-beds.json");
const moodsData = () => file("soundscape-moods.json");

export function bedsOn() {
  try { return G().settings.get(MOD, "bedsOn") !== false; } catch { return false; }
}
// the bed of a mood | null (a people place, or a mood the file does not know)
export function bedOfMood(mood, moods = {}) { return moods?.moods?.[lc(mood)]?.bed ?? null; }

function hourNow() {
  try { const cal = globalThis.CALENDARIA?.api; if (cal?.timestampToDate) { const h = Number(cal.timestampToDate(G().time.worldTime).hour); if (Number.isFinite(h)) return h; } } catch { /* the plain clock */ }
  const t = Number(G().time?.worldTime ?? 43200);
  return Math.floor((((t % 86400) + 86400) % 86400) / 3600);
}
const shown = () => G().scenes?.viewed ?? globalThis.canvas?.scene ?? G().scenes?.active ?? null;

// what the party travels in on this map, as far as the map shows it: a PC's token aboard a boat
function travelOn(scene) {
  for (const t of scene?.tokens ?? []) {
    const craftId = t.flags?.world?.malusAboard?.craft;
    if (!craftId || !t.actor?.hasPlayerOwner || isLent(t)) continue;
    const craft = scene.tokens.get?.(craftId) ?? [...scene.tokens].find((x) => x.id === craftId);
    const a = craft?.actor;
    if (!a || a.type !== "vehicle") continue;
    if (bookOf([craft.name, a.name], a._stats?.compendiumSource ?? a.flags?.core?.sourceId ?? "") !== "boat") continue;
    return a.flags?.world?.malusVoyage ? "ship" : "river boat";
  }
  return null;
}

export function factsOf(scene, moods = {}) {
  const b = scene?.getFlag?.("world", "soundscape") ?? null, mood = lc(b?.mood), m = moods?.moods?.[mood] ?? null;
  const sm = scene?.getFlag?.("world", "sceneMaker") ?? {};
  const bed = m?.bed ?? null;
  return {
    mood: mood || null, bed, people: !!mood && !bed,
    indoor: !!(sm.indoor || sm.rec?.indoor || m?.indoor), underground: !!(sm.underground || sm.rec?.underground || m?.underground),
    shots: Array.isArray(m?.shots) ? m.shots : [], hour: hourNow(), weather: scene?.getFlag?.("world", "weather") ?? null, travel: travelOn(scene),
    override: scene?.getFlag?.("world", FLAG) ?? null,
  };
}

// the facts for this window, with what its map sounds by itself
const factsHere = (scene, moods, data) => ({ ...factsOf(scene, moods), covered: leftToMap(scene, data) });

// ---------- playing ----------
const Helper = () => globalThis.foundry?.audio?.AudioHelper ?? globalThis.AudioHelper;
const REAL = {
  locked: () => !!G().audio?.locked,
  unlocked: () => Promise.resolve(G().audio?.unlock),
  // a Sound of its own on the Environment channel each time (AudioHelper.play may hand back one it keeps for a path,
  // and a bed that comes back while its last copy still fades out must not be stopped with it)
  async start(src, level, loop, fadeMs) {
    const Sound = globalThis.foundry?.audio?.Sound, context = G().audio?.environment;
    if (!Sound || !context) {
      const s = await Helper().play({ src, volume: level, autoplay: true, loop, channel: "environment" }, false);
      if (!s || s.failed) throw new Error("the file did not load");
      return s;
    }
    const s = new Sound(src, { context });
    await s.load();
    if (!s.loaded || s.failed) throw new Error("the file did not load");
    await s.play({ loop, volume: level, fade: loop ? fadeMs : 0 });
    return s;
  },
  level(s, level, ms) { Promise.resolve(s.fade?.(level, { duration: ms })).catch(() => {}); },
  async stop(s, ms) {
    try { if (ms > 0 && s.fade) await s.fade(0, { duration: ms }); } catch { /* stop it anyway */ }
    try { await s.stop?.(); } catch { /* gone already */ }
  },
  async decode(src) {
    const Sound = globalThis.foundry?.audio?.Sound;
    const s = new Sound(src, { context: G().audio?.environment });
    await s.load();
    return { ok: !!s.loaded && !s.failed, seconds: Math.round((Number(s.duration) || 0) * 10) / 10 };
  },
};
const audio = () => env?.audio ?? REAL;
const RETRY_MS = 60000;

// the layers this window should have on now: start what is new, ease what changed, fade out the rest
async function mix(layers, fadeMs) {
  const A = audio(), want = new Map(layers.map((l) => [l.file, l]));
  for (const [f, p] of [...S.playing]) {
    if (want.has(f)) continue;
    S.playing.delete(f);
    A.stop(p.sound, fadeMs).catch?.(() => {});
  }
  for (const [f, l] of want) {
    const p = S.playing.get(f);
    if (p) { if (p.level !== l.level) { p.level = l.level; A.level(p.sound, l.level, fadeMs); } p.layer = l.layer; continue; }
    const bad = S.failed.get(f);
    if (bad && Date.now() - bad.at < RETRY_MS) continue;
    try {
      const sound = await A.start(f, l.level, true, fadeMs);
      S.playing.set(f, { sound, level: l.level, layer: l.layer });
      S.failed.delete(f);
    } catch (e) { S.failed.set(f, { at: Date.now(), layer: l.layer, why: String(e?.message ?? e) }); }
  }
}

let chain = Promise.resolve();
const serial = (fn) => (chain = chain.then(fn, fn));
async function syncNow() {
  try {
    const scene = shown(), data = await bedsData(), moods = await moodsData();
    S.scene = scene ? { id: scene.id, name: scene.name } : null;
    S.facts = factsHere(scene, moods, data);
    S.plan = E.plan(S.facts, data);
    S.error = null;
    refreshSpots();
    const hear = bedsOn() && !S.mute;
    if (hear && S.plan.layers.length && audio().locked()) { waitForUnlock(); return; }
    await mix(hear ? S.plan.layers : [], (Number(data.fade) || 3) * 1000);
  } catch (e) { S.error = String(e?.message ?? e); console.warn("Malus DM | background sounds", e); }
}
let soon = null;
export function sync() { clearTimeout(soon); soon = setTimeout(() => serial(syncNow), 300); }
function waitForUnlock() {
  if (S.waiting) return;
  S.waiting = true;
  Promise.resolve(audio().unlocked()).then(() => { S.waiting = false; sync(); }, () => { S.waiting = false; });
}

function note(list, row) { S[list] = [...S[list], { at: Date.now(), ...row }].slice(-20); return row; }
async function once(src, level) {
  const A = audio();
  if (!bedsOn()) return { skipped: "Background sounds is off" };
  if (S.mute) return { skipped: "muted for a test" };
  if (A.locked()) return { skipped: "sound is locked in this window" };
  try { await A.start(src, level, false, 0); return { played: true }; } catch (e) { return { skipped: "the sound did not play", error: String(e?.message ?? e) }; }
}

// the small harmless sounds: one look a second, a new slot every 20
async function tick() {
  const slot = Math.floor(Date.now() / (E.SLOT * 1000));
  if (slot === S.slot) return;
  S.slot = slot;
  const p = S.plan, sceneId = S.scene?.id;
  if (!p?.shots?.length || !sceneId || !bedsOn() || S.mute) return;
  for (const s of E.shotsDue(p.shots, await bedsData(), { slot, seed: sceneId })) {
    setTimeout(async () => { if (S.scene?.id === sceneId) note("shots", { shot: s.shot, ...(await once(s.file, s.level)) }); }, s.delay);
  }
}

// a sound the DM named, in this window
export async function hear(msg) {
  const data = await bedsData(), n = data.named?.[msg?.name];
  if (msg?.quiet) return note("heard", { name: msg.name ?? null, id: msg.id ?? null, skipped: "a test's ask: nothing is played" });
  if (!n) return note("heard", { name: msg?.name ?? null, id: msg?.id ?? null, skipped: "no such sound here" });
  return note("heard", { name: msg.name, id: msg.id ?? null, ...(await once(E.srcOf(n.file, data), Number(n.level) || 0.5)) });
}

// ---------- the DM's line (the table's window) ----------
const overrideOf = (scene) => scene?.getFlag?.("world", FLAG) ?? null;
async function setOverride(scene, o) {
  await scene.unsetFlag("world", FLAG);
  if (o) await scene.setFlag("world", FLAG, o);
}
export async function line(words, { sceneId = null, test = false } = {}) {   // sceneId, test: the PC step's, on a sandbox map with the switch off
  const data = await bedsData();
  if (!Object.keys(data.beds ?? {}).length) return "failed: the sound beds' file did not load in the table's window (press F5 there)";
  const c = E.command(words, data);
  if (c.error) return `failed: ${c.error}`;
  if (!bedsOn() && !test) return 'refused: the world setting "Background sounds" is off';
  if (c.op === "named") {
    if (data.files?.[data.named[c.name].file]?.wanted) return `failed: "${c.name}" has no sound file yet: tell it in words alone`;
    const msg = { name: c.name, id: Math.random().toString(36).slice(2), ...(test ? { quiet: true } : {}) };
    G().socket.emit(CHANNEL, { beds: { named: msg } });
    await hear(msg);
    return "ok";
  }
  const scene = sceneId ? G().scenes.get(sceneId) : G().scenes.active;
  if (!scene) return "failed: no scene is active";
  const was = overrideOf(scene), now = E.overrideAfter(was, c);
  if (JSON.stringify(was ?? null) !== JSON.stringify(now ?? null)) await setOverride(scene, now);
  const p = E.plan({ ...factsHere(scene, await moodsData(), data), override: now }, data);
  if (c.op === "bed" || c.op === "travel" || (c.op === "battle" && c.on)) {
    const missing = p.layers.filter((l) => S.failed.has(l.file)).map((l) => l.layer);
    if (missing.length) return `ok: ${E.words(p)}; not on this PC yet: ${missing.join(", ")}`;
  }
  return "ok";
}
// a hand pick of a mood that has a bed (soundscape.js op play): the bed by the DM's word
export async function pick(bed) { return line(bed); }
export async function resume() {
  const scene = G().scenes.active;
  if (scene && overrideOf(scene)) await setOverride(scene, E.overrideAfter(overrideOf(scene), { op: "resume" }));
}

// ---------- for the DM, the sound board and the tests ----------
export function statusPart() {
  if (!bedsOn()) return " Background sounds: off.";
  const failed = [...S.failed.values()].map((f) => f.layer);
  return ` Sound bed: ${E.words(S.plan)}${failed.length ? ` (not on this PC: ${failed.join(", ")})` : ""}.`;
}
export function state() {
  return { build: E.BUILD, user: G().user?.name ?? null, on: bedsOn(), mute: S.mute, scene: S.scene, facts: S.facts, plan: S.plan, words: E.words(S.plan),
    playing: [...S.playing].map(([f, p]) => ({ file: f, layer: p.layer, level: p.level })), failed: [...S.failed].map(([f, x]) => ({ file: f, ...x })),
    heard: S.heard, shots: S.shots, locked: !!audio().locked(), waiting: S.waiting, error: S.error };
}
// what this window would play for given facts (the test asks it at noon and midnight, dry and in rain)
export async function planFor(over = {}, sceneId = null) {
  const scene = sceneId ? G().scenes.get(sceneId) : shown(), data = await bedsData();
  const p = E.plan({ ...factsHere(scene, await moodsData(), data), ...over }, data);
  return { ...p, words: E.words(p) };
}
// The PC step asks every other window: the plan each would play for the same scenes and facts, and what it has heard.
// -> [{user, build, plans: [words], heard}] from the windows that answered within ms
const asked = new Map();
export function ask(list = [], ms = 4000) {
  const id = Math.random().toString(36).slice(2), got = [];
  asked.set(id, got);
  G().socket.emit(CHANNEL, { beds: { ask: { id, list } } });
  return new Promise((resolve) => setTimeout(() => { asked.delete(id); resolve(got); }, ms));
}
async function answer(q) {
  const plans = [];
  for (const x of q.list ?? []) plans.push((await planFor(x.over ?? {}, x.sceneId ?? null)).words);
  G().socket.emit(CHANNEL, { beds: { told: { id: q.id, user: G().user?.name ?? null, build: E.BUILD, on: bedsOn(), plans, heard: S.heard } } });
}
// every file of the data: does it load and decode here, and how long is it
export async function decode() {
  const data = await bedsData(), out = [];
  for (const [f, e] of Object.entries(data.files ?? {})) {
    try { out.push({ file: f, wanted: !!e.wanted, ...(await audio().decode(E.srcOf(f, data))) }); }
    catch (err) { out.push({ file: f, wanted: !!e.wanted, ok: false, why: String(err?.message ?? err) }); }
  }
  return out;
}
// the sound board (the GM's "Sounds" macro): one thing in this window only, whatever the switch says
let trying = null;
export async function board(a = {}) {
  const data = await bedsData(), A = audio();
  if (trying) { const t = trying; trying = null; await A.stop(t, 300); }
  if (a.stop) return "stopped";
  const l = a.layer ? data.layers?.[a.layer] : a.spot ? data.spots?.[a.spot] : null, n = a.named ? data.named?.[a.named] : null, sh = a.shot ? data.shots?.[a.shot] : null;
  const src = l?.file ?? n?.file ?? sh?.files?.[0];
  if (!src) return "no such sound";
  if (A.locked()) return "sound is locked in this window: click in it once";
  try { trying = await A.start(E.srcOf(src, data), Number((l ?? n ?? sh).level) || 0.3, !!l, 300); return `playing ${src}`; }
  catch (e) { return `not on this PC: ${src} (${String(e?.message ?? e)})`; }
}
export function mute(on) { S.mute = !!on; sync(); return S.mute; }

export function registerBedsSettings() {
  registerSpots((scene) => !bedsOn() || S.mute || !!overrideOf(scene)?.off);
  G().settings.register(MOD, "bedsOn", {
    name: "Background sounds",
    hint: "Birds, wind, rain, a river: the sounds of the place the party is in, picked by the game from the place, the hour and the weather, on each player's own Environment slider. Off: none play, and scenes go back to their YouTube tracks alone.",
    scope: "world", config: true, type: Boolean, default: true, onChange: () => { sync(); globalThis.MalusSoundscape?.bedsChanged?.(); },
  });
}

export function initBeds(test = null) {
  env = test;
  const H = globalThis.Hooks;
  globalThis.MalusBeds = { build: E.BUILD, engine: E, line, pick, resume, state, statusPart, planFor, ask, decode, board, hear, mute, sync, bedsOn };
  G().socket?.on?.(CHANNEL, (msg) => {
    const b = msg?.beds;
    if (b?.named) hear(b.named);
    if (b?.ask) answer(b.ask).catch(() => {});
    if (b?.told) asked.get(b.told.id)?.push(b.told);
  });
  initSpots(sync);
  H.on("canvasReady", () => sync());
  H.on("updateWorldTime", () => sync());
  H.on("updateScene", (scene, change) => {
    if (change?.active === true && tableGM()) {
      // the DM's word lasts until the next scene: it comes off every other scene now
      for (const s of G().scenes) if (s.id !== scene.id && overrideOf(s)) Promise.resolve(s.unsetFlag("world", FLAG)).catch(() => {});
    }
    if (change?.flags?.world || change?.active !== undefined) sync();
  });
  for (const h of ["createToken", "deleteToken"]) H.on(h, () => sync());
  H.on("updateToken", (t, change) => { if (change?.flags?.world) sync(); });
  H.on("updateActor", (a, change) => { if (change?.flags?.world?.malusVoyage !== undefined || change?.flags?.world?.["-=malusVoyage"] !== undefined) sync(); });
  setInterval(() => { tick().catch(() => {}); }, 1000);
  sync();
  console.log("Malus DM | background sounds ready");
}
