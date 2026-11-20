// Region travel: cut the world sheet and draw the proofs of the ties (2026-11-20, thread "Build region-map travel").
// Brief: project-files/briefs/region-travel.md, "1. The world sheet" step 3 and "2. Tying the official maps".
// Run from the clone's top folder, after look.mjs has fetched the sheet:
//   node dm-kit/build-test/region-travel/proof.mjs           cut (only what changed) and draw every tied map's proof
//   node dm-kit/build-test/region-travel/proof.mjs --force   cut every picture again
// Writes only under %LOCALAPPDATA%\FoundryVTT\Data\assets\malus-maps\old-world\ (the cuts, outside the repo) and its
// look\ folder (the proofs). Changes nothing in the Foundry world.
// Prints each tied map's fit (worst miss in per cent of the map's width, through its warp: a tie set passes at 3% or
// less), the affine fit alone and each town left out of the ties (INFO), PASS / FAIL / INFO lines, and exits 1 if a
// step failed. The build thread then looks at look\proof-<id>.jpg.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
// the clone's top folder: the PC step runs from there. Not from HERE: dm-kit is a link to the DM's folder, and node
// gives this file's real path (J:\...\Malus DM\build-test\...), which has no tools\ above it.
const REPO = fs.existsSync(path.join(process.cwd(), "tools", "claude-login.mjs")) ? process.cwd() : path.resolve(HERE, "..", "..", "..");
const DATA = path.join(process.env.LOCALAPPDATA ?? "", "FoundryVTT", "Data");
const G = await import(pathToFileURL(path.join(REPO, "dm-kit", "voice", "foundry-module", "malus-narrator", "travel-geo.js")).href);
let fails = 0;
const pass = (what, info = "") => console.log(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);

const sheets = JSON.parse(fs.readFileSync(path.join(REPO, "dm-kit", "foundry", "world-sheets.json"), "utf8"));
const cat = JSON.parse(fs.readFileSync(path.join(REPO, "dm-kit", "foundry", "map-catalogue.json"), "utf8")).maps;
const OUT = path.join(DATA, ...String(sheets.dir ?? "assets/malus-maps/old-world").split("/"));
const LOOK = path.join(OUT, "look");
const sheetFile = sheets.sheet?.file ? path.join(DATA, ...sheets.sheet.file.split("/")) : null;
if (!sheetFile || !fs.existsSync(sheetFile)) { fail("the world sheet on the PC", sheetFile ?? "world-sheets.json names no sheet file"); process.exit(1); }
fs.mkdirSync(LOOK, { recursive: true });
const python = (args) => {
  for (const exe of ["python", "py"]) {
    const r = spawnSync(exe, args, { encoding: "utf8", maxBuffer: 64 << 20, timeout: 30 * 60000 });
    if (r.error?.code === "ENOENT") continue;
    return r;
  }
  return null;
};

// ---------- the cuts ----------
info("cutting the sheet (tools/cut-world-sheets.py; minutes the first time)");
const cut = python([path.join(REPO, "tools", "cut-world-sheets.py"), path.join(REPO, "dm-kit", "foundry", "world-sheets.json"), sheetFile, OUT, ...(process.argv.includes("--force") ? ["--force"] : [])]);
if (!cut) fail("python found (python or py)");
else if (cut.status !== 0) fail("cut-world-sheets.py ran", (cut.stderr || cut.stdout || "").slice(-1500));
else {
  const r = JSON.parse(cut.stdout.trim().split("\n").pop());
  if (r.errors.length) fail("cuts", r.errors.join("; "));
  pass("cuts", `${r.made.length} made, ${r.skipped} unchanged; ${Object.entries(r.all).map(([k, v]) => `${k} ${v?.join(" x ")}`).join(", ")}`);
  for (const [k, v] of Object.entries(r.all)) if (Math.max(...(v ?? [0])) > (sheets.max_px ?? 8192)) fail(`${k} at most ${sheets.max_px ?? 8192} px`, v);
}

// ---------- the fits and the proofs ----------
// the look reports of Build 1 and Build 2 (look.mjs, look.mjs --build2): where each map's picture is
const reports = ["report.json", "report-build2.json"].map((f) => { try { return JSON.parse(fs.readFileSync(path.join(LOOK, f), "utf8")); } catch { return null; } }).filter(Boolean);
const srcOf = (id) => {
  const e = cat.find((x) => x.id === id);
  for (const report of reports) {
    const c = report?.world?.catalogue?.find((x) => x.id === id);
    if (c?.src) return c.src;
    for (const list of Object.values(report?.world?.packs ?? {})) for (const x of list ?? []) if (x?.src && x.id === e?.source?.id) return x.src;
  }
  return e?.source?.img ?? e?.art ?? null;
};
const { maps, mpp, errors } = G.chain(cat, sheets);
for (const e of errors) fail("a tie set", e);
info(`miles per sheet pixel: ${mpp ?? "not set"}${sheets.sheet?.miles_spread != null ? ` (spread ${Math.round(sheets.sheet.miles_spread * 100)}%)` : ""}`);
const jobs = [];
// what proof.py draws, worked out here through the map's whole fit (m and its warp), so the Python side only draws:
// the box of the sheet around the map, its outline, a mesh of the box's world points as per cent of the map's picture
// (the picture is laid over the sheet through it), and each tie with where the fit and the other ties alone put it
function proofJob(e, r, tieList) {
  const t = { m: r.m, warp: r.warp };
  const edge = [];
  for (const [a, b] of [[[0, 0], [100, 0]], [[100, 0], [100, 100]], [[100, 100], [0, 100]], [[0, 100], [0, 0]]])
    for (let k = 0; k < 20; k++) edge.push(G.toWorld(t, G.along(a, b, k / 20)).map((x) => Math.round(x * 10) / 10));
  const xs = edge.map((p) => p[0]), ys = edge.map((p) => p[1]);
  const pad = 0.15 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const W = sheets.sheet?.width ?? Infinity, H = sheets.sheet?.height ?? Infinity;
  const box = [Math.max(0, Math.min(...xs) - pad), Math.max(0, Math.min(...ys) - pad), Math.min(W, Math.max(...xs) + pad), Math.min(H, Math.max(...ys) + pad)].map(Math.round);
  const nx = 40, ny = Math.max(8, Math.round(40 * (box[3] - box[1]) / (box[2] - box[0])));
  const uv = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const p = G.toMap(t, [box[0] + (box[2] - box[0]) * i / nx, box[1] + (box[3] - box[1]) * j / ny]);
    uv.push(p ? p.map((x) => Math.round(x * 1000) / 1000) : null);
  }
  const loo = new Map((r.loo?.misses ?? []).map((x) => [x.name, x.at]));
  const ties = tieList.map((x) => ({ name: x.name, world: x.world.map((v) => Math.round(v * 10) / 10), fit: G.toWorld(t, x.here).map((v) => Math.round(v * 10) / 10), loo: loo.get(x.name) ?? null }));
  const src = e.fit.picture ?? srcOf(e.id);
  return { id: e.id, file: src ? path.join(DATA, ...decodeURIComponent(src).split("/")) : null, box, outline: edge, mesh: { nx, ny, uv }, ties };
}
for (const e of cat.filter((x) => x.fit?.anchor)) {      // set by one town and its own scale: a proof of where it sits
  const mp = maps.find((m) => m.id === e.id);
  if (!mp) continue;
  const a = e.fit.anchor;
  info(`${e.id}: set by ${a.name} and its own scale (${e.fit.miles_across} miles across), north up: no ties to check`);
  jobs.push(proofJob(e, { m: mp.m, warp: null }, [{ name: a.name, here: a.here, world: a.world }]));
}
for (const e of cat.filter((x) => x.fit?.ties && !x.fit.on)) {
  const tl = G.tiesOf(e, maps);
  if (tl.error) continue;                                   // chain() already failed it above
  const r = G.fitTies(tl.ties, { reach: e.fit.reach ?? null, smooth: e.fit.smooth ?? null, warp: e.fit.warp !== false });
  if (r.error) continue;
  const line = `${e.id}: ${tl.ties.length} ties${e.fit.via ? ` through ${e.fit.via}` : ""}, worst ${r.worstPct}% (${r.worstName})${r.warp ? " through the warp" : ", no warp"}; ` + r.misses.map((x) => `${x.name} ${x.pct}%`).join(", ");
  (r.worstPct <= 3 ? pass : fail)(`fit ${line}`);
  info(`${e.id}: the affine fit alone misses by up to ${r.affine.worstPct}% (${r.affine.worstName})` + (r.warp ? `; warp reach ${r.reach} of the width, smoothing ${r.ridge}` : ""));
  if (r.loo) info(`${e.id}: each town left out of the ties lands within ${r.loo.worstPct}% (${r.loo.worstName}), rms ${r.loo.rmsPct}% (the affine fit alone: rms ${r.looPlainPct}%); ` + r.loo.misses.map((x) => `${x.name} ${x.pct}%`).join(", "));
  jobs.push(proofJob(e, r, tl.ties));
  const span = G.worldSize(r.m).map((v) => Math.round(v * (mpp ?? 0)));
  info(`${e.id} shows about ${span[0]} x ${span[1]} miles of the world`);
}
// a map drawn as another (fit.on): the affine fit between the two pictures, and the proof through the other's fit
for (const e of cat.filter((x) => x.fit?.on)) {
  const mp = maps.find((m) => m.id === e.id), of = maps.find((m) => m.id === e.fit.on);
  if (!mp || !of) continue;                                 // chain() already failed it above
  const r = G.onFit(e.fit, maps);
  if (r.error) { fail(`fit ${e.id}`, r.error); continue; }
  (r.fit.worstPct <= 3 ? pass : fail)(`fit ${e.id}: drawn as ${e.fit.on}, ${e.fit.ties.length} ties, worst ${r.fit.worstPct}% (${r.fit.worstName}) of its width there; ` +
    r.fit.misses.map((x) => `${x.name} ${x.pct}%`).join(", "));
  jobs.push(proofJob(e, { m: mp.m, warp: mp.warp }, e.fit.ties.map((t) => ({ name: t.name, here: t.here, world: G.toWorld(of, t.there) }))));
  info(`${e.id} shows about ${G.worldSize(mp.m).map((v) => Math.round(v * (mpp ?? 0))).join(" x ")} miles of the world`);
}
// a crop of another map (fit.crop): exact by its corners; its check towns must land where the bigger map puts them
for (const e of cat.filter((x) => x.fit?.crop)) {
  const mp = maps.find((m) => m.id === e.id), of = maps.find((m) => m.id === e.fit.crop.of);
  if (!mp || !of) continue;
  const W = G.worldSize(mp.m)[0];
  const check = (e.fit.crop.check ?? []).map((t) => ({ name: t.name, here: t.here, world: G.toWorld(of, t.there) }));
  const misses = check.map((t) => ({ name: t.name, pct: Math.round(G.dist(G.toWorld(mp, t.here), t.world) / W * 1000) / 10 }));
  const worst = misses.reduce((a, b) => (b.pct > a.pct ? b : a), { name: "-", pct: 0 });
  (check.length && worst.pct <= 3 ? pass : fail)(`crop ${e.id} of ${of.id}: ${check.length} check towns, worst ${worst.pct}% (${worst.name}); ` + misses.map((x) => `${x.name} ${x.pct}%`).join(", "));
  jobs.push(proofJob(e, { m: mp.m, warp: mp.warp }, check));
}
// the official map's own scale against the sheet's: the two ought to agree (the brief's 15% check)
for (const e of cat.filter((x) => x.fit?.ties && x.fit.miles_across)) {
  const m = maps.find((x) => x.id === e.id);
  if (!m || !mpp) continue;
  const sheetMiles = G.worldSize(m.m)[0] * mpp, own = Number(e.fit.miles_across);
  const off = Math.abs(sheetMiles - own) / own;
  (off <= 0.15 ? pass : info)(`${e.id}: ${Math.round(own)} miles across by its own scale, ${Math.round(sheetMiles)} by the sheet's (${Math.round(off * 100)}% apart)` +
    (m.own ? "; the DM's miles use this map's scale where it is the closest scaled map" : "; its bar is kept out of the DM's miles (own: false)"));
}
const job = path.join(LOOK, "proof-job.json");
fs.writeFileSync(job, JSON.stringify({ out: LOOK, sheet: sheetFile, maps: jobs }, null, 1));
if (jobs.length) {
  info("drawing the proofs (python proof.py)");
  const r = python([path.join(HERE, "proof.py"), job]);
  if (!r || r.status !== 0) fail("proof.py ran", (r?.stderr || r?.stdout || "no python").slice(-1500));
  else {
    const res = JSON.parse(r.stdout.trim().split("\n").pop());
    for (const m of res.maps) (m.error ? fail : pass)(`proof ${m.id}`, m.error ?? `look\\proof-${m.id}.jpg and proof-${m.id}-sheet.jpg`);
    for (const w of res.warnings ?? []) info(w);
  }
} else info("no tied map yet: no proofs");
console.log(fails ? `${fails} step(s) FAILED` : "all steps passed");
process.exit(fails ? 1 : 0);
