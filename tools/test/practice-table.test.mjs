// Tests for a practice night at a table with no Gamemaster window (issue #168, brief
// project-files/briefs/one-window-player.md): who may be in the game (dm-kit/practice/who.mjs), and the night's sound
// (malus-narrator/practice.js): off in every window that makes any, Foundry Tube held off by the table's own window.
// In Foundry: dm-kit/build-test/practice/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const M = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const W = await import(pathToFileURL(path.join(ROOT, "dm-kit/practice/who.mjs")).href);

test("who may be in: the owner at their seat or at a Gamemaster window when the night starts, and nobody who comes later", () => {
  const before = { present: [], gms: ["Gamemaster"], seats: [] };
  assert.equal(W.notNow(before), null);
  assert.equal(W.notNow({ present: [], gms: [], seats: ["The Owner"] }), null, "the owner's seat starts a night");
  assert.equal(W.notNow({ present: [], gms: [], seats: [] }), null, "and it runs with the hidden login alone");
  assert.match(W.notNow({ present: ["A Player"], gms: [], seats: [] }), /someone is in the game: A Player/);
  assert.deepEqual(W.foreign({ present: [], gms: ["Gamemaster"], seats: [] }, before), [], "that window loading again is no news");
  assert.deepEqual(W.foreign({ present: ["A Player"], gms: ["Gamemaster"], seats: ["The Owner"] }, before), ["A Player", "The Owner"]);
  assert.deepEqual(W.soundWindows({ present: [], gms: ["Gamemaster"], seats: ["The Owner"] }), ["Gamemaster", "The Owner"]);
});

test("a hidden login on an older build is not loaded again under a player who is in: the night is refused first", () => {
  const s = (present, knowsSeat) => ({ present, gms: [], seats: [], knowsSeat });
  assert.match(W.notYet(s(["A Player"], true)), /A Player/);
  assert.equal(W.notYet(s([], true)), null);
  assert.equal(W.notYet(s(["The Owner"], false)), null, "that page can't tell whose login it is: asked again on the new one");
  assert.match(W.notYet(s(["The Owner", "A Player"], false)), /A Player/, "two can't both be the owner");
});

// ---------------------------------------------------------------- one window of the night
class Users extends Array {
  static get [Symbol.species]() { return Array; }
  get(id) { return this.find((u) => u.id === id); }
  get activeGM() { return this.find((u) => u.active && u.isGM) ?? null; }
}
const flag = (on) => ({ getFlag: (s, k) => (on && k === "practice" ? true : undefined) });
const users = new Users(
  { id: "gm", name: "Gamemaster", isGM: true, active: false, ...flag() }, { id: "cl", name: "Claude", isGM: true, active: true, ...flag() },
  { id: "owner", name: "The Owner", isGM: false, active: true, ...flag() }, { id: "bo", name: "Bo", isGM: false, active: false, ...flag(true) });
const vol = { globalPlaylistVolume: 0.5, globalAmbientVolume: 0.4, globalInterfaceVolume: 0.3 };
const pc = { id: "pc1", name: "Berta", type: "character", getFlag: () => undefined, testUserPermission: (u) => u.id === "owner" };
const store = new Map(), sockets = [], sent = [], stopped = [], timers = [];
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
globalThis.Hooks = { on() {}, once() {}, callAll() {} };
globalThis.game = { users, actors: new Users(pc), user: users.get("cl"), scenes: [], messages: { contents: [] },
  macros: { getName: () => ({ execute: ({ args }) => stopped.push([game.user.id, args.action]) }) },
  settings: { get: (m, k) => (m === "core" ? vol[k] : k === "gmPlays" ? "Berta" : undefined), set: async (m, k, v) => { vol[k] = v; } },
  socket: { on: (ch, fn) => sockets.push(fn), emit: (ch, m) => sent.push(m) } };
globalThis.document = { querySelectorAll: () => [], querySelector: () => null };
const P = await import(pathToFileURL(path.join(M, "practice.js")).href);
// the window of one login: its listeners, its handle
function open(id) {
  game.user = users.get(id);
  sockets.length = 0; sent.length = 0; timers.length = 0; stopped.length = 0;
  const was = globalThis.setInterval;
  P.initPractice();
  return { api: globalThis.MalusPractice, hear: async (m) => { globalThis.setInterval = (fn) => { timers.push(fn); return timers.length; };
    try { for (const fn of sockets) await fn(m, "cl"); } finally { globalThis.setInterval = was; } } };
}

test("the night's sound: off and back at the owner's seat as in a Gamemaster window; the seat stops no music, it is not the table", async () => {
  const seat = open("owner");
  await seat.hear({ practiceSound: "mute", from: "cl" });
  assert.deepEqual(Object.values(vol), [0, 0, 0]);
  assert.deepEqual(sent.at(-1), { practiceVolumes: { ...vol }, to: "cl", by: "The Owner", muted: true });
  assert.deepEqual(stopped, []);
  await seat.hear({ practiceSound: "unmute", from: "cl" });
  assert.deepEqual(Object.values(vol), [0.5, 0.4, 0.3]);
  await seat.hear({ practiceSound: "mute", from: "bo" });
  assert.deepEqual(Object.values(vol), [0.5, 0.4, 0.3], "only the hidden login says so");
  const bo = open("bo");
  await bo.hear({ practiceSound: "mute", from: "cl" });
  assert.equal(sent.length, 0, "a stand-in's window is silent from its start");
});

test("a night that ended while the owner's window was shut: its sound comes back at the next load, whichever login it is", async () => {
  store.set("malusPracticeVolumes", JSON.stringify({ globalPlaylistVolume: 0.9 })); vol.globalPlaylistVolume = 0;
  open("owner");
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(vol.globalPlaylistVolume, 0.9);
  assert.equal(store.size, 0);
});

test("Foundry Tube is held off by the hidden login while it is the table, from its own word and after its page comes back mid-night", async () => {
  const at = globalThis.setInterval;
  globalThis.setInterval = (fn) => { timers.push(fn); return { unref() {} }; };
  try {
    const cl = open("cl");
    globalThis.setInterval = (fn) => { timers.push(fn); return { unref() {} }; };
    cl.api.sound("mute");
    assert.deepEqual(stopped, [["cl", "stop"]]);
    assert.deepEqual(sent.at(-1), { practiceSound: "mute", from: "cl" });
    assert.equal(cl.api.ownSeat("owner"), true); assert.equal(cl.api.ownSeat("bo"), false);
    cl.api.sound("ask");
    timers.at(-1)();
    assert.equal(stopped.length, 2, "asking changes nothing");
    cl.api.sound("unmute");
    users.get("bo").active = true;
    globalThis.setInterval = (fn) => { timers.push(fn); return { unref() {} }; };
    const again = open("cl");
    assert.deepEqual(stopped, [["cl", "stop"]], "a stand-in is in: the night is on");
    users.get("bo").active = false;
    timers.at(-1)();
    assert.equal(stopped.length, 1, "they are gone: over");
    assert.ok(again.api);
  } finally { globalThis.setInterval = at; users.get("bo").active = false; }
});

test("windows.mjs waits for the module's own build of practice.js", () => {
  const build = (f, re) => readFileSync(path.join(ROOT, f), "utf8").match(re)[1];
  assert.equal(build("dm-kit/practice/windows.mjs", /const BUILD = "(.*?)"/), build("dm-kit/voice/foundry-module/malus-narrator/practice-engine.js", /export const BUILD = "(.*?)"/));
});
