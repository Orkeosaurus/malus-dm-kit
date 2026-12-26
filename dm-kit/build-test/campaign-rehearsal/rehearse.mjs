// One evening of the DM in campaign mode, played on a copy and put back (brief project-files/briefs/campaign-rehearsal.md).
// Run from the clone's top folder on the PC, on Dustin's word, with nobody playing:
//
//   node dm-kit/build-test/campaign-rehearsal/rehearse.mjs --look      what it would save and whether it may run; changes nothing
//   node dm-kit/build-test/campaign-rehearsal/rehearse.mjs --try       save, open the copy, look round the table, put back: no DM reply
//   node dm-kit/build-test/campaign-rehearsal/rehearse.mjs --run       the evening: about an hour and a half, then put back
//   node dm-kit/build-test/campaign-rehearsal/rehearse.mjs --watch     follows a run that is under way
//   node dm-kit/build-test/campaign-rehearsal/rehearse.mjs --stop      ends the evening now; the run then puts everything back itself
//   node dm-kit/build-test/campaign-rehearsal/rehearse.mjs --restore   puts everything back by hand (a power cut, a run that died)
//
// It closes Foundry, the DM bridge and the hidden login, and opens them again: once for the evening, once after it. A run
// is started through Windows and carries on when this window or its session ends; --restore may be run any number of times.
// Nothing of the story is printed or logged. The evening's files stay in J:\Malus Backups\rehearsal-<stamp>.
import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { commandLine, startOutside } from "../../panel/login-edge.mjs";
import { dmBusy, free, gamePrograms, gb, isPlayer, isPractice, kill, outsideRun, PAUSE, PYTHON, running, sleep } from "../game-programs.mjs";
import { look, manifestOf } from "../off-c/relocate.mjs";
import { report } from "./grade.mjs";
import { putBack, sameWorld, save, toCopy, toOriginal } from "./keep.mjs";
import { FIRST_PORT, keepStory, play } from "./play.mjs";

const SELF = fileURLToPath(import.meta.url);
const KIT = "J:\\warhammer fantasy roleplay\\Malus DM", CLERK = "J:\\warhammer fantasy roleplay\\Malus Rules";
const DATA = "B:\\Malus\\FoundryVTT", WORLD = `${DATA}\\Data\\worlds\\malus`, ASIDES = "B:\\Malus\\rehearsal";
const BACKUPS = "J:\\Malus Backups", OPEN = "J:\\Malus\\rehearsal.json", STOP = "J:\\Malus\\rehearsal.stop", TEMP = "J:\\Malus\\Temp";
const PYTHONW = PYTHON.replace("python.exe", "pythonw.exe");
const FOUNDRY = "G:\\foundry\\Foundry Virtual Tabletop\\Foundry Virtual Tabletop.exe";
const WHY = "the campaign rehearsal is running (rehearse.mjs)";
const STAYS = ["usage.jsonl", "start-malus.log", "claude-login.log", "check-last.json"].map((n) => `panel/logs/${n}`);
const under = (...tops) => (r) => tops.includes(r.split("/")[0]);
const MADE = /(^|\/)(__pycache__|node_modules|_check)(\/|$)/;

const real = (p) => { try { return realpathSync.native(p); } catch { return p; } };       // the folder itself, whichever side of a link names it

// What the evening can write to, beside the world (brief, decision 2).
export const ROOTS = [
  { name: "kit", path: KIT, skip: (r) => MADE.test(r) || under("books", "lore", "local-model", "build-test")(r), stays: (r, how) => how !== "gone" && STAYS.includes(r) },
  { name: "clerk", path: CLERK, skip: (r) => MADE.test(r) || under("books")(r) },
  { name: "action-log", path: `${DATA}\\Data\\malus-log` },
  { name: "voice", path: `${DATA}\\Data\\malus-narrator` },
  { name: "foundry-data", path: `${DATA}\\Data`, copies: () => false,
    skip: (r) => r === "assets/README.txt" || under("worlds", "modules", "systems", "malus-log", "malus-narrator")(r) },  // Foundry writes that one anew at each start
  // the DM's and the clerk's own Claude Code conversations: new ones move out, what lies beside them (its notes) is kept whole;
  // an old one may grow (someone asks the rules clerk) or go (Claude Code clears those past a month), as on any day
  { name: "conversations", path: real(path.join(os.homedir(), ".claude", "projects")), skip: (r) => !/^J--warhammer-fantasy-roleplay-Malus-(DM|Rules)/i.test(r), copies: (r) => !/\.jsonl$/i.test(r),
    stays: (r, how) => how !== "added" && /\.jsonl$/i.test(r) },
];

const RUN = outsideRun("J:\\Malus\\rehearsal.log");
let inner = false;
const say = (line) => (inner ? RUN.write(line) : console.log(line));
const G = gamePrograms(say);
const node = (script, args = [], ms = 6 * 60000) => { const r = spawnSync(process.execPath, [script, ...args], { encoding: "utf8", windowsHide: true, timeout: ms }); return (r.stdout ?? "").trim(); };
const lastLine = (t) => t.split("\n").at(-1).trim();
const ours = () => existsSync(PAUSE) && readFileSync(PAUSE, "utf8").startsWith(WHY);
const letGo = () => { if (ours()) G.release(); };
const alive = () => running((p) => /^node\.exe$/i.test(p.name) && /rehearse\.mjs"?\s+--inner/i.test(p.cmd)).length > 0;
const gameOn = () => node("tools/game-on.mjs").split(/\s+/).at(-1);
const git = (...a) => spawnSync("git", a, { encoding: "utf8", windowsHide: true, timeout: 60000, maxBuffer: 1 << 28 }).stdout ?? "";
const clone = () => ({ head: git("rev-parse", "--short", "HEAD").trim(), status: git("status", "--porcelain"), diff: createHash("sha256").update(git("diff")).digest("hex") });
const readOpen = () => (existsSync(OPEN) ? JSON.parse(readFileSync(OPEN, "utf8")) : null);
const writeOpen = (o) => writeFileSync(OPEN, JSON.stringify(o, null, 1));
// What a line may not say, for a file's name or an error's words can hold the story: it goes beside the played files.
const secret = (what, words) => { const o = readOpen(); if (o && words) appendFileSync(path.join(o.keep, "STORY - errors.txt"), `${what}: ${words}\n`); };
const plain = (what, e) => { secret(what, `${e.stack ?? e}${e.detail ? ` (${e.detail})` : ""}`); return e.path || e.detail ? `${what}: a file (${e.code ?? e.message})` : `${what}: ${e.message}`; };
const stampOf = (d = new Date()) => { const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
async function until(what, ok, ms) {
  for (const end = Date.now() + ms; ;) {
    if (await Promise.resolve().then(ok).catch(() => false)) return;
    if (Date.now() > end) throw new Error(`${what} did not happen in ${Math.round(ms / 60000)} minutes`);
    await sleep(3000);
  }
}
// Tried again while a closing program still holds a file.
async function again(what, fn, tries = 12) {
  let r;
  for (let n = 0; n < tries; n++) {
    if (n) await sleep(5000);
    try { r = await fn(); } catch (e) { r = { ok: false, why: plain(what, e) }; }
    if (!r.ok || r.lost?.length) secret(what, r.detail);
    if (r.ok || r.stuck?.length) return r;
  }
  return r;
}

// ---------- whether it may run ----------
function problems() {
  const out = [], open = readOpen();
  if (open) out.push(`the rehearsal of ${open.stamp} is still open: --restore first`);
  if (existsSync(PAUSE)) out.push("another build holds the repo sync (PAUSE is there)");
  for (const p of [WORLD, PYTHONW, FOUNDRY, ...ROOTS.map((r) => r.path)]) if (!existsSync(p)) out.push(`${p} is not there`);
  for (const d of ["B:\\", "J:\\"]) if (existsSync(d) && free(d) < 15e9) out.push(`${d.slice(0, 2)} has under 15 GB free`);
  if (running(isPractice).length) out.push("a practice night is running");
  if (running(isPlayer).length) out.push("the player's Chrome window (Play Malus) is open");
  const w = gameOn();
  if (w !== "off") out.push(`the game check says ${w || "nothing"}`);
  return out;
}
// What holds up a way back asked for by hand. A run's own way back asks nobody: it is why the players' windows are there.
async function inTheWay() {
  if (existsSync(PAUSE) && !ours()) return ["another build holds the repo sync (PAUSE is there)"];
  kill(strays().map((p) => p.pid), true, true);
  let w;
  for (let i = 0; i < 10; i++) { w = gameOn(); if (w !== "on") return []; await sleep(6000); }
  return ["someone is in the game: it closes, so ask them to leave first"];
}
function lookOnly() {
  const c = clone(), w = look(WORLD);
  console.log(`the clone is at ${c.head}, ${c.status ? `${c.status.trim().split("\n").length} changed files (they stay as they are)` : "clean"}`);
  console.log(`world: ${w.files.length} files, ${gb(w.bytes)}, copied to J: and on B:`);
  for (const r of ROOTS) {
    if (!existsSync(r.path)) { console.log(`${r.name}: not there (${r.path})`); continue; }
    const s = look(r.path, (x) => (r.skip ?? (() => false))(x.split(path.sep).join("/"))), kept = s.files.filter((f) => (r.copies ?? (() => true))(f.rel, f.bytes));
    console.log(`${r.name}: ${s.files.length} files watched, ${kept.length} copied (${gb(kept.reduce((a, f) => a + f.bytes, 0))})`);
  }
  console.log(`free: B: ${gb(free("B:\\"))}, J: ${gb(free("J:\\"))}`);
  const no = problems();
  console.log(no.length ? no.map((p) => `FAIL ${p}`).join("\n") : "PASS it may run");
  process.exitCode = no.length ? 1 : 0;
}

// ---------- opening the game ----------
const answers = async (url) => (await fetch(url, { signal: AbortSignal.timeout(4000) })).json();
const bridgeUp = async () => (await answers("http://127.0.0.1:30777/state?mode=campaign&since=0")).mode === "campaign";
function startBridge() {
  const panel = path.join(realpathSync.native(KIT), "panel");
  startOutside(commandLine(PYTHONW, [path.join(panel, "bridge.py")]), panel);
}
// As on any evening (Start Malus: sync, dated backup, bridge, Foundry, the Claude login). -> "" or what went wrong
async function openAsAlways() {
  const said = lastLine(node("tools/start-foundry.mjs", [], 13 * 60000));
  if (!/^PASS/.test(said)) return said || "no answer";
  if (!await bridgeUp().catch(() => false)) startBridge();                 // Foundry had stayed open: Start Malus did not run
  return until("the DM bridge's start", bridgeUp, 2 * 60000).then(() => "", (e) => e.message);
}
// Not Start Malus: it would back the copy up among the real backups and drop an old one for it.
async function openCopy() {
  mkdirSync(TEMP, { recursive: true });
  const q = (s) => `'${s.replace(/'/g, "''")}'`;
  startOutside(commandLine("powershell.exe", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command",
    `$env:TEMP = $env:TMP = ${q(TEMP)}; Start-Process -FilePath ${q(FOUNDRY)} -ArgumentList '--world=malus', ${q(`--dataPath=${DATA.replace(/\\/g, "/")}`)}`]), "J:\\");
  startBridge();
  await until("Foundry's opening of the copy", async () => { const s = await answers("http://localhost:30000/api/status"); return s.active && s.world === "malus"; }, 6 * 60000);
  await until("the DM bridge's start", bridgeUp, 2 * 60000);
  const said = lastLine(node("tools/start-foundry.mjs"));
  if (!/^PASS/.test(said)) throw new Error(`the hidden Claude login: ${said}`);
  await sleep(10000);
  say("the copy is open, with the DM bridge and the Claude login");
}

// ---------- put back ----------
// The players' windows of a run that died: ours by their ports, with all they started.
const portOf = (p) => Number(/--remote-debugging-port=(\d+)/.exec(p.cmd)?.[1]);
const strays = () => running((p) => /^msedge\.exe$/i.test(p.name) && /malus-player-window-/i.test(p.cmd) && portOf(p) >= FIRST_PORT && portOf(p) < FIRST_PORT + 6);
// -> [{ ok, what, got?, lost? }]. Every step is safe to do again; the first that fails stops the rest, and Foundry stays closed
// then. lost: it is not as before and never will be by trying again, so it is told and holds nothing up.
async function restore() {
  const open = readOpen(), back = [], done = (ok, what, got) => { back.push({ ok, what, got }); say(`${ok ? "ok" : "FAIL"}: ${what}${got ? ` (${got})` : ""}`); return ok; };
  if (!open) { say("no rehearsal is open: nothing to put back"); return { back, open }; }
  for (const end = Date.now() + 8 * 60000; await dmBusy() && Date.now() < end;) await sleep(5000);       // the DM's last words
  kill(strays().map((p) => p.pid), true, true);
  const shut = await again("closing the game", async () => { await G.closeGame({ anyhow: true }); return { ok: true }; }, 4);
  if (!done(shut.ok, "the game's programs are closed", shut.why)) return { back, open };
  const w = await again("the world", () => toOriginal(WORLD, open.aside));
  if (!done(w.ok, "the real world is back at its place", w.why)) return { back, open };
  if (existsSync(manifestOf(open.world))) {                                // no list: the backup never finished, so nothing was swapped
    const s = sameWorld(WORLD, open.world);
    if (!done(s.ok, "its files are the original's by SHA-256", s.ok ? `${s.files} files` : `${s.differ.length} differ`)) { secret("the world", s.differ.join(", ")); return { back, open }; }
  }
  open.done ??= {};
  for (const root of ROOTS.filter((r) => open.saved.includes(r.name))) {
    const r = await again(root.name, () => putBack(root, open.keep));
    const was = open.done[root.name] ?? { added: [], changed: [], gone: [] };                         // a second go adds to the first
    open.done[root.name] = Object.fromEntries(["added", "changed", "gone"].map((k) => [k, [...new Set([...was[k], ...(r[k] ?? [])])]]));
    writeOpen(open);
    done(r.ok, `${root.name}: as before`, r.ok ? `${r.added.length} new moved out, ${r.changed.length} put back, ${r.gone.length} brought back` : r.why);
    if (r.lost?.length) { done(false, `${root.name}: files that were only watched have changed`, `${r.lost.length}; their names are in the story's folder`); back.at(-1).lost = true; }
  }
  const c = clone();
  done(c.head === open.clone.head && c.status === open.clone.status && c.diff === open.clone.diff, "the clone's git status is as before");
  return { back, open };
}
// The books closed on a rehearsal that is back: its notes go beside its files, the sync runs again, Foundry opens as always.
async function reopen(back, open) {
  const whole = back.every((b) => b.ok || b.lost);
  if (open && whole) renameSync(OPEN, path.join(open.keep, "rehearsal.json"));
  if (!whole) { say(`the repo sync stays paused and Foundry stays closed. Everything is in ${open.keep} and ${open.aside}`); return; }
  letGo();
  const wrong = await openAsAlways();
  back.push({ ok: !wrong, what: "Foundry is open again on the real world", got: wrong });
  const w = gameOn();
  back.push({ ok: w === "off", what: "nobody is in the game", got: w });
  const drift = lastLine(spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "tools\\deploy.ps1", "-Check"], { encoding: "utf8", windowsHide: true, timeout: 5 * 60000 }).stdout?.trim() ?? "");
  back.push({ ok: drift === "clean", what: "the deploy check is clean", got: drift || "no answer" });
  for (const b of back.slice(-3)) say(`${b.ok ? "ok" : "FAIL"}: ${b.what}${b.got ? ` (${b.got})` : ""}`);
}

// ---------- a run ----------
async function saveAll(mode) {
  const stamp = stampOf(), keep = path.join(BACKUPS, `rehearsal-${stamp}`);
  const open = { stamp, mode, keep, aside: path.join(ASIDES, stamp), saved: [], world: path.join(keep, "world"), clone: clone() };
  mkdirSync(keep, { recursive: true });
  writeFileSync(path.join(keep, "README - THIS HOLDS THE STORY.txt"), "One evening the DM played with stand-ins on a copy of the campaign, to see that campaign mode works.\r\n"
    + "It is the opening of the real story. Players: only report.md is for you.\r\nbefore: the records as they were. played: what the evening made. world: the real world, saved before it.\r\n");
  writeOpen(open);
  for (const root of ROOTS) {
    const r = await again(root.name, () => save(root, keep), 6);
    if (!r.ok) throw new Error(`${root.name} could not be saved: ${r.why}`);
    open.saved.push(root.name); writeOpen(open);
    say(`${root.name}: ${r.files} files, ${r.copied} copied (${gb(r.bytes)})`);
  }
  mkdirSync(open.aside, { recursive: true });
  const w = toCopy(WORLD, open.aside, open.world);
  if (!w.ok) { secret("the world", w.detail); throw new Error(w.why); }
  say(`the world: ${w.files} files, ${gb(w.bytes)}, each compared; the evening plays on a copy`);
  return open;
}
const records = (did) => (did?.kit ? (k) => did.kit[k].filter((r) => !under("panel", "voice", "sandbox")(r)) : () => []);

async function rehearse(mode) {
  rmSync(STOP, { force: true });
  await G.pauseSync(WHY);
  let facts = null, why = null;
  try {
    await G.closeGame();
    await saveAll(mode);
    await openCopy();
    facts = await play({ say, lookOnly: mode === "try", stopAsked: () => existsSync(STOP) });
    if (mode === "run") keepStory(readOpen().keep, facts);
  } catch (e) { why = plain(`the ${mode === "try" ? "try" : "evening"}`, e); say(`FAIL: ${why}`); }
  if (!readOpen()) {                                                       // it never got as far as saving
    letGo();
    const wrong = await openAsAlways();
    throw new Error(`${why}; nothing was changed${wrong ? `, but the game did not open again: ${wrong}` : ""}`);
  }
  const { back, open } = await restore();
  await reopen(back, open);
  const bad = back.filter((b) => !b.ok), did = open.done ?? {};            // no `done`: the way back stopped before the records
  if (mode === "try" && facts) {
    say(`at the table: ${JSON.stringify(facts)}`);
    if (facts.players !== facts.of || facts.looks !== facts.players || facts.mode !== "campaign" || facts.gate !== "ask" || facts.head === "none" || !facts.recorder) bad.push({ what: "the table was not whole" });
    say(`changed without a word played: ${Object.entries(did).map(([k, d]) => `${k} ${d.added.length} new ${d.changed.length} changed`).join(", ")}`);
  }
  if (mode === "run" && facts) {
    const written = records(did);
    facts.records = { ...facts.records, added: written("added"), changed: written("changed") };
    keepStory(open.keep, facts);
    const text = report(facts, { stamp: open.stamp, commit: open.clone.head, back });
    writeFileSync(path.join(open.keep, "report.md"), text);
    for (const l of text.split("\n")) say(l);
    if (/^- FAIL/m.test(text)) bad.push({ what: "the report has a FAIL" });
  }
  if (why) throw new Error(`${why}${bad.length ? `; and ${bad.map((b) => b.what).join("; ")}` : "; everything is back"}`);
  return bad.length;
}
const RUNS = {
  try: () => rehearse("try"),
  run: () => rehearse("run"),
  async restore() {
    if (!ours()) await G.pauseSync(WHY);                                   // refuses while another build holds it
    const { back, open } = await restore();
    if (open) await reopen(back, open); else letGo();
    return back.filter((b) => !b.ok).length;
  },
};

// ---------- the two halves ----------
// The PC stays awake until this run ends (as practice.py keep_awake does for a practice night): its pipe closes with us.
const stayAwake = () => spawn(PYTHON, ["-c", "import ctypes, sys; ctypes.windll.kernel32.SetThreadExecutionState(0x80000001); sys.stdin.read()"],
  { stdio: ["pipe", "ignore", "ignore"], windowsHide: true }).on("error", (e) => say(`the PC may fall asleep: ${e.code}`));
async function innerMain(mode) {
  inner = true;
  process.env.TEMP = process.env.TMP = TEMP;                 // the players' windows keep their profiles there (nothing on C:)
  for (const stray of ["unhandledRejection", "uncaughtException"]) process.on(stray, (e) => say(plain("a stray error", e instanceof Error ? e : new Error(String(e)))));
  say(`START ${mode}`);
  stayAwake();
  let line;
  try { const bad = await RUNS[mode](); line = bad ? `END CHECK ${bad} not as they should be` : "END PASS"; } catch (e) { line = `END FAIL ${e.path ? e.code : e.message}`; }
  say(line);
  process.exit(0);
}
async function main() {
  const [a, mode] = process.argv.slice(2);
  if (a === "--inner") return innerMain(mode);
  if (process.platform !== "win32") { console.log("FAIL this runs on the PC"); process.exitCode = 1; return; }
  if (a === "--look") return lookOnly();
  if (a === "--watch") return RUN.watch();
  if (a === "--stop") {
    if (!alive()) { console.log("no run is under way"); return; }
    writeFileSync(STOP, "asked to stop\r\n");
    console.log("asked: the evening stops within seconds, then everything is put back");
    return RUN.watch();
  }
  if (!(a?.slice(2) in RUNS)) { console.log("usage: --look | --try | --run | --watch | --stop | --restore"); process.exitCode = 1; return; }
  if (alive()) { console.log("a run is under way: --watch follows it"); process.exitCode = 1; return; }
  const no = a === "--restore" ? await inTheWay() : problems();
  if (no.length) { console.log(no.map((p) => `FAIL ${p}`).join("\n")); process.exitCode = 1; return; }
  if (!(await RUN.start(SELF, [a.slice(2)], process.cwd()))) { console.log("FAIL the run did not start"); process.exitCode = 1; return; }
  return RUN.watch();
}
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(SELF)) main().catch((e) => { console.log(`FAIL ${e.stack}`); process.exitCode = 1; });
