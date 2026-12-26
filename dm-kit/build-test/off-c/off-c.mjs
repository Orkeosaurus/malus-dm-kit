// Moves everything of the Malus project off C: (Dustin, 2026-12-25: "move the live world then", "in fact dont put anything
// on C"; his card the same evening: "Foundry data on B:, the rest on J:"). Brief: project-files/briefs/off-c.md.
// Run from the clone's top folder on the PC:
//
//   node dm-kit/build-test/off-c/off-c.mjs            what is where; changes nothing
//   node dm-kit/build-test/off-c/off-c.mjs --move     closes the hidden login, the DM bridge and Foundry, backs the world up,
//                                                     then copies, compares and links everything that no Claude session holds
//   node dm-kit/build-test/off-c/off-c.mjs --claude   waits until the Claude app is closed (a day at most) and nothing is
//                                                     played, moves what the app holds, then opens the app again
//   node dm-kit/build-test/off-c/off-c.mjs --wait     moves what --claude left, in the first moment no program holds it (a day
//                                                     at most): it is copied beforehand, so a second is enough
//   node dm-kit/build-test/off-c/off-c.mjs --stop     ends a run that is still waiting; one that moves is left alone
//   node dm-kit/build-test/off-c/off-c.mjs --undo <name>   puts one folder back on C: (Foundry closed first, as --move does)
//   node dm-kit/build-test/off-c/off-c.mjs --clear    deletes the originals on C:, each only while it is still what was copied
//   node dm-kit/build-test/off-c/off-c.mjs --watch    follows a run that is under way
//
// The work itself runs outside the Claude app (login-edge.mjs startOutside): inside it Windows would put a new link or a
// renamed folder under AppData into the app's private copy, where nothing else sees it. So a run is started through
// Windows, writes to LOG, and this window only follows the log. It carries on when this window or its session ends.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { commandLine, startOutside } from "../../panel/login-edge.mjs";
import { dmBusy, free, gamePrograms, gb, gone, isBridge, isPractice, kill, outsideRun, processes, running, sleep } from "../game-programs.mjs";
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

const rooms = () => ["B:\\", "C:\\", "J:\\"].map((d) => { try { return `${d.slice(0, 2)} ${gb(free(d))}`; } catch { return `${d.slice(0, 2)} not there`; } }).join(", ") + " free";
const opts = (i) => ({ leaveLink: i.link !== false });
const drive = (i) => path.win32.parse(i.to).root;

const RUN = outsideRun(LOG);
let inner = false;
function say(line) {
  if (inner) RUN.write(line);
  else console.log(line);
}

export const isClaude = (p) => /^claude\.exe$/i.test(p.name);                             // the app, any Claude Code session
export const isApp = (p) => isClaude(p) && !/\\\.local\\bin\\/i.test(p.exe);               // ... but not the one the bridge starts
// The Foundry MCP servers. Their backend outlives the app for as long as a Foundry window is connected to it, so it says
// nothing about the app; the run ends it before it moves the folder it runs from.
export const isMcp = (p) => /^node\.exe$/i.test(p.name) && /FoundryMCP/i.test(p.cmd);
export const isMover = (p) => /^node\.exe$/i.test(p.name) && /off-c\.mjs"?\s+"?--inner/i.test(p.cmd);
const { stopBridge, closeGame, pauseSync } = gamePrograms((line) => say(line));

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
    const release = await pauseSync("off-c.mjs is moving the project's folders");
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
      release = await pauseSync("off-c.mjs is moving the project's folders");
      const hadBridge = running(isBridge).length > 0;
      await stopBridge();
      await gone(isClaude, 30000);
      kill(running(isMcp).map((p) => p.pid));
      const left = await gone((p) => isClaude(p) || isMcp(p), 20000);
      say(left.length ? `still running: ${left.map((p) => `${p.name} ${p.pid}`).join(", ")}` : "the Foundry MCP servers are closed");
      bad = await moveAll(ITEMS.filter((i) => i.claude));
      if (hadBridge) {
        const panel = realpathSync(path.join(path.dirname(SELF), "..", "..", "panel"));
        startOutside(commandLine(`${LOCAL}\\Programs\\Python\\Python310\\pythonw.exe`, [path.join(panel, "bridge.py")]), panel);
        say("the DM bridge is started again");
      }
    } finally { release(); openClaude(); }
    return bad;
  },
  // Closes nothing and asks nobody: Windows refuses the rename while any program is in the folder, and then nothing changed.
  async wait() {
    const end = Date.now() + 24 * 3600000, told = new Map();
    let left = ITEMS.filter((i) => i.claude && !/^(moved|linked)/.test(state(i.from, i.to)));
    for (; left.length; await sleep(2000)) {
      for (const i of left) {
        let r;
        try {
          r = swap(i.from, i.to, opts(i));
          if (/no whole copy|copy again/.test(r.why ?? "")) { r = copyOver(i.from, i.to); if (r.ok) r = swap(i.from, i.to, opts(i)); }
        } catch (e) { r = { ok: false, why: e.message }; }        // a file came or went under it (git at work): next time round
        if (r.ok) { say(`${i.name}: moved, each file compared: ${i.to}`); left = left.filter((x) => x !== i); continue; }
        const t = told.get(i.name);
        if (!t || Date.now() - t > 3 * 3600000) { say(`waiting: ${i.name}: ${r.why}`); told.set(i.name, Date.now()); }
      }
      if (Date.now() > end) throw new Error(`a day long never free: ${left.map((i) => i.name).join(", ")}`);
    }
    return 0;
  },
  async undo(name) {
    const i = ITEMS.find((x) => x.name === name);
    if (!i) throw new Error(`no folder called "${name}"`);
    const release = await pauseSync("off-c.mjs is moving the project's folders");
    try {
      if (!i.claude) await closeGame();
      const r = undo(i.from);
      if (r.ok) rmSync(manifestOf(i.to), { force: true });       // the copy may hold newer files now: no later run may tidy it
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
function lookOnly() {
  console.log(rooms());
  for (const i of ITEMS) console.log(`${i.name.padEnd(10)} ${state(i.from, i.to).padEnd(34)} ${i.from}  ->  ${i.to}${i.claude ? "   (when the Claude app is closed)" : ""}`);
}
function mayRun(mode) {
  if (RUN.underWay()) { console.log("a run is under way: --watch follows it"); process.exitCode = 1; return false; }
  for (const root of new Set(ITEMS.map(drive))) {
    if (!existsSync(root)) { console.log(`FAIL ${root} is not there`); process.exitCode = 1; return false; }
    if (mode !== "clear" && free(root) < 15e9) { console.log(`FAIL ${root} has under 15 GB free`); process.exitCode = 1; return false; }
  }
  if (mode === "move" || mode === "undo") {
    const w = spawnSync(process.execPath, ["tools/game-on.mjs"], { encoding: "utf8" }).stdout?.trim().split(/\s+/).at(-1);
    if (w !== "off") { console.log(`FAIL the game check says ${w || "nothing"}: run it only when it prints off`); process.exitCode = 1; return false; }
  }
  return true;
}

function stopWaiting() {
  if (!RUN.underWay()) { console.log("no run is under way"); return; }
  const mine = running(isMover);
  if (mine.length && !/ waiting: [^\n]*$/.test(RUN.lastRun().trimEnd())) { console.log("FAIL it is moving folders: not stopped"); process.exitCode = 1; return; }
  kill(mine.map((p) => p.pid));
  RUN.write("END FAIL stopped while it waited; nothing moved");
  console.log(mine.length ? "the waiting run is stopped; nothing moved" : "that run was gone already; its log is closed");
}

async function main() {
  const [a, arg] = process.argv.slice(2);
  if (a === "--inner") return innerMain(arg, process.argv[4]);
  if (process.platform !== "win32") { console.log("FAIL this runs on the PC"); process.exitCode = 1; return; }
  if (!a) return lookOnly();
  if (a === "--watch") return RUN.watch();
  if (a === "--stop") return stopWaiting();
  const mode = a.slice(2);
  if (!(mode in RUNS) || (mode === "undo" && !arg)) { console.log("usage: --move | --claude | --wait | --stop | --undo <name> | --clear | --watch"); process.exitCode = 1; return; }
  if (!mayRun(mode)) return;
  if (!(await RUN.start(SELF, [mode, ...(arg ? [arg] : [])], "J:\\"))) { console.log("FAIL the run did not start"); process.exitCode = 1; return; }
  if (mode === "claude" || mode === "wait") { console.log(RUN.lastRun()); return; }     // they wait for the app this window lives in
  return RUN.watch();
}
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(SELF)) main().catch((e) => { console.log(`FAIL ${e.stack}`); process.exitCode = 1; });
