// Tests for the sandbox/campaign date switch in malus-narrator/space.js (thread "Finish the test sandbox in the
// repo", 2026-11-19): each space keeps its own date and weather (Simple Weather's world settings), and while a
// jump lasts the weather module's weather cards are held. Its "Overwrite existing forecasts?" prompt is answered No on
// every GM window at any time (thread "Stop the overwrite weather prompt", 2026-11-26). Run anywhere with Node 18+:  node --test tools/test/
// Foundry is a mock with only what space.js touches; the real check is the PC step (test-sandbox.mjs check).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SPACE = pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/space.js")).href;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));

class Doc {
  constructor(name, flags = {}) { this.name = name; this.flags = { world: clone(flags) }; }
  getFlag(scope, k) { return this.flags[scope]?.[k]; }
  async setFlag(scope, k, v) { (this.flags[scope] ??= {})[k] = clone(v); }
  async unsetFlag(scope, k) { delete this.flags[scope]?.[k]; }
}

let n = 0;
async function setup({ sandboxActive = false, campFlags = {}, sandFlags = {}, weather = {}, time = 1000, userName = "Table GM" } = {}) {
  const hooks = {};
  const settings = new Map(Object.entries({ "simple-weather.lastWeatherData": "campaign rain", "simple-weather.forecasts": { day1: "campaign" }, ...weather }));
  const camp = new Doc("DM Helper", campFlags), sand = new Doc("DM Helper (Sandbox)", sandFlags);
  const scene = { active: true, getFlag: (s, k) => (s === "world" && k === "tutorial" ? sandboxActive : undefined) };
  const timeSets = [];
  globalThis.foundry = { utils: { deepClone: clone } };
  globalThis.ui = { notifications: { error() {}, warn() {} } };
  globalThis.Hooks = {
    on(ev, fn) { (hooks[ev] ??= []).push(fn); },
    call(ev, ...a) { for (const fn of hooks[ev] ?? []) if (fn(...a) === false) return false; return true; },
  };
  globalThis.JournalEntry = { async create(d) { throw new Error("no journal should be made here: " + d.name); } };
  globalThis.game = {
    user: { isGM: true, name: userName },
    users: Object.assign([{ active: true, isGM: true, name: "Dustin", isSelf: true }], { activeGM: null }),
    journal: { getName: (x) => (x === camp.name ? camp : x === sand.name ? sand : null) },
    scenes: { get active() { return scene; } },
    settings: {
      settings: { has: (k) => settings.has(k) },
      get: (ns, k) => clone(settings.get(`${ns}.${k}`)),
      async set(ns, k, v) { settings.set(`${ns}.${k}`, clone(v)); },
    },
    time: { worldTime: time, async set(t) { timeSets.push(t); this.worldTime = t; } },
  };
  delete globalThis.MalusSpace;
  const mod = await import(`${SPACE}?n=${n++}`);
  mod.initSpace();
  return { mod, hooks, settings, camp, sand, scene, timeSets, setActive: (v) => { sandboxActive = v; } };
}

test("campaign to sandbox: the campaign's date and weather are parked, the sandbox's put in", async () => {
  const t = await setup({ sandboxActive: true, time: 1000,
    sandFlags: { sandboxTime: { t: 5000, weather: [{ ns: "simple-weather", key: "lastWeatherData", value: "sandbox sun" }, { ns: "simple-weather", key: "forecasts", value: { day1: "sandbox" } }] } } });
  const did = await t.mod.reconcile("test");
  assert.match(did, /campaign date parked/);
  assert.equal(game.time.worldTime, 5000);
  const parked = t.camp.getFlag("world", "dmHelperParked");
  assert.equal(parked.t, 1000);
  assert.deepEqual(parked.weather.map((w) => [w.key, w.value]), [["lastWeatherData", "campaign rain"], ["forecasts", { day1: "campaign" }]]);
  assert.ok(parked.jumpUntil > Date.now(), "the jump is marked for the other GM clients");
  assert.equal(t.settings.get("simple-weather.lastWeatherData"), "sandbox sun");
  assert.deepEqual(t.settings.get("simple-weather.forecasts"), { day1: "sandbox" });
});

test("sandbox to campaign: the campaign's own date and weather come back, an old single parked weather too", async () => {
  const t = await setup({ sandboxActive: false, time: 5000, weather: { "simple-weather.lastWeatherData": "sandbox sun" },
    campFlags: { dmHelperParked: { t: 1000, weather: { ns: "simple-weather", key: "lastWeatherData", value: "campaign rain" } } } });
  const did = await t.mod.reconcile("test");
  assert.match(did, /campaign date restored/);
  assert.equal(game.time.worldTime, 1000);
  assert.equal(t.camp.getFlag("world", "dmHelperParked"), undefined);
  assert.equal(t.settings.get("simple-weather.lastWeatherData"), "campaign rain");
  const st = t.sand.getFlag("world", "sandboxTime");
  assert.equal(st.t, 5000);
  assert.equal(st.weather.find((w) => w.key === "lastWeatherData").value, "sandbox sun");
});

test("while a jump lasts, weather cards are held and other chat is not", async () => {
  const t = await setup({ sandboxActive: true, sandFlags: { sandboxTime: { t: 5000 } } });
  const card = { speaker: { alias: "Simple Weather" }, content: "<b>Today's Weather</b>: rain", flags: {} };
  const talk = { speaker: { alias: "Dustin" }, content: "hello", flags: {} };
  const story = { speaker: { alias: "The DM" }, content: "The weather turns foul as you cross the yard.", flags: {} };
  assert.equal(Hooks.call("preCreateChatMessage", card), true, "no jump yet: the card goes through");
  t.mod.markJump(500);
  assert.equal(Hooks.call("preCreateChatMessage", card), false);
  assert.equal(Hooks.call("preCreateChatMessage", talk), true);
  assert.equal(Hooks.call("preCreateChatMessage", story), true, "the DM's own words about weather are never held");
  assert.equal(Hooks.call("preCreateChatMessage", { speaker: { alias: "Gamemaster" }, content: "x", flags: { "simple-weather": { day: 1 } } }), false);
  await sleep(600);
  assert.equal(Hooks.call("preCreateChatMessage", card), true, "after the jump the cards go through again");
});

test("another GM client's jump counts here too (the flag's jumpUntil)", async () => {
  const t = await setup({ campFlags: { dmHelperParked: { t: 1000, jumpUntil: Date.now() + 5000 } } });
  assert.equal(globalThis.MalusSpace.jumping, true);
  await t.camp.setFlag("world", "dmHelperParked", { t: 1000, jumpUntil: Date.now() - 1 });
  assert.equal(globalThis.MalusSpace.jumping, false);
});

test("the forecast prompt is answered No on the table GM's window at any time, and only that prompt", async () => {
  const t = await setup();
  const dialog = (title) => {
    const clicked = [];
    const no = { click: () => clicked.push("no") };
    const el = { textContent: `${title} Yes No`, querySelector: (sel) => (sel.includes('data-action="no"') ? no : null) };
    return { app: { options: { window: { title } }, close: () => clicked.push("closed") }, el, clicked };
  };
  const a = dialog("Overwrite existing forecasts?");
  Hooks.call("renderDialogV2", a.app, a.el);
  await sleep(80);
  assert.deepEqual(a.clicked, ["no"], "no jump (a pass of several days): still answered No, as a one-day step would");
  t.mod.markJump(2000);
  const b = dialog("Overwrite existing forecasts?");
  Hooks.call("renderDialogV2", b.app, b.el);
  const c = dialog("Add Basic Skills?");
  Hooks.call("renderDialogV2", c.app, c.el);
  await sleep(80);
  assert.deepEqual(b.clicked, ["no"]);
  assert.deepEqual(c.clicked, [], "only the forecast prompt");
});

const forecastDialog = (title) => {
  const clicked = [];
  const no = { click: () => clicked.push("no") };
  const el = { textContent: `${title} Yes No`, querySelector: (sel) => (sel.includes('data-action="no"') ? no : null) };
  return { app: { options: { window: { title } }, close: () => clicked.push("closed") }, el, clicked };
};

test("on the hidden Claude login the forecast prompt is answered No at any time, once, whichever render hooks fire", async () => {
  const t = await setup({ userName: "Claude" });
  assert.equal(globalThis.MalusSpace.jumping, false, "no jump");
  const a = forecastDialog("Overwrite existing forecasts?");
  for (const h of ["renderDialogV2", "renderApplicationV2"]) Hooks.call(h, a.app, a.el);   // a DialogV2 fires both
  const b = forecastDialog("Add Basic Skills?");
  Hooks.call("renderApplicationV2", b.app, b.el);
  await sleep(80);
  assert.deepEqual(a.clicked, ["no"], "answered once");
  assert.deepEqual(b.clicked, [], "only the forecast prompt");
});

test("a forecast prompt from an ApplicationV2 that is not a DialogV2 is answered too during a jump", async () => {
  const t = await setup();
  t.mod.markJump(2000);
  const a = forecastDialog("Overwrite existing forecasts?");
  Hooks.call("renderApplicationV2", a.app, a.el);
  await sleep(80);
  assert.deepEqual(a.clicked, ["no"]);
});
