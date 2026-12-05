// Installs (and, if the sandbox trial fails, takes out) Range Finder 1.0.3 on Dustin's PC, for weapon ranges #81.
// Brief: project-files/briefs/weapon-ranges.md, part A. Not on the allow-list on purpose: each stage asks Dustin once.
//
//   node tools/range-finder/install.mjs check     what is there now; changes nothing
//   node tools/range-finder/install.mjs files     downloads the pinned zip, checks its sha256, unpacks it into
//                                                 Data\modules\range-finder. Then Foundry needs a restart before it
//                                                 sees a new module (Dustin closes Foundry and presses Start Malus,
//                                                 or the PC step's node tools/start-foundry.mjs with Foundry closed)
//   node tools/range-finder/install.mjs enable    world backup, then the module on through the hidden Claude login
//   node tools/range-finder/install.mjs remove    the way out: world backup, module off, its folder moved aside to
//                                                 FoundryMCP\removed (never deleted)
//
// Every stage but check refuses while a player is in the game. Report: FoundryMCP\world-change-runs\range-finder-<stage>-<time>.json.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, cpSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findGamePage, evaluate } from "../claude-login.mjs";
import * as pc from "../world-cli/pc.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIN = JSON.parse(readFileSync(path.join(HERE, "pin.json"), "utf8"));
const ID = PIN.id;
const DIR = path.join(pc.MODULES, ID);
const REMOVED = path.join(pc.MCP, "removed");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const report = { stage: process.argv[2], startedAt: new Date().toISOString(), pin: PIN.version, steps: [], ok: false };
const say = (s) => { console.log(s); report.steps.push(s); };
class Stop extends Error {}
const stop = (m) => { throw new Stop(m); };

async function page() {
  const { page: p, why } = await findGamePage();
  if (!p) stop(`the hidden Claude login is not up (${why}): node tools/start-foundry.mjs, then run this again`);
  return p;
}
const inPage = async (expr, ms = 30000) => evaluate(await page(), expr, ms);
async function reloadAndWait() {
  try { await inPage("setTimeout(() => location.reload(), 200), true", 5000); } catch {}
  await sleep(3000);
  for (let i = 0; i < 90; i++) {
    await sleep(2000);
    try { if (await inPage("game?.ready === true && game.world?.id === 'malus'", 5000)) return; } catch {}
  }
  stop("the hidden Claude login did not come back after a reload");
}
const STATE = `(() => { const m = game.modules.get(${JSON.stringify(ID)});
  return { ready: game.ready, world: game.world.id, user: game.user.name, isGM: game.user.isGM, foundry: game.version,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    module: m ? { version: m.version, active: m.active } : null, ranges: globalThis.MalusRanges?.health?.() ?? null }; })()`;
async function pageState() {
  const s = await inPage(STATE);
  if (!s?.ready || s.world !== "malus") stop("the hidden Claude login is not in the Malus world");
  if (s.user !== "Claude" || !s.isGM) stop(`the page on port 9333 is "${s.user}", not the hidden Claude GM login`);
  return s;
}
function gameOff() {
  const g = pc.gameState();
  if (g !== "off") stop(`game check says "${g}": nothing is installed while a player is in (or when it cannot tell)`);
}
const folderVersion = () => { try { return JSON.parse(readFileSync(path.join(DIR, "module.json"), "utf8")).version; } catch { return null; } };

async function files() {
  const have = folderVersion();
  if (have === PIN.version) return say(`module     already there: ${DIR} ${have}`);
  if (existsSync(DIR)) stop(`${DIR} already holds version ${have}: move it aside first (install.mjs remove)`);
  const res = await fetch(PIN.zip, { signal: AbortSignal.timeout(120000) });
  if (!res.ok) stop(`zip ${PIN.zip}: HTTP ${res.status}`);
  const zip = Buffer.from(await res.arrayBuffer());
  if (sha256(zip) !== PIN.zipSha256) stop(`the zip's sha256 is ${sha256(zip)}, the pin is ${PIN.zipSha256}`);
  const work = path.join(pc.MCP, "range-finder-download", pc.stamp());
  mkdirSync(path.join(work, "unpacked"), { recursive: true });
  const file = path.join(work, `${ID}-${PIN.version}.zip`);
  writeFileSync(file, zip);
  const t = spawnSync("tar", ["-xf", file, "-C", path.join(work, "unpacked")], { encoding: "utf8", windowsHide: true, timeout: 120000 });
  if (t.status !== 0) stop(`unpacking the zip failed: ${(t.stderr || t.error?.message || "").trim().slice(0, 400)}`);
  const mj = readFileSync(path.join(work, "unpacked", "module.json"));
  if (sha256(mj) !== PIN.moduleJsonSha256) stop("the unpacked module.json is not the pinned one");
  const m = JSON.parse(mj.toString("utf8"));
  if (m.id !== ID || m.version !== PIN.version) stop(`the zip holds ${m.id} ${m.version}`);
  try { renameSync(path.join(work, "unpacked"), DIR); }
  catch { cpSync(path.join(work, "unpacked"), DIR, { recursive: true }); }
  say(`module     ${ID} ${PIN.version} unpacked into ${DIR} (zip sha256 matches the pin)`);
  say("next       Foundry restarts so it sees the module (close Foundry, then node tools/start-foundry.mjs or Start Malus); then install.mjs enable");
}

async function enable() {
  let s = await pageState();
  if (s.players.length) stop(`players are in: ${s.players.join(", ")}`);
  if (!s.module) stop("Foundry has not seen the module yet: close Foundry and start it again, then run this again");
  if (s.module.version !== PIN.version) stop(`Foundry has ${ID} ${s.module.version}, the pin is ${PIN.version}`);
  const b = pc.backupWorld();
  report.backup = b;
  say(`backup     ${b.path} (${b.files} files, live copy)`);
  if (!s.module.active) {
    await inPage(`(async () => { const c = foundry.utils.deepClone(game.settings.get("core", "moduleConfiguration"));
      c[${JSON.stringify(ID)}] = true; await game.settings.set("core", "moduleConfiguration", c); return true; })()`);
    await reloadAndWait();
    s = await pageState();
    if (!s.module?.active) stop("the module did not come on after the reload");
    say(`enabled    ${ID} ${PIN.version} in Malus (each window loads it at its next F5)`);
  } else say(`enabled    ${ID} was already on`);
  say(`ranges     ${JSON.stringify(s.ranges)}`);
  if (!s.ranges?.adapter) say("WARNING    the hidden login's narrator module did not register the WFRP4e piece: is the push deployed?");
}

function moveAside(from, name) {
  if (!existsSync(from)) return say(`moved      nothing at ${from}`);
  mkdirSync(REMOVED, { recursive: true });
  const to = path.join(REMOVED, `${name}-${pc.stamp()}`);
  try { renameSync(from, to); } catch (e) { stop(`could not move ${from} to ${to}: ${e.code ?? e.message} (nothing deleted)`); }
  say(`moved      ${from} -> ${to}`);
}

async function remove() {
  let s = null;
  try { s = await pageState(); } catch (e) { say(`page       ${e.message}: the module setting is left; switch it off in Manage Modules`); }
  if (s?.players.length) stop(`players are in: ${s.players.join(", ")}`);
  if (s) { report.backup = pc.backupWorld(); say(`backup     ${report.backup.path}`); }
  if (s?.module?.active) {
    await inPage(`(async () => { const c = foundry.utils.deepClone(game.settings.get("core", "moduleConfiguration"));
      c[${JSON.stringify(ID)}] = false; await game.settings.set("core", "moduleConfiguration", c); return true; })()`);
    await reloadAndWait();
    say(`disabled   ${ID} in Malus (each window drops it at its next F5)`);
  }
  moveAside(DIR, "range-finder-module");
  say("next       the rings come from our own drawing piece instead (brief: If Range Finder fails); write the finding to project memory");
}

async function check() {
  say(`module     ${folderVersion() ?? "not unpacked"} at ${DIR}`);
  try {
    const s = await pageState();
    say(`world      ${ID} ${s.module ? `${s.module.version}, ${s.module.active ? "on" : "off"}` : "not seen by Foundry"}; players in: ${s.players.join(", ") || "none"}`);
    say(`ranges     ${JSON.stringify(s.ranges)}`);
  } catch (e) { say(`world      ${e.message}`); }
}

async function main() {
  const stage = process.argv[2];
  if (stage === "check") return check();
  if (!["files", "enable", "remove"].includes(stage)) {
    console.log("usage: node tools/range-finder/install.mjs check | files | enable | remove");
    process.exitCode = 2; return;
  }
  gameOff();
  if (stage === "files") await files();
  if (stage === "enable") await enable();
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
  try { pc.writeJson(path.join(pc.RUNS, `range-finder-${report.stage}-${pc.stamp()}.json`), report); } catch {}
});
