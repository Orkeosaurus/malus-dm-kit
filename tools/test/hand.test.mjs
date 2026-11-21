// Tests for the table hand's Foundry side (2026-11-21, brief project-files/briefs/haiku-small-jobs.md, issue #34):
// malus-narrator/hand.js (the chores the bridge's table hand asks for, and who the players can see on their map)
// and chat-kind.js (which table-chat posts no person typed). Run anywhere with Node 18+:  node --test tools/test/
// Foundry is a mock with only what these files touch; the real check is dm-kit/build-test/table-hand/ in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const hand = await import(MOD("hand.js"));
const { machinePost } = await import(MOD("chat-kind.js"));

const HOVER = 30, ALWAYS = 50, OWNER = 20, NONE = 0;
const tok = (id, name, { hidden = false, displayName = ALWAYS, actorId = null } = {}) => ({ id, name, hidden, displayName, actorId });
const scene = (name, tokens, { sandbox = false } = {}) => ({ id: name, name, tokens, getFlag: (s, k) => (s === "world" && k === "tutorial" ? sandbox : undefined) });
const PCS = new Set(["pc1"]);
const isPC = (t) => PCS.has(t.actorId);

// ---------- chat-kind.js ----------
test("machinePost: a made-up speaker, a system card or a module's message type is machine; people typing are not", () => {
  const author = { name: "Sable" };
  const world = { systemId: "wfrp4e", isName: (n) => ["Miri Starling", "Hooded man", "Otto"].includes(n) };
  assert.equal(machinePost({ speaker: { alias: "Today's Weather" }, content: "Rain." }, { name: "Gamemaster" }, world), true, "Simple Weather's card");
  assert.equal(machinePost({ speaker: { alias: "Sable" }, content: "lol" }, author, world), false, "typed as themselves");
  assert.equal(machinePost({ speaker: {}, content: "lol" }, author, world), false, "no alias");
  assert.equal(machinePost({ speaker: { alias: "Miri Starling", actor: "a1" } }, author, world), false, "typed as their character");
  assert.equal(machinePost({ speaker: { alias: "Hooded man", token: "t1" } }, { name: "Gamemaster" }, world), false, "the GM speaking as a token");
  assert.equal(machinePost({ speaker: { alias: "Otto" } }, { name: "Gamemaster" }, world), false, "an alias that is an actor's name");
  assert.equal(machinePost({ speaker: { alias: "Miri Starling", actor: "a1" }, flags: { wfrp4e: { testData: {} } } }, author, world), true, "a WFRP4e result card");
  assert.equal(machinePost({ speaker: { alias: "Sable" }, flags: { wfrp4e: {} } }, author, world), false, "an empty system flag is no card");
  assert.equal(machinePost({ speaker: { alias: "Sable" }, type: "base" }, author, world), false, "Foundry's plain message type");
  assert.equal(machinePost({ speaker: { alias: "Sable" }, type: "opposed" }, author, world), true, "a system message type");
  assert.equal(machinePost({ speaker: { alias: "Otto" }, content: "<p>Oops!</p>", flags: { "malus-narrator": { machine: true } } }, { name: "Gamemaster" }, world), true,
    "this module's own post under a token's name (fights by code)");
  assert.equal(machinePost(null, author, world), false);
  assert.equal(machinePost({ speaker: { alias: "Today's Weather" } }, null, world), false, "no author: counted as typed");
});

// ---------- hand.js: who the players see ----------
test("visibleNPCs: only tokens the players can see and read the name of, never a player's token", () => {
  const s = scene("Inn", [
    tok("t1", "Hooded man"), tok("t2", " Innkeeper ", { displayName: HOVER }), tok("t3", "Rolf Brandt", { hidden: true }),
    tok("t4", "Guard", { displayName: OWNER }), tok("t5", "Thief", { displayName: NONE }), tok("t6", "Miri Starling", { actorId: "pc1" }),
    tok("t7", "  "), tok("t8", "Hooded man")]);
  assert.deepEqual(hand.visibleNPCs(s, isPC), [{ id: "t1", name: "Hooded man" }, { id: "t2", name: "Innkeeper" }, { id: "t8", name: "Hooded man" }]);
  assert.deepEqual(hand.visibleNPCs(null, isPC), []);
});

test("playersScene: the scene most players look at, else the active one; a GM's view doesn't count", () => {
  const a = scene("A", []), b = scene("B", []);
  const scenes = { get: (id) => ({ A: a, B: b })[id], active: a };
  const users = [{ active: true, isGM: false, viewedScene: "B" }, { active: true, isGM: false, viewedScene: "B" },
    { active: true, isGM: true, viewedScene: "A" }, { active: false, isGM: false, viewedScene: "A" }];
  assert.equal(hand.playersScene(users, scenes), b);
  assert.equal(hand.playersScene([], scenes), a);
  assert.equal(hand.playersScene([{ active: true, isGM: false, viewedScene: "gone" }], scenes), a);
});

test("tokenFor: the id the helper saw if it still has that name, else the one token of the name; two is none", () => {
  const s = scene("Inn", [tok("t1", "Hooded man"), tok("t2", "Innkeeper"), tok("t3", "Guard"), tok("t4", "Guard")]);
  assert.equal(hand.tokenFor(s, { who: "Hooded man", id: "t1" }, isPC)?.id, "t1");
  assert.equal(hand.tokenFor(s, { who: "hooded MAN" }, isPC)?.id, "t1", "any case");
  assert.equal(hand.tokenFor(s, { who: "Innkeeper", id: "t1" }, isPC)?.id, "t2", "the id now has another name: by name");
  assert.equal(hand.tokenFor(s, { who: "Guard", id: "t4" }, isPC)?.id, "t4", "two of the name, but the id says which");
  assert.equal(hand.tokenFor(s, { who: "Guard" }, isPC), null, "two of the name and no id");
  assert.equal(hand.tokenFor(s, { who: "Rolf" }, isPC), null);
});

// ---------- hand.js: the chores ----------
function env({ sc = scene("Inn", [tok("t1", "Hooded man"), tok("t2", "Rolf")]), macros = {}, soundscape } = {}) {
  const calls = [];
  const macro = (name) => (macros[name] ? { execute: async (scope) => { calls.push([name, scope.args]); return macros[name](scope.args); } } : null);
  return { e: { scene: sc, isPlayerToken: isPC, macro, soundscape }, calls };
}

test("a score chore runs the YouTube Music macro with by: hand, or the soundscape when there is no macro", async () => {
  let { e, calls } = env({ macros: { "YouTube Music": () => "layer 1: story music \"dread\" (the helper)" } });
  assert.match(await hand.runChore({ kind: "score", args: { cue: "dread" } }, e), /the helper/);
  assert.deepEqual(calls, [["YouTube Music", { action: "score", cue: "dread", by: "hand" }]]);
  await hand.runChore({ kind: "score", args: { foe: "goblins" } }, e);
  await hand.runChore({ kind: "score", args: { end: true } }, e);
  assert.deepEqual(calls.slice(1).map((c) => c[1]), [{ action: "score", foe: "goblins", by: "hand" }, { action: "score", end: true, by: "hand" }]);
  assert.equal(await hand.runChore({ kind: "score", args: {} }, e), "skipped: the chore names no music");
  assert.equal(calls.length, 3);

  const seen = [];
  ({ e } = env({ soundscape: { handle: async (m) => { seen.push(m); return "ok"; } } }));
  assert.equal(await hand.runChore({ kind: "score", args: { cue: "sorrow" } }, e), "ok");
  assert.deepEqual(seen, [{ op: "score", cue: "sorrow", by: "hand" }]);
  ({ e } = env());
  assert.equal(await hand.runChore({ kind: "score", args: { cue: "x" } }, e), "skipped: no YouTube Music macro and no soundscape in this window");
});

test("a meet chore runs Scene Maker meet on the token's id, in the chore's space; it skips what it can't be sure of", async () => {
  const { e, calls } = env({ macros: { "Scene Maker": (a) => `Hooded man is now ${a.name}` } });
  assert.equal(await hand.runChore({ kind: "meet", mode: "campaign", args: { who: "Hooded man", id: "t1", name: " Rolf " } }, e), "Hooded man is now Rolf");
  assert.deepEqual(calls, [["Scene Maker", { action: "meet", who: "t1", name: "Rolf", space: "campaign" }]]);
  assert.equal(await hand.runChore({ kind: "meet", mode: "campaign", args: { who: "Rolf", name: "Rolf" } }, e), `skipped: "Rolf" already shows that name`);
  assert.equal(await hand.runChore({ kind: "meet", mode: "campaign", args: { who: "Innkeeper", name: "Otto" } }, e), `skipped: no single readable NPC token "Innkeeper" on "Inn"`);
  assert.equal(await hand.runChore({ kind: "meet", mode: "tutorial", args: { who: "Hooded man", name: "Rolf" } }, e),
    "skipped: the players' map is not in this chore's space now", "a sandbox chore on a campaign map");
  assert.equal(calls.length, 1);

  const s = env({ sc: scene("Sandbox inn", [tok("t9", "Hooded man")], { sandbox: true }), macros: { "Scene Maker": () => "done" } });
  assert.equal(await hand.runChore({ kind: "meet", mode: "tutorial", args: { who: "Hooded man", name: "Rolf" } }, s.e), "done");
  assert.deepEqual(s.calls[0][1], { action: "meet", who: "t9", name: "Rolf", space: "sandbox" });
  assert.equal(await hand.runChore({ kind: "meet", mode: "campaign", args: { who: "Hooded man", name: "Rolf" } }, s.e),
    "skipped: the players' map is not in this chore's space now");

  const n = env();
  assert.equal(await hand.runChore({ kind: "meet", mode: "campaign", args: { who: "Hooded man", name: "Rolf" } }, n.e), "skipped: no Scene Maker macro");
  assert.equal(await hand.runChore({ kind: "meet", args: { who: "Hooded man", name: "Rolf" } }, { ...n.e, scene: null }),
    "skipped: the players' map is not in this chore's space now");
  assert.equal(await hand.runChore({ kind: "dance", args: {} }, n.e), `skipped: no such chore "dance"`);
});
