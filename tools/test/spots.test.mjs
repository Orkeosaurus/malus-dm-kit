// Tests for malus-narrator/spots.js with beds.js (background sounds #174, Build 3): in one window, when a sound at a
// spot on the map is heard, and what the bed then leaves out. Foundry's AmbientSound is a mock with the parts of
// Foundry 14.370's that count here (isAudible, a source set up from it); the real one is the PC step's.
//   node --test tools/test/
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (f) => JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry", f), "utf8"));
const FILES = { "sound-beds.json": read("sound-beds.json"), "soundscape-moods.json": read("soundscape-moods.json") };
const settle = () => new Promise((r) => setTimeout(r, 380));

const hooks = {}, fire = (h, ...a) => { for (const fn of hooks[h] ?? []) fn(...a); };
globalThis.Hooks = { on: (h, fn) => { (hooks[h] ??= []).push(fn); } };
class Base {                                    // Foundry's placeable: heard unless hidden; its source is set up from that
  constructor(doc) { this.document = doc; this.set = 0; }
  get isAudible() { return !this.document.hidden; }
  initializeSoundSource() { this.source = { data: { disabled: !this.isAudible } }; this.set++; }
}
globalThis.CONFIG = { AmbientSound: { objectClass: Base } };
const settings = { bedsOn: true };
const camp = { id: "camp", name: "camp", dimensions: { size: 100 }, tokens: [], flags: { world: { soundscape: { mood: "campfire" } } },
  getFlag: (s, k) => camp.flags[s]?.[k] ?? null };
const spot = (kind, x, y, more = {}) => ({ id: `${kind}${x}`, x, y, parent: camp, flags: { world: { sceneMaker: { spot: kind, ...more } } } });
camp.sounds = [spot("campfire", 504, 504, { fire: true }), spot("river", 1504, 504), { id: "theirs", x: 1, y: 1, parent: camp, flags: {} }];
camp.lights = [{ x: 500, y: 500, hidden: false, config: { dim: 12, bright: 4 }, flags: { world: { sceneMaker: { made: true } } } }];
globalThis.game = { user: { id: "u1", name: "Riki", isGM: false, active: true }, users: [], world: { id: "malus" }, time: { worldTime: 12 * 3600 },
  settings: { get: (m, k) => settings[k], register: () => {} }, scenes: { viewed: camp, active: camp, [Symbol.iterator]: () => [camp][Symbol.iterator]() }, socket: { on: () => {}, emit: () => {} } };
const audio = { locked: () => false, unlocked: async () => {}, start: async (src) => ({ src }), level() {}, stop: async () => {}, decode: async () => ({ ok: true }) };

const B = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/beds.js")).href);
B.registerBedsSettings();                      // init: Foundry's class for the map's sounds is ours from here
const placeables = camp.sounds.map((d) => { const p = new CONFIG.AmbientSound.objectClass(d); p.initializeSoundSource(); return p; });
globalThis.canvas = { scene: camp, sounds: { placeables } };
B.initBeds({ audio, json: async (name) => FILES[name] });
const heard = () => placeables.filter((p) => !p.source.data.disabled).map((p) => p.document.id);
const layers = () => B.state().plan.layers.map((l) => l.layer);
const hears = (n) => fire("soundsRefresh", canvas.sounds, Array(n).fill({ x: 0, y: 0, elevation: 0 }));
after(() => setTimeout(() => process.exit(process.exitCode ?? 0), 50));

test("with a token to hear by, the map's own fire is heard and the bed leaves its fire out; with none, the bed keeps it", async () => {
  await settle();
  assert.equal(B.state().plan.bed, "camp");
  assert.ok(layers().includes("campfire"), "no token yet: the bed's own fire");
  hears(1); await settle();
  assert.deepEqual([layers().includes("campfire"), B.state().plan.covered], [false, ["campfire"]]);
  assert.deepEqual(heard(), ["campfire504", "river1504", "theirs"]);
  assert.deepEqual(MalusSpots.state().spots.map((s) => [s.kind, s.heard]), [["campfire", true], ["river", true]]);
});

test("a fire put out falls silent, and lit again it is heard; the river and a sound that is not ours go on untouched", async () => {
  const set = placeables.map((p) => p.set);
  camp.lights[0].hidden = true; fire("updateAmbientLight", camp.lights[0], { hidden: true }); await settle();
  assert.deepEqual(heard(), ["river1504", "theirs"]);
  hears(0); await settle();
  assert.equal(layers().includes("campfire"), false, "a window that hears no map does not go on hearing the fire that is out");
  camp.lights[0].hidden = false; fire("updateAmbientLight", camp.lights[0], { hidden: false }); hears(1); await settle();
  assert.deepEqual(heard(), ["campfire504", "river1504", "theirs"]);
  assert.deepEqual(placeables.map((p, i) => p.set - set[i]), [2, 0, 0]);
});

test("the switch, a test's mute and the DM's sound off silence ours alone; the PC step's trial hears them all the same", async () => {
  settings.bedsOn = false; B.sync(); await settle();
  assert.deepEqual(heard(), ["theirs"]);
  MalusSpots.trial(true);
  assert.deepEqual(heard(), ["campfire504", "river1504", "theirs"]);
  MalusSpots.trial(false);
  assert.deepEqual(heard(), ["theirs"]);
  settings.bedsOn = true; B.mute(true); await settle();
  assert.deepEqual(heard(), ["theirs"]);
  B.mute(false); camp.flags.world.soundBed = { off: true }; fire("updateScene", camp, { flags: { world: { soundBed: { off: true } } } }); await settle();
  assert.deepEqual(heard(), ["theirs"]);
  delete camp.flags.world.soundBed; fire("updateScene", camp, { flags: { world: { "-=soundBed": null } } }); await settle();
  assert.deepEqual(heard(), ["campfire504", "river1504", "theirs"]);
});
