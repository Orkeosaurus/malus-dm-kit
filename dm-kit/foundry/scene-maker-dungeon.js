// Scene Maker: places made from scratch (dungeons, caves, tunnels; later crypts, sewers, mines and
// outdoor ground). Brief: project files briefs/dm-dungeon-maker.md. Loaded by scene-maker.js.
//
// One pipeline:  request -> theme -> plan -> field and mask -> outlines -> walls and doors
//                -> picture -> scene data -> checks -> answer
// Everything up to "picture" is plain JavaScript with no Foundry in it, so it runs and is tested in
// node. The picture is drawn on a 2D canvas (OffscreenCanvas in Foundry, a page in the preview).
//
// GENERIC: the look of every maker and land lives in scene-maker-themes.json as numbers, colours and
// texture names. No lore, no campaign, no book text here. No AI art: textures come from art on the
// PC, or are made here from seeded noise.
//
// Units: one square = 2 yards = 100 px in the picture. The mask has CELL cells per square.

(function (root) {
"use strict";

const PX = 100;                 // pixels per square
const CELL = 4;                 // mask cells per square
const MAX_W = 72, MAX_H = 54;   // squares; big maps get fewer pixels a square (see make)
const MAX_ROOMS = 14;
const MAX_WALLS = 700;
const MARGIN = 2.5;             // squares of rock around everything
const MAX_PICTURE = 4800 * 3600; // pixels in one picture

// ---------- seeded random ----------
function hash(str) {
  let h = 2166136261 >>> 0;
  for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function rng(seed) {
  let t = seed >>> 0;
  const f = () => { t = (t + 0x6D2B79F5) >>> 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.chance = p => f() < p;
  return f;
}
// value noise; period > 0 makes it tile every `period` units
function noise2(seed, period = 0) {
  const r = rng(seed), N = 256, perm = new Uint8Array(512), val = new Float32Array(N);
  for (let i = 0; i < N; i++) { perm[i] = i; val[i] = r(); }
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < N; i++) perm[i + N] = perm[i];
  const P = period > 0 ? period : 0;
  const lat = (x, y) => { if (P) { x = ((x % P) + P) % P; y = ((y % P) + P) % P; } return val[perm[(x & 255) + perm[y & 255]]]; };
  const s = t => t * t * (3 - 2 * t);
  const n = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = s(x - xi), yf = s(y - yi);
    const a = lat(xi, yi), b = lat(xi + 1, yi), c = lat(xi, yi + 1), d = lat(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  n.fbm = (x, y, oct = 4) => {     // 0..1; with a period, octave k tiles at period * 2^k
    let sum = 0, amp = 0.5, tot = 0, f = 1;
    for (let o = 0; o < oct; o++) { sum += amp * n(x * f + o * 17.3 * (P ? 0 : 1), y * f + o * 9.1 * (P ? 0 : 1)); tot += amp; amp *= 0.5; f *= 2; }
    return sum / tot;
  };
  return n;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const lc = s => String(s ?? "").trim().toLowerCase();

// ---------- theme ----------
function mergeDeep(a, b) {
  const o = { ...a };
  for (const [k, v] of Object.entries(b ?? {})) {
    if (k.startsWith("_")) continue;
    o[k] = (v && typeof v === "object" && !Array.isArray(v) && a?.[k] && typeof a[k] === "object" && !Array.isArray(a[k])) ? mergeDeep(a[k], v) : v;
  }
  return o;
}
function themeOf(themes, req, ages) {
  const notes = [];
  const kinds = themes.kinds ?? {}, makers = themes.makers ?? {}, lands = themes.lands ?? {};
  const kind = lc(req.kind) || "cave";
  if (!kinds[kind]) return { error: `make kinds: ${Object.keys(kinds).join(", ")}` };
  const K = kinds[kind];
  let by = lc(req.by) || K.by || "natural";
  if (!makers[by]) { notes.push(`no look for "${req.by}", used ${K.by || "natural"}`); by = K.by || "natural"; }
  let land = lc(req.land) || lc(themes.defaultLand) || "reikland";
  if (!lands[land]) { notes.push(`no land "${req.land}", used ${themes.defaultLand || "reikland"}`); land = lc(themes.defaultLand) || "reikland"; }
  // squatters: someone else lives here now. Only their traces are drawn (bedding, fires, loot,
  // barricades), never tokens: whom to cast is the DM's. Who it is: `now`, or for an old Dwarf place a roll (tenantsOf).
  const told = lc(req.now), nobody = ["nobody", "none", "empty"].includes(told);
  let now = nobody ? null : told || null;
  if (now && !makers[now]) { notes.push(`no look for "${req.now}" (now), makers: ${Object.keys(makers).join(", ")}`); now = null; }
  if (now === by) now = null;
  const age = ageOf(themes, req, ages, by, notes, !now && lc(req.state) && lc(req.state) !== "abandoned" ? `age shows only where nobody lives: drawn "${lc(req.state)}"` : null);
  const tenants = !told && age?.wood ? tenantsOf(themes, req, by, seedOf(req, kind, by), notes) : null;
  if (tenants && tenants.who !== "nobody") now = tenants.who;
  const state = now || age ? "abandoned" : (lc(req.state) || K.state || (by === "natural" ? "abandoned" : "in use"));
  let t = mergeDeep(themes.base ?? {}, K);
  if (makers[by].like && makers[makers[by].like]) t = mergeDeep(t, makers[makers[by].like]);   // a maker can start from another
  t = mergeDeep(t, makers[by]);
  const KB = K.byMaker?.[by];
  if (KB?.like && makers[KB.like]) { const M = makers[KB.like]; t = mergeDeep(t, M.like && makers[M.like] ? mergeDeep(makers[M.like], M) : M); }   // a kind's own look for this maker
  if (KB) t = mergeDeep(t, KB);
  t = mergeDeep(t, { land: lands[land] });
  if (t.states?.[state]) t = mergeDeep(t, t.states[state]);
  if (K.force) t = mergeDeep(t, K.force);                 // what every place of this kind keeps (a sewer is unlit)
  // what the place is for: the DM's purpose, else the kind's or the maker's default
  const P = themes.purposes ?? {};
  let purposeName = lc(req.purpose) || lc(KB?.purpose) || lc(K.purpose) || lc(t.purpose) || null;
  if (purposeName === "none") purposeName = null;
  else if (purposeName && !P[purposeName]) { notes.push(`no purpose "${req.purpose}", purposes: ${Object.keys(P).join(", ")}`); purposeName = lc(t.purpose) && P[lc(t.purpose)] ? lc(t.purpose) : null; }
  let programme = purposeName ? P[purposeName] : null;
  if (programme && t.purposeByMaker?.[purposeName]) programme = mergeDeep(programme, t.purposeByMaker[purposeName]);
  const allRoles = Object.values(P).filter(p => p && p.roles).flatMap(p => p.roles).filter(R => !R.entry);
  let squat = null;
  if (now) {
    const M = makers[now], S = mergeDeep(M.like && makers[M.like] ? makers[M.like] : {}, M);
    const SQ = themes.squat ?? {};
    squat = { by: now, light: S.light ?? null, dressing: S.dressing ?? {}, bits: S.bits, looks: S.squatLooks ?? SQ.looks?.[now] ?? `signs that ${now} live here now`,
      recipes: mergeDeep(SQ.default ?? {}, SQ.byMaker?.[now] ?? {}) };
  }
  return { ...t, kind, by, landName: land, state, age: age?.wood ? age : null, notes, purposeName, programme, allRoles, furnish: themes.furnish ?? {}, squat, tenants, art: mergeDeep(themes.art ?? {}, t.art ?? {}), artFit: mergeDeep(themes.artFit ?? {}, t.artFit ?? {}) };
}

// ---------- the years (#190; brief project-files/briefs/places-that-age.md) ----------
// `age` says how long a place has stood empty. The ladder of ages is the Malus Narrator module's ages.js, handed in by
// scene-maker.js; what each age does is the themes file's "ages", one row each for decades, centuries and millennia.
// Wood, rope and cloth go by the true age, stone, roofs and water by the age the stone looks: Dwarf stone is a step
// younger (Dustin, 2027-01-01). The years fall on the same place the seed gives without them, each from dice of its
// own, so the same seed is nearly always the same place, older (a layout that no longer holds is drawn again, as ever),
// and a place with no age is drawn as it always was.
// -> { rung, wood, stone: steps past the years (0 to 3), looks: the stone's own rung, w, s: the row for each } | null; why
// not is added to the notes
function ageOf(themes, req, ages, by, notes, refuse) {
  if (req.age == null || req.age === "") return null;
  if (!ages) { notes.push("ages.js did not load (Malus Narrator module), so the age is not drawn: F5 and make it again under another name"); return null; }
  const rung = ages.rungOf(req.age), T = themes.ages ?? {};
  if (!rung) { notes.push(`no age "${req.age}": decades, centuries, millennia or a number of years`); return null; }
  if (refuse) { notes.push(refuse); return null; }
  const looks = ages.younger(rung, T.younger?.[by] ?? 0), wood = ages.pastYears(rung), stone = ages.pastYears(looks);
  if (!wood) notes.push(`${req.age}: age shows only from decades on, so it is an ordinary abandoned place`);
  return { rung, wood, stone, looks, w: T.wood?.[wood - 1] ?? {}, s: T.stone?.[stone - 1] ?? {}, stoneDoors: (T.stoneDoors ?? []).includes(by), look: T.look ?? {} };
}
// ---------- who lives in an old hold now ----------
// The DM's `now` says it. With none, a table is rolled for an old place of a maker the themes file's "holds" lists: for a
// lost hold the books name, when `where` or the place's own name says it is there; else for the range `where` names or the
// travel maps put it in (out of every range: the rest of the Old World); with no `where` they know, for the range the party
// is in. req.sheet: { where, party }, points on the world sheet that scene-maker.js took from the travel maps. The roll has
// dice of its own from the place's seed: the same place, the same people.
const plain = s => lc(s).normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").replace(/[^a-z0-9]+/g, " ").trim().replace(/^(?:(?:in|inside|under|beneath|the) )+/, "");
const NEAR = /\b(near|by|close|miles?|days?|hours?|(north|south|east|west) of|above|outside|beyond|between|towards?|from|past)\b/;
// the longest name in `list` that the text holds (an s after it too: "Karak Ungor's gate") -> [name, row, is it only near it] | null
function namedIn(list, text, aliases = true) {
  const t = plain(text); let best = null, len = 0;
  for (const [name, row] of Object.entries(list ?? {})) {
    if (row.alone?.includes(t)) return [name, row, false];
    for (const n of [...(row.alone ? [] : [name]), ...(aliases ? row.names ?? [] : [])].map(plain)) {
      const at = n.length > len ? ` ${t} `.search(new RegExp(` ${n}s? `)) : -1;
      if (at >= 0) { best = [name, row, NEAR.test(t.slice(0, at))]; len = n.length; }
    }
  }
  return best;
}
// the range a point on the world sheet lies in, the one it is deepest in where two meet | null
function rangeAt(ranges, at) {
  let best = null, edge = 0;
  for (const [name, row] of Object.entries(ranges ?? {})) for (const [x, y, r] of row.at) { const d = Math.hypot(at[0] - x, at[1] - y) - r; if (d <= edge) { best = [name, row]; edge = d; } }
  return best;
}
// -> { who: a maker or "nobody", name, says: what the books say of a hold they name, d: the d100, bands: [[who, from, to]] } | null
function tenantsOf(themes, req, by, seed, notes) {
  const H = themes.holds; if (!H?.makers?.includes(by)) return null;
  const { where: spot, party } = req.sheet ?? {}, asked = typeof req.where === "string" ? req.where : "", rest = [H.elsewhere.name, H.elsewhere];
  const byWhere = namedIn(H.lost, asked), lost = byWhere ?? namedIn(H.lost, req.place, false), round = l => l?.[2] ? [l[1].in, H.ranges[l[1].in]] : null;   // near a lost hold is not in it
  const told = round(byWhere) ?? namedIn(H.ranges, asked) ?? (spot ? rangeAt(H.ranges, spot) ?? rest : null) ?? round(lost), here = party ? rangeAt(H.ranges, party) : null;
  const [name, row] = (lost && !lost[2] ? lost : null) ?? told ?? here ?? rest;
  if (req.where && !lost && !told) notes.push(`no "${asked || JSON.stringify(req.where)}" among the ranges, or as one place on the travel maps, so who lives here was rolled for ${name}${here ? ", where the party is" : ""}`);
  const d = rng(hash(`who lives here|${seed}`)).int(1, 100), bands = []; let top = 0;
  for (const [who, n] of Object.entries(row.who)) { bands.push([who, top + 1, top + n]); top += n; }
  return { who: bands.find(([, , to]) => d <= to)[0], name, says: row.says ?? null, d, bands };
}
const tenantsLine = ({ who, name, says, d, bands }) => {
  const odds = bands.map(([w, a, b]) => `${w} ${a}-${b}`).join(", "), rolled = bands.length > 1 ? `rolled ${d}: ${who} (${odds})` : who;
  return `Who lives here now: ${says ? `${name} (the books: ${says}), ${rolled}` : `the table for ${name}, ${rolled}`}.${who === "nobody" ? " No signs of anyone." : ""}`;
};
// how many of n, as [least, most] shares: "a third to half"
const shareOf = ([a, b], n, r) => r.int(Math.ceil(a * n), Math.max(Math.ceil(a * n), Math.floor(b * n)));

// What the years do to the plan, before anything is dug: rooms filled in, passages that led on once. A filled room is
// taken out of the plan (its passage ends in a choked stump), so every later step, the path check too, sees only what
// can still be walked.
function agePlan(plan, theme, req, r) {
  const S = theme.age.s, { rooms } = plan, lit = [].concat(Array.isArray(req.lit) ? req.lit : []).map(lc);
  plan.ageSeed = Math.floor(r() * 2 ** 32); plan.stumps = []; plan.filled = [];
  if (S.fill) {
    const gone = new Set(), want = shareOf(S.fill, rooms.length, r);
    const leadsOn = o => rooms.some(q => !gone.has(q.i) && q.annex && q.parent === o.i) || plan.links.some(l => l.tree && l.a === o.i && !gone.has(l.b));
    while (gone.size < want) {   // from the ends inwards, so nothing that is left was behind it
      const can = rooms.filter(o => o.i !== 0 && !gone.has(o.i) && !o.asked && !lit.includes(lc(o.name)) && !leadsOn(o) && !plan.exits.some(x => x.asked && x.from === o.i));
      if (!can.length) break;
      gone.add(r.pick(can).i);
    }
    const keptBy = o => { let p = rooms[o.parent]; while (gone.has(p.i)) p = rooms[p.parent]; return p; };
    plan.filled = rooms.filter(o => gone.has(o.i)).map(o => ({ name: o.name, cx: o.cx, cy: o.cy, w: o.w, h: o.h, off: keptBy(o).name }));
    for (const l of plan.links) if (gone.has(l.a) !== gone.has(l.b)) plan.stumps.push(gone.has(l.b) ? { from: l.a, side: l.side, w: l.w, len: 1.4, choked: true } : { from: l.b, side: OPP[l.side], w: l.w, len: 1.4, choked: true });
    for (const a of rooms) if (a.annex && gone.has(a.i) && !gone.has(a.parent)) plan.stumps.push({ from: a.parent, side: a.side, at: SIDES[a.side][0] ? a.cy : a.cx, w: 1.5, len: 1, choked: true });
    const at = new Map(); plan.rooms = rooms.filter(o => !gone.has(o.i)); plan.rooms.forEach((o, i) => at.set(o.i, i));
    plan.links = plan.links.filter(l => at.has(l.a) && at.has(l.b)).map(l => ({ ...l, a: at.get(l.a), b: at.get(l.b) }));
    plan.exits = plan.exits.filter(x => x.from < 0 || at.has(x.from)); plan.dead = plan.dead.filter(d => at.has(d.from));
    for (const e of [...plan.exits, ...plan.dead, ...plan.stumps]) if (e.from >= 0) e.from = at.get(e.from);
    plan.rooms.forEach((o, i) => { o.i = i; if (o.parent >= 0) o.parent = at.get(o.parent); });
  }
  if (S.falls && ![].concat(req.features ?? []).map(lc).includes("no collapse")) {
    plan.falls = r.int(...S.falls);
    // what may fall is never the only way through; where the place has too few such passages, one more once led on from here
    const spare = plan.links.filter(l => !l.tree).length + plan.exits.filter(x => x.from >= 0 && !x.asked).length + plan.dead.length;
    for (let n = spare; n < plan.falls; n++) { const s = lostWay(plan, r); if (!s) break; plan.stumps.push(s); }
  }
}
// a side of a room with nothing on it and enough rock beyond for a passage that once led on
function lostWay(plan, r) {
  const { rooms } = plan, key = (x, y) => `${x},${y}`, used = new Set(["0s"]), full = new Set(), take = (i, s) => {
    used.add(i + s); const o = rooms[i]; if (o.slot) full.add(key(o.slot[0] + SIDES[s][0], o.slot[1] + SIDES[s][1])); };
  for (const o of rooms) { if (o.slot) full.add(key(...o.slot)); if (o.annex) take(o.parent, o.side); }
  for (const l of plan.links) { take(l.a, l.side); take(l.b, OPP[l.side]); }
  for (const e of [...plan.exits, ...plan.dead, ...plan.stumps]) if (e.from >= 0) take(e.from, e.side);
  const boxes = rooms.map(o => [o.cx - o.w / 2, o.cy - o.h / 2, o.cx + o.w / 2, o.cy + o.h / 2]);
  for (const x of plan.exits) if (x.from >= 0) { const o = rooms[x.from], [dx, dy] = x.d; boxes.push([dx < 0 ? -MARGIN : o.cx, dy < 0 ? -MARGIN : o.cy, dx > 0 ? plan.W + MARGIN : o.cx, dy > 0 ? plan.H : o.cy]); }
  const can = [];
  for (const o of rooms) if (o.slot) for (const [side, [dx, dy]] of Object.entries(SIDES)) {
    if (used.has(o.i + side) || full.has(key(o.slot[0] + dx, o.slot[1] + dy))) continue;
    const rock = (dx > 0 ? plan.W + MARGIN - o.cx - o.w / 2 : dx < 0 ? o.cx - o.w / 2 + MARGIN : dy > 0 ? plan.H - o.cy - o.h / 2 : o.cy - o.h / 2 + MARGIN) - 1.8, len = Math.min(4, rock);
    if (len < 2.4) continue;
    const ex = o.cx + dx * (o.w / 2 + len), ey = o.cy + dy * (o.h / 2 + len), pad = 2, wx = o.cx + dx * o.w / 2, wy = o.cy + dy * o.h / 2;
    const b = [Math.min(wx, ex) - (dx ? 0 : pad), Math.min(wy, ey) - (dy ? 0 : pad), Math.max(wx, ex) + (dx ? 0 : pad), Math.max(wy, ey) + (dy ? 0 : pad)];
    if (!boxes.some((q, i) => i !== o.i && q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1])) can.push({ from: o.i, side, len });
  }
  return can.length ? r.pick(can) : null;
}
// would these falls cut a room off? Walked on the mask, each fall as solid as rock
function cutsOff(L, walls) {
  const { nx, ny, ox, oy } = L.fd, floor = Uint8Array.from(L.floor), c = v => Math.floor(v * CELL);
  for (const w of walls) {
    const [x1, y1, x2, y2] = w.c.map(v => v / PX), n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * CELL * 2);
    for (let k = 0; k <= n; k++) { const i = c(lerp(x1, x2, k / n)), j = c(lerp(y1, y2, k / n)); for (const [a, b] of [[i, j], [i + 1, j], [i, j + 1]]) if (a >= 0 && b >= 0 && a < nx && b < ny) floor[b * nx + a] = 0; }
  }
  const seen = reachable(floor, nx, ny, nearestFloor(floor, nx, ny, [c(L.wayIn[0]), c(L.wayIn[1])]));
  return L.plan.rooms.some(o => !seen[nearestFloor(floor, nx, ny, [c(o.cx + ox), c(o.cy + oy)])]);
}
// Doors that have rotten off their hinges, or Dwarf stone ones that have fallen in: no door any more, a gap anyone walks
// through. One the DM asked to be locked still holds, and a secret one is still secret. Always the same ones first.
function rotDoors(doors, L, theme, r) {
  const age = theme.age, share = (age.stoneDoors ? age.s : age.w).rot ?? 0;
  const can = doors.filter(d => d.door === 1 && !(d.ds === 2 && L.plan.rooms.find(o => o.name === d.room)?.asked)).map(d => [r(), d]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
  const gone = new Set(can.slice(0, Math.ceil(share * can.length)));
  return { doors: doors.filter(d => !gone.has(d)), rotten: [...gone].map(d => ({ c: d.c, room: d.room, stone: age.stoneDoors, seed: Math.floor(r() * 1e9) })) };
}
// what rots away: wood, rope, cloth and straw. Stone, metal and bone stay; a chest stays, open and empty
const ROTS = new Set(["bed", "bunk", "pallet", "bedroll", "heap", "barrel", "barrels", "crates", "sacks", "shelf", "rack", "woodpile", "longtable", "table", "workbench", "coffin", "cart", "vat", "rug", "totem", "latrine", "straw", "tools", "banner", "barricade", "desk", "winch", "props"]);
const rotAway = (things, theme, r) => things.filter(t => { const u = r(); return t.squat || (t.t !== "loot" && !(ROTS.has(t.t) && u < (theme.age.w.gone ?? 0))); });
function ageThings(things, plan, theme, r) {   // the squatters' own things are not old
  const left = rotAway(things, theme, r);
  for (const t of left) if (t.t === "chest" && !t.squat) t.open = true;
  for (const o of plan.rooms) o.things = [...new Set(left.filter(t => t.room === o.name && !t.squat).map(t => t.t))].slice(0, 5).map(t => t === "chest" ? "chests, open and empty" : PIECES[t].label);
  return left;
}
// water standing in a room or two: never the way in, a lit room or one somebody lives in
function floodsOf(L, theme, lights, r) {
  const S = theme.age.s; if (!S.floods) return [];
  const order = L.plan.rooms.map(o => [r(), r(), o]).sort((a, b) => a[0] - b[0]), n = r.int(...S.floods);
  const wet = order.filter(([, , o]) => o.i !== 0 && o.type !== "pool" && !o.squatted && !lights.some(l => l.room === o.name)).slice(0, n);
  return wet.map(([, u, o]) => { o.flooded = u < S.waist ? "to the waist" : "to the ankle";
    return { room: o.name, depth: o.flooded, deep: u < S.waist, x: (o.cx + L.fd.ox) * PX, y: (o.cy + L.fd.oy) * PX, w: o.w * PX, h: o.h * PX }; });
}
// where roots come through: patches along the walls, drawn only from the packs' art (scene-maker-themes.json, ages.look)
function rootsOf(L, theme, r) {
  const { nx, ny } = L.fd, cells = [], out = []; if (!theme.age.s.roots) return out;
  for (let k = 0; k < nx * ny; k++) if (L.seen[k] && L.D[k] >= 1 && L.D[k] <= 3) cells.push(k);
  const n = Math.round(theme.age.s.roots * cells.length / (CELL * CELL) / 3);
  for (let t = 0; t < n; t++) { const k = cells[Math.floor(r() * cells.length)]; out.push({ x: (k % nx + 0.5) / CELL * PX, y: (((k / nx) | 0) + 0.5) / CELL * PX, r: r.range(0.8, 1.9) * PX }); }
  return out;
}

// ---------- the programme: what the place is for, which rooms it needs ----------
// A purpose (themes file, "purposes") lists roles. A role is a wing (a main room with its own cell
// on the map) or an annex (a small room off its parent, through a door or a short neck). The DM's
// rooms take the role their name suggests; the tool adds the rooms nobody named, up to MAX_ROOMS.
const TYPE_WORDS = [
  ["way in", ["entrance", "entry", "mouth", "way in", "gate", "stairs", "landing"]],
  ["pool", ["pool", "lake", "water", "spring", "cistern", "well", "mere"]],
  ["nest", ["nest", "den", "burrow", "warren", "lair", "sleeping", "brood"]],
  ["cell", ["cell", "prison", "gaol", "jail", "pen", "cage", "oubliette"]],
  ["shrine", ["shrine", "temple", "chapel", "altar", "sanctum", "idol"]],
  ["tomb", ["tomb", "crypt", "ossuary", "grave", "barrow", "vault", "catacomb", "sarcophag"]],
  ["store", ["store", "storeroom", "larder", "pantry", "armoury", "armory", "hoard", "treasury", "cache", "loot"]],
  ["hall", ["hall", "throne", "feast", "great", "gallery", "chamber"]],
  ["shaft", ["shaft", "pit", "chasm", "drop"]],
  ["junction", ["junction", "crossing", "fork", "crossroads"]],
  ["guard", ["guard", "watch", "barracks", "post", "lookout"]],
  ["work", ["forge", "workshop", "smithy", "kitchen", "mill", "lab", "laboratory", "gnawing", "dig", "workings", "face"]]
];
function typeOf(name) {
  const n = lc(name);
  for (const [type, ws] of TYPE_WORDS) if (ws.some(w => n.includes(w))) return type;
  return "room";
}
const SIZE = { tiny: [3, 3], small: [4, 4], medium: [7, 6], large: [10, 8], huge: [13, 10], vast: [18, 12] };
const FOLK = { few: 4, band: 12, many: 30 };
const SIDES = { e: [1, 0], w: [-1, 0], n: [0, -1], s: [0, 1] };
const COMPASS = { e: "east", w: "west", n: "north", s: "south" };
const DIRS = [[0, -1], [1, 0], [-1, 0], [0, 1]];     // north first (away from the way in, which is south)
const OPP = { e: "w", w: "e", n: "s", s: "n" };
const sideOf = (dx, dy) => dx > 0 ? "e" : dx < 0 ? "w" : dy < 0 ? "n" : "s";

function roleFor(name, roles) {
  // the longest matching word wins ("bone niche" is a niche, not a bone pile)
  const n = lc(name);
  let best = null, len = 0;
  for (const R of roles) for (const w of R.words ?? []) if (w.length > len && n.includes(w)) { best = R; len = w.length; }
  return best;
}
function programmeOf(req, theme) {
  const prog = theme.programme ?? { roles: [] };
  const roles = prog.roles ?? [];
  const byRole = Object.fromEntries(roles.map(R => [R.role, R]));
  const folkN = Number.isFinite(Number(req.folk)) && req.folk !== "" && req.folk != null ? Number(req.folk) : (FOLK[lc(req.folk)] ?? FOLK[prog.folk ?? "band"] ?? 12);
  const folk = folkN <= 6 ? "few" : folkN <= 18 ? "band" : "many";
  const level = { small: 1, medium: 2, large: 3 }[lc(req.size) || "medium"] ?? 2;
  const given = [].concat(req.rooms ?? []).map(x => typeof x === "string" ? { name: x } : { ...x });
  if (given.length > MAX_ROOMS) return { error: `At most ${MAX_ROOMS} rooms in one place. Make a second place for the rest (a lower level, the far side).` };
  const entry = roles.find(R => R.entry) ?? { role: "way in", entry: true, type: "way in", name: theme.wayWord ?? "way in", use: "the way in" };
  const list = [];
  const named = new Set();
  const uniq = base => { let n = base, k = 2; while (named.has(lc(n))) n = `${base} ${k++}`; named.add(lc(n)); return n; };
  given.forEach((g, i) => {
    const R = i === 0 && !theme.outdoor ? entry : ((g.role && byRole[lc(g.role)]) || roleFor(g.name, roles.filter(R => !R.entry)));
    list.push({ name: uniq(String(g.name ?? `${theme.roomWord ?? "room"} ${i + 1}`).trim()), R, g, added: false, asked: true });
  });
  if (!list.length && !theme.outdoor) list.push({ name: uniq(entry.name ?? theme.wayWord ?? "way in"), R: entry, g: {}, added: true });
  if (!req.only && roles.length) {
    for (const R of roles) {
      const need = theme.needs?.[R.role] ?? R.need;
      if (R.entry || R.square || !need || need > level) continue;
      const want = typeof R.count === "object" ? (R.count[folk] ?? 1) : (R.count ?? 1);
      let have = list.filter(x => x.R === R).length;
      for (; have < want && list.length < MAX_ROOMS; have++) list.push({ name: uniq(want > 1 ? `${R.name ?? R.role} ${have + 1}` : (R.name ?? R.role)), R, g: {}, added: true });
    }
  }
  // no purpose and no rooms: plain numbered rooms, as before
  if (!roles.length && list.length === 1 && !given.length && !theme.outdoor) {
    const n = { small: 3, medium: 5, large: 8 }[lc(req.size) || "medium"] ?? 5;
    for (let k = 1; k < n; k++) list.push({ name: uniq(`${theme.roomWord ?? "room"} ${k}`), R: null, g: {}, added: false });
  }
  const exits = req.only ? [] : (prog.exits ?? []).filter(x => (x.need ?? 1) <= level).flatMap(x => Array.from({ length: x.count ?? 1 }, (_, k) => ({ ...x, name: (x.count ?? 1) > 1 ? `${x.name} ${k + 1}` : x.name })));
  for (const w of [].concat(req.ways_out ?? [])) exits.push({ name: String(w), from: [], asked: true });
  return { list, exits, folk, folkN, purpose: theme.purposeName ?? null, loops: prog.loops, prog };
}
function roomsOf(pg, theme, r) {
  const rooms = pg.list.map((x, i) => {
    const R = x.R ?? {}, g = x.g ?? {};
    const o = { name: x.name, i, role: R.role ?? "room", use: g.use ?? R.use ?? null, added: x.added, asked: !!x.asked, depth: R.depth ?? 0.5,
      annexRole: R.annex ?? null, ofRole: R.of ?? null, hub: !!R.hub, far: R.far ?? [], dir: R.dir ?? null,
      offName: g.off ?? null, sideRoom: g.side === true || g.annex === true,
      locked: g.locked ?? R.locked ?? /\blocked\b/.test(lc(x.name)), secret: g.secret ?? R.secret ?? /\b(secret|hidden)\b/.test(lc(x.name)), furnish: R.furnish ?? R.role ?? null };
    const entryUse = !!(x.R?.entry && g.use);     // the first room is always the way in, but a use the DM gave still furnishes it
    if ((!x.R || entryUse) && (g.use || x.name) && theme.allRoles) { const m = roleFor(`${g.use ?? ""} ${x.name}`, theme.allRoles.filter(R => (theme.furnishByMaker ?? {})[R.furnish ?? R.role] || (theme.furnish ?? {})[R.furnish ?? R.role])); if (m) { o.furnish = m.furnish ?? m.role; o.use = o.use ?? null; } }
    o.type = lc(g.type) || (entryUse && typeOf(`${g.use} ${x.name}`) !== "room" ? typeOf(`${g.use} ${x.name}`) : null) || R.type || (x.R ? typeOf(R.role) : typeOf(`${g.use ?? ""} ${x.name}`));
    if (o.type === "room" && x.R) o.type = typeOf(x.name);
    const sz = theme.roleSizes?.[o.role] ?? R.size ?? theme.roomSizes?.[o.type] ?? theme.roomSizes?.room ?? "medium";
    let [w, h] = Array.isArray(g.size) ? g.size : (SIZE[lc(g.size)] ?? (Array.isArray(sz) ? sz : SIZE[sz]) ?? SIZE.medium);
    const k = (o.annexRole ? Math.min(1, theme.roomScale ?? 1) : (theme.roomScale ?? 1));
    w = Math.max(3, Math.round(w * k * r.range(0.88, 1.12)));
    h = Math.max(3, Math.round(h * k * r.range(0.88, 1.12)));
    if (theme.evenRooms) { w += w % 2; h += h % 2; }
    if (theme.symmetric && o.type === "hall") w = Math.max(w, h + 2);
    o.w = w; o.h = h;
    return o;
  });
  // who hangs off whom
  const firstOf = role => rooms.find(o => o.role === role);
  let hub = rooms.find(o => o.hub && o.i !== 0);
  if (!hub && rooms.length > 1) hub = rooms.slice(1).filter(o => !o.annexRole).sort((a, b) => b.w * b.h - a.w * a.h)[0] ?? rooms[1];
  if (hub) hub.hub = true;
  for (const o of rooms) {
    if (o.i === 0) { o.parent = -1; o.annexRole = null; continue; }
    if (o.offName) {                                           // the DM said where it sits: off that room
      const p = rooms.find(q => q !== o && lc(q.name) === lc(o.offName)) ?? rooms.find(q => q !== o && lc(q.name).includes(lc(o.offName)));
      if (p) {
        if (o.sideRoom) { o.annex = true; o.annexRole = p.role; o.parent = p.i; }
        else { o.annexRole = null; o.parent = p.i; }
        continue;
      }
    }
    if (o.annexRole) {
      let p = firstOf(o.annexRole);
      if (p && p.annexRole) p = rooms[p.parent ?? 0] ?? p;        // no annex of an annex: it goes on that one's parent
      if (p && p !== o) { o.parent = p.annexRole ? (p.parent ?? 0) : p.i; o.annex = true; continue; }
      o.annexRole = null;                                       // its parent is missing: it becomes a wing
    }
    if (o === hub) { o.parent = 0; continue; }
    const p = o.ofRole ? firstOf(o.ofRole) : null;
    o.parent = (p && p !== o && !p.annexRole) ? p.i : (hub ? hub.i : 0);
  }
  // annexes of annexes resolved above may still point at an annex: walk up to a wing
  for (const o of rooms) { let p = o.parent, n = 0; while (p > 0 && rooms[p].annex && n++ < 20) p = rooms[p].parent; if (o.annex) o.parent = p < 0 ? 0 : p; }
  // a wing whose parent chain loops (bad data) hangs off the hub
  for (const o of rooms) { let p = o.parent, n = 0; while (p > 0 && n++ < 30) p = rooms[p].parent; if (n >= 30) o.parent = hub ? hub.i : 0; }
  return rooms;
}

// ---------- plan: wings on a loose table of cells, annexes beside their wing ----------
function planOf(req, theme, seed) {
  const r = rng(seed);
  const pg = programmeOf(req, theme);
  if (pg.error) return pg;
  // if it does not fit, first leave out the rooms the tool added last (the least needed), so the
  // rooms keep their size; only then make everything smaller
  const needOf = x => theme.needs?.[x.R?.role] ?? x.R?.need ?? 1;
  const addedIdx = pg.list.map((x, i) => x.added && i > 0 && needOf(x) >= 3 ? i : -1).filter(i => i >= 0)
    .sort((a, b) => needOf(pg.list[a]) - needOf(pg.list[b]) || a - b);     // the last ones are the least needed
  const tries = [];
  const maxDrop = addedIdx.length;
  for (let shrink = 0; shrink < 2; shrink++) for (let drop = 0; drop <= maxDrop; drop++) tries.push({ drop, shrink });
  for (let shrink = 2; shrink < 5; shrink++) tries.push({ drop: maxDrop, shrink });
  for (const t of tries) {
    const gone = new Set(addedIdx.slice(addedIdx.length - t.drop));
    const pg2 = { ...pg, list: pg.list.filter((x, i) => !gone.has(i)) };
    const rr = rng(seed ^ (t.drop * 977 + t.shrink * 131));
    const rooms0 = roomsOf(pg2, theme, rr);
    const k = Math.pow(0.85, t.shrink);
    const rooms = rooms0.map(o => ({ ...o, w: Math.max(3, Math.round(o.w * k)), h: Math.max(3, Math.round(o.h * k)) }));
    const p = tryPlan(rooms, theme, rr, pg2);
    if (p) { p.pg = pg2; p.shrunk = t.shrink; p.dropped = t.drop; p.left = [...gone].map(i => pg.list[i].name); return p; }
  }
  return { error: "Those rooms do not fit on one map. Use fewer or smaller rooms, or make two places." };
}
function tryPlan(rooms, theme, r, pg) {
  const gap = theme.gap ?? 4;
  const wings = rooms.filter(o => !o.annex);
  const annexesOf = o => rooms.filter(a => a.annex && a.parent === o.i);
  const at = new Map(), key = (x, y) => `${x},${y}`;
  // during placement a wing counts as its room plus room for its side rooms
  const est = o => { const an = annexesOf(o); const mw = Math.max(0, ...an.map(a => Math.min(a.w, a.h))); return { w: o.w + (an.length ? mw + 1 : 0), h: o.h + (an.length > 1 ? mw + 1 : 0) }; };
  const colW = new Map(), rowH = new Map(), box = { x0: 0, x1: 0, y0: 0, y1: 0 };
  const span = (m, a, b, extra) => { let t = 0; for (let k = a; k <= b; k++) t += (k === extra?.k ? Math.max(m.get(k) ?? 0, extra.v) : (m.get(k) ?? 3)) + gap; return t; };
  const size = (x, y, e) => ({ w: span(colW, Math.min(box.x0, x), Math.max(box.x1, x), { k: x, v: e.w }), h: span(rowH, Math.min(box.y0, y), Math.max(box.y1, y), { k: y, v: e.h }) + 3 });
  const fits = (x, y, e) => { const z = size(x, y, e); return z.w <= MAX_W - 2 * MARGIN && z.h <= MAX_H - MARGIN - 1; };
  const put = (o, x, y, e) => {
    o.slot = [x, y]; at.set(key(x, y), o.i);
    colW.set(x, Math.max(colW.get(x) ?? 0, e.w)); rowH.set(y, Math.max(rowH.get(y) ?? 0, e.h));
    box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y);
  };
  const links = [];
  const entry = rooms[0];
  if (!fits(0, 0, est(entry))) return null;
  put(entry, 0, 0, est(entry));
  // breadth first from the way in; shallow roles first so deep ones end up farther away
  const kids = i => wings.filter(o => o.parent === i && o.i !== 0).sort((a, b) => (b.dir ? 1 : 0) - (a.dir ? 1 : 0) || a.depth - b.depth || a.i - b.i);
  const queue = [0], order = [];
  while (queue.length) { const i = queue.shift(); for (const c of kids(i)) { order.push(c); queue.push(c.i); } }
  for (const o of wings) if (o.i !== 0 && !order.includes(o)) order.push(o);
  const sym = !!theme.symmetric;
  const used = new Map(wings.map(o => [o.i, new Set()]));
  used.get(0).add("s");
  const reserve = o => { const n = annexesOf(o).length; const kidsN = wings.filter(w => w.parent === o.i).length; return n ? (n >= 3 || (sym && n >= 2 && kidsN < 2) ? 2 : 1) : 0; };
  const hasRoom = o => used.get(o.i).size < 4 - reserve(o);
  const join = (A, B) => { used.get(A.i).add(sideOf(B.slot[0] - A.slot[0], B.slot[1] - A.slot[1])); used.get(B.i).add(sideOf(A.slot[0] - B.slot[0], A.slot[1] - B.slot[1])); };
  for (const o of order) {
    const e = est(o);
    // its parent first; if that is full, the hub, then rooms about as deep as it, the way in last
    const tryFrom = [rooms[o.parent] ?? entry, ...wings.filter(w => w.slot && w !== rooms[o.parent])
      .sort((a, b) => (b.hub ? 1 : 0) - (a.hub ? 1 : 0) || (a.i === 0 ? 1 : 0) - (b.i === 0 ? 1 : 0) || (a.td ?? 9) - (b.td ?? 9) || Math.abs(a.depth - o.depth) - Math.abs(b.depth - o.depth))];
    let placed = false;
    for (const P of tryFrom) {
      if (!P.slot || !hasRoom(P)) continue;
      const [px, py] = P.slot;
      const cand = DIRS.map(([dx, dy]) => [px + dx, py + dy, dx, dy])
        .filter(([x, y]) => y <= 0 && !at.has(key(x, y)) && fits(x, y, e))
        .map(([x, y, dx, dy]) => {
          const z = size(x, y, e);
          let s = z.w * z.h / 120 * (theme.compact ?? 1) + r() * (theme.wander ?? 2);
          s += -y * (0.35 - o.depth) * 3;                                   // deep roles north, shallow ones near the way in
          if (o.hub && P === entry) s += dy === -1 ? -20 : 0;               // the hub straight in from the way in
          if (o.dir) s += (dx === o.dir[0] && dy === o.dir[1]) ? -12 : 4;   // a role that must lie on an axis
          if (sym) s += Math.abs(x) * 0.8;                                   // built places keep to the middle line
          for (const f of o.far) for (const w of wings) if (w.slot && w.role === f && Math.abs(w.slot[0] - x) + Math.abs(w.slot[1] - y) <= 1) s += 6;
          return { x, y, s };
        })
        .sort((a, b) => a.s - b.s);
      if (!cand.length) continue;
      put(o, cand[0].x, cand[0].y, e);
      if (P !== rooms[o.parent]) o.parent = P.i;
      o.td = (P.td ?? 0) + 1;                      // steps from the way in: the fallback keeps the tree bushy
      links.push({ a: P.i, b: o.i, tree: true });
      join(P, o);
      placed = true; break;
    }
    if (!placed) return null;
  }
  const linked = (i, j) => links.some(l => (l.a === i && l.b === j) || (l.a === j && l.b === i));
  // loops between neighbouring wings: patrol rounds, service passages
  const loopP = pg.loops ?? theme.loops ?? 0;
  for (const A of wings) for (const B of wings) {
    if (A.i >= B.i) continue;
    const [ax, ay] = A.slot, [bx, by] = B.slot;
    if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1 || linked(A.i, B.i) || !hasRoom(A) || !hasRoom(B)) continue;
    if (r.chance(loopP)) { links.push({ a: A.i, b: B.i, tree: false }); join(A, B); }
  }
  // annexes go on free sides of their wing; one that finds no side becomes a wing of its own
  const t = theme.annexWall ?? (theme.straightness >= 0.8 ? 0.7 : 1.4);
  const ext = { };
  for (const o of wings) {
    const an = annexesOf(o);
    const sides = Object.keys(SIDES).filter(s => !used.get(o.i).has(s)).sort((a, b) => (["e", "w", "n", "s"].indexOf(a)) - (["e", "w", "n", "s"].indexOf(b)));
    const groups = Object.fromEntries(sides.map(s => [s, []]));
    const len = s => (s === "e" || s === "w") ? o.h : o.w;
    const room = s => len(s) - groups[s].reduce((u, a) => u + ((s === "e" || s === "w") ? a.h : a.w) + 1, 0);
    for (const a of an) {
      const along = s => (s === "e" || s === "w") ? a.h : a.w;
      const fit = sides.filter(s => room(s) >= along(s)).sort((p, q) => groups[p].length - groups[q].length || room(q) - room(p));
      if (fit.length) { groups[fit[0]].push(a); a.side = fit[0]; used.get(o.i).add(fit[0]); continue; }
      a.annex = false; a.convert = true;
    }
    for (const [s, g] of Object.entries(groups)) {
      if (!g.length) continue;
      const vert = s === "e" || s === "w", [dx, dy] = SIDES[s];
      const total = g.reduce((u, a) => u + (vert ? a.h : a.w), 0) + (g.length - 1);
      let c = -total / 2;
      if (!sym && total < len(s) - 1) c += r.range(-1, 1) * (len(s) - total) / 2 * 0.8;
      for (const a of g) {
        const al = vert ? a.h : a.w;
        const off = c + al / 2; c += al + 1;
        a.rel = vert ? [dx * (o.w / 2 + t + a.w / 2), off] : [off, dy * (o.h / 2 + t + a.h / 2)];
      }
    }
    // the wing and its annexes as one block: its size and where the wing sits in it
    let x0 = -o.w / 2, x1 = o.w / 2, y0 = -o.h / 2, y1 = o.h / 2;
    for (const a of an.filter(a => a.rel)) { x0 = Math.min(x0, a.rel[0] - a.w / 2); x1 = Math.max(x1, a.rel[0] + a.w / 2); y0 = Math.min(y0, a.rel[1] - a.h / 2); y1 = Math.max(y1, a.rel[1] + a.h / 2); }
    ext[o.i] = { w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  // other ways out: a passage from a wing on the edge of the table to the edge of the map
  const exits = [];
  for (const x of pg.exits) {
    const from = wings.filter(o => o.i !== 0 && (!x.from?.length || x.from.includes(o.role)));
    const pool = (from.length ? from : wings.filter(o => o.i !== 0)).slice().sort(() => r() - 0.5);
    let done = false;
    for (const o of pool) {
      const [sx, sy] = o.slot;
      const free = Object.entries(SIDES).filter(([s, [dx, dy]]) => !used.get(o.i).has(s) && !(dy > 0) &&
        ![...at.keys()].some(k => { const [x, y] = k.split(",").map(Number); return dx ? (y === sy && Math.sign(x - sx) === dx) : (x === sx && Math.sign(y - sy) === dy); }));
      if (!free.length) continue;
      const [s, d] = r.pick(free);
      used.get(o.i).add(s); exits.push({ name: x.name, from: o.i, side: s, d, use: x.use ?? null, asked: !!x.asked }); done = true; break;
    }
    if (!done && x.name) exits.push({ name: x.name, from: -1, failed: true });
  }
  for (const a of rooms.filter(a => a.convert)) {     // place it as a wing next to its parent
    let P = null, s, dx, dy;
    for (const Q of [rooms[a.parent], ...wings.filter(w => w.slot && w.i !== a.parent)]) {
      const [qx, qy] = Q.slot;
      const c = Object.entries(SIDES).find(([s2, [ex, ey]]) => !used.get(Q.i).has(s2) && qy + ey <= 0 && !at.has(key(qx + ex, qy + ey)));
      if (c) { P = Q; [s, [dx, dy]] = c; break; }
    }
    if (!P) return null;
    const [px, py] = P.slot; a.parent = P.i;
    a.slot = [px + dx, py + dy]; at.set(key(...a.slot), a.i);
    used.get(P.i).add(s); used.set(a.i, new Set([sideOf(-dx, -dy)]));
    links.push({ a: P.i, b: a.i, tree: true, conv: true });
    ext[a.i] = { w: a.w, h: a.h, cx: 0, cy: 0 };
    box.x0 = Math.min(box.x0, a.slot[0]); box.x1 = Math.max(box.x1, a.slot[0]); box.y0 = Math.min(box.y0, a.slot[1]);
  }
  // the real table: each column as wide as its widest block, each row as tall as its tallest
  const cw = new Map(), rh = new Map();
  for (const o of rooms.filter(o => o.slot)) { const e = ext[o.i]; cw.set(o.slot[0], Math.max(cw.get(o.slot[0]) ?? 0, e.w)); rh.set(o.slot[1], Math.max(rh.get(o.slot[1]) ?? 0, e.h)); }
  const colX = new Map(), rowY = new Map();
  let acc = 0; for (let x = box.x0; x <= box.x1; x++) { const w = (cw.get(x) ?? 3) + gap; colX.set(x, [acc, w]); acc += w; }
  const W = acc;
  acc = 0; for (let y = box.y0; y <= box.y1; y++) { const h = (rh.get(y) ?? 3) + gap; rowY.set(y, [acc, h]); acc += h; }
  const H = acc + 3;
  if (W > MAX_W - 2 * MARGIN || H > MAX_H - MARGIN - 1) return null;
  for (const o of rooms.filter(o => o.slot)) {
    const [x0, w] = colX.get(o.slot[0]), [y0, h] = rowY.get(o.slot[1]), e = ext[o.i];
    const jx = sym || o.i === 0 || (o.hub && o.slot[0] === 0) ? 0 : r.range(-1, 1) * Math.max(0, (w - gap - e.w) / 2) * (theme.jitter ?? 1);
    const jy = sym ? 0 : r.range(-1, 1) * Math.max(0, (h - gap - e.h) / 2) * (theme.jitter ?? 1);
    o.cx = x0 + w / 2 + jx - e.cx; o.cy = y0 + h / 2 + jy - e.cy;
  }
  for (const a of rooms.filter(a => a.annex)) { const P = rooms[a.parent]; a.cx = P.cx + a.rel[0]; a.cy = P.cy + a.rel[1]; }
  // link widths: the main road from the way in to the hub is the widest, service ways the narrowest
  const [wmin, wmax] = theme.corridor ?? [2, 2];
  for (const l of links) {
    const A = rooms[l.a], B = rooms[l.b];
    l.kind = (A.i === 0 && B.hub) || (B.i === 0 && A.hub) ? "main" : (A.hub || B.hub) && l.tree ? "wing" : "side";
    l.w = l.kind === "main" ? (theme.mainRoad ?? wmax) : l.kind === "wing" ? Math.round((wmin + wmax)) / 2 : wmin;
    l.side = sideOf(B.slot[0] - A.slot[0], B.slot[1] - A.slot[1]);
  }
  // dead ends: short blind passages towards free sides, kept inside the map
  const dead = [];
  for (const o of wings.filter(o => o.slot)) {
    if (!r.chance(theme.deadEnds ?? 0)) continue;
    const [sx, sy] = o.slot;
    const d = Object.entries(SIDES).filter(([s, [dx, dy]]) => { const x = sx + dx, y = sy + dy; return !used.get(o.i).has(s) && !at.has(key(x, y)) && x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= 0; });
    if (!d.length) continue;
    const [s, [dx, dy]] = r.pick(d);
    used.get(o.i).add(s);
    const len = (dx ? o.w : o.h) / 2 + gap * 0.5 + r.range(1.5, 3.5);
    dead.push({ from: o.i, side: s, x: clamp(o.cx + dx * len, 1.5, W - 1.5), y: clamp(o.cy + dy * len, 1.5, H - 4), nook: r.chance(theme.nookChance ?? 0) });
  }
  const way = { x: entry.cx, y0: entry.cy, y1: H };
  return { rooms, links, dead, exits, S: Math.max(...[...colX.values()].map(v => v[1])), W, H, way, annexWall: t };
}

// ---------- passages ----------
function passages(plan, theme, r, nz) {
  const segs = [];   // {x1,y1,x2,y2,w,tag,li}: tag says what the run is (link, annex, exit, dead, way)
  let tag = "link", li = -1;
  const [wmin, wmax] = theme.corridor ?? [2, 2];
  const width = t => lerp(wmin, wmax, t);
  const straight = (theme.straightness ?? 0) >= 0.8;
  const addPath = (pts, wfun) => { for (let i = 1; i < pts.length; i++) segs.push({ x1: pts[i - 1][0], y1: pts[i - 1][1], x2: pts[i][0], y2: pts[i][1], w: wfun(i / pts.length), tag, li }); };
  const organic = (A, B, w0, bendK = 1) => {
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const bend = r.range(-1, 1) * Math.min(plan.S, L) * (theme.bend ?? 0.2) * bendK;
    const steps = Math.max(4, Math.round(L * 2));
    const pts = [], off = r() * 100;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, env = Math.sin(Math.PI * t);
      const wob = (nz(off + t * L * (theme.wobbleFreq ?? 0.25), off * 0.5) - 0.5) * 2 * (theme.wobble ?? 0.6) * env * bendK;
      pts.push([A[0] + dx * t + nx * (bend * env + wob), A[1] + dy * t + ny * (bend * env + wob)]);
    }
    const wo = r() * 50;
    addPath(pts, t => (w0 != null ? w0 * (1 + (nz(wo + t * 3, wo) - 0.5) * 0.35) : width(nz(wo + t * 3, wo))));
  };
  const box = (x1, y1, x2, y2, w) => segs.push({ x1, y1, x2, y2, w, box: true, tag, li });
  // axis-aligned: one straight run at a height (or x) both rooms share, else one jog in the gap
  const built = (Ro, Bo, w, horiz) => {
    const ax = horiz ? "cy" : "cx", ext = horiz ? "h" : "w";
    const lo = Math.max(Ro[ax] - Ro[ext] / 2, Bo[ax] - (Bo[ext] ?? 0) / 2) + w / 2 + 0.5;
    const hi = Math.min(Ro[ax] + Ro[ext] / 2, Bo[ax] + (Bo[ext] ?? 0) / 2) - w / 2 - 0.5;
    if (lo <= hi) {
      const at = clamp((Ro[ax] + Bo[ax]) / 2, lo, hi);
      if (horiz) box(Ro.cx, at, Bo.cx, at, w); else box(at, Ro.cy, at, Bo.cy, w);
      return { a: at, b: at };
    }
    if (horiz) { const mx = (Ro.cx + Ro.w / 2 * Math.sign(Bo.cx - Ro.cx) + Bo.cx - Bo.w / 2 * Math.sign(Bo.cx - Ro.cx)) / 2; box(Ro.cx, Ro.cy, mx, Ro.cy, w); box(mx, Ro.cy, mx, Bo.cy, w); box(mx, Bo.cy, Bo.cx, Bo.cy, w); }
    else { const my = (Ro.cy + Ro.h / 2 * Math.sign(Bo.cy - Ro.cy) + Bo.cy - Bo.h / 2 * Math.sign(Bo.cy - Ro.cy)) / 2; box(Ro.cx, Ro.cy, Ro.cx, my, w); box(Ro.cx, my, Bo.cx, my, w); box(Bo.cx, my, Bo.cx, Bo.cy, w); }
    return { a: horiz ? Ro.cy : Ro.cx, b: horiz ? Bo.cy : Bo.cx };
  };
  const mouths = [];  // where a passage leaves a room, for doors: {room, x, y, axis, w}
  const edgeMouth = (R, s, at, w, extra = {}) => s === "e" || s === "w"
    ? { room: R.i, axis: "v", x: R.cx + (s === "e" ? 1 : -1) * R.w / 2, y: at, w, ...extra }
    : { room: R.i, axis: "h", x: at, y: R.cy + (s === "s" ? 1 : -1) * R.h / 2, w, ...extra };
  plan.links.forEach((l, i) => {
    tag = "link"; li = i;
    const A = plan.rooms[l.a], B = plan.rooms[l.b];
    if (straight) {
      const w = l.w ?? Math.round(width(r()) * 2) / 2;
      const horiz = l.side === "e" || l.side === "w";
      const c = built(A, B, w, horiz);
      mouths.push(edgeMouth(A, l.side, c.a, w, { kind: l.kind, near: true }), edgeMouth(B, OPP[l.side], c.b, w, { kind: l.kind }));
    } else organic([A.cx, A.cy], [B.cx, B.cy], l.w && l.kind !== "side" ? l.w : null);
  });
  li = -1; tag = "annex";
  // annexes: built ones share a wall with their wing and open through it; dug ones sit on a short neck
  const neck = theme.neck ?? (straight ? 1.5 : Math.max(1.3, wmin));
  for (const a of plan.rooms.filter(a => a.annex)) {
    const P = plan.rooms[a.parent], s = a.side, t = plan.annexWall;
    if (straight) {
      const vert = s === "e" || s === "w", sg = (s === "e" || s === "s") ? 1 : -1;
      const n = Math.min(neck, (vert ? a.h : a.w) - 1);
      if (vert) box(P.cx + sg * (P.w / 2 - 0.4), a.cy, a.cx - sg * (a.w / 2 - 0.4), a.cy, n);
      else box(a.cx, P.cy + sg * (P.h / 2 - 0.4), a.cx, a.cy - sg * (a.h / 2 - 0.4), n);
      mouths.push(vert ? { room: a.i, axis: "v", x: P.cx + sg * (P.w / 2 + t / 2), y: a.cy, w: n, annex: true }
                       : { room: a.i, axis: "h", x: a.cx, y: P.cy + sg * (P.h / 2 + t / 2), w: n, annex: true });
    } else organic([P.cx, P.cy], [a.cx, a.cy], neck, 0.4);
  }
  // other ways out run off the edge of the map
  tag = "exit"; li = -1;
  for (const x of plan.exits.filter(x => x.from >= 0)) {
    li++;
    const A = plan.rooms[x.from], [dx, dy] = x.d;
    const far = dx ? (dx > 0 ? plan.W - A.cx : A.cx) + MARGIN + 3 : A.cy + MARGIN + 3;
    const ex = A.cx + dx * far, ey = A.cy + dy * far;
    if (straight) { box(A.cx, A.cy, ex, ey, wmin); mouths.push(edgeMouth(A, x.side, dx ? A.cy : A.cx, wmin, { exit: x.name })); }
    else organic([A.cx, A.cy], [ex, ey], Math.max(1.25, wmin), 0.6);
    x.at = [ex, ey];
  }
  const alcoves = [];
  tag = "dead";
  for (const d of plan.dead) {
    const A = plan.rooms[d.from];
    if (straight) {
      const [dx, dy] = SIDES[d.side];
      const len = (dx ? A.w : A.h) / 2 + r.range(3, 5), ex = A.cx + dx * len, ey = A.cy + dy * len;
      box(A.cx, A.cy, ex, ey, wmin);
      const s = r.int(3, 4);
      alcoves.push({ cx: ex + dx * s / 2, cy: ey + dy * s / 2, w: s, h: s });
      mouths.push(edgeMouth(A, d.side, dx ? A.cy : A.cx, wmin));
    } else {
      organic([A.cx, A.cy], [d.x, d.y], wmin);
      if (d.nook) alcoves.push({ cx: d.x, cy: d.y, r: r.range(1.2, 1.8) });
    }
  }
  tag = "way";
  const w0 = theme.wayWidth ?? (straight ? Math.max(2, wmin) : Math.max(1.5, (wmin + wmax) / 2));
  if (straight) box(plan.way.x, plan.way.y0, plan.way.x, plan.way.y1 + 2, w0);
  else {
    const ex = plan.way.x + r.range(-1, 1);
    organic([plan.way.x, plan.way.y0], [ex, plan.way.y1 + 2], w0);
    alcoves.push({ cx: ex, cy: plan.way.y1 - 2.2, r: 1.9 });   // a wider mouth where the party arrives
  }
  // the years: ways choked where a room was filled in, and ways that once led on. Dug last, with dice of their own
  if (plan.stumps?.length) r = rng(plan.ageSeed);
  (plan.stumps ?? []).forEach((s, i) => {
    const A = plan.rooms[s.from], [dx, dy] = SIDES[s.side], at = s.at ?? (dx ? A.cy : A.cx), w = s.w ?? wmin;
    const ex = dx ? A.cx + dx * (A.w / 2 + s.len) : at, ey = dy ? A.cy + dy * (A.h / 2 + s.len) : at;
    tag = s.choked ? "choked" : "lost"; li = i;
    if (straight) { box(dx ? A.cx : at, dy ? A.cy : at, ex - dx * w / 2, ey - dy * w / 2, w); mouths.push(edgeMouth(A, s.side, at, w, { near: !!s.choked })); }
    else organic([A.cx, A.cy], [ex, ey], Math.max(1.25, w), 0.3);
  });
  return { segs, mouths, alcoves };
}

// ---------- the field: positive on floor, negative in rock, in squares ----------
function sdRect(px, py, o, chamfer = 0) {
  const dx = Math.abs(px - o.cx), dy = Math.abs(py - o.cy);
  let d = Math.min(o.w / 2 - dx, o.h / 2 - dy);
  if (chamfer > 0) d = Math.min(d, (o.w / 2 + o.h / 2 - chamfer - dx - dy) / Math.SQRT2);
  return d;
}
function sdBox(px, py, s) {   // an axis-aligned run with square ends, w/2 past each end
  const x0 = Math.min(s.x1, s.x2) - s.w / 2, x1 = Math.max(s.x1, s.x2) + s.w / 2;
  const y0 = Math.min(s.y1, s.y2) - s.w / 2, y1 = Math.max(s.y1, s.y2) + s.w / 2;
  return Math.min(px - x0, x1 - px, py - y0, y1 - py);
}
function sdSeg(px, py, s) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L = dx * dx + dy * dy;
  const t = L ? clamp(((px - s.x1) * dx + (py - s.y1) * dy) / L, 0, 1) : 0;
  return s.w / 2 - Math.hypot(px - (s.x1 + t * dx), py - (s.y1 + t * dy));
}
function shapesOf(plan, theme, r) {
  const shapes = [], holes = [];
  for (const o of plan.rooms) {
    const form = theme.roomShapes?.[o.type] ?? theme.roomShape ?? "rect";
    o.form = form;
    if (form === "rect" || form === "hall") {
      const ch = form === "hall" || theme.chamfer ? Math.min(o.w, o.h) * (theme.chamfer ?? 0.18) : 0;
      shapes.push({ kind: "rect", o, ch, box: [o.cx - o.w / 2, o.cy - o.h / 2, o.cx + o.w / 2, o.cy + o.h / 2] });
      if ((form === "hall" || theme.pillars === "always") && o.w >= 8 && o.h >= 6 && theme.pillars && !o.annex && (theme.pillarTypes ?? ["hall", "way in", "shrine", "tomb"]).includes(o.type)) {
        const ps = theme.pillarSize ?? 1, off = o.h >= 10 ? o.h / 2 - 2.6 : o.h / 4, rowY = [o.cy - off, o.cy + off];   // big halls keep a wide nave
        const n = Math.max(2, Math.floor((o.w - 4) / 3) + 1), span = (n - 1) * 3, x0 = o.cx - span / 2;
        for (const y of rowY) for (let k = 0; k < n; k++) holes.push({ kind: theme.pillarShape === "round" ? "circle" : "square", x: x0 + k * 3, y, r: ps / 2, pillar: true });
        o.pillars = true;
      }
    } else if (form === "circle") {
      const rr = Math.min(o.w, o.h) / 2;
      shapes.push({ kind: "circle", x: o.cx, y: o.cy, r: rr, box: [o.cx - rr, o.cy - rr, o.cx + rr, o.cy + rr] });
    } else {  // blob: a few joined circles
      const n = r.int(3, 5);
      for (let k = 0; k < n; k++) {
        const rr = Math.min(o.w, o.h) * r.range(0.28, 0.42);
        const x = o.cx + r.range(-1, 1) * Math.max(0, o.w / 2 - rr), y = o.cy + r.range(-1, 1) * Math.max(0, o.h / 2 - rr);
        shapes.push({ kind: "circle", x, y, r: rr, box: [x - rr, y - rr, x + rr, y + rr] });
      }
      shapes.push({ kind: "circle", x: o.cx, y: o.cy, r: Math.min(o.w, o.h) * 0.3, box: [o.cx - o.w, o.cy - o.h, o.cx + o.w, o.cy + o.h] });
      // rock islands in big natural rooms
      if (theme.islands && o.w * o.h >= 50 && r.chance(theme.islands)) {
        const rr = r.range(0.7, 1.3), ang = r() * Math.PI * 2;
        holes.push({ kind: "circle", x: o.cx + Math.cos(ang) * o.w * 0.18, y: o.cy + Math.sin(ang) * o.h * 0.18, r: rr, island: true });
      }
    }
  }
  return { shapes, holes };
}
function fieldOf(plan, theme, seed) {
  const r = rng(seed ^ 0x9e3779b9), nz = noise2(seed ^ 0x51ed27);
  const { segs, mouths, alcoves } = passages(plan, theme, r, nz);
  const { shapes, holes } = shapesOf(plan, theme, r);
  for (const a of alcoves) {
    if (a.r) shapes.push({ kind: "circle", x: a.cx, y: a.cy, r: a.r, box: [a.cx - a.r, a.cy - a.r, a.cx + a.r, a.cy + a.r] });
    else shapes.push({ kind: "rect", o: a, ch: 0, box: [a.cx - a.w / 2, a.cy - a.h / 2, a.cx + a.w / 2, a.cy + a.h / 2] });
  }
  for (const s of segs) shapes.push({ kind: "seg", s, box: [Math.min(s.x1, s.x2) - s.w, Math.min(s.y1, s.y2) - s.w, Math.max(s.x1, s.x2) + s.w, Math.max(s.y1, s.y2) + s.w] });
  const Wsq = Math.min(MAX_W, Math.ceil(plan.W + 2 * MARGIN)), Hsq = Math.min(MAX_H, Math.ceil(plan.H + MARGIN));
  const ox = MARGIN + (Wsq - 2 * MARGIN - plan.W) / 2, oy = MARGIN;     // shift plan into the picture
  const nx = Wsq * CELL, ny = Hsq * CELL;
  const F = new Float32Array(nx * ny).fill(-9);
  const rough = theme.roughness ?? 0, rf = theme.roughFreq ?? 0.4, rough2 = theme.gnaw ?? 0, rf2 = theme.gnawFreq ?? 1.6;
  const nzr = noise2(seed ^ 0x7f4a7c15), nzg = noise2(seed ^ 0x2545f491);
  for (const sh of shapes) {
    const [bx0, by0, bx1, by1] = sh.box;
    const i0 = Math.max(0, Math.floor((bx0 + ox - 2) * CELL)), i1 = Math.min(nx - 1, Math.ceil((bx1 + ox + 2) * CELL));
    const j0 = Math.max(0, Math.floor((by0 + oy - 2) * CELL)), j1 = Math.min(ny - 1, Math.ceil((by1 + oy + 2) * CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = (i + 0.5) / CELL - ox, py = (j + 0.5) / CELL - oy;
      let d;
      if (sh.kind === "rect") d = sdRect(px, py, sh.o, sh.ch);
      else if (sh.kind === "circle") d = sh.r - Math.hypot(px - sh.x, py - sh.y);
      else d = sh.s.box ? sdBox(px, py, sh.s) : sdSeg(px, py, sh.s);
      const k = j * nx + i;
      if (d > F[k]) F[k] = d;
    }
  }
  for (let k = 0; k < F.length; k++) {
    if (F[k] < -3) continue;
    const i = k % nx, j = (k / nx) | 0, px = i / CELL, py = j / CELL;
    let v = F[k];
    if (rough) v += (nzr.fbm(px * rf, py * rf, 3) - 0.5) * 2 * rough;
    if (rough2) v += (nzg.fbm(px * rf2, py * rf2, 2) - 0.5) * 2 * rough2;
    F[k] = v;
  }
  for (const h of holes) {
    const R = h.r + 1, i0 = Math.max(0, Math.floor((h.x + ox - R) * CELL)), i1 = Math.min(nx - 1, Math.ceil((h.x + ox + R) * CELL));
    const j0 = Math.max(0, Math.floor((h.y + oy - R) * CELL)), j1 = Math.min(ny - 1, Math.ceil((h.y + oy + R) * CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = (i + 0.5) / CELL - ox, py = (j + 0.5) / CELL - oy;
      const d = h.kind === "square" ? Math.max(Math.abs(px - h.x), Math.abs(py - h.y)) - h.r
        : Math.hypot(px - h.x, py - h.y) - h.r + (h.island ? (nzr(px * 1.3, py * 1.3) - 0.5) * 0.8 : 0);
      const k = j * nx + i;
      if (d < 0 && -d < 9) F[k] = Math.min(F[k], d);
      else if (d >= 0) F[k] = Math.min(F[k], d);
    }
  }
  // the outer ring of cells is always rock, except where the way in reaches the south edge
  for (let i = 0; i < nx; i++) { F[i] = Math.min(F[i], -1); }
  for (let j = 0; j < ny; j++) { F[j * nx] = Math.min(F[j * nx], -1); F[j * nx + nx - 1] = Math.min(F[j * nx + nx - 1], -1); }
  for (let i = 0; i < nx; i++) F[(ny - 1) * nx + i] = Math.min(F[(ny - 1) * nx + i], -0.5);
  return { F, nx, ny, Wsq, Hsq, ox, oy, mouths, holes, segs, shapes };
}

// ---------- clean the mask: one connected floor, no specks ----------
function cleanMask(fd, start) {
  const { F, nx, ny } = fd, N = nx * ny;
  const floor = new Uint8Array(N);
  for (let k = 0; k < N; k++) floor[k] = F[k] > 0 ? 1 : 0;
  // keep only the floor region that holds the way in
  const seen = new Uint8Array(N), q = new Int32Array(N);
  const s = nearestFloor(floor, nx, ny, start);
  if (s < 0) return null;
  let h = 0, t = 0; q[t++] = s; seen[s] = 1;
  while (h < t) {
    const k = q[h++], i = k % nx, j = (k / nx) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      const kk = b * nx + a; if (floor[kk] && !seen[kk]) { seen[kk] = 1; q[t++] = kk; }
    }
  }
  for (let k = 0; k < N; k++) if (floor[k] && !seen[k]) { floor[k] = 0; F[k] = -0.5; }
  // fill rock specks inside the floor that are smaller than about half a square
  const rs = new Uint8Array(N);
  for (let k0 = 0; k0 < N; k0++) {
    if (floor[k0] || rs[k0]) continue;
    const comp = []; let edge = false; let hh = 0; q[0] = k0; let tt = 1; rs[k0] = 1;
    while (hh < tt) {
      const k = q[hh++]; comp.push(k); const i = k % nx, j = (k / nx) | 0;
      if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) edge = true;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
        const kk = b * nx + a; if (!floor[kk] && !rs[kk]) { rs[kk] = 1; q[tt++] = kk; }
      }
    }
    if (!edge && comp.length <= 6) for (const k of comp) { floor[k] = 1; F[k] = 0.5; }
  }
  return floor;
}
function nearestFloor(floor, nx, ny, [i0, j0]) {
  for (let rad = 0; rad < 40; rad++) for (let dj = -rad; dj <= rad; dj++) for (let di = -rad; di <= rad; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
    const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
    if (floor[j * nx + i]) return j * nx + i;
  }
  return -1;
}
function reachable(floor, nx, ny, from) {
  const N = nx * ny, seen = new Uint8Array(N), q = new Int32Array(N);
  let h = 0, t = 0; q[t++] = from; seen[from] = 1;
  while (h < t) {
    const k = q[h++], i = k % nx, j = (k / nx) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      const kk = b * nx + a; if (floor[kk] && !seen[kk]) { seen[kk] = 1; q[t++] = kk; }
    }
  }
  return seen;
}
// distance in cells from each floor cell to the nearest rock (4-neighbour BFS)
function distToRock(floor, nx, ny) {
  const N = nx * ny, D = new Int16Array(N).fill(-1), q = new Int32Array(N);
  let h = 0, t = 0;
  for (let k = 0; k < N; k++) if (!floor[k]) { D[k] = 0; q[t++] = k; }
  while (h < t) {
    const k = q[h++], i = k % nx, j = (k / nx) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      const kk = b * nx + a; if (D[kk] < 0) { D[kk] = D[k] + 1; q[t++] = kk; }
    }
  }
  return D;
}

// ---------- outlines: marching squares on the field, chained into closed loops ----------
function outlines(F, floor, nx, ny) {
  // sample at cell centres; value v = F clamped by the cleaned mask so removed bits stay rock
  const val = (i, j) => { if (i < 0 || j < 0 || i >= nx || j >= ny) return -1; const k = j * nx + i; const v = F[k]; return floor[k] ? Math.max(v, 1e-3) : Math.min(v, -1e-3); };
  const segs = [];
  const P = (i, j) => [i + 0.5, j + 0.5];
  const interp = (i1, j1, v1, i2, j2, v2) => { const t = v1 / (v1 - v2); const a = P(i1, j1), b = P(i2, j2); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  for (let j = -1; j < ny; j++) for (let i = -1; i < nx; i++) {
    const a = val(i, j), b = val(i + 1, j), c = val(i + 1, j + 1), d = val(i, j + 1);
    const idx = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0);
    if (idx === 0 || idx === 15) continue;
    const top = () => interp(i, j, a, i + 1, j, b), right = () => interp(i + 1, j, b, i + 1, j + 1, c);
    const bottom = () => interp(i, j + 1, d, i + 1, j + 1, c), left = () => interp(i, j, a, i, j + 1, d);
    // segments oriented so floor is on the left
    const add = (p, q) => segs.push([p, q]);
    switch (idx) {
      case 1: add(bottom(), left()); break;
      case 2: add(right(), bottom()); break;
      case 3: add(right(), left()); break;
      case 4: add(top(), right()); break;
      case 5: { const m = (a + b + c + d) / 4; if (m > 0) { add(top(), left()); add(bottom(), right()); } else { add(top(), right()); add(bottom(), left()); } break; }
      case 6: add(top(), bottom()); break;
      case 7: add(top(), left()); break;
      case 8: add(left(), top()); break;
      case 9: add(bottom(), top()); break;
      case 10: { const m = (a + b + c + d) / 4; if (m > 0) { add(left(), bottom()); add(right(), top()); } else { add(left(), top()); add(right(), bottom()); } break; }
      case 11: add(right(), top()); break;
      case 12: add(left(), right()); break;
      case 13: add(bottom(), right()); break;
      case 14: add(left(), bottom()); break;
    }
  }
  // chain
  const kf = p => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`;
  const byStart = new Map();
  segs.forEach((s, n) => { const k = kf(s[0]); if (!byStart.has(k)) byStart.set(k, []); byStart.get(k).push(n); });
  const used = new Uint8Array(segs.length), loops = [];
  for (let n = 0; n < segs.length; n++) {
    if (used[n]) continue;
    const loop = [segs[n][0]]; let cur = n;
    while (cur >= 0 && !used[cur]) {
      used[cur] = 1; const end = segs[cur][1]; loop.push(end);
      const nxt = (byStart.get(kf(end)) ?? []).find(m => !used[m]);
      cur = nxt ?? -1;
    }
    if (loop.length > 3) loops.push(loop.slice(0, -1));
  }
  return loops;   // in cell units
}
function simplify(pts, tol) {   // Douglas-Peucker on a closed loop
  if (pts.length < 4) return pts;
  let far = 0, fd = -1;
  for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - pts[0][0], pts[k][1] - pts[0][1]); if (d > fd) { fd = d; far = k; } }
  const dp = (arr) => {
    if (arr.length < 3) return arr;
    const [x1, y1] = arr[0], [x2, y2] = arr[arr.length - 1], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1e-9;
    let idx = -1, md = -1;
    for (let k = 1; k < arr.length - 1; k++) { const d = Math.abs(dy * arr[k][0] - dx * arr[k][1] + x2 * y1 - y2 * x1) / L; if (d > md) { md = d; idx = k; } }
    if (md <= tol) return [arr[0], arr[arr.length - 1]];
    const l = dp(arr.slice(0, idx + 1)), r = dp(arr.slice(idx));
    return [...l.slice(0, -1), ...r];
  };
  const a = dp(pts.slice(0, far + 1)), b = dp([...pts.slice(far), pts[0]]);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}
function loopArea(l) { let s = 0; for (let k = 0; k < l.length; k++) { const p = l[k], q = l[(k + 1) % l.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; }

// ---------- the whole layout ----------
function layout(req, theme, seed) {
  const plan = planOf(req, theme, seed);
  if (plan.error) return plan;
  if (theme.age) agePlan(plan, theme, req, rng(seed ^ 0xa9e5));
  const fd = fieldOf(plan, theme, seed);
  const { nx, ny, ox, oy } = fd;
  const toCell = (x, y) => [Math.floor((x + ox) * CELL), Math.floor((y + oy) * CELL)];
  const wayIn = [plan.way.x, Math.min(fd.Hsq - oy - 1.6, plan.way.y1 - 0.5)];
  const floor = cleanMask(fd, toCell(...wayIn));
  if (!floor) return { error: "no floor at the way in", retry: true };
  const startK = nearestFloor(floor, nx, ny, toCell(...wayIn));
  const seen = reachable(floor, nx, ny, startK);
  for (const o of plan.rooms) {
    const k = nearestFloor(floor, nx, ny, toCell(o.cx, o.cy));
    if (k < 0 || !seen[k]) return { error: `room "${o.name}" cut off`, retry: true };
    const dk = Math.hypot((k % nx) / CELL - (o.cx + ox), ((k / nx) | 0) / CELL - (o.cy + oy));
    if (dk > Math.min(o.w, o.h) / 2) return { error: `room "${o.name}" lost`, retry: true };
  }
  // loops of wall, simplified until under the cap
  const raw = outlines(fd.F, floor, nx, ny).filter(l => Math.abs(loopArea(l)) > 2);
  let tol = theme.wallTolerance ?? 0.5, loops, count;
  for (let n = 0; n < 8; n++) {
    loops = raw.map(l => simplify(l, tol)).filter(l => l.length >= 3);
    count = loops.reduce((s, l) => s + l.length, 0);
    if (count <= MAX_WALLS - 40) break;
    tol *= 1.4;
  }
  if (count > MAX_WALLS) return { error: "too many walls", retry: true };
  const D = distToRock(floor, nx, ny);
  // the party needs room at the way in: three tokens side by side, clear of walls
  const sk = startK, si = sk % nx, sj = (sk / nx) | 0;
  let room = 0; for (let dj = -12; dj <= 12; dj++) for (let di = -12; di <= 12; di++) { const i = si + di, j = sj + dj; if (i >= 0 && j >= 0 && i < nx && j < ny && seen[j * nx + i] && D[j * nx + i] >= 2) room++; }
  if (room < 3 * CELL * CELL) return { error: "no room for the party at the way in", retry: true };
  return { plan, fd, floor, D, loops, seen, wayIn: [(si + 0.5) / CELL, (sj + 0.5) / CELL], tol };
}
function layoutWithRetry(req, theme, seed) {
  let last;
  for (let n = 0; n < 6; n++) {
    const L = layout(req, theme, (seed + n * 7919) >>> 0);
    if (!L.error) { L.seed = (seed + n * 7919) >>> 0; L.tries = n + 1; return L; }
    last = L; if (!L.retry) return L;
  }
  return { error: `could not lay it out (${last.error})` };
}

// ---------- the passages as runs: water channels (sewers), rails and timber sets (mines), a collapse ----------
// A run is one passage from end to end (joined segments), in squares of the picture.
function runsOf(L) {
  const { ox, oy } = L.fd, runs = [];
  let cur = null;
  for (const sg of L.fd.segs) {
    const a = [sg.x1 + ox, sg.y1 + oy], b = [sg.x2 + ox, sg.y2 + oy];
    const last = cur?.pts[cur.pts.length - 1];
    if (cur && cur.tag === sg.tag && cur.li === sg.li && Math.hypot(last[0] - a[0], last[1] - a[1]) < 0.05) { cur.pts.push(b); cur.ws.push(sg.w); }
    else { cur = { tag: sg.tag, li: sg.li, box: !!sg.box, pts: [a, b], ws: [sg.w] }; runs.push(cur); }
  }
  for (const u of runs) { let t = 0; u.len = 0; for (let k = 1; k < u.pts.length; k++) u.len += Math.hypot(u.pts[k][0] - u.pts[k - 1][0], u.pts[k][1] - u.pts[k - 1][1]); void t; }
  return runs;
}
// the point and direction a distance d along a run
function along(u, d) {
  let acc = 0;
  for (let k = 1; k < u.pts.length; k++) {
    const p = u.pts[k - 1], q = u.pts[k], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (acc + l >= d || k === u.pts.length - 1) { const t = l ? clamp((d - acc) / l, 0, 1) : 0; return { x: lerp(p[0], q[0], t), y: lerp(p[1], q[1], t), dx: l ? (q[0] - p[0]) / l : 1, dy: l ? (q[1] - p[1]) / l : 0, w: u.ws[k - 1] }; }
    acc += l;
  }
  return null;
}
function inAnyRoom(L, x, y, pad = 0) {
  const { ox, oy } = L.fd;
  return L.plan.rooms.some(o => Math.abs(x - ox - o.cx) <= o.w / 2 + pad && Math.abs(y - oy - o.cy) <= o.h / 2 + pad);
}
function featuresOf(L, theme, req, r) {
  const { nx, ny } = L.fd, runs = runsOf(L);
  const out = { runs, wet: null, busy: null, channels: [], bridges: [], rails: [], props: [], falls: [], choked: [], walls: [] };
  const band = (u, half, m) => {   // mark the cells within half a width of a run
    for (let k = 1; k < u.pts.length; k++) {
      const [x1, y1] = u.pts[k - 1], [x2, y2] = u.pts[k];
      for (let j = C(Math.min(y1, y2) - half - 1); j <= C(Math.max(y1, y2) + half + 1); j++) for (let i = C(Math.min(x1, x2) - half - 1); i <= C(Math.max(x1, x2) + half + 1); i++) {
        if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
        const px = (i + 0.5) / CELL, py = (j + 0.5) / CELL, vx = x2 - x1, vy = y2 - y1, L2 = vx * vx + vy * vy || 1;
        const t = clamp(((px - x1) * vx + (py - y1) * vy) / L2, 0, 1);
        if (Math.hypot(px - x1 - t * vx, py - y1 - t * vy) <= half) m[j * nx + i] = 1;
      }
    }
  };
  // a drain runs between chambers, not into a store room
  const dry = u => { if (u.tag !== "link") return false; const l = L.plan.links[u.li]; return [l.a, l.b].some(i => ["store"].includes(L.plan.rooms[i].type)); };
  const C = v => Math.floor(v * CELL);
  // a channel of water down the middle of the drains, with a walkway each side
  const ch = theme.channel;
  if (ch) {
    const wet = new Uint8Array(nx * ny), half = (ch.w ?? 1.2) / 2;
    for (const u of runs.filter(u => (u.tag === "link" || u.tag === "exit") && !dry(u))) {
      out.channels.push(u);
      band(u, half + 0.15, wet);
      // a slab or plank bridge where a long drain runs between two rooms
      if (u.len >= 7) for (let d = u.len / 2, n = Math.max(1, Math.floor(u.len / 14)), k = 0; k < n; k++) {
        const a = along(u, n === 1 ? d : u.len * (k + 1) / (n + 1));
        if (a && !inAnyRoom(L, a.x, a.y, 0.5)) out.bridges.push({ x: a.x, y: a.y, th: Math.atan2(a.dy, a.dx), len: ch.w + 0.9, w: 1.1 });
      }
    }
    out.wet = wet;
    // where a channel stops in a room it drops into a sump under a grate
    const ends = [];
    for (const u of out.channels) for (const p of [u.pts[0], u.pts[u.pts.length - 1]]) ends.push(p);
    const inPool = p => L.plan.rooms.some(o => o.type === "pool" && Math.abs(p[0] - L.fd.ox - o.cx) <= o.w / 2 && Math.abs(p[1] - L.fd.oy - o.cy) <= o.h / 2);
    out.sumps = ends.filter(p => ends.filter(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.6).length === 1 && p[0] > 1 && p[1] > 1 && p[0] < L.fd.Wsq - 1 && p[1] < L.fd.Hsq - 1 && !inPool(p));
  }
  out.busy = out.wet ? Uint8Array.from(out.wet) : null;
  // rails along the galleries and out of the adit; nothing stands on them
  if (theme.rails) {
    out.busy ??= new Uint8Array(nx * ny);
    for (const u of runs.filter(u => u.tag === "link" || u.tag === "way" || u.tag === "exit")) { out.rails.push(u); band(u, 0.6, out.busy); }
  }
  // timber sets: a beam across the passage every few squares, where it runs through rock
  if (theme.props) {
    const every = theme.props.every ?? 3;
    for (const u of runs.filter(u => u.tag !== "annex" && u.tag !== "choked")) for (let d = every / 2; d < u.len; d += every) {
      const a = along(u, d); if (!a || inAnyRoom(L, a.x, a.y, 0.3)) continue;
      out.props.push({ x: a.x, y: a.y, th: Math.atan2(a.dy, a.dx), len: a.w + 0.8 });
    }
  }
  // an abandoned place may have a fallen roof across a passage that is not the only way through:
  // a loop, else another way out, else a blind passage. Centuries bring down up to three (agePlan says how many)
  const want = [].concat(req.features ?? []).map(lc), old = L.plan.falls != null;
  const n = want.includes("no collapse") ? 0 : old ? L.plan.falls : want.includes("collapse") || (theme.state === "abandoned" && r.chance(theme.collapseChance ?? 0.6)) ? 1 : 0;
  if (n) {
    const loopIds = new Set(L.plan.links.map((l, i) => l.tree ? -1 : i).filter(i => i >= 0)), ways = L.plan.exits.filter(x => x.from >= 0);
    const pickFrom = [runs.filter(u => u.tag === "link" && loopIds.has(u.li)), runs.filter(u => u.tag === "exit" && !(old && ways[u.li].asked)), runs.filter(u => u.tag === "dead"), runs.filter(u => u.tag === "lost")];
    for (const list of pickFrom) {
      const cands = [];
      for (const u of list) { const ok = []; for (let d = 0.5; d < u.len; d += 0.5) { const a = along(u, d); if (a && !inAnyRoom(L, a.x, a.y, 1.2) && a.x > 2 && a.y > 2 && a.x < L.fd.Wsq - 2 && a.y < L.fd.Hsq - 2) ok.push(a); } if (ok.length >= 2) cands.push({ u, a: ok[Math.floor(ok.length / 2)] }); else if (u.tag === "lost") cands.push({ u, a: along(u, u.len) }); }
      while (cands.length && out.falls.length < n) {
        const { u, a } = cands.splice(cands.indexOf(r.pick(cands)), 1)[0];
        const nxv = -a.dy, nyv = a.dx, h = a.w / 2 + 1.2;
        const wall = { c: [a.x - nxv * h, a.y - nyv * h, a.x + nxv * h, a.y + nyv * h].map(v => Math.round(v * PX)), move: MOVE, sight: SENSE, light: SENSE, sound: SENSE };
        if (old && cutsOff(L, [...out.walls, wall])) continue;
        out.walls.push(wall);
        const l = u.tag === "link" ? L.plan.links[u.li] : null, lost = u.tag === "lost" ? L.plan.stumps[u.li] : null;
        const near = L.plan.rooms.slice().sort((p, q) => Math.hypot(p.cx + L.fd.ox - a.x, p.cy + L.fd.oy - a.y) - Math.hypot(q.cx + L.fd.ox - a.x, q.cy + L.fd.oy - a.y))[0];
        const ex = u.tag === "exit" ? ways[u.li] : null;
        out.falls.push({ x: a.x, y: a.y, w: a.w, th: Math.atan2(a.dy, a.dx), what: l ? `the passage between the ${L.plan.rooms[l.a].name} and the ${L.plan.rooms[l.b].name}` : ex ? `the ${ex.name} from the ${L.plan.rooms[ex.from].name}`
          : lost ? `the passage that once led on ${COMPASS[lost.side]} from the ${L.plan.rooms[lost.from].name}` : `the blind passage off the ${near.name}`, exit: !!ex });
      }
    }
  }
  for (const u of runs.filter(u => u.tag === "choked")) { const a = along(u, u.len); out.choked.push({ x: a.x, y: a.y, w: a.w, th: Math.atan2(a.dy, a.dx) }); }
  return out;
}

// ---------- walls, doors, spots and lights as Foundry data (pixels from the picture's top-left) ----------
const SENSE = 20, MOVE = 20;
// A door's end that hangs in the open, where a wide doorway runs into a corner of the room, is drawn out: straight on to
// the next wall, or to the nearest one beyond it. Else one walks round the closed door (found on the PC, 2027-01-01).
function shutTo(walls, c) {
  const REACH = 260, L = Math.hypot(c[2] - c[0], c[3] - c[1]), ux = (c[2] - c[0]) / L, uy = (c[3] - c[1]) / L;
  for (const [k, way] of [[0, -1], [2, 1]]) {
    const x = c[k], y = c[k + 1], dx = ux * way, dy = uy * way; let on = REACH, near = REACH, at = null, any = 1e9;
    for (const { c: [x1, y1, x2, y2] } of walls) {
      const ex = x2 - x1, ey = y2 - y1, t = clamp(((x - x1) * ex + (y - y1) * ey) / (ex * ex + ey * ey || 1), 0, 1), p = [x1 + ex * t, y1 + ey * t], d = Math.hypot(p[0] - x, p[1] - y);
      any = Math.min(any, d); if (d < near && (p[0] - x) * dx + (p[1] - y) * dy > 0) { near = d; at = p; }
      const det = dx * ey - dy * ex; if (!det) continue;
      const far = ((x1 - x) * ey - (y1 - y) * ex) / det, u = ((x1 - x) * dy - (y1 - y) * dx) / det; if (far > 0 && far < on && u >= 0 && u <= 1) on = far;
    }
    if (any <= 30) continue;
    if (on < REACH) { c[k] = x + dx * on; c[k + 1] = y + dy * on; } else if (at) [c[k], c[k + 1]] = at;
  }
}
function wallsOf(L, theme, r) {
  const toPx = c => Math.round(c / CELL * PX);
  const walls = [];
  for (const l of L.loops) for (let k = 0; k < l.length; k++) {
    const p = l[k], q = l[(k + 1) % l.length];
    walls.push({ c: [toPx(p[0]), toPx(p[1]), toPx(q[0]), toPx(q[1])], move: MOVE, sight: SENSE, light: SENSE, sound: SENSE });
  }
  const doors = [];
  if (theme.doors) {
    const { ox, oy } = L.fd;
    const seenAt = new Set();
    for (const m of L.fd.mouths) {
      const o = L.plan.rooms[m.room];
      if (o.form !== "rect" && o.form !== "hall") continue;
      if (m.near) continue;                                   // one door a passage, at the room it leads to
      const must = o.locked === true || o.secret === true;
      if (!must && !r.chance(m.annex ? (theme.annexDoorChance ?? 0.9) : (theme.doorChance ?? 0.7))) continue;
      const k = `${Math.round(m.x * 2)},${Math.round(m.y * 2)}`; if (seenAt.has(k)) continue; seenAt.add(k);
      const half = m.w / 2 + 0.12, X = (m.x + ox) * PX, Y = (m.y + oy) * PX;
      const c = m.axis === "v" ? [X, Y - half * PX, X, Y + half * PX] : [X - half * PX, Y, X + half * PX, Y];
      shutTo(walls, c);
      const locked = o.locked === true, secret = o.secret === true;
      doors.push({ c: c.map(Math.round), move: MOVE, sight: SENSE, light: SENSE, sound: SENSE, door: secret ? 2 : 1, ds: locked ? 2 : 0, room: o.name, axis: m.axis });
    }
  }
  return { walls, doors };
}
function spotsOf(L, wet) {
  const { ox, oy, nx, ny } = L.fd;
  const sp = L.plan.rooms.map(o => {
    // the floor cell nearest the room centre that is clear of walls
    let best = -1, bd = 1e9; const ci = (o.cx + ox) * CELL, cj = (o.cy + oy) * CELL;
    const R = Math.ceil(Math.max(o.w, o.h) / 2 * CELL);
    for (let j = Math.max(0, Math.floor(cj - R)); j <= Math.min(ny - 1, Math.ceil(cj + R)); j++)
      for (let i = Math.max(0, Math.floor(ci - R)); i <= Math.min(nx - 1, Math.ceil(ci + R)); i++) {
        const k = j * nx + i; if (!L.seen[k] || L.D[k] < 3 || wet?.[k]) continue;
        const d = Math.hypot(i - ci, j - cj); if (d < bd) { bd = d; best = k; }
      }
    const k = best >= 0 ? best : nearestFloor(L.floor, nx, ny, [Math.floor(ci), Math.floor(cj)]);
    return { name: o.name, type: o.type, at: [Math.round(((k % nx) + 0.5) / CELL * PX), Math.round((((k / nx) | 0) + 0.5) / CELL * PX)] };
  });
  return sp;
}
function lightsOf(L, theme, req, r, spots) {
  const lit = req.lit ?? theme.lit ?? "none";
  const src = theme.light;
  if (!src || lit === "none") return [];
  const names = Array.isArray(lit) ? lit.map(lc) : null;
  const out = [];
  L.plan.rooms.forEach((o, i) => {
    const on = names ? names.includes(lc(o.name)) : (lit === "all" || o.hub || (theme.litTypes ?? []).includes(o.type) || (theme.litRoles ?? []).includes(o.role) ||
      (!L.plan.pg?.prog?.roles?.length && i % 2 === 1));
    if (!on) return;
    const at = spots[i].at;
    const n = o.w * o.h >= 60 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const off = n === 1 ? [0, 0] : [(k ? 1 : -1) * o.w * 0.28 * PX, 0];
      out.push({ x: at[0] + off[0], y: at[1] + off[1], room: o.name, piece: src.piece ?? null,
        config: { dim: src.dim, bright: src.bright, color: src.color, alpha: src.alpha ?? 0.45, animation: src.animation ? { type: src.animation, speed: 2, intensity: 3 } : undefined } });
    }
  });
  return out;
}

// ---------- openings to the sky (#78; Dustin, 2026-11-27: "a cave might have a hole in the ceiling that gives
// moonlight", "not every cave room would have moonlight", "most of them probably wouldnt") ----------
// A few underground rooms, rarely, open on the sky: a hole in a cave's roof, a mine's air shaft, a street grate over a
// sewer, a broken roof in an abandoned dungeon or crypt. Each is a pale light that is on by day and by moon or stars;
// the DM puts it out (`> Do: light <id>, off`) on a moonless night or when a grate is covered. A natural cave's mouth
// lets the sky in at the way in. Rolled from the place's seed, so the same name gives the same openings.
// features: ["no openings"] for none, ["opening"] for at least one.
const OPENING = { dim: 5, bright: 1, color: "#a9bedf", alpha: 0.3 };
const OPENING_CHANCE = { cave: 0.12, mine: 0.07, sewer: 0.1, tunnel: 0.08, dungeon: 0.08, crypt: 0.08 };
const OPENING_WORD = { cave: "a hole in the roof open to the sky", tunnel: "a crack in the roof open to the sky", mine: "an old air shaft up to the sky",
  sewer: "a street grate overhead", dungeon: "a broken roof open to the sky", crypt: "a broken roof open to the sky" };
const OPENING_MAX = 2;
function openingsOf(L, theme, req, r) {
  const want = [].concat(req.features ?? []).map(lc);
  if (want.includes("no openings")) return [];
  const kind = theme.kind, out = [], { ox, oy } = L.fd;
  // a dungeon or crypt still in use keeps its roof; abandoned ones may have lost a piece of it
  const p = (kind === "dungeon" || kind === "crypt") && theme.state !== "abandoned" ? 0 : (OPENING_CHANCE[kind] ?? 0);
  const word = OPENING_WORD[kind] ?? "an opening to the sky";
  const mouth = kind === "cave" && theme.by === "natural";
  if (mouth) out.push({ x: Math.round(L.wayIn[0] * PX), y: Math.round((L.wayIn[1] - 1) * PX), room: L.plan.rooms[0]?.name ?? null, mouth: true,
    what: "the cave mouth lets in the sky", config: { ...OPENING } });
  const cands = L.plan.rooms.filter(o => o.type !== "pool" && !(mouth && o.i === 0));
  const rolled = [];
  for (const o of cands) if (rolled.length < OPENING_MAX && r.chance(p)) rolled.push(o);
  if (!rolled.length && want.includes("opening") && cands.length) rolled.push(r.pick(cands));
  for (const o of rolled) out.push({ x: Math.round((o.cx + ox + r.range(-0.15, 0.15) * o.w) * PX), y: Math.round((o.cy + oy + r.range(-0.15, 0.15) * o.h) * PX),
    room: o.name, what: word, config: { ...OPENING } });
  return out;
}

// ---------- dressing: small things baked into the picture, placed on the mask ----------
function dressingOf(L, theme, r) {
  const { nx, ny } = L.fd, out = [];
  const wi = L.wayIn;
  const cells = [];
  for (let k = 0; k < nx * ny; k++) if (L.seen[k]) cells.push(k);
  const near = (k, a, b) => L.D[k] >= a && L.D[k] <= b;
  const clearOfWay = k => Math.hypot((k % nx) / CELL - wi[0], ((k / nx) | 0) / CELL - wi[1]) > 3;
  for (const [kind, density] of Object.entries(theme.dressing ?? {})) {
    if (!density) continue;
    const n = Math.round(density * cells.length / (CELL * CELL) / 12);
    const [a, b] = { rubble: [1, 3], bones: [2, 12], filth: [1, 20], scrap: [1, 4], puddle: [3, 30], stalagmite: [1, 3], fungus: [1, 3], web: [1, 2], dust: [2, 40], moss: [1, 3] }[kind] ?? [1, 40];
    for (let t = 0, made = 0; t < n * 20 && made < n; t++) {
      const k = cells[Math.floor(r() * cells.length)];
      if (!near(k, a, b) || !clearOfWay(k)) continue;
      out.push({ kind, x: ((k % nx) + r()) / CELL * PX, y: (((k / nx) | 0) + r()) / CELL * PX, s: r.range(0.6, 1.4), a: r() * Math.PI * 2, seed: Math.floor(r() * 1e9) });
      made++;
    }
  }
  return out;
}

// ---------- furnished for use, and worn by it ----------
// Each room gets the things its use needs (themes file "furnish", by role, with maker overrides in
// "furnishByMaker"). Things are baked into the picture: plain drawn shapes with a shadow, never AI
// art. They stand on the mask, clear of doors and of the worn track people walk.
// w runs along the wall (or along the room for things in the middle), h is the depth, in squares.
const PIECES = {
  bed: { w: 1.1, h: 2, label: "beds" }, bunk: { w: 1.1, h: 2.1, label: "bunks" }, pallet: { w: 1, h: 1.9, label: "straw pallets" },
  bedroll: { w: 0.8, h: 1.7, label: "bedrolls" }, heap: { w: 2.4, h: 2.2, label: "nest heaps", round: true },
  chest: { w: 1.1, h: 0.7, label: "chests" }, barrel: { w: 0.8, h: 0.8, label: "barrels", round: true }, barrels: { w: 2.2, h: 1.6, label: "barrels" },
  crates: { w: 1.8, h: 1.6, label: "crates" }, sacks: { w: 1.6, h: 1, label: "sacks" }, shelf: { w: 2.6, h: 0.6, label: "shelves" },
  rack: { w: 2.2, h: 0.5, label: "weapon racks" }, hearth: { w: 2.2, h: 1.1, label: "hearth", fire: true, built: true }, firepit: { w: 1.7, h: 1.7, label: "fire pit", round: true, fire: true },
  brazier: { w: 0.9, h: 0.9, label: "braziers", round: true, fire: true }, woodpile: { w: 1.4, h: 0.7, label: "woodpile" },
  longtable: { w: 4.2, h: 2.2, label: "long tables with benches" }, table: { w: 2.2, h: 2.2, label: "table and stools" },
  anvil: { w: 1, h: 0.6, label: "anvil" }, forge: { w: 2.2, h: 1.6, label: "forge hearth", fire: true, built: true }, workbench: { w: 2.6, h: 0.9, label: "workbenches" },
  cauldron: { w: 1.2, h: 1.2, label: "cooking pot", round: true }, altar: { w: 2, h: 1, label: "altar" }, statue: { w: 1.3, h: 1.3, label: "statues" },
  sarcophagus: { w: 1.3, h: 2.6, label: "sarcophagus" }, coffin: { w: 0.9, h: 2.1, label: "coffins" }, urns: { w: 1.4, h: 0.7, label: "urns" },
  cage: { w: 1.8, h: 1.8, label: "cages" }, ore: { w: 1.8, h: 1.6, label: "ore heaps", round: true }, cart: { w: 1.2, h: 2.2, label: "ore cart" },
  vat: { w: 1.8, h: 1.8, label: "vats", round: true }, well: { w: 1.6, h: 1.6, label: "well", round: true }, rug: { w: 2.6, h: 3.6, label: "rug", flat: true },
  circle: { w: 3.4, h: 3.4, label: "painted circle", round: true, flat: true }, totem: { w: 0.9, h: 0.9, label: "crude totems", round: true },
  throne: { w: 3, h: 2.2, label: "high seat on a dais" }, latrine: { w: 2.2, h: 0.9, label: "latrine bench" }, chains: { w: 1.4, h: 0.4, label: "chains on the wall" },
  straw: { w: 1.6, h: 1.4, label: "straw", flat: true }, bones: { w: 1.6, h: 1.4, label: "bone pile", round: true }, candles: { w: 0.6, h: 0.6, label: "candle stands", round: true, fire: true },
  loot: { w: 2, h: 1.8, label: "loot pile", round: true }, tools: { w: 2, h: 0.5, label: "tools on the wall" }, banner: { w: 1.8, h: 0.3, label: "banners" },
  barricade: { w: 2.6, h: 0.8, label: "barricade" }, desk: { w: 1.8, h: 1, label: "desk" },
  ladder: { w: 0.8, h: 1.8, label: "ladder up to a grate", flat: true }, winch: { w: 1.8, h: 1.1, label: "winch" },
  shaft: { w: 2.2, h: 2.2, label: "shaft with a ladder down", flat: true }, grate: { w: 1.2, h: 1.2, label: "iron grate in the floor", flat: true },
  props: { w: 2.4, h: 0.6, label: "spare timbers" }, hay: { w: 1.9, h: 1.9, label: "haystacks", round: true },
  stall: { w: 3, h: 2, label: "market stalls" }, wagon: { w: 1.7, h: 3, label: "a cart" }, trough: { w: 2.2, h: 0.8, label: "water trough" }, stone: { w: 1.2, h: 1.1, label: "standing stone", round: true }, boulder: { w: 2.4, h: 2.1, label: "boulders", round: true }, lamp: { w: 0.5, h: 0.5, label: "lamp hooks", round: true }
};
function folkCount(spec, pg, nSame) {
  if (spec === "folk") return clamp(Math.round((pg?.folkN ?? 12) / Math.max(1, nSame)), 2, 14);
  if (Array.isArray(spec)) return spec;
  return spec ?? 1;
}
function furnishOf(L, theme, req, r, spots, F) {
  const { nx, ny, ox, oy } = L.fd, D = L.D, seen = L.seen, plan = L.plan;
  const recipes = theme.furnish ?? {}, byMaker = theme.furnishByMaker ?? {};
  const occ = F?.busy ? Uint8Array.from(F.busy) : new Uint8Array(nx * ny);
  const out = [];
  const abandoned = theme.state === "abandoned";
  const C = v => Math.round(v * CELL);
  const mark = (x, y, rad) => {   // x,y in squares of the picture
    const R = C(rad), ci = C(x), cj = C(y);
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) if (i >= 0 && j >= 0 && i < nx && j < ny && (i - ci) ** 2 + (j - cj) ** 2 <= R * R) occ[j * nx + i] = 1;
  };
  const markLine = (a, b, half) => { const L2 = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L2 * 2)); for (let k = 0; k <= n; k++) mark(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n), half); };
  // keep doors, the way in and the walking lines clear
  const tracks = [];
  const spotSq = plan.rooms.map((o, i) => [spots[i].at[0] / PX, spots[i].at[1] / PX]);
  for (const m of L.fd.mouths) mark(m.x + ox, m.y + oy, Math.max(1.3, m.w / 2 + 0.6));
  mark(L.wayIn[0], L.wayIn[1], 2.4);
  for (const o of plan.rooms) {
    const ms = L.fd.mouths.filter(m => m.room === o.i || (plan.rooms[m.room]?.annex && plan.rooms[m.room].parent === o.i && m.annex) || m.room === o.i).map(m => [m.x + ox, m.y + oy]);
    if (o.i === 0) ms.push([L.wayIn[0], L.wayIn[1]]);
    const c = [o.cx + ox, o.cy + oy];
    for (const p of ms) {
      tracks.push([p, c]);
      // only the step in from each door is kept clear; things keep a gap between them to walk through
      const d = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1, q = Math.min(o.w, o.h) >= 16 ? c : [p[0] + (c[0] - p[0]) / d * 1.6, p[1] + (c[1] - p[1]) / d * 1.6];
      markLine(p, q, 0.4);
    }
  }
  for (const s of L.fd.segs) tracks.push([[s.x1 + ox, s.y1 + oy], [s.x2 + ox, s.y2 + oy], true]);
  // a cell belongs to a room when it lies inside the room's box
  const inRoom = (o, i, j) => { const x = (i + 0.5) / CELL - ox, y = (j + 0.5) / CELL - oy; return Math.abs(x - o.cx) <= o.w / 2 && Math.abs(y - o.cy) <= o.h / 2; };
  const straight = (theme.straightness ?? 0) >= 0.8;
  // sure: a piece the room is told by: every free cell is tried
  const tryPlace = (o, P, at, key, sure = false) => {
    const cells = [];
    const i0 = Math.max(0, C(o.cx + ox - o.w / 2)), i1 = Math.min(nx - 1, C(o.cx + ox + o.w / 2));
    const j0 = Math.max(0, C(o.cy + oy - o.h / 2)), j1 = Math.min(ny - 1, C(o.cy + oy + o.h / 2));
    const need = at === "wall" ? [C(P.h / 2) + 1, C(P.h / 2) + 2] : [C(Math.min(P.w, P.h) / 2), 9999];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * nx + i;
      if (!seen[k] || occ[k] || D[k] < need[0] || D[k] > need[1] || !inRoom(o, i, j)) continue;
      cells.push(k);
    }
    if (!cells.length) return null;
    const cx = C(o.cx + ox), cy = C(o.cy + oy);
    const order = at === "centre" ? cells.map(k => [k, Math.hypot(k % nx - cx, ((k / nx) | 0) - cy) + r() * CELL * 2]).sort((a, b) => a[1] - b[1]).map(a => a[0])
      : cells.map(k => [k, r()]).sort((a, b) => a[1] - b[1]).map(a => a[0]);
    for (const k of sure ? order : order.slice(0, 80)) {
      const i = k % nx, j = (k / nx) | 0;
      let th;
      if (at === "wall") {
        const g = (a, b) => (a >= 0 && b >= 0 && a < nx && b < ny ? D[b * nx + a] : 0);
        let gx = g(i + 2, j) - g(i - 2, j), gy = g(i, j + 2) - g(i, j - 2);
        if (!gx && !gy) continue;
        if (straight) { if (Math.abs(gx) >= Math.abs(gy)) gy = 0; else gx = 0; }
        const n = Math.hypot(gx, gy); th = Math.atan2(-gx / n, gy / n);
      } else {
        th = (o.w >= o.h ? 0 : Math.PI / 2) + (P.w < P.h ? Math.PI / 2 : 0);
        if (!straight) th += r.range(-0.5, 0.5);
      }
      if (!straight && at === "wall") th += r.range(-0.15, 0.15);
      const x = (i + 0.5) / CELL, y = (j + 0.5) / CELL;
      // every cell under it must be free floor
      const cs = Math.cos(th), sn = Math.sin(th), hw = P.w / 2 + 0.05, hh = P.h / 2 + 0.05, R = Math.hypot(hw, hh);
      let ok = true; const under = [];
      for (let b = C(y - R); b <= C(y + R) && ok; b++) for (let a = C(x - R); a <= C(x + R); a++) {
        const px = (a + 0.5) / CELL - x, py = (b + 0.5) / CELL - y;
        const lx = px * cs + py * sn, ly = -px * sn + py * cs;
        if (Math.abs(lx) > hw || Math.abs(ly) > hh) continue;
        if (a < 0 || b < 0 || a >= nx || b >= ny) { ok = false; break; }
        const kk = b * nx + a;
        if (!seen[kk] || occ[kk] || D[kk] < 1) { ok = false; break; }
        under.push(kk);
      }
      if (!ok) continue;
      for (const kk of under) occ[kk] = 1;
      mark(x, y, Math.min(P.w, P.h) / 2 + 0.3);   // a little room round it
      const gap = P.built && at === "wall" ? Math.max(0, (D[k] - 0.5) / CELL - P.h / 2) : 0;   // a built one touches its wall
      return { t: key, x: x + Math.sin(th) * gap, y: y - Math.cos(th) * gap, th, w: P.w, h: P.h, room: o.name, seed: Math.floor(r() * 1e9) };
    }
    return null;
  };
  const trySure = (o, it) => { for (const k of [1, 0.8, 0.65]) { const P = PIECES[it.t], p = tryPlace(o, { ...P, w: P.w * k, h: P.h * k }, it.at ?? "wall", it.t, true); if (p) return p; } return null; };   // a smaller one in a small room
  // an ore cart stands on the rails, along them
  const onRail = (o, P) => {
    const spots2 = [];
    for (const u of F.rails) for (let d = 1; d < u.len - 1; d += 0.5) {
      const a = along(u, d); if (!a) continue;
      if (Math.abs(a.x - ox - o.cx) > o.w / 2 - 1 || Math.abs(a.y - oy - o.cy) > o.h / 2 - 1) continue;
      const i = Math.floor(a.x * CELL), j = Math.floor(a.y * CELL), k = j * nx + i;
      if (!seen[k] || occ2[k] || D[k] < 4) continue;
      spots2.push(a);
    }
    if (!spots2.length) return null;
    const a = spots2[Math.floor(r() * spots2.length)];
    mark(a.x, a.y, 1.3); for (const [dx, dy] of [[a.dx, a.dy], [-a.dx, -a.dy]]) mark(a.x + dx, a.y + dy, 0.8);
    occ2Mark(a.x, a.y, 1.6);
    return { t: "cart", x: a.x, y: a.y, th: Math.atan2(a.dy, a.dx) + Math.PI / 2, w: P.w, h: P.h, room: o.name, seed: Math.floor(r() * 1e9) };
  };
  const occ2 = new Uint8Array(nx * ny);   // carts already on the rails
  const occ2Mark = (x, y, rad) => { const R = C(rad), ci = C(x), cj = C(y); for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) if (i >= 0 && j >= 0 && i < nx && j < ny) occ2[j * nx + i] = 1; };
  // squatters: their bedding, fire, loot and barricade placed first in the rooms nearest the way in
  // that they use; the builders' broken things fill in round them. Traces only: nobody is placed.
  const sq = theme.squat, keyOf = o => o.furnish ?? o.role;
  const recipeOf = o => byMaker[keyOf(o)] ?? recipes[keyOf(o)] ?? byMaker[o.type] ?? recipes[o.type] ?? [];
  const stands = new Map();   // room -> the sure pieces that stand already: squatters settle round a hearth, not in its place (#208)
  if (sq) {
    for (const o of plan.rooms) for (const it of recipeOf(o)) if (it.sure) { const p = trySure(o, it); if (p) stands.set(o, (stands.get(o) ?? new Map()).set(it.t, p)); }
    const wi = L.wayIn;
    const rest = plan.rooms.filter(o => o.i !== 0 && !o.hub).sort((a, b) => Math.hypot(a.cx + ox - wi[0], a.cy + oy - wi[1]) - Math.hypot(b.cx + ox - wi[0], b.cy + oy - wi[1]));
    const n = clamp(Math.round(rest.length / 3), 1, 4);
    const used = [plan.rooms[0], ...plan.rooms.filter(o => o.hub && o.i !== 0), ...rest.slice(0, n)];
    for (const o of used) {
      const list = o.i === 0 ? sq.recipes.entry : o.hub ? sq.recipes.hub : sq.recipes.room;
      const got = [];
      for (const it of list ?? []) {
        const P = PIECES[it.t]; if (!P) continue;
        if (it.chance != null && !r.chance(it.chance)) continue;
        let n2 = Array.isArray(it.n) ? r.int(it.n[0], it.n[1]) : (it.n ?? 1);
        for (let c = 0; c < n2; c++) { const p = tryPlace(o, P, it.at ?? "wall", it.t); if (!p) break; p.squat = true; out.push(p); got.push(it.t); }
      }
      o.squatted = got.length > 0;
      o.squatThings = [...new Set(got)].slice(0, 4).map(t => PIECES[t].label);
    }
  }
  for (const o of plan.rooms) {
    const list = recipeOf(o);
    const nSame = plan.rooms.filter(q => keyOf(q) === keyOf(o)).length;
    const got = [];
    for (const it of list) {
      const P = PIECES[it.t]; if (!P) continue;
      let n = folkCount(it.n, plan.pg, nSame); if (Array.isArray(n)) n = r.int(n[0], n[1]);
      if (it.chance != null && !r.chance(it.chance)) continue;
      for (let c = 0; c < n; c++) {
        if (abandoned && !P.fire && r.chance(o.squatted ? 0.6 : 0.3)) continue;   // carried off, smashed or burned
        const p = stands.get(o)?.get(it.t) ?? ((it.t === "cart" && F?.rails?.length && onRail(o, P)) || tryPlace(o, P, it.at ?? "wall", it.t) || (it.sure && trySure(o, it)));
        if (!p) break;
        if (abandoned) { p.broken = true; const turn = r.range(-0.6, 0.6); if (!P.built) p.th += turn; }   // what is built into the wall stays square to it
        out.push(p); got.push(it.t);
      }
    }
    o.things = [...new Set(got)].slice(0, 5).map(t => PIECES[t].label);
  }
  return { things: out, tracks };
}

// ---------- pre-made art ----------
// Dustin's rule: "dont draw for maps if theres a better pre-made option". theme.art maps a key (a
// piece such as "barrel", a tree such as "pine", "palisade", "bit:rubble") to Forgotten Adventures
// files on the PC ("fa:<path under Data>"); a file's footprint in squares is in its name (_2x3).
// theme.artFit says how a piece takes its art: n copies of each squares, over (on top of the drawn
// piece), fit (share of the box). The painter draws the art when it loaded, and draws by code only
// where no file fits or none loaded.
let ART = null;   // tex() of the picture being painted
const footOf = f => { const m = /_(\d+)x(\d+)\.\w+$/.exec(String(f)); return m ? [Number(m[1]), Number(m[2])] : null; };
function artList(theme, key) { const v = theme?.art?.[key]; return !v ? [] : Array.isArray(v) ? v : (v.files ?? []); }
function artPick(theme, key, seed, want) {
  if (!ART) return null;
  let ok = artList(theme, key).map(n => ({ n, t: ART(n) })).filter(x => x.t?.img);
  if (!ok.length) return null;
  if (want) {   // the files whose footprint is nearest the size wanted, in squares
    const d = x => { const f = footOf(x.n); return f ? Math.abs(Math.max(...f) - want) : 99; };
    const best = Math.min(...ok.map(d)); ok = ok.filter(x => d(x) <= best + 0.01);
  }
  const x = ok[(seed >>> 0) % ok.length]; return { img: x.t.img, foot: footOf(x.n) };
}
const artSize = img => [img.naturalWidth || img.width, img.naturalHeight || img.height];
// the image centred on the origin, fitted inside w x h (turned a quarter when the box runs the other way).
// mode "long": sized by the long side, the short side may run over (up to 1.6 x), so a rack or a banner
// in a thin box keeps its own shape and size; minPx: the long side is never drawn smaller than this
function drawArt(g, img, w, h, mode, minPx = 0) {
  const [iw, ih] = artSize(img); if (!iw || !ih) return false;
  const turn = Math.abs(iw - ih) > 4 && Math.abs(w - h) > 4 && (iw > ih) !== (w > h);
  g.save(); if (turn) { g.rotate(Math.PI / 2); [w, h] = [h, w]; }
  let s = Math.min(w / iw, h / ih);
  if (mode === "long") { const L = Math.max(w, h) / Math.max(iw, ih), S = Math.min(w, h) / Math.min(iw, ih); s = Math.min(L, S * 1.6); }
  if (minPx) s = Math.max(s, minPx / Math.max(iw, ih));
  g.drawImage(img, -iw * s / 2, -ih * s / 2, iw * s, ih * s);
  g.restore(); return true;
}
// a strip of art laid along a line: palisade, fence, wall; depth across it, chunks stretched to fit
function drawStrip(g, img, a, b, depth) {
  const [iw0, ih0] = artSize(img), vert = ih0 > iw0, iw = vert ? ih0 : iw0, ih = vert ? iw0 : ih0;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1 || !iw) return;
  const n = Math.max(1, Math.round(L / (depth * iw / ih))), seg = L / n;
  g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
  for (let q = 0; q < n; q++) {
    g.save(); g.translate(seg * (q + 0.5), 0);
    if (vert) { g.rotate(Math.PI / 2); g.drawImage(img, -depth / 2, -(seg + 2) / 2, depth, seg + 2); }
    else g.drawImage(img, -(seg + 2) / 2, -depth / 2, seg + 2, depth);
    g.restore();
  }
  g.restore();
}
function drawThingArt(g, d, theme, W, H) {
  if (!artList(theme, d.t).length) return false;
  const fit = theme.artFit?.[d.t] ?? {}, r = rng((d.seed ^ 0xa27) >>> 0);
  if (fit.n) {   // a few copies in a loose row: barrels, crates, sacks
    const n = r.int(fit.n[0], fit.n[1]), e = (fit.each ?? 0.8) * PX; let drew = 0;
    for (let q = 0; q < n; q++) {
      const a = artPick(theme, d.t, d.seed + q * 7919); if (!a) break;
      const spin = r.range(-1, 1) * (fit.spin ?? 0.5);
      if (fit.across) {   // a stack: long pieces lying along the box, one beside the next (logs on a woodpile)
        const step = H / n, y = -H / 2 + step * (q + 0.5), [iw, ih] = artSize(a.img), turn = ih > iw;
        g.save(); g.translate(r.range(-0.05, 0.05) * W, y); g.rotate(spin + (turn ? Math.PI / 2 : 0)); drawArt(g, a.img, turn ? step * 1.3 : W, turn ? W : step * 1.3); g.restore(); drew++; continue;
      }
      const x = n === 1 ? 0 : -W / 2 + e / 2 + (W - e) * q / (n - 1) + r.range(-0.1, 0.1) * e, y = r.range(-0.5, 0.5) * Math.max(0, H - e);
      g.save(); g.translate(x, y); g.rotate(spin); drawArt(g, a.img, e, e); g.restore(); drew++;
    }
    return drew > 0;
  }
  const a = artPick(theme, d.t, d.seed, fit.want); if (!a) return false;
  const f = fit.fit ?? 1; return drawArt(g, a.img, W * f, H * f, fit.contain ? null : "long", (fit.min ?? 0) * PX);
}
// a burning fire pit or brazier gets a moving fire tile (JB2A, prop-library key in theme.fireTiles)
// over its light, and is drawn as a cold ring under it; only fires the place really lights
function animateFires(lights, things, theme) {
  const FT = theme.fireTiles ?? {};
  for (const l of lights) {
    if (!l.onFire || !FT[l.onFire]) continue;
    const d = things.find(t => t.t === l.onFire && !t.cold && !t.broken && Math.abs(t.x * PX - l.x) < 2 && Math.abs(t.y * PX - l.y) < 2);
    if (!d) continue;
    l.piece = FT[l.onFire]; l.animated = true; d.animated = true;
  }
}
// every art file a made place draws with, for the loader (only the ones it needs)
function artNames(made) {
  const th = made.theme, keys = new Set((made.things ?? []).map(t => t.t));
  for (const d of made.dressing ?? []) keys.add("bit:" + d.kind);
  for (const t of made.trees ?? []) keys.add(t.kind === "pine" ? "pine" : (th.snow || th.bare) ? "bare" : "leafy");
  for (const f of made.fences ?? []) { keys.add(f.kind); if (f.kind === "palisade") keys.add("palisadePost"); }
  if (made.ruins?.length) for (const k of ["ruinWall", "ruinEnd", "rubble"]) keys.add(k);
  if (made.rotten?.some(d => !d.stone)) keys.add("rottenDoor");
  if (made.heaps?.length) keys.add("rubble");
  if (made.filled?.length) keys.add("bit:rubble");
  if (made.river && made.road?.length) keys.add("bridge");
  for (const b of made.buildings ?? []) { if (b.open) keys.add("awning"); else if (b.form === "tent" || b.form === "hut") keys.add(b.form); }
  if (made.terrain) { keys.add("bit:rubble"); for (const run of made.terrain.runs) keys.add(run.cliff ? "cliff" : "slope"); }
  if (th.terrain?.spikes || th.spikes) keys.add("bit:stalagmite");
  for (const k of th.artAlways ?? []) keys.add(k);
  return [...new Set([...keys].flatMap(k => artList(th, k)))];
}

// ---------- drawing the things ----------
function drawThing(g, d, theme) {
  const P = PIECES[d.t]; if (!P) return;
  const r = rng(d.seed), W = d.w * PX, H = d.h * PX;
  const col = { wood: "#6b4a2e", wood2: "#4e3420", stone: "#7d776d", stone2: "#5c564e", metal: "#4d4d52", cloth: "#7a3a2a", straw: "#a88f55", bone: "#d6ccb4", gold: "#c9a24a", ...(theme.colours ?? {}) };
  g.save(); g.translate(d.x * PX, d.y * PX); g.rotate(d.th);
  if (d.broken) g.globalAlpha = 0.85;
  const overArt = theme.artFit?.[d.t]?.over;
  if (!overArt && !d.open && drawThingArt(g, d, theme, W, H)) { g.restore(); return; }
  const shadow = (fn) => { if (P.flat) return; g.save(); g.translate(7, 9); g.fillStyle = "rgba(0,0,0,0.45)"; fn(true); g.restore(); };
  const rect = (x, y, w, h, fill, stroke) => { g.fillStyle = fill; g.fillRect(x, y, w, h); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); } };
  const circ = (x, y, rad, fill, stroke) => { g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.stroke(); } };
  const planks = (x, y, w, h, n, c1, c2) => { rect(x, y, w, h, c1, c2); g.strokeStyle = "rgba(0,0,0,0.3)"; g.lineWidth = 2; for (let k = 1; k < n; k++) { const yy = y + h * k / n; g.beginPath(); g.moveTo(x + 3, yy); g.lineTo(x + w - 3, yy); g.stroke(); } };
  const fire = (x, y, rad) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "#fff2b0"); gr.addColorStop(0.35, "#ffa040"); gr.addColorStop(0.75, "#c0401a"); gr.addColorStop(1, "rgba(80,20,5,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  };
  const barrel = (x, y, rad) => { circ(x, y, rad, col.wood, "#2a1a0e"); g.strokeStyle = "#3a3a3e"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, rad * 0.72, 0, Math.PI * 2); g.stroke(); circ(x, y, rad * 0.18, "#2a1a0e"); };
  const crate = (x, y, s) => { rect(x - s / 2, y - s / 2, s, s, "#8a6a40", "#3a2814"); g.strokeStyle = "#3a2814"; g.lineWidth = 3; g.beginPath(); g.moveTo(x - s / 2 + 4, y - s / 2 + 4); g.lineTo(x + s / 2 - 4, y + s / 2 - 4); g.stroke(); };
  switch (d.t) {
    case "bed": case "bunk": case "pallet": case "bedroll": {
      shadow(() => g.fillRect(-W / 2, -H / 2, W, H));
      if (d.t === "bedroll") { g.fillStyle = r.pick(["#5a4a36", "#4d4a3a", "#6a5136"]); g.beginPath(); g.ellipse(0, 0, W / 2, H / 2, 0, 0, 7); g.fill(); g.strokeStyle = "rgba(0,0,0,0.3)"; g.lineWidth = 2; g.stroke(); break; }
      if (d.t === "pallet") { rect(-W / 2, -H / 2, W, H, col.straw, "#6e5a30"); g.fillStyle = r.pick(["#6a4a3a", "#55503f", "#5e3a2e"]); g.fillRect(-W / 2 + 6, -H / 2 + H * 0.3, W - 12, H * 0.6); break; }
      planks(-W / 2, -H / 2, W, H, 1, col.wood, "#2a1a0e");
      g.fillStyle = "#d8d0bc"; g.fillRect(-W / 2 + 8, -H / 2 + 8, W - 16, H * 0.18);
      g.fillStyle = r.pick([col.cloth, "#4a5a6a", "#5a6a3a", "#6a5a4a"]); g.fillRect(-W / 2 + 5, -H / 2 + H * 0.32, W - 10, H * 0.62);
      if (d.t === "bunk") { g.strokeStyle = "#2a1a0e"; g.lineWidth = 5; g.strokeRect(-W / 2 + 2, -H / 2 + 2, W - 4, H - 4); }
      break;
    }
    case "heap": case "straw": case "loot": case "bones": case "ore": {
      const n = d.t === "straw" ? 18 : 26;
      if (d.t !== "straw") shadow(() => { g.beginPath(); g.ellipse(0, 0, W / 2, H / 2, 0, 0, 7); g.fill(); });
      for (let k = 0; k < n; k++) {
        const a = r() * 7, q = Math.sqrt(r()), x = Math.cos(a) * q * W / 2 * 0.9, y = Math.sin(a) * q * H / 2 * 0.9;
        if (d.t === "heap") { g.fillStyle = r.pick(["#8a7448", "#6e5a3a", "#5a4a3a", "#7a6a4a", "#4e3e2e"]); g.beginPath(); g.ellipse(x, y, r.range(10, 22), r.range(5, 10), r() * 3, 0, 7); g.fill(); }
        else if (d.t === "straw") { g.strokeStyle = r.pick(["#b09a5a", "#9a8448", "#c4ae6a"]); g.lineWidth = 2.5; const L2 = r.range(8, 22), b = r() * 3; g.beginPath(); g.moveTo(x - Math.cos(b) * L2, y - Math.sin(b) * L2); g.lineTo(x + Math.cos(b) * L2, y + Math.sin(b) * L2); g.stroke(); }
        else if (d.t === "loot") { g.fillStyle = r.pick([col.gold, "#8a8a90", "#7a4a2a", "#a03a2a", "#5a5a60"]); g.save(); g.translate(x, y); g.rotate(r() * 3); g.fillRect(-r.range(4, 12), -r.range(3, 7), r.range(8, 22), r.range(5, 12)); g.restore(); }
        else if (d.t === "bones") { g.strokeStyle = col.bone; g.lineWidth = r.range(3, 5); const L2 = r.range(8, 20), b = r() * 3; g.beginPath(); g.moveTo(x - Math.cos(b) * L2, y - Math.sin(b) * L2); g.lineTo(x + Math.cos(b) * L2, y + Math.sin(b) * L2); g.stroke(); }
        else { const v = r.int(70, 110); g.fillStyle = r.chance(0.2) ? "#8a7a5a" : `rgb(${v},${v - 4},${v - 10})`; poly(g, x, y, r.range(6, 14), r); g.fill(); }
      }
      if (d.t === "bones" && r.chance(0.7)) { circ(0, 0, 12, col.bone); g.fillStyle = "rgba(0,0,0,0.6)"; g.beginPath(); g.arc(-4, -2, 2.5, 0, 7); g.arc(4, -2, 2.5, 0, 7); g.fill(); }
      break;
    }
    case "chest": if (d.open) {   // no pack has an open chest: the lid thrown back, nothing inside
      shadow(() => g.fillRect(-W / 2, -H * 0.85, W, H * 1.35)); planks(-W / 2, -H * 0.85, W, H * 0.4, 2, "#6a4729", "#2a1a0e"); rect(-W / 2, -H / 2, W, H, "#7a5432", "#2a1a0e");
      g.fillStyle = "#140d07"; g.fillRect(-W / 2 + 9, -H / 2 + 9, W - 18, H - 18); g.fillStyle = "rgba(190,170,130,0.10)"; g.fillRect(-W / 2 + 9, H / 2 - 20, W - 18, 11); break;
    } else { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); planks(-W / 2, -H / 2, W, H, 2, "#7a5432", "#2a1a0e"); g.fillStyle = col.metal; g.fillRect(-W / 2 + W * 0.2, -H / 2, 6, H); g.fillRect(W / 2 - W * 0.2 - 6, -H / 2, 6, H); circ(0, H / 2 - 8, 5, col.gold); break; }
    case "barrel": shadow(() => { g.beginPath(); g.arc(0, 0, W / 2, 0, 7); g.fill(); }); barrel(0, 0, W / 2); break;
    case "barrels": { const n = r.int(2, 4); for (let k = 0; k < n; k++) { const x = -W / 2 + 40 + (k % 2) * 70 + r.range(-5, 5), y = -H / 2 + 40 + Math.floor(k / 2) * 70; shadow(() => { g.beginPath(); g.arc(x, y, 36, 0, 7); g.fill(); }); barrel(x, y, 36); } break; }
    case "crates": { const n = r.int(2, 4); for (let k = 0; k < n; k++) { const x = -W / 2 + 42 + (k % 2) * 80 + r.range(-6, 6), y = -H / 2 + 42 + Math.floor(k / 2) * 76; g.save(); g.translate(x, y); g.rotate(r.range(-0.15, 0.15)); shadow(() => g.fillRect(-38, -38, 76, 76)); crate(0, 0, 76); g.restore(); } break; }
    case "sacks": { for (let k = 0; k < 4; k++) { const x = -W / 2 + 30 + k * (W - 60) / 3, y = r.range(-10, 10); shadow(() => { g.beginPath(); g.ellipse(x, y, 26, 34, 0, 0, 7); g.fill(); }); g.fillStyle = r.pick(["#9a8458", "#8a7650", "#a8946a"]); g.beginPath(); g.ellipse(x, y, 26, 34, r.range(-0.4, 0.4), 0, 7); g.fill(); g.strokeStyle = "rgba(0,0,0,0.3)"; g.lineWidth = 2; g.stroke(); } break; }
    case "shelf": case "rack": case "tools": case "banner": {
      if (d.t === "banner") { g.fillStyle = r.pick(theme.bannerColours ?? ["#6a1a1a", "#1a3a5a", "#3a4a1a"]); g.fillRect(-W / 2, -H / 2, W, H); g.fillStyle = col.gold; g.fillRect(-W / 2, -H / 2, W, 4); break; }
      shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); planks(-W / 2, -H / 2, W, H, 1, col.wood2, "#20140a");
      for (let k = 0; k < 7; k++) {
        const x = -W / 2 + 14 + k * (W - 28) / 6;
        if (d.t === "shelf") { g.fillStyle = r.pick(["#8a6a40", "#5a5a60", "#a08a60", "#6a3a2a", "#c8c0a8"]); g.fillRect(x - 9, -H / 2 + 8, 16, H - 16); }
        else { g.strokeStyle = d.t === "rack" ? "#a0a0a8" : "#8a8a8a"; g.lineWidth = 4; g.beginPath(); g.moveTo(x, -H / 2 + 4); g.lineTo(x + r.range(-6, 6), H / 2 + (d.t === "rack" ? 18 : 6)); g.stroke(); }
      }
      break;
    }
    case "hearth": case "forge": {
      shadow(() => g.fillRect(-W / 2, -H / 2, W, H));
      rect(-W / 2, -H / 2, W, H, d.t === "forge" ? "#5a3a30" : col.stone2, "#2a2520");
      g.fillStyle = "#1a1512"; g.fillRect(-W / 2 + 18, -H / 2 + 14, W - 36, H - 26);
      if (!d.broken && !d.cold) fire(0, d.t === "forge" ? 0 : 8, Math.min(W, H) * 0.42); else {   // gone cold: ash, charred ends, and the soot on the floor before it
        const gr = g.createRadialGradient(0, H / 2, 0, 0, H / 2, W * 0.55); gr.addColorStop(0, "rgba(8,6,5,0.6)"); gr.addColorStop(1, "rgba(8,6,5,0)"); g.fillStyle = gr; g.fillRect(-W * 0.55, H / 2, W * 1.1, W * 0.55);
        g.fillStyle = "#7f796e"; g.beginPath(); g.ellipse(0, 3, W * 0.28, H * 0.2, 0, 0, 7); g.fill(); g.fillStyle = "#aaa497"; g.beginPath(); g.ellipse(-W * 0.05, 2, W * 0.15, H * 0.1, 0.2, 0, 7); g.fill();
        g.strokeStyle = "#0f0c0a"; g.lineWidth = Math.max(5, H * 0.1); g.lineCap = "round"; for (const [a, b, e] of [[-0.2, 0.06, 0.16], [0.02, 0.2, -0.14]]) { g.beginPath(); g.moveTo(W * a, H * e); g.lineTo(W * b, -H * e); g.stroke(); }
      }
      if (d.t === "forge") { g.fillStyle = "#4a3828"; g.beginPath(); g.ellipse(W / 2 - 10, H / 2 + 14, 26, 16, 0.3, 0, 7); g.fill(); }
      break;
    }
    case "firepit": case "brazier": {
      shadow(() => { g.beginPath(); g.arc(0, 0, W / 2, 0, 7); g.fill(); });
      if (d.t === "brazier") { circ(0, 0, W / 2, "#3a3632", "#151312"); circ(0, 0, W / 2 - 10, "#1a1512"); }
      else { for (let k = 0; k < 10; k++) { const a = k / 10 * 7; const v = r.int(70, 105); g.fillStyle = `rgb(${v},${v - 3},${v - 8})`; poly(g, Math.cos(a) * W * 0.42, Math.sin(a) * H * 0.42, 14, r); g.fill(); } circ(0, 0, W * 0.32, "#1e1814"); }
      if (!d.broken && !d.cold && !d.animated) fire(0, 0, W * (d.t === "brazier" ? 0.36 : 0.3));
      else if (d.animated) circ(0, 0, W * 0.3, "#2a1e14");   // the burning fire is a moving tile (JB2A) on top
      break;
    }
    case "woodpile": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); for (let k = 0; k < 6; k++) { const y = -H / 2 + 10 + (k % 3) * (H - 20) / 2; const x = -W / 2 + 10 + Math.floor(k / 3) * W / 2; g.fillStyle = r.pick(["#6a4a2a", "#5a3e22", "#7a5634"]); g.fillRect(x, y - 9, W / 2 - 14, 18); circ(x + W / 2 - 14, y, 9, "#a08058"); } break; }
    case "longtable": case "table": case "desk": case "workbench": {
      if (d.t === "longtable") {
        for (const s of [-1, 1]) { shadow(() => g.fillRect(-W / 2 + 10, s * H * 0.36 - 10, W - 20, 20)); planks(-W / 2 + 10, s * H * 0.36 - 11, W - 20, 22, 1, col.wood2, "#20140a"); }
        shadow(() => g.fillRect(-W / 2, -H * 0.22, W, H * 0.44)); planks(-W / 2, -H * 0.22, W, H * 0.44, 3, col.wood, "#2a1a0e");
        for (let k = 0; k < 5; k++) { if (r.chance(0.5)) circ(-W / 2 + 40 + k * (W - 80) / 4, r.range(-12, 12), 9, r.pick(["#c8c0a8", "#8a8a90", "#7a5a3a"])); }
      } else if (d.t === "table") {
        for (const [x, y] of [[-W * 0.38, 0], [W * 0.38, 0], [0, -H * 0.38], [0, H * 0.38]]) if (r.chance(0.8)) { shadow(() => { g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); }); circ(x, y, 14, col.wood2, "#20140a"); }
        shadow(() => g.fillRect(-W * 0.28, -H * 0.28, W * 0.56, H * 0.56)); planks(-W * 0.28, -H * 0.28, W * 0.56, H * 0.56, 3, col.wood, "#2a1a0e");
      } else {
        shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); planks(-W / 2, -H / 2, W, H, d.t === "desk" ? 2 : 2, col.wood, "#2a1a0e");
        for (let k = 0; k < 3; k++) { g.fillStyle = r.pick(["#8a8a90", "#c8c0a8", "#5a5a60", "#a08a60"]); g.fillRect(-W / 2 + 20 + k * W / 3.3, -H / 4, r.range(14, 30), r.range(8, 16)); }
      }
      break;
    }
    case "anvil": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); g.fillStyle = "#3a3a3e"; g.beginPath(); g.moveTo(-W / 2, -H / 4); g.lineTo(W / 2 - 18, -H / 4); g.lineTo(W / 2, 0); g.lineTo(W / 2 - 18, H / 4); g.lineTo(-W / 2, H / 4); g.closePath(); g.fill(); g.strokeStyle = "#6a6a70"; g.lineWidth = 3; g.stroke(); break; }
    case "cauldron": case "vat": case "well": {
      shadow(() => { g.beginPath(); g.arc(0, 0, W / 2, 0, 7); g.fill(); });
      if (d.t === "well") { circ(0, 0, W / 2, col.stone, "#3a3530"); circ(0, 0, W / 2 - 18, "#0e1416"); g.strokeStyle = "rgba(150,180,190,0.25)"; g.lineWidth = 3; g.beginPath(); g.arc(-6, -6, W / 4, 0, 2); g.stroke(); }
      else if (d.t === "vat") { circ(0, 0, W / 2, col.wood, "#2a1a0e"); g.strokeStyle = col.metal; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, W / 2 - 8, 0, 7); g.stroke(); circ(0, 0, W / 2 - 16, "#3a2a14"); }
      else { circ(0, 0, W / 2, "#2a2a2e", "#111"); circ(0, 0, W / 2 - 10, d.broken ? "#2a2520" : "#4a3a1e"); }
      break;
    }
    case "altar": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); rect(-W / 2, -H / 2, W, H, col.stone, "#3a3530"); g.fillStyle = theme.altarCloth ?? "#5a1a1a"; g.fillRect(-W / 2 + 10, -H / 2 + 6, W - 20, H * 0.3); for (const x of [-W / 3, W / 3]) circ(x, H / 6, 7, "#e8e0c8"); break; }
    case "statue": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); rect(-W / 2, -H / 2, W, H, col.stone2, "#2a2520"); circ(0, 0, W * 0.3, col.stone, "#3a3530"); circ(0, -W * 0.05, W * 0.14, "#9a9488"); break; }
    case "sarcophagus": case "coffin": {
      shadow(() => g.fillRect(-W / 2, -H / 2, W, H));
      if (d.t === "coffin") { g.fillStyle = col.wood2; g.beginPath(); g.moveTo(-W * 0.3, -H / 2); g.lineTo(W * 0.3, -H / 2); g.lineTo(W / 2, -H * 0.25); g.lineTo(W * 0.32, H / 2); g.lineTo(-W * 0.32, H / 2); g.lineTo(-W / 2, -H * 0.25); g.closePath(); g.fill(); g.strokeStyle = "#1a1008"; g.lineWidth = 3; g.stroke(); break; }
      rect(-W / 2, -H / 2, W, H, col.stone, "#3a3530"); rect(-W / 2 + 12, -H / 2 + 12, W - 24, H - 24, col.stone2);
      g.fillStyle = theme.inlay?.color ?? "#8a8276"; g.globalAlpha *= 0.6; g.fillRect(-W / 2 + 12, -H / 2 + 12, W - 24, 8); g.fillRect(-W / 2 + 12, H / 2 - 20, W - 24, 8); g.globalAlpha = d.broken ? 0.85 : 1;
      if (d.broken) { g.fillStyle = "#1a1714"; g.fillRect(-W / 2 + 14, -H * 0.1, W - 28, H * 0.35); }
      break;
    }
    case "urns": { for (let k = 0; k < 3; k++) { const x = -W / 2 + 22 + k * (W - 44) / 2; shadow(() => { g.beginPath(); g.arc(x, 0, 18, 0, 7); g.fill(); }); circ(x, 0, 18, theme.urnColour ?? "#8a6a4a", "#2a1a0e"); circ(x, 0, 7, "#1a120a"); } break; }
    case "candles": { circ(0, 0, W / 2, "#2a2a2e", "#111"); for (let k = 0; k < 3; k++) { const a = k / 3 * 7; circ(Math.cos(a) * W / 4, Math.sin(a) * W / 4, 6, "#e8e0c8"); if (!d.broken && !d.cold) fire(Math.cos(a) * W / 4, Math.sin(a) * W / 4, 10); } break; }
    case "cage": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); g.strokeStyle = "#5a5a60"; g.lineWidth = 5; g.strokeRect(-W / 2 + 3, -H / 2 + 3, W - 6, H - 6); g.lineWidth = 3; for (let k = 1; k < 6; k++) { const x = -W / 2 + k * W / 6; g.beginPath(); g.moveTo(x, -H / 2 + 3); g.lineTo(x, H / 2 - 3); g.stroke(); } break; }
    case "cart": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); for (const y of [-H / 3, H / 3]) for (const s of [-1, 1]) rect(s * W / 2 - 8, y - 16, 16, 32, "#2a2a2e"); planks(-W / 2 + 8, -H / 2, W - 16, H, 3, col.wood, "#2a1a0e"); for (let k = 0; k < 6; k++) { const v = r.int(70, 105); g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; poly(g, r.range(-W / 4, W / 4), r.range(-H / 3, H / 3), 12, r); g.fill(); } break; }
    case "rug": { g.fillStyle = theme.rugColour ?? "#5a2422"; g.globalAlpha *= 0.85; g.fillRect(-W / 2, -H / 2, W, H); g.strokeStyle = col.gold; g.lineWidth = 5; g.strokeRect(-W / 2 + 12, -H / 2 + 12, W - 24, H - 24); break; }
    case "circle": { g.strokeStyle = theme.circleColour ?? "rgba(170,30,30,0.7)"; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, W / 2 - 6, 0, 7); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, W / 2 - 30, 0, 7); g.stroke(); for (let k = 0; k < 5; k++) { const a = k / 5 * 7 - 1.57; circ(Math.cos(a) * (W / 2 - 6), Math.sin(a) * (W / 2 - 6), 8, "#e8e0c8"); } break; }
    case "totem": { shadow(() => { g.beginPath(); g.arc(0, 0, W / 2, 0, 7); g.fill(); }); circ(0, 0, W / 2, "#4a3420", "#1a1008"); g.strokeStyle = "#3a2814"; g.lineWidth = 8; g.beginPath(); g.moveTo(-W / 2 - 10, 0); g.lineTo(W / 2 + 10, 0); g.stroke(); circ(0, 0, 14, col.bone); break; }
    case "throne": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); rect(-W / 2, -H / 2, W, H, col.stone2, "#2a2520"); rect(-W / 2 + 14, -H / 2 + 14, W - 28, H - 28, col.stone); rect(-W * 0.18, -H / 2 + 8, W * 0.36, H * 0.42, theme.throneColour ?? col.wood, "#1a1008"); g.fillStyle = theme.altarCloth ?? col.cloth; g.fillRect(-W * 0.13, -H / 2 + 20, W * 0.26, H * 0.26); break; }
    case "latrine": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); planks(-W / 2, -H / 2, W, H, 1, col.wood2, "#20140a"); for (const x of [-W / 4, W / 4]) circ(x, 0, 12, "#140f0a"); break; }
    case "chains": { g.strokeStyle = "#6a6a70"; g.lineWidth = 3; for (const x of [-W / 3, W / 3]) { for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x, -H / 2 + 6 + k * 9, 4, 6, 0, 0, 7); g.stroke(); } circ(x, -H / 2 + 46, 8, "rgba(0,0,0,0)", "#6a6a70"); } break; }
    case "wagon": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); for (const y of [-H / 4, H / 4]) for (const s2 of [-1, 1]) rect(s2 * W / 2 - 9, y - 22, 18, 44, "#2a2a2e"); planks(-W / 2 + 9, -H / 2 + 20, W - 18, H - 40, 4, col.wood, "#2a1a0e"); g.strokeStyle = col.wood2; g.lineWidth = 7; g.beginPath(); g.moveTo(-10, -H / 2 + 20); g.lineTo(0, -H / 2 - 30); g.lineTo(10, -H / 2 + 20); g.stroke(); for (let k = 0; k < 4; k++) { g.fillStyle = r.pick(["#b8a07a", "#a08860", "#8a7a5a"]); g.beginPath(); g.ellipse(r.range(-W / 5, W / 5), r.range(-H / 4, H / 4), 22, 30, r() * 3, 0, 7); g.fill(); } if (theme.snow) { g.fillStyle = "rgba(238,242,246,0.7)"; g.fillRect(-W / 2 + 12, -H / 2 + 24, W - 24, H / 3); } break; }
    case "hay": { shadow(() => { g.beginPath(); g.arc(0, 0, W / 2, 0, 7); g.fill(); }); circ(0, 0, W / 2, theme.snow ? "#d8dde2" : "#b49a52", "#7a6430"); g.strokeStyle = theme.snow ? "rgba(120,130,140,0.4)" : "rgba(90,70,30,0.5)"; g.lineWidth = 3; for (let k = 0; k < 10; k++) { const a = k / 10 * 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * W / 2, Math.sin(a) * W / 2); g.stroke(); } break; }
    case "stall": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); planks(-W / 2, -H / 2 + 10, W, H * 0.35, 1, col.wood, "#2a1a0e"); const cl = r.pick(["#8a3a2a", "#3a5a7a", "#7a6a2a", "#4a6a3a"]); for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? cl : "#d8ccb0"; g.fillRect(-W / 2 + k * W / 6, -H / 2 + H * 0.4, W / 6, H * 0.6); } if (theme.snow) { g.fillStyle = "rgba(238,242,246,0.75)"; g.fillRect(-W / 2, -H / 2 + H * 0.4, W, H * 0.25); } break; }
    case "trough": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); rect(-W / 2, -H / 2, W, H, col.wood2, "#20140a"); g.fillStyle = theme.snow ? "#b8c8d2" : "#2f4a4e"; g.fillRect(-W / 2 + 10, -H / 2 + 10, W - 20, H - 20); break; }
    case "stone": case "boulder": { shadow(() => { g.beginPath(); g.ellipse(0, 0, W / 2, H / 2, 0, 0, 7); g.fill(); }); g.fillStyle = "#77736a"; poly(g, 0, 0, W / 2, r); g.fill(); g.fillStyle = "rgba(255,255,255,0.12)"; poly(g, -W / 8, -H / 8, W / 4, r); g.fill(); if (theme.snow) { g.fillStyle = "rgba(238,242,246,0.8)"; g.beginPath(); g.arc(-W / 10, -H / 10, W / 5, 0, 7); g.fill(); } break; }
    case "ladder": { g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(-W / 2 + 6, -H / 2 + 8, W, H); g.fillStyle = col.wood; for (const x of [-W / 2 + 6, W / 2 - 16]) g.fillRect(x, -H / 2, 10, H); for (let y = -H / 2 + 14; y < H / 2; y += 26) g.fillRect(-W / 2 + 6, y, W - 12, 7); break; }
    case "winch": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); rect(-W / 2, -H / 6, W, H / 3, col.wood2, "#20140a"); circ(0, 0, H * 0.42, "rgba(0,0,0,0)", "#3a3a3e"); g.strokeStyle = "#3a3a3e"; g.lineWidth = 5; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(-Math.cos(a) * H * 0.42, -Math.sin(a) * H * 0.42); g.lineTo(Math.cos(a) * H * 0.42, Math.sin(a) * H * 0.42); g.stroke(); } break; }
    case "shaft": { rect(-W / 2, -H / 2, W, H, col.wood2, "#20140a"); const gr = g.createRadialGradient(0, 0, 4, 0, 0, W * 0.45); gr.addColorStop(0, "#000"); gr.addColorStop(1, "#141210"); g.fillStyle = gr; g.fillRect(-W / 2 + 16, -H / 2 + 16, W - 32, H - 32); g.fillStyle = col.wood; for (const x of [-12, 12]) g.fillRect(x - 4, -H / 2 + 16, 8, H * 0.55); for (let y = -H / 2 + 26; y < H * 0.05; y += 22) g.fillRect(-14, y, 28, 5); break; }
    case "grate": { g.fillStyle = "#0c0b0a"; g.fillRect(-W / 2, -H / 2, W, H); g.strokeStyle = "#55555a"; g.lineWidth = 7; g.strokeRect(-W / 2 + 4, -H / 2 + 4, W - 8, H - 8); g.lineWidth = 5; for (let k = 1; k < 5; k++) { const x = -W / 2 + k * W / 5; g.beginPath(); g.moveTo(x, -H / 2 + 4); g.lineTo(x, H / 2 - 4); g.stroke(); } break; }
    case "props": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); for (let k = 0; k < 3; k++) { g.fillStyle = r.pick([col.wood, col.wood2, "#5e4226"]); g.fillRect(-W / 2 + r.range(0, 10), -H / 2 + k * H / 3, W - r.range(0, 20), H / 3 - 3); } break; }
    case "lamp": { circ(0, 0, W / 2, "#3a3a3e", "#151515"); break; }
    case "barricade": { shadow(() => g.fillRect(-W / 2, -H / 2, W, H)); for (let k = 0; k < 5; k++) { g.save(); g.translate(-W / 2 + 25 + k * (W - 50) / 4, r.range(-8, 8)); g.rotate(r.range(-0.6, 0.6)); g.fillStyle = r.pick(["#6a4a2a", "#5a3e22", "#4d3a28"]); g.fillRect(-12, -H / 2 - 6, 24, H + 12); g.restore(); } break; }
  }
  if (overArt) drawThingArt(g, d, theme, W, H);
  g.restore();
}

// ---------- answer ----------
function compass(dx, dy) {
  if (Math.hypot(dx, dy) < 4) return "centre";
  const a = (Math.atan2(-dy, dx) * 180 / Math.PI + 360) % 360;
  return ["east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east"][Math.round(a / 45) % 8];
}
const ageWords = theme => theme.age ? ` for ${theme.age.rung}${theme.age.stone < theme.age.wood ? ` (${theme.by[0].toUpperCase() + theme.by.slice(1)} stone: it looks ${theme.age.looks} old, its wood and cloth do not)` : ""}` : "";
// what the picture shows of the years; roots and moss only when the painter had the packs' art for them
const ageLooks = (made, theme) => ["thick dust and old webs", theme.age.s.rubble ? "fallen stone" : null, ...(made.grown ?? [])].filter(Boolean).join(", ");
function describe(made, theme, req) {
  if (made.outdoor) return describeOutdoor(made, theme, req);
  const { plan, spots, way, walls, doors, lights, W, H, secs } = made, openings = made.openings ?? [];
  const cx = W / 2, cy = H / 2;
  const room = s => {
    const o = plan.rooms.find(o => o.name === s.name);
    const where = o.annex ? `off the ${plan.rooms[o.parent].name}, ${COMPASS[o.side]}` : compass((s.at[0] - cx) / PX, (s.at[1] - cy) / PX);
    const bits = [where];
    const deg = plan.links.filter(l => l.a === o.i || l.b === o.i).length + (o.i === 0 ? 1 : 0) + plan.rooms.filter(a => a.annex && a.parent === o.i).length;
    if (!o.annex && deg === 1 && o.i !== 0) bits.push("dead end");
    if (o.pillars) bits.push("pillars");
    if (lights.some(l => l.room === o.name && !l.squat)) bits.push(theme.light?.word ?? "lit");
    else if (lights.some(l => l.room === o.name)) bits.push(theme.squat?.light?.word ?? "lit");
    for (const op of openings.filter(op => op.room === o.name)) bits.push(op.what);
    if (o.flooded) bits.push(`flooded ${o.flooded}`);
    if (o.secret) bits.push("secret door");
    else if (o.locked && doors.some(d => d.room === o.name)) bits.push("locked");
    if (o.things?.length) bits.push(o.things.join(", "));
    if (o.squatted) bits.push(`used by ${theme.squat.by}${o.squatThings?.length ? `: ${o.squatThings.join(", ")}` : ""}`);
    return `- ${s.name}${o.added && named ? " (added)" : ""}: ${o.use ?? (o.type === "room" ? "a room" : o.type)}; ${bits.join("; ")}`;
  };
  const added = plan.rooms.filter(o => o.added).length, named = [].concat(req.rooms ?? []).length > 0;
  const outs = (plan.exits ?? []).filter(x => x.from >= 0).map(x => `${x.name} (${COMPASS[x.side]}, from the ${plan.rooms[x.from].name})`);
  const lines = [
    `Made "${req.place}" (${theme.purposeName ? theme.purposeName + ", " : ""}${theme.by === "natural" ? `natural ${theme.kind}` : `${theme.kind} made by ${theme.by}`}, ${theme.state}${ageWords(theme)}${theme.squat ? `, now ${theme.squat.by}` : ""}${theme.landName !== "reikland" ? `, ${theme.landName}` : ""}). ${plan.rooms.length} room${plan.rooms.length === 1 ? "" : "s"}${added && named ? ` (${added} added)` : ""}, ${Math.round(W / PX)} x ${Math.round(H / PX)} squares${secs != null ? `, ${secs.toFixed(1)} s` : ""}.`,
    `Way in: ${spots[0]?.name ?? way.name} (south).${outs.length ? ` Other ways out: ${outs.join(", ")}.` : ""}`,
    `Rooms:`, ...spots.map(room), ...(plan.left?.length ? [`Left out for room on the map: ${plan.left.join(", ")}.`] : []),
    ...(made.features?.falls ?? []).map(f => `A fallen roof blocks ${f.what}.`),
    ...(made.rotten?.length ? [`${made.rotten[0].stone ? "Fallen stone doors" : "Rotten doors"}, each a gap anyone walks and sees through (no door on the map): ${[...new Set(made.rotten.map(d => d.room))].join(", ")}.`] : []),
    ...(plan.filled?.length ? [`Filled in with earth and fallen stone, not on the map: ${plan.filled.map(o => `${o.name} (off the ${o.off})`).join(", ")}. Rubble chokes the way to each.`] : []),
    `Looks: ${theme.looks ?? theme.kind}${theme.age ? `; ${ageLooks(made, theme)}` : ""}.`,
    ...(theme.tenants ? [tenantsLine(theme.tenants)] : []),
    ...(theme.squat ? [`Now: ${theme.squat.looks}. Nobody is placed: cast only those the story has put here.`] : []),
    `${walls.length} walls${doors.length ? `, ${doors.length} doors (closed${doors.some(d => d.ds === 2) ? ", some locked" : ""}${doors.some(d => d.door === 2) ? ", some secret" : ""})` : ""}${lights.length ? `, ${lights.length} lights` : ", no lights"}. Dark: players see only their own light${openings.length ? ` and the sky's${openings.length === 1 ? "" : ` at ${openings.length} openings`}` : ""}. Ask who carries a light, then \`light\`.`,
    ...(openings.length ? [`Open to the sky: ${openings.map(op => `${op.room ?? "the way in"} (${op.what})`).join("; ")}. A pale light there by day and under moon or stars; on a moonless night or a covered grate put it out with \`> Do: light <id>, off\`.`] : [])
  ];
  if (theme.notes?.length) lines.push(`Notes: ${theme.notes.join("; ")}`);
  return lines.join("\n");
}

const seedOf = (req, kind, by) => req.seed != null ? (Number(req.seed) >>> 0) : hash(`${lc(req.place)}|${kind}|${by}`);

// ---------- everything but the picture ----------
// ages: the Malus Narrator module's ages.js, for a place with an `age`
function make(themes, req, ages) {
  const K0 = (themes.kinds ?? {})[lc(req.kind) || "cave"];
  if (K0?.outdoor) return makeOutdoor(themes, req, K0, lc(req.kind), ages);
  const theme = themeOf(themes, req, ages);
  if (theme.error) return { error: theme.error };
  const seed = seedOf(req, theme.kind, theme.by);
  const L = layoutWithRetry(req, theme, seed);
  if (L.error) return { error: /\.$/.test(L.error) ? L.error : `${L.error}. Play it in words, or try other rooms.` };
  const r = rng(L.seed ^ 0xabcdef);
  const F = featuresOf(L, theme, req, rng(L.seed ^ 0xfea7));
  const { walls, doors: hung } = wallsOf(L, theme, r), ageDice = n => rng(L.seed ^ n);
  const { doors, rotten } = theme.age ? rotDoors(hung, L, theme, ageDice(0xd00e)) : { doors: hung, rotten: [] };
  walls.push(...F.walls);
  const spots = spotsOf(L, F.wet);
  const lights = lightsOf(L, theme, req, r, spots);
  const openings = openingsOf(L, theme, req, rng(L.seed ^ 0x5c1e));
  const { things: put, tracks } = furnishOf(L, theme, req, rng(L.seed ^ 0x5eed), spots, F);
  const things = theme.age ? ageThings(put, L.plan, theme, ageDice(0x0707)) : put;
  // a room's light hangs over its fire when it has one; every other burning fire gets a small light
  // of its own, and in a place nobody lights the fires are drawn cold
  const lit = req.lit ?? theme.lit ?? "none";
  for (const o of L.plan.rooms) {
    const fires = things.filter(t => t.room === o.name && PIECES[t.t]?.fire);
    const ls = lights.filter(l => l.room === o.name);
    ls.forEach((l, k) => { const f = fires[k]; if (f) { l.x = Math.round(f.x * PX); l.y = Math.round(f.y * PX); l.onFire = f.t; } });
    for (const f of fires.slice(ls.length)) {
      const src = f.squat ? theme.squat.light : theme.light;
      if (f.squat ? (req.lit === "none" || !src) : (lit === "none" || f.broken || !src)) { f.cold = true; continue; }
      const small = f.t === "brazier" || f.t === "candles";
      lights.push({ x: Math.round(f.x * PX), y: Math.round(f.y * PX), room: o.name, piece: null, onFire: f.t, squat: !!f.squat,
        config: { dim: small ? Math.min(src.dim, 6) : src.dim, bright: small ? Math.min(src.bright, 2) : src.bright, color: src.color, alpha: src.alpha ?? 0.45,
          animation: src.animation ? { type: src.animation, speed: 2, intensity: 3 } : undefined } });
    }
  }
  let dressing = dressingOf(L, theme, r);
  if (theme.squat) dressing.push(...dressingOf(L, { dressing: Object.fromEntries(Object.entries(theme.squat.dressing).map(([k, v]) => [k, v * 0.5])) }, r));
  const floods = theme.age ? floodsOf(L, theme, lights, ageDice(0xf100d)) : [], inFlood = d => floods.some(f => Math.abs(d.x - f.x) <= f.w / 2 && Math.abs(d.y - f.y) <= f.h / 2);
  const growth = theme.age ? rootsOf(L, theme, ageDice(0x6007)) : [];
  if (theme.age) {   // no dust on a wet floor, a drain's or a flooded room's
    const { w, s } = theme.age;
    dressing.push(...dressingOf(L, { dressing: { dust: theme.channel ? 0 : w.dust, web: w.web, rubble: s.rubble, moss: s.moss } }, ageDice(0xd057)));
    dressing = dressing.filter(d => d.kind !== "dust" || !inFlood(d));
  }
  if (F.wet) { const { nx } = L.fd; dressing = dressing.filter(d => !F.wet[Math.floor(d.y / PX * CELL) * nx + Math.floor(d.x / PX * CELL)]); }
  const cr = rng(L.seed ^ 0xc011);
  for (const c of [...F.falls, ...F.choked]) {   // the fallen roof: a heap of broken stone right across the passage
    const cs = Math.cos(c.th), sn = Math.sin(c.th);
    for (let k = 0; k < 16; k++) { const u = cr.range(-1.3, 1.3), v = cr.range(-1, 1) * (c.w / 2 + 0.5);
      dressing.push({ kind: "rubble", x: (c.x + u * cs - v * sn) * PX, y: (c.y + u * sn + v * cs) * PX, s: cr.range(1.2, 2), a: cr() * 7, seed: Math.floor(cr() * 1e9) }); }
  }
  const heaps = [...F.falls, ...F.choked].map(c => ({ x: c.x * PX, y: c.y * PX, w: c.w * PX, th: c.th, seed: Math.floor(cr() * 1e9) }));   // drawn under those stones: a way that is shut must look shut
  const W = L.fd.Wsq * PX, H = L.fd.Hsq * PX;
  // big maps get fewer pixels a square so the picture stays about 4800 x 3600 px; everything here is
  // in 100 px a square, and k scales it to the picture and the scene
  const pps = Math.min(PX, Math.floor(Math.sqrt(MAX_PICTURE / (L.fd.Wsq * L.fd.Hsq))));
  const k = pps / PX;
  const way = { name: theme.wayWord ?? "way in", at: [Math.round(L.wayIn[0] * PX), Math.round(L.wayIn[1] * PX)] };
  const loopsPx = L.loops.map(l => l.map(([x, y]) => [x / CELL * PX, y / CELL * PX]));
  const holes = L.fd.holes.filter(h => h.pillar).map(h => ({ ...h, x: (h.x + L.fd.ox) * PX, y: (h.y + L.fd.oy) * PX, r: h.r * PX }));
  const water = L.plan.rooms.filter(o => o.type === "pool").map(o => {
    const wr = rng(L.seed ^ hash(o.name));
    return { x: (o.cx + L.fd.ox + wr.range(-0.12, 0.12) * o.w) * PX, y: (o.cy + L.fd.oy - o.h * 0.08) * PX, rx: o.w * 0.3 * PX, ry: o.h * 0.26 * PX, seed: Math.floor(wr() * 1e9), room: o.name };
  });
  const rooms = L.plan.rooms.map(o => ({ name: o.name, type: o.type, form: o.form, cx: (o.cx + L.fd.ox) * PX, cy: (o.cy + L.fd.oy) * PX, w: o.w * PX, h: o.h * PX, pillars: !!o.pillars }));
  const stub = { x: (L.plan.way.x + L.fd.ox) * PX, y0: (L.plan.rooms[0].cy + L.plan.rooms[0].h / 2 + L.fd.oy) * PX, y1: H };
  // a spot in a pool room stands on the shore, not in the water
  for (const w of water) {
    const s = spots.find(s => s.name === w.room);
    if (s && ((s.at[0] - w.x) / w.rx) ** 2 + ((s.at[1] - w.y) / w.ry) ** 2 < 1.3) s.at = [Math.round(w.x), Math.round(w.y + w.ry + 70)];
  }
  const dressing2 = dressing.filter(d => !water.some(w => ((d.x - w.x) / w.rx) ** 2 + ((d.y - w.y) / w.ry) ** 2 < 1.2));
  // burial niches cut into the walls of crypt rooms: drawn in the rock, behind the wall line
  const niches = [];
  if (theme.niches) {
    const NI = theme.niches, nw = NI.w ?? 1.1, gap = NI.gap ?? 0.8, dep = NI.depth ?? 0.7, { ox, oy, nx } = L.fd;
    const isFloor = (x, y) => { const i = Math.floor(x * CELL), j = Math.floor(y * CELL); return i >= 0 && j >= 0 && i < nx && j < L.fd.ny && L.floor[j * nx + i]; };
    const mouths = L.fd.mouths.map(m => [m.x + ox, m.y + oy]).concat([[L.wayIn[0], L.wayIn[1]]]);
    for (const o of L.plan.rooms) {
      if (o.form !== "rect" || !(NI.types ?? ["tomb"]).includes(o.type)) continue;
      const x0 = o.cx + ox - o.w / 2, x1 = o.cx + ox + o.w / 2, y0 = o.cy + oy - o.h / 2, y1 = o.cy + oy + o.h / 2;
      const sides = [[x0, y0, x1, y0, 0, -1], [x0, y1, x1, y1, 0, 1], [x0, y0, x0, y1, -1, 0], [x1, y0, x1, y1, 1, 0]];
      for (const [ax, ay, bx, by, dx, dy] of sides) {
        const len = Math.hypot(bx - ax, by - ay), n = Math.floor((len - 1.2 + gap) / (nw + gap)); if (n < 1) continue;
        const start = (len - (n * nw + (n - 1) * gap)) / 2 + nw / 2;
        for (let k = 0; k < n; k++) {
          const t = (start + k * (nw + gap)) / len, x = lerp(ax, bx, t), y = lerp(ay, by, t);
          if (mouths.some(([mx, my]) => Math.hypot(mx - x, my - y) < 1.6)) continue;
          if (isFloor(x + dx * (dep + 0.4), y + dy * (dep + 0.4)) || !isFloor(x - dx * 0.4, y - dy * 0.4)) continue;
          niches.push({ x: x * PX, y: y * PX, dx, dy, w: nw * PX, d: dep * PX, seed: hash(`${o.name}${k}${dx}${dy}`) });
        }
      }
    }
  }
  animateFires(lights, things, theme);
  const P2 = p => [p[0] * PX, p[1] * PX];
  const runPx = u => ({ pts: u.pts.map(P2), ws: u.ws.map(w => w * PX), tag: u.tag });
  const features = { niches, channels: F.channels.map(runPx), sumps: (F.sumps ?? []).map(P2), bridges: F.bridges, rails: F.rails.map(runPx), props: F.props, falls: F.falls };
  return { theme, seed: L.seed, tries: L.tries, plan: L.plan, W, H, k, pps, things, tracks, features, heaps, loops: loopsPx, walls, doors, spots, way, lights, openings, dressing: dressing2, holes, rooms, stub, water, rotten, floods, growth,
    filled: (L.plan.filled ?? []).map(o => ({ name: o.name, x: (o.cx + L.fd.ox) * PX, y: (o.cy + L.fd.oy) * PX, w: o.w * PX, h: o.h * PX, seed: hash(o.name) ^ L.seed })),
    mask: { floor: L.floor, nx: L.fd.nx, ny: L.fd.ny, cell: PX / CELL } };
}

// ---------- outdoor places: villages, farms, camps, clearings, roads, riverbanks, ruins ----------
// The land decides the ground, the roofs, the trees and the snow (Kislev: snow by default, log walls,
// palisades). Buildings are roofed footprints with walls and a door; their insides stay words or
// `build`. Trees and water are drawn only. Nobody is placed: the party arrives at the way in.
const OUT_SIZE = {
  village: { small: [38, 30], medium: [50, 38], large: [62, 48] }, farm: { small: [32, 26], medium: [40, 32], large: [50, 40] },
  camp: { small: [28, 24], medium: [34, 28], large: [42, 34] }, clearing: { small: [26, 24], medium: [32, 28], large: [40, 34] },
  road: { small: [34, 22], medium: [44, 26], large: [56, 32] }, riverbank: { small: [32, 26], medium: [40, 30], large: [50, 36] },
  ruin: { small: [32, 26], medium: [38, 30], large: [46, 36] },
  plains: { small: [36, 28], medium: [46, 34], large: [58, 42] }, hills: { small: [36, 28], medium: [46, 34], large: [58, 42] },
  pass: { small: [40, 28], medium: [50, 34], large: [62, 40] }, mountainside: { small: [32, 38], medium: [38, 46], large: [46, 56] },
  wastes: { small: [36, 28], medium: [46, 34], large: [58, 42] }
};
const obbCorners = b => { const c = Math.cos(b.th), s = Math.sin(b.th), hw = b.w / 2, hh = b.h / 2;
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [b.cx + x * c - y * s, b.cy + x * s + y * c]); };
const inObb = (b, x, y, pad = 0) => { const c = Math.cos(b.th), s = Math.sin(b.th), dx = x - b.cx, dy = y - b.cy;
  return Math.abs(dx * c + dy * s) <= b.w / 2 + pad && Math.abs(-dx * s + dy * c) <= b.h / 2 + pad; };
function segDist(px, py, a, b) { const vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1, t = clamp(((px - a[0]) * vx + (py - a[1]) * vy) / L2, 0, 1); return Math.hypot(px - a[0] - t * vx, py - a[1] - t * vy); }
function lineDist(px, py, pts) { let d = 1e9; for (let k = 1; k < pts.length; k++) d = Math.min(d, segDist(px, py, pts[k - 1], pts[k])); return d; }
function polyAt(pts, d) { const u = { pts, ws: pts.map(() => 0) }; return along(u, d); }
function polyLen(pts) { let s = 0; for (let k = 1; k < pts.length; k++) s += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); return s; }

function outdoorTheme(themes, req, K, kind, ages) {
  const notes = [], lands = themes.lands ?? {};
  let land = lc(req.land) || lc(K.land) || lc(themes.defaultLand) || "reikland";
  if (!lands[land]) { const al = Object.keys(lands).find(n => (lands[n].aliases ?? []).includes(land)); if (al) land = al; }
  if (!lands[land]) { notes.push(`no land "${req.land}", used reikland`); land = "reikland"; }
  const LND = lands[land] ?? {};
  const season = lc(req.season) || LND.season || "summer";
  const snow = req.snow != null ? !!req.snow : (season === "winter" ? (LND.winterSnow ?? true) : false) || (LND.snow === true && season !== "summer");
  let by = lc(req.by) || K.by || "human";
  const BY = (themes.outdoorMakers ?? {})[by];
  if (!BY) { notes.push(`no outdoor look for "${req.by}", used human`); by = "human"; }
  let t = mergeDeep(themes.outdoorBase ?? {}, K);
  t = mergeDeep(t, LND.outdoor ?? {});
  // a ruin is old walls whoever made it: the maker's camp ways (huts, stakes, pit) don't apply
  const BYrow = { ...((themes.outdoorMakers ?? {})[by] ?? {}) };
  if (K.houses === false) for (const k2 of ["huts", "palisade", "stakeSkulls", "tilt", "scatterThings", "square", "sizes", "gapBetween", "roadWord", "wayWord", "hutWord", "purposes", "makerLooks"]) delete BYrow[k2];
  t = mergeDeep(t, BYrow);
  if (K.byLand?.[land]) t = mergeDeep(t, K.byLand[land]);
  if (snow) t = mergeDeep(t, LND.snowLook ?? themes.snowLook ?? {});
  const age = ageOf(themes, req, ages, by, notes, K.ruinWalls ? null : `age shows in a ruin and in an abandoned place below ground, not in a ${kind}`);
  const state = age?.wood ? "abandoned" : lc(req.state) || K.state || "in use";
  if (t.states?.[state]) t = mergeDeep(t, t.states[state]);
  t.looks = [BYrow.huts ? null : K.kindLooks, (K.camp || K.houses === false || BYrow.huts) ? (LND.outdoor?.groundLooks ?? LND.outdoor?.landLooks) : LND.outdoor?.landLooks, BYrow.makerLooks].filter(Boolean).join("; ");
  const P = themes.purposes ?? {};
  let purposeName = lc(req.purpose) || lc(BYrow.purposes?.[kind]) || lc(K.purpose) || null;
  if (purposeName === "none") purposeName = null;
  if (purposeName && !P[purposeName]) { notes.push(`no purpose "${req.purpose}"`); purposeName = lc(K.purpose) || null; }
  const programme = purposeName ? P[purposeName] : null;
  const allRoles = Object.values(P).filter(p => p && p.roles).flatMap(p => p.roles).filter(R => !R.entry);
  return { ...t, outdoor: true, kind, by, landName: land, season, snow, state, age: age?.wood ? age : null, notes, purposeName, programme, allRoles, furnish: themes.furnish ?? {}, squat: null, art: mergeDeep(themes.art ?? {}, t.art ?? {}), artFit: mergeDeep(themes.artFit ?? {}, t.artFit ?? {}) };
}

// ---- the lie of the land: height levels with cliffs and slopes (plains, hills, passes, mountainsides, the wastes) ----
// A height field (noise shaped by the kind: a valley for a pass, a tilt for a mountainside, pits and a chasm
// for the wastes) is cut into a few levels by share of the map. Where two levels meet is a cliff (a wall
// that stops feet, not eyes: going up or down is a Climb test) or a slope (walkable). Roads always climb
// by slopes, and every big piece of ground gets at least one slope from the way in, so nothing needs a climb
// unless the story wants it. Painted with the Forgotten Adventures cliff and ridge strips laid along each line.
function chaikin(pts, closed, n = 2) {
  let p = pts;
  for (let it = 0; it < n; it++) {
    const q = closed ? [] : [p[0]];
    const m = closed ? p.length : p.length - 1;
    for (let k = 0; k < m; k++) { const a = p[k], b = p[(k + 1) % p.length]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
    if (!closed) q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}
function resample(pts, step) {
  const L = polyLen(pts), n = Math.max(1, Math.round(L / step)), out = [];
  for (let k = 0; k <= n; k++) { const a = polyAt(pts, L * k / n); out.push([a.x, a.y]); }
  return out;
}
function terrainOf(theme, ctx) {
  const T = theme.terrain, { Wsq, Hsq, G, gx, gy, road, roadW, lanes, r, seed, wayAt } = ctx, N = gx * gy;
  const nzA = noise2(seed ^ 0x7e11), nzB = noise2(seed ^ 0x51a9), sc = T.scale ?? 0.06;
  const cx = i => (i + 0.5) / G, cy = j => (j + 0.5) / G;
  const dRoad = new Float32Array(N).fill(99);
  if (road.length) for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) dRoad[j * gx + i] = lineDist(cx(i), cy(j), road);
  // pits (craters) and a chasm: a level below everything else
  const pits = [], nP = T.pits ? r.int(T.pits[0], T.pits[1]) : 0;
  for (let q = 0, tries = 0; q < nP && tries < 60; tries++) { const p = { x: r.range(4, Wsq - 4), y: r.range(4, Hsq - 5), r: r.range(T.pitSize?.[0] ?? 2.2, T.pitSize?.[1] ?? 4.5) }; if (road.length && lineDist(p.x, p.y, road) < p.r + roadW) continue; if (pits.some(o => Math.hypot(o.x - p.x, o.y - p.y) < o.r + p.r + 3)) continue; pits.push(p); q++; }
  let chasm = null;
  if (T.chasm && r.chance(T.chasm)) {
    const pts = [], x0 = Wsq * r.range(0.3, 0.7), x1 = Wsq * r.range(0.3, 0.7), across = !!theme.roadAcross;
    for (let k = 0; k <= 20; k++) { const t = k / 20, w = (nzB(t * 3, 2.2) - 0.5) * 8; pts.push(across ? [lerp(x0, x1, t) + w, lerp(-1, Hsq + 1, t)] : [lerp(-1, Wsq + 1, t), lerp(Hsq * 0.35, Hsq * 0.55, t) + w]); }
    chasm = { pts, w: r.range(0.7, 1.1) };
  }
  const h = new Float32Array(N), low = new Uint8Array(N);
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) {
    const k = j * gx + i, x = cx(i), y = cy(j);
    let v = nzA.fbm(x * sc, y * sc, 3);
    if (T.shape === "pass") { const half = (T.valley ?? 7) / 2 + (nzB(x * 0.09, y * 0.09) - 0.5) * 3; v = clamp((dRoad[k] - half) / (T.rise ?? 6), 0, 1.3) + v * 0.4; }
    else if (T.shape === "slope") { v = (1 - y / Hsq) * (T.tilt ?? 1) + v * 0.45; }
    else if (T.valley) v -= 0.35 * Math.exp(-((dRoad[k] / T.valley) ** 2));
    h[k] = v;
    if (pits.some(p => Math.hypot(x - p.x, y - p.y) < p.r * (0.85 + nzB(x * 0.5, y * 0.5) * 0.3))) low[k] = 1;
    if (chasm && lineDist(x, y, chasm.pts) < chasm.w * (0.7 + nzB(x * 0.4, y * 0.4) * 0.6)) low[k] = 1;
  }
  // cut into levels by share of the map
  const split = T.split ?? [0.6, 0.4], sorted = Float32Array.from(h).sort(), cuts = [];
  let acc = 0; for (let q = 0; q < split.length - 1; q++) { acc += split[q]; cuts.push(sorted[Math.min(N - 1, Math.floor(acc * N))]); }
  const base = low.some(v => v) ? 1 : 0, L = new Uint8Array(N);
  for (let k = 0; k < N; k++) { let l = 0; while (l < cuts.length && h[k] > cuts[l]) l++; L[k] = low[k] ? 0 : l + base; }
  // tidy: a majority filter, then no scraps of ground smaller than a small room
  const nb4 = k => { const i = k % gx, j = (k - i) / gx, o = []; if (i > 0) o.push(k - 1); if (i < gx - 1) o.push(k + 1); if (j > 0) o.push(k - gx); if (j < gy - 1) o.push(k + gx); return o; };
  for (let pass = 0; pass < 2; pass++) {
    const L2 = Uint8Array.from(L);
    for (let j = 1; j < gy - 1; j++) for (let i = 1; i < gx - 1; i++) {
      const cnt = {}; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const v = L[(j + dj) * gx + i + di]; cnt[v] = (cnt[v] ?? 0) + 1; }
      let best = L[j * gx + i], bc = 0; for (const v in cnt) if (cnt[v] > bc) { bc = cnt[v]; best = +v; }
      if (bc >= 6) L2[j * gx + i] = best;
    }
    L.set(L2);
  }
  const regions = () => {
    const lab = new Int32Array(N).fill(-1), list = [];
    for (let s = 0; s < N; s++) {
      if (lab[s] >= 0) continue;
      const id = list.length, cells = [s]; lab[s] = id;
      for (let q = 0; q < cells.length; q++) for (const n2 of nb4(cells[q])) if (lab[n2] < 0 && L[n2] === L[s]) { lab[n2] = id; cells.push(n2); }
      list.push({ id, l: L[s], cells });
    }
    return { lab, list };
  };
  const minCells = (T.minRegion ?? 12) * G * G;
  for (let pass = 0; pass < 3; pass++) {
    const { lab, list } = regions(); let changed = false;
    for (const R of list) {
      if (R.cells.length >= minCells) continue;
      const cnt = {}; for (const c of R.cells) for (const n2 of nb4(c)) if (lab[n2] !== R.id) cnt[L[n2]] = (cnt[L[n2]] ?? 0) + 1;
      let best = null, bc = -1; for (const v in cnt) if (cnt[v] > bc) { bc = cnt[v]; best = +v; }
      if (best != null && !(R.l === 0 && base)) { for (const c of R.cells) L[c] = best; changed = true; }
    }
    if (!changed) break;
  }
  const maxL = Math.max(...L);
  // contour lines between levels: marching squares on the cell centres, the higher side on the left
  const contours = [];
  for (let lv = 1; lv <= maxL; lv++) {
    const B = k => L[k] >= lv ? 1 : 0, segs = [];
    for (let j = 0; j < gy - 1; j++) for (let i = 0; i < gx - 1; i++) {
      const a = B(j * gx + i), b = B(j * gx + i + 1), c = B((j + 1) * gx + i + 1), d = B((j + 1) * gx + i);
      const code = a * 8 + b * 4 + c * 2 + d; if (code === 0 || code === 15) continue;
      const T_ = [i + 0.5, j], R_ = [i + 1, j + 0.5], B_ = [i + 0.5, j + 1], L_ = [i, j + 0.5];
      const tbl = { 1: [[L_, B_]], 2: [[B_, R_]], 3: [[L_, R_]], 4: [[T_, R_]], 5: [[L_, T_], [B_, R_]], 6: [[T_, B_]], 7: [[L_, T_]], 8: [[L_, T_]], 9: [[T_, B_]], 10: [[T_, R_], [L_, B_]], 11: [[T_, R_]], 12: [[L_, R_]], 13: [[B_, R_]], 14: [[L_, B_]] };
      for (const [p, q] of tbl[code]) {
        const P1 = [(p[0] + 0.5) / G, (p[1] + 0.5) / G], Q1 = [(q[0] + 0.5) / G, (q[1] + 0.5) / G];
        const mx = (P1[0] + Q1[0]) / 2, my = (P1[1] + Q1[1]) / 2, dx = Q1[0] - P1[0], dy = Q1[1] - P1[1], l = Math.hypot(dx, dy) || 1;
        const sx = Math.floor((mx + dy / l * 0.3) * G - 0.0), sy = Math.floor((my - dx / l * 0.3) * G);
        const hiLeft = sx >= 0 && sy >= 0 && sx < gx && sy < gy ? L[sy * gx + sx] >= lv : false;
        segs.push(hiLeft ? [P1, Q1] : [Q1, P1]);
      }
    }
    // chain the pieces into lines
    const key = p => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`, byStart = new Map(), used = new Set();
    segs.forEach((s, n2) => { const kk = key(s[0]); if (!byStart.has(kk)) byStart.set(kk, []); byStart.get(kk).push(n2); });
    const byEnd = new Map(); segs.forEach((s, n2) => { const kk = key(s[1]); if (!byEnd.has(kk)) byEnd.set(kk, []); byEnd.get(kk).push(n2); });
    for (let n2 = 0; n2 < segs.length; n2++) {
      if (used.has(n2)) continue; used.add(n2);
      const line = [segs[n2][0], segs[n2][1]];
      for (;;) { const nx = (byStart.get(key(line[line.length - 1])) ?? []).find(m => !used.has(m)); if (nx == null) break; used.add(nx); line.push(segs[nx][1]); }
      for (;;) { const pv = (byEnd.get(key(line[0])) ?? []).find(m => !used.has(m)); if (pv == null) break; used.add(pv); line.unshift(segs[pv][0]); }
      const closed = line.length > 3 && key(line[0]) === key(line[line.length - 1]);
      if (polyLen(line) < 1.2) continue;
      const rs = resample(line, 0.9), sm = chaikin(closed ? rs.slice(0, -1) : rs, closed, 3);   // smooth the stair-steps of the grid away
      contours.push({ lv, closed, pts: closed ? [...sm, sm[0]] : sm });
    }
  }
  // cliff or slope at each point: by noise, always a slope where a road or lane crosses, always a cliff where two levels drop at once
  const ways = [{ pts: road, w: roadW }, ...lanes].filter(s => s.pts.length);
  const Lat = (x, y) => { const i = clamp(Math.floor(x * G), 0, gx - 1), j = clamp(Math.floor(y * G), 0, gy - 1); return L[j * gx + i]; };
  for (const c of contours) {
    c.cliff = c.pts.map((p, n2) => {
      if (ways.some(s => lineDist(p[0], p[1], s.pts) < s.w / 2 + 1.8)) return false;
      if (T.pitCliffs !== false && c.lv === base && base) return true;   // the rim of a pit or chasm is sheer
      const a = c.pts[Math.max(0, n2 - 1)], b = c.pts[Math.min(c.pts.length - 1, n2 + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const hi = Lat(p[0] + dy / l * 0.9, p[1] - dx / l * 0.9), lo = Lat(p[0] - dy / l * 0.9, p[1] + dx / l * 0.9);
      if (hi - lo >= 2) return true;
      return nzB(p[0] * 0.13 + c.lv * 3.7, p[1] * 0.13) < (T.cliffs ?? 0.3);
    });
  }
  // no runs too short to read: a short run takes its neighbours' kind
  const smoothRuns = c => { const f = c.cliff, n = f.length; let s = 0;
    while (s < n) { let e = s; while (e < n && f[e] === f[s]) e++; const len = polyLen(c.pts.slice(s, Math.min(n, e + 1))); if (len < (T.minRun ?? 2) && !(s === 0 && e === n)) for (let q = s; q < e; q++) f[q] = !f[q]; s = e; } };
  contours.forEach(smoothRuns);
  // can feet get everywhere big from the way in? open a slope through a cliff where they cannot
  const blockedAt = () => {
    const pts = []; for (const c of contours) for (let n2 = 0; n2 < c.pts.length; n2++) if (c.cliff[n2]) pts.push(c.pts[n2]);
    const bucket = new Map(); for (const p of pts) { const kk = `${Math.floor(p[0])},${Math.floor(p[1])}`; if (!bucket.has(kk)) bucket.set(kk, []); bucket.get(kk).push(p); }
    return (x, y) => { for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) for (const p of bucket.get(`${Math.floor(x) + di},${Math.floor(y) + dj}`) ?? []) if (Math.hypot(p[0] - x, p[1] - y) < 0.45) return true; return false; };
  };
  const startK = clamp(Math.floor(wayAt[1] * G), 0, gy - 1) * gx + clamp(Math.floor(wayAt[0] * G), 0, gx - 1);
  let unreached = [];
  for (let it = 0; it < 30; it++) {
    const blocked = blockedAt(), seen = new Uint8Array(N), q = [startK]; seen[startK] = 1;
    for (let qi = 0; qi < q.length; qi++) { const k = q[qi]; for (const n2 of nb4(k)) { if (seen[n2]) continue; if (L[n2] !== L[k]) { const x = (cx(k % gx) + cx(n2 % gx)) / 2, y = (cy(Math.floor(k / gx)) + cy(Math.floor(n2 / gx))) / 2; if (blocked(x, y)) continue; } seen[n2] = 1; q.push(n2); } }
    const { lab, list } = regions();
    const cut = list.filter(R => R.cells.length >= minCells && !seen[R.cells[0]] && !R.cells.some(c => seen[c]));
    unreached = cut;
    if (!cut.length) break;
    const touches = R => R.cells.some(c => nb4(c).some(n2 => seen[n2]));
    const R = cut.find(touches) ?? cut[0], cand = [];   // open toward reachable ground first, else toward any neighbour
    for (const c of R.cells) for (const n2 of nb4(c)) if (seen[n2]) cand.push([c, n2]);
    if (!cand.length) { // only reachable through another unreached piece: open toward any neighbour
      for (const c of R.cells) for (const n2 of nb4(c)) if (lab[n2] !== R.id) cand.push([c, n2]);
    }
    if (!cand.length) break;
    const [a, b] = cand[Math.floor(r() * cand.length)], mx = (cx(a % gx) + cx(b % gx)) / 2, my = (cy(Math.floor(a / gx)) + cy(Math.floor(b / gx))) / 2;
    for (const c of contours) c.pts.forEach((p, n2) => { if (Math.hypot(p[0] - mx, p[1] - my) < (T.rampWidth ?? 1.8)) c.cliff[n2] = false; });
  }
  // runs: the drawable and wall pieces of each line
  const runs = [];
  for (const c of contours) { let s = 0; const n = c.pts.length;
    while (s < n) { let e = s; while (e < n && c.cliff[e] === c.cliff[s]) e++; const pts = c.pts.slice(Math.max(0, s - (s ? 1 : 0)), Math.min(n, e + 1)); if (pts.length > 1) runs.push({ lv: c.lv, cliff: c.cliff[s], pts, rim: base && c.lv === base }); s = e; } }
  // the high ground and the pits, for named spots
  const { list } = regions(), named = [];
  const tops = list.filter(R => R.l === maxL && maxL > 0 && R.cells.length >= minCells).sort((a, b) => b.cells.length - a.cells.length).slice(0, 3);
  const holes = base ? list.filter(R => R.l === 0 && R.cells.length >= G * G * 4).sort((a, b) => b.cells.length - a.cells.length).slice(0, 3) : [];
  const centre = R => { let sx = 0, sy = 0, best = null, bd = 1e9; for (const c of R.cells) { sx += cx(c % gx); sy += cy(Math.floor(c / gx)); } sx /= R.cells.length; sy /= R.cells.length; for (const c of R.cells) { const d = Math.hypot(cx(c % gx) - sx, cy(Math.floor(c / gx)) - sy); if (d < bd) { bd = d; best = [cx(c % gx), cy(Math.floor(c / gx))]; } } return best; };
  for (const R of tops) named.push({ kind: "high", at: centre(R), size: R.cells.length / (G * G) });
  for (const R of holes) named.push({ kind: "low", at: centre(R), size: R.cells.length / (G * G), chasm: !!chasm && R.cells.some(c => lineDist(cx(c % gx), cy(Math.floor(c / gx)), chasm.pts) < 1.5) });
  return { L, gx, gy, G, maxL, base, runs, named, unreached: unreached.length, pits: pits.length, chasm: !!chasm };
}

// The years on a ruin: more of its walls are down, each fallen piece a spill of stone, moss on what is left and young
// trees in the shells; after millennia a third to half of the shells nobody named are only mounds.
// -> { ruins: what still stands, bits, saplings }, and each shell's `mound`
function ageRuin(ruins, shells, theme, r) {
  const S = theme.age.s, roll = new Map(ruins.map(s => [s, r()])), bits = [], saplings = [], bare = theme.snow;
  if (S.fill) { const can = shells.filter(o => !o.asked), n = shareOf(S.fill, shells.length, r); while (can.length && shells.filter(o => o.mound).length < n) can.splice(Math.floor(r() * can.length), 1)[0].mound = true; }
  const bit = (kind, x, y, big) => bits.push({ kind, x: x * PX, y: y * PX, s: r.range(0.7, 1.3) * big, a: r() * 7, seed: Math.floor(r() * 1e9) });
  const stand = new Set();
  for (const o of shells) {
    const mine = ruins.filter(s => s.of === o).sort((a, b) => roll.get(b) - roll.get(a));
    if (!o.mound) mine.forEach((s, k) => { if (k < 2 || roll.get(s) >= (S.down ?? 0)) stand.add(s); });   // a shell keeps two pieces at least
    for (const s of mine) {
      const x = (s.a[0] + s.b[0]) / 2, y = (s.a[1] + s.b[1]) / 2;
      if (!stand.has(s)) for (let k = 0; k < 2; k++) bit("rubble", x + r.range(-0.7, 0.7), y + r.range(-0.7, 0.7), o.mound ? 1 : 1.5);
      if (!bare && r.chance(S.moss ?? 0)) bit("moss", x + r.range(-0.6, 0.6), y + r.range(-0.6, 0.6), 1);
    }
    for (let k = S.saplings ? r.int(...S.saplings) : 0; k > 0 && (theme.trees?.density ?? 0.3) > 0; k--) {
      const u = r.range(-0.32, 0.32) * o.w, v = r.range(-0.32, 0.32) * o.h;
      saplings.push({ x: o.cx + u * Math.cos(o.th) - v * Math.sin(o.th), y: o.cy + u * Math.sin(o.th) + v * Math.cos(o.th), r: r.range(0.6, 1), kind: r.chance(theme.trees?.pine ?? 0) ? "pine" : "broad", seed: Math.floor(r() * 1e9) });
    }
  }
  return { ruins: ruins.filter(s => stand.has(s)), bits, saplings };
}
function makeOutdoor(themes, req, K, kind, ages) {
  const theme = outdoorTheme(themes, req, K, kind, ages);
  const seed = seedOf(req, kind, theme.by);
  const r = rng(seed), nz = noise2(seed ^ 0x6b);
  const sizeWord = lc(req.size) || "medium";
  const SZ = theme.sizes?.[kind] ?? OUT_SIZE[kind] ?? OUT_SIZE.clearing;   // a maker may need more room for its kind of place
  let [Wsq, Hsq] = SZ[sizeWord] ?? SZ.medium;
  // the buildings or areas the place needs: the DM's own first, then the purpose's needs
  const pg = programmeOf({ ...req, size: sizeWord, folk: req.folk ?? (sizeWord === "small" ? "few" : undefined) }, theme);   // a small place holds a few
  if (pg.error) return { error: pg.error };
  const items = pg.list.map(x => {
    const R = x.R ?? {}, g = x.g ?? {};
    const sz = Array.isArray(g.size) ? g.size : (theme.buildingSizes?.[R.role] ?? R.bsize ?? theme.buildingSizes?.[typeOf(`${g.use ?? ""} ${x.name}`)] ?? theme.buildingSizes?.house ?? [5, 4]);
    let furnish = R.furnish ?? R.role ?? null;
    if (!x.R && theme.allRoles) { const m = roleFor(`${g.use ?? ""} ${x.name}`, theme.allRoles.filter(R2 => theme.furnish[R2.furnish ?? R2.role])); if (m) furnish = m.furnish ?? m.role; }
    return { name: x.name, use: g.use ?? R.use ?? null, role: R.role ?? "building", form: g.form ?? (R.form === "ruin" ? "ruin" : theme.huts ? "hut" : theme.camp ? "tent" : (R.form && R.form !== "open" ? R.form : "building")), added: x.added, asked: !!x.asked,
      w: sz[0] * r.range(0.9, 1.15), h: sz[1] * r.range(0.9, 1.15), furnish, locked: g.locked ?? R.locked ?? false, open: R.form === "open" || g.form === "open", square: !!R.square };
  });
  const rooms = items.filter(o => !o.square);
  const sq = items.find(o => o.square);
  // ---- the road (or track) the party comes in by: from the south edge northwards, or across ----
  const M = 2;   // squares kept clear along the edges
  const roadW = theme.roadWidth ?? 3;
  const across = theme.roadAcross === true;
  const wob = theme.roadWobble ?? 0.25;
  const road = [];
  if (theme.road !== false && theme.roadShape === "zigzag") {   // a track switching back and forth up a slope
    const legs = sizeWord === "small" ? 3 : 4, pts = [[Wsq * r.range(0.4, 0.6), Hsq + 1]];
    let side = r.chance(0.5) ? 1 : -1;
    for (let q = 1; q <= legs; q++) { pts.push([Wsq * (0.5 + side * r.range(0.24, 0.32)), Hsq + 1 - (Hsq + 2) * (q - 0.5) / legs]); side = -side; }
    pts.push([Wsq * r.range(0.35, 0.65), -1]);
    road.push(...resample(chaikin(pts, false, 3), 1.8));
  } else if (theme.road !== false) {
    const n = 24, x0 = Wsq * r.range(0.4, 0.6), x1 = Wsq * r.range(0.35, 0.65), y0 = Hsq * r.range(0.4, 0.6), y1 = Hsq * r.range(0.35, 0.65);
    for (let k = 0; k <= n; k++) {
      const t = k / n, w = (nz(t * 3.1, 0.7) - 0.5) * 2 * wob;
      road.push(across ? [lerp(-1, Wsq + 1, t), lerp(y0, y1, t) + w * Hsq * 0.25] : [lerp(x0, x1, t) + w * Wsq * 0.25, lerp(Hsq + 1, -1, t)]);
    }
  }
  const lanes = [];   // a second road (village crossroads, farm track)
  if (theme.crossroad && road.length && sizeWord !== "small") {
    const mid = polyAt(road, polyLen(road) * r.range(0.4, 0.6)), side = r.chance(0.5) ? 1 : -1, n = 14;
    const lane = []; for (let k = 0; k <= n; k++) { const t = k / n; lane.push(across ? [mid.x + (nz(t * 2, 4) - 0.5) * 3, lerp(mid.y, side > 0 ? Hsq + 1 : -1, t)] : [lerp(mid.x, side > 0 ? Wsq + 1 : -1, t), mid.y + (nz(t * 2, 4) - 0.5) * 3]); }
    lanes.push({ pts: lane, w: theme.laneWidth ?? 2.2 });
  }
  // ---- water: a river across the map, or pools in a marsh ----
  const river = theme.river || kind === "riverbank" ? (() => {
    const n = 26, yA = Hsq * r.range(0.22, 0.38), yB = Hsq * r.range(0.22, 0.38), pts = [];
    for (let k = 0; k <= n; k++) { const t = k / n; pts.push([lerp(-2, Wsq + 2, t), lerp(yA, yB, t) + (nz(t * 2.3, 9) - 0.5) * 6]); }
    return { pts, w: theme.riverWidth ?? 5 };
  })() : null;
  // ---- occupancy at 2 cells a square ----
  const G = 2, gx = Wsq * G, gy = Hsq * G, occ = new Uint8Array(gx * gy);
  const cellsOf = (b, pad) => { const out2 = []; const R = Math.hypot(b.w, b.h) / 2 + pad;
    for (let j = Math.max(0, Math.floor((b.cy - R) * G)); j <= Math.min(gy - 1, Math.ceil((b.cy + R) * G)); j++)
      for (let i = Math.max(0, Math.floor((b.cx - R) * G)); i <= Math.min(gx - 1, Math.ceil((b.cx + R) * G)); i++)
        if (inObb(b, (i + 0.5) / G, (j + 0.5) / G, pad)) out2.push(j * gx + i); return out2; };
  const markLine = (pts, half, v = 1) => { for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { const k = j * gx + i; if (!occ[k] && lineDist((i + 0.5) / G, (j + 0.5) / G, pts) <= half) occ[k] = v; } };
  if (road.length) markLine(road, roadW / 2 + 0.6, 2);
  for (const l of lanes) markLine(l.pts, l.w / 2 + 0.5, 2);
  if (river) markLine(river.pts, river.w / 2 + 0.8, 3);
  // ---- the lie of the land: levels, cliffs and slopes ----
  const wayAt0 = road.length ? (() => { const p = polyAt(road, 2.2); return [p.x, p.y]; })() : [Wsq / 2, Hsq - 1.6];
  const terrain = theme.terrain ? terrainOf(theme, { Wsq, Hsq, G, gx, gy, road, roadW, lanes, r, seed, wayAt: wayAt0 }) : null;
  if (terrain) {
    for (const run of terrain.runs) markLine(run.pts, run.cliff ? 0.9 : 0.6, 8);
    if (terrain.base) for (let k = 0; k < gx * gy; k++) if (terrain.L[k] === 0 && !occ[k]) occ[k] = 9;   // nothing stands in a pit
  }
  // the square or yard: an open space on the road where people meet
  let square = null;
  if (sq || theme.square) {
    let at = road.length ? polyAt(road, polyLen(road) * r.range(0.42, 0.55)) : { x: Wsq / 2, y: Hsq / 2 };
    if ((theme.camp || theme.huts) && road.length) {   // a camp's fire (or a warband's pit) sits beside the track, not on it
      const sr = theme.square?.r ?? 3, off = (roadW / 2 + sr + 0.6) * (r.chance(0.5) ? 1 : -1);
      at = { x: clamp(at.x - at.dy * off, sr + 2, Wsq - sr - 2), y: clamp(at.y + at.dx * off, sr + 2, Hsq - sr - 2) };
    }
    square = { name: sq?.name ?? theme.square?.name ?? "square", use: sq?.use ?? theme.square?.use ?? "the open square", x: at.x, y: at.y, r: (theme.square?.r ?? 4.5) * (sizeWord === "large" ? 1.2 : 1) };
    for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) if (Math.hypot((i + 0.5) / G - square.x, (j + 0.5) / G - square.y) <= square.r + 0.5) occ[j * gx + i] = occ[j * gx + i] || 7;   // 7: the square, kept clear of buildings but open to its own things
  }
  // ---- buildings along the road, fronts to it; camps ring the fire; ruins stand where they fell ----
  const placed = [], left = [];
  const centre = square ? [square.x, square.y] : [Wsq / 2, Hsq / 2];
  const order = rooms.slice().sort((a, b) => b.w * b.h - a.w * a.h);
  for (const o of order) {
    let best = null;
    for (let tr = 0; tr < 700 && !best; tr++) {
      let cx, cy, th;
      const loose = tr >= 450;   // no room by the road: anywhere free, turned to face it
      if (river && o.role === "mill" && tr < 300) {   // a mill stands on the bank, its long side to the water, for the wheel
        const a = polyAt(river.pts, polyLen(river.pts) * r.range(0.12, 0.88)); if (!a) continue;
        const side = r.chance(0.5) ? 1 : -1, d = river.w / 2 + 0.7 + o.h / 2;
        cx = a.x - a.dy * d * side; cy = a.y + a.dx * d * side; th = Math.atan2(a.dy, a.dx);
        o._toRiver = [a.dy * side, -a.dx * side];
      } else if (theme.camp && !loose) {   // around the fire, door to it
        const a = r() * Math.PI * 2, d = (theme.campRing ?? 5) + r.range(0, 4 + tr / 60) + Math.max(o.w, o.h) / 2;   // wider each failed try
        cx = centre[0] + Math.cos(a) * d; cy = centre[1] + Math.sin(a) * d; th = a + Math.PI / 2;
      } else if (road.length && !theme.scatter && !loose) {
        const src = lanes.length && r.chance(0.35) ? lanes[0] : { pts: road, w: roadW };
        const a = polyAt(src.pts, polyLen(src.pts) * r.range(0.06, 0.94)); if (!a) continue;
        const side = r.chance(0.5) ? 1 : -1, back = r.chance(tr > 200 ? 0.6 : (theme.backRow ?? 0.25)) ? o.h + r.range(2.5, 4) : 0;
        const d = src.w / 2 + 1.2 + o.h / 2 + r.range(0, 1.5) + back;
        cx = a.x - a.dy * d * side; cy = a.y + a.dx * d * side;
        th = Math.atan2(a.dy, a.dx) + (side > 0 ? 0 : Math.PI) + r.range(-0.08, 0.08);
      } else {
        cx = r.range(M + o.w / 2, Wsq - M - o.w / 2); cy = r.range(M + o.h / 2, Hsq - M - o.h / 2 - 3); th = (theme.tilt ?? 0.25) * r.range(-1, 1);
      }
      const b = { cx, cy, w: o.w, h: o.h, th };
      if (obbCorners(b).some(([x, y]) => x < M || y < M || x > Wsq - M || y > Hsq - M - 1)) continue;
      const cells = cellsOf(b, theme.gapBetween ?? 1.2);
      if (cells.some(k => occ[k] && !(o._toRiver && tr < 300 && occ[k] === 3))) continue;
      best = { b, cells, wet: !!(o._toRiver && tr < 300) };
    }
    if (!best) { left.push(o.name); continue; }
    for (const k of cellsOf(best.b, 0.6)) occ[k] = 4;
    Object.assign(o, best.b);
    if (best.wet) { const n = o._toRiver; o.wheel = { c: [o.cx + n[0] * (o.h / 2 + 1.0), o.cy + n[1] * (o.h / 2 + 1.0)], th: Math.atan2(-n[0], n[1]) }; }   // local -y points back to the mill
    delete o._toRiver;
    placed.push(o);
  }
  // ---- doors: the side nearest the road, square or fire ----
  const target = o => {
    if (theme.camp || (!road.length && square)) return centre;
    let best = null, bd = 1e9;
    for (const src of [road, ...lanes.map(l => l.pts)]) for (let d = 0; d < polyLen(src); d += 0.5) { const a = polyAt(src, d); const dd = Math.hypot(a.x - o.cx, a.y - o.cy); if (dd < bd) { bd = dd; best = [a.x, a.y]; } }
    return best ?? centre;
  };
  const walls = [], doors = [], paths = [], spots = [];
  const SENSE2 = SENSE, ws = (c, extra = {}) => ({ c: c.map(v => Math.round(v * PX)), move: MOVE, sight: SENSE2, light: SENSE2, sound: SENSE2, ...extra });
  for (const o of placed) {
    const tgt = target(o);
    if (o.form === "hut" || (o.form === "tent" && !o.open)) {   // round walls for huts and tents, the flap facing the fire or road
      const N = o.form === "tent" ? 12 : 10, ring = [];
      for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, x = Math.cos(a) * o.w / 2, y = Math.sin(a) * o.h / 2; ring.push([o.cx + x * Math.cos(o.th) - y * Math.sin(o.th), o.cy + x * Math.sin(o.th) + y * Math.cos(o.th)]); }
      let fk = 0, fd = 1e9;
      for (let k = 0; k < N; k++) { const a = ring[k], b = ring[(k + 1) % N], d = Math.hypot((a[0] + b[0]) / 2 - tgt[0], (a[1] + b[1]) / 2 - tgt[1]); if (d < fd) { fd = d; fk = k; } }
      for (let k = 0; k < N; k++) { const a = ring[k], b = ring[(k + 1) % N]; if (k === fk) doors.push(ws([a[0], a[1], b[0], b[1]], { door: 1, ds: o.locked ? 2 : 0, room: o.name })); else walls.push(ws([a[0], a[1], b[0], b[1]])); }
      const a = ring[fk], b = ring[(fk + 1) % N], dm = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L0 = Math.hypot(dm[0] - o.cx, dm[1] - o.cy) || 1, nrm = [(dm[0] - o.cx) / L0, (dm[1] - o.cy) / L0];
      o.door = { a, b, m: dm, n: nrm, flap: true }; o.ring = ring;
      // which way the flap faces, for the words: the nearest of the four sides of its box
      const lx = (dm[0] - o.cx) * Math.cos(o.th) + (dm[1] - o.cy) * Math.sin(o.th), ly = -(dm[0] - o.cx) * Math.sin(o.th) + (dm[1] - o.cy) * Math.cos(o.th);
      o.front = Math.abs(lx) / o.w > Math.abs(ly) / o.h ? (lx > 0 ? 1 : 3) : (ly > 0 ? 2 : 0);
      const step = [dm[0] + nrm[0] * 1.3, dm[1] + nrm[1] * 1.3];
      spots.push({ name: o.name, at: [Math.round(step[0] * PX), Math.round(step[1] * PX)] });
      if (!theme.camp && theme.footpaths !== false) paths.push({ pts: [dm, [dm[0] + nrm[0] * 1.2, dm[1] + nrm[1] * 1.2], tgt], w: 1.1 });
      continue;
    }
    const cs = obbCorners(o);
    const sides = [0, 1, 2, 3].map(k => { const a = cs[k], b = cs[(k + 1) % 4]; return { k, a, b, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, len: Math.hypot(b[0] - a[0], b[1] - a[1]) }; });
    const front = sides.slice().sort((p, q) => Math.hypot(p.mx - tgt[0], p.my - tgt[1]) - Math.hypot(q.mx - tgt[0], q.my - tgt[1]))[0];
    o.front = front.k;
    const ux = (front.b[0] - front.a[0]) / front.len, uy = (front.b[1] - front.a[1]) / front.len;
    const dw = o.form === "tent" ? 1.2 : (o.role === "barn" || o.wide ? 2.4 : 1.1);
    const at = front.len / 2 + (o.form === "tent" ? 0 : r.range(-0.25, 0.25) * Math.max(0, front.len - dw - 1));
    const d0 = [front.a[0] + ux * (at - dw / 2), front.a[1] + uy * (at - dw / 2)], d1 = [front.a[0] + ux * (at + dw / 2), front.a[1] + uy * (at + dw / 2)];
    const out = [-uy, ux];   // outward normal: corners run clockwise in screen space, so this points out
    const dm = [(d0[0] + d1[0]) / 2, (d0[1] + d1[1]) / 2];
    const sgn = Math.sign((dm[0] - o.cx) * out[0] + (dm[1] - o.cy) * out[1]) || 1;
    const nrm = [out[0] * sgn, out[1] * sgn];
    o.door = { a: d0, b: d1, m: dm, n: nrm };
    if (!o.open && o.form !== "ruin") {
      for (const s of sides) {
        if (s.k !== front.k) { walls.push(ws([s.a[0], s.a[1], s.b[0], s.b[1]])); continue; }
        walls.push(ws([s.a[0], s.a[1], d0[0], d0[1]]), ws([d1[0], d1[1], s.b[0], s.b[1]]));
        doors.push(ws([d0[0], d0[1], d1[0], d1[1]], { door: 1, ds: o.locked ? 2 : 0, room: o.name }));
      }
    }
    const step = [dm[0] + nrm[0] * 1.3, dm[1] + nrm[1] * 1.3];
    spots.push({ name: o.name, at: [Math.round(step[0] * PX), Math.round(step[1] * PX)] });
    if (!theme.camp && o.form !== "ruin" && theme.footpaths !== false) paths.push({ pts: [dm, [dm[0] + nrm[0] * 1.2, dm[1] + nrm[1] * 1.2], tgt], w: o.role === "barn" ? 2 : 1.3 });
  }
  if (square) spots.push({ name: square.name, at: [Math.round(square.x * PX), Math.round(square.y * PX)] });
  // ---- a palisade round a village (Kislev), or fences round a farm yard ----
  // cliffs stop feet, not eyes (going up or down one is a Climb test); slopes are walked
  if (terrain) for (const run of terrain.runs) if (run.cliff) { const pts = resample(run.pts, 0.8); for (let q = 1; q < pts.length; q++) walls.push(ws([pts[q - 1][0], pts[q - 1][1], pts[q][0], pts[q][1]], { sight: 0, light: 0, sound: 0 })); }
  const fences = [];
  if (theme.palisade && placed.length) {
    const xs = placed.flatMap(o => obbCorners(o).map(p => p[0])), ys = placed.flatMap(o => obbCorners(o).map(p => p[1]));
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    // an ellipse through no building: scale it until every corner is inside, then a margin
    const hx = Math.max(1, (Math.max(...xs) - Math.min(...xs)) / 2), hy = Math.max(1, (Math.max(...ys) - Math.min(...ys)) / 2);
    const sMax = Math.max(1, ...placed.flatMap(o => obbCorners(o).map(p => Math.hypot((p[0] - cx) / hx, (p[1] - cy) / hy))));
    const rx = Math.min(Wsq / 2 - 1.2, hx * sMax + 2.2), ry = Math.min(Hsq / 2 - 1.2, hy * sMax + 2.2);
    const n = 64, ring = [];
    for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, q = 1 + (nz(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5) - 0.5) * 0.08; ring.push([clamp(cx + Math.cos(a) * rx * q, 1, Wsq - 1), clamp(cy + Math.sin(a) * ry * q, 1, Hsq - 1)]); }
    // where the ring would still cut a building (squeezed by the map edge), push that point out past it
    for (const pt of ring) for (const o of placed) for (let t = 0; t < 12 && inObb(o, pt[0], pt[1], 0.8); t++) { const dx = pt[0] - cx, dy = pt[1] - cy, d = Math.hypot(dx, dy) || 1; pt[0] = clamp(pt[0] + dx / d * 0.5, 0.6, Wsq - 0.6); pt[1] = clamp(pt[1] + dy / d * 0.5, 0.6, Hsq - 0.6); }
    // gates where the road and lanes cross
    const gaps = [];
    for (const src of [{ pts: road, w: roadW }, ...lanes]) if (src.pts.length) for (let k = 1; k < ring.length; k++) { const m = [(ring[k][0] + ring[k - 1][0]) / 2, (ring[k][1] + ring[k - 1][1]) / 2]; if (lineDist(m[0], m[1], src.pts) < src.w / 2 + 1) gaps.push(k); }
    const segs = [];
    for (let k = 1; k < ring.length; k++) if (!gaps.includes(k)) segs.push([ring[k - 1], ring[k]]);
    for (const [a, b] of segs) { walls.push(ws([a[0], a[1], b[0], b[1]])); markLine([a, b], 0.9, 6); }
    fences.push({ kind: "palisade", segs });
  }
  if (theme.yardFence && placed.length) {
    const xs = placed.flatMap(o => obbCorners(o).map(p => p[0])), ys = placed.flatMap(o => obbCorners(o).map(p => p[1]));
    const x0 = Math.max(1.5, Math.min(...xs) - 2), x1 = Math.min(Wsq - 1.5, Math.max(...xs) + 2), y0 = Math.max(1.5, Math.min(...ys) - 2), y1 = Math.min(Hsq - 1.5, Math.max(...ys) + 2);
    const ring = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], segs = [];
    for (let k = 1; k < ring.length; k++) {
      const a = ring[k - 1], b = ring[k], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L2 / 2));
      for (let s = 0; s < n; s++) { const p = [lerp(a[0], b[0], s / n), lerp(a[1], b[1], s / n)], q = [lerp(a[0], b[0], (s + 1) / n), lerp(a[1], b[1], (s + 1) / n)], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        if ([{ pts: road, w: roadW }, ...lanes, ...paths].some(src => src.pts.length && lineDist(m[0], m[1], src.pts) < src.w / 2 + 0.8)) continue;
        segs.push([p, q]); }
    }
    for (const [a, b] of segs) walls.push(ws([a[0], a[1], b[0], b[1]], { sight: 0, light: 0, sound: 0 }));   // a fence stops feet, not eyes
    fences.push({ kind: "fence", segs });
  }
  // ---- fields (farm), ruined walls (ruin) ----
  const fields = [];
  if (theme.fields) for (let n = 0, tries = 0; n < (theme.fields.count ?? 3) && tries < 300; tries++) {
    const b = { cx: r.range(4, Wsq - 4), cy: r.range(4, Hsq - 5), w: r.range(8, 13), h: r.range(5, 8), th: r.range(-0.3, 0.3) };
    if (obbCorners(b).some(([x, y]) => x < 1 || y < 1 || x > Wsq - 1 || y > Hsq - 1)) continue;
    const cells = cellsOf(b, 0.8); if (cells.some(k => occ[k])) continue;
    for (const k of cells) occ[k] = 5; fields.push({ ...b, crop: r.pick(theme.fields.crops ?? ["plough", "crop", "stubble"]) }); n++;
  }
  let ruins = [], aged = null;
  if (theme.ruinWalls) {
    // the shells of old buildings: broken wall runs with gaps, rubble along them
    for (const o of placed.filter(o => o.form === "ruin")) {
      if (/tower/.test(o.role ?? "")) {   // a tower's stump is round: a broken ring of wall
        const N = 14, ring = []; o.round = true;
        for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, x = Math.cos(a) * o.w / 2, y = Math.sin(a) * o.w / 2; ring.push([o.cx + x, o.cy + y]); }
        const gate = r.int(0, N - 1);
        for (let k = 0; k < N; k++) { if (k === gate || (k !== (gate + 1) % N && r.chance((theme.ruinWalls.gaps ?? 0.35) * 0.6))) continue; const p = ring[k], q = ring[(k + 1) % N]; ruins.push({ a: p, b: q, h: 1, round: true, of: o }); }
        continue;
      }
      const cs = obbCorners(o);
      for (let k = 0; k < 4; k++) {
        const a = cs[k], b = cs[(k + 1) % 4], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L2 / 1.5));
        for (let s = 0; s < n; s++) {
          if (r.chance(theme.ruinWalls.gaps ?? 0.35)) continue;
          const p = [lerp(a[0], b[0], s / n), lerp(a[1], b[1], s / n)], q = [lerp(a[0], b[0], (s + 1) / n), lerp(a[1], b[1], (s + 1) / n)];
          ruins.push({ a: p, b: q, h: r.range(0.4, 1), of: o });
        }
      }
    }
    if (theme.age) { aged = ageRuin(ruins, placed.filter(o => o.form === "ruin"), theme, rng(seed ^ 0xa9e5)); ruins = aged.ruins; }
    for (const s of ruins) walls.push(ws([...s.a, ...s.b]));
  }
  // ---- trees: woods round the edges, clumps between, none on roads, water or buildings ----
  const trees = [];
  for (const pth of paths) markLine(pth.pts, pth.w / 2 + 0.4, 2);   // no tree on a footpath
  const td = theme.trees ?? { density: 0.3, edge: 0.6 };
  const nzt = noise2(seed ^ 0x7ee);
  for (let tr = 0; tr < (td.tries ?? 2600); tr++) {
    const x = r.range(0.5, Wsq - 0.5), y = r.range(0.5, Hsq - 0.5);
    const edge = Math.min(x, y, Wsq - x, Hsq - y), toward = clamp(1 - edge / (td.edgeWidth ?? 6), 0, 1);
    const p = (td.density ?? 0.3) * (nzt(x * 0.18, y * 0.18) * 1.2) + (td.edge ?? 0.6) * toward;
    if (r() > p * 0.09) continue;
    const rad = r.range(td.min ?? 1.0, td.max ?? 2.0);
    const i = Math.floor(x * G), j = Math.floor(y * G);
    let clear = true;
    for (let dj = -Math.ceil(rad * G * 0.6); dj <= Math.ceil(rad * G * 0.6) && clear; dj++) for (let di = -Math.ceil(rad * G * 0.6); di <= Math.ceil(rad * G * 0.6); di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= gx || jj >= gy) continue; if (occ[jj * gx + ii]) { clear = false; break; } }
    if (!clear || trees.some(t => Math.hypot(t.x - x, t.y - y) < (t.r + rad) * 0.55)) continue;
    if (terrain && terrain.L[Math.min(gy - 1, j) * gx + Math.min(gx - 1, i)] > (theme.terrain.treeMax ?? 99)) continue;   // above the tree line
    trees.push({ x, y, r: rad, kind: r.chance(td.pine ?? 0) ? "pine" : "broad", seed: Math.floor(r() * 1e9) });
    for (let dj = -Math.ceil(rad * G); dj <= Math.ceil(rad * G); dj++) for (let di = -Math.ceil(rad * G); di <= Math.ceil(rad * G); di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= gx || jj >= gy || Math.hypot(di, dj) / G > rad * 0.85) continue; if (!occ[jj * gx + ii]) occ[jj * gx + ii] = 10; }
  }
  if (aged) trees.push(...aged.saplings);
  // ---- things outside each building, by its use; the camp fire; the square's well ----
  const things = [];
  const putNear = (t, x, y, th, tries = 40, spread = 2.5, inSquare = false) => {
    const P = PIECES[t]; if (!P) return null;
    for (let k = 0; k < tries; k++) {
      const px = x + r.range(-spread, spread), py = y + r.range(-spread, spread), b = { cx: px, cy: py, w: P.w, h: P.h, th: th ?? r() * Math.PI };
      const cells = cellsOf(b, 0.25); if (!cells.length || cells.some(c => occ[c] && !(inSquare && occ[c] === 7))) continue;
      if (obbCorners(b).some(([cx2, cy2]) => cx2 < 0.5 || cy2 < 0.5 || cx2 > Wsq - 0.5 || cy2 > Hsq - 0.5)) continue;
      for (const c of cellsOf(b, 0.4)) occ[c] = 6;
      const d = { t, x: px, y: py, th: b.th, w: P.w, h: P.h, seed: Math.floor(r() * 1e9) }; things.push(d); return d;
    }
    return null;
  };
  // paths keep clear of things
  for (const p of paths) markLine(p.pts, p.w / 2 + 0.2, 2);
  for (const o of placed) {
    const list = theme.yard?.[o.furnish] ?? theme.yard?.[o.role] ?? theme.yard?.building ?? [];
    const got = [];
    const side = o.door ? [o.door.m[0] + o.door.n[0] * 2.2, o.door.m[1] + o.door.n[1] * 2.2] : [o.cx, o.cy];
    for (const it of list) { if (it.chance != null && !r.chance(it.chance)) continue; const n = Array.isArray(it.n) ? r.int(it.n[0], it.n[1]) : (it.n ?? 1); for (let c = 0; c < n; c++) { const d = putNear(it.t, side[0], side[1], null, 50, 2.5 + Math.max(o.w, o.h) / 3); if (d) { d.room = o.name; got.push(it.t); } } }
    o.things = [...new Set(got)].slice(0, 4).map(t => PIECES[t].label);
  }
  if (square) {
    const got = [];
    let first = true;   // the first thing (a well, a fire pit) goes in the middle
    for (const it of theme.square?.things ?? []) { if (it.chance != null && !r.chance(it.chance)) continue; const n = Array.isArray(it.n) ? r.int(it.n[0], it.n[1]) : (it.n ?? 1); for (let c = 0; c < n; c++) { const d = (first ? putNear(it.t, square.x, square.y, null, 12, 0.4, true) : null) ?? putNear(it.t, square.x, square.y, null, 60, square.r * 0.7, true); first = false; if (d) { d.room = square.name; got.push(it.t); } } }
    square.things = [...new Set(got)].map(t => PIECES[t].label);
  }
  // boulders: cover, on any level, clear of the roads and the edges; each blocks feet and eyes
  const boulders = [];
  if (terrain && theme.terrain.boulders) { const n = r.int(theme.terrain.boulders[0], theme.terrain.boulders[1]); for (let c = 0; c < n; c++) { let d = null; for (let t2 = 0; t2 < 8 && !d; t2++) d = putNear("boulder", r.range(3, Wsq - 3), r.range(3, Hsq - 4), null, 20, 1.5); if (!d) continue; boulders.push(d);
    const rad = Math.min(d.w, d.h) * 0.38, ring = []; for (let q = 0; q < 6; q++) { const a = q / 6 * Math.PI * 2 + d.th; ring.push([d.x + Math.cos(a) * rad, d.y + Math.sin(a) * rad]); }
    for (let q = 0; q < 6; q++) { const a = ring[q], b = ring[(q + 1) % 6]; walls.push(ws([a[0], a[1], b[0], b[1]])); } } }
  // long grass: patches that hide someone lying in them
  const grass = [];
  if (theme.terrain?.longGrass) { const n = r.int(theme.terrain.longGrass[0], theme.terrain.longGrass[1]);
    for (let c = 0, tries = 0; c < n && tries < 80; tries++) { const x = r.range(3, Wsq - 3), y = r.range(3, Hsq - 3), rad = r.range(2, 4.5); if (road.length && lineDist(x, y, road) < roadW / 2 + rad * 0.6) continue; if (grass.some(o => Math.hypot(o.x - x, o.y - y) < o.r + rad)) continue; grass.push({ x, y, r: rad, seed: Math.floor(r() * 1e9) }); c++; } }
  for (const it of theme.scatterThings ?? []) { if (it.chance != null && !r.chance(it.chance)) continue; const n = Array.isArray(it.n) ? r.int(it.n[0], it.n[1]) : (it.n ?? 1); for (let c = 0; c < n; c++) putNear(it.t, r.range(3, Wsq - 3), r.range(3, Hsq - 4), null, 30, 1); }
  if (theme.age) {   // the wood that lay about a ruin has rotted
    things.splice(0, things.length, ...rotAway(things, theme, rng(seed ^ 0x0707)));
    for (const o of placed) o.things = o.things.filter(w => things.some(t => t.room === o.name && PIECES[t.t].label === w));
  }
  // ---- lights: fires burn when the place is in use ----
  const lights = [];
  const fl = theme.fireLight ?? { dim: 12, bright: 4, color: "#ff9a40", alpha: 0.5, animation: "torch" };
  for (const d of things) {
    if (!PIECES[d.t]?.fire) continue;
    if (theme.state === "abandoned" || req.lit === "none") { d.cold = true; continue; }
    lights.push({ x: Math.round(d.x * PX), y: Math.round(d.y * PX), room: d.room ?? null, piece: null, onFire: d.t,
      config: { dim: fl.dim, bright: fl.bright, color: fl.color, alpha: fl.alpha ?? 0.5, animation: fl.animation ? { type: fl.animation } : undefined } });
  }
  // ---- the way in: where the road leaves the south (or west) edge ----
  let wayAt;
  if (road.length) { const a = road[0], b = road[1]; const t = across ? 0.5 / Math.max(0.01, b[0] - a[0]) : 0.5; void t; const p = polyAt(road, across ? 2.2 : 2.2); wayAt = [p.x, p.y]; }
  else wayAt = [Wsq / 2, Hsq - 1.6];
  const way = { name: theme.wayWord ?? theme.roadWord ?? (road.length ? "the road" : "the edge of the trees"), at: [Math.round(wayAt[0] * PX), Math.round(wayAt[1] * PX)] };
  const outs = [];
  if (road.length) outs.push(`${theme.roadWord ?? "the road"} (${across ? "east" : "north"})`);
  for (const l of lanes) { const e = l.pts[l.pts.length - 1]; outs.push(`${theme.laneWord ?? "a lane"} (${e[0] > Wsq ? "east" : e[0] < 0 ? "west" : e[1] > Hsq ? "south" : "north"})`); }
  let ground = null;
  if (terrain) {
    const T = theme.terrain, nm = [], cxm = Wsq / 2, cym = Hsq / 2, count = { high: terrain.named.filter(n => n.kind === "high").length, low: terrain.named.filter(n => n.kind === "low").length };
    for (const n of terrain.named) {
      const word = n.kind === "high" ? (T.highWord ?? "the high ground") : n.chasm ? "the chasm" : (T.lowWord ?? "the pit");
      const name = count[n.kind] > 1 || n.chasm ? `${word} (${compass(n.at[0] - cxm, n.at[1] - cym)})` : word;
      spots.push({ name, at: [Math.round(n.at[0] * PX), Math.round(n.at[1] * PX)] }); nm.push({ kind: n.kind, name, size: Math.round(n.size) });
    }
    const len = f => Math.round(terrain.runs.filter(f).reduce((a, run) => a + polyLen(run.pts), 0));
    ground = { levels: terrain.maxL + 1, cliff: len(run => run.cliff), slope: len(run => !run.cliff), named: nm, unreached: terrain.unreached, boulders: boulders.length, grass: grass.length, pits: terrain.pits, chasm: terrain.chasm };
  }
  const W = Wsq * PX, H = Hsq * PX;
  const pps = Math.min(PX, Math.floor(Math.sqrt(MAX_PICTURE / (Wsq * Hsq)))), k = pps / PX;
  const P2 = p => [p[0] * PX, p[1] * PX];
  const plan = { rooms: placed.map(o => ({ ...o, i: 0, cx: o.cx, cy: o.cy })), left, links: [], exits: [], pg };
  animateFires(lights, things, theme);
  return {
    outdoor: true, theme, seed, tries: 1, plan, W, H, k, pps, walls, doors, lights, spots, way, outs, things, square,
    buildings: placed.map(o => ({ name: o.name, role: o.role, form: o.form, open: !!o.open, round: !!o.round, mound: !!o.mound, wheel: o.wheel ? { c: P2(o.wheel.c), th: o.wheel.th } : null, cx: o.cx * PX, cy: o.cy * PX, w: o.w * PX, h: o.h * PX, th: o.th, front: o.front, seed: hash(o.name) ^ seed, door: o.door ? { m: P2(o.door.m), n: o.door.n, ...(o.door.flap ? { a: P2(o.door.a), b: P2(o.door.b), flap: true } : {}) } : null, ...(o.ring ? { ring: o.ring.map(P2) } : {}) })),
    road: road.map(P2), roadW: roadW * PX, lanes: lanes.map(l => ({ pts: l.pts.map(P2), w: l.w * PX })), paths: paths.map(p => ({ pts: p.pts.map(P2), w: p.w * PX })),
    river: river ? { pts: river.pts.map(P2), w: river.w * PX } : null, trees: trees.map(t => ({ ...t, x: t.x * PX, y: t.y * PX, r: t.r * PX })),
    fences: fences.map(f => ({ kind: f.kind, segs: f.segs.map(([a, b]) => [P2(a), P2(b)]) })), fields: fields.map(f => ({ ...f, cx: f.cx * PX, cy: f.cy * PX, w: f.w * PX, h: f.h * PX })),
    ruins: ruins.map(s => ({ a: P2(s.a), b: P2(s.b), h: s.h, round: !!s.round })), squareDraw: square ? { x: square.x * PX, y: square.y * PX, r: square.r * PX } : null,
    terrain: terrain ? { L: terrain.L, gx: terrain.gx, gy: terrain.gy, G: terrain.G, maxL: terrain.maxL, base: terrain.base, runs: terrain.runs.map(run => ({ ...run, pts: run.pts.map(P2) })) } : null, ground,
    grass: grass.map(o => ({ x: o.x * PX, y: o.y * PX, r: o.r * PX, seed: o.seed })),
    features: {}, dressing: aged?.bits ?? [], saplings: aged?.saplings.length ?? 0, holes: [], rooms: [], water: []
  };
}

function groundWords(gr) {
  const bits = [`Ground: ${gr.levels} level${gr.levels === 1 ? "" : "s"}`];
  if (gr.cliff) bits.push(`${gr.cliff} squares of cliff (walls that stop feet, not eyes; going up or down one is a Climb test)`);
  if (gr.slope) bits.push(`${gr.slope} squares of slope (walked)`);
  const hi = gr.named.filter(n => n.kind === "high").map(n => n.name), lo = gr.named.filter(n => n.kind === "low").map(n => n.name);
  if (hi.length) bits.push(`high ground: ${hi.join(", ")}`);
  if (lo.length) bits.push(`below the rest: ${lo.join(", ")}`);
  if (gr.boulders) bits.push(`${gr.boulders} boulder${gr.boulders === 1 ? "" : "s"} (block feet and eyes)`);
  if (gr.grass) bits.push(`${gr.grass} patch${gr.grass === 1 ? "" : "es"} of long grass (hides someone lying in it)`);
  if (gr.unreached) bits.push(`${gr.unreached} piece${gr.unreached === 1 ? "" : "s"} of high ground reached only by climbing`);
  return bits.join("; ") + ".";
}
function describeOutdoor(made, theme, req) {
  const { plan, spots, walls, doors, lights, W, H, secs } = made;
  const cx = W / 2, cy = H / 2;
  const SIDEW = ["east", "south", "west", "north"];
  const bld = o => {
    const s = spots.find(s => s.name === o.name);
    const where = compass((s.at[0] - cx) / PX, (s.at[1] - cy) / PX);
    const facing = o.door ? (Math.abs(o.door.n[0]) > Math.abs(o.door.n[1]) ? (o.door.n[0] > 0 ? "east" : "west") : (o.door.n[1] > 0 ? "south" : "north")) : null;
    const bits = [where];
    if (o.open) bits.push("open-sided"); else if (o.mound) bits.push("only a mound now, nothing standing"); else if (o.form === "ruin") bits.push(o.round ? "a round stump of wall, open to the sky" : "broken walls, open to the sky");
    if (o.wheel) bits.push("on the bank, a water wheel in the river");
    if (o.open || o.form === "ruin") { /* no door */ } else if (o.form === "hut" && facing) bits.push(`hide flap on the ${facing} side`); else if (facing) bits.push(`door on the ${facing} side`);
    if (o.locked) bits.push("locked");
    if (lights.some(l => l.room === o.name)) bits.push("fire burning");
    if (o.things?.length) bits.push(`outside: ${o.things.join(", ")}`);
    void SIDEW;
    return `- ${o.name}${o.added && [].concat(req.rooms ?? []).length ? " (added)" : ""}: ${o.use ?? (o.form === "tent" ? "a tent" : "a building")}; ${bits.join("; ")}`;
  };
  const sq = made.square;
  const word = theme.hutWord ?? (theme.camp ? "tent" : "building");
  const n = plan.rooms.length;
  const lines = [
    `Made "${req.place}" (${theme.purposeName && theme.purposeName !== theme.kind ? theme.purposeName + ", " : ""}${theme.kind}, ${theme.landName}, ${theme.season}${theme.snow ? ", snow" : ""}${theme.state !== "in use" ? `, ${theme.state}${ageWords(theme)}` : ""}). ${n ? `${n} ${word}${n === 1 ? "" : "s"}, ` : ""}${Math.round(W / PX)} x ${Math.round(H / PX)} squares${secs != null ? `, ${secs.toFixed(1)} s` : ""}.`,
    `Way in: ${made.way.name} (${theme.roadAcross ? "west" : "south"}).${made.outs?.length ? ` Other ways out: ${made.outs.join(", ")}.` : ""}`,
    ...(n ? [`${theme.hutWord ? theme.hutWord[0].toUpperCase() + theme.hutWord.slice(1) + "s" : theme.camp ? "Tents" : "Buildings"} (insides are words, or \`build\` in a break):`] : []), ...plan.rooms.map(bld),
    ...(sq ? [`- ${sq.name}: ${sq.use}${sq.things?.length ? `; ${sq.things.join(", ")}` : ""}`] : []),
    ...(plan.left?.length ? [`Left out for room on the map: ${plan.left.join(", ")}.`] : []),
    ...(made.ground ? [groundWords(made.ground)] : []),
    `Looks: ${theme.looks ?? theme.kind}${theme.age ? [theme.age.stone ? "fallen stone" : null, made.saplings ? "young trees inside the shells" : null, ...(made.grown ?? [])].filter(Boolean).map((w, i) => (i ? ", " : "; ") + w).join("") : ""}${theme.snow && theme.snowWords ? `; ${theme.snowWords}` : ""}.`,
    `${walls.length ? `${walls.length} walls` : "No walls"}${doors.length ? `, ${doors.length} doors (closed)` : ""}${lights.length ? `, ${lights.length} fire${lights.length === 1 ? "" : "s"} lit` : ""}. Trees, water and fields are drawn only. Daylight follows the hour. Nobody is placed: cast only those the story has put here.`
  ];
  if (theme.notes?.length) lines.push(`Notes: ${theme.notes.join("; ")}`);
  return lines.join("\n");
}

// art laid along a curve (cliff and ridge strips): cut into thin slices that follow the bends; the image's
// top edge goes on the left of the line's direction, which is the high side; shift moves it across the line
function drawPathStrip(g, imgs, pts, depth, shift, rr) {
  const L = polyLen(pts); if (L < 5 || !imgs.length) return;
  const [iw0, ih0] = artSize(imgs[0]); if (!iw0) return;
  const n = Math.max(1, Math.round(L / (depth * iw0 / ih0))), T = L / n, step = 9, pick = [];
  for (let q = 0; q < n; q++) pick.push(imgs[Math.floor(rr() * imgs.length)]);
  const fade = Math.min(60, L / 3);   // the ends fade into the ground, no hard cut
  for (let s = 0; s < L - 0.5; s += step) {
    const w = Math.min(step, L - s), p = polyAt(pts, s + w / 2), ga = g.globalAlpha;
    const e = Math.min(1, (s + w / 2) / fade, (L - s - w / 2) / fade); if (e <= 0.02) continue;
    const tile = Math.min(n - 1, Math.floor(s / T)), img = pick[tile], [jw, jh] = artSize(img);
    const u = (s - tile * T) / T, sw = Math.max(1, w / T * jw), sx = Math.min(u * jw, jw - sw);
    g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.dy, p.dx));
    g.globalAlpha = ga * e; g.drawImage(img, sx, 0, sw, jh, -w / 2 - 0.6, -depth / 2 + shift, w + 1.2, depth);
    g.restore();
  }
}
// a line moved sideways: d > 0 to its left (the high side)
function offsetPts(pts, d) {
  return pts.map((p, k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + (b[1] - a[1]) / l * d, p[1] - (b[0] - a[0]) / l * d]; });
}
function paintTerrain(g, made, c, k, tex, strokePts) {
  const { theme, W, H } = made, Tm = made.terrain, TT = theme.terrain ?? {}, { gx, gy } = Tm, N = gx * gy;
  const layerWith = (style, mask, alpha) => { const layer = makeCanvas(c.width, c.height), lg = layer.getContext("2d"); lg.setTransform(k, 0, 0, k, 0, 0); lg.fillStyle = style; lg.fillRect(0, 0, W, H); lg.globalCompositeOperation = "destination-in"; lg.imageSmoothingEnabled = true; lg.drawImage(mask, 0, 0, W, H); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.drawImage(layer, 0, 0); g.restore(); };
  const maskOf = test => { const m = makeCanvas(gx, gy), mg = m.getContext("2d"), id = mg.createImageData(gx, gy); for (let q = 0; q < N; q++) id.data[q * 4 + 3] = test(Tm.L[q]) ? 255 : 0; mg.putImageData(id, 0, 0); return m; };
  // rock up high, the floor of a pit below
  if (TT.upperGround && Tm.maxL - Tm.base >= (TT.upperFrom ?? 2)) layerWith(pattern(g, tex(TT.upperGround), "#6a645a"), maskOf(l => l - Tm.base >= (TT.upperFrom ?? 2)), (TT.upperAlpha ?? 0.75) * (theme.snow ? 0.3 : 1));   // under snow the rock barely shows
  if (Tm.base) layerWith(pattern(g, tex(TT.pitGround ?? theme.path), "#3a3028"), maskOf(l => l === 0), 0.85);
  // light from the north-west on the slopes, and the higher ground a shade paler
  let S = Float32Array.from(Tm.L);
  for (let pass = 0; pass < 3; pass++) { const S2 = new Float32Array(N); for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { let a = 0, n = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= gx || jj >= gy) continue; a += S[jj * gx + ii]; n++; } S2[j * gx + i] = a / n; } S = S2; }
  const sh = makeCanvas(gx, gy), sg = sh.getContext("2d"), id = sg.createImageData(gx, gy), top = Math.max(1, Tm.maxL - Tm.base);
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) {
    const q = j * gx + i, ddx = S[j * gx + Math.min(gx - 1, i + 1)] - S[j * gx + Math.max(0, i - 1)], ddy = S[Math.min(gy - 1, j + 1) * gx + i] - S[Math.max(0, j - 1) * gx + i];
    const v = (ddx + ddy) * (TT.shade ?? 1), lift = (S[q] - Tm.base) / top * (TT.lift ?? 0.08);
    const a = v * 0.55 + lift;
    if (a >= 0) { id.data[q * 4] = 255; id.data[q * 4 + 1] = 246; id.data[q * 4 + 2] = 222; id.data[q * 4 + 3] = clamp(a * 150, 0, 60); }
    else { id.data[q * 4] = 18; id.data[q * 4 + 1] = 14; id.data[q * 4 + 2] = 24; id.data[q * 4 + 3] = clamp(-a * 300, 0, 150); }
  }
  sg.putImageData(id, 0, 0);
  g.save(); g.imageSmoothingEnabled = true; g.drawImage(sh, 0, 0, W, H); g.restore();
  // long grass
  for (const o of made.grass ?? []) {
    const rr = rng(o.seed), gt = TT.grassTexture && tex(TT.grassTexture);
    const blob = () => { g.beginPath(); for (let q = 0; q <= 16; q++) { const a = q / 16 * Math.PI * 2, rad = o.r * (0.75 + 0.25 * Math.sin(a * 3 + o.seed % 7)); q ? g.lineTo(o.x + Math.cos(a) * rad, o.y + Math.sin(a) * rad) : g.moveTo(o.x + Math.cos(a) * rad, o.y + Math.sin(a) * rad); } g.closePath(); };
    if (gt) { g.save(); blob(); g.clip(); g.fillStyle = pattern(g, gt, "#4a5a2a"); g.fillRect(o.x - o.r, o.y - o.r, o.r * 2, o.r * 2); g.restore(); continue; }
    g.save(); blob(); g.fillStyle = theme.snow ? "rgba(200,190,150,0.25)" : "rgba(40,60,20,0.28)"; g.fill(); g.clip(); g.lineCap = "round";
    for (let q = 0; q < o.r * o.r / 90; q++) { const x = o.x + rr.range(-1, 1) * o.r, y = o.y + rr.range(-1, 1) * o.r, a = -Math.PI / 2 + rr.range(-0.7, 0.7), l = rr.range(16, 34);
      g.strokeStyle = theme.snow ? rr.pick(["#b8a878", "#a89868"]) : rr.pick(["#6a7a30", "#5a6a28", "#7a8a3a", "#4a5a22"]); g.lineWidth = rr.range(2.5, 4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.restore();
  }
  // slopes, then cliffs over them, scree at a cliff's foot
  const rr = rng(made.seed ^ 0xc11f), imgsOf = key => artList(theme, key).map(n => ART?.(n)?.img).filter(Boolean);
  const slopeImgs = imgsOf("slope"), cliffImgs = imgsOf("cliff"), sd = TT.slopeDepth ?? 120, cd = TT.cliffDepth ?? 200;
  for (const run of Tm.runs.filter(x => !x.cliff)) {
    if (slopeImgs.length) { g.save(); g.globalAlpha = TT.slopeAlpha ?? 0.9; drawPathStrip(g, slopeImgs, run.pts, sd, -sd * 0.1, rr); g.restore(); continue; }
    strokePts(offsetPts(run.pts, 20), 50, "rgba(0,0,0,0.10)");
    for (let d = 0; d < polyLen(run.pts); d += 28) { const p = polyAt(run.pts, d), lx = p.dy, ly = -p.dx; g.strokeStyle = "rgba(30,20,10,0.28)"; g.lineWidth = 4; g.beginPath(); g.moveTo(p.x + lx * 26, p.y + ly * 26); g.lineTo(p.x - lx * (8 + (d % 56 ? 0 : 10)), p.y - ly * (8 + (d % 56 ? 0 : 10))); g.stroke(); }
  }
  for (const run of Tm.runs.filter(x => x.cliff)) {
    const L = polyLen(run.pts);
    for (let d = 0; d < L; d += 55) { if (!rr.chance(TT.scree ?? 0.4)) continue; const p = polyAt(run.pts, d), o = rr.range(35, 95); drawBit(g, { kind: "rubble", x: p.x - p.dy * o, y: p.y + p.dx * o, s: rr.range(0.8, 1.4), a: rr() * 7, seed: Math.floor(rr() * 1e9) }, theme); }
    if (cliffImgs.length) drawPathStrip(g, cliffImgs, run.pts, cd, -cd * (TT.cliffShift ?? 0.25), rr);
    else { strokePts(offsetPts(run.pts, 26), 56, theme.colours?.rock ?? "#6e675c"); strokePts(offsetPts(run.pts, 42), 20, "rgba(255,250,235,0.18)"); strokePts(run.pts, 14, "rgba(20,15,10,0.75)"); }
    if (theme.snow) { g.fillStyle = "rgba(240,244,248,0.6)"; for (let d = 0; d < L; d += rr.range(25, 70)) { if (!rr.chance(0.6)) continue; const p = polyAt(run.pts, d), o = cd * rr.range(0.3, 0.7); g.beginPath(); g.ellipse(p.x + p.dy * o, p.y - p.dx * o, rr.range(18, 34), rr.range(9, 16), Math.atan2(p.dy, p.dx), 0, 7); g.fill(); } }
  }
}
function paintSpurs(g, made) {   // standing spurs of rock (the wastes): clear of roads, buildings, the square and pits
  const { theme, W, H } = made, sp = theme.terrain?.spikes ?? theme.spikes; if (!sp) return;
  const rr = rng(made.seed ^ 0x5b0e), n = rr.int(sp[0], sp[1]), Tm = made.terrain;
  for (let q = 0, tries = 0; q < n && tries < n * 6; tries++) {
    const x = rr.range(100, W - 100), y = rr.range(100, H - 100);
    if (made.road?.length && lineDist(x, y, made.road) < made.roadW) continue;
    if ((made.lanes ?? []).some(l => lineDist(x, y, l.pts) < l.w)) continue;
    if ((made.buildings ?? []).some(b => Math.hypot(b.cx - x, b.cy - y) < Math.max(b.w, b.h) / 2 + 80)) continue;
    if (made.squareDraw && Math.hypot(made.squareDraw.x - x, made.squareDraw.y - y) < made.squareDraw.r + 60) continue;
    if (Tm?.base && Tm.L[Math.min(Tm.gy - 1, Math.floor(y / PX * Tm.G)) * Tm.gx + Math.min(Tm.gx - 1, Math.floor(x / PX * Tm.G))] === 0) continue;
    drawBit(g, { kind: "stalagmite", x, y, s: rr.range(1.8, 3.0), a: rr() * 7, seed: Math.floor(rr() * 1e9) }, theme); q++;
  }
}
function paintOutdoor(made, tex) {
  ART = tex;
  const { theme, W, H } = made, k = made.k ?? 1;
  const c = makeCanvas(Math.round(W * k), Math.round(H * k)), g = c.getContext("2d");
  g.setTransform(k, 0, 0, k, 0, 0);
  const r = rng(made.seed ^ 0x0d00);
  const strokePts = (pts, w, style, cap = "round") => { if (!pts?.length) return; g.save(); g.lineCap = cap; g.lineJoin = "round"; g.lineWidth = w; g.strokeStyle = style; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.restore(); };
  // ground, with patches of a second ground
  g.fillStyle = pattern(g, tex(theme.ground), theme.groundColor ?? "#5a6a3a"); g.fillRect(0, 0, W, H);
  if (theme.ground2) {
    const nzp = noise2(made.seed ^ 0x4545);
    const blob = makeCanvas(Math.ceil(W / 25), Math.ceil(H / 25)), bg = blob.getContext("2d"), id = bg.createImageData(blob.width, blob.height);
    for (let j = 0; j < blob.height; j++) for (let i = 0; i < blob.width; i++) { const v = nzp.fbm(i * 0.06, j * 0.06, 3); id.data[(j * blob.width + i) * 4 + 3] = v > 0.56 ? clamp((v - 0.56) * 1100, 0, 255) : 0; }
    bg.putImageData(id, 0, 0);
    const layer = makeCanvas(c.width, c.height), lg = layer.getContext("2d");
    lg.setTransform(k, 0, 0, k, 0, 0); lg.fillStyle = pattern(lg, tex(theme.ground2), theme.ground2Color ?? "#4a4030"); lg.fillRect(0, 0, W, H);
    lg.globalCompositeOperation = "destination-in"; lg.imageSmoothingEnabled = true; lg.drawImage(blob, 0, 0, W, H);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = theme.ground2Alpha ?? 0.6; g.drawImage(layer, 0, 0); g.restore();
  }
  // the lie of the land
  if (made.terrain) paintTerrain(g, made, c, k, tex, strokePts);
  paintSpurs(g, made);
  // fields
  for (const f of made.fields ?? []) {
    g.save(); g.translate(f.cx, f.cy); g.rotate(f.th);
    const col = { plough: ["#5a4632", "#46362a"], crop: ["#8a8a40", "#6e7032"], stubble: ["#a89660", "#8a7a4a"], snow: ["#e6eaee", "#c8d0d8"] }[theme.snow ? "snow" : f.crop] ?? ["#5a4632", "#46362a"];
    g.fillStyle = col[0]; g.fillRect(-f.w / 2, -f.h / 2, f.w, f.h);
    const ft = !theme.snow && tex(theme.fieldTextures?.[f.crop]);
    if (ft) { g.fillStyle = pattern(g, ft, col[0]); g.fillRect(-f.w / 2, -f.h / 2, f.w, f.h); g.globalCompositeOperation = "multiply"; g.fillStyle = col[0]; g.globalAlpha = 0.55; g.fillRect(-f.w / 2, -f.h / 2, f.w, f.h); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
    g.strokeStyle = col[1]; g.lineWidth = 9; for (let y = -f.h / 2 + 18; y < f.h / 2; y += 34) { g.beginPath(); g.moveTo(-f.w / 2 + 6, y); g.lineTo(f.w / 2 - 6, y); g.stroke(); }
    g.restore();
  }
  // water
  if (made.river) {
    strokePts(made.river.pts, made.river.w + 70, theme.bankColor ?? "rgba(60,48,30,0.65)");
    strokePts(made.river.pts, made.river.w + 20, theme.snow ? "#9fb2bf" : "#2f4a4e");
    strokePts(made.river.pts, made.river.w * 0.75, theme.snow ? "#b8c8d2" : "#1f3a40");
    const wt = !theme.snow && tex(theme.water); if (wt) { g.save(); g.globalAlpha = 0.85; strokePts(made.river.pts, made.river.w + 4, pattern(g, wt, "#1f3a40")); g.restore(); }
    if (!theme.snow) { const rr = rng(made.seed ^ 0x51); for (let q = 0; q < 40; q++) { const p = polyAt(made.river.pts, rr() * polyLen(made.river.pts)), o = rr.range(-0.3, 0.3) * made.river.w; g.strokeStyle = "rgba(210,228,235,0.10)"; g.lineWidth = 5; g.beginPath(); g.moveTo(p.x - p.dx * 50 - p.dy * o, p.y - p.dy * 50 + p.dx * o); g.lineTo(p.x + p.dx * 50 - p.dy * o, p.y + p.dy * 50 + p.dx * o); g.stroke(); } }
  }
  // reeds along both banks, not on the road or the bridge (no reed art in the free packs: drawn)
  if (made.river && theme.reeds !== false) {
    const rr = rng(made.seed ^ 0x2ee), L2 = polyLen(made.river.pts), pale = theme.snow;
    for (let d = 0; d < L2; d += rr.range(40, 120)) {
      if (!rr.chance(theme.reeds ?? 0.55)) continue;
      const p = polyAt(made.river.pts, d), side = rr.chance(0.5) ? 1 : -1, off = made.river.w / 2 + rr.range(-45, 25);
      const x = p.x - p.dy * off * side, y = p.y + p.dx * off * side;
      if (made.road?.length && lineDist(x, y, made.road) < made.roadW / 2 + 140) continue;
      if ((made.buildings ?? []).some(b => b.wheel && Math.hypot(b.wheel.c[0] - x, b.wheel.c[1] - y) < 170)) continue;
      const n = rr.int(16, 30), rad = rr.range(30, 60);
      g.fillStyle = "rgba(20,30,15,0.35)"; g.beginPath(); g.ellipse(x + 5, y + 6, rad, rad * 0.7, 0, 0, 7); g.fill();
      g.lineCap = "round";
      for (let q = 0; q < n; q++) { const a = rr() * 7, l = rad * rr.range(0.6, 1.3), bx = x + rr.range(-0.3, 0.3) * rad, by = y + rr.range(-0.3, 0.3) * rad;
        g.strokeStyle = pale ? rr.pick(["#b8a878", "#a89868", "#c8b888"]) : rr.pick(["#5a6a2a", "#6a7a32", "#4a5a24", "#7a7a3a"]); g.lineWidth = rr.range(3, 5);
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * l, by + Math.sin(a) * l); g.stroke();
        if (rr.chance(0.3)) { g.fillStyle = "#4a3420"; g.beginPath(); g.ellipse(bx + Math.cos(a) * l, by + Math.sin(a) * l, 4, 9, a + Math.PI / 2, 0, 7); g.fill(); } }
    }
  }
  // roads, lanes and footpaths: a soft verge, the worn surface, wheel ruts
  const pathStyle = pattern(g, tex(theme.path), theme.pathColor ?? "#6a5a40");
  for (const p of made.paths ?? []) { strokePts(p.pts, p.w + 30, "rgba(0,0,0,0.12)"); strokePts(p.pts, p.w, pathStyle); }
  for (const l of [...(made.lanes ?? []), ...(made.road?.length ? [{ pts: made.road, w: made.roadW }] : [])]) {
    strokePts(l.pts, l.w + 50, "rgba(0,0,0,0.14)"); strokePts(l.pts, l.w + 20, "rgba(0,0,0,0.10)"); strokePts(l.pts, l.w, pathStyle);
    for (const s of [-1, 1]) {
      const off = l.pts.map((p, i) => { const a = l.pts[Math.max(0, i - 1)], b = l.pts[Math.min(l.pts.length - 1, i + 1)], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / L2 * l.w * 0.22 * s, p[1] + (b[0] - a[0]) / L2 * l.w * 0.22 * s]; });
      strokePts(off, 12, theme.snow ? "rgba(90,80,70,0.30)" : "rgba(0,0,0,0.16)");
    }
  }
  // a bridge where the road crosses the river
  if (made.river && made.road?.length) {
    let best = null, bd = 1e9;
    for (const p of made.road) { const d = lineDist(p[0], p[1], made.river.pts); if (d < bd) { bd = d; best = p; } }
    if (best && bd < made.river.w) {
      const i = made.road.indexOf(best), a = made.road[Math.max(0, i - 1)], b = made.road[Math.min(made.road.length - 1, i + 1)], th = Math.atan2(b[1] - a[1], b[0] - a[0]);
      g.save(); g.translate(best[0], best[1]); g.rotate(th);
      const L2 = made.river.w + 240, Wd = made.roadW + 30;
      const ba = artPick(theme, "bridge", made.seed);
      if (ba) { g.drawImage(ba.img, -L2 / 2, -Wd * 0.7, L2, Wd * 1.4);
        if (theme.snow) { g.fillStyle = "rgba(240,244,248,0.6)"; g.fillRect(-L2 / 2, -Wd * 0.62, L2, 10); g.fillRect(-L2 / 2, Wd * 0.55, L2, 10); }
        g.restore(); }
      else {
      g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(-L2 / 2 + 14, -Wd / 2 + 18, L2, Wd);
      g.fillStyle = theme.colours?.wood ?? "#6b4a2e"; g.fillRect(-L2 / 2, -Wd / 2, L2, Wd);
      g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 3; for (let x = -L2 / 2 + 22; x < L2 / 2; x += 26) { g.beginPath(); g.moveTo(x, -Wd / 2); g.lineTo(x, Wd / 2); g.stroke(); }
      g.fillStyle = theme.colours?.wood2 ?? "#3e2a18"; g.fillRect(-L2 / 2, -Wd / 2 - 10, L2, 14); g.fillRect(-L2 / 2, Wd / 2 - 4, L2, 14);
      if (theme.snow) { g.fillStyle = "rgba(240,244,248,0.75)"; g.fillRect(-L2 / 2, -Wd / 2 - 10, L2, 8); g.fillRect(-L2 / 2, Wd / 2 - 4, L2, 8); }
      g.restore(); }
    }
  }
  // the square: trodden ground or cobbles
  if (made.squareDraw) { const s = made.squareDraw; g.save(); g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fillStyle = "rgba(0,0,0,0.10)"; g.fill(); g.beginPath(); g.arc(s.x, s.y, s.r - 20, 0, 7); g.fillStyle = pattern(g, tex(theme.squareFloor ?? theme.path), "#6a5a40"); g.fill(); g.restore(); }
  // things on the ground (flat first), then fires' soot
  for (const t of (made.things ?? []).slice().sort((a, b) => (PIECES[b.t]?.flat ? 1 : 0) - (PIECES[a.t]?.flat ? 1 : 0))) drawThing(g, t, theme);
  // what the years made of a ruin: mounds where shells stood, spills of stone, moss
  for (const o of made.buildings ?? []) if (o.mound) drawMound(g, o, theme);
  for (const d of made.dressing ?? []) drawBit(g, d, theme);
  made.grown = paintRoots(g, made, c, k, tex);
  // ruined walls
  for (const s of made.ruins ?? []) {
    const rw = artPick(theme, "ruinWall", hash(`${s.a}`));
    if (rw) {
      strokePts([[s.a[0] + 10, s.a[1] + 14], [s.b[0] + 10, s.b[1] + 14]], 50, "rgba(0,0,0,0.35)", "butt");
      drawStrip(g, rw.img, s.a, s.b, 100);
      for (const [p, o] of [[s.a, s.b], [s.b, s.a]]) { const e = artPick(theme, "ruinEnd", hash(`${p}`)); if (!e) continue; g.save(); g.translate(p[0], p[1]); g.rotate(Math.atan2(o[1] - p[1], o[0] - p[0])); drawArt(g, e.img, 70, 70); g.restore(); }
      for (let q = 0; q < 2; q++) { const rb = artPick(theme, "rubble", Math.floor(r() * 1e9)); if (!rb) break; g.save(); g.translate(lerp(s.a[0], s.b[0], r()) + r.range(-60, 60), lerp(s.a[1], s.b[1], r()) + r.range(-60, 60)); g.rotate(r() * 7); const sz = r.range(1.6, 2.4) * PX; drawArt(g, rb.img, sz, sz); g.restore(); }
      continue;
    }
    strokePts([s.a, s.b], 60, "rgba(0,0,0,0.45)", "butt");
    strokePts([s.a, s.b], 44, pattern(g, tex(theme.ruinStone ?? ["code:dressed-wall"]), "#7a746a"), "butt");
    for (let q = 0; q < 3; q++) drawBit(g, { kind: "rubble", x: lerp(s.a[0], s.b[0], r()) + r.range(-40, 40), y: lerp(s.a[1], s.b[1], r()) + r.range(-40, 40), s: r.range(0.8, 1.4), a: r() * 7, seed: Math.floor(r() * 1e9) }, theme);
  }
  if (theme.age?.s.moss) for (const s of made.ruins ?? []) drawMossOn(g, s.a, s.b, theme);
  // fences and palisades
  for (const f of made.fences ?? []) for (const [a, b] of f.segs) {
    const fa = artPick(theme, f.kind, hash(`${a}${b}`));
    if (fa) {
      const deep = f.kind === "palisade" ? 100 : 80;
      strokePts([[a[0] + 8, a[1] + 12], [b[0] + 8, b[1] + 12]], f.kind === "palisade" ? 44 : 14, "rgba(0,0,0,0.32)", "butt");
      drawStrip(g, fa.img, a, b, deep);
      const L2 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L2, uy = (b[1] - a[1]) / L2;
      if (theme.snow) { g.fillStyle = "rgba(240,244,248,0.7)"; for (let q = 0; q < L2 / 70; q++) { const t2 = r(); g.beginPath(); g.ellipse(lerp(a[0], b[0], t2), lerp(a[1], b[1], t2), r.range(12, 24), r.range(6, 10), Math.atan2(uy, ux), 0, 7); g.fill(); } }
      if (f.kind === "palisade") {
        const post = artPick(theme, "palisadePost", hash(`${a}`)); if (post) { g.save(); g.translate(a[0], a[1]); drawArt(g, post.img, 80, 80); g.restore(); }
        if (theme.stakeSkulls) for (let q = 0; q < L2 / 34; q++) if (r.chance(theme.stakeSkulls)) { const x = a[0] + ux * q * 34, y = a[1] + uy * q * 34; g.fillStyle = "#d6ccb4"; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); g.fillStyle = "#1a120a"; g.beginPath(); g.arc(x - 5, y - 2, 3.5, 0, 7); g.arc(x + 5, y - 2, 3.5, 0, 7); g.fill(); }
      }
      continue;
    }
    if (f.kind === "palisade") {
      const L2 = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L2 / 34));
      strokePts([a, b], 46, "rgba(0,0,0,0.45)", "butt");
      for (let s = 0; s <= n; s++) { const x = lerp(a[0], b[0], s / n), y = lerp(a[1], b[1], s / n); g.fillStyle = r.pick(["#5a3e24", "#4e3420", "#644628"]); g.beginPath(); g.arc(x, y, 19, 0, 7); g.fill(); g.fillStyle = theme.snow ? "rgba(240,244,248,0.85)" : "rgba(200,170,120,0.35)"; g.beginPath(); g.arc(x - 4, y - 4, 10, 0, 7); g.fill();
        if (theme.stakeSkulls && r.chance(theme.stakeSkulls)) { g.fillStyle = "#d6ccb4"; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); g.fillStyle = "#1a120a"; g.beginPath(); g.arc(x - 5, y - 2, 3.5, 0, 7); g.arc(x + 5, y - 2, 3.5, 0, 7); g.fill(); } }
    } else {
      // two rails on posts, with a shadow, so a fence reads at table zoom
      const L2 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L2 * 7, ny = (b[0] - a[0]) / L2 * 7;
      strokePts([[a[0] + 6, a[1] + 8], [b[0] + 6, b[1] + 8]], 18, "rgba(0,0,0,0.30)", "butt");
      for (const sg of [-1, 1]) strokePts([[a[0] + nx * sg, a[1] + ny * sg], [b[0] + nx * sg, b[1] + ny * sg]], 7, theme.colours?.wood ?? "#7a5634", "butt");
      g.fillStyle = theme.colours?.wood2 ?? "#3e2a18"; for (const p of [a, b]) { g.fillRect(p[0] - 11, p[1] - 11, 22, 22); }
      if (theme.snow) { g.fillStyle = "rgba(240,244,248,0.8)"; for (const p of [a, b]) g.fillRect(p[0] - 8, p[1] - 9, 16, 8); }
    }
  }
  // buildings: a drop shadow, then the roof; snow on top in winter
  for (const bd of made.buildings ?? []) {
    const rr = rng(bd.seed);
    g.save(); g.translate(bd.cx, bd.cy); g.rotate(bd.th);
    const w = bd.w, h = bd.h;
    if (bd.form !== "hut" && bd.form !== "ruin" && !bd.open && !(bd.form === "tent" && bd.ring) && !(bd.form === "tent" && artPick(theme, "tent", bd.seed))) { g.fillStyle = "rgba(0,0,0,0.42)"; g.fillRect(-w / 2 + 22, -h / 2 + 30, w, h); }
    if (bd.form === "ruin") { g.restore(); continue; }
    if (bd.open && (bd.form === "tent" || bd.form === "building")) {   // open-sided stores: a tarp on four posts, the ground showing at the sides
      const aw = artPick(theme, "awning", bd.seed);
      g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(-w / 2 + 16, -h / 2 + 20, w, h);
      if (aw) {   // the cloth stretched post to post, turned to run the long way
        const [iw, ih] = artSize(aw.img), turn = (iw > ih) !== (w > h); g.save(); if (turn) g.rotate(Math.PI / 2);
        const cr = theme.artFit?.awning?.crop ?? [0, 0, 1, 1];   // the cloth's own part of the picture (the rest is transparent)
        const bw = (turn ? h : w) * 0.88, bh = (turn ? w : h) * 0.88; g.globalAlpha = 0.95;
        g.drawImage(aw.img, cr[0] * iw, cr[1] * ih, (cr[2] - cr[0]) * iw, (cr[3] - cr[1]) * ih, -bw / 2, -bh / 2, bw, bh); g.restore(); }
      else {
        const tc = theme.tentColours ? rr.pick(theme.tentColours) : "#b8a888";
        g.fillStyle = tc; g.globalAlpha = 0.88; g.fillRect(-w * 0.42, -h * 0.42, w * 0.84, h * 0.84); g.globalAlpha = 1;
        g.fillStyle = "rgba(0,0,0,0.18)"; for (let x = -w * 0.42; x < w * 0.42; x += 60) g.fillRect(x, -h * 0.42, 26, h * 0.84);
        g.strokeStyle = "rgba(60,40,20,0.7)"; g.lineWidth = 4; g.strokeRect(-w * 0.42, -h * 0.42, w * 0.84, h * 0.84);
      }
      g.strokeStyle = "rgba(60,45,30,0.8)"; g.lineWidth = 3;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(sx * w * 0.42, sy * h * 0.42); g.lineTo(sx * w * 0.5, sy * h * 0.5); g.stroke(); g.fillStyle = theme.colours?.wood2 ?? "#3e2a18"; g.beginPath(); g.arc(sx * w * 0.42, sy * h * 0.42, 11, 0, 7); g.fill(); }
      g.restore(); continue;
    }
    // a pre-made tent (cloth for people, hides for greenskins) when one is in the art: its way in faces the door
    const tentKey = bd.form === "hut" ? "hut" : bd.form === "tent" ? "tent" : null, tent = tentKey && artPick(theme, tentKey, bd.seed);
    if (tent) {
      g.restore(); g.save(); g.translate(bd.cx, bd.cy);
      const n = bd.door?.n ?? [0, 1]; g.rotate(Math.atan2(n[1], n[0]) - Math.PI / 2 + (theme.tentFacing ?? 0));
      const s2 = (bd.w + bd.h) / 2 * (theme.artFit?.[tentKey]?.fit ?? 1.0);
      g.fillStyle = "rgba(0,0,0,0.3)"; g.beginPath(); g.ellipse(18, 24, s2 * 0.45, s2 * 0.45, 0, 0, 7); g.fill();
      drawArt(g, tent.img, s2, s2);
      if (theme.snow) { const rr2 = rng(bd.seed ^ 0x5); g.fillStyle = "rgba(236,241,246,0.7)"; for (let q = 0; q < 6; q++) { const a = rr2() * 7, d = rr2.range(0.05, 0.3) * s2; g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, rr2.range(14, 30), rr2.range(10, 20), rr2() * 3, 0, 7); g.fill(); } }
      g.restore(); continue;
    }
    if (bd.form === "hut") {
      g.restore();   // the hut is drawn from its own ring, not the box
      const ring = (bd.ring ?? []).map(([x, y]) => [x, y]); if (!ring.length) continue;
      const hides = theme.hideColours ?? ["#6a5238", "#5a4630", "#7a6044", "#4e3c28"], cx = bd.cx, cy = bd.cy;
      const lump = (pts, jit) => { g.beginPath(); pts.forEach(([x, y], q) => { const nx = x + rr.range(-jit, jit), ny = y + rr.range(-jit, jit); q ? g.lineTo(nx, ny) : g.moveTo(nx, ny); }); g.closePath(); };
      const smooth = []; for (let q = 0; q < 30; q++) { const t = q / 30 * ring.length, k0 = Math.floor(t) % ring.length, k1 = (k0 + 1) % ring.length, f = t - Math.floor(t); smooth.push([lerp(ring[k0][0], ring[k1][0], f), lerp(ring[k0][1], ring[k1][1], f)]); }
      g.fillStyle = "rgba(0,0,0,0.42)"; g.save(); g.translate(20, 26); lump(smooth, 6); g.fill(); g.restore();
      g.fillStyle = rr.pick(hides); lump(smooth, 10); g.fill();
      // patches of other hides, sewn on
      for (let q = 0; q < (theme.hidePatches ?? 7); q++) {
        const a = rr() * 7, d = rr.range(0.1, 0.6), px = cx + Math.cos(a) * bd.w / 2 * d, py = cy + Math.sin(a) * bd.h / 2 * d, s2 = rr.range(0.15, 0.28) * Math.min(bd.w, bd.h);
        g.fillStyle = rr.pick(hides); g.beginPath(); for (let e = 0; e < 6; e++) { const b = e / 6 * 7 + rr.range(-0.3, 0.3), rad = s2 * rr.range(0.6, 1.1); e ? g.lineTo(px + Math.cos(b) * rad, py + Math.sin(b) * rad) : g.moveTo(px + Math.cos(b) * rad, py + Math.sin(b) * rad); } g.closePath(); g.fill();
        g.strokeStyle = "rgba(30,20,10,0.55)"; g.lineWidth = 3; g.setLineDash([10, 8]); g.stroke(); g.setLineDash([]);
      }
      // the poles under the hides: ribs from the rim to the smoke hole
      g.strokeStyle = "rgba(25,16,8,0.45)"; g.lineWidth = 7; for (let q = 0; q < ring.length; q += 2) { g.beginPath(); g.moveTo(ring[q][0], ring[q][1]); g.lineTo(cx, cy); g.stroke(); }
      g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.ellipse(cx + 8, cy + 8, bd.w * 0.5, bd.h * 0.5, bd.th, 0, Math.PI); g.fill();   // the shaded side of the dome
      g.strokeStyle = "rgba(20,12,6,0.7)"; g.lineWidth = 6; lump(smooth, 4); g.stroke();
      g.fillStyle = "#140d08"; g.beginPath(); g.arc(cx, cy, 20, 0, 7); g.fill();   // the smoke hole
      g.strokeStyle = theme.poleColour ?? "#3a2814"; g.lineWidth = 10; g.lineCap = "round";
      for (let q = 0; q < 3; q++) { const a = rr() * 7, l = rr.range(40, 70); g.beginPath(); g.moveTo(cx - Math.cos(a) * 10, cy - Math.sin(a) * 10); g.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.stroke(); }
      if (theme.hutTrophy && rr.chance(theme.hutTrophy)) {   // a skull or horns lashed over the smoke hole
        const a = rr() * 7, tx = cx + Math.cos(a) * 55, ty = cy + Math.sin(a) * 55;
        if (theme.hutTrophyKind === "horns") { g.strokeStyle = "#d6ccb4"; g.lineWidth = 9; for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + sg * 40, ty - 10, tx + sg * 46, ty - 46); g.stroke(); } }
        else { g.fillStyle = "#d6ccb4"; g.beginPath(); g.arc(tx, ty, 17, 0, 7); g.fill(); g.fillStyle = "#1a120a"; g.beginPath(); g.arc(tx - 6, ty - 2, 4, 0, 7); g.arc(tx + 6, ty - 2, 4, 0, 7); g.fill(); }
      }
      if (theme.snow) { g.fillStyle = "rgba(236,241,246,0.78)"; for (let q = 0; q < 6; q++) { const a = rr() * 7, d = rr.range(0.2, 0.7); g.beginPath(); g.ellipse(cx + Math.cos(a) * bd.w / 2 * d, cy + Math.sin(a) * bd.h / 2 * d, rr.range(18, 40), rr.range(12, 26), rr() * 3, 0, 7); g.fill(); } }
      // the flap: a darker hide hung over the opening
      if (bd.door) { const { a, b, n } = bd.door; g.fillStyle = "#24170c"; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(b[0] + n[0] * 22, b[1] + n[1] * 22); g.lineTo(a[0] + n[0] * 22, a[1] + n[1] * 22); g.closePath(); g.fill(); }
      continue;
    }
    if (bd.form === "tent") {
      const tc = theme.tentColours ? rr.pick(theme.tentColours) : "#b8a888";
      if (bd.ring) { g.fillStyle = "rgba(0,0,0,0.3)"; g.beginPath(); g.ellipse(18, 24, w / 2, h / 2, 0, 0, 7); g.fill(); g.fillStyle = tc; g.beginPath(); g.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); g.fill(); g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = 6; g.stroke(); g.fillStyle = "rgba(0,0,0,0.22)"; g.beginPath(); g.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI); g.fill(); g.fillStyle = "#2a1c10"; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); g.restore(); continue; }
      g.fillStyle = tc; g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2, -h / 2); g.lineTo(w / 2, h / 2); g.lineTo(-w / 2, h / 2); g.closePath(); g.fill();
      g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(-w / 2, 0, w, h / 2);
      g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = 6; g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(w / 2, 0); g.stroke(); g.strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
      if (theme.snow) { g.fillStyle = "rgba(238,242,246,0.8)"; g.fillRect(-w / 2 + 8, -h / 2 + 8, w - 16, h / 2 - 12); }
      g.restore(); continue;
    }
    const style = theme.roofs ? theme.roofs[rr.int(0, theme.roofs.length - 1)] : { texture: ["code:thatch"], color: "#9a8350" };
    const along = w >= h;   // ridge along the long side
    // walls showing at the eaves (log ends in log-built lands)
    g.fillStyle = theme.wallEdge ?? "#4a3a2a"; g.fillRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12);
    g.fillStyle = pattern(g, tex(style.texture), style.color ?? "#8a6a40"); g.fillRect(-w / 2, -h / 2, w, h);
    // the two slopes: one in shade
    g.fillStyle = "rgba(0,0,0,0.26)"; if (along) g.fillRect(-w / 2, 0, w, h / 2); else g.fillRect(0, -h / 2, w / 2, h);
    if (style.hip) { g.fillStyle = "rgba(0,0,0,0.14)"; g.beginPath(); if (along) { g.moveTo(-w / 2, -h / 2); g.lineTo(-w / 2 + h / 2, 0); g.lineTo(-w / 2, h / 2); g.moveTo(w / 2, -h / 2); g.lineTo(w / 2 - h / 2, 0); g.lineTo(w / 2, h / 2); } g.fill(); }
    g.strokeStyle = style.ridge ?? "rgba(30,20,10,0.6)"; g.lineWidth = 12; g.beginPath(); if (along) { g.moveTo(-w / 2 + (style.hip ? h / 2 : 0), 0); g.lineTo(w / 2 - (style.hip ? h / 2 : 0), 0); } else { g.moveTo(0, -h / 2); g.lineTo(0, h / 2); } g.stroke();
    g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = 6; g.strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
    if (theme.snow) {
      // snow lies on the slopes but the eaves show: a band of roof all round, with a ragged snow edge
      const e = Math.min(w, h) * 0.12, sw = w - 2 * e, sh = h - 2 * e;
      g.fillStyle = "rgba(234,239,244,0.92)"; g.beginPath();
      const pts = [], steps = 10;
      for (let q = 0; q < steps; q++) pts.push([-sw / 2 + sw * q / steps, -sh / 2 + rr.range(-0.22, 0.22) * e]);
      for (let q = 0; q < steps; q++) pts.push([sw / 2 + rr.range(-0.22, 0.22) * e, -sh / 2 + sh * q / steps]);
      for (let q = 0; q < steps; q++) pts.push([sw / 2 - sw * q / steps, sh / 2 + rr.range(-0.22, 0.22) * e]);
      for (let q = 0; q < steps; q++) pts.push([-sw / 2 + rr.range(-0.22, 0.22) * e, sh / 2 - sh * q / steps]);
      pts.forEach((p, q) => q ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
      g.fillStyle = "rgba(120,140,165,0.28)"; if (along) g.fillRect(-sw / 2 - e, 0, sw + 2 * e, sh / 2 + e * 0.4); else g.fillRect(0, -sh / 2 - e, sw / 2 + e * 0.4, sh + 2 * e);
      g.strokeStyle = "rgba(110,120,130,0.55)"; g.lineWidth = 5; g.beginPath(); if (along) { g.moveTo(-sw / 2, 0); g.lineTo(sw / 2, 0); } else { g.moveTo(0, -sh / 2); g.lineTo(0, sh / 2); } g.stroke();
      g.fillStyle = "rgba(225,232,240,0.85)"; for (let q = 0; q < 7; q++) { const x = rr.range(-w / 2, w / 2), y = rr() < 0.5 ? -h / 2 + 2 : h / 2 - 10; if (along) g.fillRect(x, y, rr.range(30, 80), 8); }   // icicle-ish drifts on the eaves
    }
    if (theme.logCorners) { g.fillStyle = "#5a3e24"; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.fillRect(sx * w / 2 - 14 + sx * 6, sy * h / 2 - 14 + sy * 6, 28, 28); } }
    if (bd.role !== "barn" && rr.chance(0.75)) {   // a chimney
      const x = along ? rr.range(-w / 3, w / 3) : -w / 6, y = along ? -h / 6 : rr.range(-h / 3, h / 3);
      g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(x - 18 + 8, y - 18 + 10, 36, 36); g.fillStyle = theme.chimney ?? "#6a625a"; g.fillRect(x - 18, y - 18, 36, 36); g.fillStyle = "#151210"; g.fillRect(x - 9, y - 9, 18, 18);
    }
    g.restore();
    // the door: a dark slot at the front with a step
    if (bd.door && !bd.door.flap) { const { m, n } = bd.door; g.save(); g.translate(m[0], m[1]); g.rotate(Math.atan2(n[1], n[0])); g.fillStyle = "#2a1a0e"; g.fillRect(-8, -40, 22, 80); g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(14, -46, 20, 92); g.restore(); }
  }
  // a mill's water wheel: paddles on a rim, half in the stream (no wheel in the free packs: drawn)
  for (const bd of made.buildings ?? []) {
    if (!bd.wheel) continue;
    const L2 = 340, Wd = 90; g.save(); g.translate(bd.wheel.c[0], bd.wheel.c[1]); g.rotate(bd.wheel.th);
    g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(-L2 / 2 + 10, -Wd / 2 + 14, L2, Wd);
    g.fillStyle = theme.colours?.wood2 ?? "#3e2a18"; g.fillRect(-L2 / 2, -Wd / 2, L2, 12); g.fillRect(-L2 / 2, Wd / 2 - 12, L2, 12);
    g.fillStyle = theme.colours?.wood ?? "#6b4a2e"; for (let x = -L2 / 2 + 8; x < L2 / 2; x += 26) g.fillRect(x, -Wd / 2 + 4, 13, Wd - 8);
    g.fillStyle = "#2a1c10"; g.fillRect(-14, -Wd / 2 - 110, 28, 114);   // the axle into the mill
    g.fillStyle = "rgba(220,235,240,0.35)"; for (let q = 0; q < 5; q++) g.fillRect(L2 / 2 + q * 18, -Wd / 2 + q * 9, 26, 6);   // white water off the paddles
    g.restore();
  }
  // trees last: canopies over everything on the ground
  for (const t of (made.trees ?? []).slice().sort((a, b) => a.y - b.y)) {
    const tr = rng(t.seed);
    const bareTree = t.kind !== "pine" && (theme.snow || theme.bare);
    const ta = artPick(theme, t.kind === "pine" ? "pine" : bareTree ? "bare" : "leafy", t.seed, bareTree ? undefined : clamp(Math.round(t.r * 2 / PX), 2, t.kind === "pine" ? 4 : 6));
    if (ta) {
      const big = t.kind === "pine" ? 2.6 : bareTree ? 2.6 : 2.3;
      if (t.kind === "pine" || !bareTree) { g.fillStyle = theme.snow ? "rgba(60,70,90,0.14)" : "rgba(0,0,0,0.26)"; g.beginPath(); g.ellipse(t.x + t.r * 0.25, t.y + t.r * 0.3, t.r * 0.75, t.r * 0.68, 0, 0, 7); g.fill(); }
      g.save(); g.translate(t.x, t.y); g.rotate(tr() * 7); drawArt(g, ta.img, t.r * big, t.r * big); g.restore();
      if (theme.snow) { g.fillStyle = "rgba(238,242,246,0.72)"; for (let q = 0; q < (bareTree ? 6 : 7); q++) { const a = tr() * 7, d = tr.range(0.05, 0.6) * t.r; g.beginPath(); g.ellipse(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, t.r * tr.range(0.08, 0.2), t.r * tr.range(0.06, 0.14), tr() * 3, 0, 7); g.fill(); } }
      continue;
    }
    g.fillStyle = bareTree ? "rgba(40,50,70,0.12)" : "rgba(0,0,0,0.35)"; g.beginPath(); g.ellipse(t.x + t.r * 0.25, t.y + t.r * 0.3, t.r * (bareTree ? 0.8 : 1), t.r * (bareTree ? 0.7 : 0.9), 0, 0, 7); g.fill();
    if (t.kind === "pine") {
      const n = 9; g.beginPath(); for (let q = 0; q < n * 2; q++) { const a = q / (n * 2) * Math.PI * 2, rad = q % 2 ? t.r * 0.55 : t.r; q ? g.lineTo(t.x + Math.cos(a) * rad, t.y + Math.sin(a) * rad) : g.moveTo(t.x + Math.cos(a) * rad, t.y + Math.sin(a) * rad); } g.closePath();
      g.fillStyle = theme.pineColour ?? "#1f3a26"; g.fill(); g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 4; g.stroke();
      g.fillStyle = "rgba(255,255,255,0.06)"; g.beginPath(); g.arc(t.x - t.r * 0.2, t.y - t.r * 0.2, t.r * 0.45, 0, 7); g.fill();
      if (theme.snow) { g.fillStyle = "rgba(238,242,246,0.75)"; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(t.x + tr.range(-0.5, 0.5) * t.r, t.y + tr.range(-0.5, 0.5) * t.r, t.r * tr.range(0.12, 0.25), 0, 7); g.fill(); } }
    } else {
      if (theme.snow || theme.bare) {   // winter: bare branches from a trunk, a little snow in the forks
        g.strokeStyle = theme.bareColour ?? "#3a2e24"; g.lineCap = "round";
        const limb = (x, y, a, len, wd, depth) => { const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); if (depth > 0) for (let q = 0; q < 2 + (depth > 1 ? 1 : 0); q++) limb(x2, y2, a + tr.range(-0.7, 0.7), len * tr.range(0.5, 0.7), wd * 0.6, depth - 1); };
        const nb = tr.int(5, 7); for (let q = 0; q < nb; q++) limb(t.x, t.y, q / nb * Math.PI * 2 + tr.range(-0.3, 0.3), t.r * 0.45, 9, 2);
        g.fillStyle = theme.bareColour ?? "#3a2e24"; g.beginPath(); g.arc(t.x, t.y, 13, 0, 7); g.fill();
        if (theme.snow) { g.fillStyle = "rgba(238,242,246,0.8)"; for (let q = 0; q < 6; q++) { const a = tr() * 7, d = tr.range(0.1, 0.6) * t.r; g.beginPath(); g.arc(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, tr.range(5, 10), 0, 7); g.fill(); } }
        continue;
      }
      const base = tr.pick(theme.leafColours ?? ["#3d5a2a", "#46642e", "#365224"]);
      for (let q = 0; q < 6; q++) { const a = tr() * 7, d = tr.range(0, t.r * 0.4); g.fillStyle = base; g.beginPath(); g.arc(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, t.r * tr.range(0.5, 0.7), 0, 7); g.fill(); }
      g.fillStyle = theme.snow ? "rgba(235,240,245,0.55)" : "rgba(255,255,230,0.08)"; g.beginPath(); g.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.45, 0, 7); g.fill();
      g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 3; g.beginPath(); g.arc(t.x, t.y, t.r * 0.95, 0, 7); g.stroke();
    }
  }
  if (theme.tint) { g.globalCompositeOperation = "multiply"; g.fillStyle = theme.tint; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; }
  return c;
}
// every texture a theme may draw with, for the loader
function textureNames(theme) {
  const years = theme.age ? [theme.age.s.floods && theme.age.look.water, theme.age.s.roots && theme.age.look.roots] : [];
  if (!theme.outdoor) return [theme.rock, theme.floor, theme.floor2, theme.rim?.texture, theme.pillar?.texture, ...years].filter(Boolean);
  return [theme.ground, theme.ground2, theme.path, theme.squareFloor, theme.water, theme.terrain?.upperGround, theme.terrain?.pitGround, theme.terrain?.grassTexture, ...Object.values(theme.fieldTextures ?? {}), theme.ruinStone ?? ["code:dressed-wall"], ...(theme.roofs ?? []).map(r => r.texture)].filter(Boolean);
}

// ---------- textures made by code (seeded, tiling) ----------
function hexRgb(h) { const n = parseInt(String(h).replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas"); c.width = w; c.height = h; return c;
}
const TEX_SIZE = 512;   // px; at 100 px a square, a texture covers 5.12 squares before it repeats
function codeTexture(name, spec, seed) {
  const S = TEX_SIZE, c = makeCanvas(S, S), g = c.getContext("2d");
  const img = g.createImageData(S, S), d = img.data;
  const base = hexRgb(spec.color ?? "#555"), alt = hexRgb(spec.color2 ?? spec.color ?? "#444");
  const per = spec.scale ?? 16;                       // noise lattice cells across the tile
  const n1 = noise2(seed, per), n2 = noise2(seed ^ 0x1234, per * 4), n3 = noise2(seed ^ 0x5678, per);
  const blocks = spec.pattern;                        // flag, dressed, brick, planks, logs, none
  const bw = (spec.block ?? [100, 100])[0], bh = (spec.block ?? [100, 100])[1];
  const mortar = spec.mortar ?? 4, mcol = hexRgb(spec.mortarColor ?? "#1a1714");
  const rb = rng(seed ^ 0x777);
  const rows = Math.round(S / bh), tints = [];
  for (let k = 0; k < 4096; k++) tints.push(rb.range(-1, 1));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * per, v = y / S * per;
    let t = n1.fbm(u, v, 4);
    const fine = n2(x / S * per * 4, y / S * per * 4);
    let [R, G, B] = [lerp(base[0], alt[0], t), lerp(base[1], alt[1], t), lerp(base[2], alt[2], t)];
    let shade = 1 + (fine - 0.5) * (spec.grain ?? 0.25);
    if (spec.cracks) { const cr = Math.abs(n3.fbm(u * 1.5, v * 1.5, 3) - 0.5); if (cr < spec.cracks) shade *= 0.55 + cr / spec.cracks * 0.45; }
    if (spec.speckle && fine > 1 - spec.speckle) shade *= 1.25;
    if (blocks && blocks !== "none") {
      let row = Math.floor(y / bh) % rows, off = (blocks === "brick" || blocks === "dressed" || blocks === "planks") && row % 2 ? bw / 2 : 0;
      if (blocks === "flag") off = (row * 37) % bw;
      const bx = ((x + off) % S + S) % S, col = Math.floor(bx / bw);
      const lx = bx % bw, ly = y % bh;
      const edge = blocks === "planks" ? Math.min(ly, bh - ly) : Math.min(lx, bw - lx, ly, bh - ly);
      const tint = tints[(row * 64 + col) % 4096] * (spec.blockTint ?? 0.12);
      shade *= 1 + tint;
      if (blocks === "planks" && (lx < 2 || lx > bw - 2)) shade *= 0.6;
      if (edge < mortar) { const m = edge / mortar; R = lerp(mcol[0], R, m * m); G = lerp(mcol[1], G, m * m); B = lerp(mcol[2], B, m * m); }
      else if (edge < mortar + 3 && spec.bevel) shade *= 1 + spec.bevel;
      if (blocks === "logs") { const yy = (y % bh) / bh; shade *= 0.7 + 0.45 * Math.sin(Math.PI * yy); }
    }
    const k = (y * S + x) * 4;
    d[k] = clamp(R * shade, 0, 255); d[k + 1] = clamp(G * shade, 0, 255); d[k + 2] = clamp(B * shade, 0, 255); d[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

// ---------- the picture ----------
// tex(name) -> {img, scale} or null; made by the caller (Foundry loads art files; the preview passes
// stand-ins). Returns the canvas.
function smoothPath(loops, smooth) {
  const P = (typeof Path2D !== "undefined") ? new Path2D() : null;
  for (const l of loops) {
    if (!smooth || l.length < 4) { P.moveTo(l[0][0], l[0][1]); for (let k = 1; k < l.length; k++) P.lineTo(l[k][0], l[k][1]); P.closePath(); continue; }
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let m = mid(l[l.length - 1], l[0]); P.moveTo(m[0], m[1]);
    for (let k = 0; k < l.length; k++) { const q = l[k], n = mid(q, l[(k + 1) % l.length]); P.quadraticCurveTo(q[0], q[1], n[0], n[1]); }
    P.closePath();
  }
  return P;
}
function pattern(g, t, fallback) {
  if (!t) return fallback;
  const p = g.createPattern(t.img, "repeat");
  if (p && t.scale && t.scale !== 1 && p.setTransform && typeof DOMMatrix !== "undefined") p.setTransform(new DOMMatrix().scale(t.scale));
  return p ?? fallback;
}
function paint(made, tex) {
  ART = tex;
  if (made.outdoor) return paintOutdoor(made, tex);
  const { theme, W, H, loops } = made, k = made.k ?? 1;
  const c = makeCanvas(Math.round(W * k), Math.round(H * k)), g = c.getContext("2d");
  g.setTransform(k, 0, 0, k, 0, 0);
  const smooth = !(theme.straightness >= 0.8);
  const floorPath = smoothPath(loops, smooth);
  const rr = rng(made.seed ^ 0x31337);
  // rock
  g.fillStyle = pattern(g, tex(theme.rock), theme.rockColor ?? "#2b2724"); g.fillRect(0, 0, W, H);
  g.fillStyle = `rgba(0,0,0,${theme.rockDarken ?? 0.35})`; g.fillRect(0, 0, W, H);
  paintFilled(g, made, c, k);
  // the rim along every wall (only its outer half shows once the floor is drawn)
  const rim = theme.rim ?? {};
  if (rim.width) {
    g.save();
    g.lineJoin = "round"; g.lineCap = "round";
    g.strokeStyle = "rgba(0,0,0,0.55)"; g.lineWidth = rim.width * 2 + 26; g.stroke(floorPath);
    g.strokeStyle = pattern(g, tex(rim.texture), rim.color ?? "#55504a"); g.lineWidth = rim.width * 2; g.stroke(floorPath);
    if (rim.highlight) { g.strokeStyle = rim.highlight; g.lineWidth = Math.max(2, rim.width * 0.5); g.stroke(floorPath); }
    g.restore();
  }
  // burial niches in the rock behind crypt walls: a dark slot with a shrouded shape or bones on the shelf
  for (const n of made.features?.niches ?? []) {
    const r2 = rng(n.seed);
    g.save(); g.translate(n.x, n.y); g.rotate(Math.atan2(n.dy, n.dx) - Math.PI / 2);   // local +y points into the rock
    g.fillStyle = "rgba(0,0,0,0.6)"; g.fillRect(-n.w / 2 - 6, -4, n.w + 12, n.d + 10);
    g.fillStyle = theme.niches?.color ?? "#2b2a27"; g.fillRect(-n.w / 2, -4, n.w, n.d);
    g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(-n.w / 2, n.d * 0.55, n.w, n.d * 0.45 - 4);
    if (r2.chance(0.65)) { g.fillStyle = r2.pick(["#8f877a", "#7d766a", "#9a9282"]); g.beginPath(); g.ellipse(0, n.d * 0.42, n.w * 0.4, n.d * 0.26, 0, 0, 7); g.fill(); g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.ellipse(-n.w * 0.28, n.d * 0.42, n.w * 0.09, n.d * 0.2, 0, 0, 7); g.fill(); }
    else { g.strokeStyle = "#d6ccb4"; g.lineWidth = 4; for (let k = 0; k < 4; k++) { const a = r2() * 3, L2 = r2.range(10, 22), x = r2.range(-n.w / 3, n.w / 3), y = r2.range(n.d * 0.2, n.d * 0.7); g.beginPath(); g.moveTo(x - Math.cos(a) * L2, y - Math.sin(a) * L2); g.lineTo(x + Math.cos(a) * L2, y + Math.sin(a) * L2); g.stroke(); } }
    g.restore();
  }
  // floor
  g.save();
  g.clip(floorPath, "evenodd");
  g.fillStyle = pattern(g, tex(theme.floor), theme.floorColor ?? "#6b6258"); g.fillRect(0, 0, W, H);
  // patches of a second floor (damp, dirt) for variety
  if (theme.floor2) {
    const p2 = pattern(g, tex(theme.floor2), null);
    if (p2) {
      g.globalAlpha = theme.floor2Alpha ?? 0.5;
      const nzp = noise2(made.seed ^ 0x4444);
      const blob = makeCanvas(Math.ceil(W / 25), Math.ceil(H / 25)), bg = blob.getContext("2d"), id = bg.createImageData(blob.width, blob.height);
      for (let j = 0; j < blob.height; j++) for (let i = 0; i < blob.width; i++) { const v = nzp.fbm(i * 0.07, j * 0.07, 3); id.data[(j * blob.width + i) * 4 + 3] = v > 0.55 ? clamp((v - 0.55) * 1200, 0, 255) : 0; }
      bg.putImageData(id, 0, 0);
      const layer = makeCanvas(c.width, c.height), lg = layer.getContext("2d");
      lg.setTransform(k, 0, 0, k, 0, 0);
      lg.fillStyle = pattern(lg, tex(theme.floor2), null); lg.fillRect(0, 0, W, H);
      lg.globalCompositeOperation = "destination-in"; lg.imageSmoothingEnabled = true; lg.drawImage(blob, 0, 0, W, H);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(layer, 0, 0); g.restore();
      g.globalAlpha = 1;
    }
  }
  // inlay border in halls (plain geometric bands, never runes)
  if (theme.inlay) for (const o of made.rooms) if (o.form === "hall" || o.form === "rect") {
    if (o.w < 600 || o.h < 500) continue;
    g.strokeStyle = theme.inlay.color; g.lineWidth = theme.inlay.width ?? 8; g.globalAlpha = theme.inlay.alpha ?? 0.5;
    const ins = theme.inlay.inset ?? 100;
    g.strokeRect(o.cx - o.w / 2 + ins, o.cy - o.h / 2 + ins, o.w - 2 * ins, o.h - 2 * ins);
    if (theme.inlay.double) g.strokeRect(o.cx - o.w / 2 + ins + 22, o.cy - o.h / 2 + ins + 22, o.w - 2 * ins - 44, o.h - 2 * ins - 44);
    g.globalAlpha = 1;
  }
  // way-in steps for built places
  if (theme.wayStairs) {
    const sx = made.stub.x, w = (theme.corridor?.[0] ?? 2) * PX, y1 = H;
    for (let k = 0; k < 6; k++) { const y = y1 - 30 - k * 34; g.fillStyle = `rgba(0,0,0,${0.12 + k * 0.05})`; g.fillRect(sx - w / 2, y, w, 6); g.fillStyle = "rgba(255,255,255,0.06)"; g.fillRect(sx - w / 2, y + 6, w, 3); }
  }
  const fe = made.features ?? {};
  const runPath = u => { const p = new Path2D(); u.pts.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); return p; };
  // drains: a channel of foul water down the middle, edged with stone, a walkway each side
  if (fe.channels?.length) {
    const ch = theme.channel ?? {}, cw = (ch.w ?? 1.2) * PX;
    g.save(); g.lineCap = "round"; g.lineJoin = "round";
    const paths = fe.channels.map(runPath);
    g.strokeStyle = "rgba(0,0,0,0.5)"; g.lineWidth = cw + 0.5 * PX; for (const p of paths) g.stroke(p);
    g.strokeStyle = ch.edge ?? "#57504a"; g.lineWidth = cw + 0.3 * PX; for (const p of paths) g.stroke(p);
    g.strokeStyle = ch.color ?? "#26301f"; g.lineWidth = cw; for (const p of paths) g.stroke(p);
    g.strokeStyle = ch.sheen ?? "rgba(170,180,120,0.10)"; g.lineWidth = cw * 0.25; g.setLineDash([60, 90]); for (const p of paths) g.stroke(p);
    g.setLineDash([]); g.restore();
    for (const [x, y] of fe.sumps ?? []) {
      const R = cw * 0.75;
      g.fillStyle = "rgba(0,0,0,0.5)"; g.beginPath(); g.arc(x, y, R + 14, 0, 7); g.fill();
      g.fillStyle = ch.edge ?? "#57504a"; g.beginPath(); g.arc(x, y, R + 9, 0, 7); g.fill();
      g.fillStyle = "#0a0b08"; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
      g.save(); g.beginPath(); g.arc(x, y, R, 0, 7); g.clip(); g.strokeStyle = "#4a4a4e"; g.lineWidth = 6;
      for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(x + k * R / 3.5, y - R); g.lineTo(x + k * R / 3.5, y + R); g.stroke(); }
      g.restore();
    }
    for (const b of fe.bridges ?? []) {
      g.save(); g.translate(b.x * PX, b.y * PX); g.rotate(b.th);
      g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(-b.w / 2 * PX + 8, -b.len / 2 * PX + 10, b.w * PX, b.len * PX);
      g.fillStyle = ch.bridge ?? "#6e665b"; g.fillRect(-b.w / 2 * PX, -b.len / 2 * PX, b.w * PX, b.len * PX);
      g.strokeStyle = "rgba(0,0,0,0.4)"; g.lineWidth = 4; g.strokeRect(-b.w / 2 * PX + 2, -b.len / 2 * PX + 2, b.w * PX - 4, b.len * PX - 4);
      g.restore();
    }
  }
  // the traces of use: a worn track where people walk, soot round the fires
  if (theme.state !== "abandoned" && made.tracks?.length) {
    const wear = theme.wear ?? { alpha: 0.035, width: 110 };
    g.save(); g.lineCap = "round"; g.lineJoin = "round";
    for (let pass = 3; pass >= 1; pass--) {          // soft edges: three wide faint strokes
      g.strokeStyle = `rgba(0,0,0,${wear.alpha})`;
      for (const [a, b, corridor] of made.tracks) { g.lineWidth = (corridor ? 0.8 : 1) * wear.width * pass / 3; g.beginPath(); g.moveTo(a[0] * PX, a[1] * PX); g.lineTo(b[0] * PX, b[1] * PX); g.stroke(); }
    }
    g.restore();
  }
  for (const t of made.things ?? []) if (PIECES[t.t]?.fire && !t.cold) {
    const R = Math.max(t.w, t.h) * PX * 1.1, gr = g.createRadialGradient(t.x * PX, t.y * PX, 0, t.x * PX, t.y * PX, R);
    gr.addColorStop(0, "rgba(10,8,6,0.55)"); gr.addColorStop(1, "rgba(10,8,6,0)"); g.fillStyle = gr; g.fillRect(t.x * PX - R, t.y * PX - R, 2 * R, 2 * R);
  }
  made.grown = paintRoots(g, made, c, k, tex);
  // dressing
  for (const h of made.heaps ?? []) drawHeap(g, h, theme);
  for (const d of made.dressing) drawBit(g, d, theme);
  paintFloods(g, made, c, k, tex, false);
  // water
  for (const w of made.water ?? []) drawWater(g, w, theme);
  // furniture: flat things (rugs, painted circles) first
  const put = (made.things ?? []).slice().sort((a, b) => (PIECES[b.t]?.flat ? 1 : 0) - (PIECES[a.t]?.flat ? 1 : 0));
  const above = t => TALL.has(t.t) && (made.floods ?? []).some(f => f.deep && Math.abs(t.x * PX - f.x) < f.w / 2 && Math.abs(t.y * PX - f.y) < f.h / 2);   // it stands out of the water
  paintOld(g, c, k, theme, put.filter(t => theme.age && !t.squat && !above(t)));   // the squatters' own things are clean, and lie on top
  for (const t of put) if (!theme.age || t.squat) drawThing(g, t, theme);
  paintFloods(g, made, c, k, tex, true);
  for (const t of put.filter(above)) waterline(g, t);
  paintOld(g, c, k, theme, put.filter(above));
  // mine rails: sleepers, then two iron rails
  if (fe.rails?.length) {
    g.save(); g.lineCap = "butt"; g.lineJoin = "round";
    for (const u of fe.rails) {
      const gauge = 0.38 * PX;
      for (let k = 1; k < u.pts.length; k++) {
        const [x1, y1] = u.pts[k - 1], [x2, y2] = u.pts[k], L2 = Math.hypot(x2 - x1, y2 - y1); if (!L2) continue;
        const ux = (x2 - x1) / L2, uy = (y2 - y1) / L2;
        for (let d = 0; d < L2; d += 0.55 * PX) { const x = x1 + ux * d, y = y1 + uy * d; g.save(); g.translate(x, y); g.rotate(Math.atan2(uy, ux)); g.fillStyle = theme.colours?.wood2 ?? "#3e2a18"; g.fillRect(-8, -0.55 * PX, 16, 1.1 * PX); g.restore(); }
      }
      for (const s2 of [-1, 1]) {
        g.beginPath();
        u.pts.forEach((q, i) => { const a = u.pts[Math.max(0, i - 1)], b = u.pts[Math.min(u.pts.length - 1, i + 1)], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const nx2 = -(b[1] - a[1]) / L2, ny2 = (b[0] - a[0]) / L2; const x = q[0] + nx2 * gauge * s2, y = q[1] + ny2 * gauge * s2; i ? g.lineTo(x, y) : g.moveTo(x, y); });
        g.strokeStyle = "rgba(0,0,0,0.5)"; g.lineWidth = 10; g.stroke(); g.strokeStyle = theme.railColour ?? "#6c6862"; g.lineWidth = 6; g.stroke();
      }
    }
    g.restore();
  }
  // timber sets: a cap beam across the passage on two posts
  for (const t of fe.props ?? []) {
    g.save(); g.translate(t.x * PX, t.y * PX); g.rotate(t.th);
    const L2 = t.len * PX, b = 0.32 * PX;
    g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(-b / 2 + 8, -L2 / 2 + 10, b, L2);
    g.fillStyle = theme.colours?.wood ?? "#5a3e24"; g.fillRect(-b / 2, -L2 / 2, b, L2);
    g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 3; g.strokeRect(-b / 2 + 1.5, -L2 / 2 + 1.5, b - 3, L2 - 3);
    g.fillStyle = theme.colours?.wood2 ?? "#3a2816"; for (const s2 of [-1, 1]) g.fillRect(-b * 0.7, s2 * (L2 / 2 - 0.62 * PX) - b * 0.7, b * 1.4, b * 1.4);
    g.restore();
  }
  // shadow inside the walls, strongest at the wall
  g.lineJoin = "round";
  const sh = theme.shadow ?? { width: 70, alpha: 0.5 };
  for (let k = 6; k >= 1; k--) { g.strokeStyle = `rgba(0,0,0,${sh.alpha / 6})`; g.lineWidth = sh.width * k / 3; g.stroke(floorPath); }
  g.restore();
  paintBreaks(g, made, c, k);
  // pillar tops
  for (const h of made.holes) {
    const s = h.r * 2 + 10;
    g.save(); g.shadowColor = "rgba(0,0,0,0.7)"; g.shadowBlur = 28;
    g.fillStyle = pattern(g, tex(theme.pillar?.texture ?? theme.rim?.texture), theme.pillar?.color ?? "#6d665d");
    if (h.kind === "square") g.fillRect(h.x - s / 2, h.y - s / 2, s, s); else { g.beginPath(); g.arc(h.x, h.y, s / 2, 0, Math.PI * 2); g.fill(); }
    g.restore();
    g.strokeStyle = "rgba(255,255,255,0.12)"; g.lineWidth = 4;
    if (h.kind === "square") g.strokeRect(h.x - s / 2 + 8, h.y - s / 2 + 8, s - 16, s - 16); else { g.beginPath(); g.arc(h.x, h.y, s / 2 - 8, 0, Math.PI * 2); g.stroke(); }
  }
  // door frames: a stone or timber jamb at each end of a door, so doorways read at a glance
  for (const d of made.doors) {
    const [x1, y1, x2, y2] = d.c, L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    const jamb = theme.jamb ?? { color: "#2a2520", size: 26 };
    g.save(); g.shadowColor = "rgba(0,0,0,0.6)"; g.shadowBlur = 10; g.fillStyle = jamb.color;
    for (const [px, py] of [[x1 + ux * 6, y1 + uy * 6], [x2 - ux * 6, y2 - uy * 6]]) g.fillRect(px - jamb.size / 2, py - jamb.size / 2, jamb.size, jamb.size);
    g.restore();
    g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 10; g.beginPath(); g.moveTo(x1 + ux * 18, y1 + uy * 18); g.lineTo(x2 - ux * 18, y2 - uy * 18); g.stroke();
  }
  for (const d of made.rotten ?? []) drawRottenDoor(g, d, theme);
  // tint over everything
  if (theme.tint) { g.globalCompositeOperation = "multiply"; g.fillStyle = theme.tint; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; }
  if (theme.glow) for (const l of made.lights) {   // a soft glow baked under each light
    const gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, theme.glow.radius ?? 160);
    gr.addColorStop(0, theme.glow.color); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.globalCompositeOperation = "screen"; g.fillStyle = gr; g.fillRect(l.x - 400, l.y - 400, 800, 800); g.globalCompositeOperation = "source-over";
  }
  for (const op of made.openings ?? []) {   // where the sky gets in: a pale patch on the floor
    const rad = (op.config?.dim ?? 5) / 2 * 100 * 0.6;
    const gr = g.createRadialGradient(op.x, op.y, 0, op.x, op.y, rad);
    gr.addColorStop(0, "rgba(190,205,230,0.30)"); gr.addColorStop(1, "rgba(190,205,230,0)");
    g.globalCompositeOperation = "screen"; g.fillStyle = gr; g.fillRect(op.x - rad, op.y - rad, rad * 2, rad * 2); g.globalCompositeOperation = "source-over";
  }
  void rr;
  return c;
}
// ---- the years in the picture ----
// a texture laid through a soft mask the same size as the picture; the mask is drawn in the place's own units
function layMasked(g, c, k, made, fill, alpha, drawMask, wash) {
  const { W, H } = made, small = 10, m = makeCanvas(Math.ceil(W / small), Math.ceil(H / small)), mg = m.getContext("2d");
  mg.setTransform(1 / small, 0, 0, 1 / small, 0, 0); drawMask(mg);
  const layer = makeCanvas(c.width, c.height), lg = layer.getContext("2d");
  lg.setTransform(k, 0, 0, k, 0, 0); lg.fillStyle = fill(lg); lg.fillRect(0, 0, W, H); if (wash) { lg.fillStyle = wash; lg.fillRect(0, 0, W, H); }
  lg.globalCompositeOperation = "destination-in"; lg.imageSmoothingEnabled = true; lg.drawImage(m, 0, 0, W, H);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.drawImage(layer, 0, 0); g.restore();
}
const soft = (mg, x, y, rad, edge = 0.35) => { const gr = mg.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, "#000"); gr.addColorStop(edge, "rgba(0,0,0,0.85)"); gr.addColorStop(1, "rgba(0,0,0,0)"); mg.fillStyle = gr; mg.fillRect(x - rad, y - rad, 2 * rad, 2 * rad); };
// -> the words for what grew. Roots: the packs' root mat, browned, where it grows thick, and thick ones drawn out of the wall
function paintRoots(g, made, c, k, tex) {
  const look = made.theme.age?.look, t = made.growth?.length && look?.roots ? tex(look.roots) : null, words = [];
  if (made.growth?.length) {
    if (t?.img) layMasked(g, c, k, made, lg => pattern(lg, t, "#000"), look.rootsAlpha ?? 0.7, mg => { for (const p of made.growth) soft(mg, p.x, p.y, p.r * 0.8, 0.2); }, look.rootsWash ?? "rgba(52,34,18,0.62)");
    const pillar = ({ c: [x1, y1, x2, y2] }) => (made.holes ?? []).some(h => Math.hypot((x1 + x2) / 2 - h.x, (y1 + y2) / 2 - h.y) < h.r * 1.5), walls = made.walls.filter(w => !pillar(w));   // no root grows out of a pillar
    for (const p of made.growth) drawRoots(g, p, walls);
    words.push("roots through the walls");
  }
  const moss = made.theme.age ? (made.dressing ?? []).filter(d => d.kind === "moss") : [];
  if (moss.length) {   // a green skin on the stone, the mossy stones on top of it
    if (!made.outdoor) layMasked(g, c, k, made, () => look.mossColor ?? "#45572a", 0.6, mg => { for (const d of moss) { const r = rng(d.seed ^ 0x9055); for (let q = 0; q < 5; q++) soft(mg, d.x + r.range(-75, 75), d.y + r.range(-75, 75), r.range(28, 72), 0.25); } });
    words.push("moss on the stones");
  }
  return words;
}
// roots out of the nearest wall: three or four that taper, turn and fork
function drawRoots(g, p, walls) {
  const r = rng(hash(`root|${Math.round(p.x)}|${Math.round(p.y)}`)); let at = null, near = 260;
  for (const { c: [x1, y1, x2, y2] } of walls) { const ex = x2 - x1, ey = y2 - y1, u = clamp(((p.x - x1) * ex + (p.y - y1) * ey) / (ex * ex + ey * ey || 1), 0, 1), q = [x1 + ex * u, y1 + ey * u], d = Math.hypot(q[0] - p.x, q[1] - p.y); if (d < near) { near = d; at = { q, e: [ex, ey], u }; } }
  if (!at) return;
  const L = Math.hypot(...at.e) || 1, a0 = Math.atan2(p.y - at.q[1], p.x - at.q[0]), lines = [];
  const grow = (x, y, a, len, w, fork) => { const P = [[x, y, w]]; for (let d = 0; d < len; d += 13) { a += r.range(-0.34, 0.34); x += Math.cos(a) * 13; y += Math.sin(a) * 13; const e = w * (1 - d / len); P.push([x, y, Math.max(1.5, e)]); if (fork && d > 20 && r.chance(0.2)) grow(x, y, a + r.pick([-1, 1]) * r.range(0.5, 1), (len - d) * r.range(0.4, 0.8), e * 0.7, fork - 1); } lines.push(P); };
  for (let q = r.int(3, 4); q > 0; q--) { const o = clamp(r.range(-45, 45), -at.u * L, (1 - at.u) * L); grow(at.q[0] + at.e[0] / L * o, at.q[1] + at.e[1] / L * o, a0 + r.range(-0.6, 0.6), p.r * r.range(0.7, 1.25), r.range(7, 13), 2); }
  g.save(); g.lineCap = "round";
  for (const [dx, dy, add, colour] of [[4, 5, 2, "rgba(0,0,0,0.4)"], [0, 0, 1.5, "#22160c"], [0, 0, -1, "#5a4029"], [-1, -1.5, -5, "#80603f"]]) {
    g.strokeStyle = colour; for (const P of lines) for (let i = 1; i < P.length; i++) { const w = P[i][2] + add; if (w <= 0.5) continue; g.lineWidth = w; g.beginPath(); g.moveTo(P[i - 1][0] + dx, P[i - 1][1] + dy); g.lineTo(P[i][0] + dx, P[i][1] + dy); g.stroke(); }
  }
  g.restore();
}
// moss along the top of a broken wall
function drawMossOn(g, a, b, theme) {
  const r = rng(hash(`moss|${a}|${b}`)), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  g.save(); g.fillStyle = theme.age.look.mossColor ?? "#45572a";
  for (let q = Math.round(L / 9); q > 0; q--) { const u = r(), x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u), rad = r.range(5, 17); g.globalAlpha = r.range(0.25, 0.6); g.beginPath(); g.ellipse(x + r.range(-24, 24), y + r.range(-24, 24), rad, rad * r.range(0.5, 1), r() * 3, 0, 7); g.fill(); }
  g.restore();
}
// what reaches out of water to the waist
const TALL = new Set(["statue", "sarcophagus", "altar", "hearth", "forge", "shelf", "throne", "rack", "banner", "totem", "cage", "stall", "barricade"]);
// the water round the foot of a thing that stands in it
function waterline(g, t) {
  const W = t.w * PX, H = t.h * PX; g.save(); g.translate(t.x * PX, t.y * PX); g.rotate(t.th ?? 0);
  for (const [e, a] of [[9, 0.34], [22, 0.18], [37, 0.09]]) { g.strokeStyle = `rgba(196,214,206,${a})`; g.lineWidth = 3; g.beginPath(); if (W === H) g.arc(0, 0, W * 0.62 + e, 0, 7); else g.roundRect(-W / 2 - e, -H / 2 - e, W + 2 * e, H + 2 * e, e + 12); g.stroke(); }
  g.restore();
}
// standing water in a flooded room: under the furniture to the ankle, the floor plain to see; dark to the waist, over all
// that is lower. A few rings, so it reads as water where the pack's own surface did not load
function paintFloods(g, made, c, k, tex, deep) {
  const list = (made.floods ?? []).filter(f => f.deep === deep); if (!list.length) return;
  const look = made.theme.age.look, t = look.water ? tex(look.water) : null;
  const mask = mg => { for (const f of list) { mg.save(); mg.shadowColor = "#000"; mg.shadowBlur = 5; mg.fillStyle = "#000"; mg.fillRect(f.x - f.w / 2 - 30, f.y - f.h / 2 - 30, f.w + 60, f.h + 60); mg.restore(); } };
  layMasked(g, c, k, made, () => look.waterColor ?? "#1b2c29", deep ? 0.82 : 0.5, mask);
  if (t?.img) layMasked(g, c, k, made, lg => pattern(lg, t, "#000"), look.waterAlpha ?? 0.22, mask);   // the pack's surface has waves: faint, or still water looks like open sea
  g.save(); g.lineCap = "round";
  for (const f of list) {   // a few rings where the roof drips
    const r = rng(hash(`rings|${Math.round(f.x)}|${Math.round(f.y)}`));
    for (let q = Math.max(2, Math.round(f.w * f.h / PX / PX / 14)); q > 0; q--) {
      const x = f.x + r.range(-0.4, 0.4) * f.w, y = f.y + r.range(-0.4, 0.4) * f.h, R = r.range(12, 22);
      for (let n = r.int(2, 3); n > 0; n--) { g.strokeStyle = `rgba(196,214,206,${0.3 - n * 0.06})`; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, R * n, 0, 7); g.stroke(); }
    }
  }
  g.restore();
}
// rooms the years have filled in: where the room was, and the way to it, the rock is loose earth and broken stone. Soft at
// the edges, and under the rim, so it is ground and not a floor.
// -> the heaps that lead on to one: the room that lies straight ahead, if one does
function waysIn(made) {
  const rooms = made.filled ?? [];
  const ahead = (h, o) => { const c = Math.abs(Math.cos(h.th)), s = Math.abs(Math.sin(h.th)), dx = Math.abs(o.x - h.x), dy = Math.abs(o.y - h.y); return dx * s + dy * c < (o.w * s + o.h * c) / 2 && dx * c + dy * s < (o.w * c + o.h * s) / 2 + 5 * PX; };
  return (made.heaps ?? []).flatMap(h => { const o = rooms.find(o => ahead(h, o)); return o ? [[h, o]] : []; });
}
function paintFilled(g, made, c, k) {
  const rooms = made.filled ?? [], ways = waysIn(made); if (!rooms.length) return;
  const look = made.theme.age.look, blobs = mg => {
    for (const o of rooms) { const r = rng(o.seed), nx = Math.max(2, Math.round(o.w / 75)), ny = Math.max(2, Math.round(o.h / 75)); for (let q = 0; q < nx * ny; q++) soft(mg, o.x + ((q % nx + r.range(0.3, 0.7)) / nx - 0.5) * o.w * 0.94, o.y + ((Math.floor(q / nx) + r.range(0.3, 0.7)) / ny - 0.5) * o.h * 0.94, r.range(65, 105), 0.2); }
    for (const [h, o] of ways) for (let u = 0; u <= 1; u += 0.06) soft(mg, lerp(h.x, o.x, u), lerp(h.y, o.y, u), Math.max(60, h.w * 0.5), 0.2);
  };
  layMasked(g, c, k, made, () => look.earth ?? "#4b3f31", 0.62, blobs);
  for (const o of rooms) { const r = rng(o.seed ^ 0x57), n = Math.round(o.w * o.h / PX / PX * 3.2); for (let q = 0; q < n; q++) stoneBit(g, o.x + r.range(-0.46, 0.46) * o.w, o.y + r.range(-0.46, 0.46) * o.h, r.range(7, 26), r, IN_ROCK, made.theme); }
  for (const [h, o] of ways) { const r = rng(h.seed ^ 0x57), n = Math.round(Math.hypot(o.x - h.x, o.y - h.y) / 14); for (let q = 0; q < n; q++) { const u = r(); stoneBit(g, lerp(h.x, o.x, u) + r.range(-0.4, 0.4) * h.w, lerp(h.y, o.y, u) + r.range(-0.4, 0.4) * h.w, r.range(7, 24), r, IN_ROCK, made.theme); } }
}
// the wall between such a heap and the earth behind it has given way
function paintBreaks(g, made, c, k) {
  const ways = waysIn(made); if (!ways.length) return;
  const on = ([h, o], d, e) => { const along = Math.abs(Math.cos(h.th)) > 0.5, s = Math.sign(along ? o.x - h.x : o.y - h.y) || 1; return along ? [h.x + s * d, h.y + e] : [h.x + e, h.y + s * d]; };
  layMasked(g, c, k, made, () => made.theme.age.look.earth ?? "#4b3f31", 0.9, mg => { for (const w of ways) for (let d = 75; d <= 165; d += 18) for (const e of [-0.3, -0.1, 0.1, 0.3]) soft(mg, ...on(w, d, e * w[0].w), 46, 0.35); });
  for (const w of ways) { const r = rng(w[0].seed ^ 0xb4), n = Math.round(w[0].w / 6); for (let q = 0; q < n; q++) stoneBit(g, ...on(w, r.range(80, 165), r.range(-0.42, 0.42) * w[0].w), r.range(9, 30), r, 1, made.theme); const [x, y] = on(w, 72, 0); drawHeap(g, { ...w[0], x, y, w: w[0].w - 84 }, made.theme); }   // its own heap in the breach: the way stays shut
}
const IN_ROCK = 0.6, rockStones = new WeakMap();   // the light on a stone in the rock; a pack's stone with its dark wash, made once and not for every stone
const rockStone = img => { if (!rockStones.has(img)) rockStones.set(img, washed(img, `rgba(14,11,8,${1 - IN_ROCK})`)); return rockStones.get(img); };
// one broken stone: the packs' where given its theme; else its shadow, its body with an edge, its lit top. light: 1 in the open, IN_ROCK in the rock
function stoneBit(g, x, y, rad, r, light = 1, theme = null) {
  const art = theme && artPick(theme, "bit:rubble", Math.floor(r() * 1e9));
  if (art) { g.save(); g.translate(x, y); g.rotate(r() * 7); drawArt(g, light < 1 ? rockStone(art.img) : art.img, rad * 2.3, rad * 2.3); g.restore(); return; }
  const v = r.int(84, 124) * light, P = Array.from({ length: 7 }, (_, q) => { const a = q / 7 * Math.PI * 2, e = rad * r.range(0.74, 1.08); return [Math.cos(a) * e, Math.sin(a) * e]; });
  const trace = (k, dx, dy) => { g.beginPath(); P.forEach(([a, b], q) => q ? g.lineTo(x + a * k + dx, y + b * k + dy) : g.moveTo(x + a * k + dx, y + b * k + dy)); g.closePath(); };
  g.fillStyle = "rgba(0,0,0,0.45)"; trace(1, rad * 0.16, rad * 0.22); g.fill();
  g.fillStyle = `rgb(${Math.round(v + 7)},${Math.round(v)},${Math.round(v - 13 * light)})`; trace(1, 0, 0); g.fill(); g.strokeStyle = `rgba(18,14,10,${0.75 * light})`; g.lineWidth = Math.max(1.5, rad * 0.11); g.stroke();
  g.fillStyle = `rgba(255,246,222,${0.16 * light})`; trace(0.55, -rad * 0.16, -rad * 0.2); g.fill();
}
// a fallen roof: broken stone from wall to wall and higher in the middle, so the way reads as shut
function drawHeap(g, h, theme) {
  const r = rng(h.seed), half = h.w / 2 + 45;
  g.save(); g.translate(h.x, h.y); g.rotate(h.th);   // x along the passage, y across it
  g.save(); g.scale(1, half / 130); const gr = g.createRadialGradient(0, 0, 60, 0, 0, 185); gr.addColorStop(0, "rgba(16,12,8,0.85)"); gr.addColorStop(0.6, "rgba(16,12,8,0.6)"); gr.addColorStop(1, "rgba(16,12,8,0)"); g.fillStyle = gr; g.fillRect(-190, -190, 380, 380); g.restore();
  for (let q = Math.round(half * 2 / 8); q > 0; q--) stoneBit(g, r.range(-130, 130), r.range(-1, 1) * half, r.range(9, 24), r, 1, theme);
  if (artList(theme, "rubble").length && artPick(theme, "rubble", 0)) for (let n = Math.ceil(half * 2 / 120), q = 0; q < n; q++) {   // the packs' boulder piles, side by side
    const a = artPick(theme, "rubble", Math.floor(r() * 1e9)); g.save(); g.translate(r.range(-22, 22), lerp(-half + 45, half - 45, n > 1 ? q / (n - 1) : 0.5)); g.rotate(r() * 7); drawArt(g, a.img, 230, 230); g.restore();
  } else for (let q = Math.round(half * 2 / 11); q > 0; q--) { const y = r.range(-1, 1) * half, x = (r() + r() - 1) * 85; stoneBit(g, x, y, r.range(20, 46) * (1 - Math.abs(x) / 190), r); }
  g.restore();
}
// a shell of millennia ago: a grown-over hump. Many faint layers, each a little smaller and nearer the light, so the turf of
// the field runs on over it and no edge is hard; tufts on the slope, a stone or two through the turf
function drawMound(g, o, theme) {
  const r = rng(o.seed ^ 0x40d), N = 36, snow = theme.snow, a1 = o.seed % 7, a2 = o.seed % 5;
  const at = (a, k) => { const e = k * (1 + 0.06 * Math.sin(a * 2 + a1) + 0.04 * Math.sin(a * 3 + a2)); return [Math.cos(a) * o.w / 2 * e, Math.sin(a) * o.h / 2 * e]; };
  const path = k => smoothPath([Array.from({ length: N }, (_, q) => at(q / N * Math.PI * 2, k))], true), R = Math.min(o.w, o.h) / 2;
  g.save(); g.translate(o.cx, o.cy); g.rotate(o.th);
  const c = Math.cos(-o.th), s = Math.sin(-o.th), lx = (-0.7 * c + 0.7 * s) * R, ly = (-0.7 * s - 0.7 * c) * R;   // towards the light, in the mound's own turn
  const layers = (n, from, to, move, colour) => { mg.fillStyle = colour; for (let q = 0; q < n; q++) { const u = q / (n - 1); mg.save(); mg.translate(lx * move * u, ly * move * u); mg.fill(path(lerp(from, to, u))); mg.restore(); } };
  const E = Math.max(o.w, o.h) * 0.75, small = 12, m = makeCanvas(Math.ceil(2 * E / small), Math.ceil(2 * E / small)), mg = m.getContext("2d", { colorType: "float16" });   // laid small and drawn large: each layer runs into the next, or they show as rings. float16: 42 faint layers keep their green
  mg.setTransform(1 / small, 0, 0, 1 / small, E / small, E / small);
  mg.save(); mg.translate(-lx * 0.2, -ly * 0.2); layers(16, 1.16, 0.62, 0, snow ? "rgba(30,44,70,0.045)" : "rgba(8,12,2,0.06)"); mg.restore();   // its shadow, and the side away from the light
  layers(26, 1.0, 0.16, 0.42, snow ? "rgba(255,255,255,0.05)" : "rgba(200,204,112,0.036)");
  g.imageSmoothingEnabled = true; g.drawImage(m, -E, -E, m.width * small, m.height * small);
  g.lineCap = "round";
  for (let q = Math.round(o.w * o.h / 2600); q > 0; q--) {   // tufts
    const a = r() * Math.PI * 2, [x, y] = at(a, Math.sqrt(r()) * 0.94), lit = (x * lx + y * ly) > 0, n = r.int(2, 4);
    g.strokeStyle = snow ? "rgba(120,130,110,0.3)" : lit ? "rgba(206,208,124,0.26)" : "rgba(16,24,4,0.34)"; g.lineWidth = 2;
    for (let b = 0; b < n; b++) { const t = -Math.PI / 2 + r.range(-0.7, 0.7), l = r.range(8, 17); g.beginPath(); g.moveTo(x + b * 4, y); g.quadraticCurveTo(x + b * 4 + Math.cos(t) * l * 0.3, y + Math.sin(t) * l * 0.7, x + b * 4 + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); }
  }
  for (let q = r.int(3, 6); q > 0; q--) stoneBit(g, ...at(r() * 7, r.range(0.2, 0.9)), r.range(12, 26), r, 1, theme);
  g.restore();
}
// the years on wood and cloth: a grey-brown wash over what is there, and nothing beside it
const oldWood = theme => theme.age.look.oldWood?.[theme.age.wood - 1] ?? "rgba(86,76,62,0.5)";
function washed(img, colour) {
  const [w, h] = artSize(img), c = makeCanvas(w, h), g = c.getContext("2d");
  g.drawImage(img, 0, 0, w, h); g.globalCompositeOperation = "source-atop"; g.fillStyle = colour; g.fillRect(0, 0, w, h); return c;
}
function paintOld(g, c, k, theme, things) {
  if (!things.length) return;
  const layer = makeCanvas(c.width, c.height), lg = layer.getContext("2d");
  lg.setTransform(k, 0, 0, k, 0, 0); for (const t of things) drawThing(lg, t, theme);
  lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = "source-atop"; lg.globalAlpha = 0.75; lg.fillStyle = oldWood(theme); lg.fillRect(0, 0, c.width, c.height);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(layer, 0, 0); g.restore();
}
// a door rotten off its hinges: broken planks, the packs' splinters over them. A stone one: its slabs lie flat on the floor,
// cracked across. Either way in the gap, with nothing in the way, so nothing that looks like a heap
function drawRottenDoor(g, d, theme) {
  const [x1, y1, x2, y2] = d.c, L = Math.hypot(x2 - x1, y2 - y1) || 1, r = rng(d.seed), side = r.chance(0.5) ? 1 : -1;
  const jamb = theme.jamb ?? { color: "#2a2520", size: 26 }, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
  g.fillStyle = jamb.color; for (const [px, py] of [[x1 + ux * 6, y1 + uy * 6], [x2 - ux * 6, y2 - uy * 6]]) g.fillRect(px - jamb.size / 2, py - jamb.size / 2, jamb.size, jamb.size);
  g.save(); g.translate((x1 + x2) / 2, (y1 + y2) / 2); g.rotate(Math.atan2(uy, ux));
  if (d.stone) {
    const leaves = L > 240 ? 2 : 1, w = (L - 50) / leaves * 0.86, h = Math.min(190, Math.max(110, w * 0.7));
    for (let n = 0; n < leaves; n++) { g.save(); g.translate((n - (leaves - 1) / 2) * (L - 50) / leaves, side * (h / 2 + 12) * (leaves > 1 && r.chance(0.3) ? -1 : 1)); g.rotate(r.range(-0.14, 0.14)); drawSlab(g, w, h, theme, r); g.restore(); }
  } else {
    g.translate(0, side * 34); g.rotate(r.range(-0.35, 0.35));
    for (let q = 0; q < 4; q++) { const w = L * r.range(0.45, 0.8), h = r.range(11, 17); g.save(); g.translate(r.range(-0.12, 0.12) * L, -28 + q * 18); g.rotate(r.range(-0.3, 0.3)); g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(-w / 2 + 4, -h / 2 + 5, w, h); g.fillStyle = r.pick(["#5b3f26", "#4a331f", "#684a2e"]); g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = oldWood(theme); g.fillRect(-w / 2, -h / 2, w, h); g.restore(); }
    const a = artPick(theme, "rottenDoor", d.seed); if (a) drawArt(g, washed(a.img, oldWood(theme)), L * 0.95, L * 0.95);
  }
  g.restore();
}
// one leaf of a stone door, flat on the floor in two or three pieces: thin shadow, a cut border, a crack between them
function drawSlab(g, w, h, theme, r) {
  const cuts = [-w / 2, ...(w > 170 ? [r.range(-0.24, -0.1) * w, r.range(0.12, 0.26) * w] : [r.range(-0.12, 0.12) * w]), w / 2], lean = r.range(-0.12, 0.12) * w;
  for (let q = 0; q + 1 < cuts.length; q++) {
    const a = cuts[q], b = cuts[q + 1], la = q ? lean : 0, lb = q + 2 < cuts.length ? lean : 0, P = [[a + la, -h / 2], [b + lb, -h / 2], [b - lb, h / 2], [a - la, h / 2]], trace = () => { g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
    g.save(); g.translate((a + b) * 0.03, r.range(-7, 7)); g.rotate(r.range(-0.05, 0.05));
    g.save(); g.translate(5, 7); g.fillStyle = "rgba(0,0,0,0.5)"; trace(); g.fill(); g.restore();
    const v = r.range(0.94, 1.06), [cr, cg, cb] = hexRgb(theme.pillar?.color ?? theme.rim?.color ?? "#7d766b"); g.fillStyle = `rgb(${Math.round(cr * v)},${Math.round(cg * v)},${Math.round(cb * v)})`; trace(); g.fill();
    g.save(); trace(); g.clip(); g.strokeStyle = "rgba(0,0,0,0.3)"; g.lineWidth = 5; g.strokeRect(-w / 2 + 17, -h / 2 + 17, w - 34, h - 34); g.strokeStyle = "rgba(255,250,235,0.14)"; g.lineWidth = 3; g.strokeRect(-w / 2 + 21, -h / 2 + 21, w - 42, h - 42); g.restore();
    g.strokeStyle = "rgba(0,0,0,0.55)"; g.lineWidth = 3; trace(); g.stroke();
    g.restore();
  }
  for (let q = 0; q < 6; q++) stoneBit(g, r.range(-0.55, 0.55) * w, r.range(-0.6, 0.6) * h, r.range(4, 10), r);
}
function drawBit(g, d, theme) {
  const r = rng(d.seed), s = d.s * (theme.bitScale ?? 1.6);
  g.save(); g.translate(d.x, d.y); g.rotate(d.a);
  const bitArt = artPick(theme, "bit:" + d.kind, d.seed);
  if (bitArt) { const e = (theme.artFit?.["bit:" + d.kind]?.each ?? 0.9) * s / 1.6 * PX; drawArt(g, d.kind === "moss" && theme.age ? washed(bitArt.img, theme.age.look.mossWash ?? "rgba(62,80,36,0.55)") : bitArt.img, e, e); g.restore(); return; }
  const col = theme.bits?.[d.kind] ?? {};
  switch (d.kind) {
    case "rubble": {
      const n = r.int(3, 7);
      for (let k = 0; k < n; k++) {
        const x = r.range(-28, 28) * s, y = r.range(-22, 22) * s, rad = r.range(5, 15) * s;
        g.fillStyle = "rgba(0,0,0,0.45)"; poly(g, x + 4, y + 5, rad, r); g.fill();
        { const v = r.int(78, 118); g.fillStyle = col.color ?? `rgb(${v + 6},${v + 2},${v - 6})`; } poly(g, x, y, rad, r); g.fill();
        g.fillStyle = "rgba(255,255,255,0.10)"; poly(g, x - rad * 0.2, y - rad * 0.25, rad * 0.5, r); g.fill();
      }
      break;
    }
    case "stalagmite": {
      const rad = r.range(10, 22) * s;
      const gr = g.createRadialGradient(-rad * 0.3, -rad * 0.3, 1, 0, 0, rad);
      gr.addColorStop(0, col.light ?? "#9a9184"); gr.addColorStop(1, col.dark ?? "#3b3631");
      g.fillStyle = "rgba(0,0,0,0.5)"; g.beginPath(); g.ellipse(6, 7, rad, rad * 0.9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = gr; poly(g, 0, 0, rad, r); g.fill();
      break;
    }
    case "bones": {
      g.strokeStyle = col.color ?? "#d8d0bc"; g.lineCap = "round";
      const n = r.int(2, 5);
      for (let k = 0; k < n; k++) {
        const x = r.range(-20, 20) * s, y = r.range(-16, 16) * s, L = r.range(10, 26) * s, a = r() * Math.PI;
        g.lineWidth = r.range(2.5, 4.5) * s; g.beginPath(); g.moveTo(x - Math.cos(a) * L / 2, y - Math.sin(a) * L / 2); g.lineTo(x + Math.cos(a) * L / 2, y + Math.sin(a) * L / 2); g.stroke();
        g.fillStyle = col.color ?? "#d8d0bc";
        for (const e of [-1, 1]) { g.beginPath(); g.arc(x + e * Math.cos(a) * L / 2, y + e * Math.sin(a) * L / 2, g.lineWidth * 0.8, 0, Math.PI * 2); g.fill(); }
      }
      if (r.chance(0.35)) { g.fillStyle = col.color ?? "#d8d0bc"; g.beginPath(); g.ellipse(0, 0, 8 * s, 7 * s, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = "rgba(0,0,0,0.6)"; g.beginPath(); g.arc(-3 * s, -1 * s, 1.8 * s, 0, 7); g.arc(3 * s, -1 * s, 1.8 * s, 0, 7); g.fill(); }
      break;
    }
    case "filth": {
      g.fillStyle = col.color ?? "rgba(40,30,12,0.45)";
      for (let k = 0; k < r.int(3, 6); k++) { g.beginPath(); g.ellipse(r.range(-30, 30) * s, r.range(-20, 20) * s, r.range(8, 26) * s, r.range(5, 16) * s, r() * 3, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case "scrap": {
      for (let k = 0; k < r.int(2, 5); k++) {
        g.fillStyle = r.pick(col.colors ?? ["#6a4a2a", "#7a3d1c", "#4b4b48", "#5a3b22"]);
        g.save(); g.translate(r.range(-20, 20) * s, r.range(-16, 16) * s); g.rotate(r() * 3);
        g.fillRect(-r.range(4, 14) * s, -r.range(1.5, 4) * s, r.range(8, 28) * s, r.range(3, 8) * s); g.restore();
      }
      break;
    }
    case "puddle": {
      g.fillStyle = col.color ?? "rgba(14,18,20,0.45)";
      poly(g, 0, 0, r.range(22, 45) * s, r); g.fill();
      g.fillStyle = "rgba(14,18,20,0.35)"; poly(g, r.range(-20, 20) * s, r.range(-12, 12) * s, r.range(14, 30) * s, r); g.fill();
      g.strokeStyle = "rgba(160,190,210,0.12)"; g.lineWidth = 3; g.stroke();
      break;
    }
    case "fungus": {
      for (let k = 0; k < r.int(4, 9); k++) {
        const x = r.range(-18, 18) * s, y = r.range(-14, 14) * s, rad = r.range(3, 8) * s;
        g.fillStyle = col.color ?? "#b9d6a8"; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
        g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.arc(x + rad * 0.2, y + rad * 0.2, rad * 0.4, 0, Math.PI * 2); g.fill();
      }
      break;
    }
    case "web": {
      g.strokeStyle = col.color ?? "rgba(230,230,230,0.35)"; g.lineWidth = 1.5;
      for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 40 * s, Math.sin(a) * 40 * s); g.stroke(); }
      for (let ring = 1; ring <= 3; ring++) { g.beginPath(); for (let k = 0; k <= 7; k++) { const a = k / 7 * Math.PI * 2, rr = ring * 12 * s; k ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); }
      break;
    }
    case "dust": {
      const colour = col.color ?? "rgba(190,180,160,0.10)";   // thickest in the middle and nothing at the rim, so no edge shows
      g.scale(r.range(36, 84) * s, r.range(24, 54) * s);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, colour); gr.addColorStop(0.4, colour); gr.addColorStop(1, colour.replace(/[\d.]+\)$/, "0)"));
      g.fillStyle = gr; g.fillRect(-1, -1, 2, 2);
      break;
    }
  }
  g.restore();
}
function drawWater(g, w, theme) {
  const r = rng(w.seed), n = 28, pts = [];
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, q = 1 + (r() - 0.5) * 0.18; pts.push([w.x + Math.cos(a) * w.rx * q, w.y + Math.sin(a) * w.ry * q]); }
  const path = new Path2D();
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let m = mid(pts[n - 1], pts[0]); path.moveTo(m[0], m[1]);
  for (let k = 0; k < n; k++) { const q = pts[k], nn = mid(q, pts[(k + 1) % n]); path.quadraticCurveTo(q[0], q[1], nn[0], nn[1]); }
  path.closePath();
  const wc = theme.water ?? { deep: "#0d1a1f", shallow: "#2a4148", edge: "rgba(200,220,220,0.18)" };
  g.save();
  g.lineJoin = "round"; g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 34; g.stroke(path);
  const gr = g.createRadialGradient(w.x, w.y, 0, w.x, w.y, Math.max(w.rx, w.ry));
  gr.addColorStop(0, wc.deep); gr.addColorStop(0.75, wc.shallow); gr.addColorStop(1, wc.shallow);
  g.fillStyle = gr; g.fill(path);
  g.clip(path);
  g.strokeStyle = "rgba(170,200,205,0.08)"; g.lineWidth = 3;
  for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(w.x + r.range(-0.5, 0.5) * w.rx, w.y + r.range(-0.5, 0.5) * w.ry, r.range(20, 70), r.range(6, 18), 0, 0, Math.PI * 2); g.stroke(); }
  g.restore();
  g.strokeStyle = wc.edge; g.lineWidth = 5; g.stroke(path);
}
function poly(g, x, y, rad, r) {
  const n = r.int(5, 8); g.beginPath();
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, q = rad * r.range(0.7, 1.15); k ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath();
}

// a texture name from the theme: "fa:<path under Data>" or "code:<name in themes.textures>"
function textureSource(themes, name) {
  if (!name) return null;
  const list = Array.isArray(name) ? name : [name];
  return list.map(n => {
    const s = String(n);
    if (s.startsWith("code:")) { const spec = themes.textures?.[s.slice(5)]; return spec ? { code: s.slice(5), spec } : null; }
    if (s.startsWith("fa:") || s.startsWith("file:")) return { file: s.replace(/^(fa|file):/, ""), scale: themes.fileScale ?? 0.5 };
    return null;
  }).filter(Boolean);
}

// ---------- marks for the placement engine (token placement, 2026-11-26, brief briefs/token-placement.md) ----------
// What a made place holds, for scene-maker.js to keep in the scene's record: every piece that is not flat as a solid
// (nobody stands on it), every room or building named at its middle, and what people do at a piece (a table's seats,
// a bed, a hearth, a forge, an altar) so the engine makes stand spots there. In picture pixels before the scale k.
const SPOT_OF = { bed: "bed", bunk: "bed", pallet: "bed", bedroll: "bed", heap: "bed", longtable: "seat", table: "seat", hearth: "hearth",
  firepit: "hearth", forge: "forge", altar: "altar", cauldron: "stove", desk: "seat" };
function marksOf(made) {
  const round = v => Math.round(v);
  const solid = [];
  for (const t of made.things ?? []) {
    const P = PIECES[t.t]; if (!P || P.flat) continue;
    const s = { box: [round(t.x * PX), round(t.y * PX), round(t.w * PX), round(t.h * PX), round((t.th ?? 0) * 180 / Math.PI)], name: P.label };
    if (SPOT_OF[t.t] && !t.broken) s.spot = SPOT_OF[t.t];
    solid.push(s);
  }
  for (const t of made.trees ?? []) if (t.r) solid.push({ box: [round(t.x), round(t.y), round(t.r * 0.6), round(t.r * 0.6), 0], name: "a tree" });
  const rooms = (made.rooms?.length ? made.rooms : (made.buildings ?? []).filter(o => !o.open))
    .filter(o => o.name && o.cx != null).map(o => ({ name: o.name, at: [round(o.cx), round(o.cy)] }));
  return { rooms, solid, areas: [], spots: [] };
}

const api = { OPENING, openingsOf, marksOf, textureNames, artNames, PX, CELL, MAX_W, MAX_H, MAX_ROOMS, MAX_WALLS, SIZE, PIECES, hash, rng, noise2, themeOf, typeOf, planOf, layout, layoutWithRetry, make, describe, paint, codeTexture, textureSource, makeCanvas };
if (typeof module !== "undefined" && module.exports) module.exports = api;
else root.SceneMakerDungeon = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
