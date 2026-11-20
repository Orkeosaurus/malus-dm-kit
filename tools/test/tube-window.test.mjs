// Tests for malus-narrator/tube-window.js (thread "Keep the YouTube player open after reloads", 2026-11-20,
// brief project-files/briefs/tube-window.md). Run anywhere with Node 18+:  node --test tools/test/
// Foundry Tube's player is a mock that copies what 1.5.0 does to its window (startup render and hide, the TV
// button, minimize() measuring the element, ApplicationV2's setPosition clamp). The element's style and class
// changes reach a fake MutationObserver. A "reload" is a new player and a new keep() with the same
// localStorage. The real check is the PC test: dm-kit/build-test/tube-window/test-tube-window.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIR = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const TW = await import(pathToFileURL(path.join(DIR, "tube-window.js")).href);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "malus.tubeWindow";

// ---------- mocks ----------
class El {
  constructor() {
    this.subs = new Set();
    const raw = { display: "", visibility: "", top: "", left: "", width: "", height: "", zIndex: "" };
    this.style = new Proxy(raw, { set: (t, k, v) => { const was = t[k]; t[k] = v; if (was !== v) this.notify("style"); return true; } });
    this.classes = new Set();
    this.classList = {
      add: (c) => { if (!this.classes.has(c)) { this.classes.add(c); this.notify("class"); } },
      remove: (c) => { if (this.classes.delete(c)) this.notify("class"); },
      contains: (c) => this.classes.has(c),
    };
    this.w = 580; this.h = 360;
  }
  // as a browser: a display:none element measures 0
  get offsetWidth() { return this.style.display === "none" ? 0 : this.w; }
  get offsetHeight() { return this.style.display === "none" ? 0 : this.h; }
  notify(attributeName) { for (const fn of this.subs) queueMicrotask(() => fn([{ attributeName }])); }
}
class FakeObserver {
  constructor(fn) { this.fn = fn; this.el = null; }
  observe(el, opts) { assert.deepEqual(opts.attributeFilter, ["style", "class"]); this.el = el; el.subs.add(this.fn); }
  disconnect() { this.el?.subs.delete(this.fn); }
}
const VIEW = { innerWidth: 1920, innerHeight: 1080 };
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

// Foundry Tube 1.5.0's player window, as far as tube-window.js touches it
class Tube {
  constructor() {
    this.rendered = false; this.element = null; this.isCustomMinimized = false;
    this.savedHeight = 360; this.savedWidth = 580; this.position = { width: 580, height: 360, top: 100, left: 115 };
    this.z = 0; this.positions = [];
  }
  async render() {
    if (!this.element) this.element = new El();
    await sleep(2);
    this.rendered = true;
    this.setPosition({});
  }
  setPosition(p) {                                   // ApplicationV2: merged, then clamped inside the window
    const pos = { ...this.position, ...p };
    pos.left = clamp(pos.left, 0, Math.max(VIEW.innerWidth - pos.width, 0));
    pos.top = clamp(pos.top, 0, Math.max(VIEW.innerHeight - pos.height, 0));
    this.position = pos;
    this.element.w = pos.width; this.element.h = pos.height;
    Object.assign(this.element.style, { top: `${pos.top}px`, left: `${pos.left}px`, width: `${pos.width}px`, height: `${pos.height}px` });
    if (Object.keys(p).length) this.positions.push(p);
    return pos;
  }
  bringToFront() { this.element.style.zIndex = String(100 + ++this.z); }
  async minimize() {                                 // copied from foundry-tube 1.5.0
    this.isCustomMinimized = !this.isCustomMinimized;
    if (this.isCustomMinimized) {
      if (this.element) {
        this.savedWidth = this.element.offsetWidth;
        if (this.element.offsetHeight > 100) this.savedHeight = this.element.offsetHeight;
      }
      this.element.classList.add("custom-minimized");
      return this.setPosition({ height: 58, width: this.savedWidth });
    }
    this.element.classList.remove("custom-minimized");
    const w = this.savedWidth || 580;
    const h = (this.savedHeight && this.savedHeight > 100) ? this.savedHeight : 360;
    return this.setPosition({ width: w, height: h });
  }
  tv() {                                             // the "tube-toggle" tool
    if (this.element.style.display === "none") { this.element.style.display = ""; this.bringToFront(); }
    else this.element.style.display = "none";
  }
}

// localStorage for this "browser"
function storage({ broken = false } = {}) {
  const m = new Map();
  return {
    m,
    getItem: (k) => { if (broken) throw new Error("SecurityError"); return m.has(k) ? m.get(k) : null; },
    setItem: (k, v) => { if (broken) throw new Error("QuotaExceededError"); m.set(k, String(v)); },
  };
}
const saved = () => JSON.parse(globalThis.localStorage.m.get(KEY) ?? "null");
const FAST = { pollMs: 2, maxMs: 1000, hideWaitMs: 300, settleMs: 10, recheckMs: 40, debounceMs: 15, beatMs: 30 };

// One page load: Foundry Tube makes its player, draws it after a moment and hides it (Hide on Startup); then
// keep() runs as narrator.js starts it. lateHide: something else hides it again 5 ms after the restore shows it.
async function load({ hideOnStartup = true, lateHide = false } = {}) {
  TW.stop();
  const app = new Tube();
  globalThis.tubeApp = app;
  setTimeout(async () => {
    await app.render();
    if (hideOnStartup) app.element.style.display = "none";
    let once = lateHide;
    if (lateHide) app.element.subs.add(() => { if (once && app.element.style.display === "") { once = false; setTimeout(() => { app.element.style.display = "none"; }, 5); } });
  }, 20);
  const r = await TW.keep({ Observer: FakeObserver, view: VIEW, hideOnStartup: () => hideOnStartup, ...FAST });
  return { app, r };
}
const shown = (app) => app.element.style.display !== "none";
const settle = () => sleep(FAST.debounceMs * 3);

test.beforeEach(() => { globalThis.localStorage = storage(); VIEW.innerWidth = 1920; VIEW.innerHeight = 1080; });
test.after(() => TW.stop());

// ---------- the tests ----------
test("a window that never touched the player keeps Foundry Tube's default: hidden, and nothing is saved", async () => {
  const { app, r } = await load();
  assert.equal(r.ok, true);
  assert.equal(r.saved, null);
  assert.deepEqual(r.restored, []);
  assert.equal(shown(app), false);
  await settle();
  assert.equal(globalThis.localStorage.m.has(KEY), false, "the startup hide is not saved as a choice");
});

test("shown with the TV button, then reloaded: it comes back shown and in front", async () => {
  let { app } = await load();
  app.tv();
  await settle();
  assert.deepEqual(saved(), { shown: true, minimized: false, top: 100, left: 115 });
  ({ app } = await load());
  assert.equal(shown(app), true);
  assert.ok(Number(app.element.style.zIndex) > 100, "brought to front");
  await settle();
  assert.deepEqual(saved(), { shown: true, minimized: false, top: 100, left: 115 }, "the reload's own startup hide did not overwrite it");
});

test("moved and minimized, then reloaded: same place, minimized, and its full width kept", async () => {
  let { app } = await load();
  app.tv();
  app.setPosition({ top: 160, left: 240 });
  await app.minimize();
  await settle();
  assert.deepEqual(saved(), { shown: true, minimized: true, top: 160, left: 240 });
  ({ app } = await load());
  assert.equal(shown(app), true);
  assert.equal(app.isCustomMinimized, true);
  assert.ok(app.element.classList.contains("custom-minimized"));
  assert.deepEqual([app.position.top, app.position.left, app.position.height], [160, 240, 58]);
  assert.equal(app.savedWidth, 580, "measured while drawn, so un-minimizing gives the full width back");
  await app.minimize();
  assert.deepEqual([app.position.width, app.position.height], [580, 360]);
});

test("hidden and minimized: minimized without showing it, its width still measured right", async () => {
  globalThis.localStorage.setItem(KEY, JSON.stringify({ shown: false, minimized: true, top: 300, left: 400 }));
  const { app, r } = await load();
  assert.deepEqual(r.restored, ["minimized", "moved to top 300, left 400"]);
  assert.equal(shown(app), false);
  assert.equal(app.element.style.visibility, "", "no visibility left over");
  assert.equal(app.isCustomMinimized, true);
  assert.equal(app.savedWidth, 580);
  app.tv();
  assert.equal(shown(app), true);
  assert.deepEqual([app.position.top, app.position.left], [300, 400]);
});

test("shown, then hidden again: it comes back hidden (and stays where it was put)", async () => {
  let { app } = await load();
  app.tv();
  app.setPosition({ top: 50, left: 60 });
  app.tv();
  await settle();
  assert.deepEqual(saved(), { shown: false, minimized: false, top: 50, left: 60 });
  ({ app } = await load());
  assert.equal(shown(app), false);
  assert.deepEqual([app.position.top, app.position.left], [50, 60]);
});

test("a place outside a smaller window is pulled back inside it", async () => {
  globalThis.localStorage.setItem(KEY, JSON.stringify({ shown: true, minimized: false, top: 2000, left: 3000 }));
  VIEW.innerWidth = 1280; VIEW.innerHeight = 720;
  const { app } = await load();
  assert.deepEqual([app.position.top, app.position.left], [360, 700]);
  assert.deepEqual(TW.clampPos(-20, -5, { width: 580, height: 360 }, VIEW), { top: 0, left: 0 });
  assert.deepEqual(TW.clampPos(500, 900, { width: 580, height: 58 }, VIEW), { top: 500, left: 700 });
});

test("hidden again during startup by something else (a late first render): it is put right once more", async () => {
  globalThis.localStorage.setItem(KEY, JSON.stringify({ shown: true, minimized: false, top: 100, left: 115 }));
  const { app, r } = await load({ lateHide: true });          // after the restore, before the recheck
  assert.equal(shown(app), true);
  assert.deepEqual(r.restored, ["shown", "shown (again)"]);
  await settle();
  assert.equal(saved().shown, true, "the late hide was not saved");
});

test("with Hide on Startup off it doesn't wait for a hide that never comes", async () => {
  globalThis.localStorage.setItem(KEY, JSON.stringify({ shown: false, minimized: false, top: 100, left: 115 }));
  const t0 = Date.now();
  const { app } = await load({ hideOnStartup: false });
  assert.ok(Date.now() - t0 < FAST.hideWaitMs, "no hide wait");
  assert.equal(shown(app), false, "saved hidden wins over Foundry Tube showing it");
});

test("a change just before the page goes is saved by flush (pagehide)", async () => {
  const { app } = await load();
  app.tv();
  await sleep(0);                                   // the observer has queued its save, the debounce hasn't run
  assert.equal(globalThis.localStorage.m.has(KEY), false);
  assert.equal(TW.flush(), true);
  assert.equal(saved().shown, true);
  assert.equal(TW.flush(), false, "nothing waiting now");
});

test("a new element after a forced close and render is watched too", async () => {
  const { app } = await load();
  app.element = new El();                           // Foundry Tube drew a fresh element
  app.element.style.display = "none";
  await sleep(FAST.beatMs * 2);
  app.tv();
  await settle();
  assert.equal(saved()?.shown, true);
});

test("localStorage that throws or holds junk: it still runs, nothing breaks", async () => {
  globalThis.localStorage = storage({ broken: true });
  let { app, r } = await load();
  assert.equal(r.ok, true);
  app.tv();
  await settle();
  assert.equal(shown(app), true);
  globalThis.localStorage = storage();
  globalThis.localStorage.setItem(KEY, "{not json");
  ({ app, r } = await load());
  assert.equal(r.saved, null);
  assert.equal(shown(app), false);
  assert.equal(TW.clean("x"), null);
  assert.deepEqual(TW.clean({ shown: 1, top: "12.4", left: "abc" }), { shown: true, minimized: false, top: 12, left: null });
});

test("no player drawn in time: it gives up quietly", async () => {
  TW.stop();
  globalThis.tubeApp = new Tube();                  // never rendered
  const r = await TW.keep({ Observer: FakeObserver, view: VIEW, hideOnStartup: () => true, ...FAST, maxMs: 30 });
  assert.equal(r.ok, false);
  assert.match(r.why, /not drawn/);
});

test("snapshot and restore on their own", async () => {
  const app = new Tube();
  assert.equal(TW.snapshot(app), null, "not drawn yet");
  assert.deepEqual(await TW.restore(app, { shown: true }, VIEW), [], "no element: nothing to do");
  await app.render();
  assert.deepEqual(TW.snapshot(app), { shown: true, minimized: false, top: 100, left: 115 });
  assert.deepEqual(await TW.restore(app, null, VIEW), []);
  assert.deepEqual(await TW.restore(app, { shown: true, minimized: false, top: 100, left: 115 }, VIEW), [], "already so");
  assert.deepEqual(await TW.restore(app, { shown: false, minimized: false, top: 10, left: 20 }, VIEW), ["moved to top 10, left 20", "hidden"]);
  assert.deepEqual(TW.snapshot(app), { shown: false, minimized: false, top: 10, left: 20 });
});

// ---------- op "tube" in soundscape.js ----------
test('soundscape op "tube": reads the player; show, minimized, top, left change it and save at once', async () => {
  const { app } = await load();
  globalThis.window = globalThis;
  globalThis.game = {
    user: { name: "Gamemaster", isGM: true }, users: Object.assign([], { activeGM: null }),
    modules: new Map([["foundry-tube", { active: true }]]),
    settings: { get: () => true },
  };
  globalThis.Hooks ??= { on() {}, once() {} };
  const ss = await import(pathToFileURL(path.join(DIR, "soundscape.js")).href);
  let r = JSON.parse(await ss.handle({ op: "tube" }));
  assert.equal(r.shown, false);
  assert.equal(r.saved, null);
  assert.equal(r.watching, true);
  assert.equal(r.user, "Gamemaster");
  assert.equal(typeof r.loaded, "number", "the page's load time, so the PC test can tell a reload happened");
  r = JSON.parse(await ss.handle({ op: "tube", show: true, top: 160, left: 240 }));
  assert.deepEqual([r.shown, r.top, r.left, r.minimized], [true, 160, 240, false]);
  assert.deepEqual(saved(), { shown: true, minimized: false, top: 160, left: 240 }, "saved at once, no debounce");
  r = JSON.parse(await ss.handle({ op: "tube", minimized: true }));
  assert.equal(r.minimized, true);
  assert.equal(app.savedWidth, 580);
  r = JSON.parse(await ss.handle({ op: "tube", minimized: false, show: false }));
  assert.deepEqual([r.shown, r.minimized], [false, false]);
  assert.deepEqual(saved(), { shown: false, minimized: false, top: 160, left: 240 });
  assert.match(await ss.handle({ op: "nonsense" }), /the player: tube \{show\?, minimized\?, top\?, left\?\}/);
  game.modules.set("foundry-tube", { active: false });
  assert.equal(await ss.handle({ op: "tube" }), "Foundry Tube is switched off");
});

test("narrator.js loads tube-window.js in its ready hook, inside a try", () => {
  const src = readFileSync(path.join(DIR, "narrator.js"), "utf8");
  assert.match(src, /try \{ \(await import\("\.\/tube-window\.js"\)\)\.initTubeWindow\(\); \} catch \(e\)/);
});
