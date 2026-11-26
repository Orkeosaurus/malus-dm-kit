// Tests for malus-narrator/voice-queue.js (issue #25, Build 1, brief project-files/briefs/dm-in-chat.md, "Voice per
// listener"): every login plays the DM's clips from its own queue, replies in order and each to its end; a clip not
// rendered yet is waited for up to 30 s, then skipped; Hush drops the whole queue, Skip jumps to the newest reply, and
// a queue more than 30 s behind jumps there by itself after the clip that is playing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { voiceQueue } = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/voice-queue.js")).href);

// a fake clock and a fake player: each clip plays for `len` ms of fake time; clips in `missing` never render,
// clips in `late` render after that many ms
function rig({ len = 5000, missing = [], late = {} } = {}) {
  let t = 100000;
  const played = [], stopped = [];
  let current = null;
  const settle = () => new Promise((r) => setImmediate(r));
  const q = voiceQueue({
    now: () => t,
    sleep: async (ms) => { t += ms; await settle(); },
    ready: async (src) => !missing.includes(src) && (late[src] === undefined || t >= late[src]),
    play: (src) => {
      played.push(src);
      let end;
      const done = new Promise((r) => { end = r; });
      current = { src, end };
      return { done, stop: () => { stopped.push(src); end(); } };
    },
  });
  // let the clip that is playing end (fake time moves on by its length)
  const finish = async () => { await settle(); if (current) { const c = current; current = null; t += len; c.end(); } await settle(); };
  const drain = async (n = 50) => { for (let i = 0; i < n; i++) await finish(); };
  return { q, played, stopped, finish, drain, at: (ms) => { t = ms; }, now: () => t };
}

const msg = (reply, part, t, ...clips) => ({ id: `${reply}.${part}`, reply, t, clips });

test("each message's clips in order, each reply to its end; a newer reply waits its turn", async () => {
  const r = rig();
  r.q.add(msg("r1", 0, r.now(), "a0", "a1"));
  r.q.add(msg("r1", 1, r.now(), "a2"));
  await r.finish();                                  // a0 ends
  r.q.add(msg("r2", 0, r.now(), "b0"));              // a newer reply comes in while a1 plays
  await r.drain();
  assert.deepEqual(r.played, ["a0", "a1", "a2", "b0"]);
  assert.deepEqual(r.stopped, []);
});

test("the same message twice is read once", async () => {
  const r = rig();
  r.q.add(msg("r1", 0, r.now(), "a0"));
  r.q.add(msg("r1", 0, r.now(), "a0"));
  await r.drain();
  assert.deepEqual(r.played, ["a0"]);
});

test("a clip not rendered yet is waited for; after 30 s it is skipped", async () => {
  const r = rig({ missing: ["a1"], late: { a0: 112000 } });
  r.q.add(msg("r1", 0, r.now(), "a0", "a1", "a2"));
  await r.drain();
  assert.deepEqual(r.played, ["a0", "a2"]);
  assert.ok(r.now() >= 112000 + 30000, "waited the full 30 s for a1");
});

test("Hush stops the clip and drops the whole queue; the next reply plays", async () => {
  const r = rig();
  r.q.add(msg("r1", 0, r.now(), "a0", "a1"));
  r.q.add(msg("r2", 0, r.now(), "b0"));
  await r.finish().then(() => null);                 // a0 ends, a1 starts
  r.q.hush();
  await r.drain();
  assert.deepEqual(r.played, ["a0", "a1"]);
  assert.deepEqual(r.stopped, ["a1"]);
  r.q.add(msg("r3", 0, r.now(), "c0"));
  await r.drain();
  assert.deepEqual(r.played, ["a0", "a1", "c0"]);
});

test("Skip jumps to the start of the newest reply, all its messages", async () => {
  const r = rig();
  r.q.add(msg("r1", 0, r.now(), "a0", "a1"));
  r.q.add(msg("r2", 0, r.now(), "b0"));
  r.q.add(msg("r3", 0, r.now(), "c0"));
  r.q.add(msg("r3", 1, r.now(), "c1"));
  await r.finish();
  r.q.skip();                                         // while a1 plays
  await r.drain();
  assert.deepEqual(r.played, ["a0", "a1", "c0", "c1"]);
  assert.deepEqual(r.stopped, ["a1"]);
});

test("more than 30 s behind with a newer reply: after the clip that is playing, the queue jumps to the newest", async () => {
  const r = rig({ len: 20000 });
  const t0 = r.now();
  r.q.add(msg("r1", 0, t0, "a0", "a1", "a2"));          // r1 is read to its end even as it falls behind
  r.q.add(msg("r2", 0, t0, "b0"));                      // posted with r1: by the time r1 ends it is 60 s old
  r.q.add(msg("r3", 0, t0 + 50000, "c0"));
  await r.drain();
  assert.deepEqual(r.played, ["a0", "a1", "a2", "c0"]);
  assert.deepEqual(r.stopped, []);
});

test("not behind: nothing is jumped", async () => {
  const r = rig({ len: 2000 });
  r.q.add(msg("r1", 0, r.now(), "a0"));
  r.q.add(msg("r2", 0, r.now(), "b0"));
  r.q.add(msg("r3", 0, r.now(), "c0"));
  await r.drain();
  assert.deepEqual(r.played, ["a0", "b0", "c0"]);
});

test("held (sound waiting for a click): nothing plays; on release clips older than 20 s are dropped", async () => {
  const r = rig();
  r.q.hold(true);
  r.q.add(msg("r1", 0, r.now(), "a0"));
  await r.drain(3);
  assert.deepEqual(r.played, []);
  r.at(r.now() + 25000);
  r.q.add(msg("r2", 0, r.now() - 5000, "b0"));
  r.q.hold(false, 20000);
  await r.drain();
  assert.deepEqual(r.played, ["b0"]);
});

test("the play button plays that message again now, then the queue goes on", async () => {
  const r = rig();
  r.q.add(msg("r1", 0, r.now(), "a0", "a1"));
  await r.finish();                                   // a0 done, a1 playing
  r.q.again(msg("r0", 0, r.now() - 99999, "z0"));
  await r.drain();
  assert.deepEqual(r.played, ["a0", "a1", "z0"]);
  assert.deepEqual(r.stopped, ["a1"]);
});

test("status says what is playing and how many messages wait", async () => {
  const r = rig();
  assert.deepEqual(r.q.status(), { playing: null, waiting: 0, held: false });
  r.q.add(msg("r1", 0, r.now(), "a0"));
  r.q.add(msg("r2", 0, r.now(), "b0"));
  await new Promise((res) => setImmediate(res));
  assert.deepEqual(r.q.status(), { playing: "a0", waiting: 1, held: false });
});

test("Skip with nothing newer waiting cuts nothing", async () => {
  const r = rig();
  r.q.add(msg("r1", 0, r.now(), "a0", "a1"));
  await new Promise((res) => setImmediate(res));
  r.q.skip();
  await r.drain();
  assert.deepEqual(r.played, ["a0", "a1"]);
  assert.deepEqual(r.stopped, []);
});
