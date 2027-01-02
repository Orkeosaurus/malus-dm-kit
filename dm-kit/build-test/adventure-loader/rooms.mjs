// Adventure loader (thread "Finish the three adventure packs"): the rooms of a module's own scene, so a pack's
// "Put them in" can say where. A module's scene has no Scene Maker marks, so no room of it has a name the DM's cast
// call knows; `at: [x, y]` (yards from the map's top left) works on any map, and this prints those numbers.
//
//   node dm-kit/build-test/adventure-loader/rooms.mjs <scene id or exact name>
//   node dm-kit/build-test/adventure-loader/rooms.mjs <scene id or exact name> --json     the raw walls too, one line
//
// It reads the scene on the hidden Claude login (size, grid, walls, pins, labels, token count) and runs the placement
// engine (dm-kit/foundry/placement.js, the one the cast call uses) here on that plain data: each room's middle in yards
// and in per cent across and down (to match the numbers printed on the picture, `world-change.mjs picture <name>`),
// its floor in square yards, and each door with the two rooms it joins. Reads only. GENERIC: it knows no adventure.
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
if (!existsSync(path.join(ROOT, "tools", "world-change.mjs"))) { console.log("STOPPED    run this from the clone's top folder"); process.exit(2); }
const imp = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
const pc = await imp("tools/world-cli/pc.mjs");
const { findGamePage, evaluate } = await imp("tools/claude-login.mjs");
const P = createRequire(import.meta.url)(path.join(ROOT, "dm-kit/foundry/placement.js"));

const say = (s) => console.log(s);
const stop = (m) => { say(`STOPPED    ${m}`); process.exit(1); };
const asked = process.argv[2], json = process.argv.includes("--json");
if (!asked || asked.startsWith("--")) stop("node dm-kit/build-test/adventure-loader/rooms.mjs <scene id or exact name> [--json]");
const g = pc.gameState();
if (g !== "off") stop(`game check says "${g}": this runs while nobody plays`);
const { page, why } = await findGamePage();
if (!page) stop(`the hidden Claude login is not up (${why})`);

const s = await evaluate(page, `(() => {
  const q = ${JSON.stringify(asked)}, hits = game.scenes.filter((x) => x.id === q || x.name === q);
  if (hits.length !== 1) return JSON.stringify({ error: hits.length + " scenes are " + q + (hits.length ? ": " + hits.map((x) => x.id + " in " + (x.folder?.name ?? "no folder")).join(", ") + " (give the id)" : "") });
  const c = hits[0], d = c.dimensions, N = (t, k) => (t ?? {})[k] ?? 0;
  return JSON.stringify({ id: c.id, name: c.name, folder: c.folder?.name ?? null, bounds: { x: d.sceneX, y: d.sceneY, w: d.sceneWidth, h: d.sceneHeight }, size: d.size,
    yards: c.grid.distance, units: c.grid.units, square: c.grid.type === CONST.GRID_TYPES.SQUARE, tokens: c.tokens.size, lights: c.lights.size,
    walls: c.walls.map((w) => ({ id: w.id, c: [...w.c], move: w.move !== N(CONST.WALL_MOVEMENT_TYPES, "NONE"), sight: w.sight !== N(CONST.WALL_SENSE_TYPES, "NONE"), door: w.door ? 1 : 0, ds: w.ds ?? 0 })),
    notes: c.notes.map((n) => ({ text: n.text || n.page?.name || n.entry?.name || "", x: n.x, y: n.y })),
    labels: c.drawings.filter((x) => x.text).map((x) => ({ text: x.text, x: x.x + (x.shape?.width ?? 0) / 2, y: x.y + (x.shape?.height ?? 0) / 2 })) });
})()`, 60000).then(JSON.parse);
if (s.error) stop(s.error);

const { bounds: B, size: S } = s, yd = s.yards || 2;
const yards = (p) => `[${((p.x - B.x) * yd / S).toFixed(1)}, ${((p.y - B.y) * yd / S).toFixed(1)}]`;
const pct = (p) => `${Math.round((p.x - B.x) * 100 / B.w)}% across, ${Math.round((p.y - B.y) * 100 / B.h)}% down`;
say(`scene      "${s.name}" ${s.id}, in ${s.folder ?? "no folder"}: ${Math.round(B.w * yd / S)} by ${Math.round(B.h * yd / S)} ${s.units}, ${s.square ? "square grid" : "no squares"} of ${yd}, ${s.walls.length} walls, ${s.lights} lights, ${s.tokens} tokens`);
const eng = P.prepare({ bounds: B, size: S, yards: yd, walls: s.walls.map((w) => ({ ...w, name: null, group: null })), props: [], tokens: [], rooms: [], areas: [], solids: [], spots: [], ways: [], marked: false, grid: s.square ? { square: true, x: 0, y: 0 } : null });
const sqyd = (a) => Math.round(a * (yd / S) ** 2);
const rooms = eng.rooms().filter((r) => sqyd(r.area) >= 2).sort((a, b) => a.centre.y - b.centre.y || a.centre.x - b.centre.x);
for (const r of rooms) say(`room ${String(r.id).padEnd(5)} ${yards(r.centre)} yards  (${pct(r.centre)})  ${sqyd(r.area)} sq yd${r.edge ? "  open to the map's edge" : ""}${eng.regionAt(r.centre) === r.id ? "" : "  (its middle lies in another room)"}`);
for (const w of s.walls.filter((x) => x.door)) {
  const [x1, y1, x2, y2] = w.c, m = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, L = Math.hypot(x2 - x1, y2 - y1) || 1, n = { x: -(y2 - y1) / L * S * 0.6, y: (x2 - x1) / L * S * 0.6 };
  say(`door       ${yards(m)} yards  (${pct(m)})  joins room ${eng.regionAt({ x: m.x + n.x, y: m.y + n.y })} and room ${eng.regionAt({ x: m.x - n.x, y: m.y - n.y })}${w.ds === 2 ? ", locked" : ""}`);
}
for (const n of s.notes) say(`pin        ${yards(n)} yards  (${pct(n)})  "${n.text}" in room ${eng.regionAt(n)}`);
for (const n of s.labels) say(`label      ${yards(n)} yards  (${pct(n)})  "${n.text}" in room ${eng.regionAt(n)}`);
if (json) say(`json       ${JSON.stringify({ bounds: B, size: S, yards: yd, square: s.square, walls: s.walls.map((w) => [...w.c, w.move ? 1 : 0, w.sight ? 1 : 0, w.door, w.ds]) })}`);
process.exit(0);
