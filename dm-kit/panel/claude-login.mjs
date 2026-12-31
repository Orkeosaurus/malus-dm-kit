// Logs the passwordless "Claude" Foundry user into the Malus world in a hidden, muted
// Edge window, so Claude shows as connected and the Foundry MCP bridge has a GM client.
// Run by tools\start-foundry.mjs, a PC step or the practice night:  node claude-login.mjs
// Since 2026-11-15 the malus-narrator module never lets the Claude login play the voice,
// relay players' panels or deliver whispers/handouts: Dustin's Gamemaster login does that.
// An earlier hidden Edge is asked to close first (it writes its storage out), and the new one is started
// through Windows, outside the Claude app, so its storage is the same whoever runs this (login-edge.mjs;
// brief project-files/briefs/hidden-login-storage.md, 2026-12-19).
// The bridge runs it too, when no window has been the table for a minute (login_watch.py, #168); so it says there that it
// has begun, and the bridge does not start a second one beside it.
import { spawn } from "node:child_process";
import { mkdirSync, appendFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { closeEdge, startEdge, startOutside, edgeArgs, commandLine, browserClose, portOpen, edgePids, stopPids } from "./login-edge.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const LOG = join(HERE, "logs", "claude-login.log");
const FOUNDRY = "http://localhost:30000";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PROFILE_NAME = "MalusClaudeLogin";
const PROFILE = `J:\\Malus\\${PROFILE_NAME}`;      // off C:, and outside AppData, since 2026-12-25 (brief off-c.md)
const PORT = 9333;
const log = (m) => { try { appendFileSync(LOG, `${new Date().toISOString()} ${m}\n`); } catch {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function json(url) { const r = await fetch(url); return r.json(); }

async function waitForWorld() {
  for (let i = 0; i < 120; i++) {
    try { const s = await json(`${FOUNDRY}/api/status`); if (s.active && s.world === "malus") return true; } catch {}
    await sleep(2000);
  }
  return false;
}

function evaluate(wsUrl, expression) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, 60000);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate",
      params: { expression, awaitPromise: true, returnByValue: true } }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id === 1) { clearTimeout(t); ws.close(); resolve(m.result?.result?.value); }
    };
    ws.onerror = (e) => { clearTimeout(t); reject(e); };
  });
}

async function page() {
  for (let i = 0; i < 30; i++) {
    try {
      const pages = (await json(`http://127.0.0.1:${PORT}/json`)).filter((p) => p.type === "page" && p.url.startsWith(FOUNDRY));
      if (pages.length) return pages[0];
    } catch {}
    await sleep(1000);
  }
  throw new Error("Edge didn't start");
}

const JOIN = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
  const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
  if (!s) return "no join form at " + location.pathname;
  const o = [...s.options].find((o) => o.textContent.trim() === "Claude");
  if (!o) return "no Claude user";
  if (o.disabled) return "Claude already logged in";
  s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
  await sleep(300);
  document.querySelector("button[name=join]").click();
  return "joining";
})()`;

async function main() {
  mkdirSync(join(HERE, "logs"), { recursive: true });
  if (!(await waitForWorld())) return log("Malus world not running; gave up");
  await fetch("http://127.0.0.1:30777/login-watch", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ starting: true }), signal: AbortSignal.timeout(3000) }).catch(() => {});   // no bridge: nobody to tell
  // an earlier hidden window from a previous launch: asked to close, killed only if it does not
  const c = await closeEdge({ pids: () => edgePids(PROFILE_NAME), portOpen: () => portOpen(PORT), browserClose: () => browserClose(PORT),
    kill: stopPids, sleep });
  if (c.closed !== "none") log(`earlier Edge ${{ gently: "closed itself", killed: "killed after it did not close", stuck: "would not close" }[c.closed]}`
    + (c.left.length ? ` (still running: ${c.left.join(", ")})` : "") + (c.port ? ` (port ${PORT} still answers)` : ""));
  // a second Edge on the same profile would only hand over to the one still running
  if (c.closed === "stuck") return log("not started: the earlier Edge is still running");
  const args = edgeArgs(PROFILE, PORT, `${FOUNDRY}/join`);
  const s = await startEdge({ outside: () => startOutside(commandLine(EDGE, args), dirname(EDGE)),
    running: async () => edgePids(PROFILE_NAME).length > 0 || await portOpen(PORT),
    direct: () => spawn(EDGE, args, { detached: true, stdio: "ignore" }).unref() });
  log({ outside: `Edge started outside the Claude app (process ${s.pid})`,
    unsure: `Windows gave no clear answer (${s.why}), but an Edge is on the profile: not starting another`,
    direct: `Edge started from this process, as Windows would not start it (${s.why}); from inside the Claude app its storage is not the usual one` }[s.how]);
  const p = await page();
  await sleep(3000);
  const r = await evaluate(p.webSocketDebuggerUrl, JOIN);
  log(`join: ${r}`);
}

main().catch((e) => log("error: " + (e?.message ?? e)));
