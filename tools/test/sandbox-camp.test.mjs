// Tests for the sandbox's orc camp (dm-kit/sandbox/start/start.json, map "camp"; thread "Add an orc encampment test
// map", 2026-11-26, Dustin: "try an orc encampment"). The camp is made by the Scene Maker's engine and its people are
// cast by the placement engine when the sandbox is built: here both run in node on the same data, so a change to the
// camp's look or the engine that would leave an orc nowhere (or on a wall) shows before the PC step.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);
const D = require(path.join(ROOT, "dm-kit/foundry/scene-maker-dungeon.js"));
const P = require(path.join(ROOT, "dm-kit/foundry/placement.js"));
const read = (f) => JSON.parse(readFileSync(path.join(ROOT, f), "utf8"));
const THEMES = read("dm-kit/foundry/scene-maker-themes.json"), ROLES = read("dm-kit/foundry/placement-roles.json");
const START = read("dm-kit/sandbox/start/start.json"), INDEX = read("tools/adventure/compendium-index.json");
const CAMP = START.maps.find((m) => m.key === "camp");

// the scene as scene-maker.js makes it (make: walls and doors, marks, the spots and the way in; k = 1 at this size)
function madeCamp() {
  const m = D.make(THEMES, { place: CAMP.name, kind: CAMP.kind, by: CAMP.by, land: CAMP.land, season: CAMP.season });
  assert.ok(!m.error, m.error);
  const k = m.k ?? 1, mk = P.fromMarks(D.marksOf(m), { x: 0, y: 0 }, k);
  const walls = [...m.walls, ...m.doors].map((w, i) => ({ id: `w${i}`, c: w.c.map((v) => v * k), move: true, sight: true, door: w.door ? 1 : 0, ds: w.ds ?? 0 }));
  const eng = P.prepare({ bounds: { x: 0, y: 0, w: m.W * k, h: m.H * k }, size: 100, yards: 2, walls, props: [], tokens: [], rooms: mk.rooms, areas: [],
    solids: mk.solids, spots: m.spots.map((s) => ({ name: s.name, at: { x: s.at[0] * k, y: s.at[1] * k }, kind: null })),
    ways: [{ name: m.way.name, at: { x: m.way.at[0] * k, y: m.way.at[1] * k } }], marked: true });
  return { m, eng };
}

test("the camp is a fixed made map: an orc warband's camp", () => {
  assert.ok(CAMP, "start.json has a map with key camp");
  assert.equal(CAMP.how, "make");
  const { m } = madeCamp();
  const said = D.describe(m, m.theme, CAMP);
  assert.match(said, /warband, camp/);
  assert.match(said, /the fighting pit/);
  assert.match(said, /boss: the boss's hut/);
});

// Dustin owns Tribes & Tribulations (2026-11-26): its basic Orc, Black Orc and Forest Goblin, unchanged
test("the camp's people are Tribes & Tribulations stat blocks, cast hidden", () => {
  const tribes = new Set((INDEX.packs["wfrp4e-tribes.actors"]?.entries ?? []).map((e) => e.n));
  for (const w of CAMP.cast) {
    assert.ok(tribes.has(w.name), `"${w.name}" is a Tribes & Tribulations actor`);
    assert.equal(w.pack, "wfrp4e-tribes.actors");
    assert.notEqual(w.hidden, false, `${w.name} is cast hidden`);
  }
  const n = (re) => CAMP.cast.filter((w) => re.test(w.name)).reduce((s, w) => s + (w.count ?? 1), 0);
  assert.equal(n(/^Orc$/), 3);
  assert.equal(n(/^Black Orc$/), 1);
  assert.equal(n(/^Forest Goblin$/), 2);
});

test("every one of them gets free ground where the start says, none on a wall or another token", () => {
  const { m, eng } = madeCamp();
  const fire = m.things.find((t) => t.t === "firepit");
  const placed = [];
  for (const w of CAMP.cast) {
    const r = eng.place({ at: w.at ?? null, role: w.role ?? null, n: w.count ?? 1, size: 1, side: "hostile", together: w.together, pcs: [] }, ROLES);
    assert.ok(!r.error, `${w.name}: ${r.error}`);
    assert.equal(r.points.length, w.count ?? 1, `${w.name}: room for all`);
    r.points.forEach((p, i) => { eng.addToken({ id: `${w.name}${placed.length + i}`, name: w.name, x: p.x, y: p.y, w: 100, h: 100, mine: true }); });
    placed.push(...r.points.map((p) => ({ ...p, w })));
  }
  // the three round the fire are within three squares of it; the goblins at the way in
  for (const p of placed.filter((x) => x.w.at === "the fighting pit")) assert.ok(Math.hypot(p.x - fire.x * 100, p.y - fire.y * 100) < 300, "an orc round the fire");
  for (const p of placed.filter((x) => x.w.role === "lookout")) assert.ok(Math.hypot(p.x - m.way.at[0], p.y - m.way.at[1]) < 300, "a goblin at the track");
  assert.deepEqual(eng.findings(), [], "nobody on a wall, on furniture or on another token");
});
