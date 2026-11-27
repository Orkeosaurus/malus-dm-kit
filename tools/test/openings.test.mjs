// Moonlit openings in the map builder (#78, thread "Fix Lambert going blind again", 2026-11-27). Dustin: "a cave might
// have a hole in the ceiling that gives moonlight", "not every cave room would have moonlight", "most of them probably
// wouldnt", "that could be rolled up into the map builder". And Night Vision sees in that faint light (Core p. 141).
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/total-dark-engine.js";

const require = createRequire(import.meta.url);
const D = require("../../dm-kit/foundry/scene-maker-dungeon.js");
const T = require("../../dm-kit/foundry/scene-maker-themes.json");
const rolled = (m) => m.openings.filter((o) => !o.mouth);

test("openings are rare: most rooms of every underground kind have none, and a map has at most two", () => {
  for (const kind of ["cave", "tunnel", "mine", "sewer", "crypt"]) {
    let rooms = 0, ops = 0;
    for (let i = 0; i < 30; i++) {
      const m = D.make(T, { place: `Test ${kind} ${i}`, kind });
      rooms += m.plan.rooms.length; ops += rolled(m).length;
      assert.ok(rolled(m).length <= 2, `${kind} ${i}`);
    }
    assert.ok(ops > 0, `${kind}: some openings`);
    assert.ok(ops / rooms < 0.2, `${kind}: ${ops} of ${rooms} rooms`);
  }
});

test("a dungeon still in use keeps its roof; an abandoned one may not", () => {
  let inUse = 0, abandoned = 0;
  for (let i = 0; i < 30; i++) {
    inUse += rolled(D.make(T, { place: `Keep ${i}`, kind: "dungeon", state: "in use" })).length;
    abandoned += rolled(D.make(T, { place: `Keep ${i}`, kind: "dungeon", state: "abandoned" })).length;
  }
  assert.equal(inUse, 0);
  assert.ok(abandoned > 0);
});

test("a natural cave's mouth lets the sky in at the way in", () => {
  const m = D.make(T, { place: "Wolf hole", kind: "cave" });
  const mouth = m.openings.find((o) => o.mouth);
  assert.ok(mouth);
  assert.equal(mouth.room, m.plan.rooms[0].name);
  assert.ok(Math.hypot(mouth.x - m.way.at[0], mouth.y - m.way.at[1]) < 200);
});

test("the same place gives the same openings; features can ask for one or for none", () => {
  const a = D.make(T, { place: "Old shaft", kind: "mine" }), b = D.make(T, { place: "Old shaft", kind: "mine" });
  assert.deepEqual(a.openings, b.openings);
  assert.equal(D.make(T, { place: "Wolf hole", kind: "cave", features: ["no openings"] }).openings.length, 0);
  for (let i = 0; i < 10; i++) assert.ok(rolled(D.make(T, { place: `Drain ${i}`, kind: "sewer", features: ["opening"] })).length >= 1);
});

test("each opening is a pale, still light inside a room, and the answer names it", () => {
  const m = D.make(T, { place: "Drain 3", kind: "sewer", features: ["opening"] });
  const op = rolled(m)[0];
  assert.ok(m.plan.rooms.some((o) => o.name === op.room));
  assert.equal(op.config.animation, undefined);
  assert.ok(op.config.dim > 0 && op.config.dim <= 6 && op.config.alpha <= 0.35);
  assert.ok(!m.lights.includes(op), "not one of the room lamps");
  const text = D.describe(m, m.theme, { place: "Drain 3", kind: "sewer" });
  assert.match(text, /a street grate overhead/);
  assert.match(text, /Open to the sky: /);
  assert.match(text, /light <id>, off/);
});

test("Night Vision in total darkness sees inside a faint light's reach, not outside it", () => {
  const ppu = 100 / 2;   // 100 px a square, 2 yards a square
  const lights = [{ x: 1000, y: 1000, dim: 5 }];
  assert.equal(E.inFaintLight({ x: 1200, y: 1000 }, lights, ppu), true, "4 yards off");
  assert.equal(E.inFaintLight({ x: 1300, y: 1000 }, lights, ppu), false, "6 yards off");
  assert.equal(E.inFaintLight({ x: 1000, y: 1000 }, [{ x: 1000, y: 1000, dim: 0 }], ppu), false, "a light with no reach");
  assert.equal(E.inFaintLight({ x: 1000, y: 1000 }, [], ppu), false);
});

test("the Scene Maker makes the opening lights, flagged, and lists their ids", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../../dm-kit/foundry/scene-maker.js", import.meta.url), "utf8");
  assert.match(src, /made\.openings/);
  assert.match(src, /opening: op\.room/);
  assert.match(src, /Opening lights: /);
  const td = readFileSync(new URL("../../dm-kit/voice/foundry-module/malus-narrator/total-dark.js", import.meta.url), "utf8");
  assert.match(td, /E\.inFaintLight\(/);
});
