// Tests for malus-narrator/welcome-quiet.js (thread "Stop the isometric popup on load", 2026-11-20):
// Isometric Perspective's "Show Welcome Screen" goes off in every window before "ready".
// Foundry's game object is a small mock; the real check is dm-kit/build-test/welcome-quiet/test-welcome-quiet.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FILE = pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/welcome-quiet.js")).href;
const KEY = "isometric-perspective.showWelcome";

function fakeGame({ isGM = true, active = true, registered = true, show = true, failSet = false, failGet = false } = {}) {
  const values = new Map([[KEY, show]]);
  const sets = [];
  return {
    sets,
    user: { name: isGM ? "Gamemaster" : "Dustin (Player)", isGM },
    modules: new Map([["isometric-perspective", { active }]]),
    settings: {
      settings: new Map(registered ? [[KEY, {}]] : []),
      get: (ns, key) => { if (failGet) throw new Error("not registered"); return values.get(`${ns}.${key}`); },
      set: async (ns, key, v) => { if (failSet) throw new Error("no"); sets.push([`${ns}.${key}`, v]); values.set(`${ns}.${key}`, v); return v; },
    },
  };
}

const hooks = [];
globalThis.Hooks = { once: (name, fn) => hooks.push([name, fn]) };
const { quietWelcomes, welcomesOn, WELCOMES } = await import(FILE);
const quietLog = console.log;
const hushed = async (fn) => { console.log = () => {}; try { return await fn(); } finally { console.log = quietLog; } };

test("it registers on setup, which runs after the module's init and before its ready", () => {
  assert.deepEqual(hooks.map(([n]) => n), ["setup"]);
});

test("Isometric Perspective's welcome window is on the list, by its real setting key", () => {
  assert.ok(WELCOMES.some((w) => `${w.module}.${w.setting}` === KEY));
});

test("the Gamemaster window and a player's window both get it turned off", async () => {
  for (const g of [fakeGame(), fakeGame({ isGM: false })]) {
    assert.deepEqual(await hushed(() => quietWelcomes(g)), ["Isometric Perspective"]);
    assert.deepEqual(g.sets, [[KEY, false]]);
    assert.deepEqual(welcomesOn(g), []);
  }
});

test("the setting's default (undefined before a first save) counts as on", async () => {
  const g = fakeGame({ show: undefined });
  assert.deepEqual(await hushed(() => quietWelcomes(g)), ["Isometric Perspective"]);
});

test("a disabled module, a missing setting and an already quiet window change nothing", async () => {
  for (const g of [fakeGame({ active: false }), fakeGame({ registered: false }), fakeGame({ show: false }), fakeGame({ failGet: true })]) {
    assert.deepEqual(welcomesOn(g), []);
    assert.deepEqual(await quietWelcomes(g), []);
    assert.deepEqual(g.sets, []);
  }
});

test("a failing settings write is a warning, not an error that stops the narrator", async () => {
  const g = fakeGame({ failSet: true });
  const warn = console.warn; console.warn = () => {};
  try { assert.deepEqual(await quietWelcomes(g), []); } finally { console.warn = warn; }
});

test("it leaves a marker the Foundry test reads", async () => {
  await hushed(() => quietWelcomes(fakeGame()));
  assert.deepEqual(globalThis.MalusWelcomeQuiet.off, ["Isometric Perspective"]);
});

test("no game object (not Foundry) is no change", async () => {
  assert.deepEqual(welcomesOn(undefined), []);
  assert.deepEqual(await quietWelcomes(undefined), []);
});
