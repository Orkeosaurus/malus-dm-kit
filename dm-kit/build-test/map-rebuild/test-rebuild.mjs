// Map rebuild (2026-11-19, thread "Finish the map rebuild in the repo"): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/handoff-map-rebuild.md ("Test in Foundry").
//
//   node dm-kit/build-test/map-rebuild/test-rebuild.mjs            run every check
//   node dm-kit/build-test/map-rebuild/test-rebuild.mjs --cleanup  run them, then delete the scenes THIS test made
//                                                                  (flag world.rebuildTest) and their start files,
//                                                                  only with Dustin's OK (given 2026-11-19)
//   node dm-kit/build-test/map-rebuild/test-rebuild.mjs --sweep    no checks: only remove start files left by test
//                                                                  scenes that no longer exist
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// and scene-maker.js deployed (tools/deploy.ps1). It makes its own throwaway scenes, named "zz Rebuild test ...",
// in the campaign space; a PC token (a "(Tutorial)" copy if there is one) and two Core "Human" tokens go on them.
// It changes no other scene and no actor sheet, and puts the active scene back at the end. Back up the world first.
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed. Self-contained: dm-kit is a
// link to the DM's folder, so this file imports nothing from tools/.

import fs from "node:fs";
import path from "node:path";

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000";
const CLEANUP = process.argv.includes("--cleanup"), SWEEP = process.argv.includes("--sweep");
const TEST_PREFIX = "zz Rebuild test";

async function findGamePage() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return null; }
  return pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`)) ?? null;
}
function evaluate(page, expression, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== 1) return;
      clearTimeout(t); ws.close();
      if (m.result?.exceptionDetails) reject(new Error(m.result.exceptionDetails.exception?.description ?? "page error"));
      else resolve(m.result?.result?.value);
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}
let page;
const inPage = (fn, arg = null) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`);

let failed = 0;
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const info = (name, detail) => console.log(`INFO  ${name}: ${String(detail).replace(/\n/g, "\n      ")}`);

// ---------- in-page helpers (run in the Claude login's page) ----------
function setup() {
  const SM = async (a) => {
    const m = game.macros.getName("Scene Maker");
    if (!m) throw new Error("no Scene Maker macro");
    return String(await m.execute({ args: { space: "campaign", ...a } }));
  };
  const STARTS = `worlds/${game.world.id}/scene-starts`;
  const start = async (id) => { const r = await fetch(`${STARTS}/${id}.json?t=${Date.now()}`, { cache: "no-store" }); return r.ok ? r.json() : null; };
  const mark = async (s) => { if (s && !s.getFlag("world", "rebuildTest")) await s.setFlag("world", "rebuildTest", true); return s; };
  const byName = (n) => game.scenes.find((s) => s.name === n) ?? null;
  const centre = (s, t) => ({ x: t.x + (t.width * s.grid.size) / 2, y: t.y + (t.height * s.grid.size) / 2 });
  window.__rebuildTest = { SM, start, mark, byName, centre };
  return { ready: game.ready, world: game.world.id, gm: game.user.isGM, user: game.user.name,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name), active: game.scenes.active?.id ?? null,
    hasMacro: !!game.macros.getName("Scene Maker") };
}

async function deployedIsNew() {
  const r = await fetch(`worlds/${game.world.id}/dm-helper/scene-maker.js?t=${Date.now()}`, { cache: "no-store" });
  const t = r.ok ? await r.text() : "";
  return { open: t.includes(`keepQuiet(scene, "made by open")`), list: t.includes("async function listStarts") };
}

// a battle map from the catalogue with a door and a few walls, preferring the EiS fan maps
async function pickMap() {
  const r = await fetch(`worlds/${game.world.id}/dm-helper/map-catalogue.json?t=${Date.now()}`, { cache: "no-store" });
  const maps = (await r.json()).maps ?? [];
  const battle = maps.filter((e) => e.kind === "battle" && !e.floors && !e.camp)
    .sort((p, q) => (q.source?.pack?.includes("eis") ? 1 : 0) - (p.source?.pack?.includes("eis") ? 1 : 0));
  for (const e of battle) {
    const pack = game.packs.get(e.source?.pack); if (!pack) continue;
    const doc = await pack.getDocument(e.source.id); if (!doc) continue;
    const walls = doc.walls.size, doors = doc.walls.filter((w) => w.door).length;
    if (doors >= 1 && walls - doors >= 2) return { id: e.id, title: e.title, walls, doors };
  }
  return null;
}
async function pickTown() {
  const r = await fetch(`worlds/${game.world.id}/dm-helper/map-catalogue.json?t=${Date.now()}`, { cache: "no-store" });
  const e = ((await r.json()).maps ?? []).find((x) => x.kind === "town" && game.packs.get(x.source?.pack));
  return e ? { id: e.id, title: e.title } : null;
}

// T1: open a throwaway copy (go: false) and see that its start was kept by itself
async function t1open({ name, map }) {
  const { SM, start, mark, byName } = window.__rebuildTest;
  if (byName(name)) return { error: `"${name}" already exists from an earlier run: delete it (or run with --cleanup) first` };
  const said = await SM({ action: "open", place: name, map, go: false });
  const s = await mark(byName(name));
  if (!s) return { said, error: "no scene made" };
  const st = await start(s.id);
  return { said, id: s.id, kept: !!st, why: st?.why ?? null, startWalls: st?.scene?.walls?.length ?? null, walls: s.walls.size,
    tokens: s.tokens.size };
}

// T2: a PC token and one standing NPC on it, then keep that as the start
async function t2setup({ name }) {
  const { SM, start, byName } = window.__rebuildTest;
  const s = byName(name);
  const pc = game.actors.find((x) => x.getFlag?.("world", "tutorialCopy")) ?? game.actors.find((x) => x.type === "character");
  if (!pc) return { error: "no character actor to place" };
  const d = s.dimensions ?? s.getDimensions();
  const at = { x: Math.round(d.sceneX + d.sceneWidth * 0.3), y: Math.round(d.sceneY + d.sceneHeight * 0.5) };
  const td = await pc.getTokenDocument({ x: at.x, y: at.y, hidden: false }, { parent: s });
  const [pt] = await s.createEmbeddedDocuments("Token", [td.toObject()]);
  const cast = await SM({ action: "cast", place: name, who: [{ name: "Human", label: "Rebuild test guard", at: "centre", hidden: false, side: "neutral" }] });
  const guard = s.tokens.find((t) => t.name.startsWith("Rebuild test guard"));
  const kept = await SM({ action: "rebuild", scene: name, keep: true });
  const st = await start(s.id);
  const door = s.walls.find((w) => w.door);
  const plain = s.walls.filter((w) => !w.door);
  return { cast, kept, pc: pc.name, pcToken: pt?.id, pcAt: { x: pt.x, y: pt.y }, guard: guard?.id ?? null, guardAt: guard ? { x: guard.x, y: guard.y } : null,
    startTokens: st?.scene?.tokens?.length ?? null, walls: s.walls.map((w) => w.id).sort(), lights: s.lights.map((l) => l.id).sort(),
    door: door ? { id: door.id, ds: door.ds } : null, gone: plain[0]?.id, moved: plain[1] ? { id: plain[1].id, c: [...plain[1].c] } : null };
}

// T3: play happens on it
async function t3change({ name, base }) {
  const { SM, byName } = window.__rebuildTest;
  const s = byName(name);
  await s.deleteEmbeddedDocuments("Wall", [base.gone]);
  if (base.moved) await s.updateEmbeddedDocuments("Wall", [{ _id: base.moved.id, c: base.moved.c.map((v) => v + 40) }]);
  if (base.door) await s.updateEmbeddedDocuments("Wall", [{ _id: base.door.id, ds: base.door.ds === 1 ? 0 : 1 }]);
  const d = s.dimensions ?? s.getDimensions();
  const [l] = await s.createEmbeddedDocuments("AmbientLight", [{ x: Math.round(d.sceneX + 200), y: Math.round(d.sceneY + 200), config: { dim: 10, bright: 5 } }]);
  const cast = await SM({ action: "cast", place: name, who: [{ name: "Human", label: "Rebuild test intruder" }] });   // hidden by default
  await s.updateEmbeddedDocuments("Token", [{ _id: base.pcToken, x: base.pcAt.x + 300, y: base.pcAt.y }, ...(base.guard ? [{ _id: base.guard, x: base.guardAt.x + 200, y: base.guardAt.y + 200 }] : [])]);
  await s.activate();
  let fog = null;
  try {
    const F = getDocumentClass("FogExploration");
    await F.create({ scene: s.id, user: game.user.id });
    fog = (await F.database.get(F, { query: { scene: s.id } })).length;
  } catch (e) { fog = `could not check (${e.message})`; }
  const at = (id) => { const t = id && s.tokens.get(id); return t ? { x: t.x, y: t.y } : null; };
  return { light: l?.id, cast, fog, active: game.scenes.active?.id === s.id, pcNow: at(base.pcToken), guardNow: at(base.guard),
    intruders: s.tokens.filter((t) => t.name.startsWith("Rebuild test intruder")).map((t) => ({ id: t.id, hidden: t.hidden })) };
}

// the state of the test map now
async function state({ name, base }) {
  const { byName } = window.__rebuildTest;
  const s = byName(name);
  if (!s) return { missing: true };
  const tok = (id) => { const t = id && s.tokens.get(id); return t ? { x: t.x, y: t.y } : null; };
  let fog = null;
  try { const F = getDocumentClass("FogExploration"); fog = (await F.database.get(F, { query: { scene: s.id } })).length; }
  catch (e) { fog = `could not check (${e.message})`; }
  return { id: s.id, active: game.scenes.active?.id === s.id, walls: s.walls.map((w) => w.id).sort(), lights: s.lights.map((l) => l.id).sort(),
    door: base.door ? s.walls.get(base.door.id)?.ds ?? null : null, moved: base.moved ? [...(s.walls.get(base.moved.id)?.c ?? [])] : null,
    pc: tok(base.pcToken), guard: tok(base.guard), intruders: s.tokens.filter((t) => t.name.startsWith("Rebuild test intruder")).length, fog };
}
async function sm(a) { return await window.__rebuildTest.SM(a); }

// T7: a fight on the map refuses a rebuild (the combat is never started, then deleted)
async function t7fight({ name, base }) {
  const { SM, byName } = window.__rebuildTest;
  const s = byName(name);
  const t = s.tokens.get(base.guard) ?? s.tokens.find((x) => !x.actor?.hasPlayerOwner);
  const c = await Combat.create({ scene: s.id, active: false });
  await c.createEmbeddedDocuments("Combatant", [{ tokenId: t.id, sceneId: s.id, actorId: t.actorId }]);
  const said = await SM({ action: "rebuild", scene: name });
  await c.delete();
  return { said, combatGone: !game.combats.get(c.id) };
}

// T8: a scene with no start and no source
async function t8bare({ name }) {
  const { SM, mark, byName } = window.__rebuildTest;
  if (!byName(name)) await mark(await Scene.create({ name, width: 1000, height: 1000, navigation: false }));
  return { said: await SM({ action: "rebuild", scene: name }) };
}

// T9: a town map keeps its start by itself; a rebuild keeps its pins and party marker as they are now
async function t9town({ name, map }) {
  const { SM, start, mark, byName } = window.__rebuildTest;
  if (byName(name)) return { error: `"${name}" already exists from an earlier run` };
  const said = await SM({ action: "town", place: name, map, go: false });
  const s = await mark(byName(name));
  if (!s) return { said, error: "no town scene made" };
  const kept = !!(await start(s.id));
  const d = s.dimensions ?? s.getDimensions(), cx = Math.round(d.sceneX + d.sceneWidth / 2), cy = Math.round(d.sceneY + d.sceneHeight / 2);
  const [marker] = await s.createEmbeddedDocuments("Tile", [{ x: cx, y: cy, width: 80, height: 80, texture: { src: "icons/svg/target.svg" }, flags: { world: { sceneMaker: { marker: true } } } }]);
  const [pin] = await s.createEmbeddedDocuments("Drawing", [{ x: cx, y: cy + 100, shape: { type: "r", width: 200, height: 40 }, text: "Test pin", flags: { world: { sceneMaker: { pin: "Test pin" } } } }]);
  const [junk] = await s.createEmbeddedDocuments("Drawing", [{ x: cx, y: cy + 200, shape: { type: "r", width: 200, height: 40 }, text: "Not on the start" }]);
  const rebuilt = await SM({ action: "rebuild", scene: name });
  const n = byName(name);
  return { said, kept, rebuilt, marker: !!n.tiles.get(marker.id), pin: !!n.drawings.get(pin.id), junk: !!n.drawings.get(junk.id) };
}

// T10: make and build keep their starts by themselves
async function t10made({ make, build }) {
  const { SM, start, mark, byName } = window.__rebuildTest;
  const out = {};
  if (!byName(make)) out.make = await SM({ action: "make", place: make, kind: "cave", go: false });
  if (!byName(build)) out.build = await SM({ action: "build", place: build, kind: "room", rooms: ["taproom"], in_break: true });
  for (const [k, n] of [["make", make], ["build", build]]) {
    const s = await mark(byName(n));
    const st = s ? await start(s.id) : null;
    out[`${k}Kept`] = !!st; out[`${k}Walls`] = [st?.scene?.walls?.length ?? null, s?.walls?.size ?? null];
  }
  return out;
}

function sceneIds() { return game.scenes.map((s) => s.id); }
async function purge() {   // this test's own scenes from an earlier run (only with --cleanup)
  const mine = game.scenes.filter((s) => s.getFlag("world", "rebuildTest") && s.name.startsWith("zz Rebuild test"));
  for (const s of mine) await s.delete();
  return mine.map((s) => s.name);
}
async function finish({ active, cleanup }) {
  const back = active && game.scenes.get(active);
  if (back && !back.active) await back.activate();
  let deleted = [];
  if (cleanup) {
    const mine = game.scenes.filter((s) => s.getFlag("world", "rebuildTest") && s.name.startsWith("zz Rebuild test"));
    deleted = mine.map((s) => s.name);
    for (const s of mine) await s.delete();
  }
  const left = game.scenes.filter((s) => s.getFlag("world", "rebuildTest")).map((s) => s.name);
  delete window.__rebuildTest;
  return { active: game.scenes.active?.name ?? null, deleted, left };
}

// Start files (<id>.json, <id>.before.json) of THIS test's scenes that no longer exist. Foundry gives a client no way
// to delete a file, so this runs in Node on the PC. A file is removed only when its scene id is gone from the world and
// the scene name saved in it starts with "zz Rebuild test"; every other start, and every .before copy of a real map
// (the only copy of a map whose rebuild failed), stays.
function sweepStarts(world, alive) {
  const dir = path.join(process.env.LOCALAPPDATA ?? "", "FoundryVTT", "Data", "worlds", world, "scene-starts");
  if (!process.env.LOCALAPPDATA || !fs.existsSync(dir)) return { dir, removed: [], error: "folder not found" };
  const removed = [];
  for (const f of fs.readdirSync(dir)) {
    const m = /^([A-Za-z0-9]{16})(\.before)?\.json$/.exec(f);
    if (!m || alive.has(m[1])) continue;
    let name = "";
    try { name = String(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).name ?? ""); } catch { continue; }
    if (!name.startsWith(TEST_PREFIX)) continue;
    fs.unlinkSync(path.join(dir, f));
    removed.push(`${f} (${name})`);
  }
  return { dir, removed };
}
async function sweep(world) {
  const r = sweepStarts(world, new Set(await inPage(sceneIds)));
  if (r.error) info("start files", `${r.error}: ${r.dir}`);
  else info(`start files removed from ${r.dir}`, r.removed.join(", ") || "none");
  return r;
}

// ---------- the run ----------
const NAME = "zz Rebuild test map", TOWN = "zz Rebuild test town", BARE = "zz Rebuild test bare",
  MAKE = "zz Rebuild test cave", BUILD = "zz Rebuild test room";
const same = (p, q) => JSON.stringify(p) === JSON.stringify(q);

async function main() {
  page = await findGamePage();
  if (!page) { console.log("STOP  the hidden Claude login is not in the world (start Foundry, then dm-kit\\panel\\claude-login.mjs)"); return 2; }
  const pre = await inPage(setup);
  if (!pre.ready || pre.world !== "malus" || !pre.gm) { console.log(`STOP  not the Malus world as a GM (${JSON.stringify(pre)})`); return 2; }
  if (pre.players.length) { console.log(`STOP  players are logged in (${pre.players.join(", ")}): this test waits until they leave`); return 2; }
  if (!pre.hasMacro) { console.log("STOP  no Scene Maker macro in the world"); return 2; }
  if (SWEEP) { const r = await sweep(pre.world); return r.error ? 1 : 0; }
  const dep = await inPage(deployedIsNew);
  if (!dep.open || !dep.list) { console.log("STOP  the deployed scene-maker.js is older than this test: run tools/deploy.ps1 first"); return 2; }
  info("logged in as", pre.user);
  if (CLEANUP) { const old = await inPage(purge); if (old.length) info("deleted from an earlier run", old.join(", ")); }

  let base = null;
  try {
    const map = await inPage(pickMap);
    if (!map) { check("a catalogue battle map with a door to test on", false, "none found"); return 1; }
    info("test map", `${map.id} (${map.title}): ${map.walls} walls, ${map.doors} doors`);

    const t1 = await inPage(t1open, { name: NAME, map: map.id });
    if (t1.error) { check("open makes the throwaway map", false, t1.error); return 1; }
    check("open keeps a new map's start by itself", t1.kept && t1.why === "made by open", `why: ${t1.why}`);
    check("the kept start has the map's walls and no tokens", t1.startWalls === t1.walls && t1.tokens === 0, `${t1.startWalls} of ${t1.walls} walls`);

    base = await inPage(t2setup, { name: NAME });
    if (base.error) { check("set up the start", false, base.error); return 1; }
    info("cast the standing NPC", base.cast);
    check("keep: true saves the map with its PC and NPC tokens", base.startTokens === 2 && /Start kept/.test(base.kept), `${base.startTokens} tokens`);

    const t3 = await inPage(t3change, { name: NAME, base });
    info("cast the hidden intruder", t3.cast);
    check("the play changes went in", t3.active && t3.intruders.length === 1 && t3.intruders[0].hidden && !same(t3.pcNow, base.pcAt),
      `active ${t3.active}, PC moved ${!same(t3.pcNow, base.pcAt)}`);
    const fogBefore = t3.fog;

    const r4 = await inPage(sm, { action: "rebuild", scene: NAME });
    info("rebuild answered", r4);
    const s4 = await inPage(state, { name: NAME, base });
    check("same scene id after the rebuild", s4.id === t1.id);
    check("walls back as they started (deleted one back)", same(s4.walls, base.walls));
    check("moved wall back in its place", !base.moved || same(s4.moved, base.moved.c));
    check("door back as it started", !base.door || s4.door === base.door.ds);
    check("added light gone", same(s4.lights, base.lights));
    check("cast intruder taken off", s4.intruders === 0 && /Taken off \(not on the start\): Rebuild test intruder/.test(r4));
    check("standing NPC back at its start", same(s4.guard, base.guardAt));
    check("PC token left where it was", same(s4.pc, t3.pcNow));
    check("the map is the active scene again", s4.active);
    if (typeof fogBefore === "number" && typeof s4.fog === "number") check("fog of war starts fresh", fogBefore >= 1 && s4.fog === 0, `${fogBefore} -> ${s4.fog}`);
    else info("fog of war", `${fogBefore} -> ${s4.fog}; look at it by eye`);

    const r5 = await inPage(sm, { action: "rebuild", scene: NAME, party: "start" });
    const s5 = await inPage(state, { name: NAME, base });
    check("party: \"start\" puts the PC back at its start", same(s5.pc, base.pcAt) && /Back at their start/.test(r5), r5.split("\n")[1] ?? "");

    await inPage(sm, { action: "rebuild", scene: NAME, undo: true });
    const s6 = await inPage(state, { name: NAME, base });
    check("undo brings back the map as it was (PC where it stood)", same(s6.pc, t3.pcNow));
    await inPage(sm, { action: "rebuild", scene: NAME, undo: true });
    const s6b = await inPage(state, { name: NAME, base });
    check("undo again redoes the rebuild", same(s6b.pc, base.pcAt) && s6b.id === t1.id);

    const t7 = await inPage(t7fight, { name: NAME, base });
    check("refused while a fight runs on the map", /A fight is running/.test(t7.said) && t7.combatGone, t7.said);

    const t8 = await inPage(t8bare, { name: BARE });
    check("a scene with no start and no source is refused with the keep hint", /cannot be rebuilt/.test(t8.said) && /keep: true/.test(t8.said), t8.said);

    const town = await inPage(pickTown);
    if (!town) info("town map", "no town map in the catalogue: skipped");
    else {
      const t9 = await inPage(t9town, { name: TOWN, map: town.id });
      if (t9.error) check("town makes the throwaway town map", false, t9.error);
      else {
        check("town keeps a new map's start by itself", t9.kept);
        check("town rebuild keeps the pin and the party marker, drops the rest", t9.marker && t9.pin && !t9.junk, t9.rebuilt.split("\n")[0]);
      }
    }

    const t10 = await inPage(t10made, { make: MAKE, build: BUILD });
    check("make keeps a new place's start by itself", t10.makeKept, `walls start/now ${t10.makeWalls}`);
    check("build keeps a new place's start by itself", t10.buildKept, `walls start/now ${t10.buildWalls}`);

    const list = await inPage(sm, { action: "rebuild", op: "list" });
    const line = (start) => list.split("\n").find((l) => l.startsWith(start)) ?? "";
    const kept = line("From a kept start"), keptN = Number(/\((\d+)\)/.exec(kept)?.[1] ?? 0);
    const elsewhere = ["From the compendium", "Only by their builder", "Cannot be rebuilt yet"].some((k) => line(k).includes(NAME));
    // the kept line shows at most 40 names, so the test map may be in its "+N more"
    check("op: \"list\" counts the test map as kept", keptN >= 1 && !elsewhere && (kept.includes(NAME) || /\+\d+ more/.test(kept)),
      `${keptN} kept${kept.includes(NAME) ? ", named" : ", in the +N more"}`);
    info("rebuild list (campaign)", list);
    console.log("INFO  journey maps are not tested here: journey reuses the campaign's own Journey scene. Same code path as town.");
  } catch (e) {
    check("the run finished without an error", false, e.message);
  } finally {
    const f = await inPage(finish, { active: pre.active, cleanup: CLEANUP }).catch((e) => ({ error: e.message }));
    info("active scene put back", f.active ?? f.error);
    if (CLEANUP) {
      info("deleted (this test's own scenes)", f.deleted?.join(", ") || "none");
      const r = await sweep(pre.world).catch((e) => ({ error: e.message }));
      if (r.error) check("start files of the deleted test scenes removed", false, r.error);
    }
    if (f.left?.length) info("throwaway scenes left (run again with --cleanup after Dustin's OK)", f.left.join(", "));
  }
  console.log(failed ? `\n${failed} check(s) FAILED` : "\nALL CHECKS PASSED");
  return failed ? 1 : 0;
}

main().then((code) => process.exit(code), (e) => { console.log(`FAIL  ${e.message}`); process.exit(1); });
