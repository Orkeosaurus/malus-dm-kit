// Tests for a stand-in's hands in malus-narrator/practice.js (practice players, issue #100 Build 1), against Foundry
// mocks: each action does what a player's own click or line would, and a window keeps only what Foundry shows it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const M = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const typed = [], clicked = [];
const me = { id: "bo", name: "Bo", isGM: false, getFlag: (s, k) => (k === "practice" ? true : undefined) };
globalThis.game = { user: me, users: { get: () => me, find: () => null, filter: () => [], some: () => false },
  actors: { get: () => null, filter: () => [], find: () => null, some: () => false }, messages: { contents: [] },
  settings: { get: () => "" }, socket: { on() {}, emit() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {} };
globalThis.canvas = { scene: null, tokens: { placeables: [] } };
globalThis.ui = { chat: { processMessage: async (l) => { typed.push(l); } } };
const button = (label) => ({ textContent: label, offsetParent: {}, click: () => clicked.push(label) });
let buttons = [];
let cardMsgs = [];                                  // chat messages with their own buttons (a price card's Pay)
globalThis.document = { querySelectorAll: (sel) => (/chat-message/.test(sel) ? cardMsgs : /preset/.test(sel) ? buttons : []), querySelector: () => null };
const paper = (name, text, can) => ({ name, testUserPermission: () => can, sheet: { render() {} },
  pages: [{ testUserPermission: () => can, text: { content: text } }] });
game.journal = { filter: (f) => [paper("The burgomeister's notice", "<p>Reward: 5 shillings.</p>", true), paper("GM secrets", "x", false)].filter(f) };
const { _test: T } = await import(pathToFileURL(path.join(M, "practice.js")).href);

test("text actions are typed into the chat as a player types them", async () => {
  typed.length = 0;
  assert.equal(await T.act({ say: "Hold the line!" }), "said");
  assert.equal(await T.act({ me: "spits" }), "done");
  assert.equal(await T.act({ whisper: "I keep the ring" }), "whispered to the GM");
  assert.equal(await T.act({ rules: "how far can I run?" }), "asked the rules clerk");
  assert.deepEqual(typed, ["Hold the line!", "/me spits", "/w gm I keep the ring", "/rules how far can I run?"]);
});

test("a roll and a defence click the gold buttons waiting for this login, and nothing when none fits", async () => {
  clicked.length = 0;
  buttons = [button("Roll Dodge"), button("Defend with Melee (Basic)"), button("Hit him, take it now")];
  assert.equal(await T.act({ roll: "" }), "rolled: Roll Dodge");
  assert.equal(await T.act({ defend: "Melee (Basic)" }), "chose: Defend with Melee (Basic)");
  assert.equal(await T.act({ hit: "take" }), "chose: Hit him, take it now");
  assert.deepEqual(clicked, ["Roll Dodge", "Defend with Melee (Basic)", "Hit him, take it now"]);
  buttons = [];
  assert.match(await T.act({ defend: "Dodge" }), /^refused/);
  assert.match(await T.act({ roll: "Dodge" }), /^refused/, "no character, so no roll from the sheet");
});

test("wait, open and an unknown action", async () => {
  assert.equal(await T.act({ wait: 30 }), "waited");
  assert.match(await T.act({ open: "letter" }), /^refused/);
  assert.match(await T.act({ open: "GM secrets" }), /^refused/, "a paper this login may not read is no paper to it");
  assert.equal(await T.act({ open: "notice" }), 'opened "The burgomeister\'s notice": Reward: 5 shillings.');
  assert.match(await T.act({ fly: true }), /^refused: unknown/);
  assert.equal(await T.act(null), "nothing");
});

test("a window keeps only messages Foundry shows it, marked as its own, private or a roll", () => {
  T.take();
  T.keepSeen({ visible: true, speaker: { alias: "DM" }, content: "<p>The goblin lunges.</p>", whisper: [], author: { id: "gm" } });
  T.keepSeen({ visible: false, speaker: { alias: "DM" }, content: "secret for Ansel", whisper: ["an"], author: { id: "gm" } });
  T.keepSeen({ visible: true, speaker: { alias: "DM" }, content: "Only you see the pin.", whisper: ["bo"], author: { id: "gm" } });
  T.keepSeen({ visible: true, speaker: { alias: "Miri" }, content: "We go!", whisper: [], author: { id: "bo" } });
  assert.deepEqual(T.take(), ["DM: The goblin lunges.", "(private to you) DM: Only you see the pin.", "(you) Miri: We go!"]);
  assert.deepEqual(T.take(), []);
});

test("the wall: a campaign paper never gives a practice login access; a sandbox copy may", () => {
  const was = game.users;
  const bo = { id: "bo", name: "Bo", getFlag: (s, k) => (k === "practice" ? true : undefined) };
  const sable = { id: "s", name: "Sable", getFlag: () => undefined };
  game.users = { filter: (f) => [bo, sable].filter(f), get: (id) => [bo, sable].find((u) => u.id === id) };
  try {
    const paper = { getFlag: () => undefined };
    const a = { ownership: { s: 2, bo: 2, default: 0 } };
    assert.deepEqual(T.wallStrip(paper, a), ["bo"]);
    assert.deepEqual(a.ownership, { s: 2, bo: 0, default: 0 });
    const b = { "ownership.bo": 3, "ownership.s": 2 };
    assert.deepEqual(T.wallStrip(paper, b), ["bo"]);
    assert.equal(b["ownership.bo"], 0);
    const copy = { getFlag: (s, k) => (k === "tutorialCopy" ? true : undefined) };
    const c = { "ownership.bo": 3 };
    assert.deepEqual(T.wallStrip(copy, c), []);
    assert.equal(c["ownership.bo"], 3);
    const page = { getFlag: () => undefined, parent: { getFlag: (s, k) => (k === "sandbox" ? true : undefined) } };
    assert.deepEqual(T.wallStrip(page, { ownership: { bo: 2 } }), [], "a sandbox journal's page may be theirs");
  } finally { game.users = was; }
});

test("a button on a card in the chat (Pay) is pressed by answer; a disabled one and a roll preset's are not", async () => {
  clicked.length = 0;
  const b = (label, o = {}) => ({ ...button(label), disabled: false, closest: () => null, ...o });
  cardMsgs = [{ querySelectorAll: () => [b("Pay"), b("Sell", { disabled: true }), b("Roll Haggle", { closest: () => ({}) })] }];
  assert.equal(await T.act({ answer: "pay" }), "pressed Pay");
  assert.match(await T.act({ answer: "Sell" }), /^refused/);
  assert.match(await T.act({ answer: "Roll Haggle" }), /^refused/);
  assert.deepEqual(clicked, ["Pay"]);
  cardMsgs = [];
});
