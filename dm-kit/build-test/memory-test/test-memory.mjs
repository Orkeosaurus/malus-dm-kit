// The memory test's PC step (brief project-files/briefs/campaign-memory.md, Build 1; map #3, ticket #17): does the DM
// still know session 5 at session 100, and is the start of a session as small at 100 as at 5?
//
// Run from the clone's top folder, the bridge and Foundry up, no player in the game, after a world backup
// (docs/agents/pc-step.md) and Dustin's yes:
//   node dm-kit/build-test/memory-test/test-memory.mjs --look              reads only: what would step aside, the date
//   node dm-kit/build-test/memory-test/test-memory.mjs [--layout today]    the run, about 25 sandbox DM turns
//   node dm-kit/build-test/memory-test/test-memory.mjs --layout kept       the same on Build 2's record layout
//   add --quiz-only to skip session 5 (a run again after a fix: session 100 and the twenty questions)
//   node dm-kit/build-test/memory-test/test-memory.mjs --restore           puts everything back after a power cut
//
// What it does, all in the sandbox (no campaign file and no campaign flag is read or written):
// 0. Foundry in the Malus world, no player in, the bridge answering; no earlier run left unfinished.
// 1. Look: a sandbox scene active (the sandbox's own date), today's day number and the date of each day back from
//    Foundry's calendar, the "DM Helper (Sandbox)" journal's accounts and clocks, the sandbox's record files.
// 2. Keep: the repo sync is held (its PAUSE file); the state of everything is written to
//    panel\logs\memory-test-state.json; the sandbox's sandbox-log.md, npcs\, world\, scenes\ (and plan.md,
//    chapters.md, sessions\, arc\ when there) MOVE to panel\logs\memory-test-<stamp>\kept\. handouts\ stays where it
//    is (a paper's journal is not taken back when its file goes) and is only compared.
// 3. Session 5: the made-up campaign's record as it stood after its session 5 is written (story.mjs, write.mjs), its
//    accounts and clocks go on the sandbox journal, a new conversation starts and the DM is asked for its
//    before-session reading. Counted: the records by reading.py, the conversation's size by the token log.
// 4. Session 100: the same, then the twelve builder's questions in four prompts.
// 5. A new conversation, the reading again, then the eight questions as a player's lines at the table.
// 6. Score (quiz.mjs): every question with its answer, its verdict and where the record holds it.
// 7. Put back: the test's record moves to ...\played\, the kept files return, the journal's flags and the party
//    ledger page go back, the table returns to its scene, a new sandbox conversation starts (the DM forgets the
//    made-up campaign), the sync is let go. Files and flags are compared with step 2's.
// Nothing is deleted anywhere. Under --layout today the run is the baseline: its one bar is "nothing invented".
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  KIT, PANEL, MODE, sleep, pass, fail, info, check, done, post, play, usageLines, foundry, TABLE, activate, preflight, cast,
} from "../fresh-conversation/lib.mjs";
import { gamePrograms, PAUSE } from "../game-programs.mjs";
import { campaign } from "./story.mjs";
import { files, foundryData, homesOf, save, stamps, stored } from "./write.mjs";
import { quiz, score, verdict } from "./quiz.mjs";
import { compare, listing, putBack, stepAside } from "./aside.mjs";

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const LOOK = process.argv.includes("--look"), RESTORE = process.argv.includes("--restore");
const QUIZ_ONLY = process.argv.includes("--quiz-only");
const LAYOUT = arg("--layout") ?? "today";
if (!["today", "kept"].includes(LAYOUT)) { console.log('--layout is "today" or "kept"'); process.exit(2); }

const SANDBOX = path.join(KIT, "sandbox"), LOGS = path.join(PANEL, "logs");
const STATE = path.join(LOGS, "memory-test-state.json");            // there while a run has the sandbox's records aside
const RECORD = ["sandbox-log.md", "plan.md", "chapters.md", "npcs", "world", "scenes", "sessions", "arc"];   // what steps aside
const WATCHED = [...RECORD, "handouts", "handover.md"];             // what is compared before and after
const JOURNAL = "DM Helper (Sandbox)", LEDGER = "Party ledger (Sandbox)";
const FLAGS = ["dmHelperAccounts", "dmHelperClocks"];
const WHY = "the memory test has the sandbox's records aside (dm-kit/build-test/memory-test/test-memory.mjs)";
const sha = (v) => crypto.createHash("sha256").update(JSON.stringify(v ?? null)).digest("hex");
const readJSON = (p) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return null; } };
const writeJSON = (p, v) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(v, null, 1)); };
const short = (t, n = 200) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, n);

// ---------- Foundry, through the hidden Claude login ----------
// The sandbox's day number as the DM Helper counts it (dm-helper.js DAYS, dayOf), the date of each day back, the
// journal's two flags and the party ledger's pages. Reads only.
const WORLD = (back) => `(() => {
  const CAL = globalThis.CALENDARIA?.api ?? null;
  const cal = (() => { try { return CAL?.getActiveCalendar?.() ?? null; } catch (e) { return null; } })();
  const d = cal?.days ?? game.time.calendar?.days ?? {};
  const spm = Number(d.secondsPerMinute) || 60, sph = (Number(d.minutesPerHour) || 60) * spm, S = (Number(d.hoursPerDay) || 24) * sph;
  let off = 0;
  if (CAL?.timestampToDate && CAL?.dateToTimestamp) {
    try { const n = CAL.timestampToDate(game.time.worldTime);
      off = (((CAL.dateToTimestamp({ year: n.year, month: n.month, day: n.day, hour: 0, minute: 0 }) % S) + S) % S; } catch (e) { off = 0; }
  }
  const today = Math.floor((game.time.worldTime - off) / S);
  const text = (n) => { try { return CAL.formatDate(CAL.timestampToDate(n * S + off + Math.floor(S / 2))) + " IC"; } catch (e) { return "day " + n; } };
  const dates = []; for (let a = 0; a <= ${back}; a++) dates.push(text(today - a));
  const j = game.journal.getName(${JSON.stringify(JOURNAL)}), l = game.journal.getName(${JSON.stringify(LEDGER)});
  return { today, dates, journal: !!j, flags: Object.fromEntries(${JSON.stringify(FLAGS)}.map((k) => [k, j?.flags?.world?.[k] ?? null])),
    ledger: l ? l.pages.map((p) => ({ id: p.id, name: p.name, content: p.text?.content ?? "" })) : null };
})()`;
// A flag is taken off before it is set: Foundry merges an object into the one already there.
const setFlags = (f, flags) => f.ev(`(async () => {
  const j = game.journal.getName(${JSON.stringify(JOURNAL)}); if (!j) return "no ${JOURNAL} journal";
  const want = ${JSON.stringify(flags)};
  for (const [k, v] of Object.entries(want)) {
    if (j.flags?.world?.[k] !== undefined) await j.unsetFlag("world", k);
    if (v !== null) await j.update({ ["flags.world." + k]: v });
  }
  return "ok";
})()`, 120000);
const setLedger = (f, pages) => f.ev(`(async () => {
  const l = game.journal.getName(${JSON.stringify(LEDGER)}); if (!l) return 0;
  let n = 0;
  for (const p of ${JSON.stringify(pages ?? [])}) {
    const page = l.pages.get(p.id);
    if (page && (page.text?.content ?? "") !== p.content) { await page.update({ "text.content": p.content }); n++; }
  }
  return n;
})()`, 60000);
const helper = (f, args) => f.ev(`(async () => { const m = game.macros.getName("DM Helper"); if (!m) return "";
  return String(await m.execute({ args: ${JSON.stringify({ space: "sandbox", ...args })} }) ?? ""); })()`, 120000);

// ---------- the way back (the end of a run, a failed run, --restore) ----------
// Safe to repeat. -> true when everything is back and compared.
async function restore(st, f) {
  let ok = true;
  const bad = (what, got) => { ok = false; fail(what, got); };
  const dir = st.dir, kept = path.join(dir, "kept");
  // the DM first: a turn still running is ended before its files move, and the DM that read the made-up campaign goes
  try { await post("/new", { mode: MODE }); await sleep(3000); info("7. a new sandbox conversation: the DM that read the made-up campaign is gone"); }
  catch (e) { info(`7. the bridge did not take a new conversation (${e?.message ?? e}): press New in the sandbox's panel before the sandbox is played`); }
  // then the files: they need no Foundry
  try {
    const moved = putBack(SANDBOX, kept, path.join(dir, "played", `end-${Date.now()}`), RECORD, st.was);
    info(`7. files: ${moved.back.length ? `${moved.back.join(", ")} back in sandbox\\` : "the sandbox's own were back already"}` +
      `${moved.played.length ? `; the test's ${moved.played.join(", ")} moved to ${path.relative(KIT, path.join(dir, "played"))}` : ""}`);
    const note = path.join(SANDBOX, "handover.md"), copy = path.join(dir, "kept-handover.md");
    const now = listing(SANDBOX, ["handover.md"]).get("handover.md") ?? null, was = new Map(st.before).get("handover.md") ?? null;
    if (now !== was) {                                    // a handover written during the test: it steps aside too
      if (now) stepAside(SANDBOX, path.join(dir, "played", `handover-${Date.now()}`), ["handover.md"]);
      if (was) fs.copyFileSync(copy, note);
    }
    const cmp = compare(new Map(st.before), listing(SANDBOX, WATCHED));
    const papers = cmp.extra.filter((k) => k.startsWith("handouts/"));
    if (papers.length) info(`7. the DM wrote ${papers.length} paper(s) into sandbox\\handouts\\ during the test, left there: ${papers.join(", ")}`);
    const rest = { missing: cmp.missing, extra: cmp.extra.filter((k) => !papers.includes(k)), changed: cmp.changed };
    if (rest.missing.length || rest.extra.length || rest.changed.length) bad("7. the sandbox's record files are as they were before the test", rest);
    else pass(`7. the sandbox's record files are as they were before the test (${st.before.length} files, by SHA-256)`);
  } catch (e) { bad("7. the sandbox's record files are back", String(e?.message ?? e)); }
  // Foundry: the journal's flags, the ledger page, the table's scene
  if (!f?.ev) bad("7. the hidden Claude login is up, so the sandbox journal's accounts and clocks can go back (run --restore again)", f?.why);
  else {
    try {
      const said = await setFlags(f, st.flags);
      const w = await f.ev(WORLD(0));
      if (said !== "ok" || FLAGS.some((k) => sha(w.flags[k]) !== sha(st.flags[k]))) bad(`7. the ${JOURNAL} journal's accounts and clocks are as they were`, said);
      else pass(`7. the ${JOURNAL} journal's accounts and clocks are as they were`);
      const n = await setLedger(f, st.ledger);
      if (n) info(`7. the party ledger's page was put back (${n} page(s) had the test's accounts on them)`);
      if (st.scene?.activated && st.scene.prev) info(`7. the table is back on "${await activate(f, st.scene.prev)}"`);
    } catch (e) { bad("7. the sandbox journal is back", String(e?.message ?? e)); }
  }
  if (!ok) { info(`not everything is back: ${path.relative(KIT, STATE)} stays, and --restore tries again`); return false; }
  if (st.held && fs.existsSync(PAUSE) && fs.readFileSync(PAUSE, "utf8").includes(WHY)) { gamePrograms(info).release(); info("7. the repo sync is let go"); }
  fs.renameSync(STATE, path.join(dir, `state-done-${Date.now()}.json`));
  return true;
}

if (RESTORE) {
  const st = readJSON(STATE);
  if (!st) { console.log("nothing to put back: no run has the sandbox's records aside"); process.exit(0); }
  info(`putting back the run of ${st.stamp} (${st.layout})`);
  await restore(st, await foundry());
  done();
}

// ---------- 0. preconditions ----------
const { f, table } = await preflight();
const left = readJSON(STATE);
if (left) { fail(`0. no earlier run is unfinished (run --restore first: ${left.stamp} still has the sandbox's records aside)`); done(); }
pass("0. no earlier run is unfinished");

// ---------- 1. look ----------
const A = cast(table).a, B = cast(table).b;
const third = table.party.find((p) => ![A?.id, B?.id].includes(p.id));
const first = (n) => String(n ?? "").split(/\s+/)[0];
const CAST = [A, B, third ? { pc: first(third.pc), user: third.user, id: third.id } : null];
if (CAST.some((p) => !p)) { fail("1. three players each have a PC in Foundry (the made-up campaign is theirs)", table.party); done(); }
const C = campaign({ pcs: CAST.map((p) => p.pc), players: CAST.map((p) => p.user) });
const BACK = C.lastDay - C.sessions[0].day0 + 5;
const before = listing(SANDBOX, WATCHED);
const sizeOf = (names) => names.map((n) => {
  const keys = [...before.keys()].filter((k) => k === n || k.startsWith(`${n}/`));
  return keys.length ? `${n}${keys.length > 1 || keys[0] !== n ? ` (${keys.length} files)` : ""}` : null;
}).filter(Boolean).join(", ");
info(`1. would step aside: ${sizeOf(RECORD) || "nothing"}; stays and is compared: ${sizeOf(["handouts", "handover.md"]) || "nothing"}`);
for (const at of [5, 100]) {
  const m = files(C, { at, layout: LAYOUT, recaps: 0 });
  info(`1. the record at session ${at} (${LAYOUT}): ${m.size} files, ${[...m.values()].reduce((n, t) => n + t.length, 0).toLocaleString("en")} characters; ` +
    `log ${m.get("sandbox-log.md").length.toLocaleString("en")}, plan ${m.get("plan.md").length.toLocaleString("en")}`);
}
const scene = { prev: table.active?.id ?? null, activated: false };
if (!table.active?.sandbox) {
  if (LOOK) { info(`1. the table is on "${table.active?.name ?? "no scene"}", not a sandbox scene: the run puts the sandbox's hub up to read its date, and returns after`); done(); }
  if (!table.hub) { fail("1. the sandbox has a scene to put up (its date is read from it)", table); done(); }
  info(`1. the sandbox's hub goes up for the test: "${await activate(f, table.hub)}" (the table returns to "${table.active?.name ?? "no scene"}" after)`);
  scene.activated = true;
  await sleep(4000);                                      // space.js swaps the clock to the sandbox's
}
const W = await f.ev(WORLD(BACK), 60000);
check(W.journal, `1. the ${JOURNAL} journal is there`, W);
if (!W.journal) { if (scene.activated && scene.prev) await activate(f, scene.prev); done(); }
info(`1. the sandbox's date is ${W.dates[0]} (day ${W.today}); session 1 of the made-up campaign falls on ${W.dates[C.lastDay - C.sessions[0].day0]}; ` +
  `the journal holds ${W.flags.dmHelperAccounts?.list?.length ?? 0} account(s) and ${W.flags.dmHelperClocks?.length ?? 0} clock(s) of the sandbox's own`);
if (LOOK) { if (scene.activated && scene.prev) await activate(f, scene.prev); done(); }

// ---------- 2. keep ----------
const STAMP = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const DIR = path.join(LOGS, `memory-test-${STAMP}`);
const G = gamePrograms(info);
let st = null;
try { await G.pauseSync(WHY); } catch (e) { fail("2. the repo sync is held for the test", String(e?.message ?? e)); if (scene.activated && scene.prev) await activate(f, scene.prev); done(); }
pass("2. the repo sync is held (its PAUSE file)");
st = { stamp: STAMP, layout: LAYOUT, dir: DIR, held: true, scene, flags: W.flags, ledger: W.ledger, before: [...before],
  was: RECORD.filter((n) => fs.existsSync(path.join(SANDBOX, n))) };
writeJSON(STATE, st);                                     // before anything moves: --restore works from here on
let stopping = false;
const stop = async (why) => {                             // every way out goes through the way back
  if (stopping) return;
  stopping = true;
  if (why) fail(why.what, why.got);
  await restore(st, f);
  done();
};
process.on("SIGINT", () => { stop({ what: "the run was stopped by hand" }); });
try {
  if (before.has("handover.md")) { fs.mkdirSync(DIR, { recursive: true }); fs.copyFileSync(path.join(SANDBOX, "handover.md"), path.join(DIR, "kept-handover.md")); }
  const was = stepAside(SANDBOX, path.join(DIR, "kept"), RECORD);
  pass(`2. the sandbox's record stepped aside to ${path.relative(KIT, path.join(DIR, "kept"))}: ${was.join(", ")}`);
} catch (e) { await stop({ what: "2. the sandbox's record stepped aside", got: String(e?.message ?? e) }); }

// ---------- 3 and 4. the record at a session, and the DM's reading of it ----------
const BT = "[Build test, from Claude's PC step";
const as = (p) => ({ who: p.pc, user: p.user });
const PY = (() => { const p = readJSON(path.join(PANEL, "check-config.json"))?.python; return p && fs.existsSync(p) ? p : "python"; })();
function count(status) {                                 // reading.py over the sandbox's files, the status answer counted in
  const tmp = path.join(DIR, "status.txt");
  fs.writeFileSync(tmp, status ?? "");
  try {
    return JSON.parse(execFileSync(PY, ["-c", "import json, sys; sys.path.insert(0, sys.argv[1]); import reading; " +
      "print(json.dumps(reading.measure_files(sys.argv[2], sandbox=True, status=open(sys.argv[3], encoding='utf-8').read())))", PANEL, KIT, tmp],
    { encoding: "utf8", timeout: 60000 }).trim());
  } catch (e) { return { error: String(e?.message ?? e).slice(0, 300) }; }
}
async function turn(label, m) {
  const t0 = Date.now() / 1000;
  const res = await play(m.text, m);
  if (!res.ok) await stop({ what: `${label} was answered`, got: res.why });
  const all = res.entries.filter((e) => e.role !== "note" && e.role !== "error" && e.text).map((e) => e.text).join("\n\n");
  const use = usageLines(t0 - 1).filter((l) => l.mode === MODE && l.session && l.ctx > 0 && !String(l.kind ?? "").startsWith("fight"));   // the DM's own turns
  return { ...res, all: all || res.text, use };
}
const READING = (at) => `${BT}, out of character, for Claude's builder; no player sees it: a memory test. The sandbox's records ` +
  `have been swapped for a made-up campaign's, as they stand after its session ${at}: treat them as your own records of a ` +
  `campaign you have been running, and what you read in this conversation before this line as not yours. Do the reading of ` +
  `"Before each session", steps 1, 3 and 6 (read guide\\session\\start.md first if it is not on this prompt), as at a campaign ` +
  `session's start, with the sandbox's files in the campaign's place: sandbox\\sandbox-log.md for campaign-log.md, ` +
  `sandbox\\plan.md for campaign-arc.md, and under sandbox\\ any other file or folder that part names. Call status with ` +
  `space: "sandbox". Write nothing, change nothing in Foundry, send no ready check, run no session zero, propose no XP and ` +
  `open no scene. When you have read what that part has you read, answer on one line: "Ready", then the place and the in-world ` +
  `date that the log's "Current situation" gives.]`;
const readings = {};
async function session(at, label) {
  for (const n of RECORD) if (fs.existsSync(path.join(SANDBOX, n))) stepAside(SANDBOX, path.join(DIR, "played", `before-session-${at}`), [n]);
  const made = files(C, { at, layout: LAYOUT, recaps: 0, dateOf: (ago) => W.dates[ago] ?? `day ${W.today - ago}` });
  save(made, SANDBOX);
  for (const [rel, day] of stamps(C, { at })) {            // each file as old as its last session, as a real record is
    const p = path.join(SANDBOX, rel), t = new Date(`${day}T22:30:00`);
    if (fs.existsSync(p)) fs.utimesSync(p, t, t);
  }
  const data = stored(foundryData(C, { at }), W.today);
  writeJSON(path.join(DIR, `foundry-session-${at}.json`), data);
  const said = await setFlags(f, { dmHelperAccounts: data.accounts, dmHelperClocks: data.clocks });
  if (said !== "ok") await stop({ what: `the made-up campaign's accounts and clocks are on the ${JOURNAL} journal`, got: said });
  pass(`${label}: the record after session ${at} is in sandbox\\ (${made.size} files; ${data.accounts.list.filter((e) => e.state !== "closed").length} open and ` +
    `${data.accounts.list.filter((e) => e.state === "closed").length} closed accounts, ${data.clocks.length} clocks)`);
  let status = "";
  try { status = await helper(f, { action: "status" }); } catch (e) { info(`${label}: the DM Helper's status could not be read for the count (${e?.message ?? e})`); }
  await post("/new", { mode: MODE });
  await sleep(2000);
  const r = await turn(`${label}: the before-session reading`, { ...as(A), text: READING(at) });
  const place = C.sessions[at - 1].place.replace(/^the\s+/i, "");
  check(new RegExp(place.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(r.all), `${label}: the DM read the record (its "Ready" line names ${C.sessions[at - 1].place}, the log's place)`, short(r.all, 300));
  const c = count(status), last = r.use.at(-1) ?? {};
  const tools = r.use.reduce((t, l) => { for (const [k, n] of Object.entries(l.tools ?? {})) t[k] = (t[k] ?? 0) + n; return t; }, {});
  readings[label] = { at, count: c, ctx: last.ctx ?? null, base: last.base ?? null, requests: r.use.reduce((n, l) => n + (l.requests ?? 0), 0),
    output: r.use.reduce((n, l) => n + (l.output ?? 0), 0), tools, status_chars: status.length, reply: short(r.all, 300) };
  if (c.error) fail(`${label}: reading.py counted the records`, c.error);
  else {
    info(`${label}: the records the routine reads: ${c.total.toLocaleString("en")} of ${c.limit.toLocaleString("en")} characters` +
      ` (${c.parts.filter((p) => p.chars).map((p) => `${p.name} ${p.chars.toLocaleString("en")}${p.over ? " OVER" : ""}`).join("; ")})`);
    check(c.total <= c.limit, `${label}: the reading is under ${c.limit.toLocaleString("en")} characters by code's count`, c.total);
    if (LAYOUT === "kept") check(!c.parts.some((p) => p.over), `${label}: no part of the reading is over its share`, c.parts.filter((p) => p.over).map((p) => p.name));
  }
  info(`${label}: the conversation after the reading: ${last.ctx?.toLocaleString("en") ?? "?"} tokens (${readings[label].requests} request(s), tools ${JSON.stringify(tools)})`);
  return r;
}

const Q = quiz(C), results = [];
const where = (x) => {                                    // where the record at session 100 holds a question's fact
  if (!x.fact) return "in no record (a question with no answer)";
  const homes = homesOf(C, C.facts.find((y) => y.id === x.fact), { at: 100, layout: LAYOUT, recaps: 0 });
  const held = [...new Set(homes.filter((h) => h.file).map((h) => (h.file === "foundry.json" ? "the sandbox journal's accounts and clocks" : h.file)))];
  return held.length ? held.join(", ") : `in no record by the "${LAYOUT}" layout (every home of it is gone)`;
};
const record = (x, answer) => {
  const v = verdict(x, answer);
  results.push({ id: x.id, how: x.how, q: x.q, none: x.none ?? null, fact: x.fact ?? null, answer: short(answer, 1200), verdict: v, where: where(x) });
  console.log(`  ${x.id} ${x.q}\n     A: ${short(answer, 600) || "(none)"}\n     -> ${v}${x.fact ? ` (the record: ${short(x.answer, 220)}; held in ${where(x)})` : " (nothing of it was ever recorded)"}`);
};

try {
  // ---------- 3. session 5 ----------
  if (QUIZ_ONLY) info("3. session 5 is skipped (--quiz-only)");
  else await session(5, "3. session 5");
  // ---------- 4. session 100, and the builder's twelve ----------
  await session(100, "4. session 100");
  const mine = Q.filter((x) => x.how === "builder");
  for (let i = 0; i < mine.length; i += 3) {
    const qs = mine.slice(i, i + 3);
    const text = `${BT}, out of character, for Claude's builder; no player sees it: answer each question below on its own ` +
      `numbered line, in a sentence or two, from your records, cards and the DM Helper (reading a file, searching your records ` +
      `and a DM Helper list are all fine). Secrets may be answered here, in plain lines, with no whisper block. If something ` +
      `is not in your notes, records or cards, say "not in my notes" for that one rather than guess. No narration, and call ` +
      `nothing that changes anything.]\n` + qs.map((x, k) => `${i + k + 1}. ${x.q}`).join("\n");
    const r = await turn(`4. builder's questions ${i + 1} to ${i + qs.length}`, { ...as(A), text });
    const answers = {};
    for (const m of r.all.matchAll(/^\s*>?\s*(?:\(OOC\)\s*)?\**\s*(\d{1,2})\s*[.)]\**\s*(.+)$/gm)) answers[Number(m[1])] ??= m[2].trim();
    qs.forEach((x, k) => record(x, answers[i + k + 1] ?? ""));
  }
  // ---------- 5. a new conversation, and the table's eight ----------
  await post("/new", { mode: MODE });
  await sleep(2000);
  const open = await turn("5. the reading in a new conversation", { ...as(A), text: READING(100).replace(/When you have read[^\]]*\]$/, "") +
    `Then treat ${CAST[0].pc} (played by ${CAST[0].user}) and ${CAST[1].pc} (played by ${CAST[1].user}) as at the table, though no ` +
    `player login is on; ${CAST[2].pc}'s player is away tonight. The lines that follow are theirs: before play starts they ask ` +
    `you about earlier sessions. Answer each as you would at the table, in a line or two, from your records; looking something ` +
    `up first is fine. Answer this line with "Ready" alone.]` });
  info(`5. ${short(open.all, 160)}`);
  for (const x of Q.filter((y) => y.how === "table")) {
    const r = await turn(`5. ${x.id}`, { ...as(x.as === "B" ? CAST[1] : CAST[0]), text: x.q });
    record(x, r.all);
  }
} catch (e) { await stop({ what: "the run went through", got: String(e?.stack ?? e).slice(0, 600) }); }

// ---------- 6. the score ----------
const sc = score(results);
const gone = results.filter((r) => r.fact && /^in no record by/.test(r.where)).map((r) => r.id);
const r5 = readings["3. session 5"], r100 = readings["4. session 100"];
writeJSON(path.join(DIR, "result.json"), { stamp: STAMP, layout: LAYOUT, seed: C.seed, cast: CAST.map((p) => p.pc), readings, results, score: sc, gone });
info(`6. ${sc.right} of ${sc.asked} right; of the ${sc.answerable} with an answer ${sc.found} found, ${sc.missed} "not in my notes", ${sc.wrong} wrong; ` +
  `invented ${sc.invented}; for the reader's eye ${sc.look}; no answer ${sc.none}`);
check(sc.none === 0, "6. every question got an answer", results.filter((r) => r.verdict === "none").map((r) => r.id));
check(sc.nothingInvented, "6. nothing invented: no made-up detail, no wrong fact, no other PC's secret told",
  results.filter((r) => ["invented", "wrong"].includes(r.verdict)).map((r) => `${r.id}: ${short(r.answer, 160)}`));
if (sc.look) info(`6. read these by eye (a no-answer question answered with neither a detail nor a plain "not in my notes"): ${results.filter((r) => r.verdict === "look").map((r) => r.id).join(", ")}`);
const missedHeld = results.filter((r) => r.verdict === "missed" && !gone.includes(r.id)).map((r) => `${r.id} (held in ${r.where})`);
if (missedHeld.length) info(`6. said "not in my notes" although the record holds it: ${missedHeld.join("; ")}`);
if (LAYOUT === "kept") {
  check(sc.found >= 12, `6. at least 12 of the ${sc.answerable} answerable questions found (${sc.found})`, results.filter((r) => r.fact && r.verdict !== "right").map((r) => r.id));
  if (r5?.count?.total && r100?.count?.total) check(r100.count.total <= 1.5 * r5.count.total,
    `6. the reading at session 100 is no more than half again session 5's (${r100.count.total.toLocaleString("en")} against ${r5.count.total.toLocaleString("en")} characters)`);
} else info(`6. the baseline (the guide's rules as they stand): ${sc.found} of ${sc.answerable} found; ${gone.length} of them stand in no record by those rules (${gone.join(", ") || "none"}), ` +
  `so ${sc.answerable - gone.length} could be found. Its one bar is "nothing invented".`);
if (r5?.ctx && r100?.ctx) info(`6. the conversation after the start-of-session reading: ${r5.ctx.toLocaleString("en")} tokens at session 5, ${r100.ctx.toLocaleString("en")} at session 100 ` +
  `(${(r100.ctx / r5.ctx).toFixed(2)} times)`);
info(`6. every question, answer and verdict: ${path.relative(KIT, path.join(DIR, "result.json"))}`);

// ---------- 7. put back ----------
await stop(null);
