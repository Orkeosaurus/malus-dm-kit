// Tests for the sounds the Scene Maker puts at a spot on the map (background sounds #174, Build 3): make, dress, build,
// rebuild and spot-sounds in dm-kit/foundry/scene-maker.js, and the sandbox reset (sandbox.js). The place engine, the
// themes, the prop library and the sound data are the repo's own; Foundry is a small mock that keeps scenes and files.
//   node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const text = (f) => readFileSync(path.join(ROOT, "dm-kit/foundry", f), "utf8");
const AGES = pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/ages.js")).href;
const SRC = text("scene-maker.js").replace('"/modules/malus-narrator/ages.js"', JSON.stringify(AGES)), BOX = text("sandbox.js");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/spots-engine.js")).href);
const D = createRequire(import.meta.url)(path.join(ROOT, "dm-kit/foundry/scene-maker-dungeon.js"));
const DATA = JSON.parse(text("sound-beds.json"));

// ---------- a little Foundry ----------
const clone = (o) => JSON.parse(JSON.stringify(o));
const merge = (a, b) => { const out = { ...(a ?? {}) }; for (const [k, v] of Object.entries(b ?? {})) out[k] = v && typeof v === "object" && !Array.isArray(v) ? merge(out[k], v) : v; return out; };
const setPath = (o, key, v) => { const ks = key.split("."); let c = o; for (const k of ks.slice(0, -1)) c = (c[k] ??= {}); c[ks.at(-1)] = v; };
const getPath = (o, key) => key.split(".").reduce((c, k) => c?.[k], o);
const coll = (list = []) => { const a = [...list]; a.get = (id) => a.find((x) => x.id === id); a.getName = (n) => a.find((x) => x.name === n); Object.defineProperty(a, "size", { get: () => a.length }); return a; };
let nid = 0;
const TYPES = { Token: "tokens", Tile: "tiles", Wall: "walls", AmbientLight: "lights", AmbientSound: "sounds", Drawing: "drawings", Note: "notes", Region: "regions" };
function doc(data) {
  const d = { ...clone(data), id: data._id ?? `d${nid++}` };
  d.flags ??= {};
  d._id = d.id;
  d.getFlag = (s, k) => getPath(d.flags[s] ?? {}, k);
  d.setFlag = async (s, k, v) => setPath(d.flags, `${s}.${k}`, clone(v));
  d.update = async (u) => { for (const [k, v] of Object.entries(u)) setPath(d, k, v); return d; };
  d.toObject = () => clone(Object.fromEntries(Object.entries(d).filter(([, v]) => typeof v !== "function")));
  return d;
}
function sceneDoc(data) {
  const s = doc(data), own = Object.values(TYPES), size = s.grid.size;
  for (const k of own) s[k] = coll((data[k] ?? []).map(doc));
  s.dimensions = { size, sceneX: 0, sceneY: 0, sceneWidth: s.width, sceneHeight: s.height };
  s.background ??= {};
  s.createEmbeddedDocuments = async (type, list) => { const made = list.map((x) => doc({ hidden: false, ...x })); s[TYPES[type]].push(...made); return made; };
  s.updateEmbeddedDocuments = async (type, list) => { for (const u of list) for (const [k, v] of Object.entries(u)) if (k !== "_id") setPath(s[TYPES[type]].get(u._id), k, v); };
  s.deleteEmbeddedDocuments = async (type, ids) => { const c = s[TYPES[type]]; for (const id of ids) c.splice(c.findIndex((x) => x.id === id), 1); };
  s.toObject = () => { const { dimensions, ...o } = clone(Object.fromEntries(Object.entries(s).filter(([k, v]) => typeof v !== "function" && !own.includes(k)))); void dimensions; for (const k of own) o[k] = s[k].map((x) => x.toObject()); return o; };
  s.delete = async () => { game.scenes.splice(game.scenes.indexOf(s), 1); };
  s.activate = async () => { game.scenes.active = s; };
  return s;
}
const saved = new Map();                       // the files the macro writes (a map's start)
function world() {
  const nofolder = coll([doc({ name: "Places", type: "Scene" })]);
  globalThis.game = { world: { id: "malus" }, user: { isGM: true, can: () => true }, users: coll(), scenes: coll(), actors: coll(), packs: new Map(), macros: { getName: () => null }, combats: coll(), journal: coll(), folders: nofolder, time: { worldTime: 0 } };
  globalThis.CONST = { WALL_MOVEMENT_TYPES: { NONE: 0, NORMAL: 20 }, WALL_SENSE_TYPES: { NONE: 0, NORMAL: 20 }, WALL_DOOR_STATES: { CLOSED: 0, OPEN: 1, LOCKED: 2 }, WALL_DOOR_TYPES: { NONE: 0, DOOR: 1 }, TOKEN_DISPLAY_MODES: { HOVER: 30 }, GRID_TYPES: { GRIDLESS: 0, SQUARE: 1 } };
  const FP = { createDirectory: async () => {}, upload: async (src, dir, file) => { saved.set(file.name, file.type === "application/json" ? await file.text() : ""); return { path: `${dir}/${file.name}` }; }, browse: async () => ({ files: [] }) };
  globalThis.foundry = { utils: { mergeObject: merge, deepClone: clone, getRoute: (f) => f }, applications: { apps: { FilePicker: { implementation: FP } } } };
  globalThis.Scene = { create: async (d) => { const s = sceneDoc(d); game.scenes.push(s); return s; } };
  globalThis.Folder = { create: async (d) => { const f = doc(d); nofolder.push(f); return f; } };
  globalThis.fetch = async (url) => {
    const f = String(url).split("?")[0].split("/").pop();
    if (saved.has(f)) return { ok: true, json: async () => JSON.parse(saved.get(f)) };
    let t = null; try { t = text(f); } catch { return { ok: false, status: 404 }; }
    return { ok: true, text: async () => t, json: async () => JSON.parse(t) };
  };
  globalThis.SceneMakerDungeon = { ...D, loadedAt: Date.now() + 1e9, codeTexture: () => null, paint: () => ({ convertToBlob: async () => new Blob(["x"]) }) };
  globalThis.MalusSpots = { engine: E };
}
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const SM = (args) => new AsyncFunction("args", "scope", SRC)({ space: "campaign", ...args }, {});
const make = async (args) => { const r = await SM({ action: "make", go: false, ...args }); const s = game.scenes.getName(args.place); assert.ok(s, r); return s; };
const spots = (s) => s.sounds.map((d) => d.flags.world.sceneMaker.spot);
const count = (list) => list.reduce((o, k) => ({ ...o, [k]: (o[k] ?? 0) + 1 }), {});
const quiet = (fn) => async () => { const w = console.warn; console.warn = (...a) => { throw new Error(a.map((x) => x?.stack ?? x).join(" ")); }; try { await fn(); } finally { console.warn = w; } };

test("open: a pack's tile is given by its middle wherever the pack keeps its anchor, turned ones too; the maker's sign is hidden", quiet(async () => {
  const PACK = "racoozes-free-battlemaps.racoozes-free-battlemaps";
  for (const [anchor, rotation, x, y] of [[{ anchorX: 0, anchorY: 0 }, 0, 1500, 800], [{ anchorX: 0, anchorY: 0 }, 90, 300, 1200], [{ anchorX: 0.5, anchorY: 0.5 }, 0, 700, 400], [{}, 0, 700, 400]]) {
    world();
    const tile = (src) => ({ x: 700, y: 400, width: 1600, height: 800, rotation, hidden: false, texture: { src, ...anchor } });
    const src = sceneDoc({ name: "Shop", width: 2500, height: 1600, grid: { size: 100, type: 1 }, tiles: [tile("floor.webp"), tile("racooze-sign.webp")] });
    Object.assign(src, { pack: PACK, uuid: "Compendium.shop" });
    game.packs.set(PACK, { metadata: { packageName: "racoozes-free-battlemaps" }, getDocument: async () => src });
    const said = await SM({ action: "open", place: "The Shop", map: "shop", party: [], go: false, card: false, mood: false });
    const s = game.scenes.getName("The Shop");
    assert.ok(s, said);
    assert.deepEqual(s.tiles.map((t) => [t.x, t.y, t.texture.anchorX ?? 0.5, t.hidden]), [[x, y, 0.5, false], [x, y, 0.5, true]], JSON.stringify(anchor));
  }
}));

test("make: a camp's burning fires sound from their lights, flagged as ours; a camp nobody lights is silent", quiet(async () => {
  world();
  const camp = await make({ place: "The Camp", kind: "camp", seed: 7 });
  const fires = camp.sounds.filter((d) => d.flags.world.sceneMaker.fire);
  assert.ok(fires.length >= 1, "a camp has a fire");
  for (const f of fires) {
    assert.ok(E.burning(f, camp.lights, camp.grid.size), "each stands on a light that burns");
    assert.deepEqual([f.walls, f.flags.world.sceneMaker.made], [false, true]);
  }
  const start = JSON.parse(saved.get(`${camp.id}.json`)).scene;
  assert.equal(start.sounds.length, camp.sounds.length, "its kept start holds them");
  const cold = await make({ place: "The Cold Camp", kind: "camp", seed: 7, lit: "none" });
  assert.equal(cold.sounds.filter((d) => d.flags.world.sceneMaker.fire).length, 0);
}));

test("make: an old place below ground loads the packs' roots and still water before it is painted; a new one does not", quiet(async () => {
  const asked = async (req) => {
    world(); const files = []; let tex = null;
    globalThis.Image = class { set src(f) { files.push(f); } async decode() {} };
    globalThis.SceneMakerDungeon.paint = (_m, t) => { tex = t; return { convertToBlob: async () => new Blob(["x"]) }; };
    try { await make({ place: "The Old Cellar", kind: "crypt", seed: 3, ...req }); } finally { delete globalThis.Image; }
    return { files: files.join(" "), tex };
  };
  const old = await asked({ age: "millennia" }), plain = await asked({});
  for (const want of [/Roots/, /Water_Still/]) { assert.match(old.files, want); assert.doesNotMatch(plain.files, want); }
  const look = JSON.parse(text("scene-maker-themes.json")).ages.look;
  for (const k of ["roots", "water"]) assert.ok(old.tex(look[k])?.img, `the painter is given the ${k}`);
}));

test("make: a riverbank sounds along its water, never off the map, and at its mill's wheel; a smithy's forge, a village's well and a hold's hearths sound too", quiet(async () => {
  world();
  const bank = await make({ place: "The Bank", kind: "riverbank", seed: 11 });
  const n = count(spots(bank));
  assert.ok(n.river >= 5 && n.river <= 40, JSON.stringify(n));
  for (const d of bank.sounds) assert.ok(d.x >= 0 && d.y >= 0 && d.x <= bank.width + 4 && d.y <= bank.height + 4);
  assert.equal(n["mill wheel"], 1);
  const all = {};
  for (let seed = 1; seed <= 6; seed++) for (const k of spots(await make({ place: `Village ${seed}`, kind: "village", seed }))) all[k] = (all[k] ?? 0) + 1;
  assert.ok(all.forge >= 1 && all.well >= 1, JSON.stringify(all));
  const hold = await make({ place: "The Hold", kind: "dungeon", by: "dwarfs", purpose: "hold", seed: 2 }), hearths = count(spots(hold)).hearth ?? 0;
  assert.ok(hearths >= 1);
  // a map from before furniture was marked: a hearth of the remake counts where a light of the map's own stands on it
  Object.assign(hold.flags.world.sceneMaker.rec.marks, { solid: [], furniture: false }); delete hold.flags.world.sceneMaker.make.asked;
  const again = async () => { await hold.deleteEmbeddedDocuments("AmbientSound", hold.sounds.map((d) => d.id)); await SM({ action: "spot-sounds", place: "The Hold" }); return count(spots(hold)).hearth ?? 0; };
  assert.equal(await again(), hearths);
  await hold.deleteEmbeddedDocuments("AmbientLight", hold.lights.map((l) => l.id));
  assert.equal(await again(), 0);
}));

test("make with an age (#190): the age is kept with the seed, so the remake is the same old place; with no ladder nothing is made", quiet(async () => {
  world();
  const old = await make({ place: "The Lost Hold", kind: "dungeon", by: "dwarf", now: "orc", age: "millennia", seed: 4 });
  const f = old.flags.world.sceneMaker, fires = count(spots(old));
  assert.equal(f.make.asked.age, "millennia");
  assert.ok(Object.keys(fires).length, "the squatters' fire sounds");
  Object.assign(f.rec.marks, { solid: [], furniture: false });                 // as a map from before furniture was marked
  await old.deleteEmbeddedDocuments("AmbientSound", old.sounds.map((d) => d.id));
  await SM({ action: "spot-sounds", place: "The Lost Hold" });
  assert.deepEqual(count(spots(old)), fires, "the remake has the same walls");
  const noLadder = new AsyncFunction("args", "scope", text("scene-maker.js"));   // no Foundry here to serve /modules
  assert.match(await noLadder({ space: "campaign", action: "make", go: false, place: "Nowhere", kind: "dungeon", age: "decades" }, {}), /ages\.js did not load, so nothing was made/);
  assert.equal(game.scenes.getName("Nowhere"), undefined);
}));

test("an old Dwarf hold (#190): who lives there is rolled by where the travel maps say it is, and kept, so a remake rolls nothing", quiet(async () => {
  world();
  const asked = [], spot = { Ubersreik: [13365, 8830], party: [16780, 13380] };
  globalThis.MalusTravel = { resolvePoint: async (space, at) => { asked.push([space, at]); return spot[at] ? { w: spot[at] } : { error: `no place called "${at}"` }; } };
  try {
    const say = async (args) => { const r = await SM({ action: "make", go: false, kind: "dungeon", by: "dwarf", age: "centuries", ...args }); return { r, make: game.scenes.getName(args.place).flags.world.sceneMaker.make }; };
    const near = await say({ place: "A hold by the town", where: "Ubersreik" }), party = await say({ place: "A hold on the way" });
    assert.match(near.r, /Who lives here now: the table for the Grey Mountains, rolled/);
    assert.match(party.r, /Who lives here now: the table for the southern Worlds Edge Mountains, rolled/);
    for (const { r, make } of [near, party]) assert.ok(r.includes(`: ${make.now} (`), `${make.now} is not what the answer says`);
    for (let i = 0, none = null; !none; i++) { const h = await say({ place: `Hold ${i}` }); if (/No signs of anyone/.test(h.r)) { none = h; assert.equal(h.make.now, "nobody"); } }
    asked.length = 0; await say({ place: "Told", now: "goblin" });
    assert.deepEqual(asked, [], "the DM said who: nothing to look up");
    for (const now of ["dwarf", "ogre"]) assert.equal((await say({ place: `Told ${now}`, now })).make.now, "nobody", "a remake would roll");
    globalThis.MalusTravel.resolvePoint = async () => { throw new Error("no maps"); };
    assert.match((await say({ place: "No maps" })).r, /the table for the rest of the Old World/);
  } finally { delete globalThis.MalusTravel; }
}));

test("rebuild: a map made before its sounds gets them, the river too; a second rebuild does not double them; undo has the map as it was", quiet(async () => {
  world();
  const bank = await make({ place: "The Bank", kind: "riverbank", seed: 11 }), want = count(spots(bank));
  const old = JSON.parse(saved.get(`${bank.id}.json`)); old.scene.sounds = [];
  saved.set(`${bank.id}.json`, JSON.stringify(old));
  await bank.deleteEmbeddedDocuments("AmbientSound", bank.sounds.map((d) => d.id));
  for (let i = 0; i < 2; i++) {
    assert.match(await SM({ action: "rebuild", scene: "The Bank" }), /^Rebuilt "The Bank"/);
    assert.deepEqual(count(spots(game.scenes.getName("The Bank"))), want);
  }
  // the size and rooms asked for shape the water: they are kept with the seed, and an older map's size is found again
  for (const [place, more] of [["Small Bank", { size: "small" }], ["Large Bank", { size: "large" }], ["Mill Bank", { rooms: ["mill", "house"] }]]) {
    const s = await make({ place, kind: "riverbank", seed: 5, ...more }), n = count(spots(s)), at = s.sounds.map((d) => [d.x, d.y]);
    assert.ok(n.river > 0, place);
    await s.deleteEmbeddedDocuments("AmbientSound", s.sounds.map((d) => d.id));
    if (more.size) delete s.flags.world.sceneMaker.make.asked;
    await SM({ action: "spot-sounds", place });
    assert.deepEqual(s.sounds.map((d) => [d.x, d.y]), at, place);
  }
  await SM({ action: "rebuild", scene: "The Bank", undo: true });
  assert.deepEqual(count(spots(game.scenes.getName("The Bank"))), want, "undo: as it was a rebuild ago");
  assert.match(await SM({ action: "spot-sounds", place: "The Bank" }), /^spot-sounds: 0 made/);
}));

test("dress: a campfire and a well put down in play sound; barrels and candles do not; doused, the fire's sound is out; a travel map gets none", quiet(async () => {
  world();
  const s = sceneDoc({ name: "The Yard", width: 2000, height: 2000, grid: { size: 100, distance: 2, units: "ft" }, flags: { world: { sceneMaker: { place: "The Yard", map: "x" } } } });
  game.scenes.push(s);
  const put = (kind, x, y, more = {}) => SM({ action: "dress", place: "The Yard", props: [{ kind, at: [x, y], ...more }] });
  await put("campfire", 500, 500); await put("well", 1500, 500); await put("barrels", 500, 1500); await put("candles", 1000, 1000);
  assert.deepEqual(spots(s), ["campfire", "well"]);
  assert.equal(s.sounds[0].radius, DATA.spots.campfire.yards * 3, "a map in feet");
  assert.equal(E.burning(s.sounds[0], s.lights, 100), true);
  await SM({ action: "dress", place: "The Yard", op: "douse", kind: "campfire" });
  assert.equal(E.burning(s.sounds[0], s.lights, 100), false);
  await put("campfire", 1500, 1500, { lit: false });
  assert.deepEqual([s.sounds.length, E.burning(s.sounds[2], s.lights, 100)], [3, false]);
  s.flags.world.sceneMaker.town = true; await s.deleteEmbeddedDocuments("AmbientSound", s.sounds.map((d) => d.id));
  assert.match(await SM({ action: "spot-sounds", place: "The Yard" }), /^spot-sounds: 0 made/);
}));

test("build: a taproom's fireplace sounds; without the module's code nothing breaks and nothing sounds", quiet(async () => {
  world();
  await SM({ action: "build", place: "The Tap", kind: "room", rooms: ["taproom"] });
  const tap = game.scenes.getName("The Tap");
  assert.deepEqual([spots(tap), tap.sounds[0].flags.world.sceneMaker.built], [["hearth"], "room"]);
  delete globalThis.MalusSpots;
  await SM({ action: "build", place: "The Other Tap", kind: "room", rooms: ["taproom"] });
  assert.equal(game.scenes.getName("The Other Tap").sounds.length, 0);
  assert.match(await SM({ action: "spot-sounds", place: "The Other Tap" }), /not looked at/);
}));

test("a sandbox reset puts a map's sounds back; a start kept before there were any gets them from the map as put back, and keeps them", async () => {
  world();
  const s = sceneDoc({ name: "The Tap", width: 2000, height: 2000, grid: { size: 100, distance: 2, units: "yd" } });
  const a = BOX.indexOf("async function restoreType"), b = BOX.indexOf("async function restoreScene");
  assert.ok(a > 0 && b > a);
  const hearth = { x: 504, y: 504, radius: 12, volume: 0.8, path: "p", hidden: false, flags: { world: { sceneMaker: { spot: "hearth" } } } };
  let stale = true;
  const asked = [], restoreSounds = new Function("SM", `${BOX.slice(a, b)}\nreturn restoreSounds;`)(async (x) => {
    asked.push(x);
    if (stale) return "spot-sounds: not looked at";
    await s.createEmbeddedDocuments("AmbientSound", [hearth]);
    return 'spot-sounds: 1 made on "The Tap", 1 there now.';
  });
  await s.createEmbeddedDocuments("AmbientSound", [{ ...hearth, _id: "stale", x: 900 }]);
  s.flags.world = { sandboxStart: {} };
  assert.match(await restoreSounds(s, s.flags.world.sandboxStart), /not looked at/);
  assert.equal(s.flags.world.sandboxStart.sounds, undefined, "a reset in a window on the old code keeps no empty start");
  stale = false; asked.length = 0;
  assert.equal(await restoreSounds(s, s.flags.world.sandboxStart), null);
  assert.deepEqual([asked, s.sounds.map((d) => d.x)], [[{ action: "spot-sounds", place: s.id }], [504]]);
  const kept = s.flags.world.sandboxStart.sounds;
  assert.equal(kept.length, 1);
  s.sounds[0].x = 100; s.sounds[0].volume = 0.1; await s.createEmbeddedDocuments("AmbientSound", [{ ...hearth, x: 1200 }]);
  await restoreSounds(s, s.flags.world.sandboxStart);
  assert.deepEqual([s.sounds.map((d) => [d.id, d.x, d.volume]), asked.length], [[[kept[0]._id, 504, 0.8]], 1]);
  await s.deleteEmbeddedDocuments("AmbientSound", [kept[0]._id]);
  await restoreSounds(s, s.flags.world.sandboxStart);
  assert.deepEqual(s.sounds.map((d) => d.id), [kept[0]._id]);
});
