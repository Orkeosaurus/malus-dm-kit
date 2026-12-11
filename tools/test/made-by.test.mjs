// Tests for how a chat message was made (#103, brief project-files/briefs/held-hit-and-fortune-card.md, B1 and B2):
// malus-narrator/made-by.js, the pure parts. The Foundry glue (the chatMessage and preCreateChatMessage hooks) is proved
// in the PC step (dm-kit/build-test/held-hit/). Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const M = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/made-by.js")).href);

const FORTUNE = '<h3 class="center"><b>Fortune use</b></h3><b>Gundrik</b> used a Fortune point to add +1 SL<br><b>Fortune points remaining: </b>1';

test("markFor: a typed line is typed, the module's own posts for one are typed, anything else is code", () => {
  const now = 10000;
  const typed = [{ text: "/w gm I keep watch on the door", at: now - 500 }];
  assert.deepEqual(M.markFor({ content: "<p>I keep watch on the door</p>", typed, now }), { by: "typed", used: 0 }, "/w gm made it");
  assert.equal(M.markFor({ content: "Hello there", typed: [{ text: "Hello there", at: now }], now }).by, "typed", "a plain line");
  assert.equal(M.markFor({ content: "(lol)", flags: M.typedFlags(), now }).by, "typed", "chat-lines' aside, the Private button");
  assert.equal(M.markFor({ content: "Gundrik vaults the fence", flags: M.typedFlags({ world: { malusLine: {} } }), now }).by, "typed", "a /me");
  assert.equal(M.markFor({ content: FORTUNE, typed, now }).by, "code", "the system's Fortune card");
  assert.equal(M.markFor({ content: "I keep watch on the door", typed: [{ text: "/w gm I keep watch on the door", at: now - 6000 }], now }).by,
    "code", "a line typed longer ago than 5 seconds marks nothing");
  assert.equal(M.markFor({ content: "", typed, now }).by, "code", "no words: nothing typed made it");
  assert.equal(M.markFor({ content: "x", flags: { "malus-narrator": { by: "code" } }, typed: [{ text: "x", at: now }], now }).by, "code",
    "a mark already there is kept");
  assert.deepEqual(M.typedFlags({ world: { a: 1 }, "malus-narrator": { machine: true } }),
    { world: { a: 1 }, "malus-narrator": { machine: true, by: "typed" } });
});

test("typedMatch: the newest typed line whose words hold the message's", () => {
  const typed = [{ text: "go left", at: 100 }, { text: "/w gm go left &amp; fast", at: 200 }];
  assert.equal(M.typedMatch(typed, "go left &amp; fast", 300), 1);
  assert.equal(M.typedMatch(typed, "go left", 300), 1, "the newest first");
  assert.equal(M.typedMatch(typed, "go right", 300), -1);
});

test("whisperBody: a code card is a private post no person typed; typed and unmarked whispers go as today", () => {
  const author = { name: "Dustin (Player)" };
  const card = { flags: { "malus-narrator": { by: "code" } }, speaker: { alias: "Gundrik" } };
  assert.deepEqual(M.whisperBody(card, author, "Fortune use Gundrik used a Fortune point", "Gundrik", "tutorial"),
    { mode: "tutorial", kind: "chat", machine: true, private: true, chat: "Fortune use Gundrik used a Fortune point",
      text: "Fortune use Gundrik used a Fortune point", speaker: "Gundrik", author: "Dustin (Player)" });
  const whisper = { mode: "campaign", kind: "whisper", text: "I lie", from: "Dustin (Player) (Gundrik)", pc: "Gundrik" };
  assert.deepEqual(M.whisperBody({ flags: { "malus-narrator": { by: "typed" } } }, author, "I lie", "Gundrik", "campaign"), whisper);
  assert.deepEqual(M.whisperBody({ flags: {} }, author, "I lie", "Gundrik", "campaign"), whisper, "no mark: a window not reloaded");
});
