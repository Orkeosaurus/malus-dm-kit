// Malus Narrator: the GM screen stands beside the map (2026-11-21, issue #41; Dustin: "gm screen should be off to
// the side of the map"). Thread "Show the GM screen beside the map".
// Every window but the hidden Claude login shows the official WFRP4e GM screen (the Core module's own pictures) at
// the top of Foundry's right-hand column, beside the sidebar, whatever map is up: a player's window shows the
// painted side the players face, a Gamemaster's window the rules side, as at a real table. It sits in Foundry's own
// layout (#ui-right-column-1, where the chat notifications live), so it follows the sidebar when it folds, scales
// with Foundry's interface scale and keeps the sidebar's width.
//   - Click it: Foundry's own image popout shows it large (no "show to players" button on it).
//   - Its small button folds it to one icon; each browser remembers that ("malus.gmScreen" in localStorage).
//   - Hidden while the map itself is the GM screen (the scene "GM Screen (player side)", flagged world.gmScreen, or
//     any scene whose background is one of the two pictures).
//   - World setting "GM screen beside the map" (Configure Settings > Malus Narrator) turns it off for everyone.
//   - It keeps clear of another module's floating panel (Calendaria's date bar and sky dome, where a user has put
//     it at the top right): it steps down below the panel and comes back up when the panel moves away.
// The scene "GM Screen (player side)" stays as it is: the DM still puts it up when no map is on the table.
// Nothing in the world changes. Loaded from narrator.js's ready hook.
// Tests: tools/test/gm-screen.test.mjs (mocks); in Foundry: dm-kit/build-test/gm-screen/test-beside-map.mjs.
import { setInterval, clearInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
const MOD = "malus-narrator";
const SETTING = "gmScreenBeside";
const KEY = "malus.gmScreen";                   // this browser: { folded }
const ID = "malus-gm-screen";
const SMALL = 900;                              // px across for the copy shown in the column (3x its 300 px)

// The two sides of the screen, from the WFRP4e Core module (wfrp4e-core). w and h are the pictures' own sizes.
export const SIDES = {
  players: { src: "modules/wfrp4e-core/art/other/gm-screen.webp", w: 4560, h: 1607, title: "The GM screen" },
  gm: { src: "modules/wfrp4e-core/art/gm/gm-screen.webp", w: 10205, h: 3319, title: "The GM screen: the rules side" },
};
export const PICTURES = Object.values(SIDES).map((s) => s.src);

// Which side a login sees, and whether it shows the screen at all (never the hidden Claude login).
export const sideFor = (user) => (user?.isGM ? "gm" : "players");
export const wanted = (user) => !!user && user.name !== "Claude";

// True when the scene's map is the GM screen itself, so the strip would only repeat it.
const bare = (s) => String(s ?? "").replace(/^\/+/, "").split("?")[0];
export function sceneIsScreen(scene) {
  if (!scene) return false;
  try { if (scene.getFlag?.("world", "gmScreen")) return true; } catch { /* no flags */ }
  const srcs = [];
  try {
    const lv = scene.levels;
    if (lv) for (const l of lv.contents ?? lv) srcs.push(l?.background?.src);
    else srcs.push(scene.background?.src);            // before v14 the background is on the scene
  } catch { /* nothing to read */ }
  return srcs.some((s) => s && PICTURES.includes(bare(s)));
}

// ---------- this browser's choice ----------
export function clean(v) { return { folded: !!(v && typeof v === "object" && v.folded) }; }
export const STORE = {
  get() { try { return clean(JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "null")); } catch { return clean(null); } },
  set(v) { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(clean(v))); return true; } catch { return false; } },
};

// ---------- the element ----------
const S = {
  el: null, img: null, side: null, folded: false, screenScene: false, small: null, host: null, g: null, store: STORE,
  Popout: null, doc: null, shift: 0, timer: null,
};

function make(doc, tag, props = {}, kids = []) {
  const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else el.setAttribute(k, v);
  }
  for (const k of kids) el.append(k);
  return el;
}

const CSS = `
#${ID}{flex:none;order:-1;position:relative;width:var(--sidebar-width,300px);pointer-events:none}
#${ID}.floating{position:fixed;top:16px;right:340px;z-index:65}
#${ID} .mgs-picture{margin:0;pointer-events:all;cursor:zoom-in;line-height:0;overflow:hidden;background:#14110e;
  border:1px solid #7a6440;border-radius:6px;box-shadow:0 0 10px #000}
#${ID} .mgs-picture img{display:block;width:100%;height:auto}
#${ID} .mgs-fold{--control-size:24px;position:absolute;top:4px;right:4px;font-size:12px;opacity:0;transition:opacity .2s}
#${ID}:hover .mgs-fold,#${ID} .mgs-fold:focus-visible{opacity:1}
#${ID} .mgs-unfold{display:none;margin-left:auto}
#${ID}.folded{display:flex}
#${ID}.folded .mgs-picture,#${ID}.folded .mgs-fold{display:none}
#${ID}.folded .mgs-unfold{display:flex}
#${ID}.off{display:none}
`;

// Puts the element in the page (again, replacing an old one). Answers where it went.
export function mount(doc = globalThis.document, side = S.side) {
  doc.getElementById(ID)?.remove();
  if (!doc.getElementById(`${ID}-css`)) doc.head?.append(make(doc, "style", { id: `${ID}-css`, text: CSS }));
  const s = SIDES[side] ?? SIDES.players;
  const img = make(doc, "img", { alt: s.title, draggable: "false" });
  img.style.aspectRatio = `${s.w} / ${s.h}`;          // no jump while the picture loads
  const picture = make(doc, "figure", {
    class: "mgs-picture", "data-tooltip": `${s.title}. Click to see it large.`, "data-tooltip-direction": "LEFT",
  }, [img]);
  const fold = make(doc, "button", {
    type: "button", class: "ui-control icon fa-solid fa-minus mgs-fold", "aria-label": "Fold the GM screen",
    "data-tooltip": "Fold the GM screen", "data-tooltip-direction": "LEFT",
  });
  const unfold = make(doc, "button", {
    type: "button", class: "ui-control icon fa-solid fa-image mgs-unfold", "aria-label": "Show the GM screen",
    "data-tooltip": "Show the GM screen", "data-tooltip-direction": "LEFT",
  });
  picture.addEventListener("click", () => enlarge());
  fold.addEventListener("click", () => setFolded(true));
  unfold.addEventListener("click", () => setFolded(false));
  const host = doc.getElementById("ui-right-column-1");
  const el = make(doc, "section", { id: ID, class: host ? "in-column" : "floating", "aria-label": s.title }, [picture, fold, unfold]);
  if (host) host.prepend(el); else doc.body.append(el);
  S.el = el; S.img = img; S.host = host ? "ui-right-column-1" : "body"; S.doc = doc; S.shift = 0;
  apply();
  return S.host;
}

function worldOn(g = S.g) {
  try { return g?.settings?.get?.(MOD, SETTING) !== false; } catch { return true; }
}

// Shows, hides and folds it as the setting, the scene and this browser's choice say.
export function apply() {
  const el = S.el;
  if (!el) return null;
  const off = !worldOn() || S.screenScene;
  el.classList.toggle("off", off);
  el.classList.toggle("folded", S.folded);
  keepClear();
  return { off, folded: S.folded };
}

export function setFolded(folded) {
  S.folded = !!folded;
  S.store.set({ folded: S.folded });
  return apply();
}

export function onScene(scene) {
  S.screenScene = sceneIsScreen(scene);
  return apply();
}

// ---------- keeping clear of other modules' floating panels ----------
// A module's frameless panel can float over the top right where a user has put it. Calendaria's date bar is one,
// with its sky dome drawn above the bar (PC step, 2026-11-21: in Dustin (Player)'s window the bar ran across the
// screen's lower half and the dome over its right side). The screen then steps down below the panel, so neither
// covers the other, and goes back up when the panel moves away. It is checked every second and at once on a fold,
// a resize or the sidebar folding. Left alone: Foundry's windows (they have a title bar), anything over half the
// window's height (an overlay, not a panel), and a panel that leaves no room below it.
const GAP = 8;                                          // px between the panel and the screen
const PANELS = "#calendaria-hud, body > .application";  // Calendaria's HUD by name, any other frameless app by kind

const shown = (n, style) => {
  let cs = null; try { cs = style?.(n); } catch { /* no styles to read */ }
  return !cs || (cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity ?? 1) > 0);
};

// The screen's own box (top, bottom, left, right) against the panels' boxes: how far down it must step. 0 when
// nothing covers it, or when stepping below would push it out of the window.
export function clearance(box, panels, viewHeight = Infinity) {
  const height = box.bottom - box.top;
  let off = 0;
  for (let i = 0; i < 5; i++) {
    const top = box.top + off, bottom = top + height;
    const hit = panels.filter((p) => p.left < box.right && p.right > box.left && p.top < bottom && p.bottom > top);
    if (!hit.length) return box.bottom + off <= viewHeight ? off : 0;
    off = Math.max(...hit.map((p) => p.bottom)) + GAP - box.top;
  }
  return 0;
}

// The box a floating panel covers: its own and its children's and grandchildren's (Calendaria's dome sits outside
// its bar's box). Null for a Foundry window, this screen, an overlay or anything not shown.
export function panelBox(el, view = {}, style = (n) => globalThis.getComputedStyle?.(n)) {
  if (!el || el.id === ID || !shown(el, style)) return null;
  const kids = [...(el.children ?? [])];
  if (kids.some((c) => c.classList?.contains("window-header"))) return null;
  let b = null;
  for (const n of [el, ...kids, ...kids.flatMap((c) => [...(c.children ?? [])])]) {
    const r = n.getBoundingClientRect?.();
    if (!r || !(r.width >= 1) || !(r.height >= 1) || (n !== el && !shown(n, style))) continue;
    const right = r.right ?? r.left + r.width, bottom = r.bottom ?? r.top + r.height;
    b = b ? { left: Math.min(b.left, r.left), top: Math.min(b.top, r.top), right: Math.max(b.right, right), bottom: Math.max(b.bottom, bottom) }
      : { left: r.left, top: r.top, right, bottom };
  }
  if (!b || (view.height && b.bottom - b.top > view.height / 2)) return null;
  return b;
}

export function panelsNow(doc = S.doc ?? globalThis.document, view = viewNow(), style) {
  const els = [...new Set(doc?.querySelectorAll?.(PANELS) ?? [])];
  return els.map((e) => panelBox(e, view, style)).filter(Boolean);
}
const viewNow = () => ({ width: globalThis.innerWidth ?? 0, height: globalThis.innerHeight ?? 0 });

// Steps the screen down below any floating panel over it (or back up). Answers the step in px.
export function keepClear({ doc = S.doc ?? globalThis.document, view = viewNow(), style } = {}) {
  const el = S.el;
  if (!el?.isConnected) return 0;
  let off = 0;
  const r = el.classList.contains("off") ? null : el.getBoundingClientRect?.();
  if (r && r.height > 0 && r.width > 0) {
    const scale = el.offsetWidth > 0 ? r.width / el.offsetWidth : 1;      // Foundry's interface scale
    const top = r.top - S.shift * scale;                                   // where Foundry's layout puts it
    const box = { top, bottom: top + r.height, left: r.left, right: r.left + r.width };
    off = Math.max(0, Math.round(clearance(box, panelsNow(doc, view, style), view.height || Infinity) / scale));
  }
  if (off !== S.shift) { S.shift = off; el.style.marginTop = off ? `${off}px` : ""; }
  return off;
}

// Foundry's own image popout, large, without its "show to players" control (a Gamemaster's would share the rules
// side with every player). Foundry v14 adds option arrays together, so the control is taken off after construction.
export function enlarge(side = S.side, Popout = S.Popout ?? globalThis.foundry?.applications?.apps?.ImagePopout) {
  const s = SIDES[side];
  if (!s || typeof Popout !== "function") return null;
  try {
    const app = new Popout({ src: s.src, window: { title: s.title } });
    const w = app.options?.window;
    if (Array.isArray(w?.controls)) w.controls = w.controls.filter((c) => c?.action !== "shareImage");
    app.render(true);
    return app;
  } catch (e) { console.warn("Malus DM | GM screen: the large view failed", e); return null; }
}

// A small copy of the picture for the column (the rules side is 10205 px across; shown at 300 px it would keep a
// 135 MB decoded picture in the window all night). On any failure the picture itself is used.
export async function smallCopy(src, width = SMALL) {
  const url = globalThis.foundry?.utils?.getRoute?.(src) ?? src;
  try {
    const res = await fetch(url, { cache: "force-cache" });
    if (!res.ok) return { url, small: false, why: `HTTP ${res.status}` };
    const bm = await createImageBitmap(await res.blob(), { resizeWidth: width, resizeQuality: "high" });
    const c = document.createElement("canvas");
    c.width = bm.width; c.height = bm.height;
    c.getContext("2d").drawImage(bm, 0, 0);
    bm.close?.();
    const blob = await new Promise((r) => c.toBlob(r, "image/webp", 0.9));
    if (!blob) return { url, small: false, why: "no small copy made" };
    return { url: URL.createObjectURL(blob), small: true, width: c.width, height: c.height };
  } catch (e) { return { url, small: false, why: String(e?.message ?? e) }; }
}

// For the Foundry test: what this window shows, where, and how big.
export function state() {
  const el = S.el, r = el?.getBoundingClientRect?.();
  const sb = globalThis.document?.getElementById?.("sidebar")?.getBoundingClientRect?.();
  return {
    user: S.g?.user?.name ?? null, isGM: !!S.g?.user?.isGM, side: S.side, src: SIDES[S.side]?.src ?? null,
    mounted: !!el?.isConnected, host: S.host, worldOn: worldOn(), screenScene: S.screenScene, folded: S.folded,
    shown: !!el && !el.classList.contains("off") && !S.folded,
    box: r ? { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) } : null,
    sidebarLeft: sb ? Math.round(sb.left) : null, view: { width: globalThis.innerWidth ?? null, height: globalThis.innerHeight ?? null },
    picture: S.small, loaded: !!S.img?.complete && (S.img?.naturalWidth ?? 0) > 0, natural: S.img ? { width: S.img.naturalWidth, height: S.img.naturalHeight } : null,
    scene: globalThis.canvas?.scene?.name ?? null, saved: S.store.get(),
    shift: S.shift, panels: panelsNow().map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.round(v)]))),
  };
}

// Options are for the mock tests; the defaults are the real ones.
export async function initGmScreen({
  g = globalThis.game, doc = globalThis.document, hooks = globalThis.Hooks, store = STORE, Popout = null,
  shrink = smallCopy, scene = () => globalThis.canvas?.scene ?? null,
  every = (fn, ms) => setInterval(fn, ms), win = globalThis,
} = {}) {
  S.g = g; S.store = store; S.Popout = Popout; S.doc = doc;
  g.settings.register(MOD, SETTING, {
    name: "GM screen beside the map",
    hint: "Show the official GM screen at the top right, beside the sidebar, in every window: players see its painted side, a Gamemaster its rules side. Click it to see it large; each browser can fold it with its small button.",
    scope: "world", config: true, type: Boolean, default: true, onChange: () => apply(),
  });
  if (!wanted(g.user)) return { ok: false, why: "not shown on this login" };
  if (g.modules?.get?.("wfrp4e-core")?.active === false) return { ok: false, why: "the WFRP4e Core module is off, so there is no screen to show" };
  S.side = sideFor(g.user);
  S.folded = store.get().folded;
  S.screenScene = sceneIsScreen(scene());
  const host = mount(doc, S.side);
  hooks?.on?.("canvasReady", (c) => onScene(c?.scene ?? scene()));
  hooks?.on?.("collapseSidebar", () => keepClear());
  win?.addEventListener?.("resize", () => keepClear());
  if (S.timer !== null) clearInterval(S.timer);
  S.timer = every(() => keepClear(), 1000) ?? null;          // a panel can come, move or go at any time
  globalThis.MalusGmScreen = {
    state, fold: () => setFolded(true), unfold: () => setFolded(false), enlarge: () => !!enlarge(), onScene, keepClear: () => keepClear(),
  };
  const s = SIDES[S.side];
  S.small = await shrink(s.src);
  if (S.img) S.img.src = S.small.url;
  if (!S.small.small) console.warn(`Malus DM | GM screen: showing the full picture (${S.small.why})`);
  return { ok: true, side: S.side, host, folded: S.folded, small: S.small.small };
}
