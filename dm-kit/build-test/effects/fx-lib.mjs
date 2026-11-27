// Effects you can see (issue #50): what the effects' tests (test-effects.mjs, draw-probe.mjs) share.
//   cdp(page, method, params)   one Chrome DevTools call on the hidden login's page (Page.bringToFront, a screenshot)
//   installMeasure              for inPage(): window.__fxm, which counts the pixels each Sequencer effect puts on this
//                               screen's map, so a test can say "the swing was drawn" without a person looking
//   SHOT_CSS, screenFor(on)     for inPage(): nothing over the map for a screenshot, and back after
//   watchConsole(page), OURS    the hidden login's console errors and warnings while a test runs; OURS picks the
//                               effects' own
// How the count works (PC step 3, 2026-11-23: Sequencer said a swing was shown and playing, and the pictures had none):
// the map is drawn twice in the same instant, once as it is and once with that one effect hidden, and the pixels that
// differ are what the effect put on the screen. Whatever is drawn over it (a token, the dark of what cannot be seen)
// takes its pixels away, as it does for the players. With deep, the same count with every token hidden and with the
// vision mask off says which of the two hid it.

// CDP on one page (Node 22: global WebSocket)
export function cdp(page, method, params = {}, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error(`CDP ${method} timeout`)); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id !== 1) return; clearTimeout(t); ws.close(); m.error ? reject(new Error(m.error.message)) : resolve(m.result); };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}

// The hidden login's console while a test runs (it draws every effect too, as another screen): its errors, warnings and
// uncaught exceptions; stop() answers them. The engine's own window keeps its errors on each play (p.error).
export function watchConsole(page) {
  const errors = [];
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const send = (method) => ws.send(JSON.stringify({ id: ++id, method }));
  ws.onopen = () => { send("Runtime.enable"); send("Log.enable"); };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params?.exceptionDetails?.exception?.description ?? m.params?.exceptionDetails?.text ?? "exception").split("\n")[0]);
    if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params?.type)) errors.push(`${m.params.type}: ${(m.params.args ?? []).map((a) => a.value ?? a.description ?? "").join(" ").split("\n")[0]}`);
    if (m.method === "Log.entryAdded" && m.params?.entry?.level === "error") errors.push(String(m.params.entry.text ?? "").split("\n")[0]);
  };
  ws.onerror = () => errors.push("(the console watch lost its connection)");
  return { stop: () => { try { ws.close(); } catch {} return errors; } };
}
export const OURS = /sequencer|jb2a|malus effects|effects\.js|autoanimations/i;

// ---------- in the page: pass to inPage(installMeasure) once, then use window.__fxm ----------
export function installMeasure() {
  const m = (window.__fxm = window.__fxm ?? {});
  const R = () => canvas.app.renderer;
  const rect = (o) => { try { const b = o.getBounds(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; } catch { return null; } };
  m.rect = rect;
  // a token's art on the screen (its mesh; the Token object's own bounds are its bars and name)
  m.tokenBox = (id) => { const t = canvas.tokens.get(id); return t ? rect(t.mesh ?? t) : null; };
  m.screen = () => ({ w: R().screen.width, h: R().screen.height, resolution: R().resolution, zoom: Math.round(100 * canvas.stage.scale.x) / 100 });
  // a screen box (CSS pixels), cut to the screen
  const clip = (b) => {
    if (!b) return null;
    const W = R().screen.width, H = R().screen.height;
    const x0 = Math.max(0, Math.floor(b.x)), y0 = Math.max(0, Math.floor(b.y));
    const x1 = Math.min(W, Math.ceil(b.x + (b.w ?? b.width))), y1 = Math.min(H, Math.ceil(b.y + (b.h ?? b.height)));
    return x1 - x0 >= 2 && y1 - y0 >= 2 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  };
  m.clip = clip;
  // the map as drawn this instant, in a screen box, at the renderer's own resolution
  const read = (c) => {
    const r = R(), gl = r.gl, k = r.resolution;
    if ("renderDirty" in canvas.primary) canvas.primary.renderDirty = true;
    r.render(canvas.app.stage);
    r.renderTexture?.bind?.(null);
    const X = Math.floor(c.x * k), Y = Math.floor(c.y * k), w = Math.max(1, Math.floor(c.w * k)), h = Math.max(1, Math.floor(c.h * k));
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(X, gl.drawingBufferHeight - Y - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return { px, w, h, k };
  };
  m.read = read;
  // how many pixels differ between two reads of the same box, and the box they fill (CSS pixels)
  const diff = (a, b, c) => {
    let n = 0, x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (let i = 0, p = 0; i < a.px.length; i += 4, p++) {
      if (Math.max(Math.abs(a.px[i] - b.px[i]), Math.abs(a.px[i + 1] - b.px[i + 1]), Math.abs(a.px[i + 2] - b.px[i + 2])) <= 24) continue;
      n++;
      const x = p % a.w, y = a.h - 1 - Math.floor(p / a.w);   // readPixels rows run from the bottom up
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const k = a.k;
    return { px: Math.round(n / (k * k)), box: n ? { x: Math.round(c.x + x0 / k), y: Math.round(c.y + y0 / k), w: Math.round((x1 - x0 + 1) / k), h: Math.round((y1 - y0 + 1) / k) } : null };
  };
  m.diff = diff;
  const without = (hide, fn) => { const was = hide.map((o) => o.visible); hide.forEach((o) => (o.visible = false)); try { return fn(); } finally { hide.forEach((o, i) => (o.visible = was[i])); } };
  // what one effect (any display object) puts on the screen this instant: the map with it against the map without it
  const contrib = (e, c) => { const A = read(c); const B = without([e], () => read(c)); return diff(A, B, c); };
  m.contrib = (e) => { const c = clip(rect(e)); return c ? contrib(e, c) : { px: 0, box: null, offscreen: true }; };
  m.measure = (e, { deep = false } = {}) => {
    const c = clip(rect(e));
    if (!c) return { on: { px: 0, box: null }, offscreen: true };
    const out = { on: contrib(e, c) };
    if (deep) {
      const meshes = canvas.tokens.placeables.map((t) => t.mesh).filter((x) => x?.visible);
      out.tokensOff = without(meshes, () => contrib(e, c)).px;
      const V = canvas.visibility;
      out.visionOff = V?.visible ? without([V], () => contrib(e, c)).px : out.on.px;
    }
    R().render(canvas.app.stage);   // the screen as it was
    return out;
  };
  // the effect's video and sprite, for when it draws nothing
  m.media = (e) => {
    const v = e.sprite?.managedSprite, tex = v?.texture, bt = tex?.baseTexture, src = bt?.resource?.source;
    return { path: String(e._currentFilePath ?? ""), mesh: v?.constructor?.name ?? null, texture: tex ? [Math.round(tex.width), Math.round(tex.height)] : null, valid: bt?.valid ?? null, destroyed: !!bt?.destroyed,
      video: typeof HTMLVideoElement !== "undefined" && src instanceof HTMLVideoElement ? { ready: src.readyState, paused: src.paused, t: Math.round(src.currentTime * 100) / 100, size: [src.videoWidth, src.videoHeight] } : null,
      anchor: v?.anchor ? [Math.round(100 * v.anchor.x) / 100, Math.round(100 * v.anchor.y) / 100] : null,
      scale: e.scale ? [Math.round(100 * e.scale.x) / 100, Math.round(100 * e.scale.y) / 100] : null,
      alpha: Math.round(100 * Number(e.worldAlpha ?? 0)) / 100, renderable: e.renderable, visible: e.visible, vision: canvas.visibility?.visible ?? null,
      mask: !!e.mask, filters: (e.filters ?? []).map((f) => f?.constructor?.name ?? "?") };
  };
  // where the effect is drawn among the tokens (the primary group draws its children in this order)
  m.order = (e, ids = []) => {
    const P = canvas.primary;
    try { P.sortChildren?.(); } catch {}
    const kids = P.children ?? [];
    const at = (o) => (o ? { index: kids.indexOf(o), elevation: o.elevation ?? null, sortLayer: o.sortLayer ?? null, sort: o.sort ?? null, zIndex: o.zIndex ?? null } : null);
    return { parent: e.parent === P ? "primary" : (e.parent?.constructor?.name ?? null), of: kids.length, effect: at(e),
      tokens: Object.fromEntries(ids.map((id) => [id, at(canvas.tokens.get(id)?.mesh)])) };
  };
  // the effects this screen makes from now on (Sequencer's own hook), and a count of what each put on the map
  m.made = [];
  m.watch = () => {
    m.made = [];
    if (!window.__fxmHooked) { window.__fxmHooked = true; Hooks.on("createSequencerEffect", (e) => { try { window.__fxm.made.push({ at: performance.now(), e }); } catch {} }); }
    return true;
  };
  m.seen = () => m.made.map((x) => String(x.e?.data?.file ?? "?"));
  // every `every` ms for `ms` ms, each effect made since watch() that is on the map: per file the most pixels it put on
  // the screen at one instant, where, and when (ms after the first effect was made)
  m.sample = async ({ ms = 2200, every = 120, deep = false, ids = [], wait = 0 } = {}) => {
    const t0 = performance.now(), per = {};
    while (performance.now() - t0 < wait && !m.made.length) await new Promise((res) => setTimeout(res, 50));
    const start = m.made[0]?.at ?? performance.now();
    while (performance.now() - start < ms) {
      for (const { e } of m.made) {
        if (!e || e.destroyed || !e.parent) continue;
        const file = String(e.data?.file ?? "?");
        const f = (per[file] ??= { file, samples: 0, best: 0, box: null, at: null, tokensOff: 0, visionOff: 0, media: null, order: null });
        let r;
        try { r = m.measure(e, { deep }); } catch (err) { f.error = String(err?.message ?? err); continue; }
        f.samples++;
        if (!f.media) { try { f.media = m.media(e); f.order = m.order(e, ids); } catch {} }
        if (r.on.px > f.best) { f.best = r.on.px; f.box = r.on.box; f.at = Math.round(performance.now() - start); f.bounds = rect(e); }
        if (deep) { f.tokensOff = Math.max(f.tokensOff, r.tokensOff ?? 0); f.visionOff = Math.max(f.visionOff, r.visionOff ?? 0); }
      }
      await new Promise((res) => setTimeout(res, every));
    }
    // when each effect was made here (ms after the first): one made after the window is not counted above
    const made = m.made.map((x) => ({ file: String(x.e?.data?.file ?? "?"), at: Math.round(x.at - start) }));
    return { screen: m.screen(), visibility: document.visibilityState, seen: m.seen(), made, tokens: Object.fromEntries(ids.map((id) => [id, m.tokenBox(id)])), files: Object.values(per) };
  };
  return true;
}

// ---------- in the page: nothing over the map for a screenshot (every page part but the map's canvas), and back ----------
export const SHOT_CSS = "body > *:not(#board) { visibility: hidden !important; }";
export const SHOT_CSS_LIST = "#interface, #sidebar, #hotbar, #players, #navigation, #controls, #notifications, #tooltip, #malus-vn, #malus-dm, #malus-dm-toggle, .application, .window-app, #dice-box, .dice-so-nice { visibility: hidden !important; }";
export function screenFor({ on, css, list }) {
  document.getElementById("malus-fx-shot")?.remove();
  if (on) {
    const st = document.createElement("style");
    st.id = "malus-fx-shot";
    st.textContent = document.querySelector("body > #board") ? css : list;   // the map's canvas sits right in the body
    document.head.append(st);
  }
  return { visibility: document.visibilityState, focus: document.hasFocus() };
}
