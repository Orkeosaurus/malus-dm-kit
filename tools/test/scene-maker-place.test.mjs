// Tests for the Scene Maker's placement actions (dm-kit/foundry/scene-maker.js: cast, move, spot, check, where, dress),
// token placement Build 1, spec #2, brief project-files/briefs/token-placement.md. The macro runs on a small mock of
// Foundry: one scene (a taproom with a bar, a table and a locked store room), the files it fetches read from the repo.
// The engine itself is proved in placement.test.mjs; the real check is dm-kit/build-test/token-placement/ in the PC step.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = readFileSync(path.join(ROOT, "dm-kit/foundry/scene-maker.js"), "utf8");
const FILES = { "placement.js": "dm-kit/foundry/placement.js", "placement-roles.json": "dm-kit/foundry/placement-roles.json",
  "prop-library.json": "dm-kit/foundry/prop-library.json" };

// ---------- a little Foundry ----------
const setPath = (o, key, v) => { const ks = key.split("."); let c = o; for (const k of ks.slice(0, -1)) c = (c[k] ??= {}); c[ks.at(-1)] = v; };
const getPath = (o, key) => key.split(".").reduce((c, k) => c?.[k], o);
function coll(list) {
  const a = [...list];
  a.get = id => a.find(x => x.id === id);
  Object.defineProperty(a, "size", { get: () => a.length });
  return a;
}
let nid = 0;
function doc(data, parent) {
  const d = { id: data.id ?? `d${nid++}`, flags: {}, parent, ...data };
  d.getFlag = (s, k) => getPath(d.flags?.[s] ?? {}, k);
  d.update = async (u) => { for (const [k, v] of Object.entries(u)) setPath(d, k, v); return d; };
  return d;
}
function makeScene() {
  const O = 250, S = 100;
  const scene = doc({ id: "sc1", name: "The Bell", flags: { world: { tutorial: true, sceneMaker: { place: "The Bell", map: "test-inn" } } }, grid: { size: S, distance: 2, units: "yd" },
    dimensions: { size: S, sceneX: O, sceneY: O, sceneWidth: 1400, sceneHeight: 1100 } });
  const W = (c, more = {}) => doc({ c: c.map((v, i) => v + O), move: 20, sight: 20, door: 0, ds: 0, ...more }, scene);
  scene.walls = coll([W([100, 100, 1300, 100]), W([100, 100, 100, 900]), W([1300, 100, 1300, 900]),
    W([100, 900, 600, 900]), W([600, 900, 700, 900], { id: "front", door: 1, ds: 1, flags: { world: { dmHelperName: "the front door" } } }), W([700, 900, 1300, 900]),
    W([1000, 100, 1000, 400]), W([1000, 400, 1100, 400]), W([1100, 400, 1200, 400], { id: "store", door: 1, ds: 2, flags: { world: { dmHelperName: "the store room door" } } }), W([1200, 400, 1300, 400])]);
  scene.tiles = coll([]);
  scene.tokens = coll([]);
  scene.lights = coll([]);
  scene.environment = {};
  scene.createEmbeddedDocuments = async (type, list) => {
    const made = list.map(x => doc({ ...x }, scene));
    if (type === "Token") { made.forEach(t => { t.width ??= 1; t.height ??= 1; }); scene.tokens.push(...made); }
    if (type === "Tile") scene.tiles.push(...made);
    if (type === "Wall") scene.walls.push(...made);
    if (type === "AmbientLight") scene.lights.push(...made);
    return made;
  };
  scene.updateEmbeddedDocuments = async (type, list) => {
    const c = { Token: scene.tokens, AmbientLight: scene.lights, Wall: scene.walls, Tile: scene.tiles }[type];
    for (const u of list) { const d = c.get(u._id); for (const [k, v] of Object.entries(u)) if (k !== "_id") setPath(d, k, v); }
  };
  return scene;
}
const CATALOGUE = { maps: [{ id: "test-inn", title: "Test inn", kind: "battle", indoor: true, says: "a test inn",
  ways_in: [{ name: "outside the front door", at: [650, 1000] }],
  marks: { rooms: [{ name: "taproom", at: [500, 600] }, { name: "store room", at: [1150, 250] }],
    solid: [{ box: [450, 360, 500, 60, 0], name: "the bar" }, [320, 610, 160, 80]],
    areas: [{ name: "yard", poly: [[0, 900], [1400, 900], [1400, 1100], [0, 1100]] }],
    spots: [{ name: "behind the bar", at: [450, 220], kind: "bar-back", cap: 2 },
      { name: "west table", at: [400, 650], kind: "seat", seats: [[340, 560], [460, 560], [340, 740], [460, 740]] }] } }] };

function world(scene) {
  const actors = coll([
    doc({ id: "pcA", name: "Miri", type: "character", hasPlayerOwner: true, prototypeToken: { width: 1 } }),
    doc({ id: "npcA", name: "Innkeeper", type: "npc", hasPlayerOwner: false, prototypeToken: { width: 1, name: "Innkeeper" }, folder: { id: "castF" },
      getTokenDocument: async () => ({ toObject: () => ({ name: "Innkeeper", width: 1, height: 1, actorId: "npcA", flags: {} }) }) })
  ]);
  const scenes = coll([scene]);
  scenes.getName = n => scenes.find(s => s.name === n);
  globalThis.game = { world: { id: "malus" }, user: { isGM: true, can: () => true }, users: coll([]), scenes, actors, packs: new Map(), macros: { getName: () => null },
    journal: coll([]), folders: coll([doc({ id: "castF", name: "Sandbox cast", type: "Actor", flags: { world: { tutorial: true } } })]), time: { worldTime: 0 } };
  game.scenes.active = scene;
  globalThis.CONST = { WALL_MOVEMENT_TYPES: { NONE: 0, NORMAL: 20 }, WALL_SENSE_TYPES: { NONE: 0, NORMAL: 20 }, WALL_DOOR_STATES: { CLOSED: 0, OPEN: 1, LOCKED: 2 },
    WALL_DOOR_TYPES: { NONE: 0, DOOR: 1, SECRET: 2 }, TOKEN_DISPLAY_MODES: { HOVER: 30 }, GRID_TYPES: { GRIDLESS: 0 } };
  globalThis.foundry = { utils: { mergeObject: (a, b) => ({ ...(a ?? {}), ...(b ?? {}) }) } };
  globalThis.fetch = async (url) => {
    const f = String(url).split("?")[0].split("/").pop();
    if (f === "map-catalogue.json") return { ok: true, json: async () => CATALOGUE };
    if (!FILES[f]) return { ok: false, status: 404 };
    const text = readFileSync(path.join(ROOT, FILES[f]), "utf8");
    return { ok: true, text: async () => text, json: async () => JSON.parse(text) };
  };
  delete globalThis.MalusPlacement;
}
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const SM = (args) => new AsyncFunction("args", "scope", SRC)({ space: "sandbox", ...args }, {});
const O = 250;
const at = (scene, name) => { const t = scene.tokens.find(x => x.name === name); return { x: t.x + 50, y: t.y + 50 }; };
async function tok(scene, name, x, y, more = {}) {
  const [t] = await scene.createEmbeddedDocuments("Token", [{ name, x: O + x - 50, y: O + y - 50, width: 1, height: 1, actorId: more.actorId ?? "npcA", flags: more.flags ?? {} }]);
  return t;
}

test("cast by role puts the innkeeper behind the bar and says so", async () => {
  const scene = makeScene(); world(scene);
  const r = await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", role: "innkeeper", hidden: false }] });
  assert.match(r, /Innkeeper \[.+\] behind the bar, taproom/, r);
  const p = at(scene, "Innkeeper");
  assert.ok(p.y < O + 330 && p.x > O + 150 && p.x < O + 1000, JSON.stringify(p));
  const bad = await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", at: "the cellar" }] });
  assert.match(bad, /no spot, room or way in called "the cellar".*Nothing placed/);
});

test("cast: so many yards from somebody, and a place no player's character sees is said to be one (second practice night, #203)", async () => {
  const scene = makeScene(); world(scene);
  await tok(scene, "Miri", 500, 600, { actorId: "pcA" });
  const near = await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", at: { near: "Miri", yards: 6 } }] });
  assert.match(near, /Innkeeper \[[^\]]+\] .*, [567] yards [a-z-]+ of Miri/, near);
  assert.doesNotMatch(near, /OUT OF SIGHT/);
  const store = await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", at: "store room" }] });
  assert.match(store, /OUT OF SIGHT: no clear line from any player's character there/, store);
  assert.doesNotMatch(await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", at: "out of sight" }] }), /OUT OF SIGHT/, "asked for");
});

test("cast: a vehicle fresh from its book starts whole, and so does an older sheet at 0 that play never touches; a linked one, a wreck by then, is not mended (#129's PC steps)", async () => {
  const scene = makeScene(); world(scene);
  const mended = [];
  globalThis.MalusSky = { whole: async (a) => { if (a.system.status.wounds.value > 0) return false; mended.push(a.name); a.system.status.wounds.value = a.system.status.wounds.max; return true; }, arm: async () => null };
  const sheet = { uuid: "Compendium.x.Cart", toObject: () => ({}) };
  game.packs.set("wfrp4e-core.actors", { metadata: { label: "Core" }, getIndex: async () => [{ _id: "c1", name: "Cart" }], getDocument: async () => sheet });
  game.actors.fromCompendium = () => ({ name: "Cart", type: "vehicle", flags: {}, system: { status: { wounds: { value: 0, max: 10 } } }, prototypeToken: { width: 1, name: "Cart" } });
  globalThis.Actor = { create: async (d) => {
    const a = doc({ ...d, id: "cartA", folder: { id: d.folder }, hasPlayerOwner: false,
      getTokenDocument: async () => ({ toObject: () => ({ name: "Cart", width: 1, height: 1, actorId: "cartA", flags: {} }) }) });
    game.actors.push(a); return a; } };
  try {
    const cast = () => SM({ action: "cast", place: "The Bell", who: [{ name: "Cart", at: "yard", hidden: false }] });
    const r = await cast();
    assert.match(r, /Cart \[/, r);
    const cart = game.actors.get("cartA");
    assert.equal(cart.system.status.wounds.value, 10);
    // PC run 2: a sheet cast before this fix still stores 0. Its tokens are not linked, so each has Wounds of its own
    cart.system.status.wounds.value = 0;
    await cast();
    assert.equal(cart.system.status.wounds.value, 10);
    // a linked token's harm is on the sheet itself: a wreck stays one
    cart.prototypeToken.actorLink = true;
    cart.system.status.wounds.value = 0;
    await cast();
    assert.equal(cart.system.status.wounds.value, 0);
    assert.deepEqual(mended, ["Cart", "Cart"]);
  } finally { delete globalThis.MalusSky; delete globalThis.Actor; }
});

test("cast: a coach with its team and crew (#131): dressed before its sheet is made, the team in harness before anyone gets on, a player's animal refused", async () => {
  const scene = makeScene(); world(scene);
  const calls = [];
  const kinds = { Coach: "vehicle", Coachman: "npc", "Draught Horse": "creature" };
  globalThis.MalusVehicle = { engine: { teamWords: () => [{ n: 2, name: "Draught Horse" }, { n: 1, name: "Bess" }] }, isLand: () => false, partsOf: () => [], specOf: (a) => a.type === "vehicle",
    redress: async (a) => { if (a.type === "vehicle") calls.push(["redress", a.name]); }, dress: (d) => { if (d.type === "vehicle") { d.dressed = true; d.prototypeToken = { width: 2, height: 3, name: "Coach" }; } return d; },
    team: async (sc, v, ids) => { calls.push(["team", scene.tokens.get(v).name, ids.map((i) => scene.tokens.get(i).name)]); return { line: "Coach has 2 in harness." }; } };
  globalThis.MalusAboard = { crew: async (sc, v, ids) => { calls.push(["crew", ids.map((i) => scene.tokens.get(i).name)]); return { line: "Aboard Coach: Coachman (Coachman drives)." }; } };
  game.actors.push(doc({ id: "bessA", name: "Bess", type: "creature", hasPlayerOwner: true, folder: { id: "castF" }, prototypeToken: { width: 2 } }));
  game.packs.set("wfrp4e-core.actors", { metadata: { label: "Core" }, getIndex: async () => Object.keys(kinds).map((name) => ({ _id: name, name })), getDocument: async (i) => ({ uuid: `c.${i}`, was: i }) });
  game.actors.fromCompendium = (d) => ({ name: d.was, type: kinds[d.was], flags: {}, prototypeToken: { width: 1, height: 1, name: d.was } });
  const made = [];
  globalThis.Actor = { create: async (d) => {
    made.push([d.name, !!d.dressed]);
    const a = doc({ ...d, id: `${d.name}A`, folder: { id: d.folder }, hasPlayerOwner: false,
      getTokenDocument: async () => ({ toObject: () => ({ name: d.name, width: d.prototypeToken.width, height: d.prototypeToken.height, actorId: `${d.name}A`, flags: {} }) }) });
    game.actors.push(a); return a; } };
  try {
    const cast = () => SM({ action: "cast", place: "The Bell", who: "Coach", team: "2 Draught Horse, Bess", crew: "Coachman" });
    const r = await cast();
    assert.match(r, /Coach \[.*Team: "Bess" is a player's: only its player hitches it \(Rule Zero\) Coach has 2 in harness\..*Crew: Aboard Coach: Coachman/, r);
    assert.deepEqual(made, [["Coach", true], ["Draught Horse", false], ["Coachman", false]]);
    assert.deepEqual(calls, [["team", "Coach", ["Draught Horse 1", "Draught Horse 2"]], ["crew", ["Coachman"]]]);
    await cast();
    assert.deepEqual(calls[2], ["redress", "Coach"], "an older sheet gets its dress when it is cast again");
  } finally { delete globalThis.MalusVehicle; delete globalThis.MalusAboard; delete globalThis.Actor; }
});

test("move: a vehicle's own plan is kept as it is, its team no obstacle, and one a player owns goes when an NPC drives it (#131)", async () => {
  const scene = makeScene(); world(scene);
  const cart = await tok(scene, "Cart", 500, 600, { actorId: "pcA" }), horse = await tok(scene, "Nag", 600, 600);
  walker(cart);
  let npc = false;
  globalThis.MalusVehicle = { isLand: () => true, partsOf: () => [horse.id], npcDrives: () => npc };
  stubNPC({ planMove: (t, rt) => ({ ok: true, whole: true, path: [rt.path[0], { x: rt.path[0].x + 100, y: rt.path[0].y }], yards: 2, doors: [], short: 5, as: "walk", speed: 4, notes: ["Cart has no room that way"] }) });
  try {
    const go = () => SM({ action: "move", place: "The Bell", who: "Cart", to: "yard", open: true, line: true, by: "dm" });
    assert.match(await go(), /Cart: players move their own tokens\. Not moved/);
    npc = true;
    assert.match(await go(), /^Cart walked 2 yards toward .* and stopped 5 yards short, .*: Cart has no room that way\.$/);
    assert.deepEqual(at(scene, "Cart"), { x: O + 600, y: O + 600 }, "onto its own horse's square: that goes with it");
  } finally { delete globalThis.MalusVehicle; delete globalThis.MalusNPC; }
});

test("move walks an NPC round the bar and out of the open door; a locked door stops it; a PC is never moved", async () => {
  const scene = makeScene(); world(scene);
  const npc = await tok(scene, "Barkeep", 450, 220, { flags: { world: { sceneMaker: { placed: 1 } } } });
  await tok(scene, "Miri", 500, 600, { actorId: "pcA" });
  const r = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "yard" });
  assert.match(r, /Barkeep moved [\d.]+ yards to .*yard.*through the front door/, r);
  assert.ok(npc.y + 50 > O + 900, "outside");
  const shut = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "store room" });
  assert.match(shut, /stays where it is: the store room door is locked/, shut);
  const before = { x: npc.x, y: npc.y };
  const forced = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "store room", force: true });
  assert.match(forced, /put at .*store room \(force/, forced);
  assert.notDeepEqual({ x: npc.x, y: npc.y }, before);
  const pc = await SM({ action: "move", place: "The Bell", who: "Miri", to: "yard" });
  assert.match(pc, /players move their own tokens/);
  const role = await SM({ action: "move", place: "The Bell", who: "Barkeep", role: "innkeeper", force: true });
  assert.match(role, /behind the bar/, role);
});

test("move: a flier off the ground outdoors goes straight over the walls, its doors left shut (#214)", async () => {
  const scene = makeScene(); world(scene);
  const npc = await tok(scene, "Barkeep", 450, 220, { flags: { world: { sceneMaker: { placed: 1 } } } }), asked = [], calls = [];
  npc.move = async (wps, o) => { calls.push([wps.length, o]); Object.assign(npc, { x: wps.at(-1).x, y: wps.at(-1).y }); return true; };
  globalThis.MalusSky = { over: (t, o) => { asked.push([t.name, o.fly]); return true; } };
  try {
    const r = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "store room", line: true, by: "dm", fly: true });
    assert.match(r, /^ok: Barkeep walked [\d.]+ yards to /, r);
    assert.doesNotMatch(r, /through/, "no door on its way, the locked one neither");
    assert.deepEqual(asked, [["Barkeep", true]]);
    assert.equal(calls[0][0], 1, "one straight leg");
    assert.deepEqual(calls[0][1].constrainOptions, { ignoreWalls: true, ignoreCost: true });
  } finally { delete globalThis.MalusSky; }
});

test("move: a flier that lands where it ends comes down beside its foe, not over anybody (#214)", async () => {
  const over = (a, b) => a.x < b.x + b.width * 100 && b.x < a.x + a.width * 100 && a.y < b.y + b.height * 100 && b.y < a.y + a.height * 100;
  const go = async (more) => {
    const scene = makeScene(); world(scene);
    const big = Object.assign(await tok(scene, "Griffon", 300, 500, { flags: { world: { sceneMaker: { placed: 1 } } } }), { width: 2, height: 2, elevation: 20 });
    const foe = await tok(scene, "Miri", 700, 600, { actorId: "pcA" }), horse = Object.assign(await tok(scene, "Horse", 700, 600), { width: 2, height: 2 });
    big.move = async (wps) => { Object.assign(big, { x: wps.at(-1).x, y: wps.at(-1).y }); return true; };
    globalThis.MalusSky = { over: () => true };
    try { return { r: await SM({ action: "move", place: "The Bell", who: "Griffon", to: "Miri", line: true, by: "dm", ...more }), on: [foe, horse].filter((t) => over(big, t)).map((t) => t.name) }; }
    finally { delete globalThis.MalusSky; }
  };
  const lands = await go({ lands: true }), stays = await go({});
  assert.match(lands.r, /^ok/, lands.r); assert.deepEqual(lands.on, [], lands.r);
  assert.match(stays.r, /^ok/, stays.r); assert.ok(stays.on.length, "one that stays up there may be over them");
});

test("move starts from where the token is stored, not where a covered window still draws it (#84, a walk-in still playing)", async () => {
  const scene = makeScene(); world(scene);
  const npc = await tok(scene, "Barkeep", 450, 220, { flags: { world: { sceneMaker: { placed: 1 } } } });
  await tok(scene, "Miri", 500, 600, { actorId: "pcA" });
  npc._source = { x: npc.x, y: npc.y, width: 1, height: 1 };                // behind the bar, as the world has it
  npc.x = O + 650 - 50; npc.y = O + 1000 - 50;                              // drawn outside the front door: a walk not yet played
  const r = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "yard" });
  const yards = Number(/Barkeep moved ([\d.]+) yards to .*yard.*through the front door/.exec(r)?.[1]);
  assert.ok(yards > 10, r);
});

test("move walks an NPC out of a corner between a bed and the wall; with no gap left, the answer names what blocks it (boxed in, #134)", async () => {
  const marks = CATALOGUE.maps[0].marks, solid = marks.solid;
  const play = async (bed) => {
    marks.solid = [...solid, bed, { box: [1145, 850, 90, 100, 0], name: "a chest" }];
    const scene = makeScene(); world(scene);
    const npc = await tok(scene, "Bandit", 1250, 850), before = { x: npc.x, y: npc.y };
    return { said: await SM({ action: "move", place: "The Bell", who: "Bandit", to: "yard" }), stayed: npc.x === before.x && npc.y === before.y };
  };
  try {
    const out = await play({ box: [1180, 750, 160, 100, 0], name: "a bed" });
    assert.match(out.said, /Bandit moved [\d.]+ yards to .*yard.*through the front door/, out.said);
    const shut = await play({ box: [1200, 750, 200, 100, 0], name: "a bed" });
    assert.match(shut.said, /Bandit stays where it is: the way is blocked by a (bed|chest)\./, shut.said);
    assert.ok(shut.stayed);
  } finally { marks.solid = solid; }
});

test("a mounted NPC walks as its mount, by the mount's size: no horse through a one-square door (mounts #111)", async () => {
  const scene = makeScene(); world(scene);
  game.actors.push(doc({ id: "horseA", name: "Riding Horse", type: "creature", hasPlayerOwner: false, system: {} }),
    doc({ id: "riderA", name: "Outrider", type: "npc", hasPlayerOwner: false, system: { status: { mount: { id: "horseA", mounted: true, isToken: false } } } }));
  const [horse] = await scene.createEmbeddedDocuments("Token", [{ name: "Riding Horse", x: O + 500, y: O + 500, width: 2, height: 2, actorId: "horseA", flags: {} }]);
  const rider = await tok(scene, "Outrider", 550, 550, { actorId: "riderA" });
  horse.actor = game.actors.get("horseA"); rider.actor = game.actors.get("riderA");
  const before = { rx: rider.x, ry: rider.y, hx: horse.x, hy: horse.y };
  const out = await SM({ action: "move", place: "The Bell", who: "Outrider", to: "yard" });
  assert.match(out, /Outrider stays where it is/, out);
  assert.deepEqual({ rx: rider.x, ry: rider.y, hx: horse.x, hy: horse.y }, before, "neither token moved");
  const inside = await SM({ action: "move", place: "The Bell", who: "Outrider", to: [6, 12] });
  assert.match(inside, /Outrider moved [\d.]+ yards/, inside);
  assert.notDeepEqual({ x: horse.x, y: horse.y }, { x: before.hx, y: before.hy }, "the horse walks");
  assert.deepEqual({ x: rider.x, y: rider.y }, { x: before.rx, y: before.ry }, "the rider is carried by the table's window (mount.js), not walked here");
  // on foot the same NPC goes through the door
  game.actors.get("riderA").system.status.mount.mounted = false;
  const walk = await SM({ action: "move", place: "The Bell", who: "Outrider", to: "yard" });
  assert.match(walk, /Outrider moved [\d.]+ yards to .*yard/, walk);
});

test("a horse a PC rides is never walked by the Scene Maker: the PC would go with it (Rule Zero, mounts #111)", async () => {
  const scene = makeScene(); world(scene);
  game.actors.push(doc({ id: "hackA", name: "Hack", type: "creature", hasPlayerOwner: false, system: {} }));
  const pc = game.actors.get("pcA");
  pc.system = { ...(pc.system ?? {}), status: { mount: { id: "hackA", mounted: true, isToken: false } } };
  const [hack] = await scene.createEmbeddedDocuments("Token", [{ name: "Hack", x: O + 500, y: O + 500, width: 2, height: 2, actorId: "hackA", flags: {} }]);
  const miri = await tok(scene, "Miri", 500, 500, { actorId: "pcA" });
  hack.actor = game.actors.get("hackA"); miri.actor = pc;
  const before = { x: hack.x, y: hack.y };
  const out = await SM({ action: "move", place: "The Bell", who: "Hack", to: [6, 12] });
  assert.match(out, /Hack carries Miri: .*Rule Zero.*Not moved/, out);
  assert.deepEqual({ x: hack.x, y: hack.y }, before);
  pc.system.status.mount.mounted = false;
  const free = await SM({ action: "move", place: "The Bell", who: "Hack", to: [6, 12] });
  assert.match(free, /Hack moved/, free);
});

test("check finds and fixes the Scene Maker's own, lists the rest; where says each token's place", async () => {
  const scene = makeScene(); world(scene);
  await tok(scene, "On the bar", 450, 360, { flags: { world: { sceneMaker: { placed: 1 } } } });
  await tok(scene, "Dragged", 100, 600);
  await tok(scene, "Miri", 600, 360, { actorId: "pcA" });
  const c = await SM({ action: "check", place: "The Bell" });
  assert.match(c, /3 in a wrong place/);
  assert.match(c, /On the bar: on furniture \(the bar\)/);
  assert.match(c, /Miri \(a player's token\)/);
  const f = await SM({ action: "check", place: "The Bell", fix: true });
  assert.match(f, /Moved: On the bar .* to .*taproom/, f);
  assert.match(f, /Miri .*ask the player/);
  assert.match(f, /Dragged .*name it to move it/);
  assert.deepEqual(at(scene, "Miri"), { x: O + 600, y: O + 360 });
  const g = await SM({ action: "check", place: "The Bell", fix: ["Dragged"] });
  assert.match(g, /Moved: Dragged/);
  const w = await SM({ action: "where", place: "The Bell" });
  assert.match(w, /Rooms: .*taproom/);
  assert.match(w, /behind the bar .*bar-back; 1 of 2 free/);
  assert.match(w, /Dragged: taproom/, "fixed into its own room, not out through the wall");
  assert.match(w, /Named doors: the front door \(open\), the store room door \(locked\)/);
  assert.match(w, /In a wrong place.*Miri/);
});

test("spot names a place in play; cast takes it; forget takes it back", async () => {
  const scene = makeScene(); world(scene);
  const r = await SM({ action: "spot", place: "The Bell", name: "the dark corner", at: [3, 15] });
  assert.match(r, /Spot "the dark corner" named .* 3, 15 yards/);
  const c = await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", at: "the dark corner", hidden: false }] });
  assert.match(c, /at the dark corner|the dark corner/, c);
  const p = at(scene, "Innkeeper");
  assert.ok(Math.hypot(p.x - (O + 150), p.y - (O + 750)) < 120, JSON.stringify(p));
  assert.match(await SM({ action: "spot", place: "The Bell", op: "forget", name: "the dark corner" }), /Forgot/);
});

test("point: a place in the map's own words as one point, for an area spell (#178); nothing changes", async () => {
  const scene = makeScene(); world(scene);
  const ask = async (where) => JSON.parse(await SM({ action: "point", sceneId: scene.id, at: where }));
  assert.deepEqual(await ask("west table"), { x: O + 400, y: O + 650, name: "west table" });
  assert.deepEqual(await ask("the taproom"), { x: O + 500, y: O + 600, name: "taproom" });
  assert.deepEqual(await ask("the store room door"), { x: O + 1150, y: O + 400, name: "beside the store room door" });
  assert.match((await ask("the moon")).error, /no spot, room or way in called "the moon"/);
  assert.match((await ask("hidden")).error, /no place "hidden" on this map/);
  assert.equal(scene.tokens.length, 0);
});

test("dress hangs a notice board flat on a wall, and refuses one with no wall near", async () => {
  const scene = makeScene(); world(scene);
  const r = await SM({ action: "dress", place: "The Bell", props: [{ kind: "notice-board", at: [2.6, 12] }] });
  assert.match(r, /notice-board at flat on the wall/, r);
  const t = scene.tiles.at(-1);
  assert.equal(t.rotation % 180, 90);
  assert.ok(Math.abs(Math.abs(t.x - (O + 100)) - 52) <= 1, `${t.x}`);
  const no = await SM({ action: "dress", place: "The Bell", props: [{ kind: "notice-board", at: [14, 10] }] });
  assert.match(no, /not put up: no wall within 3 yards/, no);
  const crates = await SM({ action: "dress", place: "The Bell", props: [{ kind: "crates", at: [11.5, 4] }] });
  assert.doesNotMatch(crates, /no room/, crates);
});

test("move as the NPC movement build calls it: line answers start ok, by rides on the update, way goes by a door", async () => {
  const scene = makeScene(); world(scene);
  const npc = await tok(scene, "Barkeep", 450, 220, { flags: { world: { sceneMaker: { placed: 1 } } } });
  const seen = [];
  const upd = npc.update; npc.update = async (u, o) => { seen.push(o); return upd(u, o); };
  const r = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "yard", way: "the front door", line: true, by: "dm" });
  assert.match(r, /^ok: Barkeep moved .* through the front door/, r);
  assert.equal(seen.at(-1)?.malusNpc, "dm");
  const no = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "store room", line: true, by: "dm" });
  assert.match(no, /^Barkeep stays where it is: the store room door is locked\.$/, no);
  const key = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "store room", key: true, line: true, by: "dm" });
  assert.match(key, /^ok: .*through .*the store room door/, key);
});

test("move with open opens the closed doors on the way, key a locked one, shut closes them behind", async () => {
  const scene = makeScene(); world(scene);
  await tok(scene, "Barkeep", 500, 600, { flags: { world: { sceneMaker: { placed: 1 } } } });
  const r = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "store room", key: true, shut: true, line: true, by: "dm" });
  assert.match(r, /^ok: .*through the store room door \(opened it and shut them behind\)/, r);
  assert.equal(scene.walls.get("store").ds, 0);
});

test("force and check fix put a token by move() with walls ignored (v14 cuts a plain update at a wall); a stopped move is finished by update", async () => {
  const scene = makeScene(); world(scene);
  const npc = await tok(scene, "Barkeep", 500, 600, { flags: { world: { sceneMaker: { placed: 1 } } } });
  const calls = [];
  npc.move = async (wps, o) => { calls.push(o); const w = wps.at(-1); if (o.constrainOptions?.ignoreWalls) { npc.x = w.x; npc.y = w.y; return true; } return false; };
  const r = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "store room", force: true, by: "dm" });
  assert.match(r, /put at .*force: no walking/, r);
  assert.equal(calls.at(-1)?.constrainOptions?.ignoreWalls, true);
  assert.equal(calls.at(-1)?.malusNpc, "dm");
  const p = at(scene, "Barkeep");
  assert.ok(p.y < O + 400 && p.x > O + 1000, JSON.stringify(p));
  // a move() that ignores the option and stops: the plain update finishes it
  npc.move = async () => false;
  const r2 = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "taproom", force: true });
  assert.match(r2, /put at/, r2);
  const q = at(scene, "Barkeep");
  assert.ok(q.y > O + 400, JSON.stringify(q));
});

test("cast names each token's own spot even when Foundry hands the tokens back in another order (PC step 2026-11-26)", async () => {
  const scene = makeScene(); world(scene);
  const make = scene.createEmbeddedDocuments;
  scene.createEmbeddedDocuments = async (type, list) => { const m = await make(type, list); return type === "Token" ? [...m].reverse() : m; };
  const r = await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", label: "Patron", role: "patron", count: 3, hidden: false, side: "neutral" }] });
  for (const part of r.split("\n").join(" ").matchAll(/(Patron \d) \[([^\]]+)\] ([^;(]*)/g)) {
    const t = scene.tokens.get(part[2]);
    assert.equal(t.name, part[1]);
    const words = part[3].trim(), p = { x: t.x + 50, y: t.y + 50 };
    if (/west table/.test(words)) assert.ok(Math.abs(p.x - (O + 400)) < 150, `${part[1]} said ${words} at ${JSON.stringify(p)}`);
  }
  assert.match(r, /Patron 1 \[.*Patron 2 \[.*Patron 3 \[/s, r);
});

// ---------- the NPC movement build's hands on move (#24, npc.js as MalusNPC; its rules are npc-roster.test.mjs's) ----------
function stubNPC(over = {}) {
  const calls = { plan: [], after: [], away: [] };
  globalThis.MalusNPC = {
    isGone: (t) => !!t.flags?.world?.malusState?.gone,
    planMove: (t, rt, a) => { calls.plan.push({ t: t.name, rt, a }); return { ok: true, path: rt.path, yards: rt.yards, doors: rt.doors, short: 0, as: "walk", speed: 4, notes: [] }; },
    afterMove: async (t, plan, a) => { calls.after.push({ t: t.name, plan, a }); return ""; },
    putAway: async (t, o) => { calls.away.push({ t: t.name, o }); t.hidden = true; },
    ...over,
  };
  return calls;
}
const walker = (npc) => { const seen = []; npc.move = async (wps, o) => { seen.push(o); const w = wps.at(-1); npc.x = w.x; npc.y = w.y; return true; }; return seen; };

test("move asks the NPC build first: a refusal moves nothing and says why, in the line's words", async () => {
  const scene = makeScene(); world(scene);
  const npc = await tok(scene, "Barkeep", 500, 600, { flags: { world: { sceneMaker: { placed: 1 } } } });
  stubNPC({ planMove: () => ({ ok: false, why: "it is Engaged with Miri (a melee attack this Round or last, Core p. 159)" }) });
  try {
    const before = { x: npc.x, y: npc.y };
    const r = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "yard", open: true, line: true, by: "dm" });
    assert.equal(r, "Barkeep stays where it is: it is Engaged with Miri (a melee attack this Round or last, Core p. 159).");
    assert.deepEqual({ x: npc.x, y: npc.y }, before);
  } finally { delete globalThis.MalusNPC; }
});

test("a move the NPC build cuts short walks only that far, at its pace, and the answer is not ok", async () => {
  const scene = makeScene(); world(scene);
  const npc = await tok(scene, "Barkeep", 500, 600, { flags: { world: { sceneMaker: { placed: 1 } } } });
  const seen = walker(npc);
  const calls = stubNPC({ planMove: (t, rt, a) => (calls.plan.push({ a }), { ok: true, path: [rt.path[0], { x: rt.path[0].x + 100, y: rt.path[0].y }], yards: 2, doors: [], short: 5, as: "run", speed: 8,
    notes: ["its Run is 2 yd (Core p. 165)"] }) });
  calls.plan = [];
  try {
    const r = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "yard", open: true, run: true, line: true, by: "dm" });
    assert.match(r, /^Barkeep walked 2 yards toward .*yard.* and stopped 5 yards short, .*: its Run is 2 yd \(Core p\. 165\)\.$/, r);
    assert.equal(seen.at(-1).animation.movementSpeed, 8);
    assert.equal(seen.at(-1).malusNpc, "dm");
    assert.deepEqual(at(scene, "Barkeep"), { x: O + 600, y: O + 600 });
    assert.equal(scene.walls.get("front").ds, 1);
    assert.equal(calls.after.length, 1, "the tally counts what it walked");
    assert.equal(calls.plan[0].a.run, true);
  } finally { delete globalThis.MalusNPC; }
});

test("move out walks to the nearest way in, then the token is put away; a put-away token is not moved again", async () => {
  const scene = makeScene(); world(scene);
  const npc = await tok(scene, "Barkeep", 650, 700, { flags: { world: { sceneMaker: { placed: 1 } } } });
  walker(npc);
  const calls = stubNPC({ afterMove: async () => "Charge: +1 Advantage on its attack this Turn (Core p. 165)." });
  try {
    const r = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "out", open: true, line: true, by: "dm" });
    assert.match(r, /^ok: Barkeep walked [\d.]+ yards to outside the front door, through the front door, and went out \(hidden, off the tracker\)\. Charge: \+1/, r);
    assert.deepEqual(calls.away.map((x) => x.t), ["Barkeep"]);
    assert.ok(at(scene, "Barkeep").y > O + 900, "it walked out first");
    npc.flags.world.malusState = { gone: true };
    const again = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "taproom", line: true, by: "dm" });
    assert.match(again, /^Barkeep has gone out: cast it to bring it back\. Not moved\.$/);
    const named = await SM({ action: "move", place: "The Bell", who: "Miri", to: "out", line: true });
    assert.match(named, /No token called Miri/);
  } finally { delete globalThis.MalusNPC; }
});

test("cast where a PC can see the spot walks the newcomer in from the nearest way in; appears: true puts it there", async () => {
  const scene = makeScene(); world(scene);
  scene.active = true;
  await tok(scene, "Miri", 500, 600, { actorId: "pcA" });
  const walks = [];
  const make = scene.createEmbeddedDocuments;
  scene.createEmbeddedDocuments = async (type, list) => {
    const m = await make(type, list);
    for (const t of m) t.move = async (wps, o) => { walks.push({ name: t.name, from: { x: t.x, y: t.y }, o }); const w = wps.at(-1); t.x = w.x; t.y = w.y; return true; };
    return m;
  };
  const calls = stubNPC({ freshScene: () => false, setState: async (sc, who, patch, o) => { calls.state = { who, patch, n: o.tokens.length }; return { ok: true }; } });
  try {
    const r = await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", role: "innkeeper", hidden: false, doing: "polishing a tankard" }] });
    assert.match(r, /Innkeeper \[.+\] behind the bar.*\(came in by .+ and walked to the spot\)/, r);
    assert.equal(walks.length, 1);
    assert.ok(walks[0].from.y + 50 > O + 800, `made at a way in first: ${JSON.stringify(walks[0].from)}`);
    assert.equal(walks[0].o.malusNpc, "dm");
    assert.deepEqual(calls.state, { who: "Innkeeper", patch: { doing: "polishing a tankard", next: undefined, when: undefined }, n: 1 });
    const poof = await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", as: "Daemon", at: "taproom", hidden: false, appears: true }] });
    assert.doesNotMatch(poof, /came in by/, poof);
    assert.equal(walks.length, 1);
    const fresh = stubNPC({ freshScene: () => true });
    const early = await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", as: "Pot boy", at: "taproom", hidden: false }] });
    assert.doesNotMatch(early, /came in by/, "the players' map came up under a minute ago");
    void fresh;
  } finally { delete globalThis.MalusNPC; }
});

test("cast of a name that went out brings the same token back, by the way it left", async () => {
  const scene = makeScene(); world(scene);
  scene.active = true;
  await tok(scene, "Miri", 500, 600, { actorId: "pcA" });
  const npc = await tok(scene, "Barkeep", 650, 1000, { flags: { world: { sceneMaker: { placed: 1 }, malusState: { gone: true } } } });
  npc.hidden = true;
  walker(npc);
  const back = [];
  stubNPC({ freshScene: () => false, bringBack: async (t, o) => { back.push(o); delete t.flags.world.malusState.gone; t.hidden = o.hidden; } });
  try {
    const n = scene.tokens.length;
    const r = await SM({ action: "cast", place: "The Bell", who: [{ name: "Barkeep", at: "taproom", hidden: false }] });
    assert.match(r, /Barkeep \[.+\] came back in by the way it left and walked to .*taproom.* \(the same token\)/, r);
    assert.equal(scene.tokens.length, n, "no new token");
    assert.deepEqual(back, [{ by: "dm", hidden: false }]);
    assert.ok(at(scene, "Barkeep").y < O + 900, "inside again");
  } finally { delete globalThis.MalusNPC; }
});

test("put-away tokens: a cast of two brings one back and makes one; reveal leaves it hidden; force out puts it away", async () => {
  const scene = makeScene(); world(scene);
  const npc = await tok(scene, "Barkeep", 650, 1000, { flags: { world: { sceneMaker: { placed: 1 }, malusState: { gone: true } } } });
  npc.hidden = true;
  const calls = stubNPC({ freshScene: () => false, bringBack: async (t, o) => { t.flags.world.malusState = {}; t.hidden = o.hidden; } });
  try {
    const rv = await SM({ action: "reveal", place: "The Bell", who: "Bark" });
    assert.match(rv, /No tokens matching Bark/, "the one that went out is not revealed");
    const r = await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", label: "Barkeep", count: 2, at: "taproom", hidden: true }] });
    assert.match(r, /Barkeep \[.+\] came back, at .*hidden \(the same token\)/, r);
    assert.match(r, /1× Innkeeper, hidden: Barkeep 2 \[/, r);
    const f = await SM({ action: "move", place: "The Bell", who: "Barkeep 2", to: "out", force: true, line: true, by: "dm" });
    assert.match(f, /^ok: Barkeep 2 put at outside the front door \(force: no walking\), and went out/, f);
    assert.deepEqual(calls.away.map((x) => x.t), ["Barkeep 2"]);
  } finally { delete globalThis.MalusNPC; }
});

test("a walk whose token gets there only as it plays is waited for, not finished by a jump (PC step 2026-11-26)", async () => {
  const scene = makeScene(); world(scene);
  const npc = await tok(scene, "Barkeep", 500, 600, { flags: { world: { sceneMaker: { placed: 1 } } } });
  let jumped = false;
  npc.move = async (wps, o) => {
    if (o.constrainOptions?.ignoreWalls) { jumped = true; const w = wps.at(-1); npc.x = w.x; npc.y = w.y; return true; }
    const w = wps.at(-1); setTimeout(() => { npc.x = w.x; npc.y = w.y; }, 400); return true;
  };
  stubNPC();
  try {
    const t0 = Date.now();
    const r = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "yard", open: true, line: true, by: "dm" });
    assert.match(r, /^ok: Barkeep walked [\d.]+ yards/, r);
    assert.equal(jumped, false, "no plain move after a walk that got there");
    assert.ok(Date.now() - t0 >= 350, "the answer came after the walk");
  } finally { delete globalThis.MalusNPC; }
});

// Build 2 (2026-11-27): a ready map's other floors are other pictures, so each floor carries its own marks, ways in,
// spots and shift; the floor that is the map's own picture uses the map's. A floor with none is "not marked".
test("a floor of a ready map is placed by that floor's own marks, never the ground floor's", async () => {
  const entry = CATALOGUE.maps[0], keep = { ...entry };
  Object.assign(entry, { source: { pack: "p.maps", id: "ground1" },
    floors: [{ name: "ground", source: { pack: "p.maps", id: "ground1" } },
      { name: "upper", source: { pack: "p.maps", id: "upper1" }, ways_in: [{ name: "top of the stair", at: [200, 200] }],
        marks: { rooms: [{ name: "landing", at: [300, 300] }, { name: "guest room", at: [1150, 250] }], solid: [],
          areas: [], spots: [{ name: "the guest bed", at: [1150, 250], kind: "bed" }] } },
      { name: "cellar", source: { pack: "p.maps", id: "cellar1" } }] });
  try {
    const scene = makeScene(); world(scene);
    scene.flags.world.sceneMaker.floor = "upper";
    const w = await SM({ action: "where", place: "The Bell" });
    assert.match(w, /Rooms: .*landing/, w);
    assert.doesNotMatch(w, /taproom|behind the bar/, w);
    assert.match(w, /Ways in: top of the stair/, w);
    const r = await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", role: "sleeper", hidden: false }] });
    assert.match(r, /the guest bed/, r);

    const g = makeScene(); world(g);
    g.flags.world.sceneMaker.floor = "ground";
    assert.match(await SM({ action: "where", place: "The Bell" }), /Rooms: .*taproom/);

    const c = makeScene(); world(c);
    c.flags.world.sceneMaker.floor = "cellar";
    const cw = await SM({ action: "where", place: "The Bell" });
    assert.match(cw, /This map is not marked/, cw);
    assert.doesNotMatch(cw, /taproom/, cw);
  } finally { for (const k of Object.keys(entry)) delete entry[k]; Object.assign(entry, keep); }
});

test("a night or winter picture that is another picture is placed by its own marks; one that is the same picture by the map's", async () => {
  const entry = CATALOGUE.maps[0], keep = { ...entry };
  Object.assign(entry, { source: { pack: "p.maps", id: "day1" },
    variants: { time: { night: { pack: "p.maps", id: "night1", ways_in: [{ name: "the gangplank", at: [200, 200] }],
      marks: { rooms: [{ name: "deck", at: [300, 300] }], solid: [], areas: [], spots: [] } } },
      season: { winter: { pack: "p.maps", id: "snow1" } } } });
  try {
    const n = makeScene(); world(n);
    n.flags.world.sceneMaker.source = "Compendium.p.maps.Scene.night1";
    const w = await SM({ action: "where", place: "The Bell" });
    assert.match(w, /Rooms: .*deck/, w);
    assert.doesNotMatch(w, /taproom/, w);
    assert.match(w, /Ways in: the gangplank/, w);

    const s = makeScene(); world(s);
    s.flags.world.sceneMaker.source = "Compendium.p.maps.Scene.snow1";
    assert.match(await SM({ action: "where", place: "The Bell" }), /Rooms: .*taproom/);
  } finally { for (const k of Object.keys(entry)) delete entry[k]; Object.assign(entry, keep); }
});

// ---------- square grid build (2026-11-30, spec #83, brief project-files/briefs/square-grid.md parts A to C) ----------
function squareWorld() {
  const scene = makeScene(); world(scene);
  scene.grid.type = 0;
  flagsOn(scene);
  globalThis.foundry.utils.deepClone = o => structuredClone(o);
  return scene;
}
function flagsOn(d) {
  d.setFlag = async (s, k, v) => { setPath(d.flags, `${s}.${k}`, v); return d; };
  d.unsetFlag = async (s, k) => { const ks = `${s}.${k}`.split("."); let c = d.flags; for (const x of ks.slice(0, -1)) c = c?.[x]; if (c) delete c[ks.at(-1)]; return d; };
}
const onSq = t => ((t.x % 100) + 100) % 100 === 0 && ((t.y % 100) + 100) % 100 === 0;   // a one-square token's corner on a crossing (canvas corner 0, 0)

test("squares: a dry run lists the map and how far each token would go, and changes nothing", async () => {
  const scene = squareWorld();
  await tok(scene, "Bandit", 433, 617); await tok(scene, "Pedlar", 480, 655);
  const before = scene.tokens.map(t => [t.x, t.y]);
  const r = await SM({ action: "squares", dry: true });
  assert.match(r, /dry run, nothing changed/);
  assert.match(r, /The Bell: square, 100 px a square; 2 tokens moved: .*Bandit [\d.]+ yd/, r);
  assert.equal(scene.grid.type, 0);
  assert.deepEqual(scene.tokens.map(t => [t.x, t.y]), before);
  assert.equal(scene.flags.world.squaresBefore, undefined);
});

test("squares: the run puts the map on squares (size kept) and each token on its own free square; undo puts it all back", async () => {
  const scene = squareWorld();
  scene.flags.world.sandboxStart = { tokens: [{ _id: "ghost", x: 333, y: 444, width: 1, height: 1 }] };
  await tok(scene, "Bandit", 433, 617); await tok(scene, "Pedlar", 480, 655); await tok(scene, "Guard", 905, 505);
  const before = scene.tokens.map(t => ({ id: t.id, x: t.x, y: t.y }));
  const r = await SM({ action: "squares" });
  assert.match(r, /^Squares: 1 map changed/, r);
  assert.equal(scene.grid.type, 1); assert.equal(scene.grid.size, 100); assert.equal(scene.grid.units, "yd"); assert.equal(scene.grid.distance, 2);
  for (const t of scene.tokens) assert.ok(onSq(t), `${t.name} at ${t.x},${t.y}`);
  const keys = new Set(scene.tokens.map(t => `${t.x},${t.y}`));
  assert.equal(keys.size, scene.tokens.length, "no two on one square");
  assert.deepEqual(scene.flags.world.squaresBefore.tokens, before);
  assert.equal(scene.flags.world.squaresBefore.grid.type, 0);
  assert.deepEqual([scene.flags.world.sandboxStart.tokens[0].x, scene.flags.world.sandboxStart.tokens[0].y], [300, 400], "the sandbox's kept start is on squares too");
  const again = await SM({ action: "squares" });
  assert.match(again, /already on squares: 1/, "a second run changes nothing");
  const u = await SM({ action: "squares", undo: true, scene: "The Bell" });
  assert.match(u, /The Bell: grid and 3 tokens put back/, u);
  assert.equal(scene.grid.type, 0);
  assert.deepEqual(scene.tokens.map(t => ({ id: t.id, x: t.x, y: t.y })), before);
  assert.deepEqual([scene.flags.world.sandboxStart.tokens[0].x, scene.flags.world.sandboxStart.tokens[0].y], [333, 444]);
  assert.equal(scene.flags.world.squaresBefore, undefined);
});

test("squares: a cart two squares wide and one deep is snapped by its own width and height; one token never pushes another off its square", async () => {
  const scene = squareWorld();
  const [cart] = await scene.createEmbeddedDocuments("Token", [{ name: "Cart", x: O + 433 - 100, y: O + 617 - 50, width: 2, height: 1, actorId: "npcA", flags: {} }]);
  // a horse two squares across whose own squares the villager's old box overlaps; the villager's own square does not
  const [horse] = await scene.createEmbeddedDocuments("Token", [{ name: "Horse", x: 658, y: 658, width: 2, height: 2, actorId: "npcA", flags: {} }]);
  const villager = await tok(scene, "Villager", 680, 540);
  await SM({ action: "squares" });
  assert.equal(cart.x % 100, 0); assert.equal(cart.y % 100, 0, `the cart's top at ${cart.y}`);
  assert.deepEqual([horse.x, horse.y], [700, 700], "the horse on its own squares, not pushed by where the villager stood");
  assert.deepEqual([villager.x, villager.y], [900, 700], "the villager on the square it stood mostly in");
});

test("squares: journey maps, town maps, maps in miles and the GM screen are left alone; a scene in feet is listed, not changed", async () => {
  const scene = squareWorld();
  const mk = (id, name, grid, flags = {}) => { const s = doc({ id, name, grid: { size: 100, type: 0, ...grid }, flags, dimensions: { size: 100, sceneX: 0, sceneY: 0, sceneWidth: 1000, sceneHeight: 1000 } });
    s.tokens = coll([]); s.walls = coll([]); s.tiles = coll([]); s.lights = coll([]); flagsOn(s); game.scenes.push(s); return s; };
  const j = mk("j", "Journey", { units: "mi", distance: 10 }, { world: { sceneMaker: { journey: true } } });
  const tw = mk("t", "Town", { units: "yd", distance: 2 }, { world: { sceneMaker: { town: true } } });
  const g = mk("g", "GM Screen (player side)", { units: "yd", distance: 2 }, { world: { gmScreen: true } });
  const f = mk("f", "Odd scene", { units: "ft", distance: 5 });
  const r = await SM({ action: "squares", dry: true });
  assert.match(r, /a journey map: 1 \(Journey\)/); assert.match(r, /a town map: 1 \(Town\)/); assert.match(r, /the GM screen: 1/);
  assert.match(r, /Not sure, left alone .*Odd scene \(its units are "ft"\)/, r);
  await SM({ action: "squares" });
  for (const s of [j, tw, g, f]) assert.equal(s.grid.type, 0, s.name);
  assert.equal(scene.grid.type, 1);
  await SM({ action: "squares", also: ["Odd scene"] });
  assert.equal(f.grid.type, 1); assert.equal(f.grid.units, "yd"); assert.equal(f.grid.distance, 2);
});

test("squares: binned scenes, the catalogue's region maps, a scene at another scale and a skipped name are left alone (PC step 2026-12-03)", async () => {
  const scene = squareWorld();
  const mk = (id, name, grid, flags = {}, more = {}) => { const s = doc({ id, name, grid: { size: 100, type: 0, ...grid }, flags, dimensions: { size: 100, sceneX: 0, sceneY: 0, sceneWidth: 1000, sceneHeight: 1000 }, ...more });
    s.tokens = coll([]); s.walls = coll([]); s.tiles = coll([]); s.lights = coll([]); flagsOn(s); game.scenes.push(s); return s; };
  const bin = mk("b", "(bin) Old test", { units: "yd", distance: 2 }, { world: { buildBin: { name: "Old test" } } });
  const zoo = mk("z", "First Expedition", { units: "yd", distance: 2 }, {}, { _stats: { compendiumSource: "Compendium.wfrp4e-zoo.scenes.Scene.qnl00XTHhxHMHDZS" } });
  const pic = mk("p", "Third Expdition", { units: "yd", distance: 2 }, {}, { background: { src: "modules/wfrp4e-zoo/assets/maps/expedition-3.webp" } });
  const city = mk("c", "Middenheim", { units: "yd", distance: 25, type: 1 });
  const crew = mk("w", "Expedition Crew", { units: "yd", distance: 2 });
  CATALOGUE.maps.push({ id: "zoo-1", kind: "region", source: { pack: "wfrp4e-zoo.scenes", id: "qnl00XTHhxHMHDZS" } },
    { id: "zoo-3", kind: "region", source: { img: "modules/wfrp4e-zoo/assets/maps/expedition-3.webp" } });
  try {
    const r = await SM({ action: "squares", dry: true, skip: ["Expedition Crew"] });
    assert.match(r, /binned: 1 \(\(bin\) Old test\)/, r);
    assert.match(r, /a region or town map of the catalogue: 2 \(First Expedition, Third Expdition\)/, r);
    assert.match(r, /named in skip: 1 \(Expedition Crew\)/, r);
    assert.match(r, /Not sure, left alone .*Middenheim \(25 yards a square: not rescaled\)/, r);
    await SM({ action: "squares", skip: ["Expedition Crew"] });
    for (const x of [bin, zoo, pic, crew]) assert.equal(x.grid.type, 0, x.name);
    assert.equal(city.grid.distance, 25, "nothing rescaled");
    assert.equal(scene.grid.type, 1);
  } finally { CATALOGUE.maps.splice(-2, 2); }
});

test("on a square map a cast lands on square centres, none on a wall or each other", async () => {
  const scene = squareWorld(); scene.grid.type = 1;
  const r = await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", count: 5, at: "taproom", hidden: false }] });
  const placed = scene.tokens.filter(t => t.name.startsWith("Innkeeper"));
  assert.equal(placed.length, 5, r);
  for (const t of placed) assert.ok(onSq(t), `${t.name} at ${t.x},${t.y}`);
  assert.equal(new Set(placed.map(t => `${t.x},${t.y}`)).size, 5);
});

// ---------- two tokens never share a square (token stacking, issue #106) ----------
test("unstack: an NPC on a player's square steps to the nearest free ground, the player's token stays; json gives the plan", async () => {
  const scene = makeScene(); world(scene);
  const pc = await tok(scene, "Miri", 600, 600, { actorId: "pcA" });
  const npc = await tok(scene, "Hildric", 600, 600);
  const seen = walker(npc);
  const plan = JSON.parse(await SM({ action: "unstack", place: "The Bell", arrived: [npc.id], json: true }));
  assert.equal(plan.moved.length, 1, JSON.stringify(plan));
  assert.equal(plan.moved[0].name, "Hildric");
  assert.equal(plan.moved[0].on, "Miri");
  assert.match(plan.moved[0].words, /taproom/);
  assert.deepEqual(at(scene, "Miri"), { x: O + 600, y: O + 600 });
  const p = at(scene, "Hildric");
  assert.ok(Math.abs(p.x - (O + 600)) >= 98 || Math.abs(p.y - (O + 600)) >= 98, `off the square: ${JSON.stringify(p)}`);
  assert.equal(seen.at(-1).malusStack, true, "the move is marked as the watcher's own");
  assert.match(await SM({ action: "unstack", place: "The Bell" }), /no two tokens share a square/);
  assert.equal(pc.x, O + 550);
});

test("reveal: a hidden NPC with a player's token on its square steps aside first, then shows", async () => {
  const scene = makeScene(); world(scene);
  await tok(scene, "Miri", 600, 600, { actorId: "pcA" });
  const gob = await tok(scene, "Goblin 2", 600, 600);
  gob.hidden = true;
  walker(gob);
  const quiet = JSON.parse(await SM({ action: "unstack", place: "The Bell", json: true }));
  assert.deepEqual([quiet.moved.length, quiet.hidden.length], [0, 1], "hidden: nobody moves");
  const r = await SM({ action: "reveal", place: "The Bell", who: ["Goblin 2"] });
  assert.match(r, /Revealed on "The Bell": Goblin 2 Goblin 2 was on Miri's square and stepped /, r);
  assert.equal(gob.hidden, false);
  assert.deepEqual(at(scene, "Miri"), { x: O + 600, y: O + 600 });
  assert.notDeepEqual(at(scene, "Goblin 2"), { x: O + 600, y: O + 600 });
});

test("a walk cut short never ends on a taken square: it ends at the last free point of its path, or the token stays", async () => {
  const scene = makeScene(); world(scene);
  const npc = await tok(scene, "Barkeep", 500, 500, { flags: { world: { sceneMaker: { placed: 1 } } } });
  walker(npc);
  await tok(scene, "Bystander", 800, 500);
  const cut = (px, yards) => stubNPC({ planMove: (t, rt) => ({ ok: true, path: [rt.path[0], { x: rt.path[0].x + px, y: rt.path[0].y }], yards, doors: [], short: 5, as: "run", speed: 8, notes: ["its Run is short"] }) });
  cut(300, 6);
  try {
    const r = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "yard", open: true, run: true, line: true, by: "dm" });
    assert.match(r, /^Barkeep walked 4 yards toward .* and stopped 7 yards short/, r);
    assert.deepEqual(at(scene, "Barkeep"), { x: O + 700, y: O + 500 });
  } finally { delete globalThis.MalusNPC; }
  // boxed in: the only stretch it may walk ends on someone
  npc.x = O + 650; npc.y = O + 450;
  cut(100, 2);
  try {
    const r = await SM({ action: "move", place: "The Bell", who: "Barkeep", to: "yard", open: true, run: true, line: true, by: "dm" });
    assert.match(r, /Barkeep stays where it is: no free ground on its way\./, r);
    assert.deepEqual(at(scene, "Barkeep"), { x: O + 700, y: O + 500 });
  } finally { delete globalThis.MalusNPC; }
});

// ---------- river boats (#131 Build 3) ----------
const MOD = "../../dm-kit/voice/foundry-module/malus-narrator/";
const RIVER = { maps: [{ id: "test-inn", title: "Test ford", kind: "battle", says: "a ford", ways_in: [{ name: "the road", at: [150, 550] }],
  marks: { solid: [{ poly: [[400, 0], [1100, 0], [1100, 1100], [400, 1100]], name: "the river" }, { box: [1200, 200, 80, 80, 0], name: "a rock" }], areas: [{ name: "west bank", poly: [[0, 0], [400, 0], [400, 1100], [0, 1100]] }],
    spots: [{ name: "the tiller", at: [750, 450] }] } }] };
async function boats(scene, calls) {
  const engine = await import(MOD + "vehicle-drive.js"), boatEngine = await import(MOD + "boat-engine.js");
  const fetched = globalThis.fetch;
  globalThis.fetch = async (u) => (/map-catalogue/.test(String(u)) ? { ok: true, json: async () => RIVER } : fetched(u));
  globalThis.MalusVehicle = { engine, isLand: () => false, isBoat: (t) => t.name === "Row Boat" || t.name === "Rowboat", isDriven: () => true, partsOf: () => [], specOf: (a) => engine.craftNamed(a.name), redress: async () => {},
    dress: (d) => { const z = engine.craftNamed(d.name); d.prototypeToken = { width: z.w, height: z.l, name: d.name }; return d; }, team: async (sc, v) => { calls.push(["team", scene.tokens.get(v).name]); return { line: "On the water." }; } };
  globalThis.MalusBoat = { engine: boatEngine, moor: async (sc, a, p, o) => { calls.push(["moor", a.name, p, o]); return { line: `${a.name} is moored.` }; } };
  globalThis.MalusAboard = { crew: async () => ({ line: "Crewed." }) };
  const names = ["Rowboat", "Barge"];
  game.packs.set("wfrp4e-soc.actors", { metadata: { label: "Sea of Claws" }, getIndex: async () => names.map((name) => ({ _id: name, name })), getDocument: async (i) => ({ uuid: `c.${i}`, was: i }) });
  game.actors.fromCompendium = (d) => ({ name: d.was, type: "vehicle", flags: {}, prototypeToken: { width: 1, height: 1, name: d.was } });
  globalThis.Actor = { create: async (d) => {
    const id = `${d.name}A${game.actors.filter((x) => x.name === d.name).length || ""}`, a = doc({ ...d, id, folder: { id: d.folder }, hasPlayerOwner: false,
      getTokenDocument: async () => ({ toObject: () => ({ name: d.name, width: d.prototypeToken.width, height: d.prototypeToken.height, actorId: id, flags: {} }) }) });
    game.actors.push(a); return a; } };
}
const noBoats = () => { for (const k of ["MalusSail", "MalusVehicle", "MalusBoat", "MalusAboard", "Actor"]) delete globalThis[k]; };

test("cast: a row boat is the Sea of Claws' Rowboat and goes on the water; a barge is a map of her own, and nothing is placed (#131 Build 3)", async () => {
  const scene = makeScene(); scene.walls = coll([]); world(scene);
  const calls = [];
  try {
    await boats(scene, calls);
    const r = await SM({ action: "cast", place: "The Bell", who: [{ name: "Row Boat", at: "the river" }, { name: "Typical Barge", at: "the river" }] });
    assert.equal(scene.tokens.length, 1, r);
    const t = scene.tokens[0];
    assert.equal(t.name, "Rowboat", r);
    assert.ok(t.x >= O + 400 && t.x + t.width * 100 <= O + 1100, `on the river: ${t.x - O}, ${t.y - O}`);
    assert.match(r, /Typical Barge is a map of her own|open \{/, r);
    const f = scene.flags.world.sceneMaker;
    assert.equal(f.water.length, 1, "the ready map's water is kept for the boats, the rock is not");
    assert.deepEqual(calls, [["team", "Rowboat"]]);
    assert.match(await SM({ action: "cast", place: "The Bell", who: [{ name: "Innkeeper", at: "the river" }] }), /no spot, room or way in called "the river"/, "nobody else is put on the water");
    assert.equal(scene.tokens.length, 1);
  } finally { noBoats(); }
});

test("cast: a boat on a voyage is put on the map as herself, by her own sheet; any other of her kind gets a sheet of its own (#132 Build 3)", async () => {
  const scene = makeScene(); scene.walls = coll([]); world(scene);
  try {
    await boats(scene, []);
    const cast = async (who) => { for (const t of scene.tokens) t.x = -9000; return SM({ action: "cast", place: "The Bell", who: [{ at: "the river", hidden: false, ...who }] }); }, last = () => scene.tokens.at(-1);
    await cast({ name: "Row Boat" });
    assert.equal(!!last().actorLink, false, "on a river a cast boat is a copy of its sheet");
    const hers = game.actors.get("RowboatA");
    hers.flags = { world: { sandbox: true, malusVoyage: { to: "Far Haven" } } };   // the DM puts that sheet to sea
    await cast({ name: "Row Boat", as: "Smuggler's boat" });
    assert.deepEqual([last().actorId, !!last().actorLink], ["RowboatA1", false], "her sheet is hers alone from then on");
    await cast({ name: "Row Boat" });
    assert.deepEqual([last().actorId, last().actorLink], ["RowboatA", true], "by her plain name she is herself, whatever stood here before");
    await cast({ name: "Row Boat" });
    assert.deepEqual([last().actorId, !!last().actorLink], ["RowboatA1", false], "and she is here once");
  } finally { noBoats(); }
});

test("cast: a ship of the sea lies about her place at her true length, bow the way she is told; too long for the map, nothing is placed", async () => {
  const scene = makeScene(); scene.walls = coll([]); world(scene);
  const calls = [];
  try {
    await boats(scene, calls);
    const Ship = await import(MOD + "ship-token.js"), laid = [];
    globalThis.MalusVehicle.dress = (d) => Ship.dress(d);
    globalThis.MalusShips = { shipOf: Ship.shipOf, hullFor: Ship.hullFor, specOf: Ship.specOf, berth: Ship.berth, lay: async (t, b, S) => { laid.push([t.name, b.face, b.x, b.y, b.w, b.h, S]); } };
    const names = ["Knarr", "Greatship", "Wargalley"];
    game.packs.set("wfrp4e-soc.actors", { metadata: { label: "Sea of Claws" }, getIndex: async () => names.map((name) => ({ _id: name, name })), getDocument: async (i) => ({ uuid: `c.${i}`, was: i }) });
    const w = Ship.shipOf("Knarr").w * 100;
    const r = await SM({ action: "cast", place: "The Bell", who: [{ name: "Knarr", at: "the river", facing: "east", hidden: false }, { name: "Greatship", at: "the river" }] });
    assert.match(r, /1× Knarr: Knarr \[\w+\] the river, bow to the east, 15 yards long/, r);
    assert.match(r, /Greatship is 60 yards long, 30 squares, and this map is 14 by 11: she does not fit\. Nothing placed\./);
    assert.deepEqual([scene.tokens.length, laid.length, laid[0].slice(0, 2), laid[0].slice(4)], [1, 1, ["Knarr", "e"], [800, w, 100]]);
    // no book has her sheet: the nearest hull's, under her own name and in her own picture, and the DM is told
    Ship.SHIPS.find((s) => s.sheet === "Drillakilla").l = 9;   // as if the map were long enough for her
    const o = await SM({ action: "cast", place: "The Bell", who: [{ name: "Orc Drillakilla", at: "the river", facing: "east", hidden: false }] });
    assert.match(o, /1× Orc Drillakilla: Orc Drillakilla \[\w+\] the river, bow to the east, 35 yards long \(no book of yours has a sheet for her: she has the Wargalley's\)/, o);
    const orc = game.actors.find((a) => a.name === "Orc Drillakilla");
    assert.match(orc.prototypeToken.texture.src, /orc-drillakilla\.webp$/);
    assert.equal(orc.flags.world.sceneMaker.source, "c.Wargalley");
  } finally { noBoats(); delete globalThis.MalusShips; }
});

test("open: a map that is a picture alone becomes a scene of its size and squares, walls and doors from its marks; no picture, no scene", async () => {
  const old = makeScene(); world(old);
  const DECK = { id: "test-deck", title: "Test deck", kind: "battle", indoor: false, says: "a test deck", source: { img: "assets/ship-maps/deck.jpg", width: 1400, height: 700, grid: 70 },
    ways_in: [{ name: "over the rail", at: [385, 385] }],
    marks: { rooms: [{ name: "the cabin", at: [1085, 385] }], areas: [], solid: [], spots: [],
      walls: [{ line: [[700, 70], [700, 210], [1260, 210]] }, { line: [[700, 300], [700, 370]], door: true, name: "the cabin door" }, { line: [[700, 370], [700, 440]], door: true, open: true, name: "the arch" },
        { line: [[70, 500], [630, 500]], low: true, name: "the rail" }, { line: [[70, 600], [630, 600]], curtain: true }] } };
  const files = globalThis.fetch, made = [], asked = [];
  let there = false;
  globalThis.fetch = async (url, o) => (o?.method === "HEAD" ? (asked.push(url), { ok: there }) : files(url, o));
  foundry.utils.getRoute = (p) => `/${p}`;
  const deep = (a, b) => { const o = { ...(a ?? {}) }; for (const [k, v] of Object.entries(b ?? {})) o[k] = v && typeof v === "object" && !Array.isArray(v) ? deep(o[k], v) : v; return o; };
  foundry.utils.mergeObject = deep;
  globalThis.Folder = { create: async (d) => { const f = doc(d); game.folders.push(f); return f; } };
  globalThis.Scene = { create: async (d) => {
    const s = doc({ ...structuredClone(d), id: "deck1" });
    s.dimensions = { size: d.grid.size, sceneX: 0, sceneY: 0, sceneWidth: d.width, sceneHeight: d.height };
    s.walls = coll(d.walls.map(w => doc(w, s))); s.tiles = coll([]); s.tokens = coll([]); s.lights = coll([]); s.environment ??= {};
    s.createEmbeddedDocuments = async () => []; s.updateEmbeddedDocuments = async () => {}; s.activate = async () => {}; s.view = async () => {};
    made.push(s); game.scenes.push(s);
    return s;
  } };
  CATALOGUE.maps.push(DECK);
  try {
    const open = () => SM({ action: "open", place: "Her deck", map: "test-deck", party: [], go: false, card: false, mood: false });
    assert.match(await open(), /The map test-deck could not be loaded \(its picture assets\/ship-maps\/deck\.jpg missing\?\)/);
    assert.deepEqual([made.length, asked], [0, ["/assets/ship-maps/deck.jpg"]]);
    there = true;
    const said = await open(), s = made[0];
    assert.equal(made.length, 1, said);
    assert.deepEqual([s.width, s.height, s.padding, s.grid.size, s.grid.distance, s.grid.units, s.grid.type, s.grid.alpha], [1400, 700, 0, 70, 2, "yd", 1, 0], "its squares are drawn on it already");
    assert.equal(getPath(s, "background.src") ?? s["background.src"], "assets/ship-maps/deck.jpg");
    assert.deepEqual([s.flags.world.sceneMaker.map, s.flags.world.sceneMaker.source], ["test-deck", "assets/ship-maps/deck.jpg"]);
    assert.deepEqual(s.walls.map(w => [w.c.join(), w.move, w.sight, w.light, w.sound, w.door ?? 0, w.ds ?? 0, w.flags?.world?.dmHelperName ?? null]), [
      ["700,70,700,210", 20, 20, 20, 20, 0, 0, null], ["700,210,1260,210", 20, 20, 20, 20, 0, 0, null], ["700,300,700,370", 20, 20, 20, 20, 1, 0, "the cabin door"],
      ["700,370,700,440", 20, 20, 20, 20, 1, 1, "the arch"], ["70,500,630,500", 20, 0, 0, 0, 0, 0, "the rail"], ["70,600,630,600", 0, 20, 20, 20, 0, 0, null]]);
  } finally { CATALOGUE.maps.pop(); delete globalThis.Scene; delete globalThis.Folder; }
});

test("open: boat makes the map her deck with her marker at the tiller, and current is the way the river runs (#131 Build 3)", async () => {
  const scene = makeScene(); scene.walls = coll([]); world(scene);
  const calls = [];
  try {
    await boats(scene, calls);
    scene.activate = async () => {}; scene.view = async () => {};
    const open = (more) => SM({ action: "open", place: "The Bell", map: "test-inn", party: [], go: false, ...more });
    const r = await open({ boat: "Typical Barge", current: "south" });
    assert.match(r, /Barge is moored/, r);
    assert.deepEqual(calls, [["moor", "Barge", { x: 900, y: 600 }, { tiller: true }]].map((c) => [c[0], c[1], calls[0][2], c[3]]));
    assert.equal(scene.flags.world.sceneMaker.current, "s");
    assert.match(await open({ boat: "Row Boat" }), /Row Boat is not a boat with a map of her own/);
    assert.match(await open({ current: "sideways" }), /current: "sideways" is no way the river runs/);
    await open({ current: "none" });
    assert.equal(scene.flags.world.sceneMaker.current, null);
    // a barge that is at sea is moored by the sheet that is at sea, not by a new one (sailing #132 Build 3)
    const hers = game.actors.get("BargeA");
    hers.flags = { world: { sandbox: true, malusVoyage: { to: "Far Haven" } } };
    globalThis.MalusSail = { boat: (name) => (name.toLowerCase() === hers.name.toLowerCase() ? hers : null), alongside: () => null };
    calls.length = 0;
    globalThis.MalusBoat.moor = async (sc, a) => { calls.push(a.id); return { line: "moored" }; };
    await open({ boat: "Typical Barge" });
    assert.deepEqual([calls, game.actors.filter((x) => x.name === "Barge").length], [["BargeA"], 1]);
  } finally { noBoats(); }
});

test("door-sounds (#174): every door with no sound gets one of Foundry's own by the place's kind; nothing else changes", async () => {
  const scene = makeScene();
  world(scene);
  globalThis.CONFIG = { Wall: { doorSounds: { woodBasic: {}, woodHeavy: {}, stoneBasic: {} } } };
  try {
    scene.walls.get("store").doorSound = "woodHeavy";                  // a door that has one keeps it
    const before = scene.walls.map(w => JSON.stringify({ c: w.c, door: w.door, ds: w.ds }));
    assert.match(await SM({ action: "door-sounds", dry: true }), /^door-sounds: 1 door would get a sound on 1 scene: The Bell: 1 \(woodBasic\)\.$/);
    assert.equal(scene.walls.get("front").doorSound, undefined);
    assert.match(await SM({ action: "door-sounds" }), /^door-sounds: 1 door got a sound/);
    assert.equal(scene.walls.get("front").doorSound, "woodBasic");
    assert.equal(scene.walls.get("store").doorSound, "woodHeavy");
    assert.deepEqual(scene.walls.map(w => JSON.stringify({ c: w.c, door: w.door, ds: w.ds })), before);
    assert.equal(scene.walls.filter(w => !w.door && w.doorSound).length, 0);
    assert.match(await SM({ action: "door-sounds", all: true }), /^door-sounds: 0 doors got a sound on 0 scenes\.$/);
    // a crypt the Scene Maker made: stone
    scene.flags.world.sceneMaker.map = "made:crypt";
    delete scene.walls.get("front").doorSound;
    await SM({ action: "door-sounds" });
    assert.equal(scene.walls.get("front").doorSound, "stoneBasic");
    // a Foundry that has no such sound: nothing is set
    delete scene.walls.get("front").doorSound;
    globalThis.CONFIG = { Wall: { doorSounds: {} } };
    assert.match(await SM({ action: "door-sounds" }), /lists no door sounds/);
    assert.equal(scene.walls.get("front").doorSound, undefined);
  } finally { delete globalThis.CONFIG; }
});

// ---------- a spell's creatures and a caster's sheet (summoning #176) ----------
const deep = (a, b) => { const o = { ...(a ?? {}) }; for (const [k, v] of Object.entries(b ?? {})) o[k] = v && typeof v === "object" && !Array.isArray(v) && o[k] && typeof o[k] === "object" ? deep(o[k], v) : v; return o; };
async function summoning(run) {
  const { casterLore } = await import("../../dm-kit/voice/foundry-module/malus-narrator/summon-engine.js");
  const scene = makeScene(); world(scene);
  foundry.utils = { mergeObject: deep, setProperty: setPath };
  globalThis.MalusSummon = { engine: { casterLore } };
  const T = (name, value = "") => ({ _id: `t${name}`, type: "trait", name, system: { specification: { value }, disabled: false } });
  const S = (name, lore, cn, ritual = false) => ({ _id: `s${name}`, type: "spell", name, system: { lore: { value: [lore] }, ritual: { value: ritual }, cn: { value: cn }, memorized: { value: false } } });
  const C = (n, chars) => ({ _id: `c${n}`, type: "career", name: ["Hexer", "Witch", "Wyrd", "Warlock"][n - 1], system: { careergroup: { value: "Witch" }, level: { value: n }, current: { value: false }, complete: { value: false },
    talents: ["Arcane Magic (Witchcraft)", "Petty Magic"], skills: ["Channelling", "Cool"], characteristics: chars } });
  const pack = (collection, documentName, docs) => Object.assign({ collection, documentName, metadata: { label: collection, packageName: collection.split(".")[0] },
    getIndex: async () => docs, getDocument: async id => { const d = docs.find(x => x._id === id); return { ...d, uuid: `Compendium.${collection}.${id}`, toObject: () => structuredClone(d) }; } });
  const sheets = [["Skeleton", []], ["Human", [T("Prejudice", "choose one")]], ["Giant Rat", [T("Size", "Small"), T("Skittish")]], ["Lesser Horror", []], ["Sleepy Rat", [{ ...T("Swarm"), system: { specification: { value: "" }, disabled: true } }, T("Fear", "1")]]]
    .map(([name, items]) => ({ _id: `a${name}`, name, type: "creature", items, system: { characteristics: { int: { value: 30 }, wp: { value: 30 } } }, prototypeToken: { width: 1, name } }));
  const packs = [pack("wfrp4e-core.actors", "Actor", sheets),
    pack("wfrp4e-core.items", "Item", [T("Swarm"), T("Spellcaster", "Various"), T("Fear"), T("Size", "Average"), { ...T("Suffuse with Aqshy"), type: "talent" }, S("Raise Dead", "necromancy", 8), S("Reanimate", "necromancy", 6), S("A Long Rite", "necromancy", 20, true), S("Bolt", "", 4), S("Manifest Lesser Daemon", "daemonology", 7), C(1, { int: true, wp: true }), C(2, { int: true, wp: true })])];
  game.packs = Object.assign(new Map(packs.map(p => [p.collection, p])), { [Symbol.iterator]: () => packs[Symbol.iterator]() });
  game.wfrp4e = { config: { magicLores: { necromancy: "Necromancy", daemonology: "Daemonology" }, magicWind: { necromancy: "Dhar" } } };
  game.actors.fromCompendium = d => d.toObject();
  let n = 0;
  globalThis.Actor = { create: async (d) => {
    const a = doc({ ...structuredClone(d), id: `made${++n}`, uuid: `Actor.made${n}`, folder: { id: d.folder }, hasPlayerOwner: false });
    a.toObject = () => { const { id, uuid, parent, getFlag, update, toObject, getTokenDocument, createEmbeddedDocuments, folder, hasPlayerOwner, ...rest } = a; return structuredClone(rest); };
    a.getTokenDocument = async () => ({ toObject: () => ({ name: a.prototypeToken.name, width: a.prototypeToken.width ?? 1, height: 1, actorId: a.id, actorLink: false, flags: {}, delta: {} }) });
    a.createEmbeddedDocuments = async (_t, list) => { a.items.push(...list); // the system's own: a career on a creature is taken in
      for (const c of list) for (const k of Object.keys(c.system.characteristics)) a.system.characteristics[k].advances = 5 * c.system.level.value; return list; };
    game.actors.push(a); return a; } };
  try { await run(scene, { actor: name => game.actors.find(x => x.name === name) }); } finally { delete globalThis.Actor; delete globalThis.MalusSummon; }
}
const summon = async (more) => JSON.parse(await SM({ action: "summon", sceneId: "sc1", ...more }));

test("summon: nine Skeletons on the nearest free squares, unlinked, numbered, seen, on their caster's side and lent to their player; what fits nowhere is said (#176)", () => summoning(async scene => {
  game.users = coll([{ id: "u1" }]);
  const r = await summon({ creature: "Skeleton", n: 9, at: { x: O + 750, y: O + 500 }, side: 1, lend: ["u1", "gone"], flags: { "malus-narrator": { summon: { id: "r1" } } } });
  assert.equal(r.error, undefined);
  assert.equal(r.tokens.length, 9);
  assert.equal(r.short, 0);
  const t = scene.tokens.get(r.tokens[0].id);
  assert.equal(t.name, "Skeleton 1");
  assert.deepEqual([t.hidden, t.actorLink, t.disposition], [false, false, 1]);
  assert.deepEqual(t.delta.ownership, { default: 0, u1: 3 });
  assert.equal(t.flags["malus-narrator"].summon.id, "r1");
  assert.ok(t.flags.world.sceneMaker.placed);
  assert.equal(new Set(scene.tokens.map(x => `${x.x},${x.y}`)).size, 9, "each on a square of its own");
  for (const x of r.tokens) assert.ok(Math.hypot(x.x - O - 750, x.y - O - 500) <= 300, "near where they were called");
  // more of them later carry on the count
  const more = await summon({ creature: "Skeleton", n: 1, at: { x: O + 750, y: O + 500 }, side: 1 });
  assert.equal(more.tokens[0].name, "Skeleton 10");
}));

test("summon: a body stands up where it lay, by its own name, its own token no hindrance; a sheet nobody owns is said (#176)", () => summoning(async scene => {
  const body = await tok(scene, "Innkeeper", 500, 600);
  const r = await summon({ creature: "Skeleton", points: [{ x: O + 500, y: O + 600, name: "Innkeeper, risen", key: body.id, exact: true }], ignore: [body.id], side: -1 });
  assert.equal(r.tokens[0].name, "Innkeeper, risen");
  assert.equal(r.tokens[0].key, body.id);
  assert.deepEqual([r.tokens[0].x, r.tokens[0].y], [O + 500, O + 600]);
  assert.deepEqual(scene.tokens.at(-1).delta, {}, "nobody's: no ownership of its own");
  const none = await summon({ creature: "Wyrm of Nowhere", n: 1, at: { x: O + 500, y: O + 600 } });
  assert.match(none.error, /"Wyrm of Nowhere" has no owned sheet/);
  assert.deepEqual(await summon({ op: "owned", names: ["Lesser Horror", "Blue Horror", "skeleton"] }), { names: ["Lesser Horror", "Skeleton"] });
}));

test("summon: two bodies on one square rise on two; a creature lent to a player is moved by no hand but theirs (#176)", () => summoning(async scene => {
  const r = await summon({ creature: "Skeleton", points: ["a", "b"].map(key => ({ x: O + 500, y: O + 600, key, exact: true })), side: 1, lend: ["p1"], flags: { "malus-narrator": { summon: { id: "r1", lent: true } } } });
  assert.equal(new Set(r.tokens.map(t => `${t.x},${t.y}`)).size, 2);
  for (const by of [undefined, "dm"]) assert.match(await SM({ action: "move", place: scene.id, who: r.tokens[0].name, to: { near: r.tokens[1].id }, by }), /only that player moves it\. Not moved/);
}));

test("summon: the free squares alone, for some that come along to a new map; nothing is placed (#176)", () => summoning(async scene => {
  await tok(scene, "Innkeeper", 500, 600);
  const n = scene.tokens.length, r = await summon({ op: "spots", at: { x: O + 500, y: O + 600 }, n: 3 });
  assert.equal(r.points.length, 3);
  assert.equal(new Set(r.points.map(p => `${p.x},${p.y}`)).size, 3);
  assert.ok(r.points.every(p => !(p.x === O + 500 && p.y === O + 600)), "not where somebody stands");
  assert.equal(scene.tokens.length, n);
}));

test("summon: a sheet as the spell changes it is made once, the owned one stays as it is (#176)", () => summoning(async (scene, w) => {
  const sheet = { name: "Giant Rat Swarm", traits: [["Swarm", ""], ["Size", "Little"]], lacks: ["Skittish"], dark: [["Fear", "1"]] };
  const r = await summon({ creature: "Giant Rat", sheet, n: 1, at: { x: O + 750, y: O + 500 } });
  assert.equal(r.tokens[0].name, "Giant Rat Swarm");
  const made = w.actor("Giant Rat Swarm"), traits = Object.fromEntries(made.items.map(i => [i.name, i]));
  assert.deepEqual(Object.keys(traits).sort(), ["Fear", "Size", "Swarm"]);
  assert.equal(traits.Size.system.specification.value, "Little");
  assert.equal(traits.Fear.system.disabled, true, "waits for the dark");
  assert.equal(traits.Fear.system.specification.value, 1);
  assert.ok(!traits.Swarm.system.disabled);
  assert.equal(w.actor("Giant Rat").items.length, 2);
  await summon({ creature: "Giant Rat", sheet, n: 1, at: { x: O + 750, y: O + 500 } });
  assert.equal(game.actors.filter(x => x.name === "Giant Rat Swarm").length, 1);
  // a ritual's: suffused with its maker's Wind, and another sheet for another Wind
  const small = { name: "Small One", traits: [["Size", "Small"]], talents: ["Suffuse with Aqshy"] };
  await summon({ creature: "Giant Rat", sheet: small, n: 1, at: { x: O + 750, y: O + 500 } });
  assert.deepEqual(w.actor("Small One").items.filter(i => i.type === "talent").map(i => i.name), ["Suffuse with Aqshy"]);
  const other = await summon({ creature: "Giant Rat", sheet: { ...small, talents: ["Suffuse with Ulgu"] }, n: 1, at: { x: O + 750, y: O + 500 } });
  assert.deepEqual(other.missing, ["Suffuse with Ulgu"]);
  assert.equal(game.actors.filter(x => x.name === "Small One").length, 2);
}));

test("summon: a trait the owned sheet has switched off is on for the spell, on a sheet an older build made too; they come with all their Wounds (#176)", () => summoning(async (scene, w) => {
  const sheet = { name: "Sleepy Rat Swarm", traits: [["Swarm", ""]], lacks: [], dark: [["Fear", "1"]] }, at = { x: O + 750, y: O + 500 };
  await summon({ creature: "Sleepy Rat", sheet, n: 1, at });
  const made = w.actor("Sleepy Rat Swarm"), trait = (n) => made.items.find(i => i.name === n);
  assert.equal(trait("Swarm").system.disabled, false);
  assert.ok(!trait("Fear").system.disabled, "one it has by day too stays on");
  assert.equal(w.actor("Sleepy Rat").items[0].system.disabled, true, "the owned one stays as it is");
  trait("Swarm").system.disabled = true;                                   // as the first build left it
  made.updateEmbeddedDocuments = async (_t, ups) => { for (const u of ups) made.items.find(i => i._id === u._id).system.disabled = u["system.disabled"]; };
  const put = scene.createEmbeddedDocuments, hurt = { system: { status: { wounds: { value: 5, max: 25 } } }, update: async d => { hurt.system.status.wounds.value = d["system.status.wounds.value"]; } };
  scene.createEmbeddedDocuments = async (...a) => { const l = await put(...a); for (const t of l) t.actor = hurt; return l; };
  const r = await summon({ creature: "Sleepy Rat", sheet, n: 1, at });
  assert.equal(r.error, undefined);
  assert.equal(trait("Swarm").system.disabled, false, "put right when it is used again");
  assert.equal(hurt.system.status.wounds.value, 25);
}));

test("cast: a Necromancer nobody has a sheet for is made on demand, once, with that Lore's spells and what it can reach (#176)", () => summoning(async (scene, w) => {
  const r = await SM({ action: "cast", place: "The Bell", who: [{ name: "Necromancer", as: "The Pale Clerk", at: "yard", hidden: false }] });
  assert.match(r, /Necromancer \[sheet made\]: Core's Human, Spellcaster \(Necromancy\)/);
  assert.match(r, /Raise Dead.*Reanimate|Reanimate.*Raise Dead/);
  assert.doesNotMatch(r, /Long Rite|Manifest/);
  assert.match(r, /CN 3 at most.*channels first for Raise Dead \(CN 8\), Reanimate \(CN 6\)/);
  assert.match(r, /career: 1 to 4/);
  assert.ok(scene.tokens.find(t => t.name === "The Pale Clerk"));
  const n = w.actor("Necromancer");
  assert.ok(n.items.filter(i => i.type === "spell").every(i => i.system.memorized.value));
  assert.equal(n.items.find(i => i.name === "Spellcaster").system.specification.value, "Necromancy");
  assert.equal(w.actor("Human").items.length, 1, "Core's Human is not touched");
  assert.doesNotMatch(await SM({ action: "cast", place: "The Bell", who: [{ name: "Necromancer", at: "yard", hidden: false }] }), /sheet made/);
  assert.equal(game.actors.filter(x => x.name === "Necromancer").length, 1);
}));

test("cast: a career gives that caster its skills, Arcane spells come by name, and one that is not owned is said (#176)", () => summoning(async (scene, w) => {
  const r = await SM({ action: "cast", place: "The Bell", who: [{ name: "Necromancer", career: 2, spells: ["Bolt", "Dread Nothing"], at: "yard", hidden: false }] });
  assert.match(r, /Hexer, Witch \(the Witch career/);
  assert.match(r, /Arcane: Bolt/);
  assert.match(r, /no owned spell "Dread Nothing"/);
  const n = w.actor("Necromancer (career 2, Bolt, Dread Nothing)"), career = n.items.find(i => i.name === "Hexer");
  assert.deepEqual(career.system.talents, ["Arcane Magic (Necromancy)", "Petty Magic"]);
  assert.deepEqual(career.system.skills, ["Channelling (Dhar)", "Cool"]);
  assert.equal(n.system.characteristics.wp.advances, 10);
  assert.equal(n.items.find(i => i.name === "Bolt").system.lore.value, "necromancy");
  assert.ok(scene.tokens.find(t => t.name === "Necromancer"));
  assert.match(await SM({ action: "cast", place: "The Bell", who: [{ name: "Spellcaster (Moonbeams)", at: "yard" }] }), /no Lore "moonbeams"/i);
}));
