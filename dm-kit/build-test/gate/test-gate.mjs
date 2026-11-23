// The gatekeeper (2026-11-21, brief project-files/briefs/haiku-gatekeeper.md "PC step", issue #35): the real test, for
// the PC step. Run from the clone's top folder, with no player in the game, after the deploy, a bridge restart
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and an F5 in every open Foundry window:
//   node dm-kit/build-test/gate/test-gate.mjs                 the eight checks (about 80 Haiku verdicts, a few clerk
//                                                             answers and 7 sandbox DM turns: about 15 minutes)
//   node dm-kit/build-test/gate/test-gate.mjs --skip-cases    without check 1 (the case file, about 60 verdicts)
//   node dm-kit/build-test/gate/test-gate.mjs --only 3,4      only those checks (0, the setup, always runs)
// Checks: 1 the case file against the real gate (tests/run_gate_cases.py: no story line kept from the DM, at most one
// help line in five sent to it, median under 2 s); 2 speed: this run's verdicts, and a story line passed straight
// through starts its DM turn at once; 3 "how do i target" typed in character is answered by "Table help" within 5 s
// with no DM turn, a rules question by the rules clerk for everyone, and the DM's next prompt carries the digest lines;
// 4 "next song" from a GM login runs the request, from a player login it doesn't and says why; 5 "DM, how do I target"
// goes to the DM; 6 with the gate's process ended, the next three lines all reach the DM; 7 watch: lines labelled in
// gate.log and every one still reaches the DM, nothing done for them; 8 gate_report.py prints the run.
// What it changes: nothing in the Foundry world but chat messages ("Table help", "Rules clerk", the music line) and
// what the sandbox DM's real turns do in the sandbox (sandbox-log.md, the sandbox's scribe notes), never the
// campaign's. The music may skip a track (check 4). Check 7 switches the sandbox's gate to watch for a while through
// the bridge (POST /gate {set}), never in hand-config.json, and back at the end. No line is sent as the campaign.
// Prints PASS / FAIL / WARN / INFO lines; exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { PANEL, MODE, sleep, pass, fail, info, check, done, get, post, state, preflight, isDMProject } from "../fresh-conversation/lib.mjs";

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const ONLY = has("--only") ? new Set(String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number)) : null;
const want = (n) => (!ONLY || ONLY.has(n)) && !(n === 1 && has("--skip-cases"));
const warn = (what) => console.log(`WARN ${what}`);
const GATE_LOG = path.join(PANEL, "logs", "gate.log");
const HAND_LOG = path.join(PANEL, "logs", "hand.log");
const T0 = Date.now() / 1000;

const size = (p) => { try { return fs.statSync(p).size; } catch { return 0; } };
const since = (p, at) => { try { return fs.readFileSync(p, "utf8").slice(at); } catch { return ""; } };
// The DM's prompts since t (ms), from Claude Code's own transcripts of the DM's folder (as play-fight.mjs reads them):
// prompts.log is written only with watch-config.json's debug_log_prompts on, and it is off. A prompt the bridge
// composed starts with its clock line ("[Clock 22:33, real time at the table]").
function dmPromptsSince(t) {
  const root = path.join(os.homedir(), ".claude", "projects"), out = [];
  let dirs = [];
  try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && isDMProject(d.name)); } catch { return out; }
  for (const d of dirs) {
    const dir = path.join(root, d.name);
    let files = [];
    try { files = fs.readdirSync(dir).filter((x) => x.endsWith(".jsonl")); } catch { continue; }
    for (const f of files) {
      const p = path.join(dir, f);
      try { if (fs.statSync(p).mtimeMs < t) continue; } catch { continue; }
      let text = "";
      try { text = fs.readFileSync(p, "utf8"); } catch { continue; }
      for (const line of text.split(/\r?\n/)) {
        if (!line.includes('"user"')) continue;
        let ev;
        try { ev = JSON.parse(line); } catch { continue; }
        if (ev?.type !== "user" || !(Date.parse(ev.timestamp ?? "") >= t)) continue;
        const c = ev.message?.content;
        const s = typeof c === "string" ? c : Array.isArray(c) ? c.map((b) => (b?.type === "text" ? b.text : "")).join("\n") : "";
        if (/\[Clock \d\d:\d\d/.test(s)) out.push({ t: Date.parse(ev.timestamp), text: s });
      }
    }
  }
  return out.sort((x, y) => x.t - y.t);
}
let helpTypedAt = null;    // when check 3's lines were typed: the DM's next prompt is its first after that
// Check 3's last part, after the DM's first turn since then (check 4's, check 2's or its own)
function checkNextPrompt() {
  const p = dmPromptsSince(helpTypedAt)[0]?.text ?? "";
  check(/Table help answered/.test(p), "3. the DM's next prompt carried the digest line (the DM's transcript)",
    p ? p.slice(0, 600) : "no DM prompt found under ~/.claude/projects/*Malus-DM");
}
const gateLines = (at = 0) => since(GATE_LOG, at).split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
  .filter((r) => r && r.t >= T0 - 1);
async function until(fn, test, ms, step = 500) {
  const t = Date.now();
  let v;
  while (Date.now() - t < ms) {
    try { v = await fn(); } catch { v = undefined; }
    if (test(v)) return { ok: true, v, s: (Date.now() - t) / 1000 };
    await sleep(step);
  }
  return { ok: false, v, s: ms / 1000 };
}
const dmCount = async () => (await state(MODE)).history.filter((e) => e.role === "dm").length;
const idle = async () => { const s = await state(MODE, 999999); return !s.busy; };
// a typed line as the panel sends it (the relay stamps the sender's id), in the sandbox
async function say(line, u, kind = "player") {
  const body = kind === "player"
    ? { mode: MODE, kind, text: `[As ${u.pc}${u.gm ? "" : `, played by ${u.name}`}] ${line}`, user_id: u.id }
    : { mode: MODE, kind, chat: line, author: u.name, user_id: u.id, text: `[OOC chat] ${u.name}: ${line}` };
  await post("/say", body);
}
async function replies(n, before, ms = 6 * 60000) {
  return until(async () => ({ c: await dmCount(), i: await idle() }), (v) => v && v.c >= before + n && v.i, ms, 2500);
}

// ---------- 0. the table ----------
const { f } = await preflight();
let g = await get("/gate").catch((e) => ({ error: String(e) }));
if (g.error || !g.gate) { fail("0. the bridge runs the gatekeeper (GET /gate): restart it", g); done(); }
check(g.gate.tutorial === "on" || g.held?.tutorial === "on", "0. the sandbox's gate is on (hand-config.json gate.tutorial)", g.gate);
const ready = await until(() => get("/gate"), (v) => v?.ready, 120000, 2000);
if (!ready.ok) { fail("0. the gate's warm process is ready within 2 minutes (it warms once a GM window posts /hand-state)", ready.v); done(); }
pass(`0. the gate is warm (${ready.s.toFixed(0)} s)`);
g = ready.v;
const users = g.users ?? [];
const owner = users.find((u) => u.owner && u.pc) ?? users.find((u) => u.owner);
const player = users.find((u) => !u.owner && u.pc);
if (!owner || !player) { fail("0. hand.js names a table login and a player login with a PC (/hand-state users)", users); done(); }
const gmLogin = users.find((u) => u.owner && /gamemaster|gm/i.test(u.name)) ?? owner;
const OWN = { id: gmLogin.id, name: gmLogin.name, pc: String(owner.pc ?? gmLogin.pc ?? "").split(" ")[0], gm: true };
const PLAYER = { id: player.id, name: player.name, pc: String(player.pc).split(" ")[0], gm: false };
info(`0. the table's login: ${OWN.name} (${OWN.pc}); a player login: ${PLAYER.name} (${PLAYER.pc})`);
const chatSince = (t, alias) => f.ev(`game.messages.contents.filter((m) => m.speaker?.alias === ${JSON.stringify(alias)} && m.timestamp > ${t})
  .map((m) => ({ text: m.content.replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim(), whisper: m.whisper?.length ?? 0, kind: m.flags?.world?.kind ?? null }))`);

// ---------- 1. the case file ----------
if (want(1)) {
  let out = "", ok = true;
  const rows = path.join(PANEL, "logs", "gate-cases-run.json");      // every case's verdict and time, kept for a look
  try { out = execFileSync("python", [path.join(PANEL, "tests", "run_gate_cases.py"), rows], { encoding: "utf8", timeout: 20 * 60000 }); }
  catch (e) { out = String(e.stdout ?? e); ok = false; }
  const m = /\{[\s\S]*?"pass": (true|false)[\s\S]*?\}/.exec(out);
  console.log(m ? m[0] : out.slice(-2000));
  info(`1. every case's row: ${rows}`);
  check(ok && m?.[1] === "true", "1. the case file against the real gate: no story line kept from the DM, help to the DM at most one in five, median under 2 s");
}

// ---------- 3. a how-to line and a rules line, no DM turn ----------
if (want(3)) {
  const t = Date.now(), before = await dmCount();
  helpTypedAt = t;
  await say("how do i target", PLAYER);
  const help = await until(() => chatSince(t, "Table help"), (v) => v?.length, 5000);
  check(help.ok, `3. "how do i target" in character is answered by Table help in ${help.s.toFixed(1)} s (under 5)`, help.v);
  if (help.ok) check(help.v[0].whisper === 0 && help.v[0].kind === "help", "3. ... for everyone, flagged kind help", help.v[0]);
  const t2 = Date.now();
  await say("is dodge an action?", PLAYER);
  const clerk = await until(() => chatSince(t2, "Rules clerk"), (v) => v?.length, 90000, 2000);
  check(clerk.ok && clerk.v[0].whisper === 0, `3. "is dodge an action?" is answered by the rules clerk for everyone (${clerk.s.toFixed(0)} s)`, clerk.v);
  await sleep(5000);
  check((await dmCount()) === before && (await idle()), "3. neither line cost a DM turn");
  const dg = await post("/digest", { mode: MODE });
  check(/Table help answered/.test(dg.digest ?? ""), "3. the DM's next digest says Table help answered", dg.digest);
  if (clerk.ok) check(/rules clerk answered/.test(dg.digest ?? ""), "3. ... and that the rules clerk answered", dg.digest);
}

// ---------- 4. a request from the table's login and from a player's ----------
if (want(4)) {
  let at = size(HAND_LOG), t = Date.now();
  await say("next song", OWN, "chat");
  const done4 = await until(() => since(HAND_LOG, at), (v) => /chore request .*music next/.test(v ?? ""), 20000, 1000);
  const post4 = await until(() => chatSince(t, "Table help"), (v) => v?.length, 20000);
  check(done4.ok && post4.ok, `4. "next song" from ${OWN.name} runs music next and Table help confirms it`, { log: done4.v?.slice(-300), chat: post4.v });
  if (post4.ok && /nothing is queued/.test(post4.v[0].text)) warn("4. nothing was queued after the track: start music in the Gamemaster window to see a real skip");
  else if (post4.ok) pass(`4. ... ${post4.v[0].text}`);
  at = size(HAND_LOG); t = Date.now();
  await say("next song", PLAYER, "chat");
  const why = await until(() => chatSince(t, "Table help"), (v) => v?.length, 20000);
  check(why.ok && /table's own login/.test(why.v[0].text), `4. "next song" from ${PLAYER.name} says why and where their own volume is`, why.v);
  await sleep(3000);
  check(!/chore request .*music next/.test(since(HAND_LOG, at)), "4. ... and skips nothing");
}

// ---------- 3 run without 2 and 5: one story line of its own for the DM's next turn ----------
if (want(3) && !(want(2) || want(5))) {
  const before = await dmCount();
  await say("I look around the room.", OWN);
  await replies(1, before);
  checkNextPrompt();
}

// ---------- 2 and 5. a story line straight through, and a line that names the DM ----------
if (want(2) || want(5)) {
  let before = await dmCount();
  const at = size(GATE_LOG);
  const t = Date.now();
  await say("I look around the room.", OWN);
  const busy = await until(() => state(MODE, 999999), (v) => v?.busy, 5000, 200);
  const r = gateLines(at).find((x) => x.line === "I look around the room.");
  check(r?.why === "speech or an action" && r?.ms === 0 && /to the DM/.test(r?.did ?? ""), "2. a story line goes straight to the DM with no call", r);
  check(busy.ok, `2. ... and its DM turn starts at once (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  await replies(1, before);
  before = await dmCount();
  if (helpTypedAt !== null) checkNextPrompt();   // the DM's first turn after check 3 carries what the helpers did
  await say("DM, how do I target", PLAYER);
  const r5 = await replies(1, before);
  const g5 = gateLines(at).find((x) => x.line === "DM, how do I target");
  check(g5?.why === "names the DM" && r5.ok, "5. \"DM, how do I target\" goes to the DM, and the DM answers", g5);
}

// ---------- 6. the gate's process ended: the next three lines reach the DM ----------
if (want(6)) {
  const at = size(GATE_LOG), before = await dmCount();
  const k = await post("/gate", { kill: true });
  check(k.ok, "6. the gate's warm process is ended (POST /gate kill)", k);
  for (const line of ["how do i target", "is dodge an action?", "where is my character sheet"]) await say(line, PLAYER);
  const r6 = await replies(3, before, 12 * 60000);
  const recs = gateLines(at).filter((x) => x.verdict);
  check(recs.length >= 3 && recs.slice(0, 3).every((x) => x.verdict === "DM" && /to the DM/.test(x.did)), "6. all three lines reach the DM", recs);
  check(r6.ok, "6. ... and the DM answers them");
  const back = await until(() => get("/gate"), (v) => v?.ready, 120000, 2000);
  check(back.ok, `6. a fresh warm process takes over (${back.s.toFixed(0)} s)`);
}

// ---------- 7. watch: labelled, nothing changed ----------
if (want(7)) {
  const h = await post("/gate", { mode: MODE, set: "watch", seconds: 900 });
  check(h.ok, "7. the sandbox's gate watches for a while (POST /gate set, not written to a file)", h);
  const at = size(GATE_LOG), before = await dmCount(), t = Date.now(), hat = size(HAND_LOG);
  for (const line of ["how do i target", "next music"]) {
    await say(line, PLAYER);
    await replies(1, await dmCount());
  }
  const recs = gateLines(at);
  const labels = recs.filter((x) => x.verdict);
  check(labels.length === 2 && labels.every((x) => x.gate === "watch" && x.did === "watch: nothing changed"), "7. both lines are labelled in gate.log", labels);
  info(`7. labels: ${labels.map((x) => `${x.line} -> ${x.verdict}`).join("; ")}`);
  check((await dmCount()) >= before + 2, "7. both still reached the DM");
  check(recs.filter((x) => /^answered|said nothing/.test(x.dm_did ?? "")).length >= 2, "7. what the DM then did is in gate.log", recs);
  check(!(await chatSince(t, "Table help")).length && !/chore request/.test(since(HAND_LOG, hat)), "7. nothing was posted or done for them");
  await post("/gate", { mode: MODE, set: "on", seconds: 0 });
}

// ---------- 2. speed over this run ----------
if (want(2)) {
  const asked = gateLines(0).filter((x) => x.verdict && x.ms > 0);
  const ms = asked.map((x) => x.ms).sort((a, b) => a - b);
  // of an even count, the mean of the middle two (of two calls it was the slower one: #33's sixth run, 2036 ms)
  const mid = Math.floor(ms.length / 2);
  const med = ms.length ? (ms.length % 2 ? ms[mid] : Math.round((ms[mid - 1] + ms[mid]) / 2)) : null;
  check(med !== null && med < 2000, `2. median verdict ${med} ms over ${ms.length} calls (under 2 s)`);
  const late = asked.filter((x) => x.ms > 4000 && x.verdict !== "DM");
  check(!late.length, "2. no verdict over 4 s kept a line from the DM", late);
}

// ---------- 8. the report ----------
if (want(8)) {
  let out = "";
  try { out = execFileSync("python", [path.join(PANEL, "gate_report.py")], { encoding: "utf8", timeout: 60000 }); } catch (e) { out = String(e.stdout ?? e); }
  console.log(out.split("\n").slice(0, 30).join("\n"));
  check(/sandbox, gate on: \d+ typed lines/.test(out), "8. gate_report.py prints the run");
}
done();
