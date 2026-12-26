// The game's programs on the PC, closed the way that loses nothing, and the repo sync held meanwhile. Lifted out of
// off-c.mjs (2026-12-25, where it was proved) for the campaign rehearsal; both use it. Windows only, but for the tests of
// what is what (isFoundry and the rest: tools/test/off-c.test.mjs).
//   const G = gamePrograms(say);  const release = await G.pauseSync("why");  await G.closeGame();  ...  release();
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, statfsSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { browserClose, closeEdge, commandLine, portOpen, startOutside } from "../panel/login-edge.mjs";

export const PAUSE = "J:\\Malus\\MalusRepoSync\\PAUSE";
export const PYTHON = "C:\\Users\\daldr\\AppData\\Local\\Programs\\Python\\Python310\\python.exe";              // as start-malus.ps1
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const gb = (n) => `${(n / 1e9).toFixed(2)} GB`;
export const free = (p) => { const s = statfsSync(p); return s.bavail * s.bsize; };

// ---------- what runs ----------
export function processes() {
  const r = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
    "[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-CimInstance Win32_Process | Select-Object ProcessId, Name, CommandLine, ExecutablePath | ConvertTo-Json -Compress"],
  { encoding: "utf8", windowsHide: true, timeout: 60000, maxBuffer: 1 << 26 });
  const list = JSON.parse(r.stdout || "[]");
  if (!list.length) throw new Error("the running programs could not be listed");
  return list.map((p) => ({ pid: p.ProcessId, name: p.Name ?? "", cmd: p.CommandLine ?? "", exe: p.ExecutablePath ?? "" }));
}
export const isFoundry = (p) => /^Foundry Virtual Tabletop\.exe$/i.test(p.name);
export const isBridge = (p) => /^pythonw?\.exe$/i.test(p.name) && /[\\/]bridge\.py/i.test(p.cmd);
export const isPlayer = (p) => /^chrome\.exe$/i.test(p.name) && /MalusPlayerChrome/i.test(p.cmd);
export const isHidden = (p) => /^msedge\.exe$/i.test(p.name) && /MalusClaudeLogin/i.test(p.cmd);
export const isSync = (p) => /^(powershell|node)\.exe$/i.test(p.name) && /(sync-to-repo\.ps1|weekly-copy\.mjs)/i.test(p.cmd);
export const isPractice = (p) => /malus-practice-|practice[\\/]windows\.mjs/i.test(p.cmd);
export const running = (test) => processes().filter((p) => test(p) && p.pid !== process.pid);
export async function gone(test, ms) {
  for (const end = Date.now() + ms; ;) {
    const left = running(test);
    if (!left.length || Date.now() > end) return left;
    await sleep(2000);
  }
}
export const kill = (ids, force = true, tree = false) => ids.forEach((id) => spawnSync("taskkill.exe", ["/PID", String(id), ...(force ? ["/F"] : []), ...(tree ? ["/T"] : [])], { windowsHide: true }));

// The mode the DM is at work in, or null. /state hides the turns nobody asked for (a handover note, a watch); /refresh has them.
export async function dmBusy() {
  for (const mode of ["campaign", "tutorial"]) {
    for (const at of [`/state?mode=${mode}&since=1000000`, `/refresh?mode=${mode}`]) {
      try {
        const r = await fetch(`http://127.0.0.1:30777${at}`, { signal: AbortSignal.timeout(4000) });
        if ((await r.json())?.busy) return mode;
      } catch { /* no bridge, or no answer */ }
    }
  }
  return null;
}

export function gamePrograms(say) {
  // anyhow: the rehearsal's way back, which nothing may hold up. A DM still writing is cut off with all it started, and a
  // player's window on this PC is no reason to stay open (it is left alone, and finds the game again).
  async function stopBridge({ anyhow = false } = {}) {
    if (!anyhow && await dmBusy()) throw new Error("the DM is in the middle of an answer");
    const b = running(isBridge);
    kill(b.map((p) => p.pid), true, anyhow);
    const left = await gone(isBridge, 20000);
    if (left.length) throw new Error("the DM bridge did not stop");
    say(b.length ? "the DM bridge is closed" : "the DM bridge was not running");
  }
  async function closeGame(how = {}) {
    if (running(isPractice).length) throw new Error("a practice night is running");
    if (!how.anyhow && running(isPlayer).length) throw new Error("the player's Chrome window (Play Malus) is open");
    await stopBridge(how);
    const c = await closeEdge({ pids: () => running(isHidden).map((p) => p.pid), portOpen: () => portOpen(9333), browserClose: () => browserClose(9333), kill, sleep });
    if (c.closed === "stuck") throw new Error("the hidden Claude login's Edge would not close");
    say(`the hidden Claude login: ${c.closed}`);
    const f = running(isFoundry);
    if (f.length) {
      kill(f.map((p) => p.pid), false);                         // asked to close, as with the X on its window; never forced
      const left = await gone(isFoundry, 90000);
      if (left.length) throw new Error("Foundry did not close when asked");
    }
    if (await portOpen(30000)) throw new Error("something still answers on Foundry's port 30000");
    say(f.length ? "Foundry is closed" : "Foundry was not running");
  }
  // The repo sync is held off by its own PAUSE file, and let go only by who put it there: -> release()
  const release = () => rmSync(PAUSE, { force: true });
  async function pauseSync(why) {
    if (existsSync(PAUSE)) throw new Error("another build holds the repo sync (PAUSE is there)");
    writeFileSync(PAUSE, `${why}\r\n`);
    const left = await gone(isSync, 180000);
    if (left.length) { release(); throw new Error("a repo sync run did not end"); }
    return release;
  }
  return { stopBridge, closeGame, pauseSync, release };
}

// ---------- a run that carries on when the window that started it ends ----------
// Started through Windows, outside the Claude app; it writes to `log`, and this window only follows the log. A run begins
// with "START <mode>" and ends with "END PASS", "END CHECK ..." or "END FAIL ...".
export function outsideRun(log) {
  const lastRun = () => { const t = existsSync(log) ? readFileSync(log, "utf8") : ""; return t.slice(Math.max(0, t.lastIndexOf(" START ") - 8)); };
  const over = (t) => / END (PASS|CHECK|FAIL)/.exec(t);
  return {
    lastRun,
    write: (line) => appendFileSync(log, `${new Date().toTimeString().slice(0, 8)} ${line}\n`),
    underWay: () => { const t = lastRun(); return !!t && !over(t) && Date.now() - statSync(log).mtimeMs < 4 * 3600000; },
    // false when it did not begin within half a minute
    async start(self, args, cwd) {
      mkdirSync(path.dirname(log), { recursive: true });
      const size = () => (existsSync(log) ? statSync(log).size : 0), before = size();
      startOutside(commandLine(process.execPath, [self, "--inner", ...args]), cwd);
      for (let i = 0; i < 30 && size() <= before; i++) await sleep(1000);
      return size() > before;
    },
    async watch(ms = 9 * 60000) {
      let shown = 0;
      for (const end = Date.now() + ms; ;) {
        const t = lastRun(), done = over(t);
        process.stdout.write(t.slice(shown)); shown = t.length;
        if (done) { process.exitCode = done[1] === "PASS" ? 0 : 1; return; }
        if (Date.now() > end) { console.log("still running: look again with --watch"); return; }
        await sleep(2000);
      }
    },
  };
}
