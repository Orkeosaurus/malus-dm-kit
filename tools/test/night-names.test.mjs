// The names of a practice night's fighters (dm-kit/build-test/guide-room/names.mjs, #204): two foes of one kind are two.
import test from "node:test";
import assert from "node:assert/strict";
import { key, same } from "../../dm-kit/build-test/guide-room/names.mjs";

test("key: two words and the number, the brackets off", () => {
  assert.equal(key("Road thief 1"), "road thief 1");
  assert.notEqual(key("Road thief 1"), key("Road thief 2"));
  assert.equal(key("Gundrik (Tutorial)"), "gundrik");
  assert.equal(key("Goblin 2"), "goblin 2");
  assert.equal(key("The Old Orc Boss"), "the old");
  assert.equal(key(null), "");
});

test("same: a loose name is its bearer, another number is another foe", () => {
  assert.ok(same("Gundrik", "Gundrik Gimlisnev"));
  assert.ok(same("Road thief", "Road thief 2"));
  assert.ok(same("Road thief 2", "road thief 2 (hidden)"));
  assert.ok(!same("Road thief 1", "Road thief 2"));
  assert.ok(!same("", ""));
});
