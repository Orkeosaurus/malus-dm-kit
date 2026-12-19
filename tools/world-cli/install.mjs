// Installs, pairs and (if the trial fails) takes out World CLI 1.4.0 on Dustin's PC.
// Brief: project-files/briefs/world-cli.md ("Install, pairing, pin"); PC steps:
// project-files/briefs/world-cli-pc-steps.md. Not on the allow-list on purpose: each stage asks Dustin once.
//
//   node tools/world-cli/install.mjs check     what is there now; changes nothing
//   node tools/world-cli/install.mjs files     PC step A: manifest check, the tool (local npm install,
//                                              no scripts), the module into Data\modules. Then Dustin
//                                              closes Foundry and presses Start Malus.
//   node tools/world-cli/install.mjs enable    PC step B: world backup, module on, the hidden login's
//                                              policy and settings, pairing, connection and policy check
//   node tools/world-cli/install.mjs remove    the way out: module off, pairing revoked, the tool (with the saved pairing), the
//                                              module and World CLI's own config moved to FoundryMCP\removed
//
// Every stage refuses while a player is in the game. Report: FoundryMCP\world-change-runs\install-<time>.json.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, cpSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findGamePage, evaluate } from "../claude-login.mjs";
import * as pc from "./pc.mjs";
import { loadRegistry, makeRules, policySetting, expectedPolicy, comparePolicy, PINNED, POLICY_FILE } from "./rules.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIN = JSON.parse(readFileSync(path.join(HERE, "pin.json"), "utf8"));
const MODULE_ID = PIN.module.id;
const MODULE_DIR = path.join(pc.MODULES, MODULE_ID);
const LABEL = PIN.pairingLabel;
const ORIGIN = "http://localhost:30000";
const REMOVED = path.join(pc.MCP, "removed");
// where World CLI keeps its pairings (its own rule: XDG_CONFIG_HOME first, else APPDATA on Windows)
const CONFIG_DIR = path.join(process.env.XDG_CONFIG_HOME?.trim() || process.env.APPDATA?.trim() || path.join(os.homedir(), "AppData", "Roaming"), "fvtt-world-cli");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const report = { stage: process.argv[2], startedAt: new Date().toISOString(), pin: PIN.version, steps: [], ok: false };
const say = (s) => { console.log(s); report.steps.push(s); };
class Stop extends Error {}
const stop = (m) => { throw new Stop(m); };

// ---------- the hidden Claude login

async function page() {
  const { page: p, why } = await findGamePage();
  if (!p) stop(`the hidden Claude login is not up (${why}): press Start Malus, then run this again`);
  return p;
}
const inPage = async (expr, ms = 30000) => evaluate(await page(), expr, ms);
async function waitReady() {
  for (let i = 0; i < 90; i++) {
    await sleep(2000);
    try { if (await inPage("game?.ready === true && game.world?.id === 'malus'", 5000)) return; } catch {}
  }
  stop("the hidden Claude login did not come back after a reload");
}
async function reloadAndWait() {
  try { await inPage("setTimeout(() => location.reload(), 200), true", 5000); } catch {}
  await sleep(3000);
  await waitReady();
}
const PAGE_STATE = `(() => {
  const m = game.modules.get(${JSON.stringify(MODULE_ID)});
  let s = {};
  if (m?.active) for (const k of ["autoConnect", "warnDaemonUnavailable", "clientId", "commandPolicy", "credentials"]) {
    try { s[k] = game.settings.get(${JSON.stringify(MODULE_ID)}, k); } catch { s[k] = undefined; }
  }
  const key = game.world.id + ":" + game.user.id;
  const cred = s.credentials?.[key];
  return { ready: game.ready, world: game.world.id, user: game.user.name, isGM: game.user.isGM, userId: game.user.id,
    foundry: game.version, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    module: m ? { version: m.version, active: m.active, compatibility: m.compatibility } : null,
    autoConnect: s.autoConnect, warnDaemonUnavailable: s.warnDaemonUnavailable, clientId: s.clientId ?? null,
    commandPolicy: s.commandPolicy ?? null, pairingId: cred?.pairingId ?? null, pairedLabel: cred?.label ?? null,
    bridge: globalThis.foundryCliBridge?.status ?? null };
})()`;
async function pageState() {
  const s = await inPage(PAGE_STATE);
  if (!s?.ready || s.world !== "malus") stop("the hidden Claude login is not in the Malus world");
  if (s.user !== "Claude" || !s.isGM) stop(`the page on port 9333 is "${s.user}", not the hidden Claude GM login`);
  return s;
}

function gameOff() {
  const g = pc.gameState();
  if (g !== "off") stop(`game check says "${g}": nothing is installed while a player is in (or when it cannot tell)`);
}

// ---------- World CLI's own commands

function cliJson(args) {
  const r = pc.cli(["--json", ...args], { timeoutMs: 60000 });
  let out = null;
  try { out = JSON.parse(r.stdout); } catch {}
  if (!out) return { ok: false, error: { message: (r.stderr || r.stdout || `exit ${r.code}`).trim().slice(0, 600) } };
  return out;
}
const pending = () => cliJson(["auth", "pending"]);
const pairings = () => cliJson(["auth", "list"]);

// ---------- stage A: the files

async function manifestCheck() {
  const res = await fetch(PIN.module.manifest, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) stop(`manifest ${PIN.module.manifest}: HTTP ${res.status}`);
  const text = Buffer.from(await res.arrayBuffer());
  const m = JSON.parse(text.toString("utf8"));
  const major = Number(String(PIN.foundry).split(".")[0]);
  const c = m.compatibility ?? {};
  const covers = Number(String(c.minimum ?? "0").split(".")[0]) <= major
    && (c.maximum === undefined || c.maximum === null || Number(String(c.maximum).split(".")[0]) >= major);
  const verified = Number(String(c.verified ?? "0").split(".")[0]);
  if (m.id !== MODULE_ID || m.version !== PINNED) stop(`the manifest is ${m.id} ${m.version}, the pin is ${MODULE_ID} ${PINNED}`);
  if (!covers) stop(`the manifest's compatibility (${JSON.stringify(c)}) does not cover Foundry ${PIN.foundry}`);
  const same = sha256(text) === PIN.module.manifestSha256;
  say(`manifest   ${m.id} ${m.version}, compatibility ${JSON.stringify(c)}: covers Foundry ${PIN.foundry}${verified >= major ? ", verified on it" : ""}`);
  say(`manifest   ${same ? "byte for byte the pinned file" : "NOT the pinned bytes (same version): read the difference before going on"}`);
  if (!same) stop("the manifest changed since the pin");
  return m;
}

function npmCommand() {
  const cli = path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
  return existsSync(cli) ? { cmd: process.execPath, pre: [cli], shell: false } : { cmd: "npm", pre: [], shell: true };
}
function lockIntegrity() {
  try {
    const l = JSON.parse(readFileSync(path.join(pc.CLI_DIR, "package-lock.json"), "utf8"));
    const e = l.packages?.["node_modules/fvtt-world-cli"];
    return e ? { version: e.version, integrity: e.integrity } : null;
  } catch { return null; }
}
function installTool() {
  const have = pc.cliVersion(), lock = lockIntegrity();
  if (have === PINNED && lock?.integrity === PIN.npm.integrity) { say(`tool       already there: ${pc.CLI_PKG} ${have}`); return; }
  if (have && have !== PINNED) stop(`${pc.CLI_PKG} holds ${have}, not ${PINNED}: move it aside first (install.mjs remove)`);
  mkdirSync(pc.CLI_DIR, { recursive: true });
  const pkg = path.join(pc.CLI_DIR, "package.json");
  if (!existsSync(pkg)) writeFileSync(pkg, JSON.stringify({ name: "malus-world-cli", private: true, description: "World CLI for Malus, installed by tools/world-cli/install.mjs (pin tools/world-cli/pin.json)" }, null, 1));
  const npm = npmCommand();
  const args = [...npm.pre, "install", `${PIN.npm.package}@${PINNED}`, "--ignore-scripts", "--save-exact", "--no-audit", "--no-fund"];
  const r = spawnSync(npm.cmd, args, { cwd: pc.CLI_DIR, encoding: "utf8", windowsHide: true, shell: npm.shell, timeout: 600000 });
  if (r.status !== 0) stop(`npm install failed (exit ${r.status}): ${(r.stderr || r.stdout || r.error?.message || "").trim().slice(-800)}`);
  const after = lockIntegrity();
  if (after?.version !== PINNED || after?.integrity !== PIN.npm.integrity)
    stop(`the installed package is not the pinned one (lock says ${after?.version} ${after?.integrity}); it is in ${pc.CLI_DIR}: run install.mjs remove`);
  if (pc.cliVersion() !== PINNED) stop(`${pc.CLI_PKG}\\package.json does not say ${PINNED}`);
  const v = pc.cli(["--version"]);
  say(`tool       ${PIN.npm.package} ${PINNED} in ${pc.CLI_DIR} (integrity matches the pin; no install scripts ran; nothing on the PATH): ${v.stdout.trim()}`);
}

async function installModule() {
  if (existsSync(MODULE_DIR)) {
    let v = null; try { v = JSON.parse(readFileSync(path.join(MODULE_DIR, "module.json"), "utf8")).version; } catch {}
    if (v === PINNED) { say(`module     already there: ${MODULE_DIR} ${v}`); return; }
    stop(`${MODULE_DIR} already holds version ${v}: move it aside first (install.mjs remove)`);
  }
  const res = await fetch(PIN.module.zip, { signal: AbortSignal.timeout(120000) });
  if (!res.ok) stop(`zip ${PIN.module.zip}: HTTP ${res.status}`);
  const zip = Buffer.from(await res.arrayBuffer());
  if (sha256(zip) !== PIN.module.zipSha256) stop(`the zip's sha256 is ${sha256(zip)}, the pin is ${PIN.module.zipSha256}`);
  const work = path.join(pc.MCP, "world-cli-download", pc.stamp());
  mkdirSync(path.join(work, "unpacked"), { recursive: true });
  const file = path.join(work, `${MODULE_ID}-${PINNED}.zip`);
  writeFileSync(file, zip);
  const t = spawnSync("tar", ["-xf", file, "-C", path.join(work, "unpacked")], { encoding: "utf8", windowsHide: true, timeout: 120000 });
  if (t.status !== 0) stop(`unpacking the zip failed: ${(t.stderr || t.error?.message || "").trim().slice(0, 400)}`);
  const m = JSON.parse(readFileSync(path.join(work, "unpacked", "module.json"), "utf8"));
  if (m.id !== MODULE_ID || m.version !== PINNED) stop(`the zip holds ${m.id} ${m.version}`);
  try { renameSync(path.join(work, "unpacked"), MODULE_DIR); }
  catch { cpSync(path.join(work, "unpacked"), MODULE_DIR, { recursive: true }); }
  say(`module     ${MODULE_ID} ${PINNED} unpacked into ${MODULE_DIR} (zip sha256 matches the pin)`);
}

// ---------- stage B: on in the world, the policy, the pairing

async function enable(rules, registry, policyJson) {
  if (pc.cliVersion() !== PINNED) stop(`the tool is not installed at ${PINNED} (stage A first)`);
  let s = await pageState();
  if (s.players.length) stop(`players are in: ${s.players.join(", ")}`);
  if (!s.module) stop(`Foundry has not seen the module yet: close Foundry and press Start Malus, then run this again`);
  if (s.module.version !== PINNED) stop(`Foundry has ${MODULE_ID} ${s.module.version}, the pin is ${PINNED}`);
  say(`foundry    ${s.foundry}, world malus, hidden login "Claude" (GM)`);

  const b = pc.backupWorld();
  report.backup = b;
  say(`backup     ${b.path} (${b.files} files, live copy)`);

  if (!s.module.active) {
    await inPage(`(async () => { const c = foundry.utils.deepClone(game.settings.get("core", "moduleConfiguration"));
      c[${JSON.stringify(MODULE_ID)}] = true; await game.settings.set("core", "moduleConfiguration", c); return true; })()`);
    await reloadAndWait();
    s = await pageState();
    if (!s.module?.active) stop("the module did not come on after the reload");
    say(`enabled    ${MODULE_ID} in Malus (Dustin's Gamemaster window loads it at its next F5, with Connect automatically turned off there by Malus Narrator)`);
  } else say(`enabled    ${MODULE_ID} was already on`);

  // the hidden login's own World CLI settings (client scope: its Edge profile)
  const want = policySetting(registry, policyJson);
  await inPage(`(async () => {
    await game.settings.set(${JSON.stringify(MODULE_ID)}, "commandPolicy", ${JSON.stringify(want)});
    await game.settings.set(${JSON.stringify(MODULE_ID)}, "autoConnect", true);
    await game.settings.set(${JSON.stringify(MODULE_ID)}, "warnDaemonUnavailable", false);
    return true; })()`);
  s = await pageState();
  const back = s.commandPolicy;
  const same = back?.version === want.version && Object.keys(want.overrides).every((c) => back?.overrides?.[c] === want.overrides[c]);
  if (!same) stop("the command policy read back from the hidden login is not the one written");
  const nAllow = Object.values(want.overrides).filter((v) => v === "allow").length;
  say(`policy     written to the hidden login and read back: ${nAllow} allow, ${Object.keys(want.overrides).length - nAllow} deny, none on approve`);

  const helper = await pc.startHelper({ waitForBridge: false });
  try {
    const listed = pairings();
    if (!listed.ok) stop(`auth list: ${listed.error?.message}`);
    const ours = (listed.result?.pairings ?? []).find((p) => p.pairingId === s.pairingId);
    if (s.pairingId && ours && ours.label === LABEL && ours.origin === ORIGIN && ours.worldId === "malus" && ours.userName === "Claude") {
      say(`pairing    already paired (${ours.pairingId}, "${ours.label}")`);
    } else {
      await pair(s);
    }
    // the page starts its bridge at load: reload, then the same check every run makes
    await reloadAndWait();
    let env = null;
    for (const until = Date.now() + 90000; Date.now() < until; await sleep(1000)) {
      env = await helper.send("system.ping", {});
      if (env.ok) break;
    }
    if (!env?.ok) stop(`the hidden login did not connect after pairing: ${env?.error?.code} ${env?.error?.message}`);
    const info = await helper.send("system.info", {});
    const i = info.result ?? {};
    if (i.world?.id !== "malus" || i.user?.name !== "Claude" || i.module?.version !== PINNED) stop(`system info: ${JSON.stringify(info).slice(0, 600)}`);
    say(`connected  world ${i.world.id}, ${i.user.name} (GM ${!!i.user.isGM}), Foundry ${i.foundry?.version}, ${i.system?.id} ${i.system?.version}, module ${i.module.version}`);
    const live = await helper.send("policy.snapshot", {});
    const diff = comparePolicy(live.result, expectedPolicy(registry, policyJson));
    if (diff.length) stop(`policy.snapshot differs from policy.json: ${diff.join("; ")}`);
    say(`policy     policy.snapshot equals tools/world-cli/policy.json`);
    // nothing else may stay paired (decision 4: the hidden login only)
    s = await pageState();
    for (const p of (pairings().result?.pairings ?? []).filter((p) => p.pairingId !== s.pairingId)) {
      const r = cliJson(["auth", "revoke", p.pairingId]);
      say(`revoked    ${p.pairingId} ("${p.label}", ${p.userName}, ${p.origin}): ${r.ok ? "done" : r.error?.message}`);
    }
    const left = pairings().result?.pairings ?? [];
    say(`pairings   ${left.length}: ${left.map((p) => `${p.pairingId} "${p.label}" ${p.userName} ${p.status}`).join("; ")}`);
    if (left.length !== 1) stop("exactly one pairing should be left (the hidden Claude login)");
    // the hidden login's browser can lose it at a restart: keep a copy that pc.startHelper puts back
    const kept = await pc.keepHiddenLoginPairing();
    if (!["save", "ok"].includes(kept.action)) stop(`saving the pairing outside the hidden login's browser: ${kept.why ?? kept.action}`);
    say(`saved      pairing ${kept.pairingId.slice(0, 8)} in ${pc.PAIRING_FILE} (outside the hidden login's browser; holds a secret, stays off the repo)`);
  } finally { await helper.stop(); }
  say("helper     stopped (it runs only during a change, decision 10)");
}

async function pair(s) {
  // the page asks; the PC step's own command approves after checking who asks (decision 4)
  await inPage(`(async () => {
    const m = await import("/modules/${MODULE_ID}/scripts/authorization.js");
    globalThis.__malusPairing = m.requestPairing(${JSON.stringify(LABEL)}).then(() => "paired", (e) => "failed: " + (e?.message ?? e));
    return "asked"; })()`);
  let ours = null, others = [];
  for (const until = Date.now() + 30000; Date.now() < until && !ours; ) {
    await sleep(1000);
    const p = pending();
    if (!p.ok) continue;
    const list = p.result?.pending ?? [];
    const st = await pageState();
    ours = list.find((e) => e.origin === ORIGIN && e.worldId === "malus" && e.userName === "Claude" && e.userId === st.userId && e.label === LABEL && e.clientId === st.clientId) ?? null;
    others = list.filter((e) => e !== ours);
  }
  for (const e of others) {
    const r = cliJson(["auth", "deny", e.code]);
    say(`denied     pairing request ${e.code} from "${e.userName}" (${e.origin}, "${e.label}"): ${r.ok ? "done" : r.error?.message}`);
  }
  if (!ours) stop("no pairing request from the hidden Claude login came in within 30 s");
  say(`request    ${ours.code}: origin ${ours.origin}, world ${ours.worldId}, user ${ours.userName}, label "${ours.label}", module ${ours.moduleVersion}`);
  const r = cliJson(["auth", "approve", ours.code, "--yes"]);
  if (!r.ok) stop(`auth approve: ${r.error?.message}`);
  let res = null;
  for (let i = 0; i < 30 && !res; i++) { await sleep(1000); res = await inPage("globalThis.__malusPairing ? Promise.race([globalThis.__malusPairing, new Promise((r) => setTimeout(() => r(null), 500))]) : null", 5000); }
  if (res !== "paired") stop(`the hidden login did not store its pairing: ${res}`);
  const st = await pageState();
  say(`pairing    approved and stored in the hidden login (${st.pairingId}, "${st.pairedLabel}")`);
}

// ---------- the way out (the trial failed on World CLI or WFRP4e)

function moveAside(from, name) {
  if (!existsSync(from)) return say(`moved      nothing at ${from}`);
  mkdirSync(REMOVED, { recursive: true });
  const to = path.join(REMOVED, `${name}-${pc.stamp()}`);
  try { renameSync(from, to); } catch (e) { stop(`could not move ${from} to ${to}: ${e.code ?? e.message} (nothing deleted)`); }
  say(`moved      ${from} -> ${to}`);
}

async function remove() {
  let s = null;
  try { s = await pageState(); } catch (e) { say(`page       ${e.message}: the module setting is left; disable it from Foundry's Manage Modules`); }
  if (s?.players.length) stop(`players are in: ${s.players.join(", ")}`);
  if (s) {
    report.backup = pc.backupWorld();
    say(`backup     ${report.backup.path}`);
  }
  if (existsSync(pc.CLI_BIN)) {
    const helper = await pc.startHelper({ waitForBridge: false });
    try {
      for (const p of pairings().result?.pairings ?? []) {
        const r = cliJson(["auth", "revoke", p.pairingId]);
        say(`revoked    ${p.pairingId} ("${p.label}", ${p.userName}): ${r.ok ? "done" : r.error?.message}`);
      }
    } finally { await helper.stop(); }
  }
  if (s?.module?.active) {
    await inPage(`(async () => {
      for (const k of Object.keys(localStorage)) if (k.startsWith(${JSON.stringify(MODULE_ID + ".")})) localStorage.removeItem(k);
      const c = foundry.utils.deepClone(game.settings.get("core", "moduleConfiguration"));
      c[${JSON.stringify(MODULE_ID)}] = false; await game.settings.set("core", "moduleConfiguration", c); return true; })()`);
    await reloadAndWait();
    say(`disabled   ${MODULE_ID} in Malus; the hidden login's World CLI settings cleared (Dustin's window drops it at its next F5)`);
  }
  moveAside(MODULE_DIR, "fvtt-world-cli-module");
  moveAside(pc.CLI_DIR, "world-cli-tool");
  moveAside(CONFIG_DIR, "fvtt-world-cli-config");
  say("next       revert the allow-list lines and the documents in the cloud, and write the finding to project memory");
}

// ---------- check (changes nothing)

async function check() {
  const lock = lockIntegrity();
  say(`tool       ${pc.cliVersion() ?? "not installed"} at ${pc.CLI_PKG}${lock ? ` (lock integrity ${lock.integrity === PIN.npm.integrity ? "matches" : "DIFFERS from"} the pin)` : ""}`);
  let mv = null; try { mv = JSON.parse(readFileSync(path.join(MODULE_DIR, "module.json"), "utf8")).version; } catch {}
  say(`module     ${mv ?? "not unpacked"} at ${MODULE_DIR}`);
  say(`helper     ${(await pc.listening(pc.DAEMON_PORT)) ? "something listens on 47833" : "not running"}`);
  try {
    const s = await pageState();
    say(`world      module ${s.module ? `${s.module.version}, ${s.module.active ? "on" : "off"}` : "not seen by Foundry"}; bridge ${s.bridge ?? "-"}; paired ${s.pairingId ? `yes ("${s.pairedLabel}")` : "no"}; players in: ${s.players.join(", ") || "none"}`);
  } catch (e) { say(`world      ${e.message}`); }
  const saved = pc.readJson(pc.PAIRING_FILE);
  let onPage = null;
  try { onPage = (await pageState()).pairingId; } catch {}
  say(`saved      ${saved?.pairingId ? `pairing ${saved.pairingId.slice(0, 8)} (saved ${saved.savedAt})${onPage ? (onPage === saved.pairingId ? ", the one the hidden login holds" : `, not the one the hidden login holds (${onPage.slice(0, 8)})`) : ""}` : "no pairing saved outside the hidden login's browser"}`);
}

async function main() {
  const stage = process.argv[2];
  const registry = loadRegistry();
  const rules = makeRules(registry);
  const policyJson = JSON.parse(readFileSync(POLICY_FILE, "utf8"));
  if (stage === "check") return check();
  if (!["files", "enable", "remove"].includes(stage)) {
    console.log("usage: node tools/world-cli/install.mjs check | files | enable | remove");
    process.exitCode = 2; return;
  }
  gameOff();
  if (stage === "files") {
    await manifestCheck();
    installTool();
    await installModule();
    say("next       Dustin closes Foundry and presses Start Malus, so Foundry sees the new module; then PC step B (install.mjs enable)");
  }
  if (stage === "enable") await enable(rules, registry, policyJson);
  if (stage === "remove") await remove();
  report.ok = true;
}

main().then(() => {
  if (report.stage !== "check" && report.ok) console.log("OK");
}, (e) => {
  console.log(`STOPPED    ${e.message}`);
  report.error = e.message;
  if (!(e instanceof Stop)) report.stack = e.stack;
  process.exitCode = 1;
}).finally(() => {
  if (!["files", "enable", "remove"].includes(report.stage)) return;
  report.endedAt = new Date().toISOString();
  try { pc.writeJson(path.join(pc.RUNS, `install-${report.stage}-${pc.stamp()}.json`), report); } catch {}
});
