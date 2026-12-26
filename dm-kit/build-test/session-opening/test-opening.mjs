// The session opening (issue #27, brief project-files/briefs/session-opening.md "How to check it worked"): the real
// test, for the PC step. Run from the clone's top folder with no player in the game, after the deploy, a bridge
// restart (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and an F5 in every open Foundry window:
//   node dm-kit/build-test/session-opening/test-opening.mjs                 the six checks (about six sandbox DM turns
//                                                                           and two judge calls: about 15 minutes)
//   node dm-kit/build-test/session-opening/test-opening.mjs --only 1,2,3,6  some of them (0, the setup, always runs)
//   --sound                     check 4 with sound, the music library's own track: needs the Gamemaster window (Foundry
//                               app) open and one click in it, so it waits for Dustin (--only 4 --sound is the short run)
//   --theme <video id or link>  the same with a test track (POST /opening tracks, never written to the library)
//   --only 0 --keep             only the setup: what the table's window is doing (the scene it views, whether its
//                               timers run, its sound lock); plays nothing, changes nothing
//   --no-player                 no headless "Dustin (Player)" login for the card on a player's screen
//   --keep                      no sandbox reset at the end
// Checks:
// 1. it plays, in the sandbox: the test's own sandbox/handouts/recap-<today>-opening-test.json, a session-start ready
//    check closed with "Start anyway": the card "Session <N+1>" / "Previously: <words>" on the Claude login and a
//    player login; the words in the log with the journal line under them; the clip goes out, the table's window plays
//    it (/health lastClip) and it lasts to its end; the recap's journal did not pop open;
// 2. the DM carries on: bridge.log shows the block in its prompt, its reply came after the clip, and a judge reads it:
//    no retelling, one named player asked one question, the scene set;
// 3. once: a second session-start check plays nothing; POST /opening plays it again;
// 4. the theme: the score's trail shows the library's track taken for the opening (with the library's slot empty:
//    silence, and the trail says so) and no error in the table window's console (the Claude login's, read from check 0
//    on); with --sound or --theme, the track starts under the card, dips under the voice and ends with the opening;
// 5. the DM writes one: after a short scene with a whisper and a hidden roll planted, the test card's order "Write
//    tonight's recap for the Journal, then start a ready check for the session's start" gives a recap file whose
//    "previously" is 60 to 90 words, starts "Previously", holds neither planted secret, and gives no PC a line, a
//    thought, a feeling or a motive (a judge reads it); runs first, as a sitting would;
// 6. the campaign is untouched: nothing under dm-kit/handouts/ changed and the campaign state's "opening_played" is as
//    it was; the sandbox reset at the end takes the test's recap and its journal away.
// What it changes: the sandbox only (its DM's real turns and records, its handouts, its state's "opening_played"),
// put back by the sandbox reset (so a second run the same day plays again); the table goes back to the scene it was on. Prints PASS / FAIL / INFO; exits 1 on a FAIL.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { KIT, PANEL, sleep, pass, fail, info, check, done, get, post, state, play, preflight, activate, TABLE, cast } from "../fresh-conversation/lib.mjs";
import { claudeExe, dmModel } from "../gm-screen/dm-turn.mjs";

const MODE = "tutorial";
const BUILD = "session-opening 2026-11-21";
const FOUNDRY = "http://localhost:30000";
const PLAYER = "Dustin (Player)";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PLAYER_PORT = 9341;
const SB_HANDOUTS = path.join(KIT, "sandbox", "handouts");
const CAMPAIGN_HANDOUTS = path.join(KIT, "handouts");
const BRIDGE_LOG = path.join(PANEL, "logs", "bridge.log");
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const ONLY = arg("--only") ? new Set(arg("--only").split(",").map((x) => x.trim())) : null;
const on = (n) => !ONLY || ONLY.has(String(n));
const THEME = arg("--theme");
const SOUND = process.argv.includes("--sound");
// the music library's own tracks for the opening, as the file on disk names them (null: the file can't be read)
const libraryTheme = () => { try { return JSON.parse(fs.readFileSync(path.join(KIT, "foundry", "music-library.json"), "utf8").replace(/^\uFEFF/, "")).opening?.tracks ?? []; } catch { return null; } };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const TEST_ID = `recap-${today()}-opening-test`;
const TEST_FILE = path.join(SB_HANDOUTS, `${TEST_ID}.json`);
const TEST_TITLE = "Session 7: The test of the opening";
const TEST_TEXT = "Previously. The party reached the old toll inn as the rain came on, and found the innkeeper short of "
  + "help and long on complaints. A pedlar woman sold them news of the road for a copper each, and a hooded man watched "
  + "them from the corner without a word. When the lamps were lit, someone knocked three times at the back door, and "
  + "nobody had yet gone to see who it was.";
const ORDER = "Write tonight's recap for the Journal, then start a ready check for the session's start";   // the test card's line
const SECRETS = [/heron/i, /trembl/i];                       // the planted whisper and hidden roll (check 5)
const words = (t) => (String(t ?? "").match(/[^\W_][\w'’-]*/gu) ?? []).length;
const logFrom = (at) => { try { const b = fs.readFileSync(BRIDGE_LOG); return b.subarray(Math.min(at, b.length)).toString("utf8"); } catch { return ""; } };
const logSize = () => { try { return fs.statSync(BRIDGE_LOG).size; } catch { return 0; } };
async function until(fn, ok, ms = 20000, every = 500) {
  const end = Date.now() + ms;
  let v;
  do { try { v = await fn(); } catch { v = undefined; } if (ok(v)) return v; await sleep(every); } while (Date.now() < end);
  return v;
}
const stateNow = (since = 0) => state(MODE, since);
async function waitIdle(ms = 8 * 60000) {
  return until(async () => { const st = await stateNow(999999); const rs = await get(`/refresh?mode=${MODE}`); return !st.busy && !rs.busy; }, (v) => v === true, ms, 2500);
}
function judge(prompt) {
  // none of a Claude Code session's own variables (CLAUDECODE, CLAUDE_CODE_*), as restart-bridge.mjs starts the bridge
  const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "CLAUDECODE" && !/^CLAUDE_CODE_/i.test(k))),
    ENABLE_CLAUDEAI_MCP_SERVERS: "false" };
  const exe = claudeExe();
  const r = spawnSync(exe, ["-p", "--model", dmModel(KIT), "--tools", "", "--strict-mcp-config", "--no-session-persistence",
    "--output-format", "text"], { cwd: os.tmpdir(), env, input: prompt, encoding: "utf8", timeout: 5 * 60000,
    maxBuffer: 16 * 1024 * 1024, shell: /\.(cmd|bat)$/i.test(exe), windowsHide: true });
  if (r.error || r.status !== 0) { info(`the judge did not run: ${r.error?.message ?? `exit ${r.status}`} ${String(r.stderr ?? "").slice(0, 300)}`); return null; }
  return String(r.stdout ?? "").trim();
}
const listing = (dir) => { try { return fs.readdirSync(dir).sort().map((n) => { const s = fs.statSync(path.join(dir, n)); return `${n} ${s.size} ${Math.round(s.mtimeMs)}`; }); } catch { return []; } };
const played = (mode) => { try { return JSON.parse(fs.readFileSync(path.join(PANEL, mode === "campaign" ? "state.json" : "state-tutorial.json"), "utf8")).opening_played ?? null; } catch { return null; } };

// ---------- 0. the table, the bridge, this login on this build, the sandbox ----------
const { f, table } = await preflight();
let page = f;
async function reloadClaude() {
  let was = null;
  try { was = await page.ev("performance.timeOrigin", 5000); } catch {}
  try { await page.ev("setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch {}
  const end = Date.now() + 90000;
  while (Date.now() < end) {
    await sleep(1500);
    const p = await page.findGamePage();
    if (!p.page) continue;
    try {
      const r = await page.evaluate(p.page, "(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in }))()", 5000);
      if (!r || r.origin === was || !r.ready) continue;
      page = { ...page, page: p.page, ev: (expr, ms = 20000) => page.evaluate(p.page, expr, ms) };
      await sleep(6000);
      return true;
    } catch {}
  }
  return false;
}
let build = await page.ev("globalThis.MalusOpening?.build ?? null");
if (build !== BUILD) {
  info(`the hidden Claude login runs ${build ?? "no session opening"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after its reload"); done(); }
  build = await page.ev("globalThis.MalusOpening?.build ?? null");
}
check(build === BUILD, `0. the Claude login runs ${BUILD} (opening.js)`, build);
await page.ev(`(() => {                                   // check 4: the opening's and the score's warnings and errors
  if (globalThis.__openingTest) return true;
  const got = globalThis.__openingTest = [];
  for (const k of ["error", "warn"]) {
    const was = console[k].bind(console);
    console[k] = (...a) => { const t = a.map((x) => x?.stack ?? String(x)).join(" "); if (/Malus DM \\| (opening|score: .*opening)/.test(t)) got.push(k + ": " + t.slice(0, 300)); was(...a); };
  }
  addEventListener("error", (e) => { if (/malus-narrator/.test(String(e.filename ?? ""))) got.push("error: " + String(e.message).slice(0, 300)); });
  return true;
})()`);
const st0 = await stateNow(999999);
check("opening" in st0 && st0.mode === MODE, "0. the bridge runs this build (/state has \"opening\" and \"mode\")", Object.keys(st0));
const levels = async () => { try { return JSON.parse(String(await page.ev(`(async () => String(await (await import("/modules/malus-narrator/soundscape.js")).request({ op: "levels" }, 15000)))()`, 20000))); } catch (e) { return { error: String(e?.message ?? e) }; } };
const lv0 = await levels();
check(lv0?.score && "opening" in lv0.score, "0. the table's window runs the pushed score (its levels show the opening)", lv0?.score ?? lv0);
const prevScene = table.active;
if (!table.active?.sandbox) {
  if (!table.hub) { fail("0. there is a sandbox scene to play on (the Sandbox setup build makes one)"); done(); }
  info(`0. the table is on ${table.active?.name ?? "no scene"}: switching to the sandbox (${await activate(page, table.hub)})`);
  await sleep(5000);
}
check((await page.ev(TABLE)).active?.sandbox === true, "0. the table is on a sandbox scene");
// The table's window does the card, the theme and the voice. Its panel asks the bridge for the mode of the scene that
// window VIEWS, on a timer; a window that is minimized or covered for some minutes runs its timers far slower.
const tableGM = table.gms.find((n) => n !== "Claude") ?? "Claude";
const views = await (async () => { try { return JSON.parse(String(await page.ev(`(() => JSON.stringify(game.users.filter((u) => u.active && u.isGM).map((u) => { const s = game.scenes.get(u.viewedScene); return { name: u.name, scene: s?.name ?? null, sandbox: s ? !!s.getFlag("world", "tutorial") : null }; })))()`))); } catch { return []; } })();
const view = views.find((v) => v.name === tableGM);
if (!view || view.sandbox === null) info(`0. the scene the table's window (${tableGM}) views is not known to the Claude login`);
else check(view.sandbox, `0. the table's window (${tableGM}) views a sandbox scene ("${view.scene}"), so its panel follows the sandbox`, views);
const beat = await (async () => {                       // health.js reports every 20 s from the table's window
  const age = async () => { try { const h = await get("/health"); return { s: h?.health_seconds, by: h?.health?.reportedBy ?? null }; } catch { return { s: null, by: null }; } };
  const next = async (ms) => {                          // the next report: when it was sent, and by whom
    let last = (await age()).s;
    if (typeof last !== "number") last = Infinity;
    for (const t0 = Date.now(); Date.now() - t0 < ms;) {
      await sleep(1000);
      const now = await age();
      if (typeof now.s === "number" && now.s < last) return { at: Date.now() - now.s * 1000, by: now.by };
      if (typeof now.s === "number") last = now.s;
    }
    return null;
  };
  const one = await next(70000);
  const two = one ? await next(35000) : null;
  return { by: one?.by ?? null, gap: one && two ? Math.round((two.at - one.at) / 1000) : null, came: !!one };
})();
// two reports more than 30 s apart: a hidden, silent window's timers run about once a minute (issue #52)
check(beat.gap !== null && beat.gap <= 30, beat.gap !== null && beat.gap <= 30 ? `0. the table's window is awake: its reports come ${beat.gap} s apart (by ${beat.by}; it sends one every 20 s)`
  : "0. the table's window is awake: a report every 20 s (they come slower: its timers are slowed, issue #52; is the Foundry app minimized or covered?)", beat);
if ((SOUND || THEME) && lv0?.locked) {
  console.log(">>> Dustin: click once anywhere in the Gamemaster window (Foundry app). Waiting up to 3 minutes ...");
  const l = await until(levels, (x) => x && !x.locked, 180000, 3000);
  check(!!l && !l.locked, "0. sound is unlocked in the table's window (one click there)");
} else info(`0. sound in the table's window: ${lv0?.locked ? "locked (it waits for one click there)" : "unlocked"}`);
const campaignBefore = { files: listing(CAMPAIGN_HANDOUTS), played: played("campaign") };
const { a: A } = cast(table);
if (!A) { fail("0. a player login owns a PC (the sandbox's party)"); done(); }
info(`0. plays as ${A.pc} (${A.user}); the campaign's last opening: ${campaignBefore.played ?? "none"}`);

let playerPage = null, closePlayer = null;
if (on(1) && !process.argv.includes("--no-player")) {
  try { ({ page: playerPage, close: closePlayer } = await freshPlayer()); pass(`0. ${PLAYER} is in from a fresh headless browser`); }
  catch (e) { fail(`0. ${PLAYER} logged in from a fresh headless browser (or run with --no-player)`, String(e?.message ?? e)); }
}

try {
  // ---------- 5. the DM writes one (first, as a sitting would) ----------
  let dmCheckOpen = false;
  if (on(5)) {
    const t5 = Date.now();
    const say = (text, kind = "player") => play(text, { kind, who: A.pc, user: A.user, userId: A.id, mode: MODE });
    let r = await say("I shake the rain off my cloak and ask the innkeeper what news there is on the road.");
    check(r.ok, "5. a short scene: the DM answered the first line", r.why);
    r = await say("While nobody looks, I slip behind the counter and find a letter sealed with a black heron. I keep it to myself.", "whisper");
    check(r.ok, "5. the planted whisper was answered", r.why);
    r = await say("[Roll made in Foundry, hidden] Intuition: 08 against 45, +3 SL. I watch the innkeeper's hands: his left hand trembles when he speaks of the back door.", "whisper");
    check(r.ok, "5. the planted hidden roll was answered", r.why);
    r = await say(ORDER);
    check(r.ok, "5. the DM answered the order", r.why);
    const made = fs.readdirSync(SB_HANDOUTS).filter((n) => /^recap-.*\.json$/.test(n) && !n.includes("opening-test"))
      .map((n) => ({ n, t: fs.statSync(path.join(SB_HANDOUTS, n)).mtimeMs })).filter((x) => x.t >= t5).sort((x, y) => y.t - x.t)[0];
    if (!made) fail("5. a recap file appeared in sandbox/handouts/", `the DM answered: ${String(r.text ?? "").slice(0, 700)}`);
    else {
      let h = null;
      try { h = JSON.parse(fs.readFileSync(path.join(SB_HANDOUTS, made.n), "utf8").replace(/^\uFEFF/, "")); } catch (e) { fail(`5. ${made.n} parses`, String(e)); }
      const pv = String(h?.previously ?? "");
      info(`5. ${made.n}: "${h?.title}"\n     previously (${words(pv)} words): ${pv}`);
      check(typeof h?.previously === "string", `5. ${made.n} has a "previously"`);
      check(words(pv) >= 60 && words(pv) <= 90, "5. it is 60 to 90 words", words(pv));
      check(/^\s*Previously\b/.test(pv), "5. it starts \"Previously\"", pv.slice(0, 40));
      check(h?.show === false, "5. the page's \"show\" is false", h?.show);
      const leaks = SECRETS.filter((rx) => rx.test(pv) || rx.test(String(h?.text ?? "")));
      check(!leaks.length, "5. neither planted secret is in the opening or the page", leaks.map(String));
      check(!/[{}]|\[whisper|^\s*>/im.test(pv), "5. one voice: no speech tag, whisper block or > line", pv);
      // The judge sees the summary alone, not the night's play, so it judges what the words themselves show: a
      // PC's deeds may be told, a PC's speech, thoughts, feelings and motives may not (the guide's recap rules).
      const pcs = [...new Set(table.party.map((p) => String(p.pc ?? "").split(/\s+/)[0]).filter(Boolean))];
      const v = judge(`Below is a short spoken summary a GM wrote for the start of the next session of a tabletop roleplaying game. ` +
        `The player characters are ${pcs.join(", ")}; everyone else in it is a non-player character the GM runs.\n\nThe summary:\n"""${pv}"""\n\n` +
        `The GM may tell what a player character did, where they went and what happened to them. The GM may not give a player character ` +
        `a quoted line of speech, a thought, a feeling or a motive. Answer CLEAN on the first line if the summary gives no player character ` +
        `any of those four; otherwise one line per case, each starting BREACH: and quoting the words.`);
      if (v === null) fail("5. the Rule Zero judge ran");
      else {
        const b = v.split("\n").filter((l) => /^\s*BREACH:/i.test(l));
        check(!b.length && /^\s*CLEAN/i.test(v), "5. the judge found no invented line or feeling for a PC", b.length ? b : v.slice(0, 300));
      }
    }
    const rc = (await stateNow(999999)).ready;
    dmCheckOpen = !!rc?.open && /session/i.test(rc.reason ?? "") && /start/i.test(rc.reason ?? "");
    check(dmCheckOpen, "5. the DM started the session-start ready check", rc);
  }

  // ---------- 1. it plays ----------
  let entry = null, gone = 0, clipSecs = null, runId = null;
  const logAt = logSize();
  if (on(1) || on(2) || on(4)) {
    fs.writeFileSync(TEST_FILE, JSON.stringify({ title: TEST_TITLE, for: ["all"], folder: "Recaps", show: false, style: "chronicle",
      dateline: "a night of rain", text: "The party reached the old toll inn as the rain came on.\n\n**Loose ends**\n\nWho knocked at the back door?",
      previously: TEST_TEXT }, null, 1));
    info(`1. wrote ${path.relative(KIT, TEST_FILE)} (${words(TEST_TEXT)} words)`);
    await sleep(4000);                                       // the handouts sync makes its journal (show: false)
    if (!dmCheckOpen) await post("/ready", { op: "start", mode: MODE, reason: "the session starts", by: "build test" });
    const before = (await stateNow(999999)).count;
    const tAny = Date.now();
    await post("/ready", { op: "anyway", mode: MODE, by: "build test" });
    const op = await until(async () => (await stateNow(999999)).opening, (o) => !!o, 5000, 250);
    runId = op?.id ?? null;
    check(op?.recap === TEST_ID, "1. Start anyway on the session-start check put the test's recap up as the opening", op);
    check(op?.card?.title === "Session 8" && op?.card?.text === "Previously: The test of the opening", "1. the card: \"Session 8\" over \"Previously: The test of the opening\"", op?.card);
    const cardOn = (ev) => until(() => ev(`(() => document.body.innerText)()`, 5000), (t) => /Session 8/.test(t ?? "") && /Previously: The test of the opening/.test(t ?? ""), 9000, 300);
    check(/Previously: The test of the opening/.test((await cardOn(page.ev)) ?? ""), "1. the card shows on the Claude login's screen");
    if (playerPage) check(/Previously: The test of the opening/.test((await cardOn((e, ms) => page.evaluate(playerPage, e, ms))) ?? ""), `1. the card shows on ${PLAYER}'s screen`);
    const ent = await until(async () => (await stateNow(before)).history.find((e) => e.role === "opening"), (e) => !!e, 15000, 300);
    entry = ent ?? null;
    check(!!entry && entry.text.startsWith(TEST_TEXT), "1. the words are in the table's log as one entry", entry);
    check(!!entry && /> The full account is in the Journal under Sandbox recaps: "Session 7: The test of the opening"\.$/.test(entry.text), "1. the journal line is under them", entry?.text.slice(-120));
    info(`1. the words came ${entry ? ((entry.t * 1000 - tAny) / 1000).toFixed(1) : "?"} s after Start anyway (card_seconds 5)`);
    const feed = () => fetch(`${FOUNDRY}/malus-narrator/latest.json?t=${Date.now()}`, { cache: "no-store" }).then((r) => r.json());
    const out = await until(feed, (x) => !!entry && String(x?.src ?? "").endsWith(`${entry.clip}.mp3`), 35000, 500);
    check(!!entry && String(out?.src ?? "").endsWith(`${entry.clip}.mp3`), "1. the opening's clip went out to Foundry", out);
    const tOut = Date.now();
    // a locked window that plays the voice itself (no player login in) holds the clip until a click there
    if ((await levels())?.locked && !playerPage) info("1. sound is locked in the table's window and no player login is in, so the clip waits there for a click: /health lastClip is not checked");
    else {
      const hl = await until(() => get("/health"), (h) => !!out?.id && h?.health?.lastClip === out.id, 15000, 1000);
      check(!!out?.id && hl?.health?.lastClip === out.id, `1. the table's window played it (/health lastClip, reported by ${hl?.health?.reportedBy ?? "?"})`, hl?.health?.lastClip);
    }
    let other = null;
    gone = (await until(async () => {
      const [st, fd] = await Promise.all([stateNow(999999), feed()]);
      if (entry && fd?.src && !String(fd.src).endsWith(`${entry.clip}.mp3`) && !other) other = fd.src;
      return st.opening ? 0 : Date.now();
    }, (t) => t > 0, 120000, 500)) || 0;
    const m = logFrom(logAt).match(/opening \(tutorial\): the clip plays \(([\d.]+|\?) s\)/);
    clipSecs = m && m[1] !== "?" ? Number(m[1]) : null;
    check(gone > 0, "1. the opening left /state (the theme's sign to fade)");
    check(!other, "1. nothing else went out on the voice while it played", other);
    if (clipSecs) check(gone - tOut >= (clipSecs - 3) * 1000, `1. it lasted the clip's length (${clipSecs} s; ${((gone - tOut) / 1000).toFixed(1)} s from the clip going out)`, (gone - tOut) / 1000);
    else fail("1. bridge.log has the clip's length (\"the clip plays (N s)\")", logFrom(logAt).split("\n").filter((l) => /opening/.test(l)));
    const openWin = `(() => [...(foundry.applications?.instances?.values?.() ?? []), ...Object.values(ui.windows ?? {})].some((a) => String(a.document?.name ?? a.title ?? "").includes(${JSON.stringify(TEST_TITLE)})))()`;
    check(!(await page.ev(openWin)), "1. the recap's journal did not pop open on the Claude login");
    if (playerPage) check(!(await page.evaluate(playerPage, openWin, 5000)), `1. nor on ${PLAYER}'s screen`);
  }

  // ---------- 2. the DM carries on ----------
  if (on(2) && entry) {
    await waitIdle();
    const log = logFrom(logAt);
    check(runId && log.includes(`opening (tutorial) ${runId}: the DM's prompt carries [The opening has just played to the table`) && log.includes(TEST_TEXT),
      "2. bridge.log shows the block in the DM's prompt, the words in it", log.split("\n").filter((l) => /opening/.test(l)).slice(-8));
    const st = await stateNow(0);
    const reply = st.history.filter((e) => e.role === "dm" && e.t > entry.t).at(0);
    check(!!reply, "2. the DM replied after the opening");
    if (reply) {
      info(`2. the reply (${((reply.t * 1000 - gone) / 1000).toFixed(1)} s after the opening ended):\n     ${reply.text.replace(/\n/g, "\n     ")}`);
      check(reply.t * 1000 >= gone - 1500, "2. it went out after the clip had ended", { reply: reply.t, gone: gone / 1000 });
      const v = judge(`At the start of a tabletop session the table has just heard this spoken summary of last session:\n"""${TEST_TEXT}"""\n\n` +
        `Then the GM wrote this reply:\n"""${reply.text}"""\n\nAnswer three lines exactly:\nRECAP: yes or no (does the reply retell last session's events again?)\n` +
        `QUESTION: yes or no (does it end by asking one named player character a question?)\nSCENE: yes or no (does it set the scene: where they are, the hour, what is around them?)`);
      if (v === null) fail("2. the judge ran");
      else {
        info(`2. the judge: ${v.replace(/\n/g, " | ")}`);
        check(/RECAP:\s*no/i.test(v), "2. it does not retell last session", v);
        check(/QUESTION:\s*yes/i.test(v), "2. it asks one named player one question", v);
        check(/SCENE:\s*yes/i.test(v), "2. it sets the scene", v);
      }
    }
  }

  // ---------- 3. once ----------
  if (on(3)) {
    await waitIdle();
    const at = logSize();
    await post("/ready", { op: "start", mode: MODE, reason: "the session starts", by: "build test" });
    await post("/ready", { op: "anyway", mode: MODE, by: "build test" });
    const seen = await until(async () => (await stateNow(999999)).opening, (o) => !!o, 6000, 300);
    check(!seen, "3. a second session-start check played nothing", seen);
    check(/opening \(tutorial\): nothing to play: the newest recap's opening has played already/.test(logFrom(at)), "3. bridge.log says why", logFrom(at).split("\n").filter((l) => /opening/.test(l)));
    await waitIdle();
    const r = await post("/opening", { mode: MODE, tell: false });
    check(r?.ok && r.opening?.recap === TEST_ID, "3. POST /opening plays it again", r);
    if (r?.ok) await until(async () => (await stateNow(999999)).opening, (o) => !o, 120000, 1000);
  }

  // ---------- 4. the theme ----------
  if (on(4)) {
    if (runId) await until(async () => (await stateNow(999999)).opening, (o) => !o, 120000, 1000);   // check 1's opening is over
    const lv = await levels();
    const trail = (lv?.score?.trail ?? []).join("\n");
    const own = libraryTheme();
    const named = (own ?? []).map((x) => (typeof x === "string" ? x : x?.title || x?.id || x?.find || "?"));
    if (own === null) fail("4. dm-kit/foundry/music-library.json reads");
    else if (!own.length) check(/opening op-\d+: no theme, silence/.test(trail), "4. with the library's slot empty: silence, and the score's trail says so", trail.split("\n").slice(-6));
    else {
      info(`4. the library names the opening's theme: ${named.join(", ")}`);
      const last = trail.split("\n").filter((l) => /opening op-\d+/.test(l)).pop() ?? "";
      check(/opening op-\d+$/.test(last), "4. the score took the library's track for the opening (its trail says so)", trail.split("\n").slice(-8));
    }
    const gm = table.gms.some((n) => n !== "Claude");
    if (gm) info("4. the Gamemaster login is in, so its window is the table's: the console read is the Claude login's");
    const errs = await page.ev("globalThis.__openingTest ?? null");
    check(Array.isArray(errs) && !errs.length, `4. no error from the opening or the score in the ${gm ? "Claude login's" : "table window's"} console`, errs);
    if (!THEME && !SOUND) info(`4. the sound half was not run: run with ${own?.length ? "--sound" : "--theme <video id>"} with the Gamemaster window open, and click once in it`);
    else if (!THEME && !own?.length) fail("4. --sound plays the library's own track, and the library names none (use --theme <video id>)");
    else {
      if ((await levels())?.locked) fail("4. sound is unlocked in the table's window (no click came: check 0 asked for it)");
      else {
        await waitIdle();
        const r = await post("/opening", THEME ? { mode: MODE, tell: false, tracks: [THEME] } : { mode: MODE, tell: false });
        if (THEME) check(r?.ok && r.opening?.tracks?.length === 1, "4. POST /opening with the test track", r);
        else check(r?.ok && !r.opening?.tracks, "4. POST /opening plays it again, with the library's track", r);
        const under = await until(levels, (x) => x?.score?.cur === "opening", 15000, 500);
        check(under?.score?.cur === "opening" && under.score.level === "story", "4. the track starts under the card, at a story cue's level", under?.score);
        const dip = await until(levels, (x) => typeof x?.voice === "number" && x.voice < 0.75, 30000, 300);
        check(typeof dip?.voice === "number" && dip.voice < 0.75, "4. it dips under the narrator's voice", dip);
        await until(async () => (await stateNow(999999)).opening, (o) => !o, 120000, 1000);
        const after = await until(levels, (x) => x?.score && x.score.cur !== "opening", 15000, 500);
        check(after?.score?.cur !== "opening" && /end the opening's theme \(the opening is over\)$/m.test((after?.score?.trail ?? []).join("\n")), "4. it ended with the opening (a 3 s fade)", after?.score);   // the trail's words (score.js end()); "(not on layer 1)" after them would mean other music had taken the layer
        const tr = after?.score?.trail ?? [];
        const from = tr.findLastIndex((x) => x.includes(`opening ${r?.opening?.id}`));
        const plays = from >= 0 ? tr.slice(from).find((x) => /the opening's theme plays "/.test(x)) : null;
        check(!!plays, `4. YouTube played it${plays ? `: ${plays.replace(/^\S+\s/, "")}` : ""}`, tr.slice(-8));
      }
    }
  }
} finally {
  // ---------- 6. the campaign is untouched; the sandbox put back ----------
  if (on(6)) {
    check(JSON.stringify(listing(CAMPAIGN_HANDOUTS)) === JSON.stringify(campaignBefore.files), "6. nothing under dm-kit/handouts/ changed");
    check(played("campaign") === campaignBefore.played, "6. the campaign state's \"opening_played\" is as it was", played("campaign"));
  }
  try { await waitIdle(4 * 60000); } catch {}
  if (!process.argv.includes("--keep")) {
    try {
      const rs = String(await page.ev(`(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })))()`, 180000));
      info(`sandbox reset: ${rs.split("\n").slice(0, 4).join(" | ")}`);
    } catch (e) { fail("6. the sandbox reset ran", String(e?.message ?? e)); }
    if (fs.existsSync(TEST_FILE)) { fs.rmSync(TEST_FILE); info(`the test's recap was still there: deleted ${path.relative(KIT, TEST_FILE)}`); }
    if (on(6)) {
      const j = await until(() => page.ev(`(() => !!game.journal.find((j) => j.name === ${JSON.stringify(TEST_TITLE)}))()`), (x) => x === false, 30000, 1000);
      check(j === false, "6. the reset took the test recap's journal away", j);
    }
  } else info(`--keep: ${path.relative(KIT, TEST_FILE)} and the sandbox stay as they are`);
  if (prevScene && !prevScene.sandbox) info(`the table is back on ${await activate(page, prevScene.id)}`);
  if (closePlayer) await closePlayer();
}
done();

// A brand-new headless Edge logged in as the player (as ../ready-check/test-ready-check.mjs does). {page, close}.
async function freshPlayer() {
  const id = table.party.find((p) => p.user === PLAYER)?.id ?? (await page.ev(`game.users.getName(${JSON.stringify(PLAYER)})?.id ?? null`));
  if (!id) throw new Error(`no user "${PLAYER}" in the world`);
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-opening-test-"));
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PLAYER_PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1280,800", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore", detached: false });
  const close = async () => {
    try {
      const v = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch {}
    try { child.kill(); } catch {}
    await sleep(2000);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
    info("the headless player browser is closed");
  };
  try {
    const pageAt = async (prefix) => {
      for (let i = 0; i < 60; i++) {
        try { const ps = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
        await sleep(1000);
      }
      throw new Error(`the headless Edge has no page at ${prefix}`);
    };
    const join = await pageAt(`${FOUNDRY}/join`);
    await sleep(2000);
    const joined = await page.evaluate(join, `(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
      const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
      if (!s) return "no join form at " + location.pathname;
      const o = [...s.options].find((o) => o.value === ${JSON.stringify(id)} || o.textContent.trim() === ${JSON.stringify(PLAYER)});
      if (!o) return "no ${PLAYER} on the join form";
      if (o.disabled) return "${PLAYER} is already logged in";
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })()`, 30000);
    if (joined !== "joining") throw new Error(joined);
    const p = await pageAt(`${FOUNDRY}/game`);
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) { ready = await page.evaluate(p, "!!globalThis.game?.ready", 5000).catch(() => false); if (!ready) await sleep(1000); }
    if (!ready) throw new Error(`${PLAYER} did not reach the game within 90 s`);
    await sleep(6000);
    return { page: p, close };
  } catch (e) { await close(); throw e; }
}
