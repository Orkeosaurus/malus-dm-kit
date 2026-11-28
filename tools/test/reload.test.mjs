// Tests for the Gamemaster window's reload by command (thread "Let tests reload the Gamemaster window",
// 2026-11-23; brief project-files/briefs/reload-gm-window.md): malus-narrator/reload.js, the part that runs in
// every Foundry window, and dm-kit/build-test/reload-gm/reload-lib.mjs, the command the PC step runs (reload-gm.mjs). Foundry is a
// small mock: windows on a fake socket that relays a message to every other window with its sender's id, as
// Foundry's server does. The real check is the PC step (the brief's "How to check it worked").
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MODULE = pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/reload.js")).href;
const COMMAND = pathToFileURL(path.join(ROOT, "dm-kit/build-test/reload-gm/reload-lib.mjs")).href;

const hooks = [];
const onHooks = new Map();
globalThis.Hooks = {
  once: (name, fn) => hooks.push([name, fn]),
  on: (name, fn) => { if (!onHooks.has(name)) onHooks.set(name, []); onHooks.get(name).push(fn); },
};
globalThis.MalusNarrator = { lastPlayed: null };             // narrator.js loaded in the window that answers
const R = await import(MODULE);
const C = await import(COMMAND);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

// ---------- reload.js on its own ----------
function users(list) {
  const m = new Map(list.map((u) => [u.id, { active: true, ...u }]));
  return { get: (id) => m.get(id), filter: (f) => [...m.values()].filter(f), find: (f) => [...m.values()].find(f), map: m };
}
function windowOf(userId, { list, page = { id: "p1", loadedAt: 1000 } } = {}) {
  const us = users(list ?? [
    { id: "uClaude", name: "Claude", isGM: true },
    { id: "uGM", name: "Gamemaster", isGM: true },
    { id: "uSable", name: "Sable", isGM: false, active: false },
  ]);
  const sent = [], notices = [], timers = [];
  let reloads = 0, refreshed;
  const g = { user: us.get(userId), users: us, ready: true };
  const r = R.createReload({
    g, page,
    emit: (m) => sent.push(m),
    reload: (names) => { reloads++; refreshed = names; },
    notice: (text, onNotNow) => { const n = { text, onNotNow, closed: false, close() { n.closed = true; } }; notices.push(n); return n; },
    later: (fn, ms) => { const t = { fn, ms, cancelled: false }; timers.push(t); return t; },
    cancel: (t) => { if (t) t.cancelled = true; },
  });
  const fire = () => { for (const t of timers.splice(0)) if (!t.cancelled) t.fn(); };
  return { g, us, r, sent, notices, timers, fire, reloads: () => reloads, refreshed: () => refreshed, replies: () => sent.map((m) => m.malusReloadReply).filter(Boolean) };
}
const ask = (op, extra = {}) => ({ malusReload: { op, id: "q1", to: "uGM", from: "uClaude", ...extra } });

test("reload.js registers on ready, and only there", () => {
  assert.deepEqual(hooks.map(([n]) => n), ["ready"]);
});

test("a ping from a GM gets this page's id and load time back, addressed to the sender", () => {
  const w = windowOf("uGM", { page: { id: "pA", loadedAt: 1234 } });
  w.r.handle(ask("ping"), "uClaude");
  const [rep] = w.replies();
  assert.equal(rep.state, "here");
  assert.equal(rep.id, "q1");
  assert.equal(rep.to, "uClaude");
  assert.equal(rep.from, "uGM");
  assert.equal(rep.page, "pA");
  assert.equal(rep.loadedAt, 1234);
  assert.equal(rep.user, "Gamemaster");
  assert.equal(rep.sender, "uClaude", "says whether Foundry gave the socket's sender");
});

test("a message for another window is ignored", () => {
  const w = windowOf("uGM");
  w.r.handle(ask("ping", { to: "uOther" }), "uClaude");
  w.r.handle(ask("reload", { to: "uOther" }), "uClaude");
  assert.equal(w.sent.length, 0);
  assert.equal(w.notices.length, 0);
});

test("only a GM may ask: the socket's own sender counts over what the message claims", () => {
  const w = windowOf("uGM");
  w.r.handle(ask("reload", { from: "uClaude" }), "uSable");   // a player claiming to be the Claude login
  w.r.handle(ask("ping"), "uNobody");                          // not a user of this world
  w.r.handle(ask("reload", { from: "uNobody" }), undefined);   // no socket sender, and `from` is nobody
  assert.equal(w.sent.length, 0);
  assert.equal(w.notices.length, 0);
  w.fire();
  assert.equal(w.reloads(), 0);
});

test("without a socket sender, `from` names the asker (still a GM)", () => {
  const w = windowOf("uGM");
  w.r.handle(ask("ping"), undefined);
  assert.equal(w.replies()[0]?.to, "uClaude");
  assert.equal(w.replies()[0]?.sender, null);
});

test("never while a player is logged in: refused, no notice, no reload", () => {
  const w = windowOf("uGM");
  w.us.map.get("uSable").active = true;
  w.r.handle(ask("reload"), "uClaude");
  const [rep] = w.replies();
  assert.equal(rep.state, "refused");
  assert.match(rep.why, /Sable/);
  assert.equal(w.notices.length, 0);
  w.fire();
  assert.equal(w.reloads(), 0);
});

test("only a GM window reloads this way", () => {
  const w = windowOf("uSable");
  w.us.map.get("uSable").active = true;
  w.r.handle(ask("reload", { to: "uSable" }), "uClaude");
  assert.equal(w.replies()[0]?.state, "refused");
  assert.equal(w.notices.length, 0);
});

test("a reload: 'soon' at once, a notice with Not now, then one reload after the delay", () => {
  const w = windowOf("uGM");
  w.r.handle(ask("reload", { why: "to load the new panel" }), "uClaude");
  const [rep] = w.replies();
  assert.equal(rep.state, "soon");
  assert.equal(rep.inMs, R.DELAY);
  assert.equal(w.notices.length, 1);
  assert.match(w.notices[0].text, /Claude/);
  assert.match(w.notices[0].text, /to load the new panel/);
  assert.match(w.notices[0].text, /5 seconds/);
  assert.equal(w.timers[0].ms, R.DELAY);
  assert.equal(w.reloads(), 0, "not before the delay");
  w.fire();
  assert.equal(w.reloads(), 1);
  assert.equal(w.notices[0].closed, true);
});

test("the reload is handed the file names the asker sent, to fetch again first", () => {
  const w = windowOf("uGM");
  w.r.handle(ask("reload", { refresh: ["npc.js", "routines.js"] }), "uClaude");
  w.fire();
  assert.equal(w.reloads(), 1);
  assert.deepEqual(w.refreshed(), ["npc.js", "routines.js"]);
});

test("refreshList: plain file names of this module only, and the module files the page loaded, once each", () => {
  const got = R.refreshList(["npc.js", "../x.js", "a/b.js", ".hidden.js", "module.json", "style.css", "notes.txt", 7, "npc.js"],
    ["http://localhost:30000/modules/malus-narrator/routines.js", "http://localhost:30000/modules/malus-narrator/health.js?v=2",
      "http://localhost:30000/modules/other-module/x.js", "http://localhost:30000/modules/malus-narrator/fonts/a.woff2",
      "http://localhost:30000/modules/malus-narrator/npc.js"]);
  assert.deepEqual(got, ["npc.js", "module.json", "style.css", "routines.js", "health.js"].map((n) => R.MODULE_PATH + n));
  assert.deepEqual(R.refreshList(undefined, undefined), []);
});

test("refreshFiles: each past the browser's cache; a fetch that fails does not count; one that hangs never holds the reload up", async () => {
  const asked = [];
  const n = await R.refreshFiles(["a.js", "b.js", "c.js"], (u, o) => { asked.push([u, o.cache]); return u === "b.js" ? Promise.reject(new Error("404")) : Promise.resolve({ ok: true }); });
  assert.equal(n, 2);
  assert.deepEqual(asked, [["a.js", "reload"], ["b.js", "reload"], ["c.js", "reload"]]);
  assert.equal(await R.refreshFiles(["a.js"], () => new Promise(() => {}), 30), -1);
  assert.equal(await R.refreshFiles([], () => { throw new Error("not called"); }), 0);
  assert.equal(await R.refreshFiles(["a.js"], () => { throw new Error("no fetch"); }), 0, "a fetch that throws at once still settles");
});

test("Not now stops it: 'stopped' goes back to the asker and the window stays", () => {
  const w = windowOf("uGM");
  w.r.handle(ask("reload"), "uClaude");
  w.notices[0].onNotNow();
  const rep = w.replies().at(-1);
  assert.equal(rep.state, "stopped");
  assert.equal(rep.to, "uClaude");
  assert.match(rep.why, /Not now/);
  w.fire();
  assert.equal(w.reloads(), 0);
  assert.equal(w.r.pending(), false);
});

test("a player who logs in during the wait stops it", () => {
  const w = windowOf("uGM");
  w.r.handle(ask("reload"), "uClaude");
  w.us.map.get("uSable").active = true;
  w.fire();
  assert.equal(w.reloads(), 0);
  const rep = w.replies().at(-1);
  assert.equal(rep.state, "stopped");
  assert.match(rep.why, /Sable/);
  assert.equal(w.notices[0].closed, true);
});

test("a second ask while one waits makes no second timer or notice", () => {
  const w = windowOf("uGM");
  w.r.handle(ask("reload"), "uClaude");
  w.r.handle(ask("reload", { id: "q2" }), "uClaude");
  assert.equal(w.notices.length, 1);
  assert.equal(w.timers.length, 1);
  assert.deepEqual(w.replies().map((x) => [x.id, x.state]), [["q1", "soon"], ["q2", "soon"]]);
  w.fire();
  assert.equal(w.reloads(), 1);
});

test("the delay is kept between 1 and 30 seconds; a missing or odd why gets the plain one", () => {
  assert.equal(R.clampDelay(undefined), R.DELAY);
  assert.equal(R.clampDelay(10), 1000);
  assert.equal(R.clampDelay(10 ** 9), 30000);
  assert.equal(R.clampDelay("abc"), R.DELAY);
  const w = windowOf("uGM");
  w.r.handle(ask("reload", { why: { evil: true }, delay: 2000 }), "uClaude");
  assert.match(w.notices[0].text, new RegExp(R.WHY));
  assert.match(w.notices[0].text, /2 seconds/);
  const dot = windowOf("uGM");
  dot.r.handle(ask("reload", { why: "for the ready check." }), "uClaude");
  assert.match(dot.notices[0].text, /for the ready check\.$/);
  const long = windowOf("uGM");
  long.r.handle(ask("reload", { why: "x".repeat(500) }), "uClaude");
  assert.ok(long.notices[0].text.length < 300, long.notices[0].text.length);
});

test("an unknown op and a message with no malusReload are ignored", () => {
  const w = windowOf("uGM");
  w.r.handle({ malusReload: { op: "format-disk", id: "q", to: "uGM", from: "uClaude" } }, "uClaude");
  w.r.handle({ stop: true }, "uClaude");
  w.r.handle(null, "uClaude");
  assert.equal(w.sent.length, 0);
});

test("initReload listens on the module's socket with Foundry's sender id and says which page this is", () => {
  let handler = null;
  const sent = [];
  const us = users([{ id: "uClaude", name: "Claude", isGM: true }, { id: "uGM", name: "Gamemaster", isGM: true }]);
  const g = { user: us.get("uGM"), users: us, ready: true, socket: { on: (ch, fn) => { assert.equal(ch, R.CHANNEL); handler = fn; }, emit: (ch, m) => sent.push([ch, m]) } };
  R.initReload(g);
  assert.ok(handler);
  handler(ask("ping"), "uClaude");
  assert.equal(sent[0][0], R.CHANNEL);
  assert.equal(sent[0][1].malusReloadReply.page, R.PAGE.id);
  assert.equal(globalThis.MalusReload.page, R.PAGE.id);
});

// ---------- the command, end to end on a fake Foundry ----------
// The fake server: windows by key ("claude", "gm", "gm2"), each with its user and handlers; a message goes to every
// OTHER window with the sender's user id. Foundry's own "reload" reloads every other window (core behaviour, used only
// when a window can't answer). A user is logged in while any of their windows is.
function fakeFoundry({ gmCode = "new", players = [], laterMs = 30, gmWindows = 1 } = {}) {
  const list = [
    { id: "uClaude", name: "Claude", isGM: true, active: true },
    { id: "uGM", name: "Gamemaster", isGM: true, active: true },
    { id: "uSable", name: "Sable", isGM: false, active: players.includes("Sable") },
  ];
  const us = users(list);
  const windows = new Map();
  let clock = 50_000, pages = 0;
  const reloadsOf = new Map();
  const world = { us, windows, reloadsOf, refreshed: new Map(), stuck: new Set(), now: () => clock, advance: (ms) => { clock += ms; } };
  const deliver = (fromKey, ch, msg) => {
    const from = windows.get(fromKey)?.userId;
    for (const [k, w] of windows) if (k !== fromKey) for (const fn of w.handlers.get(ch) ?? []) setTimeout(() => fn(msg, from), 0);
  };
  const fireConnected = (id, on) => { for (const fn of onHooks.get("userConnected") ?? []) fn(us.get(id), on); };
  const anyWindowOf = (userId) => [...windows.values()].some((w) => w.userId === userId);
  function boot(key, userId, code) {
    const w = { userId, handlers: new Map(), code };
    const on = (ch, fn) => { if (!w.handlers.has(ch)) w.handlers.set(ch, []); w.handlers.get(ch).push(fn); };
    windows.set(key, w);
    on("reload", () => reloadWindow(key));                      // Foundry's core reload, in every window
    if (code === "new") {
      const g = { user: us.get(userId), users: us, ready: true, socket: { on, emit: (ch, m) => deliver(key, ch, m) } };
      const r = R.createReload({
        g, page: { id: `page${++pages}`, loadedAt: clock },
        emit: (m) => deliver(key, R.CHANNEL, m),
        reload: (names) => { world.refreshed.set(key, names); reloadWindow(key); },
        notice: (text, onNotNow) => { w.notice = { text, onNotNow }; return { close() { w.notice = null; } }; },
        later: (fn, ms) => setTimeout(fn, Math.min(ms, laterMs)),
        cancel: (t) => clearTimeout(t),
      });
      on(R.CHANNEL, (m, sender) => r.handle(m, sender));
    }
    return w;
  }
  function reloadWindow(key) {
    const userId = windows.get(key)?.userId;
    reloadsOf.set(key, (reloadsOf.get(key) ?? 0) + 1);
    windows.delete(key);
    if (!anyWindowOf(userId)) { us.get(userId).active = false; fireConnected(userId, false); }
    if (world.stuck.has(key)) return;                           // never comes back
    setTimeout(() => {
      const was = us.get(userId).active;
      boot(key, userId, "new");
      us.get(userId).active = true;
      if (!was) fireConnected(userId, true);
    }, 15);
  }
  // the hidden Claude login: inPage runs there, with `game` as its global
  const claude = boot("claude", "uClaude", "new");
  globalThis.game = {
    user: us.get("uClaude"), users: us, ready: true, world: { id: "malus" },
    socket: { on: (ch, fn) => { if (!claude.handlers.has(ch)) claude.handlers.set(ch, []); claude.handlers.get(ch).push(fn); }, emit: (ch, m) => deliver("claude", ch, m) },
  };
  for (const k of Object.keys(globalThis)) if (k.startsWith("__malusReload")) delete globalThis[k];
  if (gmCode) for (let i = 1; i <= gmWindows; i++) boot(i === 1 ? "gm" : `gm${i}`, "uGM", gmCode);
  else us.get("uGM").active = false;
  return world;
}
// inPage goes to the browser as source text, so the test runs it the same way: no closure over this file
const inPageHere = new Function(`return (${C.inPage.toString()})`)();
function io(world, newest) {
  const out = [];
  return {
    out,
    print: (line) => out.push(line),
    page: (what, arg) => inPageHere(what, arg),
    sleep: (ms) => { world.advance(ms); return tick(5); },
    now: () => world.now(),
    newest: () => newest,
    timing: { askMs: 60, pollMs: 100, backMs: 3000, settleMs: 0 },
  };
}
const text = (x) => x.out.join("\n");

test("inPage has no closure: it runs from its source text alone", () => {
  assert.equal(typeof inPageHere, "function");
});

test("the Gamemaster window on older files: it reloads by the module's own message and comes back", async () => {
  const world = fakeFoundry();
  const x = io(world, world.now() + 1);                         // a module file changed after the window loaded
  const code = await C.run({ ifStale: true }, x);
  assert.equal(code, 0, text(x));
  assert.equal(world.reloadsOf.get("gm"), 1);
  assert.equal(world.reloadsOf.get("claude") ?? 0, 0, "the hidden login is not reloaded by it");
  assert.match(text(x), /^PASS .*Gamemaster.*reloaded/m);
  assert.match(text(x), /click/i, "says the sound waits for a click");
});

test("the reload asks the window to fetch the module's files again first, by the names on disk", async () => {
  const world = fakeFoundry();
  const x = { ...io(world, world.now() + 1), files: () => ["npc.js", "routines.js"] };
  assert.equal(await C.run({ ifStale: true }, x), 0, text(x));
  assert.deepEqual(world.refreshed.get("gm"), ["npc.js", "routines.js"]);
  const names = C.moduleFiles(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator"));
  assert.ok(names.includes("routines.js") && names.includes("module.json") && names.includes("reload.js"), names.join(" "));
  assert.ok(names.every((n) => /\.(m?js|json|css)$/.test(n)), "scripts, styles and module.json only");
});

test("already on the files on disk: --if-stale reloads nothing", async () => {
  const world = fakeFoundry();
  const x = io(world, world.now() - 60_000);
  assert.equal(await C.run({ ifStale: true }, x), 0, text(x));
  assert.equal(world.reloadsOf.get("gm") ?? 0, 0);
  assert.match(text(x), /^PASS .*already/m);
});

test("without --if-stale it reloads even when current", async () => {
  const world = fakeFoundry();
  const x = io(world, world.now() - 60_000);
  assert.equal(await C.run({}, x), 0, text(x));
  assert.equal(world.reloadsOf.get("gm"), 1);
});

test("--check only reports", async () => {
  const world = fakeFoundry();
  const x = io(world, world.now() + 1);
  assert.equal(await C.run({ check: true }, x), 0, text(x));
  assert.equal(world.reloadsOf.get("gm") ?? 0, 0);
  assert.match(text(x), /older/);
});

test("a player in the game: it refuses and reloads nothing", async () => {
  const world = fakeFoundry({ players: ["Sable"] });
  const x = io(world, world.now() + 1);
  assert.equal(await C.run({}, x), 1);
  assert.equal(world.reloadsOf.get("gm") ?? 0, 0);
  assert.match(text(x), /^FAIL .*Sable/m);
});

test("no Gamemaster window open: nothing to reload, not a failure", async () => {
  const world = fakeFoundry({ gmCode: null });
  const x = io(world, world.now() + 1);
  assert.equal(await C.run({}, x), 0, text(x));
  assert.match(text(x), /no Gamemaster window/i);
});

test("a window on a module from before this build: Foundry's own reload, only with no player on", async () => {
  const world = fakeFoundry({ gmCode: "old" });
  const x = io(world, world.now() + 1);
  assert.equal(await C.run({ ifStale: true }, x), 0, text(x));
  assert.equal(world.reloadsOf.get("gm"), 1);
  assert.match(text(x), /Foundry's own reload/);
  assert.match(text(x), /^PASS .*reloaded/m);
});

test("Not now in the window: it stops and says so", async () => {
  const world = fakeFoundry({ laterMs: 2000 });
  const x = io(world, world.now() + 1);
  const run = C.run({}, x);
  for (let i = 0; i < 400 && !world.windows.get("gm")?.notice; i++) await tick(5);
  assert.ok(world.windows.get("gm")?.notice, "the window shows its notice");
  world.windows.get("gm").notice.onNotNow();
  assert.equal(await run, 1);
  assert.equal(world.reloadsOf.get("gm") ?? 0, 0);
  assert.match(text(x), /^FAIL .*Not now/m);
});

test("a window that never comes back fails with what to do", async () => {
  const world = fakeFoundry();
  world.stuck.add("gm");
  const x = io(world, world.now() + 1);
  assert.equal(await C.run({}, x), 1);
  assert.match(text(x), /^FAIL .*did not come back/m);
  assert.match(text(x), /logged out/, "says the window did reload");
});

test("two Gamemaster windows of one login: it waits for both", async () => {
  const world = fakeFoundry({ gmWindows: 2 });
  world.stuck.add("gm2");                                       // the second never comes back
  const x = io(world, world.now() + 1);
  assert.equal(await C.run({}, x), 1, text(x));
  assert.equal(world.reloadsOf.get("gm"), 1);
  assert.equal(world.reloadsOf.get("gm2"), 1);
  assert.match(text(x), /^FAIL .*did not come back/m);
  const ok = fakeFoundry({ gmWindows: 2 });
  const y = io(ok, ok.now() + 1);
  assert.equal(await C.run({}, y), 0, text(y));
  assert.equal(ok.reloadsOf.get("gm"), 1);
  assert.equal(ok.reloadsOf.get("gm2"), 1);
});

test("an unreadable module folder: --if-stale and --check fail instead of passing", async () => {
  for (const opts of [{ ifStale: true }, { check: true }]) {
    const world = fakeFoundry();
    const x = io(world, 0);
    assert.equal(await C.run(opts, x), 1, text(x));
    assert.match(text(x), /^FAIL .*module folder/m);
    assert.equal(world.reloadsOf.get("gm") ?? 0, 0);
  }
});

test("the newest change in the module folder is the newest file's time", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "reload-gm-"));
  try {
    fs.writeFileSync(path.join(dir, "a.js"), "1");
    fs.mkdirSync(path.join(dir, "sub"));
    fs.writeFileSync(path.join(dir, "sub", "b.js"), "2");
    const old = new Date(2020, 0, 1);
    fs.utimesSync(path.join(dir, "a.js"), old, old);
    fs.utimesSync(path.join(dir, "sub"), old, old);
    fs.utimesSync(dir, old, old);
    const t = new Date(2026, 10, 23, 5, 0, 0);
    fs.utimesSync(path.join(dir, "sub", "b.js"), t, t);
    assert.equal(C.newestChange(dir), t.getTime());
    assert.equal(C.newestChange(path.join(dir, "missing")), 0);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("the command's options", () => {
  assert.deepEqual(C.options([]), { check: false, ifStale: false, why: undefined });
  assert.deepEqual(C.options(["--if-stale", "--why", "to load the fight desk"]), { check: false, ifStale: true, why: "to load the fight desk" });
  assert.equal(C.options(["--check"]).check, true);
  assert.deepEqual(C.options(["--why", "--check"]), { check: true, ifStale: false, why: undefined }, "a flag is never the why");
});
