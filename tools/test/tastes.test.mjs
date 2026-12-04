// Tests for malus-narrator/tastes.js and the panel relay's /tastes rules (issue #77, what each player enjoys).
// The bridge side: dm-kit/panel/test_tastes.py and test_tastes_bridge.py.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const USERS = new Map([["uGM", { id: "uGM", name: "Gamemaster", isGM: true }], ["uSable", { id: "uSable", name: "Sable", isGM: false }],
  ["uRiki", { id: "uRiki", name: "Riki", isGM: false }]]);
let handler = null;
const sent = [], calls = [];
globalThis.game = {
  user: USERS.get("uGM"),
  users: { get: (id) => USERS.get(id), find: (f) => [...USERS.values()].find(f), filter: (f) => [...USERS.values()].filter(f) },
  socket: { on: (ch, fn) => { handler = fn; }, emit: (ch, msg, opts) => sent.push({ msg, opts }) },
};
globalThis.fetch = async (url, opts) => {
  calls.push({ url, body: opts?.body ? JSON.parse(opts.body) : undefined });
  return { json: async () => ({ ok: true, note: { name: "asker" } }) };
};
const M = "dm-kit/voice/foundry-module/malus-narrator/";
const { initRelay } = await import(pathToFileURL(path.join(ROOT, M, "panel.js")).href);
const { shouldOpen, formModel, formAnswer } = await import(pathToFileURL(path.join(ROOT, M, "tastes.js")).href);
initRelay();

const KINDS = [{ id: "fights", name: "Fights", means: "Blows." }, { id: "talking", name: "Talking to people", means: "Talk." }];

async function relay(from, body) {
  sent.length = 0; calls.length = 0;
  await handler({ malusApi: { id: "t" + Math.random(), to: "uGM", from, path: "/tastes", body } });
  return { reply: sent.find((m) => m.msg.malusApiReply), call: calls[0] };
}

test("the form opens only for an expected login that has not answered, never for Claude, once", () => {
  const t = { id: "tq1", kind: "quiz", open: true, expected: ["uSable"], answered: [] };
  assert.equal(shouldOpen(t, { id: "uSable", name: "Sable" }, new Set()), true);
  assert.equal(shouldOpen(t, { id: "uRiki", name: "Riki" }, new Set()), false);        // no PC, or has a quiz: not asked
  assert.equal(shouldOpen(t, { id: "uC", name: "Claude" }, new Set()), false);
  assert.equal(shouldOpen({ ...t, answered: ["uSable"] }, { id: "uSable", name: "Sable" }, new Set()), false);
  assert.equal(shouldOpen(t, { id: "uSable", name: "Sable" }, new Set(["tq1"])), false);
  assert.equal(shouldOpen({ ...t, open: false }, { id: "uSable", name: "Sable" }, new Set()), false);
  assert.equal(shouldOpen(null, { id: "uSable", name: "Sable" }, new Set()), false);
});

test("the form shows this player's own marks, nothing marked until they mark it, and Seems only outside the quiz", () => {
  const note = { marks: { talking: "love" }, words: "haggling", seems: ["Talking to people: asked everyone"] };
  const q = formModel(KINDS, note, "quiz");
  assert.equal(q.title, "What do you enjoy?");
  assert.deepEqual(q.rows.map((r) => r.mark), [null, "love"]);
  assert.deepEqual(q.seems, []);
  assert.deepEqual(q.buttons, ["save", "notnow"]);
  const mine = formModel(KINDS, note, "mine");
  assert.deepEqual(mine.seems, ["Talking to people: asked everyone"]);
  assert.equal(mine.correction, true);
  assert.deepEqual(formModel(KINDS, note, "check").buttons, ["still", "changed"]);
  assert.equal(formModel(KINDS, null, "quiz").rows.every((r) => r.mark === null), true);
});

test("the answer keeps only kinds on the list and real marks, and one line of 200", () => {
  const a = formAnswer(KINDS, { fights: "less", talking: "adore", bogus: "love" }, "a\nb " + "x".repeat(300), "fix\nthis");
  assert.deepEqual(a.marks, { fights: "less" });
  assert.equal(a.words.includes("\n"), false);
  assert.equal(a.words.length, 200);
  assert.equal(a.correction, "fix this");
});

test("relay: a player's get carries the socket's sender, never the body's, and is marked as relayed", async () => {
  const { call } = await relay("uSable", { op: "get", user_id: "uRiki", user: "Riki" });
  assert.equal(call.body.user_id, "uSable");
  assert.equal(call.body.user, "Sable");
  assert.equal(call.body.via, "relay");
});

test("relay: the answer goes to the asker's sockets alone", async () => {
  const { reply } = await relay("uSable", { op: "get" });
  assert.deepEqual(reply.opts, { recipients: ["uSable"] });
  assert.equal(reply.msg.malusApiReply.to, "uSable");
});

test("relay: a player cannot ask for the DM's block, start a quiz or force a read", async () => {
  for (const op of ["all", "start", "read", "expect", "cancel"]) {
    const { call, reply } = await relay("uSable", { op });
    assert.equal(call, undefined, op);
    assert.equal(reply, undefined, op);
  }
});

test("relay: other paths still answer as before, to every window", async () => {
  sent.length = 0; calls.length = 0;
  await handler({ malusApi: { id: "x1", to: "uGM", from: "uSable", path: "/rules", body: { text: "q" } } });
  const r = sent.find((m) => m.msg.malusApiReply);
  assert.equal(r.opts, undefined);
});

test("a player login that could reach the bridge itself still sends its tastes through the GM window", async () => {
  const { api } = await import(pathToFileURL(path.join(ROOT, M, "panel.js")).href);
  globalThis.foundry = { utils: { randomID: () => "r" + Math.random().toString(36).slice(2) } };
  globalThis.canvas ??= { scene: null };
  const was = game.user;
  game.user = USERS.get("uSable");
  USERS.get("uGM").active = true;
  sent.length = 0; calls.length = 0;
  try {
    const p = api("/tastes", { op: "all" }).catch(() => null);
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(calls.length, 0, "no direct call to the bridge");
    const out = sent.find((m) => m.msg.malusApi);
    assert.equal(out?.msg.malusApi.path, "/tastes");
    assert.equal(out.msg.malusApi.from, "uSable");
    handler({ malusApiReply: { id: out.msg.malusApi.id, to: "uSable", result: { ok: false } } });
    await p;
  } finally { game.user = was; }
});
