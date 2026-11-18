// SM probe (throwaway, delete after the test): draws a cave picture in code, exports it as webp, uploads it.
// Args (all optional): outName (file name), seedVal (number), texSrc (floor texture path), noUpload (true = export only).
const T = {}; const t0 = performance.now(); let tp = t0;
const lap = k => { const n = performance.now(); T[k] = Math.round(n - tp); tp = n; };
const W = 4000, H = 3000, CELL = 10;
const fname = (typeof outName !== "undefined" && outName) ? String(outName) : "probe-cave.webp";
const seed = (typeof seedVal !== "undefined" && seedVal) ? Number(seedVal) : 7;
const tex = (typeof texSrc !== "undefined" && texSrc) ? String(texSrc) : "assets/fa-free/!Core_Settlements/Textures/Stone_Floors/Flat_Stone_Floor_A_Dirt.jpg";
const skipUpload = (typeof noUpload !== "undefined") && !!noUpload;
const DIR = "worlds/malus/scene-maker/probe";

// ---- 1. shape: a few chambers (wobbly blobs) joined by wobbly passages; field > 0 is floor ----
let s = seed >>> 0; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const blobs = [[900, 1450, 520], [1750, 1100, 400], [2550, 950, 470], [3200, 1550, 500], [2350, 2150, 440], [1450, 2150, 320]]
  .map(([x, y, r]) => ({ x, y, r, h: [2, 3, 5, 7].map((f, k) => ({ f, a: (0.06 + rnd() * 0.1) / (1 + k * 0.5), p: rnd() * 6.283 })) }));
const links = [[0, 1, 120], [1, 2, 95], [2, 3, 130], [3, 4, 110], [4, 5, 90], [5, 0, 100]]
  .map(([i, j, w]) => ({ ax: blobs[i].x, ay: blobs[i].y, bx: blobs[j].x, by: blobs[j].y, w, p: rnd() * 6.283, q: rnd() * 6.283 }));
function field(x, y) {
  let v = -1e9;
  for (const b of blobs) {
    const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
    let r = b.r; for (const h of b.h) r += b.r * h.a * Math.sin(h.f * th + h.p);
    v = Math.max(v, r - d);
  }
  for (const l of links) {
    const ex = l.bx - l.ax, ey = l.by - l.ay, L2 = ex * ex + ey * ey;
    const t = Math.max(0, Math.min(1, ((x - l.ax) * ex + (y - l.ay) * ey) / L2));
    const px = l.ax + t * ex, py = l.ay + t * ey, d = Math.hypot(x - px, y - py);
    const w = l.w * (1 + 0.28 * Math.sin(t * 9.4 + l.p) + 0.14 * Math.sin(t * 23 + l.q));
    v = Math.max(v, w - d);
  }
  return v;
}
// ---- 2. marching squares -> closed loops ----
const nx = W / CELL + 1, ny = H / CELL + 1, F = new Float32Array(nx * ny);
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
  F[j * nx + i] = (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) ? -1 : field(i * CELL, j * CELL);
const pt = new Map(), adj = new Map();
const ek = (a, b) => a < b ? a + "|" + b : b + "|" + a;              // edge between two grid nodes
function edgePt(a, b) {
  const k = ek(a, b); if (pt.has(k)) return k;
  const va = F[a], vb = F[b], t = va / (va - vb);
  const ax = (a % nx) * CELL, ay = Math.floor(a / nx) * CELL, bx = (b % nx) * CELL, by = Math.floor(b / nx) * CELL;
  pt.set(k, [ax + t * (bx - ax), ay + t * (by - ay)]); return k;
}
const link = (p, q) => { (adj.get(p) ?? adj.set(p, []).get(p)).push(q); (adj.get(q) ?? adj.set(q, []).get(q)).push(p); };
for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
  const a = j * nx + i, b = a + 1, c = a + nx + 1, d = a + nx;     // corners tl, tr, br, bl
  const ins = [F[a] > 0, F[b] > 0, F[c] > 0, F[d] > 0];
  const code = ins[0] * 8 + ins[1] * 4 + ins[2] * 2 + ins[3];
  if (code === 0 || code === 15) continue;
  const top = () => edgePt(a, b), right = () => edgePt(b, c), bottom = () => edgePt(d, c), left = () => edgePt(a, d);
  const centre = (F[a] + F[b] + F[c] + F[d]) / 4 > 0;
  switch (code) {
    case 1: case 14: link(left(), bottom()); break;
    case 2: case 13: link(bottom(), right()); break;
    case 3: case 12: link(left(), right()); break;
    case 4: case 11: link(top(), right()); break;
    case 6: case 9: link(top(), bottom()); break;
    case 7: case 8: link(left(), top()); break;
    case 5: if (centre) { link(left(), top()); link(bottom(), right()); } else { link(left(), bottom()); link(top(), right()); } break;
    case 10: if (centre) { link(top(), right()); link(left(), bottom()); } else { link(left(), top()); link(bottom(), right()); } break;
  }
}
const seen = new Set(), loops = [];
for (const k0 of adj.keys()) {
  if (seen.has(k0)) continue;
  const loop = []; let prev = null, cur = k0;
  while (cur && !seen.has(cur)) { seen.add(cur); loop.push(pt.get(cur)); const nb = adj.get(cur).filter(n => n !== prev && !seen.has(n)); prev = cur; cur = nb[0]; }
  if (loop.length > 8) loops.push(loop);
}
lap("shape_ms");
// ---- 3. simplify for walls (Douglas-Peucker on closed loops), raising the tolerance until < 300 segments ----
function dp(pts, tol) {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1], L = Math.hypot(bx - ax, by - ay) || 1;
  let best = -1, bi = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((by - ay) * pts[i][0] - (bx - ax) * pts[i][1] + bx * ay - by * ax) / L;
    if (d > best) { best = d; bi = i; }
  }
  if (best <= tol) return [pts[0], pts[pts.length - 1]];
  return dp(pts.slice(0, bi + 1), tol).slice(0, -1).concat(dp(pts.slice(bi), tol));
}
function closedDP(loop, tol) {
  let far = 0, fd = -1; for (let i = 1; i < loop.length; i++) { const d = Math.hypot(loop[i][0] - loop[0][0], loop[i][1] - loop[0][1]); if (d > fd) { fd = d; far = i; } }
  const a = dp(loop.slice(0, far + 1), tol), b = dp(loop.slice(far).concat([loop[0]]), tol);
  return a.slice(0, -1).concat(b.slice(0, -1));
}
let tol = 3, wallLoops, segs;
do { wallLoops = loops.map(l => closedDP(l, tol)); segs = wallLoops.reduce((n, l) => n + l.length, 0); tol += 1; } while (segs >= 300 && tol < 60);
const fineLoops = loops.map(l => closedDP(l, 1.2));
lap("simplify_ms");
// ---- 4. texture ----
const img = await new Promise((res, rej) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => rej(new Error("texture failed: " + tex)); i.src = foundry.utils.getRoute(tex); });
lap("texture_load_ms");
// ---- 5. draw: black rock, floor texture inside, soft dark edge, thin rim ----
const offscreen = typeof OffscreenCanvas === "function";
const cv = offscreen ? new OffscreenCanvas(W, H) : Object.assign(document.createElement("canvas"), { width: W, height: H });
const ctx = cv.getContext("2d");
ctx.fillStyle = "#000000"; ctx.fillRect(0, 0, W, H);
const path = new Path2D();
for (const l of fineLoops) { path.moveTo(l[0][0], l[0][1]); for (let i = 1; i < l.length; i++) path.lineTo(l[i][0], l[i][1]); path.closePath(); }
ctx.save(); ctx.clip(path, "evenodd");
const pat = ctx.createPattern(img, "repeat"); pat.setTransform(new DOMMatrix().scale(0.5));   // FA art is 200 px a square, Malus maps 100
ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H);
ctx.shadowColor = "rgba(0,0,0,0.95)"; ctx.shadowBlur = 45; ctx.lineJoin = "round";
ctx.strokeStyle = "rgba(0,0,0,0.9)"; ctx.lineWidth = 36; ctx.stroke(path);
ctx.shadowBlur = 18; ctx.lineWidth = 14; ctx.stroke(path);
ctx.restore();
ctx.strokeStyle = "#2b241d"; ctx.lineWidth = 5; ctx.stroke(path);
lap("draw_ms");
// ---- 6. export ----
const blob = offscreen ? await cv.convertToBlob({ type: "image/webp", quality: 0.82 })
  : await new Promise(r => cv.toBlob(r, "image/webp", 0.82));
lap("export_webp_ms");
let upload = null;
if (!skipUpload) {
  const FP = foundry.applications.apps.FilePicker.implementation;
  for (const d of ["worlds/malus/scene-maker", DIR]) { try { await FP.createDirectory("data", d, {}); } catch (e) { /* exists */ } }
  const file = new File([blob], fname, { type: "image/webp" });
  const r = await FP.upload("data", DIR, file, {}, { notify: false });
  upload = { status: r?.status ?? null, path: r?.path ?? null, message: r?.message ?? null };
  lap("upload_ms");
}
T.total_ms = Math.round(performance.now() - t0);
return { user: game.user.name, userId: game.user.id, offscreen, blobType: blob.type, bytes: blob.size, upload, timings: T,
  loops: loops.length, fineSegments: fineLoops.reduce((n, l) => n + l.length, 0), wallSegments: segs, wallTolerancePx: tol - 1,
  walls: wallLoops.map(l => l.map(p => [Math.round(p[0]), Math.round(p[1])])), agent: navigator.userAgent.slice(0, 120) };
