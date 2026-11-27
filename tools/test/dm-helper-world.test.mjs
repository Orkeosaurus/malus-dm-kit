// Tests for the DM Helper's side of the world timeline (world timeline Build 1, engine half, #30): the day engine asks
// the world for each stretch of days, also when no clock, wage or dated account has work; a jump of more than 400 days
// still catches the world up; tick's test run leaves the world alone; the `world` action passes its args to world.js;
// status gains the world's line. Runs dm-kit/foundry/dm-helper.js (a macro body) on a small mock of the Foundry globals,
// with a stand-in for globalThis.MalusWorld that records what it was asked. Node 18+:  node --test tools/test/
// The real check is dm-kit/build-test/world-timeline/ in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = readFileSync(path.join(ROOT, "dm-kit/foundry/dm-helper.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const macro = new AsyncFunction("args", "scope", SRC);
const deep = (o) => (o === undefined ? o : structuredClone(o));

function world(day) {
  const flags = {};
  const j = {
    name: "DM Helper", pages: [], getFlag: (s, k) => deep(flags[k]),
    async setFlag(s, k, v) { flags[k] = deep(v); }, async unsetFlag(s, k) { delete flags[k]; },
    async update(u) { for (const [k, v] of Object.entries(u)) { const m = k.match(/^flags\.world\.(\w+)$/); if (m) flags[m[1]] = deep(v); } },
  };
  const list = (xs) => Object.assign(xs, { get: (id) => xs.find((x) => x.id === id), getName: (n) => xs.find((x) => x.name === n),
    contents: xs, find: Array.prototype.find.bind(xs), filter: Array.prototype.filter.bind(xs), some: Array.prototype.some.bind(xs) });
  globalThis.game = {
    user: { isGM: true, id: "gm", name: "Gamemaster" }, users: list([]), actors: list([]), scenes: list([]), combats: list([]),
    journal: list([j]), time: { worldTime: day * 86400 + 3600 * 12, async advance(s) { this.worldTime += s; } },
    i18n: { localize: (s) => s }, settings: { get: () => null }, folders: list([]), paused: false,
  };
  globalThis.foundry = { utils: { deepClone: deep, mergeObject: (a, b) => ({ ...a, ...b }), setProperty() {}, hasProperty: () => false } };
  globalThis.JournalEntry = { create: async () => j };
  const asked = [];
  globalThis.MalusWorld = {
    async days(space, from, to) { asked.push({ days: [space, from, to] }); return [`World news (e-x, from ${from} to ${to})`]; },
    async statusLine(space) { asked.push({ status: space }); return "World: 2 news items here not yet heard by the party (world {op: \"news\"})."; },
    async act(space, args) { asked.push({ act: [space, args] }); return `asked ${args.op}`; },
  };
  return { flags, asked, run: (args) => macro(args, args), at: (d) => { game.time.worldTime = d * 86400 + 3600 * 12; } };
}

test("tick: the world is asked for the days a hand move covered, though no clock or wage has work", async () => {
  const w = world(100);
  w.flags.dmHelperTime = { lastDay: 100, S: 86400, off: 0 };
  w.at(103);
  const out = await w.run({ action: "tick" });
  assert.deepEqual(w.asked, [{ days: ["campaign", 100, 103] }]);
  assert.equal(out, "World news (e-x, from 100 to 103)");
  assert.equal(w.flags.dmHelperTime.lastDay, 103, "each day is done once");
  assert.equal(await w.run({ action: "tick" }), "", "nothing more on the same day");
  assert.equal(w.asked.length, 1);
});

test("tick: a jump of more than 400 days skips clocks and wages but catches the world up", async () => {
  const w = world(100);
  w.flags.dmHelperTime = { lastDay: 100, S: 86400, off: 0 };
  w.at(1100);
  const out = await w.run({ action: "tick" });
  assert.match(out, /^Time jumped 1000 days to day 1100\. That is more than 400/);
  assert.match(out, /\nWorld news \(e-x, from 100 to 1100\)$/);
  assert.deepEqual(w.asked, [{ days: ["campaign", 100, 1100] }]);
});

test("tick's test run with forced dice leaves the world alone", async () => {
  const w = world(100);
  await w.run({ action: "offstage", op: "add", name: "A made-up band", goal: "x", source: "test", pace: "manual", steps: [{ text: "a step" }] });
  w.asked.length = 0;
  await w.run({ action: "tick", test: true, days: 3, rolls: [1, 1, 1] });
  assert.deepEqual(w.asked, []);
});

test("pass: the world's lines come with the clock's, after them", async () => {
  const w = world(100);
  await w.run({ action: "offstage", op: "add", name: "A made-up band", goal: "x", source: "test", pace: "every", every: 1,
    steps: [{ text: "first step" }, { text: "second step" }, { text: "third step" }] });
  w.asked.length = 0;
  const out = await w.run({ action: "pass", days: 2 });
  const lines = out.split("\n");
  assert.match(lines[0], /^Now /);
  const k = lines.findIndex((l) => l.startsWith("World news"));
  assert.ok(k > 0 && lines.slice(1, k).some((l) => /Offstage "A made-up band"/.test(l)), out);
  assert.deepEqual(w.asked, [{ days: ["campaign", 100, 102] }]);
});

test("world: the action's args go to world.js for this space, without action and space", async () => {
  const w = world(100);
  assert.equal(await w.run({ action: "world", op: "history", place: "Aldorf", space: "campaign" }), "asked history");
  assert.deepEqual(w.asked, [{ act: ["campaign", { op: "history", place: "Aldorf" }] }]);
  assert.equal(w.flags.dmHelperTime.lastDay, 100, "the day marker is set, so a hand move reaches the world");
  delete globalThis.MalusWorld;
  assert.match(await w.run({ action: "world", op: "news" }), /^World timeline: not loaded/);
});
