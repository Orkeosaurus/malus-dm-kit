// Malus Narrator: a click on the map (issue #178 Build 1; brief project-files/briefs/area-of-effect.md, "A player's cast").
// A player picks a spot: a shape at its true size follows their mouse, with what the asker says about it beside it, red
// where the spot is not allowed (out of range, nobody there). Left click takes the spot, right click or Escape goes back.
// Nothing is written to the scene: only this window sees it, and what it finds goes back to the asker. The map can still be
// dragged (right button held) and zoomed; where the shape turns (a wall), the wheel turns it.
// Knows nothing of spells: area.js asks it for a spell's area, and what else needs a spot (the raised dead, #176) can too.
//   MalusMapPoint.pick({ look(point, turn) -> { shape, ok, words, at? }, colour, turns }) -> { x, y, turn, ...what look gave } | null
// shape: area-engine.js's circle or line; at: the spot meant when it is not the mouse's own (somebody's middle).
// Tests on a stand-in window: tools/test/map-point.test.mjs. In Foundry: dm-kit/build-test/magic/test-areas.mjs.
const RED = 0xd02020, GOLD = 0xe8b830;
const DRAG = 6;          // px a right click may wander before it was a drag of the map
const STEP = 15;         // degrees a notch of the wheel

export const P = { now: null };

// the shape's outline on the map, in px: a circle's middle and radius, or a line's four corners
export function outline(shape, pxPerYard) {
  if (!shape) return null;
  if (shape.kind === "circle") return { x: shape.at.x, y: shape.at.y, r: shape.r * pxPerYard };
  const dx = shape.to.x - shape.from.x, dy = shape.to.y - shape.from.y, len = Math.hypot(dx, dy) || 1, h = shape.half * pxPerYard;
  const nx = (-dy / len) * h, ny = (dx / len) * h;
  return { points: [shape.from.x + nx, shape.from.y + ny, shape.to.x + nx, shape.to.y + ny, shape.to.x - nx, shape.to.y - ny, shape.from.x - nx, shape.from.y - ny] };
}

const viewOf = (canvas) => canvas?.app?.view ?? canvas?.app?.canvas ?? null;
const pxPerYard = (scene) => (Number(scene?.grid?.size) || 100) / (Number(scene?.grid?.distance) || 2);
function onScreen(canvas, ev) {
  const p = canvas.canvasCoordinatesFromClient?.({ x: ev.clientX, y: ev.clientY });
  if (p) return { x: p.x, y: p.y };
  const box = viewOf(canvas).getBoundingClientRect(), s = canvas.stage;   // the same sum by hand
  return { x: (ev.clientX - box.left - s.position.x) / s.scale.x + s.pivot.x, y: (ev.clientY - box.top - s.position.y) / s.scale.y + s.pivot.y };
}

function painter(canvas) {
  const PIXI = globalThis.PIXI, box = new PIXI.Container(), g = new PIXI.Graphics();
  const Text = globalThis.foundry?.canvas?.containers?.PreciseText ?? globalThis.PreciseText ?? PIXI.Text;
  const text = new Text("", { fontFamily: "Signika, sans-serif", fontSize: 24, fill: "#ffffff", stroke: "#000000", strokeThickness: 4 });
  box.eventMode = "none";
  box.addChild(g, text);
  canvas.stage.addChild(box);
  return {
    draw({ shape, ok, words, mouse, colour }) {
      const c = ok ? colour : RED, o = outline(shape, pxPerYard(canvas.scene));
      g.clear();
      if (o) {
        g.lineStyle(4, c, 0.95); g.beginFill(c, 0.18);
        if (o.points) g.drawPolygon(o.points); else g.drawCircle(o.x, o.y, o.r);
        g.endFill();
        if (!o.points) { g.lineStyle(2, c, 0.95); g.drawCircle(o.x, o.y, 5); }
      }
      const k = 1 / (canvas.stage.scale?.x || 1);   // the words keep their size however far the map is zoomed out
      text.text = String(words ?? "");
      text.scale?.set?.(k);
      text.position.set(mouse.x + 22 * k, mouse.y + 14 * k);
    },
    away() { try { canvas.stage.removeChild(box); box.destroy({ children: true }); } catch { /* the map was drawn anew */ } },
  };
}

// Asks this window's user for a spot. A second call takes the first one's place (it answers null).
export function pick({ look, colour = GOLD, turns = false, canvas = globalThis.canvas, paint = painter } = {}) {
  P.now?.(null);
  const view = viewOf(canvas), doc = globalThis.document;
  if (!canvas?.ready || !view || typeof look !== "function") return Promise.resolve(null);
  return new Promise((resolve) => {
    let turn = 0, mouse = null, seen = null, down = null, brush = null;
    const show = () => {
      if (!mouse) return;
      try { seen = look(mouse, turn); } catch (e) { console.warn("Malus map | a spot's look", e); seen = null; }
      try { (brush ??= paint(canvas)).draw({ ...(seen ?? { ok: false }), mouse, colour }); } catch (e) { console.warn("Malus map | a spot's picture", e); }
    };
    const mine = (ev) => ev.target === view;
    const stop = (ev) => { ev.preventDefault?.(); ev.stopImmediatePropagation?.(); };
    const on = {
      pointermove: (ev) => { if (!mine(ev)) return; mouse = onScreen(canvas, ev); show(); },
      pointerdown: (ev) => {
        if (!mine(ev)) return;
        if (ev.button === 2) { down = { x: ev.clientX, y: ev.clientY }; return; }   // the map may be dragged: it is a "back" only if it stays put
        if (ev.button !== 0) return;
        stop(ev);
        mouse = onScreen(canvas, ev); show();
        if (seen?.ok) end({ x: Math.round((seen.at ?? mouse).x), y: Math.round((seen.at ?? mouse).y), turn, ...(seen.tokenId ? { tokenId: seen.tokenId } : {}) });
      },
      pointerup: (ev) => {
        if (ev.button !== 2 || !down) return;
        const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y);
        down = null;
        if (moved <= DRAG) end(null);
      },
      wheel: (ev) => { if (!turns || !mine(ev)) return; stop(ev); turn = (turn + (ev.deltaY > 0 ? STEP : -STEP) + 360) % 360; show(); },
      keydown: (ev) => { if (ev.key === "Escape") { stop(ev); end(null); } },
    };
    const end = (answer) => {
      for (const [k, f] of Object.entries(on)) doc.removeEventListener(k, f, true);
      brush?.away();
      try { globalThis.Hooks?.off?.("canvasTearDown", gone); } catch { /* no hook to take off */ }
      if (P.now === end) P.now = null;
      resolve(answer);
    };
    const gone = () => end(null);
    // on the document, ahead of the map's own listeners: a click here never selects a token
    for (const [k, f] of Object.entries(on)) doc.addEventListener(k, f, k === "wheel" ? { capture: true, passive: false } : true);
    try { globalThis.Hooks?.on?.("canvasTearDown", gone); } catch { /* the PC step's stand-in */ }
    P.now = end;
  });
}
export const picking = () => !!P.now;
export const drop = () => P.now?.(null);
globalThis.MalusMapPoint = { pick, picking, drop };
