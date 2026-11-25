// Gather the table (2026-11-25, brief project-files/briefs/gather-table.md "PC step" 1 to 7, issue #57): the real test,
// for the PC step. Run from the clone's top folder, with no player in the game, after the deploy, a bridge restart
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and an F5 in every open Foundry window:
//   node dm-kit/build-test/gather/test-gather.mjs              checks 1 to 7 (10 sandbox DM turns, about 15 minutes)
//   node dm-kit/build-test/gather/test-gather.mjs --only 2,5   only those checks (0, the setup, always runs; 6 reads
//                                                              the replies of the checks that ran: 1, 4 and 5)
//   node dm-kit/build-test/gather/test-gather.mjs --no-new     without starting a fresh sandbox conversation
// Two stand-in players: the logins that play Gundrik and Miri (the guide's party, else the first two with a PC), as
// the test's own /typing and /say calls with their user ids, the way the table GM's window relays them. Checks: 1 B
// typing when A sends: A's line shows at once, the status line names B, and when B sends one turn answers both
// (usage.jsonl lines 2); 2 B types and never sends: A's line goes after 15 s, no sooner than 14; 3 nobody else typing:
// A's line goes at once (held_ms under 1500); 4 three lines sent while the DM answers another: one turn answers all
// three in order, and a whisper sent among them is answered alone and privately; 5 a fight on (POST /gather {fight})
// holds nothing, and a roll during a hold makes one turn with the held line; 6 each merged turn's reply names every PC
// who spoke (code), and the tester reads it for Rule Zero (printed); 7 the wait at 0 (POST /gather) holds nothing and
// the busy merge still works.
// What it changes: the sandbox conversation (a fresh one unless --no-new) and what its real DM turns do in the sandbox,
// never the campaign. The test's switch lives in the bridge for a few minutes, never in gather-config.json, and is
// ended at the end. Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PANEL, MODE, sleep, pass, fail, info, check, done, get, post, state, preflight, cast, usageLines, isDMProject }
  from "../fresh-conversation/lib.mjs";

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const ONLY = has("--only") ? new Set(String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number)) : null;
const want = (n) => !ONLY || ONLY.has(n);
const GATHER_LOG = path.join(PANEL, "logs", "gather.log");
const T0 = Date.now() / 1000;

// ---------- helpers ----------
const now = () => Date.now() / 1000;
const holds = (t) => {
  let text = "";
  try { text = fs.readFileSync(GATHER_LOG, "utf8"); } catch { return []; }
  return text.split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((r) => r && r.mode === MODE && r.t >= t);
};
const turns = (t) => usageLines(t).filter((r) => r.mode === MODE && typeof r.lines === "number" && r.lines > 0);
const typing = (u, on) => post("/typing", { mode: MODE, on, pc: u.pc, user: u.user, user_id: u.id });
const say = (u, line) => post("/say", { mode: MODE, kind: "player", text: `[As ${u.pc}, played by ${u.user}] ${line}`, user_id: u.id });
const roll = (text) => post("/say", { mode: MODE, kind: "roll", text });
const whisper = (u, text) => post("/say", { mode: MODE, kind: "whisper", text, from: `${u.user} (${u.pc})`, pc: u.pc, in_log: true,
  user_id: u.id });
const gather = (set, seconds) => post("/gather", { mode: MODE, set, seconds });
// B keeps typing: "on" every 2 s, as typing.js sends while the keys go, until stopped
function keepTyping(u) {
  let on = true;
  const loop = (async () => { while (on) { await typing(u, true).catch(() => {}); await sleep(2000); } })();
  return async () => { on = false; await loop; };
}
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
// n DM turns that answered lines since t, and the DM idle again; then a few seconds more, so a turn too many shows
async function turnsAfter(t, n, ms = 6 * 60000) {
  const r = await until(async () => ({ u: turns(t), s: await state(MODE, 999999) }), (v) => v && v.u.length >= n && !v.s.busy
    && !v.s.waiting, ms, 2500);
  await sleep(4000);
  return { ok: r.ok, list: turns(t) };
}
const historyCount = async () => (await state(MODE, 999999)).count;
const entriesSince = async (count) => (await state(MODE, count)).history;
const dmText = (entries) => entries.filter((e) => e.role === "dm").map((e) => e.text).join("\n\n");
// The DM's prompts since t (ms), from Claude Code's own transcripts of the DM's folder (as test-gate.mjs reads them)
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
const HEAD = "[These came in together, in this order. Nobody waited for an answer in between. Answer them in one reply.]";
const inOrder = (text, parts) => { let at = -1; for (const p of parts) { const i = text.indexOf(p, at + 1); if (i < 0) return false; at = i; } return true; };
const merged = [];   // [{check, pcs, text}] for check 6

// ---------- 0. the table ----------
const { table } = await preflight();
const g0 = await get(`/gather?mode=${MODE}`).catch((e) => ({ error: String(e?.message ?? e) }));
if (g0.error || !g0.settings) { fail("0. the bridge runs this build (GET /gather answers): restart it", g0); done(); }
pass(`0. the bridge gathers the table (wait ${g0.settings.wait_seconds} s, grace ${g0.settings.grace_seconds} s)`);
check(g0.settings.wait_seconds === 15 && g0.settings.merge_busy === true, "0. gather-config.json is the brief's (15 s, merge on)", g0.settings);
await gather({}, 0);                                    // no switch left over from an earlier run
const { a: A0, b: B0 } = cast(table);
if (!A0 || !B0) { fail("0. two logins with a PC to stand in for the players (User Configuration)", table.party); done(); }
const A = { ...A0 }, B = { ...B0 };
info(`0. stand-ins: A = ${A.user} (${A.pc}), B = ${B.user} (${B.pc}); the table GM's own login stays as it is`);
await typing(A, false);
await typing(B, false);
if (!has("--no-new")) {
  await post("/new", { mode: MODE });
  await sleep(1500);
  info("0. a fresh sandbox conversation (its first reply sets the scene)");
}

// ---------- 1. B typing when A sends ----------
if (want(1)) {
  const t = now(), c0 = await historyCount();
  const stop = keepTyping(B);
  await sleep(500);
  await say(A, "I check the notice board by the door.");
  await sleep(1500);
  const st = await state(MODE, c0);
  check(st.history.some((e) => e.role === "player" && /notice board/.test(e.text)), "1. A's line shows in the log at once", st.history);
  check(!st.busy && st.waiting?.line && st.waiting.line.includes(B.user),
    `1. the status line reads "waiting for ${B.user} to finish typing", not the DM thinking`, { busy: st.busy, waiting: st.waiting });
  await sleep(2000);
  await stop();
  await say(B, "I ask the innkeeper about rooms for the night.");
  const r = await turnsAfter(t, 1);
  check(r.ok && r.list.length === 1 && r.list[0].lines === 2, "1. one DM turn answered both lines (usage.jsonl: one turn, lines 2)",
    r.list.map((x) => ({ kind: x.kind, lines: x.lines, held_ms: x.held_ms })));
  const h = holds(t);
  check(h.length === 1 && h[0].lines === 2 && (h[0].waited_for ?? []).includes(B.user), "1. gather.log: one hold of 2 lines that waited for B", h);
  const p = dmPromptsSince(t * 1000).at(-1)?.text ?? "";
  check(p.split(HEAD).length === 2 && inOrder(p, ["notice board", "rooms for the night"]),
    "1. the DM's prompt: the head once, then A's line and B's, in order", p.slice(-900));
  merged.push({ check: 1, pcs: [A.pc, B.pc], text: dmText(await entriesSince(c0)) });
}

// ---------- 2. B types and never sends ----------
if (want(2)) {
  const t = now();
  const stop = keepTyping(B);
  await sleep(500);
  await say(A, "I wait by the fire and warm my hands.");
  const r = await until(async () => holds(t), (v) => v && v.length > 0, 25000);
  await stop();
  await typing(B, false);
  const h = r.v?.[0];
  check(r.ok && h.why === "waited 15 s" && h.ms >= 14000 && h.ms <= 16500, "2. A's line went after 15 s, no sooner than 14 (gather.log)", h);
  const u = await turnsAfter(t, 1);
  check(u.ok && u.list[0]?.held_ms >= 14000, "2. its turn's usage line says how long it waited (held_ms)", u.list.map((x) => x.held_ms));
}

// ---------- 3. nobody else typing ----------
if (want(3)) {
  const t = now();
  await say(A, "I look out of the window at the yard.");
  const u = await turnsAfter(t, 1);
  check(u.ok && u.list.length === 1 && u.list[0].held_ms < 1500, "3. with nobody else typing A's line went at once (held_ms under 1500)",
    u.list.map((x) => ({ lines: x.lines, held_ms: x.held_ms })));
}

// ---------- 4. three lines while the DM answers another, and a whisper among them ----------
if (want(4)) {
  const t = now(), c0 = await historyCount();
  await say(A, "I walk over to the bar and order an ale.");
  const busy = await until(() => state(MODE, 999999), (v) => v?.busy, 20000, 300);
  check(busy.ok, "4. the DM is answering A's first line", busy.v);
  await say(B, "I sit down at the nearest table.");
  await whisper(B, "A test from the PC step: I slip a coin to the barmaid. Answer me privately, in one short line.");
  await say(A, "I ask the barman what the news is.");
  await say(B, "I keep an eye on the door.");
  const r = await turnsAfter(t, 3, 10 * 60000);
  const kinds = r.list.map((x) => ({ kind: x.kind, lines: x.lines }));
  check(r.ok && r.list.length === 3 && r.list[1].lines === 3 && r.list[1].kind === "player",
    "4. the three lines were answered in one turn (usage.jsonl: lines 3)", kinds);
  check(r.list[2]?.kind === "raw" && r.list[2]?.lines === 1, "4. the whisper had a turn of its own, after them", kinds);
  const ps = dmPromptsSince(t * 1000);
  const p = ps.find((x) => x.text.includes(HEAD))?.text ?? "";
  check(inOrder(p, ["nearest table", "what the news is", "an eye on the door"]) && !/slip a coin/.test(p),
    "4. the merged prompt has the three lines in order and not the whisper", p.slice(-900));
  const after = await entriesSince(c0);
  check(after.some((e) => e.role === "note" && e.secret), "4. the whisper was answered privately (a secret note line for the GM logins)",
    after.map((e) => ({ role: e.role, secret: !!e.secret, private: !!e.private })));
  const i = after.findIndex((e) => e.role === "player" && /what the news is/.test(e.text));
  merged.push({ check: 4, pcs: [A.pc, B.pc], text: dmText(after.slice(Math.max(0, i))) });
}

// ---------- 5. a fight holds nothing; a roll during a hold ----------
if (want(5)) {
  let t = now();
  await gather({ fight: true }, 300);
  let stop = keepTyping(B);
  await sleep(500);
  await say(A, "I raise my shield and step back.");
  await sleep(1500);
  const st = await state(MODE, 999999);
  check(!st.waiting, "5. in a fight nothing is held (no waiting line)", st.waiting);
  await stop();
  await typing(B, false);
  let u = await turnsAfter(t, 1);
  check(u.ok && u.list[0]?.held_ms < 1500 && holds(t).length === 0, "5. its turn went at once and gather.log has no hold",
    { turns: u.list.map((x) => x.held_ms), holds: holds(t) });
  await gather({}, 0);
  t = now();
  const c0 = await historyCount();
  stop = keepTyping(B);
  await sleep(500);
  await say(A, "I search the desk for papers.");
  await sleep(2500);
  await roll(`${A.pc} rolled Perception: 23 against 50, +3 SL, Success. (A roll the PC step's test made by hand.)`);
  await stop();
  await typing(B, false);
  u = await turnsAfter(t, 1);
  const h = holds(t);
  check(u.ok && u.list.length === 1 && u.list[0].lines === 2 && h[0]?.why === "a roll came",
    "5. a roll during a hold: one turn with the roll and the held line", { turns: u.list.map((x) => x.lines), holds: h });
  merged.push({ check: 5, pcs: [A.pc], text: dmText(await entriesSince(c0)) });
}

// ---------- 6. the merged replies name each PC and act for none ----------
if (want(6)) {
  if (!merged.length) info("6. no merged reply in this run (run it with 1, 4 or 5)");
  for (const m of merged) {
    const missing = m.pcs.filter((pc) => !new RegExp(`\\b${pc}\\b`, "i").test(m.text));
    check(m.text && !missing.length, `6. check ${m.check}'s reply names every PC who spoke (${m.pcs.join(", ")})`, { missing, text: m.text });
    info(`6. READ check ${m.check}'s reply for Rule Zero (it acts, speaks or decides for no PC):\n${m.text}`);
  }
}

// ---------- 7. the wait at 0 ----------
if (want(7)) {
  const t = now();
  const sw = await gather({ wait_seconds: 0 }, 300);
  check(sw.ok, "7. POST /gather set the wait to 0 for a while", sw);
  const stop = keepTyping(B);
  await sleep(500);
  await say(A, "I stretch my legs and walk to the window.");
  const busy = await until(() => state(MODE, 999999), (v) => v?.busy, 20000, 300);
  check(busy.ok && !busy.v.waiting, "7. with the wait at 0 nothing is held (the DM went straight to it)", busy.v);
  await stop();
  await typing(B, false);
  await say(B, "I yawn and stretch.");
  await say(A, "I check my pack for rope.");
  const u = await turnsAfter(t, 2);
  check(u.ok && u.list.length === 2 && u.list[1].lines === 2 && holds(t).length === 0,
    "7. the busy merge still works: the two lines sent while it answered went in one turn", u.list.map((x) => x.lines));
  await gather({}, 0);
}

// ---------- the end ----------
await gather({}, 0).catch(() => {});
const g1 = await get(`/gather?mode=${MODE}`).catch(() => null);
info(`counts this bridge run: ${JSON.stringify(g1?.counts ?? null)}`);
const all = turns(T0);
info(`model turns that answered lines in this run: ${all.length}`);
check(all.length < 15, "the run took under fifteen DM turns", all.length);
done();
