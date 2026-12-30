// Malus Narrator: driving on land, the pure half (driven vehicles #131, Build 1; brief
// project-files/briefs/driven-vehicles.md). No Foundry: vehicle.js passes everything in. Campaign-neutral: no scene,
// actor or player name here. Test: tools/test/vehicle-drive.test.mjs.
//   - the nine land vehicles of the Enemy in Shadows Companion (EiS): their squares, who pulls them and how many
//   - which way a vehicle faces, its box, its team's places in front of it, the handles of one carried by people, and
//     everyone's seat kept when it turns
//   - whether the whole length finds room on the way and at the end, and what is in the way
//   - the pace from the length of a move, what that spends of the driver's turn, when a Drive test is owed
//   - the load in Encumbrance and in people, the team's share of it
//   - the road: a Stage's test, a Run's tests, the Vehicle Mishap table's rows, a journey's pace; mending
//   - the panel's buttons and every line said
// Boxes are {x, y, w, h}: top-left corner and size in pixels. A heading is "n", "e", "s" or "w".

import { first, overlap } from "./aboard-engine.js";
import { besideSpots, stopsFeet, wallBetween } from "./mount-engine.js";
import * as Boats from "./boat-engine.js";
import { astounding } from "./tests-engine.js";
import { workOn as airWork } from "./air-fight-engine.js";   // aboard a burning airship: the canister, the cloth, the rigging, evasive (#148 Build 2)

export const BUILD = "vehicles #131 B3 2026-12-30 o";
export const FLAG = "malusVehicle";  // TOKEN: {driver, lent, face, and in a fight loose, walks, rammed, tried: vehicle-wreck.js}; an owned one's ACTOR: stateOf() below
export const TEAM = "malusTeam";     // a hitched animal's or a bearer's TOKEN: {vehicle: its token's id, slot, own: {width, height}, hand}
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const r1 = (n) => Math.round(num(n) * 10) / 10;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const text = (s) => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const list = (names) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

// ---------------------------------------------------------------- the vehicles (EiS, "Vehicles of the Empire")
// w, l: its squares, width by length (a reading: no owned book measures one; the PC probe fits them to the art).
// pull: "animals" | "people", min to max of them; wheels: 2, 4 or 0 (carried); gc, enc, rarity: the book's price, own
// Encumbrance and Availability. Toughness, Wounds and Carries are the owned sheet's.
export const VEHICLES = [
  { name: "Cart", w: 2, l: 2, pull: "animals", min: 1, max: 1, wheels: 2, gc: 20, enc: 10, rarity: "common" },
  { name: "Handcart", w: 1, l: 1, pull: "people", min: 1, max: 2, wheels: 2, gc: 10, enc: 5, rarity: "common" },
  { name: "Chair", w: 1, l: 1, pull: "people", min: 2, max: 2, wheels: 0, gc: 25, enc: 5, rarity: "rare" },
  { name: "Small Litter", w: 1, l: 2, pull: "people", min: 2, max: 2, wheels: 0, gc: 30, enc: 10, rarity: "common" },
  { name: "Large Litter", w: 2, l: 2, pull: "people", min: 2, max: 4, wheels: 0, gc: 45, enc: 20, rarity: "exotic" },
  { name: "Coach", w: 2, l: 3, pull: "animals", min: 2, max: 4, wheels: 4, gc: 150, enc: 100, rarity: "rare" },
  { name: "Light Wagon", w: 2, l: 3, pull: "animals", min: 2, max: 4, wheels: 4, gc: 75, enc: 30, rarity: "common" },
  { name: "Medium Wagon", w: 2, l: 3, pull: "animals", min: 2, max: 6, wheels: 4, gc: 100, enc: 50, rarity: "common" },
  { name: "Heavy Wagon", w: 2, l: 4, pull: "animals", min: 2, max: 8, wheels: 4, gc: 125, enc: 75, rarity: "common" },
];
const NAMED = VEHICLES.map((v) => { const own = `${v.name.replace(" ", "\\s+")}(?:e?s)?$`; return { v, ends: new RegExp(`\\b${own}`, "i"), whole: new RegExp(`^(?:(?:an?|the|one)\\s+)?${own}`, "i") }; });
const plain = (name) => text(name).replace(/^(?:(?:an?|the)\s+)?wagon$/i, "Light Wagon");   // the Core's plain Wagon: the same price and load
// the vehicle a vehicle's own sheet is, by the end of its name | null: "Light Wagon", "Dieter's Light Wagon"
export const vehicleOf = (name) => NAMED.find((x) => x.ends.test(plain(name)))?.v ?? null;
// the vehicle asked for in a shop, by its whole name | null: "a cart", "Coaches"; never "Rocking chair" or "Toy cart"
export const vehicleNamed = (name) => NAMED.find((x) => x.whole.test(plain(name)))?.v ?? null;
// The same with the river's boats (boat-engine.js, Build 3), whose squares, room on a map and owner go by this file's rules too
export const craftOf = (name) => vehicleOf(name) ?? Boats.boatOf(name);
export const craftNamed = (name) => vehicleNamed(name) ?? Boats.boatNamed(name);
export const B = Boats.B;            // a boat's lines, beside S
export const PACK = "wfrp4e-eis.actors";
export const PACK_TITLE = "Enemy in Shadows Companion";
export const PACKS = [PACK, Boats.PACK];
// index: [{pack, id, name, type}] of the owned Actor packs -> the sheet a vehicle or a boat is made from | null
export function sheetFor(name, index) {
  const v = craftNamed(name), pack = v?.water ? Boats.PACK : PACK;
  return v ? (index ?? []).find((e) => e.pack === pack && e.type === "vehicle" && lc(e.name) === lc(v.sheet ?? v.name)) ?? null : null;
}
// The picture on its token: Forgotten Adventures' free pieces, seen from above (installed by dm-kit/foundry/
// fa-fetch-dungeon.py and fa-fetch-tutorial.py). Their shafts or pole are part of the picture and point down it, so what
// fills the vehicle's squares is its body alone; the shafts lie over the team in front. A carried chair is a leather
// armchair, a litter a bed: neither has poles. Looked at on the PC, 2026-12-24. The small boats are pieces of theirs too, bow
// down the picture (dm-kit/build-test/vehicles/pictures.mjs --fetch "small boats"; looked at 2026-12-26): what fills a boat's
// squares is her hull; a skiff's yard and sail reach out over the water on both sides, her bowsprit and tiller fore and aft.
// at: the picture's squares, across and along; wide, long: the shares of it the body fills; mid: how far down it the
// body's middle is.
const FA = "assets/fa-free/!Core_Settlements/", ROAD = `${FA}Vehicles/Carts_and_Wagons/`, RIVER = `${FA}Vehicles/Boats/`, HOME = `${FA}Furniture/`;
const piece = (file, at, wide, long, mid, from = ROAD) => ({ img: `${from}${file}.webp`, points: "s", at, wide, long, mid });
const BED = piece("Bedding/Beds/Single_Beds/Single_Bed_Ashen_A_1x2", [1, 2], 0.93, 0.82, 0.51, HOME);
export const PICTURES = {
  "Cart": piece("Cart_Wood_Ashen_B1_2x3", [2, 3], 0.82, 0.53, 0.29),
  "Handcart": piece("Cart_Wood_Ashen_A1_2x3", [2, 3], 0.83, 0.53, 0.29),
  "Light Wagon": piece("Wagon_Wood_Ashen_A1_3x6", [3, 6], 0.74, 0.51, 0.36),
  "Medium Wagon": piece("Wagon_Wood_Ashen_A4_3x6", [3, 6], 0.74, 0.51, 0.36),
  "Heavy Wagon": piece("Wagon_Wood_Dark_D1_2x5", [2, 5], 0.8, 0.63, 0.34),
  "Coach": piece("Coach_Wood_Dark_Roof_Black", [3, 3.555], 0.683, 0.865, 0.498, "assets/malus-made/"),   // a carriage and its roof in one: dm-kit/foundry/coach-picture.mjs
  "Chair": piece("Seating/Thrones/Throne_Leather_Brown_Wood_Dark_A1_1x2", [1, 2], 0.94, 0.51, 0.5, HOME),
  "Small Litter": BED,
  "Large Litter": BED,
  "Coracle": piece("Rowboat_Wood_Ashen_A1_1x3", [1, 3], 1, 0.832, 0.451, RIVER),
  "Row Boat": piece("Rowboat_Wood_Dark_A9_2x3", [2, 3], 0.5, 0.832, 0.451, RIVER),   // her oars lie in her
  "Fishing Skiff": piece("Sailboat_Wood_Dark_A1_5x6", [5, 6], 0.318, 0.66, 0.506, RIVER),
};
// and what sheets wore before: the coal cart, every one of them until 2026-12-24; a covered wagon, the Coach until the 25th
const KNOWN = [...Object.values(PICTURES), piece("Filled/Cart_Wood_Ashen_Filled_A1_2x3", [2, 3], 0.83, 0.53, 0.29), piece("Wagon_Wood_Dark_B3_3x6", [3, 6], 0.74, 0.55, 0.36)];
export const pictureOf = (spec) => PICTURES[spec?.name] ?? (spec?.water ? null : PICTURES.Cart);   // a boat without one (a deck's marker) wears its own sheet's
// the Sea of Claws' own picture of a boat: a round badge, a ship seen from the side
export const isBadge = (src) => /(?:^|\/)modules\/wfrp4e-soc\//i.test(String(src ?? ""));
// what is known of the picture a token wears now; of one somebody chose themselves, only the way it points
export function pictureAt(src, points) {
  const file = (s) => { try { return lc(decodeURIComponent(s)); } catch { return lc(s); } };
  return KNOWN.find((p) => file(p.img) === file(src)) ?? { points: isBadge(src) || points === "none" ? "none" : isFace(points) ? points : "n" };
}
// the one role on a made vehicle's sheet: who drives it, or who carries it
export const ROLE = { animals: { name: "Driver", type: "vehicleRole" }, people: { name: "Bearer", type: "vehicleRole" } };
export const ownName = (pc, sheet) => `${first(pc)}'s ${sheet}`;
export const byPeople = (spec) => spec?.pull === "people";

// ---------------------------------------------------------------- which way it faces, and its box
const FACES = ["n", "e", "s", "w"];
export const isFace = (f) => FACES.includes(f);
const upright = (f) => f === "n" || f === "s";
// its squares as it faces: width and height as Foundry's token has them
export const sizeFor = (spec, face) => ({ w: spec.w, l: spec.l, width: upright(face) ? spec.w : spec.l, height: upright(face) ? spec.l : spec.w });
// The way a leg from one point to another goes. A diagonal keeps the way it had where that is half right, else takes the
// quarter turn before the half one. No step: as it was.
export function headingOf(from, to, was = null) {
  const dx = num(to?.x) - num(from?.x), dy = num(to?.y) - num(from?.y), had = isFace(was) ? was : null;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return had ?? "n";
  const h = dx > 0 ? "e" : "w", v = dy > 0 ? "s" : "n";
  if (Math.abs(dx) > Math.abs(dy) + 1) return h;
  if (Math.abs(dy) > Math.abs(dx) + 1) return v;
  if (had === h || had === v) return had;
  return had && upright(had) ? h : v;
}
// the corners of a path that go anywhere: {x, y} points, no two alike in a row
const corners = (path) => (path ?? []).filter((p, i, a) => !i || Math.abs(p.x - a[i - 1].x) >= 1 || Math.abs(p.y - a[i - 1].y) >= 1);
// the way it faces at the end of a path of points
export function headingAlong(path, was = null) {
  const pts = corners(path);
  let f = isFace(was) ? was : null;
  for (let i = 1; i < pts.length; i++) f = headingOf(pts[i - 1], pts[i], f);
  return f ?? "n";
}
// Its box once it faces another way: about its own middle, on the grid (S a square).
// Lying to standing rounds one way and standing to lying the other, so turning there and back ends where it began.
// snap false: a map with no grid.
export function turned(box, spec, face, { S = 100, snap = true } = {}) {
  const z = sizeFor(spec, face), w = z.width * S, h = z.height * S;
  if (Math.abs(w - box.w) < 1 && Math.abs(h - box.h) < 1) return { x: box.x, y: box.y, w, h };
  const to = (v) => Math.round(snap ? (upright(face) ? Math.floor(v / S + 1e-6) : Math.ceil(v / S - 1e-6)) * S : v);
  return { x: to(box.x + (box.w - w) / 2), y: to(box.y + (box.h - h) / 2), w, h };
}
// a place given along (forward from the front edge, backward negative) and across (from the left side) the vehicle, as a box
function ahead(box, face, along, across, len, wide) {
  if (face === "e") return { x: box.x + box.w + along, y: box.y + across, w: len, h: wide };
  if (face === "w") return { x: box.x - along - len, y: box.y + box.h - across - wide, w: len, h: wide };
  if (face === "s") return { x: box.x + box.w - across - wide, y: box.y + box.h + along, w: wide, h: len };
  return { x: box.x + across, y: box.y - along - len, w: wide, h: len };
}
const wideOf = (box, face) => (upright(face) ? box.w : box.h);
const longOf = (box, face) => (upright(face) ? box.h : box.w);
// The team in front: each animal one square wide and two long, pairs from the vehicle outward, left before right; an odd
// last one in the middle. -> its boxes, in the order they were hitched
export function teamPlaces({ box, face, count, S = 100 }) {
  const wide = wideOf(box, face), abreast = Math.max(1, Math.min(2, Math.round(wide / S))), out = [];
  for (let i = 0; i < num(count); i++) {
    const rank = Math.floor(i / abreast), inRank = Math.min(abreast, count - rank * abreast);
    const across = (wide - inRank * S) / 2 + (i % abreast) * S;
    out.push(ahead(box, face, rank * 2 * S, across, 2 * S, S));
  }
  return out;
}
// The handles of a vehicle people carry, push or pull: in front, then behind, by turns, from the left. The first leads.
export function handlePlaces({ box, face, count, S = 100 }) {
  const long = longOf(box, face), abreast = Math.max(1, Math.round(wideOf(box, face) / S)), out = [];
  for (let i = 0; i < num(count); i++) {
    const pair = Math.floor(i / 2), side = pair % abreast, rank = Math.floor(pair / abreast);
    out.push(i % 2 === 0 ? ahead(box, face, rank * S, side * S, S, S) : ahead(box, face, -long - (rank + 1) * S, side * S, S, S));
  }
  return out;
}
// everything that moves as one: the vehicle's box, then its team's or its bearers'
export const wholeOf = ({ box, face, team = 0, hands = 0, S = 100 }) => [box, ...teamPlaces({ box, face, count: team, S }), ...handlePlaces({ box, face, count: hands, S })];

// Someone's spot on it ({dx, dy} from its corner) after it turned: as far from its front and its left side as before.
// size: the person's {w, h}; from, to: its {w, h, face} before and after
export function seatTurned(seat, size, from, to) {
  if (from.face === to.face) return { dx: num(seat.dx), dy: num(seat.dy) };
  const dx = num(seat.dx), dy = num(seat.dy), W = num(size?.w), H = num(size?.h);
  const at = { e: [from.w - W - dx, dy], w: [dx, from.h - H - dy], n: [dy, dx], s: [from.h - H - dy, from.w - W - dx] }[from.face];
  const [front, left] = at;                                  // how far behind its front edge, how far from its left side
  const put = { e: [to.w - W - front, left], w: [front, to.h - H - left], n: [left, front], s: [to.w - W - left, to.h - H - front] }[to.face];
  const inside = (v, room) => Math.max(0, Math.min(Math.max(0, room), v));
  return { dx: inside(put[0], to.w - W), dy: inside(put[1], to.h - H) };
}
// How its picture (pictureOf, pictureAt) is drawn: the token's rotation, the scale over the size Foundry gives it (the
// largest whose whole picture, unturned, fits the token's box), and the point of it that sits on the box's middle. A
// known piece: its body as large as the vehicle's squares hold. Another: the whole picture, the same size either way round.
// One that shows no heading (points "none", a badge or a side view, as the Sea of Claws' boats wear) is never turned.
export function artFor(spec, face, pic) {
  if (pic?.points === "none") return { rotation: 0, scale: 1, x: 0.5, y: 0.5 };
  const turn = (FACES.indexOf(face) - FACES.indexOf(isFace(pic?.points) ? pic.points : "n") + 4) % 4, rotation = turn * 90;
  if (!pic?.at) return { rotation, scale: turn % 2 ? spec.l / spec.w : 1, x: 0.5, y: 0.5 };
  const [w, l] = pic.at, box = sizeFor(spec, face), fits = Math.min(box.width / w, box.height / l);
  const size = Math.min(spec.w / (w * pic.wide), spec.l / (l * pic.long));
  return { rotation, scale: Math.round((size / fits) * 1000) / 1000, x: 0.5, y: pic.mid };
}

// ---------------------------------------------------------------- room for the whole length
// does a wall's line run through a box? (one along its edge does not)
function wallThrough(b, c, S) {
  const k = S * 0.08, x0 = b.x + k, y0 = b.y + k, x1 = b.x + b.w - k, y1 = b.y + b.h - k;
  const [ax, ay, bx, by] = c.map(Number), dx = bx - ax, dy = by - ay;
  let t0 = 0, t1 = 1;
  for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return true;
}
// What stands in the way of these boxes: {kind: "edge"} the map's, {kind: "wall"}, {kind: "land"} for a boat, {kind: "token", name} | null.
// walls: Foundry's wall data; bounds: the map; tokens: [{name, box}]; afloat: for a boat, whether a box lies all on water
export function inWay(boxes, { S = 100, bounds = null, walls = [], tokens = [], afloat = null } = {}) {
  const outside = (b) => b.x < bounds.x - 1 || b.y < bounds.y - 1 || b.x + b.w > bounds.x + bounds.w + 1 || b.y + b.h > bounds.y + bounds.h + 1;
  if (bounds && boxes.some(outside)) return { kind: "edge" };
  if (walls.some((w) => stopsFeet(w) && Array.isArray(w.c) && boxes.some((b) => wallThrough(b, w.c, S)))) return { kind: "wall" };
  if (afloat && !boxes.every(afloat)) return { kind: "land" };
  const t = tokens.find((o) => boxes.some((b) => overlap(b, o.box)));
  return t ? { kind: "token", name: t.name, ...(t.id ? { id: t.id } : {}) } : null;
}
// The length of a way, and the way itself cut shorter and shorter: all of it, then a square less each time
export const lengthOf = (path) => path.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - path[i].x, p.y - path[i].y), 0);
export function backAlong(path, S = 100) {
  const out = [path], all = lengthOf(path);
  for (let len = all - S; len >= S / 2; len -= S) {
    const way = [path[0]];
    let run = 0;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], d = Math.hypot(b.x - a.x, b.y - a.y);
      if (run + d < len) { way.push(b); run += d; continue; }
      way.push({ x: a.x + ((b.x - a.x) * (len - run)) / d, y: a.y + ((b.y - a.y) * (len - run)) / d });
      break;
    }
    out.push(way);
  }
  return out;
}
// May the vehicle, its team and its bearers go this way? The whole length needs room at the end and on the way.
//   box, face: where it stands; path: its corner's points, from there on; team, hands: how many of each; tokens: [{name,
//   box, solid}]: any of them stops it where it would end, a solid one (another vehicle and its team, a creature of Large
//   size) on the way too. What it already touches where it stands does not hold it there.
//   A boat that casts off or bends comes round as she goes: for half her length her ends may hang over the bank, her middle never.
// -> {ok: true, face, box} (where it ends) | {ok: false, by} (inWay's)
export function roomFor({ box, spec, face, path, team = 0, hands = 0, S = 100, snap = true, bounds = null, walls = [], tokens = [], afloat = null }) {
  const pts = corners([{ x: box.x, y: box.y }, ...(path ?? [])]), grid = { S, snap };
  const start = wholeOf({ box, face, team, hands, S });
  const free = walls.filter((w) => !inWay(start, { S, walls: [w] })), big = tokens.filter((t) => t.solid && !start.some((b) => overlap(b, t.box)));
  const wet = afloat && start.every(afloat) ? afloat : null;   // one that stands on dry land is let back to the water
  let f = isFace(face) ? face : "n", at = { ...box };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    f = headingOf(a, b, f);
    const t = turned({ ...box, x: a.x, y: a.y }, spec, f, grid), off = { x: t.x - a.x, y: t.y - a.y };
    const len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(len / (S / 2)));
    let swung = !wet;
    for (let k = 0; k <= n; k++) {
      at = { x: a.x + ((b.x - a.x) * k) / n + off.x, y: a.y + ((b.y - a.y) * k) / n + off.y, w: t.w, h: t.h };
      const whole = wholeOf({ box: at, face: f, team, hands, S });
      swung ||= whole.every(wet) || (len * k) / n > Math.max(t.w, t.h) / 2;
      const by = inWay(swung ? whole : [{ x: at.x + (at.w - S) / 2, y: at.y + (at.h - S) / 2, w: S, h: S }], { S, walls: [], tokens: [], afloat: wet }) ?? inWay(whole, { S, walls: free, tokens: big });
      if (by) return { ok: false, by };
    }
  }
  if (pts.length > 1) at = turned({ ...box, x: pts.at(-1).x, y: pts.at(-1).y }, spec, f, grid);
  const by = inWay(wholeOf({ box: at, face: f, team, hands, S }), { S, bounds, walls: free, tokens, afloat });
  return by ? { ok: false, by } : { ok: true, face: f, box: at };
}
// The nearest ground beside a box (or on it, here: true) where the whole length has room, with no wall between the two.
// faces: the ways to try, in order. -> {box, face} | null
export function spotFor({ near, spec, team = 0, hands = 0, S = 100, bounds = null, walls = [], tokens = [], afloat = null, faces = FACES, rings = 6, here = false }) {
  const mid = { x: near.x + near.w / 2, y: near.y + near.h / 2 };
  let best = null;
  for (const face of [...new Set(faces)]) {
    const z = sizeFor(spec, face), size = { w: z.width * S, h: z.height * S };
    for (const p of [...(here ? [{ x: near.x, y: near.y }] : []), ...besideSpots(near, size, S, rings)]) {
      const box = { ...p, ...size }, c = { x: box.x + box.w / 2, y: box.y + box.h / 2 }, d = Math.hypot(c.x - mid.x, c.y - mid.y);
      if (best && d >= best.d - 1) break;                      // the rest of this ring and the next ones are no nearer
      if (inWay(wholeOf({ box, face, team, hands, S }), { S, bounds, walls, tokens, afloat }) || wallBetween(mid, c, walls)) continue;
      best = { box, face, d };
      break;
    }
  }
  return best ? { box: best.box, face: best.face } : null;
}
export const wayLine = (name, by) => (by?.kind === "token" ? `${name} has no room that way: ${by.name} is in the way.`
  : by?.kind === "edge" ? `${name} has no room that way: it would go over the map's edge.`
    : by?.kind === "land" ? Boats.B.noWater(name)
    : `${name} has no room that way: a wall or some other obstacle is in the way.`);

// ---------------------------------------------------------------- the pace (EiS, "Travel Speed"; table rule, answer 5)
// The slowest puller's Walk and Run for the Round (npc.js allowanceOf), as the vehicle's: Walk 2 x M yards, Trot 3 x M, Run
// 4 x M. People carrying, pushing or pulling only Walk; a Damaged vehicle too; a Broken or Crashed one goes nowhere.
export function pacesOf({ walk = 0, run = 0 } = {}, { people = false, harm = null } = {}) {
  if (harm === "broken" || harm === "crashed" || !(num(walk) > 0)) return {};
  if (people || harm === "damaged") return { walk: r1(walk) };
  return { walk: r1(walk), trot: r1(num(walk) * 1.5), run: r1(run) };
}
const CRUMB = 0.05;
// the pace that covers these yards in a Round | null (none, or past its fastest)
export function paceFor(yards, paces = {}) {
  const y = num(yards);
  if (!(y > CRUMB)) return null;
  return ["walk", "trot", "run"].find((p) => num(paces[p]) > 0 && y <= paces[p] + CRUMB) ?? null;
}
export const fastest = (paces = {}) => Math.max(0, num(paces.walk), num(paces.trot), num(paces.run));
export function paceWords(name, paces) {
  const parts = ["walk", "trot", "run"].filter((p) => num(paces?.[p]) > 0).map((p) => `${p} ${paces[p]}`);
  return parts.length ? `${name}: ${parts.join(", ")} yards a Round` : `${name} is going nowhere`;
}
export const spends = (pace) => (pace === "run" ? "Move and Action" : "Move");
// pullers: [{name, walk, run, ...}] -> the slowest | null
export const slowest = (pullers = []) => pullers.reduce((a, b) => (!a || num(b.walk) < num(a.walk) ? b : a), null);

// The driver's Challenging (+0) Drive test for a move in a fight, once a Round: a Run always, any other pace for a driver
// with no advances in Drive. done: the reason of the one already asked this Round. -> {why} | null
export const OWES = { run: "a Run", untrained: "no Drive" };
export function driveTest({ fight = false, pace = null, skilled = false, done = null, people = false } = {}) {
  if (!fight || !pace || people) return null;
  if (pace === "run") return done === OWES.run ? null : { why: OWES.run };
  return skilled || done ? null : { why: OWES.untrained };
}

// ---------------------------------------------------------------- the load
export const PERSON = 6;   // a person aboard, the driver too (Sea of Claws, "Encumbrance"; Average size)
// goods: the Encumbrance of what is on its sheet; people: how many aboard. Each full tenth over Carries is -1 SL.
export function loadOf({ goods = 0, people = 0, carries = 0 } = {}) {
  const load = r1(num(goods) + PERSON * num(people)), most = num(carries);
  const over = most > 0 ? Math.floor(((load - most) / most) * 10 + 1e-9) : 0;
  return { load, carries: most, room: r1(most - load), penalty: over > 0 ? -over : 0 };
}
export function loadWords(l, on = "Drive") {
  const head = `${l.load} of ${l.carries} Enc`;
  if (!(l.carries > 0)) return `${l.load} Enc`;
  if (l.penalty < 0) return `${head}: overloaded, ${l.penalty} SL on ${on}`;
  if (l.room < 0) return `${head}: strained, no penalty yet`;
  const more = Math.floor(l.room / PERSON) + 1;
  return `${head}, ${more === 1 ? "one person" : `${more} people`} more would strain it`;
}
// what each animal in the team pulls, as Encumbrance: a tenth of the vehicle and all in it, shared evenly (EiS)
export const shareOf = ({ own = 0, load = 0, count = 0 } = {}) => (num(count) > 0 ? r1((num(own) + num(load)) / 10 / count) : 0);

// ---------------------------------------------------------------- the road (EiS, "Vehicle Speeds")
export const runModifier = (mile) => (num(mile) > 1 ? -10 * (Math.floor(num(mile)) - 1) : 0);
// an animal's Challenging (+0) Endurance test after its driver failed a Run
export function runEndurance({ passed, sl = 0, roll = null } = {}) {
  const worst = astounding({ ok: passed, sl, roll });
  return passed ? { fatigued: 0, wounds: false } : { fatigued: worst || num(sl) <= -4 ? 2 : 1, wounds: worst };
}
// a Vehicle Mishap row by its heading; fast: it was going faster than a walk (Broken is a Crash then).
// harm: what stays on the vehicle's sheet until it is mended
const MISHAPS = [[/out of control/i, { key: "control", name: "Out of Control" }], [/\bdamaged\b/i, { key: "damaged", name: "Damaged", harm: "damaged" }],
  [/\bbroken\b/i, { key: "broken", name: "Broken", harm: "broken" }], [/\bcrash/i, { key: "crash", name: "Crash", harm: "crashed" }]];
// roll: the d100, for a row whose words are only a link (the table's own ranges)
export function mishapOf(row, { fast = false, roll = null } = {}) {
  const t = text(row).slice(0, 40), n = num(roll), hit = (MISHAPS.find(([re]) => re.test(t)) ?? (n ? MISHAPS[n <= 50 ? 0 : n <= 79 ? 1 : n <= 95 ? 2 : 3] : null))?.[1] ?? null;
  return hit?.key === "broken" && fast ? { ...MISHAPS[3][1] } : hit ? { ...hit } : null;
}
export const HARMS = ["damaged", "broken", "crashed"];
// what a runaway on a journey asks of the DM (EiS, "Out of Control!"); on a map, and the other rows: vehicle-wreck.js
export const CONTROL_SAYS = "Nobody steers it, slows it or speeds it up. Unless someone acts, within 1d10 Rounds it strikes something: Damaged at a walk, a Crash if faster.";
// A Stage by road: none for a driver with Drive on a good road (Core p. 122). -> {why} | null
const WET = /rain|downpour|snow|blizzard|storm|sleet|hail/i;
export function stageTest({ skilled = false, road = "good", weather = "", people = false } = {}) {
  if (people) return null;
  const why = [!skilled && OWES.untrained, lc(road) === "bad" && "a bad road", WET.test(weather) && lc(weather)].filter(Boolean);
  return why.length ? { why: why.join(", ") } : null;
}
// A journey by a vehicle: the slowest of its team (or its bearers) and of anyone who goes beside it. The Stages halve when
// everyone rides at Move 6 or more (EiS Travel). animals: [{name, move}]; beside: [{who, move, on: a mount's name | null}]
export function journeyOf({ animals = [], bearers = [], beside = [] } = {}) {
  const pull = [...animals, ...bearers].filter((a) => num(a.move) > 0);
  if (!pull.length) return null;
  const all = [...pull.map((a) => ({ who: a.name, move: num(a.move), rides: !bearers.includes(a) })),
    ...beside.map((b) => ({ who: b.on ? `${b.who}'s ${b.on}` : `${b.who} on foot`, move: num(b.move), rides: !!b.on }))];
  const slow = all.reduce((a, b) => (b.move < a.move ? b : a));
  return { move: slow.move, who: slow.who, halve: slow.move >= 6 && all.every((x) => x.rides) };
}
// Core p. 262: a public coach goes at Move 6 with its own drivers
export const PUBLIC = { coach: { move: 6, name: "a public coach" } };
export const publicCoach = (by) => /^(?:an?\s+|the\s+)?(?:(?:public|hired|stage)[\s-]*)?coach$/i.test(text(by).trim());

// ---------------------------------------------------------------- mending (EiS, "Repairing Vehicles")
export function mended({ die = 0, sl = 0, wounds = 0, max = 0 } = {}) {
  const back = Math.max(0, Math.min(num(max) - num(wounds), num(die) + num(sl)));
  return { back, wounds: num(wounds) + back };
}
// a test's reason that mends: "mending the Light Wagon" -> "Light Wagon"; "mending" alone -> ""; anything else -> null
export function mendingWhat(why) {
  const m = text(why).match(/\bmending\b\s*(?:the\s+)?(.*)$/i);
  return m ? m[1].replace(/[.,;]+$/, "").trim() : null;
}
// the same, and what else a test may do to a river boat -> {op: "mend" | "patch" | "pull", what} | null
export const workOn = (why) => { const what = mendingWhat(why); return what === null ? Boats.workOn(why) ?? airWork(why) : { op: "mend", what }; };

// ---------------------------------------------------------------- a cast's team in words
// "4 Draught Horse", "2 Ponies, 1 Mule", ["2 Mules", "Pony"] -> [{name, n}]
export function teamWords(team) {
  const one = (s) => {
    const m = text(s).match(/^(\d+)\s*x?\s+(.+)$/i), n = m ? Math.max(1, Math.min(8, Number(m[1]))) : 1, name = m ? m[2] : text(s);
    return name ? { n, name: n > 1 ? name.replace(/([^aeiou])ies$/i, "$1y").replace(/([^s])s$/i, "$1") : name } : null;
  };
  return [].concat(team ?? []).flatMap((t) => String(t).split(/\s*(?:,|;|\band\b|\+)\s*/i)).map(one).filter(Boolean).map(({ name, n }) => ({ name, n }));
}

// ---------------------------------------------------------------- an owned vehicle's state, on its sheet
// {owner: the PC's id, space, made, sheet, state: "with" | "left", place, lastAt, auto (left outside by code), harm, aboard:
//  who sat on it last (actor ids), driver, team: its animals (actor ids), art: the picture's own heading, "none" for a badge}
const ids = (v) => [...new Set((Array.isArray(v) ? v : []).filter((x) => typeof x === "string" && x))];
export function stateOf(flag) {
  const f = flag ?? {};
  return { owner: f.owner ?? null, space: f.space === "sandbox" ? "sandbox" : "campaign", made: num(f.made), sheet: f.sheet ?? null,
    state: f.state === "left" ? "left" : "with", place: String(f.place ?? ""), lastAt: String(f.lastAt ?? ""), auto: !!f.auto,
    harm: HARMS.includes(f.harm) ? f.harm : null, aboard: ids(f.aboard), driver: f.driver ?? null, team: ids(f.team), art: isFace(f.art) || f.art === "none" ? f.art : "n" };
}

// ---------------------------------------------------------------- the panel's buttons
// vehicles: those a PC owns, stands beside, sits on or holds the handles of: {id: token or actor id, name, people: carried
//   by people, beside, aboard, reins: "me" | "other" | null, hands: at its handles, handsLeft, mine, state, here: on
//   this map, place, fight, hitch: [{id, name}] led animals beside it, team: [{id, name, mine}],
//   own, goods: [{id, name, n}] what the PC could load and what is on it}
export function buttons({ vehicles = [] } = {}) {
  const out = [], add = (op, v, label, title, more = {}) => out.push({ op, id: v.id, label, title, ...more });
  for (const v of vehicles) {
    const inFight = v.fight ? " In a fight it uses your Move (table rule)." : "";
    if (v.hands) { add("handsoff", v, "Let go of the handles", `Let go of ${v.name}: with too few at its handles it does not move.`); continue; }
    if (v.aboard && v.loose) continue;   // a runaway: Jump off, and Get it in hand (vehicle-wreck-engine.js)
    if (v.aboard) {
      if (!v.boat || v.landing) add("getoff", v, `Get off ${v.name}`, `Get down onto a free square beside it.${inFight}`);
      if (v.boat) { /* her oars and her tiller: boat-engine.js, below */ } else if (v.reins === "me") add("letgo", v, "Let go", `Let go of the reins of ${v.name}, so someone else aboard can take them.`);
      else if (!v.reins && !v.people) add("reins", v, "Take the reins", `Drive ${v.name}: drag it, or your own token, and everyone aboard goes with it.`);
    } else if (v.beside && !v.deck) {
      add("getin", v, `Board ${v.name}`, v.moving ? `Leap onto ${v.name} as it goes: an Athletics Test, 20 harder from standing still, and a fall of 2 yards on a miss.${inFight}` : `Climb onto ${v.name}.${inFight}`);
      if (v.people && v.handsLeft !== 0) add("hands", v, "Take the handles", `Take a place at the handles of ${v.name}. The first there leads: they drag it, at a walk.`);
    }
    if (v.boat) out.push(...Boats.buttons(v));
    const near = v.aboard || v.beside;
    if (near && !v.fight) for (const a of v.hitch ?? []) add("hitch", v, `Hitch ${a.name}`, `Put ${a.name} in harness in front of ${v.name}.`, { with: a.id });
    if (near) for (const a of (v.team ?? []).filter((x) => x.mine)) {
      if (v.fight) add("cutloose", v, `Cut ${a.name} loose`, `Your Action, with a blade in hand: ${a.name} is free of the harness.`, { with: a.id });
      else add("unhitch", v, `Unhitch ${a.name}`, `Take ${a.name} out of the harness and lead it.`, { with: a.id });
    }
    if (near && v.own?.length) add("load", v, "Load", `Put something of yours on ${v.name}. Everyone sees one line about it.`, { options: v.own, amount: true });
    if (near && v.goods?.length) add("takeout", v, "Take", `Take something off ${v.name}. Everyone sees one line about it.`, { options: v.goods, amount: true });
    if (!v.mine) continue;
    if (v.deck) continue;                                                     // a map of her own: the DM opens it
    if (v.state === "left" || !v.here) add("vbring", v, `Bring ${v.name}`, `${v.name} is ${v.state === "left" ? v.place || "left behind" : "not on this map yet"}: have it with you.`);
    if (v.state !== "left" && !v.aboard) add("vleave", v, `Leave ${v.name}`, `Leave ${v.name} at a place you name, its team with it.`, { place: true });
  }
  return out;
}

// ---------------------------------------------------------------- the lines (to the DM's digest, unless they say otherwise)
const moveSpent = (fight) => (fight ? " (in a fight: that was their Move, table rule)" : "");
export const S = {
  boarded: (who, v, fight) => `${who} got onto ${v}${moveSpent(fight)}.`,
  alighted: (who, v, fight, moving) => `${who} got off ${v}${moveSpent(fight)}.${moving ? ` ${v} was on the move this Round: whether that is a leap (Core p. 166, a leap and a fall) is yours.` : ""}`,
  full: (v) => `there is no room left on ${v}`,
  crew: (v, names, driver) => `Aboard ${v}: ${list(names) || "nobody"}${driver ? ` (${driver} drives)` : ""}.`,
  ruleZero: (who, v) => `Code stopped a tool moving ${v}: ${who}, a player's character, drives it, and it moves only by their player's hand (Rule Zero). Ask the player.`,
  reins: (who, v, skilled) => `${who} took the reins of ${v}${skilled ? "" : " (no advances in Drive: a Challenging (+0) Drive Test each Round it moves in a fight, once a Stage on the road)"}.`,
  reinsTaken: (who, v) => `${who} has the reins of ${v}.`,
  letGo: (who, v) => `${who} let go of the reins of ${v}.`,
  hands: (who, v, n, need) => `${who} took a place at the handles of ${v}${n < need ? ` (${n} of the ${need} it needs)` : ""}.`,
  handsOff: (who, v, n, need) => `${who} let go of the handles of ${v}${n < need ? `: it needs ${need}, so it stays where it is` : ""}.`,
  handsFull: (v) => `every place at the handles of ${v} is taken`,
  tooFewHands: (v, n, need) => `${v} does not move: it needs ${need} at its handles, and ${n === 0 ? "nobody is" : n === 1 ? "one is" : `${n} are`} there.`,
  askHands: (v, need) => `nobody is at the handles of ${v} (it takes ${need}): ask who takes them, then give driver: "<their names>"`,
  noTeam: (v, n, need) => `${v} does not move: it needs ${need === 1 ? "an animal" : `${need} animals`} in harness, and it has ${n || "none"}.`,
  noDriver: (v) => `Nobody has the reins of ${v}: someone aboard presses Take the reins on their panel first.`,
  harm: (v, harm) => (harm === "crashed" ? `${v} crashed and goes nowhere until it is mended.` : `${v} is broken and goes nowhere until it is mended.`),
  pullerDown: (a, v) => `${v} does not move: ${a} cannot walk. Get it out of the harness, or help it up first.`,
  undo: (v) => `${v}'s way is not undone: drive it back.`,
  stay: (v, loose) => `You are on ${v}, and it is ${loose ? "out of control" : "moving"}: press ${loose ? "Jump off" : "Get off"} on your panel to leave it.`,
  loose: (v) => `${v} is Out of Control: nobody steers it until someone has it in hand.`,
  harness: (a, v) => `${a} is in harness: it moves with ${v}. Unhitch it on your panel first.`,
  hitched: (who, a, v, n, need) => `${who} hitched ${a} to ${v}${n < need ? ` (${n} of the ${need} it needs to move)` : ""}.`,
  unhitched: (who, a, v) => `${who} took ${a} out of the harness of ${v}.`,
  cutLoose: (who, a, v) => `${who} cut ${a} loose from ${v} (their Action, with a blade in hand: if they have none, say so).`,
  hitchFull: (v, max) => `${v} takes ${max === 1 ? "one animal" : `${max} animals`} at most`,
  hitchRidden: (a) => `${a} is ridden: its rider gets off first`,
  paid: ({ pc, name, sheet }) => `${first(pc)}'s ${sheet} is theirs: "${name}" was made from the ${PACK_TITLE} sheet, owned by their player. The player hitches led animals, boards and takes the reins on their panel.`,
  noSheet: (pc, item) => `${first(pc)} paid for a "${item}", but its Enemy in Shadows Companion sheet was not found, so no vehicle was made. Tell Dustin.`,
  sold: (pc, name, goods) => `${name} is sold: its sheet went to the Build bin (never deleted)${goods.length ? `, and what was on it is back with ${first(pc)}: ${list(goods)}` : ""}.`,
  left: (pc, v, place) => `${first(pc)} left ${v} ${place}.`,
  brought: (pc, v) => `${first(pc)} has ${v} along again.`,
  leftIndoors: (v, place) => `${v} waits ${place}: it comes with you again on the next map outdoors.`,
  digestLeft: (pc, v, place) => `${v} (${first(pc)}'s) waits ${place} with its team: ${first(pc)} went onto a map indoors or underground, where no vehicle goes.`,
  loaded: (who, what, v, words) => `${who} loaded ${what} on ${v} (${words}).`,
  took: (who, what, v, words) => `${who} took ${what} off ${v} (${words}).`,
  drove: (who, v, pace, yards) => `${who} drove ${v} ${r1(yards)} yards, a ${pace[0].toUpperCase()}${pace.slice(1)}: their ${spends(pace)} for the Round (table rule).`,
  driveTestWhy: (v, why) => `driving ${v} (${why})`,
  driveFailed: (who, v, how) => `${who} failed the Drive Test (${how}), driving ${v} with no training: what goes wrong is yours (a wheel in a rut, the team balks, the wrong turn).`,
  untrained: (names) => ` ${list(names)} ${names.length === 1 ? "has" : "have"} no Trained (Drive): you may make the team harder to handle (Core gives no number).`,
  mended: (who, v, back, left, max) => `${who} mended ${v} for an hour: ${back} Wound${back === 1 ? "" : "s"} back, ${left} of ${max}. Pass the hour ("pass", 1 hour).`,
  mendedWhole: (who, v, harm) => `${who} mended ${v}: it is ${harm} no longer. Pass the hour ("pass", 1 hour).`,
  mendFailed: (who, v) => `${who} spent an hour on ${v} and mended nothing. Pass the hour ("pass", 1 hour).`,
};
