// Moonlit openings (#78, 2026-11-27, thread "Fix Lambert going blind again"). For the PC step, after the deploy
// (scene-maker-dungeon.js, scene-maker.js, the narrator module's total-dark files) and a reload of the GM windows
// (node dm-kit/build-test/reload-gm/reload-gm.mjs or F5):
//
//   node dm-kit/build-test/pc-sight/openings.mjs             makes the test cave, checks it, leaves it for Dustin to see
//   node dm-kit/build-test/pc-sight/openings.mjs --cleanup   bins the test cave (after Dustin's OK)
//
// It makes "zz Moonlit cave test" with the Scene Maker (make, kind cave, features ["opening"], go: false: no scene
// switch, nobody moved) and checks: the map is in total darkness, its opening lights are there and flagged, the
// answer names them; then one test token of Gundrik's sandbox copy (Night Vision) stands in an opening's light (its
// sight comes back) and far from every light (its sight goes to 0), and is taken off again. Nothing else changes.
// Prints PASS / FAIL / INFO lines; exit 1 if any check failed. Self-contained (dm-kit is a link to the DM's folder).

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000";

async function findGamePage() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return null; }
  return pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`)) ?? null;
}
function evaluate(page, expression, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== 1) return;
      clearTimeout(t); ws.close();
      if (m.result?.exceptionDetails) reject(new Error(m.result.exceptionDetails.exception?.description ?? "page error"));
      else resolve(m.result?.result?.value);
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}

const page = await findGamePage();
if (!page) { console.log("FAIL  the hidden Claude login is not in the world"); process.exit(1); }
const inPage = (fn, arg = null) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`);
let failed = 0;
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const PLACE = "zz Moonlit cave test";

if (process.argv.includes("--cleanup")) {
  const out = await inPage(async (place) => {
    const BIN = "Build bin", at = new Date().toISOString().slice(0, 10);
    const f = game.folders.find((x) => x.type === "Scene" && x.name === BIN) ?? await Folder.create({ name: BIN, type: "Scene" });
    const s = game.scenes.find((x) => x.name === place && !x.getFlag("world", "buildBin"));
    if (!s) return "nothing to bin";
    await s.update({ name: `(bin) ${s.name}`, folder: f.id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by: "pc-sight/openings.mjs", at } });
    return `binned scene "${place}"`;
  }, PLACE);
  console.log(`INFO  ${out}`); process.exit(0);
}

const players = await inPage(() => game.users.filter((u) => u.active && !u.isGM).map((u) => u.name));
check("nobody but GMs is logged in", !players.length, players.join(", "));
if (failed) process.exit(1);
const activeBefore = await inPage(() => game.scenes.active?.name ?? null);

const r = await inPage(async (place) => {
  const m = game.macros.getName("Scene Maker");
  if (!m) return "(no Scene Maker macro)";
  try { return String(await m.execute({ args: { space: "sandbox", action: "make", place, kind: "cave", features: ["opening"], go: false } }) ?? ""); } catch (e) { return `(threw: ${e.message})`; }
}, PLACE);
for (const line of r.split("\n").filter((l) => /^(Made|Open to the sky|Opening lights|.*Dark:)/.test(l) || /open to the sky|lets in the sky/.test(l))) console.log(`INFO  ${line}`);
check("make answered", /^Made "/m.test(r), r.slice(0, 200));
check("the answer names the openings", /^Open to the sky: /m.test(r) && /^Opening lights: /m.test(r));

const sc = await inPage((place) => {
  const s = game.scenes.find((x) => x.name === place && !x.getFlag("world", "buildBin"));
  if (!s) return null;
  const ops = s.lights.filter((l) => l.flags?.world?.sceneMaker?.opening || Object.values(l.flags?.world ?? {}).some((v) => v?.opening));
  return { id: s.id, darkness: s.environment?.darknessLevel, global: !!s.environment?.globalLight?.enabled, size: s.grid.size, distance: s.grid.distance,
    lights: s.lights.map((l) => ({ x: l.x, y: l.y, dim: l.config.dim, hidden: l.hidden })), ops: ops.map((l) => ({ id: l.id, x: l.x, y: l.y, dim: l.config.dim, color: l.config.color })),
    dims: { x: s.dimensions.sceneX, y: s.dimensions.sceneY, w: s.dimensions.sceneWidth, h: s.dimensions.sceneHeight }, dark: globalThis.MalusTotalDark?.totalDark(s) ?? null,
    hasSync: typeof globalThis.MalusTotalDark?.syncScene === "function", active: game.scenes.active?.name ?? null };
}, PLACE);
if (!sc) { check("the test cave exists", false); process.exit(1); }
console.log(`INFO  scene ${sc.id}: darkness ${sc.darkness}, global light ${sc.global}; ${sc.lights.length} lights, ${sc.ops.length} openings ${JSON.stringify(sc.ops)}`);
check("the active scene did not change", sc.active === activeBefore, `${activeBefore} -> ${sc.active}`);
check("the cave is in total darkness", sc.dark === true, `darkness ${sc.darkness}, global ${sc.global}`);
check("the mouth and at least one opening in a room are lit", sc.ops.length >= 2, `${sc.ops.length}`);
check("the narrator module's total dark is loaded (reload the GM windows after the deploy)", sc.hasSync);
if (!sc.hasSync || !sc.ops.length) process.exit(1);

// a spot far from every light: walk a grid over the scene and keep the farthest point from any light's reach
const ppu = sc.size / (sc.distance || 2), far = (() => {
  let best = null;
  for (let x = sc.dims.x + 100; x < sc.dims.x + sc.dims.w; x += 100) for (let y = sc.dims.y + 100; y < sc.dims.y + sc.dims.h; y += 100) {
    const gap = Math.min(...sc.lights.map((l) => Math.hypot(l.x - x, l.y - y) - (l.dim || 0) * ppu));
    if (!best || gap > best.gap) best = { x, y, gap };
  }
  return best;
})();
const op = sc.ops[sc.ops.length - 1];
const res = await inPage(async ({ id, op, far }) => {
  const s = game.scenes.get(id), size = s.grid.size;
  const a = game.actors.find((x) => /^Gundrik.*\(Tutorial\)$/.test(x.name)) ?? game.actors.find((x) => / \(Tutorial\)$/.test(x.name));
  if (!a) return { error: "no sandbox PC copy to test with" };
  const proto = (await a.getTokenDocument()).toObject();
  const [t] = await s.createEmbeddedDocuments("Token", [{ ...proto, name: "zz sight test", actorLink: false, hidden: true, x: op.x - size / 2, y: op.y - size / 2,
    sight: { ...proto.sight, enabled: true, range: 20 }, light: { dim: 0, bright: 0 }, flags: { world: { openingsTest: true } } }], { malusTotalDark: true });
  const read = () => s.tokens.get(t.id)?.sight?.range;
  const out = { actor: a.name };
  await globalThis.MalusTotalDark.syncScene(s); out.inLight = read();
  await t.update({ x: far.x - size / 2, y: far.y - size / 2 }, { malusTotalDark: true, animate: false });
  await globalThis.MalusTotalDark.syncScene(s); out.farAway = read();
  await t.update({ x: op.x - size / 2, y: op.y - size / 2 }, { malusTotalDark: true, animate: false });
  await globalThis.MalusTotalDark.syncScene(s); out.back = read();
  await s.deleteEmbeddedDocuments("Token", [t.id]);   // the test's own token, made above, taken off again
  out.left = s.tokens.filter((x) => x.getFlag("world", "openingsTest")).length;
  return out;
}, { id: sc.id, op, far });
if (res.error) { check("a test token", false, res.error); process.exit(1); }
console.log(`INFO  test token of ${res.actor}: in the opening's light ${res.inLight} yd, far from every light (${Math.round(far.gap / ppu)} yd past the nearest reach) ${res.farAway} yd, back in the light ${res.back} yd`);
check("Night Vision sees in an opening's faint light", res.inLight === 20, `${res.inLight}`);
check("and sees nothing far from every light", res.farAway === 0, `${res.farAway}`);
check("and sees again when back in the light", res.back === 20, `${res.back}`);
check("the test token is gone again", res.left === 0, `${res.left}`);
console.log(`INFO  the test cave "${PLACE}" stays for Dustin to look at; --cleanup bins it`);
process.exit(failed ? 1 : 0);
