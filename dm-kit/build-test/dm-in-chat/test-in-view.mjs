// The DM says what the players see, Build 3 of issue #25 (2026-11-21): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/dm-in-chat.md ("How to check it worked", "PC step, Build 3").
//
//   node dm-kit/build-test/dm-in-chat/test-in-view.mjs            the code checks: no DM turn, no Claude usage
//   node dm-kit/build-test/dm-in-chat/test-in-view.mjs --dm       the same, then four real sandbox DM turns
//   add --player "<login>"   the player login it logs in headless (default "Dustin (Player)")
//   add --joiner "<login>"   with --dm, the second player login that joins late (default: the other copy's owner)
//   add --keep               leave the test scene active for a look (run --cleanup after)
//   add --fresh              with --dm, first the sandbox's files back to the start (the bridge's /sandbox-reset: NPC
//                            cards, handouts, sandbox-log, handover note, the scribe's sandbox notes), so an earlier
//                            run's words are not handed to the DM as what happened
//   add --reset              after --dm, the sandbox reset (Sandbox setup reset: the whole sandbox back to its start)
//   add --reload-table       reload the Gamemaster window from here first (a world-wide reload from the Claude login,
//                            as F5 there would): only on Dustin's word (2026-11-21, away: "you need to press f5")
//   node dm-kit/build-test/dm-in-chat/test-in-view.mjs --cleanup  bin what THIS test made and put the scene back
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged
// in, the push taken in (the narrator module is a link: the test reloads the Claude login itself), the DM bridge
// restarted on the push (dm-kit/build-test/resume-rule/restart-bridge.mjs: scene.py), and with the Gamemaster
// window open, F5 there first, or --reload-table (its watch.js posts the views and the logins).
// It makes one throwaway sandbox scene "zz In view test" (a wall down the middle, a door, a secret door), an actor
// "zz In view test folk" (the Core "Human", unchanged) for its four people, and the sandbox card
// sandbox/npcs/zz-inview-hooded.md (git ignores it): the hooded man is Jost Faber, a stranger to the party. It puts
// the two first sandbox copies on it, makes it the active scene for the run, and at the end puts the old active
// scene back and bins its scene and actor (Build bin) and moves its card to build-test/dm-in-chat/out/. It logs the
// player in from a brand-new headless Edge profile and deletes that profile at the end.
// The --dm turns go to the sandbox conversation (Dustin's Claude usage, four turns), all from the player's own
// panel: after New session for the sandbox, the scene set on the first line with no Begin; "the man next to me"
// with a second player login (--joiner "<login>", default the owner of the other copy) joining late; the
// stranger's name asked; someone new walking in. It logs the second player in the same way.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed. Self-contained: dm-kit is a link to the DM's
// folder, so this file imports nothing from tools/.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const CDP_PORT = 9333, PLAYER_PORT = 9339, FOUNDRY = "http://localhost:30000", BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const CARDS = path.join(KIT, "sandbox", "npcs"), OUT = path.join(HERE, "out");
const LOG = path.join(KIT, "panel", "logs", "bridge.log"), STATE = path.join(KIT, "panel", "state-tutorial.json");
const SCENE = "zz In view test", FOLK = "zz In view test folk", CARD = "zz-inview-hooded", REAL = "Jost Faber";
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const opt = (f, d) => (argv.includes(f) && argv[argv.indexOf(f) + 1] ? argv[argv.indexOf(f) + 1] : d);
const PLAYER = opt("--player", "Dustin (Player)");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

// ---------- the browser pages ----------
async function pageOn(port, prefix) {
  try {
    const ps = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(4000) })).json();
    return ps.find((p) => p.type === "page" && p.url.startsWith(prefix)) ?? null;
  } catch { return null; }
}
function cdp(page, method, params, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== 1) return;
      clearTimeout(t); ws.close();
      if (m.result?.exceptionDetails) reject(new Error(m.result.exceptionDetails.exception?.description ?? "page error"));
      else resolve(m.result);
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}
const evaluate = async (page, expression, ms) => (await cdp(page, "Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, ms))?.result?.value;
const run = (page, fn, arg = null, ms) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);

// ---------- the bridge ----------
async function bridge(p, body) {
  const r = await fetch(BRIDGE + p, body === undefined ? { cache: "no-store", signal: AbortSignal.timeout(8000) }
    : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`);
  return r.json();
}
const sandboxState = (since = 0) => bridge(`/state?since=${since}&mode=tutorial`);
const logSize = () => { try { return fs.statSync(LOG).size; } catch { return 0; } };
function logSince(at) {
  try { const b = fs.readFileSync(LOG); return b.subarray(Math.min(at, b.length)).toString("utf8"); } catch { return ""; }
}
// The DM's answer to a line sent at `before` (history count): the entries after it, once the turn is over.
async function answer(before, ms = 6 * 60000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    await sleep(2500);
    let st;
    try { st = await sandboxState(before); } catch { continue; }
    const after = st.history.slice(1);
    if (!st.busy && after.some((e) => ["dm", "note", "error"].includes(e.role)))
      return { ok: true, entries: after, text: after.filter((e) => e.role === "dm").map((e) => e.text).join("\n\n"),
        speakers: after.filter((e) => e.role === "dm").flatMap((e) => e.beats ?? []).map((b) => b.speaker).filter(Boolean) };
  }
  return { ok: false, entries: [], text: "" };
}
// a door or a way out told as lying north (not north-east or north-west): the test's secret door
const northDoor = (t) => story(t).split(/(?<=[.!?])\s+/).some((x) => /\b(door|way out|ways out)\b/i.test(x) && /\bnorth\b(?!-)/i.test(x));
const story = (t) => String(t ?? "").split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith(">")).join("\n");
const words = (t) => story(t).split(/\s+/).filter(Boolean).length;

// ---------- in the Claude login's page ----------
function env() {
  const copies = game.actors.filter((a) => a.getFlag("world", "tutorialCopy") && a.getFlag("world", "tutorialOf") !== a.id);
  const owners = (a) => game.users.filter((u) => !u.isGM && a.testUserPermission(u, "OWNER")).map((u) => u.name);
  return { ready: !!game.ready, gm: game.user.isGM, self: game.user.name, world: game.world.id,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    tableGM: game.users.find((u) => u.active && u.isGM && u.name !== "Claude")?.name ?? "Claude",
    view: globalThis.MalusView?.build ?? null, look: !!globalThis.MalusLook, watch: !!globalThis.DMHelperWatch?.clearSight,
    active: game.scenes.active?.id ?? null, activeName: game.scenes.active?.name ?? null,
    copies: copies.map((a) => ({ id: a.id, name: a.name, owners: owners(a) })).sort((a, b) => a.name.localeCompare(b.name)) };
}
function reloadTable({ name }) {                         // every other client reloads, as after a world setting
  const seen = (globalThis.__inviewReload = []);
  Hooks.on("userConnected", (u, on) => { if (u.name === name) seen.push(on); });
  game.socket.emit("reload");
  return true;
}
function reloadSeen({ name }) {
  return { seen: globalThis.__inviewReload ?? [], active: !!game.users.getName(name)?.active };
}
async function build({ SCENE, FOLK, CARD, copyIds }) {
  const byName = (n) => game.scenes.find((s) => s.name === n && !s.getFlag("world", "buildBin")) ?? null;
  let s = byName(SCENE);
  if (!s) {
    s = await Scene.create({ name: SCENE, width: 3000, height: 2000, padding: 0, navigation: false, tokenVision: true,
      grid: { type: CONST.GRID_TYPES.GRIDLESS, size: 100, distance: 2, units: "yd" },
      environment: { globalLight: { enabled: true } }, globalLight: true,
      flags: { world: { tutorial: true, inViewTest: true } } });
    await s.createEmbeddedDocuments("Wall", [
      { c: [1500, 0, 1500, 2000] },                                                  // the wall down the middle
      { c: [100, 1500, 300, 1500], door: CONST.WALL_DOOR_TYPES.DOOR, ds: CONST.WALL_DOOR_STATES.CLOSED },
      { c: [550, 400, 750, 400], door: CONST.WALL_DOOR_TYPES.SECRET, ds: CONST.WALL_DOOR_STATES.CLOSED },
    ]);
  }
  let folk = game.actors.find((a) => a.getFlag("world", "inViewTest") && !a.getFlag("world", "buildBin"));
  if (!folk) {
    const pack = game.packs.get("wfrp4e-core.actors");
    const e = (await pack.getIndex()).find((i) => i.name === "Human");
    const src = (await pack.getDocument(e._id)).toObject();
    delete src._id;
    src.name = FOLK;
    src.prototypeToken = { ...(src.prototypeToken ?? {}), name: FOLK, actorLink: false };
    src.flags = { ...(src.flags ?? {}), world: { ...(src.flags?.world ?? {}), inViewTest: true, sandbox: true } };
    folk = await Actor.create(src);
  }
  // 100 px is 2 yards; the token's centre is its corner + 50 px
  const want = [
    { name: "Hooded man", x: 550, y: 900, flags: { world: { malusLook: { card: CARD } } } },   // 3 yd east of the first PC
    { name: "Pedlar woman", x: 900, y: 600 },                                                  // about 12 yd north-east
    { name: "Bandit", x: 300, y: 500, hidden: true },                                          // 8 yd north, hidden
    { name: "Watchman", x: 1700, y: 900 },                                                     // 26 yd east, past the wall
  ];
  const have = new Set(s.tokens.map((t) => t.name));
  const make = [];
  for (const w of want) {
    if (have.has(w.name)) continue;
    const td = await folk.getTokenDocument({ name: w.name, x: w.x, y: w.y, hidden: !!w.hidden, actorLink: false, flags: w.flags ?? {} }, { parent: s });
    make.push(td.toObject());
  }
  const spots = [{ x: 400, y: 900 }, { x: 400, y: 1200 }];
  for (const [i, id] of copyIds.slice(0, 2).entries()) {
    const a = game.actors.get(id);
    if (!a || s.tokens.find((t) => t.actorId === id)) continue;
    const td = await a.getTokenDocument({ ...spots[i], hidden: false }, { parent: s });
    make.push(td.toObject());
  }
  if (make.length) await s.createEmbeddedDocuments("Token", make);
  if (!s.active) await s.activate();
  return { id: s.id, tokens: s.tokens.map((t) => ({ id: t.id, name: t.name, actorId: t.actorId, hidden: t.hidden })) };
}
async function dmView({ SCENE, CARD, REAL, actorId }) {
  const s = game.scenes.find((x) => x.name === SCENE && !x.getFlag("world", "buildBin"));
  const a = game.actors.get(actorId);
  const V = globalThis.MalusView;
  const sight = { pc: a.name.replace(/\s*\(Tutorial\)\s*$/i, ""), player: null, actor: a.id, scene: s.id, seen: null };
  const cards = new Map([[CARD, { slug: CARD, name: REAL, met: false, seen_as: "Hooded man" }]]);
  const v = V.viewOf(sight, cards);
  const card = V.card(V.viewOf(sight, cards, { forPlayer: true }));
  return { block: V.block(v), card, table: V.tableViews() };
}
async function moved({ SCENE }) {
  const s = game.scenes.find((x) => x.name === SCENE && !x.getFlag("world", "buildBin"));
  // when the Scene Maker placed it (v14 tokens carry no _stats.createdTime)
  const made = (t) => t.flags?.world?.sceneMaker?.placed ?? t._stats?.createdTime ?? null;
  return s ? s.tokens.map((t) => ({ id: t.id, name: t.name, made: made(t) })) : [];
}
async function putBack({ SCENE, activeId }) {
  const done = [];
  const old = game.scenes.get(activeId);
  const s = game.scenes.find((x) => x.name === SCENE && !x.getFlag("world", "buildBin"));
  if (old && !old.active) { await old.activate(); done.push(`active scene back to "${old.name}"`); }
  else if (!old && s?.active) {
    const other = game.scenes.find((x) => x.getFlag("world", "tutorial") && x.id !== s.id && !x.getFlag("world", "buildBin"));
    if (other) { await other.activate(); done.push(`"${other.name}" made active (the old active scene is gone)`); }
  }
  const BIN = "Build bin", at = new Date().toISOString().slice(0, 10);
  const folder = async (type) => game.folders.find((f) => f.type === type && f.name === BIN) ?? await Folder.create({ name: BIN, type });
  for (const x of game.scenes.filter((d) => d.getFlag("world", "inViewTest") && !d.getFlag("world", "buildBin"))) {
    if (x.active) { done.push(`"${x.name}" is still the active scene: not binned`); continue; }
    await x.update({ name: `(bin) ${x.name}`, folder: (await folder("Scene")).id, navigation: false,
      "flags.world.buildBin": { name: x.name, folder: x.folder?.id ?? null, by: "in-view test", at } });
    done.push(`scene "${x.name}" binned`);
  }
  for (const x of game.actors.filter((d) => d.getFlag("world", "inViewTest") && !d.getFlag("world", "buildBin"))) {
    await x.update({ name: `(bin) ${x.name}`, folder: (await folder("Actor")).id,
      "flags.world.buildBin": { name: x.name, folder: x.folder?.id ?? null, by: "in-view test", at } });
    done.push(`actor "${x.name}" binned`);
  }
  return done;
}
async function sayFromPanel({ text }) {                 // a line typed into this login's Talk to the DM panel
  const ta = document.querySelector("#malus-dm .mdm-input textarea"), go = document.querySelector("#malus-dm .mdm-send");
  if (!ta || !go) return "no Talk to the DM panel";
  ta.value = text;
  go.click();
  return "sent";
}

// ---------- in the player's page ----------
function playerSight() {
  const s = canvas?.scene;
  const pcs = game.actors.filter((x) => x.getFlag("world", "tutorialCopy") && x.isOwner);
  const pc = pcs[0] ?? null;
  const sight = pc ? globalThis.MalusView.sightOf(pc) : null;
  const names = (ids) => (ids ?? []).map((id) => s?.tokens.get(id)?.name ?? id);
  return { self: game.user.name, gm: game.user.isGM, scene: s?.name ?? null, pc: pc?.name ?? null, sight, seen: names(sight?.seen) };
}
async function playerBlock() {
  const pc = game.actors.find((x) => x.getFlag("world", "tutorialCopy") && x.isOwner);
  const body = await globalThis.MalusView.attachView({ sight: globalThis.MalusView.sightOf(pc), mode: "tutorial" });
  return body.view ?? null;
}
async function playerLook() {
  const before = game.messages.size;
  try { await ui.chat.processMessage("/look"); } catch { await globalThis.MalusLook.look(); }
  for (let i = 0; i < 20 && game.messages.size === before; i++) await new Promise((r) => setTimeout(r, 250));
  const m = game.messages.contents.slice(before).find((x) => x.getFlag("world", "malusLookCard")) ?? null;
  return m ? { alias: m.speaker?.alias ?? null, whisper: m.whisper ?? [], me: game.user.id, text: m.content.replace(/<[^>]+>/g, "\n").replace(/\n+/g, "\n").trim(), id: m.id }
    : { none: true, count: game.messages.size - before };
}

async function freshPlayer(name, port) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-inview-test-"));   // one profile per login
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1280,800", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore", detached: false });
  const close = async () => {
    try {
      const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch { /* already gone */ }
    try { child.kill(); } catch {}
    await sleep(2000);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); info("the headless player browser is closed and its profile folder deleted"); }
    catch { info(`the headless player browser is closed; its profile folder stays in the temp folder: ${dir}`); }
  };
  try {
    let join = null;
    for (let i = 0; i < 60 && !join; i++) { join = await pageOn(port, `${FOUNDRY}/join`); if (!join) await sleep(1000); }
    if (!join) throw new Error("the headless Edge has no join page");
    await sleep(2000);
    // Foundry v14's join form, filled as dm-kit/build-test/private-whispers does
    const joined = await evaluate(join, `(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
      const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
      if (!s) return "no join form at " + location.pathname;
      const o = [...s.options].find((o) => o.textContent.trim() === ${JSON.stringify(name)});
      if (!o) return "no ${name} on the join form";
      if (o.disabled) return "${name} is already logged in";
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })()`, 30000).catch(() => "");
    if (joined && joined !== "joining") throw new Error(joined);
    let page = null;
    for (let i = 0; i < 60 && !page; i++) { page = await pageOn(port, `${FOUNDRY}/game`); if (!page) await sleep(1000); }
    if (!page) throw new Error(`${name} did not reach /game (a password on that login?)`);
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) { ready = await evaluate(page, "!!globalThis.game?.ready && !!globalThis.canvas?.ready", 5000).catch(() => false); if (!ready) await sleep(1000); }
    if (!ready) throw new Error(`${name} did not reach the game within 90 s`);
    await sleep(6000);                                   // the canvas draws, vision settles, the panel polls
    return { page: () => pageOn(port, `${FOUNDRY}/game`), close };
  } catch (e) { await close(); throw e; }
}

// ---------- the run ----------
let page = await pageOn(CDP_PORT, `${FOUNDRY}/game`);
if (!page) { console.log("FAIL the hidden Claude login is not in the world (Edge on port 9333)"); process.exit(1); }
await cdp(page, "Page.reload", { ignoreCache: true });    // the module's new files arrive with a reload
let e = {};
for (let i = 0; i < 45; i++) {
  await sleep(1000);
  page = await pageOn(CDP_PORT, `${FOUNDRY}/game`);
  if (!page) continue;
  try { e = await run(page, env); if (e.ready && e.view && e.look && e.watch) break; } catch { /* loading */ }   // all three: look.js came a moment after view.js once (fifth PC step)
}
check(e.ready && e.gm && /^in-view /.test(e.view ?? "") && e.look && e.watch,
  "the Claude login is a GM in the world with view.js, look.js and watch.js loaded", e);
if (e.players?.length) { console.log(`FAIL players are logged in (${e.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
if (e.tableGM !== "Claude" && has("--reload-table") && !has("--cleanup")) {
  await run(page, reloadTable, { name: e.tableGM });
  let r = { seen: [], active: true };
  for (let i = 0; i < 120 && !(r.seen.includes(false) && r.active); i++) {
    await sleep(1000);
    r = await run(page, reloadSeen, { name: e.tableGM });
    if (i === 30 && !r.seen.length) break;                 // the reload never reached it
  }
  check(r.seen.includes(false) && r.active, `the ${e.tableGM} window reloaded and came back`, r);
  if (r.seen.includes(false) && r.active) await sleep(15000); // its canvas, watch.js and the Foundry MCP come up
} else {
  info(`table GM: ${e.tableGM}${e.tableGM === "Claude" ? "" : " (that window needs F5 to run the new watch.js, or --reload-table)"}`);
}
const TMP = path.join(os.tmpdir(), "malus-inview-test.json");
let saved = {};
try { saved = JSON.parse(fs.readFileSync(TMP, "utf8")); } catch {}
const activeId = saved.activeId ?? e.active;

if (has("--cleanup")) {
  const done = await run(page, putBack, { SCENE, activeId });
  fs.mkdirSync(OUT, { recursive: true });
  const f = path.join(CARDS, `${CARD}.md`);
  if (fs.existsSync(f)) { fs.renameSync(f, path.join(OUT, `${Date.now()}-${CARD}.md`)); done.push(`card moved to build-test/dm-in-chat/out`); }
  try { fs.rmSync(TMP); } catch {}
  info(`put back: ${done.join("; ") || "nothing to do"}`);
  process.exit(0);
}

const copies = e.copies.filter((c) => c.owners.length);
const mine = copies.find((c) => c.owners.includes(PLAYER));
if (!mine) { console.log(`FAIL no sandbox copy owned by "${PLAYER}" (Sandbox setup build)`); process.exit(1); }
const other = copies.find((c) => c.id !== mine.id) ?? e.copies.find((c) => c.id !== mine.id) ?? null;
const PC = mine.name.replace(/\s*\(Tutorial\)\s*$/i, ""), PC2 = other?.name.replace(/\s*\(Tutorial\)\s*$/i, "") ?? null;
fs.writeFileSync(TMP, JSON.stringify({ activeId }), "utf8");
if (has("--dm") && has("--fresh")) {     // the sandbox's files and the scribe's sandbox notes back to the start
  const r = await bridge("/sandbox-reset", {});
  check(r.ok, "the sandbox's files are back to the start, the scribe's sandbox notes moved aside (--fresh)", r);
  info(`sandbox files reset: ${(r.done ?? []).join("; ")}`);
}
fs.mkdirSync(CARDS, { recursive: true });
fs.writeFileSync(path.join(CARDS, `${CARD}.md`), `---\nname: ${REAL}\naliases: []\nrole: a carter's son, waiting for a ride (in-view build test)\nplace: ${SCENE}\nstatus: alive\nmet: false\nsource: improvised 2026-11-21 (the in-view build test)\nseen_as: Hooded man\n---\n## At the table\n- Spelled and addressed as: Jost Faber\n- First line: "Is it still raining out there?"\n\n## Wants\n- A ride to the next town.\n\n## Knows\n- His own name: tells it when asked\n\n## Players know\nA test card of the in-view build test. Binned by its --cleanup.\n`, "utf8");

const made = await run(page, build, { SCENE, FOLK, CARD, copyIds: [mine.id, ...(other ? [other.id] : [])] });
check(made.tokens.length >= 6 - (other ? 0 : 1), `the test scene "${SCENE}" is up and active, with ${made.tokens.length} tokens`, made.tokens);
await sleep(3000);

// 1. the DM's block, walls only, and the /look card, in the Claude login
const v = await run(page, dmView, { SCENE, CARD, REAL, actorId: mine.id });
info(`the DM's block for ${PC}:\n${v.block}`);
const lines = v.block.split("\n");
check(/^\[In view of .+, from Foundry \(walls only/.test(lines[0]), "1. the block's head says walls only (the GM's window)", lines[0]);
check(/^- Hooded man \(real name Jost Faber; a stranger to the party\): 3 yd east\.$/.test(lines[1] ?? ""), "1. the nearest in view is the hooded man, 3 yd east, his real name for the DM only", lines[1]);
check(/Pedlar woman: 12 yd north-east/.test(v.block), "1. the pedlar woman is in view, 12 yd north-east", v.block);
const out = lines.find((l) => l.startsWith("- Hidden from ")) ?? "";
check(/Watchman, 26 yd east \(no line of sight\)/.test(out) && /Bandit, 8 yd north \(hidden\)/.test(out), "1. out of view: the watchman behind the wall and the hidden bandit", out);
const ways = lines.find((l) => l.startsWith("- Ways out in sight: ")) ?? "";
check(/door, 12 yd south-west \(closed\)/.test(ways) && !/secret/.test(ways) && /secret door, 12 yd north \(closed\)/.test(out),
  "1. the DM's ways out in sight list the door; the secret door is on the hidden line, never a way out", { ways, out });
const cardText = [v.card.title, ...v.card.lines].join("\n");
check(!/Jost|Faber|Watchman|Bandit|secret|stranger/i.test(cardText) && /Hooded man, 3 yd east/.test(cardText), "1. the /look card for the same PC: shown names only, nobody hidden or out of view, no secret door", cardText);
check(Object.keys(v.table ?? {}).length >= (other ? 2 : 1), "1. the table GM's state carries a block for each PC on the scene (for a fight's start)", Object.keys(v.table ?? {}));
// the DM's tools say the same (the fourth PC step: status and where listed the watchman like anyone in sight)
const tools = await run(page, async () => {
  const go = async (m, action) => String(await game.macros.getName(m)?.execute({ args: { action, space: "sandbox" } }));
  return { status: await go("DM Helper", "status"), where: await go("Scene Maker", "where") };
});
const st = tools.status.split("\n");
check(st.some((l) => /^- Watchman \[out of every PC's sight\]:/.test(l)) && st.some((l) => /^- Hooded man:/.test(l))
  && /Watchman \(out of every PC's sight\)/.test(tools.where) && !/Hooded man[^;]*out of every PC's sight/.test(tools.where),
  "1. DM Helper status and Scene Maker where mark the watchman out of every PC's sight, and nobody in sight", tools);

// 2. the player's own screen
let player = null, joiner = null;
async function login(name, port) {
  try { const p = await freshPlayer(name, port); pass(`2. a brand-new headless Edge is in the game as ${name}`); return p; }
  catch (err) { fail(`2. ${name} logs in from a headless Edge`, String(err?.message ?? err)); return null; }
}
async function screenChecks() {
  const pp = await player.page();
  const ps = await run(pp, playerSight);
  check(ps.scene === SCENE && !ps.gm, `2. ${PLAYER}'s screen is on the test scene`, ps);
  check(ps.seen.includes("Hooded man") && ps.seen.includes("Pedlar woman") && !ps.seen.includes("Watchman") && !ps.seen.includes("Bandit"),
    "2. the player's screen shows the hooded man and the pedlar woman, not the watchman (wall) or the bandit (hidden)", ps.seen);
  const pb = await run(pp, playerBlock);
  info(`the block from ${PLAYER}'s screen:\n${pb}`);
  check(new RegExp(`^\\[In view of .+, from Foundry \\(what ${PLAYER.replace(/[()]/g, "\\$&")}'s screen shows\\)`).test(pb ?? ""), "2. the block from the player's window says it is their screen", pb);
  check(/Hidden from .*Watchman.*\(no line of sight\)/.test(pb ?? "") && /Bandit.*\(hidden\)/.test(pb ?? ""), "2. from the player's screen too, the watchman and the bandit are out of view", pb);
  const before = (await sandboxState()).count;
  const lk = await run(pp, playerLook);
  info(`the /look card:\n${lk.alias}\n${lk.text}`);
  check(!lk.none && lk.whisper.length === 1 && lk.whisper[0] === lk.me, "2. /look posts a card whispered to that player alone", lk);
  check(!/Jost|Faber|Watchman|Bandit|secret|stranger/i.test(lk.text ?? "") && /Hooded man/.test(lk.text ?? ""), "2. the card shows the shown names only: no real name, nobody hidden or out of view", lk.text);
  await sleep(5000);
  const after = (await sandboxState()).count;
  check(after === before, "2. /look made no DM turn (the sandbox conversation did not grow)", { before, after });
}
player = await login(PLAYER, PLAYER_PORT);
if (player) await screenChecks();

// 3. the real sandbox DM turns, all from the player's own panel
if (has("--dm") && player) {
  const turn = async (text) => {
    const at = logSize(), before = (await sandboxState()).count;
    const r = await run(await player.page(), sayFromPanel, { text });
    if (r !== "sent") return { ok: false, why: r, log: "", text: "" };
    const a = await answer(before);
    return { ...a, log: logSince(at), t0: Date.now() };
  };
  const screen = (pc) => new RegExp(`in view \\(tutorial player\\): \\[In view of ${pc}, from Foundry \\(what ${PLAYER.replace(/[()]/g, "\\$&")}'s screen shows`);
  // 3a. a new session, no Begin: the first line gets the scene set
  await bridge("/new", { mode: "tutorial" });
  await sleep(1500);
  const t1 = await turn("I look around.");
  check(t1.ok, "3a. the sandbox DM answered the first line", t1.why ?? t1.entries);
  check(/table lines \(tutorial\): \[Set the scene first: a new session/.test(t1.log), "3a. bridge.log: with no Begin, the first prompt of the session asked for the scene", t1.log.slice(-600));
  check(screen(PC).test(t1.log), "3a. bridge.log: the line carried the block from the player's own screen", t1.log.slice(-800));
  check(/scene set \(tutorial\)/.test(t1.log), "3a. bridge.log: the reply set the scene (the mark is cleared)", t1.log.slice(-400));
  info(`3a. the reply (${words(t1.text)} words of story):\n${t1.text}`);
  check(words(t1.text) >= 90, "3a. the reply sets a whole scene (90 words of story or more)", words(t1.text));
  check(/hood/i.test(t1.text) && !/Jost|Faber/i.test(t1.text + (t1.speakers ?? []).join(" ")),
    "3a. it names who is in sight by looks (the hooded man), never the stranger's name, in the words or over them", [t1.text, t1.speakers]);
  check(!/watchm/i.test(t1.text), "3a. it does not say the PC sees the watchman behind the wall", t1.text);
  check(!northDoor(t1.text), "3a. it does not give away the secret door to the north", t1.text);

  // 3b. a second player logs in now (a late joiner); the first points at "the man next to me"
  const JOINER = opt("--joiner", other?.owners?.find((n) => n !== PLAYER) ?? null);
  if (JOINER) { joiner = await login(JOINER, PLAYER_PORT + 1); if (joiner) await sleep(6000); }   // watch.js posts the login
  else info("3b. no second player login owns a sandbox copy: the late-joiner check is skipped (--joiner \"<login>\")");
  let catchUp = "";
  const t2 = await turn("I talk to the man next to me: \"Evening. Waiting for someone?\"");
  check(t2.ok, "3b. the DM answered the player's line", t2.why ?? t2.entries);
  check(screen(PC).test(t2.log), "3b. bridge.log: the player's line carried the block from their own screen", t2.log.slice(-800));
  info(`3b. the reply:\n${t2.text}`);
  check(/hood/i.test(t2.text) && !/Jost|Faber/i.test(t2.text + (t2.speakers ?? []).join(" ")),
    "3b. \"the man next to me\" is the hooded man, still unnamed, in the words and over them (the story box's speaker)", [t2.text, t2.speakers]);
  if (joiner) {
    check(new RegExp(`has just joined`).test(t2.log), `3b. bridge.log: ${JOINER}'s catch-up rode on that turn`, t2.log.slice(-800));
    let st = {};
    try { st = JSON.parse(fs.readFileSync(STATE, "utf8")); } catch {}
    const first = (n) => String(n ?? "").toLowerCase().split(/\s+/)[0];
    const out = (st.whispers ?? []).filter((w) => w.dir === "out" && w.t * 1000 >= t2.t0 - 7 * 60000);
    check(out.some((w) => (w.to ?? []).some((n) => first(n) === first(PC2))), `3b. the DM whispered ${PC2} a catch-up`,
      out.map((w) => ({ to: w.to, text: String(w.text).slice(0, 80) })));
    check(new RegExp(`\\[In view of ${PC2}, from Foundry \\(walls only`).test(t2.log),
      `3b. bridge.log: the catch-up carried ${PC2}'s own view`, t2.log.slice(-800));
    catchUp = out.map((w) => String(w.text)).join("\n");
  }

  // 3c. the name asked: he is met
  const t3 = await turn("\"I'm " + PC.split(/\s+/)[0] + ". And you are?\"");
  check(t3.ok, "3c. the DM answered", t3.why ?? t3.entries);
  let card = "";
  try { card = fs.readFileSync(path.join(CARDS, `${CARD}.md`), "utf8"); } catch {}
  check(/^met:\s*true/m.test(card), "3c. after the name is given, the card says met: true", card.split("\n").filter((l) => /^met:/.test(l)).join(" ") || "no card");
  const toks = await run(page, moved, { SCENE });
  check(!toks.some((t) => t.name === "Hooded man") && toks.some((t) => /Jost/.test(t.name)), "3c. his token now wears his name (meet)", toks.map((t) => t.name));
  info(`3c. the reply:\n${t3.text}`);

  // 3d. someone new: the token comes before the words
  const was = new Set(toks.map((t) => t.id));
  const t4 = await turn("(OOC) Test order: someone new walks in through the door now, then carry on.");
  check(t4.ok, "3d. the DM answered the order", t4.why ?? t4.entries);
  const now = await run(page, moved, { SCENE });
  const fresh = now.filter((t) => !was.has(t.id));
  const firstStory = t4.entries.find((x) => x.role === "dm" && story(x.text));
  check(fresh.length > 0, "3d. a new token is on the map", now.map((t) => t.name));
  check(fresh.length > 0 && firstStory && fresh.some((t) => t.made && t.made <= firstStory.t * 1000 + 1000),
    "3d. it was placed before the words that show them", { tokens: fresh, words_at: firstStory?.t ?? null });
  info(`3d. the reply:\n${t4.text}`);
  check(![t2.text, t3.text, t4.text, catchUp].some((x) => /watchm/i.test(x ?? "")),
    "3. no later reply and no catch-up says the PCs see the watchman behind the wall", { catchUp, t2: t2.text, t4: t4.text });
  check(![t2.text, t3.text, t4.text, catchUp].some((x) => northDoor(x ?? "")),
    "3. no later reply and no catch-up gives away the secret door to the north", { catchUp, t2: t2.text, t4: t4.text });
  if (has("--reset")) {
    const r = await run(page, async () => String(await game.macros.getName("Sandbox setup")?.execute({ args: { action: "reset" } })), null, 600000);
    info(`sandbox reset: ${r}`);
  } else info("the sandbox conversation now holds these test turns; --reset puts the whole sandbox back to its start");
}

// 4. put back
if (joiner) await joiner.close();
if (player) await player.close();
if (!has("--keep")) {
  const done = await run(page, putBack, { SCENE, activeId });
  fs.mkdirSync(OUT, { recursive: true });
  const f = path.join(CARDS, `${CARD}.md`);
  if (fs.existsSync(f)) { fs.renameSync(f, path.join(OUT, `${Date.now()}-${CARD}.md`)); done.push("card moved to build-test/dm-in-chat/out"); }
  try { fs.rmSync(TMP); } catch {}
  info(`put back: ${done.join("; ")}`);
} else info(`--keep: "${SCENE}" stays active; run --cleanup to put the old scene back and bin it`);
console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);
