// Malus Narrator: Advantage tokens on the map (issue #86; brief project-files/briefs/advantage-tokens.md). Core p. 164:
// Advantage "is recorded with tokens". Every window, three parts:
//   - the chips (decisions 1, 2, 4): each token whose actor holds Advantage wears one chip a point in a row over its top
//     edge (six or more: one chip with the number). They are drawn by this window from the number it already has, in a
//     container on the token's own display object: no document, flag, effect or tile is made or changed, and a token a
//     window does not show has no chips there. A chip that arrives grows in, one that leaves fades.
//   - a rule's mark (decision 3): every change the rules make goes through the system's setAdvantage (modifyAdvantage
//     calls it; fight.js, npc.js, panel.js, food.js, the "> Do: advantage" line and the system's own scripts all do).
//     The system's call passes no update options (read from its source, 2026-12-13), so it is wrapped once here: while
//     a call is on its way for an actor, that actor's update is given the option malusAdvantage.
//   - the stop (decision 3): in a window whose user is not a Gamemaster, an update that changes Advantage without the
//     mark (the sheet's box, the token HUD's bar box, the roll dialog's box) has the change taken out before it is
//     sent, and that player sees one notice. A Gamemaster's own hand edit stands. If the wrap could not be made,
//     nothing is stopped: code's own changes from a player's window must never be.
// World setting "advantageChips" (default on): off hides the chips and the banner's counts (combat.js); the mark and
// the stop stay. Pure parts: advantage-engine.js (tools/test/advantage.test.mjs); the drawing is proved in the PC step
// (dm-kit/build-test/advantage/). Campaign-neutral: no scene, actor or player name here.
import * as E from "./advantage-engine.js";
import { setInterval, clearInterval, setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)

const MOD = "malus-narrator";
const SETTING = "advantageChips";
const KEY = "malusAdvantage";                 // the container's place on a token object
const ICON = "systems/wfrp4e/icons/conditions/momentum.png";   // the system's own picture for momentum in a fight
const NOTICE_GAP_MS = 4000;                   // edits typed close together get one notice
const G = () => globalThis.game;
const advOf = (actor) => { const v = Math.floor(Number(actor?.system?.status?.advantage?.value)); return Number.isFinite(v) && v > 0 ? v : 0; };

export function chipsOn() { try { return G().settings.get(MOD, SETTING) !== false; } catch { return true; } }
export function registerAdvantageSettings() {
  G().settings.register(MOD, SETTING, {
    name: "Advantage chips on the map",
    hint: "Each fighter's Advantage shows as chips over its token and as a count on the turn-order banner, for everyone who can see that token.",
    scope: "world", config: true, type: Boolean, default: true,
    // the banner too (combat.js listens): the setting's onChange runs in every window, where "updateSetting" did not
    // reach a player's (the PC step, 2026-12-14)
    onChange: () => { redrawAll(); try { globalThis.Hooks?.callAll?.("malusAdvantageChips"); } catch {} },
  });
}

// ---------------------------------------------------------------- a rule's mark
const inFlight = new Map();                   // actor uuid -> setAdvantage calls on their way
let wrapped = false;
const WRAP = Symbol.for("malus.advantage.wrap");
export function wrapSetAdvantage() {
  let proto = globalThis.CONFIG?.Actor?.documentClass?.prototype ?? null;
  while (proto && !Object.prototype.hasOwnProperty.call(proto, "setAdvantage")) proto = Object.getPrototypeOf(proto);
  const orig = proto?.setAdvantage;
  if (typeof orig !== "function") { console.warn("Malus advantage | no setAdvantage to wrap: a player's hand edit is not stopped"); return (wrapped = false); }
  if (orig[WRAP]) return (wrapped = true);
  const marked = function (...args) {
    const key = this?.uuid ?? this?.id;
    inFlight.set(key, (inFlight.get(key) ?? 0) + 1);
    const done = () => { const n = (inFlight.get(key) ?? 1) - 1; if (n > 0) inFlight.set(key, n); else inFlight.delete(key); };
    let p;
    try { p = orig.apply(this, args); } catch (e) { done(); throw e; }
    if (typeof p?.then !== "function") {                    // a system that does not hand its update back: hold the mark a moment
      setTimeout(done, 2000);
      return p;
    }
    return Promise.resolve(p).finally(done);
  };
  marked[WRAP] = true;
  proto.setAdvantage = marked;
  return (wrapped = true);
}

// ---------------------------------------------------------------- the stop
let lastNotice = 0;
const seen = { marked: 0, stopped: 0, passed: 0 };          // for the PC step's probe
function onPreUpdate(actor, change, options) {
  if (!E.touchesAdvantage(change)) return undefined;
  const key = actor?.uuid ?? actor?.id;
  if (options && inFlight.get(key) > 0) { options[E.MARK] = true; seen.marked++; }
  if (!wrapped) return undefined;
  const r = E.handEdit(change, options, G()?.user);
  if (!r.stopped) { seen.passed++; return undefined; }
  seen.stopped++;
  const now = Date.now();
  if (now - lastNotice > NOTICE_GAP_MS) { lastNotice = now; try { globalThis.ui?.notifications?.info?.(E.NOTICE); } catch {} }
  return r.empty ? false : undefined;
}
let guarded = false;
export function guard() {
  if (guarded) return;
  guarded = true;
  const H = globalThis.Hooks;
  H.on("preUpdateActor", (actor, change, options) => onPreUpdate(actor, change, options));
  // an unlinked token's own actor writes through its delta: the same shape, the same rule
  H.on("preUpdateActorDelta", (delta, change, options) => onPreUpdate(delta?.syntheticActor ?? delta?.parent?.actor ?? delta, change, options));
}

// ---------------------------------------------------------------- the chips
let texture = null, texturing = null;
function loadImage(src) {
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`no ${src}`)); i.src = src; });
}
// one picture for every chip: a blue disc (the system's Advantage blue, darker at the edge), a pale gold rim, and the
// system's momentum icon in white
async function chipTexture() {
  if (texture) return texture;
  texturing = texturing ?? (async () => {
    const S = 128, r = S / 2, c = document.createElement("canvas");
    c.width = c.height = S;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(r, r * 0.8, r * 0.1, r, r, r);
    g.addColorStop(0, "#8080ff"); g.addColorStop(0.65, "#6666ff"); g.addColorStop(1, "#30308c");
    x.beginPath(); x.arc(r, r, r - 3, 0, Math.PI * 2); x.fillStyle = "#14143a"; x.fill();       // a dark edge, so it reads on a pale map
    x.beginPath(); x.arc(r, r, r - 8, 0, Math.PI * 2); x.fillStyle = g; x.fill();
    x.lineWidth = 6; x.strokeStyle = "#e8d28a"; x.stroke();
    try {
      const route = globalThis.foundry?.utils?.getRoute?.(ICON) ?? ICON;
      const img = await loadImage(route), o = document.createElement("canvas"), m = S * 0.6;
      o.width = o.height = S;
      const ox = o.getContext("2d");
      ox.drawImage(img, (S - m) / 2, (S - m) / 2, m, m);
      ox.globalCompositeOperation = "source-in"; ox.fillStyle = "#ffffff"; ox.fillRect(0, 0, S, S);
      x.drawImage(o, 0, 0);
    } catch (e) { console.warn("Malus advantage | the momentum icon did not load: plain chips", e); }
    return (texture = PIXI.Texture.from(c));
  })();
  try { return await texturing; } finally { texturing = null; }
}

const last = new Map();                       // token id -> {n, w} last drawn here
const animating = new Set();
let ticker = null;
// each chip at the size and fade its age gives; true while anything still moves
function step(box) {
  if (!box || box.destroyed) return false;
  const now = Date.now();
  let moving = false;
  for (const ch of [...box.children]) {
    const m = ch.malus;
    if (!m) continue;
    if (m.born) {
      const k = E.growAt(now - m.born);
      ch.scale.set(m.scale * k);
      if (k >= 1) m.born = 0; else moving = true;
    }
    if (m.left) {
      const a = E.fadeAt(now - m.left);
      ch.alpha = a;
      if (a <= 0) { box.removeChild(ch); ch.destroy(); } else moving = true;
    }
  }
  return moving;
}
function animate(box) {
  animating.add(box);
  if (ticker) return;
  ticker = setInterval(() => {
    for (const b of [...animating]) if (!step(b)) animating.delete(b);
    if (!animating.size) { clearInterval(ticker); ticker = null; }
  }, 30);
}
function chip(at, size, { born = 0, left = 0 } = {}) {
  const s = new PIXI.Sprite(texture);
  s.anchor.set(0.5);
  s.position.set(at.x, at.y);
  const scale = size / (texture.width || 128);
  s.scale.set(scale);
  s.malus = { scale, born, left };
  return s;
}

// The chips of one token, drawn to match its actor's Advantage now. Called whenever the token is drawn or refreshed and
// when the number changes; it does nothing when what is drawn is already right.
export function draw(token) {
  try {
    if (!token || token.destroyed || !globalThis.PIXI) return;
    const n = chipsOn() ? advOf(token.actor) : 0;
    let box = token[KEY];
    if (box && (box.destroyed || box.parent !== token)) box = token[KEY] = null;   // a redraw cleared the token's children
    if (!n && !box) { if (!last.has(token.id)) last.set(token.id, { n: 0, w: 0 }); return; }
    if (!texture) { chipTexture().then(() => draw(token)).catch(() => {}); return; }
    const grid = Number(token.scene?.grid?.size ?? globalThis.canvas?.grid?.size) || 100;
    const w = Number(token.w ?? (token.document?.width ?? 1) * grid) || grid;
    const sig = `${n}|${w}|${grid}`;
    if (box && box.sig === sig) { step(box); return; }
    // what this window last drew on this token (kept past a redraw, which clears the token's children): the first
    // picture of a token comes plain, a change is shown moving
    const mem = last.get(token.id), was = mem?.n ?? 0, wasW = mem?.w ?? w, now = Date.now();
    const fresh = mem !== undefined && was !== n;
    last.set(token.id, { n, w });
    if (!box) {
      box = token[KEY] = new PIXI.Container();
      box.eventMode = "none"; box.interactiveChildren = false;
      token.addChild(box);
    }
    for (const ch of box.removeChildren()) ch.destroy();
    box.sig = sig; box.n = n;
    const L = E.chipLayout(n, w, grid), old = E.chipLayout(was, wasW, grid);
    // the final picture first: a window whose timers stand still is right when it is next looked at
    L.chips.forEach((at, i) => {
      const isNew = fresh && (L.label ? !old.chips.length : (old.label ? i > 0 : i >= old.chips.length));
      box.addChild(chip(at, L.size, { born: isNew ? now : 0 }));
    });
    if (L.label) {
      const Text = globalThis.foundry?.canvas?.containers?.PreciseText ?? globalThis.PreciseText ?? PIXI.Text;
      const t = new Text(L.label, { fontFamily: "Signika, sans-serif", fontSize: Math.round(L.size * 0.95), fontWeight: "bold",
        fill: 0xffffff, stroke: 0x14143a, strokeThickness: Math.max(2, Math.round(L.size * 0.14)) });
      t.anchor.set(0, 0.5);
      t.position.set(L.labelAt.x, L.labelAt.y);
      box.addChild(t);
    }
    // the chips that left, laid over it and fading
    if (fresh && !old.label && !L.label && old.chips.length > L.chips.length) {
      for (let i = L.chips.length; i < old.chips.length; i++) box.addChild(chip(old.chips[i], old.size, { left: now }));
    } else if (fresh && !n) {
      for (const at of old.chips) box.addChild(chip(at, old.size, { left: now }));
    }
    if (step(box)) animate(box);
  } catch (e) { console.warn("Malus advantage | chips", e); }
}
export function redrawAll() {
  try { for (const t of globalThis.canvas?.tokens?.placeables ?? []) draw(t); } catch (e) { console.warn("Malus advantage | redraw", e); }
}
const tokensOf = (actor) => { try { return actor?.getActiveTokens?.() ?? []; } catch { return []; } };

// what this window draws on a token, for the PC step: {n, chips, label, visible} | null
export function stateOf(token) {
  const box = token?.[KEY];
  if (!box || box.destroyed || box.parent !== token) return { n: 0, chips: 0, label: null, visible: !!token?.visible };
  const chips = box.children.filter((c) => c.malus && !c.malus.left);
  const label = box.children.find((c) => !c.malus)?.text ?? null;
  return { n: box.n ?? 0, chips: chips.length, label, visible: !!token.visible && box.visible !== false,
    size: chips[0] ? Math.round(chips[0].malus.scale * (texture?.width || 128) * 100) / 100 : 0 };
}

// ---------------------------------------------------------------- hooks (every window)
const H = globalThis.Hooks;
if (H?.once) {
  H.once("init", () => { try { registerAdvantageSettings(); } catch (e) { console.warn("Malus advantage | setting", e); } });
  H.once("setup", () => { try { wrapSetAdvantage(); guard(); } catch (e) { console.warn("Malus advantage | guard", e); } });
  const fired = {};
  const count = (h) => { fired[h] = (fired[h] ?? 0) + 1; };
  H.on("drawToken", (token) => { draw(token); });
  H.on("refreshToken", (token) => { draw(token); });
  H.on("canvasTearDown", () => { last.clear(); animating.clear(); });
  H.on("deleteToken", (td) => { last.delete(td?.id); });
  H.on("canvasReady", () => { chipTexture().then(redrawAll).catch(() => {}); });
  H.on("updateActor", (actor, changed) => { if (E.touchesAdvantage(changed)) { count("updateActor"); for (const t of tokensOf(actor)) draw(t); } });
  H.on("updateActorDelta", (delta, changed) => { if (E.touchesAdvantage(changed)) { count("updateActorDelta"); draw(delta?.parent?.object); } });
  H.on("updateToken", (td, changed) => { if (changed?.delta && E.touchesAdvantage(changed.delta)) { count("updateToken"); draw(td?.object); } });
  H.once("ready", () => {
    chipTexture().then(redrawAll).catch(() => {});
    globalThis.MalusAdvantage = { chipsOn, draw, redrawAll, stateOf, wrapped: () => wrapped, seen: () => ({ ...seen }), fired: () => ({ ...fired }),
      inFlight: () => inFlight.size, notice: E.NOTICE, mark: E.MARK };
    console.log("Malus advantage | ready");
  });
}
