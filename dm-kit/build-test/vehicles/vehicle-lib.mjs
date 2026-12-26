// What the vehicles' PC tests share (driven vehicles #131): test-vehicles.mjs (Build 1), test-wrecks.mjs (Build 2) and
// test-boats.mjs (Build 3). The start every run makes (the right world, nobody playing, this build in every window, a world
// backup, the test's own scenes with two copies on the first), the words to the table, reading the map, a fight's Turns, and
// the end (sandbox reset, bin). All work on scenes of their own with the flag world.vehiclesTest, so any one's --cleanup bins
// what another left.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { F, sleep, fail, info, check, finish, ev, inPage, reloadClaude } from "../fight-engine/fight-lib.mjs";
import { playerWindow } from "./player-window.mjs";

export const MODULE = path.resolve("dm-kit/voice/foundry-module/malus-narrator");
export const V = await import(pathToFileURL(path.join(MODULE, "vehicle-drive.js")).href);
export const AE = await import(pathToFileURL(path.join(MODULE, "aboard-engine.js")).href);
export const BE = await import(pathToFileURL(path.join(MODULE, "boat-engine.js")).href);
const SAIL = (await import(pathToFileURL(path.join(MODULE, "sail-engine.js")).href)).BUILD;
export const argv = process.argv.slice(2), KEEP = argv.includes("--keep");
export const MODE = "tutorial", S = 100;
const BRIDGE = "http://127.0.0.1:30777";
const LOADED = `globalThis.MalusVehicle?.build === ${JSON.stringify(V.BUILD)} && !!globalThis.MalusVehicle.wreck && globalThis.MalusBoat?.build === ${JSON.stringify(BE.BUILD)} && globalThis.MalusSail?.build === ${JSON.stringify(SAIL)} && globalThis.MalusFight?.build === ${JSON.stringify(F.BUILD)}`;
export const J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
export const first = AE.first;
// the scene the helpers below read and how many squares it has: the test's first, set by begin(); another by useMap
const MAP = { key: "field", cols: 60, rows: 40 };
export const useMap = (key, cols = 60, rows = 40) => Object.assign(MAP, { key, cols, rows });

// ---------- talking to the table ----------
export async function post(p, body) {
  const r = await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
export async function waitFor(fn, ms = 20000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch { /* asked again */ } await sleep(step); }
  return v;
}
export const helper = (args, ms = 120000) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { ...args, space: "sandbox" }, ms);
export const SM = (args) => inPage(async (args) => String(await game.macros.getName("Scene Maker").execute({ args })), { space: "sandbox", ...args });
export const doLine = async (line) => { const r = await post("/do", { mode: MODE, lines: [line] }); return r?.results?.[0]?.result ?? `no result: ${J(r).slice(0, 200)}`; };
export const digest = async () => { try { return (await post("/digest", { mode: MODE, clear: false })).digest ?? ""; } catch (e) { return `error: ${e}`; } };
export const clearDigest = () => post("/digest", { mode: MODE, clear: true }).catch((e) => info(`the sandbox's digest was not cleared: ${e.message}`));
export const digestNow = async () => Object.assign(new Set((await digest()).split("\n")), { at: Date.now() });
// a line that came into the DM's digest since `before`, with these words in it; else, when a reply of the DM's took the
// digest first or the table's covered window sent it late, the same line in that window's own log of what it told the DM
export const newDigest = async (before, words, ms = 60000) => {
  const has = (l) => [].concat(words).every((w) => (w instanceof RegExp ? w.test(l) : l.includes(w)));
  const line = await waitFor(async () => (await digest()).split("\n").find((l) => !before.has(l) && has(l)) ?? null, ms, 1000);
  if (line) return line;
  const log = (await ev(`MalusTests.ask("state")`, 20000).catch(() => null))?.log ?? [];
  const told = log.filter((x) => x.at >= before.at).map((x) => String(x.what)).find((x) => /^aboard told /.test(x) && has(x)) ?? null;
  info(`   not in the digest within ${ms / 1000} s; the table's log of what it told the DM: ${told ?? "not there either"}`);
  return told;
};
// off: in this login too, whoever is the table by now. A Gamemaster window that comes in part-way takes the table over, and
// the switch this login was given as the table stayed on in it (PC run, 2026-12-25)
export const quiet = async (on) => {
  if (!on) await ev("(globalThis.MalusFight && (MalusFight.quiet = false), globalThis.MalusTests && (MalusTests.quiet = false), globalThis.MalusReady?.fortune && (MalusReady.fortune.quiet = false), true)");
  await ev(`MalusFight.ask("quiet", ${!!on})`, 15000);
  await ev(`MalusTests.ask("quiet", ${!!on})`, 15000);
};
// a line the table's window made of an owed test's result (kept there while the tests are quiet)
export const tableLine = (t0, re, ms = 45000) => waitFor(async () => ((await ev(`MalusTests.ask("state")`, 20000)).lines ?? []).filter((x) => x.at >= t0).map((x) => String(x.text)).find((x) => re.test(x)) ?? null, ms, 1500);
export const forceHere = (rolls) => ev(`(MalusTests.forced = ${J(rolls)}, true)`);                    // the DM Helper's own rolls, in this login
export const forceTable = (rolls) => ev(`MalusTests.ask("force", ${J(rolls)})`, 15000);                // rolls the table's window makes: numbers
// what the vehicles' code in the table's window is asked: dice to come for its own throws, rows to come of the Vehicle Mishap
// table (each list in place of what still waited there) -> {build, dice, mishaps: how many wait, log: what it did and told}
export const wheels = (ask = {}) => ev(`MalusTests.ask("vehicles", ${J(ask)})`, 15000);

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

// the test's own scenes, the first of them on the table, with two copies of two players on it
async function setup({ scenes, D: atD, H: atH }) {
  const vt = window.__vt;
  const make = async ({ key, name, cols, rows, more = {} }) => vt.scene(key) ?? Scene.create({ name, width: cols * 100, height: rows * 100, padding: 0, backgroundColor: "#6f7a52", tokenVision: false, navigation: false,
    grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 2, units: "yd" }, flags: { world: { tutorial: true, vehiclesTest: key, ...more } } });
  const field = await make(scenes[0]);
  for (const s of scenes.slice(1)) await make(s);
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
  return { D: await place(D, ...atD), H: await place(H, ...atH) };
}

// ---------- the start and the end ----------
export const campaign = () => inPage(() => game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "buildBin"))
  .map((a) => JSON.stringify({ name: a.name, items: a.items.size, wounds: a.system?.status?.wounds?.value, coin: a.items.filter((i) => i.type === "money").map((i) => i.system?.quantity?.value).join(",") })));
const toBin = async (by) => { for (const l of await inPage(cleanup, { by })) info(`clean-up: ${l}`); };
// by: the test's name in the bin; scenes: [{key, name, cols, rows, more}]; D, H: the squares the two copies start on
// -> {D, H: {id, name, player, token}, PD, PH: their players' windows (closed yet), prevScene, before, startedAt}
export async function begin({ by, scenes, D, H }) {
  const s0 = await ev(STATE);
  if (s0.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
  if (!s0.gm) { console.log("FAIL the hidden Claude login is not a Gamemaster here"); process.exit(1); }
  if (s0.players.length) { console.log(`FAIL players are in the game (${s0.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
  await inPage(install);
  if (argv.includes("--cleanup")) { await quiet(false).catch((e) => info(`tidying up: ${e.message}`)); await toBin(by); finish(); }
  try {
    const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
    check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
    info(`backup: ${bk?.path} (${bk?.files} files)`);
  } catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
  let here = s0;
  if (!here.loaded) {
    info(`this login does not run the build these files are (vehicles ${here.vehicles ?? "none"}): reloading it`);
    if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
    await inPage(install);
    here = await ev(STATE);
  }
  check(here.loaded, `0. this login runs ${V.BUILD}`, here);
  if (!here.loaded) finish();
  const tableFights = (await ev(`MalusFight.ask("state")`, 15000).catch(() => null))?.build ?? null;
  check(tableFights === F.BUILD, "0. and so does the table's window, which does what the players press (reload it if not)", tableFights);
  if (tableFights !== F.BUILD) finish();
  const tableWheels = await wheels().catch((e) => ({ error: e.message }));
  check(tableWheels?.build === V.BUILD, `0. the table's window runs ${V.BUILD}`, tableWheels);
  if (tableWheels?.build !== V.BUILD) finish();
  info(`the table's window: ${s0.table ?? "none"}`);
  const { key, cols, rows } = scenes[0], before = await campaign();
  Object.assign(MAP, { key, cols, rows });
  const set = await inPage(setup, { scenes, D, H });
  if (set.error) { fail("set-up", set.error); finish(); }
  info(`D, who drives: ${set.D.name}, played by ${set.D.player}; H, who rides along: ${set.H.name}, played by ${set.H.player}`);
  return { ...set, PD: playerWindow(9347, LOADED), PH: playerWindow(9348, LOADED), prevScene: s0.active, before, startedAt: Date.now() };
}
// the end, whatever stopped the run: nothing forced or owed left, the windows closed, the sandbox reset, the scenes binned.
// reset: false for a run that touched neither copy's sheet
export async function end({ by, D, H, PD, PH, prevScene, before, reset = true }) {
  const ids = [D.id, H.id], tidy = [endFight, () => forceHere([]), () => forceTable([]), () => wheels({ dice: [], mishaps: [] }), () => dropOwed(ids), () => quiet(false)];
  for (const f of tidy) await f().catch((e) => info(`tidying up: ${e.message}`));
  await PD.close();
  await PH.close();
  if (!KEEP && reset) {
    const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 180000).catch((e) => `failed: ${e.message}`);
    await clearDigest();   // the test's own lines are no news for the sandbox's DM
    info(`sandbox reset: ${rs.split("\n").slice(0, 3).join(" | ")}`);
    const back = await inPage(({ ids }) => { const adv = (l) => ["drive", "row", "sail", "swim"].map((n) => [...(l ?? [])].filter((i) => i.type === "skill" && i.name.toLowerCase().split(" (")[0].trim() === n).reduce((sum, i) => sum + Number(i.system?.advances?.value ?? 0), 0)).join(", "); return ids.map((id) => { const a = game.actors.get(id); return { who: a.name, start: adv(a.getFlag("world", "sandboxStartSheet")?.items), now: adv(a.items) }; }); }, { ids }).catch((e) => e.message);
    check(Array.isArray(back) && back.every((b) => b.now === b.start), "0. the sandbox reset put both copies' Drive, Row, Sail and Swim back", { back, warnings: rs.split("\n").filter((l) => /WARNING/.test(l)) });
  }
  if (prevScene && prevScene.id !== (await ev(STATE)).active?.id) {
    await inPage(async (id) => { await game.scenes.get(id)?.activate(); return true; }, prevScene.id).catch(() => null);
    info(`the table is back on ${prevScene.name}`);
  }
  if (!KEEP) await toBin(by);
  const after = await campaign();
  check(J(after) === J(before), "the campaign PCs' sheets, purses and Wounds are as they were", { before, after });
  info("then the Sandbox check: node dm-kit/build-test/sandbox/test-check.mjs green");
  finish();
}

// ---------- reading the map, and the boxes a check compares ----------
export const tok = (id) => inPage(({ key, id }) => window.__vt.box(window.__vt.scene(key)?.tokens.get(id)), { key: MAP.key, id });
export const named = (name) => inPage(({ key, name }) => window.__vt.box(window.__vt.tok(window.__vt.scene(key), name)), { key: MAP.key, name });
export const look = (id, key = MAP.key) => inPage(({ id, key }) => window.__vt.look(window.__vt.scene(key), id), { id, key });
export const put = (id, c, r) => inPage(async ({ key, id, c, r }) => window.__vt.put(window.__vt.scene(key).tokens.get(id), c, r), { key: MAP.key, id, c, r });
export const at = (c, r) => [Math.round((c / MAP.cols) * 1000) / 10, Math.round((r / MAP.rows) * 1000) / 10];       // the Scene Maker's percent
export const sq = (b) => [Math.round(b.x / S), Math.round(b.y / S)];
export const same = (a, b) => !!a && !!b && ["x", "y", "w", "h"].every((k) => Math.abs(a[k] - b[k]) < 1);
export const within = (a, b) => a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.w <= b.x + b.w + 1 && a.y + a.h <= b.y + b.h + 1;
// its team in front as the rules place it, one square wide each; everyone aboard inside its box, on the seat they had
export const inFront = (l) => { const places = V.teamPlaces({ box: l.v, face: l.face, count: l.team.length, S }); return l.team.length > 0 && l.team.every((t, i) => same(t, places[i])); };
export const seated = (l, n) => l.people.length === n && l.people.every((p) => within(p, l.v) && Math.abs(p.x - l.v.x - p.aboard.dx) < 1 && Math.abs(p.y - l.v.y - p.aboard.dy) < 1);
// a vehicle once it has stopped: two looks alike, a second and a half apart
export const still = async (id, ms = 25000) => {
  let a = await look(id);
  for (const end = Date.now() + ms; Date.now() < end;) { await sleep(1500); const b = await look(id); if (J(a) === J(b)) return b; a = b; }
  return a;
};
// a vehicle's token dragged this many squares by someone's own window -> how it stands then
export const drive = async (W, id, dc, dr, token = null) => { const t = await tok(token ?? id), said = await W.drag(token ?? id, t.x + dc * S, t.y + dr * S); const l = await still(id); info(`   ${W.name} dragged ${token ? "their own token" : l.v.name} ${dc}, ${dr}: ${said}; it stands at ${sq(l.v)} facing ${l.face}`); return l; };
// whom a player targets in their own window ("none": nobody)
export const target = (P, id) => P.run(async (id) => { for (const t of [...game.user.targets]) t.setTarget(false, { releaseOthers: false }); canvas.tokens.get(id)?.setTarget(true, { releaseOthers: true }); await new Promise((r) => setTimeout(r, 1200)); return [...game.user.targets].map((t) => t.name); }, id);
export const moved = (a, b) => [Math.round((b.v.x - a.v.x) / S), Math.round((b.v.y - a.v.y) / S)];
export const middle = (b) => [b.x + b.w / 2, b.y + b.h / 2];
// the squares behind a vehicle (two), and a token's place along its left and its right side: clear of where a team goes
export const behind = (l) => { const [c, r] = sq(l.v), w = l.v.w / S, h = l.v.h / S; return { n: [[c, r + h], [c + 1, r + h]], s: [[c, r - 1], [c + 1, r - 1]], e: [[c - 1, r], [c - 1, r + 1]], w: [[c + w, r], [c + w, r + 1]] }[l.face]; };
export const flanks = (l, t) => { const [c, r] = sq(l.v), w = l.v.w / S, h = l.v.h / S, tw = t.w / S, th = t.h / S; return ["n", "s"].includes(l.face) ? [[c - tw, r], [c + w, r]] : [[c, r - th], [c, r + h]]; };
export const turnOfArt = (face) => { const v = V.vehicleOf("Light Wagon"); return V.artFor(v, face, V.pictureOf(v)).rotation; };
// what is left of a Round for someone on the map, as the move limit counts it
export const roundOf = (id) => inPage(({ key, id }) => { const t = window.__vt.scene(key).tokens.get(id); return MalusMoveLimit.state(t); }, { key: MAP.key, id });
export const startFight = (ids) => inPage(async ({ key, ids }) => {
  const s = window.__vt.scene(key);
  if (globalThis.MalusRounds) MalusRounds.hold = true;
  for (const c of game.combats.filter((c) => c.scene?.id === s.id && c.getFlag("world", "fightTest"))) await c.delete();
  for (const id of ids) await s.tokens.get(id).clearMovementHistory?.();   // where the test set them down is no walk of theirs
  const c = await Combat.create({ scene: s.id, active: true, flags: { world: { fightTest: true } } });
  await c.createEmbeddedDocuments("Combatant", ids.map((id, i) => ({ tokenId: id, sceneId: s.id, actorId: s.tokens.get(id).actorId, initiative: 50 - i })));
  await c.startCombat();
  await window.__vt.sleep(1000);
  return c.combatant?.name ?? null;
}, { key: MAP.key, ids });
// the tracker stepped forward, as "> Combat: next" steps it, to that token's next Turn
export const nextTurnOf = (id) => inPage(async ({ id }) => {
  const c = game.combats.find((x) => x.getFlag("world", "fightTest") && x.started);
  let n = 0;
  do { await c.nextTurn(); await window.__vt.sleep(800); n++; } while (c.combatant?.tokenId !== id && n <= c.turns.length + 1);
  return { round: c.round, who: c.combatant?.name ?? null };
}, { id }, 60000);
export const endFight = () => inPage(async () => { for (const c of game.combats.filter((c) => c.getFlag("world", "fightTest"))) await c.delete(); if (globalThis.MalusRounds) MalusRounds.hold = false; return true; });
export const goodsOn = (id) => inPage(({ key, id }) => window.__vt.scene(key).tokens.get(id).actor.items.filter((i) => i.system?.quantity).map((i) => ({ id: i.id, name: i.name, n: Number(i.system.quantity.value) })), { key: MAP.key, id });

// ---------- the copies ----------
// the tests a run left them owing: the vehicles' own, and the infection one a Critical Wound brings
export const dropOwed = (ids) => inPage(async ({ ids }) => { const out = []; for (const id of ids) for (const e of MalusTests.owedFor(game.actors.get(id)).filter((e) => /^(?:vehicle_|boat_|sick-infection$)/.test(e.asker ?? ""))) { await MalusTests.dropOwed({ id: e.id }); out.push(e.asker); } return out; }, { ids });
// a copy's advances in Drive, set in its own player's window: Foundry's hidden login held PC run 1 up over a player's sheet, and
// the system, told nothing, asks about the Experience spent and holds that window up (PC run 2)
export const setDrive = (W, id, n) => W.run(async ({ id, n }) => { const a = game.actors.get(id), i = a.itemTypes.skill.find((x) => /^drive\b/i.test(x.name)); if (!i) return "no Drive on the sheet"; await i.update({ "system.advances.value": n }, { skipExperienceChecks: true }); return `Drive +${n}, ${a.itemTypes.skill.find((x) => x.id === i.id).system.total?.value}`; }, { id, n });
// whole again: full Wounds, no Critical Wound, no Condition. ids: tokens of the test's scene -> what was mended
export const whole = (ids) => inPage(async ({ key, ids }) => {
  const s = window.__vt.scene(key), out = [];
  for (const t of ids.map((id) => s.tokens.get(id)).filter((t) => t?.actor)) {
    const a = t.actor, w = a.system.status.wounds, crits = a.items.filter((i) => ["critical", "injury"].includes(i.type)).map((i) => i.id);
    if (crits.length) { await a.deleteEmbeddedDocuments("Item", crits); out.push(`${t.name}: ${crits.length} Critical Wound(s) off`); }
    if (Number(w.value) < Number(w.max)) { out.push(`${t.name}: ${w.max - w.value} Wounds back`); await a.update({ "system.status.wounds.value": Number(w.max) }); }
    const ill = a.effects.filter((e) => [...(e.statuses ?? [])].some((x) => ["prone", "entangled", "unconscious", "dead", "stunned", "bleeding", "broken", "fatigued", "surprised", "ablaze", "deafened", "blinded"].includes(x)));
    if (ill.length) { out.push(`${t.name}: ${ill.map((e) => e.name).join(", ")} off`); await a.deleteEmbeddedDocuments("ActiveEffect", ill.map((e) => e.id)); }
  }
  await window.__vt.sleep(800);
  return out;
}, { key: MAP.key, ids });
// the last test rolled on someone's sheet
export const lastTest = (id) => inPage(({ id }) => { const m = [...game.messages.contents].reverse().find((x) => x.system?.test?.result && (x.system.test.actor?.id ?? x.speaker?.actor) === id); const r = m?.system.test.result; return r ? { roll: Number(r.roll), target: Number(r.target), sl: Number(r.SL), name: m.system.test.item?.name ?? null } : null; }, { id });
export const drivePct = (id) => inPage(({ id }) => { const i = game.actors.get(id).itemTypes.skill.find((x) => /^drive\b/i.test(x.name)); return i ? { adv: Number(i.system.advances.value), total: Number(i.system.total?.value) } : null; }, { id });
export const purse = (id) => inPage(({ id }) => game.actors.get(id).items.filter((i) => i.type === "money").reduce((s, i) => s + Number(i.system?.coinValue?.value ?? 0) * Number(i.system?.quantity?.value ?? 0), 0), { id });
