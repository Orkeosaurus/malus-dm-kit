// The marks checker (tools/marks/try-marks.mjs) lists the ground a map's furniture and water cut off (issue #134,
// 2026-12-25), so a wrong mark is seen when the map is marked and not when a bandit cannot leave his corner.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { cutGround } from "../marks/try-marks.mjs";

const wall = (...c) => ({ c, move: 20, sight: 20 });
const scene = (walls = []) => ({ width: 1000, height: 1000, grid: 100, padding: 0, walls });
const marks = (...solid) => ({ marks: { rooms: [], areas: [], solid, spots: [] } });

test("a map a token can walk all over has nothing cut off", () => {
  assert.deepEqual(cutGround(scene(), marks([400, 400, 200, 100])), []);
});

test("ground past a stream or a shut gate is listed, with its size, its place and what cuts it off", () => {
  const cut = cutGround(scene(), marks({ poly: [[0, 600], [1000, 600], [1000, 700], [0, 700]], name: "the stream" }));
  assert.equal(cut.length, 1);
  assert.equal(cut[0].squares, 30);
  assert.ok(cut[0].at[1] > 700, `the smaller bank, not ${cut[0].at}`);
  assert.match(cut[0].why, /blocked by the stream/);
});

test("ground behind a wall is another floor or a sealed place, not a wrong mark", () => {
  assert.deepEqual(cutGround(scene([wall(0, 600, 1000, 600)]), marks([400, 200, 200, 100])), []);
});

test("a closed door does not cut anything off", () => {
  assert.deepEqual(cutGround(scene([wall(0, 600, 400, 600), { c: [400, 600, 600, 600], move: 20, sight: 20, door: 1, ds: 2 }, wall(600, 600, 1000, 600)]), marks()), []);
});
