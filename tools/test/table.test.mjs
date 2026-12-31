// Tests for which window acts as the table while a Gamemaster window loads (issue #135; brief
// project-files/briefs/table-while-loading.md): malus-narrator/table.js. A small Foundry of several windows on one
// socket, with a clock the test moves. The real Foundry is the PC step's (dm-kit/build-test/table-window/).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const M = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const { createTable, repliesPath, newReplies } = await import(pathToFileURL(path.join(M, "table.js")).href);

// ---------------------------------------------------------------- several windows, one server
const LOGINS = [{ id: "gm", name: "Gamemaster", isGM: true }, { id: "cl", name: "Claude", isGM: true }, { id: "p1", name: "Sable", isGM: false }];
class Users extends Array {
  get(id) { return this.find((u) => u.id === id); }
  get activeGM() { return [...this].filter((u) => u.active && u.isGM).sort((a, b) => (a.id < b.id ? -1 : 1))[0] ?? null; }
}
class World {
  constructor() { this.t = 1000; this.jobs = []; this.windows = new Map(); this.sent = []; }
  // the clock: every job due by then, in order
  async pass(ms) {
    const end = this.t + ms;
    for (;;) {
      const next = this.jobs.filter((j) => j.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      this.t = Math.max(this.t, next.at);
      if (next.every) next.at += next.every; else this.jobs.splice(this.jobs.indexOf(next), 1);
      next.fn();
      await settled();
    }
    this.t = end;
    await settled();
  }
  timer(fn, ms, every = 0) { const j = { fn, at: this.t + ms, every }; this.jobs.push(j); return j; }
  // a login connects: its page is only loading. old: that window runs the module from before this build
  connect(id, { old = false } = {}) {
    const world = this;
    const w = { id, did: [], told: [], sockets: [], hooks: {} };
    const users = new Users(...LOGINS.map((u) => ({ ...u, isSelf: u.id === id, active: world.windows.has(u.id) || u.id === id })));
    w.game = { user: null, users,
      socket: { on: (ch, fn) => w.sockets.push(fn), emit: (ch, msg) => { world.sent.push({ from: id, msg }); for (const o of world.windows.values()) if (o !== w) for (const fn of o.sockets) fn(structuredClone(msg), id); } } };
    w.game.user = w.game.users.get(id);
    for (const o of this.windows.values()) { o.game.users.get(id).active = true; for (const fn of o.hooks.userConnected ?? []) fn(o.game.users.get(id), true); }
    this.windows.set(id, w);
    if (!old) {
      w.table = createTable({ G: () => w.game, now: () => world.t, later: (fn, ms) => world.timer(fn, ms), cancel: (j) => { const i = world.jobs.indexOf(j); if (i >= 0) world.jobs.splice(i, 1); },
        every: (fn, ms) => world.timer(fn, ms, ms), tell: (text, how) => w.told.push({ text, how }), on: (h, fn) => (w.hooks[h] ??= []).push(fn), log: () => {} });
      w.table.loading();
      w.table.onPress("letGo", (m) => w.did.push(m.what));
    }
    return w;
  }
  // Foundry is ready there (the narrator starts loading its parts), then every part is in
  async ready(w) { w.table.start(); await settled(); }
  async allIn(w) { const p = w.table.scriptsIn(); await settled(); await this.pass(5); await this.pass(2000 - 5); await p; }
  table(w) { return w.table.scriptsIn(); }                      // the same, its time left to the test
  async open(id) { const w = this.connect(id); await this.ready(w); await this.allIn(w); return w; }
  close(w) {
    this.windows.delete(w.id);
    for (const o of this.windows.values()) { o.game.users.get(w.id).active = false; for (const fn of o.hooks.userConnected ?? []) fn(o.game.users.get(w.id), false); }
  }
}
const settled = async () => { for (let i = 0; i < 20; i++) await null; };
const tables = (world) => [...world.windows.values()].filter((w) => w.table?.tableGM()).map((w) => w.id);

// ---------------------------------------------------------------- who is the table
test("the hidden login stays the table until the Gamemaster window's scripts are in, then steps back", async () => {
  const w = new World(), claude = await w.open("cl"), sable = await w.open("p1");
  assert.deepEqual(tables(w), ["cl"]);
  const gm = w.connect("gm");
  assert.deepEqual(tables(w), ["cl"], "connected, its page loading: no gap");
  await w.pass(24000);
  await w.ready(gm);
  assert.deepEqual(tables(w), ["cl"], "Foundry is ready there, the narrator's parts are not");
  assert.equal(sable.table.tableUser().id, "cl", "a player's window sends to the hidden login too");
  await w.allIn(gm);
  assert.deepEqual(tables(w), ["gm"]);
  assert.equal(sable.table.tableUser().id, "gm");
  assert.equal(claude.table.tableUser().id, "gm");
});

test("F5 in the Gamemaster window: the hidden login takes the table at once and keeps it until the page is back", async () => {
  const w = new World(); await w.open("cl"); let gm = await w.open("gm");
  assert.deepEqual(tables(w), ["gm"]);
  w.close(gm);
  assert.deepEqual(tables(w), ["cl"]);
  gm = w.connect("gm");
  for (let i = 0; i < 6; i++) { await w.pass(5000); assert.deepEqual(tables(w), ["cl"], `${(i + 1) * 5} s into the load`); }
  await w.ready(gm); await w.allIn(gm);
  assert.deepEqual(tables(w), ["gm"]);
});

test("two windows are never the table at once, at any moment of a load", async () => {
  const w = new World(); await w.open("cl"); await w.open("p1");
  const gm = w.connect("gm");
  await w.ready(gm);
  const seen = [];
  const p = gm.table.scriptsIn();
  for (let i = 0; i < 40; i++) { seen.push(tables(w).join("+")); await null; }
  await w.pass(2000); await p;
  assert.ok(seen.every((x) => !x.includes("+")), seen.join(" "));
  assert.deepEqual(tables(w), ["gm"]);
});

test("a connection that drops and comes back without a new page: the window says it is in, nothing changes hands for long", async () => {
  const w = new World(), claude = await w.open("cl"), gm = await w.open("gm");
  for (const on of [false, true]) { claude.game.users.get("gm").active = on; for (const fn of claude.hooks.userConnected) fn(claude.game.users.get("gm"), on); }
  await settled();
  assert.deepEqual(tables(w), ["gm"]);
  assert.equal(claude.table.tableUser().id, "gm");
  void gm;
});

test("a window that runs the module from before this build never speaks: it counts as in after 90 seconds", async () => {
  const w = new World(), claude = await w.open("cl");
  w.connect("gm", { old: true });
  await w.pass(60000);
  assert.equal(claude.table.tableUser().id, "cl");
  await w.pass(31000);
  assert.equal(claude.table.tableUser().id, "gm");
});

test("the hidden login opened while the Gamemaster window is still loading is the table until that one is in", async () => {
  const w = new World(), gm = w.connect("gm");
  await w.pass(8000);
  const claude = await w.open("cl");
  assert.deepEqual(tables(w), ["cl"]);
  await w.ready(gm); await w.allIn(gm);
  assert.deepEqual(tables(w), ["gm"]);
  assert.equal(claude.table.tableUser().id, "gm");
});

test("nobody else in: no window is the table while the only Gamemaster window loads, and one is due", async () => {
  const w = new World(), sable = await w.open("p1"), gm = w.connect("gm");
  await w.pass(1000);
  assert.equal(sable.table.tableUser(), null);
  assert.equal(sable.table.tableDue(), true);
  assert.equal(gm.table.tableGM(), false, "nor does the loading page think so itself");
  await w.ready(gm); await w.allIn(gm);
  assert.equal(sable.table.tableUser().id, "gm");
});

test("the table's window hands the next one what its parts keep; a start waits until then", async () => {
  const w = new World(), claude = await w.open("cl"), gm = w.connect("gm"), got = [];
  claude.table.handOver("replies", () => ["a.mp3", "b.mp3"], () => got.push("claude took"));
  gm.table.handOver("replies", () => [], (x) => got.push(`took ${x.join(" ")}, table: ${gm.table.tableGM()}`));
  gm.table.onStart(() => got.push(`start, table: ${gm.table.tableGM()}`));
  await w.ready(gm);
  assert.deepEqual(got, []);
  await w.allIn(gm);
  assert.deepEqual(got, ["took a.mp3 b.mp3, table: false", "start, table: true"]);
  gm.table.onStart(() => got.push("at once"));
  assert.equal(got.at(-1), "at once");
});

test("a second Gamemaster login that comes in does not take the table from the first, nor its keepsakes", async () => {
  const w = new World(), gm = await w.open("gm"), claude = w.connect("cl"), got = [];
  gm.table.handOver("replies", () => ["a.mp3"], () => {});
  claude.table.handOver("replies", () => [], (x) => got.push(x));
  await w.ready(claude); await w.allIn(claude);
  assert.deepEqual(tables(w), ["gm"]);
  assert.deepEqual(got, []);
});

test("the table does not change hands while it holds something it alone can finish", async () => {
  const w = new World(), claude = await w.open("cl"), sable = await w.open("p1"), gm = w.connect("gm");
  let held = true;
  claude.table.busy("a hit", () => held);
  await w.ready(gm);
  const coming = w.table(gm);
  await w.pass(150000);
  assert.deepEqual(tables(w), ["cl"], "a hit waits two and a half minutes: the window that holds it stays the table");
  assert.equal(sable.table.tableUser().id, "cl", "in the player's window too");
  sable.table.press("letGo", { what: "the handles" });
  held = false;
  await w.pass(2000); await coming;
  assert.deepEqual(tables(w), ["gm"]);
  assert.equal(sable.table.tableUser().id, "gm");
  assert.deepEqual([claude.did, gm.did], [["the handles"], []]);
});

test("a press that is still being done is such a thing; and nothing holds the table for ever", async () => {
  const w = new World(), claude = await w.open("cl"), sable = await w.open("p1"), gm = w.connect("gm");
  let done;
  claude.table.onPress("slow", () => new Promise((r) => { done = r; }));
  sable.table.press("slow", {});
  await w.ready(gm);
  const coming = w.table(gm);
  await w.pass(10000);
  assert.deepEqual(tables(w), ["cl"]);
  done();
  await w.pass(2000); await coming;
  assert.deepEqual(tables(w), ["gm"]);
  const x = new World(), c = await x.open("cl"), g = x.connect("gm");
  c.table.busy("stuck", () => true);
  await x.ready(g);
  const late = x.table(g);
  await x.pass(300000);
  assert.deepEqual(tables(x), ["cl"]);
  await x.pass(40000); await late;
  assert.deepEqual(tables(x), ["gm"]);
});

test("a bookmark: the next table goes on from where the last one came to, handed over or not", async () => {
  const w = new World(), claude = await w.open("cl"), lines = (x) => x.table.bookmark("lines");
  assert.equal(lines(claude).get(), undefined, "nobody knows: from what is new now");
  lines(claude).set(5);
  const gm = await w.open("gm");
  assert.equal(lines(gm).get(), 5, "handed over");
  lines(gm).set(9);
  w.close(gm);                                                  // F5 there: no time to hand anything over
  assert.deepEqual(tables(w), ["cl"]);
  assert.equal(lines(claude).get(), 9);
  const back = await w.open("gm");
  assert.equal(lines(back).get(), 9);
  w.close(back);
  w.connect("gm", { old: true });                               // a window on the old module never says how far it comes
  await w.pass(100000);
  assert.equal(claude.table.tableUser().id, "gm");
  assert.equal(lines(claude).get(), undefined);
});

test("a slow page is still loading after 90 seconds, as it says so; one whose loading never ends starts after three minutes", async () => {
  const w = new World(), claude = await w.open("cl"), gm = w.connect("gm");
  await w.pass(40000);
  await w.ready(gm);
  await w.pass(100000);
  assert.deepEqual(tables(w), ["cl"]);
  await w.pass(90000);
  assert.deepEqual(tables(w), ["gm"], "a part of it hangs: it starts without that part");
  assert.equal(claude.table.tableUser().id, "gm");
});

test("a page that never began (a test's mock Foundry) reads the logins as they are", () => {
  const users = new Users({ id: "gm", name: "Gamemaster", isGM: true, active: true, isSelf: true }, { id: "cl", name: "Claude", isGM: true, active: true, isSelf: false });
  const t = createTable({ G: () => ({ users, user: users[0] }), now: () => 0, later() {}, cancel() {}, every() {}, tell() {}, on() {}, log() {} });
  assert.equal(t.tableGM(), true);
  users[0].active = false;
  assert.equal(t.tableUser().id, "cl");
});

// ---------------------------------------------------------------- a player's press
test("a press reaches the hidden login while the Gamemaster window loads, once, and the player is told nothing", async () => {
  const w = new World(), claude = await w.open("cl"), sable = await w.open("p1");
  const gm = w.connect("gm");
  await w.pass(9000);
  sable.table.press("letGo", { what: "the handles" });
  await w.pass(20000);
  await w.ready(gm); await w.allIn(gm);
  await w.pass(70000);
  assert.deepEqual(claude.did, ["the handles"]);
  assert.deepEqual(gm.did, []);
  assert.deepEqual(sable.told, []);
});

test("a press with no window to take it waits, the player is told so, and it is done once, in order, when one is in", async () => {
  const w = new World(), sable = await w.open("p1"), gm = w.connect("gm");
  await w.pass(5000);
  sable.table.press("letGo", { what: "the handles" }, { once: true });
  assert.match(sable.told[0].text, /still loading.*your press goes through by itself/i);
  await w.pass(2000);
  sable.table.press("letGo", { what: "the reins" }, { once: true });
  sable.table.press("letGo", { what: "the reins" }, { once: true });   // a button pressed again while it waits: still one press
  await w.pass(18000);
  assert.deepEqual(gm.did, []);
  await w.ready(gm); await w.allIn(gm);
  await w.pass(5000);
  assert.deepEqual(gm.did, ["the handles", "the reins"]);
  assert.match(sable.told.at(-1).text, /your press has gone through/i);
  assert.equal(sable.told.length, 2, "told once that it waits, once that it is through");
});

test("two shots of one gun are two, though they read the same and both wait", async () => {
  const w = new World(), sable = await w.open("p1"), gm = w.connect("gm");
  for (let i = 0; i < 2; i++) sable.table.press("letGo", { what: "a shot" }, { what: "your shot" });
  await w.ready(gm); await w.allIn(gm);
  await w.pass(5000);
  assert.deepEqual(gm.did, ["a shot", "a shot"]);
});

test("a press sent again as the table changes hands is not done a second time by the next one", async () => {
  const w = new World(), claude = await w.open("cl"), sable = await w.open("p1"), gm = w.connect("gm");
  await w.ready(gm);
  sable.table.press("letGo", { what: "the handles" });
  const sent = w.sent.find((x) => x.msg.malusPress).msg;
  await w.allIn(gm);
  assert.deepEqual(tables(w), ["gm"]);
  for (const x of [claude, gm]) for (const fn of x.sockets) fn(structuredClone(sent), "p1");
  assert.deepEqual([claude.did, gm.did], [["the handles"], []]);
});

test("a player who logs in while the Gamemaster window runs the old module: that window gets a press once, no more", async () => {
  const w = new World(), got = [], old = w.connect("gm", { old: true });
  old.sockets.push((m) => { if (m.letGo) got.push(m.letGo.what); });
  await w.pass(100000);
  const claude = await w.open("cl");
  await w.pass(95000);                                          // the hidden login has waited its 90 s for that window
  const sable = await w.open("p1");
  assert.equal(sable.table.tableUser().id, "gm", "the player's window has it from the hidden login, with no wait of its own");
  sable.table.press("letGo", { what: "the reins" });
  await w.pass(70000);
  assert.deepEqual(got, ["the reins"]);
  assert.deepEqual([claude.did, sable.told], [[], []]);
  const x = new World(), twice = [], alone = x.connect("gm", { old: true });
  alone.sockets.push((m) => { if (m.letGo) twice.push(m.letGo.what); });
  await x.pass(100000);
  const riki = await x.open("p1");                              // nobody to ask: it may be loading for all this window knows
  riki.table.press("letGo", { what: "the reins" });
  await x.pass(70000);
  assert.deepEqual(twice, [], "never sent over and over to a window that would do it each time");
  assert.match(riki.told.at(-1).text, /did not reach the table/);
});

test("a press nobody takes is given up after a minute, in words", async () => {
  const w = new World(), sable = await w.open("p1");
  w.connect("gm");                                              // it loads, and never comes in
  sable.table.press("letGo", { what: "the handles" }, { what: "your roll" });
  await w.pass(70000);
  assert.match(sable.told.at(-1).text, /your roll did not reach the table/i);
  assert.equal(sable.told.at(-1).how, "warn");
  const claude = await w.open("cl");
  await w.pass(20000);
  assert.deepEqual(claude.did, [], "given up is given up: it never lands later");
});

test("a press made while no Gamemaster login is in at all waits for the bridge to bring the hidden one back (#168)", async () => {
  const w = new World(), claude = await w.open("cl"), p = await w.open("p1");
  w.close(claude);
  p.table.press("letGo", { what: "the handles" }, { what: "your roll" });
  assert.match(p.told.at(-1).text, /gone for the moment: your roll goes through by itself/);
  await w.pass(80000);                                          // the bridge has only now started it
  const back = w.connect("cl");
  await w.pass(30000);
  assert.equal(p.told.length, 1, "110 seconds, and it is not given up while that page loads");
  await w.ready(back); await w.allIn(back);
  await w.pass(5000);
  assert.deepEqual(back.did, ["the handles"]);
  assert.match(p.told.at(-1).text, /Your roll has gone through/);
  w.close(back);
  p.table.press("letGo", { what: "x" }, { what: "your roll" });
  await w.pass(170000);
  assert.doesNotMatch(p.told.at(-1).text, /did not reach/);
  await w.pass(15000);
  assert.match(p.told.at(-1).text, /your roll did not reach the table/i, "after three minutes it is");
});

test("the table's own press runs here; a window that runs the old module is sent it once, as before this build", async () => {
  const w = new World(), gm = await w.open("gm");
  gm.table.press("letGo", { what: "the handles" });
  assert.deepEqual(gm.did, ["the handles"]);
  const x = new World(), sable = await x.open("p1"), got = [];
  x.connect("gm", { old: true }).sockets.push((m) => { if (m.letGo) got.push(m.letGo.what); });
  await x.pass(95000);
  sable.table.press("letGo", { what: "the reins" });
  await x.pass(70000);
  assert.deepEqual(got, ["the reins"]);
  assert.deepEqual(sable.told, []);
});

test("a press from a player's window that runs the old module (no answer asked for) is taken by the table alone", async () => {
  const w = new World(), claude = await w.open("cl"), gm = await w.open("gm");
  for (const x of [claude, gm]) for (const fn of x.sockets) fn({ letGo: { what: "the handles" } }, "p1");
  assert.deepEqual([claude.did, gm.did], [[], ["the handles"]]);
});

// ---------------------------------------------------------------- the parts that go by it
// the page's own table (one per page): this window is `me`, the logins in `active` are connected and count as in
const heardHere = [];                                         // one page's table listens once, whatever login the test gives it next
function page(me, active = ["gm", "cl"], extra = {}) {
  const hooks = {}, sent = [];
  const users = new Users(...LOGINS.map((u) => ({ ...u, isSelf: u.id === me, active: active.includes(u.id) })));
  globalThis.game = { users, user: users.get(me), socket: { on: () => {}, emit: (ch, m) => sent.push(m) }, settings: { get: () => true }, modules: { get: () => null }, ...extra };
  globalThis.Hooks = { on: (n, fn) => (hooks[n] ??= []).push(fn), once: () => {}, callAll: () => {} };
  const quiet = () => 0, sockets = heardHere;
  globalThis.game.socket.on = (ch, fn) => sockets.push(fn);
  const si = globalThis.setInterval;
  return { hooks, sent, users, sockets, swap: (id, there) => { users.get(id).active = there; },
    begin(fn) { globalThis.setInterval = quiet; try { return fn(); } finally { globalThis.setInterval = si; } },
    fire: (n, ...a) => { for (const fn of hooks[n] ?? []) fn(...a); } };
}

test("a session's opening: the window that takes the table in the middle of one shows no second card, and ends its theme", async () => {
  const kept = new Map(), asked = [];
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) };
  globalThis.MalusSoundscape = { handle: async (a) => { asked.push(a); return "ok"; } };
  const p = page("cl", ["gm", "cl"]);
  const m = await import(`${pathToFileURL(path.join(M, "opening.js")).href}?handed`);
  p.begin(() => m.initOpening());
  const opening = { id: "op-9", title: "Session 9", at: Date.now() / 1000 };
  const state = (o) => ({ mode: "campaign", opening: o });
  p.fire("malusState", state(opening));
  assert.deepEqual(asked, [], "the Gamemaster's window plays it, not this one");
  p.swap("gm", false);                                         // his window reloads: this one is the table now
  p.fire("malusState", state(opening));
  p.fire("malusState", state(null));
  await settled();
  assert.deepEqual(asked.map((a) => [a.start ?? false, a.end ?? false]), [[false, true]]);
});

test("a fight: a window that was not the table goes by the fight as it is when it takes the table", async () => {
  const goblin = { uuid: "Actor.gob", documentName: "Actor", effects: [], lost: 0, isOwner: true,
    system: { status: { wounds: { value: 10, max: 10 }, advantage: { value: 1 } } }, setAdvantage: async (v) => { goblin.lost++; goblin.system.status.advantage.value = v; } };
  const combat = { id: "c1", started: true, round: 1, turns: [], combatants: [{ actor: goblin, tokenId: "t1" }], getFlag: () => undefined };
  const p = page("cl", ["gm", "cl"], { combats: [combat], messages: { contents: [], get: () => null }, actors: [] });
  const F = await import(pathToFileURL(path.join(M, "fight.js")).href);
  p.begin(() => F.initFight());
  goblin.system.status.wounds.value = 4;                       // hurt while the Gamemaster's window is the table
  p.fire("updateActor", goblin, {});
  assert.equal(goblin.lost, 0, "this window only looks on");
  goblin.system.status.advantage.value = 2;                    // and it gains Advantage after that
  p.fire("updateActor", goblin, {});
  p.swap("gm", false);
  p.fire("updateActor", goblin, {});                           // some other change of its sheet
  await settled();
  assert.equal(goblin.lost, 0, "an old wound does not cost the new Advantage");
  goblin.system.status.wounds.value = 2;
  p.fire("updateActor", goblin, {});
  await settled();
  assert.equal(goblin.lost, 1, "a new one does");
});

test("the DM's fight lines: a window that is the table again goes on from where the other one came to, and plays no old one", async () => {
  const healed = [], reply = (n) => ({ role: "dm", text: `> Heal: Goblin ${n}, 1` }), all = [reply(1)];
  const p = page("cl", ["cl"], { messages: { contents: [], get: () => null }, actors: [], combats: [] });
  const get = globalThis.fetch, { pollDM } = await import(pathToFileURL(path.join(M, "fight-run.js")).href);
  globalThis.fetch = async (url) => { const u = new URL(url), since = Number(u.searchParams.get("since")), t = u.searchParams.get("mode") === "tutorial";
    return { ok: true, json: async () => ({ count: t ? all.length : 0, history: t ? all.slice(since) : [] }) }; };
  globalThis.MalusSick = { healLine: async (l) => { healed.push(l); return { ok: true }; } };
  const say = (m) => { for (const fn of p.sockets) fn({ malusTable: m }, "gm"); };
  try {
    globalThis.MalusTable.scriptsIn();                         // this page is in, and listens
    await pollDM();
    assert.deepEqual(healed, [], "the first look: what is there already is no news");
    all.push(reply(2));
    await pollDM();
    assert.equal(healed.length, 1);
    p.swap("gm", true);
    all.push(reply(3));
    await pollDM();
    say({ op: "mark", key: "fight lines tutorial", value: 3 });   // the Gamemaster's window played it
    p.swap("gm", false);
    all.push(reply(4));                                        // written while his window reloads
    await pollDM();
    assert.deepEqual(healed, ["> Heal: Goblin 2, 1", "> Heal: Goblin 4, 1"]);
  } finally { globalThis.fetch = get; delete globalThis.MalusSick; }
});

test("the DM's \"> Combat:\" lines (#168): the hidden login plays them when no Gamemaster window is in, and each is played once across a change of table", async () => {
  const ran = [], reply = (n) => ({ role: "dm", text: `The fight goes on.\n> Combat: next ${n}` }), all = [reply(1)];
  const p = page("cl", ["cl"], { messages: { contents: [], get: () => null }, actors: [], combats: [], scenes: { active: { id: "s1", name: "A Yard", tokens: [] } } });
  const get = globalThis.fetch, { pollDM } = await import(pathToFileURL(path.join(M, "combat.js")).href);
  globalThis.fetch = async (url, o) => {
    if (o?.method === "POST") { ran.push(JSON.parse(o.body).text.match(/> Combat: (.*?)"/)[1]); return { ok: true, json: async () => ({ ok: true }) }; }
    const u = new URL(url), since = Number(u.searchParams.get("since")), t = u.searchParams.get("mode") === "tutorial";
    return { ok: true, json: async () => ({ count: t ? all.length : 0, history: t ? all.slice(since) : [] }) }; };
  const say = (m) => { for (const fn of p.sockets) fn({ malusTable: m }, "gm"); };
  try {
    globalThis.MalusTable.scriptsIn();
    await pollDM();
    assert.deepEqual(ran, [], "the first look: what is there already is no news");
    all.push(reply(2));
    await pollDM();
    assert.deepEqual(ran, ["next 2"], "nobody sits at a Gamemaster window: this login plays it");
    p.swap("gm", true);
    all.push(reply(3));
    await pollDM();
    assert.deepEqual(ran, ["next 2"], "that window is in: it is the table");
    say({ op: "mark", key: "combat lines tutorial", value: 3 });
    p.swap("gm", false);
    all.push(reply(4));
    await pollDM(); await pollDM();
    assert.deepEqual(ran, ["next 2", "next 4"]);
  } finally { globalThis.fetch = get; }
});

test("a window that becomes the table with nobody to tell it how far the last one came asks the bridge, which knows (#168)", () => {
  assert.equal(repliesPath("combat", "tutorial", undefined), "/state?mode=tutorial&table=combat", "no place of its own: the bridge's");
  assert.equal(repliesPath("fight", "campaign", 0), "/state?mode=campaign&table=fight&since=0");
  const e = [{ text: "written while no window was the table" }];
  assert.deepEqual(newReplies({ count: 5, left: 4, history: e }, undefined), e);
  assert.deepEqual(newReplies({ count: 5, history: e }, undefined), [], "a bridge from before this build sends them all: none is new");
  assert.deepEqual(newReplies({ count: 5, left: 4, history: e }, 4), e);
  assert.deepEqual(newReplies({ count: 2, left: 2, history: e }, 4), [], "a new session");
  // every reader of the DM's lines asks so, under a name of its own the bridge knows (bridge_seat.py TABLE_READERS)
  const known = fs.readFileSync(path.join(ROOT, "dm-kit/panel/bridge_seat.py"), "utf8").match(/^TABLE_READERS = \(([^)]*)\)/m)[1].match(/\w+/g);
  const used = fs.readdirSync(M).filter((f) => f.endsWith(".js") && f !== "table.js")
    .flatMap((f) => [...fs.readFileSync(path.join(M, f), "utf8").matchAll(/repliesPath\("(\w+)"/g)].map((m) => m[1]));
  assert.deepEqual(used.sort(), [...known].sort());
});

test("a hit held for a player's answer is answered by the window that holds it, though the table has passed on", async () => {
  const p = page("cl", ["cl"], { messages: { contents: [], get: () => null }, actors: [], combats: [] });
  const { choose } = await import(pathToFileURL(path.join(M, "fight.js")).href).then((F) => ({ choose: F.F?.choose ?? globalThis.MalusFight.choose }));
  const recs = (await import(pathToFileURL(path.join(M, "fight-table.js")).href)).recs;
  const answered = [];
  const held = () => ({ result: "m1", until: Date.now() + 1e5, applied: false, hitOffer: { until: Date.now() + 1e5 }, timer: 0, get settling() { answered.push("looked"); return true; } });
  recs.set("h1", held());
  assert.equal(globalThis.MalusTable.state().held, "a fight", "and while it holds one, the table does not change hands");
  p.swap("gm", true);                                          // the Gamemaster's window has become the table all the same
  answered.length = 0;
  choose("h1", "moment");
  assert.deepEqual(answered, ["looked"], "this window holds the hit: it answers");
  assert.deepEqual(p.sent, [], "and does not send it to the new table, which knows nothing of it");
  choose("h2", "moment");
  assert.deepEqual(p.sent, [{ fightChoice: { handlerId: "h2", choice: "moment" } }], "a hit held elsewhere is sent on");
  recs.clear();
});

// ---------------------------------------------------------------- who pressed, and a press nobody takes (the owner's seat, #168)
test("a press is done with who sent it, by the socket's word: never the id the message itself claims", async () => {
  const w = new World(), claude = await w.open("cl"), sable = await w.open("p1");
  const got = [];
  claude.table.onPress("mine", (m, from) => got.push([m.x, from]));
  sable.table.press("mine", { x: 1 });
  await w.pass(10);
  assert.deepEqual(got, [[1, "p1"]]);
  sable.game.socket.emit("module.malus-narrator", { malusPress: { id: "forged", from: "gm", key: "mine", m: { x: 2 } } });
  await w.pass(10);
  assert.deepEqual(got.at(-1), [2, "p1"], "it says it is the Gamemaster's; the socket knows better");
  claude.table.press("mine", { x: 3 });
  await w.pass(10);
  assert.deepEqual(got.at(-1), [3, "cl"], "the table's own press is its own");
});

test("a press that is taken, or given up, says so to the part that sent it", async () => {
  const w = new World(), sable = await w.open("p1");
  let lost = 0;
  const claude = await w.open("cl"), took = [];
  sable.table.press("letGo", { what: "x" }, { took: (id) => took.push(id), lost: () => lost++ });
  await w.pass(10);
  assert.deepEqual([took, lost], [["cl"], 0], "with the login whose window took it");
  w.close(claude);
  w.connect("gm");
  sable.table.press("letGo", { what: "x" }, { lost: () => lost++ });
  await w.pass(50000);
  assert.equal(lost, 0);
  await w.pass(15000);
  assert.equal(lost, 1);
  assert.match(sable.told.at(-1).text, /No Gamemaster window answered/);
});

// ---------------------------------------------------------------- one check, one place
test("no file of the module keeps its own check of which window is the table", () => {
  // these mean something else by it: the WFRP4e system's own pick, Foundry's active GM
  const other = new Set(["table.js", "round-end.js", "rounds.js", "resolve-mark.js"]);
  const own = /activeGM\b|\.active\s*&&\s*u\.isGM\s*&&\s*u\.name\s*!==\s*"Claude"/;
  for (const f of fs.readdirSync(M).filter((x) => x.endsWith(".js") && !other.has(x))) {
    const code = fs.readFileSync(path.join(M, f), "utf8").split("\n").filter((l) => !l.trim().startsWith("//"));
    const line = code.find((l) => own.test(l));
    assert.equal(line, undefined, `${f} keeps its own check; import tableGM or tableUser from ./table.js`);
  }
});

test("the narrator says its scripts are in after every part has loaded, last of all", () => {
  const src = fs.readFileSync(path.join(M, "narrator.js"), "utf8");
  const chain = src.slice(src.indexOf('Hooks.once("ready"'));
  assert.ok(chain.lastIndexOf("scriptsIn()") > chain.lastIndexOf("import("), "scriptsIn is the last step of the start");
});
