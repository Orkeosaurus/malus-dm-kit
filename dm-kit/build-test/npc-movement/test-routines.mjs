// NPC state and movement Build 2 (issue #24, 2026-11-27): routines, hirelings who follow, people who left. The real test
// in Foundry, for the PC step. Brief: project-files/briefs/npc-state-movement.md ("Build 2").
//
//   node dm-kit/build-test/npc-movement/test-movement.mjs    first: Build 1's test (it makes the test scene)
//   node dm-kit/build-test/npc-movement/test-routines.mjs    then this one, on the same scene
//   node dm-kit/build-test/npc-movement/test-routines.mjs --back="<scene>"   the same, and puts <scene> back as the
//                                                                      players' scene when the test scene is already up
//   node dm-kit/build-test/npc-movement/test-routines.mjs --cleanup   bins its test actor (test-movement.mjs --cleanup
//                                                                      bins the scene, after Dustin's OK)
//
// Needs what test-movement.mjs needs (Foundry up, the hidden "Claude" login on debug port 9333, no player logged in, the
// push deployed, the Gamemaster window reloaded) and the bridge (Start Malus) for the checks through it. The routines
// walk on the table GM's window (the Gamemaster login when it is in, else the Claude login): this script drives from the
// Claude login and reads where the tokens end up. Sandbox only: "zz Movement test", its own "zz" people and one test
// actor "zz Hand" (flag world.movementTest) hired for the run in the sandbox's wage ledger and taken off it at the end.
// The game is paused once for 25 seconds and put back as it was. The sandbox clock moves 5 minutes for the timed step.
// Prints PASS / FAIL / INFO; exits 1 on a FAIL.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const CLEANUP_ONLY = process.argv.includes("--cleanup");
const T = "zz Movement test", BRIDGE = "http://127.0.0.1:30777";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let page;
const inPage = (fn, arg = null, ms = 240000) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);
let failed = 0;
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${String(detail).replace(/\n/g, " | ")})` : ""}`); };
const info = (name, detail) => console.log(`INFO  ${name}: ${String(detail).replace(/\n/g, "\n      ")}`);
const bridge = async (p, body = null) => {
  try {
    const r = await fetch(`${BRIDGE}${p}`, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(40000) }
      : { signal: AbortSignal.timeout(10000) });
    return await r.json();
  } catch (e) { return { error: e.message }; }
};

// the narrator module's own files, as the pages ask for them (a browser may keep an old copy of each: a reload alone
// does not always fetch them again, the PC step of 2026-11-28 saw a window run older files after its reload)
const MODULE_DIR = path.resolve("dm-kit/voice/foundry-module/malus-narrator");
const moduleFiles = () => { try { return fs.readdirSync(MODULE_DIR).filter((n) => /\.(m?js|json|css)$/.test(n)); } catch { return []; } };
const diskStamp = (file, re) => { try { return fs.readFileSync(path.join(MODULE_DIR, file), "utf8").match(re)?.[1] ?? null; } catch { return null; } };

async function reloadClaude() {
  let was = null;
  try { was = await evaluate(page, "performance.timeOrigin", 5000); } catch { /* a new page is waited for below */ }
  // fetched again into the browser's cache first, so the reload runs the files on disk
  const urls = moduleFiles().map((n) => `modules/malus-narrator/${n}`);
  try { await evaluate(page, `Promise.allSettled(${JSON.stringify(urls)}.map((u) => fetch(u, { cache: "reload" }))).then((r) => r.length)`, 30000); } catch { /* the reload still goes */ }
  try { await evaluate(page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch { /* the page goes away */ }
  const until = Date.now() + 90000;
  while (Date.now() < until) {
    await sleep(1500);
    const f = await findGamePage();
    if (!f.page) continue;
    page = f.page;
    try {
      const r = await evaluate(page, "(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, r: typeof globalThis.MalusRoutines?.tick === 'function' }))()", 5000);
      if (r && r.origin !== was && r.ready && r.r) { await sleep(3000); return true; }
    } catch { /* still loading */ }
  }
  return false;
}

// ---------- in the Claude login's page ----------
async function setup() {
  const run = async (name, a) => {
    const m = game.macros.getName(name);
    if (!m) return `(no macro "${name}")`;
    try { return String(await m.execute({ args: a }) ?? ""); } catch (e) { return `(${name} threw: ${e.message})`; }
  };
  const get = async (u) => { try { const r = await fetch(`${u}?t=${Date.now()}`, { cache: "no-store" }); return r.ok ? await r.text() : ""; } catch { return ""; } };
  const byName = (n) => game.scenes.find((s) => s.name === n && !s.getFlag("world", "buildBin")) ?? null;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__rt = {
    run, byName, sleep,
    SM: (a) => run("Scene Maker", { space: "sandbox", ...a }),
    DH: (a) => run("DM Helper", { space: "sandbox", ...a }),
    line: (sceneName, text) => globalThis.MalusNPC.runLine(/^>\s*NPC\s*:/i.test(text) ? "npc" : "move", { text }, { scene: byName(sceneName) }),
    tok: (sceneName, name) => byName(sceneName)?.tokens.find((t) => t.name === name) ?? null,
    gap: (a, b) => (a && b ? Math.round(globalThis.MalusNPC.gap(a, b) * 10) / 10 : null),
    // until f() is true or ms passed -> {ok, ms}
    until: async (f, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await f()) return { ok: true, ms: Date.now() - t0 }; } catch {} await sleep(250); } return { ok: false, ms }; },
    // a spot's place in yards from where ("the table by the hearth [23, 28]") -> top-left px for a token, or null
    spotPx: (s, where, name) => {
      const m = where.match(new RegExp(`${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\[(\\d+), (\\d+)\\]`));
      if (!m) return null;
      const d = s.dimensions, per = (s.grid.distance || 2) / d.size;
      return { x: Math.round(d.sceneX + Number(m[1]) / per - d.size / 2), y: Math.round(d.sceneY + Number(m[2]) / per - d.size / 2) };
    },
    plant: async (td, x, y) => { await td.move([{ x, y }], { method: "api", animate: false, showRuler: false, constrainOptions: { ignoreWalls: true, ignoreCost: true } }).catch(() => null);
      const now = td.parent.tokens.get(td.id); if (Math.hypot(now.x - x, now.y - y) > 2) await now.update({ x, y }, { animate: false }); },
  };
  const w = `worlds/${game.world.id}/dm-helper`;
  const sm = await get(`${w}/scene-maker.js`), dh = await get(`${w}/dm-helper.js`);
  const table = game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM;
  return { ready: game.ready, gm: game.user.isGM, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    deployed: { build: globalThis.MalusNPC?.BUILD ?? null, routines: typeof globalThis.MalusRoutines?.tick === "function",
      sceneMaker: sm.includes("lastKnown") && sm.includes("noteWalk"), helper: dh.includes('case "people"') },
    table: table?.name ?? null, paused: game.paused,
    active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null };
}

// the test scene from Build 1's test, the players' scene for the run, the game running; its people for this run
async function prepare(a) {
  const P = window.__rt, out = {}, s = P.byName(a.T);
  if (!s) return { error: `no scene "${a.T}": run test-movement.mjs first` };
  const copies = s.tokens.filter((t) => t.actor?.getFlag?.("world", "tutorialCopy"));
  if (copies.length < 1) return { error: "no sandbox PC copy on the test scene: run test-movement.mjs first" };
  out.copy = { id: copies[0].id, name: copies[0].name, actor: copies[0].actor.name, x: copies[0].x, y: copies[0].y };
  out.first = copies[0].name.split(/\s+/)[0];
  if (!s.active) await s.activate();
  if (game.paused) await game.togglePause(false, { broadcast: true });
  await P.sleep(2000);
  // a rerun starts clean: this test's own people are taken off the test scene
  const old = s.tokens.filter((t) => /^zz (Walker|Shadow|Hand)$/.test(t.name)).map((t) => t.id);
  if (old.length) await s.deleteEmbeddedDocuments("Token", old);
  // the hireling's own actor: linked, as the DM Helper's hire makes them. Made from the Core "Human" stat block, never
  // from nothing: WFRP4e asks "Add Basic Skills?" for an NPC made with no items, and nobody answers on the hidden login
  // (the first PC step hung on it, 2026-11-28). A guard answers that dialog "No" should it come up all the same.
  let hand = game.actors.find((x) => x.name === "zz Hand" && x.getFlag("world", "movementTest"));
  if (!hand) {
    const guard = setInterval(() => {
      for (const el of document.querySelectorAll(".application.dialog, .dialog, dialog")) {
        if (/basic skills/i.test(el.textContent ?? "")) el.querySelector('button[data-action="no"], button[data-button="no"]')?.click();
      }
    }, 250);
    try {
      const folder = game.folders.find((f) => f.type === "Actor" && f.name === "Sandbox cast") ?? null;
      let doc = null;
      for (const pack of game.packs.filter((p) => p.documentName === "Actor" && /^wfrp4e-core\./.test(p.collection))) {
        const e = (await pack.getIndex()).find((x) => x.name === "Human");
        if (e) { doc = await pack.getDocument(e._id); break; }
      }
      if (!doc) return { error: "no Core \"Human\" stat block in the wfrp4e-core packs, for zz Hand" };
      const data = game.actors.fromCompendium(doc);
      Object.assign(data, { name: "zz Hand", folder: folder?.id ?? null });
      data.prototypeToken = { ...(data.prototypeToken ?? {}), actorLink: true, name: "zz Hand" };
      data.flags = foundry.utils.mergeObject(data.flags ?? {}, { world: { movementTest: true, sandbox: true } });
      hand = await Actor.create(data, { skipSpecialisationChoice: true });
    } finally { clearInterval(guard); }
  }
  out.hand = hand?.id ?? null;
  if (!hand) return { error: "zz Hand was not made", ...out };
  out.cast = await P.SM({ action: "cast", place: a.T, who: [
    { name: "Human", label: "zz Walker", at: "behind the bar", hidden: false, side: "neutral", appears: true },
    { name: "Human", label: "zz Shadow", at: "the table by the hearth", hidden: false, side: "neutral", appears: true },
    { name: "zz Hand", at: "the table by the bar", hidden: false, side: "friendly", appears: true }] });
  out.where = await P.SM({ action: "where", place: a.T });
  return out;
}

async function follow(a) {
  const P = window.__rt, N = globalThis.MalusNPC, out = {}, s = P.byName(a.T);
  const pc = () => s.tokens.get(a.copy.id), sh = () => P.tok(a.T, "zz Shadow");
  out.line = await P.line(a.T, `> NPC: zz Shadow, follows ${a.first}`);
  out.routine = N.stateOf(sh())?.routine ?? null;
  const g0 = P.gap(sh(), pc());
  const r1 = await P.until(() => P.gap(sh(), pc()) <= 2.5, 20000);
  out.first = { from: g0, gap: P.gap(sh(), pc()), ...r1 };
  // the PC copy goes out to the yard: the follower walks after it once it stops, through the inn door
  const yard = P.spotPx(s, a.where, "yard by the inn door");
  out.yardFound = !!yard;
  if (yard) {
    await P.plant(pc(), yard.x, yard.y);
    const r2 = await P.until(() => P.gap(sh(), pc()) <= 2.5, 25000);
    out.second = { gap: P.gap(sh(), pc()), ...r2 };
    await P.plant(pc(), a.copy.x, a.copy.y);
    const at3 = { x: sh().x, y: sh().y }, g3 = P.gap(sh(), pc());
    const r3 = await P.until(() => P.gap(sh(), pc()) <= 2.5, 25000);
    out.third = { from: g3, gap: P.gap(sh(), pc()), moved: sh().x !== at3.x || sh().y !== at3.y, ...r3 };
    if (!r3.ok) {
      // the table window's walks now (its health report): the last answers and any walk still under way
      try {
        const h = await (await fetch(`http://127.0.0.1:30777/health?t=${Date.now()}`, { cache: "no-store" })).json();
        out.third.table = { seconds: h.health_seconds, code: h.health?.code ?? null, walks: h.health?.routineWalks ?? null, busy: h.health?.routineBusy ?? null };
      } catch (e) { out.third.table = { error: e.message }; }
      // and whether it comes at all, later (a walk that never answers frees its token after WALK_MS, 60 s)
      const late = await P.until(() => P.gap(sh(), pc()) <= 2.5, 50000);
      out.third.late = { ok: late.ok, s: late.ok ? Math.round((25000 + late.ms) / 1000) : null };
    }
    // not back beside it: what the Scene Maker answers for the same walk, in words (a routine's own answer is quiet)
    if (!r3.ok && !out.third.late.ok) {
      out.third.where = (await P.SM({ action: "where", place: a.T })).split("\n").find((l) => /^Tokens/.test(l)) ?? "";
      out.third.probe = await P.SM({ action: "move", place: s.id, who: [sh().id], to: { near: pc().id }, open: true, line: true, by: "routine" });
      out.third.afterProbe = P.gap(sh(), pc());
    }
  }
  out.stop = await P.line(a.T, "> NPC: zz Shadow, stop");
  out.after = N.stateOf(sh())?.routine ?? null;
  return out;
}

async function beat(a) {
  const P = window.__rt, N = globalThis.MalusNPC, out = {}, s = P.byName(a.T), wk = () => P.tok(a.T, "zz Walker");
  const A = P.spotPx(s, a.where, "the table by the hearth"), B = P.spotPx(s, a.where, "the table by the bar");
  if (!A || !B) return { error: "where lists no 'the table by the hearth' or 'the table by the bar'" };
  const near = (p) => { const t = wk(); return Math.hypot(t.x - p.x, t.y - p.y) <= 220; };   // a seat at that table
  out.line = await P.line(a.T, "> NPC: zz Walker, beat the table by the hearth, the table by the bar");
  // an arrival: at a spot and still for a second (a walk that only passes a table is not one); the beat starts at A,
  // so anything before the first A (it stood by the bar when cast) is left out
  const t0 = Date.now(), seen = [];
  let last = null, pos = null, still = 0;
  while (Date.now() - t0 < 75000) {
    const t = wk(), here = `${t.x},${t.y}`;
    if (here !== pos) { pos = here; still = Date.now(); }
    const at = Date.now() - still >= 1000 ? (near(A) ? "A" : near(B) ? "B" : null) : null;
    if (at && at !== last && (seen.length || at === "A")) { seen.push({ at, s: Math.round((still - t0) / 100) / 10 }); last = at; }
    if (seen.filter((x) => x.at === "A").length >= 2) break;
    await P.sleep(250);
  }
  out.seen = seen;
  // paused: the beat holds (from a standstill, so a walk still finishing is not counted as a step)
  await P.until(async () => { const a0 = `${wk().x},${wk().y}`; await P.sleep(1500); return `${wk().x},${wk().y}` === a0; }, 15000);
  const p0 = { x: wk().x, y: wk().y };
  await game.togglePause(true, { broadcast: true });
  await P.sleep(25000);
  out.pausedStill = wk().x === p0.x && wk().y === p0.y;
  await game.togglePause(false, { broadcast: true });
  out.routine = N.stateOf(wk())?.routine ?? null;
  return out;
}

async function hireling(a) {
  const P = window.__rt, N = globalThis.MalusNPC, out = {}, s = P.byName(a.T);
  const pc = () => s.tokens.get(a.copy.id), hd = () => P.tok(a.T, "zz Hand");
  out.employ = await P.DH({ action: "wages", op: "employ", who: "zz Hand", employer: a.copy.actor, job: "NPC movement test", wage: "1 SS" });
  out.id = out.employ.match(/\((h\d+)\)/)?.[1] ?? null;
  out.hireling = !!N.hirelingOf(hd());
  const r1 = await P.until(() => P.gap(hd(), pc()) <= 2.5, 20000);
  out.follows = { gap: P.gap(hd(), pc()), ...r1 };
  out.roster = N.rosterOf(s).entries.map((e) => e.line).find((l) => /^zz Hand/.test(l)) ?? "";
  // the DM puts it somewhere: it waits there
  out.moved = await P.line(a.T, "> Move: zz Hand to behind the bar");
  out.stay = N.stateOf(hd())?.stay ?? null;
  const at = { x: hd().x, y: hd().y }, yard = P.spotPx(s, a.where, "the table by the hearth");
  if (yard) await P.plant(pc(), yard.x, yard.y);
  await P.sleep(8000);
  out.waited = hd().x === at.x && hd().y === at.y;
  out.again = await P.line(a.T, `> NPC: zz Hand, follows ${a.first}`);
  const r2 = await P.until(() => P.gap(hd(), pc()) <= 2.5, 20000);
  out.followsAgain = { gap: P.gap(hd(), pc()), stay: N.stateOf(hd())?.stay ?? null, ...r2 };
  await P.plant(pc(), a.copy.x, a.copy.y);
  return out;
}

async function fight(a) {
  const P = window.__rt, N = globalThis.MalusNPC, out = {}, s = P.byName(a.T);
  const pc = () => s.tokens.get(a.copy.id), hd = () => P.tok(a.T, "zz Hand");
  out.set = [await P.line(a.T, "> NPC: zz Walker, beat the table by the hearth, the table by the bar"), await P.line(a.T, `> NPC: zz Shadow, follows ${a.first}`)];
  await P.until(() => P.gap(hd(), pc()) <= 2.5, 15000);
  const ts = ["zz Walker", "zz Shadow", "zz Hand"].map((n) => P.tok(a.T, n)).concat([pc()]);
  const c = await Combat.create({ scene: s.id, active: true });
  try {
    await c.createEmbeddedDocuments("Combatant", ts.map((t) => ({ tokenId: t.id, sceneId: s.id, actorId: t.actorId })));
    await c.startCombat();
    await P.sleep(2500);
    out.walker = N.stateOf(P.tok(a.T, "zz Walker")) ?? {};
    out.shadow = N.stateOf(P.tok(a.T, "zz Shadow")) ?? {};
    out.hand = N.routineOf(hd());
    out.roster = N.rosterOf(s).entries.map((e) => e.line).filter((l) => /^zz (Walker|Shadow)/.test(l));
    // the hireling does not follow in a fight
    const at = { x: hd().x, y: hd().y }, there = P.spotPx(s, a.where, "the table by the hearth");
    if (there) await P.plant(pc(), there.x, there.y);
    await P.sleep(6000);
    out.handStill = hd().x === at.x && hd().y === at.y;
  } finally {
    try { await c.delete(); } catch (e) { out.combatLeft = e.message; }
  }
  // after the fight it follows again
  const r = await P.until(() => P.gap(hd(), pc()) <= 2.5, 20000);
  out.after = { gap: P.gap(hd(), pc()), ...r };
  await P.plant(pc(), a.copy.x, a.copy.y);
  return out;
}

async function timed(a) {
  const P = window.__rt, N = globalThis.MalusNPC, out = {}, wk = () => P.tok(a.T, "zz Walker");
  const c = globalThis.CALENDARIA?.api?.getCurrentDateTime?.();
  if (!c) return { error: "no Calendaria clock" };
  let m = Number(c.hour) * 60 + Number(c.minute) + 2;
  m %= 24 * 60;
  const hh = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  out.hh = hh;
  // a step set over another keeps nothing of the first (Foundry merges a flag update; npc.js writes "-=" keys)
  out.first = await P.line(a.T, `> NPC: zz Walker, at ${hh} out by the inn door`);
  out.line = await P.line(a.T, `> NPC: zz Walker, at ${hh} to the west table, then sweeping the step`);
  out.routine = N.stateOf(wk())?.routine ?? null;
  out.pass = await P.DH({ action: "pass", minutes: 5 });
  // a seat at the west table (the beat's own check: within 220 px of the table's spot, 4.4 yards)
  const s = P.byName(a.T), there = P.spotPx(s, a.where, "the west table");
  const r = await P.until(() => !N.stateOf(wk())?.routine && N.stateOf(wk())?.doing === "sweeping the step", 30000);
  out.done = { ...r, doing: N.stateOf(wk())?.doing ?? null, routine: N.stateOf(wk())?.routine ?? null,
    yards: there ? Math.round(Math.hypot(wk().x - there.x, wk().y - there.y) * (s.grid.distance || 2) / s.dimensions.size * 10) / 10 : null };
  return out;
}

async function away(a) {
  const P = window.__rt, N = globalThis.MalusNPC, out = {}, s = P.byName(a.T);
  out.out = await P.line(a.T, "> Move: zz Hand out by yard by the inn door");
  const id = P.tok(a.T, "zz Hand")?.id;
  await P.until(() => N.isGone(s.tokens.get(id)), 20000);
  out.gone = N.isGone(s.tokens.get(id));
  out.status = (await P.DH({ action: "status", scene: a.T })).split("\n").find((l) => /^Away/.test(l)) ?? "";
  out.list = await P.DH({ action: "people", op: "list" });
  out.back = await P.SM({ action: "cast", place: a.T, who: [{ name: "zz Hand", at: "the table by the bar", hidden: false, side: "friendly" }] });
  out.sameToken = P.tok(a.T, "zz Hand")?.id === id;
  out.statusAfter = (await P.DH({ action: "status", scene: a.T })).split("\n").find((l) => /^Away/.test(l)) ?? "";
  return out;
}

// the routines stopped, the hireling off the sandbox's wage ledger (its own entry only), the players' scene put back
async function tidy(a) {
  const P = window.__rt, out = [];
  for (const n of ["zz Walker", "zz Shadow", "zz Hand"]) if (P.tok(a.T, n)) out.push(`${n}: ${await P.line(a.T, `> NPC: ${n}, stop`)}`);
  const J = game.journal.getName("DM Helper (Sandbox)");
  if (J && a.id) {
    const list = J.getFlag("world", "dmHelperLedger") ?? [];
    const mine = list.filter((h) => h.id === a.id && h.name === "zz Hand");
    if (mine.length) { await J.setFlag("world", "dmHelperLedger", list.filter((h) => !mine.includes(h))); out.push(`took ${a.id} (zz Hand) off the sandbox's wage ledger`); }
  }
  out.push(await P.DH({ action: "people", op: "forget", name: "zz Hand" }));
  if (a.paused && !game.paused) await game.togglePause(true, { broadcast: true });
  const back = a.was ? game.scenes.get(a.was) : null;
  if (back && !back.active) { await back.activate(); out.push(`"${back.name}" is the players' scene again`); }
  return out;
}

async function cleanup({ by }) {
  const out = [], BIN = "Build bin", at = new Date().toISOString().slice(0, 10);
  const folder = game.folders.find((f) => f.type === "Actor" && f.name === BIN) ?? await Folder.create({ name: BIN, type: "Actor" });
  for (const x of game.actors.filter((x) => x.getFlag("world", "movementTest") && !x.getFlag("world", "buildBin"))) {
    await x.update({ name: `(bin) ${x.name}`, folder: folder.id, "flags.world.buildBin": { name: x.name, folder: x.folder?.id ?? null, by, at } });
    out.push(`binned actor "${x.name}"`);
  }
  return out.length ? out : ["nothing to bin"];
}

// ---------- the run ----------
const found = await findGamePage();
if (!found.page) { console.log(`FAIL  ${found.why}`); process.exit(1); }
page = found.page;
let env = await inPage(setup);
check("the Claude login is a GM in the world", env.ready && env.gm, JSON.stringify(env));
if (env.players?.length) { console.log(`FAIL  players are logged in (${env.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }

try {
  const pcm = path.join(process.cwd(), "tools", "world-cli", "pc.mjs");
  if (!fs.existsSync(pcm)) throw new Error("run this from the clone's top folder (tools/world-cli/pc.mjs not found)");
  const bk = (await import(pathToFileURL(pcm).href)).backupWorld();
  check("world backed up before the test changes anything", !!bk?.path, `${bk?.path} (${bk?.files} files)`);
} catch (e) { console.log(`FAIL  world backup: ${e.message}`); process.exit(1); }

if (CLEANUP_ONLY) {
  info("clean-up", (await inPage(cleanup, { by: "NPC movement test (Build 2)" })).join("\n"));
  process.exit(failed ? 1 : 0);
}

check("the hidden login came back from its reload running the routines", await reloadClaude(), "MalusRoutines.tick");
env = await inPage(setup);
check("deployed: npc.js Build 2, routines.js, the Scene Maker's last known and walk notes, the DM Helper's people",
  /^npc-state /.test(env.deployed.build) && env.deployed.routines && env.deployed.sceneMaker && env.deployed.helper, JSON.stringify(env.deployed));
if (!env.deployed.routines) process.exit(1);
info("the routines walk on", `${env.table}'s window (the table GM)`);

// which routines.js each window runs, against the file on disk (a browser can keep an old copy through a reload)
const STAMP = diskStamp("routines.js", /export const BUILD = "([^"]+)"/);
const served = await inPage(async () => {
  try {
    const r = await fetch(`modules/malus-narrator/routines.js?t=${Date.now()}`, { cache: "no-store" });
    const h = (k) => r.headers.get(k);
    return { status: r.status, cacheControl: h("cache-control"), lastModified: h("last-modified"), etag: h("etag"), expires: h("expires"),
      stamp: (await r.text()).match(/export const BUILD = "([^"]+)"/)?.[1] ?? null, own: globalThis.MalusRoutines?.BUILD ?? null };
  } catch (e) { return { error: e.message }; }
});
info("how Foundry serves the module's files (routines.js)", JSON.stringify(served));
check("the hidden login runs the routines.js on disk", !!STAMP && served.own === STAMP, `disk ${STAMP}; this page ${served.own}`);
if (env.table && env.table !== "Claude") {
  let h = null;
  for (let i = 0; i < 30; i++) {
    h = await bridge("/health");
    if (h?.error || (h?.health?.reportedBy === env.table && h?.health_seconds != null && h.health_seconds < 25 && h.health.code)) break;
    await sleep(1000);
  }
  const code = h?.health?.code ?? null;
  const fresh = !!code && code.routines === STAMP;
  check(`${env.table}'s window runs the routines.js on disk`, fresh,
    h?.error ? `the bridge was not reached (${h.error})`
      : code ? `disk ${STAMP}; that window ${code.routines} (page loaded ${code.loadedAt ? new Date(code.loadedAt).toTimeString().slice(0, 8) : "?"})`
        : `its health report names no files: it runs a health.js older than the one on disk (report from ${h?.health?.reportedBy}, ${h?.health_seconds} s old)`);
  if (!fresh) {
    console.log(`INFO  that window runs older module files than the ones on disk, so its routines are not this build's. Run node dm-kit/build-test/reload-gm/reload-gm.mjs (without --if-stale), then this test again. If it still runs old files, its browser keeps them (the Cache-Control above): close that window and open the game again, then this test.`);
    process.exit(1);
  }
}

// the players' scene to put back at the end: the one active now, or --back=<scene name> when the test scene is already
// up (a run that stopped before its tidy left it so)
const backArg = (process.argv.find((x) => x.startsWith("--back=")) ?? "").slice(7).replace(/^"|"$/g, "");
const backId = backArg ? await inPage((n) => game.scenes.find((x) => x.name === n)?.id ?? null, backArg) : null;
if (backArg && !backId) info("--back", `no scene "${backArg}": the test scene stays the players' scene`);
const was = env.active && env.active.name !== T ? env.active.id : backId;
let hiredId = null;
// from here a failure or a hang still runs tidy (the players' scene and the pause put back)
try {
  const S = await inPage(prepare, { T });
  if (S.error) throw new Error(S.error);
  info("the test's people", S.cast);
  const base = { T, copy: S.copy, first: S.first, where: S.where };
  // 1. follow
  const F = await inPage(follow, base, 200000);
  check(`> NPC: zz Shadow, follows ${S.first} names the PC copy's token`, F.line === "ok" && F.routine?.kind === "follow" && F.routine?.who === S.copy.id, `${F.line}; ${JSON.stringify(F.routine)}`);
  check("the follower walks to within two yards of a token that stands still", F.first.ok, JSON.stringify(F.first));
  if (F.yardFound) {
    check("the PC copy goes out to the yard: the follower walks after it once it stops", F.second.ok, JSON.stringify(F.second));
    const { table: T3, ...third } = F.third;
    check("and back in", F.third.ok, JSON.stringify(third));
    if (T3) {
      info("the table window while it stood (its health report)", `${T3.seconds} s old; files ${JSON.stringify(T3.code)}; walks under way ${JSON.stringify(T3.busy)}`);
      info("the routines' last walks on the table window (what the Scene Maker answered each)", (T3.walks ?? []).map((w) => JSON.stringify(w)).join("\n") || `(none: ${JSON.stringify(T3.walks)})`);
    }
    if (F.third.late) info("later", F.third.late.ok ? `it walked back beside it ${F.third.late.s} s after the PC copy went back` : "it had not walked back in 75 s");
    if (F.third.probe) info("the walk back, asked of the Scene Maker in words", `${F.third.probe} (then ${F.third.afterProbe} yd)`);
  } else info("the yard", "where lists no 'yard by the inn door': the second follow was not tried");
  check("stop takes the routine off", F.stop === "ok" && !F.after, `${F.stop}; ${JSON.stringify(F.after)}`);

  // 2. a beat
  const B = await inPage(beat, base, 120000);
  if (B.error) check("the beat", false, B.error);
  else {
    const seq = B.seen.map((x) => x.at).join(" ");
    check("a beat walks spot to spot and round again", /A B A/.test(seq), JSON.stringify(B.seen));
    // from one arrival to the next: the pause (20 s) and the walk
    const gaps = B.seen.slice(1).map((x, i) => Math.round((x.s - B.seen[i].s) * 10) / 10);
    check("with a pause at each spot (about 20 s)", gaps.length >= 2 && gaps.every((g) => g >= 18), `arrival to arrival: ${gaps.join(" s, ")} s`);
    check("paused, the beat holds", B.pausedStill);
  }

  // 3. a hireling
  const H = await inPage(hireling, base, 120000);
  hiredId = H.id;
  check("wages employ says the hireling follows its employer by itself", /follows .* by itself/.test(H.employ) && !!H.id, H.employ.split("\n").slice(-1)[0]);
  check("the hireling follows its employer with no line of the DM's", H.hireling && H.follows.ok, JSON.stringify(H.follows));
  check("the roster says so", /Routine: follows .*\(hireling\)/.test(H.roster), H.roster);
  check("a > Move: of the DM's makes it wait there", /^ok/.test(H.moved) && H.stay === true && H.waited, `${H.moved}; stay ${H.stay}; waited ${H.waited}`);
  check(`> NPC: zz Hand, follows ${S.first} starts it again`, H.again === "ok" && H.followsAgain.ok && !H.followsAgain.stay, JSON.stringify(H.followsAgain));

  // 4. a fight
  const X = await inPage(fight, base, 120000);
  check("a fight stops a beat, with the note", !X.walker.routine && /^walks a beat/.test(X.walker.stopped ?? ""), JSON.stringify(X.walker));
  check("and a follow", !X.shadow.routine && /^follows /.test(X.shadow.stopped ?? ""), JSON.stringify(X.shadow));
  check("the roster says \"Routine stopped by the fight\"", X.roster.length === 2 && X.roster.every((l) => /Routine stopped by the fight \(was: /.test(l)), X.roster.join(" | "));
  check("the hireling does not follow in a fight", X.hand?.hire === true && X.handStill, `${JSON.stringify(X.hand)}; still ${X.handStill}`);
  check("and follows again once it is over", X.after.ok, JSON.stringify(X.after));
  if (X.combatLeft) info("the test Combat", `not deleted: ${X.combatLeft}`);

  // 5. a timed step
  await bridge("/digest", { mode: "tutorial", clear: true });
  const M = await inPage(timed, base, 120000);
  if (M.error) check("the timed step", false, M.error);
  else {
    check(`> NPC: zz Walker, at ${M.hh} to the yard sets a timed step`, M.line === "ok" && M.routine?.kind === "at" && Number.isFinite(M.routine?.due), `${M.line}; ${JSON.stringify(M.routine)}`);
    check("a step set over another keeps nothing of the first (no \"by\" left)", M.first === "ok" && M.routine?.to !== "out" && !("by" in (M.routine ?? {})),
      `${M.first}; ${JSON.stringify(M.routine)}`);
    check("the clock passing the hour walks it there, sets its doing and spends the step", M.done.ok && M.done.yards != null && M.done.yards <= 4.5,
      `${JSON.stringify(M.done)}; pass: ${String(M.pass).split("\n")[0]}`);
    // the line is said once the step is spent, and the table window posts it to the bridge within a few seconds
    let dg = null;
    for (let i = 0; i < 30; i++) {
      dg = await bridge("/digest", { mode: "tutorial" });
      if (dg.error || /Timed step \(/.test(String(dg.digest))) break;
      await sleep(1000);
    }
    await bridge("/digest", { mode: "tutorial", clear: true });
    if (dg.error) info("the digest", `the bridge was not reached (${dg.error})`);
    else check("the DM's digest gets one line for it", (String(dg.digest).match(/Timed step \(/g) ?? []).length === 1, dg.digest || "(empty)");
  }

  // 6. away, and back
  const W = await inPage(away, base, 120000);
  check("> Move: zz Hand out puts it away", /^ok/.test(W.out) && W.gone, W.out);
  check("status lists it under Away with how long ago", /zz Hand, (just now|\d+ minutes? ago): left "zz Movement test" by yard by the inn door/.test(W.status), W.status);
  check("people {op: \"list\"} has it", /zz Hand/.test(W.list), W.list.split("\n").slice(0, 3).join(" | "));
  check("a cast of it brings the same token back with its last known line", W.sameToken && /Last known: zz Hand, /.test(W.back), W.back);
  check("and it is off the Away list", !/zz Hand/.test(W.statusAfter), W.statusAfter || "(no Away line)");

  // 7. through the bridge: a > Move: line answers ok alone; the walk's notes and the roster reach the bridge
  const r = await bridge("/do", { mode: "tutorial", lines: ["> Move: zz Shadow to the table by the hearth"] });
  if (r.error) info("the bridge", `not reached (${r.error})`);
  else {
    const got = JSON.stringify(r.results ?? r);
    check("a > Move: line through the bridge answers ok and nothing else", /"result":"ok"/.test(got), got);
    await sleep(21000);                                   // the health report comes every 20 s
    const h = await bridge("/health");
    const walks = h?.health?.npcWalks ?? null;
    check("the table window's health report carries its last NPC walks", Array.isArray(walks) && walks.length > 0, `reported by ${h?.health?.reportedBy}`);
    info("the last walks (moveSaid: what move() answered; movement: its state; finished: a plain move ended it)", (walks ?? []).slice(-4).map((w) => JSON.stringify(w)).join("\n"));
    const ro = await bridge("/roster?mode=tutorial");
    check("\"Who is here\" reaches the bridge for the test scene (Build 1 never posted it)", ro.sceneName === T && (ro.lines?.length ?? 0) > 0, `${ro.sceneName}: ${(ro.lines ?? []).slice(0, 3).join(" | ")}`);
    await bridge("/digest", { mode: "tutorial", clear: true });
  }
} catch (e) {
  check("the test ran to its end", false, e.message);
} finally {
  try { info("tidy", (await inPage(tidy, { T, id: hiredId, paused: env.paused, was })).join("\n")); }
  catch (e) { check("tidy (the players' scene and the pause put back)", false, `${e.message}: put "${env.active?.name}" back by hand`); }
}

console.log(`INFO  the test actor zz Hand stays for a look; after Dustin's OK: node dm-kit/build-test/npc-movement/test-routines.mjs --cleanup`);
process.exit(failed ? 1 : 0);
