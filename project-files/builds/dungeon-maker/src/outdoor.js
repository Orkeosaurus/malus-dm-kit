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

function outdoorTheme(themes, req, K, kind) {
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
  const ruins = [];
  if (theme.ruinWalls) {
    // the shells of old buildings: broken wall runs with gaps, rubble along them
    for (const o of placed.filter(o => o.form === "ruin")) {
      if (/tower/.test(o.role ?? "")) {   // a tower's stump is round: a broken ring of wall
        const N = 14, ring = []; o.round = true;
        for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, x = Math.cos(a) * o.w / 2, y = Math.sin(a) * o.w / 2; ring.push([o.cx + x, o.cy + y]); }
        const gate = r.int(0, N - 1);
        for (let k = 0; k < N; k++) { if (k === gate || (k !== (gate + 1) % N && r.chance((theme.ruinWalls.gaps ?? 0.35) * 0.6))) continue; const p = ring[k], q = ring[(k + 1) % N]; ruins.push({ a: p, b: q, h: 1, round: true }); walls.push(ws([p[0], p[1], q[0], q[1]])); }
        continue;
      }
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
    if (terrain && terrain.L[Math.min(gy - 1, j) * gx + Math.min(gx - 1, i)] > (theme.terrain.treeMax ?? 99)) continue;   // above the tree line
    trees.push({ x, y, r: rad, kind: r.chance(td.pine ?? 0) ? "pine" : "broad", seed: Math.floor(r() * 1e9) });
    for (let dj = -Math.ceil(rad * G); dj <= Math.ceil(rad * G); dj++) for (let di = -Math.ceil(rad * G); di <= Math.ceil(rad * G); di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= gx || jj >= gy || Math.hypot(di, dj) / G > rad * 0.85) continue; if (!occ[jj * gx + ii]) occ[jj * gx + ii] = 10; }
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
    buildings: placed.map(o => ({ name: o.name, role: o.role, form: o.form, open: !!o.open, round: !!o.round, wheel: o.wheel ? { c: P2(o.wheel.c), th: o.wheel.th } : null, cx: o.cx * PX, cy: o.cy * PX, w: o.w * PX, h: o.h * PX, th: o.th, front: o.front, seed: hash(o.name) ^ seed, door: o.door ? { m: P2(o.door.m), n: o.door.n, ...(o.door.flap ? { a: P2(o.door.a), b: P2(o.door.b), flap: true } : {}) } : null, ...(o.ring ? { ring: o.ring.map(P2) } : {}) })),
    road: road.map(P2), roadW: roadW * PX, lanes: lanes.map(l => ({ pts: l.pts.map(P2), w: l.w * PX })), paths: paths.map(p => ({ pts: p.pts.map(P2), w: p.w * PX })),
    river: river ? { pts: river.pts.map(P2), w: river.w * PX } : null, trees: trees.map(t => ({ ...t, x: t.x * PX, y: t.y * PX, r: t.r * PX })),
    fences: fences.map(f => ({ kind: f.kind, segs: f.segs.map(([a, b]) => [P2(a), P2(b)]) })), fields: fields.map(f => ({ ...f, cx: f.cx * PX, cy: f.cy * PX, w: f.w * PX, h: f.h * PX })),
    ruins: ruins.map(s => ({ a: P2(s.a), b: P2(s.b), h: s.h, round: !!s.round })), squareDraw: square ? { x: square.x * PX, y: square.y * PX, r: square.r * PX } : null,
    terrain: terrain ? { L: terrain.L, gx: terrain.gx, gy: terrain.gy, G: terrain.G, maxL: terrain.maxL, base: terrain.base, runs: terrain.runs.map(run => ({ ...run, pts: run.pts.map(P2) })) } : null, ground,
    grass: grass.map(o => ({ x: o.x * PX, y: o.y * PX, r: o.r * PX, seed: o.seed })),
    features: {}, dressing: [], holes: [], rooms: [], water: []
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
    if (o.open) bits.push("open-sided"); else if (o.form === "ruin") bits.push(o.round ? "a round stump of wall, open to the sky" : "broken walls, open to the sky");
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
    `Made "${req.place}" (${theme.purposeName && theme.purposeName !== theme.kind ? theme.purposeName + ", " : ""}${theme.kind}, ${theme.landName}, ${theme.season}${theme.snow ? ", snow" : ""}${theme.state !== "in use" ? `, ${theme.state}` : ""}). ${n ? `${n} ${word}${n === 1 ? "" : "s"}, ` : ""}${Math.round(W / PX)} x ${Math.round(H / PX)} squares${secs != null ? `, ${secs.toFixed(1)} s` : ""}.`,
    `Way in: ${made.way.name} (${theme.roadAcross ? "west" : "south"}).${made.outs?.length ? ` Other ways out: ${made.outs.join(", ")}.` : ""}`,
    ...(n ? [`${theme.hutWord ? theme.hutWord[0].toUpperCase() + theme.hutWord.slice(1) + "s" : theme.camp ? "Tents" : "Buildings"} (insides are words, or \`build\` in a break):`] : []), ...plan.rooms.map(bld),
    ...(sq ? [`- ${sq.name}: ${sq.use}${sq.things?.length ? `; ${sq.things.join(", ")}` : ""}`] : []),
    ...(plan.left?.length ? [`Left out for room on the map: ${plan.left.join(", ")}.`] : []),
    ...(made.ground ? [groundWords(made.ground)] : []),
    `Looks: ${theme.looks ?? theme.kind}${theme.snow && theme.snowWords ? `; ${theme.snowWords}` : ""}.`,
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
  if (!theme.outdoor) return [theme.rock, theme.floor, theme.floor2, theme.rim?.texture, theme.pillar?.texture].filter(Boolean);
  return [theme.ground, theme.ground2, theme.path, theme.squareFloor, theme.water, theme.terrain?.upperGround, theme.terrain?.pitGround, theme.terrain?.grassTexture, ...Object.values(theme.fieldTextures ?? {}), theme.ruinStone ?? ["code:dressed-wall"], ...(theme.roofs ?? []).map(r => r.texture)].filter(Boolean);
}

