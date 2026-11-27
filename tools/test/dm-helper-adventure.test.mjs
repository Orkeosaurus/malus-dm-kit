// Tests for the DM Helper's `adventure` action (adventure loader Build 1's table half, issue #55; brief
// project-files/briefs/adventure-loader.md, section 4). Run anywhere with Node 18+:  node --test tools/test/
// dm-helper.js is a macro body: it runs here as an async function with a small Foundry mock (one journal, the world
// clock, no scenes) and a fake bridge at fetch. Nothing reaches Foundry; the real check is the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CODE = readFileSync(path.join(ROOT, "dm-kit/foundry/dm-helper.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const DAY = 86400;

const PACK = {
  slug: "mill", title: "The Mill", edition: "4e", kind: "book",
  parts: [{ n: 1, title: "One", file: "parts/01-one.md", loaded: true }, { n: 2, title: "Two", file: "parts/02-two.md", loaded: false }],
  scenes: [{ id: "gate", part: 1, place: "The Old Mill", file: "scenes/01-gate.md" }, { id: "loft", part: 1, place: "", file: "scenes/02-loft.md" }],
  clocks: [{ name: "The miller", goal: "Grind the bones", source: "The Mill, p. 2",
    steps: [{ text: "Locks the gate", trace: "a bar across it", inDays: 0 }, { text: "Grinds", trace: "flour that smells wrong", inDays: 2 }] }],
};

function world({ packs = [PACK], mode } = {}) {
  const flags = {};
  const journal = {
    name: "DM Helper", pages: [],
    getFlag: (scope, key) => foundry.utils.deepClone(flags[key]),
    async update(u) {
      for (const [k, v] of Object.entries(u)) {
        const parts = k.replace(/^flags\.world\./, "").split(".");
        let o = flags;
        for (const p of parts.slice(0, -1)) o = (o[p] ??= {});
        o[parts.at(-1)] = foundry.utils.deepClone(v);
      }
    },
    async setFlag(scope, key, v) { flags[key] = foundry.utils.deepClone(v); },
  };
  const posts = [];
  const time = { worldTime: 10 * DAY + 8 * 3600 };
  const game = {
    user: { isGM: true }, time,
    scenes: { active: null, filter: () => [], get: () => null, find: () => null },
    journal: { getName: n => (n === "DM Helper" ? journal : null) },
    actors: Object.assign([], { contents: [], filter: () => [] }), users: [], combats: [], tables: { getName: () => null },
    packs: { get: () => null }, settings: { get: () => null },
  };
  const foundry = { utils: { deepClone: v => (v === undefined ? undefined : structuredClone(v)) } };
  const fetch = async (url, opts) => {
    if (opts?.method === "POST") { posts.push(JSON.parse(opts.body)); return { ok: true, json: async () => ({ ok: true }) }; }
    assert.match(url, mode === "tutorial" ? /mode=tutorial/ : /mode=campaign/);
    return { ok: true, json: async () => ({ packs: mode === "tutorial" ? [] : packs, state: {} }) };
  };
  const run = args => new AsyncFunction("args", "scope", "game", "foundry", "fetch", "JournalEntry", "ui", "CONFIG", "Hooks", CODE)(
    args, {}, game, foundry, fetch, { create: async () => journal }, { notifications: { info() {}, warn() {} } }, {}, { on() {}, once() {} });
  globalThis.DMHelperUpkeep ??= {};    // the module's helpers are not loaded here
  globalThis.MalusLights ??= {};
  return { run, flags, posts, time };
}

test("list shows each loaded pack, waiting, and tells the bridge", async () => {
  const w = world();
  const out = await w.run({ action: "adventure", op: "list" });
  assert.match(out, /mill "The Mill": waiting; 2 part\(s\), loaded to part 1; 2 scenes; 1 clock\(s\)/);
  assert.deepEqual(w.posts.at(-1), { mode: "campaign", state: {} });
});

test("start adds the pack's clocks hidden, says what is due today, and tells the bridge", async () => {
  const w = world();
  const out = await w.run({ action: "adventure", op: "start", slug: "mill" });
  assert.match(out, /Started "The Mill" on .* \(day 1\), part 1 of 2/);
  assert.match(out, /adventures\\mill\\outline\.md and parts\\01-one\.md/);
  assert.match(out, /Offstage clocks added, hidden from every player: c1 "The miller"/);
  assert.match(out, /Due today.*c1: Locks the gate/);
  const c = w.flags.dmHelperClocks[0];
  assert.equal(c.adventure, "mill");
  assert.equal(c.pace, "dates");
  assert.deepEqual(c.steps.map(s => s.day - c.start), [0, 2]);
  assert.equal(w.flags.dmHelperAdventures.mill.state, "started");
  assert.equal(w.posts.at(-1).state.mill.state, "started");
  assert.match(await w.run({ action: "adventure", op: "start", slug: "mill" }), /already started/);
});

test("the status line counts the days and the scenes visited", async () => {
  const w = world();
  await w.run({ action: "adventure", op: "start", slug: "The Mill" });
  await w.run({ action: "adventure", op: "scene", slug: "mill", id: "gate" });
  w.time.worldTime += 2 * DAY;
  const j = { getFlag: (s, k) => w.flags[k] };
  // status needs a scene, which the mock has none of: the line status adds is read by itself
  const lines = await new AsyncFunction("args", "scope", "game", "foundry", "fetch", "JournalEntry", "ui", "CONFIG", "Hooks",
    CODE.replace(/switch \(act\) \{[\s\S]*$/, "return adventureLines(args.j);"))({ j }, {}, { user: { isGM: true }, time: w.time,
    scenes: { active: null }, journal: { getName: () => null } }, { utils: { deepClone: structuredClone } }, null, null, null, null, null);
  assert.deepEqual(lines, ['Adventure "The Mill" (mill): part 1 of 2, loaded to part 1, day 3 (started ' +
    w.flags.dmHelperAdventures.mill.startedOn + "); 1 of 2 scenes visited."]);
});

test("part refuses a part not loaded; scene refuses an unknown id", async () => {
  const w = world();
  assert.match(await w.run({ action: "adventure", op: "part", slug: "mill", n: 2 }), /not started/);
  await w.run({ action: "adventure", op: "start", slug: "mill" });
  assert.match(await w.run({ action: "adventure", op: "part", slug: "mill", n: 2 }), /not loaded yet/);
  assert.match(await w.run({ action: "adventure", op: "part", slug: "mill", n: 9 }), /no part 9/);
  assert.match(await w.run({ action: "adventure", op: "scene", slug: "mill", id: "cellar" }), /no scene "cellar"; scenes: gate, loft/);
  assert.match(await w.run({ action: "adventure", op: "scene", slug: "mill", id: "loft" }), /marked visited \(1 of 2\)/);
  assert.deepEqual(w.posts.at(-1).state.mill.visited, ["loft"]);
});

test("finish stops its running clocks, leaves others, and takes it out of the reading", async () => {
  const w = world();
  await w.run({ action: "offstage", op: "add", name: "Someone else", goal: "g", source: "campaign plan", size: 4 });
  await w.run({ action: "adventure", op: "start", slug: "mill" });
  const out = await w.run({ action: "adventure", op: "finish", slug: "mill" });
  assert.match(out, /Clocks stopped: c2 "The miller"/);
  assert.match(out, /maps, sheets and cards stay/);
  const [other, mine] = w.flags.dmHelperClocks;
  assert.equal(other.finished, false);
  assert.equal(mine.finished, true);
  assert.equal(mine.stopped, true);
  assert.equal(w.posts.at(-1).state.mill.state, "finished");
  assert.match(await w.run({ action: "adventure", op: "start", slug: "mill" }), /was finished .* ask Dustin/);
});

test("offstage add still works after the clock maker moved out", async () => {
  const w = world();
  assert.match(await w.run({ action: "offstage", op: "add", name: "A", goal: "g" }), /needs source/);
  assert.match(await w.run({ action: "offstage", op: "add", name: "A", goal: "g", source: "s", steps: [{ text: "x", trace: "y" }] }), /added c1 "A"/);
});

test("the sandbox has no packs", async () => {
  const w = world({ mode: "tutorial" });
  assert.match(await w.run({ action: "adventure", op: "list", space: "sandbox" }), /never loaded there/);
});

test("an unknown adventure lists the loaded ones", async () => {
  const w = world();
  assert.match(await w.run({ action: "adventure", op: "start", slug: "bog" }), /no loaded adventure "bog"; loaded: mill "The Mill"/);
});
