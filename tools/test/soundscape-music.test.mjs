// Tests for the layer-1 music library and character themes in malus-narrator/soundscape.js
// (thread "Finish Gundrik's theme in the repo", 2026-11-19). Run anywhere with Node 18+:
//   node --test tools/test/
// Foundry, Foundry Tube (shradee/foundry-tube 1.5.0) and the YouTube player are mocks that copy the
// real methods soundscape.js calls (broadcastState, playNext, _fetchText ...). Nothing here reaches
// Foundry or YouTube; the real check is the PC test in the handoff.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SOUNDSCAPE = pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/soundscape.js")).href;
const LIB = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/music-library.json"), "utf8"));
const THEME = LIB.themes["gundrik's deal"].tracks.map((t) => t.id);
const ALL = LIB.music.foundry.tracks.map((t) => t.id);
const PLAIN = ALL.filter((id) => !THEME.includes(id));                       // the shuffle leaves the character theme out
const OPENING = (LIB.opening?.tracks ?? []).map((t) => t?.id ?? t);          // and the session opening's theme (issue #27)
const N = PLAIN.filter((id) => !OPENING.includes(id)).length;               // so "foundry" plays this many
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class Player {
  constructor(refuse) { this.refuse = refuse; this.id = ""; this.state = -1; this.time = 0; this.volume = 100; this.on = {}; }
  addEventListener(ev, fn) { (this.on[ev] ??= []).push(fn); }
  fire(ev, e) { for (const fn of this.on[ev] ?? []) fn(e); }
  loadVideoById(id) {
    this.id = id; this.time = 0;
    if (this.refuse.has(id)) { this.state = -1; setTimeout(() => this.fire("onError", { data: 150 }), 50); }
    else this.state = 1;                                  // YouTube plays a loaded video at once
  }
  cueVideoById(id, t = 0) { this.id = id; this.time = t; this.state = 5; }
  playVideo() { if (this.id && !this.refuse.has(this.id)) this.state = 1; }
  pauseVideo() { if (this.state === 1) this.state = 2; }
  seekTo(t) { this.time = t; }
  getPlayerState() { return this.state; }
  getCurrentTime() { return this.time; }
  setVolume(v) { this.volume = v; }
}

let n = 0;
async function setup({ locked = false, live = null, refuse = [], lib = LIB } = {}) {
  const refused = new Set(refuse);
  const settings = { "foundry-tube.tabVolumes": {}, "foundry-tube.hideOnStartup": true, "foundry-tube.tabsState": {} };
  const sent = [], fetched = [], listeners = [];
  const players = [0, 1, 2, 3, 4].map(() => new Player(refused));
  const app = {
    rendered: true, element: null, players, titles: [],
    tabVolumes: [100, 100, 100, 100, 100],
    tabsState: [0, 1, 2, 3, 4].map(() => ({ playlist: [], currentIndex: -1, localVideoId: "", isLooping: false, isShuffling: false })),
    async render() { this.rendered = true; },
    pauseVideo(t) { players[t].pauseVideo(); },
    playVideo(t, time) { players[t].seekTo(time); players[t].playVideo(); },
    emitSocket(a, d = {}) { sent.push(a ? { action: a, ...d } : d); },
    async _syncPlaylistState(t) {
      const st = this.tabsState[t];                       // as Foundry Tube 1.5.0 stores it
      settings["foundry-tube.tabsState"][t] = { playlist: st.playlist, currentIndex: st.currentIndex, videoId: (st.playlist[st.currentIndex] || {}).id || "", isLooping: st.isLooping, isShuffling: st.isShuffling };
      this.emitSocket("syncPlaylist", { tabId: t, playlist: this.tabsState[t].playlist, index: this.tabsState[t].currentIndex });
    },
    updateTrackTitle(t, title) { this.titles[t] = title; },
    _applyVolume(t) { players[t].setVolume(this.tabVolumes[t]); },
    // copied from Foundry Tube 1.5.0
    broadcastState(tab, videoId, time = 0, isPlaying = true) {
      this.tabsState[tab].localVideoId = videoId;
      players[tab].loadVideoById(videoId);
      setTimeout(() => { if (isPlaying) players[tab].playVideo(); }, 800);
      this.emitSocket(null, { action: "syncState", tabId: tab, videoId, time, isPlaying, isLooping: this.tabsState[tab].isLooping, isShuffling: this.tabsState[tab].isShuffling });
    },
    async playNext(tab) {
      const s = this.tabsState[tab];
      if (s.currentIndex + 1 >= s.playlist.length) return;
      s.currentIndex++;
      await this._syncPlaylistState(tab);
      const v = s.playlist[s.currentIndex];
      this.broadcastState(tab, v.id, 0, true);
      this.updateTrackTitle(tab, v.title);
    },
    async _fetchText(url) { fetched.push(url); return live ? live(url) : null; },
  };
  let unlock;
  const users = [{ id: "gm1", name: "Gamemaster", isGM: true, active: true, isSelf: true }];
  users.activeGM = users[0];
  const macroSrc = readFileSync(path.join(ROOT, "foundry-macros/youtube-music.js"), "utf8")
    .replaceAll('import("/modules/malus-narrator/soundscape.js")', "__import()");
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  // As Foundry v14's Macro#execute runs a script macro (and ninjos-foundry-mcp's runScript): every key
  // of the scope becomes a parameter name, so a reserved word as an args key ("for") is a SyntaxError.
  const execute = (command, scope = {}) => {
    const fn = new AsyncFunction("speaker", "actor", "token", "character", "__import", ...Object.keys(scope), `{${command}\n}`);
    return fn.call({}, {}, null, null, null, async () => mod, ...Object.values(scope));
  };
  let mod;
  globalThis.game = {
    world: { id: "malus" }, user: users[0], users,
    modules: new Map([["foundry-tube", { active: true }], ["malus-narrator", { active: true }]]),
    macros: { getName: (name) => (name === "YouTube Music" ? { execute: (scope) => execute(macroSrc, { scope, ...scope }) } : null) },
    settings: { get: (m, k) => settings[`${m}.${k}`], set: async (m, k, v) => { settings[`${m}.${k}`] = v; } },
    audio: { locked, unlock: new Promise((r) => { unlock = r; }) },
    scenes: { active: null, get: () => null, find: () => null },
    playlists: [], journal: { getName: () => null },
    socket: { on() {}, off() {}, emit(ch, msg) { sent.push({ socket: ch, ...msg }); } },
  };
  globalThis.window = { tubeApp: app };
  globalThis.document = { addEventListener: (ev, fn) => listeners.push({ ev, fn }) };
  globalThis.Hooks = { on() {} };
  globalThis.foundry = { utils: { randomID: () => `r${Math.random()}`, hasProperty: () => false, deepClone: (x) => structuredClone(x), mergeObject: (a, b) => ({ ...a, ...b }) } };
  globalThis.fetch = async (url) => (String(url).startsWith("worlds/malus/dm-helper/music-library.json")
    ? { ok: true, json: async () => structuredClone(lib) } : { ok: false, json: async () => ({}) });
  mod = await import(`${SOUNDSCAPE}?case=${++n}`);         // a fresh module, so no state carries over
  const L1 = () => app.tabsState[0];
  return { mod, app, players, settings, sent, fetched, listeners, L1, unlock: () => { game.audio.locked = false; unlock(); },
    run: (args) => mod.handle(args) };
}

// A watch page as r.jina.ai hands it back: ytInitialData with the playlist panel.
function watchPage(entries) {
  const data = { contents: { twoColumnWatchNextResults: { playlist: { playlist: { contents: entries.map(([id, title]) => ({
    playlistPanelVideoRenderer: { videoId: id, title: { simpleText: title }, shortBylineText: { runs: [{ text: "Uploader" }] }, lengthText: { simpleText: "3:21" } } })) } } } } };
  return `<html><script>var ytInitialData = ${JSON.stringify(data)};</script><script>var other = {"a": 1};</script></html>`;
}

test("library lists the foundry music and Gundrik's theme, with when to use them", async () => {
  const t = await setup();
  const r = await t.run({ op: "library" });
  assert.match(r, /music "foundry": Dustin's YouTube playlist "foundry" \(116 tracks saved, shuffled\)/);
  assert.match(r, /theme "gundrik's deal" for Gundrik: Uncut Gems score/);
  assert.match(r, /When: Gundrik haggles/);
});

test("music foundry: YouTube unreadable, so the saved list, minus the theme, shuffled, at 30 on layer 1 only", async () => {
  const t = await setup();
  const r = await t.run({ op: "music", name: "Foundry" });
  assert.match(r, new RegExp(`^layer 1: music "foundry" playing, ${N} tracks shuffled \\(YouTube couldn't be read, so the library's saved track list\\); now "`));
  assert.equal(t.L1().playlist.length, N);
  assert.ok(t.L1().playlist.every((x) => !THEME.includes(x.id)), "no theme track in the music queue");
  assert.notDeepEqual(t.L1().playlist.map((x) => x.id), ALL.filter((id) => !THEME.includes(id)), "shuffled");
  assert.equal(t.L1().isShuffling, false, "Foundry Tube's own shuffle stays off");
  assert.equal(t.app.tabVolumes[0], 30);
  assert.equal(t.settings["foundry-tube.tabVolumes"][0], 30);
  assert.equal(t.app.tabsState[1].playlist.length, 0, "layer 2 untouched");
  assert.equal(t.app.tabVolumes[1], 100, "layer 2 volume untouched");
  assert.match(t.fetched[0], /^https:\/\/www\.youtube\.com\/watch\?v=f4-nJKC_x7U&list=PLMukfAVPDeow$/);
});

test("music foundry: read live from the watch page (odd titles too), theme tracks left out", async () => {
  const live = () => watchPage([[THEME[0], "The Ballad Of Howie Bling"], ["DFDKipw8O30", "Death Rides a Horse"], ["wEvtnqh5OsE", 'Berserk "Behelit" {OST} \\ 01'], [THEME[3], "Uncut Gems"]]);
  const t = await setup({ live });
  const r = await t.run({ op: "music", name: "foundry" });
  assert.match(r, /^layer 1: music "foundry" playing, 2 tracks shuffled; now "/);
  assert.deepEqual(t.L1().playlist.map((x) => x.id).sort(), ["DFDKipw8O30", "wEvtnqh5OsE"]);
  assert.equal(t.L1().playlist.find((x) => x.id === "wEvtnqh5OsE").title, 'Berserk "Behelit" {OST} \\ 01');
});

test("music foundry leaves out the session opening's track as it does a theme's (issue #27), named by id, link or title", async () => {
  const OPEN = ALL.find((id) => !THEME.includes(id));
  const lib = structuredClone(LIB);
  lib.opening.tracks = [`https://youtu.be/${OPEN}`];
  let t = await setup({ lib });
  await t.run({ op: "music", name: "foundry" });
  assert.equal(t.L1().playlist.length, PLAIN.length - 1);
  assert.ok(t.L1().playlist.every((x) => x.id !== OPEN && !THEME.includes(x.id)));
  const live = () => watchPage([[OPEN, "The opening's own"], ["DFDKipw8O30", "Death Rides a Horse"]]);
  lib.opening.tracks = [{ find: "The opening's own" }];
  t = await setup({ lib, live });
  await t.run({ op: "music", name: "foundry" });
  assert.deepEqual(t.L1().playlist.map((x) => x.id), ["DFDKipw8O30"], "found by title in the live list");
});

test("music asked for twice keeps playing instead of starting over", async () => {
  const t = await setup();
  await t.run({ op: "music", name: "foundry" });
  const before = t.L1().playlist.map((x) => x.id);
  const r = await t.run({ op: "music", name: "foundry" });
  assert.match(r, /^music "foundry" is already playing/);
  assert.deepEqual(t.L1().playlist.map((x) => x.id), before);
});

test("theme over music: the four tracks in order at 40, a status reminder, and theme end brings the music back at its spot", async () => {
  const t = await setup();
  await t.run({ op: "music", name: "foundry" });
  const queue = t.L1().playlist.map((x) => x.id);
  t.L1().currentIndex = 0;
  await t.app.playNext(0); await t.app.playNext(0);            // two tracks in
  t.players[0].time = 42.5;
  const r = await t.run({ op: "theme", name: "Gundrik's deal" });
  assert.match(r, /^layer 1: theme "gundrik's deal" playing \("The Ballad Of Howie Bling"\)\. End it .* brings back music "foundry"\.$/);
  assert.deepEqual(t.L1().playlist.map((x) => x.id), THEME);
  assert.equal(t.app.tabVolumes[0], 40);
  assert.equal(t.L1().isLooping, false);
  assert.match(t.mod.statusLine(), /Theme "gundrik's deal" is on layer 1: end it when the moment is over/);
  assert.match(await t.run({ op: "theme", name: "gundrik's deal" }), /is already playing \("The Ballad Of Howie Bling"\)/);

  const e = await t.run({ op: "theme", end: true });
  assert.equal(e, `theme "gundrik's deal" ended; layer 1 plays music "foundry"`);
  assert.deepEqual(t.L1().playlist.map((x) => x.id), queue);
  assert.equal(t.L1().currentIndex, 2);
  assert.equal(t.app.tabVolumes[0], 30);
  await sleep(1700);                                          // the seek back to the spot comes 1.5 s later
  assert.equal(t.players[0].time, 42.5);
  assert.equal(t.players[0].state, 1);
  assert.ok(t.sent.some((m) => m.action === "play" && m.time === 42.5 && m.tabId === 0), "players are sent the spot too");
  assert.doesNotMatch(t.mod.statusLine(), /Theme/);
  assert.match(await t.run({ op: "music", name: "foundry" }), /already playing/, "after theme end, the music counts as playing again");
});

test("theme on a quiet layer 1, then theme end, leaves layer 1 quiet", async () => {
  const t = await setup();
  const two = await t.run({ op: "theme", pc: "gundrik" });
  assert.match(two, /^gundrik has 2 themes: "gundrik's deal" \(when: Gundrik haggles.*\); "gundrik's stand" \(when: Gundrik's own big moment in a fight.*\)\. Ask for one by name\.$/);
  assert.equal(t.L1().playlist.length, 0, "a PC with two themes starts nothing");
  const r = await t.run({ op: "theme", name: "gundrik's deal" });
  assert.match(r, /theme "gundrik's deal" playing .* that stops layer 1\.$/);
  assert.equal(await t.run({ op: "theme", end: true }), `theme "gundrik's deal" ended; layer 1 is quiet`);
  assert.equal(t.L1().playlist.length, 0);
  assert.equal(t.L1().currentIndex, -1);
  assert.equal(await t.run({ op: "theme", end: true }), "no theme is playing");
});

test("theme over a track someone else queued on layer 1 brings that track back, not the music's name", async () => {
  const t = await setup();
  await t.run({ op: "music", name: "foundry" });
  // Dustin then plays his own pick on layer 1 with the plain macro (soundscape.js is not told)
  t.L1().playlist = [{ id: "dQw4w9WgXcQ", title: "Medieval Fantasy Tavern" }]; t.L1().currentIndex = 0;
  t.players[0].loadVideoById("dQw4w9WgXcQ");
  const r = await t.run({ op: "theme", name: "gundrik's deal" });
  assert.match(r, /brings back "Medieval Fantasy Tavern"\.$/);
  assert.equal(await t.run({ op: "theme", end: true }), `theme "gundrik's deal" ended; layer 1 plays "Medieval Fantasy Tavern"`);
});

test("music asked for during a theme ends the theme and says so", async () => {
  const t = await setup();
  await t.run({ op: "theme", name: "gundrik's deal" });
  const r = await t.run({ op: "music", name: "foundry" });
  assert.match(r, new RegExp(`^layer 1: music "foundry" playing, ${N} tracks shuffled.*; theme "gundrik's deal" ended$`));
  assert.doesNotMatch(t.mod.statusLine(), /Theme/);
  assert.equal(t.app.tabVolumes[0], 30);
  assert.equal(await t.run({ op: "theme", end: true }), "no theme is playing");
});

test("a track YouTube refuses is skipped to the next", async () => {
  const t = await setup({ refuse: [THEME[0]] });
  const r = await t.run({ op: "theme", name: "gundrik's deal" });
  assert.match(r, /playing \("Pure Elation"\)/);
  assert.equal(t.L1().currentIndex, 1);
});

test("locked sound: music waits for the first click in the Gamemaster window, then starts", async () => {
  const t = await setup({ locked: true });
  const r = await t.run({ op: "music", name: "foundry" });
  assert.match(r, /^waiting: sound is locked in the Gamemaster window until someone clicks in it; music "foundry" starts then$/);
  assert.equal(t.L1().playlist.length, 0);
  assert.match(t.mod.statusLine(), /waiting for a click/);
  t.unlock();
  await sleep(2000);
  assert.equal(t.L1().playlist.length, N);
  assert.equal(t.players[0].state, 1);
});

test("the hidden login has nobody to click in it: it unlocks its own sound with a key that does nothing, any other window waits (#168)", async () => {
  const t = await setup({ locked: true });
  const keys = [];
  globalThis.KeyboardEvent = class { constructor(type, o) { Object.assign(this, o, { type }); } };
  document.dispatchEvent = (e) => { keys.push(e); t.unlock(); };
  assert.equal(t.mod.wakeSound(), false, "a person's window keeps waiting for the person");
  game.user.name = "Claude";
  assert.equal(t.mod.wakeSound(), true);
  assert.deepEqual(keys.map((k) => [k.type, k.bubbles]), [["keydown", true]]);
  assert.equal(t.mod.wakeSound(), false, "once is enough");
  assert.equal(keys.length, 1);
  assert.doesNotMatch(await t.run({ op: "music", name: "foundry" }), /waiting/);
  delete globalThis.KeyboardEvent;
});

test("theme end after the Gamemaster window was reloaded still ends a theme left on layer 1", async () => {
  const t = await setup();
  t.L1().playlist = LIB.themes["gundrik's deal"].tracks.map((x) => ({ id: x.id, title: x.title })); t.L1().currentIndex = 1;
  t.players[0].loadVideoById(THEME[1]);
  const r = await t.run({ op: "theme", end: true });
  assert.match(r, /^theme "gundrik's deal" ended; layer 1 is quiet/);
  assert.equal(t.L1().playlist.length, 0);
});

test("the theme asked for again after the Gamemaster window was reloaded is not saved as what played before", async () => {
  const t = await setup();
  t.L1().playlist = LIB.themes["gundrik's deal"].tracks.map((x) => ({ id: x.id, title: x.title })); t.L1().currentIndex = 0;
  t.players[0].loadVideoById(THEME[0]);
  assert.match(await t.run({ op: "theme", name: "gundrik's deal" }), /is already playing/);
  assert.match(t.mod.statusLine(), /Theme "gundrik's deal" is on layer 1/);
  assert.equal(await t.run({ op: "theme", end: true }), `theme "gundrik's deal" ended; layer 1 is quiet`);
  assert.equal(t.L1().playlist.length, 0);
});

test("unknown names list what there is", async () => {
  const t = await setup();
  assert.equal(await t.run({ op: "music", name: "polka" }), `no music "polka" (music: foundry)`);
  assert.equal(await t.run({ op: "theme", name: "lambert" }), `no theme "lambert" (themes: gundrik's deal (Gundrik), gundrik's stand (Gundrik), miri's dare (Miri))`);
  assert.equal(t.L1().playlist.length, 0);
});

test("the YouTube Music macro hands music, theme and library to soundscape.js", async () => {
  const t = await setup();
  t.mod.initSoundscape();
  const go = (args) => game.macros.getName("YouTube Music").execute({ args, ...args });
  assert.match(await go({ action: "library" }), /theme "gundrik's deal"/);
  assert.match(await go({ action: "theme", name: "Gundrik's deal", layer: 3 }), /^layer 1: theme "gundrik's deal" playing/);
  assert.equal(t.app.tabsState[2].playlist.length, 0, "a layer argument never moves it off layer 1");
  assert.equal(await go({ action: "theme", end: true }), `theme "gundrik's deal" ended; layer 1 is quiet`);
});

test("the YouTube Music macro hands score to soundscape.js, and its stop tells the score and the themes", async () => {
  const t = await setup();
  t.mod.initSoundscape();
  const go = (args) => game.macros.getName("YouTube Music").execute({ args, ...args });
  const list = await go({ action: "score" });
  assert.match(list, /\nCues \(the DM names a story one with \{action: "score", cue\}; fights, arrivals and Corruption need no call\):\n/);
  assert.match(list, /\ndread: something is wrong and no foe has a name yet/);
  assert.match(await go({ action: "score", cue: "dread", layer: 3 }), /^layer 1: story music "dread" \("/);
  assert.equal(t.app.tabsState[2].playlist.length, 0, "always layer 1");
  assert.ok(t.L1().playlist.length > 0);
  assert.match(await go({ action: "score", foe: "bandits" }), /starts by itself when the fight does/);
  assert.equal(await go({ action: "stop" }), `stopped all layers (story music "dread" ended)`);
  assert.equal(t.players[0].state, 2, "paused by the macro");
  assert.match(await go({ action: "theme", name: "gundrik's deal" }), /^layer 1: theme "gundrik's deal" playing/);
  assert.equal(await go({ action: "stop", layer: 1 }), `stopped layer 1 (theme "gundrik's deal" ended)`);
  assert.equal(await go({ action: "theme", end: true }), "no theme is playing", "a stopped theme is over");
  assert.equal(t.L1().playlist.length, 0, "a theme stopped by hand is taken off layer 1, so nothing brings it back");
  assert.equal(await go({ action: "stop", layer: 2 }), "stopped layer 2", "layer 2 alone leaves layer 1 be");
});

test("a reserved word as an args key breaks Foundry's macro call, so a theme's PC is named with pc", async () => {
  const t = await setup();
  t.mod.initSoundscape();
  const yt = game.macros.getName("YouTube Music");
  assert.throws(() => yt.execute({ args: { action: "theme", for: "Gundrik" }, action: "theme", for: "Gundrik" }), SyntaxError);
  assert.match(await yt.execute({ args: { action: "theme", pc: "Gundrik" }, action: "theme", pc: "Gundrik" }), /^Gundrik has 2 themes: "gundrik's deal"/);
  // Miri's dare: its two tracks named by title have their ids pinned (found on the PC), so all three play even
  // with YouTube unreadable here
  assert.match(await yt.execute({ args: { action: "theme", pc: "Miri" }, action: "theme", pc: "Miri" }), /^layer 1: theme "miri's dare" playing \("(Devil's Dance Floor \(Flogging Molly\)|Inis Mona \(Eluveitie\)|Dustin's link for Miri)"\)/);
  assert.deepEqual(t.L1().playlist.map((x) => x.id).sort(), ["Q2OC_lDrsRw", "mg_Gz8Xg2p4", "ysUhh-JQZRw"].sort());
  for (const args of [{ action: "library" }, { action: "music", name: "foundry", volume: 30 }, { action: "theme", end: true }]) {
    assert.doesNotThrow(() => yt.execute({ args, ...args }).catch(() => {}), `${JSON.stringify(args)} makes a valid macro call`);
  }
});

test("a track asked for while sound is locked is cancelled by theme end, and goes stale after 10 minutes", async () => {
  let t = await setup({ locked: true });
  assert.match(await t.run({ op: "music", name: "foundry" }), /^waiting: sound is locked/);
  assert.equal(await t.run({ op: "theme", end: true }), `music "foundry" hadn't started (sound is locked in the Gamemaster window) and won't start now`);
  t.unlock(); await sleep(1600);
  assert.equal(t.L1().playlist.length, 0, "nothing started on the click");

  t = await setup({ locked: true });
  assert.match(await t.run({ op: "theme", name: "gundrik's deal" }), /^waiting: sound is locked/);
  const now = Date.now;
  try {
    Date.now = () => now() + 11 * 60e3;
    t.unlock(); await sleep(1600);
  } finally { Date.now = now; }
  assert.equal(t.L1().playlist.length, 0, "a request from 11 minutes ago doesn't start");

  t = await setup({ locked: true });
  await t.run({ op: "theme", name: "gundrik's deal" });
  assert.match(await t.run({ op: "music", name: "foundry" }), /^waiting/, "a newer request replaces the older one");
  t.unlock(); await sleep(2000);
  assert.equal(t.L1().playlist.length, N, "the newer one (music) starts on the click");
});

test("the PC test's in-page half (dm-kit/build-test/gundrik-theme/page.mjs) runs its steps", async () => {
  const t = await setup();
  t.mod.initSoundscape();
  const { inPage } = await import(pathToFileURL(path.join(ROOT, "dm-kit/build-test/gundrik-theme/page.mjs")).href);
  const who = await inPage("who");
  assert.deepEqual(who, { world: "malus", self: "Gamemaster", tableGM: "Gamemaster", players: [], tube: true, narrator: true, macro: true, helper: false });
  // layer 1 as found on the PC: someone's stopped queue
  t.app.tabsState[0].playlist = [{ id: "aaaaaaaaaaa", title: "Medieval Fantasy Tavern" }, { id: "bbbbbbbbbbb", title: "Two" }];
  t.app.tabsState[0].currentIndex = 1; await t.app._syncPlaylistState(0);
  t.settings["foundry-tube.tabVolumes"] = { 0: 55, 1: 30 };
  const before = await inPage("snapshot");
  assert.deepEqual({ n: before.playlist.length, index: before.index, volume: before.volume }, { n: 2, index: 1, volume: 55 });
  assert.match(await inPage("yt", { action: "music", name: "foundry" }), new RegExp(`^layer 1: music "foundry" playing, ${N} tracks shuffled`));
  let l1 = await inPage("layer", 0);
  assert.equal(l1.n, N); assert.equal(l1.volume, 30); assert.equal(l1.videoId, l1.here);
  assert.match(await inPage("yt", { action: "theme", name: "Gundrik's deal" }), /\("The Ballad Of Howie Bling"\)/);
  l1 = await inPage("layer", 0);
  assert.deepEqual(l1.ids, THEME); assert.equal(l1.volume, 40);
  assert.equal(await inPage("yt", { action: "theme", end: true }), `theme "gundrik's deal" ended; layer 1 plays music "foundry"`);
  assert.deepEqual(await inPage("clear"), { n: 0, index: -1 });
  assert.equal((await inPage("layer", 0)).n, 0);
  assert.match(await inPage("yt", { action: "theme", name: "Gundrik's deal" }), /theme "gundrik's deal" playing .* stops layer 1\.$/);
  assert.equal(await inPage("yt", { action: "theme", end: true }), `theme "gundrik's deal" ended; layer 1 is quiet`);
  assert.deepEqual(await inPage("restore", before), { n: 2, index: 1 });
  l1 = await inPage("layer", 0);
  assert.deepEqual({ n: l1.n, index: l1.index, volume: l1.volume, title: l1.title }, { n: 2, index: 1, volume: 55, title: "Two" });
  assert.equal(t.settings["foundry-tube.tabVolumes"][1], 30, "layer 2 volume kept");
  assert.notEqual(t.players[0].state, 1, "put back stopped");
});

test("the score PC test's in-page half (dm-kit/build-test/music-fit/page.mjs): the reads it makes of the Gamemaster window", async () => {
  const t = await setup();
  t.mod.initSoundscape();
  // As the PC test sends it: inPage's source text, run in the page; here its imports go to the module under test
  const src = readFileSync(path.join(ROOT, "dm-kit/build-test/music-fit/page.mjs"), "utf8")
    .replace(/^export async function inPage\(what, arg\) \{/m, "").replace(/\}\s*$/, "")
    .replaceAll('import("/modules/malus-narrator/soundscape.js")', "__ss()");
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  const fn = new AsyncFunction("__ss", "what", "arg", src);
  const inPage = (what, arg = null) => fn(async () => t.mod, what, arg);
  const who = await inPage("who");
  assert.equal(who.tableGM, "Gamemaster");
  assert.deepEqual(who.macros, ["Scene Maker", "DM Tools"], "the mock has only the YouTube Music macro");
  const lv = await inPage("levels");
  assert.deepEqual(Object.keys(lv).sort(), ["duck", "duckGain", "fade", "fadeTo", "locked", "mix1", "mix2", "score", "speaking", "voice", "vol1", "vol2"]);
  const { trail, ...rest } = lv.score;
  assert.deepEqual(rest, { cur: null, level: null, hold: null, fight: null, waiting: false, opening: null, note: "" });
  assert.ok(Array.isArray(trail) && trail.every((x) => /^\d\d:\d\d:\d\d /.test(x)), "the score's trail, with the time");
  assert.match(await inPage("yt", { action: "score", cue: "dread" }), /^layer 1: story music "dread"/);
  assert.equal((await inPage("levels")).score.cur, "dread");
  assert.match(await inPage("ss", { op: "statusline" }), /Score: story music "dread", 10 min left/);
  assert.equal((await inPage("layer", 0)).volume, 28, "the dread cue's volume");
  assert.match(await inPage("yt", { action: "score", end: true }), /ended; layer 1 is quiet$/);
  assert.equal((await inPage("live")).length, 116, "YouTube unreadable here: the saved tracks");
});

test("a scene's track stopped and asked for again at once plays, though YouTube has not paused yet", async () => {
  const t = await setup();
  const url = `https://youtu.be/${PLAIN[0]}`, L2 = t.players[1];
  t.app._handleImport = async (tab, u) => { const s = t.app.tabsState[tab]; s.playlist = [{ id: u.slice(-11), title: "a track" }]; s.currentIndex = -1; await t.app.playNext(tab); };
  assert.match(await t.run({ op: "play", url }), /^playing /);
  assert.match(await t.run({ op: "play", url }), /^already playing /);
  const late = [];
  L2.pauseVideo = () => { late.push(1); };                                    // told to, and still says it plays
  await t.run({ op: "stop" });
  const loads = [];
  const load = L2.loadVideoById.bind(L2);
  L2.loadVideoById = (id) => { loads.push(id); load(id); };
  assert.match(await t.run({ op: "play", url }), /^playing /);
  assert.deepEqual(loads, [PLAIN[0]], "the track is started anew");
  assert.ok(late.length);
});
