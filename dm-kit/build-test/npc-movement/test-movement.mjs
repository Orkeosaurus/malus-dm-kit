// NPC state and movement Build 1 (issue #24, 2026-11-26): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/npc-state-movement.md ("How to check it worked", "In the PC step").
//
//   node dm-kit/build-test/npc-movement/test-movement.mjs             every check (the test scene is kept for a look)
//   node dm-kit/build-test/npc-movement/test-movement.mjs --cleanup   bins the test scene (after Dustin's OK)
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), no player logged in, the
// push deployed (tools/deploy.ps1) and the Gamemaster window reloaded (reload-gm.mjs, PC step 3). The bridge is used
// for one line if it runs (Start Malus); without it that check is INFO. Run it from the clone's top folder: before it
// changes anything it backs the world up with tools/world-cli/pc.mjs backupWorld, then reloads the hidden login's page
// so it runs the narrator module as deployed.
// Sandbox only: one scene "zz Movement test" opened from seven-rays-inn (flag world.movementTest), its people cast from
// the Core bestiary into the Sandbox cast folder, three tokens of the sandbox PC copies. For the arrivals it makes the
// test scene the players' scene for the run (no player is in) and puts the one that was active back at the end. The
// fight is a Combat on the test scene only, deleted at the end. It never touches a campaign scene or a real PC.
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

// ---------- the hidden login's page, reloaded so it runs the module as deployed ----------
async function reloadClaude() {
  let was = null;
  try { was = await evaluate(page, "performance.timeOrigin", 5000); } catch { /* a new page is waited for below */ }
  try { await evaluate(page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch { /* the page goes away */ }
  const until = Date.now() + 90000;
  while (Date.now() < until) {
    await sleep(1500);
    const f = await findGamePage();
    if (!f.page) continue;
    page = f.page;
    try {
      const r = await evaluate(page, "(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, npc: typeof globalThis.MalusNPC?.planMove === 'function' }))()", 5000);
      if (r && r.origin !== was && r.ready && r.npc) { await sleep(3000); return true; }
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
  window.__mt = {
    run, byName, sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    SM: (a) => run("Scene Maker", { space: "sandbox", ...a }),
    // verbose: the walk's own words (since Build 2 a "> Move:" line that worked answers "ok" alone)
    line: (sceneName, text) => globalThis.MalusNPC.runLine(/^>\s*NPC\s*:/i.test(text) ? "npc" : "move", { text }, { scene: byName(sceneName), verbose: true }),
    tok: (sceneName, name) => byName(sceneName)?.tokens.find((t) => t.name === name) ?? null,
    timed: async (f) => { const t0 = performance.now(); const r = await f(); return { r, ms: Math.round(performance.now() - t0) }; },
    // a token's place in words, read back by where: "zz Wilma: behind the bar, taproom [23, 28]"
    words: (where, name) => (where.match(new RegExp(`(?:^|; |: )${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^:;]*: ([^\\[;]*)\\[`)) ?? [])[1]?.trim() ?? "",
    // a sandbox PC copy's token put where the test wants it (a planted position: walls ignored, no walk)
    plant: async (td, x, y) => { await td.move([{ x, y }], { method: "api", animate: false, showRuler: false, constrainOptions: { ignoreWalls: true, ignoreCost: true } }).catch(() => null);
      const now = td.parent.tokens.get(td.id); if (Math.hypot(now.x - x, now.y - y) > 2) await now.update({ x, y }, { animate: false }); }
  };
  const w = `worlds/${game.world.id}/dm-helper`;
  const sm = await get(`${w}/scene-maker.js`);
  return { ready: game.ready, gm: game.user.isGM, user: game.user.name, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    deployed: { sceneMaker: sm.includes("function wayFor") && sm.includes("planMove"), npc: typeof globalThis.MalusNPC?.planMove === "function",
      build: globalThis.MalusNPC?.BUILD ?? null, fightFree: typeof globalThis.MalusNPC?.noteFree === "function" },
    active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null };
}

// the test scene, the store room door locked, three PC copies in the taproom, then made the players' scene
async function sceneSetup(a) {
  const P = window.__mt, out = {};
  let s = P.byName(a.T);
  if (!s) { out.open = await P.SM({ action: "open", place: a.T, map: "seven-rays-inn", time: "day", season: "spring", go: false, card: false, mood: null }); s = P.byName(a.T); }
  if (!s) return { error: `the test scene was not made: ${out.open}` };
  // a rerun starts clean: the last run's own tokens (zz ..., on this test scene only) are taken off, so names and
  // counts are as the checks expect
  const old = s.tokens.filter((t) => /^zz /.test(t.name)).map((t) => t.id);
  if (old.length) await s.deleteEmbeddedDocuments("Token", old);
  out.cleared = old.length;
  const was = s.getFlag("world", "movementTest")?.was ?? a.was ?? null;
  await s.update({ "flags.world.movementTest": { was }, navigation: false });
  const d = s.dimensions, gs = d.size;
  const mid = { x: d.sceneX + 2432, y: d.sceneY + 1284 };       // the store room door (start.json lockedDoor)
  const door = s.walls.filter((w) => w.door).map((w) => ({ w, dd: Math.hypot((w.c[0] + w.c[2]) / 2 - mid.x, (w.c[1] + w.c[3]) / 2 - mid.y) })).sort((p, q) => p.dd - q.dd)[0];
  if (door && door.dd < 120) await door.w.update({ ds: CONST.WALL_DOOR_STATES.LOCKED, "flags.world.dmHelperName": "the store room door" });
  out.door = door ? Math.round(door.dd) : null;
  // three sandbox PC copies, visible, standing in the taproom between its tables
  const copies = game.actors.filter((x) => x.type === "character" && x.getFlag("world", "tutorialCopy") && x.getFlag("world", "tutorialOf") !== x.id).slice(0, 3);
  out.copies = [];
  const spots = [[2000, 1950], [2120, 1950], [1880, 1950]];
  for (const [i, c] of copies.entries()) {
    let td = s.tokens.find((t) => t.actorId === c.id);
    if (!td) {
      const o = (await c.getTokenDocument({}, { parent: s })).toObject();
      o.x = d.sceneX + spots[i][0] - gs / 2; o.y = d.sceneY + spots[i][1] - gs / 2; o.hidden = false;
      [td] = await s.createEmbeddedDocuments("Token", [o]);
    }
    out.copies.push({ id: td.id, name: td.name });
  }
  // made the players' scene now, so the minute of a fresh map starts with this run (on a rerun too)
  const back = a.was ? game.scenes.get(a.was) : null;
  if (s.active && back) { await back.activate(); await window.__mt.sleep(1500); }
  if (!s.active) await s.activate();
  out.activatedAt = Date.now();
  out.active = s.active;
  return out;
}

async function arrivals(a) {
  const P = window.__mt, out = {}, s = P.byName(a.T);
  // under a minute after the map came up: straight on the spot, wherever a PC could see it
  out.early = await P.SM({ action: "cast", place: a.T, who: [{ name: "Human", label: "zz Early", at: "the table by the bar", hidden: false, side: "neutral" }] });
  out.fresh = globalThis.MalusNPC.freshScene(s);
  const wait = 62000 - (Date.now() - (a.activatedAt ?? 0));
  if (wait > 0) await P.sleep(wait);
  out.stale = !globalThis.MalusNPC.freshScene(s);
  const wl = await P.timed(() => P.SM({ action: "cast", place: a.T, who: [{ name: "Human", label: "zz Wilma", role: "innkeeper", from: "gate", hidden: false, side: "neutral" }] }));
  out.wilma = wl.r; out.wilmaMs = wl.ms;
  out.seen = await P.SM({ action: "cast", place: a.T, who: [{ name: "Human", label: "zz Seen", at: "the table by the hearth", hidden: false, side: "neutral" }] });
  out.unseen = await P.SM({ action: "cast", place: a.T, who: [{ name: "Human", label: "zz Unseen", at: "out of sight", hidden: false, side: "neutral" }] });
  out.daemon = await P.SM({ action: "cast", place: a.T, who: [{ name: "Human", label: "zz Daemon", at: "taproom", hidden: false, side: "neutral", appears: true }] });
  out.where = await P.SM({ action: "where", place: a.T });
  out.wilmaHidden = P.tok(a.T, "zz Wilma")?.hidden ?? null;
  return out;
}

async function doors(a) {
  const P = window.__mt, out = {}, s = P.byName(a.T), DS = CONST.WALL_DOOR_STATES;
  const before = s.walls.filter((w) => w.door).map((w) => ({ _id: w.id, ds: w.ds }));
  await s.updateEmbeddedDocuments("Wall", before.filter((w) => w.ds === DS.OPEN).map((w) => ({ _id: w._id, ds: DS.CLOSED })));
  const w0 = P.tok(a.T, "zz Wilma");
  out.from = { x: w0.x, y: w0.y };
  const go = await P.timed(() => P.line(a.T, "> Move: zz Wilma to yard by the inn door"));
  out.walk = go.r; out.walkMs = go.ms;
  // the doors it went through: named in the answer, and as many closed doors now open
  out.doorsNamed = (String(go.r).match(/through ([^(.]+?)(?: \(|\.)/)?.[1] ?? "").split(/,\s*/).filter(Boolean);
  const shut = new Set(before.filter((w) => w.ds !== DS.LOCKED).map((w) => w._id));
  out.doorsOpened = s.walls.filter((w) => shut.has(w.id) && w.ds === DS.OPEN).length;
  const w1 = P.tok(a.T, "zz Wilma");
  out.moved = Math.hypot(w1.x - out.from.x, w1.y - out.from.y);
  out.whereWalk = await P.SM({ action: "where", place: a.T });
  // every door locked: nothing moves; with the key it goes through
  await s.updateEmbeddedDocuments("Wall", s.walls.filter((w) => w.door).map((w) => ({ _id: w.id, ds: DS.LOCKED })));
  const at1 = { x: w1.x, y: w1.y };
  out.locked = await P.line(a.T, "> Move: zz Wilma to store room");
  const w2 = P.tok(a.T, "zz Wilma");
  out.lockedStayed = w2.x === at1.x && w2.y === at1.y;
  out.keyed = await P.line(a.T, "> Move: zz Wilma to store room, with the key");
  await s.updateEmbeddedDocuments("Wall", before);
  out.back = await P.line(a.T, "> Move: zz Wilma to behind the bar");
  return out;
}

async function fight(a) {
  const P = window.__mt, N = globalThis.MalusNPC, out = {}, s = P.byName(a.T), d = s.dimensions, per = (s.grid.distance || 2) / d.size;
  out.cast = await P.SM({ action: "cast", place: a.T, who: [{ name: "Human", label: "zz Foe", count: 2, at: "taproom", hidden: false, side: "hostile", appears: true }] });
  const f1 = P.tok(a.T, "zz Foe 1"), f2 = P.tok(a.T, "zz Foe 2"), pcs = a.copies.map((c) => s.tokens.get(c.id)).filter(Boolean);
  if (!f1 || !f2 || !pcs.length) return { ...out, error: "no foes or no PC copies on the test scene" };
  const pcAt = pcs.map((t) => ({ id: t.id, x: t.x, y: t.y }));
  const c = await Combat.create({ scene: s.id, active: true });
  await c.createEmbeddedDocuments("Combatant", [f1, f2, ...pcs].map((t) => ({ tokenId: t.id, sceneId: s.id, actorId: t.actorId })));
  await c.startCombat();
  const turnOf = async (td, round = null) => {
    const i = c.turns.findIndex((x) => x.tokenId === td.id);
    await c.update(round ? { round, turn: i } : { turn: i });
    await P.sleep(600);
    return i;
  };
  const yd = (td, dx) => { const m = { x: td.x + d.size / 2, y: td.y + d.size / 2 }; return [Math.round((m.x - d.sceneX) * per + dx), Math.round((m.y - d.sceneY) * per)]; };
  try {
    out.isFight = N.fightOn(s)?.id === c.id;
    const i1 = await turnOf(f1);
    out.sheets = N.sheetsFor(c, { from: i1 });
    out.run = N.allowanceOf(f1.actor).run;
    out.far = await P.line(a.T, "> Move: zz Foe 1 to yard");
    out.farTally = N.tally(P.tok(a.T, "zz Foe 1")).moved;
    await turnOf(f2);
    const target = pcs[0].name;
    out.charge = await P.line(a.T, `> Move: zz Foe 2 to ${target}, charge`);
    out.charged = N.chargedThisTurn(P.tok(a.T, "zz Foe 2"));
    out.away = await P.SM({ action: "move", place: a.T, who: "zz Foe 2", to: yd(P.tok(a.T, "zz Foe 2"), 4), open: true, line: true, by: "dm" });
    // the next Round: back beside the PC copy, one melee attack between them, then the same step away
    await turnOf(f2, c.round + 1);
    out.close = await P.line(a.T, `> Move: zz Foe 2 to ${target}`);
    await N.noteMelee(P.tok(a.T, "zz Foe 2"), s.tokens.get(pcs[0].id), c.round, c);
    out.engaged = N.engagedWith(P.tok(a.T, "zz Foe 2")).map((t) => t.name);
    // 8 yards straight away from the PC copy (a nearer point can snap to a seat still in its reach, PC step 2026-11-26)
    const fz = P.tok(a.T, "zz Foe 2"), pz = s.tokens.get(pcs[0].id);
    const vx = fz.x - pz.x, vy = fz.y - pz.y, vl = Math.hypot(vx, vy) || 1;
    const step = [Math.round(((fz.x + d.size / 2 + vx / vl * 8 / per) - d.sceneX) * per), Math.round(((fz.y + d.size / 2 + vy / vl * 8 / per) - d.sceneY) * per)];
    out.step = step;
    out.held = await P.SM({ action: "move", place: a.T, who: "zz Foe 2", to: step, open: true, line: true, by: "dm" });
    out.fleeFirst = await P.SM({ action: "move", place: a.T, who: "zz Foe 2", to: step, flee: true, open: true, line: true, by: "dm" });
    await N.noteFree(s.tokens.get(pcs[0].id), P.tok(a.T, "zz Foe 2"), c);
    out.flee = await P.SM({ action: "move", place: a.T, who: "zz Foe 2", to: step, flee: true, open: true, line: true, by: "dm" });
    out.fled = !N.inReach(P.tok(a.T, "zz Foe 2"), s.tokens.get(pcs[0].id));
    // a foe that leaves the map in a fight: out, Round after Round until it is through
    out.out = [];
    for (let k = 0; k < 6; k++) {
      const f = P.tok(a.T, "zz Foe 1");
      if (!f || N.isGone(f)) break;
      await turnOf(f, c.round + 1);
      out.out.push(await P.line(a.T, "> Move: zz Foe 1 out"));
    }
    const g = P.tok(a.T, "zz Foe 1");
    out.foe1 = g ? { exists: true, hidden: g.hidden, gone: N.isGone(g), onTracker: c.combatants.some((x) => x.tokenId === g.id) } : { exists: false };
    out.pcsStayed = pcAt.every((p) => { const t = s.tokens.get(p.id); return t && t.x === p.x && t.y === p.y; });
  } finally {
    try { await c.delete(); } catch (e) { out.combatLeft = e.message; }
  }
  return out;
}

async function outAndBack(a) {
  const P = window.__mt, N = globalThis.MalusNPC, out = {};
  const t0 = P.tok(a.T, "zz Seen");
  out.id = t0?.id ?? null;
  const go = await P.timed(() => P.line(a.T, "> Move: zz Seen out"));
  out.out = go.r; out.outMs = go.ms;
  const t1 = P.byName(a.T).tokens.get(out.id);
  out.after = t1 ? { exists: true, hidden: t1.hidden, gone: N.isGone(t1) } : { exists: false };
  out.where = await P.SM({ action: "where", place: a.T });
  out.back = await P.SM({ action: "cast", place: a.T, who: [{ name: "Human", label: "zz Seen", at: "the table by the hearth", hidden: false, side: "neutral" }] });
  const t2 = P.tok(a.T, "zz Seen");
  out.backId = t2?.id ?? null;
  out.backState = t2 ? { hidden: t2.hidden, gone: N.isGone(t2) } : null;
  out.count = P.byName(a.T).tokens.filter((t) => t.name === "zz Seen").length;
  return out;
}

async function tripwire(a) {
  const P = window.__mt, N = globalThis.MalusNPC, out = {}, s = P.byName(a.T);
  // first away from the PC copies (a watch trips when one COMES within: one already near does not, PC step 2026-11-26)
  out.away = await P.line(a.T, "> Move: zz Wilma to behind the bar");
  out.line = await P.line(a.T, "> NPC: zz Wilma, doing waiting by the bar; next shouts for the watch; when a PC comes within 5 yards");
  await P.sleep(1500);
  const w = P.tok(a.T, "zz Wilma");
  out.watch = N.stateOf(w)?.watch ?? null;
  out.listBefore = await P.run("DM Helper", { action: "watch", op: "list" });
  // the watch ignores what the Claude login moves (other builds work through it) unless the test switch is on: on for
  // this one plant, so the PC copy's step counts as a player's
  const J = game.journal.getName("DM Helper (Sandbox)") ?? game.journal.getName("DM Helper");
  await J?.setFlag("world", "dmHelperWatchTest", Date.now() + 30000);
  await P.sleep(1500);
  const pc = s.tokens.get(a.copies[0].id), was = { x: pc.x, y: pc.y };
  try {
    await P.plant(pc, w.x + s.dimensions.size * 1.5, w.y);
    await P.sleep(5000);
    out.listAfter = await P.run("DM Helper", { action: "watch", op: "list" });
  } finally { await J?.setFlag("world", "dmHelperWatchTest", 0); }
  await P.plant(s.tokens.get(pc.id), was.x, was.y);
  out.roster = N.rosterOf(s).entries.map((e) => e.line);
  return out;
}

async function putBack(a) {
  const s = window.__mt.byName(a.T), was = s?.getFlag("world", "movementTest")?.was ?? a.was;
  const back = was ? game.scenes.get(was) : null;
  if (back && !back.active) { await back.activate(); return `"${back.name}" is the players' scene again`; }
  return back ? `"${back.name}" was still active` : "no scene to put back (none was active)";
}

async function cleanup({ by, was }) {
  const out = [], BIN = "Build bin", at = new Date().toISOString().slice(0, 10);
  const folder = async (type) => game.folders.find((f) => f.type === type && f.name === BIN) ?? await Folder.create({ name: BIN, type });
  for (const s of game.scenes.filter((x) => x.getFlag("world", "movementTest") && !x.getFlag("world", "buildBin") && x.name !== "zz Movement probe")) {
    if (s.active) {
      const back = game.scenes.get(s.getFlag("world", "movementTest")?.was ?? was ?? "");
      if (back) await back.activate(); else { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    }
    for (const c of game.combats.filter((x) => (x.scene?.id ?? x.sceneId) === s.id)) await c.delete();
    const own = s.tokens.map((t) => t.id);
    if (own.length) await s.deleteEmbeddedDocuments("Token", own);
    await s.update({ name: `(bin) ${s.name}`, folder: (await folder("Scene")).id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
    out.push(`binned scene "${s.name}"${own.length ? ` (its ${own.length} test token(s) taken off first)` : ""}`);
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
  await inPage(setup);
  info("clean-up", (await inPage(cleanup, { by: "NPC movement test", was: env.active?.id ?? null })).join("\n"));
  process.exit(failed ? 1 : 0);
}

check("the hidden login came back from its reload running the NPC build", await reloadClaude(), "MalusNPC.planMove");
env = await inPage(setup);
check("deployed: the Scene Maker asks the NPC build (wayFor, planMove); npc.js has planMove and noteFree",
  env.deployed.sceneMaker && env.deployed.npc && env.deployed.fightFree, JSON.stringify(env.deployed));
if (!(env.deployed.sceneMaker && env.deployed.npc)) process.exit(1);

const was = env.active && env.active.name !== T ? env.active.id : null;
const S = await inPage(sceneSetup, { T, was });
if (S.error) { console.log(`FAIL  ${S.error}`); process.exit(1); }
check("the store room door found and locked", S.door != null && S.door < 120, `${S.door} px from where start.json says`);
check("three sandbox PC copies stand in the taproom", S.copies.length === 3, S.copies.map((c) => c.name).join(", "));
check("the test scene is the players' scene for the run", S.active === true);

try {
  // 1. arriving
  const A = await inPage(arrivals, { T, activatedAt: S.activatedAt ?? 0 }, 300000);
  check("a cast under a minute after the map came up goes straight on its spot", A.fresh && !/came in by/.test(A.early), A.early);
  check("a minute on, the map is no longer fresh", A.stale);
  check("cast with from: the gate: made there and walked to the bar", /came in by gate and walked to the spot/.test(A.wilma) && /behind the bar/.test(A.wilma), A.wilma);
  const P_words = (where, name) => (where.match(new RegExp(`${name}[^:;]*: ([^\\[;]*)\\[`)) ?? [])[1]?.trim() ?? "";
  check("where reads zz Wilma back behind the bar", /behind the bar/.test(P_words(A.where, "zz Wilma")), P_words(A.where, "zz Wilma"));
  check("the walk in took a walk's time (2 to 9 s for the gate to the bar)", A.wilmaMs >= 2000 && A.wilmaMs <= 9000, `${A.wilmaMs} ms`);
  check("zz Wilma is not hidden", A.wilmaHidden === false);
  check("a cast where a PC can see the spot, with no from, comes in by the nearest way in", /came in by (yard by the inn door|outside the west door)/.test(A.seen), A.seen);
  check("a cast out of every PC's sight goes straight on its spot", !/came in by/.test(A.unseen), A.unseen);
  check("appears: true goes straight on its spot", !/came in by/.test(A.daemon), A.daemon);

  // 2. doors
  const D = await inPage(doors, { T }, 120000);
  check("a > Move: line walks zz Wilma to the yard door through closed doors (ok)", /^ok/.test(D.walk) && D.moved > 200, `${D.walk} (moved ${Math.round(D.moved)} px)`);
  check("the walk was walked, not finished by a jump", !/finished by a plain move/.test(D.walk), D.walk);
  check("each door it went through is open afterwards", D.doorsNamed.length > 0 && D.doorsOpened >= D.doorsNamed.length, `${D.doorsNamed.join(", ")}: ${D.doorsOpened} opened`);
  check("the line waited for the walk (1.5 to 9 s)", D.walkMs >= 1500 && D.walkMs <= 9000, `${D.walkMs} ms`);
  check("every door locked: nothing moves, the answer says why", /^failed: \[Move\] zz Wilma stays where it is: .*locked/.test(D.locked) && D.lockedStayed, D.locked);
  check("with the key it goes through", /^ok/.test(D.keyed), D.keyed);
  info("where after the walk", D.whereWalk);
  info("back to the bar", D.back);

  // 3. a line through the bridge, as the DM's reply sends it
  try {
    const r = await (await fetch(`${BRIDGE}/do`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "tutorial", lines: ["> Move: zz Wilma to the table by the bar"] }), signal: AbortSignal.timeout(40000) })).json();
    const got = JSON.stringify(r.results ?? r);
    check("a > Move: line through the bridge (POST /do) is run on the table's window", r.ok && /"result":"ok/.test(got), got);
  } catch (e) { info("the bridge", `not reached (${e.message}): the line went by the page only`); }

  // 4. a fight
  const F = await inPage(fight, { T, copies: S.copies }, 400000);
  if (F.error) check("the fight", false, `${F.error}: ${F.cast}`);
  else {
    check("the test Combat counts as a fight on the test scene", F.isFight);
    check("the turn sheets cover the foes", F.sheets.length >= 1 && F.sheets.every((x) => /zz Foe/.test(x)), F.sheets.join(" | "));
    check(`a move past Run stops at Run (${F.run} yd) and comes back as a [Move] note`, /^failed: \[Move\] zz Foe 1 walked [\d.]+ yards toward .* and stopped [\d.]+ yards short/.test(F.far) && Math.abs(F.farTally - F.run) <= 0.5, `${F.far} (tally ${F.farTally})`);
    check("a charge at a PC copy moves and sets the flag", /^ok/.test(F.charge) && F.charged === true, F.charge);
    check("a foe beside a PC copy it has not fought walks away freely", /^ok/.test(F.away), F.away);
    info("back beside the PC copy next Round", F.close);
    check("after one melee attack between them they are Engaged", F.engaged.length === 1, F.engaged.join(", "));
    check("the same step away is refused: Engaged", /stays where it is: it is Engaged with/.test(F.held), F.held);
    check("a flee is refused until the free attack is on record", /stays where it is: fleeing .*free attack/.test(F.fleeFirst), F.fleeFirst);
    // the flee may be cut at its Run (the way round to the point can be long): it ran, and left the PC copy's reach
    check("with the free attack on record the flee runs, out of the PC copy's reach", /walked [\d.]+ yards/.test(F.flee) && !/stays where it is/.test(F.flee) && F.fled, `${F.flee} (to ${JSON.stringify(F.step)} yd)`);
    check("out in a fight: hidden, gone, off the tracker, not deleted", F.foe1.exists && F.foe1.hidden && F.foe1.gone && !F.foe1.onTracker, `${JSON.stringify(F.foe1)}; ${F.out.join(" | ")}`);
    check("the planted PC copies are exactly where they were", F.pcsStayed);
    if (F.combatLeft) info("the test Combat", `not deleted: ${F.combatLeft}`);
  }

  // 5. out of a fight, and back
  const O = await inPage(outAndBack, { T }, 120000);
  check("> Move: zz Seen out walks it off and puts it away (hidden, gone, not deleted)", /^ok/.test(O.out) && O.after.exists && O.after.hidden && O.after.gone, `${O.out}; ${JSON.stringify(O.after)}`);
  check("where leaves it out and counts it", /Gone out[^\n]*zz Seen/.test(O.where) && !new RegExp("zz Seen[^:;\\n]*: [^\\n]*\\[").test(O.where.split("\n").find((l) => /^Tokens/.test(l)) ?? ""), O.where.split("\n").filter((l) => /Gone out|^Tokens/.test(l)).join(" | "));
  check("a cast of zz Seen brings the same token back", O.backId === O.id && O.count === 1 && O.backState && !O.backState.gone && /came back/.test(O.back), O.back);

  // 6. a tripwire and the roster
  const W = await inPage(tripwire, { T, copies: S.copies }, 120000);
  check("> NPC: with a when arms one watch owned by the token", W.line === "ok" && /^w\d+$/.test(W.watch ?? ""), `${W.line}; watch ${W.watch}`);
  const armedLine = (list) => (String(list).split("\n").find((l) => l.includes(`${W.watch} `)) ?? "");
  check("the watch was armed, and fired once when a PC copy came within 5 yards", /\[armed/.test(armedLine(W.listBefore)) && !/\[armed/.test(armedLine(W.listAfter)),
    `before: ${armedLine(W.listBefore)} | after: ${armedLine(W.listAfter) || "(gone from the list)"} | ${W.away}`);
  info("Who is here (the roster's lines)", W.roster.join("\n"));
} finally {
  info("players' scene", await inPage(putBack, { T, was }));
}

console.log(`INFO  now look at the picture: node tools/world-change.mjs picture "${T}"  (nobody on a wall, the doors zz Wilma went through open)`);
console.log(`INFO  the test scene stays for that look; after Dustin's OK: node dm-kit/build-test/npc-movement/test-movement.mjs --cleanup`);
process.exit(failed ? 1 : 0);
