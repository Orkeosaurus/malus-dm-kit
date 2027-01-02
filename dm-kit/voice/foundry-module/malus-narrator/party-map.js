// Malus Narrator: the table sees what the party's map says (bad maps #188, 2027-01-01, thread "Build maps that can be wrong").
// Brief: project-files/briefs/bad-maps.md (Dustin's "recc" of 2027-01-01). The rules and the dice: party-map-engine.js.
//   - The party's map is kept with the travel state (flags world.travel.partyMap on the space's "Places you've been"
//     journal): {seed, base, regions: {<map id>: {grade, t}}, right: [<folded name>], told}.
//   - On every travel scene the wrong spots get COVERS, drawings laid over the same picture: a patch in the colour of
//     the map's own paper over a small place, its name written somewhere else, a road in ink where there is none.
//     No picture is changed or stored. The same scene serves the table and /map; a map piece cut for a paper takes
//     the same covers (paintPiece, called by handouts.js).
//   - A Gamemaster window never draws a cover: the DM's window shows the true map. What is wrong reaches the DM in
//     words (journey show, journey {op: "map"}, a drop's line).
//   - The table's switch "The party's map can be wrong" (world setting partyMapWrong) starts OFF: with it off nothing
//     is covered and no line changes; the DM's map and correct ops still keep the state.
// Covers are made and kept in the table's Gamemaster window (travel.js sync calls syncCovers). Nothing is deleted: a
// cover no longer wanted is hidden and taken again when the same spot is wrong again.
// GENERIC: no campaign, place or PC name lives here (the cities of the Old World are data: dm-helper/party-map.json).
import * as E from "./party-map-engine.js";
import * as G from "./travel-geo.js";
import { readState, changeState, tf, loadChain, travelScenes, worldToScene, rectOf, onLevel, spaceOf } from "./travel.js";
import { tableGM } from "./table.js";   // which window acts as the table (#135)

const MOD = "malus-narrator", KEY = "partyMapWrong";
const g = () => globalThis.game;
const BASE = () => `worlds/${g().world.id}/dm-helper`;
const tagOf = (d) => d?.flags?.world?.travel?.cover ?? null;
const hex = (n) => `#${n.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
let asPlayers = false;         // the build test's look: this Gamemaster window draws the covers as a player's does

export const on = () => { try { return !!g().settings.get(MOD, KEY); } catch (e) { return false; } };

// ---------- the data (cities, names that are no settlement, how a cover looks) ----------
let dataCache = null;
export async function loadData(force = false) {
  if (dataCache && !force && Date.now() - dataCache.t < 30000) return dataCache;
  let d = null;
  try { const r = await fetch(`${BASE()}/party-map.json?t=${Date.now()}`, { cache: "no-store" }); d = r.ok ? await r.json() : null; } catch (e) { d = null; }
  dataCache = { big: d?.big ?? [], never: d?.never ?? [], look: d?.look ?? {}, missing: !d, t: Date.now() };
  return dataCache;
}
const lookOf = (data, mapId) => ({ w: 2.6, h: 1.3, dx: 0, dy: 0, over: 1.2, emblem: 1.2, mottle: 0.45, aspect: 1, banner: null, layers: [[1, 0.9]], paper: "#cdbb8f", ink: "#2a1a0e", roadInk: null, font: "MalusHandRough", fontPct: 0.75, road: 0.1, roadAlpha: 0.7,
  ...(data.look?.default ?? {}), ...(data.look?.maps?.[mapId] ?? {}) });

// ---------- what is wrong on one travel map ----------
// The party's map state with its dice; the dice are thrown once, the first time they are needed, and kept.
async function partyMap(space, { make = true } = {}) {
  const st = readState(space);
  if (st.partyMap?.seed) return E.clean(st.partyMap);
  if (!make) return null;
  return await changeState(space, (now) => { now.partyMap = E.clean(now.partyMap, { seed: now.partyMap?.seed ?? E.newSeed() }); return E.clean(now.partyMap); });
}
// Everything wrong on the map `map` of the chain, in world points. Names come from the map's own printed names
// (travel.js reads them off its pack scene): a map whose names are not known (a cut of the world sheet, a map
// shipped as a picture only) cannot be covered and shows as printed.
// The places read off a map's picture by eye (build-test/bad-maps/map-places.mjs keeps them in a world setting: they
// are the map's own content and stay in the world): [{name, e: [x, y], b: [x, y, w], town?}] in per cent of the picture.
export const readPlaces = (mapId) => { try { const v = g().settings.get(MOD, "partyMapPlaces")?.[mapId]; return Array.isArray(v) ? v : []; } catch (e) { return []; } };
function planOf(map, st, ch, data, pm) {
  const read = readPlaces(map.id).filter((x) => x?.name && Array.isArray(x.e)).map((x) => ({ name: x.name, w: G.toWorld(map, x.e).map(Math.round), box: { e: x.e, b: x.b ?? null }, town: !!x.town }));
  const got = new Set(read.map((x) => E.fold(x.name)));
  const names = [...read, ...(st.names?.[map.id] ?? []).map(([name, wx, wy]) => ({ name, w: [wx, wy] })).filter((n) => !got.has(E.fold(n.name)))].filter((n) => G.holds(map, n.w));
  const e = (ch.cat ?? []).find((x) => x.id === map.id);
  const big = new Set([...read.filter((x) => x.town).map((x) => x.name), ...data.big, ...(ch.sheetNames ?? []).map((n) => n[0]), ...ch.maps.filter((m) => m.kind === "town").map((m) => m.title)].map(E.fold));
  const known = new Set([...(st.places ?? []).map((p) => E.fold(p.name)), ...pm.right]);
  const holds = (id, w) => { const m = ch.maps.find((x) => x.id === id); return !!m && G.holds(m, w); };
  const places = E.smallPlaces(names, { big, never: data.never, known });
  // how far a token reaches on this map, as travel.js counts it: a moved name stands well clear of that
  const mpp = ch.mpp ?? null, [ww, wh] = G.worldSize(map.m), reach = Math.max(mpp ? 2 / mpp : 0, Math.min(ww, wh) * 0.015);
  // a moved name stands on the map, clear of every other printed name
  const clear = Math.min(ww, wh) * 0.03, free = (w) => G.holds(map, w) && names.every((n) => G.dist(n.w, w) > clear);
  const r = E.mistakes(places, { seed: pm.seed, grade: (p) => E.gradeAt(pm, p.w, holds), mpp, ok: free, labels: !e?.art,
    all: E.smallPlaces(names, { never: data.never }), minMiles: mpp ? 2.5 * reach * mpp : 0 });
  return { ...r, names: names.length, small: places.length };
}
export async function plan(mapId, space, opts = {}) {
  const ch = await loadChain(), data = await loadData(), pm = await partyMap(space, opts), st = readState(space);
  const map = ch.maps.find((m) => m.id === mapId);
  return pm && map && Array.isArray(map.m) ? { map, pm, ...planOf(map, st, ch, data, pm) } : null;
}

// ---------- the colour of the map's own paper round a spot ----------
const pictures = new Map();     // src -> Promise<{ctx, w, h}>: the picture drawn small, read for colours
const bgOf = (s) => { try { const lv = s?.initialLevel ?? s?.levels?.contents?.[0] ?? null; return lv?.background?.src ?? s?.background?.src ?? null; } catch (e) { return s?.background?.src ?? null; } };
function pictureOf(src) {
  if (!pictures.has(src)) pictures.set(src, new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      try {
        const k = Math.min(1, 2048 / img.naturalWidth), cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        res({ ctx, w: cv.width, h: cv.height });
      } catch (e) { res(null); }
    };
    img.onerror = () => res(null);
    img.src = src;
  }));
  return pictures.get(src);
}
// the middle colour of a ring round a box (u: per cent of the picture, [cx, cy, w, h] with w and h in per cent of its WIDTH)
export function ringColour(pic, [cx, cy, w, h], fallback = null) {
  if (!pic) return fallback;
  try {
    const X = cx / 100 * pic.w, Y = cy / 100 * pic.h, hw = Math.max(2, w / 100 * pic.w / 2), hh = Math.max(2, h / 100 * pic.w / 2);
    const x0 = Math.max(0, Math.floor(X - hw * 1.6)), y0 = Math.max(0, Math.floor(Y - hh * 1.8)), x1 = Math.min(pic.w, Math.ceil(X + hw * 1.6)), y1 = Math.min(pic.h, Math.ceil(Y + hh * 1.8));
    if (x1 - x0 < 2 || y1 - y0 < 2) return fallback;
    const d = pic.ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data, ch = [[], [], []];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (Math.abs(x - X) < hw && Math.abs(y - Y) < hh) continue;        // not the name and dot themselves
      const i = ((y - y0) * (x1 - x0) + (x - x0)) * 4;
      ch[0].push(d[i]); ch[1].push(d[i + 1]); ch[2].push(d[i + 2]);
    }
    if (!ch[0].length) return fallback;
    return hex(ch.map((c) => c.sort((a, b) => a - b)[c.length >> 1]));
  } catch (e) { return fallback; }
}

// ---------- the covers on a travel scene ----------
const NONE = () => CONST.DRAWING_FILL_TYPES?.NONE ?? 0, SOLID = () => CONST.DRAWING_FILL_TYPES?.SOLID ?? 1;
// The drawings one scene wants: [{id, data, colourAt?}]. Sizes are in per cent of the picture's width.
export function wanted(scene, p, look) {
  const r = rectOf(scene), unit = r.w / 100, out = [];
  const lk = { ...look, aspect: r.w / r.h };
  const at = (w) => { const q = worldToScene(scene, w); return q?.inside ? q : null; };
  const px = ([x, y]) => [r.x + x / 100 * r.w, r.y + y / 100 * r.h];
  const base = { strokeWidth: 0, strokeAlpha: 0, elevation: 0, sort: -100, hidden: false, locked: true, text: "", textAlpha: 0 };
  const ink = { ...base, sort: -99 };            // names and roads lie over every patch
  for (const m of p.wrong) {
    if (!at(m.w)) continue;
    for (const t of E.patches(m, G.toMap(p.map, m.w), lk)) {
      const [cx, cy] = px(t.c), w = Math.max(6, Math.round(t.w * unit)), h = Math.max(4, Math.round(t.h * unit));
      out.push({ id: `c:${m.key}:${t.id}`, colourAt: t.from.map((v) => Math.round(v * 100) / 100),
        data: { ...base, x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), shape: { type: "e", width: w, height: h }, fillType: SOLID(), fillAlpha: t.a } });
    }
    if (m.kind !== "moved") continue;
    const f = at(m.to);
    if (!f) continue;
    // the name where it is not: on a little banner of its own when the map writes its names on banners
    const fs = Math.max(10, Math.round(look.fontPct * unit)), tw = Math.round(Math.max(4, m.name.length) * fs * 0.58 + fs), th = Math.round(fs * 1.5), bn = look.banner ?? null;
    out.push({ id: `n:${m.key}`, data: { ...ink, x: Math.round(f.x - tw / 2), y: Math.round(f.y - th / 2), shape: { type: "r", width: tw, height: th },
      ...(bn ? { fillType: SOLID(), fillColor: bn.fill, fillAlpha: bn.alpha ?? 0.9, strokeColor: bn.stroke ?? look.ink, strokeWidth: Math.max(1, Math.round(fs * 0.08)), strokeAlpha: 0.8 } : { fillType: NONE(), fillAlpha: 0 }),
      text: m.name, fontFamily: look.font, fontSize: fs, textColor: look.ink, textAlpha: 0.95 } });
  }
  for (const road of p.roads) {
    const a = at(road.a), b = at(road.b);
    if (!a || !b) continue;
    const line = E.roadLine([a.x, a.y], [b.x, b.y], road.bend);
    if (line.some(([x, y]) => G.inHole(p.map, [(x - r.x) / r.w * 100, (y - r.y) / r.h * 100]))) continue;     // not across an inset
    const x0 = Math.min(...line.map((v) => v[0])), y0 = Math.min(...line.map((v) => v[1])), x1 = Math.max(...line.map((v) => v[0])), y1 = Math.max(...line.map((v) => v[1]));
    out.push({ id: `r:${road.key}`, data: { ...ink, x: Math.round(x0), y: Math.round(y0), bezierFactor: 0.4,
      shape: { type: "p", width: Math.max(1, Math.round(x1 - x0)), height: Math.max(1, Math.round(y1 - y0)), points: line.flatMap(([x, y]) => [Math.round(x - x0), Math.round(y - y0)]) },
      fillType: NONE(), fillAlpha: 0, strokeColor: look.roadInk ?? look.ink, strokeWidth: Math.max(2, Math.round(look.road * unit)), strokeAlpha: look.roadAlpha } });
  }
  return out;
}
// Lay, move and put away the covers of one travel scene (the table's Gamemaster window; travel.js sync calls it).
// One at a time: two runs side by side would each lay the same covers, and the spare ones would never be put away.
let coverQueue = Promise.resolve();
export function syncCovers(scene) {
  const run = coverQueue.then(() => syncCoversNow(scene));
  coverQueue = run.catch(() => {});
  return run;
}
async function syncCoversNow(scene) {
  if (!scene || !g().user.isGM || !Array.isArray(tf(scene)?.m)) return null;
  const have = new Map(), spare = [];
  for (const d of scene.drawings) { const t = tagOf(d); if (!t?.id) continue; if (have.has(t.id)) spare.push(d); else have.set(t.id, d); }
  const space = spaceOf(scene);
  let want = [], look = null;
  if (on()) {
    const p = await plan(tf(scene).map, space);
    if (p) { look = lookOf(await loadData(), p.map.id); want = wanted(scene, p, look); }
  }
  if (!want.length && !have.size) return { covers: 0 };
  // the paper's colour, read off the picture once for each patch and kept on it with the spot it was read at (a
  // patch moved by a new look is read again; a picture that could not be read is tried again the next time)
  const kept = (x) => { const t = tagOf(have.get(x.id)); return t?.col && t.colAt === x.colourAt.join(",") ? t.col : null; };
  const fresh = want.filter((x) => x.colourAt && !kept(x));
  const pic = fresh.length ? await pictureOf(bgOf(scene)) : null;
  const creates = [], updates = [], ids = new Set(want.map((x) => x.id));
  for (const x of want) {
    const d = have.get(x.id);
    let col = null;
    if (x.colourAt) { col = kept(x) ?? ringColour(pic, x.colourAt); x.data.fillColor = col ?? look.paper; }
    const sig = JSON.stringify(x.data);
    const flags = { world: { travel: { cover: { id: x.id, sig, ...(col ? { col, colAt: x.colourAt.join(",") } : {}) } } } };
    if (!d) creates.push(onLevel(scene, { ...x.data, flags }));
    else if (tagOf(d).sig !== sig) updates.push({ _id: d.id, ...x.data, flags });
  }
  // put away (hidden, never deleted): a cover no longer wanted, and a second drawing of one cover
  const away = (d, id) => updates.push({ _id: d.id, hidden: true, flags: { world: { travel: { cover: { id, sig: "off" } } } } });
  for (const [id, d] of have) if (!ids.has(id) && tagOf(d).sig !== "off") away(d, id);
  for (const d of spare) if (tagOf(d).sig !== "off" || !d.hidden) away(d, `${tagOf(d).id}:spare`);
  if (creates.length) await scene.createEmbeddedDocuments("Drawing", creates, { malusTravel: true });
  if (updates.length) await scene.updateEmbeddedDocuments("Drawing", updates, { malusTravel: true });
  return { covers: want.length, made: creates.length, changed: updates.length };
}
async function syncAllCovers(space) { for (const s of travelScenes(space)) await syncCovers(s); }

// A Gamemaster window shows the true map: it never draws a cover (every refresh, after Foundry has set what shows).
function gmView(d) {
  // (a cover put away is hidden: a Gamemaster window would draw it faintly, so it is never drawn, the test's look included)
  if (!tagOf(d?.document) || !g().user.isGM || (asPlayers && !d.document.hidden)) return;
  for (const o of [d, d.shape, d.text, d.frame]) if (o) o.visible = false;
}
function redraw() {
  try { for (const d of globalThis.canvas?.drawings?.placeables ?? []) if (tagOf(d.document)) d.draw().then(() => gmView(d)).catch(() => {}); } catch (e) { /* no canvas yet */ }
}

// ---------- the DM's words ----------
const gradeWords = (pm, ch) => {
  const parts = Object.entries(pm.regions).map(([id, r]) => `${ch.maps.find((m) => m.id === id)?.title ?? id}: ${r.grade}`);
  return `everywhere: ${pm.base}${parts.length ? `; ${parts.join("; ")}` : ""}`;
};
const offNote = () => (on() ? "" : ` The table's switch "The party's map can be wrong" is off: nothing is covered until Dustin turns it on.`);
// journey {op: "map", region?, grade?, replace?}: set what map the party has, or (no grade) say what it has and gets wrong
export async function setMap(space, { region = null, grade = null, replace = false } = {}) {
  const ch = await loadChain();
  let id = null, title = "everywhere";
  if (region && !/^(all|everywhere|any)$/i.test(String(region).trim())) {
    const r = G.findMap(ch.maps, region);
    if (!r.map) return r.error ?? `"${region}" could be: ${(r.choices ?? []).join("; ")}`;
    if (!Array.isArray(r.map.m)) return `"${r.map.title}" is a town's own map: a town map is never wrong. Name a travel map (journey {op: "maps"}).`;
    id = r.map.id; title = r.map.title;
  }
  if (grade == null) return await report(space);
  if (!E.gradeOf(grade)) return `grade is one of: ${E.GRADES.map((x) => `${x} (${E.PRICE[x]})`).join(", ")}.`;
  await partyMap(space);
  const res = await changeState(space, (st) => { st.partyMap = E.clean(st.partyMap); return E.setGrade(st.partyMap, { region: id, grade, replace: replace === true, now: Date.now() }); });
  await syncAllCovers(space);
  const pm = await partyMap(space);
  return (res.kept ? `The party already has a better map of ${title} (${res.grade}): kept. If that one is lost or sold, say replace: true.`
    : `The party's map of ${title} is now ${res.grade} (${E.PRICE[res.grade]})${res.had && res.had !== res.grade ? `, was ${res.had}` : ""}.`) +
    ` Maps held: ${gradeWords(pm, ch)}.` + (E.proper(res.grade) ? " A good or fine map makes a journey's first Test Average (+20) (Enemy in Shadows)." : "") +
    " Which spots are wrong was settled by hidden dice when the map was first opened, and stays so: journey {op: \"map\"} lists them for your eyes only." + offNote();
}
export async function report(space) {
  const ch = await loadChain(), pm = await partyMap(space), out = [`The party's map (our own table rule; the books only say maps are unreliable). Held: ${gradeWords(pm, ch)}.`];
  for (const m of ch.maps.filter((x) => Array.isArray(x.m))) {
    const p = await plan(m.id, space);
    if (!p?.names) continue;
    const s = E.sayWrong(p, { dir: (a, b) => G.compass(a, b) });
    out.push(`- ${m.title}: ${s || "as printed"}.`);
  }
  if (out.length === 1) out.push("No travel map's printed names are read yet (journey show reads them): nothing can be wrong until then.");
  out.push(`Yours alone: never say which spots are wrong. A visit puts a spot right by itself (journey arrive); someone who knows the country: journey {op: "correct", place: "<name>"}.` + offNote());
  return out.join("\n");
}
// journey {op: "correct", place}: asking around put one spot right
export async function correct(space, { place = null } = {}) {
  const key = E.fold(place);
  if (!key) return "correct needs place: the name as the map prints it.";
  await partyMap(space);
  const had = await changeState(space, (st) => { st.partyMap = E.clean(st.partyMap); const was = st.partyMap.right.includes(key); if (!was) st.partyMap.right = [...st.partyMap.right, key]; return was; });
  await syncAllCovers(space);
  return had ? `"${place}" was already put right.` : `Put right: "${place}" now shows on the party's map as it is.${offNote()}`;
}
// The party stands somewhere (journey arrive): what the map got wrong right there is put right.
export async function arrived(space, pts, reach) {
  if (!on() || !pts?.length) return [];
  const seen = new Set();
  for (const s of travelScenes(space)) { const p = await plan(tf(s).map, space); for (const k of E.seenAt(p?.wrong ?? [], pts, reach)) seen.add(k); }
  if (!seen.size) return [];
  await changeState(space, (st) => { st.partyMap = E.clean(st.partyMap); st.partyMap.right = [...new Set([...st.partyMap.right, ...seen])]; });
  await syncAllCovers(space);
  return [...seen];
}
// One line for journey show's answer (the DM's eyes): what this map gets wrong, and the book's +20.
export async function describe(scene, { tell = false } = {}) {
  if (!on() || !Array.isArray(tf(scene)?.m)) return "";
  const space = spaceOf(scene), p = await plan(tf(scene).map, space);
  if (!p) return "";
  const ch = await loadChain(), st = readState(space);
  const holds = (id, w) => { const m = ch.maps.find((x) => x.id === id); return !!m && G.holds(m, w); };
  const here = Object.values(st.pcs ?? {}).map((x) => x?.w).find(Array.isArray), grade = here ? E.gradeAt(p.pm, here, holds) : p.pm.base;
  const s = E.sayWrong(p, { max: 10, dir: (a, b) => G.compass(a, b) });
  const out = [`The party's map (${grade} where they are) is what the players see on this scene (guide/maps/party-map.md); yours alone, never say which: ${s || "nothing wrong on this map"}.`];
  if (E.proper(grade)) out.push(`A ${grade} map: the journey's first Test is Average (+20) (Enemy in Shadows).`);
  if (tell && !p.pm.told && p.wrong.length) {
    out.push("Say once, in the story's own words, that a map is only as good as the hand that copied it and theirs may be wrong in places; never where.");
    await changeState(space, (now) => { now.partyMap = E.clean(now.partyMap); now.partyMap.told = true; });
  }
  return out.join(" ");
}
// A drop's words: a covered place is not on the party's map; a spot where the map draws a place that is not there.
// p: this scene's plan (dropPlan); pw: travel-geo placeWords' answer for the drop; reach in world px.
// (a drop is handled inside the state's own queue, so this never throws the dice: no dice yet, no covers yet)
export const dropPlan = async (scene) => (on() && Array.isArray(tf(scene)?.m) ? await plan(tf(scene).map, spaceOf(scene), { make: false }) : null);
export function dropWords(p, w, pw, reach) {
  if (!p) return pw.words;
  let words = pw.words;
  const f = E.falseAt(p.wrong, w, reach), own = !!f && !!pw.at && E.fold(pw.at.name) === f.key;
  const covered = pw.at && !pw.at.known && !own && p.wrong.some((m) => m.key === E.fold(pw.at.name));
  if (covered) words = words.replace("(printed on the map, not pinned)", "(a real place that is NOT on the party's map: to the player it was a drop on empty country)");
  if (own) words += `; the party's map draws "${f.name}" about ${f.miles} miles off, and the drop was on the drawn spot`;
  else if (f) words += `; the party's map shows "${f.name}" here; there is ${pw.at ? "no such place here" : "nothing"}`;
  return words;
}

// ---------- a map piece cut for a paper (handouts.js mapPicture): the same covers, painted on its canvas ----------
// ctx: the piece's 2D context with the map drawn; toPx(u): per cent of the map's picture -> [x, y] on the canvas or
// null; scale: canvas px per one per cent of the picture's width. stage "paper": the patches; "ink": names and roads.
export async function paintPiece(ctx, { mapId, space, toPx, scale, stage }) {
  if (!on()) return 0;
  const p = await plan(mapId, space);
  if (!p) return 0;
  const look = lookOf(await loadData(), mapId);
  const px = (w) => { const u = G.toMap(p.map, w); return u ? toPx(u) : null; };
  let n = 0;
  if (stage === "paper") {
    const pic = { ctx, w: ctx.canvas.width, h: ctx.canvas.height };
    const here = toPx([50, 50]), right = toPx([51, 50]), down = toPx([50, 51]);
    const lk = { ...look, aspect: here && right && down && down[1] !== here[1] ? Math.abs(right[0] - here[0]) / Math.abs(down[1] - here[1]) : 1 };
    const todo = [];
    for (const m of p.wrong) {
      for (const t of E.patches(m, G.toMap(p.map, m.w), lk)) {
        const q = toPx(t.c), f = toPx([t.from[0], t.from[1]]);
        if (!q || !f) continue;
        // every colour is read before any paper is laid, so no patch takes its colour from another
        todo.push({ q, w: t.w * scale, h: t.h * scale, a: t.a, col: ringColour(pic, [f[0] / pic.w * 100, f[1] / pic.h * 100, t.from[2] * scale / pic.w * 100, t.from[3] * scale / pic.w * 100], look.paper) });
      }
      n++;
    }
    for (const t of todo) { ctx.save(); ctx.globalAlpha = t.a; ctx.fillStyle = t.col; ctx.beginPath(); ctx.ellipse(t.q[0], t.q[1], t.w / 2, t.h / 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    return n;
  }
  try { await document.fonts.load(`20px "${look.font}"`); } catch (e) { /* the fallback face */ }
  ctx.save(); ctx.strokeStyle = look.ink; ctx.fillStyle = look.ink; ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const road of p.roads) {
    const a = px(road.a), b = px(road.b);
    if (!a || !b) continue;
    ctx.globalAlpha = look.roadAlpha; ctx.strokeStyle = look.roadInk ?? look.ink; ctx.lineWidth = Math.max(2, look.road * scale);
    ctx.beginPath(); E.roadLine(a, b, road.bend, 12).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); n++;
  }
  for (const m of p.wrong.filter((x) => x.kind === "moved")) {
    const f = px(m.to);
    if (!f) continue;
    const fs = Math.max(10, look.fontPct * scale), bn = look.banner ?? null;
    ctx.font = `${fs}px "${look.font}", "CaslonAntique", serif`; ctx.textBaseline = "middle"; ctx.textAlign = "center";
    const tw = ctx.measureText(m.name).width + fs, th = fs * 1.5;
    if (bn) { ctx.globalAlpha = bn.alpha ?? 0.9; ctx.fillStyle = bn.fill; ctx.fillRect(f[0] - tw / 2, f[1] - th / 2, tw, th); ctx.globalAlpha = 0.8; ctx.strokeStyle = bn.stroke ?? look.ink; ctx.lineWidth = Math.max(1, fs * 0.08); ctx.strokeRect(f[0] - tw / 2, f[1] - th / 2, tw, th); }
    ctx.globalAlpha = 0.95; ctx.fillStyle = look.ink; ctx.fillText(m.name, f[0], f[1]); n++;
  }
  ctx.restore();
  return n;
}

// ---------- start ----------
// the switch was turned (party-map-setting.js): the table's window lays the covers or puts them away
function switched() {
  if (!globalThis.MalusTravel || !g().user.isGM || !tableGM()) return;
  for (const space of ["campaign", "sandbox"]) syncAllCovers(space).catch((e) => console.error("Malus DM | party map", e));
}
export function initPartyMap() {
  globalThis.MalusPartyMap = {
    build: E.BUILD, engine: E, on, switched, plan, readPlaces, setMap, correct, report, arrived, describe, dropWords, dropPlan, syncCovers, paintPiece, loadData, wanted, ringColour,
    // the build test: draw the covers in this Gamemaster window as a player's window does (true), or not (false)
    asPlayers(v) { asPlayers = !!v; redraw(); return asPlayers; },
  };
  const H = globalThis.Hooks;
  H.on("refreshDrawing", gmView);
  H.on("drawDrawing", gmView);
  // the hand a false name is written in: loaded before a cover's text is drawn (a player's window may not have used it yet)
  try { document.fonts.load('20px "MalusHandRough"').then(redraw).catch(() => {}); } catch (e) { /* no font loader */ }
  console.log("Malus DM | the party's map ready");
}
