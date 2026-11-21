// Region travel Build 2: the fan distance table as text the DM can grep (2026-11-20, thread "Build region-map travel").
// Brief: project-files/briefs/region-travel.md, R2-5 ("WFRP Travel Distances Guide", Jackdays, on Gitzman's page).
// Read on the PC on 2026-11-20 (look.mjs --build2): "Travel Distances in the Empire", a 9-page PDF with a text layer,
// 279 routes in miles (141 road, 84 river, 42 sea), each with an average, the Gitzman map's figure and the official
// maps' figure, between 44 Empire towns and out to Marienburg, Kislev, Bretonnia, Norsca, the dwarf holds and the
// Border Princes. Kept, not dropped: the owned books give few town-to-town miles, and its figures sit within the spread
// of the maps themselves (Altdorf to Bögenhafen: 90 by road in the table; in a straight line 102 by the Core Reikland
// map's scale, 92 by the world sheet, 140 by the Enemy in Shadows map's bar). The DM uses it as a fan table: the books
// win where they speak.
// Run from the clone's top folder:  node dm-kit/build-test/region-travel/fan-table.mjs
// It finds the PDF beside the world sheet (Data\assets\malus-maps\old-world\, "distance" or "travel" in its name) and
// writes dm-kit\books\fan_travel_distances.txt: the DM's books folder, kept out of git like the books. It prints only
// counts and the shape of the lines, never the table. It changes nothing in Foundry.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = process.cwd();
if (!fs.existsSync(path.join(REPO, "tools", "claude-login.mjs"))) { console.log("FAIL run this from the clone's top folder"); process.exit(1); }
const DATA = path.join(process.env.LOCALAPPDATA ?? "", "FoundryVTT", "Data");
const OUT = path.join(DATA, "assets", "malus-maps", "old-world");
const DEST = path.join(REPO, "dm-kit", "books", "fan_travel_distances.txt");
let fails = 0;
const pass = (what, detail = "") => console.log(`PASS ${what}${detail ? `: ${detail}` : ""}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };

const pdf = fs.existsSync(OUT) ? fs.readdirSync(OUT).find((f) => /\.pdf$/i.test(f) && /distance|travel/i.test(f)) : null;
if (!pdf) { fail("the distance table's PDF on the PC", `none in ${OUT} (look.mjs --build2 fetches it)`); process.exit(1); }
pass("the distance table's PDF on the PC", path.join(OUT, pdf));
if (!fs.existsSync(path.dirname(DEST))) { fail("the DM's books folder", path.dirname(DEST)); process.exit(1); }
let r = null;
for (const exe of ["python", "py"]) {
  const x = spawnSync(exe, ["-X", "utf8", path.join(HERE, "fan-table.py"), path.join(OUT, pdf), DEST], { encoding: "utf8", maxBuffer: 16 << 20, timeout: 5 * 60000,
    env: { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" } });
  if (x.error?.code === "ENOENT") continue;
  r = x; break;
}
if (!r) { fail("python found (python or py)"); process.exit(1); }
if (r.status !== 0) { fail("fan-table.py ran", (r.stderr || r.stdout || "").slice(-1500)); process.exit(1); }
let res;
try { res = JSON.parse(r.stdout.trim().split("\n").pop()); } catch (e) { fail("fan-table.py answer read", r.stdout.slice(-800)); process.exit(1); }
console.log(`INFO read with ${res.reader}${res.tried?.length ? ` (tried first: ${res.tried.join("; ")})` : ""}: ${res.pages} pages, ${res.chars} characters`);
console.log(`INFO ${res.routes} route lines (${Object.entries(res.kinds).map(([k, v]) => `${v} ${k}`).join(", ")}), ${res.starting_places} starting-town headings; line shapes (words W, numbers 9): ${res.line_shapes.join(" / ")}`);
(res.routes >= 200 ? pass : fail)("the table's routes read", `${res.routes} (the look counted 279)`);
(fs.existsSync(DEST) && fs.statSync(DEST).size > 2000 ? pass : fail)("the DM's copy written", `${DEST}, ${fs.existsSync(DEST) ? fs.statSync(DEST).size : 0} bytes`);
console.log(fails ? `${fails} step(s) FAILED` : "all steps passed");
process.exit(fails ? 1 : 0);
