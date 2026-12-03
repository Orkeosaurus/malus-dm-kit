// Square grids on the battle maps (spec #83, 2026-11-30): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/square-grid.md ("How to check it worked", "On the PC"). Run the parts in this order:
//
//   node dm-kit/build-test/square-grid/test-square-grid.mjs --probe     check 4 and part D: core.gridDiagonals (set to 4
//                                                                        if it is not, the old value printed), what move()
//                                                                        does with a snapped waypoint, getSnappedPosition for
//                                                                        a one- and a two-square token, the ruler's 10 yards
//   node dm-kit/build-test/square-grid/test-square-grid.mjs --dry       check 5: Scene Maker squares {dry: true}
//   --skip "<name>;<name>"   with --dry and --run: scenes that are no battle map though the rule takes them (a book's
//                            town map, a picture of a crew), left alone; the PC step names them from the dry list
//   node dm-kit/build-test/square-grid/test-square-grid.mjs --run       check 6: a world backup, then the real pass over
//                                                                        every place map; every token on them on a square
//   node dm-kit/build-test/square-grid/test-square-grid.mjs             checks 7 to 11 on sandbox test scenes
//   node dm-kit/build-test/square-grid/test-square-grid.mjs --cleanup   bins the test scenes (after Dustin's look)
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), no player logged in, the
// push deployed (tools/deploy.ps1) and the Gamemaster window reloaded (reload-gm.mjs, PC step 3). Run it from the
// clone's top folder. Every part that changes the world backs it up first (tools/world-cli/pc.mjs backupWorld).
// The test scenes are sandbox scenes named "zz Squares ..." flagged world.squaresTest; the fight is a Combat on one of
// them, deleted at the end. Nothing but --run touches a campaign scene, and --run only as the brief's pass does.
// After --run, look at five ready maps of different makers with tools/world-change.mjs picture (the names are printed):
// the squares on the art, lined up with its painted squares where it has them, every token inside one square.
// Prints PASS / FAIL / INFO; exits 1 on a FAIL.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const ARGS = process.argv.slice(2), MODE = ARGS.find((x) => /^--(probe|dry|run|cleanup)$/.test(x))?.slice(2) ?? "checks";
const SKIP = ARGS.includes("--skip") ? String(ARGS[ARGS.indexOf("--skip") + 1] ?? "").split(";").map((x) => x.trim()).filter(Boolean) : [];
let page;
const inPage = (fn, arg = null, ms = 600000) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);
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
  const byName = (n) => game.scenes.find((s) => s.name === n && !s.getFlag("world", "buildBin")) ?? null;
  // a token's corner on a crossing of its scene's squares (Foundry's lines cross at the canvas corner)
  const onSq = (t) => { const g = t.parent.grid.size, h = Math.max(1, Math.round(t.width ?? 1)); return Math.abs(t.x / g - Math.round(t.x / g)) < 0.01 && Math.abs(t.y / g - Math.round(t.y / g)) < 0.01 && h > 0; };
  window.__sq = {
    run, byName, onSq, sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    SM: (a) => run("Scene Maker", { space: "sandbox", ...a }),
    SMall: (a) => run("Scene Maker", a),
    mark: async (s) => { if (s && !s.getFlag("world", "squaresTest")) await s.update({ "flags.world.squaresTest": true, navigation: false }); return s; },
    plant: async (td, x, y) => { await td.move([{ x, y, snapped: true }], { method: "api", animate: false, showRuler: false, constrainOptions: { ignoreWalls: true, ignoreCost: true } }).catch(() => null);
      const now = td.parent.tokens.get(td.id); if (Math.hypot(now.x - x, now.y - y) > 2) await now.update({ x, y }, { animate: false }); return td.parent.tokens.get(td.id); }
  };
  const w = `worlds/${game.world.id}/dm-helper`;
  const [sm, pl] = await Promise.all([get(`${w}/scene-maker.js`), get(`${w}/placement.js`)]);
  return { ready: game.ready, gm: game.user.isGM, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    deployed: { sceneMaker: sm.includes("async function squaresPass"), placement: pl.includes("const SQ = !!map.grid?.square"),
      npc: typeof globalThis.MalusNPC?.gridOf === "function" } };
}

// check 4 and part D: read before anything is changed; the diagonal rule set to 4 when it is not
async function probe() {
  const P = window.__sq, out = {};
  out.diagonals = game.settings.get("core", "gridDiagonals");
  if (out.diagonals !== 4) { await game.settings.set("core", "gridDiagonals", 4); out.setTo = game.settings.get("core", "gridDiagonals"); }
  let s = P.byName("zz Squares probe");
  if (!s) { out.open = await P.SM({ action: "open", place: "zz Squares probe", map: "seven-rays-inn", time: "day", go: false, card: false, mood: null }); s = P.byName("zz Squares probe"); }
  if (!s) return { ...out, error: `no probe scene: ${out.open}` };
  await P.mark(s);
  out.grid = { type: s.grid.type, size: s.grid.size, distance: s.grid.distance, units: s.grid.units, color: s.grid.color, alpha: s.grid.alpha };
  const old = s.tokens.filter((t) => /^zz /.test(t.name)).map((t) => t.id);
  if (old.length) await s.deleteEmbeddedDocuments("Token", old);
  out.cast = await P.SM({ action: "cast", place: s.name, who: [{ name: "Human", label: "zz One", at: "taproom", hidden: false, side: "neutral" }, { name: "Horse", label: "zz Two", at: "yard", hidden: false, side: "neutral" }] });
  const one = s.tokens.find((t) => t.name === "zz One"), two = s.tokens.find((t) => t.name.startsWith("zz Two"));
  const g = s.grid.size;
  out.snapped = {};
  for (const td of [one, two].filter(Boolean)) {
    try { out.snapped[td.name] = { width: td.width, at: { x: td.x, y: td.y }, foundry: td.getSnappedPosition({ x: td.x + g * 0.3, y: td.y + g * 0.4 }), from: { x: td.x + g * 0.3, y: td.y + g * 0.4 } }; }
    catch (e) { out.snapped[td.name] = { error: e.message }; }
  }
  // a snapped waypoint: does move() arrive, and what distance does Foundry give it?
  if (one) {
    const to = { x: one.x + 2 * g, y: one.y };
    let said = null, err = null;
    try { said = await one.move([{ ...to, snapped: true }], { method: "api", showRuler: false, constrainOptions: { ignoreWalls: true, ignoreCost: true } }); } catch (e) { err = e.message; }
    await P.sleep(2500);
    const now = s.tokens.get(one.id);
    let measured = null; try { measured = now.measureMovementPath?.([{ x: to.x - 2 * g, y: to.y }, to])?.distance ?? null; } catch (e) { measured = `(${e.message})`; }
    out.move = { said: typeof said === "object" ? "object" : said, err, arrived: Math.hypot(now.x - to.x, now.y - to.y) <= 2, measured,
      history: (() => { try { return now.movementHistory?.length ?? null; } catch { return null; } })() };
  }
  // the ruler: two straight squares and two diagonal ones
  const o = { x: s.dimensions.sceneX + 5 * g + g / 2, y: s.dimensions.sceneY + 5 * g + g / 2 };
  try { out.ruler = s.grid.measurePath([o, { x: o.x + 2 * g, y: o.y }, { x: o.x + 4 * g, y: o.y + 2 * g }]).distance; } catch (e) { out.ruler = `(${e.message})`; }
  return out;
}

// check 5 and 6: the pass, dry and real; afterwards every token on a place map on its square
async function pass(a) {
  const P = window.__sq, out = {};
  out.answer = await P.SMall({ action: "squares", dry: !!a.dry, skip: a.skip });
  if (a.dry) {
    const rows = out.answer.split("\n").filter((l) => /^- /.test(l));
    out.names = rows.map((l) => l.slice(2).replace(/: (square, |2 yards|grid kept).*$/, ""));
    // nothing rescaled: a scene already at another scale must not be in the list; nor a binned one
    out.rescaled = out.names.filter((n) => { const x = game.scenes.find((y) => y.name === n); return x && Number(x.grid.distance) > 0 && Number(x.grid.distance) !== 2 && /^(yd|yds|yards?)$/i.test(x.grid.units ?? ""); });
    out.binned = out.names.filter((n) => /^\(bin\) /.test(n));
    // for the PC step's own look: every listed scene with no walls (a town map, a region map, a picture is never walled)
    out.noWalls = out.names.filter((n) => { const x = game.scenes.find((y) => y.name === n); return x && !x.walls.size; });
    out.wrongIn = out.names.filter((n) => { const s = game.scenes.find((x) => x.name === n); const f = s?.getFlag("world", "sceneMaker") ?? {};
      return !!(f.journey || f.town || s?.getFlag("world", "travel") || s?.getFlag("world", "gmScreen") || /^GM Screen/i.test(n) || /^(mi|miles?)$/i.test(s?.grid?.units ?? "")); });
    return out;
  }
  const place = game.scenes.filter((s) => s.getFlag("world", "squaresBefore"));
  out.changed = place.length;
  out.notSquare = place.filter((s) => s.grid.type !== 1).map((s) => s.name);
  out.offSquare = [];
  for (const s of place) for (const t of s.tokens) if (!P.onSq(t)) out.offSquare.push(`${s.name}: ${t.name} at ${t.x},${t.y}`);
  // five ready maps of different makers, for the pictures
  const pick = (re) => place.find((s) => re.test(String(s.getFlag("world", "sceneMaker")?.source ?? s._stats?.compendiumSource ?? "")) || re.test(s.folder?.name ?? ""))?.name ?? null;
  out.look = { "Enemy in Shadows fan map": pick(/eis-maps|Fan Maps/i), "Racooze map": pick(/racooze/i), "Core scene": pick(/wfrp4e-core/i), "Imperial Zoo scene": pick(/wfrp4e-zoo/i),
    "Night of Blood's inn": place.find((s) => /night of blood/i.test(s.folder?.name ?? "") && /inn/i.test(s.name))?.name ?? pick(/night ?of ?blood|wfrp4e-nob/i) };
  out.journey = game.scenes.filter((s) => s.getFlag("world", "sceneMaker")?.journey || s.getFlag("world", "travel")).map((s) => `${s.name}: type ${s.grid.type}`);
  // the players' GM screen (the gmScreen flag) is gridless; the GM's rules side "GM Screen" was square before the pass,
  // so every GM screen is checked only for being left as it was (no squaresBefore flag)
  out.screen = game.scenes.filter((s) => /^GM Screen/i.test(s.name) || s.getFlag("world", "gmScreen")).map((s) => `${s.name}: type ${s.grid.type}${s.getFlag("world", "gmScreen") ? " (players' side)" : ""}${s.getFlag("world", "squaresBefore") ? " CHANGED by the pass" : ""}`);
  return out;
}

// checks 7 to 11
async function checks() {
  const P = window.__sq, N = globalThis.MalusNPC, out = {};
  const T = { ready: "zz Squares ready", room: "zz Squares room", dun: "zz Squares dungeon" };
  // the test's own tokens on its own scenes: the "zz" ones and the sandbox PC copy 8a puts there (a token, never an actor)
  const ownTok = (t) => /^zz /.test(t.name) || !!t.actor?.getFlag("world", "tutorialCopy");
  for (const n of Object.values(T)) { const s = P.byName(n); if (s?.getFlag("world", "squaresTest")) { const own = s.tokens.filter(ownTok).map((t) => t.id); if (own.length) await s.deleteEmbeddedDocuments("Token", own); } }
  // 7. open, build, make: each square, 2 yd; a cast of five behind the bar on square centres, none on a wall or each other
  if (!P.byName(T.ready)) out.open = await P.SM({ action: "open", place: T.ready, map: "timber-inn", time: "day", go: false, card: false, mood: null });
  if (!P.byName(T.room)) out.build = await P.SM({ action: "build", place: T.room, kind: "room", rooms: ["taproom", "cellar"] });
  if (!P.byName(T.dun)) out.make = await P.SM({ action: "make", place: T.dun, kind: "dungeon", by: "human", go: false });
  out.grids = {};
  for (const n of Object.values(T)) { const s = await P.mark(P.byName(n)); out.grids[n] = s ? { type: s.grid.type, distance: s.grid.distance, units: s.grid.units, size: s.grid.size, color: String(s.grid.color), alpha: s.grid.alpha, thickness: s.grid.thickness } : null; }
  const s = P.byName(T.ready);
  if (!s) return { ...out, error: "the ready map was not opened" };
  const g = s.grid.size;
  out.cast = await P.SM({ action: "cast", place: T.ready, who: [{ name: "Human", label: "zz Barfolk", count: 5, at: "behind the bar", hidden: false, side: "neutral" }] });
  const five = s.tokens.filter((t) => t.name.startsWith("zz Barfolk"));
  out.five = five.map((t) => ({ name: t.name, x: t.x, y: t.y, onSq: P.onSq(t) }));
  out.check = await P.SM({ action: "check", place: T.ready });
  // 8. a walk: it ends on a square; its yards against Foundry's own measure of the walk
  const w = five[0];
  if (w) {
    out.walk = await P.SM({ action: "move", place: T.ready, who: w.name, to: "the taproom", open: true });
    await P.sleep(1500);
    const now = s.tokens.get(w.id);
    out.walkEnd = { x: now.x, y: now.y, onSq: P.onSq(now) };
    out.walkSaid = Number((String(out.walk).match(/(\d+(?:\.\d+)?) yards/) ?? [])[1] ?? NaN);
    try { const h = now.movementHistory ?? []; out.walkFoundry = h.length ? now.measureMovementPath(h).distance : null; } catch (e) { out.walkFoundry = `(${e.message})`; }
  }
  // 8a. Engaged on squares: a foe beside a PC copy, one melee attack, the PC copy steps back one square (one empty
  // square between them): no longer Engaged, and the "left a foe's reach" fact comes
  const copy = game.actors.find((x) => x.type === "character" && x.getFlag("world", "tutorialCopy") && x.getFlag("world", "tutorialOf") !== x.id);
  out.cast2 = await P.SM({ action: "cast", place: T.ready, who: [{ name: "Human", label: "zz Foe", at: "the taproom", hidden: false, side: "hostile", appears: true }] });
  const foe = s.tokens.find((t) => t.name === "zz Foe");
  if (copy && foe) {
    let pc = s.tokens.find((t) => t.actorId === copy.id);
    if (!pc) { const o = (await copy.getTokenDocument({}, { parent: s })).toObject(); o.x = foe.x + g; o.y = foe.y; o.hidden = false; [pc] = await s.createEmbeddedDocuments("Token", [o]); }
    pc = await P.plant(pc, foe.x + g, foe.y);
    const c = await Combat.create({ scene: s.id, active: true });
    try {
      await c.createEmbeddedDocuments("Combatant", [foe, pc].map((t) => ({ tokenId: t.id, sceneId: s.id, actorId: t.actorId })));
      await c.startCombat();
      await N.noteMelee(s.tokens.get(foe.id), s.tokens.get(pc.id), c.round, c);
      out.engagedBefore = N.engagedWith(s.tokens.get(foe.id)).map((t) => t.name);
      out.diagonalReach = N.inReach(s.tokens.get(foe.id), { ...s.tokens.get(pc.id), x: foe.x + g, y: foe.y + g, parent: s, width: pc.width, height: pc.height });
      const fromBox = { x: pc.x, y: pc.y, w: pc.width * g, h: pc.height * g };
      const moved = await P.plant(s.tokens.get(pc.id), foe.x + 2 * g, foe.y);
      out.gap = { foe: [foe.x, foe.y], pc: [moved.x, moved.y] };
      out.engagedAfter = N.engagedWith(s.tokens.get(foe.id)).map((t) => t.name);
      // the module's own move hook (this login is the table GM) may already have told the fact for this turn when
      // the step back took two updates, so ask for it on a turn of its own (the fact is told once a turn)
      out.foeSide = { foe: s.tokens.get(foe.id)?.disposition, foes: N.foes ? N.foes(s.tokens.get(pc.id), s.tokens.get(foe.id)) : "(foes not exported)" };
      out.leftFact = N.pcMoved(s.tokens.get(pc.id), 2, fromBox, { now: { combat: c.id, round: Number(c.round), turn: -1 }, combat: c });
    } finally { await c.delete(); }
  } else out.engagedError = `no ${copy ? "foe" : "sandbox PC copy"}`;
  // 9. a journey map and the GM screen are still gridless
  out.journey = game.scenes.filter((x) => x.getFlag("world", "sceneMaker")?.journey || x.getFlag("world", "travel")).map((x) => x.grid.type);
  out.screen = game.scenes.filter((x) => /^GM Screen/i.test(x.name) || x.getFlag("world", "gmScreen")).map((x) => ({ name: x.name, type: x.grid.type, players: !!x.getFlag("world", "gmScreen"), changed: !!x.getFlag("world", "squaresBefore") }));
  // 10. undo on one test scene: the dungeon made gridless with a token off its square, the pass, undo, the pass again
  const d = P.byName(T.dun);
  if (d) {
    await d.update({ "grid.type": 0 });
    await d.unsetFlag("world", "squaresBefore");
    out.cast3 = await P.SM({ action: "cast", place: T.dun, who: [{ name: "Human", label: "zz Undo", at: "centre", hidden: false, side: "neutral" }] });
    let u = d.tokens.find((t) => t.name === "zz Undo");
    u = await P.plant(u, u.x + Math.round(d.grid.size * 0.37), u.y + Math.round(d.grid.size * 0.21));
    const before = { type: d.grid.type, x: u.x, y: u.y };
    out.p1 = await P.SMall({ action: "squares", scene: T.dun });
    const mid = { type: d.grid.type, x: d.tokens.get(u.id).x, y: d.tokens.get(u.id).y, onSq: P.onSq(d.tokens.get(u.id)) };
    out.undo = await P.SMall({ action: "squares", scene: T.dun, undo: true });
    const back = { type: d.grid.type, x: d.tokens.get(u.id).x, y: d.tokens.get(u.id).y };
    out.p2 = await P.SMall({ action: "squares", scene: T.dun });
    out.undoTrip = { before, mid, back, again: { type: d.grid.type, onSq: P.onSq(d.tokens.get(u.id)) } };
  }
  // 11. the sandbox reset: every sandbox token still on a square
  out.reset = await P.run("Sandbox setup", { action: "reset" });
  // a token can be caught part way along a walk (an NPC routine's waypoints are not squares): wait for the map to
  // settle, up to 30 seconds, and say who was caught on the way
  const offNow = () => { const l = []; for (const x of game.scenes.filter((x) => x.getFlag("world", "tutorial") && !x.getFlag("world", "squaresTest") && x.grid.type === 1)) for (const t of x.tokens) if (!P.onSq(t)) l.push(`${x.name}: ${t.name} at ${t.x},${t.y}`); return l; };
  out.sandboxOff = offNow(); out.sandboxOffFirst = [...out.sandboxOff];
  for (let i = 0; i < 15 && out.sandboxOff.length; i++) { await new Promise((r) => setTimeout(r, 2000)); out.sandboxOff = offNow(); }
  return out;
}

async function cleanup({ by }) {
  const out = [], BIN = "Build bin", at = new Date().toISOString().slice(0, 10);
  const folder = async (type) => game.folders.find((f) => f.type === type && f.name === BIN) ?? await Folder.create({ name: BIN, type });
  for (const s of game.scenes.filter((x) => x.getFlag("world", "squaresTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    const own = s.tokens.filter((t) => /^zz /.test(t.name) || !!t.actor?.getFlag("world", "tutorialCopy")).map((t) => t.id);
    if (own.length) await s.deleteEmbeddedDocuments("Token", own);
    await s.update({ name: `(bin) ${s.name}`, folder: (await folder("Scene")).id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
    out.push(`binned scene "${s.name}"${own.length ? ` (its ${own.length} test token(s) taken off first)` : ""}`);
  }
  return out.length ? out : ["no test scenes left"];
}

// ---------- the run ----------
const f = await findGamePage();
page = f.page;
if (!page) { console.log("FAIL  the hidden Claude login is not in the world (Edge on port 9333)"); process.exit(1); }
const env = await inPage(setup);
check("the Claude login is a GM in the world", env.ready && env.gm, JSON.stringify(env));
if (env.players?.length) { console.log(`FAIL  players are logged in (${env.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
check("deployed: scene-maker.js has squares, placement.js snaps, the narrator module has gridOf (reload the window if not)", Object.values(env.deployed).every(Boolean), JSON.stringify(env.deployed));
if (!Object.values(env.deployed).every(Boolean)) process.exit(1);

if (MODE !== "dry") {
  try {
    const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
    check("world backed up before anything changes", !!bk?.path, `${bk?.path} (${bk?.files} files)`);
  } catch (e) { console.log(`FAIL  world backup: ${e.message}`); process.exit(1); }
}

if (MODE === "cleanup") { info("clean-up", (await inPage(cleanup, { by: "square grid test" })).join("\n")); process.exit(failed ? 1 : 0); }

if (MODE === "probe") {
  const r = await inPage(probe);
  if (r.error) { check("probe scene", false, r.error); process.exit(1); }
  info("core.gridDiagonals was", `${r.diagonals}${r.setTo !== undefined ? `; set to ${r.setTo} (part D)` : " (already 4: nothing set)"}`);
  check("core.gridDiagonals is 4 (ALTERNATING_1) now", (r.setTo ?? r.diagonals) === 4, `${r.diagonals} -> ${r.setTo}`);
  check("a ready map opened now is square, 2 yd, its maker's size kept", r.grid.type === 1 && r.grid.distance === 2 && r.grid.units === "yd", JSON.stringify(r.grid));
  info("getSnappedPosition", JSON.stringify(r.snapped));
  for (const [n, v] of Object.entries(r.snapped)) if (v.foundry) {
    const g = r.grid.size;
    check(`${n} (width ${v.width}) was cast where Foundry snaps it (getSnappedPosition from a point off it gives it back)`,
      Math.abs(v.foundry.x - v.at.x) < 1 && Math.abs(v.foundry.y - v.at.y) < 1 && Math.abs(v.at.x / g - Math.round(v.at.x / g)) < 0.01 && Math.abs(v.at.y / g - Math.round(v.at.y / g)) < 0.01, JSON.stringify(v));
  }
  info("move() with a snapped waypoint", JSON.stringify(r.move));
  check("move() with a snapped waypoint arrives", !!r.move?.arrived, JSON.stringify(r.move));
  check("the ruler: two straight squares and two diagonal ones measure 10 yards (2 + 2 + 2 + 4)", r.ruler === 10, r.ruler);
  info("cast on the probe scene", r.cast);
}

if (MODE === "dry") {
  const r = await inPage(pass, { dry: true, skip: SKIP });
  info("squares {dry: true}", r.answer);
  check("the dry run lists place maps only: no journey map, town map or GM screen", r.names.length > 0 && !r.wrongIn.length, r.wrongIn.join(", ") || `${r.names.length} maps`);
  check("the dry run rescales nothing (no scene set at another scale than 2 yards in the list)", !r.rescaled.length, r.rescaled.join(", "));
  check("the dry run leaves binned scenes alone", !r.binned.length, r.binned.join(", "));
  info("listed scenes with no walls: look at each; one that is no battle map goes in --skip", r.noWalls.join("; ") || "none");
  if (SKIP.length) info("skipped by name", SKIP.join("; "));
}

if (MODE === "run") {
  const r = await inPage(pass, { dry: false, skip: SKIP });
  info("squares", r.answer);
  check("the pass changed place maps and set each square", r.changed > 0 && !r.notSquare.length, `${r.changed} changed; not square: ${r.notSquare.join(", ")}`);
  check("every token on a changed map is on its square", !r.offSquare.length, r.offSquare.slice(0, 20).join("; "));
  check("journey maps still gridless", r.journey.every((x) => /type 0$/.test(x)), r.journey.join(", "));
  check("the GM screen left as it was: the players' side gridless, neither touched by the pass", r.screen.length > 0 && r.screen.every((x) => !/CHANGED/.test(x) && (!/players' side/.test(x) || /type 0 /.test(x))), r.screen.join(", "));
  for (const [k, n] of Object.entries(r.look)) info(`picture to look at (${k})`, n ? `node tools/world-change.mjs picture "${n}"` : "none found");
  console.log("INFO  look at each picture: the squares on the art, lined up with its painted squares where it has them, every token inside one square. Report book scenes in words only.");
}

if (MODE === "checks") {
  const r = await inPage(checks);
  if (r.error) { check("test scenes", false, `${r.error}: ${r.open ?? ""}`); process.exit(1); }
  for (const [n, gd] of Object.entries(r.grids)) check(`7. ${n}: square, 2 yd`, gd && gd.type === 1 && gd.distance === 2 && gd.units === "yd", JSON.stringify(gd));
  for (const n of ["zz Squares room", "zz Squares dungeon"]) { const gd = r.grids[n]; check(`7. ${n}: thin faint dark lines`, gd && gd.color === "#000000" && gd.alpha === 0.2 && gd.thickness === 1, JSON.stringify(gd)); }
  check("7. a cast of five behind the bar: all on square centres", r.five.length === 5 && r.five.every((x) => x.onSq), JSON.stringify(r.five));
  check("7. ... on five different squares", new Set(r.five.map((x) => `${x.x},${x.y}`)).size === 5);
  check("7. ... none on a wall, furniture or each other (check)", /nothing in a wrong place/.test(r.check), r.check);
  info("cast", r.cast);
  check("8. the walk ends on a square", !!r.walkEnd?.onSq, JSON.stringify(r.walkEnd));
  if (typeof r.walkFoundry === "number") check("8. the yards the move reports match Foundry's measure of the walk", Math.abs(r.walkSaid - r.walkFoundry) <= 0.05, `said ${r.walkSaid}, Foundry ${r.walkFoundry}`);
  else info("8. Foundry's measure of the walk", `${r.walkFoundry} (the move said ${r.walkSaid} yards)`);
  info("walk", r.walk);
  if (r.engagedError) check("8a. Engaged on squares", false, r.engagedError);
  else {
    check("8a. after a melee attack the foe is Engaged with the PC copy beside it", r.engagedBefore.length === 1, JSON.stringify(r.engagedBefore));
    check("8a. a foe in a corner square is in reach", r.diagonalReach === true);
    check("8a. one square back (one empty square between): no longer Engaged", r.engagedAfter.length === 0, JSON.stringify({ after: r.engagedAfter, gap: r.gap }));
    check("8a. the \"left a foe's reach\" fact comes", r.leftFact.some((l) => /moved out of zz Foe's reach while Engaged/.test(l)), `${JSON.stringify(r.leftFact)} sides ${JSON.stringify(r.foeSide)}`);
  }
  check("9. journey maps gridless", r.journey.every((x) => x === 0), JSON.stringify(r.journey));
  check("9. the GM screen left as it was: the players' side gridless, neither touched by the pass", r.screen.length > 0 && r.screen.every((x) => !x.changed && (!x.players || x.type === 0)), JSON.stringify(r.screen));
  const u = r.undoTrip;
  check("10. the pass put the test scene on squares and its token on a square", u && u.mid.type === 1 && u.mid.onSq, JSON.stringify(u?.mid));
  check("10. undo put the grid and the token back exactly", u && u.back.type === 0 && u.back.x === u.before.x && u.back.y === u.before.y, JSON.stringify({ before: u?.before, back: u?.back }));
  check("10. the pass again: square, the token on its square", u && u.again.type === 1 && u.again.onSq, JSON.stringify(u?.again));
  info("10. answers", [r.p1, r.undo, r.p2].join("\n"));
  check("11. after a sandbox reset every sandbox token is on a square", !r.sandboxOff.length, r.sandboxOff.join("; "));
  info("11. reset", String(r.reset).split("\n").slice(0, 6).join("\n"));
  if (r.sandboxOffFirst?.length) info("11. caught off a square straight after the reset (then settled?)", r.sandboxOffFirst.join("; "));
  console.log(`INFO  look at the test scenes: ${["zz Squares ready", "zz Squares room", "zz Squares dungeon"].map((n) => `node tools/world-change.mjs picture "${n}"`).join("  and  ")}`);
  console.log("INFO  the test scenes stay for that look; after Dustin's OK: node dm-kit/build-test/square-grid/test-square-grid.mjs --cleanup");
}
console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
