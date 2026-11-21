// Tests for the rules clerk's delivery (malus-narrator/rules.js): a private answer is a whisper to the asker; an answer
// to a question the gatekeeper sent (issue #35, brief haiku-gatekeeper.md) goes to everyone, under the asker's name,
// flagged so the chat forward never sends it back to the DM. Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
globalThis.game ??= { user: { id: "g", isGM: true }, users: { get: () => null, find: () => null, filter: () => [] } };
const { rulesMessage, card } = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/rules.js")).href);

const item = (pub) => ({ id: "r1", user_id: "uK", user: "Kim", question: "is Dodge an action?", answer: "No: a reaction.\nSource: Core p. 1", public: pub });

test("a private answer is whispered to the asker; no asker, no message", () => {
  const m = rulesMessage(item(false), { id: "uK" });
  assert.deepEqual(m.whisper, ["uK"]);
  assert.equal(m.speaker.alias, "Rules clerk");
  assert.deepEqual(m.flags.world, { malusDM: true, malusRules: true });
  assert.equal(rulesMessage(item(false), null), null);
  assert.doesNotMatch(card(item(false)), /Kim asked/);
});

test("a public answer goes to everyone under the asker's name, flagged as help", () => {
  const m = rulesMessage(item(true), null);
  assert.equal(m.whisper, undefined);
  assert.deepEqual(m.flags.world, { malusDM: true, malusRules: true, kind: "help" });
  assert.match(m.content, /Kim asked: is Dodge an action\?/);
  assert.match(m.content, /mrc-source">Source: Core p\. 1/);
});
