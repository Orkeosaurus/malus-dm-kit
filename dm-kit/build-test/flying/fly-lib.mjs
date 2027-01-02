// Flying mounts (#214 Build 1, brief project-files/briefs/flying-and-hops.md): what the PC scripts here share. A sandbox
// scene of their own (flag world.flyingTest), "zz Flying test": outdoors, 74 x 30 squares of 2 yd, a wall from its top
// edge down to the middle at column 20; one sandbox copy played from a headless Edge window logged in as its player; a
// fight with the copy on the tracker. Everything made carries the flag and goes to the Build bin at the end (bins, never
// deletes). Run the scripts from the clone's top folder, no player in the game; in the sandbox only, no DM turn, no sound.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, reloadClaude, hushFights, install as installFights } from "../fight-engine/fight-lib.mjs";
import { playerWindow } from "../player-window.mjs";
export { sleep, fail, info, check, finish, ev, inPage, playerWindow };

export const J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
export const SCENE = "zz Flying test", WALL_COL = 20, WALL_ROWS = 14;
const BRIDGE = "http://127.0.0.1:30777";
export async function post(p, body) {
  const r = await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
export const doLine = async (line) => { const r = await post("/do", { mode: "tutorial", lines: [line] }); return r?.results?.[0]?.result ?? `no result: ${J(r).slice(0, 200)}`; };
export async function waitFor(fn, ms = 20000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}
// what the DM would be told: the digest's lines (kept), and what the table's window has told and done (its own log)
export const digest = async () => { try { return String((await post("/digest", { mode: "tutorial", clear: false })).digest ?? "").split("\n"); } catch (e) { return [`error: ${e}`]; } };
export async function newLine(before, re, ms = 45000) {
  const had = new Set(before);
  return waitFor(async () => (await digest()).find((x) => re.test(x) && !had.has(x)) ?? null, ms, 1000);
}
const STATE = `(() => ({ world: game.world?.id ?? null, gm: !!game.user?.isGM, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  table: (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.name ?? null,
  active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null }))()`;
export const state = () => ev(STATE);

// ---------- in the Claude login's page ----------
function install() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fl = (window.__fl = window.__fl ?? {});
  Object.assign(fl, {
    sleep,
    scene: () => game.scenes.find((s) => s.getFlag("world", "flyingTest") && !s.getFlag("world", "buildBin")) ?? null,
    px(s, c, r) { const d = s.dimensions; return { x: Math.round(d.sceneX + c * d.size), y: Math.round(d.sceneY + r * d.size) }; },
    tok: (id) => fl.scene()?.tokens.get(id) ?? null,
    named: (name) => fl.scene()?.tokens.find((t) => t.name === name) ?? null,
    box(t) {
      if (!t) return null;
      const d = t.parent.dimensions, s = t._source;
      return { id: t.id, name: t.name, c: Math.round(10 * (s.x - d.sceneX) / d.size) / 10, r: Math.round(10 * (s.y - d.sceneY) / d.size) / 10, e: Number(s.elevation) || 0, hidden: t.hidden };
    },
    // a token put on a square at a height, walls or not (the marks the carry's own moves have, so nobody answers it)
    async put(t, c, r, e = null) {
      const p = fl.px(t.parent, c, r), at = { x: p.x, y: p.y, ...(e === null ? {} : { elevation: e }) };
      try { globalThis.MalusHands?.allow?.(t.id, 8000); } catch {}
      try { await t.move([at], { method: "api", autoRotate: false, showRuler: false, animate: false, malusMount: true, malusStack: true, malusSky: true, constrainOptions: { ignoreWalls: true, ignoreCost: true } }); } catch {}
      const now = fl.tok(t.id), b = fl.box(now);
      if (b.c !== c || b.r !== r || (e !== null && b.e !== e)) await now.update(at, { animate: false, teleport: true, malusMount: true, malusStack: true, malusSky: true });
      await sleep(200);
      return fl.box(fl.tok(t.id));
    },
    async bin(a, by) {
      const af = game.folders.find((f) => f.type === "Actor" && f.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Actor" }));
      const name = a.name;
      await a.update({ name: `(bin) ${name}`, folder: af.id, "flags.world.buildBin": { name, folder: a.folder?.id ?? null, by, at: new Date().toISOString().slice(0, 10) } });
      return name;
    },
  });
  return true;
}
async function makeScene({ SCENE, WALL_COL, WALL_ROWS }) {
  const fl = window.__fl;
  const s = fl.scene() ?? await Scene.create({ name: SCENE, width: 7400, height: 3000, padding: 0, backgroundColor: "#6f7a52", tokenVision: false, navigation: false,
    grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 2, units: "yd" }, flags: { world: { tutorial: true, flyingTest: true } } });
  if (!s.walls.size) { const a = fl.px(s, WALL_COL, 0), b = fl.px(s, WALL_COL, WALL_ROWS); await s.createEmbeddedDocuments("Wall", [{ c: [a.x, a.y, b.x, b.y] }]); }
  if (!s.active) {
    await s.activate();
    for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await fl.sleep(250);
    await fl.sleep(2000);
  }
  if (game.paused) await game.togglePause(false, { broadcast: true });
  const copies = game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && a.hasPlayerOwner && !a.getFlag("world", "buildBin"));
  const playerOf = (a) => game.users.find((u) => !u.isGM && a.testUserPermission(u, "OWNER"))?.name ?? null;
  const C = copies.find((a) => playerOf(a)) ?? null;
  if (!C) return { error: `no sandbox copy a player owns (copies: ${copies.map((a) => a.name).join(", ") || "none"})` };
  let t = s.tokens.find((x) => x.actorId === C.id);
  if (!t) [t] = await s.createEmbeddedDocuments("Token", [(await C.getTokenDocument({ ...fl.px(s, 5, 20), hidden: false }, { parent: s })).toObject()]);
  return { scene: s.id, pc: { id: C.id, name: C.name, player: playerOf(C), token: t.id, size: C.system.details.size?.value ?? null, ag: C.system.characteristics.ag?.value ?? null, move: C.system.details.move?.value ?? null } };
}
// -> {set, prevScene, before, startedAt}; stops the script when the table is not free
export async function begin({ flagBuild = null } = {}) {
  let s = await state();
  if (s.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
  if (!s.gm) { console.log("FAIL the hidden Claude login is not a Gamemaster here"); process.exit(1); }
  if (s.players.length) { console.log(`FAIL players are in the game (${s.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
  const startedAt = Date.now(), prevScene = s.active;
  try {
    const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
    check(!!bk?.path, "0. the world is backed up before anything changes", bk);
    info(`backup: ${bk?.path} (${bk?.files} files)`);
  } catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
  if (flagBuild && !(await ev(flagBuild).catch(() => false))) {
    info("this login runs older files: reloading it");
    if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
    check(await ev(flagBuild).catch(() => false), "0. this login runs the build's files");
  }
  await hushFights();
  await inPage(installFights);
  await inPage(install);
  const before = await campaign();
  const set = await inPage(makeScene, { SCENE, WALL_COL, WALL_ROWS });
  if (set.error) { fail("set-up", set.error); finish(); }
  await ev(`MalusFight.ask("quiet", true)`, 15000).catch(() => null);   // the fight's lines wake no DM
  info(`the copy: ${set.pc.name} (played by ${set.pc.player}), Move ${set.pc.move}; the table's window: ${s.table}`);
  return { set, prevScene, before, startedAt };
}
export const campaign = () => inPage(() => game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "buildBin"))
  .map((a) => JSON.stringify({ name: a.name, items: a.items.size, wounds: a.system?.status?.wounds?.value, fate: a.system?.status?.fate?.value, mount: a.system?.status?.mount?.id ?? "",
    coin: a.items.filter((i) => i.type === "money").map((i) => i.system?.quantity?.value).join(",") })));
export async function cleanup(by = "flying test (#214)") {
  return inPage(async (by) => {
    const fl = window.__fl, out = [], at = new Date().toISOString().slice(0, 10);
    for (const c of [...game.combats].filter((c) => c.getFlag("world", "flyingTest"))) await c.delete();
    if (globalThis.MalusRounds) MalusRounds.hold = false;
    const folder = game.folders.find((f) => f.type === "Scene" && f.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Scene" }));
    for (const s of game.scenes.filter((x) => x.getFlag("world", "flyingTest") && !x.getFlag("world", "buildBin"))) {
      if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
      await s.update({ name: `(bin) ${s.name}`, folder: folder.id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
      out.push(`binned scene "${s.name}" (with its ${s.tokens.size} tokens)`);
    }
    for (const a of game.actors.filter((x) => x.getFlag("world", "flyingTest") && !x.getFlag("world", "buildBin"))) out.push(`binned "${await fl.bin(a, by)}"`);
    return out.length ? out : ["nothing to bin"];
  }, by);
}
// reset: false leaves the sandbox as it is (an evening of Dustin's there: build-test/fights-without-players/as-it-was.mjs puts it back)
export async function end({ prevScene, before }, { keep = false, reset = true } = {}) {
  await ev(`MalusFight.ask("quiet", false)`, 15000).catch(() => null);
  if (!keep && reset) {
    const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 180000).catch((e) => `failed: ${e.message}`);
    info(`sandbox reset: ${rs.split("\n").slice(0, 3).join(" | ")}`);
  }
  if (prevScene && prevScene.id !== (await state()).active?.id) {
    await inPage(async (id) => { await game.scenes.get(id)?.activate(); return true; }, prevScene.id).catch(() => null);
    info(`the table is back on ${prevScene.name}`);
  }
  if (!keep) for (const l of await cleanup()) info(`clean-up: ${l}`);
  const after = await campaign();
  check(J(after) === J(before), "the campaign PCs' sheets, purses, mounts and Wounds are as they were", { before, after });
}

// ---------- the pieces ----------
// a flying mount made the copy's, as mount.js makes a bought one (this script's own way, for the code as it is today)
export const makeSteed = ({ pc, sheet, c, r }) => inPage(async ({ pc, sheet, c, r }) => {
  const fl = window.__fl, s = fl.scene(), C = game.actors.get(pc), pack = game.packs.get("wfrp4e-core.actors");
  const e = [...(await pack.getIndex())].find((x) => x.name.toLowerCase() === sheet.toLowerCase());
  if (!e) return { error: `no "${sheet}" in the Core actors` };
  const d = (await pack.getDocument(e._id)).toObject(), name = `zz ${sheet}`;
  delete d._id;
  const owner = game.users.find((u) => !u.isGM && C.testUserPermission(u, "OWNER"));
  Object.assign(d, { name, folder: game.folders.find((f) => f.type === "Actor" && f.name === "Sandbox")?.id ?? null, ownership: { default: 0, [owner.id]: 3 } });
  d.prototypeToken = { ...(d.prototypeToken ?? {}), name, actorLink: true, disposition: 1 };
  d.flags = { ...(d.flags ?? {}), world: { sandbox: true, flyingTest: true, malusMount: { owner: pc, state: "led", carer: "owner", space: "sandbox", made: Date.now(), sheet, from: "wfrp4e-core.actors" } } };
  const a = await Actor.create(d, { skipItems: true, skipSpecialisationChoice: true });
  const [t] = await s.createEmbeddedDocuments("Token", [{ ...(await a.getTokenDocument({ ...fl.px(s, c, r), hidden: false }, { parent: s })).toObject(), flags: { world: { flyingTest: true } } }], { malusMount: true });
  return { id: a.id, name, token: t.id, size: a.system.details.size?.value, move: a.system.details.move?.value, run: a.system.details.move?.run,
    traits: a.items.filter((i) => i.type === "trait" && !(a.system.excludedTraits ?? new Set()).has?.(i.id)).map((i) => `${i.name}${i.system.specification?.value ? ` (${i.system.specification.value})` : ""}`) };
}, { pc, sheet, c, r });
// the copy on the tracker, its own Turn begun, its path cleared -> the fight's id
export const startFight = (tokens) => inPage(async (tokens) => {
  const fl = window.__fl, s = fl.scene();
  if (globalThis.MalusRounds) MalusRounds.hold = true;
  const c = await Combat.create({ scene: s.id, active: true, flags: { world: { flyingTest: true } } });
  await c.createEmbeddedDocuments("Combatant", tokens.map((id, i) => ({ tokenId: id, sceneId: s.id, actorId: fl.tok(id).actorId, initiative: 50 - i })));
  await c.startCombat();
  await fl.sleep(1500);
  return c.id;
}, tokens);
export const fresh = ({ tokens, c, r, e }) => inPage(async ({ tokens, c, r, e }) => {
  const fl = window.__fl, out = [];
  for (const id of [...tokens].reverse()) await fl.put(fl.tok(id), c, r, e);
  for (const id of tokens) { const t = fl.tok(id); try { await t.clearMovementHistory(); } catch {} if (t.getFlag("world", "malusMove")) await t.unsetFlag("world", "malusMove"); out.push(fl.box(t)); }
  await fl.sleep(700);
  return out;
}, { tokens, c, r, e });
export const where = (ids) => inPage((ids) => ids.map((id) => window.__fl.box(window.__fl.tok(id))), ids);

// the player's own move, by squares from where the token stands, as a drag makes it -> what came of it in their window
export const drag = (W, token, dc, dr, { opts = null, action = null, e = null, method = "dragging" } = {}) => W.run(async ({ token, dc, dr, opts, action, e, method }) => {
  const s = game.scenes.find((s) => s.getFlag("world", "flyingTest") && !s.getFlag("world", "buildBin")), t = s?.tokens.get(token);
  if (!t) return { error: "no token" };
  const S = s.dimensions.size, per = s.grid.distance / S, from = { x: t._source.x, y: t._source.y, e: Number(t._source.elevation) || 0 }, n = MalusMoveLimit.refused().length;
  const wp = { x: from.x + dc * S, y: from.y + dr * S, ...(action ? { action } : {}), ...(e === null ? {} : { elevation: e }) };
  const obj = canvas.scene?.id === s.id ? canvas.tokens.get(token) : null;
  let constrain = opts, threw = null;
  // what a real drag asks Foundry for: the token's own drag options in this window
  if (!constrain && typeof obj?._getDragConstrainOptions === "function") { try { constrain = obj._getDragConstrainOptions(); } catch (x) { threw = `_getDragConstrainOptions: ${x.message}`; } }
  try { await t.move([wp], { method, autoRotate: false, showRuler: false, ...(constrain ? { constrainOptions: constrain } : {}) }); } catch (x) { threw = x.message; }
  await new Promise((r) => setTimeout(r, 2200));
  const now = s.tokens.get(token)._source, ref = MalusMoveLimit.refused().slice(n).map((r) => r.line);
  return { asked: Math.round(Math.hypot(dc, dr) * S * per), went: Math.round(Math.hypot(now.x - from.x, now.y - from.y) * per * 10) / 10, e: Number(now.elevation) || 0, refused: ref.at(-1) ?? null, constrain, ...(threw ? { threw } : {}) };
}, { token, dc, dr, opts, action, e, method });
export const press = (W, pc, op, id, value = "") => W.run(async ({ pc, op, id, value }) => { const r = await MalusMount.press(game.actors.get(pc), op, { animal: id, value }); await new Promise((x) => setTimeout(x, 2500)); return r; }, { pc, op, id, value });
