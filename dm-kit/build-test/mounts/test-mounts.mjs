// Mounts and skycraft #111, Build 1 (brief project-files/briefs/mounts.md, "Build 1's PC step", checks 1 to 9): the real
// test in Foundry, for the PC step. Run from the clone's top folder with Foundry up, no player in the game and no music,
// after the push is deployed (tools/deploy.ps1: dm-helper.js, scene-maker.js, placement.js, sandbox.js), every GM window
// reloaded (reload-gm.mjs --if-stale) and the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs:
// do_lines.py learned "> Do: mount" and "> Do: dismount"):
//   node dm-kit/build-test/mounts/test-mounts.mjs            every check, then the sandbox reset and its scenes binned
//   node dm-kit/build-test/mounts/test-mounts.mjs --keep     the same, leaving the scenes and the copy as they end
//   node dm-kit/build-test/mounts/test-mounts.mjs --cleanup  bins the test's scenes with their tokens (nothing deleted)
// It backs the world up first (tools/world-cli/pc.mjs backupWorld) and works in the sandbox only: three scenes of its
// own (flag world.mountsTest): "zz Mounts test" (outdoors, squares of 2 yd, a wall across it with one open door one
// square wide), "zz Mounts test field" and "zz Mounts test lane" (outdoors) and "zz Mounts test cellar" (Scene Maker
// flag indoor and underground). A new map is the copy's token made on it, the moment mount.js answers (Scene Maker's
// open ends the same way, but it also sets the scene's sound, and a PC step plays none);
// one sandbox copy, played from a headless Edge window logged in as its player (the way ../shopping/ does); a Core
// "Human" and a horse cast by the Scene Maker as the DM's NPC rider. The copy buys a Riding Horse through the market
// card and its own Pay, mounts and rides by its panel, and sells it at the end (the sheet goes to the Build bin).
// Dice are forced where a roll matters (MalusTests.forced, in the window that rolls). Prints PASS / FAIL / INFO lines
// and exits 1 if any check failed. The Sandbox check macro (check 9's other half) is ../sandbox/test-check.mjs.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, reloadClaude } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const E = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/mount-engine.js")).href);
const BUILD = E.BUILD;
const argv = process.argv.slice(2);
const KEEP = argv.includes("--keep");
const CLEANUP = argv.includes("--cleanup");
const YARD = "zz Mounts test", FIELD = "zz Mounts test field", CELLAR = "zz Mounts test cellar", LANE = "zz Mounts test lane";
const RIDER = "zz Mount Rider", STEED = "zz Mount Horse";
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9343;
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
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-mounts-test-"));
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
  const mt = (window.__mt = window.__mt ?? {});
  Object.assign(mt, {
    sleep,
    scene: (key) => game.scenes.find((s) => s.getFlag("world", "mountsTest") === key && !s.getFlag("world", "buildBin")) ?? null,
    px(s, c, r) { const d = s.dimensions; return { x: Math.round(d.sceneX + c * d.size), y: Math.round(d.sceneY + r * d.size) }; },
    sq(t) { const d = t.parent.dimensions; return [Math.round((t.x - d.sceneX) / d.size), Math.round((t.y - d.sceneY) / d.size)]; },
    tok: (s, name) => s?.tokens.find((t) => t.name === name) ?? null,
    of: (s, actorId, live = true) => s?.tokens.find((t) => t.actorId === actorId && (!live || (!t.hidden && !t.flags?.world?.malusState?.gone))) ?? null,
    put: (t, c, r) => t.update(mt.px(t.parent, c, r), { malusStack: true, malusMount: true, animate: false }),
    async until(fn, ms = 8000, step = 150) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await fn()) return { ok: true, ms: Date.now() - t0 }; } catch {} await sleep(step); } return { ok: false, ms }; },
    pos: (t) => ({ x: t.x, y: t.y, w: t.width, h: t.height }),
  });
  return true;
}
const STATE = `(() => ({ world: game.world?.id ?? null, ready: !!game.ready, gm: !!game.user?.isGM,
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  table: (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.name ?? null,
  tableScene: game.scenes.get((game.users.find((u) => u.active && u.isGM && u.name !== "Claude"))?.viewedScene)?.name ?? null,
  activeGM: game.users.activeGM?.name ?? null, build: globalThis.MalusMount?.build ?? null,
  active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null }))()`;

async function cleanup({ by }) {
  const out = [], at = new Date().toISOString().slice(0, 10);
  const folder = game.folders.find((f) => f.type === "Scene" && f.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Scene" }));
  for (const s of game.scenes.filter((x) => x.getFlag("world", "mountsTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    await s.update({ name: `(bin) ${s.name}`, folder: folder.id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
    out.push(`binned scene "${s.name}" (with its ${s.tokens.size} token(s))`);
  }
  return out.length ? out : ["nothing to bin"];
}

// the three scenes and the copy's token on the yard -> {copy: {id, name, player, token}, error?}
async function setup({ YARD, FIELD, CELLAR, LANE }) {
  const mt = window.__mt;
  const make = async (key, name, w, h, more = {}) => mt.scene(key) ?? Scene.create({ name, width: w, height: h, padding: 0, backgroundColor: "#6f7a52",
    tokenVision: false, navigation: false, grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 2, units: "yd" },
    flags: { world: { tutorial: true, mountsTest: key, ...more } } });
  const yard = await make("yard", YARD, 2400, 1600);
  if (!yard.walls.size) {
    const d = yard.dimensions, X = d.sceneX + 1400, Y = d.sceneY;
    await yard.createEmbeddedDocuments("Wall", [{ c: [X, Y, X, Y + 700] }, { c: [X, Y + 700, X, Y + 800], door: 1, ds: 1 }, { c: [X, Y + 800, X, Y + 1600] }]);
  }
  await make("field", FIELD, 2000, 1400);
  await make("lane", LANE, 2000, 1400);
  await make("cellar", CELLAR, 1400, 1000, { sceneMaker: { place: CELLAR, indoor: true, underground: true } });
  if (!yard.active) {
    await yard.activate();
    for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await mt.sleep(250);
    await mt.sleep(2000);
  }
  if (game.paused) await game.togglePause(false, { broadcast: true });
  const copies = game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && a.hasPlayerOwner && !a.getFlag("world", "buildBin"));
  const C = copies.find((a) => game.users.some((u) => !u.isGM && a.testUserPermission(u, "OWNER"))) ?? null;
  if (!C) return { error: `no sandbox copy owned by a player (copies: ${copies.map((a) => a.name).join(", ") || "none"})` };
  const player = game.users.find((u) => !u.isGM && C.testUserPermission(u, "OWNER"))?.name ?? null;
  let t = mt.of(yard, C.id, false);
  if (!t) [t] = await yard.createEmbeddedDocuments("Token", [(await C.getTokenDocument({ ...mt.px(yard, 4, 4), hidden: false }, { parent: yard })).toObject()]);
  else await mt.put(t, 4, 4);
  if (t.hidden) await t.update({ hidden: false });
  return { copy: { id: C.id, name: C.name, player, token: t.id } };
}

// =====================================================================================================================
// 0. the table
const s0 = await ev(STATE);
if (s0.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (!s0.gm) { console.log("FAIL the hidden Claude login is not a Gamemaster here"); process.exit(1); }
if (s0.players.length) { console.log(`FAIL players are in the game (${s0.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
await inPage(install);
if (CLEANUP) {
  for (const l of await inPage(cleanup, { by: "mounts test (#111)" })) info(`clean-up: ${l}`);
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
info(`the table's window (it carries the pairs and makes the animals): ${s0.table ?? "none"}${s0.tableScene ? `, viewing "${s0.tableScene}"` : ""}; Foundry's activeGM: ${s0.activeGM}`);
const campaign = () => inPage(() => game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "buildBin"))
  .map((a) => ({ name: a.name, items: a.items.size, mount: J(a.system?.status?.mount ?? null), coin: a.items.filter((i) => i.type === "money").map((i) => i.system?.quantity?.value).join(",") }))
  .map((x) => JSON.stringify(x)));
// the J above is not in the page: define it there
await ev("(globalThis.J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } }, true)");
const before = await campaign();

const set = await inPage(setup, { YARD, FIELD, CELLAR, LANE });
if (set.error) { fail("set-up", set.error); finish(); }
const C = set.copy;
const FIRST = E.first(C.name);
info(`the copy: ${C.name}, played by ${C.player}`);
const S = 100;
const startedAt = Date.now();
let animalId = null;
const copyLink = () => inPage((id) => game.actors.get(id)?.system?.status?.mount ?? null, C.id);
const animal = () => inPage((id) => { const a = game.actors.get(id); if (!a) return null;
  return { id: a.id, name: a.name, folder: a.folder?.name ?? null, flag: a.getFlag("world", "malusMount") ?? null, bin: !!a.getFlag("world", "buildBin"),
    own: a.ownership, link: !!a.prototypeToken?.actorLink, table: a.system?.details?.hitLocationTable?.value ?? null, move: a.system?.details?.move?.value,
    tb: a.system?.characteristics?.t?.bonus, size: a.system?.details?.size?.value, fatigued: a.hasCondition?.("fatigued")?.conditionValue ?? 0 }; }, animalId);
// where the copy and its horse stand on a scene (live tokens), in px, and whether the seat holds
const pair = (key) => inPage(({ key, pc, horse, S }) => {
  const s = window.__mt.scene(key), r = window.__mt.of(s, pc), m = window.__mt.of(s, horse);
  return { rider: r ? { x: r.x, y: r.y, w: r.width, flag: r.flags?.wfrp4e?.mount ?? null } : null, mount: m ? { id: m.id, x: m.x, y: m.y, w: m.width } : null };
}, { key, pc: C.id, horse: animalId, S });
const seated = (p, sameSize = false) => !!p?.rider && !!p?.mount && E.inPlace(p.rider, p.mount, sameSize, S);
const touchingNow = (p) => !!p?.rider && !!p?.mount && E.touching({ x: p.rider.x, y: p.rider.y, w: S, h: S }, { x: p.mount.x, y: p.mount.y, w: p.mount.w * S, h: p.mount.w * S }, S);

try {
  // ---------- 1. the probe ----------
  const probe = await inPage(async () => {
    const sheets = await MalusMount.test.sheets();
    const pick = (re) => sheets.filter((s) => re.test(s.name)).map((s) => `${s.name} (${s.pack})`);
    const idx = globalThis.MalusShop?.itemIndex ? await MalusShop.itemIndex() : [];
    const item = idx.find((i) => i.name === "Riding Horse") ?? null;
    const tables = game.wfrp4e?.config?.hitLocationTables ?? {};
    const t = game.tables.find((x) => /^riding mishaps?( table)?$/i.test(x.name));
    return { horses: pick(/horse|destrier|pony|mule|donkey/i), item, quadruped: Object.keys(tables).includes("quadruped"), tables: Object.keys(tables),
      link: Object.keys(game.actors.find((a) => a.type === "character")?.system?.status?.mount ?? {}),
      mishaps: t ? t.results.contents.map((r) => ({ range: r.range, text: String(r.description || r.text || r.name || "")
        .replace(/@UUID\[([^\]]*)\]\{([^}]*)\}/g, "$2")
        .replace(/@UUID\[([^\]]*)\]/g, (m, u) => { try { return fromUuidSync(u)?.name ?? u; } catch { return u; } })
        .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) })) : null };
  });
  info(`1. horse sheets owned: ${probe.horses.join("; ")}`);
  check(probe.horses.some((h) => /^Riding Horse \(wfrp4e-eis/.test(h)), "1. the Enemy in Shadows Riding Horse sheet is in its pack", probe.horses);
  check(probe.horses.some((h) => /^Destrier \(wfrp4e-up-in-arms/.test(h)), "1. the Up in Arms Destrier sheet is in its pack", probe.horses);
  check(!!probe.item, "1. the market lists a \"Riding Horse\" item", probe.item);
  info(`1. the item: ${J(probe.item)}`);
  check(probe.quadruped, "1. the Up in Arms hit table key \"quadruped\" is set with the module on", probe.tables);
  check(["id", "mounted", "isToken"].every((k) => probe.link.includes(k)), "1. the system's mount link on a sheet (system.status.mount)", probe.link);
  info(`1. Riding Mishaps: ${J(probe.mishaps)}`);
  const tack = probe.mishaps?.find((r) => /broken tack|cast shoe/i.test(r.text)) ?? null;

  // ---------- the player's window ----------
  await openPlayer(C.player);
  info(`the player's window: ${C.player} logged in`);

  // ---------- 2. buying a Riding Horse ----------
  const coin0 = await inPage((id) => game.actors.get(id).items.filter((i) => i.type === "money").reduce((s, i) => s + Number(i.system?.coinValue?.value ?? 0) * Number(i.system?.quantity?.value ?? 0), 0), C.id);
  const r2c = await doLine(`> Do: coin ${C.name}, +20gc, the PC step's horse money`);
  check(/^ok/.test(r2c), "2. > Do: coin +20gc for the horse", r2c);
  await sleep(2000);
  const d2 = await digestNow();
  const o2 = await helper({ action: "shop", op: "offer", to: C.name, items: [{ item: "Riding Horse" }] });
  check(/card: .*Riding Horse/.test(o2), "2. shop offer of a Riding Horse posts the market card", o2);
  const card = await waitFor(() => inPlayer(() => { const m = [...game.messages.contents].reverse().find((x) => x.flags?.world?.malusOfferCard); return m ? m.id : null; }), 15000);
  check(!!card, "2. the card reached the player's window", card);
  const pressed = card ? await inPlayer((id) => { const el = document.querySelector(`[data-message-id="${id}"]`); const b = el && [...el.querySelectorAll("button, a[data-action], [data-action]")].find((x) => /pay/i.test(`${x.dataset?.action ?? ""} ${x.textContent}`)); if (!b) return "no Pay button"; b.click(); return "clicked"; }, card) : "no card";
  info(`2. Pay: ${pressed}`);
  animalId = await waitFor(() => inPage(({ id, t0 }) => game.actors.find((a) => a.getFlag("world", "malusMount")?.owner === id && (a.getFlag("world", "malusMount")?.made ?? 0) >= t0 && !a.getFlag("world", "buildBin"))?.id ?? null, { id: C.id, t0: startedAt }), 30000);
  if (!animalId) throw new Error("no horse was made after the Pay");
  const a2 = await animal();
  const playerId = await inPage((n) => game.users.getName(n)?.id, C.player);
  check(a2.name === E.animalName(C.name, "Riding Horse"), `2. the horse is named "${E.animalName(C.name, "Riding Horse")}"`, a2.name);
  check(a2.own?.[playerId] === 3, "2. the copy's player owns it", a2.own);
  check(a2.link, "2. its token is linked to its sheet", a2.link);
  check(a2.table === "quadruped", "2. its hit locations are the four-legged table", a2.table);
  check(a2.flag?.state === "led" && a2.flag?.owner === C.id && a2.folder === "Sandbox", "2. its state led, the copy its owner, in the Sandbox folder", { flag: a2.flag, folder: a2.folder });
  const l2 = await copyLink();
  check(l2?.id === animalId && !l2?.mounted, "2. the copy's sheet links it, not mounted", l2);
  const packs = await inPage(({ id, a }) => game.actors.get(id).items.filter((i) => i.flags?.world?.malusMountOf === a).map((i) => `${i.name} (${i.type})`), { id: C.id, a: animalId });
  check(packs.length === 1, "2. the bought item stays on the copy's sheet as its packs, flagged to the horse", packs);
  const coin2 = await inPage((id) => game.actors.get(id).items.filter((i) => i.type === "money").reduce((s, i) => s + Number(i.system?.coinValue?.value ?? 0) * Number(i.system?.quantity?.value ?? 0), 0), C.id);
  check(coin2 === coin0 + 20 * 240 - (probe.item?.bp ?? 3600), "2. the coin left the copy's purse at the book's price", { coin0, coin2, price: probe.item?.bp });
  const l2d = await newDigest(d2, /is theirs: ".*" was made from the .* sheet/);
  check(!!l2d, "2. the DM's digest says so", l2d);
  const w2 = await waitFor(() => inPlayer(() => [...game.messages.contents].reverse().slice(0, 10).find((m) => m.speaker?.alias === "Your mount")?.content ?? null), 10000);
  check(!!w2, "2. the player got a private line", w2);

  // ---------- 3. Lead, Mount, and the pair carried ----------
  info(`3. Lead: ${await pressPanel("lead", animalId)}`);
  const p3a = await waitFor(async () => { const p = await pair("yard"); return p.mount ? p : null; }, 15000);
  check(!!p3a?.mount && touchingNow(p3a), "3. Lead brings the horse beside the copy on the map", p3a);
  check((await panelOps()).some((o) => o.startsWith("mount:")), "3. the player's panel shows Mount beside the horse", await panelOps());
  info(`3. Mount: ${await pressPanel("mount", animalId)}`);
  const p3b = await waitFor(async () => { const p = await pair("yard"); return seated(p) ? p : null; }, 10000) ?? await pair("yard");
  const l3 = await copyLink();
  check(l3?.mounted && l3?.id === animalId, "3. Mount: the copy's sheet says mounted on the horse", l3);
  check(seated(p3b) && p3b.rider.flag === p3b.mount.id, "3. the rider stands on the horse's corner, the system's token flag set", p3b);
  check((await animal()).flag?.state === "ridden", "3. the horse's state is ridden", (await animal()).flag);
  // the brief: the carry holds with the table's Gamemaster window on another scene (the system's own hook runs only in
  // Foundry's activeGM window while it views the scene). Dustin's window is pulled to the field for the drags; with
  // only this login, it views the field itself.
  const away = await inPage(async ({ FIELD }) => {
    const mt = window.__mt, f = mt.scene("field"), u = game.users.find((x) => x.active && x.isGM && x.name !== "Claude");
    if (u) {
      try { game.socket.emit("pullToScene", f.id, u.id); } catch (e) { return { who: u.name, error: String(e?.message ?? e) }; }
      const r = await mt.until(() => game.users.get(u.id)?.viewedScene === f.id, 20000);
      return { who: u.name, on: game.scenes.get(game.users.get(u.id)?.viewedScene)?.name ?? null, ok: r.ok };
    }
    await f.view();
    await mt.sleep(1500);
    return { who: game.user.name, on: canvas.scene?.name ?? null, ok: canvas.scene?.id === f.id };
  }, { FIELD });
  // run 2: Dustin's own window did not take the pull in 6 s; a window the test cannot move is said, and the drags then
  // test the carry with the table on the same map (run 1, the Claude login alone, tested it from another map)
  if (away.ok || away.who === "Claude") check(!!away.ok, `3. the table's window (${away.who}) views another scene for the drags`, away);
  else info(`3. NOT TESTED this run: the table's window (${away.who}) did not take the pull to "${FIELD}" in 20 s (${J(away)}); the drags test the carry on the same map`);
  // in the player's window a sliding token is where it is drawn, not where it goes, and the arrow keys leave it alone: each
  // drag waits until rider and horse stand still there (PC run of 2027-01-01: the horse was dragged 65 ms after the rider)
  const atRest = async () => {
    const r = await inPlayer(async (ids) => {
      const still = () => canvas.scene.tokens.filter((t) => ids.includes(t.actorId) && !t.hidden).every((t) => t.x === t._source.x && t.y === t._source.y && !t.object?.movementAnimationPromise);
      for (let i = 0, n = 0; i < 80; i++) { n = still() ? n + 1 : 0; if (n >= 3) return true; await new Promise((r) => setTimeout(r, 250)); }
      return false;
    }, [C.id, animalId]);
    if (!r) info("3. the two were still sliding in the player's window after 20 s");
  };
  const drag = async (who, dx, dy) => (await atRest(), inPlayer(async ({ id, dx, dy }) => {
    const td = canvas.scene.tokens.find((t) => t.actorId === id && !t.hidden);
    if (!td) return "no token";
    await td.move([{ x: td._source.x + dx, y: td._source.y + dy }], { method: "dragging" });
    return "moved";
  }, { id: who, dx, dy }));
  info(`3. the rider dragged four squares east: ${await drag(C.id, 4 * S, 0)}`);
  const t3c = Date.now();
  const p3c = await waitFor(async () => { const p = await pair("yard"); return p.rider?.x === p3b.rider.x + 4 * S && seated(p) ? p : null; }, 10000) ?? await pair("yard");
  check(p3c.rider?.x === p3b.rider.x + 4 * S && seated(p3c), `3. the horse followed the rider (${Date.now() - t3c} ms)`, p3c);
  info(`3. positions: mounted ${J(p3b)}; after the rider's drag ${J(p3c)}`);
  info(`3. the horse dragged two squares south: ${await drag(animalId, 0, 2 * S)}`);
  const p3d = await waitFor(async () => { const p = await pair("yard"); return p.mount?.y === p3c.mount.y + 2 * S && seated(p) ? p : null; }, 10000) ?? await pair("yard");
  check(p3d.mount?.y === p3c.mount.y + 2 * S && seated(p3d), "3. the rider followed the horse", p3d);
  info(`3. positions after the horse's drag: ${J(p3d)}`);
  await atRest();
  const arrow = await inPlayer(async (id) => {
    const td = canvas.scene.tokens.find((t) => t.actorId === id && !t.hidden);
    const tok = td?.object;
    if (!tok) return "no token";
    tok.control({ releaseOthers: true });
    await canvas.tokens.moveMany({ dx: -1, dy: 0, ids: [tok.id] });   // what the arrow keys call
    return "moved";
  }, C.id);
  info(`3. the arrow keys' route (TokenLayer.moveMany) on the rider: ${arrow}`);
  // the arrow keys shift a square and snap to the grid, so the rider lands within a third of a square of one square west
  const stepped = (p) => !!p?.rider && Math.abs(p.rider.x - (p3d.rider.x - S)) <= S / 3 && p.rider.y === p3d.rider.y;
  const exact = (p) => !!p?.rider && !!p?.mount && p.mount.x === p.rider.x && p.mount.y === p.rider.y;
  const p3e = await waitFor(async () => { const p = await pair("yard"); return stepped(p) && exact(p) ? p : null; }, 10000) ?? await pair("yard");
  info(`3. positions after the arrow key: ${J(p3e)}; the carry's log: ${J((await ev("MalusMount.test.log()")).filter((l) => /carried|settled/.test(l.what)).slice(-4))}`);
  check(stepped(p3e) && seated(p3e), "3. an arrow key's step: the horse followed", p3e);
  check(exact(p3e), "3. after the steps the horse stands exactly on its rider's corner (no drift)", p3e);
  const s3 = await ev(STATE);
  info(`3. the window that carried: ${s3.table}${s3.tableScene ? ` (viewing "${s3.tableScene}")` : ""}; this login carried ${await ev("MalusMount.test.carried()")} time(s)`);
  const back = await inPage(async ({ id }) => {
    const mt = window.__mt, y = mt.scene("yard");
    if (id) { try { game.socket.emit("pullToScene", y.id, id); } catch {} await mt.until(() => game.users.get(id)?.viewedScene === y.id, 6000); }
    else if (canvas.scene?.id !== y.id) { await y.view(); await mt.sleep(1500); }
    return true;
  }, { id: away.who && away.who !== "Claude" ? (await inPage((n) => game.users.getName(n)?.id ?? null, away.who)) : null });
  void back;

  // ---------- 8. Rule Zero: no tool of the DM's moves the horse while the copy rides it ----------
  const HORSE = E.animalName(C.name, "Riding Horse");
  const p8 = await pair("yard");
  const w8 = await SM({ action: "move", who: HORSE, to: [6, 4] });
  check(/Not moved/.test(w8), "8. a Scene Maker walk of the horse the copy rides is refused", w8);
  const t8 = await inPage(async ({ horse }) => {
    const mt = window.__mt, s = mt.scene("yard"), m = mt.of(s, horse);
    try { await m.move([{ x: m.x + 300, y: m.y }], { method: "api" }); } catch (e) { return `threw: ${e.message}`; }
    return "tried";
  }, { horse: animalId });
  await sleep(1500);
  const p8b = await pair("yard");
  check(p8b.mount?.x === p8.mount?.x && p8b.rider?.x === p8.rider?.x, "8. a tool's move of the horse from a GM window (foundry-mcp's move-token way) is refused: neither moved", { t8, p8, p8b });

  // ---------- 1. the system's own HUD horse button: code sees that link too ----------
  info(`1. Dismount by the panel first: ${await pressPanel("dismount", animalId)}`);
  await waitFor(async () => !(await copyLink())?.mounted, 8000);
  const hud = await inPlayer(async ({ pc, horse }) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const r = canvas.tokens.placeables.find((t) => t.document.actorId === pc && !t.document.hidden);
    const m = canvas.tokens.placeables.find((t) => t.document.actorId === horse && !t.document.hidden);
    if (!r || !m) return { found: false, error: `tokens: rider ${!!r}, horse ${!!m}` };
    m.control({ releaseOthers: true }); r.control({ releaseOthers: false });
    await sleep(300);
    const h = canvas.tokens.hud;
    await h.bind(r);
    await sleep(800);
    const root = h.element instanceof HTMLElement ? h.element : h.element?.[0];
    const all = root ? [...root.querySelectorAll(".control-icon, button, [data-action]")] : [];
    const b = all.find((x) => x.querySelector?.(".fa-horse, .fa-horse-head") || /mount/i.test(`${x.dataset?.action ?? ""} ${x.title ?? ""} ${x.dataset?.tooltip ?? ""}`));
    const seen = [...new Set(all.map((x) => x.dataset?.action ?? x.title ?? ""))].filter(Boolean).slice(0, 30);
    if (b) { b.click(); await sleep(2000); }
    try { await h.close?.(); } catch {}
    r.release?.(); m.release?.();
    return { found: !!b, action: b?.dataset?.action ?? null, seen };
  }, { pc: C.id, horse: animalId });
  info(`1. the HUD's horse button: ${J(hud)}`);
  const l1 = await copyLink(), p1 = await pair("yard");
  info(`1. after it: the link ${J(l1)}; the rider's token flag ${p1.rider?.flag ?? "none"}; the horse's token ${p1.mount?.id ?? "none"}`);
  if (hud.found && l1?.mounted && l1?.id === animalId) {
    check((await panelOps()).some((o) => o.startsWith("dismount:")), "1. after the HUD's button the panel shows Dismount (code reads the system's link)", await panelOps());
    const d1 = await inPlayer(async ({ id, S }) => { const td = canvas.scene.tokens.find((t) => t.actorId === id && !t.hidden); await td.move([{ x: td.x, y: td.y + S }], { method: "dragging" }); return "moved"; }, { id: C.id, S });
    const p1b = await waitFor(async () => { const p = await pair("yard"); return p.rider?.y === p1.rider.y + S && seated(p) ? p : null; }, 10000) ?? await pair("yard");
    check(p1b.rider?.y === p1.rider.y + S && seated(p1b), "1. a mount linked by the HUD's button follows its rider's drag too", { d1, p1b });
  } else {
    info("1. the HUD's button did not link the copy on the horse: the probe's facts are above; the panel mounts it again");
    info(`1. Mount: ${await pressPanel("mount", animalId)}`);
    await waitFor(async () => (await copyLink())?.mounted, 8000);
  }

  // ---------- 4. the DM's NPC rider: a Scene Maker walk by the horse's size; > Do: mount and dismount ----------
  const c4 = await SM({ action: "cast", who: [{ name: "Human", as: RIDER, at: [16, 21], hidden: false, side: "neutral" }] });
  let c4h = await SM({ action: "cast", who: [{ name: "Riding Horse", as: STEED, at: [20, 21], hidden: false, side: "neutral" }] });
  if (!/zz Mount Horse/.test(c4h)) c4h = await SM({ action: "cast", who: [{ name: "Horse", as: STEED, at: [20, 21], hidden: false, side: "neutral" }] });
  info(`4. cast: ${c4.split("\n")[0]} | ${c4h.split("\n")[0]}`);
  const put4 = await inPage(async ({ RIDER, STEED }) => {
    const mt = window.__mt, s = mt.scene("yard"), r = mt.tok(s, RIDER), m = mt.tok(s, STEED);
    if (!r || !m) return { error: `cast missing: rider ${!!r}, horse ${!!m}` };
    await mt.put(m, 9, 10); await mt.put(r, 8, 10);
    await mt.sleep(800);
    return { rider: mt.sq(s.tokens.get(r.id)), horse: mt.sq(s.tokens.get(m.id)), w: m.width, size: m.actor?.system?.details?.size?.value };
  }, { RIDER, STEED });
  info(`4. the NPC pair: ${J(put4)}`);
  check(!put4.error && put4.w >= 2, "4. the NPC's horse is Large (two squares)", put4);
  const r8 = await doLine(`> Do: mount ${C.name} on ${STEED}`);
  check(/^refused/.test(r8) && /Rule Zero|player's character/i.test(r8), "8. > Do: mount for the copy is refused (Rule Zero)", r8);
  const r4 = await doLine(`> Do: mount ${RIDER} on ${STEED}`);
  check(/^ok/.test(r4), "4. > Do: mount the NPC on its horse", r4);
  const npc = () => inPage(({ RIDER, STEED }) => { const mt = window.__mt, s = mt.scene("yard"), r = mt.tok(s, RIDER), m = mt.tok(s, STEED);
    return { r: mt.sq(r), m: mt.sq(m), rx: r.x, ry: r.y, mx: m.x, my: m.y, mounted: !!r.actor?.system?.status?.mount?.mounted, flag: r.flags?.wfrp4e?.mount ?? null, mid: m.id }; }, { RIDER, STEED });
  const n4 = await waitFor(async () => { const n = await npc(); return n.mounted && n.rx === n.mx && n.ry === n.my ? n : null; }, 8000) ?? await npc();
  check(n4.mounted && n4.flag === n4.mid && n4.rx === n4.mx && n4.ry === n4.my, "4. the NPC is on its horse's corner, linked", n4);
  const r4b = await doLine(`> Do: mount ${RIDER} on ${FIRST}'s Riding Horse`);
  check(/^refused|^failed/.test(r4b), "8. an NPC on the copy's own horse is refused", r4b);
  const w4 = await SM({ action: "move", who: RIDER, to: [41, 21] });
  const n4b = await npc();
  check(/stays where it is|Not moved/.test(w4) && n4b.mx === n4.mx && n4b.my === n4.my, "4. a walk through the one-square door is refused by the horse's size; neither token moved", { w4, n4b });
  const w4c = await SM({ action: "move", who: RIDER, to: [17, 27] });
  const n4c = await waitFor(async () => { const n = await npc(); return (n.mx !== n4.mx || n.my !== n4.my) && n.rx === n.mx && n.ry === n.my ? n : null; }, 15000) ?? await npc();
  check(/moved|walked/.test(w4c) && (n4c.mx !== n4.mx || n4c.my !== n4.my) && n4c.rx === n4c.mx && n4c.ry === n4c.my, "4. a walk on its own side: the horse walks and the rider is carried on it", { w4c, n4c });
  const r4d = await doLine(`> Do: dismount ${RIDER}`);
  const n4d = await npc();
  check(/^ok/.test(r4d) && !n4d.mounted && !(n4d.rx === n4d.mx && n4d.ry === n4d.my), "4. > Do: dismount sets the NPC down beside its horse", { r4d, n4d });

  // ---------- 5. Dismount; a new map outdoors, then one indoors ----------
  info(`5. Dismount: ${await pressPanel("dismount", animalId)}`);
  const p5 = await waitFor(async () => { const p = await pair("yard"); return p.rider && !seated(p) ? p : null; }, 8000) ?? await pair("yard");
  const l5 = await copyLink();
  check(!l5?.mounted && touchingNow(p5) && !seated(p5) && !p5.rider.flag, "5. Dismount: the copy on a free square beside the horse, the link not mounted", { l5, p5 });
  check((await animal()).flag?.state === "led", "5. the horse's state is led", (await animal()).flag);
  await inPage(async ({ pc }) => { const mt = window.__mt, s = mt.scene("field"), a = game.actors.get(pc);
    if (!mt.of(s, pc, false)) await s.createEmbeddedDocuments("Token", [(await a.getTokenDocument({ ...mt.px(s, 5, 5), hidden: false }, { parent: s })).toObject()]); return true; }, { pc: C.id });
  const p5f = await waitFor(async () => { const p = await pair("field"); return p.mount ? p : null; }, 15000) ?? await pair("field");
  check(!!p5f.mount && touchingNow(p5f), "5. a new map outdoors: the led horse comes beside the copy", p5f);
  const st5 = (await animal()).flag;
  check(st5?.state === "led" && st5?.lastAt === FIELD, "5. its state led, last seen on the field", st5);
  const d5 = await digestNow();
  await inPage(async ({ pc }) => { const mt = window.__mt, s = mt.scene("cellar"), a = game.actors.get(pc);
    if (!mt.of(s, pc, false)) await s.createEmbeddedDocuments("Token", [(await a.getTokenDocument({ ...mt.px(s, 3, 3), hidden: false }, { parent: s })).toObject()]); return true; }, { pc: C.id });
  const st5c = await waitFor(async () => { const f = (await animal()).flag; return f?.state === "left" ? f : null; }, 15000) ?? (await animal()).flag;
  await sleep(3500);
  const p5c = await pair("cellar");
  check(!p5c.mount, "5. a map indoors: no horse token shows there", p5c);
  check(st5c?.state === "left" && st5c?.place === `outside ${FIELD}`, `5. its state left, "outside ${FIELD}"`, st5c);
  const w5 = await waitFor(() => inPlayer(() => [...game.messages.contents].reverse().slice(0, 10).map((m) => m.content ?? "").find((t) => /waits outside/.test(t)) ?? null), 10000);
  check(!!w5, "5. the player is told in one line", w5);
  const l5d = await newDigest(d5, /went onto a map indoors or underground/);
  check(!!l5d, "5. the DM's digest says where it waits", l5d);
  await inPage(async ({ pc }) => { const mt = window.__mt, s = mt.scene("lane"), a = game.actors.get(pc);
    if (!mt.of(s, pc, false)) await s.createEmbeddedDocuments("Token", [(await a.getTokenDocument({ ...mt.px(s, 6, 6), hidden: false }, { parent: s })).toObject()]); return true; }, { pc: C.id });
  const p5l = await waitFor(async () => { const p = await pair("lane"); return p.mount ? p : null; }, 15000) ?? await pair("lane");
  const st5l = (await animal()).flag;
  check(!!p5l.mount && touchingNow(p5l) && st5l?.state === "led", "5. the next map outdoors: the horse that waited outside is beside the copy again, led (as the player's line said)", { p5l, st5l });
  info(`5. Lead again (back on the yard): ${await pressPanel("lead", animalId)}`);
  await waitFor(async () => (await animal()).flag?.state === "led", 8000);

  // ---------- 6. a day's care at dawn ----------
  const tableHere = (await ev(STATE)).table === "Claude";
  const pass = async (why) => { await helper({ action: "food", op: "fed", who: "all", why }); return helper({ action: "pass", hours: 24 }, 180000); };
  info(`6. food on: ${(await helper({ action: "food", op: "on", why: "the mounts PC step" })).split("\n")[0]}`);
  info(`6. care nobody: ${await pressPanel("care", animalId, { carer: "nobody" })}`);
  await ev(`(MalusTests.forced = [{ roll: 99 }], true)`);   // the dawn's walk runs in this login, where the DM Helper's pass runs
  const f6a = await animal();
  const p6a = await pass("the mounts PC step, day 1");
  const line6a = p6a.split("\n").find((l) => l.includes(f6a.name) && /Endurance/.test(l)) ?? null;
  check(!!line6a, "6. nobody caring: the horse's Endurance test is rolled in the open at dawn", line6a ?? p6a.slice(0, 600));
  if (/failed its Endurance test, Fatigued/.test(line6a ?? "")) check((await animal()).fatigued > f6a.fatigued, "6. a forced failure: Fatigued on its sheet", { line6a, fatigued: (await animal()).fatigued });
  else fail("6. the forced 99 failed its Endurance test, Fatigued", { line6a, rolledIn: tableHere ? "this login" : "another window?" });
  await ev("(MalusTests.forced = [], true)");
  const has = await inPage((id) => game.actors.get(id).items.some((i) => i.type === "skill" && i.name === "Animal Care" && Number(i.system?.advances?.value ?? 0) > 0), C.id);
  if (!has) {
    const got = await inPage(async (id) => {
      const pack = game.packs.get("wfrp4e-core.items");
      const e = (await pack.getIndex()).find((i) => i.name === "Animal Care");
      if (!e) return "no Animal Care in the Core items";
      const d = (await pack.getDocument(e._id)).toObject();
      d.system.advances = { ...(d.system.advances ?? {}), value: 5 };
      await game.actors.get(id).createEmbeddedDocuments("Item", [d]);
      return "added (the sandbox reset puts the sheet back)";
    }, C.id);
    info(`6. Animal Care for the copy: ${got}`);
  }
  info(`6. care owner: ${await pressPanel("care", animalId, { carer: "owner" })}`);
  const p6b = await pass("the mounts PC step, day 2");
  const line6b = p6b.split("\n").filter((l) => l.includes(f6a.name) && /Endurance|Animal Care/.test(l));
  check(!line6b.length, "6. a carer with Animal Care on an easy day: no test", line6b.length ? line6b : "none");
  info(`6. care hard: ${(await helper({ action: "food", op: "care", hard: "challenging", why: "the mounts PC step" })).slice(0, 120)}`);
  const p6c = await pass("the mounts PC step, day 3");
  const line6c = p6c.split("\n").find((l) => /owes an Animal Care test/.test(l)) ?? null;
  check(!!line6c, "6. the going hard: the copy owes an Animal Care test", line6c ?? p6c.slice(0, 600));
  const owed6 = await waitFor(() => inPlayer((id) => (MalusTests.owedFor(game.actors.get(id)) ?? []).filter((e) => e.asker === "mountCare").map((e) => e.id), C.id).then((x) => x?.length ? x : null), 10000);
  check(!!owed6?.length, "6. the owed test is in the player's window", owed6);
  await inPage(async (id) => { for (const e of MalusTests.owedFor(game.actors.get(id)).filter((e) => e.asker === "mountCare")) await MalusTests.dropOwed({ id: e.id }); return true; }, C.id);
  await helper({ action: "food", op: "care", hard: "off" });
  info(`6. food off: ${(await helper({ action: "food", op: "off", why: "the mounts PC step" })).split("\n")[0]}`);

  // ---------- 7. a journey: Stages halved by who rides; a canter pushed ----------
  await inPage((id) => game.actors.get(id).hasCondition?.("fatigued") ? game.actors.get(id).removeCondition("fatigued", 9) : null, animalId).catch(() => null);
  info(`7. Mount: ${await pressPanel("mount", animalId)}`);
  await waitFor(async () => (await copyLink())?.mounted, 8000);
  const a7 = await animal();
  info(`7. the horse: Move ${a7.move}, TB ${a7.tb}, size ${a7.size}`);
  const t7 = await helper({ action: "travel", stages: 2, days: 2, actors: [C.name] });
  check(/halved for everyone riding/.test(t7), "7. travel Stages with the copy riding at Move 6 or more: halved without mounted", t7.split("\n")[0]);
  // two hours past the canter's limit (half TB): pushed hour 1 fails (Fatigued twice and a mishap), pushed hour 2 passes
  // (Fatigued 3, not past the horse's TB: no collapse)
  const limit = E.paceLimit("canter", a7.tb, 0);
  await ev(`(MalusTests.forced = [{ roll: 99 }, { roll: 5 }], true)`);
  const t7b = await helper({ action: "travel", pace: "canter", hours: limit + 2, actors: [C.name], ...(tack?.range ? { mishap_roll: tack.range[0] } : {}) });
  info(`7. canter ${limit + 2} h:\n${t7b}`);
  check(new RegExp(`keeps a canter ${limit} h`).test(t7b), `7. a TB ${a7.tb} horse keeps a canter ${limit} h (half its TB)`, t7b.split("\n")[1]);
  check(/hour 1: Fatigued, Endurance failed, another Fatigued and a Riding Mishap/.test(t7b), "7. a pushed hour: Fatigued, a forced failure draws the Riding Mishap table", t7b);
  check(/hour 2: Fatigued, Endurance passed/.test(t7b) && !/collapses/.test(t7b), "7. the next hour passed: Fatigued, no collapse", t7b);
  if (tack) check(/owes a Difficult \(-10\) Ride test/.test(t7b), `7. ${tack.text}: the rider owes a Ride test`, t7b);
  await ev("(MalusTests.forced = [], true)");
  await inPage(async (id) => { for (const e of MalusTests.owedFor(game.actors.get(id)).filter((e) => e.asker === "mountMishap")) await MalusTests.dropOwed({ id: e.id }); return true; }, C.id);
  check((await animal()).fatigued >= 2, "7. the horse is Fatigued on its sheet", (await animal()).fatigued);
  if ((await copyLink())?.mounted) info(`7. Dismount: ${await pressPanel("dismount", animalId)}`);

  // ---------- 9. selling the horse ----------
  const d9 = await digestNow();
  const s9 = await helper({ action: "shop", op: "sale", from: C.name, item: "Riding Horse", price: "10gc" });
  check(/Sell card: .* for 10 GC/.test(s9), "9. shop sale of the horse's item: the Sell card", s9);
  const sale = await waitFor(() => inPlayer(() => { const m = [...game.messages.contents].reverse().find((x) => x.flags?.["malus-narrator"]?.saleCard); return m ? m.id : null; }), 15000);
  info(`9. Sell: ${sale ? await inPlayer((id) => { const b = document.querySelector(`[data-message-id="${id}"] button[data-malus-sale]`); if (!b) return "no button"; b.click(); return "clicked"; }, sale) : "no card"}`);
  const a9 = await waitFor(async () => { const a = await animal(); return a?.bin ? a : null; }, 20000) ?? await animal();
  check(!!a9?.bin && /^\(bin\) /.test(a9.name) && a9.folder === "Build bin", "9. after Sell the horse's sheet is in the Build bin (never deleted)", a9);
  const l9 = await copyLink();
  check(l9?.id !== animalId, "9. the copy's link to it is cleared", l9);
  const p9 = await pair("yard");
  check(!p9.mount, "9. its token is put away", p9);
  check(!!(await newDigest(d9, /is sold: .* Build bin/)), "9. the DM's digest says so");
} catch (e) {
  fail("the run stopped", String(e?.stack ?? e).slice(0, 600));
} finally {
  await ev("(MalusTests.forced = [], true)").catch(() => {});
  await closePlayer();
  if (!KEEP) {
    const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 180000).catch((e) => `failed: ${e.message}`);
    info(`sandbox reset: ${rs.split("\n").slice(0, 3).join(" | ")}`);
  }
  if (prevScene && prevScene.id !== (await ev(STATE)).active?.id) {
    await inPage(async (id) => { await game.scenes.get(id)?.activate(); return true; }, prevScene.id).catch(() => null);
    info(`the table is back on ${prevScene.name}`);
  }
  if (!KEEP) for (const l of await inPage(cleanup, { by: "mounts test (#111)" })) info(`clean-up: ${l}`);
}

// ---------- 9. nothing reached the campaign's PCs ----------
const after = await campaign();
check(J(after) === J(before), "9. the campaign PCs' sheets, purses and mount links are as they were", { before, after });
info("9. the Sandbox check macro: node dm-kit/build-test/sandbox/test-check.mjs (its travel pace and food care lines)");
finish();
