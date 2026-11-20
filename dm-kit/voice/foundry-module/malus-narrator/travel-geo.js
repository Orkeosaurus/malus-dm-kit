// Malus Narrator: the travel maps' geometry (2026-11-20, thread "Build region-map travel").
// Brief: project-files/briefs/region-travel.md, "3. The engine". Pure code: no Foundry call, so it runs in the
// browser (travel.js, map-command.js, the Scene Maker) and under node --test (tools/test/travel-geo.test.mjs).
//
// Words used here:
//   world point   [wx, wy]: a pixel of the one world sheet (dm-kit/foundry/world-sheets.json). Every travel map is
//                 tied to it, so one position shows on every map that covers it.
//   map point     [u, v]: per cent across and down one map's picture (0 to 100), whatever its scene's pixel size.
//   transform m   [a, b, c, d, e, f]: wx = a*u + b*v + c, wy = d*u + e*v + f (map point to world point).
//   warp          {s, n: [[ax, ay, cx, cy], ...]}: a smooth bend on top of m, exact at every tie (see "the warp").
//                 toWorld and toMap take m alone, or anything that has m and maybe warp (a map, a scene's flag).
//   a map         {id, title, kind: "region" | "town" | "cut" | "overview", official, m, warp?, span, at?, reach?}
//                 span = miles across its longer side; a town has `at` (one world point) and `reach` (world px).
// GENERIC: no campaign, place or map name lives in this file; the catalogue and world-sheets.json hold them.

export const DIRS = ["east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east"];
const lc = (s) => String(s ?? "").trim().toLowerCase();
export const fold = (s) => lc(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’`]/g, "'").replace(/^the\s+/, "");

// ---------- the fit ----------
function solve3(A, b) {   // Gaussian elimination with partial pivoting; null when singular
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < 3; c++) {
    let p = c;
    for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < 3; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k];
    }
  }
  return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]];
}

// Least-squares affine fit from ties [{name, here: [u, v], world: [wx, wy]}]. At least four places, not in a line.
// Answers {m, worst, worstPct, rms, misses: [{name, miss, pct}]} or {error} in plain words. pct = per cent of the
// map's width in the world, the brief's measure (a tie set passes at 3%).
export function fitAffine(ties, { min = 4 } = {}) {
  const t = (ties ?? []).filter((x) => Array.isArray(x?.here) && Array.isArray(x?.world));
  if (t.length < min) return { error: `${t.length} tie${t.length === 1 ? "" : "s"}: a fit needs at least ${min} places that are on both maps` };
  const n = t.length;
  const mu = t.reduce((s, x) => s + x.here[0], 0) / n, mv = t.reduce((s, x) => s + x.here[1], 0) / n;
  let suu = 0, svv = 0, suv = 0;
  for (const x of t) { const du = x.here[0] - mu, dv = x.here[1] - mv; suu += du * du; svv += dv * dv; suv += du * dv; }
  const tr = suu + svv, det = suu * svv - suv * suv;
  const disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
  const big = tr / 2 + disc, small = tr / 2 - disc;
  if (big <= 1e-9) return { error: "the ties are all at one spot: spread them across the map" };
  if (small / big < 1e-3) return { error: "the ties lie in a line: add places off that line, spread across the map" };
  let Su = 0, Sv = 0, Suu = 0, Svv = 0, Suv = 0, X = 0, Y = 0, uX = 0, vX = 0, uY = 0, vY = 0;
  for (const x of t) {
    const [u, v] = x.here, [wx, wy] = x.world;
    Su += u; Sv += v; Suu += u * u; Svv += v * v; Suv += u * v;
    X += wx; Y += wy; uX += u * wx; vX += v * wx; uY += u * wy; vY += v * wy;
  }
  const A = [[Suu, Suv, Su], [Suv, Svv, Sv], [Su, Sv, n]];
  const p = solve3(A, [uX, vX, X]), q = solve3(A, [uY, vY, Y]);
  if (!p || !q) return { error: "the ties lie in a line: add places off that line, spread across the map" };
  const m = [p[0], p[1], p[2], q[0], q[1], q[2]];
  const width = Math.hypot(m[0], m[3]) * 100;
  const misses = t.map((x) => {
    const w = toWorld(m, x.here);
    const miss = Math.hypot(w[0] - x.world[0], w[1] - x.world[1]);
    return { name: x.name ?? "?", miss: Math.round(miss * 10) / 10, pct: Math.round((miss / width) * 1000) / 10 };
  });
  const worst = misses.reduce((a, b) => (b.miss > a.miss ? b : a), misses[0]);
  const rms = Math.sqrt(misses.reduce((s, x) => s + x.miss * x.miss, 0) / n);
  return { m, worst: worst.miss, worstPct: worst.pct, worstName: worst.name, rms: Math.round(rms * 10) / 10, misses };
}

const aff = (m, [u, v]) => [m[0] * u + m[1] * v + m[2], m[3] * u + m[4] * v + m[5]];
const affineOf = (t) => (Array.isArray(t) ? t : t?.m);
const warpOf = (t) => (!Array.isArray(t) && t?.warp?.n?.length ? t.warp : null);
export function invert(m) {
  const [a, b, c, d, e, f] = m, det = a * e - b * d;
  if (Math.abs(det) < 1e-15) return null;
  return [e / det, -b / det, (b * f - c * e) / det, -d / det, a / det, (c * d - a * f) / det];
}
// map point to world point, through m and the warp (when there is one)
export function toWorld(t, p) {
  const w0 = aff(affineOf(t), p), wp = warpOf(t);
  if (!wp) return w0;
  const d = bend(wp, w0);
  return [w0[0] + d[0], w0[1] + d[1]];
}
// world point to map point: the warp is undone by Newton steps (it never folds the map, so one point answers), then m
export function toMap(t, w) {
  const i = invert(affineOf(t));
  if (!i) return null;
  const wp = warpOf(t);
  let w0 = w;
  if (wp) {
    const miss = (p) => { const d = bend(wp, p); return [p[0] + d[0] - w[0], p[1] + d[1] - w[1]]; };
    let r = miss(w0);
    for (let k = 0; k < 40 && Math.hypot(...r) > 1e-4; k++) {
      const [j00, j01, j10, j11] = bendJac(wp, w0), a = 1 + j00, b = j01, c = j10, e = 1 + j11, det = a * e - b * c;
      const step = Math.abs(det) > 1e-9 ? [(e * r[0] - b * r[1]) / det, (a * r[1] - c * r[0]) / det] : r;
      let f = 1, next, rn;
      do { next = [w0[0] - f * step[0], w0[1] - f * step[1]]; rn = miss(next); f /= 2; } while (Math.hypot(...rn) > Math.hypot(...r) && f > 1e-3);
      w0 = next; r = rn;
    }
  }
  return aff(i, w0);
}
// a map of rect [x, y, w, h] in world pixels (a cut of the sheet, or the whole sheet): exact
export const rectTransform = ([x, y, w, h]) => [w / 100, 0, x, 0, h / 100, y];
// the world size of a map's picture: [width, height] in world px (from m; the warp only bends inside it)
export const worldSize = (t) => { const m = affineOf(t); return [Math.hypot(m[0], m[3]) * 100, Math.hypot(m[1], m[4]) * 100]; };

// ---------- the warp ----------
// Hand-drawn maps bend, so no one affine fit puts every town on its town (brief: a pass is "towns land on the right
// town"). The warp is a smooth correction on top of m that is exact at every tie: at the affine world point w0 it adds
//   d(w0) = sum over ties of c_i * exp(-|w0 - a_i|^2 / (2 s^2)),   a_i = the tie's own affine world point,
// which fades to nothing a few s away from the ties, so outside the map it is the affine fit again. The reach s is
// chosen by leaving one tie out at a time (the s that best predicts the left-out towns), unless the catalogue gives
// one (fit.reach, a share of the map's width). A warp so strong that it would fold the map is refused.
function bend(wp, w0) {
  let dx = 0, dy = 0;
  const k = 1 / (2 * wp.s * wp.s);
  for (const [ax, ay, cx, cy] of wp.n) {
    const g = Math.exp(-((w0[0] - ax) ** 2 + (w0[1] - ay) ** 2) * k);
    dx += cx * g; dy += cy * g;
  }
  return [dx, dy];
}
// the bend's Jacobian at w0: [d dx/dx, d dx/dy, d dy/dx, d dy/dy]
function bendJac(wp, w0) {
  let j00 = 0, j01 = 0, j10 = 0, j11 = 0;
  const s2 = wp.s * wp.s;
  for (const [ax, ay, cx, cy] of wp.n) {
    const rx = w0[0] - ax, ry = w0[1] - ay, g = Math.exp(-(rx * rx + ry * ry) / (2 * s2)) / s2;
    j00 -= cx * g * rx; j01 -= cx * g * ry; j10 -= cy * g * rx; j11 -= cy * g * ry;
  }
  return [j00, j01, j10, j11];
}
// the least the bend squeezes an area of the map anywhere on it (a grid a little past its edges): 1 is no squeeze, at
// 0 or below the map folds over itself
function leastSqueeze(wp, m) {
  let least = Infinity;
  for (let u = -5; u <= 105; u += 2.5) for (let v = -5; v <= 105; v += 2.5) {
    const [j00, j01, j10, j11] = bendJac(wp, aff(m, [u, v]));
    least = Math.min(least, (1 + j00) * (1 + j11) - j01 * j10);
  }
  return least;
}
function solveN(A, b) {   // Gaussian elimination with partial pivoting, for the warp's few dozen ties; null when singular
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let v = M[r][n];
    for (let k = r + 1; k < n; k++) v -= M[r][k] * x[k];
    x[r] = v / M[r][r];
  }
  return x;
}
// The warp for ties on top of affine m at reach s (world px) and smoothing `ridge` (0: through every tie; more lets
// ties that disagree with their neighbours miss a little): {s, n} or null (singular, or it would fold the map).
export const MIN_SQUEEZE = 0.25;
export function makeWarp(ties, m, s, ridge = 1e-4, { check = true } = {}) {
  const a = ties.map((t) => aff(m, t.here));
  const r = ties.map((t, i) => [t.world[0] - a[i][0], t.world[1] - a[i][1]]);
  const k = 1 / (2 * s * s);
  const Phi = a.map((p, i) => a.map((q, j) => Math.exp(-((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) * k) + (i === j ? ridge : 0)));
  const cx = solveN(Phi, r.map((x) => x[0])), cy = solveN(Phi, r.map((x) => x[1]));
  if (!cx || !cy) return null;
  const wp = { s: Math.round(s * 10) / 10, n: a.map((p, i) => [p[0], p[1], cx[i], cy[i]]) };
  if (check && leastSqueeze(wp, m) < MIN_SQUEEZE) return null;
  return wp;
}
const REACHES = [0.06, 0.09, 0.13, 0.18, 0.25];   // shares of the map's width tried for s
const RIDGES = [1e-4, 1e-2, 0.05, 0.2];          // smoothing tried
const ON_TOWN = 1;                               // per cent of the map's width: a tie town within this is on its town
// The whole fit: the affine fit, then the warp. Answers fitAffine's answer (worst, misses: now through the warp) plus
//   {warp, reach, ridge, affine: {worstPct, worstName, rms, misses}, loo: {worstPct, worstName, rmsPct, misses: [{name,
//    pct, at: [wx, wy]}]}, looPlainPct}
// loo = where each town lands when it is left out of the ties: the honest measure of the places between the ties
// (looPlainPct is the same for the affine fit alone). Of the reaches and smoothings tried, the warp is the one that best
// predicts the left-out towns while every tie town stays within ON_TOWN of its town (else the best predictor). warp
// null when there are fewer than 5 ties, or no warp that keeps the map unfolded predicts the left-out towns about as
// well as the affine fit alone (then m stands alone).
export function fitTies(ties, { reach = null, smooth = null, warp = true } = {}) {
  const base = fitAffine(ties);
  if (base.error) return base;
  const t = ties.filter((x) => Array.isArray(x?.here) && Array.isArray(x?.world));
  const width = worldSize(base.m)[0];
  const pct = (d) => Math.round((d / width) * 1000) / 10;
  const plainOf = (b) => ({ m: b.m, warp: null, reach: null, ridge: null, affine: { worstPct: b.worstPct, worstName: b.worstName, rms: b.rms, misses: b.misses }, loo: null });
  if (!warp || t.length < 5) return { ...base, ...plainOf(base) };
  const leftOut = (share, ridge) => {
    const misses = [];
    for (let i = 0; i < t.length; i++) {
      const rest = t.filter((_, j) => j !== i), f = fitAffine(rest);
      if (f.error) return null;
      const wp = share == null ? null : makeWarp(rest, f.m, share * width, ridge, { check: false });
      if (share != null && !wp) return null;
      const w = toWorld({ m: f.m, warp: wp }, t[i].here);
      misses.push({ name: t[i].name ?? "?", miss: Math.hypot(w[0] - t[i].world[0], w[1] - t[i].world[1]), at: w.map((x) => Math.round(x)) });
    }
    const worst = misses.reduce((p, q) => (q.miss > p.miss ? q : p), misses[0]);
    const rms = Math.sqrt(misses.reduce((s, x) => s + x.miss * x.miss, 0) / misses.length);
    return { share, ridge, rms, worstPct: pct(worst.miss), worstName: worst.name, rmsPct: pct(rms), misses: misses.map((x) => ({ name: x.name, pct: pct(x.miss), at: x.at })) };
  };
  const plain = leftOut(null);
  const tried = [];
  for (const share of reach ? [Number(reach)] : REACHES) for (const ridge of smooth != null ? [Number(smooth)] : RIDGES) {
    const r = leftOut(share, ridge);
    if (r && (!plain || r.rms <= plain.rms * 1.1)) tried.push(r);
  }
  tried.sort((p, q) => p.rms - q.rms || p.ridge - q.ridge);
  // the warp that best predicts the left-out towns among those that keep every tie town on its town (within ON_TOWN);
  // when none does, the best predictor that keeps the map unfolded
  const made = [];
  for (const best of tried) {
    const wp = makeWarp(t, base.m, best.share * width, best.ridge);
    if (!wp) continue;
    const misses = t.map((x) => {
      const w = toWorld({ m: base.m, warp: wp }, x.here), miss = Math.hypot(w[0] - x.world[0], w[1] - x.world[1]);
      return { name: x.name ?? "?", miss: Math.round(miss * 10) / 10, pct: pct(miss) };
    });
    const worst = misses.reduce((p, q) => (q.miss > p.miss ? q : p), misses[0]);
    made.push({ best, wp, misses, worst });
    if (worst.pct <= ON_TOWN) break;
  }
  const pick = made.find((x) => x.worst.pct <= ON_TOWN) ?? made[0];
  if (pick) {
    const { best, wp, misses, worst } = pick;
    return { m: base.m, warp: wp, reach: best.share, ridge: best.ridge,
      affine: { worstPct: base.worstPct, worstName: base.worstName, rms: base.rms, misses: base.misses },
      worst: worst.miss, worstPct: worst.pct, worstName: worst.name, misses,
      rms: Math.round(Math.sqrt(misses.reduce((s, x) => s + x.miss * x.miss, 0) / misses.length) * 10) / 10,
      loo: { worstPct: best.worstPct, worstName: best.worstName, rmsPct: best.rmsPct, misses: best.misses }, looPlainPct: plain?.rmsPct ?? null };
  }
  return { ...base, ...plainOf(base), looPlainPct: plain?.rmsPct ?? null };
}

// ---------- the chain ----------
// A catalogue entry's fit is one of:
//   {ties: [{name, here: [u, v], world: [wx, wy]}]}            towns on this map and on the world sheet
//   {via: "<map id>", ties: [{name, here: [u, v], there: [u, v]}]}  towns on this map and on another tied map (when the
//                                                               two official maps agree better than either with the sheet)
//   {anchor: {name, here, world, size: [w, h]}, miles_across}  one town and the map's own scale, north up (when the
//                                                               sheet draws that land its own way and no ties hold)
//   {sheet: "<cut id>"}, {m: [a, b, c, d, e, f]}, or a town's {at: [wx, wy], reach_miles}
// plus warp: false, reach and smooth (see fitTies) for ties.
// The ties of entry e in world points ({ties} or {error}); maps = the maps already in the chain (for via).
export function tiesOf(e, maps = []) {
  const f = e?.fit ?? {};
  if (!f.via) return { ties: f.ties ?? [] };
  const via = maps.find((m) => m.id === f.via);
  if (!via?.m) return { error: `${e.id}: its ties are on "${f.via}", which has no fit` };
  return { ties: (f.ties ?? []).filter((t) => Array.isArray(t?.here) && Array.isArray(t?.there)).map((t) => ({ name: t.name, here: t.here, world: toWorld(via, t.there) })) };
}
// m for a fit by one anchor town and the map's own scale (north up): {m} or {error}
export function anchorFit(f, mpp) {
  const a = f?.anchor;
  if (!a || !Array.isArray(a.here) || !Array.isArray(a.world) || !Array.isArray(a.size)) return { error: "an anchor needs here, world and size" };
  if (!mpp || !Number(f.miles_across)) return { error: "an anchor needs the map's miles_across and the sheet's miles per pixel" };
  const W = Number(f.miles_across) / mpp, H = W * Number(a.size[1]) / Number(a.size[0]);
  return { m: [W / 100, 0, a.world[0] - W / 100 * a.here[0], 0, H / 100, a.world[1] - H / 100 * a.here[1]] };
}
// The travel maps, from the catalogue's entries with a fit and world-sheets.json's overview and cuts.
// Answers {maps, mpp, errors}: mpp = miles per world pixel. A map without a fit is left out (stand-alone).
export function chain(catalogue, sheets) {
  const out = [], errors = [];
  const mpp = Number(sheets?.sheet?.miles_per_px) || null;
  const span = (m) => (mpp ? Math.max(...worldSize(m)) * mpp : Math.max(...worldSize(m)));
  const cuts = new Map((sheets?.cuts ?? []).map((c) => [c.id, c]));
  if (sheets?.overview && sheets?.sheet?.width) {
    const m = rectTransform([0, 0, sheets.sheet.width, sheets.sheet.height]);
    out.push({ id: sheets.overview.id, title: sheets.overview.title, kind: "overview", official: !!sheets.overview.official, m, span: span(m) });
  }
  for (const c of cuts.values()) {
    if (!Array.isArray(c.rect)) { errors.push(`${c.id}: no rect`); continue; }
    const m = rectTransform(c.rect);
    out.push({ id: c.id, title: c.title, kind: "cut", official: !!c.official, m, span: span(m) });
  }
  // entries tied via another map wait until that map is in the chain
  let todo = (catalogue ?? []).filter((e) => e?.fit && ["region", "town"].includes(e.kind));
  while (todo.length) {
    const later = [];
    for (const e of todo) {
      const f = e.fit;
      if (f.via && !out.some((m) => m.id === f.via) && todo.some((x) => x.id === f.via)) { later.push(e); continue; }
      if (Array.isArray(f.at)) {
        const reach = Number(f.reach_px) || (mpp ? (Number(f.reach_miles) || 3) / mpp : 0);
        out.push({ id: e.id, title: e.title, kind: "town", official: true, at: [Number(f.at[0]), Number(f.at[1])], reach, span: mpp ? reach * 2 * mpp : reach * 2 });
        continue;
      }
      let m = null, warp = null;
      if (f.sheet) { const c = cuts.get(f.sheet); if (c?.rect) m = rectTransform(c.rect); else errors.push(`${e.id}: no cut "${f.sheet}"`); }
      else if (Array.isArray(f.m) && f.m.length === 6) m = f.m.map(Number);
      else if (f.anchor) { const r = anchorFit(f, mpp); if (r.error) errors.push(`${e.id}: ${r.error}`); else m = r.m; }
      else if (f.ties) {
        const t = tiesOf(e, out);
        const r = t.error ? t : fitTies(t.ties, { reach: f.reach ?? null, smooth: f.smooth ?? null, warp: f.warp !== false });
        if (r.error) errors.push(r.error.startsWith(`${e.id}:`) ? r.error : `${e.id}: ${r.error}`); else { m = r.m; warp = r.warp ?? null; }
      }
      if (m) out.push({ id: e.id, title: e.title, kind: e.kind, official: true, m, warp, span: span(m) });
    }
    if (later.length === todo.length) { for (const e of later) errors.push(`${e.id}: its ties are on "${e.fit.via}", which never got a fit`); break; }
    todo = later;
  }
  return { maps: out, mpp, errors };
}

// ---------- which maps hold a point, and which to show ----------
// margin 0: a point just past a map's edge is not on it (its token there is parked hidden, travel.js sync), so the
// map that shows it is a wider one
export function holds(map, w, margin = 0) {
  if (map.kind === "town") return Math.hypot(w[0] - map.at[0], w[1] - map.at[1]) <= map.reach;
  const p = toMap(map, w);
  return !!p && p[0] >= -margin && p[0] <= 100 + margin && p[1] >= -margin && p[1] <= 100 + margin;
}
export const holdsAll = (map, pts, margin = 0) => pts.every((w) => holds(map, w, margin));
// An official map beats a cut of the sheet when it shows a similar span: a cut counts as this much wider.
export const CUT_PENALTY = 1.5;
const rank = (map) => (map.kind === "overview" ? Infinity : map.span * (map.official ? 1 : CUT_PENALTY));
// Every map that holds all the points, closest first (towns first when every point is at that town; the overview last).
export function mapsHolding(maps, pts, { margin = 0, towns = true } = {}) {
  const list = (maps ?? []).filter((m) => (towns || m.kind !== "town") && holdsAll(m, pts, margin));
  return list.sort((p, q) => {
    const tp = p.kind === "town" ? 0 : 1, tq = q.kind === "town" ? 0 : 1;
    if (tp !== tq) return tp - tq;
    const rp = rank(p), rq = rank(q);
    if (rp !== rq) return rp - rq;
    return p.span - q.span;
  });
}
// The resting map (R1-3): the closest map that has every point on it; a book town's map when they are all at that town.
export function restingMap(maps, pts, opts = {}) {
  if (!pts?.length) return null;
  return mapsHolding(maps, pts, opts)[0] ?? null;
}
// The leg map (R1-4): the closest map holding both ends; a town only when both ends are in it.
export function legMap(maps, a, b, opts = {}) { return restingMap(maps, [a, b], opts); }
// The next wider or closer map that holds the points, from `current` (an id); null at either end.
export function stepMap(maps, pts, current, dir) {
  const list = mapsHolding(maps, pts).filter((m) => m.kind !== "town" || dir === "in");
  const width = (m) => (m.kind === "overview" ? Infinity : m.span);
  const cur = maps.find((m) => m.id === current) ?? restingMap(maps, pts);
  if (!cur) return null;
  const w = width(cur);
  if (dir === "out") return list.filter((m) => width(m) > w * 1.0001).sort((p, q) => width(p) - width(q))[0] ?? null;
  return list.filter((m) => width(m) < w * 0.9999).sort((p, q) => width(q) - width(p))[0] ?? null;
}

// ---------- distances and words ----------
export const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export function compass(a, b) {   // direction from a to b (y grows southward)
  const ang = (Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180 / Math.PI + 360) % 360;
  return DIRS[Math.round(ang / 45) % 8];
}
export function sayMiles(miles) {
  if (miles == null || !isFinite(miles)) return null;
  if (miles < 1) return "under a mile";
  const r = Math.round(miles);
  return `about ${r} mile${r === 1 ? "" : "s"}`;
}
export const along = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
// where p falls on the segment a-b: part t (0 to 1, clamped) and how far off the line it is (world px)
export function project(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const raw = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0;
  const t = Math.max(0, Math.min(1, raw));
  const q = along(a, b, t);
  return { t, raw, off: dist(p, q), at: q };
}
// The point a stop puts a token back at (R2-1): `part` 0..1, or `miles` from the start. Never past the leg's end.
export function haltPoint(leg, { part, miles, mpp } = {}) {
  const a = leg.from, b = leg.to, len = dist(a, b);
  let k;
  if (part != null) k = Number(part);
  else if (miles != null) {
    if (!mpp) return { error: "this map chain has no scale, so a stop can't be given in miles: give a part (0.4) or a place" };
    k = len ? Number(miles) / (len * mpp) : 0;
  } else return { error: "give a part of the leg (0.4), miles from its start, or a place on it" };
  if (!isFinite(k) || k < 0) return { error: "a stop must be on the leg: a part from 0 to 1" };
  if (k > 1) return { error: `that is past the leg's end (the leg is ${sayMiles(len * (mpp ?? 0)) ?? "shorter"}): a stop can only be on the way` };
  return { w: along(a, b, k), part: k };
}

// Names near a point. names: [{name, w: [wx, wy], known}] (known: pinned for the party; else printed on a map, for
// the DM only). reach = world px within which a point is "at" a place. Answers
//   {at: {name, known} | null, pinned: {name, d, dir} | null, printed: {name, d, dir} | null, words}
// words: "at Altdorf", "at Weissbruck (printed on the map, not pinned)",
//        "about 21 miles south-west of Altdorf (nearest printed name: Kleindorf (not pinned), about 3 miles north)".
export function placeWords(p, names, { mpp = null, reach = 0 } = {}) {
  const near = (list) => list.map((x) => ({ ...x, d: dist(p, x.w) })).sort((x, y) => x.d - y.d)[0] ?? null;
  const pinned = near((names ?? []).filter((x) => x.known));
  const printed = near((names ?? []).filter((x) => !x.known && !(names ?? []).some((k) => k.known && fold(k.name) === fold(x.name))));
  const miles = (d) => sayMiles(mpp ? d * mpp : null) ?? "some way";
  const rel = (x) => `${miles(x.d)} ${compass(x.w, p)} of ${x.name}`;
  let at = null;
  if (pinned && pinned.d <= reach) at = { name: pinned.name, known: true };
  else if (printed && printed.d <= reach) at = { name: printed.name, known: false };
  let words;
  if (at) words = at.known ? `at ${at.name}` : `at ${at.name} (printed on the map, not pinned)`;
  else if (pinned) words = rel(pinned) + (printed && printed.d < pinned.d ? ` (nearest printed name: ${printed.name} (not pinned), ${miles(printed.d)} ${compass(p, printed.w)})` : "");
  else if (printed) words = `${rel(printed)} (printed on the map, not pinned)`;
  else words = "in open country";
  const brief = (x) => (x ? { name: x.name, d: x.d, dir: compass(p, x.w) } : null);
  return { at, pinned: brief(pinned), printed: brief(printed), words };
}
// a short name for a point: the place it is at, else "<n> miles <dir> of <pinned or printed name>"
export function shortPlace(p, names, opts = {}) {
  const r = placeWords(p, names, opts);
  if (r.at) return r.at.name;
  const x = r.pinned ?? r.printed;
  return x ? `${sayMiles(opts.mpp ? x.d * opts.mpp : null) ?? "some way"} ${DIRS[(DIRS.indexOf(x.dir) + 4) % 8]} of ${x.name}` : "open country";
}

// Is p apart from every other point? (gap: world px)
export const apart = (p, others, gap) => (others ?? []).length > 0 && others.every((o) => dist(p, o) > gap);
// Points that stand together (single link within gap): [[index, ...], ...], largest group first.
export function groups(pts, gap) {
  const n = pts.length, seen = new Array(n).fill(false), out = [];
  for (let i = 0; i < n; i++) {
    if (seen[i]) continue;
    const g = [i]; seen[i] = true;
    for (let k = 0; k < g.length; k++) for (let j = 0; j < n; j++) if (!seen[j] && dist(pts[g[k]], pts[j]) <= gap) { seen[j] = true; g.push(j); }
    out.push(g);
  }
  return out.sort((p, q) => q.length - p.length);
}
export const centroid = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
// A new visited place adds a pin unless a visited pin is already within `gap` world px (about three token widths).
export function pinNeeded(pins, p, gap) { return !(pins ?? []).some((x) => x.visited && dist(x.w, p) <= gap); }

// Tokens at one spot are fanned in a small ring so every picture can be seen and grabbed: offsets in px for n tokens.
export function fan(n, size) {
  if (n <= 1) return [[0, 0]];
  const r = size * 0.75 / Math.sin(Math.PI / n);
  return Array.from({ length: n }, (_, i) => [Math.round(r * Math.cos(-Math.PI / 2 + 2 * Math.PI * i / n)), Math.round(r * Math.sin(-Math.PI / 2 + 2 * Math.PI * i / n))]);
}

// The part of the segment a-b inside rect [x0, y0, x1, y1] (Liang-Barsky), or null.
export function clip(a, b, [x0, y0, x1, y1]) {
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return [along(a, b, t0), along(a, b, t1)];
}
// A point outside rect is parked at the nearest point of its edge (a token whose place is off a map).
export const park = (p, [x0, y0, x1, y1]) => [Math.min(x1, Math.max(x0, p[0])), Math.min(y1, Math.max(y0, p[1]))];

// ---------- a map by name ----------
export function findMap(maps, name) {
  const f = fold(name).replace(/\s+map$/, "");
  if (!f) return { error: "no map name given" };
  const keys = (m) => [fold(m.id), fold(m.title), ...(m.aliases ?? []).map(fold)];
  for (const test of [(k) => k === f, (k) => k.startsWith(f), (k) => k.includes(f)]) {
    const hits = (maps ?? []).filter((m) => keys(m).some(test));
    if (hits.length === 1) return { map: hits[0] };
    if (hits.length > 1) return { choices: hits.map((m) => m.title ?? m.id) };
  }
  return { error: `no map called "${name}". Maps: ${(maps ?? []).map((m) => m.title ?? m.id).join(", ")}` };
}

// ---------- /map, parsed and chosen (map-command.js does the viewing) ----------
const MAP_RX = /^\/map\b\s*/i;
export const isMapCommand = (text) => MAP_RX.test(String(text ?? "").trim());
export function parseMapCommand(text) {
  const rest = String(text ?? "").trim().replace(MAP_RX, "").trim();
  const w = lc(rest);
  if (!w) return { op: "rest" };
  if (/^(out|wider|zoom out|up)$/.test(w)) return { op: "out" };
  if (/^(in|closer|zoom in|down)$/.test(w)) return { op: "in" };
  if (/^(back|return|table)$/.test(w)) return { op: "back" };
  return { op: "name", name: rest };
}
// cmd from parseMapCommand; maps from chain(); pts = the party's world points; current = the id of the travel map
// being looked at, if any. Answers {id, title} | {back: true} | {error} | {choices}.
export function chooseMap(cmd, { maps, pts, current }) {
  const pick = (m) => ({ id: m.id, title: m.title });
  if (cmd.op === "back") return { back: true };
  if (cmd.op === "name") {
    const r = findMap(maps, cmd.name);
    return r.map ? pick(r.map) : r;
  }
  if (!pts?.length) return { error: "Where the party is on the maps isn't set yet: the DM sets it. /map <name> opens a map by name." };
  if (cmd.op === "rest") { const m = restingMap(maps, pts); return m ? pick(m) : { error: "No map holds the party." }; }
  const m = stepMap(maps, pts, current, cmd.op);
  if (m) return pick(m);
  return { error: cmd.op === "out" ? "This is the widest map that holds the party." : "This is the closest map that holds the party." };
}
