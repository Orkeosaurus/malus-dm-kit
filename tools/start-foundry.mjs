// Start Foundry on the Malus world and log the passwordless "Claude" Gamemaster user in, with nobody at the PC,
// so a PC step or test no longer waits for Dustin to press Start Malus (Dustin, 2026-12-03: "add the ability to
// launch and loginto the GM account"; thread "Launch Foundry and log in as GM").
//
//   node tools/start-foundry.mjs           from the clone's top folder (allow-listed in .claude/settings.json)
//
// Foundry closed:   runs Start Malus without its check page (dm-kit\panel\start-malus.ps1 -NoCheck: repo sync,
//                   dated world backup, DM bridge, Foundry on the Malus world), waits for the world (up to 8 min:
//                   Foundry is on the USB disk G:, which can take a minute to wake, and longer just after a
//                   sign-in to Windows), then logs Claude in.
// Foundry running:  only logs Claude in when it is not in already. It refuses when more than one user is connected,
//                   since a player may be in (pc-step.md: the login is brought back only with no player in).
// --check (the sign-in start, tools\sign-in-start.vbs; review 2027-01-02): when the start has ended, PASS or FAIL,
//                   Check Malus runs too, without its voice line, and opens its page only when a row is red. A PC
//                   step leaves it out.
// It never picks a world on the setup screen, never logs in as Dustin's own Gamemaster user and never uses or
// stores any password. Dustin's own Foundry window opens on his desktop at the join page; it stays his.
//
// Both children start through Windows (Win32_Process.Create), outside this session's process tree, so Foundry and
// the hidden login outlive the Remote Control session that ran this.
// Prints one PASS or FAIL line at the end. Exit 0 Malus open with Claude in; 1 otherwise.
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runAsMain } from "./run-as-main.mjs";
import { findGamePage, evaluate, FOUNDRY } from "./claude-login.mjs";

export const LAUNCH_MS = 8 * 60_000;
export const LOGIN_MS = 3 * 60_000;
const POLL_MS = 3000;
const WORLD = "malus";

// The next step from what is seen. s: { port: true|false|null, status: /api/status or null,
// login: "in"|"down", launched, sinceLaunch, loginTried, sinceLogin }.
export function decide(s) {
  const launching = s.launched && s.sinceLaunch <= LAUNCH_MS;
  if (s.port === false) {
    if (!s.launched) return { act: "launch", why: "Foundry is not running" };
    return launching ? { act: "wait", why: "Foundry is starting" }
      : { act: "fail", why: `Foundry didn't open in ${LAUNCH_MS / 60_000} minutes (see dm-kit\\panel\\logs\\start-malus.log)` };
  }
  if (s.port === null) {
    return launching ? { act: "wait", why: "port 30000 not answering yet" }
      : { act: "fail", why: "port 30000 neither open nor refused; something else may hold it" };
  }
  if (!s.status?.active) {
    if (launching) return { act: "wait", why: "the Malus world is loading" };
    return { act: "fail", why: s.launched ? `the Malus world didn't open in ${LAUNCH_MS / 60_000} minutes`
      : "Foundry is running with no world open (setup screen); close Foundry and run this again, or launch Malus in it" };
  }
  if (s.status.world !== WORLD) return { act: "fail", why: `Foundry has the world "${s.status.world}" open, not "${WORLD}"` };
  if (s.login === "in") return { act: "done", why: "Malus is open and Claude is logged in as Gamemaster" };
  if (s.loginTried) {
    return s.sinceLogin <= LOGIN_MS ? { act: "wait", why: "Claude is logging in" }
      : { act: "fail", why: `Claude didn't get into Malus in ${LOGIN_MS / 60_000} minutes (see dm-kit\\panel\\logs\\claude-login.log)` };
  }
  if (!s.launched && typeof s.status.users === "number" && s.status.users > 1) {
    return { act: "fail", why: `${s.status.users} users are connected and the Claude login can't say who; a player may be in, so it was left alone` };
  }
  return { act: "login", why: "Claude is not in the world" };
}

// ---------- what it looks at ----------
function listening(port) {
  return new Promise((resolve) => {
    const sock = net.connect({ host: "127.0.0.1", port });
    const done = (v) => { sock.destroy(); resolve(v); };
    sock.setTimeout(2000, () => done(null));
    sock.once("connect", () => done(true));
    sock.once("error", (e) => done(e.code === "ECONNREFUSED" ? false : null));
  });
}

async function status() {
  try { return await (await fetch(`${FOUNDRY}/api/status`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return null; }
}

async function loginState() {
  const { page } = await findGamePage();
  if (!page) return "down";
  try {
    const who = await evaluate(page, `JSON.stringify(game.ready && game.world.id === "${WORLD}" && game.user.isGM ? game.user.name : null)`, 8000);
    return JSON.parse(who ?? "null") === "Claude" ? "in" : "down";
  } catch { return "down"; }
}

// ---------- what it starts ----------
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// The panel folder by its real path (J:\...\Malus DM\panel, not the clone's link to it): Start Malus and the DM
// bridge run from there, and the DM's Claude Code conversations are kept by that folder.
const PANEL = (() => { const p = path.join(ROOT, "dm-kit", "panel"); try { return fs.realpathSync.native(p); } catch { return p; } })();

// Start a command line through Windows so it is not a child of this session (a Remote Control session's processes
// end with it). Returns the new process id or throws.
function startOutside(commandLine) {
  const ps = `$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $env:MALUS_START; CurrentDirectory = $env:MALUS_DIR }; "$($r.ReturnValue) $($r.ProcessId)"`;
  const out = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps],
    { env: { ...process.env, MALUS_START: commandLine, MALUS_DIR: PANEL }, encoding: "utf8", timeout: 60_000 });
  const [code, pid] = String(out.stdout ?? "").trim().split(/\s+/);
  if (out.status !== 0 || code !== "0") throw new Error(`could not start: ${commandLine} (${(out.stderr || out.stdout || "").trim() || "code " + code})`);
  return Number(pid);
}

const launchFoundry = () => startOutside(
  `powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${path.join(PANEL, "start-malus.ps1")}" -NoCheck`);
// Check Malus's command line: the windowless Python beside the one check-config.json names, the page only when a row
// is red, no voice line (nobody asked for a sound at sign-in). configText: check-config.json's text.
export function checkCommand(configText, panel) {
  let python = "";
  try { python = String(JSON.parse(String(configText).replace(/^\uFEFF/, "")).python ?? ""); } catch { /* the default below */ }
  python = (python || "python.exe").replace(/python(\.exe)?$/i, "pythonw.exe");
  return `"${python}" "${path.win32.join(panel, "check_malus.py")}" --open-if-problems --no-voice`;
}
const startCheck = () => startOutside(checkCommand(fs.readFileSync(path.join(PANEL, "check-config.json"), "utf8"), PANEL));
const startLogin = () => startOutside(`"${process.execPath}" "${path.join(PANEL, "claude-login.mjs")}"`);

// ---------- the loop ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (m) => console.log(`${new Date().toISOString().slice(11, 19)} ${m}`);

async function main() {
  const s = { launched: false, loginTried: false, sinceLaunch: 0, sinceLogin: 0 };
  let launchedAt = 0, loginAt = 0, last = "";
  for (;;) {
    s.port = await listening(30000);
    s.status = s.port ? await status() : null;
    s.login = s.status?.active && s.status.world === WORLD ? await loginState() : "down";
    s.sinceLaunch = launchedAt ? Date.now() - launchedAt : 0;
    s.sinceLogin = loginAt ? Date.now() - loginAt : 0;
    const d = decide(s);
    if (d.act === "done") {
      console.log(`PASS ${d.why} (Foundry ${s.status.version ?? "?"}, ${s.status.users ?? "?"} users connected${s.launched ? ", started by this run" : ""})`);
      return 0;
    }
    if (d.act === "fail") { console.log(`FAIL ${d.why}`); return 1; }
    if (d.act === "launch") {
      say(`INFO ${d.why}: running Start Malus without its check page (sync, world backup, DM bridge, Foundry)`);
      say(`INFO started, process ${launchFoundry()}`);
      s.launched = true; launchedAt = Date.now();
    } else if (d.act === "login") {
      say(`INFO ${d.why}: starting the hidden Claude login`);
      say(`INFO started, process ${startLogin()}`);
      s.loginTried = true; loginAt = Date.now();
    } else if (d.why !== last) say(`INFO ${d.why}`);
    last = d.why;
    await sleep(POLL_MS);
  }
}

// The start's exit code stands whatever the check does: it only looks, and a check that can't start is one line.
async function run(argv) {
  let code = 1;
  try { code = await main(); } catch (e) { console.log(`FAIL ${e?.message ?? e}`); }
  if (argv.includes("--check")) {
    try { say(`INFO Check Malus started, process ${startCheck()}: its page opens only when a row is red`); }
    catch (e) { say(`INFO Check Malus not started: ${e?.message ?? e}`); }
  }
  return code;
}

if (runAsMain(import.meta.url)) run(process.argv.slice(2)).then((code) => process.exit(code));
