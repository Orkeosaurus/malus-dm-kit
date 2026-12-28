// The ready maps' marks in dm-kit/foundry/map-catalogue.json are well formed (token placement Build 2, 2026-11-27,
// spec #2, brief project-files/briefs/token-placement.md). The marks were made by looking at each picture with its
// walls (tools/marks/), and each proof sheet was looked at; this test keeps them from breaking by hand edits: every
// battle map and every floor that is another picture is marked (a variant that is another picture carries its own),
// the file is written as tools/marks/catalogue.py writes it, shapes are numbers, spot kinds are ones the roles
// know, no stand spot or seat lies inside the map's own furniture, and names are unique.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { layout, pictureScene } from "../marks/try-marks.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CAT = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/map-catalogue.json"), "utf8"));
const ROLES = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/placement-roles.json"), "utf8"));
const P = createRequire(import.meta.url)(path.join(ROOT, "dm-kit/foundry/placement.js"));

// spot kinds the roles want, and the few the marks use for words only
const WANTED = new Set(Object.entries(ROLES).filter(([k]) => !k.startsWith("_")).flatMap(([, r]) => [...(r.wants ?? []), ...(r.else ?? [])])
  .filter(w => !w.includes(":") && !["door", "way-in", "gate", "window", "biggest", "centre", "corner"].includes(w)));
const KINDS = new Set([...WANTED, "door-out", "trough", "gate", "window", "table", "shelf", "well", "fire", "campfire", "pew", "stair", "deck", "tiller", "jetty", "boat"]);
const num = v => typeof v === "number" && Number.isFinite(v);
const pt = (v) => Array.isArray(v) && v.length === 2 && v.every(num);

function marksOf(e) {
  const out = [];
  if (e.marks) out.push([e.id, e.marks]);
  for (const f of e.floors ?? []) {
    const same = f.source?.pack === e.source?.pack && f.source?.id === e.source?.id;
    if (!same) out.push([`${e.id}:${f.name}`, f.marks ?? null]);
  }
  for (const [k, group] of Object.entries(e.variants ?? {})) for (const [n, v] of Object.entries(group ?? {}))
    if (v?.marks) out.push([`${e.id}@${k}:${n}`, v.marks]);
  return out;
}

test("every ready battle map, and every floor that is another picture, is marked", () => {
  const missing = [];
  for (const e of CAT.maps.filter(m => m.kind === "battle")) {
    if (!e.marks) missing.push(e.id);
    for (const [id, m] of marksOf(e).slice(e.marks ? 1 : 0)) if (!m) missing.push(id);
  }
  assert.deepEqual(missing, []);
});

test("the catalogue is written as tools/marks/catalogue.py writes it (one line a mark)", () => {
  const r = spawnSync("python3", [path.join(ROOT, "tools/marks/catalogue.py"), "check"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test("marks are well formed: points, boxes and polygons of numbers, kinds the roles know, unique names", () => {
  const bad = [];
  for (const e of CAT.maps) for (const [id, m] of marksOf(e)) {
    if (!m) continue;
    for (const k of ["rooms", "solid", "areas", "spots"]) if (!Array.isArray(m[k] ?? [])) bad.push(`${id}: ${k} is not a list`);
    const rn = new Set();
    for (const r of m.rooms ?? []) {
      if (typeof r.name !== "string" || !r.name || !pt(r.at)) bad.push(`${id}: room ${JSON.stringify(r)}`);
      if (rn.has(r.name)) bad.push(`${id}: two rooms named ${r.name}`);
      rn.add(r.name);
    }
    for (const s of m.solid ?? []) {
      const ok = Array.isArray(s) ? s.length === 4 && s.every(num) && s[2] > 0 && s[3] > 0
        : s.box ? s.box.length >= 4 && s.box.every(num) && s.box[2] > 0 && s.box[3] > 0
        : Array.isArray(s.poly) && s.poly.length >= 3 && s.poly.every(pt);
      if (!ok) bad.push(`${id}: solid ${JSON.stringify(s)}`);
    }
    for (const a of m.areas ?? []) if (typeof a.name !== "string" || !Array.isArray(a.poly) || a.poly.length < 3 || !a.poly.every(pt)) bad.push(`${id}: area ${a.name}`);
    const sn = new Set();
    for (const s of m.spots ?? []) {
      if (typeof s.name !== "string" || !pt(s.at)) bad.push(`${id}: spot ${JSON.stringify(s)}`);
      if (s.kind != null && !KINDS.has(s.kind)) bad.push(`${id}: spot "${s.name}" kind "${s.kind}" is not one the roles or words know`);
      if (s.seats && (!Array.isArray(s.seats) || !s.seats.every(pt) || s.kind !== "seat")) bad.push(`${id}: spot "${s.name}" seats`);
      if (s.cap != null && !(num(s.cap) && s.cap >= 1)) bad.push(`${id}: spot "${s.name}" cap`);
      if (sn.has(s.name)) bad.push(`${id}: two spots named ${s.name}`);
      sn.add(s.name);
    }
  }
  assert.deepEqual(bad, []);
});

test("no stand spot or seat lies inside the map's own furniture (a bed or stall is stood beside, not on)", () => {
  const bad = [];
  for (const e of CAT.maps) for (const [id, m] of marksOf(e)) {
    if (!m) continue;
    const mk = P.fromMarks(m);
    for (const s of mk.spots) {
      if (["bed", "stall"].includes(s.kind)) continue;
      for (const p of s.seats?.length ? s.seats : [s.at]) {
        const hit = mk.solids.find(x => !x.walk && P.inPoly(p, x.poly));
        if (hit) bad.push(`${id}: spot "${s.name}" [${p.x}, ${p.y}] is inside ${hit.name ?? "a solid"}`);
      }
    }
    for (const r of mk.rooms) {
      const hit = mk.solids.find(x => !x.walk && P.inPoly(r.at, x.poly));
      if (hit) bad.push(`${id}: room "${r.name}" point is inside ${hit.name ?? "a solid"}`);
    }
  }
  assert.deepEqual(bad, []);
});

// A map that is a picture alone (source.img: the ships' decks) has no scene to bring its walls: they stand in its marks
// (placement.js wallsOf), and the four free decks are walked here on the scene the Scene Maker makes of them (his own: ship-decks.test.mjs).
const J = JSON.stringify, PICTURES = CAT.maps.filter(m => m.kind === "battle" && m.source.img);

test("a battle map that is a picture alone gives its size, its squares and its walls, all on the picture", () => {
  const bad = [];
  assert.deepEqual(PICTURES.map(e => e.id).filter(id => !id.startsWith("deck-")), ["ship-galleon", "ship-galley", "ship-tartane", "ship-longship"]);
  for (const { id, source: s, marks: m, ways_in } of PICTURES) {
    if (![s.width, s.height, s.grid].every(v => num(v) && v > 0) || s.width % s.grid || s.height % s.grid) bad.push(`${id}: ${s.width} x ${s.height} is no whole number of ${s.grid} px squares`);
    const on = ([x, y]) => x >= 0 && y >= 0 && x <= s.width && y <= s.height;
    for (const w of m.walls) {
      if (!Array.isArray(w.line) || w.line.length < 2 || !w.line.every(p => pt(p) && on(p))) bad.push(`${id}: wall ${JSON.stringify(w)}`);
      if (w.door && (w.line.length !== 2 || !w.name)) bad.push(`${id}: a door is two points and a name: ${JSON.stringify(w)}`);
      if (w.low && w.curtain) bad.push(`${id}: a wall that stops neither feet nor eyes: ${JSON.stringify(w)}`);
      for (const k of Object.keys(w)) if (!["line", "name", "door", "open", "low", "curtain"].includes(k)) bad.push(`${id}: a wall's "${k}" is not known`);
    }
    if (!m.spots.some(x => x.kind === "tiller")) bad.push(`${id}: no tiller for the ship's marker`);
    if (!ways_in.length) bad.push(`${id}: no way in`);
  }
  assert.deepEqual(bad, []);
});

test("each deck of the ships can be walked from end to end, and the sea holds nobody", () => {
  const WALKS = {
    "ship-galleon": [["the waist", "the forecastle"], ["the waist", "the quarterdeck"], ["the quarterdeck", "the upper poop"], ["the gun deck", "the carpenter's room"], ["the hold", "the powder room"],
      ["the hold", "the port cell"], ["the hold", "the sack store"], ["the officers' cabins", "the balcony"], ["the passage to the aft cabins", "the chart room"], ["the passage to the aft cabins", "the port aft cabin"]],
    "ship-galley": [["the main deck", "the bow deck"], ["the port rowing benches", "the well"], ["the well", "the starboard rowing benches"], ["the main deck", "the stern deck"]],
    "ship-tartane": [["the foredeck", "the stern"], ["the hold", "the stern cabin"]],
    "ship-longship": [["the bow", "the stern"]]
  };
  const bad = [];
  for (const e of PICTURES.filter(e => WALKS[e.id])) {
    const sc = pictureScene(e), { map, size: S } = layout(sc, e), on = P.prepare({ ...map, grid: { square: true, x: 0, y: 0 } });
    const place = (name) => {
      const room = map.rooms.find(r => r.name === name), area = map.areas.find(a => a.name === name);
      if (room) return on.nearestFree(room.at, 1, 1, { maxSq: 2 })[0];
      for (let y = S / 2; y < sc.height; y += S) for (let x = S / 2; x < sc.width; x += S) if (P.inPoly({ x, y }, area.poly) && !on.free({ x, y }, 1).length) return { x, y };
      return null;
    };
    for (const [a, b] of WALKS[e.id]) {
      const [p, q] = [place(a), place(b)], r = p && q ? on.route(p, q, 1, { throughClosed: true, key: true }) : { ok: false, why: `no room to stand in ${p ? b : a}` };
      if (!r.ok) bad.push(`${e.id}: ${a} to ${b}: ${r.why}`);
    }
    for (const w of [...e.ways_in, ...e.spots]) if (P.inPoly({ x: w.at[0], y: w.at[1] }, map.solids.find(x => x.name === "the sea").poly)) bad.push(`${e.id}: "${w.name}" is in the sea`);
    const helm = e.marks.spots.find(x => x.kind === "tiller").at, square = { x: (Math.floor(helm[0] / S) + 0.5) * S, y: (Math.floor(helm[1] / S) + 0.5) * S };
    if (on.free(square, 1).length) bad.push(`${e.id}: the square of ${J(square)} at the tiller is not free: ${J(on.free(square, 1))}`);
    if (!on.free({ x: S / 2, y: S / 2 }, 1).length) bad.push(`${e.id}: the corner of the picture is open sea, and somebody can stand there`);
    for (const w of e.ways_in) if (on.nearestFree({ x: w.at[0], y: w.at[1] }, 3, 1, { maxSq: 3 }).length < 3) bad.push(`${e.id}: no room for three at "${w.name}"`);
  }
  assert.deepEqual(bad, []);
});

// Boxed in (#134): a bed's box took in the rug before it, a smithy's ramp was marked as furniture and a partition ran
// over the steps between two halves of a deckhouse, so whoever stood there could never walk out.
test("rugs, ramps and steps are floor, not furniture", () => {
  const FLOOR = [["seven-rays-inn", "the rug by the west bedroom's bed", [1450, 1010]], ["seven-rays-inn", "the rug by the bed at the door", [1845, 990]],
    ["seven-rays-inn", "the smithy's ramp", [4865, 2560]], ["river-barge", "the deckhouse steps", [3072, 1550]], ["river-barge@time:night", "the deckhouse steps", [3072, 1550]]];
  const marks = new Map(CAT.maps.flatMap(marksOf)), bad = [];
  for (const [id, what, [x, y]] of FLOOR) {
    const hit = P.fromMarks(marks.get(id)).solids.find(s => !s.walk && P.inPoly({ x, y }, s.poly));
    if (hit) bad.push(`${id}: ${what} is inside ${hit.name ?? "a solid"}`);
  }
  assert.deepEqual(bad, []);
});
