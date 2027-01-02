// Mounts and skycraft #111, Build 2 (brief project-files/briefs/mounts.md, "Build 2's PC step"): mounted fights, the real
// test in Foundry, for the PC step. Run from the clone's top folder with Foundry up, no player in the game and no music,
// after the push is deployed (tools/deploy.ps1: scene-maker.js), every GM window reloaded (reload-gm.mjs --if-stale) and
// the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs: pages.py learned the mount_fight event):
//   node dm-kit/build-test/mounts/test-mounted-fights.mjs            every check, then the sandbox reset and the bin
//   node dm-kit/build-test/mounts/test-mounted-fights.mjs --keep     the same, leaving the scene and the copy as they end
//   node dm-kit/build-test/mounts/test-mounted-fights.mjs --cleanup  bins the test's scene and animals (nothing deleted)
// It backs the world up first and works in the sandbox only: one scene of its own (flag world.mountedFightTest), "zz
// Mounted fight test" (outdoors, squares of 2 yd, no walls); one sandbox copy played from a headless Edge window logged
// in as its player; the copy buys a horse through the market card and its own Pay and mounts by its panel; a Goblin on
// a Giant Wolf and a Human on a Horse are cast mounted by the Scene Maker (cast {on}). Dice are forced where a roll
// decides a check (MalusTests.ask("force") for the table's window, MalusTests.forced in the player's, MalusFight's for
// an attack). The campaign's PCs are compared before and after. Prints PASS / FAIL / INFO lines; exits 1 on a FAIL.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, reloadClaude, hushFights } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const E = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/mount-engine.js")).href);
await hushFights();   // a PC test is silent (#174)
const BUILD = E.BUILD;
const argv = process.argv.slice(2);
const KEEP = argv.includes("--keep");
const CLEANUP = argv.includes("--cleanup");
const FIELD = "zz Mounted fight test";
const GOB = "zz Wolf Rider", LANCER = "zz Lancer";
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9344;
const J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };

async function post(p, body) {
  const r = await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
async function waitFor(fn, ms = 20000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}
const helper = (args, ms = 120000) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { ...args, space: "sandbox" }, ms);
const SM = (args) => inPage(async (args) => String(await game.macros.getName("Scene Maker").execute({ args })), { space: "sandbox", ...args });
const doLine = async (line) => { const r = await post("/do", { mode: "tutorial", lines: [line] }); return r?.results?.[0]?.result ?? `no result: ${J(r).slice(0, 200)}`; };
const digest = async () => { try { return (await post("/digest", { mode: "tutorial", clear: false })).digest ?? ""; } catch (e) { return `error: ${e}`; } };
const dmBusy = async () => { try { return !!(await (await fetch(`${BRIDGE}/state?mode=tutorial&since=999999`)).json()).busy; } catch { return false; } };
const digestNow = async () => new Set((await digest()).split("\n"));
// run 2: with Dustin's Gamemaster window as the table's, the lines came, but later than 20 s: wait up to 90 s and say how long
const newDigest = async (before, re, ms = 90000) => {
  const t0 = Date.now();
  const l = await waitFor(async () => (await digest()).split("\n").find((x) => re.test(x) && !before.has(x)) ?? null, ms, 1000);
  info(`   the digest line ${l ? `came after ${Math.round((Date.now() - t0) / 1000)} s` : `did not come in ${ms / 1000} s`}`);
  return l;
};

// ---------- the player's window (a headless Edge logged in as the copy's player) ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-mounted-fight-test-"));
  child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  const pageAt = async (prefix) => {
    for (let i = 0; i < 60; i++) {
      try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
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
  P = await pageAt(`${FOUNDRY}/game`);
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv(`!!globalThis.game?.ready && globalThis.MalusMount?.build === ${J(BUILD)} && !!globalThis.canvas?.ready`, 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error(`the player did not reach the game with mounts ${BUILD} loaded within 90 s`);
  await sleep(4000);
}
async function closePlayer() {
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child?.kill(); } catch {}
  child = null;
  await sleep(2500);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}
// the panel's button for this animal and op (the player's own click), else the same press by its API in that window
const pressPanel = (op, animal, more = {}) => inPlayer(async ({ op, animal, more }) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let b = null;
  for (let i = 0; i < 12 && !(b = document.querySelector(`#malus-dm .mdm-mount button[data-mount-op="${op}"][data-mount-id="${animal}"]`)); i++) await sleep(250);
  if (b && !more.place) { b.click(); await sleep(1500); return `panel: ${document.querySelector("#malus-dm .mdm-mount .mdm-mount-said")?.textContent ?? "clicked"}`; }
  const pc = game.actors.find((a) => a.getFlag("world", "tutorialCopy") && a.testUserPermission(game.user, "OWNER") && MalusMount.animalsOf(a).some((x) => x.id === animal));
  return `api: ${await MalusMount.press(pc, op, { animal, ...more })}`;
}, { op, animal, more });
const panelOps = () => inPlayer(() => [...document.querySelectorAll("#malus-dm .mdm-mount button[data-mount-op]")].map((b) => `${b.dataset.mountOp}:${b.textContent.trim()}`));

// ---------- in the Claude login's page ----------
function install() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const mt = (window.__mf = window.__mf ?? {});
  Object.assign(mt, {
    sleep,
    scene: () => game.scenes.find((s) => s.getFlag("world", "mountedFightTest") && !s.getFlag("world", "buildBin")) ?? null,
    px(s, c, r) { const d = s.dimensions; return { x: Math.round(d.sceneX + c * d.size), y: Math.round(d.sceneY + r * d.size) }; },
    tok: (name) => mt.scene()?.tokens.find((t) => t.name === name) ?? null,
    of: (actorId) => mt.scene()?.tokens.find((t) => t.actorId === actorId && !t.hidden && !t.flags?.world?.malusState?.gone) ?? null,
    fight: () => game.combats.find((c) => c.scene?.id === mt.scene()?.id) ?? null,
    async until(fn, ms = 8000, step = 150) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await fn()) return { ok: true, ms: Date.now() - t0 }; } catch {} await sleep(step); } return { ok: false, ms }; },
    box: (t) => (t ? { id: t.id, name: t.name, x: t.x, y: t.y, w: t.width, hidden: t.hidden, flag: t.flags?.wfrp4e?.mount ?? null, mounted: !!t.actor?.system?.status?.mount?.mounted,
      adv: t.actor?.system?.status?.advantage?.value ?? 0, wounds: t.actor?.system?.status?.wounds?.value ?? null,
      conds: ["prone", "stunned", "broken", "dead"].filter((c) => t.actor?.hasCondition?.(c)), broken: t.actor?.hasCondition?.("broken")?.conditionValue ?? 0 } : null),
    async turnTo(tokenId) { const c = mt.fight(); const i = c.turns.findIndex((x) => x.tokenId === tokenId); if (i < 0) return `no line for ${tokenId}`; await c.update({ turn: i }); await sleep(1500); return c.combatant?.name ?? null; },
  });
  return true;
}
const STATE = `(() => ({ world: game.world?.id ?? null, ready: !!game.ready, gm: !!game.user?.isGM,
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  table: (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.name ?? null,
  build: globalThis.MalusMount?.build ?? null,
  active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null }))()`;

// bins the test's scene, and the animals a copy bought during it (never deleted; the cast sheets stay for the next cast)
async function cleanup({ by, since }) {
  const out = [], at = new Date().toISOString().slice(0, 10);
  // no start given (--cleanup): what was bought since the test's scene was made; no scene, no animals. "(made ?? 0) >= 0" once
  // binned every sandbox sheet, the copies too (2027-01-02)
  const from = since ?? Math.min(...game.scenes.filter((x) => x.getFlag("world", "mountedFightTest") && !x.getFlag("world", "buildBin")).map((s) => s._stats?.createdTime ?? Infinity));
  const boughtSince = (x) => { const m = x.getFlag("world", "malusMount")?.made; return typeof m === "number" && m > 0 && m >= from; };
  for (const c of game.combats.filter((x) => x.scene?.getFlag("world", "mountedFightTest"))) { await c.delete(); out.push("ended the test's fight"); }
  const folder = game.folders.find((f) => f.type === "Scene" && f.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Scene" }));
  for (const s of game.scenes.filter((x) => x.getFlag("world", "mountedFightTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    await s.update({ name: `(bin) ${s.name}`, folder: folder.id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
    out.push(`binned scene "${s.name}" (with its ${s.tokens.size} token(s))`);
  }
  const af = game.folders.find((f) => f.type === "Actor" && f.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Actor" }));
  for (const a of game.actors.filter((x) => x.getFlag("world", "sandbox") && !x.getFlag("world", "buildBin") && boughtSince(x))) {
    const owner = game.actors.get(a.getFlag("world", "malusMount")?.owner);
    if (owner?.system?.status?.mount?.id === a.id) await owner.update({ "system.status.mount.id": "", "system.status.mount.mounted": false }, { malusMount: true });
    await a.update({ name: `(bin) ${a.name}`, folder: af.id, "flags.world.buildBin": { name: a.name, folder: a.folder?.id ?? null, by, at } });
    out.push(`binned the test's animal "${a.name}"`);
  }
  return out.length ? out : ["nothing to bin"];
}

async function setup({ FIELD }) {
  const mt = window.__mf;
  const f = mt.scene() ?? await Scene.create({ name: FIELD, width: 4000, height: 2400, padding: 0, backgroundColor: "#6f7a52", tokenVision: false, navigation: false,
    grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 2, units: "yd" }, flags: { world: { tutorial: true, mountedFightTest: true } } });
  if (!f.active) {
    await f.activate();
    for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await mt.sleep(250);
    await mt.sleep(2000);
  }
  if (game.paused) await game.togglePause(false, { broadcast: true });
  const copies = game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && a.hasPlayerOwner && !a.getFlag("world", "buildBin"));
  const C = copies.find((a) => game.users.some((u) => !u.isGM && a.testUserPermission(u, "OWNER"))) ?? null;
  if (!C) return { error: `no sandbox copy owned by a player (copies: ${copies.map((a) => a.name).join(", ") || "none"})` };
  const player = game.users.find((u) => !u.isGM && C.testUserPermission(u, "OWNER"))?.name ?? null;
  let t = f.tokens.find((x) => x.actorId === C.id);
  if (!t) [t] = await f.createEmbeddedDocuments("Token", [(await C.getTokenDocument({ ...mt.px(f, 20, 10), hidden: false }, { parent: f })).toObject()]);
  if (t.hidden) await t.update({ hidden: false });
  return { copy: { id: C.id, name: C.name, player, token: t.id, tokenName: t.name } };
}

// =====================================================================================================================
const s0 = await ev(STATE);
if (s0.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (!s0.gm) { console.log("FAIL the hidden Claude login is not a Gamemaster here"); process.exit(1); }
if (s0.players.length) { console.log(`FAIL players are in the game (${s0.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
await inPage(install);
if (CLEANUP) {
  for (const l of await inPage(cleanup, { by: "mounted fights test (#111)" })) info(`clean-up: ${l}`);
  finish();
}
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
  info(`backup: ${bk?.path} (${bk?.files} files)`);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
let here = s0.build;
if (here !== BUILD) {
  info(`this login runs mounts ${here ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  await inPage(install);
  here = (await ev(STATE)).build;
}
check(here === BUILD, `0. this login runs ${BUILD}`, here);
if (here !== BUILD) finish();
const prevScene = s0.active;
info(`the table's window (it runs the mounted fight's code): ${s0.table ?? "none"}`);
await ev("(globalThis.J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } }, true)");
const campaign = () => inPage(() => game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "buildBin"))
  .map((a) => JSON.stringify({ name: a.name, items: a.items.size, mount: a.system?.status?.mount ?? null, wounds: a.system?.status?.wounds?.value, adv: a.system?.status?.advantage?.value,
    coin: a.items.filter((i) => i.type === "money").map((i) => i.system?.quantity?.value).join(",") })));
const before = await campaign();
const set = await inPage(setup, { FIELD });
if (set.error) { fail("set-up", set.error); finish(); }
const C = set.copy;
const FIRST = E.first(C.name);
info(`the copy: ${C.name}, played by ${C.player}`);
const S = 100, startedAt = Date.now(), MODE = "tutorial";
let animalId = null, HORSE = null;
const tok = (name) => inPage((name) => window.__mf.box(window.__mf.tok(name)), name);
const tokOf = (actorId) => inPage((id) => window.__mf.box(window.__mf.of(id)), actorId);
const copyTok = () => inPage((id) => window.__mf.box(window.__mf.scene().tokens.get(id)), C.token);
const fightLines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);
const forceTable = (rolls) => ev(`MalusTests.ask("force", ${J(rolls)})`, 15000);
const forceFight = (rolls) => ev(`MalusFight.ask("force", ${J(rolls)})`, 15000);
// an NPC's attack rolled in the table's window with set dice (run 8: the dice were never set, so hits landed at random and a
// held hit on the copy came down checks later): hit = the attacker rolls 02 and the defender 97, a miss the other way round
const attackBy = async (line, hit) => { await forceFight(hit ? [{ roll: 2 }, { roll: 97 }] : [{ roll: 97 }, { roll: 3 }]);
  return ev(`MalusFight.ask("attack", ${J({ line, mode: MODE })})`, 60000).catch((e) => ({ error: e.message })); };
// a fighter (on foot, or the mount under a rider) set beside another token, on free squares: a melee attack out of reach is
// refused (#197) -> {was: where it stood, at} | {error}
const beside = (who, by) => inPage(async ({ who, by }) => {
  const mt = window.__mf, s = mt.scene(), S = s.dimensions.size, R = s.dimensions.sceneRect, find = (x) => s.tokens.get(x) ?? mt.tok(x), m = find(who), t = find(by);
  if (!m || !t) return { error: "no such token" };
  const box = (k) => ({ x: k._source.x, y: k._source.y, w: k._source.width * S, h: k._source.height * S }), b = box(t), { w, h, x, y } = box(m);
  const rides = (k) => k.flags?.wfrp4e?.mount === m.id, others = s.tokens.filter((k) => k.id !== m.id && !k.hidden && !rides(k)).map(box);
  const free = (p) => p.x >= R.x && p.y >= R.y && p.x + w <= R.x + R.width && p.y + h <= R.y + R.height && !others.some((o) => p.x < o.x + o.w && o.x < p.x + w && p.y < o.y + o.h && o.y < p.y + h);
  const at = [{ x: b.x + b.w, y: b.y }, { x: b.x - w, y: b.y }, { x: b.x, y: b.y + b.h }, { x: b.x, y: b.y - h }].find(free);
  if (!at) return { error: "no free square beside it" };
  await m.update(at, { animate: false });
  await mt.sleep(1500);
  return { was: { x, y }, at };
}, { who, by });
const putBack = (who, at) => inPage(async ({ who, at }) => { await window.__mf.tok(who).update(at, { animate: false }); await window.__mf.sleep(1500); return true; }, { who, at });
// the test's fighters made whole again between checks (a random fall or a Fear test must not decide a later check): full
// Wounds, and Prone, Stunned, Unconscious, dead, Broken and Fatigued off; skip: token names left as they are
const steady = (skip = []) => inPage(async (skip) => {
  const out = [];
  for (const t of window.__mf.scene().tokens) {
    const a = t.actor;
    if (!a || skip.includes(t.name)) continue;
    const w = a.system?.status?.wounds;
    if (w && w.value < w.max) { await a.update({ "system.status.wounds.value": w.max }); out.push(`${t.name} healed`); }
    for (const c of ["dead", "unconscious", "prone", "stunned", "broken", "fatigued"]) { const h = a.hasCondition?.(c); if (h) { try { await a.removeCondition(c, h.conditionValue ?? 1); out.push(`${t.name} ${c} off`); } catch {} } }
    const cb = window.__mf.fight()?.combatants.find((x) => x.tokenId === t.id);
    if (cb?.defeated) { await cb.update({ defeated: false }); out.push(`${t.name} back in the fight`); }
  }
  try { await MalusFight.ask("dropHolds"); } catch {}
  await window.__mf.sleep(1200);
  return out;
}, skip);
const cond = (tokenId, c, on = true, n = 1) => inPage(async ({ tokenId, c, on, n }) => { const a = window.__mf.scene().tokens.get(tokenId)?.actor; if (!a) return "no actor";
  if (on) await a.addCondition(c, n); else await a.removeCondition(c, a.hasCondition(c)?.conditionValue ?? 1); await window.__mf.sleep(1200); return a.hasCondition(c)?.conditionValue ?? (a.hasCondition(c) ? 1 : 0); }, { tokenId, c, on, n });
const rollOwed = (asker, roll) => inPlayer(async ({ id, asker, roll }) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let e = null;
  for (let i = 0; i < 40 && !(e = MalusTests.owedFor(game.actors.get(id)).find((x) => x.asker === asker)); i++) await sleep(500);
  if (!e) return "nothing owed here";
  const find = () => [...(foundry.applications.instances?.values?.() ?? [])].find((a) => typeof a?.bypass === "function" && a.actor?.id === id);
  for (let a; (a = find());) { try { await a.close(); } catch { break; } await sleep(200); }   // run 1: another owed test's window (Fear) was open and got the roll
  MalusTests.forced.push({ roll });
  let app = null;
  MalusTests.openOwed(e.id); for (let i = 0; i < 20 && !(app = find()); i++) await sleep(250);
  if (!app) return "no window opened";
  try { await app.constructor.submit.call(app, null); return `rolled (${e.test?.skill ?? e.why}, ${e.test?.difficulty ?? "?"})`; }
  catch (x) { try { app.element?.querySelector?.("button[type=submit], button[data-action=submit]")?.click(); } catch {} return `button (submit threw: ${String(x?.message ?? x).slice(0, 80)})`; }
}, { id: C.id, asker, roll });
// what the table's window did (its test engine's log carries the mounted fight's own step notes) since t0
const tableSince = async (t0, tag) => {
  try {
    const st = await ev(`MalusTests.ask("state")`, 20000);
    for (const l of (st.log ?? []).filter((x) => x.at >= t0)) info(`   ${tag} table log: ${String(l.what).slice(0, 400)}`);
    for (const l of (st.lines ?? []).filter((x) => x.at >= t0)) info(`   ${tag} table line: ${String(l.text).slice(0, 500)}`);
    info(`   ${tag} handlers: ${(st.handlers ?? []).join(", ")}; owed: ${(st.owed ?? []).map((o) => `${o.name}/${o.asker}`).join(", ") || "none"}`);
  } catch (e) { info(`   ${tag} table state: ${e.message}`); }
};
// a line the table's window sent the DM with a rolled owed test (a rule's own words ride on that turn, not the digest)
const tableLine = (t0, re, ms = 45000) => waitFor(async () => ((await ev(`MalusTests.ask("state")`, 20000)).lines ?? []).filter((x) => x.at >= t0).map((x) => String(x.text)).find((x) => re.test(x)) ?? null, ms, 1500);
// a token's box once it has stopped moving (run 5: a walk was read part-way, at half-square places)
const settled = async (read, ms = 30000) => { let a = await read(); const end = Date.now() + ms; while (Date.now() < end) { await sleep(1500); const b = await read(); if (a && b && a.x === b.x && a.y === b.y) return b; a = b; } return a; };
const seated = async () => { const r = await copyTok(), m = await tokOf(animalId); return !!r && !!m && r.mounted && E.inPlace(r, m, false, S); };
const dist = (a, b) => Math.hypot((a.x + a.w * S / 2) - (b.x + b.w * S / 2), (a.y + a.w * S / 2) - (b.y + b.w * S / 2));
const pairNames = (answer) => { const m = /Mounted: (.+?) rides (.+?)(?: \(four-legged hit table\))?(?:;|$)/m.exec(answer ?? ""); return m ? { rider: m[1], mount: m[2] } : null; };

try {
  // ---------- 1. the probe ----------
  const probe = await inPage(async () => {
    const sheets = await MalusMount.test.sheets();
    const idx = globalThis.MalusShop?.itemIndex ? await MalusShop.itemIndex() : [];
    return { tables: Object.keys(game.wfrp4e?.config?.hitLocationTables ?? {}), sheets: sheets.filter((s) => /warhorse|destrier|riding horse|giant wolf|^wolf$|^horse$/i.test(s.name)).map((s) => `${s.name} (${s.pack})`),
      items: idx.filter((i) => /warhorse|destrier|riding horse/i.test(i.name)).map((i) => ({ name: i.name, bp: i.bp ?? null })), fight: typeof MalusFight?.attack, pairFn: typeof MalusMount?.pair };
  });
  info(`1. sheets: ${probe.sheets.join("; ")}; market: ${J(probe.items)}`);
  check(probe.tables.includes("quadruped"), "1. the Up in Arms hit table key \"quadruped\" is set", probe.tables);
  check(probe.pairFn === "function" && probe.fight === "function", "1. MalusMount.pair and MalusFight.attack are loaded", probe);
  const want = ["Light Warhorse", "Destrier", "Heavy Warhorse", "Riding Horse"].find((n) => probe.items.some((i) => i.name === n));
  if (!want) throw new Error("the market lists no horse to buy");

  await openPlayer(C.player);
  info(`the player's window: ${C.player} logged in`);

  // ---------- 2. the copy buys a horse and mounts ----------
  const r2 = await doLine(`> Do: coin ${C.name}, +600gc, the PC step's warhorse money`);
  check(/^ok/.test(r2), "2. coin for the horse", r2);
  await sleep(2000);
  const o2 = await helper({ action: "shop", op: "offer", to: C.name, items: [{ item: want }] });
  const card = await waitFor(() => inPlayer(() => { const m = [...game.messages.contents].reverse().find((x) => x.flags?.world?.malusOfferCard); return m ? m.id : null; }), 15000);
  const pressed = card ? await inPlayer((id) => { const el = document.querySelector(`[data-message-id="${id}"]`); const b = el && [...el.querySelectorAll("button, a[data-action], [data-action]")].find((x) => /pay/i.test(`${x.dataset?.action ?? ""} ${x.textContent}`)); if (!b) return "no Pay button"; b.click(); return "clicked"; }, card) : `no card (${o2})`;
  info(`2. ${want}: Pay ${pressed}`);
  animalId = await waitFor(() => inPage(({ id, t0 }) => game.actors.find((a) => a.getFlag("world", "malusMount")?.owner === id && (a.getFlag("world", "malusMount")?.made ?? 0) >= t0 && !a.getFlag("world", "buildBin"))?.id ?? null, { id: C.id, t0: startedAt }), 30000);
  if (!animalId) throw new Error("no horse was made after the Pay");
  // the fight needs a war-trained mount that is not Skittish: a sandbox sheet's Trained trait is set so when the bought one is not
  const tr = await inPage(async (id) => {
    const a = game.actors.get(id), was = MalusMount.traitsOf(a), E = MalusMount.engine;
    if (!E.warTrained(was) || E.skittish(was)) {
      const t = a.itemTypes.trait.find((i) => /^trained/i.test(i.name));
      if (t) await t.update({ name: "Trained", "system.specification.value": "Broken, Mount, War" }); else await a.createEmbeddedDocuments("Item", [{ name: "Trained", type: "trait", system: { specification: { value: "Broken, Mount, War" } } }]);
      const sk = a.itemTypes.trait.filter((i) => /^skittish/i.test(i.name)).map((i) => i.id);
      if (sk.length) await a.deleteEmbeddedDocuments("Item", sk);
    }
    const now = MalusMount.traitsOf(a);
    return { name: a.name, was, now, war: E.warTrained(now), attacks: E.attacksForRider(now), table: a.system?.details?.hitLocationTable?.value ?? null, size: a.system?.details?.size?.value };
  }, animalId);
  HORSE = tr.name;
  info(`2. ${HORSE}: traits ${tr.now.join(", ")}${J(tr.was) !== J(tr.now) ? ` (set for the test on this sandbox sheet; it came as ${tr.was.join(", ")})` : ""}`);
  check(tr.war && tr.attacks && tr.table === "quadruped", "2. the horse is Trained (War), attacks for its rider, four-legged hit table", tr);
  info(`2. Lead: ${await pressPanel("lead", animalId)}`);
  await waitFor(() => tokOf(animalId), 15000);
  info(`2. Mount: ${await pressPanel("mount", animalId)}`);
  check(!!(await waitFor(seated, 10000)), "2. the copy rides its horse", { rider: await copyTok(), mount: await tokOf(animalId) });

  // ---------- 3. cast {on}: a Goblin on a Giant Wolf, a Human on a Horse ----------
  let c3 = await SM({ action: "cast", who: [{ name: "Goblin", as: GOB, on: "Giant Wolf", at: [60, 20], hidden: false }] });
  if (!pairNames(c3)) { info(`3. first cast: ${c3}`); c3 = await SM({ action: "cast", who: [{ name: "Goblin", as: GOB, on: "Wolf", at: [60, 20], hidden: false }] }); }
  info(`3. cast: ${c3}`);
  const gp = pairNames(c3);
  check(!!gp, "3. cast {on} answers with the mounted pair", c3);
  if (!gp) throw new Error("no goblin pair");
  const g3 = await tok(gp.rider), w3 = await tok(gp.mount);
  check(!!g3 && !!w3 && g3.mounted && g3.flag === w3.id && !w3.hidden, "3. the goblin's sheet says mounted, its token flag names the wolf's token", { g3, w3 });
  const wolfTable = await inPage((name) => window.__mf.tok(name)?.actor?.system?.details?.hitLocationTable?.value ?? null, gp.mount);
  check(wolfTable === "quadruped", "3. the wolf rolls the four-legged hit table", wolfTable);
  const c3b = await SM({ action: "cast", who: [{ name: "Human", as: LANCER, on: "Horse", at: [20, 36], hidden: false, side: "friendly" }] });
  info(`3. cast: ${c3b}`);
  const lp = pairNames(c3b);
  check(!!lp, "3. a Human cast on a Horse", c3b);
  // the pool and Shock Cavalry are proved on this NPC pair (runs 2 and 3: a change to the sandbox copy's own Ride skill
  // never came back, so the copy's sheet is left alone): its horse gets the warhorse's Trained trait with War and Shock
  // Cavalry, its rider an advance in Ride. Each step has 20 s at most.
  if (lp) {
    const prep = await inPage(async ({ lancer, steed, horse }) => {
      const mt = window.__mf, out = [];
      const within = (pr, what) => Promise.race([Promise.resolve(pr).then(() => `${what}: done`, (e) => `${what}: error ${e?.message ?? e}`), new Promise((r) => setTimeout(() => r(`${what}: no answer in 20 s`), 20000))]);
      const ha = mt.tok(steed)?.actor, ra = mt.tok(lancer)?.actor;
      if (!ha || !ra) return { error: "tokens gone" };
      const src = game.actors.get(horse)?.itemTypes.trait.find((i) => /^trained/i.test(i.name))?.toObject();
      if (!src) return { error: "no Trained trait to copy" };
      delete src._id; src.name = "Trained"; foundry.utils.setProperty(src, "system.specification.value", "Broken, Mount, War, Shock Cavalry");
      const old = ha.itemTypes.trait.filter((i) => /^(trained|skittish)/i.test(i.name)).map((i) => i.id);
      if (old.length) out.push(await within(ha.deleteEmbeddedDocuments("Item", old), "old traits off"));
      out.push(await within(ha.createEmbeddedDocuments("Item", [src], { skipSpecialisationChoice: true }), "Trained on the horse"));
      const sk = ra.itemTypes.skill.find((i) => /^ride\b/i.test(i.name));
      if (sk) out.push(await within(sk.update({ "system.advances.value": 5 }), "Ride advances"));
      else out.push(await within(ra.createEmbeddedDocuments("Item", [{ name: "Ride (Horse)", type: "skill", system: { characteristic: { value: "ag" }, advances: { value: 5 } } }], { skipSpecialisationChoice: true }), "Ride on the rider"));
      await mt.sleep(800);
      return { steps: out, traits: MalusMount.traitsOf(ha), ride: ra.itemTypes.skill.filter((i) => /^ride\b/i.test(i.name)).map((i) => `${i.name} +${i.system?.advances?.value}`) };
    }, { lancer: lp.rider, steed: lp.mount, horse: animalId }, 120000);
    info(`3. the Human's pair made ready: ${J(prep)}`);
    check(!prep.error && /War/.test((prep.traits ?? []).join()) && (prep.ride ?? []).length > 0, "3. the Human's horse is Trained (War, Shock Cavalry) and its rider has Ride", prep);
  }

  // ---------- 4. the tracker ----------
  const d4 = await digestNow();
  const st = await inPage(async ({ horse, wolf }) => {
    const mt = window.__mf, Cb = await import("/modules/malus-narrator/combat.js");
    const out = { start: String(await Cb.combatLine("start")) };
    await mt.sleep(2500);
    const c = mt.fight();
    if (!c) return { ...out, error: "no fight" };
    if (!c.started) await c.startCombat();
    out.lines = c.combatants.map((x) => x.name);
    const h = mt.of(horse), w = mt.tok(wolf);
    out.horseLine = c.combatants.some((x) => x.tokenId === h?.id); out.wolfLine = c.combatants.some((x) => x.tokenId === w?.id);
    try { await c.createEmbeddedDocuments("Combatant", [{ tokenId: h.id, sceneId: mt.scene().id, actorId: h.actorId }]); } catch (e) { out.addError = String(e?.message ?? e).slice(0, 100); }
    await mt.sleep(800);
    out.afterAdd = c.combatants.some((x) => x.tokenId === h?.id);
    return out;
  }, { horse: animalId, wolf: gp.mount });
  info(`4. > Combat: start: ${st.start}`);
  // the start's Fear tests (the mounts' Size) are not this test's: the copy's owed one is dropped, Broken taken off all
  await sleep(2000);
  const calm4 = await inPage(async (id) => { const out = []; for (const e of MalusTests.owedFor(game.actors.get(id)).filter((e) => /fear|terror/i.test(e.asker ?? ""))) { await MalusTests.dropOwed({ id: e.id }); out.push(`dropped ${e.asker}`); }
    for (const t of window.__mf.scene().tokens) { const n = t.actor?.hasCondition?.("broken")?.conditionValue ?? (t.actor?.hasCondition?.("broken") ? 1 : 0); if (n) { await t.actor.removeCondition("broken", n); out.push(`${t.name} Broken off`); } }
    return out; }, C.id);
  await inPlayer(async ({ id }) => { for (const a of [...(foundry.applications.instances?.values?.() ?? [])]) if (typeof a?.bypass === "function" && a.actor?.id === id) { try { await a.close(); } catch {} } return true; }, { id: C.id });
  info(`4. Fear put aside: ${calm4.join("; ") || "nothing to drop"}`);
  // run 9: a Ride test an earlier run left owed on the copy answered for this run's: none of the mount's own is carried in
  const stale = await inPage(async (id) => { const out = []; for (const e of MalusTests.owedFor(game.actors.get(id)).filter((e) => /^mount/.test(e.asker ?? ""))) { await MalusTests.dropOwed({ id: e.id }); out.push(e.asker); } return out; }, C.id);
  info(`4. owed mount tests left by an earlier run: ${stale.join(", ") || "none"}`);
  check(!st.error && !st.horseLine && !st.wolfLine, "4. the ridden horse and wolf have no line on the tracker", st);
  check(/Ridden mounts take no line of their own/.test(st.start ?? "") && st.start.includes(HORSE), "4. the start message names the ridden mounts", st.start);
  check(st.afterAdd === false, "4. a hand's add of the ridden horse is refused", st);
  // the refusal is told in the window that added (this hidden login, which sends no digest): a hand's add at the table is the Gamemaster's own
  info(`4. the refusal's line in the digest: ${(await newDigest(d4, /takes no line on the tracker/, 15000)) ?? "not from this login (it sends no digest)"}`);

  // ---------- 5. the horse's attack on its rider's turn ----------
  info(`5. the turn: ${await inPage((id) => window.__mf.turnTo(id), C.token)}`);
  const ops5 = await waitFor(async () => { const o = await panelOps(); return o.some((x) => x.startsWith("attack:")) ? o : null; }, 10000) ?? await panelOps();
  check(ops5.some((x) => x.startsWith("attack:")), "5. the player's panel offers the horse's attack on the copy's turn", ops5);
  info(`5. no target: ${await pressPanel("attack", animalId)}`);
  await inPlayer((name) => { const t = canvas.tokens.placeables.find((p) => p.document.name === name); t?.setTarget(true, { user: game.user, releaseOthers: true }); return !!t; }, gp.rider);
  // the foe is brought beside the horse so the blow is in reach
  await inPage(async ({ g, w, horse }) => { const mt = window.__mf, h = mt.of(horse), wt = mt.tok(w); await wt.update({ x: h.x + h.width * 100, y: h.y }, { animate: false }); await mt.sleep(1500); return true; }, { g: gp.rider, w: gp.mount, horse: animalId });
  const g5 = await tok(gp.rider), w5 = await tok(gp.mount);
  check(E.inPlace(g5, w5, false, S) || (g5.x === w5.x && g5.y === w5.y), "5. the DM's move of the wolf carries its goblin", { g5, w5 });
  const t5 = Date.now() - 500;
  const d5 = await digestNow();
  await forceFight([{ roll: 97 }, { roll: 3 }]);    // a miss: run 9's chance blow killed the goblin and took it off its wolf
  info(`5. attack: ${await pressPanel("attack", animalId)}`);
  const l5 = await waitFor(async () => (await fightLines(t5)).find((l) => l.includes(HORSE)) ?? null, 60000, 1500);
  check(!!l5, "5. the horse's attack was rolled by code as its own attack", l5 ?? await fightLines(t5));
  info(`5. ${String(l5 ?? "").slice(0, 300)}`);
  // the line goes to the DM with the fight's turn, which empties the digest: seen only when the turn has not gone yet
  info(`5. the digest's "had it attack" line: ${(await newDigest(d5, /had .+ attack /, 10000)) ?? "gone with the fight's turn"}`);
  const ops5b = await panelOps();
  check(!ops5b.some((x) => x.startsWith("attack:")), "5. once a turn: the button is gone", ops5b);
  await sleep(3000);

  // ---------- 6. one Advantage pool (the Human on its war-trained Horse) ----------
  if (lp) {
    await inPage(async (name) => { const a = window.__mf.tok(name).actor; await a.setAdvantage(4); await window.__mf.sleep(2500); return true; }, lp.rider);
    const r6 = await tok(lp.rider), h6 = await tok(lp.mount);
    check(r6.adv === 4 && h6.adv === 4, "6. the rider's Advantage 4 shows on its war-trained mount too (one pool)", { rider: r6.adv, horse: h6.adv });
    // the last check's blow is with the sandbox DM, and a turn empties the digest: not before they are done, and this one wakes nobody
    let idle = 0;
    for (let i = 0; i < 90 && idle < 6; i++) { idle = (await dmBusy()) ? 0 : idle + 1; await sleep(1000); }
    await ev('MalusFight.ask("quiet", true)', 15000);
    const d6 = await digestNow();
    const dm6 = await ev(`MalusFight.damage(${J(`> Damage: ${lp.rider}, 1, ignores armour and toughness`)}, ${J(MODE)})`, 30000).catch((e) => `error: ${e.message}`);
    await sleep(3000);
    const r6b = await tok(lp.rider), h6b = await tok(lp.mount);
    check(r6b.adv === 2 && h6b.adv === 2, "6. a wound halves the pool to 2 on both instead of emptying it", { rider: r6b.adv, horse: h6b.adv, wounds: [r6.wounds, r6b.wounds], damage: String(dm6).slice(0, 200) });
    check(!!(await newDigest(d6, /share one Advantage pool/, 60000)), "6. the DM's digest says the pool was halved");
    await ev('MalusFight.ask("quiet", false)', 15000);
    // the copy's own horse is war-trained, but the copy has no advance in Ride: no pool, and the horse holds its own
    await inPage(async (id) => { await game.actors.get(id).setAdvantage(3); await window.__mf.sleep(2000); return true; }, C.id);
    const r6c = await copyTok(), h6c = await tokOf(animalId);
    info(`6. the copy (no Ride advance asked of it) at Advantage 3: its horse shows ${h6c.adv}`);
    await inPage(async (id) => { await game.actors.get(id).setAdvantage(0); await window.__mf.sleep(1000); return true; }, C.id);
    void r6c;
  }

  // ---------- 7. a hit on the horse rolls the four-legged table ----------
  const t7 = Date.now() - 500;
  const a7 = await attackBy(`> Attack: ${gp.rider} on ${HORSE}`, true);
  const l7 = await waitFor(async () => (await fightLines(t7)).find((l) => l.includes(HORSE)) ?? null, 60000, 1500);
  info(`7. ${J(a7).slice(0, 400)} | ${String(l7 ?? "").slice(0, 300)}`);
  const loc7 = a7?.messageId ? await inPage((id) => { const m = game.messages.get(id), t = m?.system?.test; return { loc: t?.result?.hitloc?.description ?? t?.result?.hitloc?.result ?? null, text: String(m?.content ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 200) }; }, a7.messageId) : null;
  info(`7. the card: ${J(loc7)}`);
  check(!!l7 && /Hit, (?:(?:front|back) (?:left|right) leg|body|head)\b/i.test(l7) && !/\b(left|right) arm\b/i.test(l7), "7. the hit on the horse is told on a four-legged location (no Arm)", { l7, loc7 });
  // a goblin on a mount hitting the rider of a bigger mount, and what the card counted
  const a7b = await attackBy(`> Attack: ${gp.rider} on ${C.tokenName}`, false);
  await sleep(2500);
  const m7b = a7b?.messageId ? await inPage((id) => { const t = game.messages.get(id)?.system?.test; return JSON.stringify({ pre: t?.preData ?? t?.data?.preData ?? null, tip: t?.result?.breakdown ?? t?.data?.result?.breakdown ?? null }).slice(0, 1500); }, a7b.messageId) : null;
  info(`7. the goblin's attack on the mounted copy, as the card counted it: ${m7b}`);
  check(/mount/i.test(m7b ?? ""), "7. the card counts the goblin's own bigger mount against a smaller target (+20)", m7b);
  if (lp) {
    const by7 = await beside(lp.mount, gp.mount);
    info(`7. the Human's horse beside the goblin's wolf: ${J(by7)}`);
    const a7c = await attackBy(`> Attack: ${lp.rider} on ${gp.rider}`, false);
    await sleep(2500);
    const m7c = a7c?.messageId ? await inPage((id) => { const t = game.messages.get(id)?.system?.test; return JSON.stringify({ pre: t?.preData ?? t?.data?.preData ?? null, tip: t?.result?.breakdown ?? t?.data?.result?.breakdown ?? null }).slice(0, 1500); }, a7c.messageId) : null;
    info(`7. the mounted Human's attack on the goblin, as the card counted it: ${m7c}`);
    check(/mount/i.test(m7c ?? ""), "7. the card counts the attacker's mount (+20 on a smaller target)", m7c ?? a7c);
    if (by7.was) await putBack(lp.mount, by7.was);   // out of the way of the checks to come
  }
  // the test's wounds are healed so the next checks are about their own cause
  await inPage(async (ids) => { for (const id of ids) { const a = window.__mf.scene().tokens.find((t) => t.name === id || t.id === id)?.actor; if (a) await a.update({ "system.status.wounds.value": a.system.status.wounds.max }); } return true; }, [C.token, HORSE, gp.mount, gp.rider, lp?.rider ?? ""]);

  // ---------- 8. a Stunned rider: the Ride test, the fall, the horse steps aside ----------
  info(`8. made whole first: ${(await steady()).join("; ") || "nothing to mend"}`);
  const r8 = await copyTok();
  const d8 = await digestNow(), t8 = Date.now() - 500;
  await cond(C.token, "stunned");
  const l8 = await newDigest(d8, /owes .*Ride/i, 60000);
  check(!!l8, "8. Stunned in the saddle: the rider owes a Ride Test (the digest)", l8);
  info(`8. the roll: ${await rollOwed("mountSeat", 99)}`);
  // run 5: off the horse comes first, the fall and Prone a few seconds after: wait for the whole of it
  const fell = await waitFor(async () => { const r = await copyTok(); return r && !r.mounted && r.conds.includes("prone") ? r : null; }, 45000) ?? await copyTok();
  const h8 = await settled(() => tokOf(animalId), 15000);
  const l8b = await tableLine(t8, /thrown from/, 30000);
  await tableSince(t8, "8.");
  check(!fell.mounted && fell.conds.includes("prone"), "8. a failed Ride Test: off the horse and Prone", fell);
  check(fell.x === r8.x && fell.y === r8.y, "8. the rider's token was not moved by code", { before: [r8.x, r8.y], after: [fell.x, fell.y] });
  check(!!h8 && !E.overlaps({ x: fell.x, y: fell.y, w: S, h: S }, { x: h8.x, y: h8.y, w: h8.w * S, h: h8.w * S }), "8. the horse stepped aside", { rider: fell, horse: h8 });
  check(!!l8b && /fall of 3 yards, rolled and applied by code/.test(l8b), "8. the 3-yard fall was rolled and told with the test's result", { wounds: [r8.wounds, fell.wounds], line: l8b });
  info(`8. Wounds ${r8.wounds} -> ${fell.wounds}; ${String(l8b ?? "(no thrown line)").slice(0, 500)}`);
  info(`8. made whole after the fall: ${(await steady()).join("; ") || "nothing to mend"}`);
  await inPage(async (id) => { const a = game.actors.get(id); await a.update({ "system.status.wounds.value": a.system.status.wounds.max }); return true; }, C.id);
  info(`8. Mount again: ${await pressPanel("mount", animalId)}`);
  check(!!(await waitFor(seated, 10000)), "8. the copy is back in the saddle", { rider: await copyTok(), mount: await tokOf(animalId) });

  // ---------- 9. the wolf killed throws the goblin ----------
  const fit9 = await inPage(async ({ g, w }) => {
    const mt = window.__mf, gt = mt.tok(g), wt = mt.tok(w), out = [];
    if (!gt.actor.system?.status?.mount?.mounted) { out.push(`pairing again: ${JSON.stringify(await MalusMount.pair(mt.scene().id, gt.id, wt.id)).slice(0, 120)}`); await mt.sleep(1500); }
    return out;
  }, { g: gp.rider, w: gp.mount });
  info(`9. made whole first: ${[...(await steady()), ...fit9].join("; ") || "nothing to mend"}`);
  const d9 = await digestNow(), t9 = Date.now() - 500;
  const g9a = await tok(gp.rider);
  await inPage(async (name) => { const a = window.__mf.tok(name)?.actor; await a.update({ "system.status.wounds.value": 0 }); await a.addCondition("dead"); await window.__mf.sleep(3000); return true; }, gp.mount);
  // run 7: off the wolf comes first, the fall and Prone after: wait for the whole of it
  const g9 = await waitFor(async () => { const g = await tok(gp.rider); return g && !g.mounted && g.conds.includes("prone") ? g : null; }, 30000) ?? await tok(gp.rider);
  check(!g9.mounted && g9.conds.includes("prone"), "9. the wolf dead: the goblin is thrown, Prone", g9);
  check(g9.x === g9a.x && g9.y === g9a.y, "9. the goblin lies where it fell", { before: [g9a.x, g9a.y], after: [g9.x, g9.y] });
  // run 6: an earlier run's same words were still in the digest, so no line was new: the table's own log says this throw
  // ran to its end, and the digest holds the line
  let l9 = await newDigest(d9, /is thrown from/, 15000);
  const done9 = await waitFor(async () => ((await ev(`MalusTests.ask("state")`, 20000)).log ?? []).filter((x) => x.at >= t9).map((x) => String(x.what)).find((x) => /mount thrown: done /.test(x)) ?? null, 30000, 1500);
  // run 7: the fall's own fight turn can take the digest with it before this reads it: the table's log keeps what was sent
  if (!l9 && done9) l9 = await waitFor(async () => ((await ev(`MalusTests.ask("state")`, 20000)).log ?? []).filter((x) => x.at >= t9).map((x) => String(x.what)).find((x) => /mount told .*is thrown from/.test(x) && x.includes(gp.rider)) ?? null, 20000, 1500);
  info(`9. the table's log: ${done9 ?? "no finished throw"}`);
  check(!!l9 && !!done9, "9. the DM's digest tells the fall", { line: l9, log: done9 });
  info(`9. ${l9 ?? ""}`);

  await tableSince(t9, "9.");
  info(`9. made whole after the fall (the dead wolf left dead): ${(await steady([gp.mount])).join("; ") || "nothing to mend"}`);
  // ---------- 9b. the goblin, now on foot, strikes at the mounted copy: -10 to hit a rider on a bigger mount ----------
  await inPage(async (name) => { const a = window.__mf.tok(name)?.actor; await a.update({ "system.status.wounds.value": a.system.status.wounds.max }); for (const c of ["prone", "stunned", "unconscious"]) if (a.hasCondition(c)) await a.removeCondition(c, a.hasCondition(c)?.conditionValue ?? 1); return true; }, gp.rider);
  info(`9b. the goblin beside the copy's horse: ${J(await beside(gp.rider, (await tokOf(animalId)).id))}`);
  const a9b = await attackBy(`> Attack: ${gp.rider} on ${C.tokenName}`, false);
  await sleep(2500);
  const m9b = a9b?.messageId ? await inPage((id) => { const t = game.messages.get(id)?.system?.test; return JSON.stringify({ pre: t?.preData ?? t?.data?.preData ?? null, tip: t?.result?.breakdown ?? t?.data?.result?.breakdown ?? null }).slice(0, 1500); }, a9b.messageId) : J(a9b).slice(0, 300);
  info(`9b. the goblin on foot attacks the mounted copy, as the card counted it: ${m9b}`);
  check(/mount/i.test(m9b ?? ""), "9b. the card counts the copy's bigger mount (-10 to hit a rider on a bigger mount)", m9b);
  await inPage(async (id) => { const a = game.actors.get(id); await a.update({ "system.status.wounds.value": a.system.status.wounds.max }); for (const c of ["prone", "stunned"]) if (a.hasCondition(c)) await a.removeCondition(c, a.hasCondition(c)?.conditionValue ?? 1); return true; }, C.id);

  // ---------- 10. the horse Broken: Calm and Jump off, then the bolt carries the rider ----------
  info(`10. made whole first: ${(await steady([gp.mount])).join("; ") || "nothing to mend"}`);
  await inPage(async ({ g, horse }) => { const mt = window.__mf, h = mt.of(horse), gt = mt.tok(g); if (gt.actor.hasCondition("prone")) await gt.actor.removeCondition("prone"); await gt.update({ x: h.x + h.width * 100 + 200, y: h.y }, { animate: false }); await mt.sleep(1000); return true; }, { g: gp.rider, horse: animalId });
  info(`10. the turn first to the goblin: ${await inPage((n) => window.__mf.turnTo(window.__mf.tok(n).id), gp.rider)}`);
  const hTok = await tokOf(animalId);
  await cond(hTok.id, "broken", true, 5);
  await forceTable([99]);                          // the horse's own Cool fails
  const d10 = await digestNow();
  info(`10. the turn to the copy: ${await inPage((id) => window.__mf.turnTo(id), C.token)}`);
  const l10 = await newDigest(d10, /is Broken \d+ under /, 60000);
  check(!!l10, "10. the Broken horse's Cool is rolled on its rider's turn and the DM told what the player may do", l10);
  const ops10 = await waitFor(async () => { const o = await panelOps(); return o.some((x) => x.startsWith("calm:")) ? o : null; }, 15000) ?? await panelOps();
  check(ops10.some((x) => x.startsWith("calm:")) && ops10.some((x) => x.startsWith("jump:")) && !ops10.some((x) => x.startsWith("attack:")), "10. the panel offers Calm and Jump off, no attack", ops10);
  const w10 = await inPlayer(() => [...game.messages.contents].reverse().slice(0, 8).find((m) => /will bolt with you/.test(m.content ?? ""))?.content ?? null);
  check(!!w10, "10. the player was told privately", w10);
  const r10 = await copyTok(), h10 = await tokOf(animalId), g10 = await tok(gp.rider);
  const t10 = Date.now() - 500;
  info(`10. Calm: ${await pressPanel("calm", animalId)}`);
  info(`10. the roll: ${await rollOwed("mountCalm", 99)}`);
  const l10b = await tableLine(t10, /bolted \d+ yards away from .+, carrying /, 60000);
  const moved10 = await waitFor(async () => { const h = await tokOf(animalId); return h && (h.x !== h10.x || h.y !== h10.y) ? h : null; }, 45000);
  const ran = moved10 ? await settled(() => tokOf(animalId), 40000) : null;
  const r10b = await settled(() => copyTok(), 20000);
  await tableSince(t10, "10.");
  check(!!ran && dist(ran, g10) > dist(h10, g10) + 4 * S, "10. the failed Calm: the horse bolted well away from the goblin", { from: [h10.x, h10.y], to: ran ? [ran.x, ran.y] : null, goblin: [g10.x, g10.y] });
  check(!!ran && r10b.mounted && E.inPlace(r10b, ran, false, S) && (r10b.x !== r10.x || r10b.y !== r10.y), "10. the rider was carried with it: the one move of a PC code makes, let by the guard", { rider: r10b, horse: ran });
  check(!!l10b, "10. the DM is told the bolt with the test's result", l10b);
  info(`10. ${l10b ?? ""}`);
  await cond(hTok.id, "broken", false);

  // ---------- 11. Shock Cavalry ----------
  info(`11. made whole first: ${(await steady([gp.mount])).join("; ") || "nothing to mend"}`);
  if (lp) {
    const sc = await inPage(async ({ lancer, steed, g, horse }) => {
      const mt = window.__mf, st = mt.tok(steed), gt = mt.tok(g);
      if (!st || !gt) return { error: "tokens gone" };
      const a = st.actor, t = a.itemTypes.trait.find((i) => /^trained/i.test(i.name));
      if (t) await t.update({ name: "Trained", "system.specification.value": "Broken, Mount, War, Shock Cavalry" });
      else {   // run 1: a bare made-up trait did not stay; the warhorse's own Trained trait is copied
        const src = game.actors.get(horse)?.itemTypes.trait.find((i) => /^trained/i.test(i.name))?.toObject();
        if (!src) return { error: "no Trained trait to copy" };
        delete src._id; src.name = "Trained"; foundry.utils.setProperty(src, "system.specification.value", "Broken, Mount, War, Shock Cavalry");
        await a.createEmbeddedDocuments("Item", [src]); await mt.sleep(500);
      }
      await st.update({ x: gt.x - 600, y: gt.y }, { animate: false, malusMount: true }); await mt.sleep(1500);
      const from = { x: st.x, y: st.y };
      await st.move([{ x: gt.x + 600, y: gt.y }], { method: "api", autoRotate: false, constrainOptions: { ignoreWalls: true, ignoreCost: true } });
      await mt.sleep(4000);
      return { linked: st.actorLink, traits: MalusMount.traitsOf(a), from, to: { x: st.x, y: st.y }, rider: mt.box(mt.tok(lancer)), move: JSON.stringify(st.movement ?? null).slice(0, 300) };
    }, { lancer: lp.rider, steed: lp.mount, g: gp.rider, horse: animalId });
    info(`11. ${J(sc).slice(0, 400)}`);
    const d11 = await digest();
    const l11 = await waitFor(async () => (await digest()).split("\n").find((x) => /rode through/.test(x)) ?? null, 60000, 1500);
    check(!!l11 && l11.includes(gp.rider), "11. a Shock Cavalry mount ridden through the goblin: the Dodge Test or 4 + SB, by code", l11 ?? d11.split("\n").slice(-6));
    info(`11. ${l11 ?? ""}`);
  }
} catch (e) {
  fail("the run stopped", String(e?.stack ?? e).slice(0, 600));
} finally {
  await forceTable([]).catch(() => {});
  await forceFight([]).catch(() => {});
  await closePlayer();
  await inPage(async () => { for (const c of game.combats.filter((x) => x.scene?.getFlag("world", "mountedFightTest"))) await c.delete(); return true; }).catch(() => null);
  if (!KEEP) {
    const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 180000).catch((e) => `failed: ${e.message}`);
    info(`sandbox reset: ${rs.split("\n").slice(0, 3).join(" | ")}`);
  }
  if (prevScene && prevScene.id !== (await ev(STATE)).active?.id) {
    await inPage(async (id) => { await game.scenes.get(id)?.activate(); return true; }, prevScene.id).catch(() => null);
    info(`the table is back on ${prevScene.name}`);
  }
  if (!KEEP) for (const l of await inPage(cleanup, { by: "mounted fights test (#111)", since: startedAt })) info(`clean-up: ${l}`);
}

// ---------- 12. nothing reached the campaign's PCs ----------
const after = await campaign();
check(J(after) === J(before), "12. the campaign PCs' sheets, purses, Wounds and mount links are as they were", { before, after });
info("12. then the Sandbox check macro: node dm-kit/build-test/sandbox/test-check.mjs");
finish();
