// Nobody is boxed in by furniture (issue #134, 2026-12-25). A bandit beside a painted bed could never walk out of his
// corner and was told a wall was in the way. These play the placement engine (dm-kit/foundry/placement.js) through its
// own calls on small made-up maps: a bedroom with a gap beside the bed, crates across a corner, a stream, a painted wall.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);
const E = require(path.join(ROOT, "dm-kit/foundry/placement.js"));
const ROLES = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/placement-roles.json"), "utf8"));

const S = 100;
const rect = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
const W = (x1, y1, x2, y2, more = {}) => ({ id: `w${x1},${y1},${x2},${y2}`, c: [x1, y1, x2, y2], move: true, sight: true, door: 0, ds: 0, ...more });
const at = (x, y) => ({ x, y });

// ---- an independent judge of a walk: not the engine's own cells ----
const inside = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
const cross = (p, q, a, b) => { const o = (u, v, w) => Math.sign((v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x)); return o(p, q, a) !== o(p, q, b) && o(a, b, p) !== o(a, b, q); };
function wrongSteps(map, r) {
  const out = [];
  for (let i = 1; i < r.path.length; i++) {
    const p = r.path[i - 1], q = r.path[i];
    for (const w of map.walls ?? []) if (!w.door && cross(p, q, at(w.c[0], w.c[1]), at(w.c[2], w.c[3]))) out.push(`through the wall ${w.id}`);
    for (const s of map.solids ?? []) for (let k = 0; k <= 200; k++) if (inside(at(p.x + (q.x - p.x) * k / 200, p.y + (q.y - p.y) * k / 200), s.poly)) { out.push(`through ${s.name}`); break; }
  }
  return out;
}
const walks = (map, a, b, size = 1, o = {}) => {
  const r = E.prepare(map).route(a, b, size, o);
  assert.equal(r.ok, true, r.why);
  assert.deepEqual(wrongSteps(map, r), []);
  return r;
};

// a bedroom x 100..500, y 300..600 with its door (open) in the north wall over the bed's corner; a bedside table leaves
// 43 px (0.43 of a square) beside the bed. North of it a passage, open to the map's edge.
const bedroom = (more = {}) => ({
  bounds: { x: 0, y: 0, w: 1000, h: 800 }, size: S, yards: 2, grid: { square: true }, marked: true, tokens: [],
  walls: [W(100, 300, 200, 300), W(200, 300, 300, 300, { id: "door", door: 1, ds: 1, name: "the bedroom door" }), W(300, 300, 500, 300),
    W(500, 300, 500, 600), W(500, 600, 100, 600), W(100, 600, 100, 300)],
  solids: [{ name: "the bed", poly: rect(195, 345, 195, 225) }, { name: "a bedside table", poly: rect(112, 400, 40, 60) }],
  rooms: [{ name: "bedroom", at: at(450, 450) }], areas: [], spots: [], ways: [{ name: "the passage", at: at(250, 150) }],
  ...more
});
const CORNER = at(150, 550), PASSAGE = at(250, 150);

test("a token in the corner beside the bed walks out through the door, and back in", () => {
  const map = bedroom();
  assert.deepEqual(E.prepare(map).free(CORNER, 1), [], "the corner is a square a token may stand on");
  assert.deepEqual(walks(map, CORNER, PASSAGE).doors.map(d => d.id), ["door"]);
  walks(map, PASSAGE, CORNER);
});

test("the roomy way is still taken when there is one", () => {
  // two tables with 30 px between them on the straight line, open floor to the south
  const map = { bounds: { x: 0, y: 0, w: 1000, h: 600 }, size: S, yards: 2, walls: [], tokens: [],
    solids: [{ name: "a table", poly: rect(450, 0, 100, 135) }, { name: "a table", poly: rect(450, 165, 100, 135) }] };
  const r = walks(map, at(250, 150), at(750, 150));
  assert.ok(r.path.some(p => p.y > 300), `it squeezed between the tables: ${JSON.stringify(r.path)}`);
});

test("a person goes through a narrow door (0.63 of a square); a horse does not squeeze through a person's door", () => {
  const wall = (gap) => [W(500, 0, 500, 200), W(500, 200, 500, 200 + gap, { id: "door", door: 1, ds: 1 }), W(500, 200 + gap, 500, 600)];
  const map = gap => ({ bounds: { x: 0, y: 0, w: 1000, h: 600 }, size: S, yards: 2, walls: wall(gap), tokens: [] });
  for (const dy of [0, 7, 13, 19]) {                  // wherever the door sits on the engine's own grid
    const m = map(63); m.walls = m.walls.map(w => ({ ...w, c: [w.c[0], w.c[1] && w.c[1] + dy, w.c[2], w.c[3] === 600 ? 600 : w.c[3] + dy] }));
    walks(m, at(250, 250), at(750, 250));
  }
  assert.deepEqual(E.prepare(map(100)).route(at(250, 250), at(750, 250), 2), { ok: false, why: "the way is too narrow for it" });
});

test("nobody walks through furniture, water or a painted wall, however thin, at any place on the engine's grid", () => {
  for (const thick of [4, 14, 25, 60]) for (const wall of [false, true]) for (let dx = 0; dx < 25; dx += 3) {
    const map = { bounds: { x: 0, y: 0, w: 1000, h: 600 }, size: S, yards: 2, walls: [], tokens: [], solids: [{ name: "the barrier", poly: rect(500 + dx, 0, thick, 600), wall }] };
    const r = E.prepare(map).route(at(250, 250), at(750, 250), 1);
    assert.equal(r.ok, false, `${thick} px thick at ${500 + dx}: walked through`);
  }
  // a stream aslant, 12 px wide
  const slant = { bounds: { x: 0, y: 0, w: 1000, h: 600 }, size: S, yards: 2, walls: [], tokens: [], solids: [{ name: "a ditch", poly: [at(300, 0), at(312, 0), at(712, 600), at(700, 600)] }] };
  assert.equal(E.prepare(slant).route(at(150, 350), at(850, 250), 1).ok, false);
});

test("a gap in a painted wall is a doorway (0.45 of a square, as the keep's doors are drawn)", () => {
  for (let dy = 0; dy < 25; dy += 4) {
    const map = { bounds: { x: 0, y: 0, w: 1000, h: 600 }, size: S, yards: 2, walls: [], tokens: [],
      solids: [{ name: "the yard wall", wall: true, poly: rect(500, 0, 16, 250 + dy) }, { name: "the yard wall", wall: true, poly: rect(500, 295 + dy, 16, 305 - dy) }] };
    walks(map, at(250, 250), at(750, 250));
  }
});

test("when furniture or water is in the way the answer names it; a real wall is still a wall", () => {
  const map = solids => ({ bounds: { x: 0, y: 0, w: 1000, h: 600 }, size: S, yards: 2, walls: [], tokens: [], solids });
  const why = solids => E.prepare(map(solids)).route(at(150, 250), at(850, 250), 1).why;
  assert.equal(why([{ name: "the river", poly: rect(500, 0, 100, 600) }]), "the way is blocked by the river");
  // the table on the near bank can be walked round: the river is what stops it
  assert.equal(why([{ name: "a table", poly: rect(300, 200, 60, 100) }, { name: "the river", poly: rect(500, 0, 100, 600) }]), "the way is blocked by the river");
  assert.equal(why([{ poly: rect(500, 0, 100, 600) }]), "the way is blocked by furniture");
  const shut = bedroom(); shut.walls = shut.walls.map(w => ({ ...w, door: 0 }));
  assert.equal(E.prepare(shut).route(CORNER, PASSAGE, 1).why, "it is walled off from there");
  // a closed door is still named first, from the corner too
  const closed = bedroom(); closed.walls = closed.walls.map(w => ({ ...w, ds: 0 }));
  assert.match(E.prepare(closed).route(CORNER, PASSAGE, 1).why, /the bedroom door is closed/);
  assert.equal(E.prepare(closed).route(CORNER, PASSAGE, 1, { throughClosed: true }).ok, true);
});

test("what blocks the way is named in plain words, and a painted wall is not taken for the gate in it", () => {
  const across = (...solids) => E.prepare({ bounds: { x: 0, y: 0, w: 1000, h: 1000 }, size: S, yards: 2, walls: [], tokens: [], solids }).route(at(150, 200), at(150, 800), 1).why;
  // the names of drawn pieces and props carry no article; the ground a picture leaves blank is no furniture at all
  assert.equal(across({ name: "crates", poly: rect(0, 450, 1000, 100) }), "the way is blocked by the crates");
  assert.equal(across({ name: "outside the cabin", poly: rect(0, 450, 1000, 100) }), "it is walled off from there");
  // a yard wall with its gate shut, and a barrel right against the gate post (the keep)
  const wall = [{ name: "the yard wall", wall: true, poly: rect(0, 480, 400, 20) }, { name: "the yard wall", wall: true, poly: rect(600, 480, 400, 20) }];
  const gate = { name: "the closed gate", poly: rect(400, 480, 200, 20) }, barrel = { poly: rect(100, 420, 100, 100) };
  assert.equal(across(barrel, ...wall, gate), "the way is blocked by the closed gate");
  assert.equal(across(barrel, { name: "the yard wall", wall: true, poly: rect(0, 480, 1000, 20) }), "the way is blocked by the yard wall");
});

test("the solid named is the one that must go for the way to open, not one that only touches it", () => {
  const map = (...solids) => E.prepare({ bounds: { x: 0, y: 0, w: 1000, h: 600 }, size: S, yards: 2, walls: [], tokens: [], solids });
  const river = { name: "the river", poly: rect(500, 0, 100, 600) }, cart = { name: "a cart", poly: rect(430, 200, 80, 100) };
  assert.equal(map(cart, river).route(at(150, 250), at(850, 250), 1).why, "the way is blocked by the river");
  // a gap too thin to squeeze through is no way, wherever it lies on the engine's own grid
  for (let y = 240; y < 265; y += 2) {
    const r = map({ poly: rect(500, 0, 60, y) }, { poly: rect(500, y + 8, 60, 600) }).route(at(150, 250), at(850, 250), 1);
    assert.ok(!r.ok && /too narrow|blocked by furniture/.test(r.why), `gap at ${y}: ${JSON.stringify(r)}`);
  }
});

test("a squeezing walker never slips through a slanted wall or a locked door", () => {
  const map = (slant = {}) => ({ bounds: { x: 0, y: 0, w: 1200, h: 600 }, size: S, yards: 2, tokens: [],
    walls: [W(500, 0, 500, 268), W(500, 331, 500, 600), W(500, 268, 500, 331, { id: "gap", door: 1, ds: 1 }), W(550, 450, 850, 150, slant)] });
  walks(map(), at(250, 300), at(750, 350));
  const locked = { id: "slant", door: 1, ds: 2, name: "the slanted door" }, r = E.prepare(map(locked)).route(at(250, 300), at(850, 250), 1);
  assert.ok(r.ok ? !r.doors.some(d => d.id === "slant") : /locked/.test(r.why), JSON.stringify(r));
  let rnd = 77; const f = () => { rnd = (rnd * 1103515245 + 12345) & 0x7fffffff; return rnd / 0x7fffffff; };
  let ok = 0;
  for (let i = 0; i < 300; i++) {
    const m = { bounds: { x: 0, y: 0, w: 800, h: 600 }, size: S, yards: 2, grid: { square: true }, tokens: [], solids: [], walls: Array.from({ length: 2 + (i % 5) }, () => {
      const x = Math.round(f() * 800), y = Math.round(f() * 600), a = f() * 6.283, L = 150 + f() * 400; return W(x, y, Math.round(x + Math.cos(a) * L), Math.round(y + Math.sin(a) * L)); }) };
    const eng = E.prepare(m), spots = [at(50, 50), at(750, 50), at(50, 550), at(750, 550), at(450, 250)].filter(p => !eng.free(p, 1).length);
    for (const b of spots.slice(1)) { const w = eng.route(spots[0], b, 1); if (w.ok) { ok++; assert.deepEqual(wrongSteps(m, w), [], JSON.stringify({ walls: m.walls.map(x => x.c), path: w.path })); } }
  }
  assert.ok(ok > 400, `only ${ok} walks tried`);
});

// a store room 5 squares by 4 with crates right across its south-east corner square
const store = (more = {}) => ({
  bounds: { x: 0, y: 0, w: 1000, h: 800 }, size: S, yards: 2, grid: { square: true }, marked: true, tokens: [],
  walls: [W(100, 100, 300, 100), W(300, 100, 400, 100, { id: "door", door: 1, ds: 1 }), W(400, 100, 600, 100), W(600, 100, 600, 500), W(600, 500, 100, 500), W(100, 500, 100, 100)],
  solids: [{ name: "crates", poly: rect(440, 330, 160, 60) }, { name: "crates", poly: rect(440, 390, 50, 110) }],
  rooms: [{ name: "store room", at: at(350, 250) }], areas: [], spots: [], ways: [{ name: "the lane", at: at(350, 50) }], ...more
});
const NOOK = at(550, 450);
const same = (p, q) => Math.abs(p.x - q.x) < 1 && Math.abs(p.y - q.y) < 1;

test("nobody is put in a nook closed off by crates while the room has open floor", () => {
  const eng = E.prepare(store());
  assert.deepEqual(eng.free(NOOK, 1), [], "the nook is a free square");
  assert.equal(eng.route(NOOK, at(350, 250), 1).ok, false, "with no way out of it");
  // from the crates' near side the nook is the nearest free square (95 px), the open floor the next (105 px)
  const near = eng.nearestFree(at(455, 440), 1, 1)[0];
  assert.ok(near && !same(near, NOOK), "the floor nearest the crates is not the nook");
  for (const req of [{ at: "store room", n: 11 }, { at: "store room", n: 6, together: false, seed: 3 }, { role: "patron", n: 3, seed: 5 }]) {
    const r = E.prepare(store()).place(req, ROLES);
    assert.ok(r.points.length > 0, r.note);
    for (const p of r.points) assert.ok(!same(p, NOOK), `${JSON.stringify(req)} put one in the nook`);
  }
  const hid = eng.unseen([at(150, 150)], { n: 1, anchor: at(550, 250), region: eng.regionAt(at(350, 250)) });
  assert.ok(!hid.some(p => same(p, NOOK)));
});

test("the nook is used when it is all the floor left, and when it is where somebody asked for", () => {
  const eng = E.prepare(store());
  const all = eng.nearestFree(at(350, 250), 60, 1, { region: eng.regionAt(at(350, 250)) });
  assert.ok(same(all.at(-1), NOOK), "it comes last");
  const named = E.prepare(store({ spots: [{ name: "behind the crates", at: NOOK }] })).place({ at: "behind the crates" }, ROLES);
  assert.ok(same(named.points[0], NOOK), JSON.stringify(named));
  assert.ok(same(E.prepare(store()).place({ at: { x: NOOK.x, y: NOOK.y } }, ROLES).points[0], NOOK));
});

test("people spread through a room leave the nook empty while a square is open", () => {
  const map = { bounds: { x: 0, y: 0, w: 1000, h: 600 }, size: S, yards: 2, grid: { square: true }, marked: true, tokens: [],
    walls: [W(100, 100, 600, 100), W(600, 100, 600, 500), W(600, 500, 100, 500), W(100, 500, 100, 100)], solids: [{ name: "a shelf", poly: rect(390, 100, 20, 400) }],
    rooms: [{ name: "store", at: at(250, 250) }], areas: [], spots: [] };
  for (let seed = 1; seed <= 40; seed++) {
    const got = E.prepare(map).nearestFree(at(250, 250), 4, 1, { region: E.prepare(map).regionAt(at(250, 250)), spread: true, seed });
    assert.deepEqual([got.length, got.filter(p => p.x > 400)], [4, []], `seed ${seed}`);
  }
});

// a taproom with a round bar closed all the way round in its very middle, and two tables, one shut in by crates
const roundBar = () => ({
  bounds: { x: 0, y: 0, w: 1000, h: 1000 }, size: S, yards: 2, grid: { square: true }, marked: true, tokens: [],
  walls: [W(100, 100, 400, 100), W(400, 100, 500, 100, { id: "door", door: 1, ds: 1 }), W(500, 100, 900, 100), W(900, 100, 900, 900), W(900, 900, 100, 900), W(100, 900, 100, 100)],
  solids: [[320, 320, 360, 60], [320, 620, 360, 60], [320, 380, 60, 240], [620, 380, 60, 240]].map(b => ({ name: "the round bar", poly: rect(...b) })).concat(
    [{ name: "crates", poly: rect(100, 640, 220, 40) }, { name: "crates", poly: rect(300, 680, 40, 220) }, { name: "a table", poly: rect(215, 815, 70, 70) }, { name: "a table", poly: rect(815, 815, 70, 70) }]),
  rooms: [{ name: "taproom", at: at(500, 500) }], areas: [], ways: [{ name: "the lane", at: at(450, 50) }],
  spots: [{ name: "inside the bar", at: at(500, 500), kind: "bar-back", cap: 1 }, { name: "the shut table", at: at(250, 850), kind: "seat", seats: [at(250, 750), at(150, 850)] },
    { name: "the open table", at: at(850, 850), kind: "seat", seats: [at(750, 850), at(850, 750)] }]
});
const inBar = p => p.x > 380 && p.x < 620 && p.y > 380 && p.y < 620;

test("the middle of a room is not a spot somebody asked for: nobody is put inside a closed bar, but its barkeep", () => {
  for (const req of [{ n: 3 }, { role: "guard" }, { at: "taproom" }, { at: "taproom", n: 4, side: "neutral" }, { role: "patron", at: "taproom", n: 3, side: "neutral" }]) {
    const { points } = E.prepare(roundBar()).place(req, ROLES);
    assert.ok(points.length === (req.n ?? 1) && !points.some(inBar), `${JSON.stringify(req)}: ${JSON.stringify(points)}`);
  }
  for (const req of [{ role: "barkeep" }, { at: "inside the bar" }]) assert.ok(inBar(E.prepare(roundBar()).place(req, ROLES).points[0]), JSON.stringify(req));
});

test("nobody is seated at a table shut in by crates, unless it was asked for by name", () => {
  const shutIn = p => p.x < 300 && p.y > 680;
  const three = E.prepare(roundBar()).place({ role: "patron", n: 3, side: "neutral" }, ROLES).points;
  assert.deepEqual([three.length, three.filter(shutIn)], [3, []]);
  assert.ok(three.some(p => p.x > 700 && p.y > 700), `somebody at the open table: ${JSON.stringify(three)}`);
  assert.ok(shutIn(E.prepare(roundBar()).place({ at: "the shut table" }, ROLES).points[0]));
});

test("a river's far bank and a deck with its own way in are ground like any other, not a nook", () => {
  const map = { bounds: { x: 0, y: 0, w: 1000, h: 600 }, size: S, yards: 2, grid: { square: true }, walls: [], tokens: [], marked: true,
    solids: [{ name: "the river", poly: rect(600, 0, 100, 600) }], areas: [{ name: "the far bank", poly: rect(700, 0, 300, 600) }] };
  const p = E.prepare(map).nearestFree(at(695, 300), 1, 1)[0];
  assert.ok(p.x > 700, `the bank beside it, not the big one: ${JSON.stringify(p)}`);
});

test("whoever is placed in a crowded room can walk out of it (400 random casts)", () => {
  let rnd = 4242; const r = () => { rnd = (rnd * 1103515245 + 12345) & 0x7fffffff; return rnd / 0x7fffffff; };
  let placed = 0;
  for (let i = 0; i < 100; i++) {
    const base = store({ solids: [] }), solids = [];
    for (let k = 0; k < 7; k++) solids.push({ name: `crate ${k}`, poly: rect(100 + Math.floor(r() * 440), 190 + Math.floor(r() * 260), 30 + Math.floor(r() * 90), 30 + Math.floor(r() * 60)) });
    const map = { ...base, solids }, eng = E.prepare(map);
    const pts = eng.nearestFree(at(350, 250), 4, 1, { region: eng.regionAt(at(350, 250)), spread: i % 2 === 1, gap: 0, seed: i });
    const open = eng.nearestFree(at(350, 150), 60, 1, { region: eng.regionAt(at(350, 250)) }).filter(p => eng.route(p, at(350, 50), 1).ok);
    if (open.length < 4) continue;
    for (const p of pts) { placed++; const w = eng.route(p, at(350, 50), 1); assert.equal(w.ok, true, `map ${i}: put at ${p.x},${p.y}, ${w.why}`); assert.deepEqual(wrongSteps(map, w), [], `map ${i}`); }
  }
  assert.ok(placed > 200, `placed ${placed}`);
});
