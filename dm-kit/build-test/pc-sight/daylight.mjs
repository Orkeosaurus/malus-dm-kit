// Daylight on the sandbox inn (2026-11-27, thread "Fix Lambert going blind again"). The real check for the Scene Maker's
// daylight fix: every ready map above ground now gets Foundry's global light by day (scene-maker.js daylit()), so a PC
// with no Night Vision sees the room. For the PC step, after the deploy (scene-maker.js, map-catalogue.json):
//
//   node dm-kit/build-test/pc-sight/daylight.mjs
//
// It reopens the sandbox hub "The Old Toll Inn" quietly (Scene Maker open, go: false: no scene switch, nobody moved),
// which brings its daylight in line, then reads it back. That is the only change; it touches no campaign scene and
// lists the campaign's places that will get daylight the next time they are opened. Back up the world first.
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
const HUB = "The Old Toll Inn";

const read = () => inPage((hub) => {
  const sc = game.scenes.find((s) => s.name === hub && s.getFlag("world", "tutorial"));
  if (!sc) return null;
  const e = sc.environment ?? {};
  const lam = sc.tokens.find((t) => /^Lambert/.test(t.actor?.name ?? ""));
  return { id: sc.id, darkness: e.darknessLevel, global: !!e.globalLight?.enabled, max: e.globalLight?.darkness?.max ?? null,
    lambert: lam ? { sight: lam.sight?.enabled, range: lam.sight?.range } : null,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name), active: game.scenes.active?.name ?? null };
}, HUB);

const before = await read();
if (!before) { console.log(`FAIL  no sandbox scene "${HUB}"`); process.exit(1); }
console.log(`INFO  before: darkness ${before.darkness}, daylight ${before.global} (max ${before.max}), Lambert's token ${JSON.stringify(before.lambert)}, active "${before.active}", players on: ${before.players.join(", ") || "none"}`);
check("nobody but GMs is logged in", !before.players.length, before.players.join(", "));
if (failed) process.exit(1);

const r = await inPage(async (hub) => {
  const m = game.macros.getName("Scene Maker");
  if (!m) return "(no Scene Maker macro)";
  try { return String(await m.execute({ args: { space: "sandbox", action: "open", place: hub, go: false } }) ?? ""); } catch (e) { return `(threw: ${e.message})`; }
}, HUB);
console.log(`INFO  Scene Maker open: ${r.split("\n")[0]}`);
check("open answered without an error", /^(Already prepared|Prepared)/.test(r), r.slice(0, 200));

const after = await read();
console.log(`INFO  after: darkness ${after.darkness}, daylight ${after.global} (max ${after.max}), active "${after.active}"`);
check("the inn has daylight", after.global && Number(after.max) > 0, `max ${after.max}`);
check("its darkness lets the daylight show (it is day there)", Number(after.darkness) <= Number(after.max ?? 0), `darkness ${after.darkness}`);
check("the active scene did not change", after.active === before.active, `${before.active} -> ${after.active}`);
check("Lambert's token still has its sight on", !!after.lambert?.sight, JSON.stringify(after.lambert));

const later = await inPage(() => game.scenes.filter((s) => s.getFlag("world", "sceneMaker")?.place && !s.getFlag("world", "tutorial")
  && !s.environment?.globalLight?.enabled && !s.getFlag("world", "sceneMaker")?.underground).map((s) => `${s.name} (${s.getFlag("world", "sceneMaker")?.map})`));
console.log(`INFO  campaign places with no daylight yet (they get it when next opened, unless underground): ${later.join("; ") || "none"}`);
process.exit(failed ? 1 : 0);
