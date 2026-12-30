// The start at sign-in, from nothing (issue #149, brief project-files/briefs/no-windows-stops.md, "The sign-in fix").
// Closes the game's programs the way that loses nothing (game-programs.mjs), runs the Windows task "Malus start at
// sign-in" as a sign-in would, and reads panel\logs\sign-in.log until the start ends. Then the same task once more with
// everything open: nothing may start twice.
//
//   node dm-kit/build-test/sign-in/test-sign-in.mjs           both parts (closes Foundry: Dustin's Gamemaster window goes with it)
//   node dm-kit/build-test/sign-in/test-sign-in.mjs --open    the second part only (closes nothing)
//
// Run it only after `node tools/game-on.mjs` printed off. It refuses while a practice night runs, a player's window is
// open on this PC or the DM is in the middle of an answer. One line per check (PASS / FAIL / INFO); exit 1 on a FAIL.
// Windows only. Imports nothing from tools/ (dm-kit is a link to the DM's folder).
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { portOpen } from "../../panel/login-edge.mjs";
import { gamePrograms, isBridge, isFoundry, isHidden, running, sleep } from "../game-programs.mjs";

const TASK = "Malus start at sign-in";
const LOGS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "panel", "logs");
const LOG = path.join(LOGS, "sign-in.log"), BEFORE = path.join(LOGS, "sign-in-before.log");
const WEEKLY = "J:\\Malus\\MalusRepoSync\\weekly-copy.log";
const isStart = (p) => /^node\.exe$/i.test(p.name) && /start-foundry\.mjs/i.test(p.cmd);

let failed = 0;
const pass = (what, info = "") => console.log(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, info = "") => { failed++; console.log(`FAIL ${what}${info ? `: ${info}` : ""}`); };
const note = (what) => console.log(`INFO ${what}`);
const read = (f) => (existsSync(f) ? readFileSync(f, "utf8") : "");
const stamp = (f) => (existsSync(f) ? statSync(f).mtimeMs : 0);
const show = (t) => t.trim().split(/\r?\n/).forEach((l) => console.log(`     | ${l}`));

// What the log says of the run that began after `since`: null while the launcher has not written its first line.
export function reading(text, changed, since) {
  if (changed <= since || !/ sign-in start, by /.test(text.split(/\r?\n/)[0] ?? "")) return null;
  const ended = /node ended, code (-?\d+)/.exec(text);
  return { pass: /^PASS /m.test(text), fail: /^FAIL (.*)$/m.exec(text)?.[1] ?? null, code: ended ? Number(ended[1]) : null };
}

// Runs the task and follows its log. -> { text, r } with r as reading() gives it, or r null when no first line came.
async function runTask(ms) {
  const since = Math.max(stamp(LOG), Date.now() - 1000);
  const t = spawnSync("schtasks.exe", ["/run", "/tn", TASK], { encoding: "utf8", windowsHide: true });
  if (t.status !== 0) return { text: "", r: null, why: `schtasks could not run the task: ${(t.stderr || t.stdout || "").trim()}` };
  let r = null, quiet = 0;
  for (const end = Date.now() + ms; Date.now() < end; await sleep(3000)) {
    r = reading(read(LOG), stamp(LOG), since);
    if (!r) { if (Date.now() - since > 60000) break; continue; }
    if (r.code !== null) break;
    // the first line is there and node has neither ended nor is it running: it was ended from outside
    quiet = running(isStart).length ? 0 : quiet + 1;
    if (quiet >= 5) return { text: read(LOG), r, why: "node is gone and the log has no last line: it was ended from outside (with the task?)" };
  }
  return { text: read(LOG), r };
}

async function up() {
  const foundry = await portOpen(30000), bridge = await portOpen(30777);
  let world = null;
  try { world = await (await fetch("http://127.0.0.1:30000/api/status", { signal: AbortSignal.timeout(4000) })).json(); } catch { /* not up */ }
  return { foundry, bridge, world };
}

async function fromNothing() {
  const G = gamePrograms(note);
  await G.closeGame();
  const u = await up();
  if (u.foundry || u.bridge) return fail("everything closed before the start", `Foundry's port ${u.foundry ? "answers" : "closed"}, the bridge's ${u.bridge ? "answers" : "closed"}`);
  pass("everything closed before the start");
  note(`running the task "${TASK}" (up to 10 minutes: sync, world backup, bridge, Foundry, the hidden login)`);
  const { text, r, why } = await runTask(10 * 60000);
  if (!r) { show(text || "(sign-in.log is empty or old)"); return fail("the launcher wrote the log's first line", why ?? "no first line within a minute: sign-in-start.vbs did not run, or could not write"); }
  pass("the launcher wrote the log's first line");
  show(text);
  if (why) return fail("node ran to its end", why);
  if (r.code === null) return fail("node ran to its end", "no last line after 10 minutes");
  r.pass && r.code === 0 ? pass("the start from nothing ended in PASS", "node ended, code 0") : fail("the start from nothing ended in PASS", r.fail ?? `node ended, code ${r.code}, without a PASS line`);
  const a = await up();
  a.foundry && a.bridge && a.world?.active && a.world.world === "malus"
    ? pass("Foundry has Malus open and the bridge answers", `${a.world.users} users connected`)
    : fail("Foundry has Malus open and the bridge answers", JSON.stringify(a));
  running(isHidden).length ? pass("the hidden Claude login is running") : fail("the hidden Claude login is running");
}

async function allOpen() {
  const ids = (test) => running(test).map((p) => p.pid).sort().join(",");
  const before = { foundry: ids(isFoundry), bridge: ids(isBridge) }, old = read(LOG);
  if (!before.foundry || !before.bridge) return fail("Foundry and the bridge run before the second start", JSON.stringify(before));
  note(`running the task "${TASK}" again with everything open`);
  const { text, r, why } = await runTask(4 * 60000);
  if (!r) { show(text || "(sign-in.log is empty or old)"); return fail("the second start wrote its log", why ?? "no first line within a minute"); }
  show(text);
  r.pass && r.code === 0 && !why ? pass("the second start ended in PASS", "node ended, code 0") : fail("the second start ended in PASS", why ?? r.fail ?? `node ended, code ${r.code}`);
  /started by this run/.test(text) ? fail("the second start started nothing", "its PASS line says it started Foundry") : pass("the second start started nothing");
  const after = { foundry: ids(isFoundry), bridge: ids(isBridge) };
  after.foundry === before.foundry && after.bridge === before.bridge
    ? pass("Foundry and the bridge are the same programs as before")
    : fail("Foundry and the bridge are the same programs as before", `${JSON.stringify(before)} -> ${JSON.stringify(after)}`);
  read(BEFORE) === old && old ? pass("sign-in-before.log holds the log of the start before") : fail("sign-in-before.log holds the log of the start before");
}

if (process.argv[1] && path.resolve(process.argv[1]).toLowerCase().endsWith("test-sign-in.mjs")) {
  try {
    if (!process.argv.includes("--open")) await fromNothing();
    if (!failed) await allOpen();
    const w = read(WEEKLY).trim().split(/\r?\n/).pop();
    note(`the weekly copy's last line (a new one comes with the next sync run): ${w || "none yet"}`);
  } catch (e) { fail("the test ran", e?.message ?? String(e)); }
  console.log(failed ? `${failed} FAILED` : "ALL PASS");
  process.exit(failed ? 1 : 0);
}
