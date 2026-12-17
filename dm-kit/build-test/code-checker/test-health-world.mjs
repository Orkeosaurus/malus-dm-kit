// The code checker's one fix to a game file (brief project-files/briefs/code-checker.md, "How to check it worked"):
// the PC step. The health report (malus-narrator/health.js) wrote its `world` entry twice; the dead first one is
// gone. Run from the clone's top folder, Foundry on Malus with the hidden Claude login in, the DM bridge up and no
// player in the game, after the push is in and the deploy check is clean:
//   node dm-kit/build-test/code-checker/test-health-world.mjs
// It reloads the hidden Claude login's page, reads the report there and at the bridge, and changes nothing in the
// world. Checks:
//   1 the page loads the new health.js (its stamp), and the report still builds and still turns into JSON;
//   2 the report's `world` is the world timeline's health (what Check Malus reads), never the world's id;
//   3 every other entry the report had is still there;
//   4 the bridge holds a report from a window that runs the new file, with `world` in the same shape.
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed. GENERIC: it knows no campaign, PC or player.
import { inPage, reloadClaude, table, fail, info, finish, sleep, j } from "../foundry-automation/lib.mjs";

const STAMP = "health 2026-12-17";
const BRIDGE = "http://127.0.0.1:30777";
const KEYS = ["foundry", "system", "modules", "macros", "dmHelperScript", "paused", "audioLocked", "users", "pcsNoPlayer", "lastClip", "sounds", "soundscape",
  "table", "space", "world", "ranges", "clock", "encounters", "npcWalks", "routineWalks", "routineBusy", "code", "reportedBy"];
const check = (ok, what, got) => (ok ? console.log(`PASS ${what}`) : fail(what, got));
const shape = (w) => (w === null ? "null" : Array.isArray(w) ? "array" : typeof w);

const t = await table();
info(`world ${t.world}, this login ${t.self}, Gamemasters in: ${t.gms.join(", ")}`);
check(await reloadClaude(), "0. the hidden Claude login's page reloaded and is back in the world");

// ---------- 1 to 3: the report as the page builds it ----------
const got = await inPage(async () => {
  const tag = document.querySelector('script[src*="modules/malus-narrator/"]');
  const url = (tag ? tag.src.replace(/[^/]*$/, "") : "/modules/malus-narrator/") + "health.js?t=" + Date.now();
  try {
    const m = await import(url);
    const block = await m.healthBlock();
    const direct = (await globalThis.MalusWorld?.health?.()) ?? null;
    const keysOf = (x) => (x && typeof x === "object" ? Object.keys(x).sort() : null);
    return { url, stamp: m.HEALTH_BUILD, keys: Object.keys(block), world: block.world === null ? null : typeof block.world,
      worldKeys: keysOf(block.world), directKeys: keysOf(direct), worldId: game.world.id, json: JSON.stringify(block).length };
  } catch (e) { return { url, error: String(e?.stack ?? e) }; }
});
if (got?.error) { fail("1. the page loads health.js and builds the report", got); finish("PC test"); }
check(got.stamp === STAMP, `1a. the page gets the new health.js (${STAMP})`, got.stamp);
check(got.json > 2, "1b. the report builds and turns into JSON", got);
check(got.world === null || got.world === "object", "2a. the report's world entry is the timeline's health or nothing, never the world's id", got.world);
check(j(got.worldKeys) === j(got.directKeys), "2b. it holds what the world timeline answers when asked itself", { report: got.worldKeys, timeline: got.directKeys });
info(`the world timeline's health in the report: ${got.worldKeys ? got.worldKeys.join(", ") : "none (the timeline is not loaded in this window)"}`);
const missing = KEYS.filter((k) => !got.keys.includes(k)), extra = got.keys.filter((k) => !KEYS.includes(k));
check(!missing.length, "3. every entry the report had is still there", { missing });
if (extra.length) info(`entries newer than this test: ${extra.join(", ")}`);

// ---------- 4: the report the bridge holds (posted by the table's Gamemaster window every 20 s) ----------
let held = null, err = null;
const until = Date.now() + 75000;
while (Date.now() < until) {
  try {
    held = await (await fetch(`${BRIDGE}/health`, { signal: AbortSignal.timeout(4000) })).json();
    err = null;
    if (held?.health?.code?.health === STAMP && held.health_seconds !== null && held.health_seconds < 30) break;
  } catch (e) { err = String(e?.message ?? e); }
  await sleep(5000);
}
if (err) fail("4. the DM bridge answers /health (start it first: Start Malus, or node tools/start-foundry.mjs)", err);
else {
  const h = held?.health ?? null;
  check(h?.code?.health === STAMP && held.health_seconds < 30,
    `4a. the bridge holds a fresh report from a window that runs the new file (reported by ${h?.reportedBy ?? "nobody"})`,
    { stamp: h?.code?.health ?? null, seconds: held?.health_seconds ?? null, reportedBy: h?.reportedBy ?? null,
      hint: "a Gamemaster window on an old page: node dm-kit/build-test/reload-gm/reload-gm.mjs, then run this again" });
  check(h && "world" in h && ["null", "object"].includes(shape(h.world)), "4b. its world entry is what Check Malus reads: the timeline's health or nothing", h ? shape(h.world) : null);
}
finish("PC test");
