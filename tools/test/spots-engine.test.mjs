// Tests for malus-narrator/spots-engine.js (background sounds #174, Build 3): which spots of a place sound, where the
// sounds stand, when a fire's is heard, and which layers the bed then leaves to the map.   node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/spots-engine.js")).href);
const read = (f) => JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry", f), "utf8"));
const DATA = read("sound-beds.json"), PROPS = read("prop-library.json");
const D = createRequire(import.meta.url)(path.join(ROOT, "dm-kit/foundry/scene-maker-dungeon.js"));

const light = (x, y, more = {}) => ({ x, y, hidden: false, config: { dim: 10, bright: 4 }, flags: {}, ...more });
const kinds = (list) => list.map((s) => s.kind).sort();

test("the data file: every spot has its file, a level, a reach in yards, and a bed layer that exists; its words are real pieces and props", () => {
  assert.deepEqual(E.check(DATA), []);
  assert.deepEqual(Object.keys(DATA.spots).sort(), ["campfire", "forge", "hearth", "mill wheel", "river", "well"]);
  const labels = Object.values(D.PIECES).map((p) => p.label);
  for (const [n, s] of Object.entries(DATA.spots)) {
    for (const m of s.marks ?? []) assert.ok(labels.includes(m), `${n}: no piece is called "${m}"`);
    for (const p of s.props ?? []) assert.ok(PROPS.pieces[p], `${n}: no prop "${p}"`);
    if (s.fire) for (const p of s.props ?? []) assert.ok(PROPS.pieces[p].light, `${n}: the prop "${p}" has no light`);
  }
  assert.match(E.check({ ...DATA, spots: { x: { file: "no.ogg", level: 2, yards: 0, bed: "nothing" } } }).join("; "), /x: file "no\.ogg".*x: level 2.*x: yards 0.*x: no layer "nothing"/);
});

test("a place's fires sound where a light stands on them; a cold hearth, a table and a candle do not; a well always does", () => {
  const solid = [{ box: [500, 500, 220, 110, 0], name: "hearth" }, { box: [900, 500, 220, 110, 0], name: "hearth" }, { box: [1500, 500, 170, 170, 0], name: "fire pit" },
    { box: [2000, 500, 220, 160, 0], name: "forge hearth" }, { box: [300, 900, 160, 160, 0], name: "well" }, { box: [700, 900, 220, 220, 0], name: "table and stools" }, [320, 610, 160, 80]];
  const got = E.spotsOf({ solid, lights: [light(500, 500), light(1502, 499), light(2000, 500, { hidden: true }), light(700, 900)] }, DATA, { size: 100 });
  assert.deepEqual(got.map((s) => [s.kind, s.x, s.y]), [["hearth", 500, 500], ["campfire", 1500, 500], ["forge", 2000, 500], ["well", 300, 900]]);
});

test("props: a campfire, a bonfire, a fireplace and a well; the same fire known twice sounds once", () => {
  const tiles = [{ prop: "campfire", x: 100, y: 100 }, { prop: "bonfire", x: 900, y: 100 }, { prop: "fireplace", x: 100, y: 900 }, { prop: "well", x: 900, y: 900 }, { prop: "candles", x: 500, y: 500 }, { prop: null, x: 1, y: 1 }];
  const lights = [light(100, 100), light(900, 100), light(100, 900), light(500, 500)];
  assert.deepEqual(kinds(E.spotsOf({ tiles, lights }, DATA, { size: 100 })), ["campfire", "campfire", "hearth", "well"]);
  const both = E.spotsOf({ solid: [{ box: [100, 100, 170, 170, 0], name: "fire pit" }], tiles: tiles.slice(0, 1), lights }, DATA, { size: 100 });
  assert.equal(both.length, 1);
});

test("a river sounds every few squares along its water inside the map, a mill wheel where it turns", () => {
  const got = E.spotsOf({ river: [[-300, 1000], [1500, 1000], [1500, 3000]], wheels: [[700, 900]], rect: [0, 0, 2000, 2000] }, DATA, { size: 100 });
  const river = got.filter((s) => s.kind === "river"), step = DATA.spots.river.every * 100;
  assert.deepEqual(kinds(got.filter((s) => s.kind !== "river")), ["mill wheel"]);
  assert.ok(river.length >= Math.floor(2500 / step) && river.length <= Math.ceil(2500 / step) + 1, `${river.length} spots`);
  for (const s of river) assert.ok(s.x >= 0 && s.x <= 2000 && s.y >= 0 && s.y <= 2000 && (Math.abs(s.y - 1000) < 1 || Math.abs(s.x - 1500) < 1), JSON.stringify(s));
  // from anywhere on the bank the nearest spot is near enough to be loud
  for (let x = 0; x <= 1500; x += 100) assert.ok(Math.min(...river.map((s) => Math.hypot(s.x - x, s.y - 1000))) <= step, `at ${x}`);
});

test("a spot as Foundry's own AmbientSound: heard through walls but muffled, reach in the map's units, never exactly where a token stands", () => {
  const s = E.soundFor({ kind: "campfire", x: 550, y: 650 }, DATA, { size: 100, perYard: 1, flags: { made: true } });
  assert.equal(s.path, "assets/malus-ambient/spots/fire.wav");
  assert.deepEqual([s.walls, s.easing, s.repeat, s.hidden, s.volume, s.radius], [false, true, true, false, DATA.spots.campfire.level, DATA.spots.campfire.yards]);
  assert.equal(s.effects.muffled.type, "lowpass");
  assert.deepEqual(s.flags.world.sceneMaker, { made: true, spot: "campfire", fire: true });
  assert.ok(Number.isInteger(s.x) && Number.isInteger(s.y));
  for (const size of [100, 86, 57]) for (const [x, y] of [[size * 5.5, size * 6.5], [size * 5, size * 6], [size * 5.25, size * 5.75], [size * 5.5 + 3, size]]) {
    const t = E.soundFor({ kind: "well", x, y }, DATA, { size, perYard: 1 });
    for (const [v, was] of [[t.x, x], [t.y, y]]) { const off = v % (size / 4); assert.ok(Math.min(off, size / 4 - off) > 1, `${v} at ${size}`); assert.ok(Math.abs(v - was) < size / 10); }
  }
  assert.equal(E.soundFor({ kind: "river", x: 1, y: 1 }, DATA, { size: 100, perYard: 3 }).radius, DATA.spots.river.yards * 3);     // a map in feet
  assert.equal(E.soundFor({ kind: "well", x: 1, y: 1 }, DATA, { size: 100 }).flags.world.sceneMaker.fire, undefined);
});

test("a spot that already sounds is not given a second sound", () => {
  const have = [{ x: 503, y: 503, flags: { world: { sceneMaker: { spot: "hearth" } } } }, { x: 900, y: 900, flags: {} }];
  const spots = [{ kind: "hearth", x: 500, y: 500 }, { kind: "hearth", x: 900, y: 900 }, { kind: "well", x: 500, y: 500 }];
  assert.deepEqual(E.fresh(spots, have, 100).map((s) => [s.kind, s.x]), [["hearth", 900], ["well", 500]]);
});

test("a fire is heard while its light burns: put out, taken away or turned down to nothing, it is silent; a torch laid beside it does not light it", () => {
  const fire = { x: 503, y: 497 }, burning = (l) => E.burning(fire, l, 100);
  assert.equal(burning([light(500, 500)]), true);
  assert.equal(burning([light(500, 500, { hidden: true })]), false);
  assert.equal(burning([light(500, 500, { config: { dim: 0, bright: 0 } })]), false);
  assert.equal(burning([light(800, 500)]), false);
  assert.equal(burning([]), false);
  assert.equal(burning([light(500, 500, { hidden: true }), light(520, 500, { flags: { world: { malusLight: { down: true } } } })]), false);
  assert.equal(burning([light(500, 500, { flags: { world: { sceneMaker: { opening: "way in" } } } })]), false);      // the sky's light through a hole
});

test("the bed leaves to the map what the map sounds itself: all of it where someone hears, only fires that are all out where nobody does", () => {
  const spots = [{ kind: "campfire", x: 100, y: 100, fire: true }, { kind: "river", x: 900, y: 900 }, { kind: "well", x: 5, y: 5 }];
  const on = [light(100, 100)], out = [light(100, 100, { hidden: true })];
  assert.deepEqual(E.covered(spots, on, DATA, { listening: true, size: 100 }).sort(), ["campfire", "river"]);
  assert.deepEqual(E.covered(spots, on, DATA, { listening: false, size: 100 }), []);              // the Gamemaster window with no token chosen keeps its river
  assert.deepEqual(E.covered(spots, out, DATA, { listening: false, size: 100 }), ["campfire"]);
  assert.deepEqual(E.covered([], on, DATA, { listening: true, size: 100 }), []);
  const forge = { kind: "forge", x: 1500, y: 100 };        // one bed layer stands for every kind of fire: one that burns keeps it
  assert.deepEqual(E.covered([...spots, forge], on, DATA, { listening: false, size: 100 }), []);
  assert.deepEqual(E.covered([...spots, forge], out, DATA, { listening: false, size: 100 }), ["campfire"]);
});
