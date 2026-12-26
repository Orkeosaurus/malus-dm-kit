// Malus Narrator: the score (2026-11-19, brief project-files/briefs/music-fit.md).
// Music that fits the moment plays on Foundry Tube layer 1 by itself: a fight starts, the party arrives
// somewhere, the DM names the story's mood, a PC gains Corruption. Every track has tags in the music
// library's "score" block (worlds/<world>/dm-helper/music-library.json, from dm-kit/foundry): which
// moments (cues) it fits, its voice and weight. Nothing here names a foe, a place or a character: that is
// all data. Three parts:
//   1. Choosing: plain functions, data in and a choice out (tools/test/score.test.mjs runs them in Node).
//   2. Levels (every client): a small gain on top of Foundry Tube's own volume for layers 1 and 2, for
//      fades, the dip under the narrator's voice and layer 2 at half while music plays on layer 1.
//   3. The engine (the table GM's window only): soundscape.js makes it with createScore(api) and hands it
//      its layer-1 tools (the same queue code music and themes use), so there is one copy of that code.
// What wins on layer 1, highest first: music Dustin asked for; a character theme; a fight; a story cue the
// DM named; an arrival. A higher one replaces a lower one; a lower one never interrupts a higher one.
// The table hand (2026-11-21, brief haiku-small-jobs.md, table_hand.py and hand.js) names a story cue from the DM's
// words with by: "hand". Its rules live here (helperHand): never while Dustin holds the score or asked for music,
// never within five minutes of the DM naming music itself, its cue ends by itself after six minutes unless named
// again, and its end ends only its own cue. It never waits for a fight or a theme to end.
import { setTimeout, setInterval, clearInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { onStart } from "./table.js";   // the table's window: its start, and what it hands on (#135)
import { isFight } from "./rounds-engine.js";   // the round counter outside a fight (#75 Build 2) brings no fight music

const lc = (s) => String(s ?? "").trim().toLowerCase();
export const LEVEL = { arrival: 1, story: 2, fight: 3 };
const isVideoId = (s) => /^[\w-]{11}$/.test(String(s ?? ""));
const entries = (o) => Object.entries(o ?? {}).filter(([k, v]) => !k.startsWith("_") && v != null && k !== "note");

// ---------- 1. choosing ----------
const reCache = new Map();
// a word (or words) of the data, whole, any case, a plural s or es allowed: "orc" is in "Black Orcs", not in "Sorcerer"
export function wordIn(text, word) {
  const w = lc(word);
  if (!w || text == null || text === "") return false;
  let re = reCache.get(w);
  if (!re) {
    const body = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    re = new RegExp(`(?<![\\p{L}\\p{N}])${body}(?:s|es)?(?![\\p{L}\\p{N}])`, "iu");
    reCache.set(w, re);
  }
  return re.test(String(text));
}

// The cue a foe (or the DM's words for one) fits: the first cue in score.foes with a word in its species,
// name or folder; null when none.
export function cueOfFoe(foe, score) {
  const texts = typeof foe === "string" ? [foe] : [foe?.species, foe?.name, foe?.folder];
  for (const [cue, words] of entries(score?.foes)) {
    if (!Array.isArray(words)) continue;
    for (const w of words) if (texts.some((t) => wordIn(t, w))) return cue;
  }
  return null;
}

// make: the Scene Maker's flag of a made place {kind, by, now, land}; spec: {by: [...], now: [...], land: [...]}
function placeIs(spec, make) {
  if (!spec || !make) return false;
  return Object.entries(spec).some(([field, list]) => [].concat(list ?? []).map(lc).includes(lc(make[field])) && !!make[field]);
}

// The cue for a fight. foes: the hostile combatants that are not PCs; allies: the other combatants that
// are not PCs; make: the fight's place (Scene Maker flag, or {}). A cue with fight.place or fight.side
// "any" takes the whole fight (a dwarf hold, a dwarf among them); else the cue most foes share, a tie to the
// cue listed first, none to score.otherFights; then a place cue may stand in for that one there (Kislev).
export function cueForFight({ foes = [], allies = [], make = {} } = {}, score) {
  const cues = score?.cues ?? {};
  for (const [cue, c] of entries(cues)) {
    const f = c.fight;
    if (!f || f.instead) continue;
    if (placeIs(f.place, make)) return cue;
    if (f.side === "any" && [...foes, ...allies].some((x) => cueOfFoe(x, score) === cue)) return cue;
  }
  const votes = new Map();
  for (const x of foes) { const c = cueOfFoe(x, score); if (c) votes.set(c, (votes.get(c) ?? 0) + 1); }
  let best = null, n = 0;
  for (const [cue] of entries(score?.foes)) { const v = votes.get(cue) ?? 0; if (v > n) { best = cue; n = v; } }
  best ??= score?.otherFights ?? "battle";
  for (const [cue, c] of entries(cues)) if (c.fight?.instead === best && placeIs(c.fight.place, make)) return cue;
  return best;
}

// The arrival cue of a place. flags: {score: the scene's world.score flag, make: the Scene Maker's
// sceneMaker.make, mood: the scene's ambience mood}. world.score wins: {cue: "court"} keeps a cue for the
// place, {cue: null} means no arrival music there. Else who holds it now, who made it, its land, its mood.
export function cueForPlace(flags = {}, score) {
  if (flags.score && typeof flags.score === "object" && "cue" in flags.score) return flags.score.cue ? lc(flags.score.cue) : null;
  const make = flags.make ?? {}, places = score?.places ?? {};
  for (const field of ["now", "by", "land"]) {
    const v = lc(make[field]);
    if (v && places[field]?.[v]) return places[field][v];
  }
  const mood = lc(flags.mood);
  return (mood && places.mood?.[mood]) || null;
}

// The track of a list whose title is the find words: the same title, else the one title that starts with
// them, else the one title where they close a name (no word after them: "The Doors - The End (Official
// Audio)"), else the one title that has them as whole words. Two different tracks that fit: none (not sure
// which: "the end" is in "Bringers of the End Times" and "Lords of the End Times").
const closes = (f) => new RegExp(`(^|[^\\p{L}\\p{N}])${f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*($|[^\\p{L}\\p{N}\\s])`, "u");
export function findIn(list, text) {
  const f = lc(text);
  if (!f || !Array.isArray(list)) return null;
  const t = (x) => lc(x?.title);
  const one = (xs) => (new Set(xs.map((x) => x?.id)).size === 1 ? xs[0] : null);
  const exact = list.find((x) => t(x) === f);
  if (exact) return exact;
  const starts = list.filter((x) => t(x).startsWith(f) && !/[\p{L}\p{N}]/u.test(t(x).charAt(f.length)));
  if (starts.length) return one(starts);
  const re = closes(f), ends = list.filter((x) => re.test(t(x)));
  if (ends.length) return one(ends);
  return one(list.filter((x) => wordIn(x?.title, f)));
}
// A tag line's video id: its key when that is one, else its id, else (a track of the live playlist named
// in find) the id found by title in live, or null.
export function tagId(key, line, live) {
  if (isVideoId(key)) return key;
  if (isVideoId(line?.id)) return line.id;
  return line?.find ? findIn(live, line.find)?.id ?? null : null;
}

// Every video id a character theme holds (find tracks too, when the live list has them).
export function themeIds(themes, live) {
  const out = new Set();
  for (const [, t] of entries(themes)) {
    for (const x of t.tracks ?? []) {
      const id = typeof x === "string" ? x : isVideoId(x?.id) ? x.id : x?.find ? findIn(live, x.find)?.id : null;
      if (id) out.add(id);
    }
  }
  return out;
}

// The session opening's theme (music-library.json "opening", brief session-opening.md): its tracks as [{id, title}],
// each a video id, a YouTube link, {id, title} or {find} (a title in the live playlist). Empty: silence.
const linkId = (s) => (isVideoId(s) ? s : String(s ?? "").match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/)?.[1] ?? null);
export function openingTracks(opening, live) {
  const out = [], seen = new Set();
  for (const x of opening?.tracks ?? []) {
    const id = typeof x === "string" ? linkId(x) : linkId(x?.id) ?? (x?.find ? findIn(live, x.find)?.id ?? null : null);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const liveTitle = Array.isArray(live) ? live.find((t) => t?.id === id)?.title : null;
    out.push({ id, title: (typeof x === "object" ? x?.title : null) || liveTitle || opening?.title || id });
  }
  return out;
}

// The tracks a cue may play now, as [{id, title}]. fight: a fight is on (heavy tracks allowed); asked:
// Dustin asked for this kind of music (words count too, and the check, voice and heavy rules don't apply);
// flavour: cue:flavour tracks, else the plain cue's. Theme tracks never, unless Dustin picked the track for
// the cue; tracks marked wrong for the cue never.
export function pool(cue, opts = {}, score, themeSet = new Set(), live = null) {
  const { fight = false, asked = false, flavour = null, words = [] } = opts;
  const c = score?.cues?.[cue] ?? {};
  const want = (key) => {
    const out = [], seen = new Set();
    const askWords = new Set([key, ...words.map(lc)]);
    for (const [k, t] of entries(score?.tags)) {
      const cues = (t.cues ?? []).map(lc), askedFor = (t.asked ?? []).map(lc);
      if (!cues.includes(key) && !(asked && askedFor.some((w) => askWords.has(w)))) continue;
      if (!asked) {
        if (t.check) continue;
        if (["words", "harsh"].includes(lc(t.voice)) && !t.picked) continue;
        if (lc(t.weight) === "heavy" && !fight && c.heavy !== "always") continue;
      }
      if ((t.wrong ?? []).map(lc).includes(lc(cue))) continue;
      const id = tagId(k, t, live);
      if (!id || seen.has(id)) continue;
      if (themeSet.has(id) && !t.picked) continue;
      seen.add(id);
      const liveTitle = Array.isArray(live) ? live.find((x) => x?.id === id)?.title : null;
      out.push({ id, title: (/^\(read on the PC\)$/.test(t.title ?? "") ? liveTitle : t.title) ?? liveTitle ?? id });
    }
    return out;
  };
  if (flavour) {
    const f = want(`${lc(cue)}:${lc(flavour)}`);
    if (f.length) return f;
  }
  return want(lc(cue));
}

// ---- upkeep (Build 2, issue #38): new tracks, a wrong pick, the tags kept in play ----
// Tags made in play live in the DM Helper config's "score" ({tags: {<key>: line}}), laid over the file's lines line by
// line: the config's fields win. export prints them, so a cloud thread folds them into music-library.json.
export function overlay(score = {}, kept = {}) {
  const extra = entries(kept?.tags);
  if (!extra.length) return score;
  const tags = { ...(score.tags ?? {}) };
  for (const [k, t] of extra) tags[k] = { ...(tags[k] ?? {}), ...t };
  return { ...score, tags };
}
// The tag line's key for a video id: the line that already names it (by key, id or find), else the id itself.
export function keyFor(score, id, live) {
  return entries(score?.tags).find(([k, t]) => tagId(k, t, live) === id)?.[0] ?? id;
}
// Live tracks no tag line names (theme and opening tracks are left out: they are never in a cue), and the lines
// nobody has confirmed (check), as [{id, title, author?}].
export function untaggedOf(score, live, themes = new Set()) {
  if (!Array.isArray(live)) return [];
  const known = new Set(entries(score?.tags).map(([k, t]) => tagId(k, t, live)).filter(Boolean));
  const seen = new Set();
  return live.filter((x) => x?.id && !known.has(x.id) && !themes.has(x.id) && !seen.has(x.id) && seen.add(x.id));
}
export function unconfirmedOf(score, live) {
  return entries(score?.tags).filter(([, t]) => t.check).map(([k, t]) => ({ id: tagId(k, t, live) ?? k, title: t.title ?? k }));
}
const VOICES = ["none", "choir", "words", "harsh"], WEIGHTS = ["soft", "mid", "heavy"];
// The line {action: "score", tag: <id>, cues, voice, weight} makes: the DM's tag confirms the track (check off); a
// track with words or harsh vocals plays its cues only when asked; a cue named again comes off its wrong list.
// Returns {line} or {error}.
export function tagLine(a = {}, old = {}, { title = null, cues: known = [], by = "dm", on = null } = {}) {
  const cues = [...new Set((Array.isArray(a.cues) ? a.cues : a.cues ? [a.cues] : []).map(lc).filter(Boolean))];
  const bad = cues.filter((c) => !known.includes(c.split(":")[0]));
  if (bad.length) return { error: `no cue ${bad.map((c) => `"${c}"`).join(", ")} (cues: ${known.join(", ")})` };
  const voice = lc(a.voice ?? old.voice ?? "none"), weight = lc(a.weight ?? old.weight ?? "mid");
  if (!VOICES.includes(voice)) return { error: `voice is one of ${VOICES.join(", ")}` };
  if (!WEIGHTS.includes(weight)) return { error: `weight is one of ${WEIGHTS.join(", ")}` };
  const asks = ["words", "harsh"].includes(voice) && !old.picked;
  const line = { ...old, title: old.title && !/^\(read on the PC\)$/.test(old.title) ? old.title : (title ?? old.title ?? null),
    cues: asks ? [] : cues, asked: asks ? [...new Set([...(old.asked ?? []), ...cues])] : old.asked ?? [], voice, weight, check: false, by,
    ...(on ? { tagged: on } : {}) };
  const wrong = (old.wrong ?? []).filter((c) => !cues.includes(lc(c)));
  if (wrong.length) line.wrong = wrong; else delete line.wrong;
  if (!line.asked.length) delete line.asked;
  if (line.title == null) delete line.title;
  return { line };
}
// {action: "score", wrong: true}: the playing track's line with the cue taken off for good.
export function wrongLine(old = {}, cue) {
  const c = lc(cue);
  return { ...old, cues: (old.cues ?? []).filter((x) => lc(x) !== c), wrong: [...new Set([...(old.wrong ?? []).map(lc), c])] };
}

// What a moment that wants layer 1 does now. want: {level, cue, flavour?}; now: {hold, asked (music Dustin
// asked for is playing), theme (a character theme is on layer 1), cur: the score's own cue {level, cue,
// flavour} on layer 1, or null}. play | keep (the same cue already plays: it carries on as this moment, nothing
// restarts) | after (play it when the higher one ends) | held | skip. The opening's theme (cur.opening) gives way
// to a fight only: a story cue waits for it, an arrival is dropped.
export function decide(want, now = {}) {
  if (now.hold || now.asked) return "held";
  if (now.theme) return want.level === "arrival" ? "skip" : "after";
  const cur = now.cur;
  if (cur?.opening && want.level !== "fight") return want.level === "arrival" ? "skip" : "after";
  if (cur) {
    if (cur.cue === want.cue && (cur.flavour ?? null) === (want.flavour ?? null) && LEVEL[want.level] >= LEVEL[cur.level]) return "keep";
    if (LEVEL[want.level] < LEVEL[cur.level]) return want.level === "arrival" ? "skip" : "after";
  }
  return "play";
}

// n tracks from a cue's shuffle bag: nothing repeats until every track of the bag has played (this session);
// a fresh bag never starts with the track that ended the last one.
export function draw(bags, key, ids, n, rnd = Math.random) {
  const valid = new Set(ids);
  const b = bags[key] ??= { left: [], last: null };
  b.left = b.left.filter((id) => valid.has(id));
  const out = [];
  if (!ids.length) return out;
  while (out.length < n) {
    if (!b.left.length) {
      const fresh = [...ids];
      for (let i = fresh.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [fresh[i], fresh[j]] = [fresh[j], fresh[i]]; }
      if (fresh.length > 1 && fresh[0] === b.last) [fresh[0], fresh[1]] = [fresh[1], fresh[0]];
      b.left = fresh;
    }
    const id = b.left.shift();
    b.last = id;
    out.push(id);
  }
  return out;
}

// ---------- 2. levels on every client ----------
// Foundry Tube sets each player's YouTube volume to the GM's mix for the layer times that player's own
// master (_getEffectiveVolume, called by _applyVolume and when a player is made). We multiply that by a
// gain here, on the app instance, so a fade or a dip never touches the GM's mix or the player's slider.
const G = { lv: { fade: 1, voice: 1, duck: 1 }, ramps: {}, timer: null, speaking: false, quietAt: 0, duck: false, fadeTo: 1 };
const TAB = { fade: 0, voice: 0, duck: 1 };
export const gainOf = (tab) => (tab === 0 ? G.lv.fade * G.lv.voice : tab === 1 ? G.lv.duck : 1);
export function hookTube(app) {
  if (!app || app.__malusGain || typeof app._getEffectiveVolume !== "function") return false;
  const orig = app._getEffectiveVolume;
  app._getEffectiveVolume = function (tab, master) { return Math.round(orig.call(this, tab, master) * gainOf(tab)); };
  app.__malusGain = true;
  return true;
}
function apply(tabs) {
  const app = globalThis.window?.tubeApp;
  if (!app) return;
  hookTube(app);
  for (const t of tabs) { try { app._applyVolume(t); } catch {} }
}
function tick() {
  const now = Date.now(), tabs = new Set();
  for (const [k, r] of Object.entries(G.ramps)) {
    const p = r.ms > 0 ? Math.min(1, (now - r.t0) / r.ms) : 1;
    G.lv[k] = r.from + (r.to - r.from) * p;
    tabs.add(TAB[k]);
    if (p >= 1) delete G.ramps[k];
  }
  apply(tabs);
  if (!Object.keys(G.ramps).length) { clearInterval(G.timer); G.timer = null; }
}
const quietTimer = (t) => { t?.unref?.(); return t; };      // Node (the cloud tests) may exit while one runs
export function ramp(key, to, ms = 0) {
  G.ramps[key] = { from: G.lv[key], to, t0: Date.now(), ms };
  if (!ms) { tick(); return; }
  if (!G.timer) G.timer = quietTimer(setInterval(tick, 80));
}
// fade, voice, duckGain: the gains now; duck: layer 2 is to be at half; fadeTo: where the last fade goes
export const levels = () => ({ fade: G.lv.fade, voice: G.lv.voice, duckGain: G.lv.duck, duck: G.duck, fadeTo: G.fadeTo, speaking: G.speaking });
export function resetLevels() {                              // for the cloud tests: a fresh client
  clearInterval(G.timer);
  Object.assign(G, { lv: { fade: 1, voice: 1, duck: 1 }, ramps: {}, timer: null, speaking: false, quietAt: 0, duck: false, fadeTo: 1 });
}
export const watchVoiceNow = () => watchVoice();

// A narrator clip (Data/malus-narrator/...) or a combat turn call (Data/malus-combat/...) playing here.
// Some clients get the clip through Foundry's own playAudio, so look at what plays, not at our code.
export const isVoice = (src) => /(?:^|\/)malus-(?:narrator|combat)\//.test(String(src ?? "")) && !/modules\/malus-narrator\//.test(String(src ?? ""));
function speakingNow() {
  for (const s of globalThis.game?.audio?.playing?.values?.() ?? []) if (s?.playing !== false && isVoice(s?.src)) return true;
  return false;
}
function watchVoice() {
  const on = speakingNow();
  if (on) {
    G.quietAt = 0;
    if (!G.speaking) { G.speaking = true; ramp("voice", 0.5, 300); }
  } else if (G.speaking) {
    G.quietAt ||= Date.now();
    if (Date.now() - G.quietAt >= 500) { G.speaking = false; G.quietAt = 0; ramp("voice", 1, 800); }
  }
}
// a message from the table GM: {fade: {to, ms}} for layer 1, {duck: bool} for layer 2 at half
export function onLevels(m) {
  if (!m) return;
  if (m.fade) { G.fadeTo = Number(m.fade.to); ramp("fade", G.fadeTo, Number(m.fade.ms) || 0); }
  if ("duck" in m) { G.duck = !!m.duck; ramp("duck", G.duck ? 0.5 : 1, 1500); globalThis.MalusScore = { ...(globalThis.MalusScore ?? {}), duck: G.duck }; }
}
let levelsStarted = false;
export function initLevels() {
  if (levelsStarted) return;
  levelsStarted = true;
  globalThis.MalusScore = { ...(globalThis.MalusScore ?? {}), duck: false, levels };
  quietTimer(setInterval(() => { try { hookTube(globalThis.window?.tubeApp); watchVoice(); } catch (e) { console.error("Malus score | levels", e); } }, 200));
}

// ---------- 3. the engine (table GM's window) ----------
const SAVE = "malus-score";
const FADE_OUT = 3000, FADE_IN = 2000;
const NEXT_MS = 3 * 60e3, FLAVOUR_MS = 5 * 60e3, PENDING_MS = 10 * 60e3;
export const HAND_MS = 6 * 60e3, DM_WINDOW_MS = 5 * 60e3;   // the table hand's cue lasts; the DM's own word keeps it off
const OPENING_PLAYS = "the opening's theme plays until the opening ends (it fades with the narrator; a fight replaces it)";
const OPENING_MINUTES = 3;      // the opening's theme ends by itself after this, should its end never come

export function createScore(api) {
  // api (soundscape.js): tube, ready, layerNow, startQueue, clearLayer, started, library, live, snapshot,
  // restore, item, M (its music and theme state), MUSIC, serial, wait, emit, tableGM, isPC, mood, waitForUnlock
  const { MUSIC } = api;
  // cur: the score's cue on layer 1 {cue, level, label, flavour, combatId, sceneId, ids, until, before, once}
  // fight: the running fight {combatId, cue, who, waiting}; next: a story cue that waits for a higher one to end;
  // hold: "dustin" (switched off) | "asked" (music he asked for); places: scene ids that had their arrival
  // music; bags: the shuffle bags; flavour: the last flavour the DM named; seen: fights already started.
  // Kept in this window's sessionStorage, so a reload (F5) carries on where it was.
  // released: layer 1's queue when Dustin said hold: false over music he asked for (it no longer holds the score)
  // dmAt: when the DM (or Dustin) last named, or ended, music by hand: the table hand keeps off for DM_WINDOW_MS
  // opening: the id of the session opening that is playing (opening.js), while it plays
  const S = { cur: null, fight: null, next: null, hold: null, places: [], bags: {}, flavour: null, failure: null, fallback: null, seen: [], released: null, dmAt: 0, opening: null };
  let pending = null;            // {job, at, valid, what}: a start waiting for the click that unlocks sound
  const corr = new Map();        // actor id -> Corruption, to see it rise

  const save = () => { try { globalThis.sessionStorage?.setItem(SAVE, JSON.stringify(S)); } catch {} };
  const load = () => { try { const s = JSON.parse(globalThis.sessionStorage?.getItem(SAVE) ?? "null"); if (s && typeof s === "object") Object.assign(S, s); } catch {} };
  const failed = (why) => { S.failure = { t: Date.now(), why }; save(); console.warn(`Malus DM | score: ${why}`); return why; };
  // the last 80 things the score saw and did, with this PC's time, for the PC test (soundscape op "levels")
  const trail = [];
  const note = (what) => { trail.push(`${new Date().toTimeString().slice(0, 8)} ${what}`); if (trail.length > 80) trail.shift(); };
  // the tags kept in play (the DM Helper config's "score") lie over the file's: api.library() already lays them on
  let counts = null;             // {untagged, unconfirmed, playlist}: for the status line and Check Malus (#38)
  async function data(liveOpts) {
    const lib = await api.library();
    const live = await api.live(liveOpts);
    const themes = themeIds(lib.themes, live);
    for (const x of openingTracks(lib.opening, live)) themes.add(x.id);   // the opening's track never plays in a cue
    const score = lib.score ?? {};
    const playlist = Object.keys(lib.music ?? {}).find((k) => /[?&]list=/.test(lib.music[k]?.url ?? "")) ?? null;
    counts = { untagged: untaggedOf(score, live, themes).length, unconfirmed: unconfirmedOf(score, live).length, playlist };
    return { lib, score, live, themes };
  }
  const bagKey = (c) => (c.flavour ? `${c.cue}:${c.flavour}` : c.cue);

  // ---- what layer 1 holds ----
  function onLayer(c = S.cur) {
    const st = api.tube()?.tabsState?.[MUSIC];
    if (!c || !st?.playlist?.length || st.playlist.length !== c.ids.length) return false;
    const mine = new Set(c.ids);
    return st.playlist.every((x) => mine.has(x.id));
  }
  const playing = () => { const app = api.tube(); return !!(app && api.layerNow(app, MUSIC)?.playing); };
  // music someone asked for: named music or a want, or anything else playing on layer 1 that is neither the
  // score's cue nor a theme (Dustin's own pick with the plain macro), unless he let it go with hold: false
  const queueSig = () => (api.tube()?.tabsState?.[MUSIC]?.playlist ?? []).map((x) => x.id).join(",");
  const askedPlaying = () => playing() && !api.M.theme && !onLayer() && queueSig() !== S.released;
  const blockers = () => ({ hold: S.hold === "dustin", asked: S.hold === "asked" || askedPlaying(), theme: !!api.M.theme });
  const busy = () => (api.M.theme ? `theme "${api.M.theme}"` : S.cur?.label ?? "other music");

  // ---- levels for everyone: fades on layer 1, layer 2 at half while music plays on layer 1 ----
  function levelsMsg(m) { onLevels(m); api.emit({ score: m }); }
  const fade = (to, ms) => levelsMsg({ fade: { to, ms } });
  const duck = (on) => { if (G.duck !== !!on) levelsMsg({ duck: !!on }); };

  // ---- the built-in playlist a fight gets when the score cannot play ----
  async function fallbackOn(score) {
    const name = score?.fallback?.fight;
    const p = name ? game.playlists.find((x) => lc(x.name) === lc(name)) : null;
    if (!p) return "";
    if (!p.playing) { try { await p.playAll(); } catch {} }
    S.fallback = p.id; save();
    return ` "${p.name}" plays instead.`;
  }
  async function fallbackOff() {
    const p = S.fallback ? game.playlists.get(S.fallback) : null;
    S.fallback = null; save();
    if (p?.playing) { try { await p.stopAll(); } catch {} }
  }

  // ---- a cue's queue ----
  function queueFor(c, d) {
    const cue = d.score.cues?.[c.cue] ?? {};
    const fight = c.level === "fight";
    let list = pool(c.cue, { fight, flavour: c.flavour }, d.score, d.themes, d.live);
    const n = c.level === "arrival" ? 1 : cue.tracks ?? list.length;
    let q = draw(S.bags, bagKey(c), list.map((x) => x.id), Math.min(n, list.length));
    if (fight && cue.then && d.score.cues?.[cue.then] && !cue.tracks) {      // a fight carries on with the next cue's tracks
      const more = pool(cue.then, { fight }, d.score, d.themes, d.live).filter((x) => !q.includes(x.id));
      q = q.concat(draw(S.bags, cue.then, more.map((x) => x.id), more.length));
      list = list.concat(more);
    }
    const byId = new Map(list.map((x) => [x.id, x]));
    return q.map((id) => api.item(id, byId.get(id)?.title));
  }

  // m: {cue, level, label, flavour?, combatId?, sceneId?, opening?: the opening's id (its theme, not a cue), tracks?}
  async function start(m) {
    const d = await data();
    const cue = m.opening ? { volume: d.lib.opening?.volume ?? 28, minutes: OPENING_MINUTES } : d.score.cues?.[m.cue];
    if (!cue) return failed(`no cue "${m.cue}" in the music library`);
    const fight = m.level === "fight";
    const queue = m.opening ? (m.tracks ?? openingTracks(d.lib.opening, d.live)).map((x) => api.item(x.id, x.title)) : queueFor(m, d);
    const app = api.tube();
    if (!queue.length || !app) {
      const why = failed(!app ? "Foundry Tube is switched off" : `no confirmed track for "${m.cue}"`);
      return fight ? `${why}.${await fallbackOn(d.score)}` : `${why}; the ambience plays on`;
    }
    if (game.audio?.locked) {
      // nothing starts in a locked window; the request keeps only while its moment lasts
      const valid = fight ? () => S.fight?.combatId === m.combatId
        : m.opening ? () => S.opening === m.opening
        : m.level === "arrival" ? () => game.scenes.active?.id === m.sceneId : () => true;
      pending = { job: () => start(m), at: Date.now(), valid, what: m.label };
      api.waitForUnlock();
      return `waiting: sound is locked in the Gamemaster window until someone clicks in it; ${m.label} starts then${fight ? `.${await fallbackOn(d.score)}` : ""}`;
    }
    pending = null;
    note(`start ${m.label}${m.combatId ? ` for fight ${m.combatId}` : ""}: ${queue.length} tracks`);
    await api.ready(app);
    // what layer 1 had, to bring back after; a cue that replaces another keeps the one it had
    const before = S.cur && onLayer() ? S.cur.before : api.snapshot(app);
    if (playing()) { fade(0, FADE_OUT); await api.wait(FADE_OUT); } else fade(0, 0);
    api.M.playing = null; api.M.ids = null;
    S.cur = { cue: m.cue, level: m.level, label: m.label, flavour: m.flavour ?? null, combatId: m.combatId ?? null,
      sceneId: m.sceneId ?? game.scenes.active?.id ?? null, ids: queue.map((x) => x.id), before,
      until: fight ? null : Date.now() + (m.by === "hand" ? HAND_MS : (cue.minutes ?? (m.level === "arrival" ? 4 : 10)) * 60e3),
      once: m.level === "arrival" || !!cue.tracks || !!m.opening, by: m.by ?? null, opening: m.opening ?? null };
    save();
    await api.startQueue(app, queue, { volume: cue.volume ?? 30 });
    const now = await api.started(app, new Set(S.cur.ids));
    if (!now) {
      const c = S.cur; S.cur = null; save();
      if (c.before) await api.restore(app, c.before); else await api.clearLayer(app, MUSIC);
      fade(1, 0);
      const why = failed(`${m.label} didn't start within 10 seconds (no internet, or YouTube refused the tracks)`);
      note(why);
      return fight ? `${why}.${await fallbackOn(d.score)}` : why;
    }
    note(`${m.label} plays "${now.title}"`);
    fade(1, FADE_IN);
    duck(true);
    if (fight) await fallbackOff();
    S.failure = null; save();
    return `layer 1: ${m.label} ("${now.title}")`;
  }

  // another round of the cue's tracks (a fight outlasting them, a story cue with time left)
  async function refill(c) {
    const d = await data();
    const queue = queueFor({ ...c, level: c.level === "arrival" ? "story" : c.level }, d);
    const app = api.tube();
    if (!queue.length || !app) return end(" (no tracks left)");
    c.ids = queue.map((x) => x.id); save();
    await api.startQueue(app, queue, { volume: d.score.cues?.[c.cue]?.volume ?? 30 });
    return `${c.label}: now "${queue[0].title}"`;
  }

  // the cue ends: fade out, then what layer 1 had before comes back (or the story cue that waited for it)
  async function end(why = "", { back = true } = {}) {
    const c = S.cur;
    if (!c) return "no score music is playing";
    note(`end ${c.label}${why}${onLayer(c) ? "" : " (not on layer 1)"}`);
    if (!onLayer(c)) {
      S.cur = null; save();
      if (api.M.theme) api.M.before = c.before;            // under a theme: the theme's end brings back what was before the cue
      return `${c.label} ended${why}`;
    }
    const nx = S.next && Date.now() - S.next.at < NEXT_MS ? S.next : null;
    S.next = null; save();
    if (nx) return `${c.label} ended${why}; ${await start({ ...nx, level: "story" })}`;   // it keeps c's before
    S.cur = null; save();
    fade(0, FADE_OUT);
    await api.wait(FADE_OUT);
    const app = api.tube(), b = back ? c.before : null;
    if (app) {
      if (b) { await api.restore(app, b); fade(1, b.playing ? FADE_IN : 0); }
      else { await api.clearLayer(app, MUSIC); fade(1, 0); }
    }
    duck(!!b?.playing);
    return `${c.label} ended${why}; layer 1 ${b ? `${b.playing ? "plays" : "has back, stopped,"} ${b.music ? `music "${b.music}"` : `"${b.playlist?.[b.index]?.title ?? "?"}"`}` : "is quiet"}`;
  }

  // a moment wants layer 1
  async function want(m) {
    const d = decide({ level: m.level, cue: m.cue, flavour: m.flavour }, { ...blockers(), cur: S.cur && onLayer() ? S.cur : null });
    note(`want ${m.label}: ${d}${S.cur ? ` (playing: ${S.cur.label}${onLayer() ? "" : ", not on layer 1"})` : ""}`);
    if (m.level === "fight" && (d === "held" || d === "after") && S.fight) { S.fight.waiting = true; save(); }
    if (d === "held") return `held: ${S.hold === "dustin" ? "the score is switched off" : "music Dustin asked for is playing"}, so ${m.label} doesn't start`;
    if (d === "skip") return `${m.label} skipped: ${busy()} is playing`;
    if (d === "after" && m.noWait) return `${m.label} skipped: ${busy()} is playing`;
    if (d === "keep" && m.by === "hand") {
      // an arrival's track becomes the helper's story cue (it would have ended by itself); the DM's own cue stays his
      if (S.cur.level === "arrival") Object.assign(S.cur, { level: "story", label: m.label, by: "hand" });
      S.cur.until = Math.max(S.cur.until ?? 0, Date.now() + HAND_MS);
      save();
      return `${m.label}: the "${m.cue}" music already playing carries on, six more minutes`;
    }
    if (d === "after") {
      if (m.level === "story") { S.next = { cue: m.cue, flavour: m.flavour ?? null, label: m.label, at: Date.now() }; save(); }
      return `${m.label} waits: ${busy()} is playing, and it starts when that ends`;
    }
    if (d === "keep") {
      Object.assign(S.cur, { level: m.level, label: m.label, combatId: m.combatId ?? S.cur.combatId ?? null, until: m.level === "fight" ? null : S.cur.until });
      save();
      return `${m.label}: the "${m.cue}" music already playing carries on`;
    }
    return start(m);
  }

  // ---- the moments ----
  function fightOf(combat, score) {
    const foes = [], allies = [];
    for (const cb of combat.combatants ?? []) {
      const a = cb.actor;
      if (a && api.isPC(a)) continue;
      const one = { species: a?.system?.details?.species?.value ?? "", name: cb.token?.name ?? cb.name ?? a?.name ?? "", folder: a?.folder?.name ?? "" };
      ((cb.token?.disposition ?? -1) < 0 ? foes : allies).push(one);
    }
    const sides = foes.length ? { foes, allies } : { foes: allies, allies: [] };   // nobody hostile: the others are the foes
    const cue = cueForFight({ ...sides, make: combat.scene?.getFlag?.("world", "sceneMaker")?.make ?? {} }, score);
    const counts = new Map();
    for (const f of sides.foes) { const k = f.name.replace(/\s*\(?\d+\)?$/, "") || "?"; counts.set(k, (counts.get(k) ?? 0) + 1); }
    return { cue, who: [...counts].map(([k, v]) => (v > 1 ? `${v} ${k}` : k)).join(", ") || "nobody" };
  }
  async function fightStarted(combat) {
    if (!isFight(combat) || S.seen.includes(combat.id)) return null;
    S.seen = [...S.seen.slice(-20), combat.id];
    const { score } = await data();
    const { cue, who } = fightOf(combat, score);
    S.fight = { combatId: combat.id, cue, who, waiting: false };
    save();
    note(`fight ${combat.id} started: ${who} -> "${cue}"`);
    return want({ cue, level: "fight", label: `fight music "${cue}" (${who})`, combatId: combat.id });
  }
  async function fightEnded(combat) {
    if (!combat) return null;
    const ours = S.fight?.combatId === combat.id, onIt = S.cur?.combatId === combat.id;
    note(`fight ${combat.id} ended (${ours ? "the running fight" : S.fight ? `running: ${S.fight.combatId}` : "no fight running"}; ${onIt ? "its music plays" : S.cur ? `playing: ${S.cur.label} for ${S.cur.combatId ?? "no fight"}` : "nothing playing"})`);
    if (!ours && !onIt) return null;
    if (ours) S.fight = null;
    save();
    if (pending && !pending.valid()) pending = null;     // a fight that has ended starts nothing on a later click
    await fallbackOff();
    if (onIt) return end(" (the fight is over)");
    return "the fight is over";
  }
  // a fight's music whose fight is gone (its end never reached here: a reload, a lost message; or the end is
  // still queued behind this check, when ending it here is the same thing), checked every 2 s
  const fightGone = (id) => !!id && !isFight(game.combats?.get?.(id));
  async function arrive(scene) {
    if (!scene) return null;
    // a story cue or an arrival ends with the scene; a fight and the opening's theme carry on
    let ended = "";
    if (S.cur && S.cur.level !== "fight" && !S.cur.opening && S.cur.sceneId !== scene.id) ended = await end(" (the scene changed)");
    if (S.places.includes(scene.id)) return ended || null;
    S.places = [...S.places.slice(-200), scene.id]; save();
    const { score } = await data();
    const cue = cueForPlace({ score: scene.getFlag?.("world", "score"), make: scene.getFlag?.("world", "sceneMaker")?.make, mood: api.mood(scene) }, score);
    if (!cue || !score.cues?.[cue]) return `arrival at "${scene.name}": no music for this place`;
    return want({ cue, level: "arrival", label: `arrival music "${cue}" for "${scene.name}"`, sceneId: scene.id });
  }
  async function corrupted(actor, from, to) {
    const { score } = await data();
    if (!score.cues?.corruption) return null;
    const f = S.flavour && Date.now() - S.flavour.at < FLAVOUR_MS ? S.flavour.flavour : null;
    return want({ cue: "corruption", level: "story", flavour: f, label: `corruption music${f ? ` (${f})` : ""} (${actor.name}: Corruption ${from} -> ${to})` });
  }

  // ---- every 2 seconds: time running out, a queue running out, layer 1 taken, a fight that waited ----
  let quietN = 0;
  async function check() {
    // layer 2 at half while any music plays on layer 1 (whoever started it), back up after 6 s without
    if (playing()) { quietN = 0; if (!G.duck) duck(true); }
    else if (G.duck && !game.audio?.locked && ++quietN >= 3) { quietN = 0; duck(false); }
    if (S.fight && !S.fight.waiting && fightGone(S.fight.combatId)) { note(`fight ${S.fight.combatId} is gone`); S.fight = null; save(); }
    if (S.cur?.level === "fight" && fightGone(S.cur.combatId)) {
      note(`${S.cur.label}: its fight ${S.cur.combatId} is gone`);
      return end(" (the fight is over)");
    }
    const c = S.cur;
    if (c) {
      if (!onLayer(c)) {
        if (api.M.theme) { if (c.until && Date.now() > c.until) return end(" (its time is up)"); return null; }
        note(`${c.label}: layer 1 was taken by other music`);
        S.cur = null; save(); duck(playing());              // someone else put music on layer 1: it is theirs now
        return "layer 1 was taken by other music";
      }
      if (c.until && Date.now() > c.until) return end(" (its time is up)");
      const app = api.tube(), st = app?.tabsState?.[MUSIC];
      const over = app?.players?.[MUSIC]?.getPlayerState?.() === 0 && st && st.currentIndex >= st.playlist.length - 1;
      if (over) return c.once ? end(" (its track is over)") : refill(c);
      return null;
    }
    const b = blockers();                                    // (music still playing here is music Dustin let go with hold: false)
    if (S.fight?.waiting && !b.hold && !b.asked && !b.theme) {
      const combat = game.combats?.get?.(S.fight.combatId);
      if (!combat?.started) { S.fight = null; save(); return null; }
      S.fight.waiting = false; save();
      return start({ cue: S.fight.cue, level: "fight", label: `fight music "${S.fight.cue}" (${S.fight.who})`, combatId: S.fight.combatId });
    }
    if (S.next && !b.hold && !b.asked && !b.theme) {
      const nx = S.next; S.next = null; save();
      if (Date.now() - nx.at < NEXT_MS) return start({ ...nx, level: "story" });
    }
    return null;
  }

  // ---- the DM's and Dustin's hands: {op: "score", ...} (never a reserved word as a key) ----
  async function hand(a = {}) {
    if (Object.keys(a).some((k) => k !== "op")) note(`asked: ${JSON.stringify(a)}`);
    const d = await data();
    if (a.opening) return openingHand(a, d);
    const cues = d.score.cues ?? {};
    const names = Object.keys(cues).join(", ");
    if (!names) return "the music library has no score yet (dm-kit/foundry/music-library.json, score)";
    if (a.by === "hand") return helperHand(a, d);
    if (a.untagged || a.kept || a.wrong || (a.tag !== undefined && a.tag !== null)) return upkeep(a, d);
    if (a.cue || a.foe || a.end) { S.dmAt = Date.now(); save(); }   // the DM's (or Dustin's) own word on the music
    if (a.fit) {
      // the table hand's "music fit" (the gatekeeper, 2026-11-21): the score back on, and the music for where the
      // table is now: a fight's, else this scene's arrival cue (heard before or not), else quiet. Music Dustin asked
      // for gives way to it.
      const asked = S.hold === "asked" || askedPlaying();
      S.hold = null; S.released = null; S.next = null; save();
      if (S.fight) {
        const r = await check();
        return `the score is back on: the fight's music${r ? `; ${r}` : " plays"}`;
      }
      if (S.cur?.opening && onLayer()) return `the score is back on: ${OPENING_PLAYS}`;
      const scene = game.scenes.active;
      const cue = scene ? cueForPlace({ score: scene.getFlag?.("world", "score"), make: scene.getFlag?.("world", "sceneMaker")?.make, mood: api.mood(scene) }, d.score) : null;
      if (S.cur && onLayer() && S.cur.cue === cue) return `the score is back on: ${S.cur.label} plays`;
      if (asked && !api.M.theme) {
        const app = api.tube();
        if (app) { fade(0, FADE_OUT); await api.wait(FADE_OUT); await api.clearLayer(app, MUSIC); fade(1, 0); }
        api.M.playing = null; api.M.ids = null;
      }
      if (!cue || !cues[cue]) {
        const r = S.cur && onLayer() && S.cur.level !== "fight" ? await end(" (the music follows the scene)") : "";
        return `the score is back on: "${scene?.name ?? "this scene"}" has no music of its own${r ? `; ${r}` : ""}`;
      }
      return want({ cue, level: "arrival", label: `arrival music "${cue}" for "${scene.name}"`, sceneId: scene.id });
    }
    if (a.hold === true) {
      S.hold = "dustin"; S.next = null; save();
      const r = S.cur ? await end(" (the score is switched off)") : "";
      return `the score is off: no music starts by itself until {action: "score", hold: false}${r ? `; ${r}` : ""}`;
    }
    if (a.hold === false) {
      S.hold = null; S.released = askedPlaying() ? queueSig() : null; save();
      const r = await check();
      return `the score is back on: fitting music starts by itself again${r ? `; ${r}` : ""}`;
    }
    if (a.end) {
      if (S.cur?.opening && onLayer()) return OPENING_PLAYS;
      if (S.fight && S.cur?.combatId === S.fight.combatId) S.fight.waiting = false;
      S.next = null; save();
      return end();
    }
    if (a.next) {
      if (!S.cur || !onLayer()) return "no score music is playing";
      const app = api.tube(), st = app.tabsState[MUSIC];
      if (st.currentIndex >= st.playlist.length - 1) return refill(S.cur);
      await app.playNext(MUSIC);
      return `${S.cur.label}: now "${st.playlist[st.currentIndex]?.title ?? "?"}"`;
    }
    if (a.keep !== undefined) {
      const scene = game.scenes.active;
      if (!scene) return "no active scene";
      if (a.keep === false || a.keep === null || lc(a.keep) === "none") { await scene.setFlag("world", "score", { cue: null }); return `"${scene.name}" gets no arrival music`; }
      const k = lc(a.keep);
      if (!cues[k]) return `no cue "${a.keep}" (cues: ${names})`;
      await scene.setFlag("world", "score", { cue: k });
      return `"${scene.name}" keeps the cue "${k}" (its arrival music)`;
    }
    if (a.want) return wanted(a, d);
    if (a.foe) {
      const cue = cueOfFoe(String(a.foe), d.score);
      if (!cue) return `the music library has no music for "${a.foe}"`;
      if (cues[cue]?.kind !== "foe") return `"${a.foe}" has fight music ("${cue}"): it starts by itself when the fight does`;
      if (S.cur?.level === "fight" && onLayer()) return `a fight is on: its music carries on`;
      return want({ cue, level: "story", label: `"${cue}" music for ${a.foe}` });
    }
    if (a.cue) {
      const cue = lc(a.cue);
      if (!cues[cue]) return `no cue "${a.cue}" (cues: ${names})`;
      if (cues[cue].kind === "fight") return `"${cue}" is fight music: it starts by itself when initiative is rolled`;
      const flavour = a.flavour ? lc(a.flavour) : null;
      if (flavour) { S.flavour = { cue, flavour, at: Date.now() }; save(); }
      return want({ cue, level: "story", flavour, label: `story music "${cue}"${flavour ? ` (${flavour})` : ""}` });
    }
    const list = Object.entries(cues).map(([k, c]) => `${k}: ${c.says}`).join("\n");
    return `${statusNote() || "Score: nothing playing."}\nCues (the DM names a story one with {action: "score", cue}; fights, arrivals and Corruption need no call):\n${list}`;
  }

  // Upkeep (Build 2, #38): {untagged: true} lists the live tracks with no tag line and the unconfirmed ones; {tag: <video
  // id or link>, cues, voice?, weight?} tags one (kept in the DM Helper config, the config wins over the file); {wrong:
  // true} takes the playing cue off the playing track for good and skips on; {kept: true} prints what play has kept, for
  // a cloud thread to fold into music-library.json ("export" is a reserved word, and every args key is a parameter name).
  async function upkeep(a, d) {
    const cues = d.score.cues ?? {};
    if (a.untagged) {
      const fresh = await data({ wait: true });
      const live = fresh.live;
      const un = untaggedOf(fresh.score, live, fresh.themes), check = unconfirmedOf(fresh.score, live);
      const who = (x) => { const t = live?.find?.((y) => y.id === x.id); return t?.author && t.author !== "YouTube" ? ` (${t.author})` : ""; };
      const head = un.length ? `${un.length} track${un.length === 1 ? "" : "s"} in "${counts?.playlist ?? "the playlist"}" with no tags (they play only when asked):`
        : `every track in "${counts?.playlist ?? "the playlist"}" has tags.`;
      return [head, ...un.map((x) => `- ${x.id}: "${x.title}"${who(x)}`),
        check.length ? `${check.length} tagged but not confirmed (they play only when asked until tagged again):` : "",
        ...check.map((x) => `- ${x.id}: "${x.title}"${who(x)}`),
        un.length || check.length ? `Tag one you know from its title and artist: {action: "score", tag: "<id>", cues: [...], voice: "none | choir | words | harsh", weight: "soft | mid | heavy"}. Leave the rest.` : ""]
        .filter(Boolean).join("\n");
    }
    if (a.kept) {
      const k = api.kept()?.tags ?? {};
      const n = Object.keys(k).length;
      if (!n) return "nothing tagged or corrected in play yet";
      return `${n} tag line${n === 1 ? "" : "s"} kept in play (the DM Helper config "score"; fold them into music-library.json "score.tags", then they can go from the config):\n${JSON.stringify(k, null, 1)}`;
    }
    if (a.wrong) {
      const c = S.cur;
      if (!c || !onLayer()) return "no score music is playing: wrong takes the cue off the track the score is playing";
      const app = api.tube(), st = app.tabsState[MUSIC], now = st.playlist[st.currentIndex];
      if (!now?.id) return "no track is playing on layer 1";
      const key = keyFor(d.score, now.id, d.live), old = d.score.tags?.[key] ?? { title: now.title };
      // the cue the track came in by: the flavour's, the cue's, or the one a fight hands on to (then)
      const has = (x) => (old.cues ?? []).map(lc).includes(x);
      const then = cues[c.cue]?.then;
      const cue = c.flavour && has(`${c.cue}:${c.flavour}`) ? `${c.cue}:${c.flavour}` : !has(c.cue) && then && has(then) ? then : c.cue;
      await api.keepTag(key, wrongLine(old, cue));
      S.dmAt = Date.now(); save();
      note(`wrong: "${now.title}" off "${cue}"`);
      let r;
      if (st.currentIndex >= st.playlist.length - 1) r = await refill(c);
      else { await app.playNext(MUSIC); r = `${c.label}: now "${st.playlist[st.currentIndex]?.title ?? "?"}"`; }
      return `"${now.title}" is off the "${cue}" music for good (kept; {action: "score", tag: "${now.id}", cues: ["${cue}"]} puts it back); ${r}`;
    }
    const id = linkId(a.tag);
    if (!id) return "tag needs a YouTube video id or link";
    const key = keyFor(d.score, id, d.live), old = d.score.tags?.[key] ?? {};
    const title = (Array.isArray(d.live) ? d.live.find((x) => x?.id === id)?.title : null) ?? a.title ?? null;
    const r = tagLine(a, old, { title, cues: Object.keys(cues), by: lc(a.by) === "dustin" ? "dustin" : "dm", on: new Date().toISOString().slice(0, 10) });
    if (r.error) return r.error;
    await api.keepTag(key, r.line);
    await data();
    const l = r.line;
    const plays = l.cues.length ? `plays by itself for ${l.cues.join(", ")}` : l.asked?.length ? `plays only when asked (${l.asked.join(", ")}): it has ${l.voice === "harsh" ? "harsh vocals" : "words"}` : "plays only when asked (no cues)";
    return `tagged "${l.title ?? id}" (${l.voice}, ${l.weight}): it ${plays}. Kept in the DM Helper config; {action: "score", kept: true} prints what play has kept.`;
  }

  // The session opening (opening.js): {opening: "<id>", start: true, tracks?} under the title card, {opening: "<id>",
  // end: true} when the bridge says it is over. At a story cue's level: music Dustin asked for, a character theme or
  // the score switched off and it doesn't start; a fight replaces it; an arrival never does. Empty tracks: silence.
  // tracks: the PC test's own (POST /opening), played instead of the music library's.
  async function openingHand(a, d) {
    const id = String(a.opening);
    if (a.end) {
      if (S.opening !== id) return "the opening's theme isn't playing";
      S.opening = null; save();
      if (S.cur?.opening !== id) return "the opening is over";
      return end(" (the opening is over)");
    }
    const tracks = Array.isArray(a.tracks) && a.tracks.length ? openingTracks({ tracks: a.tracks, title: "the PC test's track" }, d.live)
      : openingTracks(d.lib.opening, d.live);
    if (!tracks.length) { note(`opening ${id}: no theme, silence`); return "the opening has no theme: silence"; }
    if (S.opening === id) return "the opening's theme has already started";
    S.opening = id; save();
    note(`opening ${id}${a.tracks ? " (the PC test's track)" : ""}`);
    const r = await want({ cue: "opening", level: "story", label: "the opening's theme", opening: id, tracks, noWait: true });
    if (S.cur?.opening !== id && !pending?.valid?.()) { S.opening = null; save(); }   // it didn't start, nor waits for a click
    return r;
  }

  // The table hand: {cue | foe | end, by: "hand"} from the DM's words (table_hand.py). Code's rules, not its prompt's.
  async function helperHand(a, d) {
    const cues = d.score.cues ?? {};
    const b = blockers();
    if (b.hold) return "held: the score is switched off, so the helper names no music";
    if (b.asked) return "held: music Dustin asked for is playing, so the helper names no music";
    const since = Date.now() - (S.dmAt || 0);
    if (since < DM_WINDOW_MS) return `the DM named music ${Math.max(0, Math.round(since / 60e3))} min ago: the helper leaves the music alone`;
    if (a.end) {
      if (!S.cur || S.cur.by !== "hand" || !onLayer()) return "the helper's music isn't playing: nothing ended";
      S.next = null; save();
      return end(" (the helper: the moment is over)");
    }
    let cue, label;
    if (a.foe) {
      cue = cueOfFoe(String(a.foe), d.score);
      if (!cue || cues[cue]?.kind !== "foe") return `the helper's foe "${a.foe}" has no music of its own`;
      label = `"${cue}" music for ${a.foe} (the helper)`;
    } else {
      cue = lc(a.cue);
      if (!["story", "foe"].includes(cues[cue]?.kind)) return `the helper's cue "${a.cue}" isn't a story or foe cue`;
      label = `story music "${cue}" (the helper)`;
    }
    if (S.cur?.level === "fight" && onLayer()) return "a fight is on: its music carries on";
    return want({ cue, level: "story", label, by: "hand", noWait: true });
  }

  // Dustin asked for a kind of music: cues and asked words, the voice rule off. It holds the score.
  async function wanted(a, d) {
    const w = lc(a.want);
    const cue = d.score.cues?.[w] ? w : cueOfFoe(w, d.score);
    const list = pool(cue ?? w, { asked: true, fight: true, words: [w] }, d.score, d.themes, d.live);
    if (!list.length) return `nothing in the music library fits "${a.want}"`;
    const app = api.tube();
    if (!app) return "Foundry Tube is switched off, so no music can play";
    if (game.audio?.locked) return "sound is locked in the Gamemaster window: someone clicks in it once, then ask again";
    await api.ready(app);
    const ended = api.M.theme;
    S.cur = null; S.next = null; pending = null;
    api.M.theme = null; api.M.before = null;
    const q = draw(S.bags, `want:${w}`, list.map((x) => x.id), list.length);
    const byId = new Map(list.map((x) => [x.id, x]));
    api.M.playing = `${w} (asked)`; api.M.ids = new Set(q);
    S.hold = "asked"; S.released = null; save();
    fade(1, 0);
    await api.startQueue(app, q.map((id) => api.item(id, byId.get(id)?.title)), { volume: a.volume ?? d.score.cues?.[cue]?.volume ?? 30 });
    const now = await api.started(app, new Set(q));
    duck(!!now);
    if (!now) return `FAILED: the "${a.want}" music didn't start within 10 seconds`;
    return `layer 1: "${a.want}" music, ${q.length} tracks shuffled; now "${now.title}". The score is held until it is stopped or {action: "score", hold: false}${ended ? `; theme "${ended}" ended` : ""}`;
  }

  // the untagged and unconfirmed counts (#38): the status line names the untagged; Check Malus shows both, yellow
  const tagCounts = () => counts;
  function tagNote() {
    const n = counts?.untagged ?? 0;
    return n ? ` ${n} track${n === 1 ? "" : "s"} in "${counts.playlist ?? "the playlist"}" ha${n === 1 ? "s" : "ve"} no tags ({action: "score", untagged: true} lists them).` : "";
  }
  function statusNote() {
    const t = statusCore();
    return t ? `${t}${tagNote()}` : tagNote().trim();
  }
  function statusCore() {
    const fail = S.failure && Date.now() - S.failure.t < 3 * 3600e3 ? ` Last score failure ${new Date(S.failure.t).toLocaleTimeString()}: ${S.failure.why}.` : "";
    if (S.hold === "dustin") return `Score: off (Dustin's word); {action: "score", hold: false} turns it back on.${fail}`;
    if (S.hold === "asked" || askedPlaying()) return `Score: held while music Dustin asked for plays; it starts again when that is stopped, or with {action: "score", hold: false}.${fail}`;
    if (pending) return `Score: ${pending.what} waits for a click in the Gamemaster window (sound is locked)${S.fallback ? `; "Tension: Combat" plays meanwhile` : ""}.${fail}`;
    if (S.cur) {
      const left = S.cur.until ? `, ${Math.max(0, Math.round((S.cur.until - Date.now()) / 60e3))} min left` : "";
      const story = S.cur.level === "story" && !S.cur.opening ? ` End it when the moment is over ({action: "score", end: true}).` : "";
      return `Score: ${S.cur.label}${onLayer() ? "" : " (under a theme)"}${left}.${story}${fail}`;
    }
    if (S.fight?.waiting) return `Score: fight music "${S.fight.cue}" starts when ${api.M.theme ? `theme "${api.M.theme}" ends` : "layer 1 is free"}.${fail}`;
    return fail ? `Score: quiet.${fail}` : "";
  }

  // ---- what soundscape.js tells the score ----
  function onUnlock() {
    const p = pending;
    pending = null;
    if (p && Date.now() - p.at < PENDING_MS && p.valid()) api.serial(p.job);
  }
  function onStopped() {
    // {action: "stop"} on layer 1: a cue ends without bringing anything back; music he asked for stops holding
    const was = S.cur;
    note(`layer 1 stopped by hand${was ? `: ${was.label} ended` : ""}`);
    S.cur = null; S.next = null; pending = null; S.released = null;
    if (S.hold === "asked") S.hold = null;
    if (S.fight) S.fight.waiting = false;
    save();
    fade(1, 0); duck(false);
    return was ? `${was.label} ended` : "";
  }
  function onMusic() {
    // named music Dustin asked for has replaced layer 1: the score holds until it is stopped, or hold false
    note("music Dustin asked for is on layer 1: the score holds");
    S.cur = null; S.next = null; S.hold = "asked"; S.released = null; pending = null; save();
    fade(1, 0); duck(true);
  }
  const onTheme = (on) => { note(`theme ${on ? "on" : "off"}`); duck(!!on); };                      // music on layer 1 (a theme, or what it brought back): layer 2 at half

  function init() {
    load();
    const live = (game.combats ?? []).filter((c) => isFight(c));
    if (S.fight && !live.some((c) => c.id === S.fight.combatId)) S.fight = null;
    for (const c of live) if (!S.seen.includes(c.id)) S.seen.push(c.id);   // a fight from before the reload isn't started again
    save();
    note(`window loaded: ${S.cur ? S.cur.label : "nothing playing"}${S.fight ? `, fight ${S.fight.combatId} on` : ""}`);
    Hooks.on("updateCombat", (combat, changes) => {
      // a round moving, or the round counter becoming a fight (its flag coming off: "> Combat: start" on it)
      if (!api.tableGM() || !(("round" in (changes ?? {})) || ("flags" in (changes ?? {}))) || !isFight(combat)) return;
      api.serial(() => fightStarted(combat));
    });
    Hooks.on("deleteCombat", (combat) => { if (api.tableGM()) api.serial(() => fightEnded(combat)); });
    Hooks.on("userConnected", (u, on) => { if (on && api.tableGM()) api.emit({ score: { fade: { to: G.fadeTo, ms: 0 }, duck: G.duck } }); });
    for (const a of game.actors ?? []) if (a.type === "character") corr.set(a.id, Number(a.system?.status?.corruption?.value ?? 0));
    Hooks.on("updateActor", (actor, changes) => {
      if (actor.type !== "character") return;
      const was = corr.get(actor.id), now = Number(actor.system?.status?.corruption?.value ?? 0);
      corr.set(actor.id, now);
      if (!api.tableGM() || was === undefined || !(now > was) || !foundry.utils.hasProperty(changes, "system.status.corruption") || !api.isPC(actor)) return;
      api.serial(() => corrupted(actor, was, now));
    });
    quietTimer(setInterval(() => { if (api.tableGM()) api.serial(() => check().catch((e) => console.error("Malus score | check", e))); }, 2000));
    // the players' levels when this window comes back: full, and layer 2 at half if music still plays
    onStart(() => quietTimer(setTimeout(() => { if (api.tableGM()) levelsMsg({ fade: { to: 1, ms: 0 }, duck: playing() }); }, 5000)));
    // the counts once the live playlist has been read (it is read in the background after a reload)
    onStart(() => quietTimer(setTimeout(() => { if (api.tableGM()) data({ wait: true }).catch(() => {}); }, 20000)));
  }

  return {
    S, init, hand, want, start, end, check, arrive, fightStarted, fightEnded, corrupted, statusNote, tagCounts, trail: () => [...trail],
    onUnlock, onStopped, onMusic, onTheme, get pending() { return pending; },
  };
}
