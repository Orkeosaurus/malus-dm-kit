// ---------- outdoor places: villages, farms, camps, clearings, roads, riverbanks, ruins ----------
// The land decides the ground, the roofs, the trees and the snow (Kislev: snow by default, log walls,
// palisades). Buildings are roofed footprints with walls and a door; their insides stay words or
// `build`. Trees and water are drawn only. Nobody is placed: the party arrives at the way in.
const OUT_SIZE = {
  village: { small: [38, 30], medium: [50, 38], large: [62, 48] }, farm: { small: [32, 26], medium: [40, 32], large: [50, 40] },
  camp: { small: [28, 24], medium: [34, 28], large: [42, 34] }, clearing: { small: [26, 24], medium: [32, 28], large: [40, 34] },
  road: { small: [34, 22], medium: [44, 26], large: [56, 32] }, riverbank: { small: [32, 26], medium: [40, 30], large: [50, 36] },
  ruin: { small: [32, 26], medium: [38, 30], large: [46, 36] }
};
const obbCorners = b => { const c = Math.cos(b.th), s = Math.sin(b.th), hw = b.w / 2, hh = b.h / 2;
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [b.cx + x * c - y * s, b.cy + x * s + y * c]); };
const inObb = (b, x, y, pad = 0) => { const c = Math.cos(b.th), s = Math.sin(b.th), dx = x - b.cx, dy = y - b.cy;
  return Math.abs(dx * c + dy * s) <= b.w / 2 + pad && Math.abs(-dx * s + dy * c) <= b.h / 2 + pad; };
function segDist(px, py, a, b) { const vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1, t = clamp(((px - a[0]) * vx + (py - a[1]) * vy) / L2, 0, 1); return Math.hypot(px - a[0] - t * vx, py - a[1] - t * vy); }
function lineDist(px, py, pts) { let d = 1e9; for (let k = 1; k < pts.length; k++) d = Math.min(d, segDist(px, py, pts[k - 1], pts[k])); return d; }
function polyAt(pts, d) { const u = { pts, ws: pts.map(() => 0) }; return along(u, d); }
function polyLen(pts) { let s = 0; for (let k = 1; k < pts.length; k++) s += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); return s; }

function outdoorTheme(themes, req, K, kind) {
  const notes = [], lands = themes.lands ?? {};
  let land = lc(req.land) || lc(themes.defaultLand) || "reikland";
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
  const state = lc(req.state) || K.state || "in use";
  if (t.states?.[state]) t = mergeDeep(t, t.states[state]);
  t.looks = [BYrow.huts ? null : K.kindLooks, (K.camp || K.houses === false || BYrow.huts) ? (LND.outdoor?.groundLooks ?? LND.outdoor?.landLooks) : LND.outdoor?.landLooks, BYrow.makerLooks].filter(Boolean).join("; ");
  const P = themes.purposes ?? {};
  let purposeName = lc(req.purpose) || lc(BYrow.purposes?.[kind]) || lc(K.purpose) || null;
  if (purposeName === "none") purposeName = null;
  if (purposeName && !P[purposeName]) { notes.push(`no purpose "${req.purpose}"`); purposeName = lc(K.purpose) || null; }
  const programme = purposeName ? P[purposeName] : null;
  const allRoles = Object.values(P).filter(p => p && p.roles).flatMap(p => p.roles).filter(R => !R.entry);
  return { ...t, outdoor: true, kind, by, landName: land, season, snow, state, notes, purposeName, programme, allRoles, furnish: themes.furnish ?? {}, squat: null, art: mergeDeep(themes.art ?? {}, t.art ?? {}), artFit: mergeDeep(themes.artFit ?? {}, t.artFit ?? {}) };
}

function makeOutdoor(themes, req, K, kind) {
  const theme = outdoorTheme(themes, req, K, kind);
  const seed = req.seed != null ? (Number(req.seed) >>> 0) : hash(`${lc(req.place)}|${kind}|${theme.by}`);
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
    return { name: x.name, use: g.use ?? R.use ?? null, role: R.role ?? "building", form: g.form ?? (R.form === "ruin" ? "ruin" : theme.huts ? "hut" : theme.camp ? "tent" : (R.form && R.form !== "open" ? R.form : "building")), added: x.added,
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
  if (theme.road !== false) {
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
      if (theme.camp && !loose) {   // around the fire, door to it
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
      if (cells.some(k => occ[k])) continue;
      best = { b, cells };
    }
    if (!best) { left.push(o.name); continue; }
    for (const k of cellsOf(best.b, 0.6)) occ[k] = 4;
    Object.assign(o, best.b);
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
    if (o.form === "hut") {
      const N = 10, ring = [];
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
  const ruins = [];
  if (theme.ruinWalls) {
    // the shells of old buildings: broken wall runs with gaps, rubble along them
    for (const o of placed.filter(o => o.form === "ruin")) {
      const cs = obbCorners(o);
      for (let k = 0; k < 4; k++) {
        const a = cs[k], b = cs[(k + 1) % 4], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L2 / 1.5));
        for (let s = 0; s < n; s++) {
          if (r.chance(theme.ruinWalls.gaps ?? 0.35)) continue;
          const p = [lerp(a[0], b[0], s / n), lerp(a[1], b[1], s / n)], q = [lerp(a[0], b[0], (s + 1) / n), lerp(a[1], b[1], (s + 1) / n)];
          ruins.push({ a: p, b: q, h: r.range(0.4, 1) }); walls.push(ws([p[0], p[1], q[0], q[1]]));
        }
      }
    }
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
    trees.push({ x, y, r: rad, kind: r.chance(td.pine ?? 0) ? "pine" : "broad", seed: Math.floor(r() * 1e9) });
  }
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
  for (const it of theme.scatterThings ?? []) { if (it.chance != null && !r.chance(it.chance)) continue; const n = Array.isArray(it.n) ? r.int(it.n[0], it.n[1]) : (it.n ?? 1); for (let c = 0; c < n; c++) putNear(it.t, r.range(3, Wsq - 3), r.range(3, Hsq - 4), null, 30, 1); }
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
  const W = Wsq * PX, H = Hsq * PX;
  const pps = Math.min(PX, Math.floor(Math.sqrt(MAX_PICTURE / (Wsq * Hsq)))), k = pps / PX;
  const P2 = p => [p[0] * PX, p[1] * PX];
  const plan = { rooms: placed.map(o => ({ ...o, i: 0, cx: o.cx, cy: o.cy })), left, links: [], exits: [], pg };
  animateFires(lights, things, theme);
  return {
    outdoor: true, theme, seed, tries: 1, plan, W, H, k, pps, walls, doors, lights, spots, way, outs, things, square,
    buildings: placed.map(o => ({ name: o.name, role: o.role, form: o.form, cx: o.cx * PX, cy: o.cy * PX, w: o.w * PX, h: o.h * PX, th: o.th, front: o.front, seed: hash(o.name) ^ seed, door: o.door ? { m: P2(o.door.m), n: o.door.n, ...(o.door.flap ? { a: P2(o.door.a), b: P2(o.door.b), flap: true } : {}) } : null, ...(o.ring ? { ring: o.ring.map(P2) } : {}) })),
    road: road.map(P2), roadW: roadW * PX, lanes: lanes.map(l => ({ pts: l.pts.map(P2), w: l.w * PX })), paths: paths.map(p => ({ pts: p.pts.map(P2), w: p.w * PX })),
    river: river ? { pts: river.pts.map(P2), w: river.w * PX } : null, trees: trees.map(t => ({ ...t, x: t.x * PX, y: t.y * PX, r: t.r * PX })),
    fences: fences.map(f => ({ kind: f.kind, segs: f.segs.map(([a, b]) => [P2(a), P2(b)]) })), fields: fields.map(f => ({ ...f, cx: f.cx * PX, cy: f.cy * PX, w: f.w * PX, h: f.h * PX })),
    ruins: ruins.map(s => ({ a: P2(s.a), b: P2(s.b), h: s.h })), squareDraw: square ? { x: square.x * PX, y: square.y * PX, r: square.r * PX } : null,
    features: {}, dressing: [], holes: [], rooms: [], water: []
  };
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
    if (o.open) bits.push("open-sided"); else if (o.form === "ruin") bits.push("broken walls, open to the sky"); else if (o.form === "hut" && facing) bits.push(`hide flap on the ${facing} side`); else if (facing) bits.push(`door on the ${facing} side`);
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
    `Made "${req.place}" (${theme.purposeName && theme.purposeName !== theme.kind ? theme.purposeName + ", " : ""}${theme.kind}, ${theme.landName}, ${theme.season}${theme.snow ? ", snow" : ""}${theme.state !== "in use" ? `, ${theme.state}` : ""}). ${n ? `${n} ${word}${n === 1 ? "" : "s"}, ` : ""}${Math.round(W / PX)} x ${Math.round(H / PX)} squares${secs != null ? `, ${secs.toFixed(1)} s` : ""}.`,
    `Way in: ${made.way.name} (${theme.roadAcross ? "west" : "south"}).${made.outs?.length ? ` Other ways out: ${made.outs.join(", ")}.` : ""}`,
    ...(n ? [`${theme.hutWord ? theme.hutWord[0].toUpperCase() + theme.hutWord.slice(1) + "s" : theme.camp ? "Tents" : "Buildings"} (insides are words, or \`build\` in a break):`] : []), ...plan.rooms.map(bld),
    ...(sq ? [`- ${sq.name}: ${sq.use}${sq.things?.length ? `; ${sq.things.join(", ")}` : ""}`] : []),
    ...(plan.left?.length ? [`Left out for room on the map: ${plan.left.join(", ")}.`] : []),
    `Looks: ${theme.looks ?? theme.kind}${theme.snow && theme.snowWords ? `; ${theme.snowWords}` : ""}.`,
    `${walls.length ? `${walls.length} walls` : "No walls"}${doors.length ? `, ${doors.length} doors (closed)` : ""}${lights.length ? `, ${lights.length} fire${lights.length === 1 ? "" : "s"} lit` : ""}. Trees, water and fields are drawn only. Daylight follows the hour. Nobody is placed: cast only those the story has put here.`
  ];
  if (theme.notes?.length) lines.push(`Notes: ${theme.notes.join("; ")}`);
  return lines.join("\n");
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
    if (bd.form !== "hut" && !(bd.form === "tent" && artPick(theme, "tent", bd.seed))) { g.fillStyle = "rgba(0,0,0,0.42)"; g.fillRect(-w / 2 + 22, -h / 2 + 30, w, h); }
    if (bd.form === "ruin") { g.restore(); continue; }
    // a pre-made tent (cloth for people, hides for greenskins) when one is in the art: its way in faces the door
    const tentKey = bd.form === "hut" ? "hut" : bd.form === "tent" ? "tent" : null, tent = tentKey && artPick(theme, tentKey, bd.seed);
    if (tent) {
      g.restore(); g.save(); g.translate(bd.cx, bd.cy);
      const n = bd.door?.n ?? [0, 1]; g.rotate(Math.atan2(n[1], n[0]) - Math.PI / 2 + (theme.tentFacing ?? 0));
      const s2 = Math.max(bd.w, bd.h) * (theme.artFit?.[tentKey]?.fit ?? 1.1);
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
  if (!theme.outdoor) return [theme.rock, theme.floor, theme.floor2, theme.rim?.texture, theme.pillar?.texture].filter(Boolean);
  return [theme.ground, theme.ground2, theme.path, theme.squareFloor, theme.water, ...Object.values(theme.fieldTextures ?? {}), theme.ruinStone ?? ["code:dressed-wall"], ...(theme.roofs ?? []).map(r => r.texture)].filter(Boolean);
}

