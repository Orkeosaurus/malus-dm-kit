// Bad maps (#188): read a travel map's villages off its picture, by eye (2027-01-01, thread "Build maps that can be wrong").
// Code reads only the names a pack scene carries as notes; most villages are printed in the picture alone. This tool
// lets a PC session that can see pictures list them, once for each map. What it lists is the map's own content: it is kept
// in the world (setting malus-narrator.partyMapPlaces), never in the repo, and the tiles stay in shots/ (git ignores it).
// Run from the clone's top folder, the hidden Claude login up, a travel scene of the map in the world (the bad maps
// test makes one: test-bad-maps.mjs --trial):
//   node dm-kit/build-test/bad-maps/map-places.mjs tiles <map> [cols] [rows]   cut the picture in tiles with a ruler in per cent
//   node dm-kit/build-test/bad-maps/map-places.mjs add <map> "Name|ex|ey|bx|by|bw[|town]" ...
//        ex, ey: the middle of the place's emblem; bx, by: the middle of its name (its banner); bw: the name's width.
//        All in per cent of the WHOLE picture, read off the tile's ruler (x of the width, y of the height; bw of the width).
//        town: a walled town or a city, never wrong. The same name again replaces the entry.
//   node dm-kit/build-test/bad-maps/map-places.mjs remove <map> "Name" ...
//   node dm-kit/build-test/bad-maps/map-places.mjs list <map>
//   node dm-kit/build-test/bad-maps/map-places.mjs overlay <map> [cols] [rows]   the tiles again, each entry drawn on: LOOK and mend
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = process.cwd();
if (!fs.existsSync(path.join(REPO, "tools", "claude-login.mjs"))) { console.log("FAIL run this from the clone's top folder"); process.exit(1); }
const { findGamePage, evaluate } = await import(pathToFileURL(path.join(REPO, "tools", "claude-login.mjs")).href);
const [cmd, map, ...rest] = process.argv.slice(2);
const stop = (why) => { console.log(`FAIL ${why}`); process.exit(1); };
if (!["tiles", "add", "remove", "list", "overlay"].includes(cmd) || !map) stop("usage: map-places.mjs tiles|add|remove|list|overlay <map> ... (see the file's head)");
const { page } = await findGamePage();
if (!page) stop("the hidden Claude login in the Malus world");
const P = (fn, arg = null, ms = 120000) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);

// ---------- in-page parts ----------
async function store({ map, add, remove }) {
  const fold = (s) => String(s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const all = foundry.utils.deepClone(game.settings.get("malus-narrator", "partyMapPlaces") ?? {});
  let list = Array.isArray(all[map]) ? all[map] : [];
  for (const x of add ?? []) { list = list.filter((y) => fold(y.name) !== fold(x.name)); list.push(x); }
  for (const n of remove ?? []) list = list.filter((y) => fold(y.name) !== fold(n));
  list.sort((a, b) => a.e[1] - b.e[1] || a.e[0] - b.e[0]);
  if (add?.length || remove?.length) { all[map] = list; await game.settings.set("malus-narrator", "partyMapPlaces", all); }
  return list;
}
// one tile of the map's picture with a ruler in per cent of the whole picture; marks: the entries drawn on
async function tile({ map, box, marks, h }) {
  const scene = game.scenes.find((s) => s.flags?.world?.travel?.map === map && Array.isArray(s.flags.world.travel.m));
  if (!scene) return { error: `no travel scene of "${map}" in the world: run test-bad-maps.mjs --trial first` };
  const lv = scene.initialLevel ?? scene.levels?.contents?.[0] ?? null, src = lv?.background?.src ?? scene.background?.src;
  const img = globalThis.__placesImg?.src0 === src ? globalThis.__placesImg : await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(`cannot load ${src}`)); i.src = src; i.src0 = src; });
  globalThis.__placesImg = img;
  const [x0, y0, x1, y1] = box, W = 1560, sw = (x1 - x0) / 100 * img.naturalWidth, sh = (y1 - y0) / 100 * img.naturalHeight, H = Math.round(W * sh / sw);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  c.drawImage(img, x0 / 100 * img.naturalWidth, y0 / 100 * img.naturalHeight, sw, sh, 0, 0, W, H);
  const X = (x) => (x - x0) / (x1 - x0) * W, Y = (y) => (y - y0) / (y1 - y0) * H;
  c.font = "bold 15px sans-serif"; c.textBaseline = "top";
  const label = (t, x, y) => { c.fillStyle = "rgba(255,255,255,0.85)"; c.fillRect(x, y, c.measureText(t).width + 6, 18); c.fillStyle = "#c00000"; c.fillText(t, x + 3, y + 2); };
  for (let x = Math.ceil(x0); x <= x1; x++) { c.strokeStyle = x % 5 ? "rgba(200,0,0,0.28)" : "rgba(200,0,0,0.6)"; c.lineWidth = 1; c.beginPath(); c.moveTo(X(x), 0); c.lineTo(X(x), H); c.stroke(); label(String(x), X(x) + 2, 2); label(String(x), X(x) + 2, H - 20); }
  for (let y = Math.ceil(y0); y <= y1; y++) { c.strokeStyle = y % 5 ? "rgba(0,0,200,0.28)" : "rgba(0,0,200,0.6)"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, Y(y)); c.lineTo(W, Y(y)); c.stroke(); label(`y${y}`, 2, Y(y) + 2); label(`y${y}`, W - 44, Y(y) + 2); }
  for (const m of marks ?? []) {
    const [ex, ey] = m.e, b = m.b;
    c.strokeStyle = m.town ? "#0050ff" : "#00c000"; c.lineWidth = 3;
    c.beginPath(); c.arc(X(ex), Y(ey), 12, 0, Math.PI * 2); c.moveTo(X(ex) - 18, Y(ey)); c.lineTo(X(ex) + 18, Y(ey)); c.moveTo(X(ex), Y(ey) - 18); c.lineTo(X(ex), Y(ey) + 18); c.stroke();
    if (b) { const bw = b[2] / (x1 - x0) * W, bh = h / (x1 - x0) * W; c.strokeRect(X(b[0]) - bw / 2, Y(b[1]) - bh / 2, bw, bh); label(m.name, X(b[0]) - bw / 2, Y(b[1]) + bh / 2 + 2); }
  }
  return { jpeg: cv.toDataURL("image/jpeg", 0.88).split(",")[1], size: [img.naturalWidth, img.naturalHeight] };
}

// ---------- the commands ----------
const num = (s) => Number(String(s).replace(/^y/i, ""));
if (cmd === "add") {
  const add = rest.map((t) => {
    const [name, ex, ey, bx, by, bw, town] = t.split("|").map((s) => s.trim());
    const v = [ex, ey, bx, by, bw].map(num);
    if (!name || v.some((n) => !Number.isFinite(n) || n < 0 || n > 100)) stop(`not "Name|ex|ey|bx|by|bw[|town]" in per cent: ${t}`);
    return { name, e: [v[0], v[1]], b: [v[2], v[3], v[4]], ...(town ? { town: true } : {}) };
  });
  if (!add.length) stop("nothing to add");
  const list = await P(store, { map, add });
  console.log(`PASS ${add.length} place(s) kept for ${map}: ${add.map((x) => x.name).join(", ")}. The map now has ${list.length}.`);
} else if (cmd === "remove") {
  const list = await P(store, { map, remove: rest });
  console.log(`PASS removed; ${map} now has ${list.length}.`);
} else if (cmd === "list") {
  const list = await P(store, { map });
  console.log(`INFO ${map}: ${list.length} place(s)`);
  for (const x of list) console.log(`${x.name}|${x.e.join("|")}|${(x.b ?? []).join("|")}${x.town ? "|town" : ""}`);
} else {
  const cols = Math.max(1, Number(rest[0]) || 5), rows = Math.max(1, Number(rest[1]) || 5), over = 1.5;
  const marks = cmd === "overlay" ? await P(store, { map }) : null;
  const dir = path.join(HERE, "shots", cmd === "overlay" ? "overlay" : "tiles");
  fs.mkdirSync(dir, { recursive: true });
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const box = [Math.max(0, c * 100 / cols - over), Math.max(0, r * 100 / rows - over), Math.min(100, (c + 1) * 100 / cols + over), Math.min(100, (r + 1) * 100 / rows + over)];
    const inBox = (m) => m.e[0] >= box[0] && m.e[0] <= box[2] && m.e[1] >= box[1] && m.e[1] <= box[3];
    const t = await P(tile, { map, box, marks: marks?.filter(inBox) ?? null, h: 0.9 }, 180000);
    if (t.error) stop(t.error);
    const file = path.join(dir, `${map}-r${r + 1}c${c + 1}.jpg`);
    fs.writeFileSync(file, Buffer.from(t.jpeg, "base64"));
    console.log(`INFO ${file}: x ${box[0].toFixed(1)} to ${box[2].toFixed(1)}, y ${box[1].toFixed(1)} to ${box[3].toFixed(1)}${marks ? `, ${marks.filter(inBox).length} entries drawn` : ""}`);
  }
  console.log(`PASS ${cols * rows} tiles in ${dir}. Red lines and numbers: x in per cent of the picture's width; blue lines and y-numbers: y in per cent of its height.`);
}
process.exit(0);
