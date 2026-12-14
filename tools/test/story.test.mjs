// Tests for malus-narrator/story.js (issue #25, Build 1, brief project-files/briefs/dm-in-chat.md, "Build 1: the DM
// speaks in chat, and each listener plays the voice"): one DM reply, cut by the bridge into beats (dm-kit/panel/beats.py),
// becomes the chat messages the table GM's window posts: a paragraph of narration is one message from the DM, each
// tagged NPC line its own, "> " lines small under their paragraph, machine lines never.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const S = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/story.js")).href);

// beats as beats.split_beats gives them for
//   The gate creaks open. Rain runs off the eaves.
//
//   {Otto/m} "Papers, please." He holds out a hand.
//   > Test: Gundrik, Charm
//
//   Behind him a dog barks.
const REPLY = {
  role: "dm", clip: "dm-20261126-101500", t: 1000,
  beats: [
    { speaker: null, text: "The gate creaks open.", say: "The gate creaks open.", para: 0 },
    { speaker: null, text: "Rain runs off the *eaves*.", say: "Rain runs off the *eaves*.", para: 0 },
    { speaker: "Otto", text: "\"Papers, please.\"", say: "{Otto/m} \"Papers, please.\"", para: 1 },
    { speaker: null, text: "He holds out a hand.", say: "He holds out a hand.", para: 1, rules: "Test: Gundrik, Charm" },
    { speaker: null, text: "Behind him a dog barks.", say: "Behind him a dog barks.", para: 2 },
  ],
};

test("a paragraph is one message from the DM, an NPC line its own, in order, each with its clips", () => {
  const m = S.storyMessages(REPLY);
  assert.deepEqual(m.map((x) => [x.speaker?.name ?? "DM", x.clips]), [
    ["DM", ["dm-20261126-101500-b0", "dm-20261126-101500-b1"]],
    ["Otto", ["dm-20261126-101500-b2"]],
    ["DM", ["dm-20261126-101500-b3"]],
    ["DM", ["dm-20261126-101500-b4"]],
  ]);
  assert.equal(m[0].html, "<p>The gate creaks open. Rain runs off the <i>eaves</i>.</p>");
  assert.equal(m[1].html, '<p>"Papers, please."</p>');
  assert.deepEqual(m.map((x) => x.part), [0, 1, 2, 3]);
});

test("an NPC's message knows the name the DM wrote, for finding its token", () => {
  const m = S.storyMessages({ ...REPLY, beats: [
    { speaker: "Hooded man", text: "\"Not here.\"", say: "{Udo Brenner/m} \"Not here.\"", para: 0 },
  ] });
  assert.deepEqual(m[0].speaker, { name: "Hooded man", real: "Udo Brenner" });
});

test("rules lines sit small under their paragraph; machine lines and OOC answers are never shown", () => {
  const m = S.storyMessages({ ...REPLY, beats: [
    { speaker: null, text: "The bandit lunges.", say: "The bandit lunges.", para: 0,
      rules: "Test: Miri, Dodge\nCombat: start\nTable: huddle\nFight: to the DM because\nAttack: Bandit on Miri\nDamage: 4\nCast: Magus, Dart on Miri\n(OOC) Yes, you can.\nDo: open door" },
  ] });
  assert.equal(m.length, 1);
  assert.equal(m[0].html, '<p>The bandit lunges.</p><div class="mdm-chat-rules">Test: Miri, Dodge</div>');
});

test("a paragraph of rules lines alone goes under the message before it", () => {
  const m = S.storyMessages({ ...REPLY, beats: [
    { speaker: null, text: "The bandit lunges.", say: "The bandit lunges.", para: 0 },
    { speaker: null, text: "", say: "", para: 1, rules: "Test: Miri, Dodge" },
  ] });
  assert.equal(m.length, 1);
  assert.deepEqual(m[0].clips, ["dm-20261126-101500-b0"]);
  assert.match(m[0].html, /<div class="mdm-chat-rules">Test: Miri, Dodge<\/div>$/);
});

test("a beat the voice does not read has no clip", () => {
  const m = S.storyMessages({ ...REPLY, voiced: [0, 3], beats: REPLY.beats });
  assert.deepEqual(m.map((x) => x.clips), [["dm-20261126-101500-b0"], [], ["dm-20261126-101500-b3"], []]);
  const silent = S.storyMessages({ ...REPLY, beats: [{ speaker: null, text: "| a | table |", say: "", para: 0 }] });
  assert.deepEqual(silent[0].clips, []);
});

test("text is escaped; a {Name} in narration is shown as the name", () => {
  const m = S.storyMessages({ ...REPLY, beats: [
    { speaker: null, text: "<script>x</script> {Otto} nods. **Now.**", say: "x", para: 0 },
  ] });
  assert.equal(m[0].html, "<p>&lt;script&gt;x&lt;/script&gt; <b>Otto</b> nods. <b>Now.</b></p>");
});

test("old entries without paragraph numbers: each beat is a message", () => {
  const m = S.storyMessages({ ...REPLY, beats: REPLY.beats.map(({ para, ...b }) => b) });
  assert.equal(m.length, 5);
});

test("a reply with no beats, or that is not the DM's, gives nothing", () => {
  assert.deepEqual(S.storyMessages({ role: "dm", text: "", beats: [] }), []);
  assert.deepEqual(S.storyMessages({ role: "player", text: "Hi", beats: [{ speaker: null, text: "Hi", say: "Hi", para: 0 }] }), []);
  assert.deepEqual(S.storyMessages({ role: "dm", kind: "help", text: "Use /look.", clip: "c", beats: [{ speaker: null, text: "Use /look.", say: "Use /look.", para: 0 }] }), []);
});

test("the flags say whose reply it is and which part, so nothing sends it back to the DM", () => {
  const f = S.storyFlags(REPLY, S.storyMessages(REPLY)[1], { mode: "tutorial", index: 7 });
  assert.deepEqual(f, { malusDM: { kind: "story", mode: "tutorial", reply: 7, clip: "dm-20261126-101500", part: 1,
    clips: ["dm-20261126-101500-b2"] } });
});

test("the DM's name in each mode", () => {
  assert.equal(S.dmName("campaign"), "The DM");
  assert.equal(S.dmName("tutorial"), "The DM (Sandbox)");
});

// ---------- which token speaks an NPC's line ----------
const SCENES = [
  { id: "s1", tokens: [{ id: "t1", name: "Hooded man", actorName: "Udo Brenner" }, { id: "t2", name: "Otto", actorName: "Otto Kessler" }] },
  { id: "s2", tokens: [{ id: "t3", name: "Wilma", actorName: "Wilma Rook" }] },
];

test("an NPC speaks through its token: by the shown name, else by the name the DM wrote", () => {
  assert.deepEqual(S.speakerToken(SCENES, { name: "Otto", real: "Otto" }), { scene: "s1", token: "t2", alias: "Otto" });
  assert.deepEqual(S.speakerToken(SCENES, { name: "Stranger", real: "Udo Brenner" }), { scene: "s1", token: "t1", alias: "Hooded man" });
  assert.deepEqual(S.speakerToken(SCENES, { name: "wilma", real: "wilma" }), { scene: "s2", token: "t3", alias: "Wilma" });
  assert.equal(S.speakerToken(SCENES, { name: "Nobody", real: "Nobody" }), null);
});

// ---------- which replies the table GM's window posts ----------
test("new DM replies are posted once; on a reload only the last two minutes' unposted ones", () => {
  const h = [
    { role: "dm", clip: "c0", t: 100, beats: [] }, { role: "player", text: "go", t: 200 },
    { role: "dm", clip: "c1", t: 900, beats: [] }, { role: "dm", clip: "c2", t: 950, beats: [] },
  ];
  assert.deepEqual(S.toPost(h, 0, new Set(["c2"]), 1000).map((x) => [x.index, x.entry.clip]), [[2, "c1"]]);
  assert.deepEqual(S.toPost(h.slice(3), 3, new Set(), 99999, { fresh: false }).map((x) => x.index), [3]);
  assert.deepEqual(S.toPost([{ role: "hidden", t: 999 }, { role: "dm", t: 999, beats: [] }], 0, new Set(), 1000), [], "no clip, no post");
});

// ---------- a history entry's clips (the panel's play buttons and Replay) ----------
test("an entry's clips: its voiced beats, or every beat with words; an opening's one clip", () => {
  assert.deepEqual(S.entryClips({ ...REPLY, voiced: [0, 2] }), ["malus-narrator/dm-20261126-101500-b0.mp3", "malus-narrator/dm-20261126-101500-b2.mp3"]);
  assert.equal(S.entryClips(REPLY).length, 5);
  assert.deepEqual(S.entryClips({ role: "opening", clip: "opening-1" }), ["malus-narrator/opening-1.mp3"]);
  assert.deepEqual(S.entryClips(null), []);
});

// ---------- where the Roll buttons go (Build 2) ----------
test("the Roll buttons go on the newest DM story message of the conversation shown", () => {
  const m = (id, timestamp, flags) => ({ id, timestamp, flags });
  const story = (mode, part) => ({ world: { malusDM: { kind: "story", mode, part } } });
  const msgs = [m("a", 100, story("campaign", 0)), m("b", 300, story("campaign", 1)), m("c", 400, story("tutorial", 0)),
    m("d", 500, {}), m("e", 600, { world: { malusDM: { kind: "help", mode: "campaign" } } }), m("f", 50, story("campaign", 2))];
  assert.equal(S.newestStory(msgs, "campaign"), "b");
  assert.equal(S.newestStory(msgs, "tutorial"), "c");
  assert.equal(S.newestStory([], "campaign"), null);
  assert.equal(S.newestStory(new Map([["x", m("x", 1, story("campaign", 0))]]).values(), "campaign"), "x");
});
