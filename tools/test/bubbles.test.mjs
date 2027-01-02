// Tests for malus-narrator/bubbles.js (thread "Add ready checks and emotes, fix roll claiming", 2026-11-20): what
// a PC says or does in Foundry's chat gets a short bubble over that PC's token, or a line at the bottom of the
// screen when the token isn't on this window's scene.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const B = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/bubbles.js")).href);

test("a short line is kept whole", () => {
  assert.equal(B.cutBubble("<p>I draw my axe.</p>"), "I draw my axe.");
});

test("a long line is cut at a word, with an ellipsis, under the limit", () => {
  const long = "I lean across the table and ask the fence, very quietly, whether he has heard anything about a stolen book "
    + "from the temple in Altdorf, and who might be buying such a thing this side of the river.";
  const c = B.cutBubble(long);
  assert.ok(c.length <= B.MAX + 1, c.length);
  assert.ok(c.endsWith("…"));
  assert.ok(long.startsWith(c.slice(0, -1)));
  assert.ok(!/\s…$/.test(c));
});

test("html and entities become plain text", () => {
  assert.equal(B.plain("<p>Fish &amp; chips<br>now</p>"), "Fish & chips now");
});

test("what gets a bubble: a PC's in-character line or emote, nothing else", () => {
  const base = { style: 2, whisper: [], rolls: false, authorName: "Sable", pc: true };
  assert.equal(B.bubbleKind(base), "say");
  assert.equal(B.bubbleKind({ ...base, style: 3 }), "emote");
  assert.equal(B.bubbleKind({ ...base, style: 1 }), null, "out of character");
  assert.equal(B.bubbleKind({ ...base, style: 0 }), null, "other");
  assert.equal(B.bubbleKind({ ...base, whisper: ["uGM"] }), null, "a whisper");
  assert.equal(B.bubbleKind({ ...base, rolls: true }), null, "a roll");
  assert.equal(B.bubbleKind({ ...base, pc: false }), null, "an NPC");
  assert.equal(B.bubbleKind({ ...base, authorName: "Claude" }), null, "the hidden login");
});

// ---------- a line in another language (#185) ----------
// The chat scrambles it for a player whose character does not know the language (Polyglot). The bubble and the line at
// the bottom of the screen show the same line outside the chat, so they must not say it in plain words.
const SECRET = "The gold is under the third barrel.";
const spoken = (language, extra = {}) => ({ style: 2, whisper: [], rolls: [], author: { name: "Dustin (Player)" }, content: `<p>${SECRET}</p>`,
  speaker: { actor: "gundrik", alias: "Gundrik", token: null, scene: null }, flags: language ? { polyglot: { language } } : {}, ...extra });

// one player's window: which languages Polyglot says they understand, and the speaker's token on their map, if any
function windowOf({ knows = ["reikspiel"], isGM = false, token = null, polyglot = true, messages = [], ask = null } = {}) {
  const said = [], lines = [];
  const el = () => { const kids = {}; return { className: "", style: {}, children: [], remove() {}, set innerHTML(_) {}, querySelector: (q) => (kids[q] ??= { textContent: "" }),
    appendChild(d) { this.children.push(d); lines.push(d); }, get firstChild() { return this.children[0]; }, text: () => kids.span?.textContent ?? "" }; };
  const actor = { id: "gundrik", name: "Gundrik Gimlisnev", type: "character", hasPlayerOwner: true, getFlag: () => undefined, getActiveTokens: () => (token ? [token] : []),
    testUserPermission: () => true, ownership: { p1: 3 } };
  class ChatBubbles { say(tok, message) { said.push(String(message)); } }
  const player = { id: "p1", name: "Dustin (Player)", isGM: false, active: true, character: actor };
  globalThis.game = { user: { id: "u2", isGM }, users: Object.assign([player], { get: () => player }), actors: Object.assign([actor], { get: (id) => (id === "gundrik" ? actor : null) }),
    messages: { contents: messages }, settings: { get: (mod, key) => (key === "chatBubbles" ? true : undefined) },
    polyglot: polyglot ? { knownLanguages: new Set(knows), ...(ask ? { isLanguageknownOrUnderstood: ask } : {}) } : undefined };
  globalThis.document = { createElement: el, head: { appendChild() {} }, body: { appendChild() {} } };
  globalThis.foundry = { canvas: { animation: { ChatBubbles } } };
  const bubbles = new ChatBubbles();
  globalThis.canvas = { scene: { id: "here" }, tokens: { get: (id) => (token?.id === id ? token : null) }, hud: { bubbles } };
  return { said, lines, bubbles };
}
const TOKEN = { id: "t1", scene: { id: "here" }, actor: { id: "gundrik" } };

test("a language this window's player does not know is not understood; one they know, the GM, and no Polyglot are", () => {
  windowOf();
  assert.equal(B.understood(spoken("khazalid")), false);
  assert.equal(B.understood(spoken("reikspiel")), true);
  assert.equal(B.understood(spoken(null)), true, "no language on it");
  windowOf({ knows: ["reikspiel", "khazalid"] });
  assert.equal(B.understood(spoken("khazalid")), true);
  windowOf({ isGM: true });
  assert.equal(B.understood(spoken("khazalid")), true, "a Gamemaster");
  windowOf({ polyglot: false });
  assert.equal(B.understood(spoken("khazalid")), true, "no Polyglot: the chat shows it plain too");
});

test("Polyglot's own answer is asked first, and one that fails counts as not understood", () => {
  windowOf({ knows: [], ask: (l) => l === "khazalid" });
  assert.equal(B.understood(spoken("khazalid")), true);
  windowOf({ knows: ["khazalid"], ask: () => { throw new Error("not ready"); } });
  assert.equal(B.understood(spoken("khazalid")), false);
});

test("the speaker has no token here: the line at the bottom does not say it", () => {
  const w = windowOf();
  assert.equal(B.handle(spoken("khazalid")), "line");
  const shown = w.lines.map((d) => d.text()).join(" ");
  assert.ok(!shown.includes("barrel"), shown);
  assert.ok(shown.includes(B.UNKNOWN), shown);
  windowOf({ knows: ["khazalid"] });
  assert.equal(B.handle(spoken("khazalid")), "line");
  assert.equal(w.lines.at(-1).text(), SECRET, "who knows it reads it (the box is made once a window)");
});

test("the message carries no token but the speaker stands here: the bubble does not say it", () => {
  const w = windowOf({ token: TOKEN });
  assert.equal(B.handle(spoken("khazalid")), "bubble");
  assert.deepEqual(w.said, [B.UNKNOWN]);
  const k = windowOf({ token: TOKEN, knows: ["khazalid"] });
  B.handle(spoken("khazalid"));
  assert.ok(k.said[0].includes(SECRET));
});

test("the bubble Foundry draws by itself, a long line too, does not say it", () => {
  const long = `<p>${SECRET} ${"And there is more to say of it. ".repeat(8)}</p>`;
  const at = { speaker: { actor: "gundrik", token: "t1", scene: "here" } };
  for (const content of [`<p>${SECRET}</p>`, long]) {
    const w = windowOf({ token: TOKEN, messages: [spoken(null, { ...at, content: "<p>Morning.</p>" }), spoken("khazalid", { ...at, content })] });
    assert.equal(B.cutBubbles(), true);
    w.bubbles.say(TOKEN, content, {});
    assert.deepEqual(w.said, [B.UNKNOWN]);
    w.bubbles.say(TOKEN, "<p>Morning.</p>", {});
    assert.equal(w.said[1], "<p>Morning.</p>", "his line in the common tongue stays");
  }
  const k = windowOf({ token: TOKEN, knows: ["khazalid"], messages: [spoken("khazalid", { ...at, content: long })] });
  B.cutBubbles();
  k.bubbles.say(TOKEN, long, {});
  assert.ok(k.said[0].startsWith(SECRET) && k.said[0].endsWith("…"), k.said[0]);
});

test("the same words said by someone else in the common tongue are not hidden", () => {
  const w = windowOf({ token: TOKEN, messages: [spoken("khazalid", { speaker: { actor: "x", token: "t9", scene: "here" } })] });
  B.cutBubbles();
  w.bubbles.say(TOKEN, `<p>${SECRET}</p>`, {});
  assert.ok(w.said[0].includes(SECRET));
});

// ---------- a drunk character's line (#182) ----------
// drunk-view.js knows how this window draws it (drunk.test.mjs); here a stand-in that marks what it was asked for.
test("a drunk character's line reads in the bubble and at the bottom as it does in the chat", () => {
  globalThis.MalusDrunk = { drawnText: (m, t) => (m.flags?.["malus-narrator"]?.drunk ? t.replace(/s/g, "sh") : t) };
  try {
    const at = { speaker: { actor: "gundrik", token: "t1", scene: "here" } }, flags = { "malus-narrator": { drunk: 4 } };
    const said = "So this is 1 < 3 ales", content = "<p>So this is 1 &lt; 3 ales</p>";
    const w = windowOf({ token: TOKEN, messages: [spoken(null, { ...at, content: "<p>It is.</p>" }), spoken(null, { ...at, content, flags })] });
    B.cutBubbles();
    w.bubbles.say(TOKEN, content, {});
    assert.equal(w.said[0].replace("&lt;", "<"), said.replace(/s/g, "sh"), "slurred, and a typed < stays words");
    assert.ok(w.said[0].includes("&lt;"));
    w.bubbles.say(TOKEN, "<p>It is.</p>", {});
    assert.equal(w.said[1], "<p>It is.</p>", "a sober line is left as it came");
    // no token named, but the speaker stands here: our own bubble goes the same way, and is slurred once
    const line = spoken(null, { flags, content: "<p>It is.</p>" }), own = windowOf({ token: TOKEN, messages: [line] });
    B.cutBubbles();
    assert.equal(B.handle(line), "bubble");
    assert.deepEqual(own.said, ["It ish."]);
    // a long one is cut after it is slurred
    const long = `<p>${"This is so. ".repeat(20)}</p>`, l = windowOf({ token: TOKEN, messages: [spoken(null, { ...at, content: long, flags })] });
    B.cutBubbles();
    l.bubbles.say(TOKEN, long, {});
    assert.ok(l.said[0].startsWith("Thish ish sho.") && l.said[0].endsWith("…") && l.said[0].length <= B.MAX + 1, l.said[0]);
    // nobody's token here: the line at the bottom
    windowOf();
    const made = [], el = document.createElement;
    document.createElement = (...a) => { made.push(el(...a)); return made.at(-1); };
    assert.equal(B.handle(line), "line");
    assert.equal(made.at(-1).text(), "It ish.");
  } finally { delete globalThis.MalusDrunk; }
});
