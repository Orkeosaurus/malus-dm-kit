// A click on the map (map-point.js, issue #178 Build 1) on a stand-in window: the shape follows the mouse, a spot that is
// not allowed takes no click, a right click goes back but a drag of the map does not, the wheel turns a wall.
import test from "node:test";
import assert from "node:assert/strict";
import { circle, wallAcross } from "../../dm-kit/voice/foundry-module/malus-narrator/area-engine.js";

const heard = {};
globalThis.document = {
  addEventListener: (k, f) => { (heard[k] ??= new Set()).add(f); },
  removeEventListener: (k, f) => { heard[k]?.delete(f); },
};
const MP = await import("../../dm-kit/voice/foundry-module/malus-narrator/map-point.js");
const view = {}, drawn = [];
const canvas = { ready: true, app: { view }, scene: { grid: { size: 100, distance: 2 } }, canvasCoordinatesFromClient: ({ x, y }) => ({ x: x * 2, y: y * 2 }) };
const paint = () => ({ draw: (d) => drawn.push(d), away: () => drawn.push("away") });
function fire(kind, o = {}) {
  let stopped = false;
  const ev = { target: view, button: 0, clientX: 0, clientY: 0, preventDefault() {}, stopImmediatePropagation() { stopped = true; }, ...o };
  for (const f of [...(heard[kind] ?? [])]) f(ev);
  return stopped;
}
const listening = () => Object.values(heard).reduce((n, s) => n + s.size, 0);
const look = (p) => ({ shape: circle(p, 4), ok: p.x < 1000, words: p.x < 1000 ? "Anna" : "Out of range" });

test("the shape follows the mouse, red out of range, and an allowed click takes the spot", async () => {
  const got = MP.pick({ look, canvas, paint });
  assert.ok(MP.picking());
  fire("pointermove", { clientX: 100, clientY: 50 });
  assert.deepEqual([drawn.at(-1).shape.at, drawn.at(-1).ok, drawn.at(-1).words], [{ x: 200, y: 100 }, true, "Anna"]);
  assert.ok(fire("pointerdown", { clientX: 600, clientY: 50 }), "a click never reaches the map's tokens");
  assert.equal(drawn.at(-1).ok, false);
  assert.ok(MP.picking(), "a click out of range does nothing");
  fire("pointerdown", { clientX: 120, clientY: 50 });
  assert.deepEqual(await got, { x: 240, y: 100, turn: 0 });
  assert.equal(drawn.at(-1), "away");
  assert.equal(listening(), 0);
});

test("a right click goes back; holding it drags the map; a click elsewhere in the window is let be", async () => {
  const got = MP.pick({ look, canvas, paint });
  assert.ok(!fire("pointerdown", { target: {}, clientX: 100 }), "the chat's own click");
  assert.ok(!fire("pointerdown", { button: 2, clientX: 100 }), "the map hears it, to be dragged");
  fire("pointerup", { button: 2, clientX: 160 });
  assert.ok(MP.picking());
  fire("pointerdown", { button: 2, clientX: 100 });
  fire("pointerup", { button: 2, clientX: 101 });
  assert.equal(await got, null);
  assert.equal(listening(), 0);
});

test("Escape goes back, and a second question takes the first one's place", async () => {
  const one = MP.pick({ look, canvas, paint }), two = MP.pick({ look, canvas, paint });
  assert.equal(await one, null);
  assert.ok(MP.picking());
  fire("keydown", { key: "Escape" });
  assert.equal(await two, null);
});

test("the wheel turns a wall and is let through where nothing turns", async () => {
  const walls = (p, turn) => ({ shape: wallAcross({ x: 0, y: 0 }, p, 4, 50, turn), ok: true, words: String(turn), at: { x: 7, y: 8 }, tokenId: "t1" });
  const got = MP.pick({ look: walls, turns: true, canvas, paint });
  fire("pointermove", { clientX: 100, clientY: 0 });
  assert.ok(fire("wheel", { deltaY: 1 }) && fire("wheel", { deltaY: 1 }));
  assert.equal(drawn.at(-1).words, "30");
  fire("pointerdown", { clientX: 100, clientY: 0 });
  assert.deepEqual(await got, { x: 7, y: 8, turn: 30, tokenId: "t1" });
  const plain = MP.pick({ look, canvas, paint });
  assert.ok(!fire("wheel", { deltaY: 1 }));
  MP.drop();
  assert.equal(await plain, null);
});

test("no map drawn: no question", async () => {
  assert.equal(await MP.pick({ look, canvas: { ready: false } }), null);
});

test("the outline at its true size", () => {
  assert.deepEqual(MP.outline(circle({ x: 10, y: 20 }, 4), 50), { x: 10, y: 20, r: 200 });
  const o = MP.outline({ kind: "line", from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, half: 1 }, 50);
  assert.deepEqual(o.points.map((n) => n + 0), [0, 50, 100, 50, 100, -50, 0, -50]);
});
