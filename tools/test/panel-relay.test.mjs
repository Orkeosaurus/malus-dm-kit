// Tests for the Talk to the DM panel's relay (malus-narrator/panel.js initRelay; thread "Keep private messages to the
// DM private", 2026-11-20). Players on their own computers reach the bridge through the table GM's window, and its
// answer goes out over Foundry's socket to every window: so the GM window filters the conversation for the player who
// asked before it sends it (private.js), and stamps a /say with the socket's sender, never what the body claims.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const USERS = new Map([["uGM", { id: "uGM", name: "Gamemaster", isGM: true }], ["uSable", { id: "uSable", name: "Sable", isGM: false }],
  ["uRiki", { id: "uRiki", name: "Riki", isGM: false }]]);
const HISTORY = [
  { role: "dm", text: "The door creaks.", t: 1 },
  { role: "player", text: "Is the innkeeper lying?", private: true, by: "uSable", who: "Sable (Miri)", t: 2 },
  { role: "note", text: "The DM sent Miri a private note.", secret: true, t: 3 },
];
let handler = null;
const sent = [], to = [], calls = [];       // to: whose sockets alone each message goes to, or null for all
globalThis.game = {
  user: USERS.get("uGM"),
  users: { get: (id) => USERS.get(id), find: (f) => [...USERS.values()].find(f), filter: (f) => [...USERS.values()].filter(f) },
  socket: { on: (ch, fn) => { handler = fn; }, emit: (ch, msg, opts) => { sent.push(msg); to.push(opts?.recipients ?? null); } },
};
globalThis.fetch = async (url, opts) => {
  calls.push({ url, body: opts?.body ? JSON.parse(opts.body) : undefined });
  return { json: async () => (String(url).includes("/state") ? { busy: false, count: HISTORY.length, history: HISTORY } : { ok: true }) };
};
const { initRelay, relayLocal, api } = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/panel.js")).href);
initRelay();

async function ask(from, p, body) {
  sent.length = 0;
  await handler({ malusApi: { id: "r" + Math.random(), to: "uGM", from, path: p, body } });
  return sent.find((m) => m.malusApiReply)?.malusApiReply;
}

test("another player's relayed /state has no private message in it", async () => {
  const r = await ask("uRiki", "/state?since=0&mode=campaign");
  assert.equal(r.to, "uRiki");
  const blob = JSON.stringify(r);
  assert.ok(!blob.includes("innkeeper"), blob);
  assert.ok(!blob.includes("private note"), blob);
  assert.deepEqual(r.result.history.map((e) => e.role), ["dm", "hidden", "hidden"]);
  assert.equal(r.result.count, 3);
});

test("the sender's relayed /state keeps their own message", async () => {
  const r = await ask("uSable", "/state?since=0&mode=campaign");
  assert.equal(r.result.history[1].text, "Is the innkeeper lying?");
  assert.equal(r.result.history[2].role, "hidden");
});

test("the owner's seat's own /state goes to that login alone: it has the machine's lines in it (#168)", async () => {
  const { ownersAre } = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/party.js")).href);
  to.length = 0;
  await ask("uRiki", "/state?since=0&mode=campaign");
  assert.deepEqual(to, [null], "a player's, as it always went");
  ownersAre(["uRiki"]);
  try {
    to.length = 0;
    const r = await ask("uRiki", "/state?since=0&mode=campaign");
    assert.deepEqual(to, [["uRiki"]]);
    assert.ok(!JSON.stringify(r).includes("innkeeper"), "another player's private words are not in it either");
  } finally { ownersAre([]); }
});

test("no player's window says how far the table has read", async () => {
  calls.length = 0;
  assert.equal(await ask("uRiki", "/state?mode=campaign&table=combat"), undefined);
  assert.equal(calls.length, 0);
});

test("a relayed /say carries the socket's sender as user_id", async () => {
  calls.length = 0;
  await ask("uSable", "/say", { text: "psst", kind: "whisper", in_log: true, user_id: "uRiki" });
  const say = calls.find((c) => c.url.endsWith("/say"));
  assert.equal(say.body.user_id, "uSable");
});

test("a call from someone who isn't a user of the world goes nowhere", async () => {
  calls.length = 0;
  const r = await ask("uNobody", "/state?since=0");
  assert.equal(r, undefined);
  assert.equal(calls.length, 0);
});

test("a relayed /typing carries the socket's sender and their login's name (gather the table, #57)", async () => {
  calls.length = 0;
  await ask("uSable", "/typing", { on: true, pc: "Miri Starling", user: "Riki", user_id: "uRiki" });
  const t = calls.find((c) => c.url.endsWith("/typing"));
  assert.deepEqual([t.body.user_id, t.body.user, t.body.on, t.body.pc], ["uSable", "Sable", true, "Miri Starling"]);
  calls.length = 0;
  await ask("uGM", "/typing", { on: false, pc: "Gundrik Gimlisnev", user: "Gundrik" });
  const g = calls.find((c) => c.url.endsWith("/typing"));
  assert.deepEqual([g.body.user_id, g.body.user], ["uGM", "Gundrik"], "a GM login names the PC it plays");
});

test("a relayed /rules-show goes to the GM window's own handler with the socket's sender, never the bridge (#109)", async () => {
  const got = [];
  relayLocal("/rules-show", async (body, sender) => { got.push({ body, sender }); return { ok: true }; });
  calls.length = 0;
  const r = await ask("uSable", "/rules-show", { id: "r1", user_id: "uRiki", user: "Riki", answer: "forged words" });
  assert.equal(calls.length, 0, "the bridge is not called");
  assert.deepEqual(r.result, { ok: true });
  assert.equal(got[0].sender.id, "uSable");
  assert.deepEqual([got[0].body.user_id, got[0].body.user], ["uSable", "Sable"]);
});

test("the GM window's own /rules-show runs at once, with itself as the sender", async () => {
  const got = [];
  relayLocal("/rules-show", async (body, sender) => { got.push(sender.id); return { ok: true }; });
  USERS.get("uGM").active = true;
  globalThis.canvas ??= { scene: null };
  calls.length = 0; sent.length = 0;
  assert.deepEqual(await api("/rules-show", { key: "turn" }), { ok: true });
  assert.deepEqual(got, ["uGM"]);
  assert.equal(calls.length, 0);
  assert.equal(sent.length, 0, "nothing over the socket");
  delete USERS.get("uGM").active;
});

test("a relayed /rules-quick reaches the bridge as a GET", async () => {
  calls.length = 0;
  const r = await ask("uSable", "/rules-quick");
  assert.ok(r.result);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.endsWith("/rules-quick"));
  assert.equal(calls[0].body, undefined);
});
