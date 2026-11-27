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
  return { run, flags, posts, time, fetch };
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

// status needs a scene, which the mock has none of: the lines status adds are read by themselves, with the world's
// bridge (fetch) or none (the bridge down)
const statusLines = (w, fetch = null) => new AsyncFunction("args", "scope", "game", "foundry", "fetch", "JournalEntry", "ui", "CONFIG", "Hooks",
  CODE.replace(/switch \(act\) \{[\s\S]*$/, "return adventureLines(args.j);"))({ j: { getFlag: (s, k) => w.flags[k] } }, {}, { user: { isGM: true }, time: w.time,
  scenes: { active: null }, journal: { getName: () => null } }, { utils: { deepClone: structuredClone } }, fetch, null, null, null, null);

test("the status line counts the days and the scenes visited", async () => {
  const w = world();
  await w.run({ action: "adventure", op: "start", slug: "The Mill" });
  await w.run({ action: "adventure", op: "scene", slug: "mill", id: "gate" });
  w.time.worldTime += 2 * DAY;
  const want = 'Adventure "The Mill" (mill): part 1 of 2, loaded to part 1 (the last part loaded), day 3 (started ' +
    w.flags.dmHelperAdventures.mill.startedOn + "); 1 of 2 scenes visited.";
  assert.deepEqual(await statusLines(w, w.fetch), [want]);
  // the bridge down: the journal's copy, without the pack's word on what is loaded next
  assert.deepEqual(await statusLines(w), [want.replace(" (the last part loaded)", "")]);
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

// ---------- long books by part (adventure loader Build 3): each part's clocks start the day the party reaches it
const SAGA = {
  slug: "saga", title: "The Saga", edition: "4e", kind: "book",
  parts: [{ n: 1, title: "One", file: "parts/01-one.md", loaded: true }, { n: 2, title: "Two", file: "parts/02-two.md", loaded: true },
    { n: 3, title: "Three", file: "parts/03-three.md", loaded: false }],
  scenes: [{ id: "gate", part: 1, place: "The Gate", file: "scenes/01-gate.md" }, { id: "hall", part: 2, place: "The Hall", file: "scenes/02-hall.md" }],
  clocks: [
    { name: "The gatekeeper", goal: "Bar the gate", source: "The Saga, p. 2", steps: [{ text: "Bars it", trace: "a beam", inDays: 1 }] },
    { name: "The steward", goal: "Empty the hall", source: "The Saga, p. 9", part: 2,
      steps: [{ text: "Sends the servants off", trace: "cold hearths", inDays: 0 }, { text: "Leaves", trace: "an empty chair", inDays: 3 }] },
  ],
};

test("start adds only the first part's clocks; part adds that part's, counted from the day it is reached, once", async () => {
  const w = world({ packs: [SAGA] });
  const start = await w.run({ action: "adventure", op: "start", slug: "saga" });
  assert.match(start, /Offstage clocks added, hidden from every player: c1 "The gatekeeper"\./);
  assert.match(start, /1 more clock\(s\) belong to later parts: each starts when adventure part moves there/);
  assert.doesNotMatch(start, /last part loaded/, "part 2 is loaded too");
  assert.equal(w.flags.dmHelperClocks.length, 1);
  w.time.worldTime += 5 * DAY;
  const two = await w.run({ action: "adventure", op: "part", slug: "saga", n: 2 });
  assert.match(two, /The Saga is at part 2 of 3: read parts\\02-two\.md/);
  assert.match(two, /Offstage clocks added, hidden from every player: c2 "The steward"/);
  assert.match(two, /Due today.*c2: Sends the servants off/);
  assert.match(two, /Part 2 is the last part loaded of 3: .*"load the next part".*Check Malus shows it yellow/);
  const c2 = w.flags.dmHelperClocks[1];
  assert.equal(c2.adventure, "saga");
  assert.equal(c2.adventurePart, 2);
  assert.equal(c2.start, w.flags.dmHelperClocks[0].start + 5, "counted from the day part 2 was reached");
  assert.deepEqual(c2.steps.map((s) => s.day - c2.start), [0, 3]);
  const v = w.flags.dmHelperAdventures.saga;
  assert.deepEqual(v.clockParts, [1, 2]);
  assert.deepEqual(v.clocks, ["c1", "c2"]);
  // back to part 1 and on to part 2 again: no clock twice
  await w.run({ action: "adventure", op: "part", slug: "saga", n: 1 });
  const again = await w.run({ action: "adventure", op: "part", slug: "saga", n: 2 });
  assert.doesNotMatch(again, /clocks added/);
  assert.equal(w.flags.dmHelperClocks.length, 2);
  // finish stops both parts' clocks
  const fin = await w.run({ action: "adventure", op: "finish", slug: "saga" });
  assert.match(fin, /Clocks stopped: c1 "The gatekeeper", c2 "The steward"/);
});

test("a part loaded since the start shows in list and status", async () => {
  const packs = [structuredClone(SAGA)];
  packs[0].parts[1].loaded = false;
  const w = world({ packs });
  const start = await w.run({ action: "adventure", op: "start", slug: "saga" });
  assert.match(start, /Part 1 is the last part loaded of 3/);
  assert.equal(w.flags.dmHelperAdventures.saga.loaded, 1);
  packs[0].parts[1].loaded = true;                  // "load the next part" came in between nights
  const before = structuredClone(w.flags);
  const list = await w.run({ action: "adventure", op: "list" });
  assert.match(list, /saga "The Saga": STARTED .*part 1 of 3; 3 part\(s\), loaded to part 2/);
  assert.deepEqual(w.flags, before, "list reads; it writes nothing to the journal");
  assert.equal(w.posts.at(-1).state.saga.state, "started");
  const [status] = await statusLines(w, w.fetch);
  assert.match(status, /part 1 of 3, loaded to part 2, day 1/);
  assert.doesNotMatch(status, /last part loaded/);
});
