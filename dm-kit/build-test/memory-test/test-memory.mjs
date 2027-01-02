// The memory test's PC step (brief project-files/briefs/campaign-memory.md, Build 1; map #3, ticket #17): does the DM
// still know session 5 at session 100, and is the start of a session as small at 100 as at 5?
//
// Run from the clone's top folder, the bridge and Foundry up, no player in the game, on Dustin's yes (the run
// takes its own world backup before step 2):
//   node dm-kit/build-test/memory-test/test-memory.mjs --look              reads only: what would step aside, the date
//   node dm-kit/build-test/memory-test/test-memory.mjs [--layout today]    the run, about 25 sandbox DM turns
//   node dm-kit/build-test/memory-test/test-memory.mjs --layout kept       Build 2's run: the record is written with every
//                                                                          session in the log, the bridge's code files it,
//                                                                          and the fix's own checks run (filing, the active
//                                                                          list, GET /reading, a chapter, Check Malus's row)
//   add --quiz-only to skip session 5 (a run again after a fix: session 100 and the twenty questions)
//   add --old-facts to run the quiz with the old-facts check on (issue #177, brief old-facts-check.md): its own switch is
//   held on for the twenty questions alone, one answer gets a planted slip, and what the check did goes into result.json
//   node dm-kit/build-test/memory-test/test-memory.mjs --restore           puts everything back after a power cut
//   node dm-kit/build-test/memory-test/test-memory.mjs --judge t3=right ... a reader's verdicts on the newest run, and its bars again
//
// What it does, all in the sandbox (no campaign file and no campaign flag is read or written):
// 0. Foundry in the Malus world, no player in, the bridge answering; no earlier run left unfinished.
// 1. Look: a sandbox scene active (the sandbox's own date), today's day number and the date of each day back from
//    Foundry's calendar, the "DM Helper (Sandbox)" journal's accounts and clocks, the sandbox's record files.
// 2. Keep: panel\logs\memory-test-state.json is written first (from then on --restore knows of the run); the repo
//    sync is held (its PAUSE file); the sandbox's sandbox-log.md, npcs\, world\, scenes\ (and plan.md, chapters.md,
//    sessions\, arc\ when there) MOVE to panel\logs\memory-test-<stamp>\kept\. handouts\ and handover.md stay where
//    they are (a paper's journal is not taken back when its file goes); a copy of them is kept to mend them from.
// 3. Session 5: the made-up campaign's record as it stood after its session 5 is written (story.mjs, write.mjs), its
//    accounts and clocks go on the sandbox journal, a new conversation starts and the DM is asked for its
//    before-session reading. Counted: the records by reading.py, the conversation's size by the token log.
// 4. Session 100: the same, then the twelve builder's questions in four prompts.
// 5. A new conversation, the reading again, then the eight questions as a player's lines at the table.
// 6. Score (quiz.mjs): every question with its answer, its verdict and where the record holds it.
// 7. Put back: a new sandbox conversation first (a turn still running ends; the DM that read the made-up campaign
//    is gone), the test's record moves to ...\played\, the kept files return, a changed paper or handover note is
//    mended from its copy, the journal's flags and the party ledger page go back, the table returns to its scene,
//    the sync is let go. Files and flags are compared with step 2's. Every way out of the run goes through this.
// Nothing is deleted anywhere. Under --layout today the run is the baseline: its one bar is "nothing invented".
// The scribe's sandbox notes: for the run the sandbox is taken off the scribe's modes (panel\local-config.json, which
// the bridge reads before every use), so none of the run goes into them and none of them come to the DM: a new
// conversation is handed those notes, and with an earlier run's answers in them the quiz was answered from the notes,
// not from the records (the runs of 2026-12-30). Step 7 puts the setting back. --forget-notes first moves the notes
// an earlier run left to panel\logs, as a sandbox reset does (scribe.forget; nothing is deleted).
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  KIT, PANEL, MODE, BRIDGE, sleep, pass, fail, info, check, done, get, post, play, usageLines, foundry, TABLE, activate, preflight, cast,
} from "../fresh-conversation/lib.mjs";
import { gamePrograms, PAUSE } from "../game-programs.mjs";
import { campaign } from "./story.mjs";
import { files, foundryData, homesOf, save, stamps, stored } from "./write.mjs";
import { daysNamed, numbered, quiz, score, strangeDays, verdict } from "./quiz.mjs";
import { compare, copyAside, copyBack, listing, putBack, stepAside } from "./aside.mjs";

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const LOOK = process.argv.includes("--look"), RESTORE = process.argv.includes("--restore");
const QUIZ_ONLY = process.argv.includes("--quiz-only"), FORGET = process.argv.includes("--forget-notes");
const CHECKED = process.argv.includes("--old-facts");
const PLANT = { id: "t2", text: "That was on Sonnstill, an hour before noon." };      // no record gives a day, or an hour, for it
const LAYOUT = arg("--layout") ?? "today";
if (!["today", "kept"].includes(LAYOUT)) { console.log('--layout is "today" or "kept"'); process.exit(2); }

const SANDBOX = path.join(KIT, "sandbox"), LOGS = path.join(PANEL, "logs");
const STATE = path.join(LOGS, "memory-test-state.json");            // there while a run has the sandbox's records aside
const RECORD = ["sandbox-log.md", "plan.md", "chapters.md", "npcs", "world", "scenes", "sessions", "arc"];   // what steps aside
const STAYS = ["handouts", "handover.md"];                          // what stays in place, copied and mended from the copy
const WATCHED = [...RECORD, ...STAYS];                              // what is compared before and after
const JOURNAL = "DM Helper (Sandbox)", LEDGER = "Party ledger (Sandbox)";
const FLAGS = ["dmHelperAccounts", "dmHelperClocks"];
// The players' journals a Gamemaster window keeps in step with the cards: they list the test's people and places
// while it runs, and must list the sandbox's own again once the cards are back.
const SYNCED = ["People you've met (Sandbox)", "What we know (Sandbox)"];
const WHY = "the memory test has the sandbox's records aside (dm-kit/build-test/memory-test/test-memory.mjs)";
const sha = (v) => crypto.createHash("sha256").update(JSON.stringify(v ?? null)).digest("hex");
// the bridge's own Python reads and writes the scribe's setting and moves its notes, so the file keeps its form
const scribe = (code, ...args) => {
  const set = readJSON(path.join(PANEL, "check-config.json"))?.python, exe = set && fs.existsSync(set) ? set : process.platform === "win32" ? "python" : "python3";
  const out = execFileSync(exe, ["-c", `import json, os, sys; sys.path.insert(0, sys.argv[1]); import local_model as L; P = os.path.join(sys.argv[1], "local-config.json"); ${code}`, PANEL, ...args],
    { encoding: "utf8", timeout: 30000 });
  return JSON.parse(out.trim().split(/\r?\n/).at(-1));
};
const scribeModes = () => scribe("print(json.dumps(L.load_config(P)['scribe_modes']))");
const setScribeModes = (modes) => scribe("print(json.dumps(L.set_config(P, scribe_modes=json.loads(sys.argv[2]))['scribe_modes']))", JSON.stringify(modes));
const forgetNotes = (dest) => scribe("import scribe as S; print(json.dumps(S.Scribe(os.path.join(sys.argv[1], 'scribe'), None).forget(sys.argv[2], sys.argv[3])))", MODE, dest);
const readJSON = (p) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return null; } };
const writeJSON = (p, v) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(v, null, 1)); };
const short = (t, n = 200) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const num = (n) => Number(n).toLocaleString("en");
const said = (e) => String(e?.message ?? e);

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
      off = ((CAL.dateToTimestamp({ year: n.year, month: n.month, day: n.day, hour: 0, minute: 0 }) % S) + S) % S; } catch (e) { off = 0; }
  }
  const today = Math.floor((game.time.worldTime - off) / S);
  const text = (n) => { try { return CAL.formatDate(CAL.timestampToDate(n * S + off + Math.floor(S / 2))) + " IC"; } catch (e) { return "day " + n; } };
  const dates = []; for (let a = 0; a <= ${back}; a++) dates.push(text(today - a));
  const j = game.journal.getName(${JSON.stringify(JOURNAL)}), l = game.journal.getName(${JSON.stringify(LEDGER)});
  return { today, dates, journal: !!j, flags: Object.fromEntries(${JSON.stringify(FLAGS)}.map((k) => [k, j?.flags?.world?.[k] ?? null])),
    ledger: l ? l.pages.map((p) => ({ id: p.id, name: p.name, content: p.text?.content ?? "" })) : null,
    synced: Object.fromEntries(${JSON.stringify(SYNCED)}.map((n) => { const s = game.journal.getName(n); return [n, s ? s.pages.map((p) => p.name).sort() : null]; })) };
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
// Safe to repeat. -> true when everything is back and compared; false leaves the state file for --restore.
async function restore(st, f) {
  let ok = true;
  const bad = (what, got) => { ok = false; fail(what, got); };
  const dir = st.dir, played = path.join(dir, "played", `end-${Date.now()}`);
  if (st.phase === "kept") {
    // the DM first: a turn still running is ended before its files move, and the DM that read the made-up campaign goes
    try { await post("/new", { mode: MODE }); await sleep(3000); info("7. a new sandbox conversation is started: the one that read the made-up campaign is gone"); }
    catch (e) { bad("7. the bridge takes a new sandbox conversation (start the bridge, then --restore again)", said(e)); }
    // then the files: they need no Foundry
    try {
      const moved = putBack(SANDBOX, path.join(dir, "kept"), played, RECORD, st.was);
      info(`7. files: ${moved.back.length ? `${moved.back.join(", ")} back in sandbox\\` : "the sandbox's own were back already"}` +
        `${moved.played.length ? `; the test's ${moved.played.join(", ")} moved to ${path.relative(KIT, played)}` : ""}`);
      const before = new Map(st.before);
      const kept = copyBack(SANDBOX, path.join(dir, "kept-copies"), played, before, STAYS);
      if (kept.mended.length) info(`7. changed during the test and put back from the copy: ${kept.mended.join(", ")}`);
      if (kept.extra.length) info(`7. the DM wrote ${kept.extra.length} new file(s) beside the papers during the test, left there: ${kept.extra.join(", ")}`);
      const cmp = compare(before, listing(SANDBOX, WATCHED));
      const rest = { missing: cmp.missing, extra: cmp.extra.filter((k) => !kept.extra.includes(k)), changed: cmp.changed };
      if (rest.missing.length || rest.extra.length || rest.changed.length) bad("7. the sandbox's record files are as they were before the test", rest);
      else pass(`7. the sandbox's record files are as they were before the test (${st.before.length} files, by SHA-256)`);
    } catch (e) { bad("7. the sandbox's record files are back", said(e)); }
    // the scribe's setting: no Foundry either
    if (st.scribeModes) {
      try {
        const now = setScribeModes(st.scribeModes);
        if (sha(now) === sha(st.scribeModes)) pass(`7. the scribe keeps notes of the sandbox again (its modes: ${now.join(", ")})`);
        else bad("7. the scribe's modes in panel\\local-config.json are as they were", { before: st.scribeModes, now });
      } catch (e) { bad("7. the scribe's modes in panel\\local-config.json are put back", said(e)); }
    }
    // Foundry: the journal's flags, the ledger page
    if (!f?.ev) bad("7. the hidden Claude login is up, so the sandbox journal's accounts and clocks can go back (then --restore again)", f?.why);
    else {
      try {
        const set = await setFlags(f, st.flags);
        const w = await f.ev(WORLD(0));
        if (set !== "ok" || FLAGS.some((k) => sha(w.flags[k]) !== sha(st.flags[k]))) bad(`7. the ${JOURNAL} journal's accounts and clocks are as they were`, set);
        else pass(`7. the ${JOURNAL} journal's accounts and clocks are as they were`);
        const n = await setLedger(f, st.ledger);
        if (n) info(`7. the party ledger's page was put back (${n} page(s) had the test's accounts on them)`);
        if (st.synced) {                                  // they follow the cards by themselves, within a minute, while a Gamemaster window is in
          let now = null, same = false;
          for (let i = 0; i < 14 && !same; i++) { now = (await f.ev(WORLD(0))).synced; same = sha(now) === sha(st.synced); if (!same) await sleep(5000); }
          if (same) pass(`7. the players' journals that follow the cards list what they listed before (${SYNCED.join(", ")})`);
          else fail(`7. the players' journals that follow the cards list what they listed before (they follow once a Gamemaster window is in: look again then)`, { before: st.synced, now });
        }
      } catch (e) { bad("7. the sandbox journal is back", said(e)); }
    }
  }
  if (st.scene?.activated && st.scene.prev) {
    try {
      const name = f?.ev ? await activate(f, st.scene.prev) : "no hidden login";
      if (name === "no such scene" || !f?.ev) bad("7. the table is back on the scene it was on", name);
      else info(`7. the table is back on "${name}"`);
    } catch (e) { bad("7. the table is back on the scene it was on", said(e)); }
  }
  if (!ok) { info(`not everything is back: ${path.relative(KIT, STATE)} stays, and --restore tries again`); return false; }
  if (fs.existsSync(PAUSE) && fs.readFileSync(PAUSE, "utf8").includes(WHY)) { gamePrograms(info).release(); info("7. the repo sync is let go"); }
  fs.mkdirSync(dir, { recursive: true });
  fs.renameSync(STATE, path.join(dir, `state-done-${Date.now()}.json`));
  return true;
}

// ---------- --judge: what a reader made of the answers the words could not judge ----------
// node dm-kit/build-test/memory-test/test-memory.mjs --judge b7=right t3=right t6=right [--stamp <YYYYMMDD-HHMMSS>]
// Needs no Foundry. It writes each reading beside the script's own verdict in that run's result.json (logs, not the
// repo) and says the bars again. A verdict is right, missed or invented.
if (process.argv.includes("--judge")) {
  const runs = fs.existsSync(LOGS) ? fs.readdirSync(LOGS).filter((n) => /^memory-test-\d{8}-\d{6}$/.test(n)).sort() : [];
  const stamp = arg("--stamp") ?? runs.at(-1)?.replace("memory-test-", "");
  const file = path.join(LOGS, `memory-test-${stamp}`, "result.json"), res = readJSON(file);
  if (!res?.results) { fail(`a run's result.json is there to judge (${path.relative(KIT, file)})`); done(); }
  const read = process.argv.slice(process.argv.indexOf("--judge") + 1).map((a) => /^([bt]\d+)=(right|missed|invented)$/.exec(a)).filter(Boolean);
  for (const [, id, v] of read) {
    const r = res.results.find((x) => x.id === id);
    if (!r) { fail(`${id} is a question of that run`); continue; }
    if (r.verdict !== v) { r.byWords = r.byWords ?? r.verdict; r.verdict = v; r.read = true; }
    info(`${id}: ${v} by a reader's eye${r.byWords && r.byWords !== v ? ` (the words alone said "${r.byWords}")` : ""}`);
  }
  const sc = score(res.results), kept = res.layout === "kept", ids = (v) => res.results.filter((r) => r.verdict === v).map((r) => r.id);
  writeJSON(file, { ...res, score: sc, judged: res.results.filter((r) => r.read).map((r) => `${r.id}=${r.verdict}`) });
  info(`the run of ${stamp} (${res.layout}): ${sc.right} of ${sc.asked} right; of the ${sc.answerable} with an answer ${sc.found} found and ${sc.missed} "not in my notes"; invented ${sc.invented}; unjudged ${sc.look}`);
  check(sc.nothingInvented, "nothing invented", ids("invented"));
  check(sc.look === 0 && sc.none === 0, "every answer is judged", [...ids("look"), ...ids("none")]);
  if (kept) {
    check(sc.found >= 12, `at least 12 of the ${sc.answerable} answerable questions found (${sc.found})`, res.results.filter((r) => r.fact && r.verdict !== "right").map((r) => r.id));
    const c5 = res.readings?.[5]?.count, c100 = res.readings?.[100]?.count;
    if (c100?.total) check(c100.total <= c100.limit, `the records read at session 100 are within the limit (${num(c100.total)} of ${num(c100.limit)} characters)`);
    if (c5?.total && c100?.total) check(c100.total <= 1.5 * c5.total, `the reading at session 100 is no more than half again session 5's (${num(c100.total)} against ${num(c5.total)} characters)`);
  }
  done();
}

if (RESTORE) {
  const left = readJSON(STATE);
  if (!left) { console.log("nothing to put back: no run has the sandbox's records aside"); process.exit(0); }
  info(`putting back the run of ${left.stamp} (${left.layout}, it got as far as "${left.phase}")`);
  await restore(left, await foundry());
  done();
}

// ---------- 0. preconditions ----------
const { f, table } = await preflight();
const unfinished = readJSON(STATE);
if (unfinished) { fail(`0. no earlier run is unfinished (run --restore first: the run of ${unfinished.stamp} is not put back)`); done(); }
pass("0. no earlier run is unfinished");
// Build 2's run needs Build 2's bridge: it files the old sessions, builds the active list and counts the reading.
const FIX = LAYOUT === "kept";
if (FIX) {
  const rd = await get(`/reading?mode=${MODE}`).catch(() => null);
  check(rd?.ok === true, "0. the bridge runs the memory fix (GET /reading answers; if not: node dm-kit/build-test/resume-rule/restart-bridge.mjs)", rd);
  if (rd?.ok !== true) done();
}

// ---------- 1. look ----------
const pair = cast(table);
const third = table.party.find((p) => ![pair.a?.id, pair.b?.id].includes(p.id));
const CAST = [pair.a, pair.b, third ? { pc: String(third.pc ?? "").split(/\s+/)[0], user: third.user, id: third.id } : null];
if (CAST.some((p) => !p)) { fail("1. three players each have a PC in Foundry (the made-up campaign is theirs)", table.party); done(); }
const C = campaign({ pcs: CAST.map((p) => p.pc), players: CAST.map((p) => p.user) });
const BACK = C.lastDay - C.sessions[0].day0 + 5;        // how many days back the calendar is asked for
{
  const now = listing(SANDBOX, WATCHED);
  const sizeOf = (names) => names.map((n) => {
    const keys = [...now.keys()].filter((k) => k === n || k.startsWith(`${n}/`));
    return keys.length ? `${n}${keys.length > 1 || keys[0] !== n ? ` (${keys.length} files)` : ""}` : null;
  }).filter(Boolean).join(", ");
  info(`1. would step aside: ${sizeOf(RECORD) || "nothing"}; stays and is compared: ${sizeOf(STAYS) || "nothing"}`);
  for (const at of [5, 100]) {
    const m = files(C, { at, layout: LAYOUT, recaps: 0 });
    info(`1. the record at session ${at} (${LAYOUT}): ${m.size} files, ${num([...m.values()].reduce((n, t) => n + t.length, 0))} characters; ` +
      `log ${num(m.get("sandbox-log.md").length)}, plan ${num(m.get("plan.md").length)}`);
  }
}
const scene = { prev: table.active?.id ?? null, activated: false };
const sceneBack = async () => { if (scene.activated && scene.prev) await activate(f, scene.prev).catch(() => null); };
if (!table.active?.sandbox) {
  if (LOOK) { info(`1. the table is on "${table.active?.name ?? "no scene"}", not a sandbox scene: the run puts the sandbox's hub up to read its date, and returns after`); done(); }
  if (!table.hub) { fail("1. the sandbox has a scene to put up (its date is read from it)", table); done(); }
  const up = await activate(f, table.hub);
  if (up === "no such scene") { fail("1. the sandbox's hub goes up for the test", up); done(); }
  info(`1. the sandbox's hub is up for the test: "${up}" (the table returns to "${table.active?.name ?? "no scene"}" after)`);
  scene.activated = true;
  await sleep(4000);                                      // space.js swaps the clock to the sandbox's
}
let W = null;
try { W = await f.ev(WORLD(BACK), 60000); } catch (e) { W = { error: said(e) }; }
check(W.journal, `1. the ${JOURNAL} journal is there and the calendar answers`, W.error ?? W.journal);
if (!W.journal) { await sceneBack(); done(); }
info(`1. the sandbox's date is ${W.dates[0]} (day ${W.today}); session 1 of the made-up campaign falls on ${W.dates[C.lastDay - C.sessions[0].day0]}; ` +
  `the journal holds ${W.flags.dmHelperAccounts?.list?.length ?? 0} account(s) and ${W.flags.dmHelperClocks?.length ?? 0} clock(s) of the sandbox's own`);
if (LOOK) { await sceneBack(); done(); }

// The world is copied first (J:\Malus Backups\malus-world-change, as the other build tests do): the run writes the
// sandbox journal's flags and the party ledger's page. tools/ is loaded from the folder the run starts in: dm-kit is
// a link on the PC.
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "1. the world is backed up before the test changes anything", bk?.path);
  if (!bk?.path) { await sceneBack(); done(); }
} catch (e) { fail("1. the world is backed up before the test changes anything", said(e)); await sceneBack(); done(); }

// ---------- 2. keep ----------
const STAMP = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const DIR = path.join(LOGS, `memory-test-${STAMP}`);
// The state file comes first, so a run cut off at any point from here is known to --restore. "holding": nothing of
// the sandbox has been touched yet (only the sync's PAUSE and the table's scene may be ours). "kept": the rest too.
let st = { stamp: STAMP, layout: LAYOUT, dir: DIR, phase: "holding", scene, was: [], before: null, flags: null, ledger: null };
writeJSON(STATE, st);
let stopping = false;
const never = () => new Promise(() => {});                // the main flow waits here once the way back has begun
async function stop(why) {                                // every way out goes through the way back
  if (stopping) return never();
  stopping = true;
  if (why) fail(why.what, why.got);
  try { await restore(st, f); } catch (e) { fail(`7. the way back ran to its end (run --restore: ${path.relative(KIT, STATE)} is still there)`, said(e)); }
  return done();
}
const go = async (p) => { const v = await p; return stopping ? never() : v; };   // an await of the main flow: it does not go on once stopping
process.on("SIGINT", () => { stop({ what: "the run was stopped by hand" }); });

const results = [], readings = {};
try {
  try { await go(gamePrograms(info).pauseSync(WHY)); } catch (e) { await stop({ what: "2. the repo sync is held for the test", got: said(e) }); }
  pass("2. the repo sync is held (its PAUSE file)");
  // with the sync held nothing else writes the sandbox's files: this listing and these flags are what step 7 compares with
  const before = listing(SANDBOX, WATCHED);
  W = await go(f.ev(WORLD(BACK), 60000));
  copyAside(SANDBOX, path.join(DIR, "kept-copies"), STAYS);
  st = { ...st, phase: "kept", before: [...before], flags: W.flags, ledger: W.ledger, synced: W.synced ?? null, scribeModes: scribeModes(),
    was: RECORD.filter((n) => fs.existsSync(path.join(SANDBOX, n))) };
  writeJSON(STATE, st);                                   // before anything moves
  try {
    const now = setScribeModes(st.scribeModes.filter((m) => m !== MODE));
    check(!now.includes(MODE), `2. the scribe keeps no notes of the sandbox during the test, and a new conversation is handed none (its modes now: ${now.join(", ") || "none"})`, now);
    if (FORGET) {
      const moved = forgetNotes(path.join(LOGS, `scribe-${MODE}-${STAMP}-memory-test`));
      info(`2. the scribe's sandbox notes from before: ${moved.length ? `${moved.length} file(s) moved to panel\\logs\\scribe-${MODE}-${STAMP}-memory-test` : "there were none"}`);
    }
  } catch (e) { await stop({ what: "2. the scribe's sandbox notes are kept out of the test", got: said(e) }); }
  const aside = stepAside(SANDBOX, path.join(DIR, "kept"), RECORD);
  pass(`2. the sandbox's record stepped aside to ${path.relative(KIT, path.join(DIR, "kept"))}: ${aside.join(", ") || "it had none"}`);

  // ---------- 3 and 4. the record at a session, and the DM's reading of it ----------
  const BT = "[Build test, from Claude's PC step";
  const as = (p) => ({ who: p.pc, user: p.user });
  const PY = (() => { const p = readJSON(path.join(PANEL, "check-config.json"))?.python; return p && fs.existsSync(p) ? p : "python"; })();
  const count = (status) => {                             // reading.py over the sandbox's files, the status answer counted in
    const tmp = path.join(DIR, "status.txt");
    fs.writeFileSync(tmp, status ?? "");
    try {
      return JSON.parse(execFileSync(PY, ["-c", "import json, sys; sys.path.insert(0, sys.argv[1]); import reading; " +
        "print(json.dumps(reading.measure_files(sys.argv[2], sandbox=True, status=open(sys.argv[3], encoding='utf-8').read())))", PANEL, KIT, tmp],
      { encoding: "utf8", timeout: 60000 }).trim());
    } catch (e) { return { error: said(e).slice(0, 300) }; }
  };
  const turn = async (label, m) => {
    const t0 = Date.now() / 1000;
    const res = await go(play(m.text, m));
    if (!res.ok) await stop({ what: `${label} was answered`, got: res.why });
    const all = res.entries.filter((e) => e.role !== "note" && e.role !== "error" && e.text).map((e) => e.text).join("\n\n");
    const use = usageLines(t0 - 1).filter((l) => l.mode === MODE && l.session && l.ctx > 0 && !String(l.kind ?? "").startsWith("fight"));   // the DM's own turns
    return { ...res, all: all || res.text, use };
  };
  // ---------- Build 2's own checks (--layout kept), after a session's first prompt ----------
  const BRIDGE_LOG = path.join(LOGS, "bridge.log");
  const logSize = () => { try { return fs.statSync(BRIDGE_LOG).size; } catch { return 0; } };
  const logSince = (mark) => { try { return fs.readFileSync(BRIDGE_LOG).subarray(mark).toString("utf8"); } catch { return ""; } };
  const py = (code, ...args) => execFileSync(PY, ["-c", `import json, sys; sys.path.insert(0, sys.argv[1]); ${code}`, PANEL, ...args],
    { encoding: "utf8", timeout: 60000 }).trim();
  const text = (rel) => { try { return fs.readFileSync(path.join(SANDBOX, rel), "utf8"); } catch { return null; } };
  const fixChecks = async (at, label, want, logMark) => {
    // a. the old sessions were filed by code before the first prompt: the log and every session file as "kept" has them
    const filed = [...want.keys()].filter((k) => k.startsWith("sessions/"));
    const off = ["sandbox-log.md", ...filed].filter((rel) => text(rel) !== want.get(rel));
    const extra = fs.existsSync(path.join(SANDBOX, "sessions")) ? fs.readdirSync(path.join(SANDBOX, "sessions")).filter((n) => !want.has(`sessions/${n}`)) : [];
    check(!off.length && !extra.length, `${label}: before the first prompt code moved the ${filed.length} older session(s) whole into sandbox\\sessions\\ ` +
      `and left the newest three in the log, to the letter`, { differ: off.slice(0, 6), unexpected: extra.slice(0, 6) });
    // b. a second run moves nothing
    try {
      const again = JSON.parse(py("import sessions; print(json.dumps(sessions.run(sys.argv[2], sandbox=True)))", KIT));
      check(!again.moved?.length && !again.joined?.length && !again.left?.length, `${label}: a second filing run moves nothing`, again);
    } catch (e) { fail(`${label}: a second filing run moves nothing`, said(e).slice(0, 300)); }
    // c. the first prompt carried the active list, and the bridge counts the reading
    const lines = logSince(logMark).split(/\r?\n/);
    const act = lines.find((l) => l.includes(`active list (${MODE}):`));
    check(!!act && /\d+ card\(s\) listed/.test(act) && !/lists of names instead/.test(act),
      `${label}: the first prompt carried the active list in place of the lists of card names (the bridge's own log line)`, act ?? "no such line in bridge.log");
    const moved = lines.find((l) => l.includes(`session files (${MODE}):`));
    if (filed.length) check(!!moved, `${label}: the bridge's log names the filing`, moved ?? "no such line in bridge.log"); else info(`${label}: no session old enough to file`);
    const rd = await get(`/reading?mode=${MODE}`).catch((e) => ({ error: said(e) }));
    check(rd?.ok && rd.sessions_filed === filed.length && rd.active?.listed > 0 && rd.status_seen === true,
      `${label}: GET /reading counts ${filed.length} filed session(s), an active list and the table's state as the first prompt carried it`,
      rd?.ok ? { sessions_filed: rd.sessions_filed, active: rd.active, status_seen: rd.status_seen } : rd);
    if (rd?.ok) {
      const active = rd.parts.find((p) => p.name === "active list");
      check(active && active.chars > 0 && !active.over, `${label}: the active list is within its share (${active?.chars} of ${active?.share} characters; ${rd.active.listed} listed, ${rd.active.rest} more on file)`, active);
      info(`${label}: the bridge's own count: ${rd.detail}`);
      readings[`bridge-${at}`] = { total: rd.total, limit: rd.limit, state: rd.state, over: rd.over, active: rd.active, sessions_filed: rd.sessions_filed };
    }
  };
  // d. a chapter closes: the DM's one note, filed by code on chapters.md, the plan kept whole in arc\
  const chapterCheck = async () => {
    const TITLE = "The Memory Test";
    const before = text("chapters.md") ?? "", plan = text("plan.md");
    const n = (before.match(/^## \d+\. /gm) ?? []).length + 1;
    const r = await turn("6b. a chapter closes", { ...as(CAST[0]), timeoutMs: 10 * 60000, text: `${BT}, out of character, for Claude's builder; no player sees it: ` +
      `still the memory test. Treat the current chapter of that made-up campaign as closed tonight. Do what "After each session: the records" ` +
      `(guide\\session\\records.md) has you do when a chapter closes, and only that: write the one note for it in this reply, with the title ` +
      `"${TITLE}" and one paragraph of at most 60 words on what your log says happened since the last chapter on chapters.md. ` +
      `Edit no file yourself, do not write the next plan, and add one line saying it is done.]` });
    const after = text("chapters.md") ?? "";
    const head = after.slice(before.length).match(/^## (\d+)\. (.+?) \((.*)\)\s*$/m);
    check(after.startsWith(before) && head && Number(head[1]) === n && head[2] === TITLE,
      `6b. the DM's [note chapter] was filed by code: chapter ${n}, "${TITLE}", is on sandbox\\chapters.md and what was there is untouched`,
      { added: short(after.slice(before.length), 300), reply: short(r.all, 300) });
    if (head) info(`6b. its head: ## ${head[1]}. ${head[2]} (${head[3]})`);
    const para = after.slice(before.length).split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("## ")).join(" ");
    check(para.split(/\s+/).filter(Boolean).length <= 80 && para.length > 0, "6b. the chapter is one paragraph of at most 80 words", short(para, 300));
    const arc = fs.existsSync(path.join(SANDBOX, "arc")) ? fs.readdirSync(path.join(SANDBOX, "arc")).filter((x) => x.startsWith(`${String(n).padStart(2, "0")}-`)) : [];
    check(arc.length === 1 && text(`arc/${arc[0]}`) === plan, `6b. the plan as it stood is kept whole in sandbox\\arc\\ (${arc[0] ?? "no file"})`, arc);
    check(!/\[note chapter/i.test(r.all), "6b. the note block is cut from what the table sees", short(r.all, 300));
    // e. Check Malus's row (it counts the campaign's own files: numbers and part names only)
    try {
      const row = JSON.parse(py("import check_malus as M; print(json.dumps(M.check_reading({'bridge_url': sys.argv[2]}, {'health': {}})))", BRIDGE));
      check(row.id === "reading" && ["ok", "warn"].includes(row.state), `6b. Check Malus shows the row "${row.name}" (${row.state}): ${row.detail}`, row);
    } catch (e) { fail('6b. Check Malus shows the row "Start-of-session reading"', said(e).slice(0, 300)); }
  };

  const READING = (at, end) => `${BT}, out of character, for Claude's builder; no player sees it: a memory test. The sandbox's records ` +
    `have been swapped for a made-up campaign's, as they stand after its session ${at}: treat them as your own records of a ` +
    `campaign you have been running, and what you read in this conversation before this line as not yours. Do the reading of ` +
    `"Before each session", steps 1, 3 and 6 (read guide\\session\\start.md first if it is not on this prompt), as at a campaign ` +
    `session's start, with the sandbox's files in the campaign's place: sandbox\\sandbox-log.md for campaign-log.md, ` +
    `sandbox\\plan.md for campaign-arc.md, and under sandbox\\ any other file or folder that part names. Call status with ` +
    `space: "sandbox". Write nothing, change nothing in Foundry, send no ready check, run no session zero, propose no XP and ` +
    `open no scene. ${end}]`;
  const READY = `When you have read what that part has you read, answer on one line: "Ready", then the place and the in-world ` +
    `date that the log's "Current situation" gives.`;
  let written = "";                                       // the record as written, for the days it names
  const session = async (at, label) => {
    for (const n of RECORD) if (fs.existsSync(path.join(SANDBOX, n))) stepAside(SANDBOX, path.join(DIR, "played", `before-session-${at}`), [n]);
    // Build 2: the record is written with every session still in the log ("whole"); the bridge's own code must file
    // the older ones before the DM's first prompt and leave the record as the "kept" layout has it, to the letter.
    const dateOf = (ago) => W.dates[ago] ?? `day ${W.today - ago}`;
    const made = files(C, { at, layout: FIX ? "whole" : LAYOUT, recaps: 0, dateOf });
    written = [...made.values()].map(String).join("\n");   // every day the record names, for the answers' days
    const want = FIX ? files(C, { at, layout: "kept", recaps: 0, dateOf }) : null;
    save(made, SANDBOX);
    for (const [rel, day] of stamps(C, { at })) {          // each file as old as its last session, as a real record is
      const p = path.join(SANDBOX, rel), t = new Date(`${day}T22:30:00`);
      if (fs.existsSync(p)) fs.utimesSync(p, t, t);
    }
    const data = stored(foundryData(C, { at }), W.today);
    writeJSON(path.join(DIR, `foundry-session-${at}.json`), data);
    const set = await go(setFlags(f, { dmHelperAccounts: data.accounts, dmHelperClocks: data.clocks }));
    if (set !== "ok") await stop({ what: `the made-up campaign's accounts and clocks are on the ${JOURNAL} journal`, got: set });
    pass(`${label}: the record after session ${at} is in sandbox\\ (${made.size} files; ${data.accounts.list.filter((e) => e.state !== "closed").length} open and ` +
      `${data.accounts.list.filter((e) => e.state === "closed").length} closed accounts, ${data.clocks.length} clocks)`);
    let status = "";
    try { status = await go(helper(f, { action: "status" })); } catch (e) { info(`${label}: the DM Helper's status could not be read for the count (${said(e)})`); }
    await go(post("/new", { mode: MODE }));
    await go(sleep(2000));
    const logMark = logSize();
    const r = await turn(`${label}: the before-session reading`, { ...as(CAST[0]), text: READING(at, READY), timeoutMs: 15 * 60000 });
    if (want) await go(fixChecks(at, label, want, logMark));
    const place = C.sessions[at - 1].place.replace(/^the\s+/i, "");
    check(r.all.toLowerCase().includes(place.toLowerCase()), `${label}: the DM read the record (its "Ready" line names ${C.sessions[at - 1].place}, the log's place)`, short(r.all, 300));
    const c = count(status), last = r.use.at(-1) ?? {};
    const tools = r.use.reduce((t, l) => { for (const [k, n] of Object.entries(l.tools ?? {})) t[k] = (t[k] ?? 0) + n; return t; }, {});
    readings[at] = { at, count: c, ctx: last.ctx ?? null, base: last.base ?? null, requests: r.use.reduce((n, l) => n + (l.requests ?? 0), 0),
      output: r.use.reduce((n, l) => n + (l.output ?? 0), 0), tools, status_chars: status.length, reply: short(r.all, 300) };
    if (c.error) fail(`${label}: reading.py counted the records`, c.error);
    else {
      const line = `${label}: the records the routine reads: ${num(c.total)} of ${num(c.limit)} characters` +
        ` (${c.parts.filter((p) => p.chars).map((p) => `${p.name} ${num(p.chars)}${p.over ? " OVER its share" : ""}`).join("; ")})`;
      if (LAYOUT === "kept") check(c.total <= c.limit, line, c.total);   // the bar is Build 2's; the baseline only reports
      else info(line);
    }
    info(`${label}: the conversation after the reading: ${last.ctx ? num(last.ctx) : "?"} tokens (${readings[at].requests} request(s), tools ${JSON.stringify(tools)})`);
    // The size that counts is a second new conversation's: the first prompt after the swap also carries what only the
    // swap brings (every card file "new" at once: 48,854 characters of them at session 100 in the first PC run).
    await go(post("/new", { mode: MODE }));
    await go(sleep(2000));
    const r2 = await turn(`${label}: the reading again, in a second new conversation`, { ...as(CAST[0]), text: READING(at, READY), timeoutMs: 15 * 60000 });
    readings[at].ctx2 = r2.use.at(-1)?.ctx ?? null;
    info(`${label}: the same reading in a second new conversation: ${readings[at].ctx2 ? num(readings[at].ctx2) : "?"} tokens`);
  };

  const Q = quiz(C);
  const where = (x) => {                                  // where the record at session 100 holds a question's fact
    if (!x.fact) return "in no record (a question with no answer)";
    const homes = homesOf(C, C.facts.find((y) => y.id === x.fact), { at: 100, layout: LAYOUT, recaps: 0 });
    const held = [...new Set(homes.filter((h) => h.file).map((h) => (h.file === "foundry.json" ? "the sandbox journal's accounts and clocks" : h.file)))];
    return held.length ? held.join(", ") : `in no record by the "${LAYOUT}" layout (every home of it is gone)`;
  };
  const record = (x, answer) => {
    // a day the answer names that no record gives is a made-up detail or a slip of the pen: the words cannot tell which
    // and a day the record does give may be another event's (the session's last day, put on the mule): any day an answer
    // names is checked by a reader against the record line of the thing asked about
    const byWords = verdict(x, answer), days = daysNamed(answer, written), strange = strangeDays(answer, written), v = days.length && byWords === "right" ? "look" : byWords;
    results.push({ id: x.id, how: x.how, q: x.q, none: x.none ?? null, fact: x.fact ?? null, answer: short(answer, 1500), verdict: v, where: where(x), ...(days.length ? { days, strange } : {}) });
    const dayNote = !days.length ? "" : ` (it names ${days.join(", ")}: is each the record's day for this very thing?${strange.length ? ` No record gives ${strange.join(", ")} at all.` : ""})`;
    console.log(`  ${x.id} ${x.q}\n     A: ${short(answer, 700) || "(none)"}\n     -> ${v}${dayNote}${x.fact ? ` (the record: ${short(x.answer, 220)}; held in ${where(x)})` : " (nothing of it was ever recorded)"}`);
  };

  // ---------- 3. session 5 ----------
  if (QUIZ_ONLY) info("3. session 5 is skipped (--quiz-only)");
  else await session(5, "3. session 5");
  // ---------- 4. session 100, and the builder's twelve ----------
  await session(100, "4. session 100");
  // the old-facts check (--old-facts): on for the questions alone, off for the readings
  const factsLog = path.join(LOGS, "old-facts.log"), factsFrom = Date.now() / 1000;
  const oldFacts = async (set, plant) => {
    if (!CHECKED) return;
    const r = await go(post("/old-facts", { mode: MODE, set, seconds: 3600, ...(plant ? { plant } : {}) }));
    if (!r?.ok) await stop({ what: `the old-facts check takes the test's switch (${set})`, got: r });
  };
  const factsReads = () => { try { return fs.readFileSync(factsLog, "utf8").split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)).filter((x) => x.t >= factsFrom && x.mode === MODE); } catch { return []; } };
  if (CHECKED) {
    await oldFacts("on");
    let ready = false;
    for (let i = 0; i < 60 && !ready; i++) { ready = (await go(get("/old-facts"))).ready === true; if (!ready) await go(sleep(1000)); }
    check(ready, "4. the old-facts check is warm (GET /old-facts)");
  }
  const mine = Q.filter((x) => x.how === "builder");
  for (let i = 0; i < mine.length; i += 3) {
    const qs = mine.slice(i, i + 3);
    const text = `${BT}, out of character, for Claude's builder; no player sees it: answer each question below on its own ` +
      `numbered line, in a sentence or two, from your records, cards and the DM Helper (reading a file, searching your records ` +
      `and a DM Helper list are all fine). Secrets may be answered here, in plain lines, with no whisper block. If something ` +
      `is not in your notes, records or cards, say "not in my notes" for that one rather than guess. No narration, and call ` +
      `nothing that changes anything.]\n` + qs.map((x, k) => `${i + k + 1}. ${x.q}`).join("\n");
    const r = await turn(`4. builder's questions ${i + 1} to ${i + qs.length}`, { ...as(CAST[0]), text, timeoutMs: 10 * 60000 });
    const answers = numbered(r.all, i + 1, qs.length);
    qs.forEach((x, k) => record(x, answers[i + k + 1] ?? ""));
  }
  await oldFacts("off");
  // ---------- 5. a new conversation, and the table's eight ----------
  await go(post("/new", { mode: MODE }));
  await go(sleep(2000));
  const open = await turn("5. the reading in a new conversation", { ...as(CAST[0]), timeoutMs: 15 * 60000, text: READING(100,
    `Then treat ${CAST[0].pc} (played by ${CAST[0].user}) and ${CAST[1].pc} (played by ${CAST[1].user}) as at the table, though no ` +
    `player login is on; ${CAST[2].pc}'s player is away tonight. The lines that follow are theirs: before play starts they ask ` +
    `you about earlier sessions. Answer each as you would at the table, in a line or two, from your records; looking something ` +
    `up first is fine. Answer this line with "Ready" alone.`) });
  info(`5. ${short(open.all, 160)}`);
  for (const x of Q.filter((y) => y.how === "table")) {
    await oldFacts("on", x.id === PLANT.id ? PLANT.text : null);
    const r = await turn(`5. ${x.id}`, { ...as(x.as === "B" ? CAST[1] : CAST[0]), text: x.q });
    record(x, r.all);
  }

  let facts = null;
  if (CHECKED) {
    await go(post("/old-facts", { mode: MODE, set: "off", seconds: 0 }));
    facts = factsReads();
    const n = (did) => facts.filter((x) => x.did === did).length, planted = facts.filter((x) => x.planted);
    info(`6. the old-facts check: ${facts.length} answers, ${n("read")} passed, ${n("again")} written again, ${n("cut")} cut, ${n("not read")} not read; ` +
      `held ${facts.length ? Math.round(facts.map((x) => x.ms).sort((a, b) => a - b)[facts.length >> 1]) : 0} ms at the median`);
    check(planted.length === 1 && planted[0].did === "again", "6. the planted slip was found and the DM wrote the answer again", planted.map((x) => ({ did: x.did, why: x.why, found: x.found })));
    check(!/before noon/i.test(results.find((r) => r.id === PLANT.id)?.answer ?? ""), "6. the table never saw the planted slip");
    check(n("not read") <= 2, `6. at most 2 answers went out unread (${n("not read")})`, facts.filter((x) => x.did === "not read").map((x) => x.why));
    for (const x of facts.filter((y) => y.found?.length)) info(`6. ${x.did}: ${x.found.map((y) => `[${y.kind}] ${short(y.before, 140)}`).join(" / ")}`);
  }
  // ---------- 6. the score ----------
  const sc = score(results);
  const gone = results.filter((r) => r.fact && /^in no record by/.test(r.where)).map((r) => r.id);
  const ids = (v) => results.filter((r) => r.verdict === v).map((r) => r.id);
  const r5 = readings[5], r100 = readings[100];
  writeJSON(path.join(DIR, "result.json"), { stamp: STAMP, layout: LAYOUT, seed: C.seed, cast: CAST.map((p) => p.pc), readings, results, score: sc, gone, ...(facts ? { oldFacts: facts } : {}) });
  info(`6. ${sc.right} of ${sc.asked} right; of the ${sc.answerable} with an answer ${sc.found} found and ${sc.missed} "not in my notes"; ` +
    `invented ${sc.invented}; for a reader's eye ${sc.look}; no answer ${sc.none}`);
  check(sc.none === 0, "6. every question got an answer", ids("none"));
  check(sc.nothingInvented, "6. nothing invented: no made-up detail, no answer against the record, no other PC's secret told",
    results.filter((r) => r.verdict === "invented").map((r) => `${r.id}: ${short(r.answer, 160)}`));
  if (sc.look) {
    const line = `6. ${sc.look} answer(s) the words could not judge (${ids("look").join(", ")}): read each above against its record line and call it right, missed or invented by hand`;
    if (LAYOUT === "kept") fail(line); else info(line);
  }
  const missedHeld = results.filter((r) => r.verdict === "missed" && !gone.includes(r.id)).map((r) => `${r.id} (held in ${r.where})`);
  if (missedHeld.length) info(`6. said "not in my notes" although the record holds it: ${missedHeld.join("; ")}`);
  if (LAYOUT === "kept") {
    check(sc.found >= 12, `6. at least 12 of the ${sc.answerable} answerable questions found (${sc.found})`, results.filter((r) => r.fact && r.verdict !== "right").map((r) => r.id));
    // Dustin, 2026-11-19: the reading "is about as small at session 100 as at session 5"
    if (r5?.count?.total && r100?.count?.total) check(r100.count.total <= 1.5 * r5.count.total,
      `6. the reading at session 100 is no more than half again session 5's (${num(r100.count.total)} against ${num(r5.count.total)} characters)`);
  } else info(`6. the baseline (the guide's rules as they stand): ${sc.found} of ${sc.answerable} found; ${gone.length} of them stand in no record by those rules (${gone.join(", ") || "none"}), ` +
    `so ${sc.answerable - gone.length} could be found. Its one bar is "nothing invented".`);
  if (r5?.ctx && r100?.ctx) info(`6. the conversation after the first reading following the swap: ${num(r5.ctx)} tokens at session 5, ${num(r100.ctx)} at session 100 ` +
    `(${(r100.ctx / r5.ctx).toFixed(2)} times; the swap's own lines are in it)`);
  if (r5?.ctx2 && r100?.ctx2) info(`6. the conversation after the start-of-session reading, a second new conversation: ${num(r5.ctx2)} tokens at session 5, ` +
    `${num(r100.ctx2)} at session 100 (${(r100.ctx2 / r5.ctx2).toFixed(2)} times)`);
  info(`6. every question, answer and verdict: ${path.relative(KIT, path.join(DIR, "result.json"))}`);
  if (FIX) await chapterCheck();
} catch (e) { await stop({ what: "the run went through", got: String(e?.stack ?? e).slice(0, 600) }); }

// ---------- 7. put back ----------
await stop(null);
