// Isometric Perspective's welcome window stays shut on load (thread "Stop the isometric popup on load",
// 2026-11-20; code: malus-narrator/welcome-quiet.js): the real test in Foundry, for the PC step.
// Run from the clone's top folder:
//   node dm-kit/build-test/welcome-quiet/test-welcome-quiet.mjs              (with a fresh-browser player check)
//   node dm-kit/build-test/welcome-quiet/test-welcome-quiet.mjs --no-player  (the hidden Claude login only)
// Needs: Foundry up with the Malus world, the hidden Claude login (Edge, CDP 9333), no player in the game, the
// push taken in (the narrator module is a link, so no deploy). It refuses to run when a player is logged in.
// It reloads the hidden Claude login twice and checks, each time, that the welcome setting is off and that no
// welcome window opened. Then (unless --no-player) it logs "Dustin (Player)" in from a brand-new headless Edge
// profile, whose browser has never saved the setting (so the module's default, on, would show the window), checks
// the same there, logs out by closing that browser and deletes the profile folder it made in the temp folder.
// It changes nothing in the world (the setting lives in each browser). The Gamemaster window is Dustin's: it
// picks the change up on its next load (F5).
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const MODULE = "isometric-perspective", SETTING = "showWelcome", PLAYER = "Dustin (Player)";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PLAYER_PORT = 9336;
const SETTLE_MS = 6000;                                   // after "ready": the welcome window renders a moment later
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what} (at ${new Date().toTimeString().slice(0, 8)})${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

// What a Foundry page says about the welcome window, read in that page.
const STATE = `(() => {
  const apps = [...(foundry.applications?.instances?.values?.() ?? [])];
  const key = ${JSON.stringify(`${MODULE}.${SETTING}`)};
  let show = null; try { if (game.settings.settings.has(key)) show = game.settings.get(${JSON.stringify(MODULE)}, ${JSON.stringify(SETTING)}); } catch {}
  return {
    ready: !!game?.ready, world: game.world?.id ?? null, self: game.user?.name ?? null,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    playerId: game.users.getName(${JSON.stringify(PLAYER)})?.id ?? null,
    iso: !!game.modules.get(${JSON.stringify(MODULE)})?.active, isoVersion: game.modules.get(${JSON.stringify(MODULE)})?.version ?? null,
    narrator: !!game.modules.get("malus-narrator")?.active,
    show, stored: (() => { try { return localStorage.getItem(key); } catch { return null; } })(),
    windows: apps.filter((a) => a.constructor?.name === "WelcomeScreen" && a.rendered).length,
    dom: document.querySelectorAll(".welcome-screen").length,
    marker: globalThis.MalusWelcomeQuiet ?? null,
    origin: performance.timeOrigin,
  };
})()`;
const shut = (s) => s.show === false && s.windows === 0 && s.dom === 0;
const say = (s) => `setting ${JSON.stringify(s.show)} (saved in the browser: ${s.stored ?? "nothing"}), welcome windows open ${s.windows} (in the page: ${s.dom}), turned off on this load: ${s.marker ? (s.marker.off.join(", ") || "nothing, it was off already") : "no answer (the pushed narrator module isn't running)"}`;

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }

// The hidden Claude login keeps the modules it loaded until it reloads, so it reloads to run the pushed module.
async function reloadClaude() {
  let was = null;
  try { was = await evaluate(found.page, "performance.timeOrigin", 5000); } catch { /* the wait below still needs a new page */ }
  try { await evaluate(found.page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch { /* the page goes away */ }
  const end = Date.now() + 90000;
  while (Date.now() < end) {
    await sleep(1500);
    const p = await findGamePage();
    if (!p.page) continue;
    try {
      const r = await evaluate(p.page, "(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in }))()", 5000);
      if (!r || r.origin === was || !r.ready) continue;
      found.page = p.page;
      await sleep(SETTLE_MS);
      return await evaluate(found.page, STATE, 10000);
    } catch { /* still loading */ }
  }
  return null;
}

// ---------- 1. the table ----------
const before = await evaluate(found.page, STATE, 10000);
console.log(`world ${before.world}, this login ${before.self}, players: ${before.players.join(", ") || "none"}, Isometric Perspective ${before.iso ? `on (${before.isoVersion})` : "off"}`);
if (before.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (before.players.length) { console.log("FAIL players are in the game: test later (workflow rule 4)"); process.exit(1); }
if (!before.narrator) { console.log("FAIL Malus Narrator is not active in the world"); process.exit(1); }
if (!before.iso) { console.log("FAIL Isometric Perspective is not active, so there is no welcome window to keep shut"); process.exit(1); }
info(`the hidden Claude login as found, before its reload: ${say(before)}`);

// ---------- 2. the hidden Claude login, reloaded: the pushed module turns the window off before "ready" ----------
let s = await reloadClaude();
if (!s) { console.log("FAIL the hidden Claude login did not come back within 90 s of its reload"); process.exit(1); }
check(!!s.marker, "2. the hidden Claude login reloaded and runs the pushed narrator module (welcome-quiet.js)", say(s));
check(s.show === false, "2. Isometric Perspective's \"Show Welcome Screen\" is off in the hidden Claude login", say(s));
check(s.windows === 0 && s.dom === 0, "2. no welcome window opened on that load", say(s));
info(`after the first reload: ${say(s)}`);

// ---------- 3. a second load: it stays off ----------
s = await reloadClaude();
if (!s) fail("3. the hidden Claude login came back from a second reload");
else check(shut(s), "3. a second load: still off and no welcome window", say(s));

// ---------- 4. a brand-new browser (a player's first load) ----------
if (process.argv.includes("--no-player")) info("4. the fresh-browser player check was skipped (--no-player)");
else await freshPlayer().catch((e) => fail("4. the fresh-browser player check ran", String(e?.message ?? e)));

console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);

async function freshPlayer() {
  if (!before.playerId) throw new Error(`no user "${PLAYER}" in the world`);
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-welcome-test-"));
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PLAYER_PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1280,800", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore", detached: false });
  try {
    const pageAt = async (prefix) => {
      for (let i = 0; i < 60; i++) {
        try { const ps = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
        await sleep(1000);
      }
      throw new Error(`the headless Edge has no page at ${prefix}`);
    };
    const join = await pageAt(`${FOUNDRY}/join`);
    await sleep(2000);
    // Foundry v14's join form, filled as dm-kit/build-test/music-fit/test-score.mjs does (that one works)
    const joined = await evaluate(join, `(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
      const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
      if (!s) return "no join form at " + location.pathname;
      const o = [...s.options].find((o) => o.value === ${JSON.stringify(before.playerId)} || o.textContent.trim() === ${JSON.stringify(PLAYER)});
      if (!o) return "no ${PLAYER} on the join form";
      if (o.disabled) return "${PLAYER} is already logged in";
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })()`, 30000);
    if (joined !== "joining") throw new Error(joined);
    const game_ = await pageAt(`${FOUNDRY}/game`);
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) { ready = await evaluate(game_, "!!globalThis.game?.ready", 5000).catch(() => false); if (!ready) await sleep(1000); }
    if (!ready) throw new Error(`${PLAYER} did not reach the game within 90 s`);
    await sleep(SETTLE_MS);
    const p = await evaluate(game_, STATE, 10000);
    check(p.self === PLAYER, `4. a brand-new headless Edge is in the game as ${PLAYER}`, p.self);
    check(!!p.marker && p.marker.off.includes("Isometric Perspective"),
      "4. that new browser started with the welcome window on (the module's default) and the narrator module turned it off", say(p));
    check(shut(p), "4. no welcome window opened on the player's first load", say(p));
  } finally {
    try {
      const v = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch { /* already gone */ }
    try { child.kill(); } catch {}
    await sleep(2000);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); info(`4. the headless player browser is closed and its profile folder deleted`); }
    catch { info(`4. the headless player browser is closed; its profile folder stays in the temp folder: ${dir}`); }
  }
}
