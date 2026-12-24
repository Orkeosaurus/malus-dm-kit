// Token stacking (issue #106, brief project-files/briefs/token-stacking.md, "How to check it worked", "On the PC"):
// the real test, for the PC step. Run from the clone's top folder with Foundry up, no player in the game and no music,
// after the push is deployed (tools/deploy.ps1: placement.js, scene-maker.js, sandbox.js) and every GM window reloaded
// (reload-gm.mjs --if-stale):
//   node dm-kit/build-test/token-stacking/test-stacking.mjs              every check (the test scene is kept for a look)
//   node dm-kit/build-test/token-stacking/test-stacking.mjs --only 1,6   only those checks (0 always runs)
//   node dm-kit/build-test/token-stacking/test-stacking.mjs --cleanup    bins the test scene with its tokens (nothing is deleted)
// It backs the world up first (tools/world-cli/pc.mjs backupWorld). It works in the sandbox only: its own scene
// "zz Stacking test" (flags world.tutorial and world.stackingTest: squares of 2 yd, one wall with a door), Core "Human"
// tokens cast by the Scene Maker as "zz Stack ...", and two sandbox copies' tokens, each played from a headless Edge
// window logged in as that copy's player (the way ../practice-slips/ and ../held-hit/ do). A practice window moves its
// token with the same call as check 1's first route (practice.js move: TokenDocument#move), so that route is the
// practice window's. Check 10 uses a follower set by a "> NPC: ..., follows ..." line: a hireling follows by the same
// routine. Check 11 runs the sandbox reset on the hub, last. Check 14's picture and check 15 are the PC step's own
// commands, printed at the end. Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, reloadClaude } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const SE = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/stack-engine.js")).href);
const argv = process.argv.slice(2);
const CLEANUP = argv.includes("--cleanup");
const ONLY = argv.includes("--only") ? new Set(String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number)) : null;
const want = (n) => (!ONLY || ONLY.has(n)) && n !== 16;
const NAME = "zz Stacking test";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const J = (x) => JSON.stringify(x);

// ---------- a player's window (headless Edge, one per player) ----------
const windows = [];
async function openPlayer(name, port) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-stacking-test-"));
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  const w = { name, port, dir, child, page: null };
  windows.push(w);
  const pageAt = async (prefix) => {
    for (let i = 0; i < 60; i++) {
      try { const ps = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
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
    const o = [...s.options].find((o) => o.textContent.trim() === ${J(name)});
    if (!o) return "no " + ${J(name)} + " on the join form";
    if (o.disabled) return ${J(name)} + " is already logged in";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining";
  })()`, 30000).catch(() => "");
  if (joined && joined !== "joining") throw new Error(joined);
  w.page = await pageAt(`${FOUNDRY}/game`);
  w.ev = (expr, ms = 30000) => evaluate(w.page, expr, ms);
  w.run = (fn, arg = null, ms = 60000) => w.ev(`(${fn.toString()})(${J(arg)})`, ms);
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await w.ev("!!globalThis.game?.ready && !!globalThis.canvas?.ready && !!globalThis.MalusStack", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error(`${name} did not reach the game (with the stacking rule's module part loaded) within 90 s`);
  await sleep(4000);
  return w;
}
async function closePlayers() {
  for (const w of windows) {
    try {
      const v = await (await fetch(`http://127.0.0.1:${w.port}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(J({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch {}
    try { w.child?.kill(); } catch {}
  }
  await sleep(2000);
  for (const w of windows) { try { fs.rmSync(w.dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {} }
  windows.length = 0;
}

// ---------- in the Claude login's page ----------
function install() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const st = (window.__st = window.__st ?? { events: [], said: [], updates: {} });
  Object.assign(st, {
    sleep,
    scene: () => game.scenes.find((s) => s.getFlag("world", "stackingTest") && !s.getFlag("world", "buildBin")) ?? null,
    px(c, r) { const d = st.scene().dimensions; return { x: Math.round(d.sceneX + c * d.size), y: Math.round(d.sceneY + r * d.size) }; },
    sq(t) { const d = t.parent.dimensions; return [Math.round((t.x - d.sceneX) / d.size), Math.round((t.y - d.sceneY) / d.size)]; },
    tok: (name) => st.scene()?.tokens.find((t) => t.name === name) ?? null,
    // the test's own hand: a put the watcher is told to leave alone (a set-up, not a route under test)
    put: (t, c, r, more = {}) => t.update({ ...st.px(c, r), ...more }, { malusStack: true, animate: false }),
    SM: async (args) => String(await game.macros.getName("Scene Maker").execute({ args: { space: "sandbox", ...args } })),
    async until(fn, ms = 5000, step = 100) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return { ok: true, ms: Date.now() - t0 }; await sleep(step); } return { ok: false, ms }; },
    since: (t0) => ({ events: [...st.events, ...(globalThis.MalusStack?.log?.() ?? [])].filter((e) => e.at >= t0),
      said: [...st.said, ...(globalThis.MalusStack?.said?.() ?? [])].filter((e) => e.at >= t0).map((e) => e.line) }),
    pairs: () => globalThis.MalusStack?.pairs?.(st.scene()?.id) ?? null,
    cheb: (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])),
  });
  if (!window.__stHooked) {
    window.__stHooked = true;
    game.socket.on("module.malus-narrator", (m) => {
      if (m?.stackEvent) window.__st.events.push({ at: Date.now(), ...m.stackEvent });
      if (m?.stackSaid) window.__st.said.push({ ...m.stackSaid, at: Date.now() });
      if (m?.stackState) window.__st.state = m.stackState;
    });
    Hooks.on("updateToken", (td, ch) => { if ("x" in ch || "y" in ch) window.__st.updates[td.id] = (window.__st.updates[td.id] ?? 0) + 1; });
  }
  return true;
}
const STATE = `(() => ({ world: game.world?.id ?? null, ready: !!game.ready, gm: !!game.user?.isGM,
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  watcher: (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.name ?? null,
  build: globalThis.MalusStack?.build ?? null, rule: !!globalThis.MalusStack?.ready, paused: !!game.paused,
  active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null }))()`;

async function cleanup({ by }) {
  const out = [], BIN = "Build bin", at = new Date().toISOString().slice(0, 10);
  const folder = async (type) => game.folders.find((f) => f.type === type && f.name === BIN) ?? (await Folder.create({ name: BIN, type }));
  for (const c of game.combats.filter((c) => c.scene?.getFlag("world", "stackingTest"))) out.push(`a fight is still on the tracker on "${c.scene.name}": end it (> Combat: end) and run --cleanup again`);
  if (out.length) return out;
  for (const s of game.scenes.filter((x) => x.getFlag("world", "stackingTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    const own = s.tokens.map((t) => t.id);      // they go to the bin with their scene: nothing is deleted
    await s.update({ name: `(bin) ${s.name}`, folder: (await folder("Scene")).id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
    out.push(`binned scene "${s.name}"${own.length ? ` (with its ${own.length} test token(s))` : ""}`);
  }
  return out.length ? out : ["nothing to bin"];
}

// the scene, its wall and door, the people: -> { scene, pcs: [{id, name, token, player}], error? }
async function setup({ NAME }) {
  const st = window.__st;
  const copies = game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy"));
  const playerOf = (a) => game.users.find((u) => !u.isGM && !u.getFlag("world", "practice") && a.testUserPermission(u, "OWNER")) ?? null;
  const picked = [], users = new Set();
  for (const a of copies) { const u = playerOf(a); if (u && !users.has(u.id)) { users.add(u.id); picked.push({ a, u }); } if (picked.length === 2) break; }
  if (picked.length < 2) return { error: `two sandbox copies with two different players are needed (found: ${picked.map((p) => `${p.a.name}/${p.u.name}`).join(", ") || "none"})` };
  let s = st.scene();
  if (!s) {
    s = await Scene.create({ name: NAME, width: 2000, height: 1400, padding: 0, backgroundColor: "#7a7462", tokenVision: false, navigation: true,
      grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 2, units: "yd" }, flags: { world: { tutorial: true, stackingTest: true } } });
    const d = s.dimensions, X = d.sceneX + 1000, Y = d.sceneY;
    await s.createEmbeddedDocuments("Wall", [{ c: [X, Y, X, Y + 600] }, { c: [X, Y + 600, X, Y + 700], door: 1, ds: 0 }, { c: [X, Y + 700, X, Y + 1400] }]);
  }
  if (!s.active) {
    await s.activate();
    for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await st.sleep(250);
    await st.sleep(2000);
  }
  if (game.paused) await game.togglePause(false, { broadcast: true });
  const out = { scene: { id: s.id, name: s.name, grid: s.grid.type, size: s.grid.size }, pcs: [], cast: [] };
  const PCS = [[2, 2], [2, 10]];
  for (const [i, { a, u }] of picked.entries()) {
    let t = s.tokens.find((x) => x.actorId === a.id);
    if (!t) {
      const td = await a.getTokenDocument({ ...st.px(...PCS[i]), hidden: false }, { parent: s });
      [t] = await s.createEmbeddedDocuments("Token", [td.toObject()], { malusStack: true });
    } else await st.put(t, ...PCS[i], { hidden: false });
    out.pcs.push({ id: t.id, name: t.name, actor: a.id, player: u.name, first: t.name.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0] });
  }
  const NPCS = [["zz Stack A", 5, 2, false], ["zz Stack Body", 2, 5, false], ["zz Stack Hidden", 6, 6, true], ["zz Stack C", 7, 10, false], ["zz Stack Follower", 4, 12, false]];
  for (const [name, c, r, hidden] of NPCS) {
    let t = st.tok(name);
    if (!t) {
      const said = await st.SM({ action: "cast", place: s.id, who: [{ name: "Human", as: name, at: [(c + 0.5) * 2, (r + 0.5) * 2], hidden, side: "neutral" }] });
      await st.until(() => !!st.tok(name), 6000);
      t = st.tok(name);
      if (!t) return { ...out, error: `the Scene Maker put no "${name}" on the scene: ${said}` };
      out.cast.push(name);
    }
    await st.put(t, c, r, { hidden });
  }
  await st.sleep(1500);
  return out;
}

// ---------- in a player's window ----------
// its own token moved by one of the hands a player has: -> { how, from, to, moved, error?, hooks, refused }
async function playerMove({ id, to, how }) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const tok = canvas.tokens.get(id), td = tok?.document;
  if (!td) return { error: `no token ${id} on this window's map (${canvas.scene?.name})` };
  const d = canvas.scene.dimensions, px = (c, r) => ({ x: Math.round(d.sceneX + c * d.size), y: Math.round(d.sceneY + r * d.size) });
  const sq = () => [Math.round((td.x - d.sceneX) / d.size), Math.round((td.y - d.sceneY) / d.size)];
  const from = sq(), h0 = MalusStack.hooks(), r0 = MalusStack.refused().length;
  let error = null;
  try {
    if (how === "move") await td.move(px(...to));                                          // practice.js move, the API
    else if (how === "drag") await td.move([px(...to)], { method: "dragging" });           // what a drop on the map calls
    else if (how === "update") await td.update(px(...to));                                 // a plain change of x and y
    else if (how === "keys") {                                                              // what an arrow key calls
      canvas.tokens.releaseAll(); tok.control({ releaseOthers: true });
      if (typeof canvas.tokens.moveMany !== "function") error = "this Foundry has no canvas.tokens.moveMany";
      else await canvas.tokens.moveMany({ dx: Math.sign(to[0] - from[0]), dy: Math.sign(to[1] - from[1]) });
    }
  } catch (e) { error = String(e?.message ?? e); }
  await sleep(1200);
  const h1 = MalusStack.hooks(), now = sq();
  return { how, from, to: now, moved: now[0] !== from[0] || now[1] !== from[1], error, preMove: h1.preMove - h0.preMove, preUpdate: h1.preUpdate - h0.preUpdate,
    lastEnd: h1.lastEnd, refused: MalusStack.refused().slice(r0).map((r) => r.line) };
}

// =====================================================================================================================
// 0. the table
let s0 = await ev(STATE);
if (s0.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (!s0.gm) { console.log("FAIL the hidden Claude login is not a Gamemaster here"); process.exit(1); }
if (s0.players.length) { console.log(`FAIL players are in the game (${s0.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
  info(`backup: ${bk?.path} (${bk?.files} files)`);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
await inPage(install);
if (CLEANUP) {
  for (const l of await inPage(cleanup, { by: "token stacking test (#106)" })) info(`clean-up: ${l}`);
  finish();
}
if (s0.build !== SE.BUILD) {
  info(`this login runs ${s0.build ?? "no stacking build"}: reloading it`);
  if (!(await reloadClaude())) { console.log("FAIL the Claude login did not come back after a reload"); process.exit(1); }
  await inPage(install);
  s0 = await ev(STATE);
}
check(s0.build === SE.BUILD, `0. this login runs ${SE.BUILD}`, s0.build);
for (let i = 0; i < 20 && !s0.rule; i++) { await sleep(500); s0 = await ev(STATE); }
check(s0.rule, "0. the rule (placement.js) is loaded in this window", s0);
info(`the watcher's window is ${s0.watcher}'s (the table's Gamemaster, else whichever GM is in)`);
const prev = s0.active;
const S = await inPage(setup, { NAME }, 180000);
if (S.error) { fail("0. the test scene and its people", S.error); finish(); }
check(S.scene.grid === 1 && S.pcs.length === 2, `0. "${S.scene.name}" is up: squares, a wall with a door, two sandbox copies, five Core Humans`, S);
const un = await inPage(async () => { try { return JSON.parse(await window.__st.SM({ action: "unstack", place: window.__st.scene().id, json: true })); } catch (e) { return { error: String(e?.message ?? e) }; } });
check(un && !un.error && Array.isArray(un.moved), "0. the deployed Scene Maker answers `unstack`", un);
const [PC1, PC2] = S.pcs;
info(`players: ${PC1.player} plays ${PC1.name}, ${PC2.player} plays ${PC2.name}`);

let W1 = null, W2 = null;
const where = (name) => inPage((name) => { const t = window.__st.tok(name); return t ? { sq: window.__st.sq(t), hidden: t.hidden, sort: t.sort ?? null, id: t.id } : null; }, name);
const putTok = (name, c, r, more = {}) => inPage(async ({ name, c, r, more }) => { await window.__st.put(window.__st.tok(name), c, r, more); await window.__st.sleep(600); return true; }, { name, c, r, more });
const since = (t0) => inPage((t0) => window.__st.since(t0), t0);
const now = () => ev("Date.now()");
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const cheb = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
const move1 = (to, how = "move") => W1.run(playerMove, { id: PC1.id, to, how });

try {
  W1 = await openPlayer(PC1.player, 9342);
  let ruleIn = false;
  for (let i = 0; i < 30 && !ruleIn; i++) { ruleIn = await W1.ev("!!MalusStack.ready && canvas.scene?.id === " + J(S.scene.id), 5000).catch(() => false); if (!ruleIn) await sleep(1000); }
  check(ruleIn, `0. ${PC1.player}'s window is on the test scene with the rule loaded (a player's window can fetch placement.js)`, await W1.ev("({ ready: MalusStack.ready, scene: canvas.scene?.name })").catch((e) => e.message));

  // 1. probe: the hook on a player's window, the draw order field, a rider and its mount
  if (want(1)) {
    await putTok(PC1.name, 2, 2);
    const a = await move1([3, 2], "move"), b = await move1([4, 2], "keys"), c = await move1([4, 3], "drag"), d = await move1([3, 3], "update");
    for (const r of [a, b, c, d]) info(`1. ${r.how}: ${J(r)}`);
    check(a.moved && a.preMove > 0, "1. preMoveToken fires on the player's window for TokenDocument#move (the practice window's move)", a);
    check(b.moved && b.preMove > 0, "1. preMoveToken fires for the arrow keys", b);
    check(c.moved && c.preMove > 0, "1. preMoveToken fires for a drag's own call (move with method dragging)", c);
    check(d.moved && (d.preMove > 0 || d.preUpdate > 0), "1. a plain change of x and y is seen too (preMoveToken or preUpdateToken)", d);
    await putTok(PC1.name, 4, 2);
    const e = await move1([5, 2], "move");
    check(!e.moved && e.refused.length === 1, "1. returning false leaves the token where it was", e);
    const pr = await inPage(({ id }) => {
      const st = window.__st, t = st.scene().tokens.get(id), a = t.actor;
      return { sortField: MalusStack.sortField(), sort: t.sort ?? null, elevation: t.elevation ?? null, wfrpFlags: Object.keys(t.flags?.wfrp4e ?? {}),
        statusMount: a?.system?.status?.mount ?? null, isMounted: a?.isMounted ?? null, system: game.system.version, core: game.version };
    }, { id: PC1.id });
    check(pr.sortField === "sort", "1. the draw order field is `sort`", pr);
    info(`1. a character's mount data in WFRP4e ${pr.system} (Foundry ${pr.core}): ${J(pr)}`);
  }

  // 2. onto a visible NPC's square: refused by every hand
  if (want(2)) {
    await putTok(PC1.name, 4, 2);
    const u0 = await inPage((id) => window.__st.updates[id] ?? 0, PC1.id);
    const line = SE.refusedLine("zz Stack A");
    for (const how of ["move", "keys", "drag", "update"]) {
      const r = await move1([5, 2], how);
      check(!r.moved && r.refused.at(-1) === line, `2. onto a visible NPC's square by ${how}: refused, not moved, "${line}"`, r);
    }
    const u1 = await inPage((id) => window.__st.updates[id] ?? 0, PC1.id);
    check(u1 === u0, "2. no move reached the other windows (so none reached the bridge)", { before: u0, after: u1 });
  }

  // 3. past that NPC to a free square beyond it
  if (want(3)) {
    await putTok(PC1.name, 4, 2);
    const r = await move1([6, 2], "move");
    check(r.moved && same(r.to, [6, 2]) && !r.refused.length, "3. past the NPC to a free square beyond it: allowed", r);
  }

  // 4. onto a body's square
  if (want(4)) {
    const dead = await inPage(async () => {
      const st = window.__st, t = st.tok("zz Stack Body");
      if (!t.actor.hasCondition?.("dead")) await t.actor.addCondition("dead");
      await st.sleep(1500);
      return { dead: !!t.actor.hasCondition?.("dead"), sort: t.sort ?? null };
    });
    await putTok(PC1.name, 2, 4);
    const r = await move1([2, 5], "move");
    await sleep(2500);
    const p = await where(PC1.name), b = await where("zz Stack Body"), pairs = await inPage(() => window.__st.pairs());
    const drawn = await W1.run(({ pc, body }) => ({ pc: MalusStack.drawn(pc), body: MalusStack.drawn(body) }), { pc: PC1.id, body: b.id });
    const drawnGm = await inPage(({ pc, body }) => ({ pc: MalusStack.drawn(pc), body: MalusStack.drawn(body) }), { pc: PC1.id, body: b.id });
    check(dead.dead && r.moved && same(p.sq, [2, 5]) && same(b.sq, [2, 5]), "4. onto a dead foe's body: allowed, nobody stepped aside", { dead, r, p, b });
    check(drawn.pc && drawn.body && drawn.pc.mesh > drawn.body.mesh, "4. the PC is drawn above the body in the player's window", drawn);
    check(drawnGm.pc && drawnGm.body && drawnGm.pc.mesh > drawnGm.body.mesh, "4. and in the Claude login's window", drawnGm);
    check(Array.isArray(pairs) && !pairs.length, "4. the two are not a stack", pairs);
    await putTok(PC1.name, 2, 3);
  }

  // 5. onto a hidden NPC's square, then the NPC is shown
  if (want(5)) {
    await putTok("zz Stack Hidden", 6, 6, { hidden: true });
    await putTok(PC1.name, 5, 6);
    const t0 = await now();
    const r = await move1([6, 6], "move");
    const quiet = SE.hiddenLine(PC1.name, "zz Stack Hidden");
    const heardIn = await inPage(async ({ t0, quiet }) => { const st = window.__st; const u = await st.until(() => st.since(t0).said.includes(quiet), 20000, 250); await st.sleep(1500); return u; }, { t0, quiet }, 60000);
    info(`5. the quiet line came after ${heardIn.ok ? heardIn.ms + " ms" : "more than 20 s (not at all)"}`);
    info(`5. the watcher's window says: ${J(await inPage(async () => { const st = window.__st; st.state = null; game.socket.emit("module.malus-narrator", { stackAsk: { at: Date.now(), scene: st.scene().id } }); await st.until(() => !!st.state, 5000); return st.state ?? (globalThis.MalusStack.watcher() ? { local: true, said: MalusStack.said(), log: MalusStack.log() } : "no answer"); }))}`);
    const a = await since(t0);
    const h0 = await where("zz Stack Hidden");
    check(r.moved && same(r.to, [6, 6]) && same(h0.sq, [6, 6]) && h0.hidden, "5. onto a hidden NPC's square: allowed, the NPC stays hidden where it is", { r, h0 });
    check(a.said.filter((l) => l === quiet).length === 1, `5. the digest has the quiet line once: "${quiet}"`, a.said);
    check(!a.events.length, "5. it is no stack for the practice report", a.events);
    const shown = await inPage(async () => { const st = window.__st; const out = await st.SM({ action: "reveal", who: [st.tok("zz Stack Hidden").id], hidden: false, place: st.scene().id }); await st.sleep(2000); return out; });
    const h1 = await where("zz Stack Hidden"), p1 = await where(PC1.name);
    info(`5. the show's answer: ${shown.replace(/\n/g, " | ")}`);
    check(!h1.hidden && !same(h1.sq, [6, 6]) && cheb(h1.sq, [6, 6]) === 1, "5. shown (the route of `> Do: show`): the NPC stands on a free neighbouring square, visible", h1);
    check(same(p1.sq, [6, 6]), "5. the PC has not moved", p1);
    await putTok(PC1.name, 2, 3);
  }

  // 6. an NPC's x and y changed onto the PC's square (what move-token does), next to the wall
  const aside = async (n, what, npc, act, pcAt) => {
    const t0 = await now();
    const r = await inPage(act, { npc, pc: PC1.name });
    const got = await inPage(async ({ name, at }) => { const st = window.__st; const u = await st.until(() => { const t = st.tok(name); return t && (st.sq(t)[0] !== at[0] || st.sq(t)[1] !== at[1]); }, 6000); await st.sleep(800); return u; }, { name: r?.name ?? npc, at: pcAt });
    const w = await where(r?.name ?? npc), p = await where(PC1.name), a = await since(t0);
    check(got.ok && got.ms <= 2500, `${n}. ${what}: within 2 seconds the NPC is off the square (${got.ms} ms)`, got);
    check(w && cheb(w.sq, pcAt) === 1 && w.sq[0] <= 9, `${n}. it stands on a free neighbouring square in the same room`, w);
    check(same(p.sq, pcAt), `${n}. the PC has not moved`, p);
    check(a.said.some((l) => l.includes(`${r?.name ?? npc} was on ${PC1.name}'s square and stepped`)), `${n}. the digest says where`, a.said);
    check(a.events.some((e) => e.cleared === true && e.tokens?.[0] === (r?.name ?? npc)), `${n}. the practice record has the step aside with its route`, a.events);
    info(`${n}. ${a.said.join(" | ")} ${J(a.events.map((e) => e.route))}`);
  };
  if (want(6)) {
    await putTok("zz Stack A", 5, 2);
    await putTok(PC1.name, 9, 3);
    await aside(6, "the Claude login moves an NPC onto the PC's square", "zz Stack A",
      async ({ npc, pc }) => { const st = window.__st; const p = st.tok(pc); await st.tok(npc).update({ x: p.x, y: p.y }, { animate: false }); return { name: npc }; }, [9, 3]);
  }

  // 7. an NPC token created on the PC's square (what manage-actors place did)
  if (want(7)) {
    await putTok(PC1.name, 9, 8);
    await aside(7, "the Claude login creates an NPC token on the PC's square", "zz Stack New",
      async ({ pc }) => { const st = window.__st; const p = st.tok(pc), src = st.tok("zz Stack C").toObject(); delete src._id;
        for (const [i, old] of st.scene().tokens.filter((t) => t.name === "zz Stack New").entries()) await st.put(old, 12 + i, 1, { name: "zz Stack Old" });   // an earlier run's: parked, never deleted
        await st.scene().createEmbeddedDocuments("Token", [{ ...src, name: "zz Stack New", x: p.x, y: p.y, hidden: false }]); return { name: "zz Stack New" }; }, [9, 8]);
  }

  // 8. an NPC put on an NPC: the later one moves
  if (want(8)) {
    await putTok("zz Stack C", 7, 10);
    await putTok("zz Stack A", 5, 2);
    const t0 = await now();
    await inPage(async () => { const st = window.__st; const c = st.tok("zz Stack C"); await st.tok("zz Stack A").update({ x: c.x, y: c.y }, { animate: false }); await st.sleep(3000); });
    const a = await where("zz Stack A"), c = await where("zz Stack C"), told = await since(t0);
    check(same(c.sq, [7, 10]) && cheb(a.sq, [7, 10]) === 1, "8. an NPC put on an NPC: the one that arrived stepped aside, the other stayed", { a, c, said: told.said });
  }

  // 9. a PC put on a PC by the Claude login
  if (want(9)) {
    W2 = await openPlayer(PC2.player, 9343);
    await putTok(PC1.name, 3, 8);
    await putTok(PC2.name, 2, 10);
    const t0 = await now(), u0 = await inPage((id) => window.__st.updates[id] ?? 0, PC1.id);
    await inPage(async ({ a, b }) => { const st = window.__st; const p = st.tok(a); await st.tok(b).update({ x: p.x, y: p.y }, { animate: false }); await st.sleep(4000); }, { a: PC1.name, b: PC2.name });
    const p1 = await where(PC1.name), p2 = await where(PC2.name), a = await since(t0), u1 = await inPage((id) => window.__st.updates[id] ?? 0, PC1.id);
    const h1 = await W1.ev("MalusStack.heard().map((x) => x.text)"), h2 = await W2.ev("MalusStack.heard().map((x) => x.text)");
    check(same(p1.sq, [3, 8]) && same(p2.sq, [3, 8]) && u1 === u0, "9. a PC put on a PC: code moved nobody", { p1, p2 });
    check(h1.includes(SE.youAndLine(PC2.name)) && h2.includes(SE.youAndLine(PC1.name)), "9. both players' windows got the line", { h1, h2 });
    check(a.said.some((l) => l === SE.pcsLine(PC1.name, PC2.name) || l === SE.pcsLine(PC2.name, PC1.name)), "9. the DM is told", a.said);
    const evs = a.events.filter((e) => e.cleared === false);
    check(evs.length === 1 && [PC1.name, PC2.name].every((n) => evs[0].tokens.includes(n)), "9. one stack event for the practice report", a.events);
    await putTok(PC2.name, 2, 10);
  }

  // 10. the employer's token put on its follower's square: the follower steps aside and still follows
  if (want(10)) {
    await putTok(PC2.name, 2, 10);
    await putTok("zz Stack Follower", 4, 12);
    const f = await inPage(async ({ pc, first }) => {
      const st = window.__st, N = globalThis.MalusNPC, s = st.scene(), fo = () => st.tok("zz Stack Follower"), p = () => st.tok(pc), out = {};
      const gap = () => Math.round(N.gap(fo(), p()) * 10) / 10;
      if (game.paused) await game.togglePause(false, { broadcast: true });
      out.line = await N.runLine("npc", { text: `> NPC: zz Stack Follower, follows ${first}` }, { scene: s });
      out.first = { ...(await st.until(() => gap() <= 2.5, 25000, 500)), gap: gap() };
      const at = st.sq(fo());
      await p().update(st.px(...at), { animate: false });                 // the employer put on the follower's square
      out.aside = await st.until(() => { const q = st.sq(fo()); return q[0] !== at[0] || q[1] !== at[1]; }, 6000);
      await st.sleep(1500);
      out.pc = st.sq(p()); out.at = at; out.fo = st.sq(fo());
      await p().update(st.px(2, 3), { animate: false });                  // and the employer goes somewhere else
      out.again = { ...(await st.until(() => gap() <= 2.5, 30000, 500)), gap: gap() };
      out.routine = N.stateOf(fo())?.routine ?? null;
      return out;
    }, { pc: PC2.name, first: PC2.first }, 120000);
    info(`10. ${J(f)}`);
    check(/^ok/.test(f.line) && f.first.ok, "10. the follower follows the PC", f);
    check(f.aside.ok && same(f.pc, f.at) && !same(f.fo, f.at), "10. the PC put on its follower's square: the follower stepped aside, the PC stayed", f);
    check(f.again.ok && f.routine?.kind === "follow", "10. and it still follows", f);
  }

  // 12. a fight: a start on a planted stack clears it; a walk cut short never ends on a taken square
  if (want(12)) {
    const g = await inPage(async ({ pc }) => {
      const st = window.__st, C = await import("/modules/malus-narrator/combat.js"), N = globalThis.MalusNPC, s = st.scene(), out = {};
      // the follower of check 10 stops first: its walk to the PC would have the watcher clear the plant before the start
      await N.runLine("npc", { text: "> NPC: zz Stack Follower, stop" }, { scene: s });
      await st.put(st.tok(pc), 2, 10);
      await st.until(() => !s.tokens.some((t) => t.movement?.state === "pending"), 10000, 300);
      await st.sleep(2500);
      const p = st.tok(pc);
      await st.tok("zz Stack C").update({ x: p.x, y: p.y }, { malusStack: true, animate: false });      // planted: the watcher is told to leave it
      await st.sleep(300);
      out.planted = st.pairs();
      out.start = String(await C.combatLine("start"));
      await st.sleep(2500);
      out.afterStart = st.pairs();
      out.pc = st.sq(st.tok(pc));
      for (const c of game.combats.filter((c) => c.scene?.id === s.id)) await c.setFlag("world", "stackingTest", true);
      // a row of people where the walk would be cut short: the mover is asked to go 16 squares
      await st.put(st.tok("zz Stack A"), 0, 13);
      const row = ["zz Stack Hidden", "zz Stack Follower", "zz Stack New"].map((n) => st.tok(n)).filter(Boolean);
      for (const [i, t] of row.entries()) await st.put(t, 3 + i, 13, { hidden: false });
      await st.put(st.tok("zz Stack C"), 9, 13);
      await st.sleep(800);
      out.move = String(await N.runLine("move", { text: "> Move: zz Stack A to zz Stack C" }, { scene: s }));
      await st.until(() => !s.tokens.some((t) => t.movement?.state === "pending"), 15000, 300);
      await st.sleep(2500);
      out.a = st.sq(st.tok("zz Stack A"));
      out.afterMove = st.pairs();
      out.end = String(await C.combatLine("end"));
      return out;
    }, { pc: PC2.name }, 120000);
    info(`12. ${J(g)}`);
    check(g.planted?.length === 1, "12. a stack is planted before the fight (an NPC on a PC's square)", g.planted);
    check(g.afterStart?.length === 0 && same(g.pc, [2, 10]) && !/still on one square/i.test(g.start), "12. `> Combat: start` clears it, the PC stays, its message names nothing left", g);
    check(g.afterMove?.length === 0, "12. a walk in the fight toward a far token past a full row ends on a free square (or the token stays)", g);
  }

  // 13. a rider and its mount
  if (want(13)) {
    const m = await inPage(async () => {
      const st = window.__st, s = st.scene(), out = {};
      let mt = st.tok("zz Stack Mount");
      if (!mt) {
        out.cast = await st.SM({ action: "cast", place: s.id, who: [{ name: "Horse", as: "zz Stack Mount", at: [13, 5], hidden: false, side: "neutral" }] });
        await st.until(() => !!st.tok("zz Stack Mount"), 6000);
        mt = st.tok("zz Stack Mount");
      }
      if (!mt) return { ...out, error: "no Horse could be cast as the mount" };
      const rd = st.tok("zz Stack A");
      await st.put(mt, 6, 4); await st.put(rd, 7, 4);
      try {
        await rd.actor.update({ "system.status.mount": { id: mt.actorId, mounted: true, isToken: true, tokenData: { scene: s.id, token: mt.id } } });
      } catch (e) { out.mountError = String(e?.message ?? e); }
      await st.sleep(2000);
      out.riderFlags = rd.flags?.wfrp4e ?? null; out.mountFlags = mt.flags?.wfrp4e ?? null;
      out.status = rd.actor.system?.status?.mount ?? null; out.isMounted = rd.actor.isMounted ?? null;
      out.before = { rider: st.sq(rd), mount: st.sq(mt) };
      const t0 = Date.now();
      await rd.update(st.px(6, 4), { animate: false });                   // the rider onto its mount's square
      await st.sleep(3500);
      out.together = { rider: st.sq(rd), mount: st.sq(mt) };
      await rd.update(st.px(4, 6), { animate: false });                   // and a move
      await st.sleep(3500);
      out.after = { rider: st.sq(rd), mount: st.sq(mt) };
      out.pairs = st.pairs(); out.told = st.since(t0);
      try { await rd.actor.update({ "system.status.mount.mounted": false }); } catch {}
      await st.put(mt, 6, 4);   // a horse nobody sits on takes its square (#111): not left under its rider for check 14
      return out;
    }, null, 120000);
    info(`13. ${J(m)}`);
    if (m.error) fail("13. a mounted test rider", m);
    else {
      const sameSq = (x) => same(x.rider, x.mount);
      check(sameSq(m.together), "13. a rider put on its mount's square: the two are not split", m.together);
      check(!m.told.events.length, "13. and it is no stack", m.told);
      if (sameSq(m.after)) check(true, "13. the mount went with its rider through a move, and they still share");
      else info("13. WFRP4e did not carry the mount's token with the rider's on this map: after the move they stand apart, by the system's hand");
    }
  }

  // 14. the scene at the end: nobody shares a square
  if (want(14)) {
    const end = await inPage(() => ({ pairs: window.__st.pairs(), tokens: window.__st.scene().tokens.map((t) => `${t.name} ${window.__st.sq(t).join(",")}${t.hidden ? " (hidden)" : ""} sort ${t.sort}`) }));
    for (const t of end.tokens) info(`14. ${t}`);
    const order = await inPage(({ pcs }) => { const st = window.__st; const m = (t) => MalusStack.drawn(t.id)?.mesh ?? null;
      const all = st.scene().tokens.map((t) => ({ name: t.name, mesh: m(t), pc: pcs.includes(t.id) }));
      return { all, ok: all.filter((t) => t.pc).every((p) => all.filter((t) => !t.pc).every((n) => p.mesh > n.mesh)) }; }, { pcs: [PC1.id, PC2.id] });
    check(order.ok, "14. every PC's picture is drawn above every NPC's", order.all);
    check(Array.isArray(end.pairs) && !end.pairs.length, "14. at the end no two tokens share a square on the test scene", end.pairs);
  }

  // 16. (only with --only 16) a read of how Foundry keeps a token's draw order: nothing is checked
  if (ONLY?.has(16)) {
    const out = await inPage(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const s = game.scenes.find((x) => x.getFlag("world", "stackingTest") && !x.getFlag("world", "buildBin"));
  if (!s) return { error: "no test scene" };
  const all = () => Object.fromEntries(s.tokens.map((t) => [t.name, { sort: t.sort, src: t._source.sort, z: t.object?.zIndex ?? null, mesh: t.object?.mesh?.sort ?? null, elev: t.elevation }]));
  const f = s.tokens.contents[0].schema.fields.sort, r = { steps: [] };
  r.field = { type: f?.constructor?.name, min: f?.min ?? null, max: f?.max ?? null, integer: f?.integer ?? null, initial: typeof f?.initial === "function" ? "fn" : f?.initial ?? null };
  r.modules = game.modules.filter((m) => m.active).map((m) => m.id).filter((id) => /sort|z-?index|token|elevat|level|wall|height/i.test(id));
  const step = async (what, fn) => { let err = null; try { await fn(); } catch (e) { err = String(e?.message ?? e); } await sleep(1500); r.steps.push({ what, err, sorts: all() }); };
  const A = s.tokens.find((t) => t.name === "zz Stack A"), C = s.tokens.find((t) => t.name === "zz Stack C");
  const seen = [];
  const h1 = Hooks.on("preUpdateToken", (td, ch, o) => { if ("sort" in ch) seen.push({ pre: td.name, sort: ch.sort, opts: Object.keys(o ?? {}) }); });
  const h2 = Hooks.on("updateToken", (td, ch, o, uid) => { if ("sort" in ch) seen.push({ upd: td.name, sort: ch.sort, by: game.users.get(uid)?.name }); });
  await step("as found", async () => {});
  await step("zz Stack A sort 100 (plain update)", () => A.update({ sort: 100 }));
  await step("zz Stack C sort -20 (plain update)", () => C.update({ sort: -20 }));
  await step("both in one updateEmbeddedDocuments with malusStack", () => s.updateEmbeddedDocuments("Token", [{ _id: A.id, sort: 100 }, { _id: C.id, sort: -20 }], { malusStack: true, animate: false }));
  const x0 = C.x;
  await step("zz Stack C moved one square east (malusStack)", () => C.update({ x: x0 + s.grid.size }, { malusStack: true, animate: false }));
  await step("zz Stack C moved back (plain move())", () => C.move({ x: x0, y: C.y }));
  await step("MalusStack.sortScene on the whole scene, from this window", () => globalThis.MalusStack.sortScene(s));
  Hooks.off("preUpdateToken", h1); Hooks.off("updateToken", h2);
  r.seen = seen;
  r.tokenLayerSort = String(canvas.tokens?.constructor?.name) + " sortableChildren " + (canvas.tokens?.objects?.sortableChildren ?? null);
  r.placeableSort = (() => { try { const src = String(CONFIG.Token.objectClass.prototype._refreshState ?? ""); const m = src.match(/[^\n]*zIndex[^\n]*/g); return m ? m.slice(0, 4) : null; } catch { return null; } })();
  // where the document's `sort` comes from: every getter or method named like sort or order up the class chains, with its source
  const dig = (start, rx) => { const found = []; for (let o = start; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) for (const k of Object.getOwnPropertyNames(o)) {
    if (!rx.test(k)) continue; const d = Object.getOwnPropertyDescriptor(o, k); const src = String(d.get ?? (typeof d.value === "function" ? d.value : "") ?? "");
    if (src) found.push({ cls: o.constructor?.name, k, get: !!d.get, src: src.slice(0, 1500) }); } return found; };
  // every line that mentions sort, in every method up these class chains (short matches, not whole bodies)
  const grep = (start, label) => { const found = []; for (let o = start; o && o !== Object.prototype && o !== Function.prototype; o = Object.getPrototypeOf(o)) for (const k of Object.getOwnPropertyNames(o)) {
    let d; try { d = Object.getOwnPropertyDescriptor(o, k); } catch { continue; }
    for (const fn of [d.get, d.set, typeof d.value === "function" ? d.value : null]) { if (!fn) continue; let src = ""; try { src = String(fn); } catch {}
      for (const line of src.split("\n")) if (/\bsort\b|_sort|sortKey|sortIndex/.test(line) && !/sortRelative|\.sort\(\(|\.sort\(\)/.test(line)) found.push(`${label} ${o.constructor?.name ?? o.name}.${k}: ${line.trim().slice(0, 220)}`); } } return found; };
  const tok0 = s.tokens.contents[0];
  r.dig = [];
  r.grep = [...grep(CONFIG.Token.documentClass.prototype, "doc"), ...grep(CONFIG.Token.documentClass, "docStatic"), ...grep(Object.getPrototypeOf(s.tokens), "collection"),
    ...grep(CONFIG.Scene.documentClass.prototype, "scene"), ...grep(Object.getPrototypeOf(tok0.schema.fields.sort), "field"), ...grep(Object.getPrototypeOf(canvas.tokens), "layer")].slice(0, 80);
  r.own = { ownSort: Object.prototype.hasOwnProperty.call(tok0, "sort"), desc: (() => { for (let o = tok0; o; o = Object.getPrototypeOf(o)) { const d = Object.getOwnPropertyDescriptor(o, "sort"); if (d) return { on: o === tok0 ? "the instance" : o.constructor?.name, get: !!d.get, value: d.value ?? null }; } return null; })(),
    level: tok0.level ?? null, levelKeys: Object.keys(tok0._source).filter((k) => /level|sort|elev|order|depth/i.test(k)), src: Object.fromEntries(s.tokens.map((t) => [t.name, { id: t.id, x: t.x, y: t.y, sort: t._source.sort, rank: t.sort, level: t._source.level ?? null }])) };
  r.docHooks = ["_preUpdate", "_onUpdate", "_preUpdateOperation"].map((k) => { try { const src = String(CONFIG.Token.documentClass.prototype[k] ?? CONFIG.Token.documentClass[k] ?? ""); const m = src.match(/[^\n]*\bsort\b[^\n]*/g); return { k, lines: m ? m.slice(0, 6) : null }; } catch { return { k }; } });
  return r;
}, null, 120000);
    info(`field: ${JSON.stringify(out.field)}; modules: ${JSON.stringify(out.modules)}`);
    for (const st of out.steps ?? []) info(`${st.what}${st.err ? ` (ERROR ${st.err})` : ""}: ${JSON.stringify(st.sorts)}`);
    info(`sort changes seen: ${JSON.stringify(out.seen)}`);
    info(`layer: ${out.tokenLayerSort}; zIndex lines: ${JSON.stringify(out.placeableSort)}; document: ${JSON.stringify(out.docHooks)}`);
    for (const d of out.dig ?? []) info(`source ${d.cls}.${d.k}${d.get ? " (getter)" : ""}: ${d.src.replace(/\s+/g, " ")}`);
    for (const l of out.grep ?? []) info(`grep ${l}`);
    info(`own: ${JSON.stringify(out.own)}`);
    if (out.error) info(`ERROR ${out.error}`);
  }
} catch (e) {
  fail(`the run stopped: ${e.message}`);
} finally {
  await closePlayers();
}

// 11. the sandbox reset with a PC standing on an NPC's start square (on the hub; last, the reset is the sandbox's own)
if (want(11)) {
  const r = await inPage(async ({ actor }) => {
    const st = window.__st, hub = game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub");
    if (!hub) return { error: "no sandbox hub" };
    const d = hub.dimensions, sq = (t) => [Math.round((t.x - d.sceneX) / d.size), Math.round((t.y - d.sceneY) / d.size)];
    const reset = async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } }));
    const out = { hub: hub.name, first: (await reset()).split("\n").slice(0, 2).join(" | ") };      // everyone on their start squares
    const isPC = (t) => t.actor?.type === "character" || t.actor?.hasPlayerOwner;
    // an NPC on its own start square: none beside a PC's token (a PC left on a start square by an earlier run has
    // already made that NPC step off in the reset just run)
    const pcsHere = hub.tokens.filter(isPC);
    const npc = hub.tokens.find((t) => !isPC(t) && !t.hidden && t.width === 1 && t.height === 1 && t.actor?.type !== "vehicle"
      && pcsHere.every((p) => Math.max(Math.abs(sq(p)[0] - sq(t)[0]), Math.abs(sq(p)[1] - sq(t)[1])) > 2));
    if (!npc) return { ...out, error: "no NPC on the hub" };
    out.npc = npc.name; out.start = sq(npc);
    let pc = hub.tokens.find((t) => t.actorId === actor);
    const at = { x: npc.x, y: npc.y };
    await npc.update({ x: npc.x + 3 * d.size, y: npc.y }, { malusStack: true, animate: false });
    if (!pc) {
      const td = await game.actors.get(actor).getTokenDocument({ ...at, hidden: false }, { parent: hub });
      [pc] = await hub.createEmbeddedDocuments("Token", [td.toObject()], { malusStack: true });
      out.madePc = true;
    } else await pc.update(at, { malusStack: true, animate: false });
    await st.sleep(1000);
    out.answer = await reset();
    await st.sleep(2500);
    const n2 = hub.tokens.find((t) => t.name === out.npc && !isPC(t)), p2 = hub.tokens.find((t) => t.actorId === actor);
    out.npcAt = n2 ? sq(n2) : null; out.pcAt = p2 ? sq(p2) : null;
    out.pairs = globalThis.MalusStack.pairs(hub.id);
    return out;
  }, { actor: PC1.actor }, 300000);
  info(`11. ${J({ ...r, answer: String(r.answer ?? "").split("\n").filter((l) => /square|STILL/i.test(l)).join(" | ") })}`);
  if (r.error) fail("11. the sandbox reset", r);
  else {
    check(r.pcAt && same(r.pcAt, r.start), "11. after the reset the PC still stands on the NPC's start square", r);
    check(r.npcAt && !same(r.npcAt, r.start) && cheb(r.npcAt, r.start) <= 2, "11. the NPC is beside it", r);
    check(Array.isArray(r.pairs) && !r.pairs.length && /stepped off a taken square/.test(r.answer), "11. the hub has no stack and the reset's answer says who stepped off", r.pairs);
  }
}

// back to the map the table was on
if (prev && prev.id !== (await ev(STATE)).active?.id) {
  await inPage(async (id) => { await game.scenes.get(id)?.activate(); for (let i = 0; i < 60 && game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await window.__st.sleep(250); }, prev.id, 60000);
  info(`the table is back on ${prev.name}`);
}
info(`14. the picture, looked at in the PC step: node tools/world-change.mjs picture "${NAME}"`);
info("15. then: node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale, and node dm-kit/build-test/token-stacking/test-stacking.mjs --cleanup");
finish();
