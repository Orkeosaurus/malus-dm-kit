// The PC test of the Gamemaster window's reload by command (brief project-files/briefs/reload-gm-window.md, "How to
// check it worked"; thread "Let tests reload the Gamemaster window", 2026-11-23). Run from the clone's top folder:
//   node dm-kit/build-test/reload-gm/test-reload.mjs                 all five checks
//   add --player "<login>"   the player login it logs in headless for the refusal checks (default "Dustin (Player)")
//   add --no-player          leave out check 5 (no player login)
// Needs: Foundry up with the Malus world, the hidden Claude login, Dustin's Gamemaster window (the Foundry app) open,
// no player in the game, the push taken in and deployed. It reloads the Gamemaster window two or three times (each
// time with its 5-second notice), then logs the player in from a brand-new headless Edge profile, which it deletes at
// the end. Sound in the Gamemaster window waits for one click there afterwards. It changes nothing in the world.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { run, inPage, findGamePage, evaluate, newestChange, MODULE_DIR, FOUNDRY } from "./reload-lib.mjs";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", PLAYER_PORT = 9339;
const argv = process.argv.slice(2);
const opt = (f, d) => (argv.includes(f) && argv[argv.indexOf(f) + 1] ? argv[argv.indexOf(f) + 1] : d);
const PLAYER = opt("--player", "Dustin (Player)");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const page = (what, arg) => evaluate(found.page, `(${inPage.toString()})(${JSON.stringify(what)}, ${JSON.stringify(arg ?? null)})`);
// One run of the command, its lines shown indented and kept for the checks.
async function command(opts) {
  const lines = [];
  const code = await run(opts, {
    print: (l) => { lines.push(l); console.log(`   | ${l}`); }, page, now: () => Date.now(), newest: () => newestChange(MODULE_DIR),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  });
  return { code, text: lines.join("\n") };
}
const pongs = async (ids) => ((await page("ask", { op: "ping", to: ids, waitMs: 5000 }))?.replies ?? []).filter((r) => r.state === "here");

// ---------- the table ----------
const who = await page("who");
console.log(`world ${who.world}, this login ${who.self}, Gamemaster windows: ${who.windows.map((w) => w.name).join(", ") || "none"}, players: ${who.players.join(", ") || "none"}`);
if (who.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (who.players.length) { console.log("FAIL players are in the game: test later (workflow rule 4)"); process.exit(1); }
if (!who.windows.length) { console.log("FAIL no Gamemaster window is open: open the Foundry app, log in as Gamemaster, then run this again"); process.exit(1); }
const ids = who.windows.map((w) => w.id);

// ---------- 1. the first reload: whatever module the window runs, it comes back running the pushed one ----------
console.log("1. node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale");
let r = await command({ ifStale: true });
check(r.code === 0, "1. the Gamemaster window runs the module files on disk (reloaded if it did not)", r.text);
let now = await pongs(ids);
check(ids.every((id) => now.some((p) => p.from === id)), "1. it answers the module's own message (reload.js runs there)", now);
info(`Foundry's socket gives the sender's id: ${now.some((p) => p.sender) ? "yes (the window checks that id)" : "no (the window checks the message's `from`)"}`);

// ---------- 2. the reload by the module's own message ----------
console.log("2. node dm-kit/build-test/reload-gm/reload-gm.mjs");
const before2 = new Set(now.map((p) => p.page));
r = await command({});
check(r.code === 0 && /^INFO asked:/m.test(r.text) && /^PASS .*reloaded and came back/m.test(r.text),
  "2. asked over the module's socket, it showed its notice, reloaded and came back", r.text);
now = await pongs(ids);
check(now.length && now.every((p) => !before2.has(p.page)), "2. the window answers from a new page", now);

// ---------- 3. nothing to do when it is current ----------
console.log("3. node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale");
const before3 = new Set(now.map((p) => p.page));
r = await command({ ifStale: true });
check(r.code === 0 && /^PASS .*already runs/m.test(r.text), "3. --if-stale leaves a current window alone", r.text);
now = await pongs(ids);
check(now.length && now.every((p) => before3.has(p.page)), "3. it is still the same page", now);

// ---------- 4. --check reloads nothing ----------
console.log("4. node dm-kit/build-test/reload-gm/reload-gm.mjs --check");
r = await command({ check: true });
now = await pongs(ids);
check(r.code === 0 && /runs the files on disk/.test(r.text) && now.every((p) => before3.has(p.page)), "4. --check reports and reloads nothing", r.text);

// ---------- 5. never with a player logged in ----------
if (argv.includes("--no-player")) info("5. left out (--no-player)");
else {
  let player = null;
  try {
    console.log(`5. ${PLAYER} logs in from a headless browser`);
    player = await freshPlayer(PLAYER, PLAYER_PORT);
    const on = await page("who");
    check(on.players.includes(PLAYER), `5. ${PLAYER} is logged in`, on.players);
    r = await command({});
    check(r.code === 1 && r.text.split("\n").some((l) => l.startsWith("FAIL") && l.includes(PLAYER)), "5. the command refuses and names the player", r.text);
    // past the command's own check, straight to the window: the window refuses by itself
    const direct = await page("ask", { op: "reload", to: ids, why: "for the refusal check", waitMs: 5000 });
    const states = direct.replies.map((x) => x.state);
    check(states.length && states.every((s) => s === "refused") && direct.replies.every((x) => (x.why ?? "").includes(PLAYER)),
      "5. asked directly, the Gamemaster window refuses by itself and names the player", direct.replies);
    await sleep(8000);
    now = await pongs(ids);
    check(now.length && now.every((p) => before3.has(p.page)), "5. the Gamemaster window did not reload", now);
  } catch (e) {
    fail("5. the player check could not run", String(e?.message ?? e));
  } finally {
    if (player) await player.close();
  }
  for (let i = 0; i < 20; i++) { if (!(await page("who")).players.length) break; await sleep(1000); }
  const after = await page("who");
  check(!after.players.length, "5. the player is logged out again", after.players);
}

info("Not now is Dustin's to try once, at the PC: run node dm-kit/build-test/reload-gm/reload-gm.mjs and press Not now on the notice; it must end FAIL ... Not now, and the window stays");
info("sound in the Gamemaster window waits for one click or key press there");
console.log(fails ? `${fails} check(s) failed` : "all checks passed");
process.exit(fails ? 1 : 0);

// ---------- a player from a brand-new headless Edge profile (as dm-kit/build-test/dm-in-chat does) ----------
async function pageOn(port, prefix) {
  try {
    const ps = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(4000) })).json();
    return ps.find((p) => p.type === "page" && p.url.startsWith(prefix)) ?? null;
  } catch { return null; }
}
async function freshPlayer(name, port) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-reload-test-"));
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1280,800", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore", detached: false });
  const close = async () => {
    try {
      const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((res) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(res, 1500); }; ws.onerror = res; });
    } catch { /* already gone */ }
    try { child.kill(); } catch {}
    await sleep(2000);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); info("the headless player browser is closed and its profile folder deleted"); }
    catch { info(`the headless player browser is closed; its profile folder stays in the temp folder: ${dir}`); }
  };
  try {
    let join = null;
    for (let i = 0; i < 60 && !join; i++) { join = await pageOn(port, `${FOUNDRY}/join`); if (!join) await sleep(1000); }
    if (!join) throw new Error("the headless Edge has no join page");
    await sleep(2000);
    const joined = await evaluate(join, `(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
      const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
      if (!s) return "no join form at " + location.pathname;
      const o = [...s.options].find((o) => o.textContent.trim() === ${JSON.stringify(name)});
      if (!o) return ${JSON.stringify(`no ${name} on the join form`)};
      if (o.disabled) return ${JSON.stringify(`${name} is already logged in`)};
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })()`, 30000).catch(() => "");
    if (joined && joined !== "joining") throw new Error(joined);
    let game = null;
    for (let i = 0; i < 60 && !game; i++) { game = await pageOn(port, `${FOUNDRY}/game`); if (!game) await sleep(1000); }
    if (!game) throw new Error(`${name} did not reach /game (a password on that login?)`);
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) { ready = await evaluate(game, "!!globalThis.game?.ready", 5000).catch(() => false); if (!ready) await sleep(1000); }
    if (!ready) throw new Error(`${name} did not reach the game within 90 s`);
    return { close };
  } catch (e) { await close(); throw e; }
}
