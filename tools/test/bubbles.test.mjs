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
