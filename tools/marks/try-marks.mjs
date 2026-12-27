// Tries a ready map's marks on the placement engine, with no Foundry. Token placement Build 2 (2026-11-27, spec #2,
// brief project-files/briefs/token-placement.md, "The marking job"). It lays the map out as the Scene Maker would
// (the pack scene's walls, moved by the entry's shift; the marks in picture pixels) and says what is wrong with the
// marks, then casts a set of roles one after another and gives each point, for the proof sheet (tools/marks/sheet.py).
//
//   node tools/marks/try-marks.mjs <scene.json> <map id>[:<floor> | @<variant>] [<out points.json>]
//
// <scene.json> is the pack scene as tools/marks/foundry_pack.py prints it (map art data: keep it out of the repo); "-" for a map that
// is a picture alone (source.img), whose size, squares and walls are in the entry.
// The entry is read from dm-kit/foundry/map-catalogue.json. Exit code 1 when a mark is wrong. A CUT line names ground
// the marks close off and what does it: right for a river's far bank, wrong for a ramp marked as furniture (#134).
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const P = createRequire(import.meta.url)(path.join(ROOT, "dm-kit/foundry/placement.js"));
const ROLES = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/placement-roles.json"), "utf8"));
const CAT = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/map-catalogue.json"), "utf8"));

export function entryFor(id, floor) {
  if (id.includes("@")) {                      // map@variant: a night or winter picture that carries its own marks
    const [mid, vn] = id.split("@"), e = CAT.maps.find(m => m.id === mid);
    const v = e && Object.values(e.variants ?? {}).map(g => g?.[vn]).find(Boolean);
    if (!v) throw new Error(`${mid} has no variant ${vn}`);
    return v.marks ? { ...e, marks: v.marks, shift: v.shift ?? null, ways_in: v.ways_in ?? [], spots: v.spots ?? [] } : e;
  }
  const e = CAT.maps.find(m => m.id === id);
  if (!e) throw new Error(`no map ${id} in the catalogue`);
  const f = floor ? (e.floors ?? []).find(x => x.name === floor) : null;
  if (floor && !f) throw new Error(`${id} has no floor ${floor}`);
  if (!f || (f.source?.pack === e.source?.pack && f.source?.id === e.source?.id)) return e;
  return { ...e, marks: f.marks ?? null, shift: f.shift ?? null, ways_in: f.ways_in ?? [], spots: f.spots ?? [] };
}

// a map that is a picture alone, as the Scene Maker makes its scene (scene-maker.js pictureScene)
export const pictureScene = (entry) => ({ width: entry.source.width, height: entry.source.height, padding: 0, grid: { size: entry.source.grid },
  walls: P.wallsOf(entry.marks).map(w => ({ c: w.c, move: w.feet ? 20 : 0, sight: w.eyes ? 20 : 0, door: w.door ? 1 : 0, ds: w.open ? 1 : 0 })) });

export function layout(sc, entry) {
  const g = sc.grid, size = (typeof g === "object" ? g?.size : g) || 100, pad = sc.padding ?? 0.25;
  // Foundry v14's scene rect: the padding by the scene's own grid size, less shiftX/shiftY (tools/marks/sheet.py)
  const X = Math.ceil(sc.width * pad / size) * size - (sc.shiftX ?? 0), Y = Math.ceil(sc.height * pad / size) * size - (sc.shiftY ?? 0);
  const [hx, hy] = Array.isArray(entry.shift) ? entry.shift.map(Number) : [0, 0];
  const walls = (sc.walls ?? []).map((w, i) => ({ id: w._id ?? `w${i}`, c: [w.c[0] + hx, w.c[1] + hy, w.c[2] + hx, w.c[3] + hy],
    move: (w.move ?? 20) !== 0, sight: (w.sight ?? w.sense ?? 20) !== 0, door: w.door ?? 0, ds: w.ds ?? 0 }));
  const mk = entry.marks ? P.fromMarks(entry.marks, { x: X, y: Y }, 1) : { rooms: [], areas: [], solids: [], spots: [] };
  const named = new Set(mk.spots.map(s => s.name.toLowerCase()));
  const spots = [...mk.spots, ...(entry.spots ?? []).filter(s => !named.has(s.name.toLowerCase())).map(s => ({ name: s.name, at: { x: X + s.at[0], y: Y + s.at[1] }, kind: s.kind ?? null }))];
  const map = { bounds: { x: X, y: Y, w: sc.width, h: sc.height }, size, yards: 2, walls, props: [], tokens: [], rooms: mk.rooms, areas: mk.areas,
    solids: mk.solids, spots, ways: (entry.ways_in ?? []).map(w => ({ name: w.name, at: { x: X + w.at[0], y: Y + w.at[1] } })), marked: !!entry.marks };
  return { map, X, Y, size };
}

// what is wrong with the marks themselves: a spot, seat, room point or way in on furniture or a wall, off the picture
export function lintMarks(sc, entry) {
  const { map, X, Y } = layout(sc, entry), eng = P.prepare(map), out = [];
  const pic = p => [Math.round(p.x - X), Math.round(p.y - Y)];
  const off = p => p.x < X || p.y < Y || p.x > X + sc.width || p.y > Y + sc.height;
  for (const r of map.rooms) {
    if (off(r.at)) out.push(`room "${r.name}" ${pic(r.at)} is off the picture`);
    else if (eng.free(r.at, 0.5, { ignoreTokens: true }).some(w => /furniture|wall/.test(w))) out.push(`room "${r.name}" ${pic(r.at)}: ${eng.free(r.at, 0.5).join(", ")}`);
  }
  for (const s of map.spots) {
    const pts = s.seats?.length ? s.seats : [s.at];
    for (const p of pts) {
      if (off(p)) { out.push(`spot "${s.name}" ${pic(p)} is off the picture`); continue; }
      const why = eng.free(p, Number(s.size ?? 1), ["bed", "stall"].includes(s.kind) || s.seats?.length ? { onFurniture: true } : {});   // seats sit at the furniture, as the engine places them
      if (why.length) out.push(`spot "${s.name}"${s.seats?.length ? " seat" : ""} ${pic(p)}: ${why.join(", ")}`);
    }
  }
  for (const w of map.ways) {
    const why = eng.free(w.at, 1);
    if (why.length) out.push(`way in "${w.name}" ${pic(w.at)}: ${why.join(", ")}`);
  }
  for (const s of entry.marks?.solid ?? []) {
    const box = Array.isArray(s) ? s : null;
    if (box && (box[2] <= 0 || box[3] <= 0)) out.push(`solid ${JSON.stringify(s)} has no size`);
  }
  return { problems: out, eng, map, X, Y };
}

// the ground the map's furniture or water cuts off from the rest, squares counted with every door open: a river's far
// bank belongs here, ground behind a ramp or steps marked as furniture does not (boxed in, #134). Ground
// behind walls is left out: another floor drawn beside this one, a sealed cave.
export function cutGround(sc, entry) {
  const { map, X, Y, size: S } = layout(sc, entry), eng = P.prepare({ ...map, grid: { square: true, x: 0, y: 0 } });
  const open = { throughClosed: true, key: true }, seen = new Set(), pieces = [];
  for (let y = Y + S / 2; y < Y + sc.height; y += S) for (let x = X + S / 2; x < X + sc.width; x += S) {
    const p = eng.snap({ x, y }, 1), k = `${p.x},${p.y}`;
    if (seen.has(k) || eng.free(p, 1).length) continue;
    seen.add(k);
    const home = pieces.find(c => eng.route(p, c[0], 1, open).ok);
    if (home) home.push(p); else pieces.push([p]);
  }
  const [main, ...rest] = pieces.sort((a, b) => b.length - a.length);
  return rest.map(c => ({ squares: c.length, at: [Math.round(c[0].x - X), Math.round(c[0].y - Y)], words: eng.describe(c[0]), ...eng.route(c[0], main[0], 1, open) }))
    .filter(c => c.solids).map(({ squares, at, words, why }) => ({ squares, at, words, why }));
}

const CAST = [["barkeep", 1, 1], ["patron", 4, 1], ["guard", 1, 1], ["horse", 2, 2], ["stablehand", 1, 1], ["merchant", 1, 1], ["smith", 1, 1],
  ["cook", 1, 1], ["priest", 1, 1], ["sleeper", 1, 1], ["prisoner", 1, 1], ["lookout", 1, 1]];

export function tryCast(sc, entry, cast = CAST) {
  const { map, X, Y } = layout(sc, entry), eng = P.prepare(map), out = [];
  let k = 0;
  for (const [role, n, size] of cast) {
    const r = eng.place({ role, n, size, side: "neutral", seed: 7 }, ROLES);
    for (const p of r.points ?? []) {
      eng.addToken({ id: `t${k++}`, name: role, x: p.x, y: p.y, w: size * map.size, h: size * map.size });
      out.push({ who: role, x: p.x - X, y: p.y - Y, size, words: p.words, note: r.note || "" });
    }
    if (r.error) out.push({ who: role, error: r.error });
    else if ((r.points ?? []).length < n) out.push({ who: role, error: `room for ${(r.points ?? []).length} of ${n} (${r.note})` });
  }
  const bad = eng.findings();
  return { points: out, findings: bad, rooms: eng.rooms().filter(r => r.area > 4).map(r => ({ name: r.name, named: r.named, at: [Math.round(r.centre.x - X), Math.round(r.centre.y - Y)], area: r.area })) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [scenePath, idf, outPath] = process.argv.slice(2);
  if (!scenePath || !idf) { console.log("node tools/marks/try-marks.mjs <scene.json> <map id>[:<floor> | @<variant>] [<out points.json>]"); process.exit(2); }
  const [id, floor] = idf.split(":");
  const entry = entryFor(id, floor);
  let sc = scenePath === "-" ? pictureScene(entry) : JSON.parse(readFileSync(scenePath, "utf8"));
  if (!sc.walls && Object.keys(sc).length === 1) sc = Object.values(sc)[0];
  const lint = lintMarks(sc, entry);
  const res = tryCast(sc, entry);
  for (const p of lint.problems) console.log(`MARK  ${p}`);
  for (const c of cutGround(sc, entry)) console.log(`CUT   ${c.squares} square${c.squares === 1 ? "" : "s"} at [${c.at}] ${c.words}: ${c.why}`);
  for (const p of res.points) console.log(p.error ? `CAST  ${p.who}: ${p.error}` : `CAST  ${p.who.padEnd(10)} [${Math.round(p.x)}, ${Math.round(p.y)}] ${p.words}${p.note ? `  (${p.note})` : ""}`);
  for (const f of res.findings) console.log(`FIND  ${f.name}: ${f.why.join(", ")}`);
  for (const r of res.rooms) console.log(`ROOM  ${r.named ? r.name : `(unnamed) ${r.name}`} at ${r.at} (${r.area} cells)`);
  if (outPath) writeFileSync(outPath, JSON.stringify(res.points.filter(p => !p.error), null, 1));
  process.exit(lint.problems.length ? 1 : 0);
}
