// Tests for malus-narrator/letters.js and the table's side of it in handouts.js (slow mail #183): what a login may write and send.
// Foundry is a small mock; the table's window and the writer's are the same one here. The look of it is the PC step's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const at = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const notices = [], posts = [], forms = [], closing = [], hooks = {};
const literate = { set: new Set(["reikspiel", "khazalid"]) };
const pc = { id: "a1", name: "Miri Starling", type: "character", getFlag: () => undefined, testUserPermission: () => true };
const me = { id: "u1", name: "Gamemaster", isGM: true, active: true, character: pc, getFlag: () => undefined };
let bridge = () => ({ ok: true, id: "sandbox-letter-miri-1" });
globalThis.ui = { notifications: { info: (t) => notices.push(t), warn: (t) => notices.push(t) } };
globalThis.Hooks = { on: (k, f) => { (hooks[k] ??= []).push(f); }, once() {}, callAll() {} };
globalThis.document ??= { createElement: () => ({ dataset: {} }), head: { appendChild() {} } };
globalThis.HTMLElement ??= class {};
globalThis.game = { user: me, users: Object.assign([me], { get: (id) => [me].find((u) => u.id === id), activeGM: me }), actors: Object.assign([pc], { get: () => pc }),
  scenes: { active: { getFlag: (s, k) => k === "tutorial" } }, journal: [], socket: { emit() {}, on() {} }, modules: { get: () => ({ active: true }) },
  settings: { get: (m, k) => (k === "defaultLanguage" ? "reikspiel" : undefined) },
  polyglot: { provider: { languages: { reikspiel: { label: "Reikspiel" }, khazalid: { label: "Khazalid" } }, getUserLanguages: () => [new Set(), literate.set] } } };
globalThis.foundry = { applications: { api: { DialogV2: class { constructor(o) { this.o = o; forms.push(o); } async render() { this.rendered = true; } addEventListener(k, f) { closing.push(f); } } } }, utils: {} };
globalThis.fetch = async (url, opts) => {
  if (!String(url).endsWith("/handout-letter")) return { ok: false, json: async () => ({}) };
  const body = JSON.parse(opts.body);
  posts.push(body);
  return { json: async () => bridge(body) };
};
const L = await import(at("letters.js"));
L.initLetters();
const M = globalThis.MalusLetters;
const fresh = () => { closing.splice(0).forEach((f) => f()); for (const a of [notices, posts, forms]) a.length = 0; bridge = () => ({ ok: false, why: "off" }); literate.set = new Set(["reikspiel", "khazalid"]); };
// a made letter is looked for on this window for 10 s: here it is there at once
const made = () => { game.journal = [{ getFlag: () => ({ id: "sandbox-letter-miri-1" }), sheet: { render: () => notices.push("opened") } }]; bridge = () => ({ ok: true, id: "sandbox-letter-miri-1" }); };

test("a letter goes to the table as the login's own character, at the table open now", async () => {
  fresh(); made();
  await M.write({ to: "Otto", at: "Altdorf", text: "Come.", pc: "Gundrik" });
  assert.deepEqual(posts[0], { op: "write", mode: "tutorial", pc: "Miri", player: null, to: "Otto", at: "Altdorf", text: "Come.", penned: "", language: "" });
  assert.match(notices[0], /in your hands/);
  assert.equal(notices.at(-1), "opened");
  assert.equal(forms.length, 0);
});

test("a letter the bridge did not take comes back to the form with its words", async () => {
  fresh();
  const r = await M.write({ to: "Otto", at: "Altdorf", text: "Come <b>now</b>." });
  assert.equal(r.ok, false);
  assert.match(forms[0].content, /The letter was not written: off\. Your words are still here\./);
  assert.match(forms[0].content, /Come &lt;b&gt;now&lt;\/b&gt;\./);
});

test("nothing leaves the window without a name, a place and words", async () => {
  fresh();
  assert.equal((await M.write({ to: "Otto", at: " ", text: "x" })).ok, false);
  assert.equal(posts.length, 0);
});

test("one who cannot write names who sets it down; one who writes more tongues picks", async () => {
  fresh();
  literate.set = new Set();
  assert.match((await M.write({ to: "Otto", at: "Altdorf", text: "x", penned: "" })).why, /Miri cannot write/);
  assert.match(forms[0].content, /Who sets it down\?/);
  made();
  await M.write({ to: "Otto", at: "Altdorf", text: "x", penned: "the innkeeper" });
  assert.equal(posts.at(-1).penned, "the innkeeper");
  fresh(); made();
  await M.write({ to: "Otto", at: "Altdorf", text: "x", language: "khazalid" });
  assert.equal(posts.at(-1).language, "khazalid");
});

test("/letter opens the form here and posts nothing; the hidden login writes none", () => {
  fresh();
  const say = (t) => hooks.chatMessage.map((f) => f(null, t)).includes(false);
  assert.equal(say("/letters"), false);
  me.name = "Claude";
  assert.equal(say("/letter"), true);
  assert.equal(forms.length, 0);
  me.name = "Gamemaster";
  assert.equal(say("/letter"), true);
  assert.deepEqual([forms.length, posts.length], [1, 0]);
});
