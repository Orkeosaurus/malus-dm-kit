// Map rebuild (2026-11-19): seed the starts of the campaign's book and module scenes, for the PC step.
// Brief: project-files/briefs/handoff-map-rebuild.md ("Seed starts for scenes that exist now").
//
//   node dm-kit/build-test/map-rebuild/seed-starts.mjs          list what would be kept (changes nothing)
//   node dm-kit/build-test/map-rebuild/seed-starts.mjs --keep   keep them: rebuild {keep: true, scenes: [...]}
//
// A candidate is a campaign scene with no kept start that the Scene Maker did not make (its places, journeys and
// towns keep their own starts from now on; older ones are kept by the DM when they are as they should begin).
// Keeping writes one JSON file per scene to Data/worlds/malus/scene-starts/; no scene or actor is changed.
// Run it only while the scenes are as they should start, before they are played on, with no player logged in.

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
let page;
const inPage = (fn, arg = null) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`);


async function candidates() {
  const STARTS = `worlds/${game.world.id}/scene-starts`;
  const FP = foundry.applications?.apps?.FilePicker?.implementation ?? FilePicker;
  let kept = new Set();
  try { kept = new Set(((await FP.browse("data", STARTS))?.files ?? []).map((f) => /([A-Za-z0-9]{16})\.json$/.exec(f)?.[1]).filter(Boolean)); }
  catch (e) { /* no starts yet */ }
  const list = game.scenes.filter((s) => !s.getFlag("world", "tutorial") && !s.getFlag("world", "rebuildTest")
    && !s.getFlag("world", "sceneMaker")?.place && !kept.has(s.id));
  return { players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    list: list.map((s) => ({ id: s.id, name: s.name, folder: s.folder?.name ?? "-", tokens: s.tokens.size,
      changed: s._stats?.modifiedTime ? new Date(s._stats.modifiedTime).toISOString().slice(0, 16).replace("T", " ") : "?" })) };
}
async function keepThem(ids) {
  const m = game.macros.getName("Scene Maker");
  return String(await m.execute({ args: { space: "campaign", action: "rebuild", keep: true, why: "seeded before play (PC step)", scenes: ids } }));
}
async function listAll() {
  return String(await game.macros.getName("Scene Maker").execute({ args: { space: "campaign", action: "rebuild", op: "list" } }));
}

async function main() {
  page = await findGamePage();
  if (!page) { console.log("STOP  the hidden Claude login is not in the world"); return 2; }
  const c = await inPage(candidates);
  if (c.players.length) { console.log(`STOP  players are logged in (${c.players.join(", ")})`); return 2; }
  console.log(`${c.list.length} campaign scenes with no kept start (not made by the Scene Maker):`);
  for (const s of c.list) console.log(`  ${s.name}  [folder ${s.folder}, ${s.tokens} tokens, last changed ${s.changed} UTC]`);
  if (!process.argv.includes("--keep")) { console.log("\nNothing kept (list only). Add --keep to keep these as their starts."); return 0; }
  if (!c.list.length) return 0;
  console.log("\n" + await inPage(keepThem, c.list.map((s) => s.id)));
  console.log("\n" + await inPage(listAll));
  return 0;
}

main().then((code) => process.exit(code), (e) => { console.log(`FAIL  ${e.message}`); process.exit(1); });
