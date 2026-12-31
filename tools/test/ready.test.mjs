// Tests for malus-narrator/ready.js and the panel relay's /ready rules (thread "Add ready checks and emotes, fix
// roll claiming", 2026-11-20). The bridge side: dm-kit/panel/test_ready.py.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const USERS = new Map([["uGM", { id: "uGM", name: "Gamemaster", isGM: true }], ["uSable", { id: "uSable", name: "Sable", isGM: false }]]);
let handler = null;
const sent = [], calls = [];
globalThis.game = {
  user: USERS.get("uGM"),
  users: { get: (id) => USERS.get(id), find: (f) => [...USERS.values()].find(f), filter: (f) => [...USERS.values()].filter(f) },
  socket: { on: (ch, fn) => { handler = fn; }, emit: (ch, msg) => sent.push(msg) },
};
globalThis.fetch = async (url, opts) => { calls.push({ url, body: opts?.body ? JSON.parse(opts.body) : undefined }); return { json: async () => ({ ok: true }) }; };
const M = "dm-kit/voice/foundry-module/malus-narrator/";
const { initRelay } = await import(pathToFileURL(path.join(ROOT, M, "panel.js")).href);
const { expectedPeople, viewFor } = await import(pathToFileURL(path.join(ROOT, M, "ready.js")).href);
initRelay();

const READY = {
  id: "rc1", reason: "the session starts", open: true, closed: null,
  expected: [{ id: "uSable", name: "Sable" }, { id: "uDustin", name: "Dustin (Player)" }],
  answers: { uSable: { name: "Sable", answer: "ready" } },
};

test("expected: logged-in logins that play a PC, never the Claude login", () => {
  const got = expectedPeople([
    { id: "a", name: "Sable", active: true, plays: true },
    { id: "b", name: "Riki", active: false, plays: true },
    { id: "c", name: "Claude", active: true, isGM: true, plays: true },
    { id: "d", name: "Gamemaster", active: true, isGM: true, plays: false },
    { id: "e", name: "Dustin (Player)", active: true, plays: true },
  ]);
  assert.deepEqual(got, [{ id: "a", name: "Sable" }, { id: "e", name: "Dustin (Player)" }]);
});

test("a player who is expected gets the buttons and sees everyone", () => {
  const v = viewFor(READY, { id: "uDustin", name: "Dustin (Player)", isGM: false, plays: true });
  assert.equal(v.canAnswer, true);
  assert.equal(v.canStart, false);
  assert.equal(v.mine, null);
  assert.deepEqual(v.rows, [{ name: "Sable", state: "ready" }, { name: "Dustin (Player)", state: "waiting" }]);
});

test("the game's owner can start anyway: a GM login that plays no PC, which does not answer, or their own seat, which does", () => {
  const seat = viewFor(READY, { id: "uDustin", name: "Dustin (Player)", isGM: false, owner: true, plays: true });
  assert.equal(seat.canStart, true);
  assert.equal(seat.canAnswer, true);
  const v = viewFor(READY, { id: "uGM", name: "Gamemaster", isGM: true, owner: true, plays: false });
  assert.equal(v.canAnswer, false);
  assert.equal(v.canStart, true);
});

test("the hidden Claude login and a login with no PC see nothing", () => {
  assert.equal(viewFor(READY, { id: "uC", name: "Claude", isGM: true, plays: false }), null);
  assert.equal(viewFor(READY, { id: "uX", name: "Watcher", isGM: false, plays: false }), null);
  assert.equal(viewFor(null, { id: "uSable", name: "Sable", plays: true }), null);
});

test("a closed check shows how it closed, without buttons", () => {
  const v = viewFor({ ...READY, open: false, closed: "ready" }, { id: "uSable", name: "Sable", plays: true });
  assert.equal(v.title, "Everyone's ready");
  assert.equal(v.canAnswer, false);
});

async function ask(from, body) {
  sent.length = 0; calls.length = 0;
  await handler({ malusApi: { id: "r" + Math.random(), to: "uGM", from, path: "/ready", body } });
  return { reply: sent.find((m) => m.malusApiReply)?.malusApiReply, call: calls[0] };
}

test("a relayed answer is stamped with the socket's sender, not the body", async () => {
  const { call } = await ask("uSable", { op: "answer", id: "rc1", answer: "ready", user_id: "uGM", user: "Gamemaster" });
  assert.equal(call.body.user_id, "uSable");
  assert.equal(call.body.user, "Sable");
});

test("a player cannot start, close or set who is expected through the relay", async () => {
  for (const op of ["start", "anyway", "expect", "cancel"]) {
    const { reply, call } = await ask("uSable", { op });
    assert.equal(call, undefined, op);
    assert.equal(reply, undefined, op);
  }
});
