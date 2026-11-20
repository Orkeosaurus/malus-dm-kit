// Region travel Build 1: the campaign's present place on the travel maps (2026-11-20, thread "Build region-map travel").
// Brief: project-files/briefs/region-travel.md, Build 1: "Frohnbach's pin and the picture for Dustin; the party's tokens
// set at the campaign's present place (on the Reikwald road short of Frohnbach, by set with that why)".
// A script on the hidden login, not a world change file: it runs the Scene Maker's journey ops (the Malus Narrator
// module's travel state, scenes and pins), which World CLI cannot.
// Run from the clone's top folder, after test-travel.mjs has passed:
//   node dm-kit/build-test/region-travel/place-party.mjs
// It backs up the world, then in the campaign: pins Frohnbach (heard of: the party has not been there yet), sets every
// PC half a day short of it on the road from Altdorf (campaign-log.md, "Current situation"), adopts any Journey scene
// made before this build (its marker hidden, its pins kept as places), and prepares the closest map that holds the
// party (not shown: the DM shows it at the next session). It changes no PC sheet and activates no scene.
// Then it draws look\frohnbach.jpg (picture.py): that map around Frohnbach, with the pin and the party, for Dustin.
// Frohnbach is on no book map. The campaign log puts it on the river Frohn, deep in the Reikwald, half a day past the
// Hooded Man inn and ferry, between Altdorf and Bögenhafen, and the party on the forest road heading for the Hooded Man
// (brief R2-4). Both are read on the Altdorf and Bögenhafen map (Enemy in Shadows), the one the players will see, by its
// own mile bar (1 mile = 0.711% across, 0.460% down; read on the PC, 2026-11-20). There the road from Altdorf follows
// the Bögen's north bank to Trosreut (dot at 8.18, 64.73), where the river turns from south-west to south, then runs
// south through deep forest down its west bank. No bridge or ferry is drawn, so the Hooded Man's ferry goes at that
// bend and the party stands there (8.1, 64.9). Frohnbach goes 12 road-miles (half a day) on, on the west bank between
// the road (6.1 across) and the river (6.9) at 70.0 down, where the Frohn would meet the Bögen (6.75, 70.0). Read on
// the Reikland map, the same spot had landed 4 miles off this map's Bögen, hence this map. Dustin drags the pin if it
// is wrong: a GM's drag of a pin moves the place in the world (travel.js).
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ON_MAP = "altdorf-bogenhafen";   // the map the per cents below are read on: the one the players will see
const FROHNBACH = [6.75, 70.0];        // per cent across, down: the west bank, where the Frohn would meet the Bögen
const PARTY = [8.1, 64.9];             // per cent across, down: the Bögen's bend at Trosreut, the Hooded Man's ferry
const PICTURE_MILES = 60;          // the picture shows about this many miles across
const WHY = "the campaign's present place: on the Reikwald road, half a day short of Frohnbach (campaign log, Current situation)";

const REPO = process.cwd();
if (!fs.existsSync(path.join(REPO, "tools", "claude-login.mjs"))) { console.log("FAIL run this from the clone's top folder"); process.exit(1); }
const { findGamePage, evaluate } = await import(pathToFileURL(path.join(REPO, "tools", "claude-login.mjs")).href);
const DATA = path.join(process.env.LOCALAPPDATA ?? "", "FoundryVTT", "Data");
let fails = 0;
const pass = (what, detail = "") => console.log(`PASS ${what}${detail ? `: ${detail}` : ""}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${String(what).replace(/\n/g, "\n     ")}`);
const stop = (why) => { fail(why); console.log(`${fails} step(s) FAILED`); process.exit(1); };

const on = spawnSync(process.execPath, [path.join(REPO, "tools", "game-on.mjs")], { encoding: "utf8" }).stdout.trim();
if (on !== "off") stop(`players out of the game (tools/game-on.mjs says "${on}")`);
const page = (await findGamePage()).page;
if (!page) stop("the hidden Claude login in the Malus world");
try {
  const pc = await import(pathToFileURL(path.join(REPO, "tools", "world-cli", "pc.mjs")).href);
  const b = pc.backupWorld();
  pass("world backed up", `${b.path} (${b.files} files)`);
} catch (e) { stop(`world backup: ${e.message}`); }

async function place({ onMap, fPct, pPct, why, picMiles }) {
  const T = globalThis.MalusTravel, G = T?.geo;
  if (!T) return { error: "MalusTravel is not loaded in the hidden login (reload it)" };
  if (T.testing) T.testRun(null);
  const SM = async (args) => String(await game.macros.getName("Scene Maker").execute({ args: { space: "campaign", ...args } }));
  const out = {};
  const ch = await T.loadChain(true);
  if (!ch.mpp) return { error: "the chain has no miles per px (world-sheets.json not deployed?)" };
  const on = ch.maps.find((m) => m.id === onMap);
  if (!on?.m) return { error: `the ${onMap} map has no fit in the chain (map-catalogue.json not deployed?)` };
  const F = G.toWorld(on, fPct).map(Math.round), P = G.toWorld(on, pPct).map(Math.round);
  out.frohnbach = F; out.party = P;
  out.pin = await SM({ action: "journey", op: "pin", name: "Frohnbach", at: { world: F } });
  out.set = await SM({ action: "journey", op: "set", who: "party", at: { world: P }, why });
  out.adopted = [];
  for (const s of game.scenes.filter((x) => !x.flags?.world?.tutorial && !x.flags?.world?.travelTest && !x.flags?.world?.buildBin && x.flags?.world?.sceneMaker?.journey)) {
    if (await T.adopt(s)) { await T.sync(s); out.adopted.push(s.name); }
  }
  out.show = await SM({ action: "journey", op: "show", go: false });
  out.where = await SM({ action: "journey", op: "where" });
  out.status = String(await game.macros.getName("DM Helper").execute({ args: { action: "status" } })).split("\n").find((l) => /Travel maps:/.test(l)) ?? null;
  // what the picture needs: the resting map's picture, and per cent of it for the middle, the width and each mark,
  // worked out through the scene's own fit (its warp too)
  const st = T.readState("campaign");
  const pts = T.party("campaign").map((a) => st.pcs?.[a.id]?.w).filter(Boolean);
  const rest = G.restingMap(ch.maps.filter((m) => m.kind !== "town"), pts);
  const scene = T.travelScenes("campaign").find((s) => s.flags.world.travel.map === rest?.id);
  const lv = (() => { try { return scene?.initialLevel ?? scene?.levels?.contents?.[0] ?? null; } catch (e) { return null; } })();
  if (scene) {
    const tf = scene.flags.world.travel, pc = (w) => G.toMap(tf, w)?.map((x) => Math.round(x * 100) / 100) ?? null;
    // the picture's width and its caption in the map's own miles (its printed bar) where the catalogue has them, as the
    // players will read it; else the sheet's
    const own = Number(ch.cat?.find((x) => x.id === rest.id)?.fit?.miles_across) || null;
    const mapMiles = own ?? G.worldSize(tf)[0] * ch.mpp;
    const at = pc(F);
    out.picture = {
      scene: scene.name, src: lv?.background?.src ?? scene.background?.src ?? null, at, half: picMiles / 2 / mapMiles * 100, mapMiles,
      marks: [...st.places.map((p) => ({ name: p.name, at: pc(p.w), kind: p.visited ? "visited" : "heard" })),
        ...T.party("campaign").filter((a) => st.pcs?.[a.id]?.w).map((a) => ({ name: a.name.split(/\s+/)[0], at: pc(st.pcs[a.id].w), kind: "pc",
          colour: game.users.find((u) => !u.isGM && u.character?.id === a.id)?.color?.css ?? "#c9a86a" }))].filter((x) => x.at),
    };
  } else out.picture = null;
  out.restMap = rest?.id ?? null;
  return out;
}

const r = await evaluate(page, `(${place.toString()})(${JSON.stringify({ onMap: ON_MAP, fPct: FROHNBACH, pPct: PARTY, why: WHY, picMiles: PICTURE_MILES })})`, 240000);
if (r.error) stop(r.error);
info(`Frohnbach at world ${r.frohnbach}, the party at world ${r.party}`);
(/Pinned|Moved pin/.test(r.pin) ? pass : fail)("Frohnbach pinned (heard of)", r.pin);
(/^Set /.test(r.set) ? pass : fail)("the party set half a day short of Frohnbach", r.set);
info(`old Journey scenes adopted: ${r.adopted.join("; ") || "none"}`);
(/Prepared|Already prepared/.test(r.show) ? pass : fail)(`the closest map (${r.restMap}) prepared, not shown`, r.show.split("\n")[0]);
info(`where:\n${r.where}`);
(r.status ? pass : fail)("the DM Helper's status has the travel line", r.status);

if (r.picture?.src) {
  const LOOK = path.join(DATA, "assets", "malus-maps", "old-world", "look");
  fs.mkdirSync(LOOK, { recursive: true });
  const job = path.join(LOOK, "frohnbach-job.json"), out = path.join(LOOK, "frohnbach.jpg");
  fs.writeFileSync(job, JSON.stringify({ out, file: path.join(DATA, ...decodeURIComponent(r.picture.src).split("/")),
    at: r.picture.at, half: r.picture.half, map_miles: r.picture.mapMiles, marks: r.picture.marks }, null, 1));
  let py = null;
  for (const exe of ["python", "py"]) {
    const x = spawnSync(exe, [path.join(path.dirname(fileURLToPath(import.meta.url)), "picture.py"), job], { encoding: "utf8", maxBuffer: 16 << 20 });
    if (x.error?.code === "ENOENT") continue;
    py = x; break;
  }
  if (!py || py.status !== 0) fail("the Frohnbach picture", (py?.stderr || py?.stdout || "no python").slice(-1200));
  else pass("the Frohnbach picture", `${out} (map "${r.picture.scene}"): look at it, then it goes to Dustin`);
} else fail("the Frohnbach picture", "no prepared scene picture to draw on");
console.log(fails ? `${fails} step(s) FAILED` : "all steps passed");
process.exit(fails ? 1 : 0);
