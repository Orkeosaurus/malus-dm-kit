// Tests for a ship of the sea as a token drawn from above (sailing, "The big ships' pictures", 2026-12-27; brief
// project-files/briefs/sailing.md): malus-narrator/ship-token.js, with vehicle.js's dress and redress and boat.js's deck marker, against the
// small Foundry (small-foundry.mjs). How the Scene Maker casts one is scene-maker-place.test.mjs; the real Foundry is the PC step's
// (dm-kit/build-test/sailing/test-ship-pictures.mjs).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { carry, find, sort, whole } from "../../dm-kit/build-test/sailing/ship-pictures.mjs";
import { actor, scene, token, reset, wait, load } from "./small-foundry.mjs";

const ML = await load("move-limit.js");
ML.initMoveLimit();
const Ship = await load("ship-token.js"), V = await load("vehicle-drive.js"), Vehicle = globalThis.MalusVehicle, Boat = globalThis.MalusBoat;
const BADGE = "modules/wfrp4e-soc/assets/tokens/ship.webp";
// a sheet as the book's pack gives it, then as the DM's cast makes it
const book = (name) => ({ name, type: "vehicle", img: BADGE, prototypeToken: { name, width: 4, height: 4, texture: { src: BADGE }, flags: {} } });
const cast = (name) => {
  const d = Vehicle.dress(book(name)), a = actor(name, { type: "vehicle", vehicle: { type: "water", move: 0 }, proto: { width: d.prototypeToken.width, height: d.prototypeToken.height } });
  a.prototypeToken = { ...a.prototypeToken, ...d.prototypeToken, toObject() { const { toObject, ...o } = this; return structuredClone(o); } };
  return a;
};
const put = (sc, a, x, y) => { const t = token(sc, a, x, y); t.flags = structuredClone(a.prototypeToken.flags); t.texture = { ...a.prototypeToken.texture }; return t; };
const box = (t) => [t._source.x, t._source.y, t._source.width, t._source.height];
beforeEach(() => { reset(); game.actors.length = 0; game.scenes.length = 0; });

test("every ship of the two books is known by her sheet's name, as long as the book has her at 2 yards a square", () => {
  const long = { "Knarr": 15, "Longship": 25, "Cog": 25, "Carrack": 35, "Wargalley": 35, "Wolfship": 55, "Greatship": 60, "Bretonnian Galleon": 60, "Tilean Caravel": 40, "Arabyan Xebec": 40,
    "Indic Dhow": 25, "Cathayan Gem Ship": 130, "Steam Barge": 30, "Gunboat": 25, "Monitor": 35, "Ironclad": 50, "Dreadnought": 70, "Nautilus Submersible": 40 };
  assert.deepEqual(Object.fromEntries(Ship.SHIPS.filter((s) => !s.hull).map((s) => [s.sheet, s.yards])), long);
  for (const [name, yards] of Object.entries(long)) {
    const s = Ship.shipOf(name);
    assert.equal(s.sheet, name);
    assert.equal(s.l, Math.round(yards / 2));
    assert.ok(s.w >= 1 && s.w < s.l, `${name}: ${s.w} by ${s.l}`);
    assert.equal(V.craftOf(name), null, `${name} is no boat of the river's`);
  }
  assert.equal(new Set(Ship.SHIPS.map((s) => s.pic.img)).size, Ship.SHIPS.length);
  assert.equal(Ship.shipOf("The Gull", "Wolfship").sheet, "Wolfship", "renamed, by the name her token has from the book");
  for (const n of ["Row Boat", "Typical Barge", "Cogwheel", "Gunboat captain", "", null]) assert.equal(Ship.shipOf(n), null, String(n));
});

test("a ship of a fleet the books have no sheets for is cast on the nearest hull's, as long as that one, in her own picture", () => {
  const fleet = Object.fromEntries(Ship.SHIPS.filter((s) => s.hull).map((s) => [s.sheet, s.hull]));
  assert.deepEqual(fleet, { "Bretonnian Buccaneer": "Carrack", "Bretonnian Corsair": "Wargalley", "Orc Hulk": "Greatship", "Drillakilla": "Wargalley", "Bigchukka": "Wolfship",
    "Doombringer": "Greatship", "Warp-raider": "Wargalley", "Deathburner": "Wargalley", "Bloody Reaver": "Cathayan Gem Ship", "Vampire Coast Galleon": "Greatship", "Shadewraith": "Wolfship" });
  for (const [name, hull] of Object.entries(fleet)) assert.deepEqual([Ship.hullFor(name), Ship.shipOf(name).yards], [hull, Ship.shipOf(hull).yards], name);
  for (const n of ["Orc Drillakilla", "Skaven Warp Raider", "the Black Tusk, an orc hulk"]) assert.ok(Ship.hullFor(n), n);
  for (const n of ["Greatship", "Bretonnian Galleon", "Corsair", "Buccaneer", "Hulk", "Cart"]) assert.equal(Ship.hullFor(n), null, n);
  assert.equal(Ship.shipOf("Vampire Coast Galleon").sheet, "Vampire Coast Galleon");
  assert.match(Vehicle.dress(book("Orc Hulk")).prototypeToken.texture.src, /malus-man-o-war\/orc-hulk\.webp$/);
});

test("a cast ship's token wears her picture at her length; her sheet's badge stays on the sheet; a cart is dressed as before", () => {
  const d = Vehicle.dress(book("Wolfship")), s = Ship.shipOf("Wolfship"), t = d.prototypeToken;
  assert.deepEqual([t.width, t.height, t.rotation, d.img], [s.w, 28, 0, BADGE]);
  assert.match(t.texture.src, /malus-man-o-war\/wolfship\.webp$/);
  assert.deepEqual(t.flags.world.malusShipToken, { face: "n", badge: BADGE });
  assert.equal(d.flags?.world?.malusVehicle, undefined, "no river boat's numbers or rules on her");
  assert.match(Vehicle.dress(book("Cart")).prototypeToken.texture.src, /Cart_Wood/);
  assert.equal(Vehicle.dress(book("Merwyrm")).prototypeToken.texture.src, BADGE);
});

test("a sheet the world had with the book's picture gets hers once; a picture somebody chose stays", async () => {
  const old = actor("Carrack", { type: "vehicle", vehicle: { type: "water" }, proto: { width: 4, height: 4 } });
  old.prototypeToken = { width: 4, height: 4, texture: { src: BADGE }, flags: {} };
  await Vehicle.redress(old);
  assert.match(old.prototypeToken.texture.src, /carrack\.webp$/);
  assert.equal(old.prototypeToken.height, 18);
  const chosen = actor("Cog", { type: "vehicle", vehicle: { type: "water" } });
  chosen.prototypeToken = { width: 2, height: 2, texture: { src: "assets/mine/cog.webp" }, flags: {} };
  await Vehicle.redress(chosen);
  assert.deepEqual([chosen.prototypeToken.texture.src, chosen.prototypeToken.width], ["assets/mine/cog.webp", 2]);
});

test("moved by a hand she turns the way she went, about her middle; an update of her size by the system does not take", async () => {
  const sc = scene("Harbour"), a = cast("Carrack"), t = put(sc, a, 1000, 1000), w = Ship.shipOf("Carrack").w;
  assert.deepEqual(box(t), [1000, 1000, w, 18]);
  await t.move([{ x: 1600, y: 1000 }]);
  await wait();
  assert.equal(Ship.faceOf(t), "e");
  assert.equal(t.rotation, 90);
  assert.deepEqual(box(t).slice(2), [18, w]);
  assert.ok(Math.abs(t._source.x + 900 - (1600 + w * 50)) <= 100 && Math.abs(t._source.y + w * 50 - 1900) <= 100, "about her own middle");
  await t.update({ width: 4, height: 4 });
  assert.deepEqual(box(t).slice(2), [18, w]);
  const was = box(t);
  await t.move([{ x: was[0], y: was[1] + 700 }]);
  await wait();
  assert.deepEqual([Ship.faceOf(t), t.rotation, ...box(t).slice(2)], ["s", 180, w, 18]);
  // the same way again: no turn, and she stands where she was put
  await t.move([{ x: t._source.x, y: t._source.y + 300 }]);
  await wait();
  assert.equal(Ship.faceOf(t), "s");
  // set aside off another's squares by stack.js: that is no way she sailed
  await t.move([{ x: t._source.x + 1200, y: t._source.y }], { malusStack: true });
  await wait();
  assert.deepEqual([Ship.faceOf(t), ...box(t).slice(2)], ["s", w, 18]);
});

test("her berth: the way asked for, turned where only that fits, slid to lie on the map whole; too long for the map, she is refused", () => {
  const s = Ship.shipOf("Wolfship"), map = (w, h) => ({ S: 100, bounds: { x: 200, y: 0, w: w * 100, h: h * 100 } });
  const n = Ship.berth(s, { x: 2200, y: 2000 }, map(40, 40));
  assert.deepEqual([n.face, n.w, n.h], ["n", s.w * 100, 2800]);
  assert.ok(Math.abs(n.x + n.w / 2 - 2200) <= 50 && Math.abs(n.y + n.h / 2 - 2000) <= 50 && (n.x - 200) % 100 === 0 && n.y % 100 === 0);
  assert.equal(Ship.berth(s, { x: 2200, y: 2000 }, { ...map(40, 40), facing: "West" }).face, "w");
  const e = Ship.berth(s, { x: 300, y: 100 }, map(40, 20));
  assert.deepEqual([e.face, e.x, e.y, e.w], ["e", 200, 0, 2800], "bow to the east, inside the corner");
  assert.match(Ship.berth(s, { x: 0, y: 0 }, { ...map(20, 20), name: "The Gull" }).error, /^The Gull is 55 yards long, 28 squares, and this map is 20 by 20: she does not fit/);
});

test("the marker on a deck map wears the badge upright on one square, and is no ship to turn", async () => {
  const sc = scene("Her deck"), a = cast("Greatship");
  const got = await Boat.moor(sc.id, a, { x: 500, y: 500 }), v = sc.tokens.get(got.id);
  assert.match(got.line, /stands for the deck of Greatship/);
  assert.equal(Vehicle.isDeck(v), true);
  assert.equal(Ship.isShip(v), false);
  assert.deepEqual([v._source.width, v._source.height, Ship.badge(a).texture.src, Ship.badge(a).rotation], [1, 1, BADGE, 0]);
  assert.deepEqual(Ship.badge(actor("Knarr", { type: "vehicle" })), {}, "a sheet never dressed keeps what it wears");
});

test("the pictures are found by their names wherever Chrome put them, the newest of each, and moved only when the copy is whole", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ships-")), lay = (name, text, at) => { const f = path.join(dir, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); fs.utimesSync(f, at, at); return f; };
  try {
    const cog = lay("saved/malus-ship-cog (1).png", "new", 2000), sea = lay("saved/here/malus-deck-_sea.png", "sea", 1000);
    lay("saved/malus-ship-cog.png", "old", 1000);
    lay("saved/malus-ship-yacht.png", "x", 1000);
    lay("saved/malus-trailer-cut1.mp4", "x", 1000);
    lay("node_modules/malus-ship-knarr.png", "x", 1000);
    const { found, whole: all } = await find([dir]), got = sort(found, ["cog", "knarr"], ["_sea"]);
    assert.ok(all);
    assert.deepEqual(got.take.map((f) => [f.kind, f.ship, f.file]), [["ship", "cog", cog], ["deck", "_sea", sea]]);
    assert.deepEqual([got.missing, got.odd], [["ship-knarr"], ["ship-yacht"]]);
    assert.equal((await find([dir], { ms: 0 })).found.length, 0, "it stops when its time is up");
    const chunk = (kind, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(kind, 4, "latin1"); data.copy(b, 8); return b; };
    const noise = Buffer.from(Array.from({ length: 4000 }, (_, i) => (i * i * 31) % 251)), png = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IDAT", deflateSync(noise)), chunk("IEND", Buffer.alloc(0))]), cut = Buffer.from(png);
    cut.fill(0, Math.floor(png.length / 2));
    assert.deepEqual([png, cut, Buffer.alloc(png.length), png.subarray(0, png.length - 20)].map((b, i) => { const f = path.join(dir, `w${i}.png`); fs.writeFileSync(f, b); return whole(f); }), [true, false, false, false], "a picture the power cut spoilt is no picture");
    const from = path.join(dir, "a.png"), to = path.join(dir, "raw", "cog.png");
    fs.writeFileSync(from, "one");
    assert.deepEqual([carry(from, to), fs.existsSync(from), fs.readFileSync(to, "utf8")], [{ ok: true }, false, "one"]);
    fs.writeFileSync(from, "two");
    assert.match(carry(from, to).error, /there already/);
    assert.deepEqual([fs.existsSync(from), fs.readFileSync(to, "utf8")], [true, "one"]);
    assert.deepEqual([carry(from, to, true), fs.readFileSync(to, "utf8")], [{ ok: true }, "two"]);
  } finally { fs.rmSync(dir, { recursive: true }); }
});
