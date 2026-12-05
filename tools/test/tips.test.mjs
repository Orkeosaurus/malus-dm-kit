// Tests for malus-narrator/tips-engine.js, the guided tutorial's Tips box rule (issue #101 Build 2, brief
// project-files/briefs/tutorial-adventure.md section 7), on the real tutorial.json and tips.json: a signal shows the right
// tip to the right login once; a host tip never reaches a player login or the hidden login; the events made from what
// Foundry gives (a roll, a chat line, Wounds, an opposed card, the host's quiet and slow minutes). The real check in
// Foundry is dm-kit/build-test/tutorial/test-tips.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/tips-engine.js")).href);
const read = (f) => JSON.parse(readFileSync(path.join(ROOT, "dm-kit/sandbox/tutorial", f), "utf8"));
const T = read("tutorial.json"), TIPS = read("tips.json");

const PLAYER = { user: "Anna", plays: true, host: false, hub: false };
const HOSTWIN = { user: "Gamemaster", plays: true, host: true, hub: true };

test("every lesson's tip is in tips.json, and every tip belongs to a lesson", () => {
  const ids = new Set(TIPS.tips.map((t) => t.id));
  for (const l of T.lessons) assert.ok(ids.has(l.tip), l.id);
  const used = new Set(T.lessons.map((l) => l.tip));
  for (const t of TIPS.tips) assert.ok(used.has(t.id), `tip ${t.id} has no lesson`);
  for (const t of TIPS.tips) assert.ok(t.title && t.text && t.page, t.id);
});

test("matches: the kind, true fields and equal fields", () => {
  assert.ok(E.matches({ kind: "roll", skill: true }, { kind: "roll", skill: true, failed: true }));
  assert.ok(!E.matches({ kind: "roll", skill: true }, { kind: "roll", skill: false }));
  assert.ok(E.matches({ kind: "chat", what: "/rules" }, { kind: "chat", what: "/rules" }));
  assert.ok(!E.matches({ kind: "chat", what: "/rules" }, { kind: "chat", what: "line" }));
  assert.ok(!E.matches({ kind: "door" }, { kind: "token" }));
});

test("a player's first skill test shows the test tip to that player, once", () => {
  const ev = E.rollEvents({ result: { outcome: "success" }, preData: { skillName: "Perception", testDifficulty: 0 } })[0];
  const marks = E.due(T, {}, ev, PLAYER);
  assert.deepEqual(marks, [{ id: "test", who: "Anna" }]);
  const seen = E.addSeen({}, marks, 100);
  assert.deepEqual(E.due(T, seen, ev, PLAYER), [], "the second test shows nothing");
  assert.deepEqual(E.due(T, seen, ev, { ...PLAYER, user: "Bea" }), [{ id: "test", who: "Bea" }], "another player still gets it");
  assert.deepEqual(E.tipsFor(T, TIPS, seen, { name: "Anna", plays: true }).map((t) => t.id), ["test"]);
  assert.deepEqual(E.tipsFor(T, TIPS, seen, { name: "Bea", plays: true }), [], "a per-player tip is that player's alone");
});

test("a failed test at another difficulty, answering an opposed line, marks fortune, difficulty and opposed", () => {
  const evs = E.rollEvents({ result: { outcome: "failure" }, preData: { skillName: "Haggle", testDifficulty: 20 } }, "> Test for X: Haggle, against her Haggle");
  const ids = E.due(T, {}, evs[0], PLAYER).map((m) => m.id).sort();
  assert.deepEqual(ids, ["difficulty", "fortune", "opposed", "test"]);
});

test("a table lesson is marked once for everyone, and reaches every player who holds a character", () => {
  const m = E.due(T, {}, { kind: "door" }, { user: "Gamemaster", plays: false, host: true, hub: true });
  assert.deepEqual(m, [{ id: "doors", who: "*" }]);
  const seen = E.addSeen({}, m, 5);
  assert.deepEqual(E.tipsFor(T, TIPS, seen, { name: "Anna", plays: true }).map((t) => t.id), ["doors"]);
  assert.deepEqual(E.tipsFor(T, TIPS, seen, { name: "Watcher", plays: false }), [], "a login with no character gets no player tip");
  assert.deepEqual(E.due(T, seen, { kind: "door" }, PLAYER), []);
});

test("a host tip never reaches a player login or the hidden login", () => {
  const ev = { kind: "fight", what: "start" };
  assert.deepEqual(E.due(T, {}, ev, PLAYER).map((m) => m.id), ["round"], "a player's window marks no host lesson");
  const marks = E.due(T, {}, ev, HOSTWIN).map((m) => m.id).sort();
  assert.deepEqual(marks, ["host-fight", "round"]);
  const seen = E.addSeen({}, E.due(T, {}, ev, HOSTWIN), 9);
  assert.deepEqual(E.tipsFor(T, TIPS, seen, { name: "Anna", plays: true }).map((t) => t.id), ["round"]);
  assert.deepEqual(E.tipsFor(T, TIPS, seen, { name: "Claude", plays: false, host: false }), [], "the hidden login: nothing");
  assert.deepEqual(E.tipsFor(T, TIPS, seen, { name: "Gamemaster", plays: true, host: true }).map((t) => t.id).sort(), ["host-fight", "round"]);
});

test("the first map at load teaches only the host's rebuild tip; a later map change the map lesson", () => {
  assert.deepEqual(E.due(T, {}, { kind: "map", tokens: true }, { ...HOSTWIN, only: "host" }), [{ id: "host-fix", who: "*" }]);
  const ids = E.due(T, {}, { kind: "map", made: true, tokens: true }, PLAYER).map((m) => m.id).sort();
  assert.deepEqual(ids, ["anywhere", "map"]);
});

test("tips come oldest first, and Got it moves the box on to the next", () => {
  let seen = E.addSeen({}, [{ id: "talk", who: "Anna" }], 10);
  seen = E.addSeen(seen, [{ id: "welcome", who: "*" }], 5);
  const list = E.tipsFor(T, TIPS, seen, { name: "Anna", plays: true });
  assert.deepEqual(list.map((t) => t.id), ["welcome", "talk"]);
  assert.equal(E.current(list, []).id, "welcome");
  assert.equal(E.current(list, ["welcome"]).id, "talk");
  assert.equal(E.current(list, ["welcome", "talk"]), null);
});

test("chat lines: a plain line, brackets, /rules, /w gm", () => {
  assert.deepEqual(E.chatEvent("I knock."), { kind: "chat", what: "line" });
  assert.deepEqual(E.chatEvent("(brb)"), { kind: "chat", what: "ooc" });
  assert.deepEqual(E.chatEvent("/rules how does fear work"), { kind: "chat", what: "/rules" });
  assert.deepEqual(E.chatEvent("/w gm psst"), { kind: "chat", what: "/w" });
  assert.equal(E.chatEvent("  "), null);
  assert.deepEqual(E.due(T, {}, E.chatEvent("/rules x"), PLAYER).map((m) => m.id).sort(), ["ask", "talk"]);
});

test("attacks, defences and Wounds make the fight events", () => {
  const atk = E.rollEvents({ result: { outcome: "success" }, preData: {}, item: { type: "weapon" } });
  assert.ok(atk.some((e) => e.kind === "fight" && e.what === "attack"));
  const def = E.rollEvents({ result: { outcome: "failure" }, preData: { skillName: "Dodge" }, context: { defending: true } });
  assert.ok(def.some((e) => e.what === "defence") && def[0].opposed);
  assert.deepEqual(E.woundEvents(12, 8).map((e) => e.what), ["wounds"]);
  assert.deepEqual(E.woundEvents(3, 0).map((e) => e.what), ["wounds", "zero"]);
  assert.deepEqual(E.woundEvents(8, 12), []);
  assert.deepEqual(E.messageEvents({ system: { opposedTest: {} } }, true).map((e) => e.kind), ["roll", "fight"]);
  assert.deepEqual(E.messageEvents({ type: "handler" }, false), []);
});

test("the host's slow and quiet minutes, and the ready check", () => {
  const s = {};
  assert.deepEqual(E.hostTick(s, { busy: true, count: 1 }, 0, true), []);
  assert.deepEqual(E.hostTick(s, { busy: true, count: 1 }, 61000, true).map((e) => e.what), ["slow"]);
  assert.deepEqual(E.hostTick(s, { busy: false, count: 2 }, 62000, true), []);
  assert.deepEqual(E.hostTick(s, { busy: false, count: 2 }, 130000, true).map((e) => e.what), ["quiet"]);
  assert.deepEqual(E.hostTick({}, { busy: false, count: 0, ready: { open: true } }, 0, false).map((e) => e.what), ["ready"]);
  const q = {};
  E.hostTick(q, { busy: false, count: 0 }, 0, false);
  assert.deepEqual(E.hostTick(q, { busy: false, count: 0 }, 120000, false), [], "no quiet minute before Begin");
});

test("the bridge's run becomes the setting every window reads", () => {
  const r = { running: true, run: { started: 1000, host: "Gamemaster", beats: [{ id: "town", at: 1 }, { id: "end", at: 2 }],
    seen: { talk: { Anna: { at: 1100, turn: 3 } } } } };
  assert.deepEqual(E.fromBridge(r), { started: 1000, host: "Gamemaster", beat: "end", seen: { talk: { Anna: { at: 1100 } } } });
  assert.deepEqual(E.fromBridge({ running: false }), {});
});

test("every signal tutorial.json names can be made by an event this engine or tips.js makes", () => {
  const made = [
    ...E.rollEvents({ result: { outcome: "failure" }, preData: { skillName: "x", testDifficulty: 10 } }, "against"),
    E.chatEvent("hi"), E.chatEvent("/rules x"), ...E.woundEvents(5, 0), ...E.messageEvents({ type: "opposed" }, true),
    { kind: "sheet" }, { kind: "token" }, { kind: "paper" }, { kind: "whisper" }, { kind: "known" }, { kind: "travel" },
    { kind: "map", made: true, tokens: true }, { kind: "light" }, { kind: "door" }, { kind: "fight", what: "start" },
    ...E.rollEvents({ result: {}, preData: {}, context: { defending: true } }),
    ...["begin", "open", "join", "ready", "quiet", "slow", "end"].map((what) => ({ kind: "host", what })),
  ];
  for (const l of T.lessons) assert.ok(made.some((ev) => E.matches(l.signal, ev)), `${l.id}: ${JSON.stringify(l.signal)}`);
});
