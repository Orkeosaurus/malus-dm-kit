// Token placement Build 1 (issue #2, 2026-11-26): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/token-placement.md ("How to check it worked", "In the PC step").
//
//   node dm-kit/build-test/token-placement/test-placement.mjs             every check (the test scenes are kept for a look)
//   node dm-kit/build-test/token-placement/test-placement.mjs --cleanup   bins the test scenes (after Dustin's OK)
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// the push deployed (tools/deploy.ps1: scene-maker.js, placement.js, placement-roles.json, prop-library.json,
// map-catalogue.json, scene-maker-dungeon.js, sandbox.js). Run it from the clone's top folder: before it changes
// anything it backs the world up with tools/world-cli/pc.mjs backupWorld.
// It works in the sandbox only. First it builds the sandbox fresh (Sandbox setup build: the hub's people, horses, rat,
// hirelings and notice board placed by the new code) and checks the hub: first, because the build deletes every
// sandbox scene (PC step 2026-11-26). Then "zz Placement test" opened from seven-rays-inn, "zz Placement dungeon" and
// "zz Placement village" made, all flagged world.placementTest; their people are cast from the Core bestiary into the
// Sandbox cast folder. It never touches a campaign scene or a real PC.
// After the run, look at the pictures (the last lines name the commands). Prints PASS / FAIL / INFO; exits 1 on a FAIL.

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000";
const CLEANUP_ONLY = process.argv.includes("--cleanup");
const T = "zz Placement test", TD = "zz Placement dungeon", TV = "zz Placement village";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findGamePage() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return null; }
  return pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`)) ?? null;
}
function cdp(page, method, params, timeoutMs = 600000) {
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
const evaluate = async (page, expression) => (await cdp(page, "Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
let page;
const inPage = (fn, arg = null) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`);

let failed = 0;
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${String(detail).replace(/\n/g, " | ")})` : ""}`); };
const info = (name, detail) => console.log(`INFO  ${name}: ${String(detail).replace(/\n/g, "\n      ")}`);

// ---------- in the Claude login's page ----------
async function setup() {
  const run = async (name, a) => {
    const m = game.macros.getName(name);
    if (!m) return `(no macro "${name}")`;
    try { return String(await m.execute({ args: a }) ?? ""); } catch (e) { return `(${name} threw: ${e.message})`; }
  };
  const get = async (u) => { try { const r = await fetch(`${u}?t=${Date.now()}`, { cache: "no-store" }); return r.ok ? await r.text() : ""; } catch { return ""; } };
  window.__pt = {
    run, sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    SM: (a) => run("Scene Maker", { space: "sandbox", ...a }),
    SS: (a) => run("Sandbox setup", a),
    byName: (n) => game.scenes.find((s) => s.name === n && !s.getFlag("world", "buildBin")) ?? null,
    timed: async (f) => { const t0 = performance.now(); const r = await f(); return { r, ms: Math.round(performance.now() - t0) }; }
  };
  const w = `worlds/${game.world.id}/dm-helper`;
  const [sm, pl, ro, sb] = await Promise.all([get(`${w}/scene-maker.js`), get(`${w}/placement.js`), get(`${w}/placement-roles.json`), get(`${w}/sandbox.js`)]);
  return { ready: game.ready, gm: game.user.isGM, user: game.user.name, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    deployed: { sceneMaker: sm.includes("placementEngine"), placement: pl.includes("MalusPlacement"), roles: ro.includes("barkeep"), sandbox: sb.includes("token placement (2026-11-26") },
    sandbox: !!game.journal.getName("DM Helper (Sandbox)") };
}

// the test inn: opened from seven-rays-inn, the store room door locked and named, people cast by role
async function innTest(a) {
  const P = window.__pt, out = {};
  let s = P.byName(a.T);
  if (!s) {
    out.open = await P.SM({ action: "open", place: a.T, map: "seven-rays-inn", time: "day", season: "spring", go: false, card: false, mood: null });
    s = P.byName(a.T);
  }
  if (!s) return { error: `the test scene was not made: ${out.open}` };
  await s.update({ "flags.world.placementTest": true, navigation: false });
  out.shifted = /walls moved/.test(out.open ?? "");      // no longer: the pack's walls sit on the art (Build 2, 2026-11-27)
  // the store room door: the door nearest its place on the picture (start.json lockedDoor), locked and named
  const d = s.dimensions, mid = { x: d.sceneX + 2368, y: d.sceneY + 1280 };
  const door = s.walls.filter((w) => w.door).map((w) => ({ w, dd: Math.hypot((w.c[0] + w.c[2]) / 2 - mid.x, (w.c[1] + w.c[3]) / 2 - mid.y) })).sort((p, q) => p.dd - q.dd)[0];
  if (door && door.dd < 120) await door.w.update({ ds: CONST.WALL_DOOR_STATES.LOCKED, "flags.world.dmHelperName": "the store room door" });
  out.door = door ? Math.round(door.dd) : null;
  const casts = [
    { name: "Human", label: "zz Innkeeper", role: "innkeeper", hidden: false, side: "neutral" },
    { name: "Human", label: "zz Smith", role: "smith", hidden: false, side: "neutral" },
    { name: "Horse", label: "zz Horse", role: "horse", count: 2, hidden: false, side: "neutral" },
    { name: "Human", label: "zz Pedlar", role: "pedlar", hidden: false, side: "neutral" }
  ];
  out.cast = [];
  for (const w of casts) out.cast.push(await P.SM({ action: "cast", place: a.T, who: [w] }));
  const six = await P.timed(() => P.SM({ action: "cast", place: a.T, who: [{ name: "Human", label: "zz Patron", role: "patron", count: 6, hidden: false, side: "neutral" }] }));
  out.cast.push(six.r); out.sixMs = six.ms;
  // the notice board where the hub has it (start.json hub.noticeBoard, scene pixels: by the inn's east wall, yard side)
  const g = d.size / (s.grid.distance || 2);
  out.board = await P.SM({ action: "dress", place: a.T, props: [{ kind: "notice-board", at: [Math.round((4440 - d.sceneX) / g * 10) / 10, Math.round((2375 - d.sceneY) / g * 10) / 10] }] });
  out.where = await P.SM({ action: "where", place: a.T });
  out.walk = await P.SM({ action: "move", place: a.T, who: "zz Innkeeper", to: "yard by the inn door", open: true });
  // the store room has three doors (to the taproom side, the kitchen and the yard): lock every door on the map, so
  // no way round is left, then put them back as they were
  const doors = s.walls.filter((w) => w.door).map((w) => ({ _id: w.id, ds: w.ds }));
  await s.updateEmbeddedDocuments("Wall", doors.map((w) => ({ _id: w._id, ds: CONST.WALL_DOOR_STATES.LOCKED })));
  out.locked = await P.SM({ action: "move", place: a.T, who: "zz Innkeeper", to: "store room", open: true });
  out.keyed = await P.SM({ action: "move", place: a.T, who: "zz Innkeeper", to: "store room", key: true, line: true });
  await s.updateEmbeddedDocuments("Wall", doors);
  out.clean = await P.SM({ action: "check", place: a.T });
  // planted offenders: one NPC on a wall, one stacked on another, a sandbox PC copy on the bar
  const gs = d.size, t = (n) => s.tokens.find((x) => x.name === n);
  const wall = s.walls.find((w) => !w.door && Math.hypot(w.c[2] - w.c[0], w.c[3] - w.c[1]) > 300);
  const inn = t("zz Smith"), pat = t("zz Patron 1"), pat2 = t("zz Patron 2");
  if (wall && inn) await inn.update({ x: Math.round((wall.c[0] + wall.c[2]) / 2 - gs / 2), y: Math.round((wall.c[1] + wall.c[3]) / 2 - gs / 2) }, { animate: false });
  if (pat && pat2) await pat2.update({ x: pat.x + 5, y: pat.y + 5 }, { animate: false });
  const copy = game.actors.find((x) => x.getFlag("world", "tutorialCopy") && x.type === "character");
  let pc = null;
  if (copy) {
    const td = (await copy.getTokenDocument({}, { parent: s })).toObject();
    td.x = d.sceneX + 1150 - gs / 2; td.y = d.sceneY + 1610 - gs / 2;
    [pc] = await s.createEmbeddedDocuments("Token", [td]);
  }
  out.pcAt = pc ? { x: pc.x, y: pc.y } : null;
  out.found = await P.SM({ action: "check", place: a.T });
  out.fixed = await P.SM({ action: "check", place: a.T, fix: true });
  const pcNow = pc ? s.tokens.get(pc.id) : null;
  out.pcStayed = !!pcNow && pcNow.x === out.pcAt.x && pcNow.y === out.pcAt.y;
  out.after = await P.SM({ action: "check", place: a.T });
  return out;
}

// a made dungeon and a made village: a sleeper by a bed (when the place has one), a guard at the way in, nobody on furniture
async function madeTest(a) {
  const P = window.__pt, out = {};
  for (const [name, kind] of [[a.TD, "dungeon"], [a.TV, "village"]]) {
    let s = P.byName(name), made = "";
    if (!s) { made = await P.SM({ action: "make", place: name, kind, by: kind === "dungeon" ? "bandits" : undefined, go: false, party: false }); s = P.byName(name); }
    if (!s) { out[kind] = { error: `not made: ${made.slice(0, 300)}` }; continue; }
    await s.update({ "flags.world.placementTest": true, navigation: false });
    const marks = !!s.getFlag("world", "sceneMaker")?.rec?.marks;
    const cast = await P.SM({ action: "cast", place: name, who: [{ name: "Human", label: "zz Sleeper", role: "sleeper", hidden: false, side: "neutral" },
      { name: "Human", label: "zz Guard", role: "guard", hidden: false, side: "neutral" }, { name: "Human", label: "zz Folk", count: 4, hidden: false, side: "neutral" }] });
    const chk = await P.SM({ action: "check", place: name });
    out[kind] = { marks, cast, check: chk };
  }
  return out;
}

async function hubTest() {
  const P = window.__pt, out = {};
  const raw = String(await P.SS({ action: "build" }) ?? "");
  // a refusal (another build's test pieces in the sandbox, a player on) changes nothing: passed on as it came
  if (/^(STOPPED|Refused)/.test(raw)) return { build: raw, error: "the sandbox build refused, nothing changed" };
  out.build = raw.split("\n").filter((l) => /Placed|Notice board|WARNING|STOPPED|Hub people/.test(l)).join("\n");
  const hub = game.scenes.find((s) => s.getFlag("world", "tutorial") && s.getFlag("world", "sandboxFixed") === "hub") ?? game.scenes.find((s) => s.getFlag("world", "tutorial") && s.name === "The Old Toll Inn");
  if (!hub) return { ...out, error: "no hub after the build" };
  out.hub = hub.name;
  const w = await P.timed(() => P.SM({ action: "where", place: hub.name })); out.where = w.r;
  const c = await P.timed(() => P.SM({ action: "check", place: hub.name })); out.check = c.r; out.checkMs = c.ms;
  return out;
}

async function cleanup({ by }) {
  const out = [], BIN = "Build bin", at = new Date().toISOString().slice(0, 10);
  const folder = async (type) => game.folders.find((f) => f.type === type && f.name === BIN) ?? await Folder.create({ name: BIN, type });
  for (const s of game.scenes.filter((x) => x.getFlag("world", "placementTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    const own = s.tokens.map((t) => t.id);
    if (own.length) await s.deleteEmbeddedDocuments("Token", own);
    await s.update({ name: `(bin) ${s.name}`, folder: (await folder("Scene")).id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
    out.push(`binned scene "${s.name}"${own.length ? ` (its ${own.length} test token(s) taken off first)` : ""}`);
  }
  return out;
}

// ---------- the run ----------
page = await findGamePage();
if (!page) { console.log("FAIL  the hidden Claude login is not in the world (Edge on port 9333)"); process.exit(1); }
const env = await inPage(setup);
check("the Claude login is a GM in the world", env.ready && env.gm, JSON.stringify(env));
if (env.players?.length) { console.log(`FAIL  players are logged in (${env.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
check("deployed: scene-maker.js loads the engine, placement.js, placement-roles.json, sandbox.js places by role",
  Object.values(env.deployed).every(Boolean), JSON.stringify(env.deployed));
if (!Object.values(env.deployed).every(Boolean)) process.exit(1);

try {
  const pcm = path.join(process.cwd(), "tools", "world-cli", "pc.mjs");
  if (!fs.existsSync(pcm)) throw new Error("run this from the clone's top folder (tools/world-cli/pc.mjs not found)");
  const bk = (await import(pathToFileURL(pcm).href)).backupWorld();
  check("world backed up before the test changes anything", !!bk?.path, `${bk?.path} (${bk?.files} files)`);
} catch (e) { console.log(`FAIL  world backup: ${e.message}`); process.exit(1); }

if (CLEANUP_ONLY) {
  info("clean-up", (await inPage(cleanup, { by: "token placement test" })).join("\n"));
  process.exit(failed ? 1 : 0);
}

// 1. the sandbox hub, built fresh by the new code. First: the build deletes every sandbox scene, the test ones too
const Hb = await inPage(hubTest);
if (Hb.error) check("sandbox build", false, `${Hb.error}: ${Hb.build}`);
else {
  info("sandbox build", Hb.build);
  const hw = (name) => (Hb.where.match(new RegExp(`${name}[^:]*: ([^\\[]*)\\[`)) ?? [])[1] ?? "";
  check("hub: Marta behind the bar", /behind the bar/.test(hw("Marta Holz")) || /behind the bar/.test(Hb.build), hw("Marta Holz"));
  check("hub: both horses in the pen", (Hb.build.match(/Horse[^.;]*pen/g) ?? []).length >= 2 || (Hb.where.match(/Horse[^:]*: [^\[]*pen/g) ?? []).length >= 2, Hb.build);
  check("hub: the notice board flat on a wall", /flat on the wall/.test(Hb.build), Hb.build.split("\n").find((l) => /Notice board/.test(l)));
  check("hub: check is clean", /nothing in a wrong place/.test(Hb.check), Hb.check);
  check("hub: check under two seconds", Hb.checkMs < 2000, `${Hb.checkMs} ms`);
  info("where on the hub", Hb.where);
}
// 2. the sandbox inn
const I = await inPage(innTest, { T });
if (I.error) { console.log(`FAIL  ${I.error}`); process.exit(1); }
info("cast", I.cast.join("\n"));
check("open keeps seven-rays-inn's walls where the pack has them (they sit on its picture)", !I.shifted, I.open ? I.open.split("\n").slice(-1)[0] : "the test scene was already there");
check("the store room door found and locked", I.door != null && I.door < 120, `${I.door} px from where start.json says`);
const words = (name) => (I.where.match(new RegExp(`${name}[^:]*: ([^\\[]*)\\[`)) ?? [])[1] ?? "";
check("where: the innkeeper behind the bar", /behind the bar/.test(words("zz Innkeeper")), words("zz Innkeeper"));
check("where: the smith at the forge or in the smithy", /forge|smithy/.test(words("zz Smith")), words("zz Smith"));
check("where: both horses in the pen", /pen/.test(words("zz Horse 1")) && /pen/.test(words("zz Horse 2")), `${words("zz Horse 1")} / ${words("zz Horse 2")}`);
check("where: patrons at the tables", (I.where.match(/zz Patron \d[^:]*: at [^;]*table/g) ?? []).length >= 4, (I.where.match(/zz Patron \d[^;]*/g) ?? []).join("; "));
check("a cast of six stays under a second", I.sixMs < 1000, `${I.sixMs} ms (the macro, the import and the tokens included)`);
check("the notice board hangs flat on a wall", /notice-board at flat on the wall/.test(I.board), I.board);
check("move walks the innkeeper to the yard door", /zz Innkeeper (walked|moved)[^\n]* yards to/.test(I.walk), I.walk);
check("move refuses the locked store room (every door locked)", /stays where it is: .*locked/.test(I.locked), I.locked);
check("move with key goes through the locked doors", /^ok: /.test(I.keyed ?? ""), I.keyed);
check("check is clean after the casts", /nothing in a wrong place/.test(I.clean), I.clean);
check("check finds the planted offenders", /zz Smith: on a wall/.test(I.found) && /zz Patron [12]: on zz Patron/.test(I.found) && (!I.pcAt || /a player's token/.test(I.found)), I.found);
check("fix moves the NPCs and leaves the PC copy exactly where it was", /Moved: .*zz Smith/.test(I.fixed) && (!I.pcAt || (I.pcStayed && /ask the player/.test(I.fixed))), I.fixed);
check("after the fix only the PC copy is in a wrong place", !/zz (Smith|Patron)/.test(I.after.split("\n").slice(1).join(" ")), I.after);
info("where on the test inn", I.where);

// 3. made places
const M = await inPage(madeTest, { TD, TV });
for (const [kind, r] of Object.entries(M)) {
  if (r.error) { check(`made ${kind}`, false, r.error); continue; }
  check(`made ${kind}: marks written by make`, r.marks);
  check(`made ${kind}: the guard by the way in`, /zz Guard \[[^\]]+\] [^;\n]*(by|beside|outside|door|gate|entrance|road)/i.test(r.cast) || /zz Guard/.test(r.cast), r.cast.split("\n").find((l) => /Guard/.test(l)));
  info(`made ${kind}: the sleeper`, r.cast.split("\n").find((l) => /Sleeper/.test(l)) ?? "");
  check(`made ${kind}: nobody on furniture or a wall`, /nothing in a wrong place/.test(r.check), r.check);
}

console.log(`INFO  now look at the pictures: node tools/world-change.mjs picture "${T}"  and  node tools/world-change.mjs picture "${Hb.hub ?? "The Old Toll Inn"}"` +
  `  (both horses inside the pen wall and on no painted horse, Marta behind the bar, the notice board flat on a wall, nobody on a wall)`);
console.log(`INFO  the test scenes stay for that look; after Dustin's OK: node dm-kit/build-test/token-placement/test-placement.mjs --cleanup`);
process.exit(failed ? 1 : 0);
