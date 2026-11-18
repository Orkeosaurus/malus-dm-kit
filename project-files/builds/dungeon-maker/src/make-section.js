// ---------- places made from scratch: make, light, theme (brief: briefs/dm-dungeon-maker.md) ----------
// The engine (layout, walls, doors, picture) lives in scene-maker-dungeon.js beside this file and the
// look of every maker and land in scene-maker-themes.json. This part only loads them, draws the
// picture in this window, uploads it, and makes the scene. The party then arrives through `open`.
const MADE_DIR = `worlds/${game.world.id}/scene-maker/made`;
async function dungeonEngine() {
  if (globalThis.SceneMakerDungeon?.loadedAt && Date.now() - globalThis.SceneMakerDungeon.loadedAt < 60e3) return globalThis.SceneMakerDungeon;
  const r = await fetch(`${BASE}/scene-maker-dungeon.js?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`scene-maker-dungeon.js not found in ${BASE}`);
  new Function(await r.text())();          // sets globalThis.SceneMakerDungeon
  globalThis.SceneMakerDungeon.loadedAt = Date.now();
  return globalThis.SceneMakerDungeon;
}
async function themesFile() {
  const r = await fetch(`${BASE}/scene-maker-themes.json?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`scene-maker-themes.json not found in ${BASE}`);
  return await r.json();
}
async function placesFolder() { return await folder(PLACES, "Scene"); }
async function currentLand(themes) {
  const f = await placesFolder();
  return f.getFlag("world", `${FLAG}.land`) ?? themes.defaultLand ?? "reikland";
}
// art on the PC first, else a texture made by code; every texture is loaded before painting
async function loadTextures(D, themes, theme) {
  const cache = (globalThis.SceneMakerDungeon.texCache ??= {});
  const names = theme.outdoor && D.textureNames ? D.textureNames(theme)
    : [theme.rock, theme.floor, theme.floor2, theme.rim?.texture, theme.pillar?.texture].filter(Boolean);
  const got = new Map(), used = [];
  for (const name of names) {
    const key = JSON.stringify(name);
    if (got.has(key)) continue;
    let t = null;
    for (const s of D.textureSource(themes, name)) {
      if (s.file) {
        if (cache[s.file] === false) continue;
        if (!cache[s.file]) {
          try {
            const img = new Image(); img.crossOrigin = "anonymous";
            img.src = foundry.utils.getRoute(s.file); await img.decode();
            cache[s.file] = img;
          } catch (e) { cache[s.file] = false; continue; }
        }
        t = { img: cache[s.file], scale: s.scale ?? 0.5 }; used.push(s.file.split("/").pop()); break;
      }
      if (s.code) { cache[`code:${s.code}`] ??= D.codeTexture(s.code, s.spec, D.hash(s.code)); t = { img: cache[`code:${s.code}`], scale: 1 }; break; }
    }
    got.set(key, t);
  }
  return { tex: name => got.get(JSON.stringify(name)) ?? null, art: used };
}
async function uploadPicture(canvas, fileName) {
  const FP = foundry.applications?.apps?.FilePicker?.implementation ?? FilePicker;
  for (const dir of [`worlds/${game.world.id}/scene-maker`, MADE_DIR]) { try { await FP.createDirectory("data", dir, {}); } catch (e) { /* exists */ } }
  const blob = await canvas.convertToBlob({ type: "image/webp", quality: 0.86 });
  const file = new File([blob], fileName, { type: "image/webp" });
  const r = await FP.upload("data", MADE_DIR, file, {}, { notify: false });
  if (!r || r.status === "error") throw new Error(r?.message ? `upload failed: ${r.message}`
    : "the picture could not be uploaded from this Foundry window. Foundry logins last 24 hours: press F5 in the Gamemaster window, log in again, then make it again");
  return { path: r.path ?? `${MADE_DIR}/${fileName}`, kb: Math.round(blob.size / 1024) };
}
async function setBackground(scene, src) {
  const lv = (() => { try { return scene.initialLevel ?? scene.levels?.contents?.[0] ?? null; } catch (e) { return null; } })();
  if (lv) { await lv.update({ "background.src": src }); return; }
  await scene.update({ "background.src": src });
}
async function makePlace(a) {
  const name = String(a.place ?? "").trim();
  if (!game.user.can?.("FILES_UPLOAD")) return "make: this Foundry login may not upload files. Press F5 in the Gamemaster window and log in again (logins last 24 hours), then make it again.";
  if (!name) return "make needs place: the name players will see (e.g. \"The burrow under the mill\")";
  if (placeScene(name)) return null;                  // the same name reopens the place as it was left
  if (game.scenes.find(s => lc(s.name) === lc(name))) return `A scene called "${name}" already exists: open {place: "${name}"} uses it as it is.`;
  const t0 = performance.now();
  const D = await dungeonEngine(), themes = await themesFile();
  const req = { ...a, place: name, land: a.land ?? await currentLand(themes) };
  const made = D.make(themes, req);
  if (made.error) return `make: ${made.error}`;
  const { tex, art } = await loadTextures(D, themes, made.theme);
  const canvas = D.paint(made, tex);
  const slug = lc(name).normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "place";
  const pic = await uploadPicture(canvas, `${slug}-${made.seed.toString(36)}.webp`);
  const lib = await propLibrary().catch(() => null);
  // the engine works at 100 px a square; big places are drawn smaller (k) so the picture stays light
  const k = made.k ?? 1, sc = ([x, y]) => [Math.round(x * k), Math.round(y * k)];
  const out = !!made.outdoor;   // villages, farms, camps...: daylight by the hour, not dark underground
  const rec = { id: `made:${made.theme.kind}`, says: made.theme.looks, indoor: !out, underground: !out,
    ways_in: [{ name: made.way.name, at: sc(made.way.at) }], spots: made.spots.map(s => ({ name: s.name, at: sc(s.at) })) };
  const scene = await Scene.create({
    name, folder: (await placesFolder()).id, width: Math.round(made.W * k), height: Math.round(made.H * k), padding: 0, backgroundColor: "#000000",
    background: { src: pic.path }, navigation: true, active: false, tokenVision: true, fog: { exploration: true },
    grid: { type: CONST.GRID_TYPES.GRIDLESS, size: made.pps ?? D.PX, distance: 2, units: "yd" },
    environment: out ? { darknessLevel: 0, globalLight: { enabled: true, darkness: { min: 0, max: DAYLIGHT_MAX } } } : { darknessLevel: 1, globalLight: { enabled: false } },
    flags: { world: { [FLAG]: { place: name, map: rec.id, made: Date.now(), indoor: !out, underground: !out, rec,
      make: { kind: made.theme.kind, by: made.theme.by, land: made.theme.landName, season: made.theme.season ?? null, snow: made.theme.snow ?? null, state: made.theme.state, purpose: made.theme.purposeName, now: made.theme.squat?.by ?? null, seed: made.seed, picture: pic.path,
        rooms: made.plan.rooms.map(o => ({ name: o.name, use: o.use ?? null, things: o.things ?? [] })) } } } }
  });
  if (!scene) return "make: the scene could not be made";
  if (!scene.background?.src && !(scene.initialLevel ?? scene.levels?.contents?.[0])?.background?.src) await setBackground(scene, pic.path);
  else { try { await setBackground(scene, pic.path); } catch (e) { /* already set at create */ } }
  const d = dims(scene), off = (x, y) => [x * k + d.sceneX, y * k + d.sceneY];
  const tag = o => L(scene, { ...o, flags: { world: { [FLAG]: { made: true } } } });
  const NORMAL = CONST.WALL_SENSE_TYPES?.NORMAL ?? 20, MOVE = CONST.WALL_MOVEMENT_TYPES?.NORMAL ?? 20;
  // a fence or hedge rail stops feet, not eyes: the engine gives it sight/light/sound 0
  const wall = w => tag({ c: [...off(w.c[0], w.c[1]), ...off(w.c[2], w.c[3])], move: MOVE, sight: w.sight ?? NORMAL, light: w.light ?? NORMAL, sound: w.sound ?? NORMAL,
    ...(w.door ? { door: w.door, ds: w.ds ?? 0, ...(made.theme.doorTexture ? { animation: { type: "swing", texture: made.theme.doorTexture } } : {}) } : {}) });
  await scene.createEmbeddedDocuments("Wall", [...made.walls, ...made.doors].map(wall));
  const lights = [], tiles = [];
  for (const l of made.lights) {
    const [x, y] = off(l.x, l.y);
    const anim = l.config.animation ? { type: l.config.animation.type, speed: 2, intensity: 3 } : undefined;
    lights.push(tag({ x: Math.round(x), y: Math.round(y), walls: true, config: { dim: l.config.dim, bright: l.config.bright, color: l.config.color, alpha: l.config.alpha, ...(anim ? { animation: anim } : {}) } }));
    const pc = !l.onFire && l.piece && lib?.pieces?.[l.piece];      // a light over a drawn hearth needs no brazier tile
    if (pc) {
      const o = { x: Math.round(TILE_XY_IS_CENTRE ? x : x - pc.w * (made.pps ?? D.PX) / 2), y: Math.round(TILE_XY_IS_CENTRE ? y : y - pc.h * (made.pps ?? D.PX) / 2),
        width: pc.w * (made.pps ?? D.PX), height: pc.h * (made.pps ?? D.PX), texture: { src: pc.src }, locked: true, hidden: false, sort: 10 };
      if (/\.(webm|mp4)$/i.test(pc.src)) o.video = { loop: true, autoplay: true, volume: 0 };
      tiles.push(tag(o));
    }
  }
  if (lights.length) await scene.createEmbeddedDocuments("AmbientLight", lights);
  if (tiles.length) await scene.createEmbeddedDocuments("Tile", tiles);
  made.secs = (performance.now() - t0) / 1000;
  const text = D.describe(made, made.theme, req) + `\nPicture ${pic.kb} KB${art.length ? ` (art: ${art.join(", ")})` : " (textures made by code)"}.`;
  return { scene, text };
}
// a PC's own light, after the player has said what their character carries (Core p. 308 distances)
const CARRIED = {
  candle: { dim: 10, color: "#ffc477", anim: "torch" }, lantern: { dim: 20, color: "#ffc477", anim: "torch" },
  "storm lantern": { dim: 20, aimed: 30, color: "#ffc477", anim: "torch" }, torch: { dim: 20, color: "#ff9a3c", anim: "torch" },
  "davrich lamp": { dim: 10, color: "#fff0c0", anim: null }
};
async function carriedLight(a) {
  const scene = sceneFor(a.place);
  if (!scene) return "light: no scene";
  const src = lc(a.source ?? a.light ?? "");
  const want = lc(a.who ?? "");
  if (!want) return "light needs who: the PC (token) carrying it";
  const t = scene.tokens.find(t => lc(t.name) === want) ?? scene.tokens.find(t => lc(t.name).startsWith(want)) ?? scene.tokens.find(t => lc(t.actor?.name) === want);
  if (!t) return `light: no token "${a.who}" on "${scene.name}"`;
  if (!src || src === "none" || src === "out") { await t.update({ "light.dim": 0, "light.bright": 0 }); return `${t.name}: no light.`; }
  const c = CARRIED[src];
  if (!c) return `light sources: ${Object.keys(CARRIED).join(", ")}, none`;
  const dim = a.aimed && c.aimed ? c.aimed : c.dim;
  await t.update({ light: { dim, bright: Math.round(dim / 2), angle: a.aimed && c.aimed ? 90 : 360, color: c.color, alpha: 0.4,
    ...(c.anim ? { animation: { type: c.anim, speed: 2, intensity: 2 } } : {}) } });
  return `${t.name}: ${src}${a.aimed && c.aimed ? " (aimed, 90 degrees)" : ""}, ${dim} yards.`;
}
