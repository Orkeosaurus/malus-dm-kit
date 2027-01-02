// Malus Narrator: the party's own tokens on the travel maps (2026-11-20, thread "Build region-map travel").
// Brief: project-files/briefs/region-travel.md (Dustin's answers of 2026-11-20). In short:
//   - Every travel map (an owned region map tied to the world sheet, or a cut of the sheet) shows one real token of
//     each PC's own actor at that PC's place in the world, so the player who owns the PC can drag it (R1-1, R1-2).
//   - A drag says "I go there" (R2-1): the PC's world point and the leg are saved, the PC's token on the other
//     travel maps follows, the leg is drawn, and the DM's digest gets one `travel` line. No time passes and no
//     scene switches. Only the player's hand moves a PC's token, except the DM's journey set, halt and bring.
//   - Places the party knows are kept as world points with one page each in "Places you've been"; every travel
//     map that covers one shows its pin (visited: solid; heard of: fainter).
//   Build 2 (2026-11-20): the trail is dotted and goes through the towns passed (route); trail {clear} hides it.
//     Miles come from the closest official map with its own printed scale (travel-geo milesFn), the sheet's elsewhere.
//     A book town's map (R2-3) is tied to the world by one point: a PC in that town has a token there at their own
//     spot in the town, and a drag there moves only that spot (no road, no Stages).
// State: flags world.travel on the space's "Places you've been" journal (campaign or sandbox), so it is in every
// world backup and survives a rebuild:
//   {v, pcs: {<actorId>: {w, t, by, map, town?: {map, u: [x%, y%]}}}, legs: [{id, pc, name, from, to, via?, t, by, kind,
//    halted?}] (last 60), places: [{name, w, visited, page, t}], names: {<mapId>: [[name, wx, wy], ...]},
//    namesKey: {<mapId>: <hash of its tie>}, journeyStart, trailFrom, partyMap (the party's own map, #188: party-map.js)}
// A travel scene carries flags world.travel {map, title, kind, m, warp, mpp, v}: its map's transform (per cent of its
// picture to world pixels) and the world's miles per pixel, written when the scene is made or first shown. A town
// scene carries {map, title, kind: "town", at, reach, enter, v}: its one world point, how far the town reaches (world
// px) and its way in (per cent of its picture).
// Drags are handled in the one table GM window, like watch.js. globalThis.MalusTravel is for the Scene Maker,
// the DM Helper, map-command.js and the build test. GENERIC: no campaign, place or PC name lives here.
import * as G from "./travel-geo.js";
import { tableGM } from "./table.js";   // which window acts as the table (#135)
import { gmPC, tutorialRunning, claimedCopies, claimUserOf } from "./party.js";
import { isFight } from "./rounds-engine.js";   // the round counter (#75 Build 2) is no fight

const CH = "module.malus-narrator";
const FLAG = "sceneMaker";
const LEGS_KEPT = 60;
const TOKEN_SHARE = 0.015;         // a PC token is about 1.5% of the map's short side
const PIN_SHARE = 0.012;
const REACH_MILES = 2;             // a token this close to a place is "at" it (or one token width, if more)
const APART_MILES = 5;             // a token this far from every other is "apart" (or three token widths, if more)
const PIN_ICON = "systems/wfrp4e/icons/buildings/point_of_interest.png";
const lc = (s) => String(s ?? "").trim().toLowerCase();
const first = (n) => String(n ?? "").trim().split(/\s+/)[0];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const clone = (o) => foundry.utils.deepClone(o);
const BASE = () => `worlds/${game.world.id}/dm-helper`;
let testUntil = 0;
// The build test's own run (MalusTravel.testRun): its own scenes ("zz Travel test: ..."), its own state journal, and the
// hidden Claude login's drags counted. The campaign's travel scenes and state are left alone while it is on.
let testRun = null;
const testOn = () => !!(testRun && testRun.until > Date.now());
const isTest = () => testUntil > Date.now() || testOn();
const TEST_FLAG = "travelTest";
// a scene or journal this window works with: the test's own while a test runs, else never one of the test's (or a binned one)
const ours = (d) => !d?.flags?.world?.buildBin && (testOn() ? d?.flags?.world?.[TEST_FLAG] === testRun.id : !d?.flags?.world?.[TEST_FLAG]);

// ---------- spaces and the party ----------
export const spaceOf = (scene) => (scene?.getFlag?.("world", "tutorial") ? "sandbox" : "campaign");
const inSpace = (s, space) => !!s && !!s.getFlag?.("world", "tutorial") === (space === "sandbox");
// the PCs: the same test as the Scene Maker's open (each player login's assigned character); in the sandbox their copies
export function party(space = "campaign") {
  const real = game.users.filter((u) => !u.isGM && u.character).map((u) => u.character)
    .filter((x) => !x.getFlag?.("world", "tutorialCopy") && !/\(tutorial\)/i.test(x.name));
  const uniq = [...new Map(real.map((a) => [a.id, a])).values()];
  if (space !== "sandbox") return uniq;
  if (tutorialRunning()) return claimedCopies();     // the guided tutorial: the characters claimed (issue #101)
  return uniq.map((pc) => game.actors.find((x) => x.getFlag?.("world", "tutorialCopy") && x.getFlag("world", "tutorialOf") === pc.id)).filter(Boolean);
}
const pcNamed = (space, n) => {
  const list = party(space), f = G.fold(n);
  return list.find((a) => G.fold(a.name) === f) ?? list.find((a) => G.fold(first(a.name)) === G.fold(first(n))) ?? null;
};
function playerOf(actor) {
  const claim = claimUserOf(actor);                  // the tutorial (#101): who claimed it
  if (claim) return claim;
  const base = actor?.getFlag?.("world", "tutorialCopy") ? game.actors.get(actor.getFlag("world", "tutorialOf")) ?? actor : actor;
  return game.users.find((u) => !u.isGM && u.character?.id === base?.id) ?? null;
}
const colourOf = (actorId) => { const u = playerOf(game.actors.get(actorId)); return u?.color?.css ?? (u?.color ? String(u.color) : "#c9a86a"); };

// ---------- the chain (map-catalogue.json + world-sheets.json, the copies in the world's dm-helper folder) ----------
let chainCache = null;
async function loadJson(name) {
  try { const r = await fetch(`${BASE()}/${name}?t=${Date.now()}`, { cache: "no-store" }); return r.ok ? await r.json() : null; } catch (e) { return null; }
}
export async function loadChain(force = false) {
  if (chainCache && !force && Date.now() - chainCache.t < 30000) return chainCache;
  const [cat, sheets] = await Promise.all([loadJson("map-catalogue.json"), loadJson("world-sheets.json")]);
  const c = G.chain(cat?.maps ?? [], sheets ?? {});
  for (const m of c.maps) {      // other names for /map and show {map}: the catalogue's, or the sheet list's for a cut
    const e = (cat?.maps ?? []).find((x) => x.id === m.id);
    const sh = m.kind === "overview" ? sheets?.overview : m.kind === "cut" ? (sheets?.cuts ?? []).find((x) => x.id === m.id) : null;
    const a = e?.aliases ?? sh?.aliases ?? (m.kind === "overview" ? ["world", "whole world", "overview"] : null);
    if (a) m.aliases = a;
  }
  // names printed on the maps: the sheet's own list (world-sheets.json "names") and every tie town of the catalogue
  // (a town tied through another map stands where that map puts it)
  const printed = new Map();
  for (const n of sheets?.names ?? []) if (Array.isArray(n) && n.length >= 3) printed.set(G.fold(n[0]), [String(n[0]), Number(n[1]), Number(n[2])]);
  for (const e of cat?.maps ?? []) {
    if (!e?.fit?.ties && !e?.fit?.crop?.check) continue;
    const t = G.tiesOf(e, c.maps);
    for (const x of t.ties ?? []) {
      if (x?.name && Array.isArray(x.world) && !printed.has(G.fold(x.name))) printed.set(G.fold(x.name), [String(x.name), Math.round(Number(x.world[0])), Math.round(Number(x.world[1]))]);
    }
  }
  chainCache = { ...c, cat: cat?.maps ?? [], sheets: sheets ?? {}, sheetNames: [...printed.values()], t: Date.now() };
  return chainCache;
}

// ---------- scenes ----------
const dims = (s) => s.dimensions ?? s.getDimensions();
export const rectOf = (s) => { const d = dims(s); return { x: d.sceneX, y: d.sceneY, w: d.sceneWidth, h: d.sceneHeight, size: d.size }; };
export const tf = (s) => s?.flags?.world?.travel ?? null;
const isTravel = (s) => Array.isArray(tf(s)?.m);
export const travelScenes = (space) => game.scenes.filter((s) => isTravel(s) && inSpace(s, space) && ours(s));
// town maps (R2-3): a book town's own map, tied to the world by one point
const isTown = (s) => tf(s)?.kind === "town" && Array.isArray(tf(s)?.at);
export const townScenes = (space) => game.scenes.filter((s) => isTown(s) && inSpace(s, space) && ours(s));
export const mapScenes = (space) => [...travelScenes(space), ...townScenes(space)];
const inTown = (t, w) => Array.isArray(w) && Array.isArray(t?.at) && G.dist(w, t.at) <= (Number(t.reach) || 0);
// Is this scene that town's own map, and not its book map used for another place ("Grauburg" on Weissbruck's map)?
function namesTown(scene, map) {
  const n = G.fold(String(scene?.name ?? "").replace(/^zz travel test:\s*/i, "").replace(/\s*\((sandbox|tutorial)\)\s*$/i, ""));
  return [map?.id, map?.title, ...(map?.aliases ?? [])].filter(Boolean).some((x) => G.fold(x) === n);
}
function levelOf(scene) { try { return scene.initialLevel?.id ?? scene.levels?.contents?.[0]?.id ?? null; } catch (e) { return null; } }
const L = (scene, o) => { const l = levelOf(scene); return l ? { ...o, level: l } : o; };
export const onLevel = L;
export function sceneToWorld(scene, p) {
  const r = rectOf(scene);
  return G.toWorld(tf(scene), [(p.x - r.x) / r.w * 100, (p.y - r.y) / r.h * 100]);   // m and its warp
}
// the chain's map of a travel scene (for its holes: an inset drawn at another scale is not on the map)
const chainMap = (scene) => (chainCache?.maps ?? []).find((m) => m.id === tf(scene)?.map) ?? null;
export function worldToScene(scene, w, margin = 0) {
  const r = rectOf(scene), u = G.toMap(tf(scene), w);
  if (!u) return null;
  return { x: r.x + u[0] / 100 * r.w, y: r.y + u[1] / 100 * r.h, u,
    inside: u[0] >= -margin && u[0] <= 100 + margin && u[1] >= -margin && u[1] <= 100 + margin && !G.inHole(chainMap(scene), u) };
}
const tokenPx = (scene) => { const r = rectOf(scene); return Math.max(40, Math.round(Math.min(r.w, r.h) * TOKEN_SHARE)); };
const worldPerPx = (scene) => G.worldSize(tf(scene).m)[0] / rectOf(scene).w;
const centreOf = (t) => { const gs = dims(t.parent).size; return { x: t.x + (t.width ?? 1) * gs / 2, y: t.y + (t.height ?? 1) * gs / 2 }; };

// ---------- state ----------
const JOURNAL = (space) => (testOn() ? `${testRun.prefix}Places you've been${space === "sandbox" ? " (Sandbox)" : ""}` : space === "sandbox" ? "Places you've been (Sandbox)" : "Places you've been");
export function placesJournal(space) {     // a test run keeps one state journal per space too (travelTestSpace)
  if (testOn()) return game.journal.find((x) => x.getFlag?.("world", TEST_FLAG) === testRun.id && (x.getFlag("world", "travelTestSpace") ?? "campaign") === space) ?? null;
  return game.journal.find((x) => ours(x) && x.getFlag?.("world", FLAG)?.journal && !!x.getFlag("world", "sandbox") === (space === "sandbox"))
    ?? game.journal.find((x) => ours(x) && x.name === JOURNAL(space)) ?? null;
}
async function folder(name, type) {
  return game.folders.find((f) => f.type === type && f.name === name && !f.folder) ?? await Folder.create({ name, type, color: "#5b4a2f" });
}
async function ensureJournal(space) {
  let j = placesJournal(space);
  if (j) return j;
  if (testOn()) return await JournalEntry.create({ name: JOURNAL(space), folder: (await folder(TEST_FOLDER, "JournalEntry")).id,
    ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE }, flags: { world: { [TEST_FLAG]: testRun.id, travelTestSpace: space } } });
  return await JournalEntry.create({ name: JOURNAL(space), ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER },
    ...(space === "sandbox" ? { folder: (await folder("Sandbox", "JournalEntry")).id } : {}),
    flags: { world: { [FLAG]: { journal: true }, ...(space === "sandbox" ? { sandbox: true } : {}) } } });
}
export function readState(space) {
  const st = clone(placesJournal(space)?.getFlag("world", "travel") ?? {});
  return { v: 1, pcs: {}, legs: [], places: [], names: {}, journeyStart: 0, ...st };
}
// one update: the keys of pcs, places and names are never removed, so Foundry's merge is safe; legs and places are arrays
async function writeState(space, st) {
  const j = await ensureJournal(space);
  await j.update({ "flags.world.travel": st }, { malusTravel: true });
}
let queue = Promise.resolve();
function serial(fn) { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; }
// one change to the state, in its turn (party-map.js: the party's own map, #188, is kept in partyMap)
export const changeState = (space, fn) => serial(async () => { const st = readState(space); const r = await fn(st); await writeState(space, st); return r; });

// names for words: the places the party knows (pinned) and the names printed on the maps (the DM's eyes only)
function namesOf(st) {
  const out = (st.places ?? []).map((p) => ({ name: p.name, w: p.w, known: true, visited: !!p.visited }));
  for (const list of [...Object.values(st.names ?? {}), chainCache?.sheetNames ?? []]) for (const [name, wx, wy] of list) out.push({ name, w: [wx, wy], known: false });
  return out;
}
// the printed names of each official map, read once from its pack scene's notes and labels (as the Scene Maker's gazetteer)
async function readNames(doc) {
  const out = [], cache = {};
  const pkg = doc.pack ? game.packs.get(doc.pack)?.metadata?.packageName : null;
  const jpacks = pkg ? game.packs.filter((p) => p.documentName === "JournalEntry" && p.metadata?.packageName === pkg) : [];
  async function entry(id) {
    if (id in cache) return cache[id];
    let e = doc.pack ? null : (game.journal?.get(id) ?? null);
    for (const p of jpacks) {
      if (e) break;
      const idx = await p.getIndex();
      if (idx.get?.(id) ?? idx.find?.((x) => x._id === id)) e = await p.getDocument(id);
    }
    return (cache[id] = e);
  }
  for (const n of doc.notes ?? []) {
    let name = String(n.text ?? "").trim();
    if (!name && n.entryId) { try { const e = await entry(n.entryId); name = (n.pageId ? e?.pages?.get(n.pageId)?.name : null) ?? e?.name ?? ""; } catch (e) { name = ""; } }
    if (name) out.push({ name, x: n.x, y: n.y });
  }
  for (const d of doc.drawings ?? []) {
    const name = String(d.text ?? "").trim();
    if (name && !d.hidden) out.push({ name, x: d.x + (d.shape?.width ?? 0) / 2, y: d.y + (d.shape?.height ?? 0) / 2 });
  }
  return out;
}
async function ensureNames(st, ch) {
  let changed = false;
  // a map's names are kept in world points, so they are read again when its tie changes (new ties, a new warp)
  const key = (m) => { const t = JSON.stringify([m.m, m.warp ?? null]); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h; };
  for (const m of ch.maps) {
    if (!m.m || (st.names?.[m.id] && st.namesKey?.[m.id] === key(m))) continue;
    const e = ch.cat.find((x) => x.id === m.id);
    if (!e?.source?.pack) continue;
    try {
      const doc = await game.packs.get(e.source.pack)?.getDocument(e.source.id);
      if (!doc) continue;
      const d = doc.dimensions ?? doc.getDimensions();
      const list = (await readNames(doc)).map((x) => {
        const w = G.toWorld(m, [(x.x - d.sceneX) / d.sceneWidth * 100, (x.y - d.sceneY) / d.sceneHeight * 100]);
        return [x.name, Math.round(w[0]), Math.round(w[1])];
      });
      (st.names ??= {})[m.id] = list;
      (st.namesKey ??= {})[m.id] = key(m);
      changed = true;
    } catch (err) { console.warn("Malus Travel | names of", m.id, err); }
  }
  return changed;
}

// ---------- making a travel scene ----------
const TEST_FOLDER = "zz Travel test";
const MAPS_FOLDER = (space) => (testOn() ? TEST_FOLDER : space === "sandbox" ? "Sandbox" : "Journeys and towns");
async function sourceDoc(src) {
  if (!src?.pack) return null;
  return await game.packs.get(src.pack)?.getDocument(src.id) ?? null;
}
// The scene for one map of the chain in this space; made when asked (make: true).
// A town's map is the Scene Maker's town scene of that name (made by town open, or here), so the two never make two.
export async function sceneForMap(mapId, space, { make = false } = {}) {
  const ch = await loadChain();
  const map = ch.maps.find((m) => m.id === mapId);
  const sm = (s) => s.getFlag("world", FLAG) ?? {};
  const have = mapScenes(space).find((s) => tf(s).map === mapId)
    ?? game.scenes.find((s) => inSpace(s, space) && ours(s) && sm(s).map === mapId && !tf(s)
      && (map?.kind === "town" ? sm(s).town && namesTown(s, map) : sm(s).journey));
  if (have) { await adopt(have); return have; }
  if (!make || !map) return null;
  const town = map.kind === "town";
  const e = ch.cat.find((x) => x.id === mapId);
  const name = testOn() ? `${testRun.prefix}${map.title}` : town ? map.title : `Journey: ${map.title}${space === "sandbox" ? " (Sandbox)" : ""}`;
  const travel = town ? townFlag(map) : { map: map.id, title: map.title, kind: map.kind, m: map.m, warp: map.warp ?? null, mpp: ch.mpp, v: 1 };
  const kindFlags = town ? { kind: "town", town: true } : { kind: "region", journey: true };
  const owner = { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER };
  const space_ = { ...(space === "sandbox" ? { tutorial: true } : {}), ...(testOn() ? { [TEST_FLAG]: testRun.id } : {}) };
  let data;
  if (e?.source?.pack) {
    const doc = await sourceDoc(e.source);
    if (!doc) return null;
    data = doc.toObject();
    delete data._id;
    data.grid = { ...(data.grid ?? {}), type: CONST.GRID_TYPES.GRIDLESS };
    data.notes = []; data.tokens = [];
    data.drawings = (data.drawings ?? []).filter((d) => !d.hidden);
    if (e.art) {       // the picture players see, when it differs from the scene's own (the unlabelled art)
      if (Array.isArray(data.levels) && data.levels.length) data.levels[0].background = { ...(data.levels[0].background ?? {}), src: e.art };
      else data.background = { ...(data.background ?? {}), src: e.art };
    }
    const gaz = (await readNames(doc)).map((x) => ({ name: x.name, x: Math.round(x.x), y: Math.round(x.y) }));
    data.flags = foundry.utils.mergeObject(data.flags ?? {}, { world: { ...space_, travel,
      [FLAG]: { place: name, map: map.id, source: doc.uuid, made: Date.now(), scaleOk: e.scale === "source", gazetteer: gaz, pins: [], artSet: e.art ?? null, ...kindFlags } } });
  } else if (e?.source?.img) {     // an official map that its module ships as a picture only (no scene): {img, width, height}
    let w = Number(e.source.width) || 0, h = Number(e.source.height) || 0;
    if (!w || !h) { try { const tex = await (foundry.canvas?.loadTexture ?? globalThis.loadTexture)(e.source.img); w = tex?.width ?? 0; h = tex?.height ?? 0; } catch (err) { /* below */ } }
    if (!w || !h) return null;
    const src = e.art ?? e.source.img;
    data = { width: w, height: h, padding: 0.1, levels: [{ name: map.title, background: { src, color: "#1b140d" } }],
      grid: { type: CONST.GRID_TYPES.GRIDLESS, size: 100, distance: e.source.miles_per_px ? Math.round(100 * Number(e.source.miles_per_px) * 100) / 100 : 1, units: "mi" },
      initial: { x: Math.round(w / 2), y: Math.round(h / 2), scale: 0.4 },
      flags: { world: { ...space_, travel, [FLAG]: { place: name, map: map.id, source: e.source.img, made: Date.now(), scaleOk: !!e.source.miles_per_px, gazetteer: [], pins: [], ...kindFlags } } } };
  } else if (town) return null;
  else {
    const sh = ch.sheets ?? {}, W = sh.sheet?.width, H = sh.sheet?.height;
    const rect = map.kind === "overview" ? [0, 0, W, H] : (sh.cuts ?? []).find((c) => c.id === map.id)?.rect;
    if (!rect) return null;
    const s = Math.min(1, (sh.max_px ?? 8192) / Math.max(rect[2], rect[3]));
    const w = Math.floor(rect[2] * s + 0.5), h = Math.floor(rect[3] * s + 0.5);
    const src = `${sh.dir ?? "assets/malus-maps/old-world"}/${map.id}.webp`;
    data = { width: w, height: h, padding: 0.05, levels: [{ name: map.title, background: { src, color: "#1b140d" } }],
      grid: { type: CONST.GRID_TYPES.GRIDLESS, size: 100, distance: ch.mpp ? Math.round(100 / s * ch.mpp * 100) / 100 : 1, units: "mi" },
      initial: { x: Math.round(w / 2), y: Math.round(h / 2), scale: 0.25 },
      flags: { world: { ...space_, travel, [FLAG]: { place: name, map: map.id, kind: "region", source: src, made: Date.now(), scaleOk: !!ch.mpp, gazetteer: [], pins: [], journey: true } } } };
  }
  Object.assign(data, { name, folder: (await folder(MAPS_FOLDER(space), "Scene")).id, active: false, navigation: true, ownership: owner, tokenVision: false });
  data.fog = { ...(data.fog ?? {}), exploration: false };
  data.environment = { ...(data.environment ?? {}), darknessLevel: 0, globalLight: { ...(data.environment?.globalLight ?? {}), enabled: true } };
  return await Scene.create(data);
}
// A travel scene made before its map had `art` (the unlabelled picture) shows the book's own picture still: switch it once,
// and only while it still shows the source scene's picture, so a picture Dustin chose later stays. artSet records it.
async function artOn(scene, e, f) {
  if (!e?.art || f.artSet === e.art) return;
  let lv = null;
  try { lv = scene.initialLevel ?? scene.levels?.contents?.[0] ?? null; } catch (err) { lv = null; }
  const now = lv?.background?.src ?? scene.background?.src ?? null;
  try {
    if (now !== e.art) {
      const doc = e.source?.pack ? await sourceDoc(e.source) : null;
      let was = null;
      try { was = doc ? (doc.initialLevel ?? doc.levels?.contents?.[0] ?? null)?.background?.src ?? doc.background?.src ?? null : e.source?.img ?? null; } catch (err) { was = doc?.background?.src ?? null; }
      if (was && now !== was) return;     // someone chose another picture: leave it
      if (lv?.update) await lv.update({ "background.src": e.art }, { malusTravel: true });
      else await scene.update({ "background.src": e.art }, { malusTravel: true });
    }
    await scene.update({ [`flags.world.${FLAG}.artSet`]: e.art }, { malusTravel: true });
  } catch (err) { console.warn("Malus Travel | art of", scene.name, err); }
}
// A Journey scene from before this build: give it its transform, its pins become world places, its marker tile hides.
const townFlag = (map) => ({ map: map.id, title: map.title, kind: "town", at: map.at.map((v) => Math.round(v)), reach: Math.round(map.reach), enter: map.enter ?? [50, 50], v: 1 });
export async function adopt(scene) {
  const ch = await loadChain();
  const f = scene.getFlag("world", FLAG) ?? {};
  const mapId = tf(scene)?.map ?? f.map;
  const map = ch.maps.find((m) => m.id === mapId);
  if (map?.kind === "town") {     // a town's own map (R2-3): its one world point; its pins stay the Scene Maker's own
    const t = tf(scene);
    if (!t && !(f.town && namesTown(scene, map))) return false;
    const want = townFlag(map);
    if (JSON.stringify(t) !== JSON.stringify(want)) await scene.update({ "flags.world.travel": want,
      ownership: { ...(scene.ownership ?? {}), default: Math.max(scene.ownership?.default ?? 0, CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER) }, navigation: true }, { malusTravel: true });
    const marker = !t && f.marker ? scene.tiles.get(f.marker) : null;     // the old party marker hides: the PCs have tokens
    if (marker && !marker.hidden) await scene.updateEmbeddedDocuments("Tile", [{ _id: marker.id, hidden: true }], { malusTravel: true });
    return true;
  }
  if (!map?.m) return false;
  const t = tf(scene);
  const same = t && JSON.stringify([t.m, t.warp ?? null]) === JSON.stringify([map.m, map.warp ?? null]) && t.mpp === ch.mpp;
  if (!same) await scene.update({ "flags.world.travel": { map: map.id, title: map.title, kind: map.kind, m: map.m, warp: map.warp ?? null, mpp: ch.mpp, v: 1 },
    ownership: { ...(scene.ownership ?? {}), default: Math.max(scene.ownership?.default ?? 0, CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER) }, navigation: true }, { malusTravel: true });
  await artOn(scene, ch.cat.find((x) => x.id === map.id), f);
  if (!t) {
    const space = spaceOf(scene);
    const marker = f.marker ? scene.tiles.get(f.marker) : null;
    if (marker && !marker.hidden) await scene.updateEmbeddedDocuments("Tile", [{ _id: marker.id, hidden: true }], { malusTravel: true });
    if ((f.pins ?? []).length) await serial(async () => {
      const st = readState(space);
      for (const p of f.pins) {
        if (st.places.some((x) => G.fold(x.name) === G.fold(p.name))) continue;
        st.places.push({ name: p.name, w: sceneToWorld(scene, { x: p.x, y: p.y }).map(Math.round), visited: true, page: p.page ?? null, t: Date.now() });
      }
      await writeState(space, st);
    });
  }
  return true;
}

// ---------- drawing a scene from the state ----------
// Each PC with a world point gets one token of its own actor; a point off this map parks the token hidden at the edge.
// On a town map: a PC in the town stands at their own spot there (else the way in); a PC out of it is hidden there.
const spotOf = (scene, s) => {
  const t = tf(scene), r = rectOf(scene), own = s?.town?.map === t.map && Array.isArray(s.town.u);
  const u = own ? s.town.u : (t.enter ?? [50, 50]);
  return { x: r.x + u[0] / 100 * r.w, y: r.y + u[1] / 100 * r.h, own };
};
async function syncTokens(scene, st, space, { only = null, fanned = true } = {}) {
  const r = rectOf(scene), size = tokenPx(scene), gs = r.size, town = isTown(scene);
  const want = [];
  for (const a of party(space)) {
    const s = st.pcs?.[a.id];
    if (!s?.w) continue;
    if (town) { const p = spotOf(scene, s); want.push({ a, p: { x: p.x, y: p.y }, hidden: !inTown(tf(scene), s.w) }); continue; }
    const q = worldToScene(scene, s.w);
    if (!q) continue;
    const pad = size / 2;
    const p = q.inside ? { x: q.x, y: q.y } : (([x, y]) => ({ x, y }))(G.park([q.x, q.y], [r.x + pad, r.y + pad, r.x + r.w - pad, r.y + r.h - pad]));
    want.push({ a, p, hidden: !q.inside });
  }
  if (fanned) {    // PCs at one spot are fanned in a small ring
    const grs = G.groups(want.map((x) => [x.p.x, x.p.y]), size * 0.6);
    for (const g of grs) {
      if (g.length < 2) continue;
      const c = G.centroid(g.map((i) => [want[i].p.x, want[i].p.y])), off = G.fan(g.length, size);
      g.sort((i, j) => want[i].a.name.localeCompare(want[j].a.name)).forEach((i, k) => { want[i].p = { x: c[0] + off[k][0], y: c[1] + off[k][1] }; });
    }
  }
  const creates = [], updates = [], wu = Math.round(size / gs * 100) / 100;
  for (const x of want) {
    if (only && !only.includes(x.a.id)) continue;
    const xy = { x: Math.round(x.p.x - size / 2), y: Math.round(x.p.y - size / 2) };
    const tok = scene.tokens.find((t) => t.actorId === x.a.id);
    if (tok) {
      const c = centreOf(tok);
      if (Math.hypot(c.x - x.p.x, c.y - x.p.y) > size * 0.25 || !!tok.hidden !== x.hidden || Math.abs((tok.width ?? 1) - wu) > 0.05)
        updates.push({ _id: tok.id, ...xy, width: wu, height: wu, hidden: x.hidden });
      continue;
    }
    const td = await x.a.getTokenDocument({}, { parent: scene });
    const o = td.toObject();
    delete o._id;
    Object.assign(o, xy, { width: wu, height: wu, hidden: x.hidden, lockRotation: true, rotation: 0,
      displayName: CONST.TOKEN_DISPLAY_MODES.ALWAYS, displayBars: CONST.TOKEN_DISPLAY_MODES.NONE,
      sight: { ...(o.sight ?? {}), enabled: false }, light: { ...(o.light ?? {}), dim: 0, bright: 0 } });
    o.flags = foundry.utils.mergeObject(o.flags ?? {}, { world: { travel: { pc: x.a.id } } });
    if (levelOf(scene)) o.level = levelOf(scene);
    creates.push(o);
  }
  if (creates.length) await scene.createEmbeddedDocuments("Token", creates, { malusTravel: true });
  for (const u of updates) globalThis.MalusHands?.allow?.(u._id);   // code's own placing of the party (#110)
  if (updates.length) await scene.updateEmbeddedDocuments("Token", updates, { malusTravel: true, animate: false, animation: { duration: 0 } });
  return { made: creates.length, moved: updates.length };
}

// Pins: a Note that opens the place's page and a banner with its name. Visited: as the Scene Maker's pins; heard of:
// smaller, fainter, a plain edge. One pair per place, found by the flag world.travel.place (old pins are adopted).
async function syncPins(scene, st, space) {
  const r = rectOf(scene), j = await ensureJournal(space);
  const notes = [], labels = [], newNotes = [], newLabels = [];
  for (const pl of st.places ?? []) {
    const q = worldToScene(scene, pl.w);
    if (!q?.inside) continue;
    const key = G.fold(pl.name);
    const page = j.pages.get(pl.page) ?? j.pages.find((p) => G.fold(p.name) === key);
    if (!page) continue;
    const big = Math.max(32, Math.round(Math.min(r.w, r.h) * PIN_SHARE)), isz = pl.visited ? big : Math.max(24, Math.round(big * 0.7));
    const fs = Math.max(20, Math.round(isz * 0.7)), x = Math.round(q.x), y = Math.round(q.y);
    const tag = { world: { travel: { place: key } } };
    const n = scene.notes.find((d) => d.flags?.world?.travel?.place === key) ?? scene.notes.find((d) => G.fold(d.flags?.world?.[FLAG]?.pin) === key);
    const noteData = { entryId: j.id, pageId: page.id, x, y, iconSize: isz, text: pl.name, global: true, flags: tag,   // text: else its label is the journal's name
      texture: { src: PIN_ICON, tint: pl.visited ? "#ffffff" : "#a8a8a8" } };
    if (!n) newNotes.push(L(scene, noteData));
    else if (Math.hypot(n.x - x, n.y - y) > 1 || n.iconSize !== isz || n.flags?.world?.travel?.place !== key || n.pageId !== page.id || n.text !== pl.name) notes.push({ _id: n.id, ...noteData });
    const w = Math.round(Math.max(4, pl.name.length) * fs * 0.62 + fs), h = Math.round(fs * 1.5);
    const look = pl.visited
      ? { textAlpha: 1, fillAlpha: 0.78, strokeColor: "#c9a86a", strokeAlpha: 0.9 }
      : { textAlpha: 0.6, fillAlpha: 0.45, strokeColor: "#8a8478", strokeAlpha: 0.5 };
    const labelData = { x: Math.round(x - w / 2), y: Math.round(y + isz / 2 + 4), shape: { type: "r", width: w, height: h }, text: pl.name, fontSize: fs,
      fontFamily: "Signika", textColor: "#f3e6c4", fillType: CONST.DRAWING_FILL_TYPES?.SOLID ?? 1, fillColor: "#140d08",
      strokeWidth: Math.max(2, Math.round(fs / 12)), elevation: 11, hidden: false, locked: true, flags: tag, ...look };
    const d = scene.drawings.find((x) => x.flags?.world?.travel?.place === key) ?? scene.drawings.find((x) => G.fold(x.flags?.world?.[FLAG]?.pin) === key);
    if (!d) newLabels.push(L(scene, labelData));
    else if (d.hidden || Math.abs(d.x - labelData.x) > 1 || Math.abs(d.y - labelData.y) > 1 || d.fillAlpha !== labelData.fillAlpha || d.flags?.world?.travel?.place !== key) labels.push({ _id: d.id, ...labelData });
  }
  // a place no longer in the state (a sandbox reset starts its places again): its banner hides (its pin goes back with the
  // reset's own pins); the campaign never drops a place
  const keys = new Set((st.places ?? []).map((p) => G.fold(p.name)));
  for (const d of scene.drawings) { const k = d.flags?.world?.travel?.place; if (k && !keys.has(k) && !d.hidden) labels.push({ _id: d.id, hidden: true }); }
  if (newNotes.length) await scene.createEmbeddedDocuments("Note", newNotes, { malusTravel: true });
  if (notes.length) await scene.updateEmbeddedDocuments("Note", notes, { malusTravel: true });
  if (newLabels.length) await scene.createEmbeddedDocuments("Drawing", newLabels, { malusTravel: true });
  if (labels.length) await scene.updateEmbeddedDocuments("Drawing", labels, { malusTravel: true });
}

// The trail (R1-5, R2-1): each leg a dotted line in its player's colour along its path (through the towns passed, when
// the DM gave a route). The current journey's legs: a dot about every third of a token, at most 40 a leg, 80% opaque;
// older legs: half as many, at most 12, at 30%. Legs from before a trail {clear} are not drawn. Dots are kept by leg id
// and number; spare ones (a leg that fell off the last 60, a shorter leg, Build 1's lines) are hidden and taken again
// for the next leg, so a scene never holds more dots than its trail once showed. Nothing is deleted.
const NOW_DOTS = 40, OLD_DOTS = 12;
async function syncLegs(scene, st, { only = null } = {}) {
  const r = rectOf(scene), size = tokenPx(scene), rect = [r.x, r.y, r.x + r.w, r.y + r.h];
  const legs = st.legs ?? [], ids = new Set(legs.map((l) => l.id));
  const dw = Math.max(8, Math.round(size * 0.16)), step = size * 0.35;
  const want = new Map();
  for (const leg of legs) {
    if (only && !only.includes(leg.id)) continue;
    const list = [];
    if (!(st.trailFrom && (leg.t ?? 0) < st.trailFrom)) {
      const path = G.pathOf(leg), q = path.map((w) => worldToScene(scene, w));
      const parts = q.every(Boolean) ? G.clipPath(q.map((x) => [x.x, x.y]), rect) : [];
      const len = parts.reduce((n, [a, b]) => n + G.dist(a, b), 0), now = (leg.t ?? 0) >= (st.journeyStart ?? 0);
      const cm = chainMap(scene);
      if (len >= Math.max(2, size * 0.3)) for (const [x, y] of G.dotsOn(parts, now ? step : step * 2, now ? NOW_DOTS : OLD_DOTS)) {
        if (G.inHole(cm, [(x - r.x) / r.w * 100, (y - r.y) / r.h * 100])) continue;     // not across an inset
        list.push({ x: Math.round(x - dw / 2), y: Math.round(y - dw / 2), alpha: now ? 0.8 : 0.3 });
      }
    }
    want.set(leg.id, list);
  }
  const tag = (d) => d.flags?.world?.travel ?? {};
  const have = new Map(), spare = [];
  for (const d of scene.drawings) {
    const t = tag(d);
    if (!t.leg && !t.spare) continue;
    const scope = !!t.leg && want.has(t.leg), key = `${t.leg}:${t.dot}`;
    if (scope && Number.isInteger(t.dot) && t.dot < want.get(t.leg).length && !have.has(key)) { have.set(key, d); continue; }
    if (scope || t.spare || !ids.has(t.leg) || !Number.isInteger(t.dot)) spare.push(d);   // a leg out of scope keeps its dots
  }
  const creates = [], updates = [], fill = CONST.DRAWING_FILL_TYPES?.SOLID ?? 1;
  for (const [legId, list] of want) {
    const leg = legs.find((l) => l.id === legId), colour = colourOf(leg.pc);
    list.forEach((dot, k) => {
      const data = { x: dot.x, y: dot.y, shape: { type: "e", width: dw, height: dw }, fillType: fill, fillColor: colour, fillAlpha: dot.alpha,
        strokeWidth: 0, strokeAlpha: 0, elevation: 0, hidden: false, locked: true, flags: { world: { travel: { leg: legId, pc: leg.pc, dot: k, spare: false } } } };
      const d = have.get(`${legId}:${k}`) ?? spare.pop();
      if (!d) { creates.push(L(scene, data)); return; }
      const t = tag(d);
      if (t.leg !== legId || t.dot !== k || d.hidden || Math.abs(d.x - data.x) > 0.5 || Math.abs(d.y - data.y) > 0.5 || d.fillAlpha !== data.fillAlpha
        || d.shape?.type !== "e" || d.shape?.width !== dw || String(d.fillColor?.css ?? d.fillColor) !== String(colour)) updates.push({ _id: d.id, ...data });
    });
  }
  for (const d of spare) if (!d.hidden || tag(d).spare !== true)
    updates.push({ _id: d.id, hidden: true, fillAlpha: 0, strokeAlpha: 0, flags: { world: { travel: { spare: true, leg: null, dot: null } } } });
  if (creates.length) await scene.createEmbeddedDocuments("Drawing", creates, { malusTravel: true });
  if (updates.length) await scene.updateEmbeddedDocuments("Drawing", updates, { malusTravel: true });
  return { dots: [...want.values()].reduce((n, l) => n + l.length, 0), made: creates.length };
}

// Everything on one travel scene, from the state. placing: the tool puts the tokens (show, set, bring), fanned.
export async function sync(scene, { only = null } = {}) {
  if (!scene || !game.user.isGM) return null;
  await adopt(scene);
  if (isTown(scene)) return await syncTokens(scene, readState(spaceOf(scene)), spaceOf(scene), { only });
  if (!isTravel(scene)) return null;
  const space = spaceOf(scene), st = readState(space);
  const ch = await loadChain();
  if (await ensureNames(st, ch)) await serial(async () => { const now = readState(space); now.names = { ...(now.names ?? {}), ...st.names }; now.namesKey = { ...(now.namesKey ?? {}), ...st.namesKey }; await writeState(space, now); });
  const t = await syncTokens(scene, st, space, { only });
  await syncPins(scene, st, space);
  await syncLegs(scene, st);
  // the party's own map (#188): covers over what it gets wrong
  try { await globalThis.MalusPartyMap?.syncCovers?.(scene); } catch (e) { console.warn("Malus Travel | covers of", scene.name, e); }
  return t;
}

// ---------- reading the state in words ----------
// miles between world points: by the closest official map with its own printed scale, else the sheet's (Build 2)
const milesOf = (ch, mpp) => (ch?.maps?.length ? G.milesFn(ch.maps, mpp) : (a, b) => (mpp ? G.dist(a, b) * mpp : null));
function scales(scene, st, ch) {
  const mpp = tf(scene)?.mpp ?? ch?.mpp ?? null, wpp = worldPerPx(scene), size = tokenPx(scene) * wpp;
  return { mpp, miles: milesOf(ch, mpp), size, reach: Math.max(mpp ? REACH_MILES / mpp : 0, size), gap: Math.max(mpp ? APART_MILES / mpp : 0, 3 * size) };
}
// world-sized measures when no scene is at hand: a token on the resting map
function worldScales(ch, map) {
  const mpp = ch?.mpp ?? null, [w, h] = map ? (map.kind === "town" ? [map.reach * 2, map.reach * 2] : G.worldSize(map.m)) : [1000, 1000];
  const size = Math.min(w, h) * TOKEN_SHARE;
  return { mpp, miles: milesOf(ch, mpp), size, reach: Math.max(mpp ? REACH_MILES / mpp : 0, size), gap: Math.max(mpp ? APART_MILES / mpp : 0, 3 * size) };
}
const placed = (space, st) => party(space).filter((a) => st.pcs?.[a.id]?.w);

export async function statusLine(space = "campaign") {
  try { await loadChain(); } catch (e) { /* words without miles */ }
  const st = readState(space), pcs = party(space);
  if (!pcs.length) return "Travel maps: no PCs (no player login has a character).";
  const known = pcs.filter((a) => st.pcs?.[a.id]?.w);
  if (!known.length) return `Travel maps: where the PCs are in the world isn't set yet (Scene Maker journey {op: "set"}).`;
  const names = namesOf(st), mpp = chainCache?.mpp ?? null, reach = mpp ? REACH_MILES / mpp : 50, gap = mpp ? APART_MILES / mpp : 200;
  const pts = known.map((a) => st.pcs[a.id].w), miles = milesOf(chainCache, mpp);
  const town = (g) => { const t = townIn(st, known[g[0]].id); return t && g.every((i) => townIn(st, known[i].id)?.id === t.id) ? ` (in ${t.title}: its town map shows them)` : ""; };
  const parts = G.groups(pts, gap).map((g) => `${g.map((i) => first(known[i].name)).join(" and ")} ${g.length > 1 ? "together " : ""}${G.placeWords(G.centroid(g.map((i) => pts[i])), names, { mpp, reach, miles }).words}${town(g)}`);
  const unset = pcs.filter((a) => !st.pcs?.[a.id]?.w).map((a) => first(a.name));
  return `Travel maps: ${parts.join("; ")}${unset.length ? `; not set: ${unset.join(", ")}` : ""}.`;
}

// Where a PC is, for the mail (mail.js, #183): {w, name: the place they are at or null, words}, or null when it is not set.
// who: a PC's name, or "party" (the most of them together).
export async function whereIs(space, who) {
  const ch = await loadChain(), st = readState(space);
  const pc = lc(who) === "party" ? null : pcNamed(space, who);
  const w = pc ? st.pcs?.[pc.id]?.w ?? null : lc(who) === "party" ? (await resolvePoint(space, "party")).w ?? null : null;
  if (!w) return null;
  await ensureNames(st, ch);
  const near = G.placeWords(w, namesOf(st), { mpp: ch.mpp, reach: ch.mpp ? REACH_MILES / ch.mpp : 50, miles: milesOf(ch, ch.mpp) });
  return { w, name: near.at?.name ?? null, words: near.words };
}

export async function where(space = "campaign") {
  const ch = await loadChain(), st = readState(space), pcs = party(space);
  if (await ensureNames(st, ch)) await serial(async () => { const now = readState(space); now.names = st.names; now.namesKey = st.namesKey; await writeState(space, now); });
  const known = placed(space, st), pts = known.map((a) => st.pcs[a.id].w);
  const rest = G.restingMap(ch.maps, pts), sc = worldScales(ch, rest), names = namesOf(st);
  const out = [];
  if (!known.length) out.push(`Where the PCs are isn't set yet. Put them where the story has them: journey {op: "set", who: "party", at: "<place>", why: "..."}.`);
  for (const a of pcs) {
    const s = st.pcs?.[a.id];
    const tw = s?.w ? townWords(space, st, a.id) : null;
    out.push(`- ${first(a.name)} (${playerOf(a)?.name ?? "no player login"}): ${s?.w ? G.placeWords(s.w, names, sc).words : "not set"}${tw ? `; ${tw}` : ""}` +
      `${s?.t ? `, since ${new Date(s.t).toLocaleString()} (${s.by ?? "?"})` : ""}.`);
  }
  if (known.length > 1) {
    const grs = G.groups(pts, sc.gap);
    if (grs.length === 1) out.push(`Together: ${known.map((a) => first(a.name)).join(", ")}.`);
    else for (let i = 1; i < grs.length; i++) out.push(`Apart: ${grs[i].map((k) => first(known[k].name)).join(", ")}, ${G.sayMiles(sc.miles(G.centroid(grs[0].map((k) => pts[k])), G.centroid(grs[i].map((k) => pts[k])))) ?? "some way"} from ${grs[0].map((k) => first(known[k].name)).join(", ")}.`);
  }
  if (known.length) {
    const all = G.mapsHolding(ch.maps, pts).map((m) => m.title);
    out.push(`Maps that show them all, closest first: ${all.join("; ") || "none"}. journey show opens ${rest?.title ?? "none"}.`);
  }
  const vis = (st.places ?? []).filter((p) => p.visited).map((p) => p.name), heard = (st.places ?? []).filter((p) => !p.visited).map((p) => p.name);
  out.push(`Places the party knows: visited ${vis.join(", ") || "none"}; heard of ${heard.join(", ") || "none"}.`);
  const legs = (st.legs ?? []).filter((l) => !(st.trailFrom && (l.t ?? 0) < st.trailFrom));
  out.push(`Trail: ${legs.length} leg${legs.length === 1 ? "" : "s"} drawn (${legs.filter((l) => (l.t ?? 0) >= (st.journeyStart ?? 0)).length} of this journey); journey trail lists them.`);
  out.push(`"Not pinned" names are printed on a map for your eyes: the party may not know them. Miles are straight lines by the closest official map with its own printed scale (else the world sheet's), so rough: the book's days and Stages decide how long a road takes.`);
  if (ch.errors?.length) out.push(`Map ties with a problem: ${ch.errors.join("; ")}.`);
  return out.join("\n");
}

// ---------- the DM's hand: show, set, halt, bring, pin, arrive ----------
// A point in the world from what the DM wrote: a place the party knows, a name printed on a map, [x, y] per cent
// across and down `map`, {between: [A, B], part}, {world: [wx, wy]}, or "party" / "here".
export async function resolvePoint(space, at, { map = null } = {}) {
  const ch = await loadChain(), st = readState(space);
  if (at == null || at === "") return { error: "no place given" };
  if (typeof at === "object" && !Array.isArray(at) && Array.isArray(at.world)) return { w: at.world.map(Number), name: `world point ${at.world.join(", ")}` };
  if (typeof at === "object" && !Array.isArray(at) && at.between) {
    const [A, B] = await Promise.all(at.between.map((x) => resolvePoint(space, x, { map })));
    if (A.error || B.error) return { error: A.error ?? B.error };
    const k = Math.max(0, Math.min(1, Number(at.part ?? 0.5)));
    return { w: G.along(A.w, B.w, k), name: `${Math.round(k * 100)}% of the way from ${A.name} to ${B.name}` };
  }
  if (Array.isArray(at)) {
    const mid = map ?? tf(game.scenes.active)?.map ?? null;
    const m = mid ? (G.findMap(ch.maps, mid).map ?? null) : null;
    if (!m?.m) return { error: `per cent needs map: one of ${ch.maps.map((x) => x.id).join(", ")}` };
    return { w: G.toWorld(m, [Number(at[0]), Number(at[1])]), name: `${at[0]}% across, ${at[1]}% down "${m.title}"` };
  }
  const s = G.fold(at);
  if (["party", "here", "the party"].includes(s)) {
    const pts = placed(space, st).map((a) => st.pcs[a.id].w);
    if (!pts.length) return { error: "where the party is isn't set yet" };
    const grs = G.groups(pts, worldScales(ch, G.restingMap(ch.maps, pts)).gap);
    return { w: G.centroid(grs[0].map((i) => pts[i])), name: "where the party is" };
  }
  await ensureNames(st, ch);
  const lists = [(st.places ?? []).map((p) => ({ name: p.name, w: p.w, known: true })), namesOf(st).filter((x) => !x.known)];
  for (const list of lists) {
    for (const test of [(n) => n === s, (n) => n.startsWith(s), (n) => n.includes(s)]) {
      const hits = list.filter((x) => test(G.fold(x.name)));
      const uniq = [...new Map(hits.map((x) => [G.fold(x.name), x.name])).values()];
      if (uniq.length === 1) return { w: hits[0].w, name: hits[0].name, known: !!hits[0].known };
      if (uniq.length > 1) return { error: `"${at}" could be: ${uniq.slice(0, 8).join("; ")}` };
    }
  }
  return { error: `no place called "${at}" is pinned or printed on the travel maps. Give [x, y] per cent across and down a map (with map), or {between: [A, B], part}` };
}
function whoList(space, who) {
  if (who == null || ["party", "all", "everyone"].includes(lc(who))) return { pcs: party(space) };
  const list = [].concat(who), pcs = [], bad = [];
  for (const n of list) { const a = pcNamed(space, n); if (a) pcs.push(a); else bad.push(n); }
  return bad.length ? { error: `not a PC: ${bad.join(", ")}. PCs: ${party(space).map((a) => first(a.name)).join(", ")}` } : { pcs };
}
async function syncAll(space, opts = {}) { for (const s of mapScenes(space)) await sync(s, opts); }

export async function show(space = "campaign", { map = null } = {}) {
  const ch = await loadChain(), st = readState(space);
  const pts = placed(space, st).map((a) => st.pcs[a.id].w);
  let m = null;
  if (map) { const r = G.findMap(ch.maps, map); if (!r.map) return { error: r.error ?? `"${map}" could be: ${r.choices.join("; ")}` }; m = r.map; }
  else m = G.restingMap(ch.maps, pts);      // a book town's map when every PC is in that town (R1-3)
  if (!m) return { error: pts.length ? "no travel map holds the party" : "unset" };
  const before = !!(await sceneForMap(m.id, space));
  const scene = await sceneForMap(m.id, space, { make: true });
  if (!scene) return { error: `the map ${m.id} could not be made (its pack or picture is missing?)` };
  await sync(scene);
  return { scene, map: m, made: !before };
}
export function describeScene(scene) {
  if (isTown(scene)) return describeTown(scene);
  const space = spaceOf(scene), st = readState(space), sc = scales(scene, st, chainCache), names = namesOf(st);
  const on = party(space).filter((a) => scene.tokens.some((t) => t.actorId === a.id && !t.hidden));
  const off = party(space).filter((a) => st.pcs?.[a.id]?.w && !on.includes(a));
  const unset = party(space).filter((a) => !st.pcs?.[a.id]?.w);
  const pins = (st.places ?? []).filter((p) => worldToScene(scene, p.w)?.inside);
  return [`Tokens: ${on.map((a) => `${first(a.name)} ${G.placeWords(st.pcs[a.id].w, names, sc).words}`).join("; ") || "none on this map"}.` +
    (off.length ? ` Off this map: ${off.map((a) => first(a.name)).join(", ")}.` : "") + (unset.length ? ` Not set yet: ${unset.map((a) => first(a.name)).join(", ")} (journey set).` : ""),
    `Pins: ${pins.map((p) => `${p.name}${p.visited ? "" : " (heard of)"}`).join(", ") || "none yet"}. Players drag their own tokens; a drop reaches you as a travel line in the digest.`].join("\n");
}

export async function set(space, { who = "party", at, why, map = null } = {}) {
  if (!String(why ?? "").trim()) return "set needs why: what in the story put them there (the first placement, a correction, being carried off).";
  const w = whoList(space, who); if (w.error) return w.error;
  const p = await resolvePoint(space, at, { map }); if (p.error) return p.error;
  await serial(async () => {
    const st = readState(space);
    for (const a of w.pcs) st.pcs[a.id] = { w: p.w.map((v) => Math.round(v)), t: Date.now(), by: `the DM (set: ${String(why).trim()})` };
    await writeState(space, st);
  });
  await syncAll(space);
  return `Set ${w.pcs.map((a) => first(a.name)).join(", ")} at ${p.name} (${String(why).trim()}). No digest line: this is your hand, not a player's.`;
}

// everyone whose own last leg ends with the latest one: they travelled together (halt and route with no who)
function travelledTogether(space, st, ch) {
  const legs = st.legs ?? [], last = legs[legs.length - 1];
  if (!last) return null;
  const gap = worldScales(ch, G.restingMap(ch.maps, [last.to])).gap;
  return party(space).filter((a) => { const l = [...legs].reverse().find((x) => x.pc === a.id); return l && G.dist(l.to, last.to) <= gap; });
}
export async function halt(space, { who = null, at } = {}) {
  const ch = await loadChain(), mi = milesOf(ch, ch.mpp);
  let out = [];
  const r = await serial(async () => {
    const st = readState(space), legs = st.legs ?? [];
    let pcs;
    if (who == null) { pcs = travelledTogether(space, st, ch); if (!pcs) return "No leg to stop on: nobody has dropped a token yet."; }
    else { const w = whoList(space, who); if (w.error) return w.error; pcs = w.pcs; }
    const opt = typeof at === "number" ? { part: at } : (typeof at === "object" && at && !Array.isArray(at) && at.miles != null) ? { miles: Number(at.miles) }
      : (typeof at === "string" && /^\s*\d+(\.\d+)?\s*(mi|miles?)\s*$/i.test(at)) ? { miles: parseFloat(at) } : null;
    let target = null;
    if (!opt) { const p = await resolvePoint(space, at); if (p.error) return p.error; target = p; }
    for (const a of pcs) {
      const leg = [...legs].reverse().find((x) => x.pc === a.id);
      if (!leg) { out.push(`${first(a.name)}: no leg of their own to stop on`); continue; }
      let h;
      const path = G.pathOf(leg);
      if (opt) h = G.haltPoint(leg, { ...opt, mpp: ch.mpp, milesFn: mi });
      else {
        const pr = G.projectPath(target.w, path);
        const tol = Math.max(ch.mpp ? 3 / ch.mpp : 0, G.pathLength(path) * 0.1);
        h = pr.raw > 1.0001 ? { error: `${target.name} is past the end of the leg` } : pr.raw < -0.0001 || pr.off > tol ? { error: `${target.name} is not on that leg` } : { w: pr.at, part: pr.t, i: pr.i };
      }
      if (h.error) { out.push(`${first(a.name)}: ${h.error}`); continue; }
      Object.assign(leg, G.haltedLeg(leg, h.w.map((v) => Math.round(v)), h.i ?? 0));
      const { town, ...was } = st.pcs[a.id] ?? {};
      st.pcs[a.id] = { ...was, w: leg.to, t: Date.now(), by: "the DM (halt)" };
      out.push(`${first(a.name)} stopped ${Math.round(h.part * 100)}% of the way (${G.sayMiles(G.pathLength(G.pathOf(leg), (p, q) => mi(p, q) ?? 0)) ?? "?"} from the start)`);
    }
    await writeState(space, st);
    return null;
  });
  if (typeof r === "string") return r;
  await syncAll(space);
  return `${out.join("; ")}. Tokens put back on their own lines; no digest line.`;
}

export async function bring(space, { who, to = "party" } = {}) {
  const w = whoList(space, who); if (w.error) return w.error;
  if (who == null || ["party", "all", "everyone"].includes(lc(who))) return "bring needs who: the PC whose player said they go along.";
  const ch = await loadChain();
  let p;
  const tgt = typeof to === "string" ? pcNamed(space, to) : null;
  const st0 = readState(space);
  if (tgt) { const s = st0.pcs?.[tgt.id]; if (!s?.w) return `${first(tgt.name)}'s place isn't set.`; p = { w: s.w, name: `${first(tgt.name)}` }; }
  else if (["party", "others", "the others", "the party"].includes(lc(to))) {
    const rest = party(space).filter((a) => !w.pcs.includes(a) && st0.pcs?.[a.id]?.w);
    if (!rest.length) return "Nobody else has a place to be brought to.";
    const pts = rest.map((a) => st0.pcs[a.id].w), grs = G.groups(pts, worldScales(ch, G.restingMap(ch.maps, pts)).gap);
    p = { w: G.centroid(grs[0].map((i) => pts[i])), name: grs[0].map((i) => first(rest[i].name)).join(" and ") };
  } else { p = await resolvePoint(space, to); if (p.error) return p.error; }
  await serial(async () => {
    const st = readState(space);
    for (const a of w.pcs) {
      const from = st.pcs?.[a.id]?.w;
      const to_ = p.w.map((v) => Math.round(v));
      if (from) st.legs = [...(st.legs ?? []), { id: foundry.utils.randomID(), pc: a.id, name: a.name, from, to: to_, t: Date.now(), by: "the DM (bring)", kind: "bring" }].slice(-LEGS_KEPT);
      st.pcs[a.id] = { w: to_, t: Date.now(), by: "the DM (bring)" };
    }
    await writeState(space, st);
  });
  await syncAll(space);
  return `Brought ${w.pcs.map((a) => first(a.name)).join(", ")} to ${p.name}. No digest line.`;
}

export async function pin(space, { name, at = null, note = null, visited = false, map = null } = {}) {
  name = String(name ?? "").trim();
  if (!name) return "pin needs name (and at, unless the name is printed on a map)";
  const p = await resolvePoint(space, at ?? name, { map });
  if (p.error) return p.error;
  const j = await ensureJournal(space);
  let page = j.pages.find((x) => G.fold(x.name) === G.fold(name));
  const text = { content: note ? `<p>${esc(note)}</p>` : "" };
  if (!page) [page] = await j.createEmbeddedDocuments("JournalEntryPage", [{ name, type: "text", text }]);
  else if (note) await page.update({ text });
  let was = null;
  await serial(async () => {
    const st = readState(space);
    was = st.places.find((x) => G.fold(x.name) === G.fold(name)) ?? null;
    const rec = { name, w: p.w.map((v) => Math.round(v)), visited: !!visited || !!was?.visited, page: page.id, t: Date.now() };
    st.places = [...st.places.filter((x) => x !== was && G.fold(x.name) !== G.fold(name)), rec];
    await writeState(space, st);
  });
  await syncAll(space);
  return `${was ? "Moved pin" : "Pinned"} "${name}"${visited || was?.visited ? " (visited)" : " (heard of)"} at ${p.name}${note ? ` ("${note}")` : ""}. Players can open its page in "${JOURNAL(space)}".`;
}

// The party arrives somewhere: that place is marked visited (R1, "tokens for places we've visited").
export async function arrive(space, { place = null, note = null } = {}) {
  const ch = await loadChain(), st = readState(space);
  await ensureNames(st, ch);
  const pts = placed(space, st).map((a) => st.pcs[a.id].w);
  if (!pts.length) return null;
  const rest = G.restingMap(ch.maps, pts), sc = worldScales(ch, rest);
  const grs = G.groups(pts, sc.gap), here = G.centroid(grs[0].map((i) => pts[i]));
  const names = namesOf(st);
  // standing there shows what the party's map got wrong there (#188)
  try { await globalThis.MalusPartyMap?.arrived?.(space, pts, sc.reach); } catch (e) { console.warn("Malus Travel | the party's map", e); }
  let name = place ? String(place).trim() : null, w = here;
  const near = G.placeWords(here, names, sc);
  if (name) {
    const pinned = st.places.find((x) => G.fold(x.name) === G.fold(name));
    // a name printed on the maps is where the map prints it (the nearest, if several maps print it)
    const printed = names.filter((x) => !x.known && G.fold(x.name) === G.fold(name)).sort((p, q) => G.dist(p.w, here) - G.dist(q.w, here))[0];
    if (pinned) w = pinned.w;
    else if (printed) w = printed.w;
    else if (!G.pinNeeded(st.places, here, 3 * sc.size)) {
      await serial(async () => { const now = readState(space); now.journeyStart = Date.now(); await writeState(space, now); });
      return `"${name}" is beside a place already marked visited: no new pin.`;
    }
  } else if (near.at) { name = near.at.name; w = names.find((x) => x.name === name)?.w ?? here; }
  else return null;
  const r = await pin(space, { name, at: { world: w }, note, visited: true });
  await serial(async () => { const now = readState(space); now.journeyStart = Date.now(); await writeState(space, now); });
  const off = G.dist(w, here);
  return off > sc.gap ? `${r} The party's tokens stand ${G.sayMiles(off * (ch.mpp ?? 0)) ?? "some way"} from it: journey set them there if that is where the party is.` : r;
}

// ---------- the route and the trail (R1-5) ----------
// route: the DM redraws a PC's last leg through the towns the road passed (in order). No token moves; the leg's dots
// follow the road's bends, halt counts along it, and the answer gives the longer miles.
export async function route(space, { who = null, via = [] } = {}) {
  const list = [].concat(via ?? []).filter((x) => x != null && String(x).trim() !== "");
  if (!list.length) return `route needs via: the towns the road passed, in order (via: ["<town>", "<town>"]). It redraws the last leg through them.`;
  const ch = await loadChain(), mi = milesOf(ch, ch.mpp), m0 = (p, q) => mi(p, q) ?? 0;
  const pts = [];
  for (const v of list) { const p = await resolvePoint(space, v); if (p.error) return p.error; pts.push(p); }
  const out = [];
  const r = await serial(async () => {
    const st = readState(space), legs = st.legs ?? [], names = namesOf(st);
    let pcs;
    if (who == null) { pcs = travelledTogether(space, st, ch); if (!pcs) return "No leg to redraw: nobody has dropped a token yet."; }
    else { const w = whoList(space, who); if (w.error) return w.error; pcs = w.pcs; }
    for (const a of pcs) {
      const leg = [...legs].reverse().find((x) => x.pc === a.id);
      if (!leg) { out.push(`${first(a.name)}: no leg of their own to redraw`); continue; }
      const sc = worldScales(ch, G.legMap(ch.maps, leg.from, leg.to)), straight = m0(leg.from, leg.to);
      leg.via = pts.map((p) => p.w.map((v) => Math.round(v)));
      const long = G.pathLength(G.pathOf(leg), m0);
      out.push(`${first(a.name)}: ${G.shortPlace(leg.from, names, sc)} to ${G.shortPlace(leg.to, names, sc)} by way of ${pts.map((p) => p.name).join(", ")}, ` +
        `${G.sayMiles(long) ?? "some way"} that way (${G.sayMiles(straight) ?? "?"} straight)${straight && long > straight * 3 ? ". That is a long way round: check the names" : ""}`);
    }
    await writeState(space, st);
    return null;
  });
  if (typeof r === "string") return r;
  for (const s of travelScenes(space)) await syncLegs(s, readState(space));
  return `${out.join("; ")}. No token moved and no digest line. Miles are straight stretches between those towns, so a road is longer still; the book's days and Stages decide how long it takes.`;
}
// trail: {clear: true} hides every leg drawn so far (kept in the state); {show: true} draws them all again; {} lists
// each PC's last legs in words.
export async function trail(space, { clear = false, show = false } = {}) {
  if (clear || show) {
    await serial(async () => { const st = readState(space); st.trailFrom = clear ? Date.now() : 0; await writeState(space, st); });
    for (const s of travelScenes(space)) await syncLegs(s, readState(space));
    return clear ? "Trail cleared: the legs drawn so far are hidden on every travel map (still kept; trail {show: true} brings them back). New drops draw new legs."
      : "Trail shown: every kept leg is drawn again.";
  }
  const ch = await loadChain(), st = readState(space), names = namesOf(st), m0 = ((mi) => (p, q) => mi(p, q) ?? 0)(milesOf(ch, ch.mpp));
  const legs = (st.legs ?? []).filter((l) => !(st.trailFrom && (l.t ?? 0) < st.trailFrom));
  if (!legs.length) return `No legs drawn${st.trailFrom ? " since the trail was cleared" : " yet"}.`;
  const lines = [];
  for (const a of party(space)) {
    const mine = legs.filter((l) => l.pc === a.id).slice(-5);
    if (!mine.length) continue;
    lines.push(`- ${first(a.name)}: ` + mine.map((l) => {
      const sc = worldScales(ch, G.legMap(ch.maps, l.from, l.to));
      return `${G.shortPlace(l.from, names, sc)} to ${G.shortPlace(l.to, names, sc)}${l.via?.length ? " (routed)" : ""}, ${G.sayMiles(G.pathLength(G.pathOf(l), m0)) ?? "?"}` +
        `${l.halted ? ", stopped on the way" : ""} (${l.kind === "drag" ? `dropped by ${l.by}` : l.by})${(l.t ?? 0) >= (st.journeyStart ?? 0) ? "" : " [older]"}`;
    }).join("; "));
  }
  return [`The trail (the last legs per PC; [older] = before the last arrival, drawn fainter):`, ...lines].join("\n");
}

// ---------- town maps (R2-3) ----------
// the town (a map of the chain) a PC's world point is in, if any
function townIn(st, id) {
  const w = st.pcs?.[id]?.w;
  return w ? (chainCache?.maps ?? []).find((m) => m.kind === "town" && inTown(m, w)) ?? null : null;
}
// the places on a town map, in scene px: its pins (the party knows them) and the names printed on it (the DM's eyes)
function townNames(scene) {
  const f = scene.getFlag("world", FLAG) ?? {};
  return [...(f.pins ?? []).map((p) => ({ name: p.name, w: [p.x, p.y], known: true })),
    ...(f.gazetteer ?? []).map((g) => ({ name: g.name, w: [g.x, g.y], known: false }))];
}
// a town map's yards per scene px when its scale is the module's own (the Scene Maker's scaleOk), else null
function townYards(scene) {
  if (!scene.getFlag("world", FLAG)?.scaleOk) return null;
  const per = (Number(scene.grid?.distance) || 0) / (Number(scene.grid?.size) || dims(scene).size || 1), u = lc(scene.grid?.units);
  const k = /^(yd|yard)/.test(u) ? 1 : /^(ft|feet|foot)/.test(u) ? 1 / 3 : /^(m|metres?|meters?)$/.test(u) ? 1.0936 : /^(mi|mile)/.test(u) ? 1760 : null;
  return per && k ? per * k : null;
}
const sayYards = (y) => (y == null ? null : y < 15 ? "a few yards" : y < 1760 ? `about ${Math.round(y / 10) * 10} yards` : G.sayMiles(y / 1760));
function townScales(scene) {
  const size = tokenPx(scene), ypp = townYards(scene);
  return { size, ypp, reach: size * 1.5, gap: size * 3, say: (a, b) => sayYards(ypp ? G.dist(a, b) * ypp : null) };
}
function townWords(space, st, id) {
  const t = townIn(st, id);
  if (!t) return null;
  const scene = townScenes(space).find((s) => tf(s).map === t.id), s = st.pcs[id];
  if (!scene || s.town?.map !== t.id) return `in ${t.title}${scene ? " (at the way in on its town map)" : ""}`;
  const p = spotOf(scene, s);
  return `in ${t.title}, ${G.placeWords([p.x, p.y], townNames(scene), townScales(scene)).words} on its town map`;
}
export function describeTown(scene) {
  const space = spaceOf(scene), st = readState(space), t = tf(scene), sc = townScales(scene), names = townNames(scene);
  const pcs = party(space), inn = pcs.filter((a) => inTown(t, st.pcs?.[a.id]?.w));
  const out = pcs.filter((a) => st.pcs?.[a.id]?.w && !inn.includes(a)), unset = pcs.filter((a) => !st.pcs?.[a.id]?.w);
  const words = (a) => { const p = spotOf(scene, st.pcs[a.id]); return p.own ? G.placeWords([p.x, p.y], names, sc).words : "at the way in"; };
  const ws = worldScales(chainCache, null);
  return [`In ${t.title}: ${inn.map((a) => `${first(a.name)} ${words(a)}`).join("; ") || "nobody, by the travel maps"}.` +
    (out.length ? ` Not in the town by the travel maps: ${out.map((a) => `${first(a.name)} (${G.shortPlace(st.pcs[a.id].w, namesOf(st), ws)})`).join(", ")}; if the story has them here: town {op: "set", place: "${t.title}", who, why}.` : "") +
    (unset.length ? ` Not set yet: ${unset.map((a) => first(a.name)).join(", ")}.` : ""),
    `A town map: players drag their own tokens to the street or place they head for (no road and no Stages inside a town); a drop reaches you as a travel line in the digest. ` +
    `${sc.ypp ? "Distances in yards by this map's scale." : "This map has no scale: no distances."} Pins here are the town's own (town pin).`].join("\n");
}
// town set: the DM puts PCs in a town where the story has them (arriving, a correction): at a pin, a printed name or
// [x, y] per cent of the town map, else the way in. A PC outside the town comes to its world point. No digest line.
export async function townSet(space, { map: mapId, who = "party", at = null, why } = {}) {
  if (!String(why ?? "").trim()) return "set needs why: what in the story put them there (arriving, a correction).";
  const w = whoList(space, who); if (w.error) return w.error;
  const scene = await sceneForMap(mapId, space);
  if (!scene || !isTown(scene)) return `"${mapId}" has no town map tied to the travel maps in the ${space} yet: town {op: "open"} first.`;
  const t = tf(scene), r = rectOf(scene);
  let u = null, name = "the way in";
  if (Array.isArray(at)) { u = [Number(at[0]), Number(at[1])]; name = `${at[0]}% across, ${at[1]}% down`; }
  else if (at != null && String(at).trim()) {
    const list = townNames(scene), f = G.fold(at);
    let hit = null;
    for (const test of [(n) => n === f, (n) => n.startsWith(f), (n) => n.includes(f)]) {
      const hits = list.filter((x) => test(G.fold(x.name))), uniq = [...new Set(hits.map((x) => x.name))];
      if (uniq.length > 1) return `"${at}" could be: ${uniq.slice(0, 8).join("; ")}`;
      if (hits.length) { hit = hits[0]; break; }
    }
    if (!hit) return `No pin or printed name "${at}" on the ${t.title} map. Names: ${list.slice(0, 12).map((x) => x.name).join(", ")}${list.length > 12 ? ", ..." : ""}; or give [x, y] per cent.`;
    u = [Math.round((hit.w[0] - r.x) / r.w * 1000) / 10, Math.round((hit.w[1] - r.y) / r.h * 1000) / 10]; name = hit.name;
  }
  await serial(async () => {
    const st = readState(space);
    for (const a of w.pcs) {
      const s = st.pcs[a.id] ?? {}, here = inTown(t, s.w);
      st.pcs[a.id] = { ...s, w: here ? s.w : t.at.map((v) => Math.round(v)), t: Date.now(), by: `the DM (town set: ${String(why).trim()})`,
        town: u ? { map: t.map, u } : here && s.town?.map === t.map ? s.town : null };
    }
    await writeState(space, st);
  });
  await syncAll(space);
  return `Set ${w.pcs.map((a) => first(a.name)).join(", ")} in ${t.title} at ${name} (${String(why).trim()}). No digest line: this is your hand, not a player's.`;
}
// a PC's token dropped on a town map: only their spot in the town moves (no leg, no road)
async function townDragged(scene, td, actor, user, space) {
  const st = readState(space), t = tf(scene), r = rectOf(scene), sc = townScales(scene), names = townNames(scene);
  const c = centreOf(td), u = [Math.round((c.x - r.x) / r.w * 1000) / 10, Math.round((c.y - r.y) / r.h * 1000) / 10];
  const s = st.pcs?.[actor.id] ?? {}, here = inTown(t, s.w);
  const was = here ? spotOf(scene, s) : null;
  if (was && G.dist([was.x, was.y], [c.x, c.y]) < sc.size * 0.3) return null;           // a nudge
  st.pcs[actor.id] = { ...s, w: here ? s.w : t.at.map((v) => Math.round(v)), t: Date.now(), by: user?.name ?? "?", map: t.map, town: { map: t.map, u } };
  await writeState(space, st);
  if (!here) for (const x of travelScenes(space)) if (x.tokens.some((k) => k.actorId === actor.id)) await syncTokens(x, st, space, { only: [actor.id] });
  const word = (p, own) => (own ? G.placeWords(p, names, sc) : { words: "at the way in" });
  const others = party(space).filter((a) => a.id !== actor.id && inTown(t, st.pcs?.[a.id]?.w));
  const spots = others.map((a) => spotOf(scene, st.pcs[a.id])), pts = spots.map((p) => [p.x, p.y]);
  const apart = G.apart([c.x, c.y], pts, sc.gap);
  const still = apart ? G.groups(pts, sc.gap).map((g) => ({ who: g.map((i) => first(others[i].name)), at: word(pts[g[0]], spots[g[0]].own).words.replace(/^at /, "") })) : null;
  const active = game.scenes.active;
  const ev = { kind: "travel", town: true, mode: space === "sandbox" ? "tutorial" : "campaign", scene: scene.name, map: t.title ?? scene.name,
    token: actor.name, pc: first(actor.name), actorId: actor.id, by: user?.name ?? "?", gm: !!user?.isGM, asPlayer: !!user?.isGM && gmPC()?.id === actor.id,
    at: word([c.x, c.y], true).words, from: was ? word([was.x, was.y], was.own).words.replace(/^at /, "") : null,
    miles: null, dir: was ? G.compass([was.x, was.y], [c.x, c.y]) : null,
    fromW: was && sc.ypp ? [Math.round(was.x), Math.round(was.y)] : null, toW: [Math.round(c.x), Math.round(c.y)], mpp: sc.ypp ? sc.ypp / 1760 : null,
    still, apart, table: active && active.id !== scene.id ? active.name : null, fight: !!game.combats?.find?.((x) => isFight(x)), offMap: false };
  globalThis.DMHelperWatch?.travel?.(ev);
  return ev;
}

// ---------- the drag ----------
function preMove(td, changes, opts) {
  if (!("x" in changes || "y" in changes) || !(isTravel(td.parent) || isTown(td.parent))) return;
  opts.animate = false;                                     // a drag across a province must not crawl
  opts.animation = { ...(opts.animation ?? {}), duration: 0 };
}
export async function onDrag(td, changes, opts = {}, userId) {
  if (!("x" in changes || "y" in changes) || opts?.malusTravel) return null;
  const scene = td.parent;
  if (!(isTravel(scene) || isTown(scene)) || !ours(scene) || !game.user.isGM || !(tableGM() || opts?.malusTravelTest)) return null;
  const user = game.users.get(userId);
  if (user?.name === "Claude" && !isTest() && !opts?.malusTravelTest) return null;
  const space = spaceOf(scene), actor = td.actor;
  if (!actor || !party(space).some((a) => a.id === actor.id)) return null;
  return await serial(() => (isTown(scene) ? townDragged : dragged)(scene, td, actor, user, space));
}
async function dragged(scene, td, actor, user, space) {
  const st = readState(space), sc = scales(scene, st, chainCache), t = tf(scene);
  const c0 = centreOf(td), r0 = rectOf(scene);
  if (G.inHole(chainMap(scene), [(c0.x - r0.x) / r0.w * 100, (c0.y - r0.y) / r0.h * 100])) {   // dropped on an inset: back it goes
    await syncTokens(scene, st, space, { only: [actor.id], fanned: false });
    return null;
  }
  const w = sceneToWorld(scene, c0).map((v) => Math.round(v));
  const old = st.pcs?.[actor.id]?.w ?? null;
  if (old && G.dist(old, w) < sc.size * 0.3) return null;                // a nudge, not a journey
  const now = Date.now();
  st.pcs[actor.id] = { w, t: now, by: user?.name ?? "?", map: t.map };
  const leg = old ? { id: foundry.utils.randomID(), pc: actor.id, name: actor.name, from: old, to: w, t: now, by: user?.name ?? "?", kind: "drag", map: t.map } : null;
  if (leg) st.legs = [...(st.legs ?? []), leg].slice(-LEGS_KEPT);
  await writeState(space, st);
  const q = worldToScene(scene, w);
  if (q && !q.inside) await syncTokens(scene, st, space, { only: [actor.id], fanned: false });   // off this map: parked, hidden
  for (const s of travelScenes(space)) {
    if (s.id !== scene.id && s.tokens.some((x) => x.actorId === actor.id)) await syncTokens(s, st, space, { only: [actor.id] });
    if (leg) await syncLegs(s, st, { only: [leg.id] });
  }
  // a town map shows the PC when the drop brings them into that town, and hides them when it takes them out
  for (const s of townScenes(space)) if (s.tokens.some((x) => x.actorId === actor.id) || inTown(tf(s), w)) await syncTokens(s, st, space, { only: [actor.id] });
  let bad = null;      // what the party's map gets wrong on this scene (#188), for the drop's words
  try { bad = await globalThis.MalusPartyMap?.dropPlan?.(scene) ?? null; } catch (e) { bad = null; }
  const ev = dragEvent({ scene, actor, user, st, w, old, sc, space, bad });
  globalThis.DMHelperWatch?.travel?.(ev);
  // a drop that ends at a town brings the DM its money card, once a stay (#215 Build 2, market.js); never in the travel test's own run
  try { if (!testOn()) await globalThis.MalusMarket?.dropped?.(space, ev); } catch (e) { console.warn("Malus Travel | the town's card", e); }
  return ev;
}
function dragEvent({ scene, actor, user, st, w, old, sc, space, bad = null }) {
  const names = namesOf(st), t = tf(scene);
  const others = party(space).filter((a) => a.id !== actor.id && st.pcs?.[a.id]?.w);
  const pts = others.map((a) => st.pcs[a.id].w);
  const apart = G.apart(w, pts, sc.gap);
  const still = apart && others.length ? G.groups(pts, sc.gap).map((g) => ({ who: g.map((i) => first(others[i].name)), at: G.shortPlace(G.centroid(g.map((i) => pts[i])), names, sc) })) : null;
  const active = game.scenes.active, miles = old ? sc.miles(old, w) : null;
  return { kind: "travel", place: G.placeWords(w, names, sc).at?.name ?? null, mode: space === "sandbox" ? "tutorial" : "campaign", scene: scene.name, map: t.title ?? scene.name,
    token: actor.name, pc: first(actor.name), actorId: actor.id, by: user?.name ?? "?", gm: !!user?.isGM,
    asPlayer: !!user?.isGM && gmPC()?.id === actor.id,
    at: bad ? globalThis.MalusPartyMap.dropWords(bad, w, G.placeWords(w, names, sc), sc.reach) : G.placeWords(w, names, sc).words, from: old ? G.shortPlace(old, names, sc) : null,
    // miles by the closest official map with its own scale; mpp is what the digest multiplies the world stretch by
    miles: miles != null ? Math.round(miles * 10) / 10 : null, dir: old ? G.compass(old, w) : null,
    fromW: old, toW: w, mpp: old && miles != null && G.dist(old, w) > 0 ? miles / G.dist(old, w) : sc.mpp, mppSheet: sc.mpp,
    still, apart, table: active && active.id !== scene.id ? active.name : null,
    fight: !!game.combats?.find?.((c) => isFight(c)), offMap: !worldToScene(scene, w)?.inside };
}

// A pin the GM drags on a travel map moves the place in the world (R2-4: a campaign's own place, set by eye).
async function onNote(note, changes, opts, userId) {
  if (!("x" in changes || "y" in changes) || opts?.malusTravel || !tableGM()) return;
  const scene = note.parent, key = note.flags?.world?.travel?.place;
  if (!key || !isTravel(scene) || !ours(scene)) return;
  const space = spaceOf(scene);
  await serial(async () => {
    const st = readState(space), pl = st.places.find((x) => G.fold(x.name) === key);
    if (!pl) return;
    pl.w = sceneToWorld(scene, { x: note.x, y: note.y }).map((v) => Math.round(v));
    pl.t = Date.now();
    await writeState(space, st);
  });
  for (const s of travelScenes(space)) await syncPins(s, readState(space), space);
}

// /map from a player's window: the table GM makes a travel scene nobody has opened yet (map-command.js asks)
async function onSocket(msg) {
  const q = msg?.malusTravel;
  if (!q?.make || !game.user.isGM || !(tableGM() || q.test)) return null;
  let scene = null, error = null;
  try { scene = await sceneForMap(q.make, q.space ?? "campaign", { make: true }); if (scene) await sync(scene); else error = "that map could not be made"; }
  catch (e) { error = String(e?.message ?? e); }
  const reply = { id: q.id, to: q.from, scene: scene?.id ?? null, error };
  if (!q.test) game.socket.emit(CH, { malusTravelMade: reply });
  return reply;
}

export function initTravel() {
  globalThis.MalusTravel = {
    loadChain, party, readState, statusLine, where, whereIs, show, describeScene, set, halt, bring, pin, arrive, resolvePoint,
    route, trail, townSet, describeTown, townScenes, mapScenes, isTown, placesJournal,
    sync, syncAll, sceneForMap, travelScenes, adopt, onDrag, sceneToWorld, worldToScene, isTravel, spaceOf,
    test(minutes = 10) { testUntil = Date.now() + minutes * 60000; return `travel test switch on for ${minutes} min`; },
    // the build test's run: {id, prefix, minutes}; null ends it. Only the hidden Claude login's build test calls this.
    testRun(run) {
      testRun = run ? { id: String(run.id), prefix: String(run.prefix ?? "zz Travel test: "), until: Date.now() + (Number(run.minutes) || 20) * 60000 } : null;
      chainCache = null;
      return testRun ? `travel test run ${testRun.id} on` : "travel test run off";
    },
    get testing() { return testOn() ? testRun.id : null; },
    answerMake: (q) => onSocket({ malusTravel: { ...q, test: true } }),
    tokenPx, scales: (scene) => scales(scene, readState(spaceOf(scene)), chainCache),
    geo: G,
  };
  Hooks.on("preUpdateToken", preMove);
  if (!game.user.isGM) return;
  Hooks.on("updateToken", (td, changes, opts, userId) => { onDrag(td, changes, opts, userId).catch((e) => console.error("Malus Travel | drag", e)); });
  Hooks.on("updateNote", (n, changes, opts, userId) => { onNote(n, changes, opts, userId).catch((e) => console.error("Malus Travel | pin", e)); });
  game.socket.on(CH, (msg) => { onSocket(msg).catch((e) => console.error("Malus Travel | socket", e)); });
  console.log("Malus DM | travel ready");
}
