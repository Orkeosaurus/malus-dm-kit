// The 8-hour rule before each prompt (2026-11-19, thread "Fix the DM carrying one conversation across nights"):
// the PC step's live part. A running bridge keeps the code it started with, and Start Malus leaves a running
// bridge alone, so the fix reaches the table only when the bridge restarts. This restarts it the way it is running
// now (the same Python, the same bridge.py path, so the DM's Claude Code folder and its saved conversations stay
// the same) and checks that the new one answers and runs the current file.
//
//   node dm-kit/build-test/resume-rule/restart-bridge.mjs           restart the bridge, then check it
//   node dm-kit/build-test/resume-rule/restart-bridge.mjs --check   check only: is the running bridge older than bridge.py?
//
// Run it only after `node tools/game-on.mjs` printed off. It refuses while a DM turn is under way. A conversation
// used within the last 8 hours carries on after the restart (bridge.py _load); the local model is adopted by the
// new bridge (local_model.py). The old bridge is ended without /T, so its Claude Code processes end on their own
// when their input closes. The new bridge is started through Windows (Win32_Process.Create, login-edge.mjs
// startOutside), outside the Claude app and this session's process tree, as the hidden-login brief's rule asks for the
// bridge (2026-12-19, docs/agents/pc-step.md "Start it through Windows"): a child of a Remote Control session would
// see %LOCALAPPDATA% through the app's private copy, so a handout it writes into Foundry's world would land where
// Foundry never looks. Windows gives it the user's own environment, without this session's Claude Code variables,
// so the DM's own Claude Code starts as from Start Malus.
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed. Windows only. Imports nothing
// from tools/ (dm-kit is a link to the DM's folder).

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startOutside, commandLine } from "../../panel/login-edge.mjs";

const PORT = 30777, BRIDGE = `http://127.0.0.1:${PORT}`;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PANEL = path.resolve(HERE, "..", "..", "panel");
const BRIDGE_PY = path.join(PANEL, "bridge.py");
const PYTHONW = "C:\\Users\\daldr\\AppData\\Local\\Programs\\Python\\Python310\\pythonw.exe";   // as start-malus.ps1
const CHECK_ONLY = process.argv.includes("--check");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const pass = (what, info = "") => console.log(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, info = "") => { failed++; console.log(`FAIL ${what}${info ? `: ${info}` : ""}`); };
const note = (what) => console.log(`INFO ${what}`);

function ps(script) {
  // -EncodedCommand: no quoting trouble with the paths' spaces and double quotes
  const enc = Buffer.from(script, "utf16le").toString("base64");
  return execFileSync("powershell", ["-NoProfile", "-NonInteractive", "-EncodedCommand", enc], { encoding: "utf8" }).trim();
}

async function get(p) {
  try {
    const r = await fetch(BRIDGE + p, { signal: AbortSignal.timeout(4000) });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

function listener() {
  // the pid listening on 127.0.0.1:30777, or null
  const out = execFileSync("netstat", ["-ano", "-p", "TCP"], { encoding: "utf8" });
  const line = out.split(/\r?\n/).find((l) => /LISTENING/i.test(l) && new RegExp(`[:.]${PORT}\\s`).test(l));
  return line ? Number(line.trim().split(/\s+/).pop()) : null;
}

function proc(pid) {
  // {exe, cmd, started (ms)} of a running process, or null
  const out = ps(`$p = Get-CimInstance Win32_Process -Filter "ProcessId=${Number(pid)}"
if ($p) { [pscustomobject]@{ exe = $p.ExecutablePath; cmd = $p.CommandLine; started = $p.CreationDate.ToUniversalTime().ToString('o') } | ConvertTo-Json -Compress }`);
  if (!out) return null;
  const j = JSON.parse(out);
  return { exe: j.exe || "", cmd: j.cmd || "", started: Date.parse(j.started) };
}

function bridgePathOf(cmd) {
  const m = cmd.match(/"([^"]*bridge\.py)"/i) || cmd.match(/(\S*bridge\.py)/i);
  return m ? m[1] : null;
}

async function busy() {
  const out = [];
  for (const mode of ["campaign", "tutorial"]) {
    const st = await get(`/state?mode=${mode}&since=1000000`);
    if (st?.busy) out.push(mode === "tutorial" ? "sandbox" : mode);
  }
  return out;
}

async function main() {
  // 1. the build is on disk
  // bridge.py and its parts (bridge_*.py)
  const src = fs.readdirSync(PANEL).filter((f) => /^bridge\w*\.py$/.test(f)).map((f) => fs.readFileSync(path.join(PANEL, f), "utf8")).join("\n");
  if (src.includes("def fresh_if_stale") && src.includes("self.fresh_if_stale()")) pass("bridge.py on disk has the 8-hour rule before each prompt");
  else fail("bridge.py on disk has the 8-hour rule before each prompt", "not found: has the push been taken in?");
  // the newest of bridge.py and the panel .py files it loads (2026-12-14, #86's PC step: do_lines.py had changed, bridge.py
  // had not, and the check called a bridge with the old Do lines fresh)
  const fileTime = Math.max(...fs.readdirSync(PANEL).filter((f) => f.endsWith(".py") && !f.startsWith("test_")).map((f) => fs.statSync(path.join(PANEL, f)).mtimeMs));

  // 2. the bridge running now
  const oldPid = listener();
  const old = oldPid ? proc(oldPid) : null;
  let exe, py;
  if (old) {
    note(`bridge running: pid ${oldPid}, started ${new Date(old.started).toLocaleString()}, ${old.cmd}`);
    if (!/python/i.test(path.basename(old.exe))) {
      fail("the program on port 30777 is the bridge", `${old.exe} is not Python; nothing restarted`);
      return;
    }
    py = bridgePathOf(old.cmd);
    if (!py) { fail("the running bridge's command line names bridge.py", old.cmd); return; }
    exe = old.exe;
    const sameFile = fs.realpathSync.native(py).toLowerCase() === fs.realpathSync.native(BRIDGE_PY).toLowerCase();
    if (sameFile) pass("the running bridge is this kit's bridge.py", py);
    else fail("the running bridge is this kit's bridge.py", `it runs ${py}`);
    if (old.started > fileTime) note("the running bridge started after bridge.py last changed: it already runs this file");
    else note("the running bridge started before bridge.py last changed: it runs the old code until restarted");
  } else {
    note("no bridge running on port 30777");
    exe = PYTHONW;
    py = path.join(fs.realpathSync.native(PANEL), "bridge.py");  // the DM's own folder, as the Start Malus shortcut has it
  }
  if (CHECK_ONLY || failed) return;

  // 3. never during a turn
  const turns = await busy();
  if (turns.length) { fail("no DM turn under way", `the ${turns.join(" and ")} DM is answering; run this again when it is done`); return; }
  pass("no DM turn under way");

  // 4. stop the old bridge (not its children: the local model is adopted, Claude Code ends when its input closes)
  if (oldPid) {
    try { execFileSync("taskkill", ["/PID", String(oldPid), "/F"], { encoding: "utf8" }); } catch (e) { note(`taskkill: ${String(e.stderr || e.message).trim()}`); }
    let freed = false;
    for (let i = 0; i < 40 && !freed; i++) { await sleep(500); freed = listener() === null; }
    if (freed) pass("the old bridge stopped", `pid ${oldPid}`);
    else { fail("the old bridge stopped", `port ${PORT} still taken after 20 s`); return; }
  }

  // 5. start the new one with the same Python and the same bridge.py path as the old one
  const t0 = Date.now();
  let started;
  try { started = startOutside(commandLine(exe, [py]), path.dirname(py)); } catch (e) {
    fail("the new bridge started", `${e.message}; start it with Start Malus`); return;
  }
  note(`started through Windows: pid ${started}, "${exe}" "${py}"`);
  let up = null;
  for (let i = 0; i < 60 && !up; i++) { await sleep(500); up = await get("/state?mode=campaign&since=1000000"); }
  if (!up) { fail("the new bridge answers", "no answer on port 30777 after 30 s; see dm-kit\\panel\\logs\\bridge.log"); return; }
  const newPid = listener();
  if (newPid === started) pass("the new bridge answers", `pid ${newPid}`);
  else fail("the new bridge answers", `port ${PORT} is held by pid ${newPid}, not the one started (${started})`);
  const now = newPid ? proc(newPid) : null;
  if (now && now.started > fileTime) pass("the running bridge started after bridge.py last changed");
  else fail("the running bridge started after bridge.py last changed");
  let sand = null;                 // tried again too: seen once with no answer in the 4 s after the start, and there 10 s later
  for (let i = 0; i < 10 && !sand; i++) sand = (await get("/state?mode=tutorial&since=1000000")) ?? (await sleep(500), null);
  if (sand) pass("the sandbox conversation answers too");
  else fail("the sandbox conversation answers too");
  note(`campaign conversation: ${up.session || "none (a fresh one starts with the next message)"}, ${up.count} entries in the panel`);
  if (sand) note(`sandbox conversation: ${sand.session || "none (a fresh one starts with the next message)"}, ${sand.count} entries`);

  // 6. its log says so
  try {
    const tail = fs.readFileSync(path.join(PANEL, "logs", "bridge.log"), "utf8").split(/\r?\n/).slice(-40);
    const line = tail.reverse().find((l) => l.includes(`bridge listening on ${PORT}`));
    const at = line ? new Date(line.slice(0, 19).replace(" ", "T")).getTime() : NaN;   // the bridge logs local time
    if (line && at >= t0 - 2000) pass("bridge.log has the new bridge's start", line.trim());
    else fail("bridge.log has the new bridge's start", line ? `the last one is older: ${line.trim()}` : `no "bridge listening on ${PORT}" line in the last 40`);
  } catch (e) {
    fail("bridge.log", e.message);
  }
}

main()
  .catch((e) => fail("restart-bridge", e.stack || String(e)))
  .finally(() => { console.log(failed ? `${failed} check(s) FAILED` : "all checks passed"); process.exitCode = failed ? 1 : 0; });
