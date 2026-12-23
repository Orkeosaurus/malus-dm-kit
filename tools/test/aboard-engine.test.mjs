// Tests for who is aboard a vehicle and where they sit (driven vehicles #131, Build 1): malus-narrator/aboard-engine.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/aboard-engine.js";

test("a seat aboard: the first square nobody stands on, then a quarter square in for each one more", () => {
  const craft = { x: 0, y: 0, w: 200, h: 200 };
  assert.deepEqual(E.seatOn({ craft, size: { w: 100, h: 100 }, S: 100 }), { x: 0, y: 0 });
  assert.deepEqual(E.seatOn({ craft, size: { w: 100, h: 100 }, S: 100, taken: [{ x: 0, y: 0, w: 100, h: 100 }] }), { x: 100, y: 0 });
  const all = [[0, 0], [100, 0], [0, 100], [100, 100]].map(([x, y]) => ({ x, y, w: 100, h: 100 }));
  assert.deepEqual(E.seatOn({ craft, size: { w: 100, h: 100 }, S: 100, taken: all }), { x: 0, y: 0 });
  assert.deepEqual(E.seatOn({ craft: { x: 0, y: 0, w: 100, h: 100 }, size: { w: 100, h: 100 }, S: 100, taken: [{ x: 0, y: 0, w: 100, h: 100 }] }), { x: 25, y: 25 });
  assert.deepEqual(E.carriedTo({ x: 500, y: 300 }, { dx: 100, dy: 0 }), { x: 600, y: 300 });
});

test("the system's passengers list: one more or one fewer of an actor, never a second row for the same one", () => {
  let l = E.passengerList([], "a1", true);
  assert.deepEqual(l, [{ id: "a1", count: 1, roleIds: [] }]);
  l = E.passengerList(l, "a1", true);
  assert.deepEqual(l, [{ id: "a1", count: 2, roleIds: [] }], "two soldiers of one sheet");
  assert.deepEqual(E.passengerList(l, "a1", false), [{ id: "a1", count: 1, roleIds: [] }]);
  assert.deepEqual(E.passengerList([{ id: "a1", count: 1, roleIds: ["r1"] }], "a2", true)[0].roleIds, ["r1"], "a role someone was given stays");
  assert.deepEqual(E.passengerList([{ id: "a1", count: 1 }], "a1", false), []);
  assert.equal(E.passengerList([], "a1", false), null, "not on it: nothing to write");
  assert.equal(E.passengerList(undefined, "a1", true), null, "a sheet with no list");
});
