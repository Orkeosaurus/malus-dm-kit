// Puts the WFRP4e - Sounds pack 13.2.2 (291 .ogg files) on Dustin's PC, for background sounds
// (brief project-files/briefs/background-sounds.md; Dustin, 2026-12-27: "Get the whfrp sounds anyway").
// It only places files: the module is never switched on here (it needs WFRP4e - Tools, which stays out),
// and nothing plays a file until the fight sounds build does. Not on the allow-list on purpose: a stage asks Dustin once.
//
//   node tools/wfrp-sounds/install.mjs check     what is there now; changes nothing
//   node tools/wfrp-sounds/install.mjs files     downloads the pinned zip, checks its sha256, checks that it holds
//                                                only what was read (pin.json), unpacks it into Data\modules\wfrp4e-sounds.
//                                                Foundry serves the files from there at once; it lists the module
//                                                (switched off) after its next restart
//   node tools/wfrp-sounds/install.mjs remove    the way out: the folder moved aside to FoundryMCP\removed (never deleted)
//
// files and remove refuse while a player is in the game. Report: FoundryMCP\world-change-runs\wfrp-sounds-<stage>-<time>.json.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, renameSync, cpSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as pc from "../world-cli/pc.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIN = JSON.parse(readFileSync(path.join(HERE, "pin.json"), "utf8"));
const ID = PIN.id;
const DIR = path.join(pc.MODULES, ID);
const REMOVED = path.join(pc.MCP, "removed");
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const report = { stage: process.argv[2], startedAt: new Date().toISOString(), pin: PIN.version, steps: [], ok: false };
const say = (s) => { console.log(s); report.steps.push(s); };
class Stop extends Error {}
const stop = (m) => { throw new Stop(m); };

function gameOff() {
  const g = pc.gameState();
  if (g !== "off") stop(`game check says "${g}": nothing is installed while a player is in (or when it cannot tell)`);
}
// every file under a folder, as paths with forward slashes
export function listFiles(dir, base = dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listFiles(p, base));
    else out.push(path.relative(base, p).split(path.sep).join("/"));
  }
  return out.sort();
}
// What the pack may hold: the files that were read. Anything else stops the install. Returns the problems found.
export function judge(files, pin = PIN) {
  const bad = [];
  const ogg = files.filter((f) => /^sounds\/[a-z]+\/(funny\/)?[A-Za-z0-9_]+\.ogg$/.test(f));
  const other = files.filter((f) => !ogg.includes(f));
  const allowed = ["lang/en.json", "lang/ru.json", "module.json", "sounds.js"];
  for (const f of other) if (!allowed.includes(f)) bad.push(`a file that was not in the pack as read: ${f}`);
  if (ogg.length !== pin.oggFiles) bad.push(`${ogg.length} .ogg files, the pin says ${pin.oggFiles}`);
  if (files.length !== pin.files) bad.push(`${files.length} files, the pin says ${pin.files}`);
  return bad;
}
const folderVersion = () => { try { return JSON.parse(readFileSync(path.join(DIR, "module.json"), "utf8")).version; } catch { return null; } };
const isOgg = (file) => readFileSync(file).subarray(0, 4).toString("latin1") === "OggS";

async function files() {
  const have = folderVersion();
  if (have === PIN.version) return say(`pack       already there: ${DIR} ${have}`);
  if (existsSync(DIR)) stop(`${DIR} already holds version ${have}: move it aside first (install.mjs remove)`);
  const res = await fetch(PIN.zip, { signal: AbortSignal.timeout(300000) });
  if (!res.ok) stop(`zip ${PIN.zip}: HTTP ${res.status}`);
  const zip = Buffer.from(await res.arrayBuffer());
  if (sha256(zip) !== PIN.zipSha256) stop(`the zip's sha256 is ${sha256(zip)}, the pin is ${PIN.zipSha256}`);
  const work = path.join(pc.MCP, "wfrp-sounds-download", pc.stamp());
  const un = path.join(work, "unpacked");
  mkdirSync(un, { recursive: true });
  const file = path.join(work, `${ID}-${PIN.version}.zip`);
  writeFileSync(file, zip);
  // Windows' own tar: Git Bash puts its tar first on the PATH, and that one reads "C:" as a host name (PC step, 2026-12-30)
  const TAR = process.platform === "win32" ? path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
  const t = spawnSync(TAR, ["-xf", file, "-C", un], { encoding: "utf8", windowsHide: true, timeout: 300000 });
  if (t.status !== 0) stop(`unpacking the zip failed: ${(t.stderr || t.error?.message || "").trim().slice(0, 400)}`);
  const list = listFiles(un);
  const bad = judge(list);
  if (sha256(readFileSync(path.join(un, "module.json"))) !== PIN.moduleJsonSha256) bad.push("the unpacked module.json is not the pinned one");
  if (sha256(readFileSync(path.join(un, "sounds.js"))) !== PIN.soundsJsSha256) bad.push("the unpacked sounds.js is not the one that was read");
  const notOgg = list.filter((f) => f.endsWith(".ogg") && !isOgg(path.join(un, f)));
  if (notOgg.length) bad.push(`not Ogg sound files: ${notOgg.slice(0, 5).join(", ")}`);
  if (bad.length) stop(`the zip is not the pack that was read (left in ${work}, nothing installed): ${bad.join("; ")}`);
  try { renameSync(un, DIR); }
  catch { cpSync(un, DIR, { recursive: true }); }
  say(`pack       ${ID} ${PIN.version} unpacked into ${DIR}: ${PIN.oggFiles} sounds (zip sha256 matches the pin)`);
  say("next       nothing to switch on: the module stays off. The fight sounds build plays these files from modules/wfrp4e-sounds/sounds/");
}

function remove() {
  if (!existsSync(DIR)) return say(`moved      nothing at ${DIR}`);
  mkdirSync(REMOVED, { recursive: true });
  const to = path.join(REMOVED, `wfrp4e-sounds-module-${pc.stamp()}`);
  try { renameSync(DIR, to); } catch (e) { stop(`could not move ${DIR} to ${to}: ${e.code ?? e.message} (nothing deleted)`); }
  say(`moved      ${DIR} -> ${to}`);
}

function check() {
  const v = folderVersion();
  say(`pack       ${v ?? "not unpacked"} at ${DIR}`);
  if (v) {
    const list = listFiles(DIR);
    const bad = judge(list);
    say(`files      ${list.length}, ${list.filter((f) => f.endsWith(".ogg")).length} of them .ogg${bad.length ? `; NOT as pinned: ${bad.join("; ")}` : "; as pinned"}`);
  }
  say(`tools      WFRP4e - Tools ${existsSync(path.join(pc.MODULES, "wfrp4e-tools")) ? "IS in Data\\modules (it should not be)" : "is not installed (as meant)"}`);
}

async function main() {
  const stage = process.argv[2];
  if (stage === "check") return check();
  if (!["files", "remove"].includes(stage)) {
    console.log("usage: node tools/wfrp-sounds/install.mjs check | files | remove");
    process.exitCode = 2; return;
  }
  gameOff();
  if (stage === "files") await files();
  if (stage === "remove") remove();
  report.ok = true;
}

const direct = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (direct) main().then(() => {
  if (report.stage !== "check" && report.ok) console.log("OK");
}, (e) => {
  console.log(`STOPPED    ${e.message}`);
  report.error = e.message;
  if (!(e instanceof Stop)) report.stack = e.stack;
  process.exitCode = 1;
}).finally(() => {
  if (!["files", "remove"].includes(report.stage)) return;
  report.endedAt = new Date().toISOString();
  try { pc.writeJson(path.join(pc.RUNS, `wfrp-sounds-${report.stage}-${pc.stamp()}.json`), report); } catch {}
});
