// Tests for the narrator module's clock (issue #52, brief project-files/briefs/hidden-window-timers.md):
// malus-narrator/clock.js with a fake worker, its worker file in a small sandbox, and a check over the module folder
// that every file's timers come from the clock. The real check that a hidden window keeps time is
// tools/test/hidden-window.browser.mjs (a real browser, cloud only) and the PC step's test-hidden.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIR = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const clock = await import(pathToFileURL(path.join(DIR, "clock.js")).href);
const { makeClock } = clock;

// A worker that only records what the page sent it; the test plays its fires.
function fakeWorker({ throws = false } = {}) {
  const made = [];
  class W {
    constructor(url) { if (throws) throw new Error("refused"); this.url = String(url); this.sent = []; this.ended = false; made.push(this); }
    postMessage(m) { this.sent.push(m); }
    terminate() { this.ended = true; }
    fire(id) { this.onmessage?.({ data: id }); }
    fail() { this.onerror?.({ message: "failed to load" }); }
  }
  return { W, made };
}
// The page's own timers, recorded and never run unless asked.
function fakeHost() {
  const h = { set: [], cleared: [], n: 100 };
  const add = (kind) => (fn, ms, ...args) => { const id = ++h.n; h.set.push({ id, kind, fn, ms, args }); return id; };
  h.setTimeout = add("timeout"); h.setInterval = add("interval");
  h.clearTimeout = (id) => h.cleared.push(id); h.clearInterval = (id) => h.cleared.push(id);
  return h;
}
function setup(opts = {}) {
  const { W, made } = fakeWorker(opts);
  const host = fakeHost();
  const t = { now: 0, wall: 1_000_000 };
  const errors = [];
  const c = makeClock({ Worker: W, host, now: () => t.now, wall: () => t.wall, reportError: (e) => errors.push(e),
    workerUrl: "clock-worker.js", doc: opts.doc ?? null });
  return { c, made, host, t, errors, w: () => made[0] };
}
const lastSet = (w) => w.sent.filter((m) => m.op === "set").at(-1);

test("a timeout goes to the worker and runs once, with its arguments", () => {
  const { c, w, t } = setup();
  const got = [];
  const h = c.setTimeout((a, b) => got.push([a, b]), 50, "x", "y");
  assert.equal(c.report().kind, "worker");
  assert.equal(w().url, "clock-worker.js");
  const m = lastSet(w());
  assert.deepEqual(m, { op: "set", id: h.id, ms: 50, every: false });
  t.now = 50;
  w().fire(h.id);
  w().fire(h.id);                                          // a stray second fire runs nothing
  assert.deepEqual(got, [["x", "y"]]);
  assert.equal(c.report().jobs, 0);
});

test("the handle is the clock's own object, with unref() for Node habits", () => {
  const { c } = setup();
  const h = c.setTimeout(() => {}, 10);
  assert.equal(typeof h, "object");
  assert.equal(h.unref(), h);
  assert.ok(h);                                            // truthy, as `if (!timer) timer = setTimeout(...)` needs
});

test("an interval repeats until it is cleared, and the clear reaches the worker", () => {
  const { c, w, t } = setup();
  let n = 0;
  const h = c.setInterval(() => n++, 1000);
  assert.equal(lastSet(w()).every, true);
  for (const at of [1000, 2000, 3000]) { t.now = at; w().fire(h.id); }
  assert.equal(n, 3);
  c.clearInterval(h);
  assert.deepEqual(w().sent.at(-1), { op: "clear", id: h.id });
  t.now = 4000; w().fire(h.id);
  assert.equal(n, 3);
  c.clearTimeout(h);                                       // clearing twice is harmless and sends nothing more
  assert.equal(w().sent.filter((m) => m.op === "clear").length, 1);
});

test("clearTimeout and clearInterval stop either kind, as the page's own do", () => {
  const { c, w } = setup();
  let ran = false;
  const h = c.setTimeout(() => { ran = true; }, 10);
  c.clearInterval(h);
  w().fire(h.id);
  assert.equal(ran, false);
});

test("fires that stacked up behind a busy page run once, not in a burst", () => {
  const { c, w, t } = setup();
  let n = 0;
  const h = c.setInterval(() => n++, 1000);
  t.now = 6000;                                            // the page was busy for 6 s: six fires wait in its queue
  for (let i = 0; i < 6; i++) w().fire(h.id);
  assert.equal(n, 1);
  t.now = 7000; w().fire(h.id);
  assert.equal(n, 2);
});

test("a job that throws is reported, and the next one still runs", () => {
  const { c, w, errors } = setup();
  const boom = new Error("boom");
  const a = c.setTimeout(() => { throw boom; }, 5);
  let ran = false;
  const b = c.setTimeout(() => { ran = true; }, 5);
  w().fire(a.id); w().fire(b.id);
  assert.deepEqual(errors, [boom]);
  assert.equal(ran, true);
});

test("no worker here (Node): the page's own timers, looked up at each call", () => {
  const host = fakeHost();
  const c = makeClock({ Worker: undefined, host });
  const fn = () => {};
  const h = c.setTimeout(fn, 25, 1);
  assert.equal(h, host.set[0].id);
  assert.deepEqual([host.set[0].kind, host.set[0].fn, host.set[0].ms, host.set[0].args], ["timeout", fn, 25, [1]]);
  c.setInterval(fn, 40);
  assert.equal(host.set[1].kind, "interval");
  c.clearTimeout(h);
  assert.deepEqual(host.cleared.slice(0, 1), [h]);
  assert.equal(c.report().kind, "timers");
  assert.match(c.report().why, /no worker/i);
});

test("a worker that can't start: the page's own timers, and the report says why", () => {
  const { c, host } = setup({ throws: true });
  const h = c.setInterval(() => {}, 1000);
  assert.equal(h, host.set.find((s) => s.ms === 1000).id);
  const r = c.report();
  assert.equal(r.kind, "timers");
  assert.match(r.why, /refused/);
});

test("a worker that fails to load hands its jobs to the page's timers", () => {
  const { c, w, host, t } = setup();
  let n = 0, once = 0;
  const every = c.setInterval(() => n++, 1000);
  t.now = 200;
  c.setTimeout(() => once++, 500);
  t.now = 300;
  w().fail();
  assert.equal(w().ended, true);
  const r = c.report();
  assert.equal(r.kind, "timers");
  assert.match(r.why, /failed to load/);
  const moved = host.set.filter((s) => s.ms === 1000 || s.kind === "timeout");
  assert.deepEqual(moved.map((s) => [s.kind, s.ms]), [["interval", 1000], ["timeout", 400]]);   // the timeout keeps what is left of its time
  moved[0].fn(); moved[1].fn();
  assert.deepEqual([n, once], [1, 1]);
  w().fire(every.id);                                      // a late message from the dead worker runs nothing
  assert.equal(n, 1);
  c.clearInterval(every);                                  // a moved job is cleared on the page's timers
  assert.ok(host.cleared.includes(moved[0].id));
  const after = c.setTimeout(() => {}, 5);                 // new jobs go straight to the page's timers
  assert.equal(typeof after, "number");
});

test("a page handle given to the clock's clear is cleared on the page's timers", () => {
  const { c, host } = setup();
  c.clearTimeout(42); c.clearInterval(43); c.clearTimeout(undefined); c.clearTimeout(null);
  assert.ok(host.cleared.includes(42) && host.cleared.includes(43));
});

test("the report: how late the clock's jobs ran, how hard the page's own timer is held back, and visibility", () => {
  const listeners = {};
  const doc = { visibilityState: "visible", addEventListener: (k, fn) => { listeners[k] = fn; } };
  const { c, w, host, t } = setup({ doc });
  const h = c.setInterval(() => {}, 1000);
  const canary = host.set.find((s) => s.kind === "interval" && s.ms === 1000);
  assert.ok(canary, "a plain page timer ticks beside the clock");
  t.now = 1000; w().fire(h.id);
  t.now = 4500; w().fire(h.id);                            // 2.5 s late
  t.now = 61000; canary.fn();                              // the page's own timer came 60 s after it was set
  t.now = 62000;
  doc.visibilityState = "hidden"; listeners.visibilitychange();
  t.wall += 400_000;
  let r = c.report();
  assert.equal(r.kind, "worker");
  assert.equal(r.visibility, "hidden");
  assert.equal(r.hiddenSeconds, 400);
  assert.ok(Math.abs(r.lateMs - 2500) <= 1, `late ${r.lateMs}`);
  assert.ok(Math.abs(r.pageTimersLateMs - 60000) <= 1, `page ${r.pageTimersLateMs}`);
  t.now = 62000 + 300_000;                                 // five minutes on: those samples are out of the 3-minute window
  r = c.report();
  assert.equal(r.lateMs, 0);
  assert.equal(r.pageTimersLateMs, 0);
  doc.visibilityState = "visible"; listeners.visibilitychange();
  assert.equal(c.report().hiddenSeconds, 0);
});

test("the module's own clock (Node: no worker) runs real timers", async () => {
  let a = 0;
  await new Promise((res) => clock.setTimeout((x) => { a = x; res(); }, 5, 7));
  assert.equal(a, 7);
  let n = 0;
  const h = clock.setInterval(() => n++, 5);
  await new Promise((r) => clock.setTimeout(r, 30));
  clock.clearInterval(h);
  assert.ok(n >= 2, `interval ran ${n} times`);
  assert.equal(clock.clockReport().kind, "timers");
});

test("the module's own clock looks the page's timers up at each call (tests that swap them still work)", () => {
  const si = globalThis.setInterval;
  let asked = 0;
  globalThis.setInterval = () => { asked++; return 0; };
  try { clock.setInterval(() => {}, 1000); } finally { globalThis.setInterval = si; }
  assert.equal(asked, 1);
});

// ---------- the worker file ----------
test("clock-worker.js keeps the times and posts each job's id when it is due", async () => {
  const posted = [];
  const ctx = { setTimeout, setInterval, clearTimeout, clearInterval, postMessage: (m) => posted.push(m) };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(DIR, "clock-worker.js"), "utf8"), ctx);
  const send = (m) => ctx.onmessage({ data: m });
  send({ op: "set", id: 1, ms: 5, every: false });
  send({ op: "set", id: 2, ms: 5, every: true });
  send({ op: "set", id: 3, ms: 5, every: false });
  send({ op: "clear", id: 3 });
  await new Promise((r) => setTimeout(r, 40));
  send({ op: "clear", id: 2 });
  const n2 = posted.filter((x) => x === 2).length;
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(posted.filter((x) => x === 1).length, 1);
  assert.ok(n2 >= 2, `interval posted ${n2} times`);
  assert.equal(posted.filter((x) => x === 2).length, n2, "a cleared interval posts no more");
  assert.equal(posted.includes(3), false);
  send({ op: "clear", id: 99 });                           // an unknown id is ignored
  send(null);
});

test("clock-worker.js keeps jobs with one delay in the order they were set", async () => {
  const posted = [];
  const ctx = { setTimeout, setInterval, clearTimeout, clearInterval, postMessage: (m) => posted.push(m) };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(DIR, "clock-worker.js"), "utf8"), ctx);
  for (const id of [10, 11, 12, 13]) ctx.onmessage({ data: { op: "set", id, ms: 5, every: false } });
  await new Promise((r) => setTimeout(r, 30));
  assert.deepEqual(posted, [10, 11, 12, 13]);
});

// ---------- every file in the module takes its timers from the clock ----------
const OWN = new Set(["clock.js", "clock-worker.js"]);
const EXEMPT = { "reload.js": "the window's way back from a broken push: it depends on no other file (brief, decision 6)" };
const NAMES = ["setTimeout", "setInterval", "clearTimeout", "clearInterval"];
const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".js") && !OWN.has(f));

test("every module file that uses a timer imports it from ./clock.js", () => {
  const missing = [];
  for (const f of files) {
    if (EXEMPT[f]) continue;
    const src = fs.readFileSync(path.join(DIR, f), "utf8");
    const imp = src.match(/import\s*\{([^}]*)\}\s*from\s*["']\.\/clock\.js["']/);
    const imported = new Set((imp?.[1] ?? "").split(",").map((s) => s.trim().split(/\s+as\s+/)[0]).filter(Boolean));
    const body = imp ? src.replace(imp[0], "") : src;
    for (const n of NAMES) if (new RegExp(`(?<![\\w.$])${n}\\b`).test(body) && !imported.has(n)) missing.push(`${f}: ${n}`);
  }
  assert.deepEqual(missing, []);
});

test("no module file reaches for the page's own timers by another name", () => {
  const found = [];
  for (const f of files) {
    if (EXEMPT[f]) continue;
    const src = fs.readFileSync(path.join(DIR, f), "utf8");
    for (const m of src.matchAll(/\b(?:globalThis|window|self)\s*\.\s*(?:setTimeout|setInterval|clearTimeout|clearInterval)\b/g)) found.push(`${f}: ${m[0]}`);
  }
  assert.deepEqual(found, []);
});

test("the exempt files are still in the folder (the list stays true)", () => {
  for (const f of Object.keys(EXEMPT)) assert.ok(files.includes(f), `${f} is gone: take it off the list`);
});
