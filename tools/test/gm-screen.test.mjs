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
  // layout, for the keep-clear checks: a test gives an element a box; a margin-top moves it down, as in a page
  getBoundingClientRect() {
    const r = this.rect ?? { left: 0, top: 0, width: 0, height: 0 };
    const top = r.top + (parseFloat(this.style.marginTop) || 0);
    return { left: r.left, top, width: r.width, height: r.height, right: r.left + r.width, bottom: top + r.height };
  }
  get offsetWidth() { return this.rect?.width ?? 0; }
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
  // only the selector gm-screen.js asks for: "#calendaria-hud, body > .application"
  querySelectorAll(sel) {
    assert.equal(sel, "#calendaria-hud, body > .application");
    return this.root.all((e) => e.id === "calendaria-hud" || (e.parent === this.body && e.cls.has("application")));
  }
}
// A floating panel at body level: a box, and children (each { rect, cls, hidden }) such as Calendaria's sky dome.
function panel(doc, rect, { id = "", cls = "application", kids = [] } = {}) {
  const el = doc.createElement("div"); if (id) el.id = id; el.className = cls; el.rect = rect;
  for (const k of kids) {
    const c = doc.createElement("div"); c.className = k.cls ?? ""; c.rect = k.rect; c.hidden = !!k.hidden;
    for (const g of k.kids ?? []) { const gc = doc.createElement("div"); gc.className = g.cls ?? ""; gc.rect = g.rect; c.append(gc); }
    el.append(c);
  }
  doc.body.append(el);
  return el;
}
const styleOf = (n) => (n.hidden ? { display: "none" } : { display: "block", visibility: "visible", opacity: "1" });
const VIEW = { width: 1896, height: 988 };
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
  const timers = [];
  const r = await GS.initGmScreen({
    g, doc, hooks, store, Popout, shrink: opts.shrink ?? shrinkOK, scene: () => opts.scene ?? mapScene,
    every: (fn, ms) => { timers.push({ fn, ms }); return null; }, win: null,
  });
  return { r, doc, g, hooks, store, timers };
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

// ---------- keeping clear of other modules' floating panels (PC step, 2026-11-21: Calendaria's HUD over it) ----------
test("clearance: how far the screen steps down below a panel over it", () => {
  const box = { top: 16, bottom: 123, left: 1226, right: 1526 };
  assert.equal(GS.clearance(box, []), 0, "nothing there");
  assert.equal(GS.clearance(box, [{ left: 200, right: 600, top: 0, bottom: 80 }]), 0, "a panel elsewhere");
  assert.equal(GS.clearance(box, [{ left: 1100, right: 1900, top: 60, bottom: 100 }]), 92, "below the bar, 8 px gap");
  assert.equal(GS.clearance(box, [{ left: 1100, right: 1900, top: 60, bottom: 100 }, { left: 1300, right: 1500, top: 150, bottom: 200 }]),
    192, "below a second panel the first step lands on");
  assert.equal(GS.clearance(box, [{ left: 1100, right: 1900, top: 60, bottom: 900 }], 988), 0, "no room below: it stays");
  assert.equal(GS.clearance(box, [{ left: 1526, right: 1900, top: 0, bottom: 100 }]), 0, "touching its edge is not over it");
});

test("a panel's box takes in its children and grandchildren (Calendaria's dome above its bar), and leaves out windows and overlays", () => {
  const doc = new Doc();
  const hud = panel(doc, { left: 1100, top: 80, width: 800, height: 30 }, {
    id: "calendaria-hud", cls: "application calendaria calendaria-hud",
    kids: [{ cls: "content", rect: { left: 1100, top: 80, width: 800, height: 30 }, kids: [{ cls: "dome", rect: { left: 1420, top: 14, width: 160, height: 80 } }] }],
  });
  assert.deepEqual(GS.panelBox(hud, VIEW, styleOf), { left: 1100, top: 14, right: 1900, bottom: 110 });
  const win = panel(doc, { left: 1000, top: 0, width: 500, height: 400 }, { kids: [{ cls: "window-header", rect: { left: 1000, top: 0, width: 500, height: 30 } }] });
  assert.equal(GS.panelBox(win, VIEW, styleOf), null, "a Foundry window (title bar) is not a panel");
  const overlay = panel(doc, { left: 0, top: 0, width: 1896, height: 988 });
  assert.equal(GS.panelBox(overlay, VIEW, styleOf), null, "a full-window overlay is not a panel");
  const gone = panel(doc, { left: 1100, top: 0, width: 300, height: 50 }); gone.hidden = true;
  assert.equal(GS.panelBox(gone, VIEW, styleOf), null, "a hidden panel covers nothing");
  const domeHidden = panel(doc, { left: 1100, top: 80, width: 800, height: 30 }, { kids: [{ rect: { left: 1420, top: 14, width: 160, height: 80 }, hidden: true }] });
  assert.deepEqual(GS.panelBox(domeHidden, VIEW, styleOf), { left: 1100, top: 80, right: 1900, bottom: 110 }, "a hidden child is left out");
  assert.equal(GS.panelsNow(doc, VIEW, styleOf).length, 2, "the HUD and the other shown panel; not the window, overlay or hidden one");
});

test("the screen steps down below Calendaria's HUD at the top right, and back up when the HUD moves away", async () => {
  const { doc, timers, hooks } = await start();
  const el = screenEl(doc);
  el.rect = { left: 1226, top: 16, width: 300, height: 107 };
  assert.ok(timers.some((t) => t.ms === 1000), "checked every second");
  assert.ok(hooks.list.some(([n]) => n === "collapseSidebar"), "and when the sidebar folds");
  assert.equal(GS.keepClear({ view: VIEW, style: styleOf }), 0, "no panel: where Foundry puts it");
  const hud = panel(doc, { left: 1100, top: 70, width: 800, height: 32 }, {
    id: "calendaria-hud", cls: "application calendaria calendaria-hud",
    kids: [{ cls: "content", rect: { left: 1100, top: 70, width: 800, height: 32 }, kids: [{ cls: "dome", rect: { left: 1420, top: 4, width: 160, height: 80 } }] }],
  });
  assert.equal(GS.keepClear({ view: VIEW, style: styleOf }), 94, "below the bar (top 70 + 32) with an 8 px gap");
  assert.equal(el.style.marginTop, "94px");
  assert.equal(GS.keepClear({ view: VIEW, style: styleOf }), 94, "steady: the next check keeps it there");
  assert.equal(GS.state().shift, 94);
  hud.rect = { left: 300, top: 70, width: 800, height: 32 }; hud.children[0].rect = hud.rect; hud.children[0].children[0].rect = { left: 620, top: 4, width: 160, height: 80 };
  assert.equal(GS.keepClear({ view: VIEW, style: styleOf }), 0, "the HUD moved left: back up");
  assert.equal(el.style.marginTop, "");
});

test("folded, the small button keeps clear too; turned off, nothing moves", async () => {
  const { doc, g } = await start();
  const el = screenEl(doc);
  el.rect = { left: 1226, top: 16, width: 300, height: 28 };                  // folded: one button high
  GS.setFolded(true);
  panel(doc, { left: 1100, top: 10, width: 800, height: 30 });
  assert.equal(GS.keepClear({ view: VIEW, style: styleOf }), 32);
  g.on = false; GS.apply();
  assert.equal(GS.keepClear({ view: VIEW, style: styleOf }), 0);
  assert.equal(el.style.marginTop, "");
  g.on = true; GS.setFolded(false);
});
