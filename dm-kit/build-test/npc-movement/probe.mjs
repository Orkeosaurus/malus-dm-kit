// NPC state and movement (issue #24, brief project-files/briefs/npc-state-movement.md, "How to check it worked":
// "A read-only probe first"). The first step of the build's PC step, before any other code relies on these facts.
//
//   node dm-kit/build-test/npc-movement/probe.mjs             the probe, then its own clean-up
//   node dm-kit/build-test/npc-movement/probe.mjs --cleanup   only the clean-up, after a run that stopped part-way
//
// Run from the clone's top folder with Foundry up, the hidden "Claude" login in the Malus world and no player logged in.
// Part A reads only: Foundry v14's token movement API, and how WFRP4e stores what the rules need on an actor (Movement,
// Advantage, Size, the Stride, Flight, Ethereal and Swarm traits, the Relentless talent, each Condition), read from
// compendium stat blocks held in memory (nothing imported).
// Part B needs a scene with walls, so it backs the world up first (tools/world-cli/pc.mjs backupWorld) and makes one
// throwaway sandbox scene "zz Movement probe" and one actor "zz Movement Probe Walker" (the Core "Human", unchanged),
// both flagged world.movementTest. Only the hidden login looks at that scene (scene.view(), never activate): no
// player's view moves. It walks the token along waypoints, through a closed and an open door, replays the 2026-11-20
// straight-line update across a wall, times the pace, and records what the moveToken hook hands over. The clean-up
// takes the probe's tokens off its own scene and bins the scene and the actor (Build bin), then views the scene the
// hidden login was on.
// Prints PASS / FAIL / INFO lines, then the facts as JSON for the brief's "Choices made in the build"; exits 1 when a
// call the build relies on is missing.
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const CLEANUP_ONLY = process.argv.includes("--cleanup");
const SCENE = "zz Movement probe", WALKER = "zz Movement Probe Walker";
let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const finish = (facts) => {
  if (facts) console.log("FACTS " + JSON.stringify(facts, null, 1));
  console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
  process.exit(fails ? 1 : 0);
};

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const page = found.page;
const inPage = (fn, arg = null, ms = 120000) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);
// Part B's answer holds what Foundry's hooks hand over, which can be a Document or a cyclic object: Chrome then fails to
// return it by value and evaluate() resolves undefined, with no word why (the first PC run, 2026-11-26). So it goes back
// as JSON made in the page (cycles cut, functions named), and a throw comes back as {error} with its stack.
const inPageJSON = async (fn, arg = null, ms = 120000) => {
  const txt = await evaluate(page, `(async () => {
    const safe = (v) => { const seen = new WeakSet(); return JSON.stringify(v, (k, x) => {
      if (typeof x === "function") return "fn";
      if (x && typeof x === "object") { if (seen.has(x)) return "[cycle]"; seen.add(x);
        if (x.documentName && x.id) return \`[\${x.documentName} \${x.id}]\`; }
      return x; }); };
    try { return safe(await (${fn.toString()})(${JSON.stringify(arg)})); }
    catch (e) { return JSON.stringify({ error: "threw: " + String(e?.stack ?? e).slice(0, 1500) }); }
  })()`, ms);
  if (typeof txt !== "string") return { error: `the page gave back ${txt === undefined ? "nothing" : typeof txt} (the browser's own error was not passed on)` };
  try { return JSON.parse(txt); } catch (e) { return { error: "not JSON: " + txt.slice(0, 300) }; }
};

// ---------------------------------------------------------------- the clean-up (also after a broken run)
async function cleanup({ SCENE, WALKER }) {
  const out = [];
  const BIN = "Build bin", at = new Date().toISOString().slice(0, 10), by = "npc-movement probe";
  const folder = async (type) => game.folders.find((f) => f.type === type && f.name === BIN)
    ?? await Folder.create({ name: BIN, type, color: "#5a3a1a", flags: { world: { buildBin: true } } });
  const back = window.__npcProbeBack ?? game.scenes.find((s) => s.active)?.id;
  for (const s of game.scenes.filter((x) => x.getFlag("world", "movementTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) { out.push(`"${s.name}" is the active scene: left alone`); continue; }
    if (canvas?.scene?.id === s.id && back && game.scenes.get(back)) { await game.scenes.get(back).view(); }
    const own = s.tokens.map((t) => t.id);
    if (own.length) await s.deleteEmbeddedDocuments("Token", own);
    await s.update({ name: `(bin) ${s.name}`, folder: (await folder("Scene")).id, navigation: false,
      "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
    out.push(`binned scene "${s.name}"${own.length ? ` (its ${own.length} probe token(s) taken off first)` : ""}`);
  }
  for (const a of game.actors.filter((x) => x.getFlag("world", "movementTest") && !x.getFlag("world", "buildBin"))) {
    await a.update({ name: `(bin) ${a.name}`, folder: (await folder("Actor")).id,
      "flags.world.buildBin": { name: a.name, folder: a.folder?.id ?? null, by, at } });
    out.push(`binned actor "${a.name}"`);
  }
  const left = game.scenes.filter((x) => x.name === SCENE && !x.getFlag("world", "buildBin")).length
    + game.actors.filter((x) => x.name === WALKER && !x.getFlag("world", "buildBin")).length;
  return { out, left };
}

if (CLEANUP_ONLY) {
  const r = await inPage(cleanup, { SCENE, WALKER });
  for (const l of r.out) info(l);
  check(r.left === 0, "clean-up: no probe scene or actor left outside the bin", r);
  finish();
}

// ---------------------------------------------------------------- part A: read only
const A = await inPage(async () => {
  const out = { foundry: game.release?.version ?? game.version, system: `${game.system.id} ${game.system.version}`,
    self: game.user.name, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name) };
  const TD = CONFIG.Token.documentClass.prototype, TO = CONFIG.Token.objectClass?.prototype;
  const fn = (o, k) => (typeof o?.[k] === "function" ? `function(${o[k].length})` : typeof o?.[k]);
  out.tokenDoc = Object.fromEntries(["move", "stopMovement", "pauseMovement", "resumeMovement", "measureMovementPath",
    "getCompleteMovementPath", "testInsideRegion", "getMovementAction"].map((k) => [k, fn(TD, k)]));
  out.tokenObj = TO ? Object.fromEntries(["findMovementPath", "constrainMovementPath", "createTerrainMovementPath",
    "measureMovementPath", "checkCollision", "testInsideRegion"].map((k) => [k, fn(TO, k)])) : null;
  out.movementProps = Object.getOwnPropertyNames(TD).filter((k) => /move|movement/i.test(k));
  out.movementConfig = { actions: Object.keys(CONFIG.Token.movement?.actions ?? {}), defaultAction: CONFIG.Token.movement?.defaultAction ?? null,
    defaultSpeed: CONFIG.Token.movement?.defaultSpeed ?? null, keys: Object.keys(CONFIG.Token.movement ?? {}) };
  out.consts = { door: CONST.WALL_DOOR_STATES, doorTypes: CONST.WALL_DOOR_TYPES, sense: CONST.WALL_SENSE_TYPES,
    moveTypes: CONST.WALL_MOVEMENT_TYPES, dispositions: CONST.TOKEN_DISPOSITIONS, gridless: CONST.GRID_TYPES?.GRIDLESS };
  out.collision = { backends: Object.keys(CONFIG.Canvas?.polygonBackends ?? {}), wallsCheck: fn(canvas?.walls, "checkCollision"),
    moveTest: fn(CONFIG.Canvas?.polygonBackends?.move, "testCollision") };
  out.canvas = { ready: !!canvas?.ready, scene: canvas?.scene?.name ?? null, active: game.scenes.active?.name ?? null };
  out.hooks = Object.fromEntries(Object.entries(Hooks.events ?? {}).filter(([k]) => /move|malusMelee|malusFight|updateToken|updateCombat/i.test(k)).map(([k, v]) => [k, v.length]));
  out.fightEngine = globalThis.MalusFight ? { build: globalThis.MalusFight.build ?? null, running: globalThis.MalusFight.running?.() ?? null } : null;
  // WFRP4e: the stat blocks, from the compendia, as in-memory actors (nothing saved)
  const cfg = game.wfrp4e?.config ?? {};
  out.statusEffects = (cfg.statusEffects ?? CONFIG.statusEffects ?? []).map((e) => e.id);
  out.sizes = cfg.actorSizes ?? null;
  out.actorCalls = Object.fromEntries(["hasCondition", "addCondition", "removeCondition", "setAdvantage", "modifyAdvantage", "has"]
    .map((k) => [k, fn(CONFIG.Actor.documentClass.prototype, k)]));
  const packs = game.packs.filter((p) => p.documentName === "Actor" && /^wfrp4e/.test(p.metadata.packageName ?? p.metadata.package ?? ""));
  out.actorPacks = packs.map((p) => p.collection);
  const want = { human: /^Human$/i, flight: null, stride: null, ethereal: null, swarm: null, bestial: null, size: null };
  const traitWant = { flight: /^Flight/i, stride: /^Stride/i, ethereal: /^Ethereal/i, swarm: /^Swarm/i, bestial: /^Bestial/i, size: /^Size/i };
  const picked = {};
  const read = (a) => {
    const s = a.system ?? {};
    const tr = (a.itemTypes?.trait ?? a.items.filter((i) => i.type === "trait")).map((t) => ({ name: t.name,
      spec: t.system?.specification?.value ?? null, disabled: t.system?.disabled ?? null }));
    const ta = (a.itemTypes?.talent ?? a.items.filter((i) => i.type === "talent")).map((t) => ({ name: t.name,
      adv: t.system?.advances?.value ?? null, max: t.system?.max?.value ?? null }));
    return { name: a.name, type: a.type, move: s.details?.move ?? null, size: s.details?.size ?? null,
      advantage: s.status?.advantage ?? null, wounds: s.status?.wounds ?? null, traits: tr.slice(0, 20), talents: ta.slice(0, 20),
      conditionsField: Object.keys(s.status ?? {}) };
  };
  outer: for (const p of packs) {
    const idx = await p.getIndex();
    for (const e of idx) {
      const human = want.human.test(e.name) && !picked.human;
      const needTrait = Object.keys(traitWant).some((k) => !picked[k]);
      if (!human && !needTrait) continue;
      if (!human && picked._looked >= 400) continue;
      picked._looked = (picked._looked ?? 0) + 1;
      let d;
      try { d = await p.getDocument(e._id); } catch { continue; }
      if (human) picked.human = read(d);
      for (const [k, re] of Object.entries(traitWant)) {
        if (picked[k]) continue;
        if (d.items.some((i) => i.type === "trait" && re.test(i.name))) picked[k] = read(d);
      }
      if (Object.keys(traitWant).every((k) => picked[k]) && picked.human) break outer;
    }
  }
  delete picked._looked;
  out.statBlocks = picked;
  // the Relentless talent and the Stride, Flight, Ethereal, Size traits as items (where their level or rating lives)
  const itemPacks = game.packs.filter((p) => p.documentName === "Item" && /^wfrp4e/.test(p.metadata.packageName ?? p.metadata.package ?? ""));
  out.items = {};
  for (const p of itemPacks) {
    const idx = await p.getIndex();
    for (const n of ["Relentless", "Flight", "Stride", "Ethereal", "Size", "Swarm", "Step Aside"]) {
      if (out.items[n]) continue;
      const e = idx.find((i) => i.name === n || i.name.startsWith(n + " ("));
      if (!e) continue;
      const d = await p.getDocument(e._id);
      out.items[n] = { pack: p.collection, type: d.type, spec: d.system?.specification ?? null, advances: d.system?.advances ?? null,
        max: d.system?.max ?? null, effects: d.effects?.size ?? 0 };
    }
  }
  // a sandbox copy's live numbers (a real token's actor): Movement, Advantage, a Condition's answer
  const copy = game.actors.find((a) => a.type === "character" && a.getFlag("world", "tutorialCopy"));
  if (copy) out.copy = { ...read(copy), prone: copy.hasCondition?.("prone") ? "has" : "none", walkRun: [copy.system?.details?.move?.walk, copy.system?.details?.move?.run] };
  return out;
});
if (!A || A.error) { fail("A. the read-only probe ran in the hidden login's page", A); finish(); }
info(`A. Foundry ${A.foundry}, ${A.system}, as ${A.self}; players logged in: ${A.players.join(", ") || "none"}`);
check(!A.players.length, "A. no player is logged in (part B changes the world)", A.players);
check(/^function/.test(A.tokenDoc.move), "A. TokenDocument#move exists", A.tokenDoc);
info(`A. token movement config: ${JSON.stringify(A.movementConfig)}`);
info(`A. door states ${JSON.stringify(A.consts.door)}, dispositions ${JSON.stringify(A.consts.dispositions)}`);
info(`A. hooks: ${JSON.stringify(A.hooks)}; fight engine: ${JSON.stringify(A.fightEngine)}`);
check(A.statBlocks?.human?.move, "A. the Core Human's Movement is readable", A.statBlocks?.human);
for (const k of ["flight", "stride", "ethereal", "swarm", "bestial", "size"]) {
  const b = A.statBlocks?.[k];
  info(`A. ${k}: ${b ? `${b.name}: ${JSON.stringify(b.traits.filter((t) => new RegExp("^" + k, "i").test(t.name)))} move ${JSON.stringify(b.move)} size ${JSON.stringify(b.size)}` : "no stat block found"}`);
}
info(`A. items: ${JSON.stringify(A.items)}`);
info(`A. status effects: ${A.statusEffects.join(", ")}`);
if (A.players.length) finish({ A });

// ---------------------------------------------------------------- part B: a throwaway scene with walls
let bk;
try {
  bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  pass(`B. world backed up: ${bk.path} (${bk.files} files)`);
} catch (e) { fail("B. world backup", String(e?.message ?? e)); finish({ A }); }

const B = await inPageJSON(async ({ SCENE, WALKER }) => {
  const out = { steps: [] };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__npcProbeBack = canvas?.scene?.id ?? game.scenes.active?.id ?? null;
  // the scene: 3000 x 2000, gridless, 2 yd per 100 px; a wall down x = 1500 with a door at y 900..1100; a short wall
  // across y = 1500 from x = 0 to 1000 (to walk round)
  const scene = game.scenes.find((s) => s.name === SCENE && !s.getFlag("world", "buildBin")) ?? await Scene.create({
    name: SCENE, width: 3000, height: 2000, padding: 0, navigation: false, tokenVision: false,
    grid: { type: CONST.GRID_TYPES.GRIDLESS, size: 100, distance: 2, units: "yd" },
    flags: { world: { movementTest: true, tutorial: true } } });
  if (!scene.walls.size) {
    await scene.createEmbeddedDocuments("Wall", [
      { c: [1500, 0, 1500, 900] }, { c: [1500, 900, 1500, 1100], door: 1, ds: 0 }, { c: [1500, 1100, 1500, 2000] },
      { c: [0, 1500, 1000, 1500] }]);
  }
  const door = scene.walls.find((w) => w.door);
  // the walker: the Core Human, unchanged, as a world actor (flagged, binned at the end)
  let actor = game.actors.find((a) => a.name === WALKER && !a.getFlag("world", "buildBin"));
  if (!actor) {
    let src = null;
    for (const p of game.packs.filter((p) => p.documentName === "Actor" && /^wfrp4e/.test(p.metadata.packageName ?? ""))) {
      const e = (await p.getIndex()).find((i) => i.name === "Human");
      if (e) { src = (await p.getDocument(e._id)).toObject(); break; }
    }
    if (!src) return { error: "no Core Human in the compendia" };
    delete src._id;
    actor = await Actor.create({ ...src, name: WALKER, flags: { ...(src.flags ?? {}), world: { movementTest: true } } });
  }
  await scene.view();
  for (let i = 0; i < 50 && canvas?.scene?.id !== scene.id; i++) await sleep(200);
  await sleep(800);
  out.viewed = canvas?.scene?.id === scene.id;
  const [td] = await scene.createEmbeddedDocuments("Token", [{ ...(await actor.getTokenDocument()).toObject(), x: 450, y: 450,
    name: WALKER, actorLink: false, hidden: false, disposition: -1 }]);
  await sleep(500);
  const tok = () => scene.tokens.get(td.id);
  const seen = [];
  const hid = Hooks.on("moveToken", (doc, movement, operation, user) => {
    if (doc.id !== td.id) return;
    const pick = (o, d = 0) => (o && typeof o === "object" && d < 3
      ? Object.fromEntries(Object.entries(o).slice(0, 25).map(([k, v]) => [k, Array.isArray(v) ? `[${v.length}] ${JSON.stringify(v.slice(0, 3)).slice(0, 300)}` : pick(v, d + 1)]))
      : (typeof o === "function" ? "fn" : o));
    seen.push({ movement: pick(movement), operation: pick(operation), user: typeof user === "string" ? user : user?.id ?? null });
  });
  const snap = (label, extra = {}) => {
    const t = tok(), m = t?.movement;
    const mm = m ? { keys: Object.keys(m), state: m.state ?? null, method: m.method ?? null, constrained: m.constrained ?? null,
      passed: m.passed ? { distance: m.passed.distance, cost: m.passed.cost, n: m.passed.waypoints?.length } : null,
      pending: m.pending ? { distance: m.pending.distance, n: m.pending.waypoints?.length } : null,
      finished: m.finished === undefined ? "absent" : typeof m.finished?.then } : null;
    out.steps.push({ label, x: t?.x, y: t?.y, movement: mm, ...extra });
  };
  const timed = async (label, fn, waitAnim = true) => {
    const t0 = performance.now();
    let r, err = null;
    try { r = await fn(); } catch (e) { err = String(e?.message ?? e); }
    const t1 = performance.now();
    let fin = null;
    try { const f = tok()?.movement?.finished; if (f?.then) fin = await Promise.race([f, sleep(15000).then(() => "timeout")]); } catch (e) { fin = "threw " + e.message; }
    let anim = null;
    if (waitAnim) { try { const p = tok()?.object?.movementAnimationPromise; if (p?.then) { await Promise.race([p, sleep(15000)]); anim = "awaited"; } } catch {} }
    const t2 = performance.now();
    snap(label, { returned: typeof r === "object" ? JSON.stringify(r)?.slice(0, 200) : r, error: err, finished: fin, anim,
      callMs: Math.round(t1 - t0), totalMs: Math.round(t2 - t0) });
  };
  const place = async (x, y) => { await tok().update({ x, y }, { animate: false }); await sleep(300); };
  // malusNpc: does a custom option reach the update operation (and so the hooks), to tell the DM's own moves apart?
  const opts = (speed, extra = {}) => ({ method: "api", showRuler: false, autoRotate: false, animation: { movementSpeed: speed }, malusNpc: "probe", ...extra });
  const upd = [];
  const uid = Hooks.on("updateToken", (doc, changes, options, userId) => {
    if (doc.id === td.id && ("x" in changes || "y" in changes)) upd.push({ malusNpc: options?.malusNpc ?? null, keys: Object.keys(options ?? {}).slice(0, 30),
      movementKeys: Object.keys(options?.movement?.[doc.id] ?? {}).slice(0, 30), userId });
  });

  // 1. a clear 20-yard walk (1000 px) at 4 grid sizes a second: expect about 2.5 s
  await timed("1. clear 20 yd walk at speed 4", () => tok().move([{ x: 1450, y: 450 }], opts(4)));
  // 2. the same back at speed 8: expect about 1.25 s
  await timed("2. clear 20 yd walk at speed 8", () => tok().move([{ x: 450, y: 450 }], opts(8)));
  // 3. waypoints round the short wall: down the open side, along under it
  await place(450, 450);
  await timed("3. three waypoints round the short wall", () => tok().move([{ x: 1150, y: 450 }, { x: 1150, y: 1650 }, { x: 450, y: 1650 }], opts(8)));
  // 4. the 2026-11-20 failure: a plain update across the solid wall
  await place(1000, 450);
  await timed("4. plain update({x}) across the solid wall", () => tok().update({ x: 2000 }), true);
  // 5. move() across the solid wall, walls on
  await place(1000, 450);
  await timed("5. move() across the solid wall", () => tok().move([{ x: 2000, y: 450 }], opts(8)));
  // 6. move() through the closed door
  await place(1000, 950);
  await timed("6. move() through the closed door", () => tok().move([{ x: 2000, y: 950 }], opts(8)));
  // 7. the door opened, then the same move
  await door.update({ ds: CONST.WALL_DOOR_STATES.OPEN });
  await sleep(400);
  await place(1000, 950);
  await timed("7. move() through the open door", () => tok().move([{ x: 2000, y: 950 }], opts(8)));
  await door.update({ ds: CONST.WALL_DOOR_STATES.CLOSED });
  // 8. ignoreWalls through the solid wall
  await place(1000, 450);
  await timed("8. move() with constrainOptions.ignoreWalls", () => tok().move([{ x: 2000, y: 450 }], opts(8, { constrainOptions: { ignoreWalls: true } })));
  // 9. a hidden token walks, on the side of the wall step 8 left it (a plain update back across the wall is cut by the
  // wall too, as step 4 shows: the first PC run, 2026-11-26)
  await tok().update({ hidden: true });
  await timed("9. a hidden token's 10 yd walk", () => tok().move([{ x: 2500, y: 450 }], opts(8)));
  await tok().update({ hidden: false });
  // 10. a gridless measure of a path, if the API has one
  try {
    const m = tok().measureMovementPath?.([{ x: 450, y: 450 }, { x: 1450, y: 450 }]);
    out.measure = m ? { distance: m.distance, cost: m.cost, keys: Object.keys(m) } : "no measureMovementPath";
  } catch (e) { out.measure = "threw " + e.message; }
  // 11. a Token object's own path finder and collision test, if any, on this gridless scene
  try {
    const o = tok().object;
    out.findPath = typeof o?.findMovementPath === "function" ? "present" : "absent";
    const backend = CONFIG.Canvas?.polygonBackends?.move;
    out.collides = backend?.testCollision ? {
      solid: !!backend.testCollision({ x: 1000, y: 500 }, { x: 2000, y: 500 }, { type: "move", mode: "any" }),
      closedDoor: !!backend.testCollision({ x: 1000, y: 1000 }, { x: 2000, y: 1000 }, { type: "move", mode: "any" }),
      clear: !!backend.testCollision({ x: 200, y: 500 }, { x: 1200, y: 500 }, { type: "move", mode: "any" }) } : "no backend";
  } catch (e) { out.collides = "threw " + e.message; }
  // 12. an unlinked token's own actor: do updateActor and createActiveEffect fire for it, and with which name and token?
  try {
    const got = [];
    const h1 = Hooks.on("updateActor", (a, ch) => { if (a.token?.id === td.id || a.id === tok().actor?.id) got.push({ hook: "updateActor", name: a.name, token: a.token?.id ?? null, synthetic: !!a.isToken, wounds: a.system?.status?.wounds?.value }); });
    const h2 = Hooks.on("createActiveEffect", (e) => { const a = e.parent; if (a?.token?.id === td.id) got.push({ hook: "createActiveEffect", name: a.name, token: a.token?.id ?? null, effect: e.name, statuses: [...(e.statuses ?? [])] }); });
    const a = tok().actor;
    const w0 = a.system?.status?.wounds?.value ?? 0;
    await a.update({ "system.status.wounds.value": Math.max(0, w0 - 1) });
    await sleep(400);
    try { await a.addCondition?.("prone"); await sleep(400); out.hasProne = !!a.hasCondition?.("prone"); await a.removeCondition?.("prone"); } catch (e) { out.condError = e.message; }
    await a.update({ "system.status.wounds.value": w0 });
    await sleep(300);
    Hooks.off("updateActor", h1); Hooks.off("createActiveEffect", h2);
    out.synthetic = { actorName: a.name, tokenName: tok().name, isToken: !!a.isToken, events: got.slice(0, 6),
      advantage: a.system?.status?.advantage ?? null, move: a.system?.details?.move ?? null, size: a.system?.details?.size ?? null };
  } catch (e) { out.synthetic = "threw " + e.message; }
  Hooks.off("moveToken", hid);
  Hooks.off("updateToken", uid);
  out.updateHook = upd.slice(0, 3);
  out.hook = seen.slice(0, 4);
  out.hookCount = seen.length;
  out.self = game.user.id;
  return out;
}, { SCENE, WALKER }, 300000);

if (!B || B.error) { fail("B. the movement probe ran", B); }
else {
  check(B.viewed, "B. the hidden login views the probe scene (no player view moved)", B.viewed);
  const s = Object.fromEntries(B.steps.map((x) => [x.label.split(".")[0], x]));
  const near = (a, b) => Math.abs(a - b) <= 2;
  check(s[1] && near(s[1].x, 1450), "B1. a clear move() walks to its waypoint", s[1]);
  info(`B1. 20 yd at speed 4: call ${s[1]?.callMs} ms, all ${s[1]?.totalMs} ms; finished ${JSON.stringify(s[1]?.finished)}; movement ${JSON.stringify(s[1]?.movement)}`);
  info(`B2. 20 yd at speed 8: call ${s[2]?.callMs} ms, all ${s[2]?.totalMs} ms`);
  check(s[3] && near(s[3].x, 450) && near(s[3].y, 1650), "B3. three waypoints are all walked", s[3]);
  info(`B4. update across the wall ends at x = ${s[4]?.x} (2000 asked; under 1500 means the wall cut it)`);
  info(`B5. move() across the wall ends at x = ${s[5]?.x}; constrained ${JSON.stringify(s[5]?.movement?.constrained)}; returned ${s[5]?.returned}; error ${s[5]?.error}`);
  info(`B6. move() through the closed door ends at x = ${s[6]?.x}; returned ${s[6]?.returned}`);
  check(s[7] && near(s[7].x, 2000), "B7. move() through an open door gets through", s[7]);
  info(`B8. ignoreWalls ends at x = ${s[8]?.x}`);
  check(s[9] && near(s[9].x, 2500), "B9. a hidden token walks", s[9]);
  info(`B10. measure: ${JSON.stringify(B.measure)}; B11. path finder ${B.findPath}, collision ${JSON.stringify(B.collides)}`);
  info(`B. moveToken hook fired ${B.hookCount} times; first: ${JSON.stringify(B.hook?.[0])?.slice(0, 1500)}`);
  info(`B12. an unlinked token's own actor: ${JSON.stringify(B.synthetic)?.slice(0, 1500)}; Prone on it: ${B.hasProne} ${B.condError ?? ""}`);
  info(`B. updateToken hook options (does a custom malusNpc option reach it?): ${JSON.stringify(B.updateHook)?.slice(0, 1500)}`);
}

const C = await inPage(cleanup, { SCENE, WALKER });
for (const l of C.out) info(`clean-up: ${l}`);
check(C.left === 0, "clean-up: no probe scene or actor left outside the bin", C);
finish({ A, B, backup: bk?.path });
