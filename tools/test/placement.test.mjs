// Tests for the placement engine (dm-kit/foundry/placement.js), token placement Build 1, spec #2, brief
// project-files/briefs/token-placement.md ("How to check it worked"). A small made-up inn: a bar, two tables, a pen
// with two empty stalls and one painted occupied, a yard, a locked store room and three PCs.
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

const S = 100, O = 250;                                    // a square; the picture starts 250 px into the scene
const P = (x, y) => ({ x: O + x, y: O + y });
const rect = (x, y, w, h) => [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)];
let wid = 0;
const W = (x1, y1, x2, y2, more = {}) => ({ id: more.id ?? `w${wid++}`, c: [O + x1, O + y1, O + x2, O + y2], move: true, sight: true, door: 0, ds: 0, ...more });

// the inn: x 100..1300, y 100..900; the front door (open) at the bottom; the store room in the north-east corner,
// its door locked; a pen fenced at x 1600..2200, y 300..800 with a gap for a gate at its foot
function innWalls({ storeDs = 2 } = {}) {
  return [
    W(100, 100, 1300, 100), W(100, 100, 100, 900), W(1300, 100, 1300, 900),
    W(100, 900, 600, 900), W(600, 900, 700, 900, { id: "front", door: 1, ds: 1, name: "the front door" }), W(700, 900, 1300, 900),
    W(1000, 100, 1000, 400), W(1000, 400, 1100, 400), W(1100, 400, 1200, 400, { id: "store", door: 1, ds: storeDs, name: "the store room door" }), W(1200, 400, 1300, 400),
    W(1600, 300, 2200, 300, { sight: false }), W(1600, 300, 1600, 800, { sight: false }), W(2200, 300, 2200, 800, { sight: false }),
    W(1600, 800, 1800, 800, { sight: false }), W(1900, 800, 2200, 800, { sight: false })
  ];
}
const BAR = rect(200, 330, 500, 60);
const seatsOf = (cx, cy) => [P(cx - 60, cy - 90), P(cx + 60, cy - 90), P(cx - 60, cy + 90), P(cx + 60, cy + 90)];
const PCS = [
  { id: "pc1", name: "Gundrik", x: O + 650, y: O + 1000, w: 100, h: 100, pc: true },
  { id: "pc2", name: "Miri", x: O + 500, y: O + 800, w: 100, h: 100, pc: true },
  { id: "pc3", name: "Lambert", x: O + 900, y: O + 800, w: 100, h: 100, pc: true }
];
function inn({ tokens = PCS, marks = true, storeDs = 2, bar = true } = {}) {
  const m = {
    bounds: { x: O, y: O, w: 2400, h: 1600 }, size: S, yards: 2, walls: innWalls({ storeDs }), tokens: tokens.map(t => ({ ...t })),
    ways: [{ name: "outside the front door", at: P(650, 1000) }], marked: marks
  };
  if (!marks) return m;
  return {
    ...m,
    solids: [
      ...(bar ? [{ name: "the bar", poly: BAR }] : []),
      { name: "table", poly: rect(320, 610, 160, 80) }, { name: "table", poly: rect(770, 610, 160, 80) },
      { name: "a painted horse", poly: rect(2040, 340, 120, 160) }
    ],
    rooms: [{ name: "taproom", at: P(500, 600) }, { name: "store room", at: P(1150, 250) }],
    areas: [{ name: "pen", poly: rect(1610, 310, 580, 480) }, { name: "yard", poly: rect(0, 900, 2400, 700) }],
    spots: [
      ...(bar ? [{ name: "behind the bar", at: P(450, 220), kind: "bar-back", cap: 2 }] : []),
      { name: "west table", at: P(400, 650), kind: "seat", seats: seatsOf(400, 650) },
      { name: "east table", at: P(850, 650), kind: "seat", seats: seatsOf(850, 650) },
      { name: "stall 1", at: P(1700, 420), kind: "stall", size: 2 },
      { name: "stall 2", at: P(1900, 420), kind: "stall", size: 2 }
    ]
  };
}

// ---- an independent judge: not the engine's own free() ----
const segDist = (p, c) => {
  const [x1, y1, x2, y2] = c, dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, L ? ((p.x - x1) * dx + (p.y - y1) * dy) / L : 0));
  return Math.hypot(p.x - (x1 + t * dx), p.y - (y1 + t * dy));
};
const inside = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
const polyDist = (p, poly) => inside(p, poly) ? 0 : Math.min(...poly.map((a, i) => { const b = poly[(i + 1) % poly.length]; return segDist(p, [a.x, a.y, b.x, b.y]); }));
const cross = (p, q, a, b) => { const o = (u, v, w) => Math.sign((v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x)); return o(p, q, a) !== o(p, q, b) && o(a, b, p) !== o(a, b, q); };
function wrongs(map, p, size, others) {
  const r = size * S / 2, out = [];
  const B = map.bounds;
  if (p.x - r * 0.9 < B.x || p.y - r * 0.9 < B.y || p.x + r * 0.9 > B.x + B.w || p.y + r * 0.9 > B.y + B.h) out.push("off the map");
  for (const w of map.walls) if (!(w.door && w.ds === 1) && segDist(p, w.c) < r * 0.75) out.push("on a wall");
  for (const s of map.solids ?? []) if (polyDist(p, s.poly) < r * 0.5) out.push(`on ${s.name}`);
  for (const t of others) if (Math.hypot(p.x - t.x, p.y - t.y) < (r + t.r) * 0.8) out.push("on a token");
  return out;
}

test("1,000 random casts of mixed sizes: never on a wall, furniture, a token or off the map", () => {
  const roles = ["barkeep", "patron", "guard", "horse", "smith", "cook", "sleeper", "lookout", null];
  const ats = [null, null, "taproom", "yard", "pen", "behind the bar", "west table", { door: "the front door" }, "out of sight", [10, 12], [3, 3], "north edge", "centre", { near: "Miri" }, "store room"];
  let rnd = 12345;
  const r = () => { rnd = (rnd * 1103515245 + 12345) & 0x7fffffff; return rnd / 0x7fffffff; };
  let casts = 0, placed = 0, map, eng, others;
  const fresh = () => { map = inn({ storeDs: r() < 0.5 ? 2 : 1 }); eng = E.prepare(map); others = PCS.map(t => ({ ...t, r: 50 })); };
  fresh();
  for (let i = 0; i < 1000; i++) {
    if (i % 15 === 0) fresh();
    const size = [1, 1, 1, 2, 0.5, 3][Math.floor(r() * 6)], n = 1 + Math.floor(r() * 3);
    const req = { role: roles[Math.floor(r() * roles.length)], at: ats[Math.floor(r() * ats.length)], n, size, side: r() < 0.5 ? "neutral" : "hostile", pcs: PCS };
    if (!req.role) delete req.role;
    if (req.at == null) delete req.at;
    const res = eng.place(req, ROLES);
    casts++;
    if (res.error) continue;
    for (const p of res.points) {
      const bad = wrongs(map, p, size, others);
      assert.deepEqual(bad, [], `cast ${i} ${JSON.stringify(req)} put one at ${p.x},${p.y} (${p.words}): ${bad.join(", ")}`);
      const t = { id: `t${i}-${placed++}`, name: `T${i}`, x: p.x, y: p.y, w: size * S, h: size * S, mine: true };
      eng.addToken(t); others.push({ ...t, r: size * S / 2 });
    }
  }
  assert.equal(casts, 1000);
  assert.ok(placed > 500, `placed ${placed}`);
});

test("a barkeep goes behind the bar; a second too (cap 2); a third to the fallback, said so", () => {
  const eng = E.prepare(inn());
  const got = [];
  for (let i = 0; i < 3; i++) {
    const res = eng.place({ role: "innkeeper", n: 1 }, ROLES);
    assert.equal(res.points.length, 1);
    got.push(res);
    eng.addToken({ id: `b${i}`, name: `Barkeep ${i}`, x: res.points[0].x, y: res.points[0].y, w: 100, h: 100, mine: true });
  }
  for (const res of got.slice(0, 2)) {
    assert.match(res.points[0].words, /behind the bar/);
    assert.ok(res.points[0].y < O + 330, "between the bar and the back wall");
    assert.equal(res.note, "");
  }
  assert.match(got[2].note, /asked for behind the bar: all taken/);
  assert.match(got[2].points[0].words, /taproom/);
});

test("a map with no bar says so and gives a free point in the taproom", () => {
  const eng = E.prepare(inn({ bar: false }));
  const res = eng.place({ role: "barkeep" }, ROLES);
  assert.match(res.note, /asked for behind the bar: this map has no bar/);
  assert.equal(eng.room(res.points[0]), "taproom");
});

test("a horse too big for the stalls goes to the pen, and the note says the stalls are too small, not taken", () => {
  const map = inn();
  for (const sp of map.spots) if (sp.kind === "stall") delete sp.size;       // one-square stalls, as the keep has
  const eng = E.prepare(map);
  const res = eng.place({ role: "horse", n: 1, size: 2, side: "neutral" }, ROLES);
  assert.equal(res.points.length, 1);
  assert.ok(inside(res.points[0], map.areas[0].poly), "in the pen");
  assert.match(res.note, /asked for an empty stall: none big enough for a token 2 squares across/);
  assert.doesNotMatch(res.note, /all taken/);
});

test("three horses: two in the empty stalls, the third on the pen's open ground, said so", () => {
  const map = inn(), eng = E.prepare(map);
  const res = eng.place({ role: "horse", n: 3, size: 2, side: "neutral" }, ROLES);
  assert.equal(res.points.length, 3);
  const stalls = map.spots.filter(s => s.kind === "stall").map(s => s.at);
  for (const st of stalls) assert.ok(res.points.some(p => p.x === st.x && p.y === st.y), "each empty stall has a horse");
  const pen = map.areas[0].poly, third = res.points.find(p => !stalls.some(st => st.x === p.x && st.y === p.y));
  assert.ok(inside(third, pen), "the third is inside the pen");
  assert.match(res.note, /asked for an empty stall: all taken/);
  for (const p of res.points) {
    assert.ok(polyDist(p, map.solids[3].poly) >= 50, "none on the painted horse");
    assert.ok(inside(p, pen), "none outside the pen wall");
  }
});

test("a guard at a door stands beside it, not in it", () => {
  const map = inn(), eng = E.prepare(map);
  const res = eng.place({ role: "guard", at: { door: "the front door" } }, ROLES);
  const door = map.walls.find(w => w.id === "front");
  const p = res.points[0];
  const d = segDist(p, door.c);
  assert.ok(d >= 50 && d <= 160, `${d} px from the doorway`);
  assert.ok(!(p.x > O + 600 && p.x < O + 700 && Math.abs(p.y - (O + 900)) < 50), "not in the doorway");
  assert.match(res.points[0].words, /front door/);
  const two = eng.place({ role: "guard", n: 2 }, ROLES);               // no at: the way in
  for (const q of two.points) assert.ok(segDist(q, door.c) < 200);
});

test("six patrons spread: no two within a square and a half, none on a table", () => {
  const map = inn(), eng = E.prepare(map);
  const res = eng.place({ role: "patron", n: 6, side: "neutral" }, ROLES);
  assert.equal(res.points.length, 6);
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    const a = res.points[i], b = res.points[j];
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 150, `${a.words} and ${b.words} are too close`);
  }
  for (const p of res.points) for (const t of map.solids.slice(1, 3)) assert.ok(polyDist(p, t.poly) >= 25, "not on a table");
  assert.ok(res.points.filter(p => /table/.test(p.words)).length >= 2, "some sit at the tables");
});

const yardsOff = (p, t) => Math.hypot(p.x - t.x, p.y - t.y) / S * 2;
test("so many yards from somebody: open ground on their own side of a fence or a wall, in their sight, side by side (second practice night, #203)", () => {
  // Gundrik stands in the yard 4 yards west of the pen's fence: 8 yards east of him is inside it
  const at = { ...PCS[0], x: O + 1400, y: O + 600 }, map = inn({ tokens: [at] }), eng = E.prepare(map);
  const r = eng.place({ at: { near: "Gundrik", yards: 8 }, n: 2 }, ROLES);
  assert.equal(r.points.length, 2);
  for (const p of r.points) {
    assert.ok(Math.abs(yardsOff(p, at) - 8) <= 2, `${yardsOff(p, at)} yards`);
    assert.ok(!map.walls.some((w) => !(w.door && w.ds === 1) && cross(at, p, { x: w.c[0], y: w.c[1] }, { x: w.c[2], y: w.c[3] })), `a wall or a fence between: ${p.words}`);
    assert.match(p.words, /\d+ yards [a-z-]+ of Gundrik/);
  }
  assert.ok(Math.hypot(r.points[0].x - r.points[1].x, r.points[0].y - r.points[1].y) <= S * 2.1, "together");
  const south = eng.place({ at: { near: "Gundrik", yards: 8, side: "south" } }, ROLES).points[0];
  assert.ok(south.y - at.y > Math.abs(south.x - at.x), "to the south of him");
  const far = eng.place({ at: { near: "Gundrik", yards: 30, side: "north" } }, ROLES);
  assert.match(far.note, /no open ground 30 yards north of Gundrik, in their sight and with nothing between: \d+ yards north/);
  assert.match(eng.place({ at: { near: "Nobody", yards: 8 } }, ROLES).error, /no token called "Nobody"/);
});

test("out of sight: no clear line from any PC; with nowhere unseen it says so", () => {
  const map = inn(), eng = E.prepare(map);
  const res = eng.place({ at: "out of sight", n: 2, pcs: PCS }, ROLES);
  assert.equal(res.points.length, 2);
  const sightWalls = map.walls.filter(w => w.sight && !(w.door && w.ds === 1));
  for (const p of res.points) for (const pc of PCS) {
    const seen = !sightWalls.some(w => cross(pc, p, { x: w.c[0], y: w.c[1] }, { x: w.c[2], y: w.c[3] }));
    assert.ok(!seen, `${pc.name} can see ${p.words}`);
  }
  const open = E.prepare({ bounds: { x: 0, y: 0, w: 1200, h: 800 }, size: S, yards: 2, walls: [], tokens: PCS.map(t => ({ ...t, x: t.x - 200, y: t.y - 500 })) });
  const none = open.place({ at: "out of sight", pcs: open.tokens() }, ROLES);
  assert.match(none.error, /out of every PC's sight/);
});

test("route goes round the bar and through the open door; a locked door is named; force goes through", () => {
  const map = inn(), eng = E.prepare(map);
  const a = P(450, 220), b = P(650, 1150);
  const r = eng.route(a, b, 1);
  assert.equal(r.ok, true, r.why);
  assert.deepEqual(r.doors.map(d => d.id), ["front"]);
  for (let i = 1; i < r.path.length; i++) {
    const p = r.path[i - 1], q = r.path[i];
    for (let s = 0; s <= 20; s++) { const m = { x: p.x + (q.x - p.x) * s / 20, y: p.y + (q.y - p.y) * s / 20 }; assert.ok(!inside(m, BAR), "the path crosses the bar"); }
  }
  assert.ok(r.yards > 10 && r.yards < 40, `${r.yards} yards`);
  const lock = eng.route(P(500, 600), P(1150, 250), 1);
  assert.equal(lock.ok, false);
  assert.match(lock.why, /the store room door is locked/);
  assert.equal(lock.door.id, "store");
  const forced = eng.route(P(500, 600), P(1150, 250), 1, { throughClosed: true, key: true });
  assert.equal(forced.ok, true);
  assert.deepEqual(forced.doors.map(d => d.id), ["store"]);
  const shut = E.prepare(inn({ storeDs: 0 })).route(P(500, 600), P(1150, 250), 1);
  assert.match(shut.why, /the store room door is closed/);
  assert.equal(E.prepare(inn({ storeDs: 0 })).route(P(500, 600), P(1150, 250), 1, { throughClosed: true }).ok, true);
});

test("route: blockers and the walled-off case", () => {
  // a corridor one square and a half wide, a token standing in it
  const walls = [W(0, 300, 1000, 300), W(0, 450, 1000, 450)];
  const map = { bounds: { x: O, y: O, w: 1000, h: 800 }, size: S, yards: 2, walls, tokens: [{ id: "x", name: "Bruno", x: O + 500, y: O + 375, w: 100, h: 100 }] };
  const eng = E.prepare(map);
  const ok = eng.route(P(50, 375), P(950, 375), 1);
  assert.equal(ok.ok, true);
  const no = eng.route(P(50, 375), P(950, 375), 1, { blockers: ["x"] });
  assert.equal(no.ok, false);
  assert.match(no.why, /someone stands in the only way through/);
  const box = E.prepare({ bounds: { x: 0, y: 0, w: 1000, h: 1000 }, size: S, walls: [W(100, 100, 500, 100), W(500, 100, 500, 500), W(500, 500, 100, 500), W(100, 500, 100, 100)].map(w => ({ ...w, c: w.c.map(v => v - O) })) });
  assert.match(box.route({ x: 300, y: 300 }, { x: 800, y: 800 }).why, /walled off/);
});

test("a notice board half across a wall ends flat on one side of it; with no wall near it is refused", () => {
  const map = inn(), eng = E.prepare(map);
  const w = 300, depth = 100;
  const snap = eng.wallSnap(P(1300, 600), w, depth);               // on the inn's east wall
  assert.ok(!snap.error, snap.error);
  assert.equal(snap.rot % 180, 90);
  assert.ok(Math.abs(Math.abs(snap.x - (O + 1300)) - (depth / 2 + 2)) <= 1, `${snap.x}`);
  const body = E.boxPoly(snap.x, snap.y, w - 4, depth - 4, snap.rot);
  for (const wl of map.walls) {
    const [a, b] = [{ x: wl.c[0], y: wl.c[1] }, { x: wl.c[2], y: wl.c[3] }];
    assert.ok(!body.some((p, i) => E.segCross(p, body[(i + 1) % 4], a, b)), "the board crosses a wall");
  }
  const far = eng.wallSnap(P(2350, 1450), w, depth);
  assert.match(far.error, /no wall within 3 yards/);
  const nearDoor = eng.wallSnap(P(650, 880), w, depth);          // by the front door: slides off the doorway
  assert.ok(!nearDoor.error);
  assert.ok(nearDoor.x + w / 2 <= O + 600 + 2 || nearDoor.x - w / 2 >= O + 700 - 2, `over the door at ${nearDoor.x}`);
});

test("check finds a token on the bar, one in a wall, two stacked and one off the map; fix moves NPCs, never the PC", () => {
  const planted = [
    ...PCS,
    { id: "a", name: "On the bar", x: O + 450, y: O + 360, w: 100, h: 100, mine: true },
    { id: "b", name: "In the wall", x: O + 100, y: O + 600, w: 100, h: 100, mine: true },
    { id: "c", name: "Stacked one", x: O + 800, y: O + 500, w: 100, h: 100, mine: true },
    { id: "d", name: "Stacked two", x: O + 805, y: O + 505, w: 100, h: 100, mine: true },
    { id: "e", name: "Off the map", x: O - 300, y: O + 500, w: 100, h: 100, mine: true },
    { id: "f", name: "Dragged", x: O + 300, y: O + 360, w: 100, h: 100 },
    { id: "pcbar", name: "PC on the bar", x: O + 600, y: O + 360, w: 100, h: 100, pc: true }
  ];
  const eng = E.prepare(inn({ tokens: planted }));
  const f = eng.findings();
  const by = id => f.find(x => x.id === id)?.why ?? [];
  assert.ok(by("a").some(w => /on furniture \(the bar\)/.test(w)));
  assert.ok(by("b").includes("on a wall"));
  assert.ok(by("c").some(w => /on Stacked two/.test(w)) && by("d").some(w => /on Stacked one/.test(w)));
  assert.ok(by("e").includes("off the map"));
  assert.ok(by("pcbar").length > 0);
  assert.equal(by("pc2").length, 0);
  const res = eng.fix();
  const moved = new Set(res.moved.map(m => m.id));
  for (const id of ["a", "b", "e"]) assert.ok(moved.has(id), `${id} moved`);
  assert.ok(moved.has("c") || moved.has("d"));
  assert.ok(!moved.has("pcbar") && !moved.has("f"));
  assert.match(res.left.find(x => x.id === "pcbar").reason, /ask the player/);
  assert.match(res.left.find(x => x.id === "f").reason, /name it/);
  const pc = eng.tokens().find(t => t.id === "pcbar");
  assert.deepEqual([pc.x, pc.y], [O + 600, O + 360]);
  assert.equal(eng.room(eng.tokens().find(t => t.id === "a")), "taproom", "moved within its room");
  const after = eng.findings().map(x => x.id);
  for (const id of ["a", "b", "c", "d", "e"]) assert.ok(!after.includes(id), `${id} still wrong`);
  const named = eng.fix({ names: ["Dragged"] });
  assert.deepEqual(named.moved.map(m => m.id), ["f"]);
});

test("a prop across a wall or under a token is found", () => {
  const map = inn();
  map.props = [
    { id: "p1", kind: "notice-board", poly: E.boxPoly(O + 1300, O + 600, 300, 100, 0) },
    { id: "p2", kind: "barrel", poly: E.boxPoly(O + 500, O + 800, 60, 60, 0) },
    { id: "p3", kind: "rug", walk: true, poly: E.boxPoly(O + 900, O + 800, 200, 150, 0) }
  ];
  const f = E.prepare(map).findings();
  assert.ok(f.find(x => x.id === "p1").why.includes("across a wall"));
  assert.ok(f.find(x => x.id === "p2").why.some(w => /under Miri/.test(w)));
  assert.ok(!f.some(x => x.id === "p3"), "a rug under someone is fine");
});

test("a map with no marks still places by walls and says it is not marked", () => {
  const map = inn({ marks: false }), eng = E.prepare(map);
  const res = eng.place({ role: "barkeep" }, ROLES);
  assert.equal(res.points.length, 1);
  assert.match(res.note, /this map is not marked: furniture is not known/);
  assert.deepEqual(wrongs(map, res.points[0], 1, PCS.map(t => ({ ...t, r: 50 }))), []);
  const inRoom = eng.place({ n: 4, at: "centre" }, ROLES);
  assert.equal(inRoom.points.length, 4);
});

test("words: rooms named by marks, others by their neighbours; spots and doors", () => {
  const eng = E.prepare(inn());
  assert.equal(eng.describe(P(450, 220)), "behind the bar, taproom");
  assert.equal(eng.room(P(1150, 250)), "store room");
  assert.match(eng.describe(P(1900, 420)), /^in stall 2, pen/);
  assert.match(eng.describe(P(650, 820)), /taproom, by the front door/);
});

test("a named-in-play spot and an unknown role", () => {
  const eng = E.prepare(inn());
  eng.setPlayed([{ name: "the dark corner", at: P(200, 800) }]);
  const res = eng.place({ at: "the dark corner" }, ROLES);
  assert.ok(Math.hypot(res.points[0].x - (O + 200), res.points[0].y - (O + 800)) < 120);
  const odd = eng.place({ role: "juggler" }, ROLES);
  assert.match(odd.note, /no role "juggler"/);
  assert.equal(odd.points.length, 1);
  assert.match(eng.place({ at: "the cellar" }, ROLES).error, /no spot, room or way in called "the cellar"/);
});

test("marks in picture pixels become scene pixels", () => {
  const m = E.fromMarks({ rooms: [{ name: "hall", at: [10, 20] }], solid: [[0, 0, 10, 10], { poly: [[0, 0], [5, 0], [5, 5]] }, { box: [10, 10, 4, 2, 90], name: "bench" }],
    areas: [{ name: "yard", poly: [[0, 0], [1, 0], [1, 1]] }], spots: [{ name: "t", at: [1, 1], kind: "seat", seats: [[2, 2]] }] }, { x: 100, y: 200 }, 2);
  assert.deepEqual(m.rooms[0].at, { x: 120, y: 240 });
  assert.deepEqual(m.solids[0].poly[2], { x: 120, y: 220 });
  assert.equal(m.solids[2].name, "bench");
  assert.ok(Math.abs(m.solids[2].poly[0].x - 122) < 1e-9 && Math.abs(m.solids[2].poly[0].y - 216) < 1e-9);
  assert.deepEqual(m.spots[0].seats[0], { x: 104, y: 204 });
});

test("a cast of six on the inn stays well under a second", () => {
  const eng = E.prepare(inn());
  const t0 = performance.now();
  eng.place({ role: "patron", n: 6, side: "neutral" }, ROLES);
  assert.ok(performance.now() - t0 < 1000);
});

test("furniture that says what it is for makes its own stand spots (made and built maps)", () => {
  // one room 10 x 7 squares, its door in the south wall; a bar along the north wall, a round table, a bed, a hearth
  const walls = [W(0, 0, 1000, 0), W(0, 0, 0, 700), W(1000, 0, 1000, 700), W(0, 700, 450, 700), W(450, 700, 550, 700, { door: 1, ds: 0 }), W(550, 700, 1000, 700)];
  const eng = E.prepare({ bounds: { x: O, y: O, w: 1000, h: 700 }, size: S, walls, rooms: [{ name: "taproom", at: P(500, 400) }], marked: true,
    props: [{ id: "bar", kind: "bar", spot: "bar", poly: E.boxPoly(O + 500, O + 210, 500, 100, 0) },
      { id: "tbl", kind: "table-round", spot: "seat", poly: E.boxPoly(O + 300, O + 480, 200, 200, 0) },
      { id: "rug", kind: "rug", walk: true, poly: E.boxPoly(O + 750, O + 500, 300, 300, 0) }],
    solids: [{ name: "bed", spot: "bed", poly: E.boxPoly(O + 900, O + 500, 110, 200, 0) }] });
  const sp = eng.spots();
  const bar = sp.find(x => x.kind === "bar-back");
  assert.equal(bar.name, "behind the bar in the taproom");
  assert.ok(bar.at.y < O + 160, "on the wall side of the bar");
  assert.equal(sp.find(x => x.kind === "seat").seats.length, 4);
  const k = eng.place({ role: "barkeep" }, ROLES);
  assert.match(k.points[0].words, /behind the bar/);
  assert.equal(k.note, "");
  const s = eng.place({ role: "sleeper" }, ROLES);
  assert.deepEqual([s.points[0].x, s.points[0].y], [O + 900, O + 500]);
  assert.equal(eng.findings().length, 0);
});

test("review fixes: out of sight of a spot or a door, a gate that is a spot, plural -ies roles, open spots, big walkers", () => {
  const eng = E.prepare(inn());
  const a = eng.place({ at: "out of sight", of: "behind the bar", pcs: PCS }, ROLES);
  assert.ok(!a.error || /out of every PC's sight/.test(a.error));
  const b = eng.place({ at: "out of sight", of: "the store room door", pcs: PCS }, ROLES);
  assert.ok(!b.error || /out of every PC's sight/.test(b.error));
  const m = inn(); m.ways = []; m.spots.push({ name: "the gatepost", at: P(1850, 900) });
  const g = E.prepare(m).place({ role: "guard" }, ROLES);
  assert.equal(g.points.length, 1);
  const p = E.prepare(inn()).place({ role: "ponies", n: 2, size: 2, side: "neutral" }, ROLES);
  assert.doesNotMatch(p.note, /no role/);
  assert.ok(p.points.every(q => inside(q, rect(1610, 310, 580, 480))), "ponies in the pen");
  const m2 = inn(); m2.spots.push({ name: "the yard middle", at: P(1200, 1300) });
  const y = E.prepare(m2).place({ at: "the yard middle", n: 4 }, ROLES);
  assert.equal(y.points.length, 4);
  assert.doesNotMatch(y.note, /room for/);
  // a two-square horse cannot walk through a one-square door; a person can
  const e2 = E.prepare(inn());
  assert.equal(e2.route(P(500, 600), P(650, 1150), 1).ok, true);
  assert.equal(e2.route(P(500, 600), P(650, 1150), 2).ok, false);
});

test("a spot drawn just outside a wall places on its own side, never through the wall (PC step 2026-11-26)", () => {
  const map = inn();
  map.spots.push({ name: "outside the east door", at: P(1305, 600), kind: "door-out", cap: 2 });
  const eng = E.prepare(map);
  const res = eng.place({ at: "outside the east door", n: 2 }, ROLES);
  assert.equal(res.points.length, 2, JSON.stringify(res));
  for (const q of res.points) {
    assert.ok(q.x > O + 1300, `east of the inn's east wall: ${JSON.stringify(q)}`);
    assert.deepEqual(wrongs(map, q, 1, []), []);
  }
});

test("the way in's fallback stands on the way in's side of its door; big tokens never overlap (PC step 2026-11-26)", () => {
  const map = inn(), eng = E.prepare(map);
  const res = eng.place({ role: "pedlar", n: 2 }, ROLES);
  assert.equal(res.points.length, 2, JSON.stringify(res));
  for (const q of res.points) assert.ok(q.y > O + 900, `outside, by the way in: ${JSON.stringify(q)}`);
  const horses = eng.place({ at: "pen", n: 2, size: 2 }, ROLES).points;
  assert.equal(horses.length, 2);
  assert.ok(Math.hypot(horses[0].x - horses[1].x, horses[0].y - horses[1].y) >= 2 * S * 0.98, JSON.stringify(horses));
  for (const q of horses) for (const w of map.walls) assert.ok(segDist(q, w.c) >= S * 0.95, `clear of the pen fence: ${JSON.stringify(q)}`);
});

test("tokens are squares: two big ones placed one at a time never overlap as boxes (PC step 2026-11-26)", () => {
  const map = inn(), eng = E.prepare(map);
  const a = eng.place({ at: "pen", n: 1, size: 2 }, ROLES).points[0];
  eng.addToken({ id: "h1", name: "Horse", x: a.x, y: a.y, w: 2 * S, h: 2 * S, mine: true });
  for (let i = 2; i <= 3; i++) {
    const b = eng.place({ at: "pen", n: 1, size: 2 }, ROLES).points[0];
    assert.ok(b, "placed");
    for (const t of eng.tokens()) assert.ok(Math.abs(b.x - t.x) >= 2 * S * 0.98 || Math.abs(b.y - t.y) >= 2 * S * 0.98, `box overlap with ${t.name}: ${JSON.stringify([b, t])}`);
    eng.addToken({ id: `h${i}`, name: "Horse", x: b.x, y: b.y, w: 2 * S, h: 2 * S, mine: true });
  }
});

test("a walled-round shape with no door (a rock, a roof, a tree's trunk) is never the place to put people (Build 2)", () => {
  // open ground with a big rock outlined by walls and no door in it, as the Racooze and town maps have them
  const rock = [W(800, 400, 1600, 400), W(1600, 400, 1600, 1100), W(1600, 1100, 800, 1100), W(800, 1100, 800, 400)];
  const map = { bounds: { x: O, y: O, w: 2400, h: 1600 }, size: S, yards: 2, walls: rock, tokens: [], marked: true };
  const eng = E.prepare(map);
  const r = eng.place({ role: "patron", n: 3, side: "neutral", seed: 7 }, ROLES);
  assert.equal(r.points.length, 3);
  for (const p of r.points) assert.ok(!(p.x > O + 800 && p.x < O + 1600 && p.y > O + 400 && p.y < O + 1100), `${p.x},${p.y} is inside the rock`);
  // a room with a door is still the biggest room indoors
  const hut = [W(200, 200, 600, 200), W(600, 200, 600, 600), W(600, 600, 450, 600), W(450, 600, 350, 600, { door: 1, ds: 0 }), W(350, 600, 200, 600), W(200, 600, 200, 200)];
  const eng2 = E.prepare({ ...map, walls: [...rock, ...hut] });
  const p2 = eng2.place({ role: "patron", n: 1, side: "neutral", seed: 7 }, ROLES).points[0];
  assert.ok(p2.x > O + 200 && p2.x < O + 600 && p2.y > O + 200 && p2.y < O + 600, `${p2.x},${p2.y} is not in the hut`);
});

test("the biggest room that is all furniture (the yard below an upper floor) gives way to the next room (Build 2)", () => {
  // a big fenced yard with a gate, all of it marked solid (it is the ground below), and a small room with a door
  const yard = [W(1000, 100, 2300, 100), W(2300, 100, 2300, 1500), W(2300, 1500, 1700, 1500), W(1700, 1500, 1600, 1500, { door: 1, ds: 0 }),
    W(1600, 1500, 1000, 1500), W(1000, 1500, 1000, 100)];
  const room = [W(200, 200, 600, 200), W(600, 200, 600, 600), W(600, 600, 450, 600), W(450, 600, 350, 600, { door: 1, ds: 0 }), W(350, 600, 200, 600), W(200, 600, 200, 200)];
  const map = { bounds: { x: O, y: O, w: 2400, h: 1600 }, size: S, yards: 2, walls: [...yard, ...room], tokens: [], marked: true,
    solids: [{ name: "the ground below", poly: rect(1000, 100, 1300, 1400) }] };
  const eng = E.prepare(map);
  const r = eng.place({ role: "barkeep", n: 1, side: "neutral", seed: 7 }, ROLES);
  assert.equal(r.points.length, 1, r.note);
  const p = r.points[0];
  assert.ok(p.x > O + 200 && p.x < O + 600 && p.y > O + 200 && p.y < O + 600, `${p.x},${p.y} is not in the room`);
});

test("a lookout with no high ground stands at a marked window (Build 2: windows are marked as spots)", () => {
  const map = inn(), eng0 = E.prepare(map);
  assert.ok(!eng0.place({ role: "lookout", n: 1, side: "neutral", seed: 7 }, ROLES).points[0]?.words?.includes("window"));
  const eng = E.prepare({ ...map, spots: [...map.spots, { name: "the east window", at: P(1350, 650), kind: "window" }] });
  const r = eng.place({ role: "lookout", n: 1, side: "neutral", seed: 7 }, ROLES);
  assert.equal(r.points.length, 1, r.note);
  assert.ok(Math.hypot(r.points[0].x - (O + 1350), r.points[0].y - (O + 650)) < S * 1.5, `${JSON.stringify(r.points[0])} is not at the window`);
});

test("a horse two squares across stands with its body in an area, not across the edge of a narrow one (PC step 2026-11-28)", () => {
  // the keep: no Foundry walls, a pen one square wide beside the stables, a yard below
  const map = { bounds: { x: O, y: O, w: 2400, h: 1600 }, size: S, yards: 2, walls: [], tokens: [], marked: true,
    areas: [{ name: "pen", poly: rect(1200, 100, 100, 500) }, { name: "yard", poly: rect(200, 800, 1400, 600) }] };
  const eng = E.prepare(map);
  const big = eng.place({ role: "horse", n: 2, size: 2, side: "neutral", seed: 7 }, ROLES);
  assert.equal(big.points.length, 2, big.note);
  for (const p of big.points) {
    assert.ok(!inside(p, map.areas[0].poly), `${p.x},${p.y}: a big horse in the one-square pen`);
    assert.ok(inside(p, map.areas[1].poly) && polyDist(p, rect(260, 860, 1280, 480)) === 0, `${p.x},${p.y}: body (all but a rim of 0.4 of its half width) not inside the yard`);
  }
  const small = eng.place({ role: "horse", n: 1, size: 1, side: "neutral", seed: 7 }, ROLES);
  assert.ok(inside(small.points[0], map.areas[0].poly), "a one-square pony still fits the pen");
});

test("a wall painted on a scene with no walls, marked solid with wall: kept clear as a wall, a bed on it too, found as on a wall (Build 2)", () => {
  // the keep: stone walls drawn on the art, none in the scene; a bed drawn against the painted wall
  const paint = { name: "the hall wall", wall: true, poly: rect(1000, 0, 20, 1600) };
  const map = { bounds: { x: O, y: O, w: 2400, h: 1600 }, size: S, yards: 2, walls: [], marked: true,
    tokens: [{ id: "x", name: "Leaning in", x: O + 1010, y: O + 300, w: 100, h: 100, mine: true },
      { id: "y", name: "By the table", x: O + 400, y: O + 300, w: 100, h: 100, mine: true }],
    solids: [paint, { name: "table", poly: rect(300, 340, 200, 80) }],
    spots: [{ name: "the bed by the wall", at: P(1010, 800), kind: "bed" }, { name: "the far bed", at: P(1600, 800), kind: "bed" }] };
  const eng = E.prepare(map);
  const f = eng.findings(), by = id => f.find(z => z.id === id)?.why ?? [];
  assert.ok(by("x").includes("on a wall"), JSON.stringify(f));
  assert.ok(!by("x").some(w => /furniture/.test(w)), "a painted wall is not furniture");
  assert.deepEqual(by("y"), [], "a chair's distance from a table is fine");
  const bed = eng.place({ role: "sleeper", n: 1, side: "neutral", seed: 7 }, ROLES);
  assert.equal(bed.points.length, 1, bed.note);
  assert.ok(Math.abs(bed.points[0].x - (O + 1010)) >= 50, `${JSON.stringify(bed.points[0])} is on the painted wall`);
  const many = eng.place({ role: "patron", n: 8, side: "neutral", seed: 7 }, ROLES);
  for (const p of many.points) assert.ok(polyDist(p, paint.poly) >= 45, `${p.x},${p.y} stands on the painted wall`);
  // in the catalogue's picture pixels the flag rides through fromMarks
  const fm = E.fromMarks({ solid: [{ poly: [[0, 0], [20, 0], [20, 100], [0, 100]], name: "w", wall: true }] });
  assert.equal(fm.solids[0].wall, true);
});

// ---------- square grid build (2026-11-30, spec #83, brief project-files/briefs/square-grid.md part C) ----------
const sqInn = more => ({ ...inn(more), grid: { square: true } });
const onSquare = (p, size, ox = O, oy = O) => {
  const h = Math.max(1, Math.round(size)) * S / 2;
  return Math.abs(((p.x - h - ox) % S + S) % S) < 1e-6 && Math.abs(((p.y - h - oy) % S + S) % S) < 1e-6;
};

test("square map: 600 random casts land each token where Foundry snaps it, on a free square", () => {
  const roles = ["barkeep", "patron", "guard", "horse", "smith", "sleeper", "lookout", null];
  const ats = [null, "taproom", "yard", "pen", "behind the bar", "west table", { door: "the front door" }, "out of sight", [10, 12], [3, 3], "centre", { near: "Miri" }, "store room"];
  let rnd = 777;
  const r = () => { rnd = (rnd * 1103515245 + 12345) & 0x7fffffff; return rnd / 0x7fffffff; };
  let placed = 0, map, eng, others;
  const fresh = () => { map = sqInn({ storeDs: r() < 0.5 ? 2 : 1 }); eng = E.prepare(map); others = PCS.map(t => ({ ...t, r: 50 })); };
  fresh();
  for (let i = 0; i < 600; i++) {
    if (i % 15 === 0) fresh();
    const size = [1, 1, 1, 2, 3][Math.floor(r() * 5)], n = 1 + Math.floor(r() * 3);
    const req = { role: roles[Math.floor(r() * roles.length)], at: ats[Math.floor(r() * ats.length)], n, size, side: r() < 0.5 ? "neutral" : "hostile", pcs: PCS };
    if (!req.role) delete req.role;
    if (req.at == null) delete req.at;
    const res = eng.place(req, ROLES);
    if (res.error) continue;
    for (const p of res.points) {
      assert.ok(onSquare(p, size), `cast ${i} ${JSON.stringify(req)}: ${p.x},${p.y} is not on the squares for size ${size}`);
      assert.deepEqual(eng.free(p, size), [], `cast ${i}: ${p.x},${p.y} not free`);
      const bad = wrongs(map, p, size, others);
      assert.deepEqual(bad, [], `cast ${i} ${JSON.stringify(req)} put one at ${p.x},${p.y}: ${bad.join(", ")}`);
      const t = { id: `t${i}-${placed++}`, name: `T${i}`, x: p.x, y: p.y, w: size * S, h: size * S, mine: true };
      eng.addToken(t); others.push({ ...t, r: size * S / 2 });
    }
  }
  assert.ok(placed > 300, `placed ${placed}`);
});

test("square map: nearestFree and unseen give square centres; a two-square token's centre is on a crossing", () => {
  const eng = E.prepare(sqInn());
  for (const p of eng.nearestFree(P(433, 617), 8, 1, {})) { assert.ok(onSquare(p, 1), `${p.x},${p.y}`); assert.deepEqual(eng.free(p, 1), []); }
  for (const p of eng.nearestFree(P(1840, 1200), 4, 2, {})) {
    assert.ok(onSquare(p, 2), `${p.x},${p.y}`);
    assert.equal((p.x - O) % S, 0, "a two-square token's centre is on a line"); assert.equal((p.y - O) % S, 0);
  }
  for (const p of eng.unseen(PCS, { n: 3 })) assert.ok(onSquare(p, 1), `${p.x},${p.y}`);
  assert.deepEqual(eng.snap(P(433, 617), 1), P(450, 650));
  assert.deepEqual(eng.snap(P(433, 617), 2), P(400, 600));
  assert.equal(eng.square, true);
});

test("square map: a seat or a spot off the squares ends on the nearest free square; a route ends where it was sent", () => {
  const eng = E.prepare(sqInn());
  const res = eng.place({ at: "west table", n: 4 }, ROLES);
  assert.equal(res.points.length, 4);
  const keys = new Set(res.points.map(p => `${p.x},${p.y}`));
  assert.equal(keys.size, 4, "four different squares");
  for (const p of res.points) assert.ok(onSquare(p, 1));
  const to = eng.place({ role: "barkeep" }, ROLES).points[0];
  const r = eng.route(P(650, 1150), to, 1);
  assert.equal(r.ok, true, r.why);
  assert.deepEqual(r.path.at(-1), { x: to.x, y: to.y });
});

test("square map whose lines start at the canvas corner, not the picture's: snapping follows the grid's own origin", () => {
  const map = { ...inn(), grid: { square: true, x: 0, y: 0 } };   // picture corner 250: the squares are 50 px off it
  const eng = E.prepare(map);
  const pts = eng.place({ at: "taproom", n: 5 }, ROLES).points;
  for (const p of pts) assert.ok(onSquare(p, 1, 0, 0), `${p.x},${p.y}`);
});

test("square map with walls drawn a little off the lines (a ready map): a one-square corridor still takes a token", () => {
  // corridor between y 312 and 412 in the picture: the walls sit 12 px off the squares' lines
  const walls = [W(0, 312, 1000, 312), W(0, 412, 1000, 412)];
  const eng = E.prepare({ bounds: { x: O, y: O, w: 1000, h: 800 }, size: S, yards: 2, walls, tokens: [], grid: { square: true } });
  const p = eng.place({ at: [10, 7.25] }, ROLES).points[0];
  assert.ok(p, "placed");
  assert.equal(p.y, O + 350, `in the corridor's squares row: ${p.y}`);
});

test("gridless map: the same calls give exactly what they gave before (snap is the point itself)", () => {
  const a = E.prepare(inn()), b = E.prepare({ ...inn(), grid: { square: false } });
  assert.deepEqual(a.place({ at: "taproom", n: 4 }, ROLES), b.place({ at: "taproom", n: 4 }, ROLES));
  assert.deepEqual(a.snap(P(433, 617), 1), P(433, 617));
  assert.equal(a.square, false);
});
