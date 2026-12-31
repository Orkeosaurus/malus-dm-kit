// Films every map effect for one video (Dustin, 2026-12-30: "create a video showing all of the effects"; shot list
// shots.mjs). Run it from the clone's top folder with Foundry up and no player in the game:
//   node dm-kit/build-test/effects-video/film.mjs --look            a still of the best open ground on each sandbox map,
//                                                                   with the two tokens on it, and three trial clips
//   node dm-kit/build-test/effects-video/film.mjs --map road        every shot on that map (its sandboxFixed key)
//   ... --map biggest   on the widest of them (the frame rate); --only crowd: the most pieces at once, at six people (not in the video)
//   ... --areas     the areas at their true size instead (shots.mjs areaShots, #178 Build 3); with --only, those of them
//   ... --only weapon-sword,terror    those shots alone   --at 12,8  the square to stand on   --dark 0.2  a dimmer map
//   ... --sheet     beside the clips, sheet-<n>.jpg: each shot a row of stills (SHEET_AT ms after it starts), six shots a sheet
//   ... --bps 12000000 --fps 30       the recording       --no-backup  without the world backup (a second run)
// Nothing is written to the world. The hidden Claude login looks at a sandbox map (scene.view(), never activated); the
// tokens in the film are made in that window's memory alone, never sent to the server, and any write that names one of
// them is dropped here; the map's light is set the same way. Each effect is the game's own plan played by the game's own
// effects.js on this one screen (showHere, for this user alone): no roll, no chat line, no sheet, no sound. At the end
// the window is reloaded, which forgets it all, and the count of every scene's tokens is compared with the start.
// Each shot is its own file, <n>-<id>.webm, in OUT\<date>\ on J: beside clips.json (what played, when, and any slip);
// the cutting and the captions are done in the cloud. Prints PASS / FAIL / INFO lines, exits 1 if a shot failed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CASTS, areaShots, crowd, lookFiles, placed, shots } from "./shots.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MOD_DIR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const root = (f) => pathToFileURL(path.resolve(f)).href;
const E = await import(pathToFileURL(path.join(MOD_DIR, "effects.js")).href);
const D = await import(pathToFileURL(path.join(MOD_DIR, "effects-data.js")).href);
const L = await import(pathToFileURL(path.join(MOD_DIR, "spell-looks.js")).href);
const [K, A, R] = await Promise.all(["area-looks.js", "area-engine.js", "area-lasting.js"].map((f) => import(pathToFileURL(path.join(MOD_DIR, f)).href)));
const { ev, inPage, reloadClaude, STATE, sleep } = await import("../fight-engine/fight-lib.mjs");
const { cdp } = await import("../effects/fx-lib.mjs");
const { findGamePage } = await import(root("tools/claude-login.mjs"));

const SHEET_AT = [250, 800, 1400, 2100, 3000];
const OUT = "J:\\warhammer fantasy roleplay\\Malus effects video";
const arg = (k, d = null) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1] ?? d; };
const has = (k) => process.argv.includes(`--${k}`);
const info = (s) => console.log(`INFO ${s}`), stop = (s) => { console.log(`FAIL ${s}`); process.exit(1); };
let fails = 0;
const bad = (s) => { fails++; console.log(`FAIL ${s}`); };

// ---------- in the page ----------
function installFilm() {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const v = (window.__fxv = { mine: new Set(), dropped: 0, writes: [], chunks: null });
  const raf = () => new Promise((r) => requestAnimationFrame(r));
  // the film's own tokens are known to nobody else: a write that names one is dropped, any other is let through and told
  const DB = CONFIG.DatabaseBackend;
  if (DB && !DB.__fxv) {
    DB.__fxv = true;
    const names = (o) => { try { return JSON.stringify([o?.updates, o?.ids, o?.data, o?.parentUuid, o?.parent?.uuid], (k, x) => (x?.uuid && x?.documentName ? x.uuid : x)) ?? ""; } catch { return ""; } };
    for (const k of ["create", "update", "delete"]) {
      const was = DB[k]?.bind(DB);
      if (!was) continue;
      DB[k] = async (cls, op, user) => {
        const s = names(op);
        if ([...window.__fxv.mine].some((id) => s.includes(id))) { window.__fxv.dropped++; return []; }
        window.__fxv.writes.push(`${k} ${cls?.documentName ?? "?"}`);
        return was(cls, op, user);
      };
    }
  }
  v.maps = () => game.scenes.filter((s) => s.getFlag("world", "sandboxFixed") && !/^tutorial-|journey/.test(String(s.getFlag("world", "sandboxFixed"))))
    .map((s) => ({ id: s.id, key: String(s.getFlag("world", "sandboxFixed")), name: s.name, size: s.width * s.height }));
  v.view = async (id) => {
    const s = game.scenes.get(id);
    if (canvas.scene?.id !== id) await s.view();
    for (let i = 0; i < 120 && !(canvas.ready && canvas.scene?.id === id && !canvas.loading); i++) await wait(250);
    await wait(500);
    return canvas.ready && canvas.scene?.id === id;
  };
  // the most open spot for `cols` by `rows` squares: no wall in it, then the least covered by tiles, drawings and tokens
  v.spot = ({ cols = 11, rows = 6 } = {}) => {
    const s = canvas.scene, g = s.grid.size, r = canvas.dimensions.sceneRect, w = cols * g, h = rows * g;
    const boxes = [];
    for (const t of s.tiles) {
      const tw = Math.abs(t.width), th = Math.abs(t.height);
      if (tw * th > 0.4 * r.width * r.height) continue;              // the ground itself
      boxes.push({ x: t.x - tw / 2, y: t.y - th / 2, w: tw, h: th, k: 1 });
    }
    for (const t of s.tokens) if (!v.mine.has(t.id)) boxes.push({ x: t.x, y: t.y, w: g, h: g, k: 3 });
    const over = (b, x, y) => Math.max(0, Math.min(x + w, b.x + b.w) - Math.max(x, b.x)) * Math.max(0, Math.min(y + h, b.y + b.h) - Math.max(y, b.y));
    let best = null;
    for (let y = r.y + g; y + h <= r.y + r.height - g; y += g) for (let x = r.x + g; x + w <= r.x + r.width - g; x += g) {
      let n = 0;
      for (const k of s.walls) { const [a, b, c, d] = k.c; if (Math.max(a, c) > x && Math.min(a, c) < x + w && Math.max(b, d) > y && Math.min(b, d) < y + h) n += 0.3 * g * g; }
      for (const b of boxes) n += over(b, x, y) * b.k;
      n += 0.0005 * g * Math.hypot(x + w / 2 - r.x - r.width / 2, y + h / 2 - r.y - r.height / 2);
      if (!best || n < best.n) best = { n, x: x + w / 2, y: y + h / 2 };
    }
    return best && { x: Math.round(best.x), y: Math.round(best.y), covered: Math.round((100 * best.n) / (w * h)) / 100, square: [Math.round((best.x - r.x) / g), Math.round((best.y - r.y) / g)] };
  };
  // who stands on the map for a shot: this window's own tokens, put in the scene's list here and drawn with it
  v.stage = async ({ who, at, scale, dark = 0 }) => {
    const s = canvas.scene, g = s.grid.size;
    for (const id of v.mine) s.tokens.delete(id);
    v.mine.clear();
    v.roles = {};
    const level = canvas.level?.id ?? s.initialLevel?.id ?? s.levels?.contents?.[0]?.id ?? null;
    for (const w of who) {
      let src = null;
      for (const f of w.files) { try { if ((await fetch(f, { method: "HEAD" })).ok) { src = f; break; } } catch {} }
      if (!src) return { error: `no picture for ${w.role}: ${w.files.join(", ")}` };
      const id = foundry.utils.randomID();
      const doc = new CONFIG.Token.documentClass({ _id: id, name: w.role, actorId: null, actorLink: false, hidden: false, elevation: 0, width: w.size, height: w.size,
        x: Math.round(at.x + (w.x - w.size / 2) * g), y: Math.round(at.y + (w.y - w.size / 2) * g), texture: { src }, displayName: 0, displayBars: 0,
        sight: { enabled: false }, ...(level ? { level } : {}), flags: { world: { effectsVideo: true } } }, { parent: s });
      v.mine.add(id);
      v.roles[w.role] = { token: id };
      s.tokens.set(id, doc);
    }
    try { s.environment.darknessLevel = dark; s.environment.globalLight.enabled = true; s.environment.globalLight.darkness.max = 1; } catch (e) { v.light = String(e); }
    await canvas.draw();
    for (let i = 0; i < 120 && !(canvas.ready && !canvas.loading); i++) await wait(100);
    canvas.tokens.releaseAll();
    for (const t of canvas.tokens.placeables) if (!v.mine.has(t.id)) { t.renderable = false; if (t.mesh) t.mesh.renderable = false; }
    canvas.interface.visible = false;                                // no grid lines, door buttons, pins or names in the film
    canvas.pan({ x: at.x, y: at.y, scale });
    await wait(700);
    const seen = [...v.mine].filter((id) => { const m = s.tokens.get(id)?.object?.mesh; return m && m.visible && m.texture?.valid !== false; }).length;
    return { seen, of: who.length, wears: [...v.mine].map((id) => s.tokens.get(id).texture.src.split("/").pop()), scale: canvas.stage.scale.x, view: [canvas.app.renderer.screen.width, canvas.app.renderer.screen.height] };
  };
  v.still = () => {
    const R = canvas.app.renderer;
    R.render(canvas.app.stage);
    return (canvas.app.view ?? canvas.app.canvas).toDataURL("image/jpeg", 0.85).split(",")[1];
  };
  // a small picture of the map this moment, on a row of the sheet; sheet() gives the page up and starts the next
  v.sheet = (() => {
    const W = 480, H = 270, c = document.createElement("canvas"), x = c.getContext("2d");
    let rows = 0;
    const next = (n, cols) => { c.width = W * cols; c.height = (H + 26) * n; x.fillStyle = "#111"; x.fillRect(0, 0, c.width, c.height); rows = 0; };
    const row = (id) => { x.fillStyle = "#fff"; x.font = "18px sans-serif"; x.fillText(id, 8, rows * (H + 26) + 19); rows++; };
    const cell = (i) => { const R = canvas.app.renderer; R.render(canvas.app.stage); x.drawImage(canvas.app.view ?? canvas.app.canvas, i * W, (rows - 1) * (H + 26) + 26, W, H); };
    return { next, row, cell, page: () => c.toDataURL("image/jpeg", 0.85).split(",")[1] };
  })();
  v.sheetNext = ({ n, cols }) => { v.sheet.next(n, cols); return true; };
  v.sheetPage = () => v.sheet.page();
  v.preload = async (files) => { await Sequencer.Preloader.preload(files, false); return files.filter((f) => !Sequencer.Database.entryExists(f)); };
  // one shot: record the map, play the plan, and stop when all it made has gone
  v.shoot = async ({ id, plan, seed, fps, bps, stills = null, lead = 500, tail = 400, min = 900, max = 6000 }) => {
    const M = await import("/modules/malus-narrator/effects.js");
    const at = canvas.stage.pivot, was = { x: at.x, y: at.y, scale: canvas.stage.scale.x };
    const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
    const stream = (canvas.app.view ?? canvas.app.canvas).captureStream(fps);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bps }), blobs = [];
    rec.ondataavailable = (e) => { if (e.data?.size) blobs.push(e.data); };
    const made = [];
    const hook = Hooks.on("createSequencerEffect", (e) => made.push({ at: performance.now(), e }));
    let frames = 0, on = true;
    (async () => { while (on) { await raf(); frames++; } })();
    const t0 = performance.now();
    rec.start(250);
    await wait(lead);
    const t1 = performance.now();
    const r = M.showHere({ key: `film:${id}`, sceneId: canvas.scene.id, plan, refs: v.roles, users: [game.user.id], shake: [game.user.id], grid: canvas.scene.grid.size, seed });
    let error = r.skipped ?? null, settled = false;
    Promise.resolve(r.going).then(() => { settled = true; }, (e) => { error = String(e?.message ?? e); settled = true; });
    if (stills) { min = Math.max(min, stills.at(-1) + 100); v.sheet.row(id); stills.forEach((ms, i) => setTimeout(() => { try { v.sheet.cell(i); } catch (e) { console.warn("film | a still", e); } }, ms)); }
    const want = plan.filter((p) => p.file).length;
    const gone = ({ e }) => e.destroyed || !e.parent || e._ended === true;
    while (!error && performance.now() - t1 < max) {
      await wait(60);
      if (performance.now() - t1 > min && made.length >= want && made.every(gone)) break;
    }
    const t2 = performance.now();
    await wait(tail);
    on = false;
    const done = new Promise((res) => { rec.onstop = res; });
    rec.stop();
    await Promise.race([done, wait(4000)]);
    stream.getTracks().forEach((t) => t.stop());
    Hooks.off("createSequencerEffect", hook);
    v.chunks = new Uint8Array(await new Blob(blobs).arrayBuffer());
    canvas.pan(was);                                                 // a shake must not leave the next shot askew
    return { bytes: v.chunks.length, mime, error, played: Math.round(t1 - t0), over: Math.round(t2 - t0), length: Math.round(performance.now() - t0), timedOut: t2 - t1 >= max, settled,
      want, made: made.map((m) => ({ at: Math.round(m.at - t0), file: String(m.e?.data?.file ?? "?") })), fps: Math.round((1000 * frames) / (performance.now() - t0)) };
  };
  v.part = ({ from, n }) => { let s = ""; const u = v.chunks.subarray(from, from + n); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  return true;
}
const call = (name, a = null, ms = 90000) => inPage(async ({ name, a }) => window.__fxv[name](a ?? undefined), { name, a }, ms);
const tokensNow = () => inPage(() => { const mine = window.__fxv?.mine ?? new Set(); return Object.fromEntries(game.scenes.map((s) => [s.id, s.tokens.filter((t) => !mine.has(t.id)).length])); });

// ---------- start ----------
const st = await ev(STATE);
if (st.world !== "malus") stop("the Malus world is not running");
if (st.players.length) stop(`players are in the game (${st.players.join(", ")}): the film waits until they leave`);
if ((await ev("globalThis.MalusEffects?.build ?? null")) !== E.BUILD) {
  info("this login runs another effects build: reloading it");
  if (!(await reloadClaude())) stop("the Claude login did not come back after a reload");
}
if (!has("no-backup")) {
  try { const b = (await import(root("tools/world-cli/pc.mjs"))).backupWorld(); info(`world backup: ${b.path} (${b.files} files)`); }
  catch (e) { stop(`no world backup (${e.message}): nothing filmed`); }
}
const only = arg("only")?.split(",").map((s) => s.trim()).filter(Boolean) ?? null;
const list = [...(only?.includes("crowd") ? [crowd(E, D)] : []), ...(has("areas") ? areaShots(E, D, L, K, A, R) : shots(E, D, L))];
const unknown = (only ?? []).filter((id) => !list.some((s) => s.id === id));
if (unknown.length) stop(`no shot called ${unknown.join(", ")}`);
const p = (n) => String(n).padStart(2, "0"), now = new Date();
const dir = path.win32.join(OUT, `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}_${p(now.getHours())}${p(now.getMinutes())}${has("look") ? "-look" : ""}`);
fs.mkdirSync(dir, { recursive: true });
const fps = Number(arg("fps", 30)), bps = Number(arg("bps", 12000000)), dark = Number(arg("dark", 0));
const clips = { map: null, spot: null, fps, bps, dark, shots: [] };
const save = () => fs.writeFileSync(path.join(dir, "clips.json"), JSON.stringify(clips, null, 1));

const page = (await findGamePage()).page;
if (!page) stop("the Claude login is not in the world");
// one lasting connection holds the page at full HD: the size goes back when it closes
const hold = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok, no) => { hold.onopen = ok; hold.onerror = () => no(new Error("the DevTools connection failed")); });
hold.send(JSON.stringify({ id: 1, method: "Emulation.setDeviceMetricsOverride", params: { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false } }));
hold.send(JSON.stringify({ id: 2, method: "Page.bringToFront" }));
await sleep(2000);

let before = null;
const castOf = (k) => ({ scale: CASTS[k].scale, who: CASTS[k].who.map((w, i) => ({ role: w.role, x: w.x, y: w.y, size: w.size ?? 1, files: lookFiles(k)[i] })) });
let grid = 100;   // px a square on the map it films
async function film(s, at) {
  const r = await call("shoot", { id: s.id, plan: has("areas") ? placed(s.plan, at, grid / 100) : s.plan, seed: s.seed, fps, bps, ...(has("sheet") ? { stills: SHEET_AT } : {}), ...(s.max ? { max: s.max } : {}) }, 40000).catch((e) => ({ error: e.message }));
  const file = `${String(s.n).padStart(2, "0")}-${s.id}.webm`;
  if (r.bytes > 0) {
    const fd = fs.openSync(path.join(dir, file), "w");
    for (let from = 0, n = 768 * 1024; from < r.bytes; from += n) fs.writeSync(fd, Buffer.from(await call("part", { from, n }), "base64"));
    fs.closeSync(fd);
  }
  clips.shots.push({ n: s.n, id: s.id, section: s.section, title: s.title, line: s.line, cast: s.cast, file: r.bytes ? file : null, ...r });
  save();
  const why = r.error ? r.error : !(r.bytes > 20000) ? "nothing was recorded" : r.made.length < r.want ? `${r.made.length} of ${r.want} animations showed` : r.timedOut ? "it had not ended when the shot was cut" : null;
  const words = `${s.n}. ${s.id}: ${((r.length ?? 0) / 1000).toFixed(1)} s, ${((r.bytes ?? 0) / 1048576).toFixed(1)} MB, ${r.fps ?? "?"} pictures a second`;
  if (why) bad(`${words}: ${why}`); else console.log(`PASS ${words}`);
}

try {
  await inPage(installFilm);
  before = await tokensNow();
  const missing = await call("preload", D.databaseNames(), 180000);
  if (missing.length) bad(`not in Sequencer's database: ${missing.join(", ")}`);
  const maps = await call("maps");
  info(`sandbox maps: ${maps.map((m) => `${m.key} ("${m.name}")`).join(", ")}`);
  if (has("look")) {
    for (const m of maps) {
      if (!(await call("view", m.id, 120000))) { bad(`${m.key} did not come up`); continue; }
      const spot = await call("spot");
      if (!spot) { bad(`${m.key} is too small`); continue; }
      for (const k of ["melee", "bow"]) {
        const r = await call("stage", { ...castOf(k), at: spot, dark });
        if (r.error || r.seen < r.of) bad(`${m.key}, ${k}: ${r.error ?? `${r.seen} of ${r.of} tokens can be seen`}`);
        fs.writeFileSync(path.join(dir, `look-${m.key}-${k}.jpg`), Buffer.from(await call("still"), "base64"));
        info(`${m.key}, ${k}: spot ${JSON.stringify(spot)}, ${JSON.stringify(r)}`);
      }
      if (m.key === (arg("map") ?? "road")) for (const s of list.filter((x) => (only ?? ["blood", "critical", "shot-bomb", "shot-bullet"]).includes(x.id))) {
        await call("stage", { ...castOf(s.cast), at: spot, dark });
        await film(s, spot);
      }
    }
  } else {
    const m = arg("map") === "biggest" ? [...maps].sort((a, b) => b.size - a.size)[0] : maps.find((x) => x.key === (arg("map") ?? "road"));
    if (!m) stop(`no sandbox map "${arg("map")}"`);
    if (!(await call("view", m.id, 120000))) stop(`${m.key} did not come up`);
    grid = Number(await ev("canvas.scene.grid.size")) || 100;
    let spot = (has("areas") ? await call("spot", { cols: 15, rows: 9 }) : null) ?? await call("spot");
    if (arg("at")) spot = await inPage(([c, r]) => { const q = canvas.dimensions.sceneRect, g = canvas.scene.grid.size; return { x: q.x + c * g, y: q.y + r * g, square: [c, r] }; }, arg("at").split(",").map(Number));
    Object.assign(clips, { map: m.key, spot });
    let on = null, done = 0;
    const todo = list.filter((x) => !only || only.includes(x.id)), ROWS = 6;
    for (const s of todo) {
      if (has("sheet") && done % ROWS === 0) await call("sheetNext", { n: Math.min(ROWS, todo.length - done), cols: SHEET_AT.length });
      if (s.cast !== on) {
        const r = await call("stage", { ...castOf(s.cast), at: spot, dark });
        if (r.error || r.seen < r.of) bad(`cast ${s.cast}: ${r.error ?? `${r.seen} of ${r.of} tokens can be seen`}`);
        else info(`cast ${s.cast}: ${r.wears.join(" and ")}`);
        on = s.cast;
      }
      await film(s, spot);
      if (has("sheet") && (++done % ROWS === 0 || done === todo.length)) fs.writeFileSync(path.join(dir, `sheet-${Math.ceil(done / ROWS)}.jpg`), Buffer.from(await call("sheetPage"), "base64"));
    }
  }
  const w = await inPage(() => ({ dropped: window.__fxv.dropped, writes: window.__fxv.writes }));
  info(`writes from this window while it filmed: ${w.writes.length ? w.writes.join(", ") : "none"}; dropped because they named a film token: ${w.dropped}`);
} catch (e) { bad(`the film stopped: ${e.message}`); }
finally {
  save();
  try { hold.send(JSON.stringify({ id: 3, method: "Emulation.clearDeviceMetricsOverride" })); await sleep(300); hold.close(); } catch { /* gone already */ }
  const back = await reloadClaude().catch(() => false);
  if (!back) bad("the hidden login did not come back after its reload: node dm-kit/panel/claude-login.mjs");
  else if (before) {
    const after = await tokensNow();
    const off = Object.keys({ ...before, ...after }).filter((id) => before[id] !== after[id]);
    if (off.length) bad(`the count of tokens changed on ${off.length} scene(s): ${off.map((id) => `${id} ${before[id]} to ${after[id]}`).join(", ")}`);
    else console.log("PASS the world is as it was: every scene holds as many tokens as before, and the film's own are gone with the reload");
  }
}
console.log(`INFO in ${dir}`);
console.log(fails ? `${fails} FAILED` : "all shots filmed");
process.exit(fails ? 1 : 0);
