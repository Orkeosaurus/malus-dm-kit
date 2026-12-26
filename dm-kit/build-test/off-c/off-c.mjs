// Moves everything of the Malus project off C: (Dustin, 2026-12-25: "move the live world then", "in fact dont put anything
// on C"; his card the same evening: "Foundry data on B:, the rest on J:"). Brief: project-files/briefs/off-c.md.
// Run from the clone's top folder on the PC:
//
//   node dm-kit/build-test/off-c/off-c.mjs            what is where; changes nothing
//   node dm-kit/build-test/off-c/off-c.mjs --move     closes the hidden login, the DM bridge and Foundry, backs the world up,
//                                                     then copies, compares and links everything that no Claude session holds
//   node dm-kit/build-test/off-c/off-c.mjs --claude   waits until the Claude app is closed (a day at most) and nothing is
//                                                     played, moves what the app holds, then opens the app again
//   node dm-kit/build-test/off-c/off-c.mjs --undo <name>   puts one folder back on C: (Foundry closed first, as --move does)
//   node dm-kit/build-test/off-c/off-c.mjs --clear    deletes the originals on C:, each only while it is still what was copied
//   node dm-kit/build-test/off-c/off-c.mjs --watch    follows a run that is under way
//
// The work itself runs outside the Claude app (login-edge.mjs startOutside): inside it Windows would put a new link or a
// renamed folder under AppData into the app's private copy, where nothing else sees it. So a run is started through
// Windows, writes to LOG, and this window only follows the log. It carries on when this window or its session ends.
import { spawnSync } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, statfsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { browserClose, closeEdge, commandLine, portOpen, startOutside } from "../../panel/login-edge.mjs";
import { clear, copyOver, manifestOf, state, swap, undo } from "./relocate.mjs";

const SELF = fileURLToPath(import.meta.url);
const HOME = "C:\\Users\\daldr", LOCAL = `${HOME}\\AppData\\Local`, ROAMING = `${HOME}\\AppData\\Roaming`;
const APP = `${LOCAL}\\Packages\\Claude_pzs8sxrjxfjjc\\LocalCache\\Local`;   // the Claude app's private copy of AppData\Local
export const B = "B:\\Malus", J = "J:\\Malus";
export const LOG = `${J}\\off-c.log`;
// claude: a running Claude session works in it, so it moves in the --claude run. link false: an old duplicate nothing
// reads (the app's private copy, unused since 2026-12-19); it only leaves the drive.
export const ITEMS = [
  { name: "foundry", from: `${LOCAL}\\FoundryVTT`, to: `${B}\\FoundryVTT` },
  { name: "window", from: `${ROAMING}\\Foundry Virtual Tabletop`, to: `${J}\\Foundry window` },
  { name: "login", from: `${LOCAL}\\MalusClaudeLogin`, to: `${J}\\MalusClaudeLogin` },
  { name: "player", from: `${LOCAL}\\MalusPlayerChrome`, to: `${J}\\MalusPlayerChrome` },
  { name: "sync", from: `${LOCAL}\\MalusRepoSync`, to: `${J}\\MalusRepoSync` },
  { name: "practice", from: `${HOME}\\MalusPractice`, to: `${J}\\MalusPractice` },
  { name: "updater", from: `${LOCAL}\\foundryvtt-updater`, to: `${J}\\foundryvtt-updater` },
  { name: "old-login", from: `${APP}\\MalusClaudeLogin`, to: `${J}\\old\\MalusClaudeLogin-app-copy`, link: false },
  { name: "old-player", from: `${APP}\\MalusPlayerChrome`, to: `${J}\\old\\MalusPlayerChrome-app-copy`, link: false },
  { name: "mcp", from: `${HOME}\\FoundryMCP`, to: `${J}\\FoundryMCP`, claude: true },
  { name: "repos", from: `${HOME}\\repos`, to: `${J}\\repos`, claude: true },
  { name: "chats", from: `${HOME}\\.claude\\projects`, to: `${J}\\claude-projects`, claude: true },
];
const TEMP = `${LOCAL}\\Temp`;
export const LEFTOVER = /^(fa-fetch$|malus-(bridge-test-logs|spotlight-test|practice-scenes-test|engaged-test)-)/;   // tests' and art builds' own

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const gb = (n) => `${(n / 1e9).toFixed(2)} GB`;
const free = (p) => { const s = statfsSync(p); return s.bavail * s.bsize; };
const rooms = () => ["B:\\", "C:\\", "J:\\"].map((d) => { try { return `${d.slice(0, 2)} ${gb(free(d))}`; } catch { return `${d.slice(0, 2)} not there`; } }).join(", ") + " free";
const opts = (i) => ({ leaveLink: i.link !== false });
const drive = (i) => path.win32.parse(i.to).root;

let inner = false;
function say(line) {
  if (inner) appendFileSync(LOG, `${new Date().toTimeString().slice(0, 8)} ${line}\n`);
  else console.log(line);
}

// ---------- what runs ----------
function processes() {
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
// Claude the app, any Claude Code session, and the Foundry MCP servers they start. The bridge's own is stopped with the bridge.
export const isClaude = (p) => /^claude\.exe$/i.test(p.name) || (/^node\.exe$/i.test(p.name) && /FoundryMCP/i.test(p.cmd));
// ... and of those, the ones that are not the Claude Code the bridge itself starts (from .local\bin)
export const isApp = (p) => isClaude(p) && !/\\\.local\\bin\\/i.test(p.exe);
const running = (test) => processes().filter((p) => test(p) && p.pid !== process.pid);
async function gone(test, ms) {
  for (const end = Date.now() + ms; ;) {
    const left = running(test);
    if (!left.length || Date.now() > end) return left;
    await sleep(2000);
  }
}
const kill = (ids, force = true) => ids.forEach((id) => spawnSync("taskkill.exe", ["/PID", String(id), ...(force ? ["/F"] : [])], { windowsHide: true }));

// ---------- closing the game's programs ----------
async function dmBusy() {
  for (const mode of ["campaign", "tutorial"]) {
    try {
      const r = await fetch(`http://127.0.0.1:30777/state?mode=${mode}&since=1000000`, { signal: AbortSignal.timeout(4000) });
      if ((await r.json())?.busy) return mode;
    } catch { /* no bridge, or no answer */ }
  }
  return null;
}
async function stopBridge() {
  if (await dmBusy()) throw new Error("the DM is in the middle of an answer");
  const b = running(isBridge);
  kill(b.map((p) => p.pid));
  const left = await gone(isBridge, 20000);
  if (left.length) throw new Error("the DM bridge did not stop");
  say(b.length ? "the DM bridge is closed" : "the DM bridge was not running");
}
async function closeGame() {
  if (running(isPractice).length) throw new Error("a practice night is running");
  if (running(isPlayer).length) throw new Error("the player's Chrome window (Play Malus) is open");
  await stopBridge();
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

// Why the --claude run waits, or null when it may go ahead.
export function whyWait({ app, practice, game, dm }) {
  if (app) return "the Claude app is open";
  if (practice) return "a practice night is running";
  if (game !== "off") return `the game check says ${game || "nothing"}`;
  if (dm) return "the DM is in the middle of an answer";
  return null;
}
const gameOn = () => spawnSync(process.execPath, [`${HOME}\\repos\\malus-dm-kit\\tools\\game-on.mjs`], { encoding: "utf8", windowsHide: true, timeout: 60000 })
  .stdout?.trim().split(/\s+/).at(-1);
async function untilFree(hours = 24) {
  let last = "", said = 0;
  for (const end = Date.now() + hours * 3600000; ;) {
    const all = processes(), app = all.some(isApp);
    const why = whyWait(app ? { app } : { practice: all.some(isPractice), game: gameOn(), dm: await dmBusy() });
    if (!why) return;
    if (Date.now() > end) throw new Error(`${why}, a day long; nothing moved`);
    if (why !== last || Date.now() - said > 3 * 3600000) { say(`waiting: ${why}`); last = why; said = Date.now(); }
    await sleep(10000);
  }
}
function openClaude() {
  const r = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
    "$a = Get-StartApps | Where-Object AppID -like 'Claude_*' | Select-Object -First 1; if ($a) { Start-Process explorer.exe \"shell:AppsFolder\\$($a.AppID)\"; $a.AppID }"],
  { encoding: "utf8", windowsHide: true, timeout: 60000 });
  say(r.stdout?.trim() ? "the Claude app is opened again" : "the Claude app can be opened again (it was not found to open by itself)");
}

// The repo sync is held off by its own PAUSE file for the length of a run, and taken off again only when this put it there.
async function pauseSync() {
  const at = `${LOCAL}\\MalusRepoSync\\PAUSE`;
  if (existsSync(at)) throw new Error("another build holds the repo sync (PAUSE is there)");
  writeFileSync(at, "off-c.mjs is moving the project's folders\r\n");
  const left = await gone(isSync, 180000);
  if (left.length) { rmSync(at, { force: true }); throw new Error("a repo sync run did not end"); }
  return () => rmSync(at, { force: true });
}

// ---------- the moves ----------
export function backupPlace(now = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `J:\\Malus Backups\\malus-world-builds\\malus-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}_${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}-before-off-c`;
}
function backupWorld() {
  const to = backupPlace(), r = copyOver(`${LOCAL}\\FoundryVTT\\Data\\worlds\\malus`, to);
  rmSync(manifestOf(to), { force: true });
  if (!r.ok) throw new Error(`the world backup failed: ${r.why}`);
  say(`world backup: ${r.files} files, ${gb(r.bytes)}, each one compared: ${to}`);
}
// Foundry reads options.json at its usual place (now a link) and takes its data folder from the dataPath in it.
export function withDataPath(text, to) {
  const o = JSON.parse(text);
  o.dataPath = to.replace(/\\/g, "/");
  return JSON.stringify(o, null, 2);
}
function pointFoundry(to) {
  const f = `${to}\\Config\\options.json`;
  copyFileSync(f, `${f}.before-off-c`);
  writeFileSync(f, withDataPath(readFileSync(f, "utf8"), to));
  say(`Foundry's options.json: dataPath ${JSON.parse(readFileSync(f, "utf8")).dataPath}`);
}
async function moveOne(i, tries = 12) {
  const at = state(i.from, i.to);
  if (/^(moved|linked|copied, the original)/.test(at)) { say(`${i.name}: ${at}`); return true; }
  if (at === "not there") { say(`${i.name}: nothing at ${i.from}`); return true; }
  if (at.startsWith("a link")) { say(`FAIL ${i.name}: ${at}`); return false; }
  let r = { ok: false, why: "" }, c = null;
  for (let n = 0; n < tries && !r.ok; n++) {
    if (n) await sleep(5000);
    if (!c) c = copyOver(i.from, i.to);
    if (c.ok) r = swap(i.from, i.to, opts(i)); else r = c;
    if (/wrote to it|copy again/.test(r.why ?? "")) c = null;      // copied anew; a held folder is only tried again
    else if (!c.ok) break;
  }
  if (r.ok) r = { ...c, ok: true };
  if (!r.ok) { say(`FAIL ${i.name}: ${r.why}`); return false; }
  say(`${i.name}: ${r.files} files, ${gb(r.bytes)}${r.links ? `, ${r.links} link(s) made again` : ""}, each file compared: ${i.to}`);
  return true;
}
async function moveAll(items) {
  let bad = 0;
  for (const i of items) {
    let ok = false;
    try { ok = await moveOne(i); } catch (e) { say(`FAIL ${i.name}: ${e.message}`); }
    if (ok && i.name === "foundry" && !existsSync(`${i.to}\\Config\\options.json.before-off-c`)) pointFoundry(i.to);
    if (!ok) { bad++; if (i.name === "foundry") { say("stopped there: the rest waits for Foundry's data"); break; } }
  }
  return bad;
}

const RUNS = {
  async move() {
    const items = ITEMS.filter((i) => !i.claude);
    const release = await pauseSync();
    try {
      await closeGame();
      if (state(ITEMS[0].from, ITEMS[0].to) !== "moved") backupWorld();
      return await moveAll(items);
    } finally { release(); }
  },
  async claude() {
    await untilFree();
    let release = () => {}, bad;
    try {
      release = await pauseSync();
      const hadBridge = running(isBridge).length > 0;
      await stopBridge();
      const left = await gone(isClaude, 30000);
      if (left.length) say(`still running: ${left.map((p) => `${p.name} ${p.pid}`).join(", ")}`);
      bad = await moveAll(ITEMS.filter((i) => i.claude));
      if (hadBridge) {
        const panel = realpathSync(path.join(path.dirname(SELF), "..", "..", "panel"));
        startOutside(commandLine(`${LOCAL}\\Programs\\Python\\Python310\\pythonw.exe`, [path.join(panel, "bridge.py")]), panel);
        say("the DM bridge is started again");
      }
    } finally { release(); openClaude(); }
    return bad;
  },
  async undo(name) {
    const i = ITEMS.find((x) => x.name === name);
    if (!i) throw new Error(`no folder called "${name}"`);
    const release = await pauseSync();
    try {
      if (!i.claude) await closeGame();
      const r = undo(i.from);
      say(r.ok ? `${i.name} is back at ${i.from}; what was written since stays in ${i.to}` : `FAIL ${i.name}: ${r.why}`);
      return r.ok ? 0 : 1;
    } finally { release(); }
  },
  async clear() {
    let bad = 0;
    for (const i of ITEMS) {
      let r;
      try { r = clear(i.from, i.to, opts(i)); } catch (e) { r = { ok: false, why: e.message }; }
      if (!r.ok) bad++;
      say(r.ok ? `${i.name}: ${r.already ? "no original left on C:" : `original deleted, ${gb(r.bytes)}`}` : `FAIL ${i.name}: ${r.why}`);
    }
    let n = 0;
    for (const e of readdirSync(TEMP, { withFileTypes: true })) {
      const p = `${TEMP}\\${e.name}`;
      if (!e.isDirectory() || !LEFTOVER.test(e.name) || Date.now() - statSync(p).mtimeMs < 3600000) continue;
      try { rmSync(p, { recursive: true, force: true }); n++; } catch { /* in use: it stays */ }
    }
    say(`old test folders deleted from C:'s Temp: ${n}`);
    return bad;
  },
};

// ---------- the two halves ----------
async function innerMain(mode, arg) {
  inner = true;
  say(`START ${mode} ${arg ?? ""}`.trim() + `: ${rooms()}`);
  let line;
  try { const bad = await RUNS[mode](arg); line = bad ? `END CHECK ${bad} of them did not go through` : "END PASS"; }
  catch (e) { line = `END FAIL ${e.message}`; }
  say(`${line}; ${rooms()}`);
}
const lastRun = () => { const t = existsSync(LOG) ? readFileSync(LOG, "utf8") : ""; return t.slice(Math.max(0, t.lastIndexOf(" START ") - 8)); };
async function watch(ms = 9 * 60000) {
  let shown = 0;
  for (const end = Date.now() + ms; ;) {
    const t = lastRun();
    process.stdout.write(t.slice(shown)); shown = t.length;
    const done = / END (PASS|CHECK|FAIL)/.exec(t);
    if (done) { process.exitCode = done[1] === "PASS" ? 0 : 1; return; }
    if (Date.now() > end) { console.log("still running: look again with --watch"); return; }
    await sleep(2000);
  }
}
function lookOnly() {
  console.log(rooms());
  for (const i of ITEMS) console.log(`${i.name.padEnd(10)} ${state(i.from, i.to).padEnd(34)} ${i.from}  ->  ${i.to}${i.claude ? "   (when the Claude app is closed)" : ""}`);
}
function outer(mode, arg) {
  if (!lastRunEnded()) { console.log("a run is under way: --watch follows it"); process.exitCode = 1; return null; }
  for (const root of new Set(ITEMS.map(drive))) {
    if (!existsSync(root)) { console.log(`FAIL ${root} is not there`); process.exitCode = 1; return null; }
    if (mode !== "clear" && free(root) < 15e9) { console.log(`FAIL ${root} has under 15 GB free`); process.exitCode = 1; return null; }
  }
  if (mode === "move" || mode === "undo") {
    const w = spawnSync(process.execPath, ["tools/game-on.mjs"], { encoding: "utf8" }).stdout?.trim().split(/\s+/).at(-1);
    if (w !== "off") { console.log(`FAIL the game check says ${w || "nothing"}: run it only when it prints off`); process.exitCode = 1; return null; }
  }
  mkdirSync(J, { recursive: true });
  const before = existsSync(LOG) ? statSync(LOG).size : 0;
  startOutside(commandLine(process.execPath, [SELF, "--inner", mode, ...(arg ? [arg] : [])]), "J:\\");
  return before;
}
const lastRunEnded = () => { const t = lastRun(); return !t || / END (PASS|CHECK|FAIL)/.test(t) || Date.now() - statSync(LOG).mtimeMs > 4 * 3600000; };

async function main() {
  const [a, arg] = process.argv.slice(2);
  if (a === "--inner") return innerMain(arg, process.argv[4]);
  if (process.platform !== "win32") { console.log("FAIL this runs on the PC"); process.exitCode = 1; return; }
  if (!a) return lookOnly();
  if (a === "--watch") return watch();
  const mode = a.slice(2);
  if (!(mode in RUNS) || (mode === "undo" && !arg)) { console.log("usage: --move | --claude | --undo <name> | --clear | --watch"); process.exitCode = 1; return; }
  const before = outer(mode, arg);
  if (before === null) return;
  for (let i = 0; i < 30 && !(existsSync(LOG) && statSync(LOG).size > before); i++) await sleep(1000);
  if (!(existsSync(LOG) && statSync(LOG).size > before)) { console.log("FAIL the run did not start"); process.exitCode = 1; return; }
  if (mode === "claude") { console.log(lastRun()); return; }     // it waits for the app this window lives in
  return watch();
}
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(SELF)) main().catch((e) => { console.log(`FAIL ${e.stack}`); process.exitCode = 1; });
