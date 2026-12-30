// Malus Narrator: a ship of the sea as a token on a map, drawn from above (Dustin, 2026-12-26: "find ship pictures, base it off
// man o war"; brief project-files/briefs/sailing.md, "The big ships' pictures"). A fight between ships is told without a map; this is
// for the one that lies in a harbour, off a beach or beside another on a map the DM opens.
//   - her sheet's token is as long as the book has her, at 2 yards a square, and wears the picture of her kind: made so when the DM
//     casts her (vehicle.js dress, redress). Her sheet's own picture, the round badge, stays on the sheet and on the marker
//     that stands for her on a deck map (boat.js moor).
//   - moved by a hand, she turns the way she went, about her middle (the table GM's window). Nothing else of her is code's here: who sails
//     her, her tests and her hull are sail.js's, ship.js's and boat-wreck.js's.
// The pictures are Dustin's own, made in ChatGPT, cut to the ship's outline by dm-kit/build-test/sailing/ship-pictures.mjs, bow up; they
// are not in the repo. Pure but for redress, lay and initShips. Tests: tools/test/ship-token.test.mjs. Campaign-neutral.
import * as V from "./vehicle-drive.js";
import { put } from "./aboard.js";

export const FLAG = "malusShipToken";      // on her token: {face, badge: the picture she wore before}
const DIR = "assets/ship-maps/malus-man-o-war/";
// sheet: her name in the book; yards: her length there (Sea of Claws' Size, the Dwarf book's Length); wide: her picture's width by its height
const ship = (sheet, file, yards, wide) => {
  const l = Math.max(1, Math.round(yards / 2)), w = Math.max(1, Math.round(l * wide));
  return { sheet, yards, w, l, pic: { img: `${DIR}${file}.webp`, points: "n", at: [l * wide, l], wide: 1, long: 1, mid: 0.5 } };
};
// A fleet the books have no sheets for (Dustin, 2026-12-28: "you still need orc, vampire coast, bretonnian, skaven"). No numbers are made up
// for her: she is cast on the sheet of the Sea of Claws' ship nearest to her, under her own name, as long as that one is.
const like = (hull, sheet, file, wide) => ({ ...ship(sheet, file, SHIPS.find((s) => s.sheet === hull).yards, wide), hull });
export const SHIPS = [
  ship("Knarr", "knarr", 15, 0.537), ship("Longship", "longship", 25, 0.467), ship("Cog", "cog", 25, 0.52), ship("Carrack", "carrack", 35, 0.393),
  ship("Wargalley", "wargalley", 35, 0.439), ship("Wolfship", "wolfship", 55, 0.426), ship("Greatship", "greatship", 60, 0.406),
  ship("Bretonnian Galleon", "bretonnian-galleon", 60, 0.452), ship("Tilean Caravel", "tilean-caravel", 40, 0.331), ship("Arabyan Xebec", "arabyan-xebec", 40, 0.386),
  ship("Indic Dhow", "indic-dhow", 25, 0.462), ship("Cathayan Gem Ship", "cathayan-gem-ship", 130, 0.475),
  ship("Steam Barge", "steam-barge", 30, 0.504), ship("Gunboat", "gunboat", 25, 0.396), ship("Monitor", "monitor", 35, 0.365), ship("Ironclad", "ironclad", 50, 0.503),
  ship("Dreadnought", "dreadnought", 70, 0.454), ship("Nautilus Submersible", "nautilus", 40, 0.419),
];
SHIPS.push(
  like("Carrack", "Bretonnian Buccaneer", "bretonnian-buccaneer", 0.404), like("Wargalley", "Bretonnian Corsair", "bretonnian-corsair", 0.37),
  like("Greatship", "Orc Hulk", "orc-hulk", 0.575), like("Wargalley", "Drillakilla", "orc-drillakilla", 0.462), like("Wolfship", "Bigchukka", "orc-bigchukka", 0.538),
  like("Greatship", "Doombringer", "skaven-doombringer", 0.497), like("Wargalley", "Warp-raider", "skaven-warp-raider", 0.449), like("Wargalley", "Deathburner", "skaven-deathburner", 0.516),
  like("Cathayan Gem Ship", "Bloody Reaver", "bloody-reaver", 0.607), like("Greatship", "Vampire Coast Galleon", "vampire-coast-galleon", 0.416), like("Wolfship", "Shadewraith", "shadewraith", 0.361),
);
const text = (s) => String(s ?? "").trim();
const NAMED = SHIPS.map((s) => ({ s, ends: new RegExp(`\\b${s.sheet.replace(/[ -]/g, "[ -]?")}$`, "i") }));   // "Warp Raider" is the Warp-raider
// the ship a sheet is, by the end of its name, its token's or the one it was made from | null: "Carrack", "The Gull, a Wolfship"
export const shipOf = (...names) => names.map((n) => NAMED.find((x) => x.ends.test(text(n)))?.s).find(Boolean) ?? null;
// the sheet of the books a ship without one is cast on | null: she has her own, or is no ship
export const hullFor = (name) => shipOf(name)?.hull ?? null;
export const specOf = (actor) => (actor?.type === "vehicle" ? shipOf(actor.name, actor.prototypeToken?.name) : null);
const flagOf = (x) => x?.flags?.world?.[FLAG] ?? null;
export const isShip = (td) => !!flagOf(td) && !td.flags?.world?.[V.FLAG]?.deck && !!specOf(td.actor);
export const faceOf = (td) => (V.isFace(flagOf(td)?.face) ? flagOf(td).face : "n");
// what the sheets of the books wear: the pictures of the modules she comes from. One somebody chose elsewhere stays
const fromBook = (src) => /^\/?(?:modules|systems)\/wfrp4e/i.test(text(src));

// ---------------------------------------------------------------- made from her sheet
function wear(pt, spec, badge) {
  const art = V.artFor(spec, "n", spec.pic), z = V.sizeFor(spec, "n");
  return { ...pt, width: z.width, height: z.height, rotation: art.rotation, lockRotation: false,
    texture: { ...(pt.texture ?? {}), src: spec.pic.img, fit: "contain", scaleX: art.scale, scaleY: art.scale, anchorX: art.x, anchorY: art.y },
    flags: { ...(pt.flags ?? {}), world: { ...(pt.flags?.world ?? {}), [FLAG]: { face: "n", badge } } } };
}
// a ship's create data, before Actor.create
export function dress(data) {
  const spec = data?.type === "vehicle" ? shipOf(data.name) : null, pt = data?.prototypeToken ?? {};
  if (spec) data.prototypeToken = wear(pt, spec, pt.texture?.src || data.img || null);
  return data;
}
// the sheet the world had before her kind had a picture
export async function redress(actor) {
  const spec = specOf(actor), pt = actor?.prototypeToken?.toObject?.() ?? actor?.prototypeToken;
  if (spec && pt && fromBook(pt.texture?.src)) await actor.update({ prototypeToken: wear(pt, spec, pt.texture.src) });
}
// what the marker on a deck map wears instead: the badge, upright, on one square (boat.js moor)
export function badge(actor) {
  const src = flagOf(actor?.prototypeToken)?.badge;
  return src ? { rotation: 0, texture: { src, fit: "contain", scaleX: 1, scaleY: 1, anchorX: 0.5, anchorY: 0.5 } } : {};
}

// ---------------------------------------------------------------- on a map
// Where she lies about a point with her whole length on this map: the way the DM asked for, else bow up, else bow to the east
// -> {x, y, w, h, face} | {error}
export function berth(spec, at, { S = 100, bounds, facing = null, name = "" } = {}) {
  const fits = (face) => { const z = V.sizeFor(spec, face); return z.width * S <= bounds.w && z.height * S <= bounds.h; };
  const asked = { n: "n", e: "e", s: "s", w: "w" }[text(facing).charAt(0).toLowerCase()], face = [asked, "n", "e"].filter(V.isFace).find(fits);
  const squares = (n) => Math.floor(n / S);
  if (!face) return { error: `${name || spec.sheet} is ${spec.yards} yards long, ${spec.l} squares, and this map is ${squares(bounds.w)} by ${squares(bounds.h)}: she does not fit. Nothing placed` };
  const z = V.sizeFor(spec, face), w = z.width * S, h = z.height * S;
  const along = (mid, len, from, room) => Math.min(from + room - len, Math.max(from, from + Math.round((mid - len / 2 - from) / S) * S));
  return { x: along(at.x, w, bounds.x, bounds.w), y: along(at.y, h, bounds.y, bounds.h), w, h, face };
}
// her token laid in a berth: her box, the way she faces, her picture
export async function lay(td, { x, y, w, h, face }, S) {
  const spec = specOf(td.actor), art = V.artFor(spec, face, spec.pic);
  await td.update({ [`flags.world.${FLAG}.face`]: face, rotation: art.rotation, "texture.scaleX": art.scale, "texture.scaleY": art.scale }, { malusMount: true, malusAboard: true, animate: false });
  await put(td.parent.tokens.get(td.id) ?? td, { x, y, width: w / S, height: h / S });
}
// turned to face another way, about her own middle
const turn = (td, face, S, box) => lay(td, { ...V.turned(box, specOf(td.actor), face, { S }), face }, S);
export function initShips(K) {
  const H = globalThis.Hooks;
  if (!H || initShips.done) return;
  initShips.done = true;
  // no step but a change of size: the system writes a sheet's own size back to its tokens at every update of the sheet (WFRP4e 10.1.2)
  H.on("preMoveToken", (td, movement, op) => {
    const from = movement?.origin ?? K.posOf(td), to = movement?.destination;
    const code = [op, movement, movement?.options, op?.options].some((o) => o?.malusAboard || o?.malusMount);
    return !code && to && Number(to.x) === Number(from.x) && Number(to.y) === Number(from.y) && isShip(td) ? false : undefined;
  });
  H.on("updateToken", (td, ch, opts) => {
    if (!K.tableGM() || !("x" in (ch ?? {}) || "y" in (ch ?? {})) || opts?.malusAboard || opts?.malusMount || opts?.malusStack || !isShip(td)) return;   // set aside off another's squares (stack.js) is no way sailed
    const m = td.movement, point = (p) => p && { x: Number(p.x), y: Number(p.y) }, now = K.posOf(td), last = point(m?.destination);
    if (!last || !m?.origin || Math.hypot(last.x - now.x, last.y - now.y) > 1) return;   // not the account of this move
    const face = V.headingAlong([point(m.origin), ...(m.passed?.waypoints ?? []).filter((p) => !p.intermediate).map(point), last], faceOf(td));
    if (face !== faceOf(td)) turn(td, face, K.S_OF(td.parent), K.boxOf(td)).catch((e) => console.warn("Malus ships | a turn", e));
  });
  globalThis.MalusShips = { shipOf, hullFor, specOf, isShip, faceOf, berth, lay };
}
