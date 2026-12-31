// The hidden Claude login's Edge: how claude-login.mjs closes an earlier one and starts the next. Brief
// project-files/briefs/hidden-login-storage.md (thread "Stop the hidden login losing its storage", 2026-12-19).
//
// Started outside the Claude app. The Claude desktop app is a packaged Windows app. Whatever it starts (a Remote
// Control session, and everything that session runs) sees %LOCALAPPDATA% through Windows' package virtualization: a
// new file lands in the app's private copy (AppData\Local\Packages\Claude_*\LocalCache\Local\...), and a file there
// is opened before the real one. So an Edge started from inside the app and an Edge started outside it (Start Malus,
// tools\start-foundry.mjs, the bridge) each kept their own Local Storage database in the same profile folder, and a
// start on one side deleted the other side's newest log as obsolete. Seen 2026-12-19: a restart from a PC step put
// back the 11-20 store and deleted the log that held the pairing made outside ten minutes earlier. Through Windows
// (Win32_Process.Create, as start-foundry.mjs starts Foundry) Edge always starts outside the app, so there is one store.
//
// Closed gently. Edge keeps a page's storage writes in memory and writes them to disk at most about once a minute
// (a real Chromium, 2026-12-19: a write was lost to a kill 40 s later, kept 70 s later; tools/test/login-edge.browser.mjs).
// Browser.close over the debug port lets it write them out; a kill is only for what is left after that.
//
// Self-contained: dm-kit is a link to the live folder on the PC, so nothing here imports from tools\.
// Tests: tools/test/login-edge.test.mjs.
import { spawnSync } from "node:child_process";

export const GENTLE_MS = 15_000;   // how long an asked Edge may take to close
export const KILL_MS = 10_000;     // how long killed processes may take to go
export const POLL_MS = 500;

// Edge's switches for the hidden login. Its sound is muted, but a video may start in it with no click: with no Gamemaster
// window open this window runs the table's music, which every player's own window then plays (#168; soundscape.js wakeSound).
export const edgeArgs = (profile, port, url) => [`--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, "--headless=new",
  "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--window-size=1600,900", "--no-first-run", "--no-default-browser-check", "--disable-sync",
  "--disable-features=Translate", url];

// One argument as Windows splits a command line (CommandLineToArgvW).
export function winArg(a) {
  a = String(a);
  if (a && !/[\s"]/.test(a)) return a;
  return `"${a.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, "$1$1")}"`;
}
export const commandLine = (exe, args) => [exe, ...args].map(winArg).join(" ");

// Close the earlier Edge. deps: pids() -> ids of the Edge processes on the profile ([] also when they could not be
// listed), portOpen() -> true while something answers on the debug port, browserClose() -> true when Browser.close
// was sent, kill(ids), sleep(ms), now(). The browser on the port is asked even when no process was listed, and the
// close counts only once both the processes and the port are gone.
// -> { closed: "none"|"gently"|"killed"|"stuck", left: ids still running, port: the port still answers }
export async function closeEdge(deps) {
  const now = deps.now ?? Date.now;
  const look = async () => { const left = await deps.pids(); const port = await deps.portOpen(); return { left, port, busy: left.length > 0 || port }; };
  const waitQuiet = async (ms) => {
    const end = now() + ms;
    for (;;) {
      const s = await look();
      if (!s.busy || now() >= end) return s;
      await deps.sleep(POLL_MS);
    }
  };
  let s = await look();
  if (!s.busy) return { closed: "none", left: [], port: false };
  const asked = s.port && await Promise.resolve().then(deps.browserClose).then((r) => r === true, () => false);
  if (asked) {
    s = await waitQuiet(GENTLE_MS);
    if (!s.busy) return { closed: "gently", left: [], port: false };
  }
  if (s.left.length) await deps.kill(s.left);
  s = await waitQuiet(KILL_MS);
  return { closed: s.busy ? "stuck" : "killed", left: s.left, port: s.port };
}

// Start Edge: through Windows first; directly only when Windows certainly did not start it, and then say why.
// deps: outside() -> pid (throws when it could not, or could not tell), running() -> true when an Edge is on the
// profile after all (a slow answer from Windows), direct().
// -> { how: "outside", pid } | { how: "unsure", why } (an Edge is there, none started) | { how: "direct", why }
export async function startEdge(deps) {
  try { return { how: "outside", pid: deps.outside() }; }
  catch (e) {
    const why = e?.message ?? String(e);
    if (await deps.running()) return { how: "unsure", why };
    deps.direct();
    return { how: "direct", why };
  }
}

// A command line started by Windows (Win32_Process.Create): not a child of this process, so outside the Claude app's
// package and its process tree. The command line goes over in the environment, never through PowerShell's quoting.
export function startOutside(line, cwd, run = spawnSync) {
  const ps = "$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $env:MALUS_START; " +
    "CurrentDirectory = $env:MALUS_DIR }; \"$($r.ReturnValue) $($r.ProcessId)\"";
  const out = run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps],
    { env: { ...process.env, MALUS_START: line, MALUS_DIR: cwd }, encoding: "utf8", timeout: 60_000, windowsHide: true });
  const [code, pid] = String(out?.stdout ?? "").trim().split(/\s+/);
  if (out?.status !== 0 || code !== "0" || !(Number(pid) > 0))
    throw new Error(`could not start it through Windows (${String(out?.stderr || out?.error?.message || out?.stdout || "").trim() || "code " + code})`);
  return Number(pid);
}

// ---------- Windows processes ----------
export const pidsScript = (needle) => `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | ` +
  `Where-Object { $_.CommandLine -like '*${needle.replace(/'/g, "''")}*' } | ForEach-Object { $_.ProcessId }`;
export const parsePids = (text) => String(text ?? "").split(/\r?\n/).map((s) => s.trim()).filter((s) => /^\d+$/.test(s)).map(Number);

// ids of every msedge.exe whose command line holds `needle` (the profile folder's name); [] off Windows or on a failure
export function edgePids(needle, run = spawnSync) {
  if (process.platform !== "win32") return [];
  const out = run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", pidsScript(needle)],
    { encoding: "utf8", timeout: 30_000, windowsHide: true });
  return parsePids(out?.stdout);
}

export function stopPids(ids, run = spawnSync) {
  if (process.platform !== "win32" || !ids.length) return;
  run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `Stop-Process -Id ${ids.map(Number).join(",")} -Force -ErrorAction SilentlyContinue`],
    { stdio: "ignore", timeout: 30_000, windowsHide: true });
}

// true while something answers on the debug port
export async function portOpen(port) {
  try { await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1500) }); return true; }
  catch { return false; }
}

// Ask the browser on the debug port to close (it writes its storage out first). true when the request was sent.
export async function browserClose(port, ms = 4000) {
  let url;
  try { url = (await (await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(3000) })).json())?.webSocketDebuggerUrl; }
  catch { return false; }
  if (!url) return false;
  return new Promise((resolve) => {
    let ws;
    const done = (v) => { clearTimeout(t); try { ws?.close(); } catch { /* already closed */ } resolve(v); };
    const t = setTimeout(() => done(true), ms);
    try { ws = new WebSocket(url); } catch { return done(false); }
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Browser.close" }));
    ws.onmessage = ws.onclose = () => done(true);
    ws.onerror = () => done(false);
  });
}
