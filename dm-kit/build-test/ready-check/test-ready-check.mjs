// The ready check (thread "Add ready checks and emotes, fix roll claiming", 2026-11-20; brief
// project-files/briefs/ready-check-bubbles-rolls.md part A; code dm-kit/panel/ready.py, bridge.py /ready,
// malus-narrator/ready.js): the real test in Foundry, for the PC step. Run from the clone's top folder, with no player
// in the game, after the bridge runs the pushed bridge.py (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/ready-check/test-ready-check.mjs
//   add --reload to let it reload the hidden Claude login while players are in (its Foundry tools drop ~20 s).
// It starts ready checks marked "test" through the bridge (the DM is never told and spends no turn), logs
// "Dustin (Player)" in from a brand-new headless Edge profile, and in his real page reads the popup and presses its
// buttons: "Give me a minute" (the check stays open), then "Ready" (it closes when he is the only one expected);
// then a second check closed with "Start anyway". It also checks that the hidden Claude login (the table's window
// while no GM login is on) tells the bridge who is expected, and that the chime file exists.
// It changes nothing in the world and posts nothing in the chat. A GM window that is open sees the popups too.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const PLAYER = "Dustin (Player)";
const BUILD = "ready-check 2026-11-20";
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PLAYER_PORT = 9339;
const SETTLE_MS = 6000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const list = (a) => (a?.length ? a.join(", ") : "none");

async function bridge(p, body) {
  const r = await fetch(BRIDGE + p, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}
const readyNow = async (mode) => (await bridge(`/state?since=999999&mode=${mode}`)).ready ?? null;
async function waitFor(fn, ms = 15000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}

const STATE = `(() => ({ ready: !!game?.ready, world: game.world?.id ?? null, self: game.user?.name ?? null,
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  gms: game.users.filter((u) => u.active && u.isGM).map((u) => u.name),
  playerId: game.users.getName(${JSON.stringify(PLAYER)})?.id ?? null,
  build: globalThis.MalusReady?.build ?? null, sandbox: !!canvas?.scene?.getFlag?.("world", "tutorial") }))()`;

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }

async function reloadClaude() {
  let was = null;
  try { was = await evaluate(found.page, "performance.timeOrigin", 5000); } catch {}
  try { await evaluate(found.page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch {}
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
      return await evaluate(found.page, STATE, 15000);
    } catch {}
  }
  return null;
}

// ---------- 1. the table, the bridge and the chime ----------
let s = await evaluate(found.page, STATE, 15000);
console.log(`world ${s.world}, this login ${s.self}, players in the game: ${list(s.players)}, GM logins on: ${list(s.gms)}`);
if (s.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (s.build !== BUILD) {
  if (s.players.length && !process.argv.includes("--reload")) {
    console.log(`FAIL the hidden Claude login still runs an older narrator module, and players are in the game (${list(s.players)}).`
      + "\n     Run again with --reload to reload it now, or after the game.");
    process.exit(1);
  }
  info("the hidden Claude login runs an older narrator module: reloading it");
  s = await reloadClaude();
  if (!s) { console.log("FAIL the hidden Claude login did not come back within 90 s of its reload"); process.exit(1); }
}
check(s.build === BUILD, "1. the hidden Claude login runs the pushed ready check (ready.js)", s.build);
const mode = s.sandbox ? "tutorial" : "campaign";
info(`1. the players' scene is ${s.sandbox ? "a sandbox scene" : "a campaign scene"}: the test uses the ${mode} conversation`);
let probe = null;
try { probe = await bridge("/ready", { op: "cancel", mode, by: "build test" }); } catch (e) { probe = { error: String(e?.message ?? e) }; }
check(probe?.ok === true, "1. the bridge answers /ready (it runs the pushed bridge.py)", probe);
if (probe?.ok !== true) { console.log("     restart it with: node dm-kit/build-test/resume-rule/restart-bridge.mjs"); console.log(`${fails} check(s) FAILED`); process.exit(1); }
try { const r = await fetch(`${FOUNDRY}/sounds/notify.wav`); check(r.ok, "1. the chime (Foundry's sounds/notify.wav) is there", r.status); }
catch (e) { fail("1. the chime file could be fetched", String(e)); }

// ---------- 2 and 3. a player's popup, in a brand-new browser ----------
if (s.players.includes(PLAYER)) fail(`2. ${PLAYER} is logged in already: run this with nobody in the game`);
else await freshPlayer().catch((e) => fail("2. the fresh-browser player check ran", String(e?.message ?? e)));
try { await bridge("/ready", { op: "cancel", mode, by: "build test" }); } catch {}

console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);

async function freshPlayer() {
  if (!s.playerId) throw new Error(`no user "${PLAYER}" in the world`);
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-ready-test-"));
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
    const joined = await evaluate(join, `(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
      const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
      if (!s) return "no join form at " + location.pathname;
      const o = [...s.options].find((o) => o.value === ${JSON.stringify(s.playerId)} || o.textContent.trim() === ${JSON.stringify(PLAYER)});
      if (!o) return "no ${PLAYER} on the join form";
      if (o.disabled) return "${PLAYER} is already logged in";
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })()`, 30000);
    if (joined !== "joining") throw new Error(joined);
    const page = await pageAt(`${FOUNDRY}/game`);
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) { ready = await evaluate(page, "!!globalThis.game?.ready && !!globalThis.MalusReady", 5000).catch(() => false); if (!ready) await sleep(1000); }
    if (!ready) throw new Error(`${PLAYER} did not reach the game with the ready check within 90 s`);
    await sleep(SETTLE_MS);
    const popup = () => evaluate(page, "globalThis.MalusReady.view()", 5000);
    const press = (sel) => evaluate(page, `(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) return false; b.click(); return true; })()`, 5000);
    const pmode = await evaluate(page, `canvas?.scene?.getFlag?.("world", "tutorial") ? "tutorial" : "campaign"`, 5000);
    check(pmode === mode, `2. ${PLAYER}'s scene uses the same conversation (${mode})`, pmode);
    info(`2. who his window thinks is expected: ${list((await evaluate(page, "globalThis.MalusReady.expectedNow()", 5000)).map((p) => p.name))}`);

    // the first check: a minute, then ready
    const started = await bridge("/ready", { op: "start", mode, reason: "a build test", by: "build test", test: true });
    check(started?.ready?.open === true, "2. the bridge opened a test check", started);
    const text = await waitFor(popup, 10000);
    check(!!text && /Ready\?/.test(text) && /a build test/i.test(text), "2. his popup came up with the reason", text);
    check(!!text && /Give me a minute/.test(text), "2. it has Ready and Give me a minute", text);
    const exp = await waitFor(async () => { const r = await readyNow(mode); return r?.expected?.some((p) => p.name === PLAYER) ? r : null; }, 15000);
    check(!!exp, `2. the table's window told the bridge ${PLAYER} is expected`, exp ?? (await readyNow(mode)));
    info(`2. expected: ${list(exp?.expected?.map((p) => p.name))}`);
    check(await press('#malus-ready button[data-answer="minute"]'), "2. he pressed Give me a minute");
    const minute = await waitFor(async () => { const r = await readyNow(mode); return r?.answers?.[s.playerId]?.answer === "minute" ? r : null; });
    check(!!minute && minute.open, "2. the bridge has him at a minute and the check stays open", minute ?? (await readyNow(mode)));
    check(await press('#malus-ready button[data-answer="ready"]'), "2. he pressed Ready");
    const others = (exp?.expected ?? []).filter((p) => p.name !== PLAYER);
    if (others.length) {
      info(`2. others are expected too (${list(others.map((p) => p.name))}), so the check stays open; closing it with Start anyway`);
      await bridge("/ready", { op: "anyway", mode, by: "build test" });
    }
    const closed = await waitFor(async () => { const r = await readyNow(mode); return r && !r.open ? r : null; });
    check(closed?.closed === (others.length ? "anyway" : "ready"), "2. the check closed when everyone expected was ready", closed);
    const sawClose = await waitFor(async () => { const t = await popup(); return t && /Everyone's ready|Starting/.test(t) ? t : null; }, 4000, 250);
    info(`2. his popup on closing: ${JSON.stringify(sawClose ?? null)}`);
    const gone = await waitFor(async () => ((await popup()) === null ? "gone" : null), 8000);
    check(gone === "gone", "2. his popup went away after the check closed", await popup());

    // the second check: Start anyway
    await bridge("/ready", { op: "start", mode, reason: "", by: "build test", test: true });
    check(!!(await waitFor(popup, 10000)), "3. a second check (no reason) brought his popup up again");
    const any = await bridge("/ready", { op: "anyway", mode, by: "build test" });
    check(any?.ready?.closed === "anyway", "3. Start anyway closed it", any);
    check((await waitFor(async () => ((await popup()) === null ? "gone" : null), 8000)) === "gone", "3. his popup went away");
    const st = await bridge(`/state?since=999999&mode=${mode}`);
    check(st?.table?.state === "play", "3. the table is back to play", st?.table);
    check(!st?.busy, "3. the DM was not woken (test checks never reach it)", { busy: st?.busy, status: st?.status });
  } finally {
    try {
      const v = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch {}
    try { child.kill(); } catch {}
    await sleep(2000);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); info("the headless player browser is closed and its profile folder deleted"); }
    catch { info(`the headless player browser is closed; its profile folder stays in the temp folder: ${dir}`); }
  }
}
