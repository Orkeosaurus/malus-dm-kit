// Tests for Corruption whispers, the player's half (issue #187): malus-narrator/dark-voice.js on a mocked Foundry, with
// whispers.js (which delivers them), corruption.js (what the last points came from) and log.js's line. What is checked: the
// message goes to that player's login alone and makes no sound; the bargain taken and refused, each told to the DM once;
// who may press; the offer that has passed; the off switch; what the bridge hears of the characters.
// Run: node --test tools/test/dark-voice.test.mjs. The real check is the PC step (dm-kit/build-test/dark-voice/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
class Coll extends Array { get(id) { return this.find((x) => x.id === id); } get contents() { return [...this]; } getName(n) { return this.find((x) => x.name === n); } }
const plain = (v) => JSON.parse(JSON.stringify(v));
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));

const every = globalThis.setInterval;
globalThis.setInterval = (...a) => every(...a).unref();   // a page's own look every few seconds holds no test open

let HOOKS, SENT, SOUNDS, QUEUE, DOWN = false, n = 0;
const fire = async (hook, ...a) => { for (const f of HOOKS[hook] ?? []) await f(...a); await tick(); };
function flags(o, hook) {
  o.flags = o.flags ?? {};
  o.getFlag = (s, k) => o.flags[s]?.[k];
  o.setFlag = async (s, k, v) => { (o.flags[s] ??= {})[k] = plain(v); await fire(hook, o, { flags: { [s]: { [k]: v } } }, {}, game.user.id); return o; };
  o.unsetFlag = async (s, k) => { delete o.flags[s]?.[k]; await fire(hook, o, { flags: { [s]: { [`-=${k}`]: null } } }, {}, game.user.id); };
  return o;
}
function actor(o) {
  const a = flags({ type: "character", items: new Coll(), ...o }, "updateActor");
  a.system = { status: { corruption: { value: o.value ?? 0, max: o.max ?? 7 } }, characteristics: { wp: { bonus: 3 }, t: { bonus: 4 } } };
  a.testUserPermission = (u) => (o.owners ?? []).includes(u.id);
  a.updates = [];
  a.update = async (d) => {
    a.updates.push(d);
    const changes = {};
    for (const [k, v] of Object.entries(d)) {
      for (const root of [a, changes]) { const p = k.split("."), last = p.pop(); p.reduce((x, y) => (x[y] ??= {}), root)[last] = v; }
    }
    await fire("updateActor", a, changes, {}, game.user.id);
  };
  return a;
}
// me: whose window this is; every module copy is its own (?w=)
async function world(me = "uC", { value = 4, mine = {} } = {}) {
  HOOKS = {}; SENT = []; SOUNDS = []; QUEUE = [];
  const users = new Coll(...[["uG", "Gamemaster", true, false], ["uC", "Claude", true, true], ["uK", "Kim", false, true], ["uL", "Lee", false, true]]
    .map(([id, name, isGM, active]) => flags({ id, name, isGM, active }, "updateUser")));
  Object.defineProperty(users, "activeGM", { get: () => users.find((u) => u.active && u.isGM) });
  for (const u of users) Object.defineProperty(u, "isSelf", { get: () => game.user.id === u.id });
  const y = actor({ id: "aY", name: "Ysolde Kranz", owners: ["uK"], value, ...mine }), m = actor({ id: "aM", name: "Marten Voss", owners: ["uL"], value: 0 });
  const copy = actor({ id: "aT", name: "Ysolde Kranz (Tutorial)", owners: ["uK"], value: 5, flags: { world: { tutorialCopy: true, tutorialOf: "aY" } } });
  const reg = {}, set = {};
  globalThis.game = { user: users.get(me), users, actors: new Coll(y, m, copy), messages: new Coll(), scenes: Object.assign(new Coll(), { active: null }), combats: new Coll(),
    settings: { register: (s, k, d) => { reg[`${s}.${k}`] = d; }, get: (s, k) => set[`${s}.${k}`] ?? reg[`${s}.${k}`]?.default,
      set: async (s, k, v) => { set[`${s}.${k}`] = v; reg[`${s}.${k}`]?.onChange?.(v); await tick(); } },
    socket: { on: () => {}, emit: (_, p) => { if (p.whisperVoice) SOUNDS.push(p); } } };
  const on = (h, f) => { (HOOKS[h] ??= []).push(f); };
  globalThis.Hooks = { on, once: on, callAll: () => {} };
  globalThis.ui = { chat: { updateMessage: () => {} }, notifications: { info: () => {}, warn: () => {} } };
  globalThis.document = { createElement: () => ({}), head: { appendChild: () => {} }, addEventListener: () => {} };
  globalThis.ChatMessage = { create: async (d) => { const x = flags({ id: `m${++n}`, ...plain(d) }, "updateChatMessage"); game.messages.push(x); return x; } };
  globalThis.fetch = async (url, o) => {
    if (String(url).endsWith("/whispers")) return { ok: true, json: async () => ({ whispers: QUEUE }) };
    if (DOWN) throw new TypeError("Failed to fetch");
    SENT.push({ url: String(url), ...JSON.parse(o?.body ?? "{}") });
    return { ok: true, json: async () => ({ ok: true }) };
  };
  delete globalThis.MalusDarkVoice; delete globalThis.MalusTests; delete globalThis.MalusFallen;
  const V = await import(`${MOD("dark-voice.js")}?w=${++n}`);
  V.registerDarkVoiceSettings();
  V.initDarkVoice();
  return { V, y, m, copy, kim: users.get("uK"), lee: users.get("uL") };
}
const W = (o = {}) => ({ id: "w1", to: ["Ysolde"], text: "The stone is still warm.\nCome <down>.", beats: [], mode: "campaign", voice: true, bargain: "let the runner get away", clips: {}, ready: true, ...o });
const told = () => SENT.filter((s) => s.url.endsWith("/dark-voice"));

test("the message: that player's login alone, the act and its price, no sender and no button in what is stored", async () => {
  const { V, y, kim } = await world();
  const msg = await V.post(W(), { user: kim, pc: "Ysolde" });
  assert.deepEqual(msg.whisper, ["uK"]);
  assert.deepEqual(msg.flags.world.malusWhisper, { id: "w1", to: "uK", pc: "Ysolde", shown: false, voice: true, act: "let the runner get away", actor: "aY" });
  assert.match(msg.content, /<p>The stone is still warm\.<\/p><p>Come &lt;down&gt;\.<\/p>/);
  assert.match(msg.content, /let the runner get away<\/p>.*you lose 1 Corruption point \(Core p\. 183\)/);
  assert.doesNotMatch(msg.content, /button|The DM/);
  const b = y.getFlag("world", "darkBargain");
  assert.deepEqual([b.id, b.state, b.told], ["w1", "open", false]);
  const mood = await V.post(W({ id: "w2", bargain: null }), { user: kim, pc: "Ysolde" });
  assert.doesNotMatch(mood.content, /Corruption/);
  assert.equal(y.getFlag("world", "darkBargain").id, "w1", "a whisper with no bargain leaves the open one alone");
});

test("in the sandbox the bargain is the copy's, and no point is offered to one who has none", async () => {
  const { V, y, copy, kim } = await world();
  await V.post(W({ mode: "tutorial" }), { user: kim, pc: "Ysolde" });
  assert.equal(copy.getFlag("world", "darkBargain").state, "open");
  assert.equal(y.getFlag("world", "darkBargain"), undefined);
  y.system.status.corruption.value = 0;
  const msg = await V.post(W(), { user: kim, pc: "Ysolde" });
  assert.equal(msg.flags.world.malusWhisper.act, undefined);
});

test("taken: one update takes the point and writes the answer; the table's window tells the DM once, privately, with no turn", async () => {
  const { V, y, kim } = await world();
  await V.post(W(), { user: kim, pc: "Ysolde" });
  game.user = kim;                                       // the press in the player's own window ...
  const u = y.updates.length;
  assert.equal(await V.press(y, "w1", "take"), "ok");
  assert.equal(y.system.status.corruption.value, 3);
  assert.deepEqual(Object.keys(y.updates[u]).filter((k) => /corruption|state/.test(k)).sort(), ["flags.world.darkBargain.state", "system.status.corruption.value"]);
  assert.equal(await V.press(y, "w1", "take"), "failed: this offer has passed", "a second press takes nothing");
  assert.equal(y.system.status.corruption.value, 3);
  assert.equal(told().length, 0, "the player's window tells nobody");
  game.user = game.users.get("uC");                      // ... and the table's window hears of it
  await fire("updateActor", y, { flags: { world: { darkBargain: { state: "taken" } } } });
  await tick(20);
  await fire("updateActor", y, { flags: { world: { darkBargain: { state: "taken" } } } });
  assert.equal(told().length, 1);
  assert.deepEqual(told()[0], { url: "http://127.0.0.1:30777/dark-voice", op: "answer", mode: "campaign", pc: "Ysolde Kranz", act: "let the runner get away", state: "taken", value: 3, max: 7 });
  assert.equal(game.messages[0].flags.world.malusWhisper.answer, "taken", "the card keeps its answer when a later offer comes");
});

test("refused: no point, and the DM hears that nothing follows", async () => {
  const { V, y, kim } = await world();
  await V.post(W(), { user: kim, pc: "Ysolde" });
  game.user = kim;
  assert.equal(await V.press(y, "w1", "refuse"), "ok");
  assert.equal(y.system.status.corruption.value, 4);
  game.user = game.users.get("uC");
  await fire("updateActor", y, { flags: { world: { darkBargain: { state: "refused" } } } });
  await tick(20);
  assert.equal(told().length, 1);
  assert.equal(told()[0].state, "refused");
});

test("only the character's own player answers, and not an old offer", async () => {
  const { V, y, kim, lee } = await world();
  await V.post(W(), { user: kim, pc: "Ysolde" });
  for (const u of [lee, game.users.get("uC"), game.users.get("uG")]) { game.user = u; assert.match(await V.press(y, "w1", "take"), /^refused/, u.name); }
  game.user = kim;
  assert.match(await V.press(y, "w0", "take"), /passed/);
  y.flags.world.darkBargain.at = Date.now() - 7 * 3600e3;
  assert.match(await V.press(y, "w1", "take"), /passed/);
  assert.equal(y.system.status.corruption.value, 4);
});

test("the bridge down when it was answered: the DM is told before a later bargain takes its place, and the old card keeps its answer", async () => {
  const { V, y, kim } = await world();
  await V.post(W(), { user: kim, pc: "Ysolde" });
  DOWN = true;
  game.user = kim; await V.press(y, "w1", "refuse"); game.user = game.users.get("uC");
  await fire("updateActor", y, { flags: { world: { darkBargain: { state: "refused" } } } });
  await tick(20);
  assert.equal(y.getFlag("world", "darkBargain").told, false);
  DOWN = false;
  await V.post(W({ id: "w2", bargain: "sleep on your watch" }), { user: kim, pc: "Ysolde" });
  assert.deepEqual(told().map((t) => [t.act, t.state]), [["let the runner get away", "refused"]]);
  const b = y.getFlag("world", "darkBargain");
  assert.deepEqual([b.id, b.state, b.told], ["w2", "open", false], "the new one is open, and its own answer is still to tell");
  assert.equal(game.messages[0].flags.world.malusWhisper.answer, "refused");
});

test("an answer given while no table was in is told at the table's next start", async () => {
  const w = await world("uC", { mine: { flags: { world: { darkBargain: { id: "w1", act: "sleep", state: "refused", at: Date.now(), by: "uK", value: null, told: false } } } } });
  await tick(20);
  assert.equal(told().length, 1);
  assert.equal(w.y.getFlag("world", "darkBargain").told, true);
});

test("under the words: the buttons, the answer, the way to switch it off", async () => {
  const { V } = await world();
  const open = V.footHtml({ act: "x", state: "open", can: true, off: false });
  assert.match(open, /data-voice="take">Take it<.*data-voice="refuse">Refuse<.*data-voice="off">No whispers for my character/);
  assert.match(V.footHtml({ act: "x", state: "open", can: false }), /data-voice="take" disabled/);
  for (const [state, words] of [["taken", /Taken\. The act is yours to play/], ["refused", /Nothing comes of it/], ["passed", /offer has passed/]]) {
    const h = V.footHtml({ act: "x", state, can: true });
    assert.match(h, words); assert.doesNotMatch(h, /<button/);
  }
  assert.doesNotMatch(V.footHtml({ state: "passed", can: true }), /offer|button/, "no bargain, nothing to answer");
  assert.match(V.footHtml({ can: true, off: true }), /Whispers are off.*data-voice="on"/);
});

test("the switch is the player's own, and nothing is posted to one who wants none", async () => {
  const { V, kim } = await world("uK");
  await game.settings.set("malus-narrator", "darkVoiceOff", true);
  assert.equal(kim.getFlag("world", "noDarkVoice"), true);
  assert.equal(await V.post(W(), { user: kim, pc: "Ysolde" }), null);
  assert.equal(game.messages.length, 0);
  assert.equal(V.rows("campaign")[0].off, true);
  await game.settings.set("malus-narrator", "darkVoiceOff", false);
  assert.equal(V.rows("campaign")[0].off, false);
});

test("what the bridge hears: characters with Corruption whose players are in, by the map the table is on", async () => {
  const { V, y, m, kim } = await world("uC", { mine: { flags: { world: { corruptionCause: "the warpstone shard" } } } });
  assert.deepEqual(V.rows("campaign"), [{ pc: "Ysolde Kranz", user: "Kim", value: 4, max: 7, cause: "the warpstone shard", off: false, owed: false, open: false }]);
  assert.deepEqual(V.rows("tutorial").map((r) => [r.pc, r.value]), [["Ysolde Kranz (Tutorial)", 5]]);
  globalThis.MalusTests = { owed: ({ actor: a }) => (a.id === "aY" ? [{}] : []) };
  assert.equal(V.rows("campaign")[0].owed, true);
  globalThis.MalusTests = { owed: ({ actor: a }) => (a.id === "aM" ? [{}] : []) };
  assert.equal(V.rows("campaign")[0].owed, true, "another player's test waits: the moment is not quiet");
  m.testUserPermission = () => false;
  assert.equal(V.rows("campaign")[0].owed, false, "but not one of a character nobody is in for");
  delete globalThis.MalusTests;
  y.flags.world.mutationCard = { stage: "choice" };
  assert.equal(V.rows("campaign")[0].owed, true, "a mutation card still open");
  y.flags.world.mutationCard = { stage: "taken" };
  await V.post(W(), { user: kim, pc: "Ysolde" });
  assert.deepEqual([V.rows("campaign")[0].owed, V.rows("campaign")[0].open], [false, true]);
  kim.active = false;
  assert.deepEqual(V.rows("campaign"), []);
});

test("whispers.js delivers it once, with no sound; an ordinary note is as it was", async () => {
  const { kim } = await world();
  await import(`${MOD("whispers.js")}?w=${++n}`);
  await fire("ready");
  QUEUE = [W({ clips: {} })];
  await game.malusWhisper.deliverNow(); await game.malusWhisper.deliverNow();
  assert.equal(game.messages.length, 1);
  assert.equal(game.messages[0].flags.world.malusWhisper.shown, true);
  assert.equal(SOUNDS.length, 0);
  assert.deepEqual(SENT.filter((s) => s.url.endsWith("/whisper-status"))[0].done, ["w1"]);
  kim.flags.world = { noDarkVoice: true };
  QUEUE = [W({ id: "w9" })];
  await game.malusWhisper.deliverNow();
  assert.equal(game.messages.length, 1, "switched off: nothing comes");
  assert.deepEqual(SENT.filter((s) => s.url.endsWith("/whisper-status")).at(-1).done, ["w9"], "and it is not tried again");
  QUEUE = [{ id: "w5", to: ["Ysolde"], text: "The guard's hand shakes.", beats: [], mode: "campaign", clips: { 0: "a.mp3" }, ready: true }];
  await game.malusWhisper.deliverNow();
  assert.match(game.messages[1].content, /Private, for Ysolde only/);
  assert.equal(SOUNDS.length, 1);
});

test("the action log keeps its words out, when it comes, when it is changed and when it is deleted; the Gamemaster window folds it", () => {
  const src = (f) => readFileSync(new URL(MOD(f)), "utf8"), log = src("log.js");
  assert.match(log, /const words = \(msg, n\) => \(msg\.flags\?\.world\?\.malusWhisper\?\.voice \? "\(its words are kept out of this log\)"/);
  assert.equal(log.match(/strip\((?:m|msg)\.content/g).length, 1, "a message's content is written by words() alone");
  assert.match(src("whispers.js"), /f\.voice \? `What whispered to \$\{f\.pc\}`/);
});
