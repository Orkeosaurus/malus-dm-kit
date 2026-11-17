// Logs the passwordless "Claude" Foundry user into the Malus world in a hidden, muted
// Edge window, so Claude shows as connected and the Foundry MCP bridge has a GM client.
// Run by start-malus.ps1:  node claude-login.mjs
// Since 2026-11-15 the malus-narrator module never lets the Claude login play the voice,
// relay players' panels or deliver whispers/handouts: Dustin's Gamemaster login does that.
import { spawn, execSync } from "node:child_process";
import { mkdirSync, appendFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const LOG = join(HERE, "logs", "claude-login.log");
const FOUNDRY = "http://localhost:30000";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PROFILE = join(process.env.LOCALAPPDATA, "MalusClaudeLogin");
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
  // close an earlier hidden window from a previous launch
  try { execSync(`powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"name='msedge.exe'\\" | ? { $_.CommandLine -like '*MalusClaudeLogin*' } | % { Stop-Process -Id $_.ProcessId -Force }"`); } catch {}
  await sleep(1500);
  spawn(EDGE, [`--user-data-dir=${PROFILE}`, `--remote-debugging-port=${PORT}`, "--headless=new", "--mute-audio",
    "--window-size=1600,900", "--no-first-run", "--no-default-browser-check", "--disable-sync", "--disable-features=Translate", `${FOUNDRY}/join`],
    { detached: true, stdio: "ignore" }).unref();
  const p = await page();
  await sleep(3000);
  const r = await evaluate(p.webSocketDebuggerUrl, JOIN);
  log(`join: ${r}`);
}

main().catch((e) => log("error: " + (e?.message ?? e)));
