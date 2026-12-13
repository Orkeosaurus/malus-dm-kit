// Tests for where the sandbox build puts a token (dm-kit/foundry/sandbox.js, freeSpot), thread "Finish the test
// sandbox in the repo", 2026-11-19: the employed hireling stood on two PCs at the hub's way in. Now a token whose
// spot is taken goes to the nearest free square that is not behind a wall.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = readFileSync(path.join(ROOT, "dm-kit/foundry/sandbox.js"), "utf8");
const start = SRC.indexOf("// ---------- a free spot for a token");
const end = SRC.indexOf("// ---------- end of a free spot");
assert.ok(start > 0 && end > start, "the free-spot block is where the test expects it in sandbox.js");
const { freeSpot, wallThrough } = new Function("dims", `${SRC.slice(start, end)}\nreturn { freeSpot, wallThrough };`)((s) => s.d);

const G = 128;
// a token at grid square (i, j), x/y its top-left like Foundry's
const tok = (i, j) => ({ x: 1000 + i * G, y: 1000 + j * G, width: 1, height: 1 });
const scene = (tokens, walls = []) => ({ d: { size: G, sceneX: 0, sceneY: 0, sceneWidth: 4000, sceneHeight: 4000 }, tokens, walls });
const centre = (i, j) => ({ x: 1000 + i * G + G / 2, y: 1000 + j * G + G / 2 });

test("a free spot is kept as it is", () => {
  assert.deepEqual(freeSpot(scene([tok(3, 3)]), centre(0, 0), G, G), centre(0, 0));
});

test("a taken spot gives the nearest free square, never one on top of another token", () => {
  const party = [tok(0, 0), tok(1, 0)];                    // two PCs at the way in
  const p = freeSpot(scene(party), centre(0, 0), G, G);
  assert.notDeepEqual(p, centre(0, 0));
  assert.equal(Math.hypot(p.x - centre(0, 0).x, p.y - centre(0, 0).y), G, "one square away");
  for (const t of party) assert.ok(Math.abs(p.x - (t.x + G / 2)) >= G || Math.abs(p.y - (t.y + G / 2)) >= G, "not overlapping");
});

test("a square behind a wall is not taken, even when it is nearer", () => {
  // a wall running north-south just west of the spot, with the spot's other three sides taken
  const wall = { c: [1000 - 4, 0, 1000 - 4, 4000], move: 20, door: 0 };
  const taken = [tok(0, 0), tok(1, 0), tok(0, -1), tok(0, 1)];
  const p = freeSpot(scene(taken, [wall]), centre(0, 0), G, G);
  assert.ok(p.x > 1000, `stays east of the wall (x ${p.x})`);
  const open = { ...wall, door: 1, ds: 1 };                 // an open door in that line lets it through
  assert.deepEqual(freeSpot(scene(taken, [open]), centre(0, 0), G, G), centre(-1, 0));
});

test("a token across a fence is seen, one standing against a wall is not", () => {
  const fence = { c: [2000, 0, 2000, 4000], move: 20, door: 0 };
  const sc = scene([], [fence]);
  assert.equal(wallThrough(sc, { x: 2000, y: 1000 }, 2 * G, 2 * G), true, "a horse half in its pen");
  assert.equal(wallThrough(sc, { x: 2000 + G, y: 1000 }, 2 * G, 2 * G), false, "a horse with its flank on the fence");
  assert.equal(wallThrough(sc, { x: 2000 - G / 2, y: 1000 }, G, G), false, "a person against the wall");
  assert.equal(wallThrough(scene([], [{ ...fence, move: 0 }]), { x: 2000, y: 1000 }, G, G), false, "a wall that stops only sight");
});

// ---------- token stacking (issue #106): the search goes on past six rings, and a full map makes no token ----------
test("six full rings: the seventh ring's square is found", () => {
  const crowd = [];
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) crowd.push(tok(i + 10, j + 10));
  const p = freeSpot(scene(crowd), centre(10, 10), G, G);
  assert.ok(p, "a square was found");
  assert.equal(Math.max(Math.abs(p.x - centre(10, 10).x), Math.abs(p.y - centre(10, 10).y)), 7 * G, "on the seventh ring");
});

test("a full map gives no square at all: the token is not made", () => {
  const small = (tokens) => ({ d: { size: G, sceneX: 1000, sceneY: 1000, sceneWidth: 3 * G, sceneHeight: 3 * G }, tokens, walls: [] });
  const all = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) all.push(tok(i, j));
  assert.equal(freeSpot(small(all), centre(1, 1), G, G), null);
  assert.deepEqual(freeSpot(small(all.slice(1)), centre(1, 1), G, G), centre(0, 0), "one left: found, wherever it is");
});

test("a token that has gone out stands nowhere", () => {
  const gone = { ...tok(0, 0), flags: { world: { malusState: { gone: true } } } };
  assert.deepEqual(freeSpot(scene([gone]), centre(0, 0), G, G), centre(0, 0));
});
