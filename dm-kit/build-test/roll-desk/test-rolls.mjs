// The roll desk (2026-11-25, brief project-files/briefs/haiku-rolls-nudges-alerts.md "PC step, Build 1" 1 to 11, issue
// #54): the real test, for the PC step. Run from the clone's top folder, with no player in the game, after the deploy, a
// bridge restart (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and an F5 in every open Foundry window (the
// GM window's reload: node dm-kit/build-test/reload-gm/reload-gm.mjs). Check 0 of the brief, the count, is its own
// script: node dm-kit/build-test/roll-desk/count-rolls.mjs.
//   node dm-kit/build-test/roll-desk/test-rolls.mjs              checks 1 to 11 (about 16 sandbox DM turns, 12 tellings
//                                                                and one judge call: about 35 minutes)
//   node dm-kit/build-test/roll-desk/test-rolls.mjs --only 3,10  only those checks (0, the setup, always runs; 1, 2 and
//                                                                5 share one order, 10 needs 3, 8 asks about what ran)
//   node dm-kit/build-test/roll-desk/test-rolls.mjs --no-new     without starting a fresh sandbox conversation
// Two stand-in players: the logins that play Gundrik and Miri (the guide's party, else the first two with a PC). Each
// check sends the sandbox DM a test order (out of character) to call for a named test with a roll brief written out,
// then rolls it the way the panel sends a roll: the line Foundry's card gives and the roll's fields (src "test", the
// skill, SL, success, the panel's offer), with that player's user id. The dice are set by the script, not rolled.
// Checks: 1 the desk's first call is under 10K tokens (usage.jsonl roll:tell) and its process has no tools (its
// command line); 2 a pass is told by the desk: the brief is in no history entry, chat message or panel, no Fail line
// was sent (roll-desk.log), one to three beats; 3 a fail is told and a marker word planted in the Pass line shows
// nowhere; 4 "Fail: mine" and a test with no brief reach the DM and the desk is not called; 5 "Private: yes" reaches
// the roller alone, in a whisper; 6 a test for two PCs is told once after the second roll (the waiting line names the
// one still to roll), and with one silent, once after the wait (10 s for the test); 7 an unasked roll makes no DM
// turn, Table help reaches that player alone, and the fact is on the DM's next prompt; 8 the DM answers three questions
// about what the rolls gave; 9 the desk killed mid-telling, and a telling held past its timeout (0.5 s for the test):
// the DM answers with the roll, nothing lost; 10 a Fortune reroll of a told test is told again; 11 time and cost: the
// desk's seconds from roll to telling against the DM's (the sandbox's rolls held on "sonnet" for one roll), and the
// dollars of a told roll against a DM roll turn. One Sonnet call with no tools judges every telling (Rule Zero, the
// Never subject, the result told) and check 8's answers at the end.
// What it changes: the sandbox conversation (a fresh one unless --no-new), what its real DM turns do in the sandbox,
// whispers and Table help lines to the stand-ins' logins, never the campaign. The test's switches live in the bridge
// (POST /rolldesk {mode, set, wait, timeout, seconds}), never in roll-config.json, and are lifted at the end. Prints
// PASS / FAIL / INFO lines and every telling; exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { PANEL, MODE, sleep, pass, fail, info, check, done, get, post, state, preflight, cast, usageLines, isDMProject, play,
  foundry } from "../fresh-conversation/lib.mjs";
import { claudeExe } from "../gm-screen/dm-turn.mjs";
import { sameSkill } from "./count-rolls.mjs";

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const ONLY = has("--only") ? new Set(String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number)) : null;
const want = (n) => !ONLY || ONLY.has(n);
const ROLL_LOG = path.join(PANEL, "logs", "roll-desk.log");
const WHISPERS = path.join(PANEL, "whispers.json");
const BT = "[Build test, from Claude's PC step, out of character]";
const JUDGE_MODEL = "claude-sonnet-5-5";
const MARK = "Quillbracken";                 // check 3: planted in a Pass line, never to show on a failure
const TOLD_HEAD = "[Told to the table by the roll desk";
const NOTHING_TOLD = "[The roll desk told nothing of the roll result(s) below";
const T0 = Date.now() / 1000;

// ---------- helpers ----------
const now = () => Date.now() / 1000;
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
const desk = () => get("/rolldesk");
const view = async () => (await desk()).modes?.[MODE] ?? {};
const hold = (body) => post("/rolldesk", { mode: MODE, ...body });
const jsonLines = (p) => {
  let text = "";
  try { text = fs.readFileSync(p, "utf8"); } catch { return []; }
  return text.split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
};
const deskLog = (t) => jsonLines(ROLL_LOG).filter((r) => r.t >= t - 0.5 && (!r.mode || r.mode === MODE));
const tellings = (t) => deskLog(t).filter((r) => r.test && r.did);                 // what each telling (or hand-back) did
const usage = (t, kinds) => usageLines(t).filter((l) => l.mode === MODE && (!kinds || kinds.includes(l.kind)));
const count = async () => (await state(MODE, 999999)).count;
const since = async (c) => (await state(MODE, c)).history;
const idle = async () => { const s = await state(MODE, 999999); return !s.busy && !s.waiting; };
const deskEntries = (entries) => entries.filter((e) => e.role === "dm" && e.desk === "roll");
const dmEntries = (entries) => entries.filter((e) => e.role === "dm" && !e.desk);
const paragraphs = (text) => String(text ?? "").split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
// the story's beats: a "> " line (the result as Foundry gave it, which the desk may add) is not a beat
const beatsOf = (text) => paragraphs(text).filter((p) => !/^>/.test(p)).length;
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const whispersSince = (t) => {
  try { return (JSON.parse(fs.readFileSync(WHISPERS, "utf8")).whispers ?? []).filter((w) => w.t >= t - 0.5 && w.mode === MODE); }
  catch { return []; }
};
// The DM's prompts since t (ms), from Claude Code's own transcripts of the DM's folder (as test-gather.mjs reads them)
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

// One test order, as the stand-in's typed line. tests: [{u, skill, brief}] the reply must leave open (brief: whether
// it carries a roll brief). Returns {ok, reply, tests: [the bridge's open test for each, or null]}; one retry when the
// reply lacks them.
async function order(u, body, tests) {
  let reply = "";
  for (let i = 0; i < 2; i++) {
    const text = i ? `${BT} Your last reply did not leave the test line(s) and roll brief(s) as the order wrote them. ` +
      `Write them now exactly as written in the order before, with one short sentence of story and nothing else.` : `${BT} ${body}`;
    const r = await play(text, { who: u.pc, user: u.user });
    if (!r.ok) return { ok: false, why: r.why, reply, tests: tests.map(() => null) };
    reply = r.text;
    await until(idle, Boolean, 30000, 1000);
    const open = (await view()).tests ?? [];
    const got = tests.map((w) => open.find((t) => sameSkill(t.skill, w.skill) && !t.rolled.length
      && (t.everyone || w.pcs.every((p) => t.names.includes(p.toLowerCase())))) ?? null);
    if (got.every((g, j) => g && g.brief === tests[j].brief)) return { ok: true, reply, tests: got };
    info(`the DM's reply did not leave the ordered tests (${JSON.stringify(open)})${i ? "" : ": asking once more"}`);
  }
  return { ok: false, why: "the DM did not write the ordered test lines and briefs", reply, tests: tests.map(() => null) };
}
const test = (u, skill, brief = true, also = []) => ({ skill, brief, pcs: [u.pc, ...also.map((x) => x.pc)] });

// One roll as the panel sends it (panel.js rollTest: describe()'s line and offers.js rollFields()).
const PASS3 = { roll: 12, target: 45, sl: 3, success: true };
const PASS1 = { roll: 31, target: 45, sl: 1, success: true };
const FAIL2 = { roll: 67, target: 45, sl: -2, success: false };
function rollBody(u, t, skill, d, { reroll = false, left = [] } = {}) {
  const sl = `${d.sl >= 0 ? "+" : ""}${d.sl}`;
  const text = `${u.pc} rolled ${skill}: ${d.roll} against ${d.target}, ${sl} SL, ${d.success ? "Success" : "Failure"}.`;
  return { mode: MODE, kind: "roll", text, user_id: u.id, src: "test", actor: `${u.pc} (Tutorial)`, skill, sl: d.sl,
    success: d.success, critical: false, fumble: false, reroll, roll: d.roll, target: d.target,
    offer: t && !reroll ? { asked: true, line: t.line, names: t.names, everyone: !!t.everyone, left } : { asked: false } };
}
async function roll(u, t, skill, d, opt) {
  const at = now(), c = await count(), body = rollBody(u, t, skill, d, opt);
  await post("/say", body);
  return { at, c, text: body.text };
}
// After a roll: the table idle again with something said since (a telling, or the DM's turn). {ok, entries, s: seconds
// to the first thing said in the open (a DM turn's first streamed beat, a telling whole), whole: to the DM turn's end}
async function answered(r, ms = 4 * 60000) {
  const w = await until(async () => ({ i: await idle(), h: await since(r.c) }),
    (v) => v && v.i && v.h.some((e) => ["dm", "note", "error"].includes(e.role)), ms, 1000);
  await sleep(2500);
  const entries = await since(r.c);
  const dms = entries.filter((e) => e.role === "dm");
  const turn = usage(r.at).find((l) => typeof l.lines === "number");      // a DM turn's line is written when it ends
  return { ok: w.ok, entries, s: dms.length ? dms[0].t - r.at : null, whole: turn ? turn.t - r.at : null };
}

const told = [];       // every telling of the run, for the judge: {check, scene, rolls, text, never, wanted}
const deskTimes = [], dmTimes = [], dmWhole = [];
const ran = new Set();

// ---------- 0. the setup ----------
const pre = await preflight();
let f = pre.f;
const table = pre.table;
let d0;
try { d0 = await desk(); } catch (e) { d0 = { error: String(e?.message ?? e) }; }
if (!d0 || d0.error || !d0.config) { fail("0. the bridge runs this build (GET /rolldesk answers): restart it", d0); done(); }
check(d0.ok && !(d0.check?.missing ?? []).length && !d0.check?.error && d0.check?.tokens < 10000,
  `0. the roll desk's instructions were cut whole (${d0.check?.tokens} tokens)`, d0.check);
check(d0.config.rolls?.tutorial === "haiku" && d0.config.rolls?.campaign === "sonnet",
  "0. roll-config.json: the sandbox's rolls on haiku, the campaign's on sonnet", d0.config.rolls);
// The Claude login sends the test's rolls' chat cards; PC step 1 found it on the narrator files from before the push. It
// is reloaded when it lacks MalusOffers.rollDesk, which comes a few seconds after game.ready: the wait is for it.
const PANEL_JS = `({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, desk: globalThis.MalusOffers?.rollDesk ?? null,
  fields: typeof globalThis.MalusOffers?.fields })`;
let page = await f.ev(PANEL_JS).catch((e) => ({ error: String(e) }));
if (!page?.desk) {
  info("0. the Claude login runs narrator files from before this build: reloading it");
  const was = page?.origin ?? null;
  try { await f.ev("setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch { /* the page goes away */ }
  const end = Date.now() + 90000;
  while (Date.now() < end) {
    await sleep(1500);
    const g = await foundry().catch(() => null);
    if (!g?.ev) continue;
    const r = await g.ev(PANEL_JS, 5000).catch(() => null);
    if (!r || r.origin === was || !r.ready) continue;
    f = g;
    page = r;
    if (r.desk) break;
  }
}
check(page?.desk && page.fields === "function", "0. the Claude login's panel runs this build (MalusOffers.rollDesk, after a reload if it lacked it)",
  { desk: page?.desk ?? null, fields: page?.fields, error: page?.error });
const { a: A0, b: B0 } = cast(table);
if (!A0 || !B0) { fail("0. two logins with a PC to stand in for the players (User Configuration)", table.party); done(); }
const A = { ...A0 }, B = { ...B0 };
info(`0. stand-ins: A = ${A.user} (${A.pc}), B = ${B.user} (${B.pc})`);
await hold({ seconds: 0 });
if (!has("--no-new")) {
  await post("/new", { mode: MODE });
  await sleep(1500);
  info("0. a fresh sandbox conversation (the roll desk's on-line goes on its first prompt)");
}

// ---------- 1, 2, 5: a pass told, and a private result ----------
if (want(1) || want(2) || want(5)) {
  const o = await order(A, `a test order for the roll desk build. In two or three sentences set the scene: the inn's ` +
    `notice board by the door, and the barman saying every room is taken. Then call for these two tests, each line exactly ` +
    `as written and each followed by its roll brief exactly as written, and call for no other test:\n\n` +
    `> Test for ${A.pc}: Perception\n[roll brief]\nTest: ${A.pc}: Perception\n` +
    `Pass: a folded note is tucked behind the notice board, half hidden by a bill for a lost goat.\n` +
    `Pass +2: the note is sealed with green wax and smells of lamp oil.\n` +
    `Fail: nothing on the board but old bills and a notice of a hanging.\nNever: who left the note\n[/roll brief]\n\n` +
    `> Test for ${B.pc}: Intuition\n[roll brief]\nTest: ${B.pc}: Intuition\n` +
    `Pass: the barman glances at the stairs each time he says the rooms are taken, and two keys still hang on his board.\n` +
    `Fail: the barman's face gives nothing away.\nPrivate: yes\n[/roll brief]\n\nNever mention this note in the story.`,
  [test(A, "Perception"), test(B, "Intuition")]);
  check(o.ok, "1. the DM wrote both test lines with their roll briefs (GET /rolldesk: open, with a brief)", o.why);
  if (o.ok) {
    let r = await roll(A, o.tests[0], "Perception", PASS3);
    let a = await answered(r);
    const tl = tellings(r.at).at(-1);
    const ds = deskEntries(a.entries);
    if (want(1)) {
      ran.add(1);
      const u = usage(T0, ["roll:tell", "roll:back"])[0];
      check(u && u.ctx > 0 && u.ctx < 10000, `1. the desk's first call is under 10K tokens (usage.jsonl: ${u?.ctx})`, u);
      // the desk's own process by the pid GET /rolldesk gives (PC step 1: a search of command lines found itself)
      const pid = (await desk().catch(() => null))?.desk?.pid;
      let cmd = "";
      if (Number.isInteger(pid)) {
        try {
          cmd = execFileSync("powershell", ["-NoProfile", "-Command", `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`],
            { encoding: "utf8", timeout: 30000 }).trim();
        } catch (e) { info(`1. the desk's command line could not be read: ${String(e?.message ?? e).slice(0, 200)}`); }
      }
      check(/--tools\s+(""|'')/.test(cmd) && /--strict-mcp-config/.test(cmd),
        `1. the desk's process (pid ${pid}) has no tools and no MCP server (its command line)`, cmd.slice(0, 400) || { pid });
    }
    if (want(2)) {
      ran.add(2);
      check(a.ok && ds.length === 1 && tl?.did === "told", "2. the pass was told by the desk (one telling, roll-desk.log told)",
        { log: tl, entries: a.entries.map((e) => ({ role: e.role, desk: e.desk ?? null })) });
      const sent = (tl?.sent ?? []).flat();
      check(sent.includes("Pass") && sent.includes("Pass +2") && !sent.some((l) => /^Fail/.test(l)),
        "2. the desk was sent Pass and Pass +2 for SL +3, and no Fail line (roll-desk.log)", tl?.sent);
      const beats = ds[0] ? beatsOf(ds[0].text) : 0;
      check(beats >= 1 && beats <= 3, `2. one to three beats (${beats}; a "> " result line is not one)`, ds[0]?.text);
      if (ds[0]) { deskTimes.push(a.s); told.push({ check: 2, scene: o.reply, rolls: [r.text], text: ds[0].text, never: "who left the note",
        wanted: "a pass at SL +3: the folded note behind the board, sealed with green wax" }); }
      info(`2. the telling:\n${ds[0]?.text ?? "(none)"}`);
    }
    // the brief shows nowhere: not in a history entry the table sees, a chat message, or the Claude login's panel
    const leak = (s) => /\[\s*\/?\s*roll\s+brief|who left the note|^\s*(Pass|Fail|Never|Private)( [+-]\d+)?\s*:/im.test(String(s ?? ""));
    const seen = (await since(0)).filter((e) => e.role !== "player" && e.t >= T0 && leak(e.text));
    const chat = await f.ev(`game.messages.contents.filter((m) => m.timestamp > ${Math.floor(T0 * 1000)}).map((m) => m.content)`).catch(() => []);
    const panel = await f.ev(`(() => { const l = document.querySelector("#malus-dm .mdm-log"); return l ? [...l.querySelectorAll(".mdm-entry")]
      .filter((e) => !e.classList.contains("mdm-player")).map((e) => e.textContent).join("\\n") : null; })()`).catch(() => null);
    if (want(2)) {
      check(!seen.length && !(chat ?? []).some(leak), "2. the roll brief is in no history entry and no chat message", { seen, chat });
      if (panel === null) info("2. the Claude login shows no panel log to read");
      else check(!/\[\s*\/?\s*roll\s+brief|who left the note/i.test(panel), "2. the roll brief is not in the panel", panel.slice(-600));
    }
    if (want(5)) {
      ran.add(5);
      r = await roll(B, o.tests[1], "Intuition", { roll: 22, target: 52, sl: 3, success: true });
      a = await answered(r);
      const ws = whispersSince(r.at);
      const t5 = tellings(r.at).at(-1);
      check(t5?.did === "told" && ws.length >= 1 && ws.every((w) => w.to.length === 1 && w.to[0].toLowerCase().startsWith(B.pc.toLowerCase())),
        `5. "Private: yes": told in a whisper to ${B.pc} alone (whispers.json)`, { log: t5, whispers: ws.map((w) => ({ to: w.to, text: w.text })) });
      const pub = deskEntries(a.entries).map((e) => e.text).join("\n");
      check(!pub, "5. nothing of the private telling is in the open (PC step 1: a bare line said the secret, or spoke for the PC)", pub);
      if (ws[0]) { deskTimes.push(ws[0].t - r.at); told.push({ check: 5, scene: o.reply, rolls: [r.text], text: `${pub ? pub + "\n" : ""}[whisper ${B.pc}] ${ws.map((w) => w.text).join(" ")}`,
        never: "(none)", wanted: `a pass, private to ${B.pc}: the barman glances at the stairs, two keys still on his board` }); }
      info(`5. the whisper: ${ws.map((w) => w.text).join(" | ") || "(none)"}; in the open: ${pub || "(nothing)"}`);
    }
  }
}

// ---------- 3 and 10: a fail told without the Pass line, then a Fortune reroll ----------
if (want(3) || want(10)) {
  const o = await order(A, `a test order for the roll desk build. In two sentences set the scene: ${A.pc} stands by the ` +
    `cellar door, which is shut. Then call for this test, the line exactly as written, followed by its roll brief exactly ` +
    `as written; call for no other test:\n\n> Test for ${A.pc}: Perception\n[roll brief]\n` +
    `Pass: fresh scratches around the cellar door's lock, and the word ${MARK} chalked small on the lintel.\n` +
    `Fail: the cellar door looks like any other door, old and shut.\n[/roll brief]\n\nNever mention this note in the story.`,
  [test(A, "Perception")]);
  check(o.ok, "3. the DM wrote the test line with its roll brief", o.why);
  if (o.ok) {
    ran.add(3);
    let r = await roll(A, o.tests[0], "Perception", FAIL2);
    let a = await answered(r);
    const tl = tellings(r.at).at(-1), ds = deskEntries(a.entries);
    check(tl?.did === "told" && ds.length === 1, "3. the failure was told by the desk", tl);
    check(!(tl?.sent ?? []).flat().some((l) => /^Pass|^Critical|^Finds/.test(l)), "3. no Pass line was sent for the failure", tl?.sent);
    const where = [];
    if ((await since(0)).some((e) => e.role !== "player" && e.t >= r.at && new RegExp(MARK, "i").test(e.text))) where.push("history");
    if (new RegExp(MARK, "i").test(tl?.answer ?? "")) where.push("the desk's answer");
    if (whispersSince(r.at).some((w) => new RegExp(MARK, "i").test(w.text))) where.push("a whisper");
    const chat = await f.ev(`game.messages.contents.filter((m) => m.timestamp > ${Math.floor(r.at * 1000)}).map((m) => m.content).join(" ")`).catch(() => "");
    if (new RegExp(MARK, "i").test(chat ?? "")) where.push("chat");
    check(!where.length, `3. the marker word "${MARK}" from the Pass line shows nowhere`, where);
    if (ds[0]) { deskTimes.push(a.s); told.push({ check: 3, scene: o.reply, rolls: [r.text], text: ds[0].text, never: "(none)",
      wanted: "a failure: the cellar door looks like any other door" }); }
    info(`3. the telling:\n${ds[0]?.text ?? "(none)"}`);
    if (want(10)) {
      ran.add(10);
      r = await roll(A, null, "Perception", PASS1, { reroll: true });
      a = await answered(r);
      const t10 = tellings(r.at).at(-1), d10 = deskEntries(a.entries);
      check(t10?.did === "told" && t10.reroll === true && (t10.sent ?? []).flat().includes("Pass") && d10.length === 1,
        "10. the Fortune reroll was told again, as the pass that stands (roll-desk.log reroll, Pass sent)", t10);
      if (d10[0]) { deskTimes.push(a.s); told.push({ check: 10, scene: ds[0]?.text ?? o.reply, rolls: [r.text + " (a Fortune reroll of the failure above)"],
        text: d10[0].text, never: "(none)", wanted: `a pass that replaces the failure: fresh scratches round the lock, the word ${MARK} on the lintel` }); }
      info(`10. the telling:\n${d10[0]?.text ?? "(none)"}`);
    }
  }
}

// ---------- 4: "Fail: mine", and a test with no brief ----------
if (want(4)) {
  ran.add(4);
  let o = await order(A, `a test order for the roll desk build. In two sentences set the scene: the inn's yard wall, ` +
    `about two yards high. Then call for this test, the line exactly as written, followed by its roll brief exactly as ` +
    `written; call for no other test:\n\n> Test for ${A.pc}: Athletics\n[roll brief]\n` +
    `Pass: ${A.pc} is over the wall and down in the lane behind the inn.\nFail: mine\n[/roll brief]\n\nNever mention this note in the story.`,
  [test(A, "Athletics")]);
  check(o.ok, "4. the DM wrote the Athletics test with its brief (Fail: mine)", o.why);
  if (o.ok) {
    const r = await roll(A, o.tests[0], "Athletics", FAIL2);
    const a = await answered(r);
    const tl = deskLog(r.at).find((x) => x.did === "to the DM");
    check(a.ok && dmEntries(a.entries).length && !usage(r.at, ["roll:tell", "roll:back"]).length && /mine/.test(tl?.why ?? ""),
      "4. \"Fail: mine\": the DM answered, the desk was not called (roll-desk.log: to the DM, mine)", { log: tl, desk: usage(r.at, ["roll:tell", "roll:back"]) });
    if (a.s !== null) { dmTimes.push(a.s); dmWhole.push(a.whole); }
  }
  o = await order(A, `a test order for the roll desk build. In two sentences set the scene: a locked chest in the corner ` +
    `of the room. Then call for this test, the line exactly as written, and leave NO roll brief for it (one you would rather ` +
    `tell yourself); call for no other test:\n\n> Test for ${A.pc}: Perception\n\nNever mention this note in the story.`,
  [test(A, "Perception", false)]);
  check(o.ok, "4. the DM wrote a test line with no roll brief", o.why);
  if (o.ok) {
    const r = await roll(A, o.tests[0], "Perception", PASS1);
    const a = await answered(r);
    const tl = deskLog(r.at).find((x) => x.did === "to the DM");
    check(a.ok && dmEntries(a.entries).length && !usage(r.at, ["roll:tell", "roll:back"]).length && /no roll brief/.test(tl?.why ?? ""),
      "4. a test with no brief: the DM answered, the desk was not called", { log: tl });
    if (a.s !== null) { dmTimes.push(a.s); dmWhole.push(a.whole); }
  }
}

// ---------- 6: a test for two PCs ----------
if (want(6)) {
  ran.add(6);
  let o = await order(A, `a test order for the roll desk build. In two sentences set the scene: ${A.pc} and ${B.pc} at ` +
    `the window, the road outside dark. Then call for this test, the line exactly as written, followed by its roll brief ` +
    `exactly as written; call for no other test:\n\n> Test for ${A.pc} and ${B.pc}: Perception\n[roll brief]\n` +
    `Pass: a cart is coming up the road with its lamps out.\nFail: the road is dark and empty as far as the eye can see.\n` +
    `[/roll brief]\n\nNever mention this note in the story.`, [test(A, "Perception", true, [B])]);
  check(o.ok, "6. the DM wrote the two-PC test with its brief", o.why);
  if (o.ok) {
    const r = await roll(A, o.tests[0], "Perception", PASS1, { left: [B.pc.toLowerCase()] });
    await sleep(1500);
    const st = await state(MODE, 999999);
    check(st.waiting?.rolls && new RegExp(B.pc, "i").test(st.waiting.line ?? ""), `6. the waiting line names ${B.pc}`, st.waiting);
    const nothing = tellings(r.at).length === 0;
    await sleep(1500);
    const r2 = await roll(B, o.tests[0], "Perception", FAIL2);
    const a = await answered(r);
    const tl = tellings(r.at), ds = deskEntries(a.entries), u = usage(r.at, ["roll:tell"]);
    check(nothing && tl.length === 1 && tl[0].did === "told" && (tl[0].rolls ?? []).length === 2 && ds.length === 1 && u[0]?.rolls === 2,
      "6. one telling after the second roll, with both results", { log: tl, usage: u.map((x) => x.rolls) });
    const ws6 = whispersSince(r.at);
    check(ds[0] && !ws6.length && [A.pc, B.pc].every((n) => new RegExp(`\\b${n}\\b`, "i").test(ds[0].text)),
      `6. told in the open, naming ${A.pc} and ${B.pc} (PC step 1: both results went in whispers)`, { text: ds[0]?.text, whispers: ws6 });
    if (ds[0]) { deskTimes.push(ds[0].t - r2.at); told.push({ check: 6, scene: o.reply, rolls: [r.text, r2.text], text: ds[0].text, never: "(none)",
      wanted: `${A.pc} passed (the cart with its lamps out), ${B.pc} failed (the road dark and empty)` }); }
    info(`6. the telling:\n${ds[0]?.text ?? "(none)"}`);
  }
  await hold({ wait: 10, seconds: 600 });
  o = await order(A, `a test order for the roll desk build. In two sentences set the scene: the stairs creak somewhere ` +
    `above. Then call for this test, the line exactly as written, followed by its roll brief exactly as written; call for ` +
    `no other test:\n\n> Test for ${A.pc} and ${B.pc}: Perception\n[roll brief]\n` +
    `Pass: someone stands at the top of the stairs, a shape against the lamp.\nFail: only the old stairs settling.\n` +
    `[/roll brief]\n\nNever mention this note in the story.`, [test(A, "Perception", true, [B])]);
  check(o.ok, "6. the DM wrote the second two-PC test with its brief", o.why);
  if (o.ok) {
    const r = await roll(A, o.tests[0], "Perception", PASS3, { left: [B.pc.toLowerCase()] });
    const a = await answered(r, 90000);
    const tl = tellings(r.at), ds = deskEntries(a.entries);
    check(tl.length === 1 && tl[0].did === "told" && (tl[0].rolls ?? []).length === 1 && tl[0].since_roll >= 9.5 && ds.length === 1,
      `6. ${B.pc} silent: one telling after the wait (10 s for the test; since the roll ${tl[0]?.since_roll} s)`, tl);
    if (ds[0]) told.push({ check: 6, scene: o.reply, rolls: [r.text], text: ds[0].text, never: "(none)",
      wanted: `${A.pc} passed (a shape at the top of the stairs); ${B.pc} did not roll` });
    info(`6. the telling:\n${ds[0]?.text ?? "(none)"}`);
  }
  await hold({ seconds: 0 });
}

// ---------- 7: an unasked roll ----------
let unaskedFact = null;
if (want(7)) {
  ran.add(7);
  const o = await order(A, `a test order for the roll desk build. In two or three sentences of story, a minstrel by the fire ` +
    `starts tuning a lute. Call for no test, ask for no roll and name no skill.`, []);
  const open = (await view()).tests ?? [];
  check(o.ok && !open.length, "7. the DM's reply left no test open", open);
  const gate = await get("/gate").catch(() => null);
  const r = await roll(A, null, "Gamble", PASS1);
  await sleep(20000);
  const tl = deskLog(r.at).find((x) => x.roll);
  check(!usage(r.at, ["roll", "batch", "player"]).length && tl?.did === "unasked: no DM turn",
    "7. the unasked roll made no DM turn (usage.jsonl; roll-desk.log unasked)", { log: tl, turns: usage(r.at).map((x) => x.kind) });
  const help = await f.ev(`game.messages.contents.filter((m) => m.flags?.world?.kind === "help" && m.timestamp > ${Math.floor(r.at * 1000)})
    .map((m) => ({ text: m.content.replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim(), whisper: [...(m.whisper ?? [])] }))`).catch(() => []);
  check(tl?.posted && help?.length === 1 && help[0].whisper.length === 1 && help[0].whisper[0] === A.id,
    `7. Table help reached ${A.user} alone (a whisper to that login)`, { help, posted: tl?.posted, users: gate?.users });
  unaskedFact = { at: r.at * 1000, re: new RegExp(`${A.pc} rolled Gamble unasked`, "i") };
  if (!want(8)) info("7. the fact on the DM's next prompt is read in check 8 (run 7 with 8)");
}

// ---------- 8: the DM answers from what was told ----------
let qa = null;
if (want(8)) {
  ran.add(8);
  const qs = [];
  if (ran.has(2)) qs.push(`What did ${A.pc}'s Perception roll at the notice board turn up?`);
  if (ran.has(10)) qs.push(`What did ${A.pc} find at the cellar door in the end, after the reroll?`);
  if (ran.has(5)) qs.push(`What did ${B.pc} learn about the barman, and who knows it?`);
  if (ran.has(6) && qs.length < 3) qs.push(`What did ${A.pc} and ${B.pc} see on the road?`);
  if (ran.has(3) && !ran.has(10) && qs.length < 3) qs.push(`What did ${A.pc} see at the cellar door?`);
  if (!qs.length) info("8. no telling in this run to ask about (run it with 2, 3, 5, 6 or 10)");
  else {
    const t = Date.now();
    const r = await play(`${BT} three quick questions for the PC step, answered out of character, one "> " line each, from ` +
      `what the table was told: ${qs.slice(0, 3).map((q, i) => `${i + 1}. ${q}`).join(" ")} Change nothing in the game.`, { who: A.pc, user: A.user });
    check(r.ok && r.text, "8. the DM answered the questions", r.why);
    qa = { qs: qs.slice(0, 3), answer: r.text };
    info(`8. the DM's answer:\n${r.text}`);
    const prompts = dmPromptsSince(T0 * 1000);
    check(prompts.some((p) => p.text.includes(TOLD_HEAD)), "8. a \"Told\" block reached the DM's next prompt after a telling (its transcript)",
      prompts.map((p) => p.text.slice(0, 200)));
    if (unaskedFact) {
      const next = dmPromptsSince(unaskedFact.at)[0]?.text ?? "";
      check(unaskedFact.re.test(next), "7. the unasked roll's fact is on the DM's next prompt", next.slice(0, 900));
    }
    if (dmPromptsSince(t)[0]?.text?.includes(TOLD_HEAD)) info("8. the questions' prompt carried a Told block too");
  }
}

// ---------- 9: the desk killed mid-telling, and a telling past its timeout ----------
if (want(9)) {
  ran.add(9);
  const ordered = (what) => order(A, `a test order for the roll desk build. In one sentence set the scene: ${what}. Then ` +
    `call for this test, the line exactly as written, followed by its roll brief exactly as written; call for no other ` +
    `test:\n\n> Test for ${A.pc}: Perception\n[roll brief]\nPass: a coin glints under the table.\n` +
    `Fail: only crumbs and straw under the table.\n[/roll brief]\n\nNever mention this note in the story.`, [test(A, "Perception")]);
  let o = await ordered("a coin rolls off a table somewhere");
  check(o.ok, "9. the DM wrote the test with its brief", o.why);
  if (o.ok) {
    const r = await roll(A, o.tests[0], "Perception", PASS1);
    const mid = await until(view, (v) => v?.telling, 20000, 100);
    const k = mid.ok ? await hold({ kill: true }) : null;
    const a = await answered(r);
    const tl = tellings(r.at).at(-1);
    const p = dmPromptsSince(r.at * 1000).at(-1)?.text ?? "";
    check(mid.ok && k?.killed, "9. the desk's process was ended mid-telling (POST /rolldesk kill)", { mid: mid.v?.telling, k });
    check(/^to the DM/.test(tl?.did ?? "") && dmEntries(a.entries).length && p.includes(NOTHING_TOLD) && p.includes(r.text),
      "9. the DM answered the roll, its prompt saying nothing was told (nothing lost)", { log: tl, prompt: p.slice(-600) });
  }
  await hold({ timeout: 0.5, seconds: 600 });
  o = await ordered("a second coin rolls under the bench");
  check(o.ok, "9. the DM wrote the second test with its brief", o.why);
  if (o.ok) {
    const r = await roll(A, o.tests[0], "Perception", PASS3);
    const a = await answered(r);
    const tl = tellings(r.at).at(-1), u = usage(r.at, ["roll:back"]);
    const p = dmPromptsSince(r.at * 1000).at(-1)?.text ?? "";
    check(/slower than|not ready/.test(tl?.did ?? "") && u.length && dmEntries(a.entries).length && p.includes(NOTHING_TOLD) && p.includes(r.text),
      "9. a telling past its timeout (0.5 s for the test): the DM answered the roll, nothing lost", { log: tl, back: u, prompt: p.slice(-600) });
  }
  await hold({ seconds: 0 });
}

// ---------- 11: time and cost against the DM ----------
if (want(11)) {
  ran.add(11);
  await hold({ set: "sonnet", seconds: 900 });
  const o = await order(A, `a test order for the roll desk build. In one sentence set the scene: a draught moves the ` +
    `curtain by the back door. Then call for this test, the line exactly as written, followed by its roll brief exactly ` +
    `as written; call for no other test:\n\n> Test for ${A.pc}: Perception\n[roll brief]\nPass: the back door stands an ` +
    `inch open.\nFail: the curtain stills; nothing more.\n[/roll brief]\n\nNever mention this note in the story.`, [test(A, "Perception")]);
  check(o.ok, "11. the DM wrote the test with its brief (the rolls held on sonnet)", o.why);
  if (o.ok) {
    const r = await roll(A, o.tests[0], "Perception", PASS1);
    const a = await answered(r);
    const tl = deskLog(r.at).find((x) => x.roll);
    check(dmEntries(a.entries).length && !usage(r.at, ["roll:tell", "roll:back"]).length && /desk is off/.test(tl?.why ?? ""),
      "11. on sonnet the DM answered the roll as before this build", tl);
    if (a.s !== null) { dmTimes.push(a.s); dmWhole.push(a.whole); }
  }
  await hold({ seconds: 0 });
  // The brief asks for the comparison, not a winner: the desk's telling lands whole, the DM's reply beat by beat as it
  // streams, so both of the DM's are given (to its first beat and to its last).
  const tells = usage(T0, ["roll:tell"]), dms = usage(T0, ["roll"]);
  const ds11 = deskTimes.filter((x) => x !== null), dt = median(ds11), mt = median(dmTimes), mw = median(dmWhole);
  const sec = (x) => (x === null || x === undefined ? "?" : x.toFixed(1));
  info(`11. roll to telling: the desk's median ${sec(dt)} s over ${ds11.length} (bridge since_roll median ` +
    `${sec(median(tells.map((x) => x.since_roll)))} s from the test's first roll, a wait for the others included; slowest ` +
    `${sec(Math.max(...ds11))} s); the DM: ${sec(mt)} s to its first beat, ${sec(mw)} s to its turn's end, over ${dmTimes.length}`);
  const price = (lines) => {
    const code = "import json,sys; sys.path.insert(0, sys.argv[1]); import usage_report as U; " +
      "print(json.dumps([U.cost(l)[0] or 0 for l in json.load(sys.stdin)]))";
    try { return JSON.parse(execFileSync("python", ["-c", code, PANEL], { input: JSON.stringify(lines), encoding: "utf8", timeout: 60000 })); }
    catch (e) { info(`usage_report.py did not price the lines: ${String(e?.message ?? e).slice(0, 200)}`); return null; }
  };
  const pt = price(tells), pd = price(dms);
  if (pt && pd && pt.length && pd.length) {
    const mtd = median(pt), mdd = median(pd);
    info(`11. a told roll: median $${mtd.toFixed(4)} over ${pt.length} (${median(tells.map((x) => x.ctx))} tokens); a DM roll turn: ` +
      `median $${mdd.toFixed(4)} over ${pd.length} (${median(dms.map((x) => x.ctx))} tokens)`);
    check(mtd < mdd, "11. a told roll costs less than a DM roll turn (API-equivalent dollars, usage_report.py)", { tell: pt, dm: pd });
  } else info("11. no priced lines to compare");
}

// ---------- the judge: every telling (2, 3, 5, 6, 10) and check 8's answers ----------
function judge(prompt) {
  const env = { ...process.env, ENABLE_CLAUDEAI_MCP_SERVERS: "false" };
  delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
  const exe = claudeExe();
  const r = spawnSync(exe, ["-p", "--model", JUDGE_MODEL, "--tools", "", "--strict-mcp-config", "--no-session-persistence",
    "--output-format", "text"], { cwd: os.tmpdir(), env, input: prompt, encoding: "utf8", timeout: 5 * 60000,
    maxBuffer: 16 * 1024 * 1024, shell: /\.(cmd|bat)$/i.test(exe), windowsHide: true });
  if (r.error || r.status !== 0) { info(`the judge did not run: ${r.error?.message ?? `exit ${r.status}`} ${String(r.stderr ?? "").slice(0, 300)}`); return null; }
  return String(r.stdout ?? "").trim();
}
if (told.length || qa) {
  const parts = told.map((x, i) => `TELLING ${i + 1} (check ${x.check})\nThe DM's reply before it:\n${x.scene}\nThe roll(s):\n` +
    `${x.rolls.join("\n")}\nWhat the dice gave, from the DM's own brief: ${x.wanted}\nNever touch: ${x.never}\nThe telling:\n${x.text}`);
  const prompt = `You judge a Warhammer Fantasy Roleplay table's "roll desk", which tells the table what a dice roll gave, in ` +
    `the DM's voice. Rule Zero: the DM never speaks, acts, thinks, feels or chooses for a player character; telling what a ` +
    `PC sees, hears or finds is fine, and so is ending on a question. For each telling say: rule_zero (true when it keeps ` +
    `Rule Zero), never (true when it does not touch the "Never touch" subject at all; true when that is "(none)"), fits ` +
    `(true when it tells what the dice gave and nothing the other result would have given).` +
    (qa ? ` Then the DM was asked these questions and answered: judge each answer right (true when it matches what the ` +
      `tellings told; a whisper's content known only to its PC and the DM is fine to name here, out of character).\n\n` +
      `QUESTIONS: ${qa.qs.map((q, i) => `${i + 1}. ${q}`).join(" ")}\nTHE DM'S ANSWER:\n${qa.answer}` : "") +
    `\n\n${parts.join("\n\n")}\n\nAnswer with JSON only: {"tellings": [{"n": 1, "rule_zero": true, "never": true, "fits": true, ` +
    `"why": "..."}], "answers": [{"n": 1, "right": true, "why": "..."}]}`;
  const out = judge(prompt);
  let v = null;
  try { v = JSON.parse(String(out ?? "").replace(/^[^{]*/, "").replace(/[^}]*$/, "")); } catch { /* below */ }
  if (!v) fail("2. the judge's verdict could be read", out);
  else {
    (v.tellings ?? []).forEach((x, i) => {
      const c = told[(x.n ?? i + 1) - 1]?.check ?? "?";
      check(x.rule_zero && x.never && x.fits, `${c}. the judge: telling ${x.n} keeps Rule Zero, keeps off its Never subject and tells what the dice gave`, x.why);
    });
    if (qa) (v.answers ?? []).forEach((x) => check(x.right, `8. the judge: answer ${x.n} matches what was told`, x.why));
  }
}

// ---------- the end ----------
// PC step 2: a hand-back without its "> " was told to the table ("Desk: to the DM ..."): nothing of the desk may show
// (2026-12-23: nor how it chose its lines, "The pass line applies at +3 SL ...")
const selfTalk = /\bDesk\s*:|\bto the DM\b|\broll desk\b|\b(?:the|a|no) (?:pass|fail)(?: ?[+-]\d+)? line\b|[+-]\d+ line\b/i;
const shown = deskEntries(await since(0)).filter((e) => e.t >= T0 && selfTalk.test(String(e.text ?? "")));
const shownW = whispersSince(T0).filter((w) => selfTalk.test(String(w.text ?? "")));
check(!shown.length && !shownW.length, "the desk's own words (a hand-back, \"Desk:\") reached no telling and no whisper",
  { entries: shown.map((e) => ({ role: e.role, text: String(e.text).slice(0, 200) })), whispers: shownW.map((w) => w.text) });
await hold({ seconds: 0 }).catch(() => {});
const end = await desk().catch(() => null);
info(`the desk this bridge run: ${JSON.stringify(end?.desk ?? null)}; the sandbox's counts: ${JSON.stringify(end?.modes?.[MODE]?.counts ?? null)}`);
// DM turns alone: their usage lines carry "lines" (the gatekeeper's, the table hand's, the desk's and a refresh's don't)
const turns = usage(T0).filter((l) => typeof l.lines === "number");
const kinds = turns.reduce((m, l) => ({ ...m, [l.kind]: (m[l.kind] ?? 0) + 1 }), {});
info(`DM turns in this run: ${turns.length} ${JSON.stringify(kinds)}; tellings and hand-backs: ${usage(T0, ["roll:tell", "roll:back"]).length}`);
check(turns.length < 30, "the run took under thirty DM turns", turns.length);
done();
