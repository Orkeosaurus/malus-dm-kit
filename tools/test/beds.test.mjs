// Tests for malus-narrator/beds.js (background sounds, spec #174, Build 1): one window's bed from world state, the
// fades between beds, the DM's sound line, a named sound, the world switch. Foundry and its sound are mocks; whether
// Foundry 14 really plays the files is the PC step's to prove.   node --test tools/test/
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (f) => JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry", f), "utf8"));
const FILES = { "sound-beds.json": read("sound-beds.json"), "soundscape-moods.json": read("soundscape-moods.json") };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = () => sleep(380);                      // the 300 ms the window waits before it reads the world again

function scene(id, flags = {}, tokens = []) {
  const s = { id, name: id, flags: { world: { ...flags } }, tokens: Object.assign(tokens, { get: (i) => tokens.find((t) => t.id === i) }),
    getFlag: (scope, k) => s.flags[scope]?.[k] ?? null,
    async setFlag(scope, k, v) { s.flags[scope][k] = v; fire("updateScene", s, { flags: { world: { [k]: v } } }); },
    async unsetFlag(scope, k) { if (k in s.flags[scope]) { delete s.flags[scope][k]; fire("updateScene", s, { flags: { world: { [`-=${k}`]: null } } }); } } };
  return s;
}
const hooks = {};
const fire = (h, ...a) => { for (const fn of hooks[h] ?? []) fn(...a); };
const sent = [], calls = [];
const settings = { bedsOn: true };
const wood = scene("wood", { soundscape: { mood: "forest by day" } });
const inn = scene("inn", { soundscape: { mood: "tavern" } });
const bare = scene("bare");
const world = { viewed: wood, active: wood, list: [wood, inn, bare], time: 12 * 3600, locked: false, missing: new Set() };
let unlock = () => {};
globalThis.Hooks = { on: (h, fn) => { (hooks[h] ??= []).push(fn); } };
globalThis.game = {
  user: { id: "u1", name: "Gamemaster", isGM: true, active: true }, users: [{ id: "u1", isGM: true, active: true }], world: { id: "malus" },
  settings: { get: (m, k) => settings[k], register: (m, k, d) => { settings[`reg:${k}`] = d; } },
  time: { get worldTime() { return world.time; } },
  scenes: { get viewed() { return world.viewed; }, get active() { return world.active; }, [Symbol.iterator]: () => world.list[Symbol.iterator]() },
  socket: { on: () => {}, emit: (ch, msg) => sent.push(msg) },
};
const audio = {
  locked: () => world.locked,
  unlocked: () => new Promise((r) => { unlock = r; }),
  async start(src, level, loop, fade) { if (world.missing.has(src)) throw new Error("404"); const s = { src, level, loop }; calls.push(["start", src, level, loop, fade]); return s; },
  level(s, level, ms) { s.level = level; calls.push(["level", s.src, level, ms]); },
  async stop(s, ms) { calls.push(["stop", s.src, ms]); },
  async decode(src) { if (world.missing.has(src)) throw new Error("404"); return { ok: true, seconds: 61 }; },
};
const B = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/beds.js")).href);
B.initBeds({ audio, json: async (name) => FILES[name] });
const playing = () => B.state().playing.map((p) => p.layer).sort();
const A = "assets/malus-ambient/";
after(() => setTimeout(() => process.exit(process.exitCode ?? 0), 50));   // the window's one-second look keeps Node alive otherwise

test("a window plays the bed of the scene it shows, from world state alone", async () => {
  await settle();
  assert.deepEqual(playing(), ["day birds", "leaves"]);
  assert.deepEqual(calls.filter((c) => c[0] === "start").map((c) => c.slice(1)), [[`${A}beds/autumn-forest.mp3`, 1, true, 3000], [`${A}beds/birds.ogg`, 1, true, 3000]]);
  assert.equal(B.state().words, "wood by day: leaves, day birds");
  assert.equal(B.statusPart(), " Sound bed: wood by day: leaves, day birds.");
});

test("the hour turns: the birds fade out over 3 seconds, the crickets in; the leaves play on untouched", async () => {
  calls.length = 0;
  world.time = 23 * 3600; fire("updateWorldTime");
  await settle();
  assert.deepEqual(playing(), ["crickets", "leaves"]);
  assert.deepEqual(calls, [["stop", `${A}beds/birds.ogg`, 3000], ["start", `${A}beds/crickets.mp3`, 1, true, 3000]]);
});

test("the weather flag: rain joins, the crickets stop", async () => {
  await wood.setFlag("world", "weather", "rain");
  await settle();
  assert.deepEqual(playing(), ["leaves", "rain"]);
  await wood.unsetFlag("world", "weather");
  world.time = 12 * 3600; fire("updateWorldTime");
  await settle();
  assert.deepEqual(playing(), ["day birds", "leaves"]);
});

test("the DM's line: a bed until the next scene, a way of travelling, off, resume; a wrong word changes nothing", async () => {
  assert.equal(await B.line("cave"), "ok");
  assert.deepEqual(wood.flags.world.soundBed, { bed: "cave" });
  await settle();
  assert.deepEqual(playing(), ["drips", "wind"]);
  assert.equal(await B.line("cart"), "ok");
  assert.deepEqual(wood.flags.world.soundBed, { bed: "cave", travel: "cart" });
  assert.equal(await B.line("off"), "ok");
  await settle();
  assert.deepEqual(playing(), []);
  assert.equal(B.statusPart(), " Sound bed: off (the DM's word).");
  assert.match(await B.line("kazoo"), /^failed: no sound "kazoo"/);
  assert.deepEqual(wood.flags.world.soundBed, { off: true });
  assert.equal(await B.line("resume"), "ok");
  assert.equal(wood.flags.world.soundBed, undefined);
  await settle();
  assert.deepEqual(playing(), ["day birds", "leaves"]);
});

test("a battle's din lies over the bed until battle off", async () => {
  assert.equal(await B.line("battle"), "ok");
  await settle();
  assert.deepEqual(playing(), ["battle", "day birds", "leaves"]);
  assert.equal(await B.line("battle off"), "ok");
  await settle();
  assert.deepEqual(playing(), ["day birds", "leaves"]);
});

test("a named sound is asked of every window once and played here; it changes no bed", async () => {
  calls.length = 0; sent.length = 0;
  assert.equal(await B.line("far horn"), 'failed: "far horn" has no sound file yet: tell it in words alone');   // the one sound with no file picked
  assert.equal(sent.length, 0);
  assert.equal(await B.line("wolf howl"), "ok");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].beds.named.name, "wolf howl");
  assert.deepEqual(calls, [["start", `${A}named/howl.ogg`, 1, false, 0]]);
  assert.equal(wood.flags.world.soundBed, undefined);
  assert.equal((await B.hear({ name: "raven", id: "x" })).played, true);          // as another window hears it
  assert.equal((await B.hear({ name: "kazoo" })).skipped, "no such sound here");
  assert.deepEqual(B.state().heard.map((h) => h.name), ["wolf howl", "raven", "kazoo"]);
});

test("a people place: silence here (its own track plays), and only the rain when it rains, low under its roof", async () => {
  world.viewed = world.active = inn; fire("canvasReady");
  await settle();
  assert.deepEqual(playing(), []);
  await inn.setFlag("world", "weather", "thunderstorm");
  await settle();
  assert.deepEqual(B.state().playing.map((p) => [p.layer, p.level]), [["storm", 0.1925]]);
  await inn.unsetFlag("world", "weather");
});

test("arriving somewhere new takes the DM's word off the scene left behind (the table's window does it)", async () => {
  world.viewed = world.active = wood; fire("canvasReady");
  await B.line("shore");
  assert.deepEqual(wood.flags.world.soundBed, { bed: "shore" });
  world.viewed = world.active = bare; fire("updateScene", bare, { active: true }); fire("canvasReady");
  await settle();
  assert.equal(wood.flags.world.soundBed, undefined);
  assert.deepEqual(playing(), []);
  assert.equal(B.state().words, "none");
});

test("a PC's token aboard a boat on the map: water and timber; a voyage under way makes it the sea", async () => {
  const boat = { id: "b1", name: "River Barge", flags: {}, actor: { type: "vehicle", name: "River Barge", flags: { world: {} } } };
  const pc = { id: "t1", name: "Miri", flags: { world: { malusAboard: { craft: "b1" } } }, actor: { hasPlayerOwner: true } };
  const npc = { id: "t2", name: "Boatman", flags: { world: { malusAboard: { craft: "c1" } } }, actor: { hasPlayerOwner: false } };
  const cart = { id: "c1", name: "Cart", flags: {}, actor: { type: "vehicle", name: "Cart", flags: { world: {} } } };
  const river = scene("river", { soundscape: { mood: "river" } }, [boat, pc, npc, cart]);
  world.list.push(river); world.viewed = world.active = river; fire("canvasReady");
  await settle();
  assert.deepEqual(playing(), ["day birds", "river", "timber"]);
  boat.actor.flags.world.malusVoyage = { to: "somewhere" }; fire("updateActor", boat.actor, { flags: { world: { malusVoyage: {} } } });
  await settle();
  assert.deepEqual(playing(), ["timber", "waves", "wind"]);
  pc.flags.world = {}; fire("updateToken", pc, { flags: { world: { "-=malusAboard": null } } });
  await settle();
  assert.deepEqual(playing(), ["day birds", "river"]);
});

test("the world switch off: nothing plays, a line is refused, the plan is still told; on again, the bed comes back", async () => {
  world.viewed = world.active = wood; fire("canvasReady");
  await settle();
  settings.bedsOn = false; settings["reg:bedsOn"]?.onChange?.(); B.sync();
  await settle();
  assert.deepEqual(playing(), []);
  assert.equal(B.state().words, "wood by day: leaves, day birds");
  assert.equal((await B.planFor({ hour: 0, weather: "rain" })).words, "wood by night in rain: leaves, rain");
  assert.match(await B.line("cave"), /^refused: the world setting "Background sounds" is off/);
  assert.equal((await B.hear({ name: "bell" })).skipped, "Background sounds is off");
  assert.equal(B.statusPart(), " Background sounds: off.");
  settings.bedsOn = true; B.sync();
  await settle();
  assert.deepEqual(playing(), ["day birds", "leaves"]);
});

test("a file that is not on the PC is left out and said, the rest plays; a test's mute silences all", async () => {
  world.missing.add(`${A}beds/crickets.mp3`);
  world.time = 23 * 3600; fire("updateWorldTime");
  await settle();
  assert.deepEqual(playing(), ["leaves"]);
  assert.equal(B.statusPart(), " Sound bed: wood by night: leaves, crickets (not on this PC: crickets).");
  const d = await B.decode();
  assert.equal(d.find((x) => x.file === "beds/crickets.mp3").ok, false);
  assert.equal(d.find((x) => x.file === "beds/autumn-forest.mp3").seconds, 61);
  world.missing.clear();
  B.mute(true);
  await settle();
  assert.deepEqual(playing(), []);
  B.mute(false);
  world.time = 12 * 3600; fire("updateWorldTime");
  await settle();
  assert.deepEqual(playing(), ["day birds", "leaves"]);
});

test("a window whose sound is locked starts its bed at the first click", async () => {
  world.locked = true;
  world.viewed = world.active = inn; fire("canvasReady");
  await settle();
  world.viewed = world.active = wood; fire("canvasReady");
  await settle();
  assert.deepEqual(playing(), []);
  assert.equal(B.state().waiting, true);
  world.locked = false; unlock();
  await settle();
  assert.deepEqual(playing(), ["day birds", "leaves"]);
});

test("the sound board plays one thing in this window and stops the last", async () => {
  calls.length = 0;
  assert.equal(await B.board({ layer: "rain" }), `playing ${A.slice(0, 0)}beds/rain.ogg`);
  assert.equal(await B.board({ named: "bell" }), "playing pack/bell.ogg");
  assert.equal(calls.at(-1)[1], "modules/wfrp4e-sounds/sounds/prayer/pray_cast_1.ogg");   // straight out of the pack's folder
  assert.equal(await B.board({ stop: true }), "stopped");
  assert.equal(await B.board({ layer: "kazoo" }), "no such sound");
  assert.deepEqual(calls.map((c) => c[0]), ["start", "stop", "start", "stop"]);
});
