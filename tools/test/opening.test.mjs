// Tests for malus-narrator/opening.js, the session opening's table side (issue #27, brief
// project-files/briefs/session-opening.md): the title card once per id, also after a reload, and the theme's
// start and end through the soundscape. The theme inside the score (what wins on layer 1, the fade, empty
// tracks): tools/test/score.test.mjs. The bridge side: dm-kit/panel/test_opening.py. Run: node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FILE = pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/opening.js")).href;
const op = await import(FILE);

const OPENING = { id: "op-1", recap: "recap-2026-11-14", card: { title: "Session 4", text: "Previously: Ashes at the mill", seconds: 5 }, theme: true, speaking: false };
const st = (mode, opening = null) => ({ mode, opening });

// ---------- the pure step ----------
test("a new opening: the card, then the theme; the same id again does nothing", () => {
  let { mem, acts } = op.step(op.fresh(), st("campaign", OPENING), 1000);
  assert.deepEqual(acts, [{ do: "card", card: OPENING.card }, { do: "theme", id: "op-1" }]);
  assert.deepEqual(mem.live, { id: "op-1", mode: "campaign", at: 1000 });
  ({ mem, acts } = op.step(mem, st("campaign", { ...OPENING, speaking: true }), 2500));
  assert.deepEqual(acts, [], "the next poll, the words now speaking: nothing new");
  assert.equal(mem.live.at, 2500);
});

test("it leaves the state: the theme ends; a later state with the same id shows nothing again", () => {
  let { mem } = op.step(op.fresh(), st("campaign", OPENING), 0);
  let acts;
  ({ mem, acts } = op.step(mem, st("campaign"), 30e3));
  assert.deepEqual(acts, [{ do: "end", id: "op-1" }]);
  assert.equal(mem.live, null);
  ({ mem, acts } = op.step(mem, st("campaign", OPENING), 31e3));
  assert.deepEqual(acts, [], "once per id");
  ({ mem, acts } = op.step(mem, st("campaign"), 32e3));
  assert.deepEqual(acts, [], "nothing to end");
});

test("another mode's state changes nothing; no state of its mode for two minutes ends it", () => {
  let { mem } = op.step(op.fresh(), st("tutorial", OPENING), 0);
  let acts;
  ({ mem, acts } = op.step(mem, st("campaign"), 10e3));
  assert.deepEqual(acts, [], "the campaign's state says nothing of the sandbox's opening");
  ({ mem, acts } = op.step(mem, null, 100e3));
  assert.deepEqual(acts, []);
  ({ mem, acts } = op.step(mem, null, 121e3));
  assert.deepEqual(acts, [{ do: "end", id: "op-1" }], "the bridge went quiet: the theme doesn't play on");
  assert.equal(mem.live, null);
});

test("a second opening in its place ends the first and starts its own; no theme flag, no theme", () => {
  let { mem } = op.step(op.fresh(), st("campaign", OPENING), 0);
  let acts;
  ({ mem, acts } = op.step(mem, st("campaign", { ...OPENING, id: "op-2", theme: false }), 5e3));
  assert.deepEqual(acts, [{ do: "end", id: "op-1" }, { do: "card", card: OPENING.card }]);
  assert.equal(mem.live.id, "op-2");
});

test("the PC test's own track (POST /opening tracks) rides along to the theme", () => {
  const { acts } = op.step(op.fresh(), st("tutorial", { ...OPENING, tracks: ["AAAAAAAAAAA"] }), 0);
  assert.deepEqual(acts[1], { do: "theme", id: "op-1", tracks: ["AAAAAAAAAAA"] });
});

test("the ids remembered stay few", () => {
  let mem = op.fresh();
  for (let i = 0; i < 30; i++) mem = op.step(mem, st("campaign", { ...OPENING, id: `op-${i}` }), i).mem;
  assert.equal(mem.seen.length, 20);
  assert.equal(mem.seen.at(-1), "op-29");
});

test("the card: the DM Tools macro's Scene Transitions options, its own seconds, the words escaped", () => {
  const o = op.cardOptions({ title: "Session 4", text: "Previously: <b>Ashes</b> & smoke", seconds: 7 });
  assert.equal(o.content, '<h1 style="font-family:serif">Session 4</h1><p>Previously: &lt;b&gt;Ashes&lt;/b&gt; &amp; smoke</p>');
  assert.equal(o.delay, 7000);
  assert.deepEqual({ ...o, content: null, delay: null }, { content: null, delay: null, bgImg: "", bgColor: "#000000", fontColor: "#e8dcc0",
    fontSize: "28px", fadeIn: 800, fadeOut: 800, skippable: true, gmHide: false, showUI: false });
  assert.equal(op.cardOptions({ title: "Previously" }).delay, 5000, "no seconds: five");
  assert.equal(op.cardOptions({ title: "Previously" }).content, '<h1 style="font-family:serif">Previously</h1>');
});

// ---------- in Foundry (mocks) ----------
function foundry({ table = true, transitions = true } = {}) {
  const hooks = {}, cards = [], asked = [];
  const store = globalThis.__openingStore ??= new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const me = { id: "uGM", name: "Gamemaster", isGM: true, active: true, isSelf: table };
  const other = { id: "uC", name: "Claude", isGM: true, active: true, isSelf: !table };
  globalThis.game = {
    users: { find: (f) => [me, other].find(f), activeGM: me },
    modules: { get: (k) => (k === "scene-transitions" && transitions ? { active: true, api: { macro: (o, all) => cards.push({ o, all }) } } : null) },
  };
  globalThis.Hooks = { on: (n, fn) => (hooks[n] ??= []).push(fn) };
  globalThis.MalusSoundscape = { handle: async (a) => { asked.push(a); return "ok"; } };
  const fire = async (s) => { for (const fn of hooks.malusState ?? []) fn(s); await new Promise((r) => setTimeout(r, 0)); };
  return { hooks, cards, asked, fire };
}
async function load(tag) {
  const m = await import(`${FILE}?${tag}`);                 // a fresh module: a window loaded anew
  const si = globalThis.setInterval;
  globalThis.setInterval = () => 0;
  try { m.initOpening(); } finally { globalThis.setInterval = si; }
  return m;
}

test("in Foundry: the table window shows one card for everyone and starts the theme; the end ends it", async () => {
  globalThis.__openingStore = new Map();
  const t = foundry();
  await load("a");
  await t.fire(st("campaign", OPENING));
  await t.fire(st("campaign", OPENING));
  assert.equal(t.cards.length, 1, "one card");
  assert.equal(t.cards[0].all, true, "for everyone");
  assert.match(t.cards[0].o.content, /Session 4.*Previously: Ashes at the mill/);
  assert.deepEqual(t.asked, [{ op: "score", opening: "op-1", start: true }]);
  await t.fire(st("campaign"));
  assert.deepEqual(t.asked.at(-1), { op: "score", opening: "op-1", end: true });
  assert.match(globalThis.MalusOpening.trail().join("\n"), /card "Session 4"[\s\S]*theme op-1: ok[\s\S]*end op-1: ok/);
});

test("in Foundry: after a reload (F5) the same opening shows no card again, and its end still ends the theme", async () => {
  globalThis.__openingStore = new Map();
  let t = foundry();
  await load("b1");
  await t.fire(st("campaign", OPENING));
  assert.equal(t.cards.length, 1);
  t = foundry();                                            // F5: the module loads again, the window's storage stays
  await load("b2");
  await t.fire(st("campaign", OPENING));
  assert.equal(t.cards.length, 0, "no second card");
  assert.deepEqual(t.asked, [], "no second start");
  await t.fire(st("campaign"));
  assert.deepEqual(t.asked, [{ op: "score", opening: "op-1", end: true }]);
});

test("in Foundry: any other window does nothing; no Scene Transitions, no card and no error", async () => {
  globalThis.__openingStore = new Map();
  let t = foundry({ table: false });
  await load("c1");
  await t.fire(st("campaign", OPENING));
  assert.equal(t.cards.length, 0);
  assert.deepEqual(t.asked, []);
  globalThis.__openingStore = new Map();
  t = foundry({ transitions: false });
  await load("c2");
  const warn = console.warn; let warned = "";
  console.warn = (m) => { warned += m; };
  try { await t.fire(st("campaign", OPENING)); } finally { console.warn = warn; }
  assert.match(warned, /Scene Transitions is not active/);
  assert.deepEqual(t.asked, [{ op: "score", opening: "op-1", start: true }], "the theme still starts");
});
