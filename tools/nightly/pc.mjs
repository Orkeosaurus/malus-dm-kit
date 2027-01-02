// The nightly run of the Foundry tests, the PC's side (Windows only): what Windows, Foundry and the bridge say about who
// is using the PC, and one script run with its clock. The rules are in engine.mjs; brief project-files/briefs/nightly-tests.md.
import { spawn, spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULTS } from "./engine.mjs";
import { evaluate, findGamePage } from "../claude-login.mjs";

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const TESTS = path.join(REPO, "dm-kit", "build-test");
export const SYNC_PAUSE = "J:\\Malus\\MalusRepoSync\\PAUSE";          // as tools\sync-to-repo.ps1 and game-programs.mjs
export const OURS = "nightly tests";                                 // the first words of a PAUSE file this run wrote
const BRIDGE = "http://127.0.0.1:30777";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const loadConfig = () => ({ ...DEFAULTS, ...JSON.parse(readFileSync(path.join(REPO, "tools", "nightly", "nightly.json"), "utf8")) });
const readJson = (p, or = null) => { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return or; } };
export const files = (cfg) => ({ state: path.join(cfg.state_dir, "state.json"), running: path.join(cfg.state_dir, "running.json"),
  hold: path.join(cfg.state_dir, "HOLD"), logs: path.join(cfg.state_dir, "logs"), status: path.join(cfg.state_dir, "status.json"),
  report: path.join(REPO, cfg.report), results: path.join(REPO, cfg.results) });
export const readState = (cfg) => readJson(files(cfg).state, {});
export const writeState = (cfg, s) => { mkdirSync(cfg.state_dir, { recursive: true }); writeFileSync(files(cfg).state, JSON.stringify(s)); };
export const readResults = (cfg) => readJson(files(cfg).results, {});

// ---------- Foundry, through the hidden Claude login ----------
const LOOK = `(() => {
  const live = (c) => c.filter((d) => !d.getFlag("world", "buildBin")).length, a = game.scenes.active;
  const set = (k) => { try { return game.settings.get("malus-narrator", k); } catch { return null; } };
  return { world: game.world?.id ?? null, ready: !!game.ready,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    others: game.users.filter((u) => u.active && u.id !== game.user.id).map((u) => u.name),
    fights: game.combats.size, active: a?.id ?? null, activeName: a?.name ?? null,
    counts: { scenes: live(game.scenes), actors: live(game.actors), journals: live(game.journal), items: live(game.items) },
    sounds: { bedsOn: set("bedsOn"), fightSounds: set("fightSounds") } };
})()`;
async function page() { const f = await findGamePage(); return f.page; }
export async function table() {
  try {
    const p = await page();
    if (!p) return null;
    const t = await evaluate(p, LOOK, 20000);
    return t?.world === "malus" && t.ready ? t : null;
  } catch { return null; }
}
// The two sound switches (a PC test is silent): set them, and say what they are now.
export async function sounds(to) {
  const p = await page();
  if (!p) return null;
  const one = (k) => `(game.settings.settings.has("malus-narrator.${k}") ? game.settings.set("malus-narrator", "${k}", ${!!to[k]}) : null)`;
  return evaluate(p, `(async () => { await ${one("bedsOn")}; await ${one("fightSounds")}; return true; })()`, 30000).catch(() => null);
}
export async function activate(id) {
  const p = await page();
  if (!p || !id) return false;
  return evaluate(p, `(async () => { const s = game.scenes.get(${JSON.stringify(id)}); if (!s) return false; await s.activate(); return true; })()`, 30000).catch(() => false);
}
function listening(port) {
  return new Promise((resolve) => {
    const s = net.connect({ host: "127.0.0.1", port });
    const done = (v) => { s.destroy(); resolve(v); };
    s.setTimeout(2000, () => done(null));
    s.once("connect", () => done(true));
    s.once("error", (e) => done(e.code === "ECONNREFUSED" ? false : null));
  });
}

// ---------- the bridge ----------
// The mode the DM is at work in, false when it rests, null when the bridge does not answer.
export async function dmAtWork() {
  try {
    for (const mode of ["campaign", "tutorial"]) {
      const r = await fetch(`${BRIDGE}/refresh?mode=${mode}`, { signal: AbortSignal.timeout(4000) });
      if ((await r.json())?.busy) return mode;
    }
    return false;
  } catch { return null; }
}

// ---------- Windows ----------
function processes() {
  const r = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
    "[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-CimInstance Win32_Process | Select-Object ProcessId, Name, CommandLine | ConvertTo-Json -Compress"],
  { encoding: "utf8", windowsHide: true, timeout: 60000, maxBuffer: 1 << 26 });
  const list = JSON.parse(r.stdout || "[]");
  if (!list.length) throw new Error("the running programs could not be listed");
  return list.map((p) => ({ pid: p.ProcessId, name: p.Name ?? "", cmd: p.CommandLine ?? "" }));
}
// A build's test, a world change, a deploy or a practice night: what the PC test line runs. Never this run's own programs.
export const isTest = (p) => /^(node|powershell|pwsh)\.exe$/i.test(p.name) && /[\\/]build-test[\\/]|world-change\.mjs|deploy\.ps1|fight-night\.mjs/i.test(p.cmd)
  && !/build-test[\\/]nightly[\\/]|nightly-tests\.mjs/i.test(p.cmd);
export const isPractice = (p) => /malus-practice-|practice[\\/]windows\.mjs/i.test(p.cmd);
export const isNightly = (p) => /^node\.exe$/i.test(p.name) && /nightly-tests\.mjs|build-test[\\/]nightly[\\/]run\.mjs/i.test(p.cmd);

// Minutes since the keyboard or mouse was used, and whether a program keeps the screen awake. Windows' own words:
// "<idle ms> <execution state> <session>". Session 0 has no keyboard, so its idle time says nothing.
const IDLE = `Add-Type @"
using System; using System.Runtime.InteropServices;
public static class MalusIdle {
  [StructLayout(LayoutKind.Sequential)] struct LASTINPUTINFO { public uint cbSize; public uint dwTime; }
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LASTINPUTINFO p);
  [DllImport("powrprof.dll")] static extern uint CallNtPowerInformation(int level, IntPtr inBuf, uint inLen, out uint outBuf, uint outLen);
  public static long Idle() { var i = new LASTINPUTINFO(); i.cbSize = (uint)Marshal.SizeOf(i); if (!GetLastInputInfo(ref i)) return -1; return (long)unchecked((uint)Environment.TickCount - i.dwTime); }
  public static long State() { uint s; return CallNtPowerInformation(16, IntPtr.Zero, 0, out s, 4) == 0 ? (long)s : -1; }
}
"@
"$([MalusIdle]::Idle()) $([MalusIdle]::State()) $((Get-Process -Id $PID).SessionId)"`;
const ES_DISPLAY_REQUIRED = 2;
export function readIdle(text) {
  const m = /(-?\d+)\s+(-?\d+)\s+(\d+)\s*$/.exec(String(text ?? "").trim());
  if (!m) return { idle: null, screen: null };
  const [ms, bits, session] = m.slice(1).map(Number);
  return { idle: ms < 0 || session === 0 ? null : ms / 60000, screen: bits < 0 ? null : !!(bits & ES_DISPLAY_REQUIRED) };
}
function idle() {
  const r = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", IDLE], { encoding: "utf8", windowsHide: true, timeout: 60000 });
  return readIdle(r.status === 0 ? r.stdout : "");
}

// Minutes since a Claude Code session in the clone (a PC step) last wrote its transcript; 1e6 when its folder is
// there and empty; null when the folder is not found or cannot be read (it then gives way). `root`: Claude Code's projects folder.
export function pcStepAgo(root = path.join(process.env.USERPROFILE ?? os.homedir(), ".claude", "projects"), now = Date.now()) {
  let dirs;
  try { dirs = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && /repos-malus-dm-kit$/i.test(d.name)); } catch { return null; }
  let newest = 0;
  for (const d of dirs) {
    let names = [];
    try { names = readdirSync(path.join(root, d.name)).filter((f) => f.endsWith(".jsonl")); } catch { return null; }
    for (const f of names) { try { newest = Math.max(newest, statSync(path.join(root, d.name, f)).mtimeMs); } catch { /* gone meanwhile */ } }
  }
  return newest ? Math.max(0, (now - newest) / 60000) : dirs.length ? 1e6 : null;
}

// The PC test line's word that it has the PC: a HOLD file, good for cfg.hold_hours.
export function readHold(cfg, now = Date.now()) {
  const h = readJson(files(cfg).hold);
  return h && now - (h.at ?? 0) < cfg.hold_hours * 3600000 ? h : null;
}
// Another nightly run at work: the process running.json names, when it is still there.
function otherRun(cfg, list) {
  const r = readJson(files(cfg).running);
  return r && r.pid !== process.pid && list.some((p) => p.pid === r.pid && isNightly(p)) ? r.pid : null;
}
const pauseIsOurs = () => { try { return readFileSync(SYNC_PAUSE, "utf8").startsWith(OURS); } catch { return false; } };

// What a run that died left behind (its running.json, its hold on the repo sync, the sound switches off): put right at
// every start, whatever the switch and the hour say. Nothing to do costs two file looks.
export async function tidy(cfg) {
  const F = files(cfg), r = readJson(F.running);
  if (!r && !pauseIsOurs()) return null;
  let list;
  try { list = processes(); } catch { return null; }
  if (r && list.some((p) => p.pid === r.pid && isNightly(p))) return null;      // it is at work
  const did = [];
  if (r?.sounds) did.push((await sounds(r.sounds).catch(() => null)) ? "the sound switches are back as they were" : `the sound switches could NOT be put back (they were ${JSON.stringify(r.sounds)})`);
  if (pauseIsOurs()) { rmSync(SYNC_PAUSE, { force: true }); did.push("the repo sync is let go"); }
  if (r) { rmSync(F.running, { force: true }); did.push("its running.json is gone"); }
  return did.length ? `a nightly run died before its end: ${did.join("; ")}` : null;
}
// This run's claim, made before it looks at the PC; false when another start holds it.
export function claim(cfg) {
  mkdirSync(cfg.state_dir, { recursive: true });
  try { writeFileSync(files(cfg).running, JSON.stringify({ pid: process.pid, began: Date.now() }), { flag: "wx" }); return true; } catch { return false; }
}
export const remember = (cfg, was) => { const r = readJson(files(cfg).running); if (r?.pid === process.pid) writeFileSync(files(cfg).running, JSON.stringify({ ...r, sounds: was })); };
export const unclaim = (cfg) => { if (readJson(files(cfg).running)?.pid === process.pid) rmSync(files(cfg).running, { force: true }); };

// Everything engine.giveWay asks about. A fact that could not be read is null.
export async function facts(cfg) {
  let list = null;
  try { list = processes(); } catch { /* null: it gives way */ }
  const t = await table(), i = idle();
  return { running: list ? otherRun(cfg, list) : null, hold: readHold(cfg), pause: existsSync(SYNC_PAUSE) && !pauseIsOurs(),
    foundry: t ? true : await listening(30000), table: t, dm: await dmAtWork(),
    practice: list ? list.some(isPractice) : null, tests: list ? list.filter((p) => isTest(p) && p.pid !== process.pid).map((p) => p.cmd.slice(0, 160)) : null,
    pcStep: pcStepAgo(), idle: i.idle, screen: i.screen };
}

// ---------- holding the repo sync off while the scripts run (a merge or a deploy in the middle would spoil them) ----------
// Its own PAUSE file, made only when none is there, and taken away only when it is this run's.
export async function holdSync() {
  mkdirSync(path.dirname(SYNC_PAUSE), { recursive: true });
  try { writeFileSync(SYNC_PAUSE, `${OURS} ${process.pid}\r\n`, { flag: "wx" }); } catch { throw new Error("a build holds the repo sync (its PAUSE file is there)"); }
  for (const end = Date.now() + 180000; Date.now() < end; await sleep(2000)) {
    let busy = true;
    try { busy = processes().some((p) => /^(powershell|node)\.exe$/i.test(p.name) && /sync-to-repo\.ps1/i.test(p.cmd)); } catch { /* ask again */ }
    if (!busy) return;
  }
  throw new Error("a repo sync run did not end");
}
export const freeSync = () => { try { if (readFileSync(SYNC_PAUSE, "utf8").startsWith(`${OURS} ${process.pid}`)) rmSync(SYNC_PAUSE, { force: true }); } catch { /* none there */ } };

// ---------- the PC kept awake for the run, and the run started outside the task that asked for it ----------
// A small PowerShell that asks Windows to stay awake until this process is gone. Returns how to end it.
export function keepAwake() {
  const ps = `Add-Type -Namespace Malus -Name Awake -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'; ` +
    `[void][Malus.Awake]::SetThreadExecutionState(2147483649); while (Get-Process -Id ${process.pid} -ErrorAction SilentlyContinue) { Start-Sleep -Seconds 20 }`;
  const child = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { stdio: "ignore", windowsHide: true });
  child.once("error", () => {});
  return () => { try { child.kill(); } catch { /* gone */ } };
}
// Started by Windows (Win32_Process.Create), so it is no child of the "Malus repo sync" task (10 minutes at most) nor of a
// PC step's session. As dm-kit/panel/login-edge.mjs startOutside: the command line goes over in the environment.
export function startOutside(args, run = spawnSync) {
  const q = (a) => (/[\s"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);
  const line = [process.execPath, fileURLToPath(new URL("../nightly-tests.mjs", import.meta.url)), ...args].map(q).join(" ");
  const ps = "$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $env:MALUS_START; " +
    "CurrentDirectory = $env:MALUS_DIR }; \"$($r.ReturnValue) $($r.ProcessId)\"";
  const out = run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps],
    { env: { ...process.env, MALUS_START: line, MALUS_DIR: REPO }, encoding: "utf8", timeout: 60000, windowsHide: true });
  const [code, pid] = String(out?.stdout ?? "").trim().split(/\s+/);
  if (out?.status !== 0 || code !== "0" || !(Number(pid) > 0)) throw new Error(`could not start it through Windows (${String(out?.stderr || out?.stdout || "").trim() || "code " + code})`);
  return { pid: Number(pid), line };
}

// ---------- one script ----------
const usageLines = () => { try { return readFileSync(path.join(REPO, "dm-kit", "panel", "logs", "usage.jsonl"), "utf8").split("\n").filter(Boolean).length; } catch { return 0; } };
// Runs it from the clone's top folder, its output in `log`. {code, timedOut, text, minutes, usage}.
export function runScript(t, log, minutes, env = {}) {
  mkdirSync(path.dirname(log), { recursive: true });
  const out = openSync(log, "w"), began = Date.now(), before = usageLines();
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(TESTS, t.script), ...(t.args ?? [])],
      { cwd: REPO, env: { ...process.env, ...env }, stdio: ["ignore", out, out], windowsHide: true });
    let timedOut = false;
    const clock = setTimeout(() => {
      timedOut = true;
      if (process.platform === "win32") spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true });
      else child.kill("SIGKILL");
      setTimeout(() => end(-1), 30000).unref();                                   // when the stop itself did not take
    }, minutes * 60000);
    let over = false;
    const end = (code) => {
      if (over) return;
      over = true; clearTimeout(clock); closeSync(out);
      let text = ""; try { text = readFileSync(log, "utf8"); } catch { /* no output */ }
      resolve({ code, timedOut, text, minutes: Math.round((Date.now() - began) / 6000) / 10, usage: usageLines() - before });
    };
    child.once("error", () => end(-1));
    child.once("exit", (code) => end(code ?? -1));
  });
}
