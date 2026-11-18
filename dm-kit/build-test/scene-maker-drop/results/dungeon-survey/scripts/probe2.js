// Probe 2: time 300 walls and 60 tiles made with createEmbeddedDocuments in one scene, and put a polygon Drawing
// with a texture fill under a token to see whether players see it. Everything is named "(SM test)".
const sleep = ms => new Promise(r => setTimeout(r, ms));
const T = {}; let tp = performance.now();
const lap = k => { const n = performance.now(); T[k] = Math.round(n - tp); tp = n; };
const FA = "assets/fa-free/!Core_Settlements/";
const pieces = ["Decor/Storage/Boxes_and_Crates/Crates/Crate_Wood_Ashen_A_1x1.webp", "Decor/Storage/Barrels/Barrel_Lid_Wood_Ashen_A1_1x1.webp",
  "Decor/Storage/Sacks/Sack_Black_A1_1x1.webp", "Structures/Rubble/Rubble_Pieces/Brick/Rubble_Brick_Stone_Earthy_A1_1x1.webp",
  "Structures/Rubble/Rubble_Pieces/Brick/Rubble_Brick_Stone_Earthy_A10_1x1.webp", "Lightsources/Candles/Arranged_Candles/Candles_Red_Arranged_A1_1x1.webp"];
const actor = game.actors.find(a => a.name === "Probe torchbearer (SM test)" && a.getFlag("world", "smProbe"));
const scene = await Scene.create({
  name: "Probe bulk (SM test)", width: 4000, height: 3000, padding: 0, backgroundColor: "#3a332b",
  navigation: false, active: false, tokenVision: true, fog: { exploration: false },
  grid: { type: CONST.GRID_TYPES.GRIDLESS, size: 100, distance: 2, units: "yd" },
  environment: { darknessLevel: 0, globalLight: { enabled: true } }, ownership: { default: 2 }, flags: { world: { smProbe: true } }
});
lap("scene_create_ms");
// let the Claude client draw it, so the timings include the canvas making the placeables
await scene.view(); for (let i = 0; i < 40 && !(canvas.ready && canvas.scene?.id === scene.id); i++) await sleep(250);
tp = performance.now();
const level = scene.initialLevel?.id ?? scene.levels.contents[0]?.id;
// 300 walls: a maze-like field of short segments on the right two thirds of the map
const walls = [];
for (let k = 0; k < 300; k++) {
  const col = k % 20, row = Math.floor(k / 20), x = 1700 + col * 110, y = 250 + row * 170;
  walls.push(k % 2 ? { c: [x, y, x + 90, y + 40] } : { c: [x, y, x + 20, y + 120] });
}
let t = performance.now();
await scene.createEmbeddedDocuments("Wall", walls.map(w => ({ ...w, flags: { world: { smProbe: true } } })));
T.walls300_create_ms = Math.round(performance.now() - t);
for (let i = 0; i < 80 && canvas.walls.placeables.length < 300; i++) await sleep(25);
T.walls300_until_drawn_ms = Math.round(performance.now() - t);
// 60 tiles (v14: tile x/y is the centre)
const tiles = [];
for (let k = 0; k < 60; k++) {
  const col = k % 10, row = Math.floor(k / 10);
  tiles.push({ texture: { src: FA + pieces[k % pieces.length] }, width: 100, height: 100, x: 250 + col * 130, y: 250 + row * 130,
    rotation: (k * 37) % 360, flags: { world: { smProbe: true } } });
}
t = performance.now();
await scene.createEmbeddedDocuments("Tile", tiles);
T.tiles60_create_ms = Math.round(performance.now() - t);
for (let i = 0; i < 200 && (canvas.tiles.placeables.length < 60 || canvas.tiles.placeables.some(p => !p.mesh?.texture?.valid)); i++) await sleep(25);
T.tiles60_until_textured_ms = Math.round(performance.now() - t);
// textured polygon drawing with a token on top
const cx = 900, cy = 2200, pts = [];
for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r = 380 * (1 + 0.18 * Math.sin(3 * a + 1) + 0.1 * Math.sin(7 * a)); pts.push(Math.round(r * Math.cos(a) + 450), Math.round(r * Math.sin(a) + 450)); }
t = performance.now();
const [dr] = await scene.createEmbeddedDocuments("Drawing", [{
  x: cx - 450, y: cy - 450, shape: { type: "p", width: 900, height: 900, points: pts },
  fillType: CONST.DRAWING_FILL_TYPES.PATTERN, fillColor: "#ffffff", fillAlpha: 1,
  texture: FA + "Textures/Stone_Floors/Cobblestone_A_01.jpg", strokeWidth: 6, strokeColor: "#1b1610", strokeAlpha: 1,
  author: game.user.id, flags: { world: { smProbe: true } } }]);
T.drawing_create_ms = Math.round(performance.now() - t);
const [tok] = await scene.createEmbeddedDocuments("Token", [{ name: "Probe torchbearer (SM test)", actorId: actor?.id, actorLink: false,
  x: cx - 50, y: cy - 50, width: 1, height: 1, level, texture: { src: "icons/svg/mystery-man.svg" }, sight: { enabled: true, range: 0 },
  flags: { world: { smProbe: true } } }]);
await sleep(800);
const dp = canvas.drawings.get(dr.id), tp2 = canvas.tokens.get(tok.id);
return { sceneId: scene.id, T, walls: scene.walls.size, tiles: scene.tiles.size, drawings: scene.drawings.size, drawingId: dr.id, tokenId: tok.id,
  drawingFillType: dr.fillType, drawingTexture: dr.texture, drawingLevels: [...(dr.levels ?? [])],
  drawingSort: { elevation: dp?.document?.elevation, sort: dp?.document?.sort, zIndex: dp?.shape?.zIndex ?? dp?.zIndex, sortLayer: dp?.shape?.sortLayer },
  tokenSort: { elevation: tp2?.document?.elevation, sortLayer: tp2?.mesh?.sortLayer, zIndex: tp2?.mesh?.zIndex } };
