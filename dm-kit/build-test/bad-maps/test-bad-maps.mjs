// Bad maps (#188): the real test in Foundry, for the PC step (2027-01-01, thread "Build maps that can be wrong").
// Brief: project-files/briefs/bad-maps.md, "How to check it worked" (PC). Code: malus-narrator/party-map.js and
// party-map-engine.js; the Scene Maker's journey {op: "map" | "correct"}.
// Run from the clone's top folder, after the deploy (party-map.json in the world's dm-helper folder), with no player
// in the game and Foundry open at the login page:
//   node dm-kit/build-test/bad-maps/test-bad-maps.mjs --trial     the trial: the Reikland at each grade, pictures only
//   node dm-kit/build-test/bad-maps/test-bad-maps.mjs             back up the world, reload the hidden login, every check
//   node dm-kit/build-test/bad-maps/test-bad-maps.mjs --cleanup   no checks: bin what the test made, ONLY after Dustin's OK
// The test works in a travel test run of its own (MalusTravel.testRun): its own travel scenes "zz Map test: <map>"
// and its own state journal, flagged world.travelTest, which the real travel code never touches. The party's real map,
// place and pins are not touched. It turns the table's switch "The party's map can be wrong" ON for the run and puts it
// back as it was at the end (it must end OFF until Dustin has looked). It logs "Dustin (Player)" in from a throwaway
// headless Edge to see what a player's window shows, and logs it out again.
// Pictures go to shots/ beside this file: LOOK AT THEM (the brief: this build's first step is a trial with a picture).
// Prints PASS / FAIL / INFO lines and exits 1 if a check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = process.cwd();
if (!fs.existsSync(path.join(REPO, "tools", "claude-login.mjs"))) { console.log("FAIL run this from the clone's top folder"); process.exit(1); }
const { findGamePage, evaluate, FOUNDRY } = await import(pathToFileURL(path.join(REPO, "tools", "claude-login.mjs")).href);
const CLEANUP = process.argv.includes("--cleanup"), TRIAL = process.argv.includes("--trial");
const RUN = `bm-${new Date().toISOString().replace(/\D/g, "").slice(0, 12)}`;
const PREFIX = "zz Map test: ";
const MAP = "reikland";
const PLAYER = "Dustin (Player)", PLAYER_PORT = 9341;
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const SHOTS = path.join(HERE, "shots");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what, detail = "") => console.log(`PASS ${what}${detail ? `: ${detail}` : ""}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const info = (what) => console.log(`INFO ${String(what).replace(/\n/g, "\n     ")}`);
const stop = (why) => { fail(why); console.log(`${fails} step(s) FAILED`); process.exit(1); };

const on = spawnSync(process.execPath, [path.join(REPO, "tools", "game-on.mjs")], { encoding: "utf8" }).stdout.trim();
if (on !== "off") stop(`players out of the game (tools/game-on.mjs says "${on}")`);
let page = (await findGamePage()).page;
if (!page) stop("the hidden Claude login in the Malus world");
const P = (fn, arg = null, ms = 120000) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);
// a picture of what a page shows (Chrome DevTools Protocol, the same socket evaluate uses)
function shot(pg, file) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(pg.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("screenshot timeout")); }, 30000);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Page.captureScreenshot", params: { format: "jpeg", quality: 88 } }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== 1) return;
      clearTimeout(t); ws.close();
      if (!m.result?.data) return reject(new Error(m.error?.message ?? "no picture"));
      fs.mkdirSync(SHOTS, { recursive: true });
      fs.writeFileSync(path.join(SHOTS, file), Buffer.from(m.result.data, "base64"));
      resolve(path.join(SHOTS, file));
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("screenshot connection failed")); };
  });
}
const backup = async () => {
  try {
    const pc = await import(pathToFileURL(path.join(REPO, "tools", "world-cli", "pc.mjs")).href);
    const b = pc.backupWorld();
    pass("world backed up", `${b.path} (${b.files} files)`);
  } catch (e) { stop(`world backup: ${e.message}`); }
};

// ---------- --cleanup: bin the test's own documents (never a delete) ----------
async function binAll({ by }) {
  const out = [], day = new Date().toISOString().slice(0, 10);
  for (const [coll, type] of [[game.scenes, "Scene"], [game.journal, "JournalEntry"]]) {
    const docs = coll.filter((d) => String(d.flags?.world?.travelTest ?? "").startsWith("bm-") && !d.flags?.world?.buildBin);
    if (!docs.length) continue;
    let f = game.folders.find((x) => x.type === type && x.name === "Build bin");
    if (!f) f = await Folder.create({ name: "Build bin", type, color: "#5a3a1a", flags: { world: { buildBin: true } } });
    for (const d of docs) {
      if (type === "Scene" && d.active) { out.push(`kept ${d.name}: it is the active scene`); continue; }
      const flag = { name: d.name, folder: d.folder?.id ?? null, by, at: day, ...(type === "Scene" ? { navigation: !!d.navigation } : {}) };
      await d.update({ name: `(bin) ${d.name}`, folder: f.id, "flags.world.buildBin": flag, ...(type === "Scene" ? { navigation: false } : {}) });
      out.push(`${type} "${d.name}"`);
    }
  }
  return out;
}
if (CLEANUP) {
  await backup();
  info(`binned into "Build bin": ${(await P(binAll, { by: "bad-maps" })).join("; ") || "nothing (no test documents left)"}`);
  console.log("cleanup done");
  process.exit(0);
}
if (!process.argv.includes("--no-backup")) await backup();
if (!process.argv.includes("--no-reload")) {     // the hidden login loads the pushed module files only on a reload
  try { await evaluate(page, "setTimeout(() => location.reload(), 200), true", 5000); } catch { /* the page went away mid-answer */ }
  await sleep(4000);
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) {
    page = (await findGamePage()).page;
    if (page) { try { ready = await evaluate(page, "!!(game.ready && globalThis.MalusTravel && globalThis.MalusPartyMap && canvas?.ready)", 4000); } catch { ready = false; } }
    if (!ready) await sleep(2000);
  }
  if (!ready) stop("the hidden Claude login back after its reload, with MalusTravel and MalusPartyMap loaded");
  pass("hidden Claude login reloaded", "MalusTravel and MalusPartyMap are loaded");
}

// ---------- in-page parts ----------
const SMcall = async (args) => String(await game.macros.getName("Scene Maker").execute({ args: { space: "campaign", ...args } }));
// before anything is changed: how things stand, and who is in the game
function before() {
  return { was: { on: game.settings.get("malus-narrator", "partyMapWrong"), active: game.scenes.active?.id ?? null, viewed: canvas?.scene?.id ?? null },
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name) };
}
async function setup({ run, prefix, sm, map }) {
  const SM = eval(sm), T = globalThis.MalusTravel, PM = globalThis.MalusPartyMap, out = {};
  out.build = PM.build;
  T.testRun({ id: run, prefix, minutes: 60 });
  if (globalThis.DMHelperWatch?.travel && !globalThis.__mapTestTap) {
    const orig = globalThis.DMHelperWatch.travel.bind(globalThis.DMHelperWatch);
    globalThis.DMHelperWatch.travel = (ev) => { (globalThis.__mapEvents ??= []).push(JSON.parse(JSON.stringify(ev))); return orig(ev); };
    globalThis.__mapTestTap = true;
  }
  globalThis.__mapEvents = [];
  await T.loadChain(true);
  const data = await PM.loadData(true);
  out.data = { missing: data.missing, big: data.big.length, never: data.never.length };
  out.set = await SM({ action: "journey", op: "set", who: "party", at: "Altdorf", why: "build test: start at Altdorf" });
  out.off = await SM({ action: "journey", op: "show", map, go: false });           // the switch is still as it was
  const scene = T.travelScenes("campaign").find((s) => s.flags.world.travel.map === map);
  out.scene = scene ? { id: scene.id, name: scene.name, test: scene.flags.world.travelTest } : null;
  out.coversOff = scene ? scene.drawings.filter((d) => d.flags?.world?.travel?.cover && d.flags.world.travel.cover.sig !== "off").length : null;
  await game.settings.set("malus-narrator", "partyMapWrong", true);
  await new Promise((r) => setTimeout(r, 1500));
  const st = T.readState("campaign");
  out.names = (st.names?.[map] ?? []).map((n) => n[0]);
  out.userId = game.users.getName("Dustin (Player)")?.id ?? null;
  return out;
}
// set a grade, then read the plan and the scene's covers
async function grade({ sm, map, g }) {
  const SM = eval(sm), T = globalThis.MalusTravel, PM = globalThis.MalusPartyMap;
  const said = await SM({ action: "journey", op: "map", grade: g, replace: true });
  const scene = T.travelScenes("campaign").find((s) => s.flags.world.travel.map === map);
  const read = () => scene.drawings.filter((d) => d.flags?.world?.travel?.cover && d.flags.world.travel.cover.sig !== "off")
    .map((d) => ({ id: d.flags.world.travel.cover.id, x: d.x, y: d.y, hidden: d.hidden, col: d.flags.world.travel.cover.col ?? null, text: d.text || null }));
  const covers = read();
  const p = await PM.plan(map, "campaign");
  await T.sync(scene);
  const again = read();
  const show = await SM({ action: "journey", op: "show", map, go: false });
  return { said, show: show.split("\n").filter((l) => /party's map/.test(l)).join(" | "), small: p.small, names: p.names,
    wrong: p.wrong.map((m) => ({ key: m.key, name: m.name, kind: m.kind, miles: m.miles ?? null })), roads: p.roads.map((r) => `${r.from} to ${r.to}`),
    covers, same: JSON.stringify(covers) === JSON.stringify(again), drawings: scene.drawings.size };
}
// this window looks at the test scene, at one wrong spot (or the whole map), as a player's window draws it or as a GM's
async function look({ map, at, asPlayers, scale }) {
  const T = globalThis.MalusTravel, PM = globalThis.MalusPartyMap;
  const scene = T.travelScenes("campaign").find((s) => s.flags.world.travel.map === map);
  if (canvas.scene?.id !== scene.id) { await scene.view(); for (let i = 0; i < 60 && !(canvas.ready && canvas.scene?.id === scene.id); i++) await new Promise((r) => setTimeout(r, 500)); }
  PM.asPlayers(asPlayers);
  const d = scene.dimensions ?? scene.getDimensions();
  let x = d.sceneX + d.sceneWidth / 2, y = d.sceneY + d.sceneHeight / 2, k = scale ?? Math.min(window.innerWidth / d.sceneWidth, window.innerHeight / d.sceneHeight) * 0.95;
  if (at) { const p = (await PM.plan(map, "campaign")).wrong.find((m) => m.key === at); const q = p ? T.worldToScene(scene, p.w) : null; if (q) { x = q.x; y = q.y; } }
  await canvas.animatePan({ x, y, scale: k, duration: 0 });
  document.body.classList.add("malus-map-test");
  if (!document.getElementById("malus-map-test-css")) { const s = document.createElement("style"); s.id = "malus-map-test-css"; s.textContent = "body.malus-map-test #ui-left, body.malus-map-test #ui-right, body.malus-map-test #ui-top, body.malus-map-test #ui-bottom, body.malus-map-test #sidebar, body.malus-map-test #players, body.malus-map-test #hotbar { visibility: hidden !important; }"; document.head.appendChild(s); }
  await new Promise((r) => setTimeout(r, 2500));
  const covers = canvas.drawings.placeables.filter((o) => o.document.flags?.world?.travel?.cover && o.document.flags.world.travel.cover.sig !== "off");
  const seen = (o) => !!(o.visible && (o.shape ? o.shape.visible !== false : true));
  return { scene: scene.id, covers: covers.length, drawn: covers.filter(seen).length, isGM: game.user.isGM };
}
const unlook = () => { document.body.classList.remove("malus-map-test"); globalThis.MalusPartyMap.asPlayers(false); return true; };
// a PC's token dropped at a world point, through the hook's own entry as that PC's player made the drop
async function drop({ map, w }) {
  const T = globalThis.MalusTravel;
  const scene = T.travelScenes("campaign").find((s) => s.flags.world.travel.map === map);
  const a = T.party("campaign")[0], td = scene.tokens.find((t) => t.actorId === a.id);
  if (!td) return { error: `no token for ${a?.name} on ${scene.name}` };
  const gs = (scene.dimensions ?? scene.getDimensions()).size, p = T.worldToScene(scene, w);
  const x = Math.round(p.x - (td.width ?? 1) * gs / 2), y = Math.round(p.y - (td.height ?? 1) * gs / 2);
  await td.update({ x, y }, { malusTravel: true, animate: false });
  const u = game.users.find((v) => !v.isGM && v.character?.id === a.id);
  const ev = await T.onDrag(td, { x, y }, { malusTravelTest: true }, u?.id ?? game.user.id);
  return { at: ev?.at ?? null, pc: a.name };
}
async function putRight({ sm, map, miss, moved }) {
  const SM = eval(sm), T = globalThis.MalusTravel, PM = globalThis.MalusPartyMap, out = {};
  const scene = T.travelScenes("campaign").find((s) => s.flags.world.travel.map === map);
  const live = (key) => scene.drawings.filter((d) => d.flags?.world?.travel?.cover?.id?.split(":")[1] === key && d.flags.world.travel.cover.sig !== "off").length;
  const wrongNow = async () => (await PM.plan(map, "campaign")).wrong.map((m) => m.key);
  out.before = { miss: live(miss.key), count: (await wrongNow()).length };
  out.correct = await SM({ action: "journey", op: "correct", place: miss.name });
  out.afterCorrect = { miss: live(miss.key), wrong: (await wrongNow()).includes(miss.key), count: (await wrongNow()).length };
  if (moved) {      // the party stands where the map draws the village: there is nothing, and the map is put right
    out.set = await SM({ action: "journey", op: "set", who: "party", at: { world: moved.to }, why: "build test: at the spot the map is wrong about" });
    out.arrive = await SM({ action: "journey", op: "arrive" });
    out.afterVisit = { covers: live(moved.key), wrong: (await wrongNow()).includes(moved.key) };
  }
  return out;
}
// a map piece cut round a wrong spot, painted by the function handouts.js calls
async function piece({ map, key }) {
  const T = globalThis.MalusTravel, PM = globalThis.MalusPartyMap, G = T.geo;
  const scene = T.travelScenes("campaign").find((s) => s.flags.world.travel.map === map);
  const p = await PM.plan(map, "campaign"), m = p.wrong.find((x) => x.key === key) ?? p.wrong[0];
  if (!m) return { error: "nothing wrong to cut a piece round" };
  const src = scene.levels?.contents?.[0]?.background?.src ?? scene.background?.src;
  const img = new Image(); img.src = foundry.utils.getRoute(src); await img.decode();
  const iw = img.naturalWidth, ih = img.naturalHeight, OUT = 1024, side = Math.round(iw * 0.14), u = G.toMap(p.map, m.w);
  const sx = Math.max(0, Math.min(iw - side, u[0] / 100 * iw - side / 2)), sy = Math.max(0, Math.min(ih - side, u[1] / 100 * ih - side / 2));
  const draw = async (covers) => {
    const cv = document.createElement("canvas"); cv.width = cv.height = OUT; const g = cv.getContext("2d");
    g.drawImage(img, sx, sy, side, side, 0, 0, OUT, OUT);
    const toPx = (q) => { const x = (q[0] / 100 * iw - sx) / side * OUT, y = (q[1] / 100 * ih - sy) / side * OUT; return x >= 0 && y >= 0 && x <= OUT && y <= OUT ? [x, y] : null; };
    let n = 0;
    if (covers) for (const stage of ["paper", "ink"]) n += await PM.paintPiece(g, { mapId: map, space: "campaign", toPx, scale: iw / 100 * OUT / side, stage });
    return { cv, n };
  };
  const a = await draw(false), b = await draw(true);
  const both = document.createElement("canvas"); both.width = OUT * 2 + 10; both.height = OUT; const g = both.getContext("2d");
  g.drawImage(a.cv, 0, 0); g.drawImage(b.cv, OUT + 10, 0);
  return { painted: b.n, round: m.name, jpeg: both.toDataURL("image/jpeg", 0.88).split(",")[1] };
}
async function finish({ was }) {
  const T = globalThis.MalusTravel, out = {};
  globalThis.MalusPartyMap.asPlayers(false);
  document.body.classList.remove("malus-map-test");
  out.scenes = game.scenes.filter((s) => s.flags?.world?.travelTest === T.testing).map((s) => s.name);
  T.testRun(null);
  await game.settings.set("malus-narrator", "partyMapWrong", !!was.on);
  if (was.active && game.scenes.active?.id !== was.active) await game.scenes.get(was.active)?.activate();
  if (was.viewed && canvas?.scene?.id !== was.viewed) await game.scenes.get(was.viewed)?.view();
  out.on = game.settings.get("malus-narrator", "partyMapWrong"); out.testing = T.testing;
  return out;
}

// ---------- the checks ----------
const sm = SMcall.toString();
const b0 = await P(before);
if (b0.players.length) stop(`no player in the game (${b0.players.join(", ")})`);       // nothing is changed yet
let shots = [];
try {
  // from here on the switch and the test run are put back whatever happens (finally)
  const s0 = await P(setup, { run: RUN, prefix: PREFIX, sm, map: MAP }, 240000);
  check(!s0.data.missing && s0.data.big > 10, "0. party-map.json is in the world's dm-helper folder (the deploy)", s0.data);
  check(!!s0.scene?.test, `0. the test's own Reikland scene was made ("${s0.scene?.name}")`, s0);
  check(s0.coversOff === 0 && !/party's map/.test(s0.off), "0. with the switch off nothing is covered and journey show says nothing of the party's map", { covers: s0.coversOff, said: s0.off });
  check(s0.names.length > 20, `0. the Reikland's printed names are read (${s0.names.length})`, s0.names.length);
  info(`the printed names code reads off the Reikland (check none that is no settlement is among the wrong ones below): ${s0.names.join(", ")}`);

  const G = {};
  for (const g of ["scratch", "common", "good", "fine", "none"]) {
    const r = G[g] = await P(grade, { sm, map: MAP, g }, 240000);
    const share = r.small ? r.wrong.length / r.small : 0, patches = new Set(r.covers.filter((c) => c.id.startsWith("c:")).map((c) => c.id.split(":")[1]));
    info(`${g}: ${r.wrong.length} of ${r.small} small places wrong (${r.names} printed names); ${r.wrong.filter((m) => m.kind === "moved").length} moved; false roads: ${r.roads.join("; ") || "none"}\n${r.said}\n${r.show}`);
    info(`${g}, wrong: ${r.wrong.map((m) => (m.kind === "moved" ? `${m.name} (moved ${m.miles} mi)` : m.name)).join(", ") || "none"}`);
    if (!TRIAL) {
      check(patches.size === r.wrong.length, `1. ${g}: every wrong place has its patch on the scene, and only those`, { patches: patches.size, wrong: r.wrong.length });
      check(r.same, `1. ${g}: a second sync changes nothing (the same mistakes each time)`);
      if (g === "fine") check(r.wrong.length === 0 && r.covers.length === 0, "1. a fine map has no mistakes");
      if (g === "none") check(r.wrong.length === r.small && r.wrong.every((m) => m.kind === "missing"), "1. with no map every small place is under paper, and nothing is moved", { wrong: r.wrong.length, small: r.small });
      if (g === "scratch") check(share > 0.15 && share < 0.55, `1. scratch: about one small place in three (${(share * 100).toFixed(0)}%)`, share);
      if (g === "common") check(share > 0.02 && share < 0.3, `1. common: about one in eight (${(share * 100).toFixed(0)}%)`, share);
      if (g === "good") check(share <= 0.15, `1. good: about one in twenty (${(share * 100).toFixed(0)}%)`, share);
      check(r.covers.filter((c) => c.id.startsWith("c:")).every((c) => /^#[0-9a-f]{6}$/i.test(c.col ?? "")), `1. ${g}: each patch took a colour off the map's own picture`, r.covers.slice(0, 3));
      check(g === "fine" || /never say which/.test(r.show), `1. ${g}: journey show tells the DM what the party's map gets wrong, for the DM's eyes`, r.show);
      if (g === "good" || g === "fine") check(/Average \(\+20\)/.test(r.said) && /Average \(\+20\)/.test(r.show), `1. ${g}: the book's +20 on a journey's first Test is named`, r.show);
    }
    // the picture: this window draws the covers as a player's does
    const first = r.wrong.find((m) => m.kind === "moved") ?? r.wrong[0] ?? null;
    const L = await P(look, { map: MAP, at: null, asPlayers: true });
    shots.push(await shot(page, `reikland-${g}-whole.jpg`));
    if (first) { await P(look, { map: MAP, at: first.key, asPlayers: true, scale: 0.9 }); shots.push(await shot(page, `reikland-${g}-close.jpg`)); }
    if (!TRIAL) check(L.drawn === L.covers, `1. ${g}: a window that draws as a player's shows every cover (${L.drawn} of ${L.covers})`, L);
  }
  if (!TRIAL) {
    const keys = (g) => new Set(G[g].wrong.map((m) => m.key));
    check([...keys("common")].every((k) => keys("scratch").has(k)) && [...keys("good")].every((k) => keys("common").has(k)), "2. a better map is wrong in fewer of the same places, never in new ones");
    const big = ["altdorf", "nuln", "bogenhafen", "ubersreik", "kemperbad", "carroburg"];
    check(!G.none.wrong.some((m) => big.includes(m.key)), "2. never a city: Altdorf, Nuln, Bögenhafen, Ubersreik, Kemperbad and Carroburg are never wrong", G.none.wrong.filter((m) => big.includes(m.key)));

    // the DM's window shows the true map
    await P(grade, { sm, map: MAP, g: "scratch" }, 240000);
    const gm = await P(look, { map: MAP, at: null, asPlayers: false });
    shots.push(await shot(page, "reikland-gm-true-map.jpg"));
    check(gm.isGM && gm.covers > 0 && gm.drawn === 0, `3. a Gamemaster window draws none of the ${gm.covers} covers: the DM's window shows the true map`, gm);

    // a drop on a place that is only on the party's map, and on one that is not on it
    const sc = await P(grade, { sm, map: MAP, g: "scratch" }, 240000);
    const plan = await P(async ({ map }) => (await globalThis.MalusPartyMap.plan(map, "campaign")).wrong, { map: MAP });
    const moved = plan.find((m) => m.kind === "moved"), miss = plan.find((m) => m.kind === "missing");
    if (moved) {
      const d = await P(drop, { map: MAP, w: moved.to });
      check(new RegExp(`the party's map shows "${moved.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}" here; there is (nothing|no such place here)`).test(d.at ?? ""), `4. a drop on a village that is only on the party's map says so ("${moved.name}")`, d);
    } else info("4. no place is moved on the scratch map of this run: the false-village drop was not tried");
    if (miss) {
      const d = await P(drop, { map: MAP, w: miss.w });
      check(/NOT on the party's map/.test(d.at ?? ""), `4. a drop on a real place the party's map leaves out says so ("${miss.name}")`, d);
    }

    // a real player's window
    await playerLook(s0.scene.id, s0.userId, sc.covers.length).catch((e) => fail("5. the fresh-browser player check ran", String(e?.message ?? e)));

    // put right: the DM's word, and a visit
    if (miss) {
      const r = await P(putRight, { sm, map: MAP, miss, moved: moved ?? null }, 240000);
      check(r.before.miss > 0 && r.afterCorrect.miss === 0 && !r.afterCorrect.wrong && r.afterCorrect.count === r.before.count - 1, `6. journey correct puts "${miss.name}" right and nothing else`, r);
      if (moved) check(r.afterVisit.covers === 0 && !r.afterVisit.wrong, `6. standing where the map draws "${moved.name}" puts it right`, r);
    }
    // a map piece for a paper
    const pc = await P(piece, { map: MAP, key: (plan.find((m) => m.kind === "moved" && m.key !== moved?.key) ?? plan.find((m) => m.key !== miss?.key))?.key ?? null }, 180000);
    if (pc.jpeg) { fs.mkdirSync(SHOTS, { recursive: true }); fs.writeFileSync(path.join(SHOTS, "map-piece.jpg"), Buffer.from(pc.jpeg, "base64")); shots.push(path.join(SHOTS, "map-piece.jpg")); }
    check(pc.painted > 0, `7. a map piece cut round "${pc.round}" takes the same covers (left: as printed, right: the party's)`, { ...pc, jpeg: undefined });
  }
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  await P(unlook).catch(() => {});
  const F = await P(finish, { was: b0.was }, 120000).catch((e) => ({ error: String(e?.message ?? e) }));
  check(F.on === b0.was.on && !F.testing, `9. the switch is back as it was (${b0.was.on ? "on" : "off"}) and the test run is closed`, F);
  info(`test scenes left for looking (bin them with --cleanup after Dustin's OK): ${(F.scenes ?? []).join(", ")}`);
}
info(`pictures, LOOK AT THEM:\n${shots.join("\n")}`);
info("Look for: a patch reads as the map's own paper or country and hides the village's name and dot, not its neighbours; a moved name reads as a name of the map; a false road reads as a road; the whole map still reads as the same map. Sizes and offsets: look in dm-kit/foundry/party-map.json.");
console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "all steps passed");
process.exit(fails ? 1 : 0);

// "Dustin (Player)" in a throwaway headless Edge: what a player's own window draws
async function playerLook(sceneId, userId, want) {
  if (!userId) throw new Error(`no user "${PLAYER}" in the world`);
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-map-test-"));
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PLAYER_PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1600,1000", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore", detached: false });
  try {
    const pageAt = async (prefix) => {
      for (let i = 0; i < 60; i++) {
        try { const ps = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch { /* not up yet */ }
        await sleep(1000);
      }
      throw new Error(`the headless Edge has no page at ${prefix}`);
    };
    const join = await pageAt(`${FOUNDRY}/join`);
    await sleep(2000);
    const joined = await evaluate(join, `(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
      const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
      if (!s) return "no join form at " + location.pathname;
      const o = [...s.options].find((o) => o.value === ${JSON.stringify(userId)});
      if (!o) return "no ${PLAYER} on the join form";
      if (o.disabled) return "${PLAYER} is already logged in";
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })()`, 30000);
    if (joined !== "joining") throw new Error(joined);
    const pg = await pageAt(`${FOUNDRY}/game`);
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) { ready = await evaluate(pg, "!!globalThis.game?.ready && !!globalThis.MalusPartyMap && !!canvas?.ready", 5000).catch(() => false); if (!ready) await sleep(1000); }
    if (!ready) throw new Error(`${PLAYER} did not reach the game with a drawn scene within 90 s`);
    const r = await evaluate(pg, `(async () => {
      const scene = game.scenes.get(${JSON.stringify(sceneId)});
      if (!scene) return { error: "the test scene is not in this window" };
      await scene.view();
      for (let i = 0; i < 60 && !(canvas.ready && canvas.scene?.id === scene.id); i++) await new Promise((r) => setTimeout(r, 500));
      const d = scene.dimensions ?? scene.getDimensions();
      await canvas.animatePan({ x: d.sceneX + d.sceneWidth / 2, y: d.sceneY + d.sceneHeight / 2, scale: Math.min(window.innerWidth / d.sceneWidth, window.innerHeight / d.sceneHeight) * 0.95, duration: 0 });
      await new Promise((r) => setTimeout(r, 4000));
      const covers = canvas.drawings.placeables.filter((o) => o.document.flags?.world?.travel?.cover && o.document.flags.world.travel.cover.sig !== "off");
      const seen = (o) => !!(o.visible && (o.shape ? o.shape.visible !== false : true));
      return { user: game.user.name, isGM: game.user.isGM, covers: covers.length, drawn: covers.filter(seen).length, canMove: covers.some((o) => o.document.canUserModify(game.user, "update")),
        font: document.fonts.check('20px "MalusHandRough"') };
    })()`, 90000);
    if (r.error) throw new Error(r.error);
    shots.push(await shot(pg, "reikland-scratch-player-window.jpg"));
    check(!r.isGM && r.covers === want && r.drawn === r.covers, `5. ${PLAYER}'s own window draws every cover (${r.drawn} of ${r.covers}; the scene has ${want})`, r);
    check(r.canMove === false, "5. a player cannot move or change a cover", r);
    check(r.font === true, "5. the hand a false name is written in is loaded in a player's window", r);
    await evaluate(pg, "game.logOut?.(), true", 5000).catch(() => {});
    await sleep(2000);
  } finally {
    try { child.kill(); } catch { /* gone */ }
    await sleep(1500);
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* Edge still holds it: a temp folder, left */ }
  }
}
