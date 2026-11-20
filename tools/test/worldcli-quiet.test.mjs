// Tests for malus-narrator/worldcli-quiet.js (World CLI build, decision 11, 2026-11-20): World
// CLI's "Connect automatically" goes off in every GM window but the hidden Claude login.
// Foundry's game object is a small mock; the real check is the PC step's trial (check 4).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FILE = pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/worldcli-quiet.js")).href;

function fakeGame({ name = "Gamemaster", isGM = true, active = true, registered = true, autoConnect = true, failSet = false } = {}) {
  const values = new Map([["fvtt-world-cli.autoConnect", autoConnect]]);
  const sets = [];
  return {
    sets,
    user: { name, isGM },
    modules: new Map([["fvtt-world-cli", { active }]]),
    settings: {
      settings: new Map(registered ? [["fvtt-world-cli.autoConnect", {}]] : []),
      get: (ns, key) => values.get(`${ns}.${key}`),
      set: async (ns, key, v) => { if (failSet) throw new Error("no"); sets.push([`${ns}.${key}`, v]); values.set(`${ns}.${key}`, v); return v; },
    },
  };
}

const hooks = [];
globalThis.Hooks = { once: (name, fn) => hooks.push([name, fn]) };
const { quietWorldCli, shouldQuiet } = await import(FILE);
const quietLog = console.log;

test("it registers on setup, which runs after World CLI's init and before its ready", () => {
  assert.deepEqual(hooks.map(([n]) => n), ["setup"]);
});

test("Dustin's Gamemaster window: Connect automatically goes off", async () => {
  const g = fakeGame();
  console.log = () => {};
  try { assert.equal(await quietWorldCli(g), true); } finally { console.log = quietLog; }
  assert.deepEqual(g.sets, [["fvtt-world-cli.autoConnect", false]]);
});

test("the hidden Claude login is left alone", async () => {
  const g = fakeGame({ name: "Claude" });
  assert.equal(await quietWorldCli(g), false);
  assert.deepEqual(g.sets, []);
});

test("players, a disabled World CLI and an already quiet window change nothing", async () => {
  for (const g of [fakeGame({ isGM: false }), fakeGame({ active: false }), fakeGame({ registered: false }), fakeGame({ autoConnect: false })]) {
    assert.equal(shouldQuiet(g), false);
    assert.equal(await quietWorldCli(g), false);
    assert.deepEqual(g.sets, []);
  }
});

test("a failing settings write is a warning, not an error that stops the narrator", async () => {
  const g = fakeGame({ failSet: true });
  const warn = console.warn; console.warn = () => {};
  try { assert.equal(await quietWorldCli(g), false); } finally { console.warn = warn; }
});

test("no game object (not Foundry) is no change", async () => {
  assert.equal(shouldQuiet(undefined), false);
});
