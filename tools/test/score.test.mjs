// Tests for the score (music that fits the moment): malus-narrator/score.js, the music library's "score"
// block and the ambience moods for made places, night and weather (thread "Build mood-fitting music",
// 2026-11-19, brief project-files/briefs/music-fit.md). Run anywhere with Node 18+:
//   node --test tools/test/
// The choosing functions run on the real dm-kit/foundry/music-library.json. The engine runs on a mock of
// what soundscape.js hands it (Foundry Tube's layer 1 as a plain queue, the combat and actor hooks);
// nothing here reaches Foundry or YouTube. The real check is dm-kit/build-test/music-fit/ in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const LIB = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/music-library.json"), "utf8"));
const MOODS = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/soundscape-moods.json"), "utf8"));
const SC = LIB.score;
const sc = await import(MOD("score.js"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// the cue's tag lines, by what the brief's rules let through
const tagged = (cue, keep = () => true) => Object.entries(SC.tags).filter(([, t]) => (t.cues ?? []).includes(cue) && keep(t)).map(([k]) => k);
const plain = (t) => !t.check && !["words", "harsh"].includes(t.voice);
// The live "foundry" playlist as the PC reads it: the saved tracks plus Dustin's newer ones (the three the
// library named by title now have the ids the PC found, 2026-11-19 and 2026-11-20).
const SAVED = LIB.music.foundry.tracks.map((x) => ({ id: x.id, title: x.title }));
const LIVE = [...SAVED,
  { id: "f44xDz2tW_I", title: "Khazad-dum (Howard Shore)" },
  { id: "Q2OC_lDrsRw", title: "Flogging Molly - Devil's Dance Floor" },
  { id: "mg_Gz8Xg2p4", title: "Eluveitie - Inis Mona" },
  { id: "Jz8Y9lXyTNw", title: "Apocalypse Now OST(1979) - Opening - The End" },
  { id: "ysUhh-JQZRw", title: "A song for Miri" },
  { id: "eQ31R5B8-Eo", title: "Corruption, read on the PC" }];

// ---------- 1. choosing ----------
test("foe words: whole words, any case, plurals; 'orc' is not in 'Sorcerer'", () => {
  assert.ok(sc.wordIn("Black Orcs", "orc"));
  assert.ok(sc.wordIn("Rat Ogres", "rat ogre"));
  assert.ok(sc.wordIn("Goblin 3", "goblin"));
  assert.ok(!sc.wordIn("Sorcerer", "orc"));
  assert.ok(!sc.wordIn("Gorbag the Wise", "gor"));
  assert.equal(sc.cueOfFoe({ name: "Sorcerer" }, SC), null);
  assert.equal(sc.cueOfFoe({ species: "Skaven", name: "Clanrat 2" }, SC), "terror");
  assert.equal(sc.cueOfFoe({ name: "Skeleton Warrior" }, SC), "undead");
  assert.equal(sc.cueOfFoe({ name: "Grey wolves" }, SC), "beasts");
  assert.equal(sc.cueOfFoe({ name: "Bandit", folder: "Night of Blood" }, SC), "battle");
  assert.equal(sc.cueOfFoe("ratmen", SC), "terror");
});

test("a fight's cue: most foes win, a tie to the cue listed first, no match is battle", () => {
  const g = { species: "Goblin", name: "Goblin" }, b = { species: "Human", name: "Bandit" };
  assert.equal(sc.cueForFight({ foes: [g, g, g] }, SC), "terror", "three goblins");
  assert.equal(sc.cueForFight({ foes: [b, b] }, SC), "battle", "two bandits");
  assert.equal(sc.cueForFight({ foes: [g, b, b] }, SC), "battle", "one goblin, two bandits");
  assert.equal(sc.cueForFight({ foes: [g, b] }, SC), "terror", "a tie goes to the cue listed first");
  assert.equal(sc.cueForFight({ foes: [{ name: "Sorcerer" }] }, SC), "battle", "a sorcerer is no orc");
  assert.equal(sc.cueForFight({ foes: [{ name: "Jabberwock" }] }, SC), "battle", "an unknown creature");
  assert.equal(sc.cueForFight({ foes: [] }, SC), "battle");
});

test("dwarf: a dwarf place or a dwarf on either side gives dwarf; Kislev stands in for battle only", () => {
  const g = { species: "Goblin", name: "Goblin" }, h = { species: "Human", name: "Thug" };
  assert.equal(sc.cueForFight({ foes: [g, g], make: { kind: "mine", by: "dwarf" } }, SC), "dwarf", "goblins in a dwarf mine");
  assert.equal(sc.cueForFight({ foes: [g], make: { kind: "camp", now: "dwarf" } }, SC), "dwarf", "a place dwarfs hold now");
  assert.equal(sc.cueForFight({ foes: [h, h], allies: [] }, SC), "battle", "Gundrik alone among humans (PCs never count)");
  assert.equal(sc.cueForFight({ foes: [h, h], allies: [{ species: "Dwarf", name: "Brokk" }] }, SC), "dwarf", "a dwarf NPC ally");
  assert.equal(sc.cueForFight({ foes: [{ species: "Dwarf", name: "Slayer" }, h, h] }, SC), "dwarf", "a dwarf among the foes");
  assert.equal(sc.cueForFight({ foes: [h, h], make: { land: "kislev" } }, SC), "kislev", "bandits in Kislev");
  assert.equal(sc.cueForFight({ foes: [g, g], make: { land: "kislev" } }, SC), "terror", "goblins in Kislev stay terror");
  assert.equal(sc.cueForFight({ foes: [h], make: { land: "reikland", by: "human" } }, SC), "battle");
});

test("a place's arrival cue: the scene's own flag first ({cue: null} is none), then now, by, land, mood", () => {
  assert.equal(sc.cueForPlace({ score: { cue: null }, make: { by: "skaven" } }, SC), null);
  assert.equal(sc.cueForPlace({ score: { cue: "Court" }, mood: "tavern" }, SC), "court");
  assert.equal(sc.cueForPlace({ make: { kind: "mine", by: "dwarf", now: "skaven" } }, SC), "terror", "a dwarf mine held by skaven");
  assert.equal(sc.cueForPlace({ make: { kind: "tunnel", by: "skaven" } }, SC), "terror");
  assert.equal(sc.cueForPlace({ make: { kind: "crypt", by: "vampire" } }, SC), "undead");
  assert.equal(sc.cueForPlace({ make: { kind: "village", land: "kislev" }, mood: "village" }, SC), "kislev", "land before mood");
  assert.equal(sc.cueForPlace({ make: { kind: "mine", by: "dwarf" } }, SC), null, "a dwarf hold at peace: no arrival music");
  assert.equal(sc.cueForPlace({ mood: "Tavern" }, SC), "peace");
  assert.equal(sc.cueForPlace({ mood: "cellar or dungeon" }, SC), null);
  assert.equal(sc.cueForPlace({}, SC), null);
});

test("pool: the real tags, by the brief's rules (check, voice, heavy, theme tracks, flavours)", () => {
  const themes = sc.themeIds(LIB.themes, LIVE);
  const ids = (cue, o = {}, live = LIVE) => sc.pool(cue, o, SC, sc.themeIds(LIB.themes, live), live).map((x) => x.id).sort();
  assert.deepEqual(ids("battle", { fight: true }), tagged("battle", plain).sort(), "a fight: heavy ones too, never a check");
  assert.equal(ids("battle", { fight: true }).length, 12);
  assert.deepEqual(ids("battle"), ids("battle", { fight: true }), "battle is heavy always");
  assert.deepEqual(ids("court"), tagged("court", (t) => plain(t) && t.weight !== "heavy").sort(), "court outside a fight: no heavy track");
  assert.deepEqual(ids("terror"), tagged("terror", (t) => plain(t) && t.weight !== "heavy").sort());
  assert.deepEqual(ids("terror", { fight: true }), tagged("terror", plain).sort());
  assert.deepEqual(ids("triumph"), tagged("triumph", plain).sort(), "triumph is heavy always");
  assert.deepEqual(ids("dread"), tagged("dread", plain).sort());
  assert.ok(themes.has("f44xDz2tW_I") && themes.has("Q2OC_lDrsRw") && themes.has("ysUhh-JQZRw"), "theme tracks found by title");
  assert.deepEqual(ids("dwarf", { fight: true }), ["f44xDz2tW_I"], "Khazad-dum is a theme track Dustin picked for the cue");
  assert.deepEqual(ids("dwarf", { fight: true }, SAVED), ["f44xDz2tW_I"], "its id is pinned, so it plays before the live list is read");
  assert.deepEqual(ids("corruption"), ["eQ31R5B8-Eo"]);
  assert.deepEqual(ids("corruption", { flavour: "slaanesh" }), ["zSDFaw078Hc"]);
  assert.deepEqual(ids("corruption", { flavour: "khorne" }), ["eQ31R5B8-Eo"], "a flavour with no track falls back to the cue");
  assert.ok(!ids("sorrow").includes("Jz8Y9lXyTNw"), "a track with words never plays by itself");
  assert.ok(ids("sorrow", { asked: true, words: ["sorrow"] }).includes("Jz8Y9lXyTNw"), "but does when Dustin asks for sorrow");
  assert.ok(ids("sorrow", { asked: true, words: ["sorrow"] }).includes("WNLb1NACeVs"), "asked music skips the check rule too");
  assert.equal(sc.pool("corruption", {}, SC, themes, LIVE)[0].title, "Corruption, read on the PC", "a title read on the PC comes from the live list");
  for (const id of Object.values(LIB.themes).flatMap((t) => t.tracks).map((x) => x.id).filter(Boolean)) {
    const tag = SC.tags[id] ?? Object.values(SC.tags).find((t) => t.id === id);   // keyed by its id, or a find line with it pinned
    for (const cue of Object.keys(SC.cues)) assert.ok(!ids(cue, { fight: true }).includes(id) || tag?.picked, `theme track ${id} is not in ${cue}`);
  }
});

test("pool: each rule on its own", () => {
  const score = { cues: { a: { heavy: "fight" }, b: { heavy: "always" } }, tags: {
    "AAAAAAAAAA1": { cues: ["a"] },
    "AAAAAAAAAA2": { cues: ["a"], check: true },
    "AAAAAAAAAA3": { cues: ["a"], voice: "words" },
    "AAAAAAAAAA4": { cues: ["a"], voice: "harsh", picked: true },
    "AAAAAAAAAA5": { cues: ["a", "b"], weight: "heavy" },
    "AAAAAAAAAA6": { cues: ["a"], wrong: ["a"] },
    "AAAAAAAAAA7": { cues: ["a"] },
    "AAAAAAAAAA8": { cues: ["a"], picked: true },
    "find:x": { find: "song x", cues: ["a"] },
  } };
  const theme = new Set(["AAAAAAAAAA7", "AAAAAAAAAA8"]);
  const got = (cue, o, live = [{ id: "XXXXXXXXXXX", title: "Song X (live)" }]) => sc.pool(cue, o, score, theme, live).map((x) => x.id);
  assert.deepEqual(got("a", {}), ["AAAAAAAAAA1", "AAAAAAAAAA4", "AAAAAAAAAA8", "XXXXXXXXXXX"]);
  assert.deepEqual(got("a", { fight: true }), ["AAAAAAAAAA1", "AAAAAAAAAA4", "AAAAAAAAAA5", "AAAAAAAAAA8", "XXXXXXXXXXX"]);
  assert.deepEqual(got("b", {}), ["AAAAAAAAAA5"], "heavy always");
  assert.deepEqual(got("a", {}, null), ["AAAAAAAAAA1", "AAAAAAAAAA4", "AAAAAAAAAA8"], "a find with no live list is left out");
});

test("find: the same title, else the one that starts with it, else the one with the words; two fits is none", () => {
  assert.equal(sc.findIn(LIVE, "the end")?.id, "Jz8Y9lXyTNw");
  assert.equal(sc.findIn(SAVED, "the end"), null, "'the end' is in two End Times titles: not sure which");
  assert.equal(sc.findIn(LIVE, "khazad")?.id, "f44xDz2tW_I");
  assert.equal(sc.findIn([{ id: "a", title: "The Endless Road" }], "the end"), null, "a title that only starts with the letters");
  const doors = [...SAVED, { id: "DOORSEND001", title: "The Doors - The End (Official Audio)" }];
  assert.equal(sc.findIn(doors, "the end")?.id, "DOORSEND001", "the words close a name: beats the End Times titles, where a word follows");
  assert.equal(sc.findIn([{ id: "a", title: "Apocalypse Now: The End" }, { id: "b", title: "The Doors | The End." }], "the end"), null, "two that close a name: not sure which");
  assert.equal(sc.findIn([{ id: "a", title: "Lords of the End Times" }], "the end")?.id, "a", "one title with the words: that one");
  assert.equal(sc.findIn([{ id: "a", title: "x" }, { id: "a", title: "x" }], "x")?.id, "a", "the same track twice is one");
  assert.equal(sc.tagId("find:khazad-dum", SC.tags["find:khazad-dum"], LIVE), "f44xDz2tW_I");
  assert.equal(sc.tagId("eQ31R5B8-Eo", SC.tags["eQ31R5B8-Eo"], null), "eQ31R5B8-Eo");
});

test("no repeat until the bag is spent, and a new bag never starts with the last track", () => {
  const bags = {}, ids = ["a", "b", "c", "d", "e"];
  const first = [...sc.draw(bags, "k", ids, 2), ...sc.draw(bags, "k", ids, 3)];
  assert.deepEqual([...first].sort(), ids, "five draws, five different tracks");
  const seq = [0.999, 0];                                    // bag 1 in order (x, y); bag 2 would start with y
  const rnd = () => seq.shift() ?? 0.5;
  const b2 = {};
  assert.deepEqual(sc.draw(b2, "k", ["x", "y"], 2, rnd), ["x", "y"]);
  assert.equal(sc.draw(b2, "k", ["x", "y"], 1, rnd)[0], "x", "the next bag starts with the other one");
  assert.deepEqual(sc.draw({}, "k", [], 3), []);
});

test("what wins on layer 1", () => {
  const f = { level: "fight", cue: "battle" }, s = { level: "story", cue: "dread" }, a = { level: "arrival", cue: "peace" };
  assert.equal(sc.decide(f, { hold: true }), "held");
  assert.equal(sc.decide(a, { asked: true }), "held");
  assert.equal(sc.decide(a, { theme: true }), "skip", "an arrival under a theme is dropped");
  assert.equal(sc.decide(f, { theme: true }), "after", "a fight waits for the theme");
  assert.equal(sc.decide(s, { theme: true }), "after");
  assert.equal(sc.decide(f, { cur: s }), "play", "a fight replaces a story cue");
  assert.equal(sc.decide(s, { cur: f }), "after", "a story cue named in a fight waits for it");
  assert.equal(sc.decide(a, { cur: s }), "skip");
  assert.equal(sc.decide({ level: "fight", cue: "dread" }, { cur: s }), "keep", "the same cue carries on into the fight");
  assert.equal(sc.decide({ level: "story", cue: "dread", flavour: "x" }, { cur: s }), "play", "another flavour is another choice");
  assert.equal(sc.decide(s, { cur: a }), "play");
  assert.equal(sc.decide(a, {}), "play");
  const o = { level: "story", cue: "opening", opening: "op-1" };     // the session opening's theme (issue #27)
  assert.equal(sc.decide(f, { cur: o }), "play", "a fight replaces the opening's theme");
  assert.equal(sc.decide(s, { cur: o }), "after", "a story cue waits for it");
  assert.equal(sc.decide(a, { cur: o }), "skip", "an arrival never replaces it");
  assert.equal(sc.decide({ ...o }, { cur: a }), "play", "it replaces an arrival");
  assert.equal(sc.decide(o, { asked: true }), "held");
  assert.equal(sc.decide(o, { theme: true }), "after", "under a theme it would wait; the opening never waits, so it is dropped");
});

test("opening tracks: an id, a link, {id, title} or {find}; empty or missing is none", () => {
  const live = [{ id: "AAAAAAAAAAA", title: "Over the hills" }];
  assert.deepEqual(sc.openingTracks({ tracks: ["BBBBBBBBBBB", "https://www.youtube.com/watch?v=CCCCCCCCCCC&t=3", "https://youtu.be/BBBBBBBBBBB",
    { id: "DDDDDDDDDDD", title: "Mine" }, { find: "over the hills" }, { find: "nowhere" }, "not a link"], title: "Dustin's opening" }, live), [
    { id: "BBBBBBBBBBB", title: "Dustin's opening" }, { id: "CCCCCCCCCCC", title: "Dustin's opening" },
    { id: "DDDDDDDDDDD", title: "Mine" }, { id: "AAAAAAAAAAA", title: "Over the hills" }]);
  assert.deepEqual(sc.openingTracks({ tracks: [] }, live), []);
  assert.deepEqual(sc.openingTracks(undefined, live), []);
  assert.equal(sc.openingTracks(LIB.opening, live).length, 1, "the library names one piece, the same every session");
});

// ---------- 2. levels ----------
function levelApp() {
  const players = [0, 1].map(() => ({ volume: null, setVolume(v) { this.volume = v; } }));
  const app = {
    players, tabVolumes: [40, 30],
    _getEffectiveVolume(tab, master = 100) { return Math.round((this.tabVolumes[tab] * master) / 100); },   // Foundry Tube 1.5.0
    _applyVolume(tab) { players[tab].setVolume(this._getEffectiveVolume(tab)); },
  };
  globalThis.window = { tubeApp: app };
  return app;
}

test("gain: fades and the duck ride on Foundry Tube's own volume, layer by layer", async () => {
  sc.resetLevels();
  const app = levelApp();
  assert.equal(sc.hookTube(app), true);
  assert.equal(sc.hookTube(app), false, "hooked once");
  assert.equal(app._getEffectiveVolume(0, 50), 20, "gain 1 changes nothing");
  sc.onLevels({ fade: { to: 0.5, ms: 0 } });
  assert.equal(app.players[0].volume, 20);
  assert.equal(app.players[1].volume, null, "layer 2 untouched by a fade");
  sc.onLevels({ fade: { to: 1, ms: 300 } });
  await sleep(450);
  assert.equal(app.players[0].volume, 40, "faded back in");
  sc.onLevels({ duck: true });
  assert.equal(globalThis.MalusScore.duck, true, "ambience.js sees the duck");
  await sleep(1650);
  assert.equal(app.players[1].volume, 15, "layer 2 at half while music plays");
  assert.equal(app.players[0].volume, 40, "layer 1 untouched by the duck");
  sc.onLevels({ duck: false });
  await sleep(1650);
  assert.equal(app.players[1].volume, 30);
  assert.equal(app.tabVolumes[0], 40, "the GM's mix is never changed");
});

test("the narrator dip: layer 1 at half while a narrator clip or a turn call plays, back after", async () => {
  sc.resetLevels();
  const app = levelApp();
  sc.hookTube(app);
  assert.ok(sc.isVoice("malus-narrator/clips/2026-11-19-001.mp3"));
  assert.ok(sc.isVoice("malus-combat/turn-gundrik.mp3"));
  assert.ok(!sc.isVoice("modules/malus-narrator/sounds/page.ogg"), "the module's own sounds are not the voice");
  assert.ok(!sc.isVoice("assets/malus-ambient/rain.ogg"));
  globalThis.game = { audio: { playing: new Map([["s1", { src: "malus-narrator/clips/x.mp3", playing: true }]]) } };
  sc.watchVoiceNow();
  await sleep(450);
  assert.equal(app.players[0].volume, 20);
  assert.equal(sc.levels().speaking, true);
  game.audio.playing = new Map();
  sc.watchVoiceNow();
  await sleep(300);
  sc.watchVoiceNow();
  assert.equal(sc.levels().speaking, true, "a short gap between clips keeps the dip");
  await sleep(300);
  sc.watchVoiceNow();
  await sleep(950);
  assert.equal(app.players[0].volume, 40, "back up after half a second of quiet");
  sc.resetLevels();
});

// ---------- 3. the engine ----------
const cb = (name, { species = "", folder = "", disposition = -1, pc = false } = {}) => ({
  name, token: { name, disposition },
  actor: { name, pc, type: pc ? "character" : "npc", folder: { name: folder }, system: { details: { species: { value: species } } } },
});
const goblins = (n) => Array.from({ length: n }, (_, i) => cb(`Goblin ${i + 1}`, { species: "Goblin" }));
const bandits = (n) => Array.from({ length: n }, (_, i) => cb(`Bandit ${i + 1}`, { species: "Human" }));
const GUNDRIK = () => cb("Gundrik Gimlisnev", { species: "Dwarf", disposition: 1, pc: true });

function engine({ live = LIVE, locked = false, refuse = [], lib = LIB } = {}) {
  sc.resetLevels();
  delete globalThis.window;
  const store = new Map();
  globalThis.sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const refused = new Set(refuse);
  const L1 = { playlist: [], currentIndex: -1, isLooping: false };
  const P1 = { state: -1, time: 0, getPlayerState() { return this.state; }, getCurrentTime() { return this.time; } };
  const app = {
    tabsState: [L1, { playlist: [], currentIndex: -1 }], players: [P1, { getPlayerState: () => -1 }], tabVolumes: [100, 100],
    async playNext() { if (L1.currentIndex + 1 < L1.playlist.length) { L1.currentIndex++; P1.state = 1; } },
  };
  const tension = { id: "pl-tension", name: "Tension: Combat", playing: false, async playAll() { this.playing = true; }, async stopAll() { this.playing = false; } };
  const playlists = [tension];
  playlists.get = (id) => playlists.find((p) => p.id === id);
  const combats = [];
  combats.get = (id) => combats.find((c) => c.id === id);
  const hooks = {}, emitted = [], log = [], queues = [];
  const kept = { tags: {} };                                 // the DM Helper config's "score" (#38)
  const M = { theme: null, before: null, playing: null, ids: null, pending: null };
  let unlockAsked = 0;
  globalThis.game = { audio: { locked }, scenes: { active: null }, playlists, combats, actors: [] };
  globalThis.Hooks = { on: (n, fn) => (hooks[n] ??= []).push(fn) };
  globalThis.foundry = { utils: { hasProperty: (o, p) => p.split(".").reduce((x, k) => (x && typeof x === "object" && k in x ? x[k] : undefined), o) !== undefined } };
  const layerNow = (a, tab) => { const s = a.tabsState[tab]; const v = s?.playlist?.[s.currentIndex]; return v ? { id: v.id, title: v.title, playing: a.players[tab].getPlayerState() === 1 } : null; };
  async function startQueue(a, list, { volume, loop = false, index = 0, time = 0, play = true } = {}) {
    L1.playlist = list; L1.currentIndex = index; L1.isLooping = loop;
    if (volume !== undefined) a.tabVolumes[0] = volume;
    P1.state = play ? (refused.has(list[index]?.id) ? -1 : 1) : 5; P1.time = time;
    queues.push(list.map((x) => x.id));
  }
  let chain = Promise.resolve();
  const api = {
    tube: () => app, ready: async () => {}, layerNow, startQueue,
    clearLayer: async () => { L1.playlist = []; L1.currentIndex = -1; P1.state = -1; },
    started: async (a, ids) => { const now = layerNow(a, 0); return now?.playing && ids.has(now.id) ? now : null; },
    library: async () => { const l = structuredClone(lib); l.score = sc.overlay(l.score ?? {}, kept); return l; }, live: async () => live,
    keepTag: async (k, line) => { kept.tags[k] = structuredClone(line); }, kept: () => kept,
    snapshot(a) {                                            // as soundscape.js has it
      const st = a.tabsState[0];
      if (!st.playlist.length || st.currentIndex < 0) return null;
      const ours = !!M.playing && st.playlist.every((x) => M.ids?.has(x.id));
      return { playlist: [...st.playlist], index: st.currentIndex, time: P1.time, playing: P1.state === 1, loop: !!st.isLooping, volume: a.tabVolumes[0], music: ours ? M.playing : null, ids: ours ? [...M.ids] : null };
    },
    async restore(a, b) { M.playing = b?.music ?? null; M.ids = b?.ids ? new Set(b.ids) : null; await startQueue(a, b.playlist, { volume: b.volume, loop: b.loop, index: b.index, time: b.time, play: b.playing }); },
    item: (id, title) => ({ id, title: title || "Video" }), M, MUSIC: 0,
    serial: (fn) => (chain = chain.then(async () => { const r = await fn(); log.push(r); return r; })),
    wait: async () => {}, emit: (m) => emitted.push(m), tableGM: () => true, isPC: (a) => !!a.pc,
    mood: (scene) => scene?.mood ?? null, waitForUnlock: () => { unlockAsked++; },
  };
  const score = sc.createScore(api);
  // the engine's own timers (the 2 s check) are not run here: each test calls check() when it means to
  const [si, st] = [globalThis.setInterval, globalThis.setTimeout];
  globalThis.setInterval = () => ({ unref() {} }); globalThis.setTimeout = () => ({ unref() {} });
  try { score.init(); } finally { globalThis.setInterval = si; globalThis.setTimeout = st; }
  const fire = (name, ...args) => { for (const fn of hooks[name] ?? []) fn(...args); return chain; };
  const scene = (id, name, { mood = null, make = null, flags = {} } = {}) => ({
    id, name, mood, flags: { ...flags, ...(make ? { sceneMaker: { make } } : {}) },
    getFlag(scope, k) { return this.flags[k]; }, async setFlag(scope, k, v) { this.flags[k] = v; },
  });
  let nc = 0;
  const fight = async (combatants, sc_ = null) => {
    const c = { id: `c${++nc}`, started: true, combatants, scene: sc_ };
    combats.push(c);
    await fire("updateCombat", c, { round: 1 });
    return { c, r: log.at(-1) };
  };
  const over = async (c) => { combats.splice(combats.indexOf(c), 1); await fire("deleteCombat", c); return log.at(-1); };
  const ids = () => L1.playlist.map((x) => x.id);
  return {
    score, S: score.S, api, app, L1, P1, M, tension, hooks, emitted, log, queues, fire, scene, fight, over, ids, kept,
    get unlockAsked() { return unlockAsked; },
    duck: () => emitted.filter((m) => m.score && "duck" in m.score).at(-1)?.score.duck ?? false,
    async themeOn(key) {                                     // what soundscape.js's theme() does on layer 1
      const t = LIB.themes[key].tracks.filter((x) => x.id);
      if (!M.theme) M.before = api.snapshot(app);
      M.theme = key; score.onTheme(true);
      await startQueue(app, t.map((x) => ({ id: x.id, title: x.title })), { volume: 40 });
    },
    async themeOff() {
      const b = M.before; M.theme = null; M.before = null;
      if (b) await api.restore(app, b); else await api.clearLayer(app);
      score.onTheme(!!b?.playing);
    },
    async asked() {                                          // music "foundry", as Dustin asks for it
      const q = SAVED.slice(0, 5);
      M.playing = "foundry"; M.ids = new Set(q.map((x) => x.id));
      await startQueue(app, q, { volume: 30 });
      score.onMusic();
    },
  };
}

test("a fight with goblins plays terror, fades in, ducks the ambience; its end fades out to quiet", async () => {
  const t = engine();
  const { c, r } = await t.fight([GUNDRIK(), ...goblins(3)]);
  assert.match(r, /^layer 1: fight music "terror" \(3 Goblin\) \("/);
  assert.deepEqual([...t.ids()].sort(), tagged("terror", plain).sort(), "every terror track, heavy ones too, shuffled");
  assert.equal(t.app.tabVolumes[0], 30);
  assert.equal(t.duck(), true);
  assert.ok(t.emitted.some((m) => m.score?.fade?.to === 1 && m.score.fade.ms === 2000), "a 2 s fade in for everyone");
  assert.match(t.score.statusNote(), /^Score: fight music "terror" \(3 Goblin\)\.$/);
  const q = t.ids();
  await t.fire("updateCombat", c, { round: 2 });
  assert.equal(t.log.at(-1), null, "the next round starts nothing new");
  assert.deepEqual(t.ids(), q);
  assert.equal(await t.over(c), `fight music "terror" (3 Goblin) ended (the fight is over); layer 1 is quiet`);
  assert.equal(t.L1.playlist.length, 0);
  assert.equal(t.duck(), false);
  assert.ok(t.emitted.some((m) => m.score?.fade?.to === 0 && m.score.fade.ms === 3000), "a 3 s fade out");
});

test("bandits play battle; a dwarf NPC ally or a dwarf hold plays Khazad-dum, then hands on to battle", async () => {
  let t = engine();
  let { r } = await t.fight([GUNDRIK(), ...bandits(2)]);
  assert.match(r, /^layer 1: fight music "battle" \(2 Bandit\)/);
  assert.equal(t.ids().length, 12);
  assert.ok(t.ids().every((id) => !SC.tags[id]?.check), "no check track");

  t = engine();
  ({ r } = await t.fight([GUNDRIK(), ...bandits(2), cb("Brokk", { species: "Dwarf", disposition: 1 })]));
  assert.match(r, /fight music "dwarf"/);
  assert.equal(t.ids()[0], "f44xDz2tW_I", "Khazad-dum first");
  assert.deepEqual(t.ids().slice(1).sort(), tagged("battle", plain).sort(), "then the battle tracks");

  t = engine();
  const hold = t.scene("s1", "Karak Grimaz", { make: { kind: "mine", by: "dwarf" } });
  ({ r } = await t.fight([GUNDRIK(), ...goblins(4)], hold));
  assert.match(r, /fight music "dwarf" \(4 Goblin\)/, "goblins in a dwarf hold");

  t = engine({ live: SAVED });                               // the live list not read yet: Khazad-dum's id is pinned
  ({ r } = await t.fight([GUNDRIK(), ...goblins(2)], hold));
  assert.match(r, /fight music "dwarf"/);
  assert.equal(t.ids()[0], "f44xDz2tW_I", "Khazad-dum first all the same");
  assert.deepEqual(t.ids().slice(1).sort(), tagged("battle", plain).sort(), "then the battle tracks");

  t = engine();
  ({ r } = await t.fight([GUNDRIK(), ...bandits(3)], t.scene("s2", "Steppe", { make: { kind: "plains", land: "kislev" } })));
  assert.match(r, /fight music "kislev"/);
  assert.deepEqual([...t.ids()].sort(), tagged("kislev", plain).sort());
});

test("a story cue: the DM names it, a fight replaces it, a cue named in the fight waits, triumph plays once after", async () => {
  const t = engine();
  assert.match(await t.score.hand({ cue: "dread" }), /^layer 1: story music "dread" \("/);
  assert.deepEqual([...t.ids()].sort(), tagged("dread", plain).sort());
  assert.match(t.score.statusNote(), /story music "dread", 10 min left\. End it when the moment is over/);
  const { c, r } = await t.fight([GUNDRIK(), ...bandits(2)]);
  assert.match(r, /^layer 1: fight music "battle"/);
  assert.match(await t.score.hand({ cue: "triumph" }), /^story music "triumph" waits: fight music "battle" \(2 Bandit\) is playing, and it starts when that ends$/);
  const e = await t.over(c);
  assert.match(e, /^fight music "battle" \(2 Bandit\) ended \(the fight is over\); layer 1: story music "triumph" \("/);
  assert.equal(t.ids().length, 1, "triumph is one track");
  assert.ok(tagged("triumph").includes(t.ids()[0]));
  t.P1.state = 0;                                            // the track ends
  assert.match(await t.score.check(), /^story music "triumph" ended \(its track is over\); layer 1 is quiet$/);
  assert.equal(t.L1.playlist.length, 0, "and not the dread from before the fight");
  assert.equal(t.duck(), false);
});

test("a foe the DM names plays its music from the story into the fight; fight-only cues refuse a name", async () => {
  const t = engine();
  assert.match(await t.score.hand({ foe: "goblins" }), /^layer 1: "terror" music for goblins/);
  assert.deepEqual([...t.ids()].sort(), tagged("terror", (x) => plain(x) && x.weight !== "heavy").sort(), "no heavy track before the fight");
  const before = t.ids();
  const { c, r } = await t.fight([GUNDRIK(), ...goblins(2)]);
  assert.match(r, /the "terror" music already playing carries on/);
  assert.deepEqual(t.ids(), before, "nothing restarts");
  assert.match(t.score.statusNote(), /^Score: fight music "terror" \(2 Goblin\)\.$/);
  assert.match(await t.over(c), /ended \(the fight is over\); layer 1 is quiet/);
  assert.equal(await t.score.hand({ foe: "bandits" }), `"bandits" has fight music ("battle"): it starts by itself when the fight does`);
  assert.equal(await t.score.hand({ foe: "pixies" }), `the music library has no music for "pixies"`);
  assert.equal(await t.score.hand({ cue: "battle" }), `"battle" is fight music: it starts by itself when initiative is rolled`);
  assert.match(await t.score.hand({ cue: "polka" }), /^no cue "polka" \(cues: terror, rite, undead, beasts, dwarf, battle, kislev, court, peace, corruption, dread, sorrow, triumph\)$/);
  const list = await t.score.hand({});
  assert.match(list, /^Score: quiet\.|^Score: nothing playing\./);
  for (const k of Object.keys(SC.cues)) assert.match(list, new RegExp(`\\n${k}: `));
});

test("a theme wins: an arrival under it is dropped, a fight waits for it and starts when it ends", async () => {
  const t = engine();
  await t.themeOn("gundrik's deal");
  assert.equal(t.duck(), true, "a theme ducks the ambience too");
  const inn = t.scene("s1", "The Red Moon", { mood: "tavern" });
  assert.equal(await t.score.arrive(inn), `arrival music "peace" for "The Red Moon" skipped: theme "gundrik's deal" is playing`);
  const { c, r } = await t.fight([GUNDRIK(), ...bandits(2)]);
  assert.equal(r, `fight music "battle" (2 Bandit) waits: theme "gundrik's deal" is playing, and it starts when that ends`);
  assert.equal(t.ids()[0], LIB.themes["gundrik's deal"].tracks[0].id, "the theme plays on");
  assert.match(t.score.statusNote(), /fight music "battle" starts when theme "gundrik's deal" ends/);
  await t.themeOff();
  assert.match(await t.score.check(), /^layer 1: fight music "battle"/);
  assert.match(await t.over(c), /layer 1 is quiet$/);
});

test("a theme over fight music: the fight's end under the theme means the theme's end brings back what was before the fight", async () => {
  const t = engine();
  await t.asked();                                           // Dustin asked for his "foundry" music
  const held = await t.fight([GUNDRIK(), ...bandits(2)]);
  assert.match(held.r, /^held: music Dustin asked for is playing/, "his music stays even with the score on");
  assert.match(await t.over(held.c), /the fight is over/);
  assert.equal(t.M.playing, "foundry", "and the fight's end leaves it playing");
  assert.equal(t.P1.state, 1);

  const u = engine();
  const { c } = await u.fight([GUNDRIK(), ...bandits(2)]);
  await u.themeOn("gundrik's deal");                         // Dustin has Gundrik start a theme mid-fight
  assert.equal(await u.score.check(), null, "the fight cue waits under the theme");
  assert.match(await u.over(c), /^fight music "battle" \(2 Bandit\) ended \(the fight is over\)$/);
  assert.equal(u.M.before, null, "the theme now brings back what was before the fight: quiet");
  await u.themeOff();
  assert.equal(u.L1.playlist.length, 0);
});

test("asked music holds the score; stop or hold false lets it go again; hold true switches it off", async () => {
  const t = engine();
  const w = await t.score.hand({ want: "sorrow" });
  assert.match(w, /^layer 1: "sorrow" music, 8 tracks shuffled; now ".*"\. The score is held until it is stopped or \{action: "score", hold: false\}$/);   // the Sarabande is the opening's
  assert.ok(t.ids().includes("Jz8Y9lXyTNw"), "The End, when asked for");
  const inn = t.scene("s1", "Inn", { mood: "tavern" });
  assert.match(await t.score.arrive(inn), /^held: music Dustin asked for is playing, so arrival music "peace" for "Inn" doesn't start$/);
  assert.match(t.score.statusNote(), /^Score: held while music Dustin asked for plays/);
  assert.equal(t.score.onStopped(), "");
  assert.equal(t.S.hold, null, "the macro's stop lets the score go");

  const u = engine();
  assert.match(await u.score.hand({ hold: true }), /^the score is off: no music starts by itself/);
  const { r } = await u.fight([GUNDRIK(), ...goblins(2)]);
  assert.match(r, /^held: the score is switched off, so fight music "terror" \(2 Goblin\) doesn't start$/);
  assert.equal(u.L1.playlist.length, 0, "a held score starts nothing");
  assert.match(u.score.statusNote(), /^Score: off \(Dustin's word\)/);
  assert.match(await u.score.hand({ hold: false }), /^the score is back on: fitting music starts by itself again; layer 1: fight music "terror"/, "the fight still on gets its music");
});

test("fit (Table help's music fit): asked music gives way to this scene's own music, heard before or not", async () => {
  const t = engine();
  const inn = t.scene("s1", "The Red Moon", { mood: "tavern" });
  game.scenes.active = inn;
  assert.match(await t.score.arrive(inn), /arrival music "peace"/);
  await t.score.hand({ want: "sorrow" });
  assert.equal(t.S.hold, "asked");
  const r = await t.score.hand({ fit: true });
  assert.match(r, /^layer 1: arrival music "peace" for "The Red Moon"/, "the inn's own music again, though it was heard on arrival");
  assert.equal(t.S.hold, null);
  assert.ok(t.ids().every((id) => tagged("peace").includes(id)), "no asked track is left on layer 1");
  assert.match(await t.score.hand({ fit: true }), /^the score is back on: arrival music "peace" for "The Red Moon" plays$/, "already fits");
  const yard = t.scene("s2", "Yard", { mood: "village" });
  game.scenes.active = yard;
  await t.score.hand({ keep: "none" });
  assert.match(await t.score.hand({ fit: true }), /^the score is back on: "Yard" has no music of its own; arrival music "peace" for "The Red Moon" ended/);
});

test("hold false over Dustin's shuffle: the next fight plays, and its end brings the shuffle back", async () => {
  const t = engine();
  await t.asked();
  const shuffle = t.ids();
  assert.match((await t.fight([GUNDRIK(), ...bandits(2)])).r, /^held: music Dustin asked for is playing/);
  assert.match(t.score.statusNote(), /^Score: held while music Dustin asked for plays/);
  const first = t.S.fight.combatId;
  assert.match(await t.score.hand({ hold: false }), /^the score is back on: fitting music starts by itself again; layer 1: fight music "battle"/, "the fight on gets its music now");
  assert.match(t.score.statusNote(), /^Score: fight music "battle"/);
  assert.match(await t.score.fightEnded({ id: first }), /ended \(the fight is over\); layer 1 plays music "foundry"$/);
  assert.equal(t.score.statusNote(), "", "nothing held now: the shuffle was let go");
  const { c, r } = await t.fight([GUNDRIK(), ...goblins(2)]);
  assert.match(r, /^layer 1: fight music "terror"/, "the next fight plays over the shuffle");
  assert.match(await t.over(c), /ended \(the fight is over\); layer 1 plays music "foundry"$/);
  assert.deepEqual(t.ids(), shuffle, "the shuffle is back");
  assert.equal(t.M.playing, "foundry");
  t.L1.playlist = [{ id: "dQw4w9WgXcQ", title: "his own pick" }]; t.L1.currentIndex = 0; t.P1.state = 1;
  assert.match((await t.fight([GUNDRIK(), ...bandits(2)])).r, /^held: music Dustin asked for is playing/, "a new pick of his holds the score again");
});

test("locked sound: a fight plays Tension: Combat meanwhile; a fight that ended starts nothing on the later click", async () => {
  const t = engine({ locked: true });
  const { c, r } = await t.fight([GUNDRIK(), ...bandits(2)]);
  assert.equal(r, `waiting: sound is locked in the Gamemaster window until someone clicks in it; fight music "battle" (2 Bandit) starts then. "Tension: Combat" plays instead.`);
  assert.equal(t.tension.playing, true);
  assert.equal(t.unlockAsked, 1);
  assert.equal(t.L1.playlist.length, 0);
  assert.equal(t.score.statusNote(), `Score: fight music "battle" (2 Bandit) waits for a click in the Gamemaster window (sound is locked); "Tension: Combat" plays meanwhile.`);
  assert.equal(await t.over(c), "the fight is over");
  assert.equal(t.tension.playing, false, "the fallback stops with the fight");
  assert.equal(t.score.pending, null);
  game.audio.locked = false;
  t.score.onUnlock();
  await t.api.serial(() => null);
  assert.equal(t.L1.playlist.length, 0, "the click after the fight starts nothing");

  const u = engine({ locked: true });
  await u.fight([GUNDRIK(), ...goblins(3)]);
  game.audio.locked = false;
  u.score.onUnlock();
  await u.api.serial(() => null);
  assert.match(u.log.at(-2), /^layer 1: fight music "terror"/, "a click during the fight starts it");
  assert.equal(u.tension.playing, false, "and the fallback stops");
});

test("Corruption: a PC's rise plays the corruption track; a flavour the DM named in the last 5 minutes is kept; NPCs don't count", async () => {
  const t = engine();
  const pc = { id: "a1", name: "Miri Starling", type: "character", pc: true, system: { status: { corruption: { value: 0 } } } };
  const npc = { id: "a2", name: "Cultist", type: "character", pc: false, system: { status: { corruption: { value: 0 } } } };
  game.actors = [pc, npc];
  t.score.init();                                            // reads who has how much (init again: the actors are here now)
  npc.system.status.corruption.value = 2;
  await t.fire("updateActor", npc, { system: { status: { corruption: { value: 2 } } } });
  assert.equal(t.L1.playlist.length, 0, "an NPC's Corruption plays nothing");
  pc.system.status.corruption.value = 1;
  await t.fire("updateActor", pc, { system: { status: { corruption: { value: 1 } } } });
  assert.match(t.log.at(-1), /^layer 1: corruption music \(Miri Starling: Corruption 0 -> 1\) \("/);
  assert.deepEqual(t.ids(), ["eQ31R5B8-Eo"]);
  assert.match(t.score.statusNote(), /4 min left/);
  assert.match(await t.score.hand({ end: true }), /ended; layer 1 is quiet$/);
  assert.match(await t.score.hand({ cue: "corruption", flavour: "Slaanesh" }), /^layer 1: story music "corruption" \(slaanesh\)/);
  assert.deepEqual(t.ids(), ["zSDFaw078Hc"]);
  await t.score.hand({ end: true });
  pc.system.status.corruption.value = 2;
  await t.fire("updateActor", pc, { system: { status: { corruption: { value: 2 } } } });
  assert.match(t.log.at(-1), /corruption music \(slaanesh\)/);
  assert.deepEqual(t.ids(), ["zSDFaw078Hc"]);
  pc.system.status.corruption.value = 1;                     // going down plays nothing
  await t.fire("updateActor", pc, { system: { status: { corruption: { value: 1 } } } });
  assert.deepEqual(t.ids(), ["zSDFaw078Hc"]);
});

test("arrivals: one track, once per place; a made place by who holds it; a scene's own flag; the scene change ends it", async () => {
  const t = engine();
  const inn = t.scene("s1", "The Red Moon", { mood: "tavern" });
  game.scenes.active = inn;
  assert.match(await t.score.arrive(inn), /^layer 1: arrival music "peace" for "The Red Moon" \("/);
  assert.equal(t.ids().length, 1);
  assert.ok(tagged("peace", plain).includes(t.ids()[0]));
  const tunnel = t.scene("s2", "Rat run", { mood: "skaven tunnel", make: { kind: "tunnel", by: "skaven" } });
  game.scenes.active = tunnel;
  const r = await t.score.arrive(tunnel);
  assert.match(r, /^layer 1: arrival music "terror" for "Rat run"/, "the inn's track ends with the scene, the tunnel's starts");
  assert.ok(t.ids().every((id) => !SC.tags[id].weight || SC.tags[id].weight !== "heavy"), "no heavy track outside a fight");
  game.scenes.active = inn;
  assert.match(await t.score.arrive(inn), /^arrival music "terror" for "Rat run" ended \(the scene changed\); layer 1 is quiet$/, "back at the inn: no second arrival");
  const ball = t.scene("s3", "Ballroom", { mood: "tavern" });
  game.scenes.active = ball;
  assert.equal(await t.score.hand({ keep: "court" }), `"Ballroom" keeps the cue "court" (its arrival music)`);
  assert.match(await t.score.arrive(ball), /arrival music "court" for "Ballroom"/);
  const quiet = t.scene("s4", "Graveyard", { mood: "village" });
  game.scenes.active = quiet;
  assert.equal(await t.score.hand({ keep: "none" }), `"Graveyard" gets no arrival music`);
  assert.match(await t.score.arrive(quiet), /no music for this place$/);
});

test("an arrival over a fight is dropped, and a fight carries on across a scene change", async () => {
  const t = engine();
  const road = t.scene("s1", "Road", { mood: "road" });
  game.scenes.active = road;
  const { c } = await t.fight([GUNDRIK(), ...bandits(2)], road);
  const inn = t.scene("s2", "Inn", { mood: "tavern" });
  game.scenes.active = inn;
  assert.equal(await t.score.arrive(inn), `arrival music "peace" for "Inn" skipped: fight music "battle" (2 Bandit) is playing`);
  assert.match(await t.over(c), /ended \(the fight is over\)/);
});

test("a fight's end that never reached the score: the 2 s check ends its music once the fight is gone (PC test, 2026-11-19)", async () => {
  const t = engine();
  const { c, r } = await t.fight([GUNDRIK(), ...bandits(2), cb("Dwarf ally", { species: "Dwarf", disposition: 1 })]);
  assert.match(r, /fight music "dwarf"/);
  assert.equal(await t.score.check(), null, "the fight is on: nothing changes");
  globalThis.game.combats.splice(globalThis.game.combats.indexOf(c), 1);   // deleted, but no deleteCombat here
  assert.match(await t.score.check(), /fight music "dwarf" \(2 Bandit\) ended \(the fight is over\); layer 1 is quiet/);
  assert.equal(t.L1.playlist.length, 0);
  assert.equal(t.S.cur, null);
  assert.equal(t.S.fight, null, "and the fight is no longer counted as on");
  assert.match(await t.score.hand({ foe: "skaven" }), /^layer 1: "terror" music for skaven/, "a foe named next plays its music");
  assert.ok(t.score.trail().some((x) => /its fight c\d+ is gone$/.test(x)), "the trail says why");
});

test("a fight's end ends its music even when another fight is counted as running", async () => {
  const t = engine();
  const a = await t.fight([GUNDRIK(), ...bandits(2)]);
  t.S.fight = { combatId: "elsewhere", cue: "battle", who: "2 Bandit", waiting: false };   // the running fight is another one
  assert.match(await t.over(a.c), /ended \(the fight is over\); layer 1 is quiet$/);
  assert.equal(t.L1.playlist.length, 0);
  assert.equal(t.S.fight?.combatId, "elsewhere", "the other fight stays");
});

test("the score's state survives a reload of the Gamemaster window; a fight from before the reload isn't started again", async () => {
  const t = engine();
  const { c } = await t.fight([GUNDRIK(), ...bandits(2)]);
  const saved = JSON.parse(sessionStorage.getItem("malus-score"));
  assert.equal(saved.cur.cue, "battle");
  assert.equal(saved.fight.combatId, c.id);
  // a new engine on the same storage and the same layer 1, as after F5
  const again = sc.createScore(t.api);
  const [si, st] = [globalThis.setInterval, globalThis.setTimeout];
  globalThis.setInterval = () => ({}); globalThis.setTimeout = () => ({});
  try { again.init(); } finally { globalThis.setInterval = si; globalThis.setTimeout = st; }
  assert.equal(again.S.cur.cue, "battle");
  assert.equal(await again.fightStarted(c), null, "seen before the reload");
  assert.match(await again.fightEnded(c), /ended \(the fight is over\); layer 1 is quiet/);
});

test("next skips a track, end on nothing says so, a queue YouTube refuses falls back", async () => {
  const t = engine();
  await t.score.hand({ cue: "dread" });
  const first = t.L1.currentIndex;
  assert.match(await t.score.hand({ next: true }), /^story music "dread": now "/);
  assert.equal(t.L1.currentIndex, first + 1);
  await t.score.hand({ end: true });
  assert.equal(await t.score.hand({ end: true }), "no score music is playing");
  assert.equal(await t.score.hand({ next: true }), "no score music is playing");

  const u = engine({ refuse: tagged("battle") });
  const { r } = await u.fight([GUNDRIK(), ...bandits(2)]);
  assert.match(r, /didn't start within 10 seconds .*"Tension: Combat" plays instead\.$/);
  assert.equal(u.tension.playing, true);
  assert.match(u.score.statusNote(), /Last score failure/);
});

// ---------- the table hand's calls (by: "hand", 2026-11-21, brief haiku-small-jobs.md) ----------
const H = (a) => ({ ...a, by: "hand" });
const MIN = 60e3;

test("the helper's cue plays story music for six minutes, marked as the helper's; the same cue again adds six more", async () => {
  const t = engine();
  assert.match(await t.score.hand(H({ cue: "dread" })), /^layer 1: story music "dread" \(the helper\)/);
  assert.equal(t.S.cur.by, "hand");
  assert.equal(t.S.cur.level, "story");
  assert.ok(Math.abs(t.S.cur.until - (Date.now() + sc.HAND_MS)) < 2000, "six minutes, not the DM's ten");
  assert.equal(t.S.dmAt, 0, "the helper's call is not the DM's word");
  t.S.cur.until = Date.now() + MIN;
  assert.match(await t.score.hand(H({ cue: "Dread" })), /carries on, six more minutes$/);
  assert.ok(t.S.cur.until > Date.now() + 5 * MIN);
  t.S.cur.until = Date.now() - 1;
  assert.match(await t.score.check(), /^story music "dread" \(the helper\) ended \(its time is up\)/);
});

test("the helper keeps off for five minutes after the DM names or ends music, and while Dustin holds the score", async () => {
  const t = engine();
  await t.score.hand({ cue: "sorrow" });
  assert.ok(Date.now() - t.S.dmAt < 2000, "the DM's word is noted");
  assert.match(await t.score.hand(H({ cue: "dread" })), /^the DM named music 0 min ago: the helper leaves the music alone$/);
  assert.equal(t.S.cur.cue, "sorrow");
  t.S.dmAt = Date.now() - 4 * MIN;
  assert.match(await t.score.hand(H({ end: true })), /^the DM named music 4 min ago/);
  t.S.dmAt = Date.now() - 6 * MIN;
  assert.equal(await t.score.hand(H({ end: true })), "the helper's music isn't playing: nothing ended", "the DM's cue is his to end");
  assert.equal(t.S.cur.cue, "sorrow");
  assert.match(await t.score.hand(H({ cue: "dread" })), /^layer 1: story music "dread" \(the helper\)/, "after five minutes the mood may turn");
  assert.match(await t.score.hand(H({ end: true })), /ended \(the helper: the moment is over\)/);
  assert.equal(t.L1.playlist.length, 0);

  const u = engine();
  await u.score.hand({ hold: true });
  u.S.dmAt = 0;
  assert.equal(await u.score.hand(H({ cue: "dread" })), "held: the score is switched off, so the helper names no music");
  const v = engine();
  await v.asked();
  assert.equal(await v.score.hand(H({ foe: "goblins" })), "held: music Dustin asked for is playing, so the helper names no music");
  assert.equal(v.M.playing, "foundry");
});

test("the helper never waits: a theme or a fight on layer 1 leaves nothing queued; it names only story and foe cues", async () => {
  const t = engine();
  await t.themeOn("gundrik's deal");
  assert.match(await t.score.hand(H({ cue: "dread" })), /^story music "dread" \(the helper\) skipped: theme "gundrik's deal" is playing$/);
  assert.equal(t.S.next, null, "nothing waits for the theme's end");
  await t.themeOff();
  const { c } = await t.fight([GUNDRIK(), ...bandits(2)]);
  assert.equal(await t.score.hand(H({ cue: "triumph" })), "a fight is on: its music carries on");
  assert.equal(t.S.next, null);
  assert.equal(await t.score.hand(H({ end: true })), "the helper's music isn't playing: nothing ended", "the fight's music is not the helper's");
  await t.over(c);

  const u = engine();
  assert.match(await u.score.hand(H({ foe: "goblins" })), /^layer 1: "terror" music for goblins \(the helper\)/);
  assert.equal(await u.score.hand(H({ foe: "bandits" })), `the helper's foe "bandits" has no music of its own`);
  assert.equal(await u.score.hand(H({ cue: "battle" })), `the helper's cue "battle" isn't a story or foe cue`);
  assert.equal(await u.score.hand(H({ cue: "court" })), `the helper's cue "court" isn't a story or foe cue`);
  assert.equal(await u.score.hand(H({ cue: "polka" })), `the helper's cue "polka" isn't a story or foe cue`);
});

test("an arrival's track named again by the helper becomes the helper's cue; a DM's same cue stays the DM's", async () => {
  const t = engine();
  const den = t.scene("s1", "Rat Hole", { make: { kind: "tunnel", by: "skaven" } });
  assert.match(await t.score.arrive(den), /arrival music "terror"/);
  assert.match(await t.score.hand(H({ foe: "skaven" })), /carries on, six more minutes$/);
  assert.equal(t.S.cur.level, "story");
  assert.equal(t.S.cur.by, "hand");
  assert.match(await t.score.hand(H({ end: true })), /ended \(the helper: the moment is over\)/);

  const u = engine();
  await u.score.hand({ cue: "dread" });
  u.S.dmAt = Date.now() - 6 * MIN;
  assert.match(await u.score.hand(H({ cue: "dread" })), /carries on, six more minutes$/);
  assert.equal(u.S.cur.by, null, "still the DM's");
  assert.equal(await u.score.hand(H({ end: true })), "the helper's music isn't playing: nothing ended");
});

// ---------- the ambience: made places, night, weather (soundscape.js) ----------
// ---------- the session opening's theme (issue #27) ----------
const PEACE = tagged("peace", plain);
const OPEN = PEACE[0];                                       // a cue's track as the opening's: then no cue plays it
const withOpening = (tracks = [OPEN]) => { const l = structuredClone(LIB); l.opening.tracks = tracks; return l; };
const opening = (t, id = "op-1") => t.score.hand({ opening: id, start: true });
const closing = (t, id = "op-1") => t.score.hand({ opening: id, end: true });

test("the opening's theme starts at its volume under the card, dips and ducks like any music, fades out when the opening ends", async () => {
  const t = engine({ lib: withOpening() });
  assert.match(await opening(t), /^layer 1: the opening's theme \("/);
  assert.deepEqual(t.ids(), [OPEN]);
  assert.equal(t.app.tabVolumes[0], 28);
  assert.equal(t.duck(), true, "the ambience at half under it");
  assert.equal(t.S.cur.once, true, "one go of its track, no refill");
  assert.doesNotMatch(t.score.statusNote(), /End it when the moment is over/, "nobody is told to end it: the bridge does");
  assert.match(t.score.statusNote(), /^Score: the opening's theme, 3 min left\.$/);
  assert.equal(await opening(t), "the opening's theme has already started", "once per id");
  const before = t.emitted.length;
  assert.equal(await closing(t), "the opening's theme ended (the opening is over); layer 1 is quiet");
  assert.ok(t.emitted.slice(before).some((m) => m.score?.fade?.to === 0 && m.score.fade.ms === 3000), "a 3 s fade out");
  assert.equal(t.L1.playlist.length, 0);
  assert.equal(t.duck(), false);
  assert.equal(await closing(t), "the opening's theme isn't playing");
});

test("the PC test's own track plays instead of the library's, even when the library's slot is empty", async () => {
  const t = engine();
  assert.match(await t.score.hand({ opening: "op-t", start: true, tracks: ["https://youtu.be/AAAAAAAAAAA"] }), /^layer 1: the opening's theme \("the PC test's track"\)$/);
  assert.deepEqual(t.ids(), ["AAAAAAAAAAA"]);
  assert.match(t.score.trail().join("\n"), /opening op-t \(the PC test's track\)/);
  assert.match(await closing(t, "op-t"), /ended \(the opening is over\)/);
});

test("empty tracks: silence and no error, and nothing to end", async () => {
  const t = engine({ lib: withOpening([]) });                // a library that names none
  assert.equal(await opening(t), "the opening has no theme: silence");
  assert.equal(t.L1.playlist.length, 0);
  assert.equal(t.S.failure, null);
  assert.equal(await closing(t), "the opening's theme isn't playing");
});

test("music Dustin asked for, a character theme or the score switched off win: it doesn't start, and its end touches nothing", async () => {
  let t = engine({ lib: withOpening() });
  await t.asked();
  const q = t.ids();
  assert.match(await opening(t), /^held: music Dustin asked for is playing, so the opening's theme doesn't start$/);
  assert.deepEqual(t.ids(), q, "his music plays on");
  assert.equal(await closing(t), "the opening's theme isn't playing");
  assert.deepEqual(t.ids(), q);

  t = engine({ lib: withOpening() });
  await t.themeOn("gundrik's deal");
  const th = t.ids();
  assert.equal(await opening(t), `the opening's theme skipped: theme "gundrik's deal" is playing`);
  assert.deepEqual(t.ids(), th);
  assert.equal(t.S.next, null, "nothing waits to start after the theme");

  t = engine({ lib: withOpening() });
  await t.score.hand({ hold: true });
  assert.match(await opening(t), /^held: the score is switched off/);
  assert.equal(t.L1.playlist.length, 0);
});

test("an arrival, the DM's end and a music fit never end it; a story cue waits for its end; a fight replaces it and its end leaves the fight's music alone", async () => {
  const t = engine({ lib: withOpening() });
  const road = t.scene("s1", "Road", { mood: "road" });
  game.scenes.active = road;
  await opening(t);
  const inn = t.scene("s2", "Inn", { mood: "tavern" });
  game.scenes.active = inn;
  assert.equal(await t.score.arrive(inn), `arrival music "peace" for "Inn" skipped: the opening's theme is playing`, "the scene changed under it: it carries on");
  assert.deepEqual(t.ids(), [OPEN]);
  assert.match(await t.score.hand({ cue: "triumph", by: "hand" }), /skipped: the opening's theme is playing/, "the table hand never waits");
  game.scenes.active = t.scene("s3", "Yard", {});
  assert.match(await t.score.hand({ fit: true }), /^the score is back on: the opening's theme plays until the opening ends/, "the table hand's music fit leaves it alone, with no music for the scene");
  game.scenes.active = inn;
  assert.equal(await t.score.hand({ end: true }), "the opening's theme plays until the opening ends (it fades with the narrator; a fight replaces it)", "so does the DM's end");
  assert.deepEqual(t.ids(), [OPEN]);
  assert.match(await t.score.hand({ cue: "dread" }), /^story music "dread" waits: the opening's theme is playing, and it starts when that ends$/);
  assert.match(await closing(t), /^the opening's theme ended \(the opening is over\); layer 1: story music "dread" \("/);

  const u = engine({ lib: withOpening() });
  await opening(u);
  const { c, r } = await u.fight([GUNDRIK(), ...bandits(2)]);
  assert.match(r, /^layer 1: fight music "battle" \(2 Bandit\)/);
  assert.equal(await closing(u), "the opening is over");
  assert.match(u.score.statusNote(), /^Score: fight music "battle"/, "the fight's music plays on");
  assert.match(await u.over(c), /ended \(the fight is over\); layer 1 is quiet$/);
});

test("its track never plays in a cue; it ends by itself after 3 minutes if the end never comes; a reload keeps the once", async () => {
  for (let i = 0; i < 6; i++) {
    const t = engine({ lib: withOpening() });
    const inn = t.scene("s1", "Inn", { mood: "tavern" });
    game.scenes.active = inn;
    await t.score.arrive(inn);
    assert.equal(t.ids().length, 1);
    assert.notEqual(t.ids()[0], OPEN, "a peace arrival never draws the opening's track");
  }
  const t = engine({ lib: withOpening() });
  await opening(t);
  t.S.cur.until = Date.now() - 1;
  assert.equal(await t.score.check(), "the opening's theme ended (its time is up); layer 1 is quiet");
  assert.equal(await closing(t), "the opening is over", "the late end finds it gone");

  const u = engine({ lib: withOpening() });
  await opening(u);
  const saved = globalThis.sessionStorage.getItem("malus-score");
  const v = engine({ lib: withOpening() });                  // F5 in the Gamemaster window: the score loads its state again
  globalThis.sessionStorage.setItem("malus-score", saved);
  v.score.init();
  assert.equal(await opening(v), "the opening's theme has already started");
});

test("locked sound: it waits for the click only while the opening lasts", async () => {
  const t = engine({ lib: withOpening(), locked: true });
  assert.match(await opening(t), /^waiting: sound is locked in the Gamemaster window until someone clicks in it; the opening's theme starts then$/);
  assert.equal(await closing(t), "the opening is over");
  game.audio.locked = false;
  t.score.onUnlock();
  await t.api.serial(() => null);
  assert.equal(t.L1.playlist.length, 0, "a click after the opening starts nothing");

  const u = engine({ lib: withOpening(), locked: true });
  await opening(u);
  game.audio.locked = false;
  u.score.onUnlock();
  await u.api.serial(() => null);
  assert.deepEqual(u.ids(), [OPEN], "a click during it starts it");
});

test("made places get a mood: skaven tunnels, a dwarf mine skaven hold, caves; a ruin has none", async () => {
  globalThis.game = { world: { id: "malus" } };
  const ss = await import(`${MOD("soundscape.js")}?moods`);
  const made = MOODS.made;
  assert.equal(ss.madeMoodFrom({ kind: "tunnel", by: "skaven" }, made), "skaven tunnel");
  assert.equal(ss.madeMoodFrom({ kind: "mine", by: "dwarf", now: "skaven" }, made), "skaven tunnel");
  assert.equal(ss.madeMoodFrom({ kind: "mine", by: "dwarf" }, made), "cellar or dungeon");
  assert.equal(ss.madeMoodFrom({ kind: "cave", by: "natural" }, made), "cave");
  assert.equal(ss.madeMoodFrom({ kind: "ruin", by: "human" }, made), null);
  assert.equal(ss.madeMoodFrom(null, made), null);
  for (const m of [...Object.values(made.now), ...Object.values(made.by), ...Object.values(made.kind), ...Object.values(MOODS.night), ...Object.values(MOODS.weather)]) {
    assert.ok(MOODS.moods[m], `the mood "${m}" is in the library`);
  }
  // the Scene Maker: a mood passed to open wins, then the place's own, then the made place's
  const src = readFileSync(path.join(ROOT, "dm-kit/foundry/scene-maker.js"), "utf8");
  assert.match(src, /a\.mood \?\? flag\.mood \?\? \(made \? rec\?\.mood : null\) \?\? await madeMood\(flag\.make\)/);
});

test("night and weather: 23:00 in the forest, rain over night, indoors ignores weather", async () => {
  const ss = await import(`${MOD("soundscape.js")}?moods`);
  assert.ok(ss.isNight(23) && ss.isNight(0) && ss.isNight(4));
  assert.ok(!ss.isNight(5) && !ss.isNight(12) && !ss.isNight(21));
  assert.deepEqual(ss.moodNow("forest by day", { night: true }, MOODS), { mood: "forest at night", why: "night" });
  assert.deepEqual(ss.moodNow("Forest by day", { night: false }, MOODS), { mood: "forest by day", why: null });
  assert.deepEqual(ss.moodNow("forest by day", { night: true, weather: "rain" }, MOODS), { mood: "rain and storm", why: "rain" }, "rain over night");
  assert.deepEqual(ss.moodNow("road", { weather: "thunderstorm" }, MOODS), { mood: "rain and storm", why: "thunderstorm" });
  assert.deepEqual(ss.moodNow("road", { weather: "blizzard" }, MOODS), { mood: "snow and mountain", why: "blizzard" });
  assert.deepEqual(ss.moodNow("tavern", { weather: "rain", outdoor: false }, MOODS), { mood: "tavern", why: null }, "indoors");
  assert.deepEqual(ss.moodNow("tavern", { night: true }, MOODS), { mood: "tavern", why: null }, "a mood with no night version");
  assert.deepEqual(ss.moodNow("road", { weather: "fog" }, MOODS), { mood: "road", why: null });
});

// ---------- Build 2 (upkeep, #38): new tracks, a wrong pick, tags kept in play ----------
const NEW = { id: "zzNewTrack1", title: "Sabaton - Carolus Rex", author: "Sabaton" };
const NEW2 = { id: "zzNewTrack2", title: "Arvo Part - Spiegel im Spiegel", author: "Arvo Part" };

test("upkeep, pure: overlay, keyFor, untagged and unconfirmed", () => {
  const over = sc.overlay(SC, { tags: { [NEW.id]: { title: NEW.title, cues: ["battle"] }, "f4-nJKC_x7U": { note: "changed" } } });
  assert.deepEqual(over.tags[NEW.id].cues, ["battle"]);
  assert.equal(over.tags["f4-nJKC_x7U"].note, "changed", "the config's fields win");
  assert.equal(over.tags["f4-nJKC_x7U"].title, SC.tags["f4-nJKC_x7U"].title, "the file's other fields stay");
  assert.equal(sc.overlay(SC, {}), SC);
  assert.equal(sc.keyFor(SC, "f44xDz2tW_I", LIVE), "find:khazad-dum", "a find line is the key for its track");
  assert.equal(sc.keyFor(SC, NEW.id, LIVE), NEW.id);
  const themes = sc.themeIds(LIB.themes, LIVE);
  const live = [...LIVE, NEW, NEW2];
  const un = sc.untaggedOf(SC, live, themes).map((x) => x.id);
  assert.ok(un.includes(NEW.id) && un.includes(NEW2.id));
  assert.ok(!un.some((id) => themes.has(id)), "theme tracks are not counted");
  assert.ok(!un.includes("f44xDz2tW_I"), "a track named by a find line has tags");
  assert.ok(!sc.untaggedOf(over, live, themes).some((x) => x.id === NEW.id), "a track tagged in play has tags");
  assert.equal(sc.unconfirmedOf(SC, LIVE).length, Object.values(SC.tags).filter((t) => t.check).length);
});

test("upkeep, pure: tagLine confirms, moves words and harsh to asked, puts a wrong cue right; wrongLine", () => {
  const cues = Object.keys(SC.cues);
  const a = sc.tagLine({ cues: ["battle", "triumph"], voice: "none", weight: "heavy" }, {}, { title: NEW.title, cues });
  assert.deepEqual(a.line, { title: NEW.title, cues: ["battle", "triumph"], voice: "none", weight: "heavy", check: false, by: "dm" });
  const w = sc.tagLine({ cues: ["battle"], voice: "harsh" }, {}, { title: NEW.title, cues }).line;
  assert.deepEqual([w.cues, w.asked], [[], ["battle"]], "harsh vocals play only when asked");
  assert.deepEqual(sc.tagLine({ cues: ["peace"], voice: "words" }, {}, { cues }).line.asked, ["peace"]);
  assert.deepEqual(sc.tagLine({ cues: ["dwarf"], voice: "words" }, { picked: true }, { cues }).line.cues, ["dwarf"], "a picked track keeps its cues");
  assert.equal(sc.tagLine({ cues: ["checked"] }, { check: true, title: "x" }, { cues }).error?.startsWith('no cue "checked"'), true);
  assert.match(sc.tagLine({ cues: ["battle"], voice: "loud" }, {}, { cues }).error, /voice is one of/);
  assert.equal(sc.tagLine({ cues: ["corruption:slaanesh"] }, {}, { cues }).line.cues[0], "corruption:slaanesh", "a flavour is a cue");
  const c = sc.tagLine({ cues: ["dread"] }, { title: "Unsure", check: true, cues: [] }, { cues }).line;
  assert.equal(c.check, false, "the DM's tag confirms it");
  const wr = sc.wrongLine({ title: "T", cues: ["battle", "triumph"] }, "battle");
  assert.deepEqual([wr.cues, wr.wrong], [["triumph"], ["battle"]]);
  const back = sc.tagLine({ cues: ["battle"] }, wr, { cues }).line;
  assert.deepEqual([back.cues, back.wrong], [["battle"], undefined], "tag puts it right again");
});

test("upkeep, the engine: untagged in the status line, tag makes the score pick it, wrong skips and is kept, kept prints", async () => {
  const live = [...LIVE, NEW, NEW2];
  const t = engine({ live });
  // the count comes with the first look at the library
  const listed = await t.score.hand({ untagged: true });
  assert.match(listed, /^2 tracks in "foundry" with no tags/);
  assert.match(listed, /zzNewTrack1: "Sabaton - Carolus Rex" \(Sabaton\)/);
  assert.match(listed, /tagged but not confirmed/);
  assert.deepEqual(t.score.tagCounts(), { untagged: 2, unconfirmed: Object.values(SC.tags).filter((x) => x.check).length, playlist: "foundry" });
  assert.match(t.score.statusNote(), /2 tracks in "foundry" have no tags \(\{action: "score", untagged: true\} lists them\)/);
  // tag: the new track joins the triumph cue and is the only one there once the others are marked wrong
  assert.match(await t.score.hand({ tag: `https://youtu.be/${NEW.id}`, cues: ["triumph"], voice: "none", weight: "mid" }), /^tagged "Sabaton - Carolus Rex" \(none, mid\): it plays by itself for triumph/);
  assert.equal(t.kept.tags[NEW.id].by, "dm");
  assert.equal(t.score.tagCounts().untagged, 1);
  assert.match(t.score.statusNote(), /1 track in "foundry" has no tags/);
  const pool = sc.pool("triumph", {}, sc.overlay(SC, t.kept), new Set(), live).map((x) => x.id);
  assert.ok(pool.includes(NEW.id), "the score picks it");
  assert.match(await t.score.hand({ tag: NEW2.id, cues: ["peace"], voice: "words" }), /plays only when asked \(peace\): it has words/);
  assert.equal(await t.score.hand({ tag: "nope" }), "tag needs a YouTube video id or link");
  // wrong: nothing playing
  assert.match(await t.score.hand({ wrong: true }), /^no score music is playing/);
  // a story cue plays; wrong takes the cue off the playing track, skips on, and is kept
  await t.score.hand({ cue: "dread" });
  const first = t.L1.playlist[t.L1.currentIndex];
  const r = await t.score.hand({ wrong: true });
  assert.match(r, new RegExp(`^"${first.title.replace(/[()[\]?.*+]/g, "\\$&")}" is off the "dread" music for good`));
  const key = sc.keyFor(SC, first.id, live);
  assert.deepEqual(t.kept.tags[key].wrong, ["dread"]);
  assert.notEqual(t.L1.playlist[t.L1.currentIndex].id, first.id, "it skipped to the next");
  assert.ok(!sc.pool("dread", {}, sc.overlay(SC, t.kept), new Set(), live).some((x) => x.id === first.id), "and it never comes back for dread");
  // kept prints what play changed, for a cloud thread to fold into music-library.json
  const k = await t.score.hand({ kept: true });
  assert.match(k, /^3 tag lines kept in play/);
  assert.deepEqual(Object.keys(JSON.parse(k.slice(k.indexOf("{")))).sort(), [NEW.id, NEW2.id, key].sort());
});
