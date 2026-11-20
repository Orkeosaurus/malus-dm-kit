// Region travel: cut the world sheet and draw the proofs of the ties (2026-11-20, thread "Build region-map travel").
// Brief: project-files/briefs/region-travel.md, "1. The world sheet" step 3 and "2. Tying the official maps".
// Run from the clone's top folder, after look.mjs has fetched the sheet:
//   node dm-kit/build-test/region-travel/proof.mjs           cut (only what changed) and draw every tied map's proof
//   node dm-kit/build-test/region-travel/proof.mjs --force   cut every picture again
// Writes only under %LOCALAPPDATA%\FoundryVTT\Data\assets\malus-maps\old-world\ (the cuts, outside the repo) and its
// look\ folder (the proofs). Changes nothing in the Foundry world.
// Prints each tied map's fit (worst miss in per cent of the map's width: a tie set passes at 3% or less), PASS / FAIL /
// INFO lines, and exits 1 if a step failed. The build thread then looks at look\proof-<id>.jpg.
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
const report = (() => { try { return JSON.parse(fs.readFileSync(path.join(LOOK, "report.json"), "utf8")); } catch { return null; } })();
const srcOf = (id) => {
  const c = report?.world?.catalogue?.find((x) => x.id === id);
  if (c?.src) return c.src;
  for (const list of Object.values(report?.world?.packs ?? {})) for (const x of list ?? []) if (x?.src && x.id === cat.find((e) => e.id === id)?.source?.id) return x.src;
  return cat.find((e) => e.id === id)?.source?.img ?? cat.find((e) => e.id === id)?.art ?? null;
};
const { maps, mpp, errors } = G.chain(cat, sheets);
for (const e of errors) fail("a tie set", e);
info(`miles per sheet pixel: ${mpp ?? "not set"}${sheets.sheet?.miles_spread != null ? ` (spread ${Math.round(sheets.sheet.miles_spread * 100)}%)` : ""}`);
const jobs = [];
for (const e of cat.filter((x) => x.fit?.ties)) {
  const r = G.fitAffine(e.fit.ties);
  if (r.error) continue;
  const line = `${e.id}: ${e.fit.ties.length} ties, worst ${r.worstPct}% (${r.worstName}), rms ${r.rms} px; ` + r.misses.map((x) => `${x.name} ${x.pct}%`).join(", ");
  (r.worstPct <= 3 ? pass : fail)(`fit ${line}`);
  const src = e.fit.picture ?? srcOf(e.id);
  jobs.push({ id: e.id, file: src ? path.join(DATA, ...decodeURIComponent(src).split("/")) : null, m: r.m, ties: e.fit.ties });
  const span = G.worldSize(r.m).map((v) => Math.round(v * (mpp ?? 0)));
  info(`${e.id} shows about ${span[0]} x ${span[1]} miles of the world`);
}
// the official map's own scale against the sheet's: the two ought to agree (the brief's 15% check)
for (const e of cat.filter((x) => x.fit?.ties && x.fit.miles_across)) {
  const m = maps.find((x) => x.id === e.id);
  if (!m || !mpp) continue;
  const sheetMiles = G.worldSize(m.m)[0] * mpp, own = Number(e.fit.miles_across);
  const off = Math.abs(sheetMiles - own) / own;
  (off <= 0.15 ? pass : info)(`${e.id}: ${Math.round(own)} miles across by its own scale, ${Math.round(sheetMiles)} by the sheet's (${Math.round(off * 100)}% apart)`);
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
