// Tests for malus-narrator/gm-screen.js (thread "Show the GM screen beside the map", 2026-11-21, issue #41):
// the GM screen at the top of Foundry's right-hand column in every window but the hidden Claude login, the painted
// side for players and the rules side for a Gamemaster, folded per browser, hidden while the map is the screen.
// The page is a small fake DOM (Foundry v14's #ui-right-column-1 with its chat notifications in it); Foundry's game,
// hooks, image popout and the small-copy maker are mocks. The real check is
// dm-kit/build-test/gm-screen/test-beside-map.mjs, from a player login and the hidden Claude login.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const GS = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/gm-screen.js")).href);
const PLAYERS = "modules/wfrp4e-core/art/other/gm-screen.webp";
const RULES = "modules/wfrp4e-core/art/gm/gm-screen.webp";

// ---------- a small fake DOM ----------
class El {
  constructor(tag, doc) {
    this.tagName = tag.toUpperCase(); this.doc = doc; this.attrs = {}; this.children = []; this.parent = null;
    this.style = {}; this.listeners = {}; this.cls = new Set(); this.textContent = ""; this.src = "";
  }
  get id() { return this.attrs.id ?? ""; }
  set id(v) { this.attrs.id = String(v); }
  get className() { return [...this.cls].join(" "); }
  set className(v) { this.cls = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get classList() {
    const c = this.cls;
    return {
      add: (x) => c.add(x), remove: (x) => c.delete(x), contains: (x) => c.has(x),
      toggle: (x, on) => { const want = on === undefined ? !c.has(x) : !!on; if (want) c.add(x); else c.delete(x); return want; },
    };
  }
  setAttribute(k, v) { if (k === "class") this.className = v; else this.attrs[k] = String(v); }
  getAttribute(k) { return k === "class" ? this.className : this.attrs[k] ?? null; }
  append(...kids) { for (const k of kids) { k.remove(); k.parent = this; this.children.push(k); } }
  prepend(...kids) { for (const k of [...kids].reverse()) { k.remove(); k.parent = this; this.children.unshift(k); } }
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter((x) => x !== this); this.parent = null; } }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  click() { for (const fn of this.listeners.click ?? []) fn({}); }
  get isConnected() { let p = this; while (p.parent) p = p.parent; return p === this.doc.root; }
  find(pred) { for (const c of this.children) { if (pred(c)) return c; const f = c.find(pred); if (f) return f; } return null; }
  all(pred, out = []) { for (const c of this.children) { if (pred(c)) out.push(c); c.all(pred, out); } return out; }
}
class Doc {
  constructor({ column = true } = {}) {
    this.root = new El("html", this); this.head = new El("head", this); this.body = new El("body", this);
    this.root.append(this.head, this.body);
    if (column) {
      const col = this.createElement("div"); col.id = "ui-right-column-1";
      const chat = this.createElement("div"); chat.id = "chat-notifications";
      col.append(chat); this.body.append(col);
    }
  }
  createElement(tag) { return new El(tag, this); }
  getElementById(id) { return this.root.find((e) => e.id === id); }
}
const screenEl = (doc) => doc.getElementById("malus-gm-screen");
const part = (doc, cls) => screenEl(doc)?.find((e) => e.cls.has(cls)) ?? null;
const img = (doc) => screenEl(doc)?.find((e) => e.tagName === "IMG") ?? null;

// ---------- Foundry mocks ----------
function fakeGame({ name = "Dustin (Player)", isGM = false, on = true, core = true } = {}) {
  const g = {
    on, registered: new Map(),
    user: { name, isGM },
    modules: new Map([["wfrp4e-core", { active: core }]]),
  };
  g.settings = {
    register: (ns, key, data) => g.registered.set(`${ns}.${key}`, data),
    get: (ns, key) => { if (!g.registered.has(`${ns}.${key}`)) throw new Error("not registered"); return g.on; },
  };
  return g;
}
function memStore(start = null) {
  let v = start;
  return { get: () => GS.clean(v), set: (x) => { v = GS.clean(x); return true; }, raw: () => v };
}
const shrinkOK = async (src) => ({ url: `blob:small/${src}`, small: true, width: 900, height: 317 });
// Foundry v14's ImagePopout as far as gm-screen.js touches it: the options it was given, with the window controls
// added to the defaults (v14 concatenates option arrays), the GM-only "show" control among them.
class Popout {
  static made = [];
  constructor(opts) {
    this.opts = opts; this.rendered = false; Popout.made.push(this);
    this.options = { ...opts, window: { ...opts.window, controls: [{ action: "detach" }, { action: "attach" }, { action: "shareImage" }, ...(opts.window?.controls ?? [])] } };
  }
  render() { this.rendered = true; return this; }
}
function fakeHooks() { const list = []; return { list, on: (name, fn) => list.push([name, fn]), fire: (name, arg) => list.filter(([n]) => n === name).forEach(([, fn]) => fn(arg)) }; }
const mapScene = { name: "The Red Moon", levels: { contents: [{ background: { src: "worlds/malus/maps/red-moon.webp" } }] }, getFlag: () => undefined };
const screenScene = { name: "GM Screen (player side)", levels: [{ background: { src: PLAYERS } }], getFlag: (s, k) => (s === "world" && k === "gmScreen" ? "player-side" : undefined) };

async function start(opts = {}) {
  const doc = opts.doc ?? new Doc();
  const g = opts.g ?? fakeGame(opts);
  const hooks = opts.hooks ?? fakeHooks();
  const store = opts.store ?? memStore();
  const r = await GS.initGmScreen({ g, doc, hooks, store, Popout, shrink: opts.shrink ?? shrinkOK, scene: () => opts.scene ?? mapScene });
  return { r, doc, g, hooks, store };
}

// ---------- tests ----------
test("a player's window: the painted side, first in Foundry's right-hand column, above the chat notifications", async () => {
  const { r, doc } = await start();
  assert.deepEqual(r, { ok: true, side: "players", host: "ui-right-column-1", folded: false, small: true });
  const col = doc.getElementById("ui-right-column-1");
  assert.equal(col.children[0].id, "malus-gm-screen");
  assert.equal(col.children[1].id, "chat-notifications");
  assert.equal(img(doc).src, `blob:small/${PLAYERS}`);
  assert.ok(!screenEl(doc).cls.has("off") && !screenEl(doc).cls.has("folded"));
  assert.equal(img(doc).style.aspectRatio, "4560 / 1607");
  assert.ok(doc.getElementById("malus-gm-screen-css"), "its style sheet is in the page");
});

test("a Gamemaster window: the rules side, as a real GM sees it", async () => {
  const { r, doc } = await start({ name: "Gamemaster", isGM: true });
  assert.equal(r.side, "gm");
  assert.equal(img(doc).src, `blob:small/${RULES}`);
  assert.equal(GS.sideFor({ isGM: true }), "gm");
  assert.equal(GS.sideFor({ isGM: false }), "players");
});

test("a player never gets the rules side, small or large", async () => {
  Popout.made = [];
  const { doc } = await start({ name: "Sable", isGM: false });
  part(doc, "mgs-picture").click();
  assert.equal(Popout.made.length, 1);
  assert.equal(Popout.made[0].opts.src, PLAYERS);
  assert.ok(![img(doc).src, Popout.made[0].opts.src].some((s) => s.includes("/art/gm/")));
});

test("the hidden Claude login shows nothing, but the world setting is still registered", async () => {
  const { r, doc, g } = await start({ name: "Claude", isGM: true });
  assert.equal(r.ok, false);
  assert.equal(screenEl(doc), null);
  assert.ok(g.registered.has("malus-narrator.gmScreenBeside"));
  assert.equal(GS.wanted(null), false);
});

test("the world setting: shown in Configure Settings, on by default, for the whole table", async () => {
  const { g } = await start();
  const s = g.registered.get("malus-narrator.gmScreenBeside");
  assert.equal(s.scope, "world");
  assert.equal(s.config, true);
  assert.equal(s.type, Boolean);
  assert.equal(s.default, true);
  assert.equal(typeof s.onChange, "function");
});

test("turning the world setting off hides it at once, and on again shows it", async () => {
  const { doc, g } = await start();
  g.on = false;
  g.registered.get("malus-narrator.gmScreenBeside").onChange(false);
  assert.ok(screenEl(doc).cls.has("off"));
  g.on = true;
  g.registered.get("malus-narrator.gmScreenBeside").onChange(true);
  assert.ok(!screenEl(doc).cls.has("off"));
});

test("with the WFRP4e Core module off there is no screen to show", async () => {
  const { r, doc } = await start({ core: false });
  assert.equal(r.ok, false);
  assert.equal(screenEl(doc), null);
});

test("folding: the button folds it to one icon, this browser remembers, and it comes back folded after a reload", async () => {
  const store = memStore();
  const { doc } = await start({ store });
  part(doc, "mgs-fold").click();
  assert.ok(screenEl(doc).cls.has("folded"));
  assert.deepEqual(store.raw(), { folded: true });
  const again = await start({ store, doc: new Doc() });             // F5: a new page, the same localStorage
  assert.equal(again.r.folded, true);
  assert.ok(screenEl(again.doc).cls.has("folded"));
  part(again.doc, "mgs-unfold").click();
  assert.ok(!screenEl(again.doc).cls.has("folded"));
  assert.deepEqual(store.raw(), { folded: false });
});

test("it hides while the map is the GM screen itself, and comes back on the next map", async () => {
  const { doc, hooks } = await start({ scene: screenScene });
  assert.ok(screenEl(doc).cls.has("off"), "hidden when the session opens on the screen scene");
  hooks.fire("canvasReady", { scene: mapScene });
  assert.ok(!screenEl(doc).cls.has("off"));
  hooks.fire("canvasReady", { scene: screenScene });
  assert.ok(screenEl(doc).cls.has("off"));
});

test("which scenes count as the screen: the flag, or either picture as the background", () => {
  assert.equal(GS.sceneIsScreen(screenScene), true);
  assert.equal(GS.sceneIsScreen({ levels: { contents: [{ background: { src: `/${RULES}` } }] } }), true, "the Core module's rules-side scene");
  assert.equal(GS.sceneIsScreen({ levels: [{ background: { src: `${PLAYERS}?v=2` } }] }), true);
  assert.equal(GS.sceneIsScreen({ background: { src: PLAYERS } }), true, "before v14 the background is on the scene");
  assert.equal(GS.sceneIsScreen(mapScene), false);
  assert.equal(GS.sceneIsScreen({ levels: [{ background: { src: null } }] }), false);
  assert.equal(GS.sceneIsScreen(null), false);
});

test("the large view is Foundry's own image popout, with no show-to-players control", async () => {
  Popout.made = [];
  const { doc } = await start({ name: "Gamemaster", isGM: true });
  part(doc, "mgs-picture").click();
  const p = Popout.made[0];
  assert.equal(p.opts.src, RULES);
  assert.equal(p.opts.window.title, "The GM screen: the rules side");
  assert.deepEqual(p.options.window.controls.map((c) => c.action), ["detach", "attach"], "no show-to-players control");
  assert.equal(p.rendered, true);
  assert.equal(GS.enlarge("nonsense", Popout), null);
});

test("an older Foundry without the right-hand column: it floats at the top right instead", async () => {
  const { r, doc } = await start({ doc: new Doc({ column: false }) });
  assert.equal(r.host, "body");
  assert.ok(screenEl(doc).cls.has("floating"));
  assert.equal(screenEl(doc).parent, doc.body);
});

test("mounted twice in one page is still one screen", async () => {
  const doc = new Doc();
  await start({ doc });
  await start({ doc });
  assert.equal(doc.root.all((e) => e.id === "malus-gm-screen").length, 1);
  assert.equal(doc.root.all((e) => e.id === "malus-gm-screen-css").length, 1);
});

test("a failed small copy shows the picture itself and says so in the console", async () => {
  const warn = console.warn; const said = []; console.warn = (m) => said.push(String(m));
  try {
    const { r, doc } = await start({ shrink: async (src) => ({ url: src, small: false, why: "HTTP 404" }) });
    assert.equal(r.small, false);
    assert.equal(img(doc).src, PLAYERS);
    assert.ok(said.some((m) => m.includes("HTTP 404")));
  } finally { console.warn = warn; }
});

test("this browser's saved choice is cleaned: anything odd reads as not folded", () => {
  assert.deepEqual(GS.clean(null), { folded: false });
  assert.deepEqual(GS.clean("yes"), { folded: false });
  assert.deepEqual(GS.clean({ folded: 1, extra: "x" }), { folded: true });
});

test("the Foundry test can read the state", async () => {
  await start();
  const s = globalThis.MalusGmScreen.state();
  assert.equal(s.side, "players");
  assert.equal(s.src, PLAYERS);
  assert.equal(s.mounted, true);
  assert.equal(s.host, "ui-right-column-1");
  assert.equal(s.shown, true);
});
