// Driven vehicles #131, Build 1 (brief project-files/briefs/driven-vehicles.md, "Build 1's PC step"): carts, wagons, coaches,
// a handcart and a chair, the real test in Foundry, for the PC step. Run from the clone's top folder with Foundry up, no
// player in the game and no music, after the push is deployed (tools/deploy.ps1: scene-maker.js, dm-helper.js), every GM
// window reloaded (reload-gm.mjs --if-stale) and the bridge restarted (node
// dm-kit/build-test/resume-rule/restart-bridge.mjs: pages.py learned the vehicle event, do_lines.py the harness lines):
//   node dm-kit/build-test/mounts/test-skycraft.mjs               check 1, on its own: skycraft still pass after aboard.js
//   node dm-kit/build-test/vehicles/test-vehicles.mjs             checks 2 to 10, then the sandbox reset and the bin
//   node dm-kit/build-test/vehicles/test-vehicles.mjs --pictures  only fetches Forgotten Adventures' free carts and wagons into
//                                                                Data\assets (fa-fetch-dungeon.py --only), lists them, and
//                                                                names its free boats for Build 3 (--find, nothing fetched)
//   node dm-kit/build-test/vehicles/test-vehicles.mjs --look      only how they are drawn: each of the nine on the field, turned
//                                                                all four ways, measured against its squares, with
//                                                                screenshots for a person (about two minutes, no player window)
//   node dm-kit/build-test/vehicles/test-vehicles.mjs --keep      as the first, leaving the scenes and the copies as they end
//   node dm-kit/build-test/vehicles/test-vehicles.mjs --cleanup   bins the test's scenes and what it bought (nothing deleted)
// It backs the world up first and works in the sandbox only: four scenes of its own (flag world.vehiclesTest), a field, a
// lane and a road outdoors, a cellar; two sandbox copies, each played from its own headless Edge window logged in as its
// player: D, given Drive for the test in their own window, and H, whose Drive is taken to no advances (the sandbox reset
// puts both sheets back). D buys a Light Wagon and two Draught Horses by the market cards and their own Pay, hitches,
// drives, loads; H rides along, and drives untrained. The DM's Handcart, Chair and Coach are cast. The dice are forced
// where a roll decides a check. The tests keep their lines to themselves (quiet), so no DM turn is spent on them. The
// campaign's PCs are compared before and after. Prints PASS / FAIL / INFO lines; exits 1 on a FAIL.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { F, sleep, fail, info, check, finish, ev, inPage, reloadClaude } from "../fight-engine/fight-lib.mjs";
import { playerWindow } from "./player-window.mjs";
import { cdp } from "../effects/fx-lib.mjs";
import { findGamePage } from "../../../tools/claude-login.mjs";

const MODULE = path.resolve("dm-kit/voice/foundry-module/malus-narrator");
const V = await import(pathToFileURL(path.join(MODULE, "vehicle-drive.js")).href);
const AE = await import(pathToFileURL(path.join(MODULE, "aboard-engine.js")).href);
const argv = process.argv.slice(2);
const KEEP = argv.includes("--keep"), CLEANUP = argv.includes("--cleanup"), PICTURES = argv.includes("--pictures"), LOOK = argv.includes("--look");
const BRIDGE = "http://127.0.0.1:30777", MODE = "tutorial";
const S = 100, COLS = 60, ROWS = 40;                          // the field: 60 by 40 squares of 2 yards
const DROVER = "zz Test Drover", RIDER1 = "zz Test Rider", CART = "zz Test Handcart", CHAIR = "zz Test Chair", COACH = "zz Test Coach";
const BARREL = "zz Test Barrel";
const LOADED = `globalThis.MalusVehicle?.build === ${JSON.stringify(V.BUILD)} && !!globalThis.MalusVehicle.road && globalThis.MalusFight?.build === ${JSON.stringify(F.BUILD)}`;
const J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
const first = AE.first;

if (PICTURES) {
  const py = path.resolve("dm-kit/foundry/fa-fetch-dungeon.py");
  const r = spawnSync("python", ["-I", py, "--only", "carts, wagons"], { encoding: "utf8", timeout: 540000 });
  console.log(`${r.stdout ?? ""}${r.stderr ?? ""}`);
  check(r.status === 0 && !/FAILED/.test(r.stdout ?? ""), "the free carts, wagons and coaches are in Data\\assets\\fa-free", r.error?.message ?? `exit ${r.status}`);
  const b = spawnSync("python", ["-I", py, "--find", "(^|[/_])(boats?|ships?|barges?|canoes?|rafts?|dinghy|rowboats?)([/_]|$)"], { encoding: "utf8", timeout: 180000 });
  info(`the free boats, for Build 3:\n${`${b.stdout ?? ""}${b.stderr ?? ""}`.split("\n").slice(0, 120).join("\n")}`);
  finish();
}

// ---------- talking to the table ----------
async function post(p, body) {
  const r = await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
async function waitFor(fn, ms = 20000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch { /* asked again */ } await sleep(step); }
  return v;
}
const helper = (args, ms = 120000) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { ...args, space: "sandbox" }, ms);
const SM = (args) => inPage(async (args) => String(await game.macros.getName("Scene Maker").execute({ args })), { space: "sandbox", ...args });
const doLine = async (line) => { const r = await post("/do", { mode: MODE, lines: [line] }); return r?.results?.[0]?.result ?? `no result: ${J(r).slice(0, 200)}`; };
const digest = async () => { try { return (await post("/digest", { mode: MODE, clear: false })).digest ?? ""; } catch (e) { return `error: ${e}`; } };
const clearDigest = () => post("/digest", { mode: MODE, clear: true }).catch((e) => info(`the sandbox's digest was not cleared: ${e.message}`));
const digestNow = async () => Object.assign(new Set((await digest()).split("\n")), { at: Date.now() });
// a line that came into the DM's digest since `before`, with these words in it; else, when a reply of the DM's took the
// digest first or the table's covered window sent it late, the same line in that window's own log of what it told the DM
const newDigest = async (before, words, ms = 60000) => {
  const has = (l) => [].concat(words).every((w) => (w instanceof RegExp ? w.test(l) : l.includes(w)));
  const line = await waitFor(async () => (await digest()).split("\n").find((l) => !before.has(l) && has(l)) ?? null, ms, 1000);
  if (line) return line;
  const log = (await ev(`MalusTests.ask("state")`, 20000).catch(() => null))?.log ?? [];
  const told = log.filter((x) => x.at >= before.at).map((x) => String(x.what)).find((x) => /^aboard told /.test(x) && has(x)) ?? null;
  info(`   not in the digest within ${ms / 1000} s; the table's log of what it told the DM: ${told ?? "not there either"}`);
  return told;
};
const quiet = async (on) => { await ev(`MalusFight.ask("quiet", ${!!on})`, 15000); await ev(`MalusTests.ask("quiet", ${!!on})`, 15000); };
// a line the table's window made of an owed test's result (kept there while the tests are quiet)
const tableLine = (t0, re, ms = 45000) => waitFor(async () => ((await ev(`MalusTests.ask("state")`, 20000)).lines ?? []).filter((x) => x.at >= t0).map((x) => String(x.text)).find((x) => re.test(x)) ?? null, ms, 1500);
const forceHere = (rolls) => ev(`(MalusTests.forced = ${J(rolls)}, true)`);                    // the DM Helper's own rolls, in this login
const forceTable = (rolls) => ev(`MalusTests.ask("force", ${J(rolls)})`, 15000);                // rolls the table's window makes: numbers

// ---------- in the Claude login's page ----------
function install() {
  const vt = (window.__vt = window.__vt ?? {});
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // what the watcher for two tokens on one square tells, from the table's window (stack.js say)
  if (!vt.aside) { vt.aside = []; game.socket.on("module.malus-narrator", (m) => { if (m?.stackSaid) vt.aside.push(m.stackSaid); }); }
  Object.assign(vt, {
    sleep: wait,
    scene: (key) => game.scenes.find((s) => s.getFlag("world", "vehiclesTest") === key && !s.getFlag("world", "buildBin")) ?? null,
    px(s, c, r) { const d = s.dimensions; return { x: Math.round(d.sceneX + c * d.size), y: Math.round(d.sceneY + r * d.size) }; },
    live: (t) => !!t && !t.hidden && !t.flags?.world?.malusState?.gone,
    of: (s, actorId) => s?.tokens.find((t) => t.actorId === actorId && vt.live(t)) ?? null,
    tok: (s, name) => s?.tokens.find((t) => t.name === name && vt.live(t)) ?? null,
    // where it stands by its stored place: this headless window draws a move late
    box: (t) => (t ? { id: t.id, name: t.name, x: t._source.x, y: t._source.y, w: t._source.width * 100, h: t._source.height * 100, rotation: t._source.rotation, aboard: t.flags?.world?.malusAboard ?? null, team: t.flags?.world?.malusTeam ?? null } : null),
    // a token set down on a square, in code's own name
    async put(t, c, r) { await t.update({ ...vt.px(t.parent, c, r) }, { malusStack: true, malusMount: true, malusAboard: true, animate: false }); await wait(600); return vt.box(t.parent.tokens.get(t.id)); },
    // a vehicle with everything that goes with it, as the code sees it
    look(s, id) {
      const v = s?.tokens.get(id), M = globalThis.MalusVehicle;
      if (!v) return null;
      return { v: vt.box(v), face: M.faceOf(v), paces: M.pacesOf(v), load: M.loadOf(v), driver: globalThis.MalusAboard.driver(v)?.id ?? null,
        team: M.teamOf(v).map(vt.box), hands: M.handsOf(v).map(vt.box), people: globalThis.MalusAboard.people(v).map(vt.box) };
    },
    async binActor(a, by) {
      const af = game.folders.find((f) => f.type === "Actor" && f.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Actor" }));
      const name = a.name;
      await a.update({ name: `(bin) ${name}`, folder: af.id, "flags.world.buildBin": { name, folder: a.folder?.id ?? null, by, at: new Date().toISOString().slice(0, 10) } });
      return name;
    },
  });
  return true;
}
const STATE = `(() => ({ world: game.world?.id ?? null, ready: !!game.ready, gm: !!game.user?.isGM,
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  table: (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.name ?? null,
  loaded: ${LOADED}, vehicles: globalThis.MalusVehicle?.build ?? null, fights: globalThis.MalusFight?.build ?? null,
  active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null }))()`;

// bins the test's scenes, and the wagon and the horses it bought (never deleted; the cast sheets stay for the next cast):
// only what carries the test's own flag, never another wagon or horse in the sandbox
async function cleanup({ by }) {
  const out = [], at = new Date().toISOString().slice(0, 10);
  const folder = game.folders.find((f) => f.type === "Scene" && f.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Scene" }));
  for (const s of game.scenes.filter((x) => x.getFlag("world", "vehiclesTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    await s.update({ name: `(bin) ${s.name}`, folder: folder.id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
    out.push(`binned scene "${s.name}" (with its ${s.tokens.size} token(s))`);
  }
  for (const a of game.actors.filter((x) => x.getFlag("world", "vehiclesTest") === "bought" && x.getFlag("world", "sandbox") && !x.getFlag("world", "buildBin"))) out.push(`binned "${await window.__vt.binActor(a, by)}", bought in the test`);
  return out.length ? out : ["nothing to bin"];
}

async function setup({ COLS, ROWS }) {
  const vt = window.__vt;
  const make = async (key, name, cols, rows, more = {}) => vt.scene(key) ?? Scene.create({ name, width: cols * 100, height: rows * 100, padding: 0, backgroundColor: "#6f7a52", tokenVision: false, navigation: false,
    grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 2, units: "yd" }, flags: { world: { tutorial: true, vehiclesTest: key, ...more } } });
  const field = await make("field", "zz Vehicles test field", COLS, ROWS);
  await make("lane", "zz Vehicles test lane", 30, 20);
  await make("cellar", "zz Vehicles test cellar", 14, 10, { sceneMaker: { place: "zz Vehicles test cellar", indoor: true, underground: true } });
  await make("road", "zz Vehicles test road", 30, 20);
  if (!field.active) {
    await field.activate();
    for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await vt.sleep(250);
    await vt.sleep(2000);
  }
  if (game.paused) await game.togglePause(false, { broadcast: true });
  const playerOf = (a) => game.users.find((u) => !u.isGM && a.testUserPermission(u, "OWNER"))?.name ?? null;
  const copies = game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "buildBin") && playerOf(a));
  const D = copies[0], H = copies.find((a) => playerOf(a) !== playerOf(D ?? a));
  if (!D || !H) return { error: `need two sandbox copies owned by two players (there are: ${copies.map((a) => `${a.name}, ${playerOf(a)}`).join("; ") || "none"})` };
  const place = async (a, c, r) => {
    let t = field.tokens.find((x) => x.actorId === a.id);
    if (!t) [t] = await field.createEmbeddedDocuments("Token", [(await a.getTokenDocument({ ...vt.px(field, c, r), hidden: false }, { parent: field })).toObject()]);
    else { await t.update({ hidden: false, elevation: 0, "flags.world.-=malusAboard": null, "flags.world.-=malusTeam": null }, { malusMount: true, malusAboard: true }); await vt.put(t, c, r); }
    return { id: a.id, name: a.name, player: playerOf(a), token: t.id };
  };
  return { field: field.id, D: await place(D, 6, 20), H: await place(H, 6, 26) };
}

// =====================================================================================================================
const s0 = await ev(STATE);
if (s0.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (!s0.gm) { console.log("FAIL the hidden Claude login is not a Gamemaster here"); process.exit(1); }
if (s0.players.length) { console.log(`FAIL players are in the game (${s0.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
await inPage(install);
if (CLEANUP) {
  for (const l of await inPage(cleanup, { by: "vehicles test (#131)" })) info(`clean-up: ${l}`);
  finish();
}
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
  info(`backup: ${bk?.path} (${bk?.files} files)`);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
let here = s0;
if (!here.loaded) {
  info(`this login runs vehicles ${here.vehicles ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  await inPage(install);
  here = await ev(STATE);
}
check(here.loaded, `0. this login runs ${V.BUILD}`, here);
if (!here.loaded) finish();
const tableFights = (await ev(`MalusFight.ask("state")`, 15000).catch(() => null))?.build ?? null;
check(tableFights === F.BUILD, "0. and so does the table's window, which does what the players press (reload it if not)", tableFights);
if (tableFights !== F.BUILD) finish();
const prevScene = s0.active;
info(`the table's window: ${s0.table ?? "none"}`);
const campaign = () => inPage(() => game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "buildBin"))
  .map((a) => JSON.stringify({ name: a.name, items: a.items.size, wounds: a.system?.status?.wounds?.value, coin: a.items.filter((i) => i.type === "money").map((i) => i.system?.quantity?.value).join(",") })));
const before = await campaign();
const set = await inPage(setup, { COLS, ROWS });
if (set.error) { fail("set-up", set.error); finish(); }
const { D, H } = set, DN = first(D.name), HN = first(H.name), startedAt = Date.now();
info(`D, who drives: ${D.name}, played by ${D.player}; H, who rides along: ${H.name}, played by ${H.player}`);

// ---------- reading the map, and the boxes a check compares ----------
const tok = (id) => inPage(({ id }) => window.__vt.box(window.__vt.scene("field")?.tokens.get(id)), { id });
const named = (name) => inPage(({ name }) => window.__vt.box(window.__vt.tok(window.__vt.scene("field"), name)), { name });
const look = (id, key = "field") => inPage(({ id, key }) => window.__vt.look(window.__vt.scene(key), id), { id, key });
const put = (id, c, r) => inPage(async ({ id, c, r }) => window.__vt.put(window.__vt.scene("field").tokens.get(id), c, r), { id, c, r });
const at = (c, r) => [Math.round((c / COLS) * 1000) / 10, Math.round((r / ROWS) * 1000) / 10];       // the Scene Maker's percent
const sq = (b) => [Math.round(b.x / S), Math.round(b.y / S)];
const same = (a, b) => !!a && !!b && ["x", "y", "w", "h"].every((k) => Math.abs(a[k] - b[k]) < 1);
const within = (a, b) => a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.w <= b.x + b.w + 1 && a.y + a.h <= b.y + b.h + 1;
// its team in front as the rules place it, one square wide each; everyone aboard inside its box, on the seat they had
const inFront = (l) => { const places = V.teamPlaces({ box: l.v, face: l.face, count: l.team.length, S }); return l.team.length > 0 && l.team.every((t, i) => same(t, places[i])); };
const seated = (l, n) => l.people.length === n && l.people.every((p) => within(p, l.v) && Math.abs(p.x - l.v.x - p.aboard.dx) < 1 && Math.abs(p.y - l.v.y - p.aboard.dy) < 1);
// a vehicle once it has stopped: two looks alike, a second and a half apart
const still = async (id, ms = 25000) => {
  let a = await look(id);
  for (const end = Date.now() + ms; Date.now() < end;) { await sleep(1500); const b = await look(id); if (J(a) === J(b)) return b; a = b; }
  return a;
};
// a vehicle's token dragged this many squares by someone's own window -> how it stands then
const drive = async (W, id, dc, dr, token = null) => { const t = await tok(token ?? id), said = await W.drag(token ?? id, t.x + dc * S, t.y + dr * S); const l = await still(id); info(`   ${W.name} dragged ${token ? "their own token" : l.v.name} ${dc}, ${dr}: ${said}; it stands at ${sq(l.v)} facing ${l.face}`); return l; };
const moved = (a, b) => [Math.round((b.v.x - a.v.x) / S), Math.round((b.v.y - a.v.y) / S)];
const middle = (b) => [b.x + b.w / 2, b.y + b.h / 2];
// the squares behind a vehicle (two), and a token's place along its left and its right side: clear of where a team goes
const behind = (l) => { const [c, r] = sq(l.v), w = l.v.w / S, h = l.v.h / S; return { n: [[c, r + h], [c + 1, r + h]], s: [[c, r - 1], [c + 1, r - 1]], e: [[c - 1, r], [c - 1, r + 1]], w: [[c + w, r], [c + w, r + 1]] }[l.face]; };
const flanks = (l, t) => { const [c, r] = sq(l.v), w = l.v.w / S, h = l.v.h / S, tw = t.w / S, th = t.h / S; return ["n", "s"].includes(l.face) ? [[c - tw, r], [c + w, r]] : [[c, r - th], [c, r + h]]; };
const turnOfArt = (face) => { const v = V.vehicleOf("Light Wagon"); return V.artFor(v, face, V.pictureOf(v)).rotation; };
// what is left of a Round for someone on the map, as the move limit counts it
const roundOf = (id) => inPage(({ id }) => { const t = window.__vt.scene("field").tokens.get(id); return MalusMoveLimit.state(t); }, { id });
const startFight = (ids) => inPage(async ({ ids }) => {
  const s = window.__vt.scene("field");
  if (globalThis.MalusRounds) MalusRounds.hold = true;
  for (const c of game.combats.filter((c) => c.scene?.id === s.id && c.getFlag("world", "fightTest"))) await c.delete();
  for (const id of ids) await s.tokens.get(id).clearMovementHistory?.();   // where the test set them down is no walk of theirs
  const c = await Combat.create({ scene: s.id, active: true, flags: { world: { fightTest: true } } });
  await c.createEmbeddedDocuments("Combatant", ids.map((id, i) => ({ tokenId: id, sceneId: s.id, actorId: s.tokens.get(id).actorId, initiative: 50 - i })));
  await c.startCombat();
  await window.__vt.sleep(1000);
  return c.combatant?.name ?? null;
}, { ids });
// the tracker stepped forward, as "> Combat: next" steps it, to that token's next Turn
const nextTurnOf = (id) => inPage(async ({ id }) => {
  const c = game.combats.find((x) => x.getFlag("world", "fightTest") && x.started);
  let n = 0;
  do { await c.nextTurn(); await window.__vt.sleep(800); n++; } while (c.combatant?.tokenId !== id && n <= c.turns.length + 1);
  return { round: c.round, who: c.combatant?.name ?? null };
}, { id }, 60000);
const endFight = () => inPage(async () => { for (const c of game.combats.filter((c) => c.getFlag("world", "fightTest"))) await c.delete(); if (globalThis.MalusRounds) MalusRounds.hold = false; return true; });
const goodsOn = (id) => inPage(({ id }) => window.__vt.scene("field").tokens.get(id).actor.items.filter((i) => i.system?.quantity).map((i) => ({ id: i.id, name: i.name, n: Number(i.system.quantity.value) })), { id });
const PD = playerWindow(9347, LOADED), PH = playerWindow(9348, LOADED);
const dropOwed = () => inPage(async ({ ids }) => { const out = []; for (const id of ids) for (const e of MalusTests.owedFor(game.actors.get(id)).filter((e) => /^vehicle_/.test(e.asker ?? ""))) { await MalusTests.dropOwed({ id: e.id }); out.push(e.asker); } return out; }, { ids: [D.id, H.id] });
// the last test rolled on someone's sheet
const lastTest = (id) => inPage(({ id }) => { const m = [...game.messages.contents].reverse().find((x) => x.system?.test?.result && (x.system.test.actor?.id ?? x.speaker?.actor) === id); const r = m?.system.test.result; return r ? { roll: Number(r.roll), target: Number(r.target), sl: Number(r.SL), name: m.system.test.item?.name ?? null } : null; }, { id });
const drivePct = (id) => inPage(({ id }) => { const i = game.actors.get(id).itemTypes.skill.find((x) => /^drive\b/i.test(x.name)); return i ? { adv: Number(i.system.advances.value), total: Number(i.system.total?.value) } : null; }, { id });
const purse = (id) => inPage(({ id }) => game.actors.get(id).items.filter((i) => i.type === "money").reduce((s, i) => s + Number(i.system?.coinValue?.value ?? 0) * Number(i.system?.quantity?.value ?? 0), 0), { id });
const wagonSheet = () => inPage(({ id, t0 }) => { const a = game.actors.find((a) => a.getFlag("world", "malusVehicle")?.owner === id && (a.getFlag("world", "malusVehicle")?.made ?? 0) >= t0);
  return a ? { id: a.id, name: a.name, img: a.img, folder: a.folder?.name ?? null, bin: !!a.getFlag("world", "buildBin"), sandbox: !!a.getFlag("world", "sandbox"), flag: a.getFlag("world", "malusVehicle"), size: a.system.details?.size?.value ?? null,
    carries: a.system.status?.carries ?? null, enc: a.system.status?.encumbrance ?? null, wounds: { value: Number(a.system.status.wounds.value), max: Number(a.system.status.wounds.max) }, roles: a.items.filter((i) => i.type === "vehicleRole").map((i) => i.name),
    owners: game.users.filter((u) => !u.isGM && a.testUserPermission(u, "OWNER")).map((u) => u.name) } : null; }, { id: D.id, t0: startedAt });
const beasts = () => inPage(({ id, t0 }) => game.actors.filter((a) => a.getFlag("world", "malusMount")?.owner === id && (a.getFlag("world", "malusMount")?.made ?? 0) >= t0 && !a.getFlag("world", "buildBin"))
  .map((a) => ({ id: a.id, name: a.name, move: Number(a.system.details.move.value), flag: a.getFlag("world", "malusMount"), load: a.items.filter((i) => i.flags?.world?.malusHarness).map((i) => Number(i.system.encumbrance.value)),
    fatigued: a.hasCondition?.("fatigued")?.conditionValue ?? 0, wounds: Number(a.system.status.wounds.value) })), { id: D.id, t0: startedAt });
// the pay and item cards of ours in a player's own window since `t`, Pay pressed on each -> their coin in brass pennies
const payCards = async (W, t, n) => {
  const cards = await waitFor(() => W.run(({ t, n }) => { const l = game.messages.contents.filter((m) => m.timestamp >= t - 5000 && (m.flags?.world?.malusOfferCard || m.flags?.world?.malusBill)).map((m) => ({ id: m.id, bp: m.flags.world.malusBill?.bp ?? null })); return l.length >= n ? l : null; }, { t, n }), 20000) ?? [];
  for (const { id } of cards) {
    info(`   Pay: ${await W.run((id) => { const el = document.querySelector(`[data-message-id="${id}"]`), b = el && [...el.querySelectorAll("button, a[data-action], [data-action]")].find((x) => /pay/i.test(`${x.dataset?.action ?? ""} ${x.textContent}`)); if (!b) return "no Pay button"; b.click(); return "clicked"; }, id)}`);
    await sleep(4000);
  }
  return cards.map((c) => c.bp);
};
// a dialog a window opened (the Sea of Claws module's "add roles and tests?" is one)
const dialogs = () => [...(foundry.applications.instances?.values?.() ?? []), ...Object.values(ui.windows ?? {})].filter((a) => /dialog/i.test(a?.constructor?.name ?? "") || /\brole|\bcrew\b/i.test(String(a?.title ?? ""))).map((a) => `${a.constructor.name}: ${a.title ?? ""}`);

// ---------- how they are drawn (--look) ----------
// one vehicle's picture as this window draws it: its size in pixels and scale, the point of it on the token's middle, its turn
const drawn = (id) => inPage(({ id }) => {
  const t = window.__vt.scene("field").tokens.get(id), m = t?.object?.mesh;
  if (!m?.texture?.valid) return null;
  return { src: t.texture.src, w: m.texture.width * Math.abs(m.scale.x), l: m.texture.height * Math.abs(m.scale.y), anchor: [m.anchor.x, m.anchor.y], turn: m.rotation, at: [m.position.x, m.position.y] };
}, { id });
// what of that is wrong for a vehicle facing this way | null: its body as large as its squares hold, about their middle, and
// its shafts, which point down the picture, to the front
function misdrawn(spec, l, d) {
  if (!d) return "nothing is drawn";
  const pic = V.pictureAt(d.src), body = [(d.w * pic.wide) / S, (d.l * pic.long) / S], full = [body[0] / spec.w, body[1] / spec.l], mid = middle(l.v);
  const down = [-Math.sin(d.turn), Math.cos(d.turn)], front = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[l.face], bad = [];
  if (!pic.at) bad.push("a picture nobody measured");
  if (Math.max(...full) > 1.03 || Math.max(...full) < 0.97) bad.push(`its body is ${body.map((x) => x.toFixed(2)).join(" x ")} squares, not ${spec.w} x ${spec.l}`);
  if (Math.hypot(d.at[0] - mid[0], d.at[1] - mid[1]) > 3 || Math.abs(d.anchor[1] - pic.mid) > 0.01) bad.push("its body is off its squares");
  if (down[0] * front[0] + down[1] * front[1] < 0.99) bad.push("its shafts do not point to the front");
  return bad.length ? `${bad.join("; ")} (${J(d)})` : null;
}
async function looks() {
  const page = (await findGamePage()).page, spots = V.VEHICLES.map((v, i) => ({ v, as: `zz Look ${v.name}`, c: 7 + (i % 5) * 11, r: i < 5 ? 11 : 29 }));
  for (const [party, c, r] of [[D, 1, 38], [H, 3, 38]]) await put(party.token, c, r);
  for (const x of spots) {
    const said = await SM({ action: "cast", who: [{ name: x.v.name, as: x.as, at: at(x.c, x.r), hidden: false, ...(x.v.pull === "animals" ? { team: `${Math.min(4, x.v.max)} Draught Horse` } : {}) }] });
    x.id = (await waitFor(() => named(x.as), 10000))?.id ?? null;
    if (!x.id) { fail(`look: ${x.v.name} is on the field`, said); continue; }
    await inPage(async ({ id }) => { await window.__vt.scene("field").tokens.get(id).actor.setFlag("world", "vehiclesTest", "bought"); return true; }, { id: x.id });   // the clean-up bins its sheet
  }
  await cdp(page, "Page.bringToFront").catch((e) => info(`could not bring the hidden login to the front (${e.message})`));
  await inPage(() => { for (const id of ["interface", "ui-left", "ui-right", "ui-top", "ui-bottom"]) { const el = document.getElementById(id); if (el) el.style.visibility = "hidden"; } canvas.tokens.releaseAll(); return true; });
  for (const face of ["n", "e", "s", "w"]) {
    const there = spots.filter((x) => x.id);
    await inPage(async ({ ids, face }) => { for (const id of ids) await globalThis.MalusVehicle.test.turn(window.__vt.scene("field").id, id, face); return true; }, { ids: there.map((x) => x.id), face });
    await Promise.all(there.map(async (x) => {
      const l = await still(x.id);
      let bad = null;
      await waitFor(async () => { bad = misdrawn(x.v, l, await drawn(x.id)); return !bad; }, 8000);
      check(l.face === face && !bad, `look: ${x.v.name} facing ${face} is drawn true to its squares, front first`, bad ?? l);
    }));
    if (["s", "w"].includes(face)) continue;   // measured, not pictured
    for (const [what, x, y] of [["small-1", 18, 11], ["small-2", 45, 11], ["large-1", 18, 29], ["large-2", 45, 29]]) {
      await inPage(async ({ x, y }) => { await canvas.animatePan({ x: x * 100, y: y * 100, scale: 0.5, duration: 0 }); await window.__vt.sleep(800); return true; }, { x, y });
      try {
        const shot = await cdp(page, "Page.captureScreenshot", { format: "png" }), file = path.join(os.tmpdir(), `malus-vehicles-${what}-${face}.png`);
        fs.writeFileSync(file, Buffer.from(shot.data, "base64"));
        info(`look: a picture of it: ${file}`);
      } catch (e) { info(`look: no screenshot (${e.message})`); }
    }
  }
  await inPage(() => { for (const id of ["interface", "ui-left", "ui-right", "ui-top", "ui-bottom"]) { const el = document.getElementById(id); if (el) el.style.visibility = ""; } return true; });
}
if (LOOK) {
  try { await looks(); } catch (e) { fail("look: the test ran to its end", e.stack ?? String(e)); } finally {
    if (prevScene && prevScene.id !== (await ev(STATE)).active?.id) await inPage(async (id) => { await game.scenes.get(id)?.activate(); return true; }, prevScene.id).catch(() => null);
    if (!KEEP) for (const l of await inPage(cleanup, { by: "vehicles test (#131)" })) info(`clean-up: ${l}`);
  }
  const now = await campaign();
  check(J(now) === J(before), "look: the campaign PCs' sheets, purses and Wounds are as they were", { before, now });
  finish();
}

let wagon = null;   // the bought wagon's token on the field
try {
  await quiet(true);
  await clearDigest();   // an earlier run's same lines there would hide this run's
  // ---------- 2. the probe ----------
  const probe = await inPage(async ({ names, dir }) => {
    const out = { sheets: [], pictures: [], tables: {}, beast: null };
    const pack = game.packs.get("wfrp4e-eis.actors"), idx = pack ? [...await pack.getIndex({ fields: ["type"] })] : [];
    for (const n of names) {
      const e = idx.find((x) => x.type === "vehicle" && x.name === n);
      if (!e) { out.sheets.push({ name: n, missing: true }); continue; }
      const doc = await pack.getDocument(e._id), d = globalThis.MalusVehicle.dress(doc.toObject());
      out.sheets.push({ name: n, carries: Number(doc.system.status?.carries?.value ?? doc.system.status?.carries?.max ?? NaN), wounds: Number(doc.system.status?.wounds?.max), gc: Number(doc.system.details?.price?.gc ?? NaN),
        length: doc.system.details?.length?.value ?? null, squares: `${d.prototypeToken.width}x${d.prototypeToken.height}`, img: d.img.split("/").pop(), role: d.items.filter((i) => i.type === "vehicleRole").map((i) => i.name).join(", ") });
    }
    const browse = (p) => foundry.applications.apps.FilePicker.implementation.browse("data", p);
    const walk = async (p, depth = 0) => {
      const r = await browse(p).catch(() => null);
      for (const f of r?.files ?? []) if (/\.(webp|png|jpg)$/i.test(f)) {
        const im = new Image();
        im.src = f;
        await im.decode().catch(() => null);
        out.pictures.push(`${decodeURIComponent(f).split("Carts_and_Wagons/").pop()} ${im.naturalWidth}x${im.naturalHeight}`);
      }
      if (depth < 3) for (const x of r?.dirs ?? []) await walk(x, depth + 1);
    };
    await walk(dir);
    for (const [k, col] of [["vehiclemishap", null], ["weather", "Summer"]]) { try { out.tables[k] = !!(await game.wfrp4e.tables.findTable(k, col ?? undefined)); } catch (e) { out.tables[k] = String(e.message); } }
    const w = game.wfrp4e.tables.findTable("weather", "Summer") ?? null, fair = [...(w?.results ?? [])].find((r) => /\bfair\b/i.test(`${r.name ?? ""} ${r.description ?? ""} ${r.text ?? ""}`));
    out.fair = fair?.range?.[0] ?? null;
    // what the books' module and the system know that the brief left open: a role's own fields, a vehicle's Size, and what a
    // person of another Size weighs aboard
    const Role = CONFIG.Item.dataModels?.vehicleRole, wagon = idx.find((x) => x.name === "Light Wagon"), sheet = wagon ? await pack.getDocument(wagon._id) : null;
    const up = []; for (let p = sheet?.system ? Object.getPrototypeOf(sheet.system) : null; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) up.push(p);
    const source = (name) => { const p = up.find((x) => Object.hasOwn(x, name)); const f = p ? Object.getOwnPropertyDescriptor(p, name)?.value : null; return typeof f === "function" ? String(f).slice(0, 1500) : null; };
    out.open = { role: Role?.schema?.fields ? Object.fromEntries(Object.entries(Role.schema.fields).map(([k, f]) => [k, f.fields ? Object.keys(f.fields) : f.constructor.name])) : null,
      checkSize: source("checkSize"), encumbrance: source("computeEncumbrance") ?? up.flatMap((p) => Object.getOwnPropertyNames(p)).filter((n) => /enc|passeng|crew/i.test(n)) };
    const items = globalThis.MalusShop?.itemIndex ? await MalusShop.itemIndex() : [];
    const b = items.find((i) => i.name === "Draught Horse");
    out.beast = b ? { name: b.name, bp: b.bp } : null;
    return out;
  }, { names: V.VEHICLES.map((v) => v.name), dir: "assets/fa-free/!Core_Settlements/Vehicles/Carts_and_Wagons" }, 180000);
  for (const s of probe.sheets) info(`2. sheet: ${J(s)}`);
  info(`2. a vehicle's role, its Size and its load, as the system has them: ${J(probe.open)}`);
  info(`2. Forgotten Adventures' pieces on this PC (${probe.pictures.length}):\n${probe.pictures.map((p) => `       ${p}`).join("\n")}`);
  check(probe.sheets.every((s) => !s.missing), "2. the nine Enemy in Shadows vehicle sheets are there by name", probe.sheets.filter((s) => s.missing));
  const priced = probe.sheets.filter((s) => { const v = V.vehicleOf(s.name); return s.gc !== v.gc || !(s.carries > 0) || !(s.wounds > 0) || s.squares !== `${v.w}x${v.l}` || !s.role; });
  check(!priced.length, "2. each has the book's price, Carries and Wounds, and is dressed in its squares with one role", priced);
  check(probe.tables.vehiclemishap === true, "2. the Vehicle Mishaps table is found by its key", probe.tables);
  check(!!probe.beast && probe.fair !== null, "2. the market lists a Draught Horse; the summer weather has its Fair row", { beast: probe.beast, fair: probe.fair });

  await PD.open(D.player);
  await PH.open(H.player);
  info("both players' windows are in");
  const stale = await dropOwed();
  if (stale.length) info(`owed vehicle tests left by an earlier run, dropped: ${stale.join(", ")}`);
  // the skills for the test, each on their own player's sheet from their own window (the reset puts the sheets back); no
  // Experience is spent on them, so the system is told not to ask about it: its dialog held PC run 2 up
  const setDrive = (W, id, n) => W.run(async ({ id, n }) => { const a = game.actors.get(id), i = a.itemTypes.skill.find((x) => /^drive\b/i.test(x.name)); if (!i) return "no Drive on the sheet"; await i.update({ "system.advances.value": n }, { skipExperienceChecks: true }); return `Drive +${n}, ${a.itemTypes.skill.find((x) => x.id === i.id).system.total?.value}`; }, { id, n });
  info(`${DN}: ${await setDrive(PD, D.id, 30)}; ${HN}: ${await setDrive(PH, H.id, 0)}`);
  const driveD = await drivePct(D.id), driveH = await drivePct(H.id);
  check(driveD?.adv === 30 && driveH?.adv === 0, "0. one copy has Drive, the other has none, for the test", { driveD, driveH });

  // ---------- 3. bought, hitched, unhitched ----------
  const dlg = [["this login", (f) => inPage(f)], [D.player, (f) => PD.run(f)], [H.player, (f) => PH.run(f)]], open0 = [];
  for (const [, run] of dlg) open0.push(await run(dialogs));
  check(/^ok/.test(await doLine(`> Do: coin ${D.name}, +100gc, the PC step's wagon money`)), "3. coin for the wagon and its horses");
  await sleep(2000);
  const coin0 = await purse(D.id), d3 = await digestNow(), t3 = Date.now();
  const o3 = await helper({ action: "shop", op: "offer", to: D.name, items: [{ item: "Light Wagon" }, { item: "Draught Horse", qty: 2 }] });
  info(`3. offer: ${o3}`);
  check(o3.includes(`${DN}'s pay card: Light Wagon for 75 GC`) && /card: Draught Horse \(2\)/.test(o3), "3. a pay card for the wagon at 75 GC and one item card for two horses", o3);
  check((await payCards(PD, t3, 2)).length === 2, "3. both cards are in the buyer's own window, and Pay is pressed there");
  const sheet = await waitFor(wagonSheet, 30000), horses = await waitFor(async () => { const l = await beasts(); return l.length >= 2 ? l : null; }, 30000) ?? await beasts();
  if (!sheet || horses.length < 2) throw new Error(`Pay made ${sheet ? "the wagon" : "no wagon"} and ${horses.length} horses`);
  await inPage(async ({ ids }) => { for (const id of ids) await game.actors.get(id).setFlag("world", "vehiclesTest", "bought"); return true; }, { ids: [sheet.id, ...horses.map((h) => h.id)] });
  check(horses.length === 2 && horses[0].name !== horses[1].name, "3. two horses on one card are two animals, each with a name of its own", horses.map((h) => h.name));
  info(`3. the wagon's sheet: ${J(sheet)}`);
  check(sheet.name === V.ownName(D.name, "Light Wagon") && J(sheet.owners) === J([D.player]) && sheet.sandbox && sheet.folder === "Sandbox", "3. the wagon's sheet is its player's own, in the sandbox", sheet);
  check(sheet.img === V.pictureOf(V.vehicleOf("Light Wagon")).img && sheet.roles.length === 1, "3. it kept its own picture and its one role (no ship's picture)", sheet);
  info(`3. its Size on the sheet: ${sheet.size} (the system works it out from the Length, which no book gives; the rules' own odds count it Large)`);
  check(sheet.wounds.max > 0 && sheet.wounds.value === sheet.wounds.max, "3. it is handed over whole", sheet.wounds);
  const coin3 = await purse(D.id);
  check(coin0 - coin3 === 75 * 240 + 2 * (probe.beast?.bp ?? 0), "3. the coin left the purse at the book's prices", { coin0, coin3, horse: probe.beast?.bp });
  check(!!(await newDigest(d3, [`${DN}'s Light Wagon is theirs`, "Enemy in Shadows Companion sheet"])), "3. the DM's digest says so");
  await sleep(3000);
  for (const [i, [who, run]] of dlg.entries()) { const now = (await run(dialogs)).filter((x) => !open0[i].includes(x)); check(!now.length, `3. no dialog opened in ${who} (Sea of Claws asks for roles and tests)`, now); }
  wagon = await waitFor(() => inPage(({ id }) => window.__vt.box(window.__vt.of(window.__vt.scene("field"), id)), { id: sheet.id }), 15000);
  if (!wagon) throw new Error("the wagon has no token on the field");
  check(wagon.w * wagon.h === 6 * S * S, "3. its token takes two squares by three beside the buyer", wagon);
  const W = wagon.id;
  for (const h of horses) info(`3. Lead: ${await PD.press(D.id, "lead", h.id)}`);
  const led = await waitFor(() => inPage(({ ids }) => { const s = window.__vt.scene("field"), l = ids.map((id) => window.__vt.box(window.__vt.of(s, id))); return l.every(Boolean) ? l : null; }, { ids: horses.map((h) => h.id) }), 20000);
  if (!led) throw new Error("the horses were not led onto the field");
  // the wagon on open ground, its owner behind it, a horse on each side of it: nobody stands where the team goes
  await put(W, 8, 20);
  await inPage(async ({ id }) => MalusVehicle.team(window.__vt.scene("field").id, id, []), { id: W });
  let l3 = await still(W);
  await put(D.token, ...behind(l3)[0]);
  for (const [i, h] of led.entries()) await put(h.id, ...flanks(l3, h)[i]);
  const ops3 = await waitFor(async () => { const o = await PD.ops(); return led.every((h) => o.includes(`hitch:${W}:${h.id}`)) ? o : null; }, 15000) ?? await PD.ops();
  check(led.every((h) => ops3.includes(`hitch:${W}:${h.id}`)) && ops3.includes(`getin:${W}`), "3. the panel offers Board, and Hitch for each led horse", ops3);
  for (const h of led) info(`3. Hitch ${h.name}: ${await PD.press(D.id, "hitch", W, { with: h.id })}`);
  await waitFor(async () => (await look(W)).team.length === 2, 15000);
  l3 = await still(W);
  check(l3.team.length === 2 && inFront(l3) && l3.team.every((t) => Math.min(t.w, t.h) === S), "3. both in harness side by side in front, a square wide each", { wagon: l3.v, face: l3.face, team: l3.team });
  check((await beasts()).every((b) => b.flag.state === "hitched" && b.flag.hitchedTo === sheet.id), "3. each horse's sheet says it is hitched, and to what", (await beasts()).map((b) => b.flag));
  // the system writes a sheet's own size to its token at every update of it: not in harness
  await inPage(async ({ id }) => { const a = game.actors.get(id), w = Number(a.system.status.wounds.value); await a.update({ "system.status.wounds.value": w - 1 }); await window.__vt.sleep(1500); await a.update({ "system.status.wounds.value": w }); await window.__vt.sleep(1500); return true; }, { id: horses[1].id });
  check(inFront(await still(W)), "3. a horse whose sheet changes keeps to its square in harness", (await look(W)).team);
  info(`3. Unhitch ${led[1].name}: ${await PD.press(D.id, "unhitch", W, { with: led[1].id })}`);
  const off = await waitFor(async () => { const t = await tok(led[1].id); return !t.team ? t : null; }, 15000) ?? await tok(led[1].id);
  check(!off.team && off.w === led[1].w && off.h === led[1].h, "3. unhitched: its own size again", { was: led[1], now: off });
  const s3 = await drive(PD, W, 0, 3);
  check(same(s3.v, l3.v), "3. with nobody at the reins its owner's drag is refused", (await PD.refused())?.line);
  await put(led[1].id, ...flanks(l3, led[1])[1]);
  info(`3. Hitch it again: ${await PD.press(D.id, "hitch", W, { with: led[1].id })}`);
  await waitFor(async () => (await look(W)).team.length === 2, 15000);

  // ---------- 4. the reins, a passenger, a drag east and north, a gap too narrow ----------
  await put(H.token, ...behind(l3)[1]);
  info(`4. ${DN} boards: ${await PD.press(D.id, "getin", W)}`);
  info(`4. ${DN} takes the reins: ${await PD.press(D.id, "reins", W)}`);
  info(`4. ${HN} boards: ${await PH.press(H.id, "getin", W)}`);
  let l4 = await waitFor(async () => { const l = await look(W); return l.people.length === 2 && l.driver === D.token ? l : null; }, 15000) ?? await look(W);
  check(l4.people.length === 2 && l4.driver === D.token && seated(l4, 2), "4. both are aboard and the first has the reins", l4);
  check(!(await PH.ops()).some((o) => o.startsWith("reins:")), "4. nobody else is offered the reins meanwhile", await PH.ops());
  const seats = l4.people.map((p) => p.id).join();
  const e4 = await drive(PD, W, 5, 0);
  check(e4.face === "e" && e4.v.rotation === turnOfArt("e") && e4.v.w === 3 * S && inFront(e4) && middle(e4.v)[0] - middle(l4.v)[0] >= 4 * S, "4. dragged east: it lies the way it went, and the team swung in front", { from: l4.v, to: e4.v, face: e4.face, team: e4.team });
  check(seated(e4, 2) && e4.people.map((p) => p.id).join() === seats, "4. everyone kept their seat", e4.people);
  const n4 = await drive(PD, W, 0, -4);
  check(n4.face === "n" && n4.v.rotation === turnOfArt("n") && inFront(n4) && seated(n4, 2), "4. then north: the same again", { v: n4.v, face: n4.face, team: n4.team, people: n4.people });
  const own4 = await drive(PD, W, 6, 0, D.token);
  check(own4.face === "e" && inFront(own4) && seated(own4, 2) && middle(own4.v)[0] > middle(n4.v)[0] + 4 * S, "4. the driver's own token dragged off it drives it too", { from: n4.v, to: own4.v });
  info(`4. ${HN}, a passenger, drags it: ${await PH.drag(W, own4.v.x + 2 * S, own4.v.y)}`);
  check(same((await still(W)).v, own4.v), "4. a passenger's player does not move it", (await PH.refused())?.line ?? "Foundry's own ownership stops it");
  // a wall across the way with one square open in it, for a team two abreast
  const wallX = own4.v.x + own4.v.w + 2 * S + 2 * S, gap = own4.v.y;
  await inPage(async ({ x, gap, S }) => { const s = window.__vt.scene("field"); await s.createEmbeddedDocuments("Wall", [{ c: [x, gap - 10 * S, x, gap] }, { c: [x, gap + S, x, gap + 12 * S] }]); await window.__vt.sleep(1000); return s.walls.size; }, { x: wallX, gap, S });
  const g4 = await drive(PD, W, 6, 0), why4 = (await PD.refused())?.line ?? "";
  check(same(g4.v, own4.v) && /no room that way: a wall or some other obstacle is in the way/.test(why4), "4. a gap too narrow for the team is refused, with what is in the way", why4);
  await inPage(async () => { const s = window.__vt.scene("field"); await s.deleteEmbeddedDocuments("Wall", s.walls.map((w) => w.id)); await window.__vt.sleep(1000); return true; });
  info(`4. cast: ${(await SM({ action: "cast", who: [{ name: "Human", as: DROVER, at: at(sq(own4.v)[0] + 9, sq(own4.v)[1] + 0.5), hidden: false }] })).split("\n")[0]}`);
  const man = await waitFor(() => named(DROVER), 10000);
  if (!man) throw new Error("no NPC on the field");
  await put(man.id, sq(own4.v)[0] + 9, sq(own4.v)[1]);
  const m4 = await drive(PD, W, 5, 0), whom = (await PD.refused())?.line ?? "";
  check(same(m4.v, own4.v) && whom.includes(`${DROVER} is in the way`), "4. somebody standing where the team would end is named", whom);
  await put(man.id, 50, 34);

  // ---------- 5. in a fight: what a Walk, a Trot and a Run spend ----------
  await put(W, 6, 12);
  await inPage(async ({ id }) => { await MalusAboard.carry(window.__vt.scene("field").tokens.get(id)); return true; }, { id: W });   // its team and its people after it
  const l5 = await still(W);
  const yd = (squares) => squares * 2, squaresOf = (yards) => Math.floor(yards / 2);
  info(`5. ${V.paceWords(l5.v.name, l5.paces)}; it stands at ${sq(l5.v)} facing ${l5.face}`);
  check(l5.paces.walk > 0 && l5.paces.trot === l5.paces.walk * 1.5 && l5.paces.run === l5.paces.walk * 2, "5. its paces are the slowest horse's: Walk, Trot half as much again, Run double", l5.paces);
  check(l5.face === "e" && inFront(l5) && seated(l5, 2), "5. set down elsewhere by code, its team and its people come with it", l5);
  info(`5. the fight's first Turn: ${await startFight([D.token, H.token, man.id])}`);
  const goes = async (label, squares, words) => {
    const d = await digestNow(), t0 = Date.now(), was = await look(W), now = await drive(PD, W, squares, 0);
    const line = await newDigest(d, [`${DN} drove ${l5.v.name}`, words], 30000);
    check(moved(was, now)[0] === squares && !!line, `5. ${label}: ${yd(squares)} yards, "${words}"`, { moved: moved(was, now), line, refused: (await PD.refused())?.line, limit: (await PD.overLimit())?.line });
    return { t0, now };
  };
  await goes("a Walk leaves the Action", squaresOf(l5.paces.walk), "a Walk: their Move for the Round (table rule)");
  const rides = await roundOf(H.token);
  check(rides?.spent === 0, "5. the passenger's own Move is unspent", rides);
  check(!(await inPage(({ id }) => MalusTests.owedFor(game.actors.get(id)).some((e) => e.asker === "vehicle_drive"), { id: D.id })), "5. a driver with Drive owes no test for a Walk");
  await nextTurnOf(D.token);
  await goes("a Trot leaves it too", squaresOf(l5.paces.trot), "a Trot: their Move for the Round (table rule)");
  await nextTurnOf(D.token);
  const r5 = await goes("a Run spends both", squaresOf(l5.paces.run), "a Run: their Move and Action for the Round (table rule)");
  info(`5. the Run's Drive Test: ${await PD.rollOwed(D.id, "vehicle_drive", 5)}`);
  check(!!(await tableLine(r5.t0, /stays in hand/)), "5. the Run's owed Drive Test passed: it stays in hand");
  await drive(PD, W, 1, 0);
  const lim5 = await PD.overLimit();
  check(moved(r5.now, await look(W))[0] === 0 && /yards/.test(lim5?.line ?? ""), "5. no yard past the Run in the same Round", lim5?.line);
  // the copy with no Drive takes the reins
  info(`5. ${DN} lets go: ${await PD.press(D.id, "letgo", W)}`);
  await waitFor(async () => (await look(W)).driver === null, 10000);
  info(`5. ${HN} takes the reins: ${await PH.press(H.id, "reins", W)}`);
  check(await waitFor(async () => (await look(W)).driver === H.token, 10000) === true, "5. the reins let go of are free for the next");
  await waitFor(() => PH.owns(W), 10000);
  await nextTurnOf(H.token);
  const t5 = Date.now(), b5 = await look(W), a5 = await drive(PH, W, -2, 0);
  check(moved(b5, a5)[0] < 0, "5. the copy with no Drive drives it all the same", { moved: moved(b5, a5), refused: (await PH.refused())?.line });
  info(`5. the untrained driver's test: ${await PH.rollOwed(H.id, "vehicle_drive", 95)}`);
  check(!!(await tableLine(t5, /failed the Drive Test .*driving .* with no training/)), "5. and owes a Drive Test even at a Walk; failed, the DM is told");
  await endFight();
  await dropOwed();
  info(`5. ${HN} lets go: ${await PH.press(H.id, "letgo", W)}`);
  await waitFor(async () => (await look(W)).driver === null, 10000);
  info(`5. ${DN} has the reins again: ${await PD.press(D.id, "reins", W)}`);

  // ---------- 6. the load ----------
  const made6 = await PD.run(async ({ id, name }) => { const [i] = await game.actors.get(id).createEmbeddedDocuments("Item", [{ name, type: "trapping", img: "icons/svg/barrel.svg", system: { quantity: { value: 9 }, encumbrance: { value: 10 } } }]); return i.id; }, { id: D.id, name: BARREL });
  info(`6. cast: ${(await SM({ action: "cast", who: [{ name: "Human", as: RIDER1, at: at(48, 34), hidden: false }] })).split("\n")[0]}`);
  const rider = await waitFor(() => named(RIDER1), 10000);
  const l6a = await still(W);
  await put(man.id, ...behind(l6a)[0]);
  if (rider) await put(rider.id, ...behind(l6a)[1]);
  for (const n of [DROVER, RIDER1]) { const r = await doLine(`> Do: mount ${n} on ${l6a.v.name}`); check(/^ok/.test(r), `6. > Do: mount ${n} on the wagon`, r); }
  info(`6. Load nine barrels: ${await PD.press(D.id, "load", W, { item: made6, amount: "9" })}`);
  const l6 = await waitFor(async () => { const l = await look(W); return l.load.load >= 100 ? l : null; }, 15000) ?? await look(W);
  const want6 = V.loadOf({ goods: 90, people: 4, carries: l6.load.carries });
  check(l6.people.length === 4 && l6.load.carries === 30 && J(l6.load) === J(want6), `6. 90 Enc of goods and four people on Carries 30: ${V.loadWords(want6)}`, l6.load);
  const sys6 = (await wagonSheet())?.enc;
  info(`6. the system's own Encumbrance for it: ${J(sys6)}`);
  check(Number(sys6?.penalty) === -l6.load.penalty, "6. the penalty is the system's own number (it keeps it without the minus)", { system: sys6, ours: l6.load });
  const chat6 = await waitFor(() => PH.run(() => [...game.messages.contents].reverse().slice(0, 12).map((m) => m.content ?? "").find((c) => /loaded 9 zz Test Barrel on/.test(c)) ?? null), 10000);
  check(!!chat6, "6. everyone sees one line about it, the other player too", chat6);
  const share = V.shareOf({ own: V.vehicleOf("Light Wagon").enc, load: l6.load.load, count: 2 });
  check((await beasts()).every((b) => b.load.length === 1 && Math.abs(b.load[0] - share) < 0.1), `6. each horse's sheet carries its share, ${share} Enc`, (await beasts()).map((b) => b.load));
  for (const n of [DROVER, RIDER1]) { const r = await doLine(`> Do: dismount ${n}`); check(/^ok/.test(r), `6. > Do: dismount ${n}`, r); }
  const onIt = (await goodsOn(W)).find((g) => g.name === BARREL);
  info(`6. Take six back: ${await PD.press(D.id, "takeout", W, { item: onIt?.id, amount: "6" })}`);
  const l6b = await waitFor(async () => { const l = await look(W); return l.load.load === 42 ? l : null; }, 15000) ?? await look(W);
  const mine6 = await inPage(({ id, name }) => game.actors.get(id).items.filter((i) => i.name === name).reduce((n, i) => n + Number(i.system.quantity.value), 0), { id: D.id, name: BARREL });
  check(l6b.load.load === 42 && l6b.load.penalty === -4 && mine6 === 6, "6. six taken back: three barrels and two people are 42 of 30, -4 SL", { load: l6b.load, back: mine6 });

  // ---------- 9. the road ----------
  const trip = { by: l6b.v.name, actors: [D.name, H.name] }, stage = (more) => helper({ action: "travel", stage: 1, of: 2, season: "Summer", roll: probe.fair ?? 50, ...trip, ...more });
  const t9 = await helper({ action: "travel", stages: 2, days: 2, ...trip });
  info(`9. the plan: ${t9.split("\n").slice(0, 3).join(" | ")}`);
  check(t9.includes(`By ${l6b.v.name}`) && t9.includes(`${DN} has the reins`) && [DN, HN].every((n) => new RegExp(`aboard: [^;.]*\\b${n}\\b`).test(t9)), "9. the journey's plan names the team's pace, the reins and who is aboard", t9.split("\n").slice(0, 3));
  const g9 = await stage({});
  check(g9.includes("a good road and a driver who knows the work, so no Test"), "9. a Stage on a good road: no test", g9.split("\n").find((l) => l.includes(l6b.v.name)));
  const t9b = Date.now(), b9 = await stage({ road: "bad" });
  check(b9.includes(`${DN} drives ${l6b.v.name} and owes a Challenging (+0) Drive Test for this Stage (a bad road)`), "9. on a bad one: one Drive Test owed", b9.split("\n").find((l) => l.includes(l6b.v.name)));
  info(`9. the roll: ${await PD.rollOwed(D.id, "vehicle_stage", 21)}`);
  const s9 = await tableLine(t9b, new RegExp(`${DN}.*Drive`)), r9 = await lastTest(D.id);
  info(`9. ${s9}`);
  check(!!r9 && r9.sl === Math.floor(r9.target / 10) - Math.floor(r9.roll / 10) + l6b.load.penalty, "6. the overload is counted on that test once: its SL is the roll's, less four", r9);
  // a bad failure: the Vehicle Mishaps table, rolled in the open, and what stays on the sheet
  const t9c = Date.now();
  await stage({ road: "bad", stage: 2 });
  info(`9. the roll: ${await PD.rollOwed(D.id, "vehicle_stage", 99)}`);
  const m9 = await tableLine(t9c, /Vehicle Mishap \(rolled \d+\)/, 30000), harm9 = (await wagonSheet()).flag.harm ?? null;
  const said9 = V.mishapOf(m9?.match(/Vehicle Mishap \(rolled \d+\): ([^.]+)\./)?.[1] ?? "", {});
  check(!!m9 && !!said9 && (said9.harm ?? null) === harm9, "9. at -6 SL the Vehicle Mishaps table is rolled, and what it leaves broken is on the sheet", { m9, harm9 });
  const smith = async (what) => { await forceHere([{ roll: 5 }]); const r = await helper({ action: "roll", who: DROVER, test: "Dexterity", why: `mending ${l6b.v.name}` }); info(`9. ${what}: ${r}`); return r; };
  if (harm9) { const r = await smith("mended by the DM's smith"); check(r.includes(`it is ${harm9} no longer`) && !(await wagonSheet()).flag.harm, "9. mended: it is whole again", r); }
  await inPage(async ({ id }) => { const a = game.actors.get(id); await a.update({ "system.status.wounds.value": Number(a.system.status.wounds.max) - 15 }); return true; }, { id: sheet.id });
  const w9 = (await wagonSheet()).wounds, r9m = await smith("its Wounds mended"), w9b = (await wagonSheet()).wounds;
  check(w9b.value > w9.value && r9m.includes(`${w9b.value - w9.value} Wound`), "9. a passed Test with the reason \"mending\" gives 1d10 + SL Wounds back", { w9, w9b, r9m });
  // three miles at a Run, the second failed: no overload now, so that the failure stays a plain one
  const left9 = (await goodsOn(W)).find((g) => g.name === BARREL);
  await PD.press(D.id, "takeout", W, { item: left9?.id, amount: "2" });
  const light9 = await waitFor(async () => { const l = await look(W); return l.load.penalty === 0 ? l : null; }, 15000) ?? await look(W);
  const t9d = Date.now(), run9 = await helper({ action: "travel", run: 3, ...trip });
  info(`9. ${run9}`);
  check(light9.load.penalty === 0 && run9.includes(`${DN} owes the Drive Test for mile 1 of 3`), "9. run: 3: the first mile's Drive Test is owed", run9);
  info(`9. mile 1: ${await PD.rollOwed(D.id, "vehicle_run", 5)}`);
  check(!!(await tableLine(t9d, /owes the Drive Test for mile 2 of 3 \(-10\)/)), "9. passed: the second mile's is owed, 10 harder");
  const miss = Math.min(95, driveD.total - 10 + 12);
  await forceTable([5, 95]);
  info(`9. mile 2: ${await PD.rollOwed(D.id, "vehicle_run", miss)}`);
  const f9 = await tableLine(t9d, /failed the Drive Test in mile 2 of 3/);
  await forceTable([]);
  info(`9. ${f9}`);
  check(!!f9 && /the team drops to a Walk, and the Run is over/.test(f9) && (f9.match(/Endurance/g) ?? []).length === 2 && (await beasts()).filter((b) => b.fatigued > 0).length === 1, "9. failed: a Walk, and each horse's Endurance rolled in the open; the one that failed is Fatigued", { f9, horses: (await beasts()).map((b) => b.fatigued) });
  // twenty miles by a public coach, inside: 2d a mile
  check(/^ok/.test(await doLine(`> Do: coin ${H.name}, +1gc, the PC step's fare`)), "9. coin for the fare");
  await sleep(2000);
  const h9 = await purse(H.id), d9 = await digestNow(), t9e = Date.now(), c9 = await helper({ action: "shop", op: "bill", to: H.name, fare: { by: "coach", miles: 20 } });
  info(`9. ${c9}`);
  check(J(await payCards(PH, t9e, 1)) === "[40]" && !!(await newDigest(d9, [`${HN}`, "paid"])) && h9 - (await purse(H.id)) === 40, "9. twenty miles inside a public coach: a 40 pence card, paid by its own player", { c9, before: h9, after: await purse(H.id) });
  await dropOwed();

  // the barrels on the wagon again: with eighty Encumbrance on their back nobody carries a chair
  const back9 = await inPage(({ id, name }) => game.actors.get(id).items.find((i) => i.name === name)?.id ?? null, { id: D.id, name: BARREL });
  info(`9. Load the barrels again: ${await PD.press(D.id, "load", W, { item: back9, amount: "8" })}`);
  check(await waitFor(async () => (await goodsOn(W)).find((g) => g.name === BARREL)?.n === 9, 15000) === true, "9. all nine barrels are on the wagon", await goodsOn(W));

  // ---------- 7. a handcart and a chair ----------
  info(`7. ${HN} gets off: ${await PH.press(H.id, "getoff", W)}`);
  info(`7. ${DN} gets off: ${await PD.press(D.id, "getoff", W)}`);
  await waitFor(async () => (await look(W)).people.length === 0, 15000);
  info(`7. cast: ${(await SM({ action: "cast", who: [{ name: "Handcart", as: CART, at: at(10, 28), hidden: false }, { name: "Chair", as: CHAIR, at: at(10, 34), hidden: false }] })).split("\n").slice(0, 2).join(" | ")}`);
  const cart = await waitFor(() => named(CART), 10000), chair = await waitFor(() => named(CHAIR), 10000);
  if (!cart || !chair) throw new Error("no handcart or no chair on the field");
  check(cart.w === S && cart.h === S && chair.w === S, "7. a cast handcart and chair take a square each", { cart, chair });
  await put(cart.id, 10, 28);
  await put(chair.id, 10, 34);
  await put(H.token, 9, 28);
  info(`7. ${HN} at the handles: ${await PH.press(H.id, "hands", cart.id)}`);
  const h7 = await waitFor(async () => { const l = await look(cart.id); return l.hands.length === 1 && l.driver === H.token ? l : null; }, 15000) ?? await look(cart.id);
  check(h7.hands.length === 1 && h7.driver === H.token && h7.paces.walk > 0 && !h7.paces.trot && !h7.paces.run, "7. one at the handles leads the handcart; a walk is all it does", { paces: h7.paces, hands: h7.hands });
  await waitFor(() => PH.owns(cart.id), 10000);
  await startFight([H.token, man.id]);
  const far = squaresOf(h7.paces.walk), w7 = await drive(PH, cart.id, far, 0);
  check(w7.v.x - h7.v.x === far * S && same(w7.hands[0], V.handlePlaces({ box: w7.v, face: w7.face, count: 1, S })[0]), "7. walked along the field, the bearer at its front", { v: w7.v, hands: w7.hands });
  await drive(PH, cart.id, 2, 0);
  check(same((await look(cart.id)).v, w7.v), "7. anything past a walk is refused", (await PH.overLimit())?.line);
  await endFight();
  info(`7. ${HN} lets go: ${await PH.press(H.id, "handsoff", cart.id)}`);
  await waitFor(async () => (await look(cart.id)).hands.length === 0, 10000);
  await put(D.token, 9, 34);
  await put(H.token, 9, 33);
  info(`7. ${DN} at the chair: ${await PD.press(D.id, "hands", chair.id)}`);
  await waitFor(async () => (await look(chair.id)).hands.length === 1, 10000);
  await waitFor(() => PD.owns(chair.id), 10000);
  const c7 = await drive(PD, chair.id, 3, 0), one = (await PD.refused())?.line ?? "";
  check(same(c7.v, { ...chair, x: 10 * S, y: 34 * S }) && one.includes("it needs 2 at its handles, and one is there"), "7. one alone does not carry a chair", one);
  await put(H.token, 9, 34);
  info(`7. ${HN} at the chair: ${await PH.press(H.id, "hands", chair.id)}`);
  await waitFor(async () => (await look(chair.id)).hands.length === 2, 10000);
  const two = await drive(PD, chair.id, 3, 0);
  check(moved(c7, two)[0] === 3 && two.hands.length === 2 && same(two.hands[1], V.handlePlaces({ box: two.v, face: two.face, count: 2, S })[1]), "7. two do, one in front and one behind", { v: two.v, hands: two.hands });
  info(`7. ${HN} lets go: ${await PH.press(H.id, "handsoff", chair.id)}`);
  await waitFor(async () => (await look(chair.id)).hands.length === 1, 10000);
  check(same((await drive(PD, chair.id, 2, 0)).v, two.v), "7. one lets go and it stops", (await PD.refused())?.line);
  info(`7. ${DN} lets go: ${await PD.press(D.id, "handsoff", chair.id)}`);

  // ---------- 8. the DM's coach ----------
  await put(man.id, 40, 24);
  const c8 = await SM({ action: "cast", who: [{ name: "Coach", as: COACH, at: at(20, 24), hidden: false, crew: "Human", team: "4 Draught Horse" }] });
  info(`8. cast: ${c8}`);
  const coach0 = await waitFor(() => named(COACH), 10000);
  if (!coach0) throw new Error("no coach on the field");
  const l8 = await still(coach0.id);
  check(l8.team.length === 4 && inFront(l8) && l8.people.length === 1 && l8.driver === l8.people[0].id, "8. a coach cast with a coachman and four horses: the team in front in pairs, the coachman at the reins", l8);
  const m8 = await doLine(`> Move: ${COACH} to ${DROVER}, trot`), l8b = await still(coach0.id, 40000);
  check(/^ok/.test(m8) && Math.hypot(...moved(l8, l8b)) >= 2 && inFront(l8b) && seated(l8b, 1), "8. > Move: Coach to ..., trot: it goes, team and coachman with it", { m8, moved: moved(l8, l8b), team: l8b.team });
  await put(D.token, ...behind(l8b)[0]);
  const man8 = l8b.people[0]?.name;
  const off8 = await doLine(`> Do: dismount ${man8}`);
  check(/^ok/.test(off8), "8. the coachman gets down", off8);
  const l8c = await still(coach0.id);
  info(`8. ${DN} boards: ${await PD.press(D.id, "getin", coach0.id)}`);
  info(`8. ${DN} takes the reins: ${await PD.press(D.id, "reins", coach0.id)}`);
  check(await waitFor(async () => (await look(coach0.id)).driver === D.token, 15000) === true, "8. a copy takes the reins of the DM's coach", await look(coach0.id));
  const no8 = await doLine(`> Move: ${COACH} to ${DROVER}, trot`), l8d = await still(coach0.id);
  check(/^refused: .*Rule Zero/.test(no8) && same(l8d.v, l8c.v), "8. the same line is refused while a player's character drives it", no8);
  info(`8. ${DN} gets off: ${await PD.press(D.id, "getoff", coach0.id)}`);
  await waitFor(async () => (await look(coach0.id)).people.length === 0, 10000);

  // ---------- 10. new maps: outdoors with everyone aboard, a cellar, outdoors again ----------
  const l10 = await look(W);
  await put(D.token, ...behind(l10)[0]);
  await put(H.token, ...behind(l10)[1]);
  await PD.press(D.id, "getin", W);
  await PD.press(D.id, "reins", W);
  await PH.press(H.id, "getin", W);
  await waitFor(async () => (await look(W)).people.length === 2, 15000);
  const listed = await waitFor(async () => { const f = (await wagonSheet()).flag; return f.aboard?.length === 2 && f.driver === D.id && f.team?.length === 2 ? f : null; }, 10000);
  check(!!listed, "10. its sheet remembers who sat on it, who drove and what pulled it", (await wagonSheet()).flag);
  const arrives = (key, id, c, r) => inPage(async ({ key, id, c, r }) => { const s = window.__vt.scene(key), a = game.actors.get(id); if (!window.__vt.of(s, id)) await s.createEmbeddedDocuments("Token", [(await a.getTokenDocument({ ...window.__vt.px(s, c, r), hidden: false }, { parent: s })).toObject()]); return true; }, { key, id, c, r });
  const onMap = (key) => inPage(({ key, id }) => { const s = window.__vt.scene(key), t = window.__vt.of(s, id); return t ? window.__vt.look(s, t.id) : null; }, { key, id: sheet.id });
  await arrives("lane", D.id, 6, 8);
  await arrives("lane", H.id, 6, 12);
  const lane = await waitFor(async () => { const l = await onMap("lane"); return l?.team.length === 2 && l.people.length === 2 && l.driver ? l : null; }, 25000) ?? await onMap("lane");
  check(!!lane && lane.team.length === 2 && inFront(lane) && seated(lane, 2) && !!lane.driver, "10. the next map outdoors: the wagon is there, hitched, both back in their seats and the reins where they were", lane);
  const d10 = await digestNow();
  await arrives("cellar", D.id, 4, 4);
  const f10 = await waitFor(async () => { const f = (await wagonSheet()).flag; return f.state === "left" ? f : null; }, 20000) ?? (await wagonSheet()).flag;
  await sleep(3000);
  check(f10.state === "left" && f10.auto === true && /^outside /.test(f10.place) && !(await onMap("cellar")), "10. a cellar leaves it outside", f10);
  check(!!(await newDigest(d10, ["with its team", "went onto a map indoors or underground"])), "10. the DM's digest says where it waits");
  await arrives("road", D.id, 6, 8);
  const road = await waitFor(async () => { const l = await onMap("road"); return l?.team.length === 2 ? l : null; }, 25000) ?? await onMap("road");
  check(!!road && road.team.length === 2 && inFront(road) && (await wagonSheet()).flag.state === "with", "10. the next map outdoors brings it back hitched", road);

  // ---------- and sold: what was on it goes back, its team is led again ----------
  const d11 = await digestNow(), t11 = Date.now();
  const s11 = await helper({ action: "shop", op: "sale", from: D.name, item: "Light Wagon", price: "40gc" });
  check(/Sell card: .* for 40 GC/.test(s11), "11. a sale card for the wagon", s11);
  const sale = await waitFor(() => PD.run(({ t }) => [...game.messages.contents].reverse().find((m) => m.timestamp >= t - 5000 && m.flags?.["malus-narrator"]?.saleCard)?.id ?? null, { t: t11 }), 15000);
  info(`11. Sell: ${sale ? await PD.run((id) => { const b = document.querySelector(`[data-message-id="${id}"] button[data-malus-sale]`); if (!b) return "no button"; b.click(); return "clicked"; }, sale) : "no card"}`);
  const sold = () => inPage(({ id }) => { const a = game.actors.get(id); return a ? { name: a.name, folder: a.folder?.name ?? null, bin: !!a.getFlag("world", "buildBin") } : null; }, { id: sheet.id });   // by its id: the bin takes its flags
  const gone = await waitFor(async () => { const a = await sold(); return a?.bin ? a : null; }, 25000) ?? await sold();
  const all11 = await inPage(({ id, name }) => game.actors.get(id).items.filter((i) => i.name === name).reduce((n, i) => n + Number(i.system.quantity.value), 0), { id: D.id, name: BARREL });
  check(gone?.bin && gone.folder === "Build bin" && /^\(bin\) /.test(gone.name) && all11 === 9, "11. sold: its sheet is in the Build bin, and the barrels on it are back with the seller", { gone, barrels: all11 });
  check((await beasts()).length === 2 && (await beasts()).every((b) => b.flag.state === "led" && !b.flag.hitchedTo), "11. its horses are led again", (await beasts()).map((b) => b.flag));
  check(!!(await newDigest(d11, ["is sold", "Build bin"])), "11. the DM's digest says so");
  const aside = await inPage(({ t0 }) => window.__vt.aside.filter((x) => x.at >= t0).map((x) => x.line), { t0: startedAt });
  info(`11. told about two tokens on one square, in the whole test: ${J(aside)}`);
  check(!aside.some((l) => /Draught Horse|zz Test Coach/.test(l)), "11. nobody was told that a team in harness or a coach shares a square", aside);
} catch (e) {
  fail("the run stopped", String(e?.stack ?? e).slice(0, 700));
} finally {
  await endFight().catch(() => {});
  await forceHere([]).catch(() => {});
  await forceTable([]).catch(() => {});
  await dropOwed().catch(() => {});
  await quiet(false).catch(() => {});
  await PD.close();
  await PH.close();
  if (!KEEP) {
    const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 180000).catch((e) => `failed: ${e.message}`);
    await clearDigest();   // the test's own lines are no news for the sandbox's DM
    info(`sandbox reset: ${rs.split("\n").slice(0, 3).join(" | ")}`);
    const back = await inPage(({ ids }) => { const adv = (l) => Number([...(l ?? [])].find((i) => i.type === "skill" && /^drive\b/i.test(i.name))?.system?.advances?.value ?? 0); return ids.map((id) => { const a = game.actors.get(id); return { who: a.name, start: adv(a.getFlag("world", "sandboxStartSheet")?.items), now: adv(a.items) }; }); }, { ids: [D.id, H.id] }).catch((e) => e.message);
    check(Array.isArray(back) && back.every((b) => b.now === b.start), "0. the sandbox reset put both copies' Drive back", { back, warnings: rs.split("\n").filter((l) => /WARNING/.test(l)) });
  }
  if (prevScene && prevScene.id !== (await ev(STATE)).active?.id) {
    await inPage(async (id) => { await game.scenes.get(id)?.activate(); return true; }, prevScene.id).catch(() => null);
    info(`the table is back on ${prevScene.name}`);
  }
  if (!KEEP) for (const l of await inPage(cleanup, { by: "vehicles test (#131)" })) info(`clean-up: ${l}`);
}
const after = await campaign();
check(J(after) === J(before), "10. the campaign PCs' sheets, purses and Wounds are as they were", { before, after });
info("then the Sandbox check: node dm-kit/build-test/sandbox/test-check.mjs green");
finish();
