// Tests for the meeting of scene soundscapes and background sounds (spec #174, Build 1) in malus-narrator/soundscape.js:
// a mood with a sound bed starts no YouTube track; a people place keeps its track and no longer swaps it for the
// weather's; with the world switch off everything is as it was. Foundry is a mock.   node --test tools/test/
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOODS = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/soundscape-moods.json"), "utf8"));
const BEDS = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/sound-beds.json"), "utf8"));
const settings = { bedsOn: true };
const stopped = [];
function scene(name, flags) {
  const s = { id: name, name, active: true, flags: { world: { ...flags } }, playlist: null, tokens: [],
    getFlag: (scope, k) => s.flags[scope]?.[k] ?? null,
    async setFlag(scope, k, v) { s.flags[scope][k] = v; }, async unsetFlag(scope, k) { delete s.flags[scope][k]; } };
  return s;
}
const W = { active: scene("Wood", { soundscape: { mood: "forest by day" } }) };
globalThis.Hooks = { on: () => {}, once: () => {} };
globalThis.foundry = { utils: { deepClone: (x) => structuredClone(x), mergeObject: (a, b) => ({ ...a, ...b }), randomID: () => "id" } };
globalThis.window = globalThis;
globalThis.fetch = async (url) => ({ ok: true, json: async () => (String(url).includes("sound-beds") ? BEDS : MOODS) });
globalThis.game = {
  user: { id: "gm", name: "Gamemaster", isGM: true, active: true }, users: [{ id: "gm", isGM: true, active: true }], world: { id: "malus" },
  settings: { get: (m, k) => settings[k], register: () => {} },
  modules: { get: () => null }, time: { worldTime: 12 * 3600 },
  journal: { getName: () => ({ getFlag: () => ({}), setFlag: async () => {}, unsetFlag: async () => {} }) },
  playlists: [{ id: "p1", playing: true, getFlag: () => ({ kind: "ambience" }), stopAll: async () => { stopped.push("p1"); } }],
  scenes: { get active() { return W.active; }, get viewed() { return W.active; }, [Symbol.iterator]: () => [W.active][Symbol.iterator]() },
  socket: { on: () => {}, emit: () => {} }, audio: { locked: false },
};
const S = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/soundscape.js")).href);
after(() => setTimeout(() => process.exit(process.exitCode ?? 0), 50));

test("a mood with a sound bed starts no YouTube track, and the old ambience playlists stop", async () => {
  const r = await S.handle({ op: "resume" });
  assert.equal(r, '"Wood" has a sound bed (mood "forest by day"): no YouTube track on layer 2');
  assert.deepEqual(stopped, ["p1"]);
  assert.equal(S.state().failure, null);
});

test("a people place still goes to YouTube, and rain no longer swaps its track (the rain is a layer now)", async () => {
  W.active = scene("Village", { soundscape: { mood: "village" }, weather: "rain" });
  const r = await S.handle({ op: "resume" });
  assert.match(r, /^FAILED: Foundry Tube is switched off/);          // no Foundry Tube in this mock: it got as far as playing
  assert.match(S.state().failure.track, /^mood "village"/);
});

test("the world switch off: a bed mood plays its YouTube track as before, and rain swaps a track as before", async () => {
  settings.bedsOn = false;
  W.active = scene("Wood", { soundscape: { mood: "forest by day" } });
  await S.handle({ op: "resume" });
  assert.match(S.state().failure.track, /^mood "forest by day"/);
  W.active = scene("Village", { soundscape: { mood: "village" }, weather: "rain" });
  await S.handle({ op: "resume" });
  assert.match(S.state().failure.track, /^mood "rain and storm"/);
  settings.bedsOn = true;
});

test("a hand pick of a mood that has a bed is the bed by the DM's word; resume takes it off again", async () => {
  const B = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/beds.js")).href);
  W.active = scene("Village", { soundscape: { mood: "village" } });
  const r = await S.handle({ op: "play", mood: "cave" });
  assert.equal(r, 'sound bed "cave" plays (mood "cave"; no YouTube track) until resume or the next scene');
  assert.deepEqual(W.active.flags.world.soundBed, { bed: "cave" });
  assert.equal(await S.handle({ op: "status" }).then(() => S.handle({ op: "set", mood: "village" })).then((r) => /plays the sound bed "cave" by the DM's word/.test(r)), true);   // the place's own track stays silent under it
  await S.handle({ op: "resume" });
  assert.equal(W.active.flags.world.soundBed, undefined);
  assert.match(await S.handle({ op: "play", mood: "tavern" }), /^FAILED: Foundry Tube is switched off/);   // a people mood: YouTube, as before
  assert.equal(typeof B.bedOfMood, "function");
});
