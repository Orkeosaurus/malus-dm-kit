// Region travel Builds 1 and 2: the real test in Foundry, for the PC step (2026-11-20, thread "Build region-map travel").
// Build 2 adds: the new maps made (Sea of Claws, Nordland, Karaz Ankor, Saponatheim, the Zoo's expeditions), route and the
// dotted trail (halt along a route, trail clear and show), own-scale miles in the drag event, a book town's own map with
// the PCs' tokens (town open, set, a drop on it, in and out of the town), and the sandbox's own state and copies' tokens.
// Brief: project-files/briefs/region-travel.md, "How to check it worked" (the PC-step list).
// Run from the clone's top folder, after the deploy (world-sheets.json in the world's dm-helper folder) and proof.mjs
// (the cuts made):
//   node dm-kit/build-test/region-travel/test-travel.mjs             back up the world, reload the hidden login, run every check
//   node dm-kit/build-test/region-travel/test-travel.mjs --cleanup   no checks: bin what the test made, ONLY after Dustin's OK
// Needs players out (tools/game-on.mjs says off) and the hidden Claude login. The test works in a run of its own
// (MalusTravel.testRun): its own travel scenes "zz Travel test: <map>" and its own state journal "zz Travel test: Places
// you've been", both flagged world.travelTest, which the real travel code never touches. It uses the real PCs: their
// actors get tokens on the test scenes only, and no sheet changes. It opens one place with the Scene Maker ("zz Travel
// test inn") to test the visited pin, then puts the active scene and this window's view back. The campaign's own travel
// state, scenes and pins are not touched (the party's real place is set afterwards by place-party.mjs).
// Prints PASS / FAIL / INFO lines and exits 1 if a check failed. The scenes to picture are listed at the end.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

// the clone's top folder (the PC step runs from there; dm-kit is a link, so this file's own path is the DM's folder)
const REPO = process.cwd();
if (!fs.existsSync(path.join(REPO, "tools", "claude-login.mjs"))) { console.log("FAIL run this from the clone's top folder"); process.exit(1); }
const { findGamePage, evaluate } = await import(pathToFileURL(path.join(REPO, "tools", "claude-login.mjs")).href);
const CLEANUP = process.argv.includes("--cleanup");
const BRIDGE = "http://127.0.0.1:30777";
const RUN = `rt-${new Date().toISOString().replace(/\D/g, "").slice(0, 12)}`;
const PREFIX = "zz Travel test: ";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what, detail = "") => console.log(`PASS ${what}${detail ? `: ${detail}` : ""}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const check = (ok, what, got) => (ok ? pass(what, typeof got === "string" ? got : "") : fail(what, got));
const info = (what) => console.log(`INFO ${String(what).replace(/\n/g, "\n     ")}`);
const stop = (why) => { fail(why); console.log(`${fails} step(s) FAILED`); process.exit(1); };

// ---------- the game check, the backup, the page ----------
const on = spawnSync(process.execPath, [path.join(REPO, "tools", "game-on.mjs")], { encoding: "utf8" }).stdout.trim();
if (on !== "off") stop(`players out of the game (tools/game-on.mjs says "${on}")`);
let page = (await findGamePage()).page;
if (!page) stop("the hidden Claude login in the Malus world");
const P = (fn, arg = null, ms = 120000) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);

// ---------- --cleanup: bin the test's own documents (never a delete) ----------
async function binAll({ by }) {
  const out = [];
  const day = new Date().toISOString().slice(0, 10);
  for (const [coll, type] of [[game.scenes, "Scene"], [game.journal, "JournalEntry"]]) {
    const docs = coll.filter((d) => d.flags?.world?.travelTest && !d.flags?.world?.buildBin);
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
  try {
    const pc = await import(pathToFileURL(path.join(REPO, "tools", "world-cli", "pc.mjs")).href);
    const b = pc.backupWorld();
    pass("world backed up", `${b.path} (${b.files} files)`);
  } catch (e) { stop(`world backup: ${e.message}`); }
  const r = await P(binAll, { by: "region-travel" });
  info(`binned into "Build bin": ${r.join("; ") || "nothing (no test documents left)"}`);
  console.log("cleanup done");
  process.exit(0);
}

if (!process.argv.includes("--no-backup")) {
  try {
    const pc = await import(pathToFileURL(path.join(REPO, "tools", "world-cli", "pc.mjs")).href);
    const b = pc.backupWorld();
    pass("world backed up", `${b.path} (${b.files} files)`);
  } catch (e) { stop(`world backup: ${e.message}`); }
}
// the hidden login loads the pushed module files only on a reload
if (!process.argv.includes("--no-reload")) {
  try { await evaluate(page, "setTimeout(() => location.reload(), 200), true", 5000); } catch { /* the page went away mid-answer */ }
  await sleep(4000);
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) {
    page = (await findGamePage()).page;
    if (page) { try { ready = await evaluate(page, "!!(game.ready && globalThis.MalusTravel && globalThis.MalusMap)", 4000); } catch { ready = false; } }
    if (!ready) await sleep(2000);
  }
  if (!ready) stop("the hidden Claude login back after its reload, with MalusTravel and MalusMap loaded");
  pass("hidden Claude login reloaded", "MalusTravel and MalusMap are loaded");
}

// ---------- in-page parts ----------
function setup({ run, prefix }) {
  const T = globalThis.MalusTravel;
  T.testRun({ id: run, prefix, minutes: 90 });
  if (globalThis.DMHelperWatch?.travel && !globalThis.__travelTestTap) {
    const orig = globalThis.DMHelperWatch.travel.bind(globalThis.DMHelperWatch);
    globalThis.__travelEvents = [];
    globalThis.DMHelperWatch.travel = (ev) => { globalThis.__travelEvents.push(JSON.parse(JSON.stringify(ev))); return orig(ev); };
    globalThis.__travelTestTap = true;
  }
  globalThis.__travelEvents = [];
  return T.loadChain(true).then((ch) => {
    const owner = (a) => game.users.find((u) => !u.isGM && u.character?.id === a.id) ?? null;
    return {
      user: game.user.name, isGM: game.user.isGM, testing: T.testing,
      tableGM: (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.name ?? null,
      chain: { mpp: ch.mpp, errors: ch.errors, sheetNames: ch.sheetNames.length,
        maps: ch.maps.map((m) => ({ id: m.id, title: m.title, kind: m.kind, span: Math.round(m.span) })) },
      party: T.party("campaign").map((a) => ({ id: a.id, name: a.name, owner: owner(a)?.name ?? null, ownerId: owner(a)?.id ?? null, colour: owner(a)?.color?.css ?? null })),
      active: game.scenes.active?.id ?? null, viewed: canvas?.scene?.id ?? null, chat: game.messages.size,
      realState: JSON.stringify(game.journal.getName("Places you've been")?.getFlag("world", "travel") ?? null).length,
    };
  });
}
const SMcall = async (args) => String(await game.macros.getName("Scene Maker").execute({ args: { space: "campaign", ...args } }));

async function setAndShow({ sm }) {
  const SM = eval(sm), T = globalThis.MalusTravel, G = T.geo, out = {};
  const n0 = globalThis.__travelEvents.length;
  out.noWhy = await SM({ action: "journey", op: "set", who: "party", at: "Altdorf" });
  out.set = await SM({ action: "journey", op: "set", who: "party", at: "Altdorf", why: "build test: start at Altdorf" });
  const alt = await T.resolvePoint("campaign", "Altdorf");
  const st = T.readState("campaign");
  out.altdorf = alt;
  out.atAltdorf = T.party("campaign").map((a) => ({ name: a.name, w: st.pcs?.[a.id]?.w ?? null, d: st.pcs?.[a.id]?.w && alt.w ? Math.round(G.dist(st.pcs[a.id].w, alt.w)) : null }));
  out.setEvents = globalThis.__travelEvents.length - n0;
  const ch = await T.loadChain();
  const pts = T.party("campaign").map((a) => st.pcs?.[a.id]?.w).filter(Boolean);
  // a book town's map when everyone is in that town (R1-3): at Altdorf that is Altdorf's own map (Build 2)
  out.expectRest = G.restingMap(ch.maps, pts)?.id ?? null;
  out.holding = G.mapsHolding(ch.maps, pts).map((m) => m.id);
  out.show = await SM({ action: "journey", op: "show", go: false });
  const t0 = performance.now();
  out.show2 = await SM({ action: "journey", op: "show", go: false });
  out.show2ms = Math.round(performance.now() - t0);
  out.showReik = await SM({ action: "journey", op: "show", map: "reikland", go: false });
  out.showEmpire = await SM({ action: "journey", op: "show", map: "empire", go: false });
  out.scenes = T.mapScenes("campaign").map((s) => ({ id: s.id, name: s.name, map: s.flags.world.travel.map, test: s.flags.world.travelTest ?? null, active: s.active, nav: s.navigation }));
  return out;
}

function sceneLook({ map }) {
  const T = globalThis.MalusTravel, G = T.geo;
  const s = T.travelScenes("campaign").find((x) => x.flags.world.travel.map === map);
  if (!s) return { error: `no test scene for ${map}` };
  const st = T.readState("campaign"), gs = (s.dimensions ?? s.getDimensions()).size;
  const owner = (a) => game.users.find((u) => !u.isGM && u.character?.id === a.id) ?? null;
  const pcs = T.party("campaign").map((a) => {
    const toks = s.tokens.filter((t) => t.actorId === a.id);
    const t = toks[0], u = owner(a);
    const c = t ? { x: t.x + (t.width ?? 1) * gs / 2, y: t.y + (t.height ?? 1) * gs / 2 } : null;
    const want = st.pcs?.[a.id]?.w ? T.worldToScene(s, st.pcs[a.id].w) : null;
    return { name: a.name, tokens: toks.length, hidden: t?.hidden ?? null, nameShown: t?.displayName ?? null, lockRotation: t?.lockRotation ?? null,
      off: c && want ? Math.round(Math.hypot(c.x - want.x, c.y - want.y)) : null, inside: want?.inside ?? null,
      owner: u?.name ?? null, ownerOwns: u ? a.testUserPermission(u, "OWNER") : null,
      sceneLevel: u ? (s.getUserLevel?.(u) ?? s.ownership?.[u.id] ?? s.ownership?.default) : null,
      sceneViewable: u ? s.testUserPermission(u, "OBSERVER") : null };
  });
  const legs = s.drawings.filter((d) => d.flags?.world?.travel?.leg).map((d) => ({ leg: d.flags.world.travel.leg, hidden: d.hidden, colour: d._source?.strokeColor ?? String(d.strokeColor), alpha: d.strokeAlpha }));
  const notes = s.notes.filter((n) => n.flags?.world?.travel?.place).map((n) => ({ place: n.flags.world.travel.place, text: n.text, label: n.label ?? null, size: n.iconSize, tint: n.texture?.tint?.css ?? String(n.texture?.tint ?? ""), entry: n.entryId, page: n.pageId,
    pageOk: !!game.journal.get(n.entryId)?.pages?.get(n.pageId) }));
  const labels = s.drawings.filter((d) => d.flags?.world?.travel?.place).map((d) => ({ place: d.flags.world.travel.place, text: d.text, fillAlpha: d.fillAlpha }));
  return { id: s.id, name: s.name, test: s.flags.world.travelTest ?? null, size: T.tokenPx(s), gs, pcs, legs, notes, labels, tokens: s.tokens.size };
}

async function drags() {
  const T = globalThis.MalusTravel, G = T.geo, out = { steps: [] };
  const reik = T.travelScenes("campaign").find((x) => x.flags.world.travel.map === "reikland");
  const emp = T.travelScenes("campaign").find((x) => x.flags.world.travel.map === "empire");
  if (!reik) return { error: "no test Reikland scene" };
  const pcs = T.party("campaign");
  const owner = (a) => game.users.find((u) => !u.isGM && u.character?.id === a.id) ?? null;
  const gs = (reik.dimensions ?? reik.getDimensions()).size;
  const bog = await T.resolvePoint("campaign", "Bögenhafen");
  if (bog.error) return { error: `Bögenhafen: ${bog.error}` };
  // put a token's centre at scene point p, then the hook's own entry point as that PC's player made the drop
  async function drop(scene, actor, p, label) {
    const td = scene.tokens.find((t) => t.actorId === actor.id);
    if (!td) return { label, error: `no token for ${actor.name} on ${scene.name}` };
    const x = Math.round(p.x - (td.width ?? 1) * gs / 2), y = Math.round(p.y - (td.height ?? 1) * gs / 2);
    await td.update({ x, y }, { malusTravel: true, animate: false });
    const u = owner(actor);
    const t0 = performance.now();
    const ev = await T.onDrag(td, { x, y }, { malusTravelTest: true }, u?.id ?? game.user.id);
    const ms = Math.round(performance.now() - t0);
    return { label, ms, ev, by: u?.name ?? null };
  }
  const a = pcs[0], b = pcs[1] ?? null;
  const target = T.worldToScene(reik, bog.w);
  out.steps.push(await drop(reik, a, target, "first PC to Bögenhafen"));
  const st1 = T.readState("campaign");
  out.aAfter = { w: st1.pcs?.[a.id]?.w, bog: bog.w.map(Math.round), d: Math.round(G.dist(st1.pcs?.[a.id]?.w ?? [0, 0], bog.w)) };
  out.lastLeg = st1.legs?.[st1.legs.length - 1] ?? null;
  if (emp) {
    const et = emp.tokens.find((t) => t.actorId === a.id), eg = (emp.dimensions ?? emp.getDimensions()).size;
    const want = T.worldToScene(emp, st1.pcs[a.id].w);
    out.empireFollows = et ? { off: Math.round(Math.hypot(et.x + (et.width ?? 1) * eg / 2 - want.x, et.y + (et.height ?? 1) * eg / 2 - want.y)), size: T.tokenPx(emp), hidden: et.hidden } : null;
    out.empireLeg = !!emp.drawings.find((d) => d.flags?.world?.travel?.leg === out.lastLeg?.id && !d.hidden);
  }
  // the colour as stored (a Color object does not survive the trip out of the page)
  const legD = reik.drawings.find((d) => d.flags?.world?.travel?.leg === out.lastLeg?.id && !d.hidden);   // a dot (Build 2)
  out.reikLeg = legD ? (legD._source?.fillColor ?? legD.fillColor?.css ?? null) : null;
  out.reikLegColour = owner(a)?.color?.css ?? null;
  if (b) {
    const size = T.tokenPx(reik);
    out.steps.push(await drop(reik, b, { x: target.x + size * 0.5, y: target.y + size * 0.4 }, "second PC beside the first"));
  }
  // off the Reikland's edge: west of its picture
  const r = reik.dimensions ?? reik.getDimensions();
  const offP = { x: r.sceneX - T.tokenPx(reik) * 1.2, y: r.sceneY + r.sceneHeight * 0.5 };
  out.offEdgeRoom = r.sceneX > T.tokenPx(reik) * 2;
  out.steps.push(await drop(reik, a, offP, "first PC off the Reikland's west edge"));
  const st2 = T.readState("campaign");
  const rt = reik.tokens.find((t) => t.actorId === a.id);
  out.parked = rt ? { hidden: rt.hidden, x: rt.x, y: rt.y, rect: [r.sceneX, r.sceneY, r.sceneWidth, r.sceneHeight] } : null;
  out.offW = st2.pcs?.[a.id]?.w;
  if (emp) {
    const et = emp.tokens.find((t) => t.actorId === a.id);
    out.offOnEmpire = et ? { hidden: et.hidden, inside: T.worldToScene(emp, out.offW)?.inside } : null;
  }
  const ch = await T.loadChain();
  const pts = pcs.map((x) => st2.pcs?.[x.id]?.w).filter(Boolean);
  out.restNow = G.restingMap(ch.maps.filter((m) => m.kind !== "town"), pts)?.id ?? null;
  const sh = await T.show("campaign");
  out.showNow = sh.error ? { error: sh.error } : { map: sh.map.id, scene: sh.scene.name, made: sh.made };
  out.events = globalThis.__travelEvents.length;
  out.evs = globalThis.__travelEvents.slice();
  return out;
}

async function mapCmd() {
  const T = globalThis.MalusTravel, out = {};
  const here = () => canvas?.scene ?? game.scenes.get(game.user.viewedScene) ?? null;
  // /map works on the space of the scene this window looks at: start from a campaign scene that is no travel map
  const cur = here();
  if (!cur || cur.flags?.world?.tutorial || T.isTravel(cur)) {
    const s = (game.scenes.active && !game.scenes.active.flags?.world?.tutorial && !T.isTravel(game.scenes.active) ? game.scenes.active : null)
      ?? game.scenes.find((x) => !x.flags?.world?.tutorial && !T.isTravel(x) && !x.flags?.world?.travelTest && !x.flags?.world?.buildBin);
    if (s) { await s.view(); out.startedFrom = s.name; }
  }
  const users0 = Object.fromEntries(game.users.filter((u) => u.id !== game.user.id).map((u) => [u.id, u.viewedScene ?? null]));
  const active0 = game.scenes.active?.id ?? null, viewed0 = here()?.id ?? null, chat0 = game.messages.size;
  const step = async (text) => { const r = await globalThis.MalusMap.command(text); await new Promise((res) => setTimeout(res, 1700)); return { text, r, viewed: here()?.id ?? null, viewedMap: here()?.flags?.world?.travel?.map ?? null }; };
  out.steps = [];
  for (const t of ["/map", "/map out", "/map in", "/map reik", "/map nowhere-at-all", "/map back"]) out.steps.push(await step(t));
  out.activeSame = (game.scenes.active?.id ?? null) === active0;
  out.chatSame = game.messages.size === chat0;
  out.othersSame = game.users.filter((u) => u.id !== game.user.id).every((u) => (u.viewedScene ?? null) === users0[u.id]);
  out.backTo = viewed0;
  // a map with no scene yet, asked for from a player's window: the GM side makes it (socket handler, run here)
  const ch = await T.loadChain();
  const have = new Set(T.travelScenes("campaign").map((s) => s.flags.world.travel.map));
  const missing = ch.maps.find((m) => m.kind !== "town" && !have.has(m.id)) ?? null;
  if (missing) {
    const reply = await T.answerMake({ make: missing.id, space: "campaign", id: "rt-make", from: game.user.id });
    const s = reply?.scene ? game.scenes.get(reply.scene) : null;
    out.made = { map: missing.id, reply, scene: s?.name ?? null, test: s?.flags?.world?.travelTest ?? null, tokens: s?.tokens?.size ?? 0 };
  }
  return out;
}

async function hand({ sm }) {
  const SM = eval(sm), T = globalThis.MalusTravel, G = T.geo, out = {};
  const pcs = T.party("campaign"), a = pcs[0], b = pcs[1] ?? pcs[0];
  const n0 = globalThis.__travelEvents.length;
  const st0 = T.readState("campaign");
  const legB = [...st0.legs].reverse().find((l) => l.pc === b.id);
  out.haltPart = await SM({ action: "journey", op: "halt", who: b.name, at: 0.4 });
  const st1 = T.readState("campaign");
  out.haltB = legB ? { want: G.along(legB.from, legB.to, 0.4).map(Math.round), got: st1.pcs[b.id].w, d: Math.round(G.dist(G.along(legB.from, legB.to, 0.4), st1.pcs[b.id].w)) } : null;
  out.haltPast = await SM({ action: "journey", op: "halt", who: b.name, at: "9999 miles" });
  out.bring = await SM({ action: "journey", op: "bring", who: a.name, to: "party" });
  const st2 = T.readState("campaign");
  out.bringA = pcs.length > 1 ? Math.round(G.dist(st2.pcs[a.id].w, st2.pcs[b.id].w)) : null;
  out.setNoWhy = await SM({ action: "journey", op: "set", who: a.name, at: "Altdorf" });
  out.move = await SM({ action: "journey", op: "move", to: "Altdorf" });
  out.events = globalThis.__travelEvents.length - n0;
  out.where = await SM({ action: "journey", op: "where" });
  out.status = String(await game.macros.getName("DM Helper").execute({ args: { action: "status" } })).split("\n").find((l) => /Travel maps:/.test(l)) ?? null;
  return out;
}

async function pins({ sm, run }) {
  const SM = eval(sm), T = globalThis.MalusTravel, out = {};
  const active0 = game.scenes.active?.id ?? null;
  out.open = await SM({ action: "open", place: "zz Travel test inn", map: "coaching-inn", card: false, mood: false });
  const inn = game.scenes.getName("zz Travel test inn");
  if (inn) await inn.setFlag("world", "travelTest", run);
  if (active0 && game.scenes.active?.id !== active0) await game.scenes.get(active0)?.activate();
  out.activeBack = (game.scenes.active?.id ?? null) === active0;
  const st1 = T.readState("campaign");
  out.afterOpen = st1.places.map((p) => ({ name: p.name, visited: p.visited }));
  out.beside = await SM({ action: "journey", op: "arrive", place: "zz Travel test stable" });
  const st2 = T.readState("campaign");
  out.afterBeside = st2.places.length;
  out.heard = await SM({ action: "journey", op: "pin", name: "zz Travel test rumour", at: [30, 30], map: "reikland" });
  out.places = T.readState("campaign").places.map((p) => ({ name: p.name, visited: p.visited, w: p.w }));
  return out;
}

async function rebuildKeeps({ sm }) {
  const SM = eval(sm), T = globalThis.MalusTravel;
  const s = T.travelScenes("campaign").find((x) => x.flags.world.travel.map === "reikland");
  if (!s) return { error: "no test Reikland scene" };
  const count = () => ({ tokens: s.tokens.size, pcTokens: s.tokens.filter((t) => t.flags?.world?.travel?.pc).length,
    pins: s.notes.filter((n) => n.flags?.world?.travel?.place).length, legs: s.drawings.filter((d) => d.flags?.world?.travel?.leg && !d.hidden).length });
  const before = count();
  const r = await SM({ action: "rebuild", scene: s.id });   // by id: an earlier run's scene can have the same name
  await new Promise((res) => setTimeout(res, 1500));
  return { before, after: count(), answer: r.split("\n").slice(0, 4).join(" | ") };
}

// ---------- Build 2 ----------
// a PC's token dropped at world point w on a scene, as that PC's player did it (the hook's own entry point)
async function dropAt(scene, actor, w, user) {
  const T = globalThis.MalusTravel, gs = (scene.dimensions ?? scene.getDimensions()).size;
  const td = scene.tokens.find((t) => t.actorId === actor.id);
  if (!td) return { error: `no token for ${actor.name} on ${scene.name}` };
  const p = Array.isArray(w) ? T.worldToScene(scene, w) : w;
  const x = Math.round(p.x - (td.width ?? 1) * gs / 2), y = Math.round(p.y - (td.height ?? 1) * gs / 2);
  await td.update({ x, y }, { malusTravel: true, animate: false });
  const t0 = performance.now();
  const ev = await T.onDrag(td, { x, y }, { malusTravelTest: true }, user?.id ?? game.user.id);
  return { ev, ms: Math.round(performance.now() - t0) };
}
const segOff = (c, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy;
  const k = q ? Math.max(0, Math.min(1, ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / q)) : 0; return Math.hypot(c[0] - a[0] - k * dx, c[1] - a[1] - k * dy); };

async function routeTrail({ sm, drop, seg }) {
  const SM = eval(sm), dropAt = eval(`(${drop})`), segOff = eval(seg), T = globalThis.MalusTravel, G = T.geo, out = {};
  const pcs = T.party("campaign"), a = pcs[0];
  const owner = (x) => game.users.find((u) => !u.isGM && u.character?.id === x.id) ?? null;
  const reik = T.travelScenes("campaign").find((x) => x.flags.world.travel.map === "reikland");
  if (!reik) return { error: "no test Reikland scene" };
  out.set = await SM({ action: "journey", op: "set", who: "party", at: "Altdorf", why: "build test: a routed journey from Altdorf" });
  out.arrive = await SM({ action: "journey", op: "arrive", place: "Altdorf" });     // a new journey: the legs so far are older
  const bog = await T.resolvePoint("campaign", "Bögenhafen");
  if (bog.error) return { error: `Bögenhafen: ${bog.error}` };
  const d = await dropAt(reik, a, bog.w, owner(a));
  if (d.error) return d;
  out.drop = d.ev;
  const leg0 = [...T.readState("campaign").legs].reverse().find((l) => l.pc === a.id);
  if (!leg0) return { ...out, error: "the drop made no leg" };
  out.routeNone = await SM({ action: "journey", op: "route", who: a.name });
  out.route = await SM({ action: "journey", op: "route", who: a.name, via: ["Weissbruck"] });
  const leg = T.readState("campaign").legs.find((l) => l.id === leg0.id);
  out.via = leg?.via ?? null;
  const ch = await T.loadChain(), mi = G.milesFn(ch.maps, ch.mpp), m0 = (p, q) => mi(p, q) ?? 0;
  out.straight = Math.round(m0(leg.from, leg.to) * 10) / 10;
  out.long = Math.round(G.pathLength(G.pathOf(leg), m0) * 10) / 10;
  out.milesBy = G.milesBetween(ch.maps, ch.mpp, leg.from, leg.to);
  // the leg's dots on the Reikland: along its path through Weissbruck, in the player's colour, strong (this journey)
  const path = G.pathOf(leg).map((w) => T.worldToScene(reik, w)).map((q) => [q.x, q.y]);
  const dotsOf = (id) => reik.drawings.filter((x) => x.flags?.world?.travel?.leg === id && !x.hidden);
  const centre = (x) => [x.x + (x.shape?.width ?? 0) / 2, x.y + (x.shape?.height ?? 0) / 2];
  const dots = dotsOf(leg.id);
  out.size = T.tokenPx(reik);
  out.colour = owner(a)?.color?.css ?? null;
  out.dots = { n: dots.length, maxOff: Math.round(Math.max(0, ...dots.map((x) => Math.min(...path.slice(1).map((b, i) => segOff(centre(x), path[i], b)))))),
    alphas: [...new Set(dots.map((x) => x.fillAlpha))], colours: [...new Set(dots.map((x) => String(x._source?.fillColor ?? x.fillColor?.css ?? x.fillColor)))],
    shapes: [...new Set(dots.map((x) => x.shape?.type))], elevation: [...new Set(dots.map((x) => x.elevation))] };
  const wq = path[1];
  out.viaNear = Math.round(Math.min(...dots.map((x) => G.dist(centre(x), wq))));               // a dot passes by Weissbruck
  out.viaOffStraight = Math.round(segOff(wq, path[0], path[path.length - 1]));                  // and the straight line would not
  out.older = reik.drawings.filter((x) => x.flags?.world?.travel?.leg && !x.hidden && x.fillAlpha < 0.5).length;
  // halt along the route: half way by miles, on the path through Weissbruck, not on the straight line
  const path0 = G.pathOf(leg);
  out.halt = await SM({ action: "journey", op: "halt", who: a.name, at: 0.5 });
  const hw = T.readState("campaign").pcs[a.id].w, pr = G.projectPath(hw, path0);
  out.haltOff = Math.round(pr.off * (ch.mpp ?? 0) * 10) / 10;                                   // miles off the routed path
  out.haltOffStraight = Math.round(segOff(hw, path0[0], path0[path0.length - 1]) * (ch.mpp ?? 0) * 10) / 10;
  out.haltPart = Math.round(pr.t * 100) / 100;
  // the trail: listed, cleared (hidden, nothing deleted), shown again
  const count = () => ({ visible: reik.drawings.filter((x) => x.flags?.world?.travel?.leg && !x.hidden).length, all: reik.drawings.size });
  out.trail = await SM({ action: "journey", op: "trail" });
  const c0 = count();
  out.clear = await SM({ action: "journey", op: "trail", clear: true });
  const c1 = count();
  out.trailAfterClear = await SM({ action: "journey", op: "trail" });
  out.showTrail = await SM({ action: "journey", op: "trail", show: true });
  const c2 = count();
  out.counts = { before: c0, cleared: c1, shown: c2 };
  out.events = globalThis.__travelEvents.length;
  return out;
}

async function towns({ sm, drop }) {
  const SM = eval(sm), dropAt = eval(`(${drop})`), T = globalThis.MalusTravel, G = T.geo, out = {};
  const pcs = T.party("campaign"), a = pcs[0];
  const owner = (x) => game.users.find((u) => !u.isGM && u.character?.id === x.id) ?? null;
  out.set = await SM({ action: "journey", op: "set", who: "party", at: "Altdorf", why: "build test: towns, from Altdorf" });
  const n0 = globalThis.__travelEvents.length;
  out.open = await SM({ action: "town", place: "Bögenhafen", go: false });
  const ts = () => T.townScenes("campaign").find((s) => s.flags.world.travel.map === "bogenhafen");
  const s = ts();
  if (!s) return { ...out, error: "no test town scene for Bögenhafen" };
  const t = s.flags.world.travel, d = s.dimensions ?? s.getDimensions(), gs = d.size;
  const pct = (u) => ({ x: d.sceneX + u[0] / 100 * d.sceneWidth, y: d.sceneY + u[1] / 100 * d.sceneHeight });
  const tok = (x) => s.tokens.find((k) => k.actorId === x.id);
  const centre = (k) => ({ x: k.x + (k.width ?? 1) * gs / 2, y: k.y + (k.height ?? 1) * gs / 2 });
  out.scene = { name: s.name, test: s.flags.world.travelTest ?? null, at: t.at, reach: t.reach, enter: t.enter, scaleOk: !!s.flags.world.sceneMaker?.scaleOk };
  out.size = T.tokenPx(s);
  out.outside = pcs.map((x) => ({ name: x.name, tokens: s.tokens.filter((k) => k.actorId === x.id).length, hidden: tok(x)?.hidden ?? null }));
  out.noWhy = await SM({ action: "town", op: "set", place: "Bögenhafen" });
  out.move = await SM({ action: "town", op: "move", place: "Bögenhafen", to: [50, 50] });
  const legs0 = T.readState("campaign").legs.length;
  out.townSet = await SM({ action: "town", op: "set", place: "Bögenhafen", why: "build test: arriving" });
  const st1 = T.readState("campaign"), ent = pct(t.enter ?? [50, 50]);
  out.inside = pcs.map((x) => { const k = tok(x), c = k ? centre(k) : null, w = st1.pcs[x.id]?.w ?? null;
    return { name: x.name, hidden: k?.hidden ?? null, dAt: w ? Math.round(G.dist(w, t.at)) : null, offEnter: c ? Math.round(Math.hypot(c.x - ent.x, c.y - ent.y)) : null }; });
  out.show = await (async () => { const r = await T.show("campaign"); return r.error ? { error: r.error } : { map: r.map.id, kind: r.map.kind, scene: r.scene.name }; })();
  out.setA = await SM({ action: "town", op: "set", place: "Bögenhafen", who: a.name, at: [30, 40], why: "build test: a spot in the town" });
  const ka = tok(a), ca = ka ? centre(ka) : null, want = pct([30, 40]);
  out.aSpot = ca ? Math.round(Math.hypot(ca.x - want.x, ca.y - want.y)) : null;
  out.setEvents = globalThis.__travelEvents.length - n0;
  // a drop on the town map as that PC's player: only the spot in the town moves (no leg, no road)
  const dr = await dropAt(s, a, pct([62, 58]), owner(a));
  out.drop = dr.error ? { error: dr.error } : dr.ev;
  out.dropMs = dr.ms ?? null;
  const st2 = T.readState("campaign");
  out.aTown = st2.pcs[a.id]?.town ?? null;
  out.aStill = Math.round(G.dist(st2.pcs[a.id].w, t.at));
  out.legsSame = st2.legs.length === legs0;
  out.where = await SM({ action: "town", op: "where", place: "Bögenhafen" });
  out.jwhere = await SM({ action: "journey", op: "where" });
  // the Reikland shows that PC at the town's world point
  const reik = T.travelScenes("campaign").find((x) => x.flags.world.travel.map === "reikland");
  if (reik) {
    const rk = reik.tokens.find((k) => k.actorId === a.id), rg = (reik.dimensions ?? reik.getDimensions()).size, q = T.worldToScene(reik, t.at);
    out.reikA = rk ? { hidden: rk.hidden, off: Math.round(Math.hypot(rk.x + (rk.width ?? 1) * rg / 2 - q.x, rk.y + (rk.height ?? 1) * rg / 2 - q.y)), size: T.tokenPx(reik) } : null;
    // a drop on the Reikland out of the town: that PC's town token hides
    const alt = await T.resolvePoint("campaign", "Altdorf");
    const o = await dropAt(reik, a, alt.w, owner(a));
    out.outDrop = o.error ? { error: o.error } : { town: o.ev?.town ?? false, miles: o.ev?.miles, from: o.ev?.from };
    out.afterOut = { hidden: tok(a)?.hidden ?? null };
  }
  out.evs = globalThis.__travelEvents.slice(n0);
  return out;
}

async function newMaps({ ids }) {
  const T = globalThis.MalusTravel, out = [];
  const load = foundry.canvas?.loadTexture ?? globalThis.loadTexture;
  const ch = await T.loadChain();
  for (const id of ids) {
    const t0 = performance.now();
    try {
      const s = await T.sceneForMap(id, "campaign", { make: true });
      if (!s) { out.push({ id, error: "not made (its pack or picture missing?)" }); continue; }
      await T.sync(s);
      let lv = null;
      try { lv = s.initialLevel ?? s.levels?.contents?.[0] ?? null; } catch (e) { lv = null; }
      const src = lv?.background?.src ?? s.background?.src ?? null;
      let tex = null;
      try { tex = src ? await load(src, { fallback: null }) : null; } catch (e) { tex = null; }
      const e = ch.cat.find((x) => x.id === id), m = ch.maps.find((x) => x.id === id);
      // a map with holes (an inset at another scale, a title box, a frame): a drop in one is not travel, and the token
      // goes back; tried on the map's biggest hole
      let hole = null;
      if (m?.holes?.length) {
        const a = T.party("campaign")[0], td = s.tokens.find((k) => k.actorId === a?.id), d = s.dimensions ?? s.getDimensions();
        const big = m.holes.reduce((x, h) => ((h[2] - h[0]) * (h[3] - h[1]) > (x[2] - x[0]) * (x[3] - x[1]) ? h : x));
        const [l, t, r, b] = big, gs = d.size;
        if (td && !td.hidden) {
          const before = { x: td.x, y: td.y };
          const x = Math.round(d.sceneX + (l + r) / 200 * d.sceneWidth - (td.width ?? 1) * gs / 2), y = Math.round(d.sceneY + (t + b) / 200 * d.sceneHeight - (td.height ?? 1) * gs / 2);
          await td.update({ x, y }, { malusTravel: true, animate: false });
          const owner = game.users.find((u) => !u.isGM && u.character?.id === a.id);
          const ev = await T.onDrag(td, { x, y }, { malusTravelTest: true }, owner?.id ?? game.user.id);
          const k = s.tokens.get(td.id);
          hole = { box: big, ev: ev ?? null, back: Math.round(Math.hypot(k.x - before.x, k.y - before.y)), size: T.tokenPx(s) };
        } else hole = { box: big, skipped: "no shown token of the first PC on this map" };
      }
      out.push({ id, name: s.name, test: s.flags.world.travelTest ?? null, kind: m?.kind ?? null, src, art: e?.art ?? null, loads: !!tex, w: tex?.width ?? null, h: tex?.height ?? null,
        own: m?.own ?? null, ownOff: e?.fit?.own === false, hole, ms: Math.round(performance.now() - t0) });
    } catch (e) { out.push({ id, error: String(e?.message ?? e) }); }
  }
  return out;
}

async function sandboxSpace({ drop }) {
  const dropAt = eval(`(${drop})`), T = globalThis.MalusTravel, out = {};
  const SMs = async (args) => String(await game.macros.getName("Scene Maker").execute({ args: { space: "sandbox", ...args } }));
  const copies = T.party("sandbox"), real = T.party("campaign");
  out.copies = copies.map((x) => x.name);
  if (!copies.length) return { ...out, error: "no sandbox copies (is the sandbox built?)" };
  out.set = await SMs({ action: "journey", op: "set", who: "party", at: [55, 22], map: "reikland", why: "build test: the sandbox's start" });
  out.pin = await SMs({ action: "journey", op: "pin", name: "zz Travel test toll inn", at: [55, 22], map: "reikland", visited: true });
  out.show = await SMs({ action: "journey", op: "show", map: "reikland", go: false });
  const s = T.travelScenes("sandbox").find((x) => x.flags.world.travel.map === "reikland");
  const c = T.travelScenes("campaign").find((x) => x.flags.world.travel.map === "reikland");
  if (!s) return { ...out, error: "no sandbox test Reikland scene" };
  const isCopy = (id) => copies.some((x) => x.id === id), isReal = (id) => real.some((x) => x.id === id);
  out.scene = { name: s.name, tutorial: !!s.flags.world.tutorial, test: s.flags.world.travelTest ?? null, sameAsCampaign: !!(c && c.id === s.id) };
  out.copyTokens = s.tokens.filter((k) => isCopy(k.actorId) && !k.hidden).length;
  out.realOnSandbox = s.tokens.filter((k) => isReal(k.actorId)).length;
  out.copyOnCampaign = c ? c.tokens.filter((k) => isCopy(k.actorId)).length : null;
  const js = T.placesJournal("sandbox"), jc = T.placesJournal("campaign");
  out.journals = { sandbox: js?.name ?? null, campaign: jc?.name ?? null, same: !!(js && jc && js.id === jc.id) };
  const ss = T.readState("sandbox"), cs = T.readState("campaign");
  out.sandboxHasReal = Object.keys(ss.pcs).some(isReal);
  out.campaignHasCopy = Object.keys(cs.pcs).some(isCopy);
  out.sandboxPins = ss.places.map((p) => p.name);
  out.campaignHasToll = cs.places.some((p) => /toll inn/i.test(p.name));
  // a copy's drop by its player: a travel line in the sandbox's mode
  const a = copies[0], player = game.users.find((u) => !u.isGM && u.character?.id === a.getFlag("world", "tutorialOf")) ?? null;
  out.ownerOwns = player ? a.testUserPermission(player, "OWNER") : null;
  out.player = player?.name ?? null;
  const alt = await T.resolvePoint("sandbox", "Altdorf");
  const d = alt.error ? { error: alt.error } : await dropAt(s, a, alt.w, player);
  out.drop = d.error ? { error: d.error } : { mode: d.ev?.mode, pc: d.ev?.pc, by: d.ev?.by, miles: d.ev?.miles };
  out.where = await SMs({ action: "journey", op: "where" });
  return out;
}

async function textures() {
  const T = globalThis.MalusTravel, ch = await T.loadChain(), sh = ch.sheets ?? {};
  const out = { maxTexture: null, files: [] };
  try { const gl = canvas.app.renderer.gl; out.maxTexture = gl?.getParameter?.(gl.MAX_TEXTURE_SIZE) ?? null; } catch (e) { out.maxTexture = String(e?.message ?? e); }
  const load = foundry.canvas?.loadTexture ?? globalThis.loadTexture;
  const big = [sh.overview?.id, ...(sh.cuts ?? []).map((c) => c.id)].filter(Boolean);
  for (const id of big.slice(0, 4)) {
    const src = `${sh.dir ?? "assets/malus-maps/old-world"}/${id}.webp`;
    const t0 = performance.now();
    try { const tex = await load(src, { fallback: null }); out.files.push({ id, ms: Math.round(performance.now() - t0), w: tex?.width ?? null, h: tex?.height ?? null, ok: !!tex }); }
    catch (e) { out.files.push({ id, error: String(e?.message ?? e) }); }
  }
  return out;
}

function finish({ active, viewed }) {
  const T = globalThis.MalusTravel;
  const scenes = game.scenes.filter((s) => s.flags?.world?.travelTest === T.testing).map((s) => s.name);
  T.testRun(null);
  const jobs = [];
  if (active && game.scenes.active?.id !== active) jobs.push(game.scenes.get(active)?.activate());
  if (viewed && canvas?.scene?.id !== viewed) jobs.push(game.scenes.get(viewed)?.view());
  return Promise.all(jobs).then(() => ({ scenes, active: game.scenes.active?.name ?? null, testing: T.testing }));
}

// ---------- the checks ----------
const sm = SMcall.toString();
const s0 = await P(setup, { run: RUN, prefix: PREFIX });
info(`run ${RUN} in ${s0.user}'s window (GM ${s0.isGM}); table GM: ${s0.tableGM}; test run on: ${s0.testing}`);
check(!s0.chain.errors.length, "the map chain has no tie errors", s0.chain.errors);
info(`maps: ${s0.chain.maps.map((m) => `${m.id} (${m.kind}, ${m.span} mi)`).join("; ")}; miles per sheet px ${s0.chain.mpp}; ${s0.chain.sheetNames} names on the sheet`);
for (const id of ["reikland", "empire", "altdorf-bogenhafen", "middenland", "sea-of-claws", "nordland", "karaz-ankor", "saponatheim", "zoo-expedition-1", "zoo-expedition-2", "zoo-expedition-3"])
  check(s0.chain.maps.some((m) => m.id === id && m.kind === "region"), `${id} is tied into the chain`);
for (const id of ["bogenhafen", "altdorf", "weissbruck", "middenheim"]) check(s0.chain.maps.some((m) => m.id === id && m.kind === "town"), `the town ${id} is tied into the chain`);
check(s0.chain.maps.some((m) => m.kind === "overview"), "the world sheet's overview is in the chain");
check(s0.party.length >= 1, "PCs in the party", s0.party);
info(`party: ${s0.party.map((p) => `${p.name} (${p.owner})`).join("; ")}`);
if (s0.party.length < 2) info("only one PC: the together/apart checks are skipped");

let r;
try {
  r = await P(setAndShow, { sm }, 300000);
  check(/needs why/.test(r.noWhy), "journey set without why is refused", r.noWhy);
  check(/^Set /.test(r.set), "journey set puts the party at Altdorf", r.set);
  check(!r.altdorf.error && r.atAltdorf.every((x) => x.d != null && x.d <= 2), "each PC's world point is Altdorf's", r.atAltdorf);
  check(r.setEvents === 0, "set fires no travel line", `${r.setEvents} events`);
  info(`maps holding the party at Altdorf, closest first: ${r.holding.join(", ")}`);
  check(/Prepared|Already prepared/.test(r.show), "journey show (go: false) prepares the resting map", r.show.split("\n")[0]);
  const rest = r.scenes.find((s) => s.map === r.expectRest);
  check(!!rest && rest.name.startsWith(PREFIX) && rest.test === RUN && !rest.active, `the resting map is ${r.expectRest}, made as a test scene, not activated`, r.scenes);
  check(r.show2ms < 4000, "journey show on a scene that exists takes under 4 s", `${r.show2ms} ms`);
  check(/Prepared|Already prepared/.test(r.showReik) && /Prepared|Already prepared/.test(r.showEmpire), "journey show map: reikland and map: empire", `${r.showReik.split("\n")[0]} / ${r.showEmpire.split("\n")[0]}`);
  info(`test scenes: ${r.scenes.map((s) => `${s.name} (${s.map})`).join("; ")}`);
} catch (e) { fail("set and show", e.message); }

for (const map of ["reikland", "empire"]) {
  try {
    const L = await P(sceneLook, { map });
    if (L.error) { fail(`${map} scene`, L.error); continue; }
    for (const p of L.pcs) {
      check(p.tokens === 1 && p.hidden === false, `${map}: ${p.name} has one token, shown`, p);
      check(p.off != null && p.off <= L.size * 2, `${map}: ${p.name}'s token stands at its world point (fanned)`, `${p.off} px off, token ${L.size} px`);
      check(p.ownerOwns === true, `${map}: ${p.owner} owns ${p.name} (so can drag the token)`, p);
      check(p.sceneViewable === true, `${map}: ${p.owner} may view the scene from the scene bar`, p);
    }
  } catch (e) { fail(`${map} scene`, e.message); }
}

let D = null;
try {
  D = await P(drags, null, 300000);
  if (D.error) fail("drags", D.error);
  else {
    const [d1, d2] = D.steps;
    check(d1.ev?.kind === "travel", "a drop as its player is read as travel", d1);
    if (d1.ev) {
      info(`first drop: ${d1.ev.pc} by ${d1.ev.by}, ${d1.ev.miles} mi ${d1.ev.dir} from ${d1.ev.from}; at: ${d1.ev.at}; apart ${d1.ev.apart}; still ${JSON.stringify(d1.ev.still)}`);
      check(d1.ev.by === d1.by && d1.ev.miles > 0 && !!d1.ev.dir, "the drop names its player, miles and direction", d1.ev);
      check(d1.ms < 500, "a drag's bookkeeping takes under half a second", `${d1.ms} ms`);
    }
    check(D.aAfter.d <= 60, "the state holds the PC at the drop", D.aAfter);
    check(D.empireFollows && D.empireFollows.off <= D.empireFollows.size && !D.empireFollows.hidden, "that PC's token on the Empire map follows", D.empireFollows);
    check(D.empireLeg && D.reikLeg, "the leg is drawn on the Reikland and the Empire map", { empire: D.empireLeg, reikland: D.reikLeg });
    check(!D.reikLegColour || String(D.reikLeg).toLowerCase() === String(D.reikLegColour).toLowerCase(), "the leg is in the player's colour", { leg: D.reikLeg, player: D.reikLegColour });
    if (d2) {
      if (s0.party.length > 1) check(d1.ev?.apart === true && d2.ev?.apart === false, "a drop far from the others is flagged apart, one beside them is not", { first: d1.ev?.apart, second: d2.ev?.apart });
    }
    const d3 = D.steps[D.steps.length - 1];
    if (!D.offEdgeRoom) info("the Reikland scene has little padding: the off-edge drop lands close to the edge");
    check(d3.ev?.offMap === true && D.parked?.hidden === true, "a drop off the Reikland's edge parks its token there, hidden", { offMap: d3.ev?.offMap, parked: D.parked });
    if (D.offOnEmpire) check(D.offOnEmpire.hidden === false || D.offOnEmpire.inside === false, "and shows it on the Empire map (where the Empire map covers that point)", D.offOnEmpire);
    check(!D.showNow.error && D.showNow.map !== "reikland" && D.showNow.map === D.restNow, "show then picks a wider map that holds everyone", D.showNow);
    check(D.events === D.steps.filter((s) => s.ev).length, "one travel event per drop reached the DM Helper", `${D.events} events`);
  }
} catch (e) { fail("drags", e.message); }

// what the DM is told: watch.py's words for the events (the code under test), then the running bridge's
if (D?.evs?.length) {
  const want = new Set(D.evs.map((e) => e.actorId)).size, first = D.evs[0];
  const travelLines = (text) => String(text ?? "").split("\n").filter((l) => /dropped their token|dragged/.test(l));
  const evFile = path.join(process.env.TEMP ?? REPO, `travel-test-events-${RUN}.json`);
  fs.writeFileSync(evFile, JSON.stringify(D.evs.map((e) => ({ t: Date.now() / 1000, ...e }))));
  const py = spawnSync("python", ["-X", "utf8", "-c", "import sys, json; sys.path.insert(0, sys.argv[1]); import watch; print(watch.render_digest(json.load(open(sys.argv[2], encoding='utf-8')), 30))", path.join(REPO, "dm-kit", "panel"), evFile], { encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" } });
  const local = travelLines(py.stdout);
  info(`digest worded by watch.py here:\n${(py.stdout || py.stderr || "").trim()}`);
  check(local.length === want, "the digest has one travel line per PC that moved", local);
  check(local.some((l) => l.includes(first.pc) && /mile/.test(l)), "the line names the PC, the player and the miles", local[0]);
  let digest = null, how = "";
  try {
    await sleep(1500);
    let j = await (await fetch(`${BRIDGE}/digest`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "campaign" }), signal: AbortSignal.timeout(5000) })).json();
    if (!travelLines(j.digest).length) {
      await fetch(`${BRIDGE}/observe`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ events: D.evs }), signal: AbortSignal.timeout(5000) });
      j = await (await fetch(`${BRIDGE}/digest`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "campaign" }), signal: AbortSignal.timeout(5000) })).json();
      how = " (posted to the bridge by the test: the hidden login is not the table GM here)";
    } else how = " (sent by the hidden login's own watch)";
    digest = j.digest ?? "";
    await fetch(`${BRIDGE}/digest`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "campaign", clear: true }), signal: AbortSignal.timeout(5000) });
  } catch (e) { how = ` (bridge not reachable: ${e.message})`; }
  if (digest != null) {
    info(`digest from the running bridge${how}:\n${digest.trim()}`);
    const got = travelLines(digest);
    check(got.length === want, "the running bridge words them the same (if not: it was started before this push; node dm-kit/build-test/resume-rule/restart-bridge.mjs)", got);
  } else info(`the running bridge was not checked${how}`);
}

try {
  const M = await P(mapCmd, null, 180000);
  for (const s of M.steps) info(`${s.text}: ${JSON.stringify(s.r)} -> viewing ${s.viewedMap ?? s.viewed}`);
  const [rest, out, inn, reik, bad, back] = M.steps;
  check(rest.r?.id && rest.viewedMap === rest.r.id, "/map views the map with the party on it", rest.r);
  check(out.r?.id ? out.viewedMap === out.r.id && out.r.id !== rest.r?.id : !!out.r?.error, "/map out views a wider map (or says this is the widest)", out.r);
  check(inn.r?.id ? inn.viewedMap === inn.r.id : !!inn.r?.error, "/map in views a closer map (or says this is the closest)", inn.r);
  check(reik.r?.id === "reikland" && reik.viewedMap === "reikland", "/map reik views the Reikland", reik.r);
  check(!!(bad.r?.error || bad.r?.choices) && bad.viewed === reik.viewed, "/map with an unknown name says so and changes nothing", bad.r);
  check(back.viewed === M.backTo, "/map back returns to the scene this window was on", { back: back.viewed, before: M.backTo });
  check(M.activeSame && M.chatSame && M.othersSame, "/map changes no active scene, posts nothing, moves nobody else's view", { active: M.activeSame, chat: M.chatSame, others: M.othersSame });
  if (M.made) check(!!M.made.scene && M.made.test && !M.made.reply?.error, "a map nobody has opened is made by the GM side when a player asks", M.made);
  info("/map from a real player window (the socket round trip) is for Dustin's sitting");
} catch (e) { fail("/map", e.message); }

try {
  const H = await P(hand, { sm }, 180000);
  check(H.haltB && H.haltB.d <= 2, "halt at 0.4 stops that PC 40% along their own leg", H.haltB ?? H.haltPart);
  check(/past the leg's end/.test(H.haltPast), "halt past the leg's end is refused", H.haltPast);
  check(H.bringA == null || H.bringA <= 60, "bring puts the PC with the others", `${H.bringA} sheet px apart; ${H.bring}`);
  check(/needs why/.test(H.setNoWhy), "set without why is refused", H.setNoWhy);
  check(/drag their own tokens/.test(H.move), "journey move answers that players drag their own tokens", H.move);
  check(H.events === 0, "halt, bring and set fire no travel line", `${H.events} events`);
  check(!!H.status, "the DM Helper's status has the travel line", H.status);
  info(`status: ${H.status}`);
  info(`where:\n${H.where}`);
} catch (e) { fail("halt, bring, set", e.message); }

try {
  const N = await P(pins, { sm, run: RUN }, 240000);
  info(`open: ${N.open.split("\n").slice(0, 2).join(" | ")}`);
  check(N.activeBack, "the active scene is back after open");
  const innPin = N.afterOpen.find((p) => /zz Travel test inn/.test(p.name));
  check(innPin?.visited === true, "open of a place at the party's point adds one visited pin", N.afterOpen);
  check(N.afterBeside === N.afterOpen.length && /no new pin/.test(N.beside), "a second place beside it adds none", N.beside);
  check(/heard of/.test(N.heard), "pin without visited is a heard-of pin", N.heard);
  const L = await P(sceneLook, { map: "reikland" });
  const vis = L.notes.find((n) => /inn/.test(n.place)), heard = L.notes.find((n) => /rumour/.test(n.place));
  check(vis && heard && heard.size < vis.size && /a8a8a8/i.test(heard.tint), "the heard-of marker is smaller and fainter", { visited: vis, heard });
  const lv = L.labels.find((d) => /inn/.test(d.place)), lh = L.labels.find((d) => /rumour/.test(d.place));
  check(lv && lh && lh.fillAlpha < lv.fillAlpha, "its banner is fainter too", { visited: lv, heard: lh });
  check(L.notes.length > 0 && L.notes.every((n) => n.pageOk), "every pin opens its page in the places journal", L.notes);
  check(vis && heard && /inn/.test(vis.text ?? "") && /rumour/.test(heard.text ?? "") && !/Places you've been/.test(`${vis.label ?? ""}${heard.label ?? ""}`),
    "each pin is labelled with its place's name, not the journal's", L.notes.map((n) => ({ text: n.text, label: n.label })));
} catch (e) { fail("pins", e.message); }

try {
  const B = await P(rebuildKeeps, { sm }, 180000);
  info(`rebuild: ${B.answer}`);
  check(!B.error && B.after.pcTokens === B.before.pcTokens && B.after.pins === B.before.pins && B.after.legs === B.before.legs, "rebuild of a travel map keeps its tokens, pins and legs", B);
} catch (e) { fail("rebuild", e.message); }

// ---------- Build 2 checks ----------
const drop = dropAt.toString(), seg = segOff.toString();
// own-scale miles (R2: the closest official map with its own printed scale that is kept, the Core Reikland's)
if (D?.steps?.[0]?.ev) {
  const e = D.steps[0].ev;
  info(`Altdorf to Bögenhafen as dropped: ${e.miles} mi; miles per sheet px in the event ${e.mpp?.toFixed?.(4)}, the sheet's ${e.mppSheet?.toFixed?.(4)}`);
  check(e.miles >= 70 && e.miles <= 130, "the drop's miles are the Core Reikland map's (about 100 straight, Altdorf to Bögenhafen)", `${e.miles} mi`);
  check(e.mppSheet && Math.abs(e.mpp - e.mppSheet) / e.mppSheet > 0.02, "the event's miles per px come from that map's own scale, not the sheet's", { mpp: e.mpp, sheet: e.mppSheet });
}

let RT = null;
try {
  RT = await P(routeTrail, { sm, drop, seg }, 300000);
  if (RT.error) fail("route and trail", RT.error);
  else {
    check(/needs via/.test(RT.routeNone), "route without via is refused", RT.routeNone);
    check(/by way of Weissbruck/.test(RT.route) && RT.via?.length === 1, "route redraws the last leg by way of Weissbruck", RT.route);
    info(`routed: ${RT.long} mi that way, ${RT.straight} mi straight (miles by ${RT.milesBy?.by})`);
    check(RT.long > RT.straight && RT.long < RT.straight * 1.5, "the routed leg is longer than the straight one, not absurdly", { long: RT.long, straight: RT.straight });
    check(RT.milesBy?.by === "reikland", "its miles are by the Core Reikland map", RT.milesBy);
    check(RT.dots.n >= 5 && RT.dots.n <= 40, "the leg is drawn as dots (5 to 40) on the Reikland", RT.dots);
    check(RT.dots.maxOff <= Math.max(4, RT.size * 0.1), "every dot lies on the path through Weissbruck", `${RT.dots.maxOff} px off at most, token ${RT.size} px`);
    check(RT.viaNear <= RT.size * 0.6 && RT.viaOffStraight > RT.size * 0.5, "a dot passes by Weissbruck, which the straight line misses", { viaNear: RT.viaNear, viaOffStraight: RT.viaOffStraight, size: RT.size });
    check(RT.dots.alphas.length === 1 && RT.dots.alphas[0] >= 0.7, "this journey's dots are strong", RT.dots.alphas);
    check(RT.dots.shapes.every((x) => x === "e") && RT.dots.elevation.every((x) => x === 0), "dots are small ellipses under the tokens", RT.dots);
    check(!RT.colour || RT.dots.colours.every((x) => x.toLowerCase() === RT.colour.toLowerCase()), "in the player's colour", { dots: RT.dots.colours, player: RT.colour });
    check(RT.older > 0, "older legs are still drawn, fainter", `${RT.older} faint dots`);
    check(RT.haltOff <= 1 && RT.haltOffStraight > RT.haltOff + 1, "halt at 0.5 stops on the routed road, not on the straight line", { offRoute: RT.haltOff, offStraight: RT.haltOffStraight, part: RT.haltPart });
    check(/\(routed\)/.test(RT.trail) && /\[older\]/.test(RT.trail), "trail lists the legs, the routed one and older ones marked", RT.trail);
    check(RT.counts.cleared.visible === 0 && RT.counts.cleared.all === RT.counts.before.all, "trail clear hides every dot and deletes none", RT.counts);
    check(/No legs drawn since the trail was cleared/.test(RT.trailAfterClear), "trail then says nothing is drawn since", RT.trailAfterClear);
    check(RT.counts.shown.visible === RT.counts.before.visible && RT.counts.shown.all === RT.counts.before.all, "trail show brings the same dots back, making none", RT.counts);
    info(`trail:\n${RT.trail}`);
  }
} catch (e) { fail("route and trail", e.message); }

let TW = null;
try {
  TW = await P(towns, { sm, drop }, 300000);
  if (TW.error) fail("town maps", `${TW.error}; open: ${TW.open}`);
  else {
    info(`town open: ${TW.open.split("\n").slice(0, 2).join(" | ")}`);
    check(/Prepared|Already prepared/.test(TW.open) && TW.scene.test, "town open (go: false) prepares Bögenhafen's own map as a test scene", TW.scene);
    info(`Bögenhafen: world point ${TW.scene.at}, reach ${TW.scene.reach}, way in ${TW.scene.enter}, scale ${TW.scene.scaleOk ? "the module's own" : "none"}`);
    check(TW.outside.every((p) => p.tokens === 1 && p.hidden === true), "PCs out of the town have a token there, hidden", TW.outside);
    check(/needs why/.test(TW.noWhy), "town set without why is refused", TW.noWhy);
    check(/drag their own tokens/.test(TW.move), "town move is refused: players drag", TW.move);
    check(/^Set /.test(TW.townSet), "town set brings the party into the town", TW.townSet);
    check(TW.inside.every((p) => p.hidden === false && p.dAt != null && p.dAt <= TW.scene.reach && p.offEnter <= TW.size * 2), "each PC's token stands at the way in, shown, and their world point is the town's", TW.inside);
    check(TW.show.kind === "town" && TW.show.map === "bogenhafen", "journey show with everyone in the town picks the town's map", TW.show);
    check(/^Set /.test(TW.setA) && TW.aSpot != null && TW.aSpot <= TW.size, "town set at [30, 40] puts that PC there", { answer: TW.setA, off: TW.aSpot });
    check(TW.setEvents === 0, "town open and set fire no travel line", `${TW.setEvents} events`);
    check(TW.drop?.kind === "travel" && TW.drop?.town === true, "a drop on the town map is a travel event marked town", TW.drop);
    check(TW.aTown && Math.abs(TW.aTown.u[0] - 62) <= 1 && Math.abs(TW.aTown.u[1] - 58) <= 1 && TW.aStill <= TW.scene.reach, "it moves only that PC's spot in the town", { town: TW.aTown, worldOff: TW.aStill });
    check(TW.legsSame, "a town drop draws no leg");
    if (TW.scene.scaleOk) check(TW.drop?.mpp > 0 && TW.drop?.fromW && TW.drop?.toW, "with the module's scale, the event carries yards (mpp, from, to)", TW.drop);
    check(/In Bögenhafen:/.test(TW.where), "town where says who is where in the town", TW.where);
    check(/Bögenhafen/.test(TW.jwhere), "journey where says that PC is in Bögenhafen", TW.jwhere);
    if (TW.reikA) check(!TW.reikA.hidden && TW.reikA.off <= TW.reikA.size * 2, "the Reikland shows that PC at the town", TW.reikA);
    if (TW.outDrop) check(!TW.outDrop.town && TW.afterOut.hidden === true, "a drop on the Reikland out of the town hides their token on the town map", { drop: TW.outDrop, after: TW.afterOut });
    info(`town where:\n${TW.where}`);
  }
} catch (e) { fail("town maps", e.message); }

// what the DM is told of a town drop: watch.py's words
if (TW?.drop?.town) {
  const evFile = path.join(process.env.TEMP ?? REPO, `travel-test-town-${RUN}.json`);
  fs.writeFileSync(evFile, JSON.stringify([{ t: Date.now() / 1000, ...TW.drop }]));
  const py = spawnSync("python", ["-X", "utf8", "-c", "import sys, json; sys.path.insert(0, sys.argv[1]); import watch; print(watch.render_digest(json.load(open(sys.argv[2], encoding='utf-8')), 30))", path.join(REPO, "dm-kit", "panel"), evFile], { encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" } });
  info(`town drop worded by watch.py:\n${(py.stdout || py.stderr || "").trim()}`);
  check(/inside the town: no road to play/.test(py.stdout ?? ""), "the digest says a town drop is a walk in the town", (py.stdout || py.stderr || "").trim());
}

const NEW_MAPS = ["sea-of-claws", "nordland", "karaz-ankor", "saponatheim", "zoo-expedition-1", "zoo-expedition-2", "zoo-expedition-3", "altdorf-bogenhafen", "reikland", "middenland", "empire"];   // the last three for their holes
try {
  const NM = await P(newMaps, { ids: NEW_MAPS }, 600000);
  for (const m of NM) {
    if (m.error) { fail(`the ${m.id} map`, m.error); continue; }
    check(m.test && m.loads, `the ${m.id} map is made (a test scene) and its picture loads`, `${m.name}: ${m.src} ${m.w} x ${m.h}, ${m.ms} ms`);
    if (m.art) check(m.src === m.art, `the ${m.id} map shows its unlabelled picture`, { src: m.src, art: m.art });
    info(`${m.id}: ${m.kind}, own scale ${m.own ? `${Math.round(m.own.across)} x ${Math.round(m.own.down)} mi` : m.ownOff ? "not kept (own: false, its printed bar runs long), so the sheet's" : "none (the sheet's)"}`);
    if (m.hole?.skipped) info(`${m.id}: the hole's drop not tried (${m.hole.skipped})`);
    else if (m.hole) check(m.hole.ev === null && m.hole.back <= m.hole.size, `${m.id}: a drop on its biggest hole (${m.hole.box.join(", ")}) is no travel, and the token goes back`, m.hole);
  }
} catch (e) { fail("the new maps", e.message); }

try {
  const SB = await P(sandboxSpace, { drop }, 300000);
  if (SB.error) fail("the sandbox's travel maps", SB.error);
  else {
    info(`sandbox copies: ${SB.copies.join(", ")}; ${SB.set}`);
    check(SB.scene.tutorial && SB.scene.test && !SB.scene.sameAsCampaign, "the sandbox has its own Reikland scene (sandbox-flagged)", SB.scene);
    check(SB.copyTokens === SB.copies.length && SB.realOnSandbox === 0, "on it only the copies' tokens, shown", { copies: SB.copyTokens, real: SB.realOnSandbox });
    check(SB.copyOnCampaign === 0, "no copy token on the campaign's map", SB.copyOnCampaign);
    check(!SB.journals.same && /\(Sandbox\)/.test(SB.journals.sandbox ?? ""), "the sandbox keeps its own state journal", SB.journals);
    check(!SB.sandboxHasReal && !SB.campaignHasCopy, "each state holds only its own PCs", { sandboxHasReal: SB.sandboxHasReal, campaignHasCopy: SB.campaignHasCopy });
    check(SB.sandboxPins.some((n) => /toll inn/i.test(n)) && !SB.campaignHasToll, "a sandbox pin stays in the sandbox", SB.sandboxPins);
    if (SB.player) check(SB.ownerOwns === true, `${SB.player} owns their copy (so can drag it)`, SB.ownerOwns);
    check(SB.drop?.mode === "tutorial" && SB.drop?.miles > 0, "a copy's drop is a travel line in the sandbox's mode", SB.drop);
    info(`sandbox where:\n${SB.where}`);
  }
} catch (e) { fail("the sandbox's travel maps", e.message); }

try {
  const X = await P(textures, null, 240000);
  info(`max texture size in this window: ${X.maxTexture}`);
  for (const f of X.files) check(f.ok && !f.error, `the ${f.id} sheet loads as a texture`, f.error ?? `${f.w} x ${f.h} in ${f.ms} ms`);
} catch (e) { fail("textures", e.message); }

const F = await P(finish, { active: s0.active, viewed: s0.viewed });
check(F.testing == null, "the test run is off again");
info(`active scene: ${F.active}`);
info(`scenes this run made (picture these with node tools/world-change.mjs picture "<name>"): ${F.scenes.join("; ")}`);
info(`--cleanup bins them (and the test journal) after Dustin's OK`);
console.log(fails ? `${fails} step(s) FAILED` : "all steps passed");
process.exit(fails ? 1 : 0);
