// World CLI on Dustin's PC: where things are, World CLI's helper (the daemon), one exec session
// for every command of a run, the world backup and the DM-kit id search. Used by
// tools/world-change.mjs and tools/world-cli/install.mjs. Windows paths; Node 22 or later.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, closeSync, readFileSync, writeFileSync, readdirSync, statSync, copyFileSync, rmSync, unlinkSync, renameSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findGamePage, evaluate } from "../claude-login.mjs";
import { keepPairing, PAGE_READ, pageRestore } from "./keep-pairing.mjs";
import { loadRegistry, policySetting, POLICY_FILE } from "./rules.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(HERE, "..", "..");
const HOME = process.env.USERPROFILE ?? os.homedir();
export const MCP = path.join(HOME, "FoundryMCP");
export const CLI_DIR = path.join(MCP, "world-cli");
export const CLI_PKG = path.join(CLI_DIR, "node_modules", "fvtt-world-cli");
export const CLI_BIN = path.join(CLI_PKG, "bin", "fvtt-world-cli.js");
export const RUNS = path.join(MCP, "world-change-runs");
export const DATA = "B:\\Malus\\FoundryVTT";          // off C: since 2026-12-25 (brief off-c.md); a link stands at the old place
export const MODULES = path.join(DATA, "Data", "modules");
export const WORLD = path.join(DATA, "Data", "worlds", "malus");
// On another disk than the live world (2026-12-23). Start Malus and Check Malus name the same root.
// With J: away a backup throws, and the run it was for stops before it writes anything.
export const BACKUP_ROOT = "J:\\Malus Backups";
export const BACKUPS = path.win32.join(BACKUP_ROOT, "malus-world-change");
export const KEEP_BACKUPS = 5;
export const DAEMON_PORT = 47833;
const PID_FILE = path.join(RUNS, "helper.pid");
// the hidden login's pairing, kept outside its browser (keep-pairing.mjs); install.mjs remove moves it aside with CLI_DIR
export const PAIRING_FILE = path.join(CLI_DIR, "malus-pairing.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const stamp = (d = new Date()) => d.toISOString().replace(/[-:]/g, "").replace(/\..*/, "").replace("T", "-");

export function listening(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const s = net.connect({ host, port });
    const done = (v) => { s.destroy(); resolve(v); };
    s.setTimeout(1500, () => done(false));
    s.once("connect", () => done(true));
    s.once("error", () => done(false));
  });
}

export function cliVersion() {
  try { return JSON.parse(readFileSync(path.join(CLI_PKG, "package.json"), "utf8")).version; } catch { return null; }
}

// Runs World CLI once and returns { code, stdout, stderr } (auth, snapshot and the like).
export function cli(args, { timeoutMs = 120000, input } = {}) {
  const r = spawnSync(process.execPath, [CLI_BIN, ...args], { encoding: "utf8", windowsHide: true, timeout: timeoutMs, input, maxBuffer: 64 * 1024 * 1024 });
  return { code: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? (r.error?.message ?? "") };
}

// One `exec --stdin` process held open for a run: a line in, its answer out, in order.
export class ExecSession {
  constructor(timeoutMs = 90000) { this.timeoutMs = timeoutMs; this.child = null; }
  #start() {
    const child = spawn(process.execPath, [CLI_BIN, "--timeout-ms", String(this.timeoutMs), "exec", "--stdin"], { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    this.child = child; this.next = 0; this.waiting = new Map(); this.err = ""; this.buf = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (d) => {
      this.buf += d;
      let i;
      while ((i = this.buf.indexOf("\n")) >= 0) {
        const line = this.buf.slice(0, i).trim(); this.buf = this.buf.slice(i + 1);
        if (!line) continue;
        let m; try { m = JSON.parse(line); } catch { continue; }
        const w = this.waiting.get(m.index);
        if (w) { this.waiting.delete(m.index); w(m); }
      }
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (d) => { this.err = (this.err + d).slice(-4000); });
    const end = (why) => {
      if (this.child === child) this.child = null;
      for (const w of this.waiting.values()) w({ ok: false, error: { code: "EXEC_ENDED", message: (this.err.trim() || why).slice(-600) } });
      this.waiting.clear();
    };
    child.on("close", (code) => end(`World CLI exec ended (code ${code})`));
    child.on("error", (e) => end(e.message));
  }
  send(command, params = {}) {
    if (!this.child) this.#start();
    const index = this.next++;
    return new Promise((resolve) => {
      this.waiting.set(index, resolve);
      this.child.stdin.write(JSON.stringify({ id: `r${index}`, command, params }) + "\n");
    });
  }
  async close() {
    const c = this.child;
    if (!c) return;
    c.stdin.end();
    for (let i = 0; i < 50 && this.child === c; i++) await sleep(100);
    if (this.child === c) c.kill();
  }
}

// The World CLI bridge's state in the hidden login ("connected", "reconnecting", "stopped", ...), or null.
export async function bridgeStatus() {
  try {
    const { page } = await findGamePage();
    return page ? ((await evaluate(page, "globalThis.foundryCliBridge?.status ?? null", 5000)) ?? null) : null;
  } catch { return null; }
}

export async function reloadHiddenLogin() {
  const { page, why } = await findGamePage();
  if (!page) throw new Error(`the hidden Claude login is not up (${why})`);
  try { await evaluate(page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch { /* the page goes away */ }
}

// Saves the hidden login's working pairing to PAIRING_FILE, or puts the saved one back when its browser lost it
// (keep-pairing.mjs). Needs the helper listening (auth list). Never prints the credential.
export async function keepHiddenLoginPairing() {
  const inPage = async (expr) => {
    const { page } = await findGamePage();
    if (!page) return null;
    return evaluate(page, expr, 30000);
  };
  return keepPairing({
    readPage: () => inPage(PAGE_READ),
    listPairings: async () => {
      const r = cli(["--json", "auth", "list"], { timeoutMs: 60000 });
      let out = null;
      try { out = JSON.parse(r.stdout); } catch {}
      if (!out?.ok) throw new Error(`auth list: ${out?.error?.message ?? ((r.stderr || r.stdout).trim().slice(0, 300) || `exit ${r.code}`)}`);
      return out.result?.pairings ?? [];
    },
    readSaved: () => readJson(PAIRING_FILE),
    writeSaved: (v) => {
      mkdirSync(path.dirname(PAIRING_FILE), { recursive: true });
      const tmp = `${PAIRING_FILE}.tmp`;
      writeFileSync(tmp, JSON.stringify(v, null, 1));
      renameSync(tmp, PAIRING_FILE);
    },
    restorePage: async (v) => {
      const r = await inPage(pageRestore(v));
      if (r !== "restored") throw new Error(`putting the pairing back in the hidden login: ${r ?? "the page is not up"}`);
    },
    policy: policySetting(loadRegistry(), JSON.parse(readFileSync(POLICY_FILE, "utf8"))),
    now: () => new Date(),
  });
}

// World CLI's helper, started for one change and stopped after it (decision 10).
// The module connects at page load and then retries with a backoff up to 30 s, so the first wait is
// 35 s; a page that loaded while no helper ran has stopped trying, and only a reload wakes it.
// waitForBridge false: start the helper and return at once (the install pairs the login itself).
export async function startHelper({ waitMs = 90000, firstWaitMs = 35000, waitForBridge = true, log = () => {} } = {}) {
  if (!existsSync(CLI_BIN)) throw new Error(`World CLI is not installed (${CLI_BIN} is missing): the install PC step comes first`);
  mkdirSync(RUNS, { recursive: true });
  if (await listening(DAEMON_PORT)) {
    let pid = null;
    try { pid = Number(readFileSync(PID_FILE, "utf8").trim()) || null; } catch {}
    if (pid) { try { process.kill(pid); log(`stopped a helper left over from an earlier run (pid ${pid})`); } catch {} }
    for (let i = 0; i < 20 && (await listening(DAEMON_PORT)); i++) await sleep(500);
    if (await listening(DAEMON_PORT)) throw new Error(`something already listens on 127.0.0.1:${DAEMON_PORT} and this runner did not start it: stop that World CLI helper, then run again`);
  }
  const fd = openSync(path.join(RUNS, "helper.log"), "a");
  const child = spawn(process.execPath, [CLI_BIN, "bridge", "serve"], { windowsHide: true, stdio: ["ignore", fd, fd] });
  closeSync(fd);
  writeFileSync(PID_FILE, String(child.pid));
  let exited = false;
  child.on("exit", () => { exited = true; });
  const stopChild = async () => {
    if (!exited) child.kill();
    for (let i = 0; i < 30 && !exited; i++) await sleep(100);
    try { unlinkSync(PID_FILE); } catch {}
  };
  for (let i = 0; i < 40 && !(await listening(DAEMON_PORT)); i++) {
    if (exited) break;
    await sleep(500);
  }
  if (!(await listening(DAEMON_PORT))) { await stopChild(); throw new Error(`World CLI's helper did not start listening (see ${path.join(RUNS, "helper.log")})`); }
  const session = new ExecSession();
  const stop = async () => { await session.close(); await stopChild(); };
  if (!waitForBridge) return { session, reloaded: false, send: (c, p) => session.send(c, p), stop };
  const ready = async (ms) => {
    const until = Date.now() + ms;
    while (Date.now() < until) {
      const env = await session.send("system.ping", {});
      if (env.ok) return true;
      await sleep(1000);
    }
    return false;
  };
  let reloaded = false;
  // The hidden login's browser loses its storage at some restarts, and World CLI's pairing with it:
  // put the saved pairing back (then reload, so the bridge starts with it), or save a new one.
  let kept = null;
  try { kept = await keepHiddenLoginPairing(); }
  catch (e) { log(`the saved World CLI pairing was not checked: ${e.message}`); }
  if (kept?.action === "lost") { await stop(); throw new Error(`World CLI is not paired: ${kept.why}`); }
  if (kept?.action === "save") log(`saved the hidden login's World CLI pairing ${kept.pairingId.slice(0, 8)} outside its browser`);
  if (kept?.action === "restore") {
    log(`${kept.why}; reloading its page`);
    try { await reloadHiddenLogin(); reloaded = true; }
    catch (e) { await stop(); throw e; }
    if (!(await ready(waitMs))) {
      await stop();
      throw new Error("the hidden Claude login did not connect to World CLI after its saved pairing was put back and its page reloaded");
    }
    return { session, reloaded, send: (c, p) => session.send(c, p), stop };
  }
  // A bridge that never reached a helper since its page loaded has stopped for good ("stopped");
  // one that lost a helper it had keeps retrying ("reconnecting"). Only the first needs a reload now.
  const status = await bridgeStatus();
  const wait = ["reconnecting", "disconnected", "connecting", "connected"].includes(status) ? firstWaitMs : 3000;
  if (!(await ready(wait))) {
    log(`the hidden Claude login did not connect by itself (bridge ${status ?? "not started"}): reloading its page`);
    try { await reloadHiddenLogin(); reloaded = true; }
    catch (e) { await stop(); throw e; }
    if (!(await ready(waitMs))) {
      await stop();
      throw new Error("the hidden Claude login did not connect to World CLI after a reload (is the module enabled, and the login paired?)");
    }
  }
  return { session, reloaded, send: (c, p) => session.send(c, p), stop };
}

// A dated copy of the world's database (data\) and world.json, the way start-malus.ps1 copies them
// (LevelDB LOCK files skipped). It is taken while Foundry runs: a live copy, the belt to Start
// Malus's own backups. A change file writes only documents, and documents live in data\.
// The nightly run of the tests takes one backup as it begins and names it in MALUS_BACKUP_TAKEN, so its scripts do not
// each take another and push the five kept ones out in one night (brief nightly-tests.md).
export const backupTaken = (env = process.env) => (env.MALUS_BACKUP_TAKEN && existsSync(path.join(env.MALUS_BACKUP_TAKEN, "world.json")) ? env.MALUS_BACKUP_TAKEN : null);
export function backupWorld() {
  const taken = backupTaken();
  if (taken) return { path: taken, files: 0, skipped: [], live: true, pruned: [], reused: true };
  if (!existsSync(WORLD)) throw new Error(`no world folder at ${WORLD}`);
  mkdirSync(BACKUPS, { recursive: true });
  const dest = path.join(BACKUPS, `malus-${stamp()}`);
  const skipped = [];
  let files = 0;
  const copy = (from, to) => {
    mkdirSync(to, { recursive: true });
    for (const e of readdirSync(from, { withFileTypes: true })) {
      const a = path.join(from, e.name), b = path.join(to, e.name);
      if (e.isDirectory()) copy(a, b);
      else if (e.name !== "LOCK") {
        try { copyFileSync(a, b); files++; } catch (err) { skipped.push(`${path.relative(WORLD, a)}: ${err.code ?? err.message}`); }
      }
    }
  };
  if (!existsSync(path.join(WORLD, "data"))) throw new Error(`no data folder in ${WORLD}`);
  copy(path.join(WORLD, "data"), path.join(dest, "data"));
  copyFileSync(path.join(WORLD, "world.json"), path.join(dest, "world.json")); files++;
  if (skipped.length) throw new Error(`${skipped.length} file(s) could not be copied (${skipped.slice(0, 3).join("; ")})`);
  const old = readdirSync(BACKUPS, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^malus-\d{8}-\d{6}$/.test(e.name)).map((e) => e.name).sort().reverse().slice(KEEP_BACKUPS);
  for (const name of old) rmSync(path.join(BACKUPS, name), { recursive: true, force: true });
  return { path: dest, files, skipped, live: true, pruned: old };
}

// Files in the DM kit that name an id (dm-kit/foundry/doors-and-lights.md names doors and lights by id).
const SKIP_DIRS = new Set(["books", "text", "local-model", "logs", "scribe", "node_modules", ".git", "shots", "__pycache__"]);
const TEXT = /\.(md|js|mjs|json|txt|py|html|csv)$/i;
export function searchKit(ids) {
  const kit = path.join(REPO, "dm-kit");
  const hits = [];
  if (!ids.length || !existsSync(kit)) return hits;
  const walk = (dir) => {
    let entries = [];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p); continue; }
      if (!TEXT.test(e.name)) continue;
      try { if (statSync(p).size > 2 * 1024 * 1024) continue; } catch { continue; }
      const lines = readFileSync(p, "utf8").split("\n");
      lines.forEach((l, i) => { for (const id of ids) if (l.includes(id)) hits.push({ id, file: path.relative(REPO, p).replace(/\\/g, "/"), line: i + 1 }); });
    }
  };
  walk(kit);
  return hits;
}

export function gameState() {
  const r = spawnSync(process.execPath, [path.join(REPO, "tools", "game-on.mjs")], { encoding: "utf8", windowsHide: true, timeout: 30000 });
  return (r.stdout ?? "").trim() || "unknown";
}

export function writeJson(file, value) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(value, null, 1));
}
export function readJson(file) {
  try { return JSON.parse(readFileSync(file, "utf8")); } catch { return null; }
}
