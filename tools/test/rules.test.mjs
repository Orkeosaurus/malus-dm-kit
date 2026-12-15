// Tests for the rules clerk's delivery (malus-narrator/rules.js): a private answer is a whisper to the asker; an answer
// to a question the gatekeeper sent (issue #35, brief haiku-gatekeeper.md) goes to everyone, under the asker's name,
// flagged so the chat forward never sends it back to the DM. Run anywhere with Node 18+:  node --test tools/test/
// The rules question button (#109, brief rules-button.md): the window's pure parts. Its answer is matched to its
// question by id, "Asked tonight" is read from the chat, and "Show the table" posts the clerk's own words, found in its
// whisper to the asker or in the stored one-click answers, never what the asker's window sent.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
globalThis.game ??= { user: { id: "g", isGM: true }, users: { get: () => null, find: () => null, filter: () => [] } };
const { rulesMessage, card, clerkAnswers, findAnswer, tonightList, quickFound, showMessage, showForTable, askDMText } =
  await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/rules.js")).href);

const item = (pub) => ({ id: "r1", user_id: "uK", user: "Kim", question: "is Dodge an action?", answer: "No: a reaction.\nSource: Core p. 1", public: pub });
const TEXT = { question: "is Dodge an action?", answer: "No: a reaction.\nSource: Core p. 1", kind: "answer" };

test("a private answer is whispered to the asker; no asker, no message", () => {
  const m = rulesMessage(item(false), { id: "uK" });
  assert.deepEqual(m.whisper, ["uK"]);
  assert.equal(m.speaker.alias, "Rules clerk");
  assert.deepEqual(m.flags.world, { malusDM: true, malusRules: true, malusRulesId: "r1", malusRulesText: TEXT });
  assert.equal(rulesMessage(item(false), null), null);
  assert.doesNotMatch(card(item(false)), /Kim asked/);
});

test("a public answer goes to everyone under the asker's name, flagged as help", () => {
  const m = rulesMessage(item(true), null);
  assert.equal(m.whisper, undefined);
  assert.deepEqual(m.flags.world, { malusDM: true, malusRules: true, kind: "help", malusRulesId: "r1", malusRulesText: TEXT });
  assert.match(m.content, /Kim asked: is Dodge an action\?/);
  assert.match(m.content, /mrc-source">Source: Core p\. 1/);
});

test("the answer's kind rides along: a refusal is not an answer", () => {
  const m = rulesMessage({ ...item(false), kind: "refused" }, { id: "uK" });
  assert.equal(m.flags.world.malusRulesText.kind, "refused");
});

// ---------- the window: what the chat holds ----------
const NOW = 1_800_000_000_000;
const HOUR = 3600 * 1000;
const GM = { id: "uGM", isGM: true }, SABLE = { id: "uS", name: "Sable", isGM: false }, RIKI = { id: "uR", name: "Riki", isGM: false };
const whisper = (id, to, t, extra = {}) => ({
  id: "m" + id, author: GM, whisper: [to], timestamp: t, content: "<div>card</div>",
  flags: { world: { malusDM: true, malusRules: true, malusRulesId: id, malusRulesText: { question: `q ${id}?`, answer: `a ${id}.\nSource: Core p. 2`, kind: "answer" }, ...extra } },
});

test("asked tonight: this login's clerk whispers of the last 12 hours, newest first", () => {
  const msgs = [
    whisper("r1", "uS", NOW - 2 * HOUR),
    whisper("r2", "uS", NOW - 1 * HOUR),
    whisper("r3", "uR", NOW - 1 * HOUR),                      // another player's
    whisper("r4", "uS", NOW - 13 * HOUR),                     // last night's
    { ...whisper("r5", "uS", NOW), author: SABLE },           // a player can't make one
    { id: "m6", author: GM, whisper: [], timestamp: NOW, flags: { world: { malusDM: true, malusRules: true, kind: "help", malusRulesId: "r6",
      malusRulesText: { question: "q?", answer: "a", kind: "answer" } } } },   // a public answer is no whisper of mine
    { id: "m7", author: GM, whisper: ["uS"], timestamp: NOW, flags: { world: { malusWhisper: { to: "uS" } } } },   // a DM note
  ];
  assert.deepEqual(clerkAnswers(msgs, "uS", NOW).map((a) => a.id), ["r2", "r1"]);
  assert.deepEqual(clerkAnswers(msgs, "uR", NOW).map((a) => a.id), ["r3"]);
  const a = clerkAnswers(msgs, "uS", NOW)[0];
  assert.deepEqual([a.question, a.kind], ["q r2?", "answer"]);
});

test("asked tonight mixes in this session's one-click answers, newest first", () => {
  const typed = clerkAnswers([whisper("r1", "uS", NOW - 2 * HOUR)], "uS", NOW);
  const quick = [{ key: "turn", id: "quick-turn", question: "What can I do on my turn?", answer: "Move and Action.", t: NOW - HOUR },
    { key: "old", id: "quick-old", question: "old?", answer: "x", t: NOW - 13 * HOUR }];
  const list = tonightList(typed, quick, NOW);
  assert.deepEqual(list.map((e) => e.id), ["quick-turn", "r1"]);
  assert.equal(list[0].quick, true);
  assert.equal(list[0].kind, "answer");
});

test("an answer is matched to its question by id, and only one whispered to the asker", () => {
  const msgs = [whisper("r1", "uS", NOW - 2 * HOUR), whisper("r2", "uR", NOW)];
  assert.equal(findAnswer(msgs, "r1", "uS").question, "q r1?");
  assert.equal(findAnswer(msgs, "r2", "uS"), null, "Riki's answer is not Sable's to show");
  assert.equal(findAnswer(msgs, "r9", "uS"), null);
  assert.equal(findAnswer([whisper("r1", "uS", NOW - 30 * HOUR)], "r1", "uS").id, "r1", "an older answer can still be shown");
});

test("a one-click answer is found only while it is fresh", () => {
  const quick = { questions: [{ key: "turn", label: "My turn", question: "What can I do on my turn?", answer: "Move.\nSource: Core p. 3", made: true },
    { key: "heal", label: "Healing", question: "How do I heal?", answer: null, made: true }] };
  assert.deepEqual(quickFound(quick, "turn"), { id: "quick-turn", key: "turn", question: "What can I do on my turn?", answer: "Move.\nSource: Core p. 3", kind: "answer", quick: true });
  assert.equal(quickFound(quick, "heal"), null, "stale: never shown");
  assert.equal(quickFound(quick, "nope"), null);
  assert.equal(quickFound(null, "turn"), null);
});

// ---------- "Show the table" and "Ask the DM" ----------
test("show the table posts the clerk's words under the asker's name, flagged as help", () => {
  const m = showMessage(findAnswer([whisper("r1", "uS", NOW)], "r1", "uS"), SABLE);
  assert.equal(m.whisper, undefined);
  assert.equal(m.flags.world.kind, "help");
  assert.equal(m.flags.world.malusDM, true, "the chat forward never sends it to the DM");
  assert.match(m.content, /Sable asked: q r1\?/);
  assert.match(m.content, /a r1\./);
  assert.equal(showMessage({ ...TEXT, id: "r1", kind: "not_rules" }, SABLE), null, "only a real answer is shown");
  assert.equal(showMessage(null, SABLE), null);
});

test("the table GM's window takes the text from the clerk's whisper, never from the sender's body", async () => {
  const made = [];
  const deps = { messages: [whisper("r1", "uS", NOW)], quick: async () => ({ questions: [] }), create: async (m) => made.push(m), now: NOW };
  const r = await showForTable({ id: "r1", question: "forged?", answer: "FORGED WORDS", user: "Riki" }, SABLE, deps);
  assert.equal(r.ok, true);
  assert.equal(made.length, 1);
  assert.doesNotMatch(made[0].content, /FORGED|forged|Riki/);
  assert.match(made[0].content, /Sable asked: q r1\?/);
  // once a question
  assert.equal((await showForTable({ id: "r1" }, SABLE, deps)).ok, true);
  assert.equal(made.length, 1, "shown once");
  // another player's answer, or one that isn't there, posts nothing
  assert.equal((await showForTable({ id: "r1" }, RIKI, deps)).ok, false);
  assert.equal((await showForTable({ id: "nope", answer: "FORGED" }, SABLE, deps)).ok, false);
  assert.equal((await showForTable({}, SABLE, deps)).ok, false);
  assert.equal(made.length, 1);
});

test("a one-click answer is shown from the stored answers; a stale one posts nothing", async () => {
  const made = [];
  const deps = { messages: [], create: async (m) => made.push(m), now: NOW,
    quick: async () => ({ questions: [{ key: "turn", label: "My turn", question: "What can I do on my turn?", answer: "Move.\nSource: Core p. 3", made: true },
      { key: "heal", label: "Healing", question: "How do I heal?", answer: null, made: true }] }) };
  assert.equal((await showForTable({ key: "turn", answer: "FORGED" }, RIKI, deps)).ok, true);
  assert.match(made[0].content, /Riki asked: What can I do on my turn\?/);
  assert.doesNotMatch(made[0].content, /FORGED/);
  assert.equal((await showForTable({ key: "heal" }, RIKI, deps)).ok, false);
  assert.equal(made.length, 1);
});

test("nobody, or the hidden Claude login, shows nothing", async () => {
  const made = [];
  const deps = { messages: [whisper("r1", "uC", NOW)], quick: async () => ({ questions: [] }), create: async (m) => made.push(m), now: NOW };
  assert.equal((await showForTable({ id: "r1" }, null, deps)).ok, false);
  assert.equal((await showForTable({ id: "r1" }, { id: "uC", name: "Claude", isGM: true }, deps)).ok, false);
  assert.equal(made.length, 0);
});

test("ask the DM carries the question and the clerk's answer with its source", () => {
  assert.equal(askDMText({ question: "Can I Dodge twice?", answer: "No.\nSource: Core p. 9" }),
    "Rules question: Can I Dodge twice?\nThe rules clerk said: No. Source: Core p. 9");
});
