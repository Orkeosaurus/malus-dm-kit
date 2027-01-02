// Token and prop placement (token placement Build 1, 2026-11-26; brief project-files/briefs/token-placement.md,
// spec issue #2). Tokens and props land where the story and the picture say they are, on any map: the innkeeper
// behind the bar, horses in the pen, a guard beside the door, a notice board flat on a wall. Nothing stands on a
// wall, on furniture, on another token or off the map.
//
// A PURE engine: plain data in, plain data out, no Foundry. scene-maker.js loads it the way it loads
// scene-maker-dungeon.js (fetch, then new Function) and hands it a scene as data; tools/test/placement.test.mjs
// proves it in node. GENERIC: it knows no campaign, adventure or map. What a map holds comes from its marks
// (map-catalogue.json, or written by make and build) and from the scene's own walls, doors, tokens and props.
//
// Units: scene pixels. A point is a token's CENTRE. `size` is a token's width in squares.
//
//   const P = MalusPlacement.prepare(map)       map: see prepare() below
//   P.free(p, size)            -> [] when a token of that size can stand there, else the reasons
//   P.room(p)                  -> the room's name (marks name rooms; others get words from their neighbours)
//   P.describe(p)              -> "behind the bar, taproom"
//   P.nearestFree(anchor, n, size, opts)  -> n points, nearest first (spread: through the area instead)
//   P.unseen(from[], opts)     -> points no `from` point can see
//   P.route(a, b, size, opts)  -> { ok, path, yards, doors } | { ok: false, why, doors? }   the roomy way, else squeezing
//                                past furniture or through a narrow door; never through furniture, water or a wall
//   P.wallSnap(p, w, depth)    -> { x, y, rot, wall } flat against the nearest wall | { error }
//   P.findings()               -> every token (and prop) in a wrong place, with why
//   P.place(req, roles)        -> the points for a cast or a move: { points: [{x, y, words}], note, error }
//   P.snap(p, size)            -> where a token of that size centred near p sits on the squares (p itself on a gridless map)
//   P.inNook(p, size)          -> true when p is in a nook furniture closes off from the rest of its room (nobody is put
//                                there while the room has open floor, unless it was asked for: boxed in, #134)
//   P.stacks()                 -> every pair of tokens stacked on one square
//   P.unstack(o)               -> the plan that clears them: which NPC steps where, who is only told (a PC is never moved)
//
// Two tokens never share a square (token stacking, 2026-12-13; brief project-files/briefs/token-stacking.md, spec
// #106). The rule lives here once, as the pure functions takesSquare, mayShare, stacked and stackPlan below; the
// engine's free(), the Scene Maker's unstack and the narrator module's stack.js (every window) all use them.
//
// Square maps (square grid build, 2026-11-30; brief project-files/briefs/square-grid.md, spec #83): with map.grid
// {square: true, x, y} every point place, nearestFree and unseen return is where Foundry snaps a token of that size (a
// square's centre; a two-square token's corner on a crossing) and passes free. Props are never snapped. A gridless map
// is placed exactly as before.

(function (root) {
"use strict";

const OPEN = 1, LOCKED = 2;                  // Foundry's door states: 0 closed, 1 open, 2 locked
const lc = s => String(s ?? "").trim().toLowerCase();
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const PREP = /^(by|behind|at|in|on|outside|inside|near|beside|under|before|against|round|around|next to)\b/;

// ---------- geometry ----------
function segDist(p, c) {
  const [x1, y1, x2, y2] = c, dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
  let t = L ? ((p.x - x1) * dx + (p.y - y1) * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (x1 + t * dx), p.y - (y1 + t * dy));
}
// do segments p-q and a-b cross (touching counts)?
function segCross(p, q, a, b) {
  const o = (u, v, w) => { const s = (v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x); return Math.abs(s) < 1e-9 ? 0 : Math.sign(s); };
  const on = (u, v, w) => Math.min(u.x, v.x) - 1e-9 <= w.x && w.x <= Math.max(u.x, v.x) + 1e-9 && Math.min(u.y, v.y) - 1e-9 <= w.y && w.y <= Math.max(u.y, v.y) + 1e-9;
  const o1 = o(p, q, a), o2 = o(p, q, b), o3 = o(a, b, p), o4 = o(a, b, q);
  if (o1 !== o2 && o3 !== o4) return true;
  return (o1 === 0 && on(p, q, a)) || (o2 === 0 && on(p, q, b)) || (o3 === 0 && on(a, b, p)) || (o4 === 0 && on(a, b, q));
}
// do p-q and a-b cross properly (not just touch at an end)?
function segCrossStrict(p, q, a, b) {
  const s = (u, v, w) => (v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x);
  const d1 = s(a, b, p), d2 = s(a, b, q), d3 = s(p, q, a), d4 = s(p, q, b);
  return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
}
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const wallPts = c => [{ x: c[0], y: c[1] }, { x: c[2], y: c[3] }];
function inPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
// 0 inside the polygon, else the distance to its edge
function polyDist(p, poly) {
  if (inPoly(p, poly)) return 0;
  return edgeDist(p, poly);
}
// distance from p to the nearest edge of poly, inside or out
function edgeDist(p, poly) {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) d = Math.min(d, segDist(p, [poly[j].x, poly[j].y, poly[i].x, poly[i].y]));
  return d;
}
// does a token of radius r centred on p stand in an area? One square or less: its centre in it. A bigger one (a horse
// two squares across): its body too, all but a rim of 0.4 r (the keep's pen, one square wide, took a horse that stood
// mostly on the wall beside it: token placement Build 2's PC step, 2026-11-28)
function standsIn(p, poly, r, S) {
  if (!inPoly(p, poly)) return false;
  return r <= S / 2 + 1e-9 || edgeDist(p, poly) >= r * 0.6;
}
// a rectangle w x h centred on (x, y), turned by rot degrees, as four corners
function boxPoly(x, y, w, h, rot = 0) {
  const r = rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([u, v]) => ({ x: x + u * c - v * s, y: y + u * s + v * c }));
}
function polyHitsSeg(poly, c) {
  const [a, b] = wallPts(c);
  if (inPoly(a, poly) || inPoly(b, poly)) return true;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if (segCross(poly[j], poly[i], a, b)) return true;
  return false;
}
const polyCentre = poly => ({ x: poly.reduce((s, p) => s + p.x, 0) / poly.length, y: poly.reduce((s, p) => s + p.y, 0) / poly.length });
function shrinkPoly(poly, k) {
  const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length, cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
  return poly.map(p => ({ x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k }));
}
const DIRS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
function compass(from, to) {     // y grows southward
  const a = Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI;
  return DIRS[((Math.round(a / 45) % 8) + 8) % 8];
}
// a seeded shuffle, so a spread is the same every time for the same request
function shuffled(list, seed) {
  let s = (seed >>> 0) || 1;
  const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
function hash(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

// ---------- two tokens never share a square (token stacking, #106) ----------
// A token here: {id, name, x, y (its CENTRE), w, h (pixels), pc?, hidden?, gone?, body?, vehicle?, rides?: <token id>,
// up?: in the air (an elevation above 0), aboard?: <the vehicle's token it is aboard>, fixed?: in harness to a vehicle or at
// its handles (#131), so it stands where that has it}.
// A grid: {square: true, size, x?, y?} (where the lines cross), or null on a map with no squares.
// A token takes its square unless it has gone out (it stands nowhere) or is a dead foe's body. A player character who
// is down still takes theirs.
const takesSquare = t => !!t && !t.gone && !(t.body && !t.pc);
// Only a rider and its mount, someone on a cart, coach or boat (a vehicle's token), people aboard one vehicle, or a
// token in the air over one on the ground (mounts and skycraft #111, Build 3) may share.
const mayShare = (a, b) => (!!a.vehicle !== !!b.vehicle) || (!!a.up !== !!b.up) || (a.aboard != null && a.aboard === b.aboard) ||
  (a.rides != null && a.rides === b.id) || (b.rides != null && b.rides === a.id);
// A rider stands on every square of its mount (mounts #111, Build 1): each token whose `rides` names a token in the list
// takes that mount's box, so reach, stacking and a drop measure from the mount's squares. moved: the id of a token
// judged at a new place (a drop still to come); when that is the rider, the pair is where the rider's corner goes (its
// mount follows it there, at the system's seat).
function pairUp(tokens, moved = null) {
  const byId = new Map((tokens ?? []).map(t => [t.id, t]));
  return (tokens ?? []).map(t => {
    const m = t.rides != null ? byId.get(t.rides) : null;
    if (!m || m === t) return t;
    const S = Number(m.w) || 100, H = Number(m.h) || S;
    if (t.id === moved) {
      const left = Number(t.x) - (Number(t.w) || S) / 2, top = Number(t.y) - (Number(t.h) || H) / 2;
      return { ...t, x: left + S / 2, y: top + H / 2, w: S, h: H };
    }
    return { ...t, x: Number(m.x), y: Number(m.y), w: S, h: H };
  });
}
// the squares a token's box covers; a token smaller than a square takes the whole square it stands in
function squaresOf(t, grid) {
  const S = Number(grid.size) || 100, gx = Number(grid.x ?? 0), gy = Number(grid.y ?? 0);
  const w = Number(t.w) || S, h = Number(t.h) || S;
  // along each axis: the squares its box covers, or for one narrower than a square the square its centre is in
  const span = (c, len, g) => (len < S - 1 ? [Math.floor((c - g) / S), Math.floor((c - g) / S)]
    : [Math.floor((c - len / 2 - g) / S + 0.02), Math.max(Math.floor((c - len / 2 - g) / S + 0.02), Math.ceil((c + len / 2 - g) / S - 0.02) - 1)]);
  const [i0, i1] = span(t.x, w, gx), [j0, j1] = span(t.y, h, gy);
  const out = [];
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) out.push(`${i},${j}`);
  return out;
}
// Stacked: they share a square. With no squares: the centres are closer than 0.6 of the two half widths added (the
// Scene Maker check's measure).
function stacked(a, b, grid) {
  if (!a || !b || a === b || (a.id != null && a.id === b.id)) return false;
  if (!takesSquare(a) || !takesSquare(b) || mayShare(a, b)) return false;
  if (grid?.square) { const A = new Set(squaresOf(a, grid)); return squaresOf(b, grid).some(k => A.has(k)); }
  const r = t => Math.max(Number(t.w) || 100, Number(t.h) || 100) / 2;
  return dist(a, b) < (r(a) + r(b)) * 0.6;
}
// held by a vehicle: aboard it, in its harness or at its handles. It stands where the vehicle has it
const held = t => !!t.fixed || t.aboard != null;
// Who steps aside when a and b are stacked. arrived: the ids that just came (the later of two NPCs steps); showing: the
// ids of hidden NPCs about to be shown (they count as seen). Code never moves a player character, and never one held by
// a vehicle: the other steps aside, or nobody does.
//   -> {kind: "held"}                      both held by a vehicle: nobody moves, nobody is told
//      {kind: "pcs"}                       two PCs (or a PC and one held): nobody moves, both are told
//      {kind: "hidden", pc, npc}           a PC on a hidden NPC: nobody moves until it is shown
//      {kind: "npc", step, on}             the NPC `step` moves off `on`
function stackPlan(a, b, arrived = [], showing = []) {
  const hid = t => !!t.hidden && !showing.includes(t.id);
  if (held(a) && held(b)) return { kind: "held", a, b };
  if (a.pc && b.pc) return { kind: "pcs", a, b };
  if (a.pc || b.pc) {
    const pc = a.pc ? a : b, npc = a.pc ? b : a;
    return held(npc) ? { kind: "pcs", a, b } : hid(npc) ? { kind: "hidden", pc, npc } : { kind: "npc", step: npc, on: pc };
  }
  const step = held(a) || held(b) ? (held(a) ? b : a) : arrived.includes(a.id) && !arrived.includes(b.id) ? a : b;
  return { kind: "npc", step, on: step === a ? b : a };
}

// ---------- the map ----------
// map = {
//   bounds: {x, y, w, h}            the scene's picture in scene pixels (sceneX, sceneY, sceneWidth, sceneHeight)
//   size: 100, yards: 2             pixels and yards a square
//   walls:  [{id, c: [x1, y1, x2, y2], move, sight, door, ds, name?, group?}]   move/sight: true when they block
//   solids: [{poly: [{x, y}], name?, wall?}]   furniture nobody stands on (marks, a made map's things, prop tiles);
//                                        wall: a wall painted on a map whose scene has no wall there, kept clear as a wall
//   props:  [{id, kind, poly, walk?, mount?, group?, name?}]   prop tiles, for findings (and solids unless walk)
//   tokens: [{id, name, x, y, w, h, pc?, mine?, hidden?, body?, vehicle?, rides?}]   x, y the centre; w, h in pixels;
//                                        body: a dead foe (takes no square); vehicle: a cart, coach or boat; rides: its mount's id
//   rooms:  [{name, at: {x, y}}]    one point inside each enclosed room worth naming
//   areas:  [{name, poly}]          named open ground (first match wins)
//   spots:  [{name, at, kind?, cap?, size?, seats?: [{x, y}]}]
//   ways:   [{name, at}]            ways in
//   marked: true when the map's furniture is known
//   grid:   {square: true, x?, y?}  a square grid of `size` px whose lines cross at x, y (default the picture's corner;
//                                   Foundry's own: the canvas corner, 0, 0)
// }
function prepare(map) {
  const B = map.bounds, S = Number(map.size) || 100, YD = Number(map.yards) || 2;
  const cs = S / 4, nx = Math.max(1, Math.ceil(B.w / cs)), ny = Math.max(1, Math.ceil(B.h / cs)), N = nx * ny;
  const cell = (x, y) => { const i = Math.floor((x - B.x) / cs), j = Math.floor((y - B.y) / cs); return (i < 0 || j < 0 || i >= nx || j >= ny) ? -1 : j * nx + i; };
  const centre = k => ({ x: B.x + ((k % nx) + 0.5) * cs, y: B.y + (Math.floor(k / nx) + 0.5) * cs });
  const P = { bounds: B, size: S, yards: YD, marked: !!map.marked };
  // ---- the squares (square grid build): a token's corner on a crossing, the way Foundry snaps it ----
  const SQ = !!map.grid?.square, GX = Number(map.grid?.x ?? B.x), GY = Number(map.grid?.y ?? B.y);
  const snap = (p, size = 1, tall = size) => {          // tall: a token's height in squares, when not its width
    if (!SQ) return { x: p.x, y: p.y };
    const hw = Math.max(1, Math.round(Number(size) || 1)) * S / 2, hh = Math.max(1, Math.round(Number(tall) || 1)) * S / 2;
    return { x: GX + Math.round((p.x - hw - GX) / S) * S + hw, y: GY + Math.round((p.y - hh - GY) / S) * S + hh };
  };
  P.square = SQ;

  const walls = (map.walls ?? []).map((w, idx) => ({ idx, id: w.id ?? `w${idx}`, c: w.c.map(Number), move: w.move !== false, sight: w.sight !== false,
    door: Number(w.door) || 0, ds: Number(w.ds) || 0, name: w.name ?? null, group: w.group ?? null }));
  const feet = w => w.move && !(w.door && w.ds === OPEN);
  const props = (map.props ?? []).map(p => ({ ...p, poly: p.poly.map(q => ({ x: q.x, y: q.y })) }));
  const solids = [...(map.solids ?? []).filter(s => !s.walk).map(s => ({ name: s.name ?? null, poly: s.poly, ...(s.wall ? { wall: true } : {}) })), ...props.filter(p => !p.walk).map(p => ({ name: p.name ?? p.kind, poly: p.poly, prop: p.id }))];
  solids.forEach(s => { s.box = s.poly.reduce((b, q) => ({ x0: Math.min(b.x0, q.x), y0: Math.min(b.y0, q.y), x1: Math.max(b.x1, q.x), y1: Math.max(b.y1, q.y) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }); });
  let tokens = (map.tokens ?? []).map(t => ({ ...t, r: Math.max(Number(t.w) || S, Number(t.h) || S) / 2 }));
  const rooms = map.rooms ?? [], areas = map.areas ?? [], ways = map.ways ?? [];
  const spots = (map.spots ?? []).map(s => ({ ...s, kind: s.kind ? lc(s.kind) : null, seats: s.seats ?? null }));

  // ---- walls laid on the grid ----
  // roomWall: every cell a wall that stops feet passes through, doors included whatever their state: rooms are
  // bounded by walls and doors, so a room keeps its name when its door opens. stepWall: the same with open doors left
  // out (where feet can go now). A diagonal run of touched cells still stops a 4-way flood.
  const roomWall = new Uint8Array(N), stepWall = new Uint8Array(N);
  const doorAt = new Map();
  const add = (m, k, v) => { const l = m.get(k); if (l) { if (!l.includes(v)) l.push(v); } else m.set(k, [v]); };
  for (const w of walls) {
    if (!w.move) continue;
    const [x1, y1, x2, y2] = w.c, L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.ceil(L / (cs / 4)));
    for (let s = 0; s <= n; s++) {
      const k = cell(x1 + (x2 - x1) * s / n, y1 + (y2 - y1) * s / n);
      if (k < 0) continue;
      roomWall[k] = 1;
      if (w.door) add(doorAt, k, w.idx); else stepWall[k] = 1;
    }
  }
  const stepBlocked = k => stepWall[k] === 1 || (doorAt.get(k) ?? []).some(i => walls[i].ds !== OPEN);
  // for routes, by the walker's size: nearWall/nearDoor, cells whose centre is too close to a wall or a door's frame for
  // it (a person 0.3 of a square, a 2-square horse 0.6: it needs a doorway over a square wide), and nearSolid, cells
  // on furniture or too close to it.
  // tight (boxed in, #134): the same for a walker who squeezes. A person goes as near a wall as 0.12 of a square and as
  // near furniture as 0.08, so a gap of 0.45 is always wide enough; a big one keeps its room at walls and doors and
  // gives up one person's worth at furniture. That is less than half a cell, so `beside` lists the walls and solids near
  // each cell, and a step or a straight line is checked against the things themselves (inTheWay).
  // without: solids taken as gone, to find out which of them is in the way
  const clearMemo = new Map();
  const walkerSize = size => Math.max(1, Math.round(Number(size) * 2) / 2);
  function clearFor(size, tight = false, without = []) {
    const key = walkerSize(size), memo = `${key}${tight ? " tight" : ""}`;
    if (!without.length && clearMemo.has(memo)) return clearMemo.get(memo);
    const RCLEAR = S * (tight && key === 1 ? 0.12 : 0.3 * key), NEAR = tight ? cs * 1.5 : 0;
    const nearWall = new Uint8Array(N), nearDoor = new Map(), nearSolid = new Uint8Array(N), beside = new Map();
    for (const w of walls) {
      if (!w.move) continue;
      const [x1, y1, x2, y2] = w.c;
      const R = Math.max(RCLEAR, NEAR);
      const i0 = Math.max(0, Math.floor((Math.min(x1, x2) - R - B.x) / cs)), i1 = Math.min(nx - 1, Math.floor((Math.max(x1, x2) + R - B.x) / cs));
      const j0 = Math.max(0, Math.floor((Math.min(y1, y2) - R - B.y) / cs)), j1 = Math.min(ny - 1, Math.floor((Math.max(y1, y2) + R - B.y) / cs));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * nx + i, d = segDist(centre(k), w.c);
        if (d < RCLEAR) { if (w.door) add(nearDoor, k, w.idx); else nearWall[k] = 1; }
        if (d < NEAR) add(beside, k, w);
      }
    }
    for (const s of solids) {
      if (without.includes(s)) continue;
      const clear = S * (!tight || (s.wall && key > 1) ? 0.2 * key : Math.max(0.08, 0.2 * (key - 1))), R = Math.max(clear, NEAR);
      const i0 = Math.max(0, Math.floor((s.box.x0 - R - B.x) / cs)), i1 = Math.min(nx - 1, Math.floor((s.box.x1 + R - B.x) / cs));
      const j0 = Math.max(0, Math.floor((s.box.y0 - R - B.y) / cs)), j1 = Math.min(ny - 1, Math.floor((s.box.y1 + R - B.y) / cs));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * nx + i, d = polyDist(centre(k), s.poly);
        if (d < clear) nearSolid[k] = 1;
        else if (d < NEAR) add(beside, k, s);
      }
    }
    const out = { nearWall, nearDoor, nearSolid, beside };
    if (!without.length) clearMemo.set(memo, out);
    return out;
  }
  // does the straight line from p to q cross one of these walls, shut doors or solids? doorOk: may this door be walked through
  const inTheWay = (things, p, q, doorOk) => things.some(x => x.poly ? polyHitsSeg(x.poly, [p.x, p.y, q.x, q.y])
    : !(x.door && doorOk(x.idx)) && segCross(p, q, ...wallPts(x.c)));

  // ---- rooms: a 4-way flood over the cells no wall or door passes through ----
  const region = new Int32Array(N).fill(-1), regions = [];
  for (let k0 = 0; k0 < N; k0++) {
    if (roomWall[k0] || region[k0] >= 0) continue;
    const id = regions.length, info = { id, count: 0, edge: false, sx: 0, sy: 0, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, name: null };
    regions.push(info);
    const stack = [k0]; region[k0] = id;
    while (stack.length) {
      const k = stack.pop(), i = k % nx, j = (k / nx) | 0, c = centre(k);
      info.count++; info.sx += c.x; info.sy += c.y;
      info.x0 = Math.min(info.x0, c.x); info.x1 = Math.max(info.x1, c.x); info.y0 = Math.min(info.y0, c.y); info.y1 = Math.max(info.y1, c.y);
      if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) info.edge = true;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
        const q = b * nx + a;
        if (!roomWall[q] && region[q] < 0) { region[q] = id; stack.push(q); }
      }
    }
  }
  regions.forEach(r => { r.cx = r.sx / r.count; r.cy = r.sy / r.count; r.area = r.count * cs * cs; });
  // a room reached by a door, or open to the map's edge; one with neither is shut: the inside of a rock, a roof or a
  // trunk walled round on an outdoor map, which nobody is put into unless asked for by name (token placement Build 2)
  for (const k of doorAt.keys()) {
    const i = k % nx, j = (k / nx) | 0;
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
      if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      const id = region[b * nx + a]; if (id >= 0) regions[id].door = true;
    }
  }
  regions.forEach(r => { r.shut = !r.edge && !r.door; });
  // a point inside a room to start from: its middle, or the room's own cell nearest its middle when the middle lies
  // in another room (the open ground round a rock has its middle on the rock)
  const middleOf = id => {
    const r = regions[id], c = { x: r.cx, y: r.cy }, k = cell(c.x, c.y);
    if (k >= 0 && region[k] === id) return c;
    let best = null, bd = Infinity;
    for (let q = 0; q < N; q++) if (region[q] === id) { const d = dist(centre(q), c); if (d < bd) { bd = d; best = centre(q); } }
    return best ?? c;
  };
  // a point on a wall line belongs to the nearest room cell
  const crossesFeet = (p, q) => walls.some(w => feet(w) && segCross(p, q, ...wallPts(w.c)));
  function regionAt(p) {
    const k = cell(p.x, p.y);
    if (k < 0) return -1;
    if (region[k] >= 0) return region[k];
    const i0 = k % nx, j0 = (k / nx) | 0;
    let best = -1, bd = Infinity;
    for (let j = j0 - 2; j <= j0 + 2; j++) for (let i = i0 - 2; i <= i0 + 2; i++) {
      if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
      const q = j * nx + i; if (region[q] < 0) continue;
      const c = centre(q), d = dist(c, p) + (crossesFeet(p, c) ? 1e6 : 0);      // its own side of a wall first
      if (d < bd) { bd = d; best = region[q]; }
    }
    return best;
  }
  for (const r of rooms) { const id = regionAt(r.at); if (id >= 0 && !regions[id].name) regions[id].name = r.name; }
  const named = regions.filter(r => r.name);
  const outside = id => id >= 0 && regions[id].edge;
  // the biggest room indoors (a room that does not reach the map's edge), else the biggest of all
  const tiny = r => r.area < S * S * 2;
  // rooms in the order "the biggest room" tries them: indoors, then any open one, then the rest; a room with no free
  // floor (all of it marked solid: the yard below an upper floor) gives way to the next (Build 2)
  const bigOrder = () => {
    const by = (a, b) => b.count - a.count;
    const inside = regions.filter(r => !r.edge && !r.shut && !tiny(r)).sort(by);
    const open = regions.filter(r => !r.shut && !inside.includes(r)).sort(by);
    return [...inside, ...open, ...regions.filter(r => r.shut).sort(by)].map(r => r.id);
  };
  const biggest = () => bigOrder()[0] ?? -1;
  function roomName(id) {
    if (id < 0) return "off the map";
    const r = regions[id];
    if (r.name) return r.name;
    if (r.edge && !named.some(x => x.edge)) return "outside";
    const c = { x: r.cx, y: r.cy };
    const near = named.map(x => ({ x, d: Math.hypot(x.cx - c.x, x.cy - c.y) })).sort((a, b) => a.d - b.d)[0];
    if (near) return `the ${r.edge ? "ground" : "room"} ${compass({ x: near.x.cx, y: near.x.cy }, c)} of the ${near.x.name.replace(/^the /i, "")}`;
    const mid = { x: B.x + B.w / 2, y: B.y + B.h / 2 };
    return Math.hypot(c.x - mid.x, c.y - mid.y) < Math.min(B.w, B.h) / 6 ? "the middle room" : `the ${compass(mid, c)} room`;
  }
  const areaAt = p => areas.find(a => inPoly(p, a.poly)) ?? null;

  // ---- stand spots from furniture that says what it is for (a made or built map's pieces: spot: seat, bed, bar...) ----
  // the piece's polygon gives its middle and its two axes; seats go round a table, "behind the bar" on the bar's side
  // nearer a wall, a bed or a hearth is a spot of its own
  const SPOT_NAMES = { seat: "the table", bed: "a bed", "bar-back": "behind the bar", "counter-back": "behind the counter", hearth: "the hearth",
    forge: "the forge", altar: "the altar", trough: "the trough", stove: "the kitchen fire", stall: "the stall" };
  const feetWallNear = (q, d) => walls.some(w => feet(w) && segDist(q, w.c) < d);
  for (const f of [...(map.solids ?? []), ...props].filter(x => x.spot && x.poly?.length >= 4)) {
    const kind = lc(f.spot === "bar" ? "bar-back" : f.spot === "counter" ? "counter-back" : f.spot);
    const [p0, p1, , p3] = f.poly, c = polyCentre(f.poly);
    const uL = dist(p0, p1) || 1, vL = dist(p0, p3) || 1;
    const u = { x: (p1.x - p0.x) / uL, y: (p1.y - p0.y) / uL }, v = { x: (p3.x - p0.x) / vL, y: (p3.y - p0.y) / vL };
    const at = (a2, b2) => ({ x: c.x + u.x * a2 + v.x * b2, y: c.y + u.y * a2 + v.y * b2 });
    const ok = q => q.x > B.x + S * 0.4 && q.y > B.y + S * 0.4 && q.x < B.x + B.w - S * 0.4 && q.y < B.y + B.h - S * 0.4 && !feetWallNear(q, S * 0.4);
    const sp = { name: null, at: c, kind, cap: 1, size: null, seats: null, made: true };
    if (kind === "seat") {
      const out = S * 0.45, seats = [];
      const along = (len, off, axis) => { const n = Math.max(1, Math.floor(len / S)); for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * (len / n); seats.push(axis === "u" ? at(t, off) : at(off, t)); } };
      if (uL >= vL * 1.6) { along(uL, vL / 2 + out, "u"); along(uL, -(vL / 2 + out), "u"); }
      else if (vL >= uL * 1.6) { along(vL, uL / 2 + out, "v"); along(vL, -(uL / 2 + out), "v"); }
      else seats.push(at(0, -(vL / 2 + out)), at(uL / 2 + out, 0), at(0, vL / 2 + out), at(-(uL / 2 + out), 0));
      sp.seats = seats.filter(ok);
      if (!sp.seats.length) continue;
    } else if (kind === "bar-back" || kind === "counter-back") {
      const long = uL >= vL, half = (long ? vL : uL) / 2 + S * 0.55;
      const sides = [1, -1].map(sg => long ? at(0, sg * half) : at(sg * half, 0)).filter(ok);
      if (!sides.length) continue;
      const wallD = q => Math.min(Infinity, ...walls.filter(feet).map(w => segDist(q, w.c)));
      sp.at = sides.sort((m, n) => wallD(m) - wallD(n))[0];
      sp.cap = Math.max(1, Math.min(3, Math.floor(Math.max(uL, vL) / (S * 1.6))));
    } else if (kind === "bed" || kind === "stall") sp.cap = 1;
    else sp.cap = 2;
    const room = regionAt(sp.at) >= 0 && regions[regionAt(sp.at)].name ? regions[regionAt(sp.at)].name : null;
    const base = SPOT_NAMES[kind] ?? `the ${kind}`;
    let nm = room ? `${base} in the ${room.replace(/^the /, "")}` : base, i = 2;
    while (spots.some(x => lc(x.name) === lc(nm))) nm = `${room ? `${base} in the ${room.replace(/^the /, "")}` : base} ${i++}`;
    sp.name = nm;
    spots.push(sp);
  }

  // ---- doors ----
  const doors = walls.filter(w => w.door);
  function doorGeo(d) {
    const [x1, y1, x2, y2] = d.c, L = Math.hypot(x2 - x1, y2 - y1) || 1;
    const t = { x: (x2 - x1) / L, y: (y2 - y1) / L };
    return { mid: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, t, n: { x: -t.y, y: t.x }, L };
  }
  // a door in words: its name, else the rooms either side of it ("the door between the taproom and the kitchen")
  function doorName(d) {
    if (d.name) return d.name;
    const { mid, n } = doorGeo(d);
    const a = regionAt({ x: mid.x + n.x * S * 0.6, y: mid.y + n.y * S * 0.6 }), b = regionAt({ x: mid.x - n.x * S * 0.6, y: mid.y - n.y * S * 0.6 });
    const ra = a >= 0 ? roomName(a) : null, rb = b >= 0 ? roomName(b) : null;
    if (ra && rb && ra !== rb) return `the door between the ${ra.replace(/^the /, "")} and the ${rb.replace(/^the /, "")}`;
    if (ra || rb) return `a door of the ${(ra ?? rb).replace(/^the /, "")}`;
    return `the door ${compass({ x: B.x + B.w / 2, y: B.y + B.h / 2 }, mid)} on the map`;
  }

  // ---- tokens ----
  // tokens are squares: two overlap when their boxes do, on both axes (circles let two horses overlap, PC step 2026-11-26)
  const overlaps = (p, r, q, rq) => Math.abs(p.x - q.x) < (r + rq) * 0.98 && Math.abs(p.y - q.y) < (r + rq) * 0.98;
  function free(p, size = 1, o = {}) {
    const r = size * S / 2, why = [];
    if (p.x - r * 0.9 < B.x || p.y - r * 0.9 < B.y || p.x + r * 0.9 > B.x + B.w || p.y + r * 0.9 > B.y + B.h) why.push("off the map");
    // clear of walls by nearly the token's half width (a big horse's square overhung the pen fence at 0.8, PC step 2026-11-26)
    // on squares 0.7: a ready map's walls are drawn by hand near the lines, and a square's centre is all a token may take
    const wallGap = SQ ? r * 0.7 : Math.max(r * 0.8, r - S * 0.05);
    for (const w of walls) if (feet(w) && segDist(p, w.c) < wallGap) { why.push(w.door ? `in the ${w.ds === LOCKED ? "locked " : ""}doorway${w.name ? ` (${w.name})` : ""}` : "on a wall"); break; }
    // a painted wall marked solid (a scene with no walls: the keep, Build 2's PC step 2026-11-28) is kept clear as a
    // wall is, a seat or a bed beside it too; furniture by 0.7 of the half width (a chair sits at its table)
    for (const s of solids) {
      if (o.onFurniture && !s.wall) continue;
      if (p.x < s.box.x0 - r || p.x > s.box.x1 + r || p.y < s.box.y0 - r || p.y > s.box.y1 + r) continue;
      if (polyDist(p, s.poly) < (s.wall ? Math.max(r * 0.8, r - S * 0.05) : r * 0.7)) { why.push(s.wall ? "on a wall" : `on furniture${s.name ? ` (${s.name})` : ""}`); break; }
    }
    // a dead foe's body takes no square; a rider stands with its mount and people stand on a cart or a boat (o.mover:
    // the token being placed, when it is one already on the map)
    for (const t of tokens) {
      if (o.ignore?.has?.(t.id) || !takesSquare(t) || (o.mover ? mayShare(o.mover, t) : !!t.up)) continue;   // one placed new stands on the ground
      if (overlaps(p, r, t, t.r)) { why.push(`on ${t.name ?? "another token"}`); break; }
    }
    for (const t of o.taken ?? []) if (overlaps(p, r, t, t.r ?? S / 2)) { why.push("on another one placed now"); break; }
    return why;
  }
  // the nearest cell feet can stand in, from p (a point on a wall line has none of its own)
  function startCell(p) {
    const k = cell(Math.min(B.x + B.w - 1, Math.max(B.x, p.x)), Math.min(B.y + B.h - 1, Math.max(B.y, p.y)));
    if (k >= 0 && !stepBlocked(k)) return k;
    const i0 = k % nx, j0 = (k / nx) | 0;
    let best = -1, bd = Infinity;
    for (let j = j0 - 4; j <= j0 + 4; j++) for (let i = i0 - 4; i <= i0 + 4; i++) {
      if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
      const q = j * nx + i; if (stepBlocked(q)) continue;
      // never across a wall: a spot drawn just outside a wall starts on its own side (PC step 2026-11-26: a
      // pedlar sent outside the inn door started in the store room behind it)
      const c = centre(q), d = dist(c, p) + (crossesFeet(p, c) ? 1e6 : 0);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }
  // every cell feet can reach from k, by steps, with how many steps (8-way, no corner cutting)
  function reach(k0, maxSteps) {
    const D = new Int32Array(N).fill(-1), order = [];
    if (k0 < 0) return { D, order };
    D[k0] = 0; order.push(k0);
    for (let h = 0; h < order.length; h++) {
      const k = order[h], i = k % nx, j = (k / nx) | 0, d = D[k];
      if (d >= maxSteps) continue;
      for (const [di, dj] of STEPS) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
        const q = b * nx + a;
        if (D[q] >= 0 || stepBlocked(q)) continue;
        if (di && dj && (stepBlocked(j * nx + a) || stepBlocked(b * nx + i))) continue;
        D[q] = d + 1; order.push(q);
      }
    }
    return { D, order };
  }
  // ---- nooks: ground that furniture closes off from the rest of its room (boxed in, #134) ----
  // floorFor: the ground a walker of that size can get about on by squeezing, every door taken as open, in pieces.
  // A piece is a nook when it is small, under NOOK squares, and lies in one room that has a bigger piece (no door leads
  // out of it). A river's far bank, a ship's deck or a castle yard behind its shut gate is big enough to be a place.
  const NOOK = 10;
  const floorMemo = new Map();
  function floorFor(size) {
    const key = walkerSize(size);
    if (floorMemo.has(key)) return floorMemo.get(key);
    const { nearWall, nearSolid, beside } = clearFor(key, true), piece = new Int32Array(N).fill(-1), pieces = [], most = new Map();
    const shut = k => nearWall[k] === 1 || nearSolid[k] === 1;
    for (let k0 = 0; k0 < N; k0++) {
      if (piece[k0] >= 0 || shut(k0)) continue;
      const me = { count: 0, rooms: new Set() }, id = pieces.push(me) - 1, stack = [k0];
      piece[k0] = id;
      while (stack.length) {
        const k = stack.pop(), i = k % nx, j = (k / nx) | 0;
        me.count++;
        if (region[k] >= 0) me.rooms.add(region[k]);
        for (const [di, dj] of STEPS) {
          const a = i + di, b = j + dj;
          if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
          const q = b * nx + a;
          if (piece[q] >= 0 || shut(q) || (di && dj && (shut(j * nx + a) || shut(b * nx + i))) || inTheWay(beside.get(k) ?? [], centre(k), centre(q), () => true)) continue;
          piece[q] = id; stack.push(q);
        }
      }
      for (const r of me.rooms) most.set(r, Math.max(most.get(r) ?? 0, me.count));
    }
    pieces.forEach(p => { p.nook = p.count * cs * cs < NOOK * S * S && p.rooms.size === 1 && p.count < most.get([...p.rooms][0]); });
    const out = { piece, pieces };
    floorMemo.set(key, out);
    return out;
  }
  // the piece of ground at p, or beside it when p itself is on furniture (a seat, a bed): the nearest, a nook only when
  // there is nothing else within a square; -1 when there is none
  function pieceAt(p, size) {
    const { piece, pieces } = floorFor(size), k = cell(p.x, p.y);
    if (k < 0) return -1;
    if (piece[k] >= 0) return piece[k];
    const i0 = k % nx, j0 = (k / nx) | 0;
    let best = -1, bd = Infinity;
    for (let j = Math.max(0, j0 - 4); j <= Math.min(ny - 1, j0 + 4); j++) for (let i = Math.max(0, i0 - 4); i <= Math.min(nx - 1, i0 + 4); i++) {
      const q = j * nx + i, d = dist(centre(q), p) + (pieces[piece[q]]?.nook ? S * 9 : 0);
      if (piece[q] >= 0 && d < bd && !crossesFeet(p, centre(q))) { bd = d; best = piece[q]; }
    }
    return best;
  }
  const inNook = (p, size = 1) => floorFor(size).pieces[pieceAt(p, size)]?.nook === true;
  // the test for a nook nobody asked for: any nook but the one `asked` is in (null: no place was asked for, only a room
  // or a role, so every nook)
  const wrongNook = (asked, size) => { const own = asked ? pieceAt(asked, size) : -1; return c => inNook(c, size) && pieceAt(c, size) !== own; };
  // n free points near an anchor, nearest first and in the anchor's room first, a closed-off nook last; spread: through
  // the area, with a square and a half between people. o: {region, poly, spread, gap (squares), taken, ignore, maxSq,
  // seed, loose, asked (the place that was asked for, whose own nook will do: the anchor, unless null is given)}
  function nearestFree(anchor, n = 1, size = 1, o = {}) {
    const k0 = startCell(anchor), home = regionAt(anchor);
    const { D, order } = reach(k0, Math.round((o.maxSq ?? 24) * 4));
    let cand = [];
    const lat = 2;                                       // candidates on a half-square lattice
    const rr = size * S / 2;
    const a0 = snap(anchor, size), seen = new Set();
    if (!o.spread && !free(a0, size, o).length && (o.region == null || regionAt(a0) === o.region) && (!o.poly || standsIn(a0, o.poly, rr, S))
      && !(SQ && crossesFeet(anchor, a0))) { cand.push({ x: a0.x, y: a0.y, k: k0 }); seen.add(`${a0.x},${a0.y}`); }
    for (const k of order) {
      const i = k % nx, j = (k / nx) | 0;
      let c;
      if (SQ) {                                          // on squares: each square reached once, by its first cell
        c = snap(centre(k), size);
        const key = `${c.x},${c.y}`;
        if (seen.has(key) || crossesFeet(centre(k), c)) continue;
        seen.add(key);
      } else {
        if (i % lat || j % lat) continue;
        c = centre(k);
      }
      if (o.region != null && region[k] !== o.region && regionAt(c) !== o.region) continue;
      if (o.poly && !standsIn(c, o.poly, rr, S)) continue;
      cand.push({ x: c.x, y: c.y, k });
    }
    if (o.spread) cand = shuffled(cand, o.seed ?? hash(`${anchor.x},${anchor.y},${n}`));
    else cand.sort((a, b) => ((o.roomFirst !== false && regionAt(a) !== home) - (o.roomFirst !== false && regionAt(b) !== home)) || dist(a, anchor) - dist(b, anchor));
    const gap = (o.gap ?? (o.spread ? 1.5 : 0)) * S, picks = [], taken = [...(o.taken ?? [])], isNook = wrongNook(o.asked === undefined ? anchor : o.asked, size), nooks = [];
    const put = c => {
      if (free(c, size, { ...o, taken }).length) return false;
      const pt = { x: c.x, y: c.y, r: size * S / 2 };
      picks.push(pt); taken.push(pt);
      return true;
    };
    for (const c of cand) {
      if (picks.length >= n) break;
      if (gap && [...picks, ...(o.avoid ?? [])].some(q => dist(q, c) < gap)) continue;
      if (!isNook(c)) put(c);
      else if (!free(c, size, { ...o, taken }).length) nooks.push(c);
    }
    // open floor closer to the others than the spread asks for comes before a nook
    let spare = nooks.length;
    for (const c of spare ? [...cand.filter(c => !isNook(c)), ...nooks] : []) { if (picks.length >= n || !spare) break; if (put(c)) spare--; }
    if (picks.length < n && o.loose) {           // nowhere reachable: rings round the anchor, as a last resort
      for (let ring = 1; ring <= 12 && picks.length < n; ring++) {
        const k = Math.max(8, Math.round(2 * Math.PI * ring));
        for (let s = 0; s < k && picks.length < n; s++) {
          const a = s / k * 2 * Math.PI, c = snap({ x: anchor.x + Math.cos(a) * ring * S * 0.75, y: anchor.y + Math.sin(a) * ring * S * 0.75 }, size);
          if (!free(c, size, { ...o, taken }).length) { const pt = { ...c, r: size * S / 2 }; picks.push(pt); taken.push(pt); }
        }
      }
    }
    return picks.map(({ x, y, r }) => ({ x, y, r }));
  }
  // can a straight line from p to q be seen along (sight-blocking walls and closed doors stop it)?
  function clearSight(p, q) {
    for (const w of walls) {
      if (!w.sight || (w.door && w.ds === OPEN)) continue;
      const [a, b] = wallPts(w.c);
      if (segCross(p, q, a, b)) return false;
    }
    return true;
  }
  // free points that no `from` point can see (the token's middle and four points round it), nearest the anchor first
  function unseen(from, o = {}) {
    const size = o.size ?? 1, r = size * S * 0.35, n = o.n ?? 1;
    const anchor = o.anchor ?? (from.length ? { x: from.reduce((s, p) => s + p.x, 0) / from.length, y: from.reduce((s, p) => s + p.y, 0) / from.length } : { x: B.x + B.w / 2, y: B.y + B.h / 2 });
    const hidden = c => from.every(f => [c, { x: c.x - r, y: c.y - r }, { x: c.x + r, y: c.y - r }, { x: c.x + r, y: c.y + r }, { x: c.x - r, y: c.y + r }].every(q => !clearSight(f, q)));
    const k0 = startCell(anchor), { D, order } = reach(k0, 400);
    const picks = [], taken = [...(o.taken ?? [])];
    const seenSq = new Set();
    let pool = SQ
      ? order.map(k => ({ ...snap(centre(k), size), k, from: centre(k) })).filter(c => { const key = `${c.x},${c.y}`; if (seenSq.has(key) || crossesFeet(c.from, c)) return false; seenSq.add(key); return true; })
      : order.filter(k => (k % nx) % 2 === 0 && ((k / nx) | 0) % 2 === 0).map(k => ({ ...centre(k), k }));
    if (o.region != null) pool = pool.filter(c => (SQ ? regionAt(c) : region[c.k]) === o.region);
    pool = pool.filter(c => from.every(f => dist(f, c) > S * 2));
    const isNook = wrongNook(o.anchor ?? null, size);
    pool.sort((a, b) => dist(a, anchor) - dist(b, anchor));
    pool = [...pool.filter(c => !isNook(c)), ...pool.filter(isNook)];
    for (const c of pool) {
      if (picks.length >= n) break;
      if (free(c, size, { ...o, taken }).length || !hidden(c)) continue;
      const pt = { x: c.x, y: c.y, r: size * S / 2 }; picks.push(pt); taken.push(pt);
    }
    return picks.map(({ x, y, r }) => ({ x, y, r }));
  }

  // ---- routes: A* on the quarter-square grid, round walls, closed doors and furniture ----
  // o: {throughClosed (a closed, unlocked door is passable: the walker opens it), key (a locked one too, with
  // throughClosed), blockers: [token ids that block the way], ignore: [token ids]}; for its own searches: tight (squeezing),
  // without: [solids taken as gone]
  // The roomy way first. With none, the way of a walker who squeezes past furniture or through a narrow door: a token
  // could stand beside a bed and never leave again, "walled off" by no wall (boxed in, #134)
  function route(a, b, size = 1, o = {}) {
    const r = walk(a, b, size, o);
    if (r.ok) return r;
    const t = walk(a, b, size, { ...o, tight: true });
    return t.ok ? t : { ok: false, ...whyNot(a, b, size, o, t) };
  }
  // why there is no way: a door in the way (closed or locked), a token, a gap too narrow for this walker, furniture or
  // water (by its name; `solids` lists it), or a wall
  function whyNot(a, b, size, o, t) {
    if (t.why) return { why: t.why };                  // it cannot start, or nobody can stand at the end
    if (!o.throughClosed || !o.key) {
      const alt = route(a, b, size, { ...o, throughClosed: true, key: true });
      if (alt.ok) {
        const shut = alt.doors.filter(d => d.ds !== OPEN);
        const locked = shut.find(d => d.ds === LOCKED);
        const first = (o.throughClosed ? locked : shut[0]) ?? shut[0];
        if (first) return { why: `${first.name} is ${first.ds === LOCKED ? "locked" : "closed"}`, door: first, doors: shut };
      }
    }
    const open = { ...o, throughClosed: true, key: true, blockers: [], tight: true }, narrow = "the way is too narrow for it";
    if ((o.blockers ?? []).length && walk(a, b, size, open).ok) return { why: "someone stands in the only way through" };
    if (walkerSize(size) > 1 && walk(a, b, 1, open).ok) return { why: narrow };
    for (const lot of [solids.filter(s => !s.wall), solids]) {               // over the furniture, else over painted walls too
      const over = walk(a, b, size, { ...open, without: lot });
      if (!over.ok) continue;
      // of the solids on that path, the ones that must go for the way to open
      let bars = lot.filter(s => over.path.some((p, i) => i && inTheWay([s], over.path[i - 1], p)));
      for (const s of [...bars]) { const rest = bars.filter(x => x !== s); if (rest.length && walk(a, b, size, { ...open, without: rest }).ok) bars = rest; }
      const name = (bars.find(s => s.name) ?? bars[0])?.name ?? "furniture";
      if (/^(outside|beside) /.test(name)) break;      // a picture's blank ground, marked as a solid ("outside the cabin")
      return { why: !bars.length ? narrow : `the way is blocked by ${/^(an?|the) |^furniture$/.test(name) ? name : `the ${name}`}`, solids: bars };
    }
    return { why: "it is walled off from there" };
  }
  // one search. -> { ok, path, yards, doors } | { ok: false, why? }
  function walk(a, b, size, o) {
    const blockerCells = new Set();
    for (const id of o.blockers ?? []) {
      const t = tokens.find(x => x.id === id); if (!t) continue;
      const rr = t.r + S * 0.25;
      for (let j = Math.floor((t.y - rr - B.y) / cs); j <= Math.floor((t.y + rr - B.y) / cs); j++)
        for (let i = Math.floor((t.x - rr - B.x) / cs); i <= Math.floor((t.x + rr - B.x) / cs); i++) {
          if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
          const k = j * nx + i; if (dist(centre(k), t) < rr) blockerCells.add(k);
        }
    }
    const doorOk = i => { const w = walls[i]; return w.ds === OPEN || (o.throughClosed && (w.ds !== LOCKED || o.key)); };
    const { nearWall, nearDoor, nearSolid, beside } = clearFor(size, !!o.tight, o.without);
    const bars = o.tight ? [...walls.filter(w => w.move), ...solids.filter(s => !o.without?.includes(s))] : [];
    const blocked = k => nearWall[k] === 1 || nearSolid[k] === 1 || blockerCells.has(k) || (nearDoor.get(k) ?? []).some(i => !doorOk(i));
    const nearestOpen = (p, R) => {
      const k = cell(p.x, p.y);
      if (k >= 0 && !blocked(k)) return k;
      const i0 = Math.floor((p.x - B.x) / cs), j0 = Math.floor((p.y - B.y) / cs);
      let best = -1, bd = Infinity;
      for (let j = j0 - R; j <= j0 + R; j++) for (let i = i0 - R; i <= i0 + R; i++) {
        if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
        const q = j * nx + i; if (blocked(q)) continue;
        // the step from p to that cell must not cross a wall that stops feet
        const c = centre(q);
        if (walls.some(w => feet(w) && segCross(p, c, ...wallPts(w.c)))) continue;
        const d = dist(c, p); if (d < bd) { bd = d; best = q; }
      }
      return best;
    };
    const s = nearestOpen(a, 6), g = nearestOpen(b, 6);
    if (s < 0) return { ok: false, why: "it is hemmed in where it stands" };
    if (g < 0) return { ok: false, why: "nobody can stand there" };
    // A* (octile), no corner cutting
    const G = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const heap = [];
    const push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const gi = g % nx, gj = (g / nx) | 0;
    const h = k => { const dx = Math.abs(k % nx - gi), dy = Math.abs(((k / nx) | 0) - gj); return (dx + dy) + (Math.SQRT2 - 2) * Math.min(dx, dy); };
    G[s] = 0; push(s, h(s));
    let found = false;
    while (heap.length) {
      const [, k] = pop();
      if (closed[k]) continue;
      closed[k] = 1;
      if (k === g) { found = true; break; }
      const i = k % nx, j = (k / nx) | 0;
      for (const [di, dj] of STEPS) {
        const x = i + di, y = j + dj;
        if (x < 0 || y < 0 || x >= nx || y >= ny) continue;
        const q = y * nx + x;
        if (closed[q] || blocked(q)) continue;
        if (di && dj && (blocked(j * nx + x) || blocked(y * nx + i))) continue;
        if (o.tight && inTheWay(beside.get(k) ?? [], centre(k), centre(q), doorOk)) continue;
        const ng = G[k] + (di && dj ? Math.SQRT2 : 1);
        if (ng < G[q]) { G[q] = ng; from[q] = k; push(q, ng + h(q)); }
      }
    }
    if (!found) return { ok: false };
    const raw = [];
    for (let k = g; k >= 0; k = from[k]) raw.push(k);
    raw.reverse();
    // pull the string: keep a corner only where the straight line would leave the open cells
    const lineOk = (p, q) => {
      const L = dist(p, q), n = Math.max(1, Math.ceil(L / (cs / 2)));
      for (let s2 = 1; s2 < n; s2++) { const k = cell(p.x + (q.x - p.x) * s2 / n, p.y + (q.y - p.y) * s2 / n); if (k < 0 || blocked(k)) return false; }
      return !inTheWay(bars, p, q, doorOk);
    };
    const pts = [{ x: a.x, y: a.y }, ...raw.map(centre), { x: b.x, y: b.y }];
    const path = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !lineOk(pts[i], pts[j])) j--;
      path.push(pts[j]); i = j;
    }
    const doorsOn = [];
    for (let q = 1; q < path.length; q++) {
      const hits = doors.map(d => {
        const [u, v] = wallPts(d.c);
        if (!segCross(path[q - 1], path[q], u, v)) return null;
        const L = dist(path[q - 1], path[q]) || 1;
        return { d, t: segDist(path[q - 1], [u.x, u.y, v.x, v.y]) / L };
      }).filter(Boolean).sort((x, y) => x.t - y.t);
      for (const { d } of hits) if (!doorsOn.some(x => x.id === d.id)) doorsOn.push({ id: d.id, name: doorName(d), named: !!d.name, ds: d.ds, c: d.c });
    }
    let len = 0; for (let q = 1; q < path.length; q++) len += dist(path[q - 1], path[q]);
    return { ok: true, path, yards: Math.round(len / S * YD * 10) / 10, doors: doorsOn };
  }

  // ---- props flat against a wall ----
  // walls that stand in one straight line and touch are one run (Foundry cuts long walls into pieces)
  const runs = (() => {
    const list = walls.filter(w => !w.door && (w.move || w.sight) && Math.hypot(w.c[2] - w.c[0], w.c[3] - w.c[1]) > 1);
    const up = list.map((_, i) => i), root2 = i => (up[i] === i ? i : (up[i] = root2(up[i])));
    const dir = w => { const L = Math.hypot(w.c[2] - w.c[0], w.c[3] - w.c[1]); return { x: (w.c[2] - w.c[0]) / L, y: (w.c[3] - w.c[1]) / L }; };
    const offLine = (w, p) => { const d = dir(w); return Math.abs((p.x - w.c[0]) * d.y - (p.y - w.c[1]) * d.x); };
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], da = dir(a), db = dir(b);
      if (Math.abs(da.x * db.y - da.y * db.x) > 0.02) continue;
      const [b1, b2] = wallPts(b.c);
      if (offLine(a, b1) > 2 || offLine(a, b2) > 2) continue;
      const ta = [0, Math.hypot(a.c[2] - a.c[0], a.c[3] - a.c[1])];
      const tb = [b1, b2].map(p => (p.x - a.c[0]) * da.x + (p.y - a.c[1]) * da.y).sort((x, y) => x - y);
      if (tb[0] > ta[1] + 3 || tb[1] < ta[0] - 3) continue;
      up[root2(i)] = root2(j);
    }
    const groups = new Map();
    list.forEach((w, i) => { const r = root2(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(w); });
    return [...groups.values()].map(ws => {
      const a = ws[0], d = dir(a), o = { x: a.c[0], y: a.c[1] };
      const ts = ws.flatMap(w => wallPts(w.c).map(p => (p.x - o.x) * d.x + (p.y - o.y) * d.y));
      const t0 = Math.min(...ts), t1 = Math.max(...ts);
      return { walls: ws, ids: ws.map(w => w.id), o: { x: o.x + d.x * t0, y: o.y + d.y * t0 }, d, len: t1 - t0 };
    });
  })();
  // a prop w x depth px flat against the nearest wall within maxD (3 yards), on p's side, its long edge along the
  // wall, not past the run's end (a corner), not over a door, another wall or a token
  function wallSnap(p, w, depth, o = {}) {
    const maxD = o.maxD ?? 1.5 * S;
    const cands = runs.map(rn => {
      const t = (p.x - rn.o.x) * rn.d.x + (p.y - rn.o.y) * rn.d.y;
      const tc = Math.max(0, Math.min(rn.len, t));
      const q = { x: rn.o.x + rn.d.x * tc, y: rn.o.y + rn.d.y * tc };
      return { rn, t, dd: dist(p, q) };
    }).filter(c => c.dd <= maxD && c.rn.len >= w).sort((a, b) => a.dd - b.dd);
    for (const { rn, t } of cands) {
      let n = { x: -rn.d.y, y: rn.d.x };
      const side = (p.x - rn.o.x) * n.x + (p.y - rn.o.y) * n.y;
      if (side < 0) n = { x: -n.x, y: -n.y };
      if (Math.abs(side) < 1) {                // on the line itself: the side with more room
        const test = q => regionAt(q);
        const a = { x: p.x + n.x * S, y: p.y + n.y * S }, b2 = { x: p.x - n.x * S, y: p.y - n.y * S };
        if (test(b2) >= 0 && (test(a) < 0 || regions[test(b2)].count > regions[test(a)].count)) n = { x: -n.x, y: -n.y };
      }
      const lo = w / 2, hi = rn.len - w / 2, t0 = Math.max(lo, Math.min(hi, t)), step = S / 4;
      const tries = [t0];
      for (let k = 1; k <= Math.ceil(rn.len / step); k++) { if (t0 + k * step <= hi) tries.push(t0 + k * step); if (t0 - k * step >= lo) tries.push(t0 - k * step); }
      const rot = Math.atan2(rn.d.y, rn.d.x) * 180 / Math.PI;
      for (const tt of tries.sort((a, b) => Math.abs(a - t) - Math.abs(b - t))) {
        const base = { x: rn.o.x + rn.d.x * tt, y: rn.o.y + rn.d.y * tt };
        const c = { x: base.x + n.x * (depth / 2 + 2), y: base.y + n.y * (depth / 2 + 2) };
        // the board's own footprint, and a strip reaching back over the wall line to catch doors in it
        const body = boxPoly(c.x, c.y, w - 4, depth - 4, rot);
        const back = boxPoly(base.x + n.x * (depth / 4 - 3), base.y + n.y * (depth / 4 - 3), w - 2, depth / 2 + 8, rot);
        if (walls.some(x => !rn.ids.includes(x.id) && (x.move || x.sight || x.door) && (polyHitsSeg(body, x.c) || (x.door && polyHitsSeg(back, x.c))))) continue;
        if (tokens.some(tk => polyDist(tk, body) < tk.r * 0.6)) continue;
        if (c.x < B.x || c.y < B.y || c.x > B.x + B.w || c.y > B.y + B.h) continue;
        return { x: Math.round(c.x), y: Math.round(c.y), rot: Math.round(((rot % 360) + 360) % 360), wall: rn.ids[0], along: Math.round(dist(base, p)) };
      }
    }
    return { error: `no wall within ${Math.round(maxD / S * YD)} yards with room for it` };
  }

  // ---- words ----
  const spotWords = sp => {
    const nm = sp.name;
    if (sp.kind === "seat") return PREP.test(lc(nm)) ? nm : `at ${nm}`;
    if (sp.kind === "bed" || sp.kind === "stall") return PREP.test(lc(nm)) ? nm : `in ${nm}`;
    return PREP.test(lc(nm)) ? nm : `at ${nm}`;
  };
  // the spot a point is at (its own point, or one of its seats), within maxD
  // (a seat or a bed or a stall counts only close to; a spot that is a place to stand, within maxD)
  function spotAt(p, maxD = S, o = {}) {
    let best = null, bd = Infinity;
    for (const sp of allSpots()) {
      const tight = sp.seats?.length || ["bed", "stall"].includes(sp.kind);
      const lim = tight ? Math.min(maxD, S * 0.5) : maxD;
      for (const q of sp.seats?.length ? sp.seats : [sp.at]) { const d = dist(p, q); if (d <= lim && d < bd) { bd = d; best = sp; } }
    }
    if (o.withDistance) return best ? { spot: best, d: bd } : null;
    return best;
  }
  function describe(p) {
    const id = regionAt(p);
    if (id < 0) return "off the map";
    const room = roomName(id), area = areaAt(p), hit = spotAt(p, S * 1.6, { withDistance: true }), sp = hit?.spot ?? null;
    const parts = [];
    if (sp) parts.push(spotWords(sp));
    if (area && !(sp && lc(spotWords(sp)).includes(lc(area.name)))) parts.push(area.name);
    const roomInWords = parts.some(x => lc(x).includes(lc(room)));
    if (!roomInWords && !(area && outside(id))) parts.push(room);
    const d = doors.filter(w => w.name).map(w => ({ w, d: segDist(p, w.c) })).filter(x => x.d < S * 1.5).sort((x, y) => x.d - y.d)[0];
    if (d && (!sp || d.d < hit.d)) parts.push(`by the ${d.w.name.replace(/^the /i, "")}`);
    return parts.join(", ");
  }

  // ---- what is wrong where ----
  function findings(o = {}) {
    const out = [];
    for (const t of tokens) {
      if (o.only && !o.only.includes(t.id)) continue;
      const why = [], r = t.r;
      if (t.x < B.x || t.y < B.y || t.x > B.x + B.w || t.y > B.y + B.h) why.push("off the map");
      else if (t.x - r * 0.5 < B.x || t.y - r * 0.5 < B.y || t.x + r * 0.5 > B.x + B.w || t.y + r * 0.5 > B.y + B.h) why.push("half off the map");
      const wl = walls.find(w => feet(w) && segDist(t, w.c) < r * 0.6);
      if (wl) why.push(wl.door ? `in a closed doorway${wl.name ? ` (${wl.name})` : ""}` : "on a wall");
      else if (solids.some(s => s.wall && polyDist(t, s.poly) < r * 0.6)) why.push("on a wall");
      const sp = spotAt(t, S * 0.5);
      const onSpot = sp && ["seat", "bed", "stall"].includes(sp.kind);
      const so = onSpot ? null : solids.find(s => !s.wall && polyDist(t, s.poly) < r * 0.45);
      if (so) why.push(`on furniture${so.name ? ` (${so.name})` : ""}`);
      const other = takesSquare(t) ? tokens.find(x => x !== t && takesSquare(x) && !mayShare(x, t) && dist(x, t) < (r + x.r) * 0.6) : null;
      if (other) why.push(`on ${other.name ?? "another token"}`);
      if (!why.includes("off the map")) {
        const k = startCell(t);
        const { order } = reach(k, Math.ceil(r * 2 / cs) + 2);
        if (k < 0 || order.length * cs * cs < Math.PI * r * r * 0.5) why.push("walled in");
      }
      if (why.length) out.push({ id: t.id, name: t.name, pc: !!t.pc, mine: !!t.mine, why, at: { x: t.x, y: t.y } });
    }
    for (const pr of props) {
      if (o.only && !o.only.includes(pr.id)) continue;
      const why = [], shrunk = shrinkPoly(pr.poly, 0.9);
      if (walls.some(w => w.move && !(w.door && w.ds === OPEN) && (!pr.group || w.group !== pr.group) && polyHitsSeg(shrunk, w.c))) why.push("across a wall");
      if (!pr.walk) { const tk = tokens.find(tk => polyDist(tk, shrunk) < tk.r * 0.3); if (tk) why.push(`under ${tk.name ?? "a token"}`); }
      if (why.length) out.push({ id: pr.id, name: pr.name ?? pr.kind, prop: true, why, at: pr.poly[0] });
    }
    return out;
  }

  // moves tokens in a wrong place to the nearest free point in the same room. A player's token is never moved (it is
  // listed: "ask the player"); a token the Scene Maker did not place moves only when `names` names it.
  // o: {names: [token names or ids] | true}. Returns {moved: [{id, name, from, to, words, why}], left: [{id, name, why, reason}]}
  function fix(o = {}) {
    const named = Array.isArray(o.names) ? o.names.map(lc) : null;
    const moved = [], left = [];
    for (const f of findings().filter(x => !x.prop)) {
      const t = tokens.find(x => x.id === f.id);
      const asked = named ? (named.includes(lc(t.id)) || named.includes(lc(t.name))) : false;
      if (t.pc) { left.push({ id: t.id, name: t.name, why: f.why, reason: "a player's token: ask the player" }); continue; }
      if (named && !asked) continue;
      if (!t.mine && !asked) { left.push({ id: t.id, name: t.name, why: f.why, reason: "not placed by the Scene Maker: name it to move it" }); continue; }
      const size = (2 * t.r) / S, ignore = new Set([t.id]);
      // a token on a wall belongs to the room on either side of it: indoors before outdoors
      const near = [regionAt(t), ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => regionAt({ x: t.x + Math.cos(k * Math.PI / 4) * t.r, y: t.y + Math.sin(k * Math.PI / 4) * t.r }))].filter(x => x >= 0);
      const id = near.find(x => !outside(x)) ?? near[0] ?? -1;
      const inRoom = id >= 0 && !outside(id) ? nearestFree(t, 1, size, { region: id, ignore, maxSq: 40 }) : [];
      const to = inRoom[0] ?? nearestFree(t, 1, size, { ignore, maxSq: 60, loose: true })[0];
      if (!to) { left.push({ id: t.id, name: t.name, why: f.why, reason: "no free ground near it" }); continue; }
      const from = { x: t.x, y: t.y };
      t.x = Math.round(to.x); t.y = Math.round(to.y);
      moved.push({ id: t.id, name: t.name, from, to: { x: t.x, y: t.y }, words: describe(t), why: f.why });
    }
    return { moved, left };
  }

  // ---- spots, roles and the place request ----
  let played = [];                                 // spots named in play, set by the caller
  const allSpots = () => [...spots, ...played];
  const findName = (list, s, key = "name") => {
    const w = lc(s).replace(/^the /, "");
    return list.find(x => lc(x[key]) === lc(s)) ?? list.find(x => lc(x[key]).replace(/^the /, "") === w)
      ?? list.find(x => lc(x[key]).includes(w)) ?? null;
  };
  function occupants(sp, ignore) {
    const near = (q, R) => tokens.filter(t => !ignore?.has?.(t.id) && dist(t, q) < R).length;
    if (sp.seats?.length) return sp.seats.filter(q => near(q, S * 0.5) > 0).length;
    return near(sp.at, S * 1.2);
  }
  // a spot with no kind (a catalogue's named point) holds any number round it; one with a kind holds its cap, else 1
  const capOf = sp => sp.seats?.length ?? (sp.cap != null ? Number(sp.cap) : sp.kind ? 1 : Infinity);
  // the biggest token a spot takes: a seat, a bed or a stall one square unless marked bigger, other spots any
  const sizeOf = sp => Number(sp.size ?? (sp.seats?.length || ["bed", "stall"].includes(sp.kind) ? 1 : Infinity));
  // why a want of a spot kind found too few: none left, or none big enough (a horse two squares across and the keep's
  // one-square stalls, token placement Build 2, 2026-11-27: "all taken" told the DM the stalls were full)
  const shortWords = (w, size) => {
    const free = allSpots().filter(sp => sp.kind === lc(w) && capOf(sp) > occupants(sp));
    return free.length && free.every(sp => size > sizeOf(sp)) ? `none big enough for a token ${size} squares across` : "all taken";
  };
  // up to k points at a spot: its free seats, the spot itself for a bed or a stall, else free ground round it
  function spotPoints(sp, k, size, o) {
    const room = Math.max(0, capOf(sp) - occupants(sp, o.ignore));
    k = Math.min(k, room);
    if (k <= 0) return [];
    if (size > sizeOf(sp)) return [];
    if (sp.seats?.length) {
      const out = [];
      const gap = o.gap ? o.gap * S : 0;
      for (const q of sp.seats) {
        if (out.length >= k) break;
        if (gap && [...out, ...(o.avoid ?? [])].some(a => dist(a, q) < gap)) continue;
        if (o.asked === null && inNook(q, size)) continue;                 // a seat shut in by crates, and nobody named that table
        if (!free(q, size, { ...o, onFurniture: true, taken: [...(o.taken ?? []), ...out] }).length) out.push({ x: q.x, y: q.y, r: size * S / 2 });
      }
      return out;
    }
    if (["bed", "stall"].includes(sp.kind)) return free(sp.at, size, { ...o, onFurniture: true }).length ? [] : [{ ...sp.at, r: size * S / 2 }];
    return nearestFree(sp.at, k, size, { ...o, asked: sp.at, region: regionAt(sp.at), maxSq: 2.5 }).map(p => ({ ...p, r: size * S / 2 }));
  }
  // one point for anything resolve() gives: a spot's own point, a door's middle, an area's centre
  const pointOf = t => (!t || t.error) ? null : t.p ?? t.spot?.at ?? (t.door ? doorGeo(t.door).mid : null) ?? (t.poly ? polyCentre(t.poly) : null);
  // what `at` names: a spot, a room, an area, a way in, a door, a token, out of sight, an edge, the centre or yards
  function resolve(at, req) {
    if (at == null) return null;
    if (Array.isArray(at)) return { type: "point", p: { x: B.x + Number(at[0]) * S / YD, y: B.y + Number(at[1]) * S / YD }, name: `${at[0]}, ${at[1]} yards` };
    if (typeof at === "object") {
      if (at.x != null && at.y != null) return { type: "point", p: { x: Number(at.x), y: Number(at.y) }, name: at.name ?? "there" };
      if (at.near) {
        // by its id too (a routine's follow names its target by id, NPC movement Build 2)
        const t = tokens.find(x => x.id === at.near) ?? tokens.find(x => lc(x.name) === lc(at.near)) ?? tokens.find(x => lc(x.name).startsWith(lc(at.near)));
        const off = Number(at.yards);
        if (t && off > 0) return { type: "off", p: { x: t.x, y: t.y }, yards: off, side: DIRS.includes(lc(at.side ?? "")) ? lc(at.side) : null, who: t.name, name: `${off} yards from ${t.name}`, around: t.id };
        if (t) return { type: "point", p: { x: t.x, y: t.y }, name: `near ${t.name}`, around: t.id };
        return { error: `no token called "${at.near}" on this map` };
      }
      if (at.door) return resolveDoor(at.door, req);
      if (at.spot) return resolve(at.spot, req);
      return { error: `"at" not understood: ${JSON.stringify(at)}` };
    }
    const s = lc(at);
    if (/^out of sight$|^unseen$|^hidden$/.test(s)) return { type: "unseen", name: "out of sight" };
    const sp = findName(allSpots(), s);
    if (sp && lc(sp.name) === s.replace(/^the /, "") || sp && lc(sp.name) === s) return { type: "spot", spot: sp, name: sp.name };
    const rm = rooms.find(r => lc(r.name) === s || lc(r.name) === s.replace(/^the /, ""));
    if (rm) { const id = regionAt(rm.at); return { type: "room", region: id, p: rm.at, name: rm.name }; }
    const ar = areas.find(r => lc(r.name) === s || lc(r.name) === s.replace(/^the /, ""));
    if (ar) return { type: "area", poly: ar.poly, p: polyCentre(ar.poly), name: ar.name };
    const wy = findName(ways, s);
    if (wy) return { type: "point", p: wy.at, name: wy.name, way: true };
    if (sp) return { type: "spot", spot: sp, name: sp.name };
    const rm2 = findName(rooms, s); if (rm2) return { type: "room", region: regionAt(rm2.at), p: rm2.at, name: rm2.name };
    const ar2 = findName(areas, s); if (ar2) return { type: "area", poly: ar2.poly, p: polyCentre(ar2.poly), name: ar2.name };
    const dr = doors.find(d => d.name && (lc(d.name) === s || lc(d.name).replace(/^the /, "") === s.replace(/^the /, "")));
    if (dr) return resolveDoor(dr.name, req);
    // a token by its name; else "near <name>"; else the one token whose name without its bracket is that ("Gundrik" for
    // "Gundrik (Tutorial)": 12 of the 18 Moves "to a place the map does not name" in do.log to 2027-01-02). Two that fit: none.
    const want = s.replace(/^near /, ""), bare = n => lc(n).replace(/\s*\([^)]*\)\s*$/, "");
    const byBare = tokens.filter(x => bare(x.name) === want);
    const tk = tokens.find(x => lc(x.name) === s) ?? tokens.find(x => lc(x.name) === want) ?? (byBare.length === 1 ? byBare[0] : null);
    if (tk) return { type: "point", p: { x: tk.x, y: tk.y }, name: `near ${tk.name}`, around: tk.id };
    const cx = B.x + B.w / 2, cy = B.y + B.h / 2, m = S * 1.5;
    const edges = { north: { x: cx, y: B.y + m }, south: { x: cx, y: B.y + B.h - m }, west: { x: B.x + m, y: cy }, east: { x: B.x + B.w - m, y: cy }, centre: { x: cx, y: cy }, center: { x: cx, y: cy } };
    const e = s.replace(/ edge$/, "").replace(/^the /, "");
    if (edges[e]) return { type: "point", p: edges[e], name: /^cent/.test(e) ? "the centre" : `the ${e} edge` };
    return { error: `no spot, room or way in called "${at}" here` };
  }
  function resolveDoor(name, req) {
    let d = doors.find(x => x.id === name) ?? doors.find(x => x.name && lc(x.name) === lc(name)) ?? doors.find(x => x.name && lc(x.name).includes(lc(name).replace(/^the /, "")));
    let wayName = null, wayAt = null;
    if (!d) {
      const wy = findName(ways, name) ?? (lc(name) === "way in" ? ways[0] : null);
      if (wy) {
        wayName = wy.name; wayAt = wy.at;
        d = doors.map(x => ({ x, dd: segDist(wy.at, x.c) })).filter(x => x.dd < S * 3).sort((a, b) => a.dd - b.dd)[0]?.x ?? null;
        if (!d) return { type: "point", p: wy.at, name: `beside ${wy.name}`, way: true };
      }
    }
    if (!d) return { error: `no door called "${name}" here${doors.some(x => x.name) ? ` (named doors: ${doors.filter(x => x.name).map(x => x.name).join(", ")})` : ""}` };
    return { type: "door", door: d, from: wayAt, name: d.name ? `beside ${d.name}` : wayName ? `beside the door at ${wayName}` : `beside ${doorName(d)}` };
  }
  // points beside a door, not in it: a square out from it, past its jambs, inside first
  function doorPoints(d, n, size, o) {
    const { mid, t, n: nn, L } = doorGeo(d), r = size * S / 2;
    const inner = o.insideRegion;
    const sides = [1, -1].map(sg => ({ sg, id: regionAt({ x: mid.x + nn.x * sg * S, y: mid.y + nn.y * sg * S }) }));
    sides.sort((a, b) => (inner != null ? (b.id === inner) - (a.id === inner) : (outside(a.id) - outside(b.id))));
    const cand = [];
    for (const { sg } of sides) for (const u of [1, -1]) cand.push({ x: mid.x + nn.x * sg * (r + S * 0.3) + t.x * u * (L / 2 + r + S * 0.1), y: mid.y + nn.y * sg * (r + S * 0.3) + t.y * u * (L / 2 + r + S * 0.1) });
    for (const { sg } of sides) cand.push({ x: mid.x + nn.x * sg * (r + S * 0.9), y: mid.y + nn.y * sg * (r + S * 0.9) });
    const out = [], taken = [...(o.taken ?? [])];
    for (const c of cand) {
      if (out.length >= n) break;
      if (free(c, size, { ...o, taken }).length) continue;
      const pt = { ...c, r }; out.push(pt); taken.push(pt);
    }
    if (out.length < n) for (const p of nearestFree(mid, n - out.length, size, { ...o, taken, region: sides[0].id })) out.push({ ...p, r });
    return out;
  }
  // a role's wish, in words for the note
  const wantWords = w => {
    const [k, v] = String(w).includes(":") ? String(w).split(":") : [null, w];
    if (k === "room" || k === "area") return `the ${v}`;
    if (k === "near") return `beside a ${v}`;
    return { "bar-back": "behind the bar", "counter-back": "behind a counter", hearth: "a hearth", seat: "a seat at a table", stall: "an empty stall",
      bed: "a bed", forge: "the forge", altar: "an altar", door: "the door", "way-in": "the way in", gate: "the gate", window: "a window",
      "high-ground": "high ground", "stall-front": "a market stall", stove: "the kitchen fire", corner: "a corner", biggest: "the biggest room",
      trough: "a trough", centre: "the centre" }[w] ?? w;
  };
  // n points about so many yards from somebody, side by side, on ground they see with no wall and no fence between: a fight set up
  // "eight yards off" landed in the pen beyond the fence, 12 yards away and out of sight (second practice night, #203).
  // side: "east" of them. -> {pts, note}
  function pointsOff(t, n, size, o) {
    const want = t.yards / YD * S, seen = new Set(), all = [];
    for (const k of reach(startCell(t.p), Math.round((t.yards / YD + 4) * 4)).order) {
      const c = snap(centre(k), size), key = `${Math.round(c.x)},${Math.round(c.y)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (dist(c, t.p) < S * 0.9 || crossesFeet(t.p, c) || !clearSight(t.p, c)) continue;
      all.push({ ...c, miss: Math.abs(dist(c, t.p) - want) });
    }
    const about = t.side ? all.filter((c) => { const a = Math.atan2(c.y - t.p.y, c.x - t.p.x) - DIRS.indexOf(t.side) * Math.PI / 4; return Math.cos(a) > 0.6; }) : all;
    const pts = [], taken = [...(o.taken ?? [])];
    for (const list of [about, ...(about.length < all.length ? [all] : [])]) {
      while (pts.length < n) {
        const cost = (c) => c.miss + (pts.length ? 0.5 * Math.min(...pts.map((q) => dist(q, c))) : 0);
        const c = list.filter((x) => !pts.includes(x)).sort((a, b) => cost(a) - cost(b)).find((x) => !free(x, size, { ...o, taken }).length);
        if (!c) break;
        c.r = size * S / 2;
        pts.push(c); taken.push(c);
      }
    }
    const is = (c) => Math.round(dist(c, t.p) / S * YD), short = pts.filter((c) => c.miss > S * 1.25 || !about.includes(c));
    return { pts: pts.map((c) => ({ x: c.x, y: c.y, r: c.r })), note: !short.length ? ""
      : `no open ground ${t.yards} yards ${t.side ? `${t.side} of` : "from"} ${t.who}, in their sight and with nothing between: ${[...new Set(short.map((c) => `${is(c)} yards ${compass(t.p, c)}`))].join(", ")} instead` };
  }
  // points for one want, given what is placed so far; null when the map has no such thing at all
  function wantPoints(w, k, size, o) {
    const [kind, word] = String(w).includes(":") ? String(w).split(":") : [null, String(w)];
    const inArea = p => (o.within == null || (o.within.region != null ? regionAt(p) === o.within.region : inPoly(p, o.within.poly)));
    if (kind === "room" || kind === "area") {
      const r = rooms.filter(x => lc(x.name).includes(lc(word))).map(x => ({ region: regionAt(x.at), p: x.at, name: x.name }))
        .concat(areas.filter(x => lc(x.name).includes(lc(word))).map(x => ({ poly: x.poly, p: polyCentre(x.poly), name: x.name })));
      if (!r.length) return null;
      const t = r[0];
      return nearestFree(t.p, k, size, { ...o, region: t.region, poly: t.poly, spread: o.spread, maxSq: 60 });
    }
    if (kind === "near") {
      const t = tokens.find(x => lc(x.name).includes(lc(word)));
      if (!t) return null;
      return nearestFree(t, k, size, { ...o, maxSq: 6 });
    }
    if (word === "door" || word === "way-in" || word === "gate") {
      if (word === "gate") {
        const g = resolve("gate", o.req);
        if (!g || g.error) return null;
        if (g.type === "door") return doorPoints(g.door, k, size, o);
        if (g.type === "spot") return spotPoints(g.spot, k, size, o);
        return nearestFree(pointOf(g), k, size, { ...o, poly: g.poly });
      }
      const target = word === "door" && o.req?.of ? resolveDoor(o.req.of, o.req) : (ways[0] ? resolveDoor(ways[0].name, o.req) : null);
      if (!target || target.error) return ways[0] ? nearestFree(ways[0].at, k, size, o) : null;
      // a way in's door: stand on the way in's side of it (the sandbox pedlar stood in the store room behind the yard door)
      if (target.type === "door") return doorPoints(target.door, k, size, target.from ? { ...o, insideRegion: o.insideRegion ?? regionAt(target.from) } : o);
      return nearestFree(target.p, k, size, o);
    }
    if (word === "biggest") {
      for (const id of bigOrder()) { const got = nearestFree(middleOf(id), k, size, { ...o, region: id, spread: o.spread, maxSq: 60 }); if (got.length) return got; }
      return null;
    }
    if (word === "centre") return nearestFree({ x: B.x + B.w / 2, y: B.y + B.h / 2 }, k, size, o);
    if (word === "corner") {
      const id = o.within?.region ?? biggest(); if (id < 0) return null;
      const cand = nearestFree(middleOf(id), 400, size, { ...o, region: id, maxSq: 60 });
      const wallBy = (p, dx, dy) => { for (let s = 1; s <= 6; s++) { const k2 = cell(p.x + dx * s * cs, p.y + dy * s * cs); if (k2 < 0 || stepWall[k2]) return true; } return false; };
      return cand.filter(p => (wallBy(p, 1, 0) || wallBy(p, -1, 0)) && (wallBy(p, 0, 1) || wallBy(p, 0, -1))).slice(0, k);
    }
    // a spot kind: every spot of that kind (in the named area, when there is one), seats shared round the tables
    const list = allSpots().filter(sp => sp.kind === lc(word) && inArea(sp.at)).sort((a, b) => inNook(a.at, size) - inNook(b.at, size));
    if (!list.length) return null;
    const out = [];
    if (o.spread && list.length > 1) {
      // one at each spot in turn, so patrons sit at different tables
      for (let round = 0; out.length < k && round < 8; round++) {
        let any = false;
        for (const sp of list) {
          if (out.length >= k) break;
          const got = spotPoints(sp, 1, size, { ...o, gap: 1.5, avoid: [...(o.avoid ?? []), ...out], taken: [...(o.taken ?? []), ...out] });
          if (got.length) { out.push(got[0]); any = true; }
        }
        if (!any) break;
      }
    } else {
      const order = o.near ? [...list].sort((a, b) => dist(a.at, o.near) - dist(b.at, o.near)) : list;
      for (const sp of order) { if (out.length >= k) break; out.push(...spotPoints(sp, k - out.length, size, { ...o, taken: [...(o.taken ?? []), ...out] })); }
    }
    return out;
  }
  const roleOf = (roles, name) => {
    const n = lc(name), sing = /ies$/.test(n) ? n.replace(/ies$/, "y") : n.replace(/(?<!s)s$/, "");
    for (const [key, r] of Object.entries(roles ?? {})) {
      if (key.startsWith("_")) continue;
      const names = [key, ...(r.aliases ?? [])].map(lc);
      if (names.includes(n) || names.includes(sing)) return { key, ...r };
    }
    return null;
  };
  // req: {at?, role?, n, size, side, together?, of?, pcs?: [{x, y}], ignore?: Set, taken?, seed?}
  function place(req, roles) {
    const n = Math.max(1, Number(req.n ?? 1)), size = Math.max(0.5, Number(req.size ?? 1));
    const side = lc(req.side ?? "hostile");
    const role = req.role ? roleOf(roles, req.role) : null;
    const spread = req.together === false || (req.together == null && n > 1 && (side === "neutral" || side === "friendly" || !!role?.spread));
    const base = { ignore: req.ignore, taken: [...(req.taken ?? [])], seed: req.seed, req, mover: req.mover ?? null };
    const notes = [];
    let pts = [];
    if (req.role && !role) notes.push(`no role "${req.role}" in placement-roles.json`);
    const target = req.at != null ? resolve(req.at, req) : null;
    if (!target || ["room", "area"].includes(target.type)) base.asked = null;     // its middle is only where the search starts
    if (target?.error) return { error: target.error, points: [] };
    const within = target && (target.type === "room" || target.type === "area") ? { region: target.region, poly: target.poly } : null;
    const fromWants = (list, first) => {
      let missing = null;
      for (const w of list ?? []) {
        if (pts.length >= n) break;
        const got = wantPoints(w, n - pts.length, size, { ...base, taken: [...base.taken, ...pts], avoid: spread ? pts : [], spread, within, near: target?.p });
        if (first && !missing && (!got || got.length < n - pts.length)) missing = { w, none: !got };
        if (got?.length) pts.push(...got.slice(0, n - pts.length).map(p => ({ ...p, how: w })));
      }
      return missing;
    };
    if (target && (target.type === "spot")) {
      pts = spotPoints(target.spot, n, size, base);
      if (pts.length < n) {
        if (Number.isFinite(capOf(target.spot))) notes.push(`${target.spot.name}: room for ${pts.length} more`);
        pts.push(...nearestFree(target.spot.at, n - pts.length, size, { ...base, taken: [...base.taken, ...pts], region: regionAt(target.spot.at), spread: false, maxSq: 10 }));
      }
    } else if (target && (target.type === "room" || target.type === "area")) {
      if (role) {
        const miss = fromWants(role.wants, true);
        if (miss && pts.length < n) notes.push(`asked for ${wantWords(miss.w)} in ${target.name}: ${miss.none ? "there is none" : shortWords(miss.w, size)}`);
      }
      if (pts.length < n) pts.push(...nearestFree(target.p, n - pts.length, size, { ...base, taken: [...base.taken, ...pts], avoid: spread ? pts : [], region: target.region, poly: target.poly, spread, maxSq: 80 }));
    } else if (target && target.type === "off") {
      const got = pointsOff(target, n, size, base);
      pts = got.pts;
      if (got.note) notes.push(got.note);
    } else if (target && target.type === "door") {
      pts = doorPoints(target.door, n, size, base);
    } else if (target && target.type === "unseen") {
      const ofT = req.of ? resolve(req.of, req) : null;
      if (ofT?.error) return { error: ofT.error, points: [] };
      const ofP = pointOf(ofT);
      const region2 = ofT ? (ofT.region ?? (ofP ? regionAt(ofP) : null)) : null;
      pts = unseen(req.pcs ?? [], { ...base, n, size, region: region2, anchor: ofP ?? undefined });
      if (!pts.length) return { error: `nowhere${ofT && !ofT.error ? ` in ${ofT.name}` : " here"} is out of every PC's sight`, points: [] };
    } else if (target) {
      pts = nearestFree(target.p, n, size, { ...base, spread: false });
    } else if (role) {
      const miss = fromWants(role.wants, true);
      if (pts.length < n) fromWants(role.else, false);
      if (miss) notes.push(`asked for ${wantWords(miss.w)}: ${miss.none ? `this map has no ${wantWords(miss.w).replace(/^(a|an|the|behind the|behind a) /, "")}` : shortWords(miss.w, size)}`);
    }
    if (pts.length < n && !(target && target.type === "unseen")) {
      // the last resort: open floor nearest the centre of the biggest room, or the centre
      // (with no target, the biggest room with free floor: a room all marked solid gives way to the next)
      const more = (anchor, loose) => nearestFree(anchor, n - pts.length, size, { ...base, taken: [...base.taken, ...pts], avoid: spread ? pts : [], spread, maxSq: 80, loose });
      if (!target?.p) for (const id of bigOrder()) { if (pts.length >= n) break; pts.push(...more(middleOf(id), false)); }
      if (pts.length < n) { const id = biggest(); pts.push(...more(target?.p ?? (id >= 0 ? middleOf(id) : { x: B.x + B.w / 2, y: B.y + B.h / 2 }), true)); }
    }
    if (SQ) {
      // on squares every point ends where Foundry snaps the token, on a free square (a seat, a door's side or a spot's
      // point is drawn off the squares): its own square when that is free, else the nearest free one
      const onSq = [];
      for (const p of pts.slice(0, n)) {
        const q = snap(p, size), taken = [...base.taken, ...onSq];
        if (!free(q, size, { ...base, taken }).length && !crossesFeet(p, q) && !wrongNook(p, size)(q)) { onSq.push({ ...q, r: size * S / 2, how: p.how }); continue; }
        const near = nearestFree(q, 1, size, { ...base, asked: p, taken, region: regionAt(p) >= 0 ? regionAt(p) : undefined, maxSq: 10 })[0]
          ?? nearestFree(q, 1, size, { ...base, asked: p, taken, maxSq: 40, loose: true })[0];
        if (near) onSq.push({ ...near, how: p.how });
      }
      pts = onSq;
    }
    const away = p => (target?.type === "off" ? `, ${Math.round(dist(p, target.p) / S * YD)} yards ${compass(target.p, p)} of ${target.who}` : "");
    const points = pts.slice(0, n).map(p => ({ x: Math.round(p.x), y: Math.round(p.y), words: describe(p) + away(p) }));
    if (points.length < n) notes.push(`room for only ${points.length} of ${n}`);
    if (!P.marked) notes.push("this map is not marked: furniture is not known");
    return { points, note: notes.join("; "), name: target?.name ?? (role ? role.key : null) };
  }

  // ---- two tokens never share a square (#106) ----
  const GRID = SQ ? { square: true, size: S, x: GX, y: GY } : null;
  function stacks() {
    const out = [];
    for (let i = 0; i < tokens.length; i++) for (let j = i + 1; j < tokens.length; j++) if (stacked(tokens[i], tokens[j], GRID)) out.push([tokens[i], tokens[j]]);
    return out;
  }
  const STEP_MAX = 10;                              // squares: past this there is "no free ground" to step to
  const sqWords = n => (n <= 1 ? "one square" : `${n} squares`);
  // Where token id steps aside to: the nearest free square in its own room, never across a wall, within STEP_MAX
  // squares; of the few nearest, one that keeps it in reach of every token in `keep` (those it is Engaged with) first.
  function stepAside(id, o = {}) {
    const t = tokens.find(x => x.id === id);
    if (!t) return { error: "no such token" };
    const size = (2 * t.r) / S, from = { x: t.x, y: t.y }, home = regionAt(t);
    const cand = nearestFree(t, 8, size, { region: home >= 0 ? home : undefined, ignore: new Set([t.id]), mover: t, maxSq: STEP_MAX })
      .filter(c => !crossesFeet(from, c) && dist(c, from) <= (STEP_MAX + 0.5) * S);
    if (!cand.length) return { error: `no free ground within ${STEP_MAX} squares` };
    const keep = (o.keep ?? []).map(k => tokens.find(x => x.id === k)).filter(Boolean);
    const inReach = c => keep.every(k => Math.max(Math.abs(c.x - k.x), Math.abs(c.y - k.y)) <= t.r + k.r + S * 0.55);
    const d0 = dist(cand[0], from);
    const to = (keep.length ? cand.find(c => inReach(c) && dist(c, from) <= d0 + S * 1.05) : null) ?? cand[0];
    const n = Math.max(1, Math.round(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)) / S));
    return { to: { x: Math.round(to.x), y: Math.round(to.y) }, from, n, dir: compass(from, to), words: describe(to),
      how: `stepped ${sqWords(n)} ${compass(from, to)}` };
  }
  // The plan that clears every stack: NPCs step aside (moved here in the engine too, so the next one sees them
  // there), a PC is never moved. o: {arrived: [ids], showing: [ids], keep: {<id>: [ids it is Engaged with]}}
  //   -> {moved: [{id, name, on, onPc, from, to, n, dir, words, how}], pcs: [{a, b}], hidden: [{pc, npc}],
  //       stuck: [{id, name, on, why}]}    (a, b, pc, npc: {id, name})
  function unstack(o = {}) {
    const arrived = o.arrived ?? [], showing = o.showing ?? [];
    const out = { moved: [], pcs: [], hidden: [], stuck: [] }, done = new Set();
    const nm = t => ({ id: t.id, name: t.name ?? "a token" });
    for (let guard = 0; guard < 60; guard++) {
      const pair = stacks().find(([a, b]) => !done.has(`${a.id}|${b.id}`));
      if (!pair) break;
      const [a, b] = pair, plan = stackPlan(a, b, arrived, showing);
      if (plan.kind === "pcs") { done.add(`${a.id}|${b.id}`); out.pcs.push({ a: nm(a), b: nm(b) }); continue; }
      if (plan.kind === "hidden") { done.add(`${a.id}|${b.id}`); out.hidden.push({ pc: nm(plan.pc), npc: nm(plan.npc) }); continue; }
      if (plan.kind === "held") { done.add(`${a.id}|${b.id}`); continue; }
      const t = plan.step, s = stepAside(t.id, { keep: o.keep?.[t.id] ?? [] });
      if (s.error) { done.add(`${a.id}|${b.id}`); out.stuck.push({ id: t.id, name: t.name, on: plan.on.name, onPc: !!plan.on.pc, why: s.error }); continue; }
      t.x = s.to.x; t.y = s.to.y;
      out.moved.push({ id: t.id, name: t.name, on: plan.on.name, onPc: !!plan.on.pc, ...s });
    }
    return out;
  }

  Object.assign(P, {
    stacks, stepAside, unstack, grid: GRID,
    free, nearestFree, unseen, inNook, route, wallSnap, findings, fix, describe, place, resolve, pointOf, clearSight, snap,
    room: p => roomName(regionAt(p)), regionAt, roomName, areaAt, spotAt, outside, biggest,
    rooms: () => regions.map(r => ({ id: r.id, name: roomName(r.id), named: !!r.name, edge: r.edge, area: r.area, centre: { x: r.cx, y: r.cy } })),
    spots: allSpots, occupants, capacity: capOf,
    setPlayed: list => { played = (list ?? []).map(s => ({ ...s, kind: s.kind ? lc(s.kind) : null })); },
    tokens: () => tokens,
    addToken: t => { tokens.push({ ...t, r: Math.max(Number(t.w) || S, Number(t.h) || S) / 2 }); },
    moveToken: (id, p) => { const t = tokens.find(x => x.id === id); if (t) { t.x = p.x; t.y = p.y; } },
    removeToken: id => { tokens = tokens.filter(x => x.id !== id); },
    doors: () => doors.map(d => ({ id: d.id, name: doorName(d), named: !!d.name, ds: d.ds, c: d.c })), doorName,
    stats: () => ({ cells: N, walls: walls.length, solids: solids.length, rooms: regions.length, runs: runs.length })
  });
  return P;
}

// ---------- marks: map-image pixels to scene pixels ----------
// marks = {rooms: [{name, at: [x, y]}], solid: [[x, y, w, h] | {poly: [[x, y], ...], name?, wall?}], areas: [{name, poly}],
// spots: [{name, at, kind?, cap?, size?, seats?}]}: in the picture's pixels, like a catalogue entry's ways_in and spots.
function fromMarks(marks, off = { x: 0, y: 0 }, k = 1) {
  const P2 = ([x, y]) => ({ x: off.x + Number(x) * k, y: off.y + Number(y) * k });
  const solid = (marks?.solid ?? []).map(s => Array.isArray(s)
    ? { poly: [P2([s[0], s[1]]), P2([s[0] + s[2], s[1]]), P2([s[0] + s[2], s[1] + s[3]]), P2([s[0], s[1] + s[3]])] }
    : { poly: s.box ? (c => boxPoly(c.x, c.y, s.box[2] * k, s.box[3] * k, s.box[4] ?? 0))(P2([s.box[0], s.box[1]])) : s.poly.map(P2),
      name: s.name ?? null, ...(s.spot ? { spot: s.spot } : {}), ...(s.walk ? { walk: true } : {}), ...(s.wall ? { wall: true } : {}) });
  return {
    rooms: (marks?.rooms ?? []).map(r => ({ name: r.name, at: P2(r.at) })),
    areas: (marks?.areas ?? []).map(a => ({ name: a.name, poly: a.poly.map(P2) })),
    solids: solid,
    spots: (marks?.spots ?? []).map(s => ({ ...s, at: P2(s.at), seats: s.seats ? s.seats.map(P2) : null }))
  };
}

// The walls of a map that is a picture alone (a ship's decks, source.img): marks.walls, in picture pixels, one entry a line of points:
// {line: [[x, y], ...], name?, door?: a door's two ends, open?: it stands open, low?: stops feet, not eyes (a rail, bars, a deck's edge), curtain?: eyes, not feet}
//   -> [{c: [x1, y1, x2, y2], feet, eyes, door, open, name}]
function wallsOf(marks, off = { x: 0, y: 0 }) {
  const out = [];
  for (const w of marks?.walls ?? []) for (let i = 1; i < w.line.length; i++) {
    const [a, b] = [w.line[i - 1], w.line[i]];
    out.push({ c: [off.x + a[0], off.y + a[1], off.x + b[0], off.y + b[1]].map(Math.round), feet: !w.curtain, eyes: !w.low, door: !!w.door, open: !!w.open, name: w.name ?? null });
  }
  return out;
}

const api = { prepare, fromMarks, wallsOf, boxPoly, segDist, segCross, inPoly, polyDist, polyHitsSeg, compass, OPEN, LOCKED, version: 2,
  takesSquare, mayShare, squaresOf, stacked, stackPlan, pairUp };
if (typeof module !== "undefined" && module.exports) module.exports = api;
root.MalusPlacement = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
