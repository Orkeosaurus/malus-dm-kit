// The hidden Claude login keeps its browser storage across restarts (brief project-files/briefs/hidden-login-storage.md,
// thread "Stop the hidden login losing its storage", 2026-12-19). For the PC step, run from a Remote Control session,
// that is from inside the Claude app: the very place whose restarts used to split the store.
//
//   node dm-kit/build-test/hidden-login-storage/test-storage.mjs
//
// Needs: Foundry up with the Malus world, the hidden Claude login (Edge, debug port 9333), no player logged in, the
// push taken in (claude-login.mjs and login-edge.mjs in dm-kit\panel). It restarts the hidden login three times with
// panel\claude-login.mjs, as a PC step does: once to settle (the Edge running now may be one started inside the
// Claude app), then twice with a test value in the page's storage, the second time 2 s after a fresh write. It writes
// only its own key (malus-storage-test) and takes it out at the end; nothing in the world changes.
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed. Self-contained.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PANEL = path.resolve(HERE, "..", "..", "panel");
const LOGIN_LOG = path.join(PANEL, "logs", "claude-login.log");
const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000", KEY = "malus-storage-test";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const info = (name, detail) => console.log(`INFO  ${name}: ${detail}`);

async function findGamePage() {
  try {
    const pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json();
    return pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`)) ?? null;
  } catch { return null; }
}
function evaluate(page, expression, timeoutMs = 20000) {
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
// the hidden login's game page once Claude is in and the game is ready, or null after `ms`
async function gamePage(ms = 180000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const p = await findGamePage();
    if (p) {
      try { if (await evaluate(p, "!!globalThis.game?.ready && game.user?.name === 'Claude'", 5000)) return p; } catch { /* loading */ }
    }
    await sleep(1500);
  }
  return null;
}

// The Claude app's private copy of the hidden login's store (Packages\Claude_*\LocalCache\Local\MalusClaudeLogin):
// its LOG is rewritten each time an Edge started inside the app opens the store. Its time, or null when there is none.
function privateStoreLog() {
  const local = process.env.LOCALAPPDATA ?? "";
  let names = [];
  try { names = fs.readdirSync(path.join(local, "Packages")).filter((d) => /^Claude_/i.test(d)); } catch { return null; }
  for (const d of names) {
    const f = path.join(local, "Packages", d, "LocalCache", "Local", "MalusClaudeLogin", "Default", "Local Storage", "leveldb", "LOG");
    try { return { file: f, mtimeMs: fs.statSync(f).mtimeMs }; } catch { /* not this one */ }
  }
  return null;
}
const logSize = () => { try { return fs.statSync(LOGIN_LOG).size; } catch { return 0; } };
const logSince = (at) => { try { return fs.readFileSync(LOGIN_LOG, "utf8").slice(at); } catch { return ""; } };

// one restart as a PC step makes it: node claude-login.mjs, from this (Remote Control) session, then the game page back
async function restart(what) {
  const at = logSize();
  const t0 = Date.now();
  await new Promise((res) => {
    const c = spawn(process.execPath, [path.join(PANEL, "claude-login.mjs")], { cwd: PANEL, stdio: "ignore" });
    c.on("exit", res); c.on("error", res); setTimeout(res, 240000);
  });
  const page = await gamePage();
  const said = logSince(at).trim().split(/\r?\n/).map((l) => l.replace(/^\S+ /, "")).filter(Boolean);
  info(`${what}: claude-login.log`, said.join(" | ") || "(nothing new)");
  check(`${what}: Claude is back in the world`, !!page, `${Math.round((Date.now() - t0) / 1000)} s`);
  check(`${what}: Edge was started outside the Claude app`, said.some((l) => l.startsWith("Edge started outside the Claude app")));
  return { page, said };
}

let page = await gamePage(10000);
if (!page) { console.log("FAIL  the hidden Claude login is not in the world (Edge on port 9333); run node tools/start-foundry.mjs first"); process.exit(1); }
const players = await evaluate(page, "game.users.filter((u) => u.active && !u.isGM).map((u) => u.name)");
if (players.length) { console.log(`FAIL  a player is logged in (${players.join(", ")}): this test restarts the hidden login; run it when nobody is playing`); process.exit(1); }

// 1. settle: whatever Edge runs now is closed and the next one starts outside the app
let r = await restart("settle restart");
if (!r.page) { console.log("FAIL  stopped: the hidden login did not come back"); process.exit(1); }
page = r.page;
// read after the settle: closing an Edge that was started inside the app may still write to the app's copy
const before = privateStoreLog();
info("the Claude app's private copy of the store", before ? `${before.file}, LOG ${new Date(before.mtimeMs).toISOString()}` : "none");

// 2. a value well on disk, then a restart
const first = `first ${new Date().toISOString()}`;
await evaluate(page, `localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(first)}), true`);
await sleep(90000);                                           // Edge writes storage out at most about once a minute
r = await restart("restart 1");
if (r.page) {
  page = r.page;
  check("restart 1: the value saved before it is still there", (await evaluate(page, `localStorage.getItem(${JSON.stringify(KEY)})`)) === first);
  check("restart 1: the earlier Edge closed itself (not killed)", r.said.some((l) => l.startsWith("earlier Edge closed itself")));
}

// 3. a fresh write 2 s before a restart: only a gentle close keeps it
if (page) {
  const second = `second ${new Date().toISOString()}`;
  await evaluate(page, `localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(second)}), true`);
  await sleep(2000);
  r = await restart("restart 2");
  if (r.page) {
    page = r.page;
    const got = await evaluate(page, `localStorage.getItem(${JSON.stringify(KEY)})`);
    check("restart 2: a value saved 2 s before it is there", got === second, `read back ${JSON.stringify(got)}`);
    check("restart 2: the earlier Edge closed itself (not killed)", r.said.some((l) => l.startsWith("earlier Edge closed itself")));
  }
}

const after = privateStoreLog();
check("no Edge opened the Claude app's private copy of the store", (before?.mtimeMs ?? null) === (after?.mtimeMs ?? null),
  after ? `LOG ${new Date(after.mtimeMs).toISOString()}` : "none");

if (page) { try { await evaluate(page, `localStorage.removeItem(${JSON.stringify(KEY)}), true`); } catch { /* left for the next run to overwrite */ } }
console.log(failed ? `FAIL  ${failed} check(s) failed` : "PASS  the hidden login kept its storage across three restarts from inside the Claude app");
process.exit(failed ? 1 : 0);
