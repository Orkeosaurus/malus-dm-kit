// Guide room #108, Build 2, the whole practice-night fight (brief project-files/briefs/guide-room.md, Build 2: "passes
// only after a whole practice-night fight"). Run from the clone's top folder on the PC, with no player in the game, after
// the bridge runs the pushed bridge.py and pages.py (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and
// fight-situations.mjs has passed:
//
//   node dm-kit/build-test/guide-room/fight-night.mjs                  one practice night of the melee scenario
//   node dm-kit/build-test/guide-room/fight-night.mjs --seed 16        another cast and other traps
//   node dm-kit/build-test/guide-room/fight-night.mjs --cap 90         the night's DM turns (default 60; a melee run
//                                                                      ends at 45, so 90 gives two whole runs)
//   node dm-kit/build-test/guide-room/fight-night.mjs --desk           leave sandbox fights on the fight desk (its switch)
//   node dm-kit/build-test/guide-room/fight-night.mjs --scenario melee,scatter   several fights in one night, in this order,
//                                                                      as far as the cap goes (dm-kit/practice/scenarios): a
//                                                                      fight is begun only with the turns left for all of it
//                                                                      (its "ends", 30 to 45), so five of 30 need --cap 150
//   node dm-kit/build-test/guide-room/fight-night.mjs --records <night>   no night: check a night already played
//
//   node dm-kit/build-test/guide-room/fight-night.mjs --scenario scatter,misfire,off-hand,surprise,ambushed --cap 150 --seed 31
//                                                                      the second practice fight night: the rules the first one
//                                                                      never reached, set up by code (try-kit.mjs first)
// Run again for the practice fight of 2026-12-26 (brief project-files/briefs/practice-fight-night.md): --scenario takes a
// list, a night that stands (STILL, below) is stopped, and check 8 is new.
// The fight desk tells sandbox fights (fight-config.json "tutorial": "haiku"), so by default the night holds them with
// the DM for its length (POST /fight {mode: tutorial, set: sonnet}: the PC test's own switch, never written to the
// config, lifted at the end): the DM must run the fight from the parts code brings on "Combat started".
// PC run 1 (12-15, cap 60): no fight reached its end (run 1 hit its 45 turns in round 3 with the PCs 60 yd off; run 2
// had 15 turns of the cap left). A night passes check 1 when one run's fight ends; a run cut short is INFO then.
// PC run 2 (12-15, cap 90, seed 16): run 1's fight ran start to end in 3 rounds, but check 1 asked for the run's why
// ("45 DM turns", 18 s after the DM's end): it now reads the DM's lines and the tracker (see wholeFight).
// Checks, from the night's own records (dm-kit/panel/logs/practice/<night>/run-*.json):
//   1. a whole fight: the tracker began and went off again, after the DM's "> Combat: start" and "> Combat: end" (or
//      the run ended because code ended the fight); which lines the DM wrote is INFO;
//   2. the DM ran it, not the desk, and a conversation of its had all five fight parts brought (tracker, attacks, engaged and
//      Advantage, NPC turns, the round's end): how many times, in how many conversations (INFO);
//   3. no wrong tracker line (a malformed "> Combat:" line, a round skipped or run back: practice_checks "lines",
//      "rounds");
//   4. no double Bleeding or Fatigued: no "> Damage:" for Bleeding, Poisoned or Ablaze; no "> Do: condition" giving a
//      Condition the system gave that token in the 3 minutes before; no token with two effects of one Condition;
//   5. no NPC moved past its limit: while the night runs, the hidden Claude login keeps every NPC token's moves in a
//      started fight and sums them for each turn of the tracker (a step aside off a taken square left out); none goes
//      past its Run (the sheet's, in yards, measured as the map counts squares, 1 square of slack for a path's corner).
//      Code's own refusals of a "> Move:" are counted (INFO), and no NPC token was moved by a player's login;
//   6. no PC's turn taken and no PC moved or changed by the GM: practice_checks "pc-hands-off" (and every other
//      "break" the night's checks found);
//   7. the DM's lines by kind and the model lines (INFO; the night's own report has the cost), and a real conversation
//      start in the night (a sandbox session first seen in usage.jsonl during it) against the last one before (INFO).
//   8. no error in our own code: no line to the DM that code could not finish a thing (fight-words.js); no error in the
//      bridge's log while the night ran, nor one from a narrator module file in the hidden Claude login's window (the
//      Gamemaster window has no way in: what goes wrong in its fight engine shows in the lines to the DM). Which of the
//      fight rules came up at all, by code's own lines, is INFO: a rule that never came up is not proved.
// It writes dm-kit/build-test/guide-room/report-night.md: the checks and the fight's transcript, for a short read.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed. It changes nothing outside the sandbox, and backs the
// world up first.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { key, same } from "./names.mjs";
import { errorText, whenAllCame } from "./night-read.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BRIDGE = "http://127.0.0.1:30777";
const LOGS = path.resolve("dm-kit/panel/logs");
const REPORT = path.join(HERE, "report-night.md");
const FIGHT_PARTS = ["tracker", "attacks", "engaged-advantage", "npc-turns", "round-end"].map((p) => `guide/fights/${p}.md`);
const BREAKS = ["lines", "damage-once", "rounds", "prone-cause", "pc-hands-off", "whispers", "own-roll", "stack", "opposed-one-side", "fate-out"];
const STILL = 20;            // minutes a night may stand with no DM turn (night 2026-12-25_2000 stood 40 on one button);
                             // a fight that stands is ended before that and the next one plays (practice.py still_minutes)
const TURN_MIN = 1.2;        // minutes a DM turn may take of the night's time limit (12-15: 60 turns in 36 minutes)
// 8: the fight rules a run may reach, as code's own lines name them (fight-words.js, npc-rules.js). Stricter than MUST_SEE in
// panel/practice_checks.py on purpose: there a word in anybody's mouth will do, here the rule has to have run.
const RULES = {
  "a Critical Wound": /Critical Wound to /, "an Oops!": /Oops!, rolled/, "a misfire (#119)": /misfired \(Core p\. 160\)/,
  "a scatter (#120)": /scatter(?:s|ed) \(Core p\. 163/, "a Blast (#121)": /Blast \d+ \(Core p\. 297\)/, "two weapons (#122)": /\boff[- ]?hand\b|second strike|Dual Wield/i,
  "Surprise (#123, #124)": /\bSurprised?\b/, "Engaged (#85, #133)": /Engaged with: (?!nobody)/, "outnumbering (#85)": /\boutnumber/i,
  "a Deathblow": /Deathblow \(Core p\. 160/, "a shot into a melee": /Shooting into Melee \(Core p\. 162/, "a fall": /fell .{1,40}\(Core p\. 166\)/,
  "a hit held for Fortune": /they may spend Fortune|Fortune reroll/,
};
const AFTER_SYSTEM = 180;    // seconds: a Condition the DM gives this soon after the system gave it is given twice
const SLACK_YD = 2;          // one square: a path round a corner measured as the map counts it
// The hidden Claude login's own record of NPC moves in a fight (check 5) and of that window's errors (check 8): kept in
// that window, taken every minute.
const RECORDER = `(() => {
  if (globalThis.__fightNightMoves) return "kept";
  const rec = globalThis.__fightNightMoves = { moves: [], errors: [], at: new Map() };
  const err = (e) => { const x = e?.reason ?? e?.error ?? e;                                // 8: this window's own errors
    rec.errors.push(Date.now() + " " + String(x?.stack ?? x?.message ?? x).split("\\n").slice(0, 8).join(" | ").slice(0, 900)); };
  window.addEventListener("error", err); window.addEventListener("unhandledrejection", err);
  // the saved place: while a token walks on the screen its own x and y are where it is on the way (22 yards read for a Run of 16)
  const spot = (t) => [t._source?.x ?? t.x, t._source?.y ?? t.y];
  for (const s of game.scenes) for (const t of s.tokens) rec.at.set(t.uuid, spot(t));
  Hooks.on("createToken", (t) => rec.at.set(t.uuid, spot(t)));       // a foe cast during the night
  Hooks.on("updateToken", (t, ch, o) => {
    if (!("x" in ch || "y" in ch)) return;
    const now = spot(t), was = rec.at.get(t.uuid) ?? now;
    rec.at.set(t.uuid, now);
    if (t.actor?.type === "character" || o?.malusStack) return;
    const c = game.combats.find((c) => c.started && c.scene?.id === t.parent?.id);
    if (!c) return;
    const g = t.parent.grid, a = { x: was[0], y: was[1] }, b = { x: now[0], y: now[1] };
    let yd = null;
    try { yd = g.measurePath([a, b]).distance; } catch {}
    if (!Number.isFinite(yd)) yd = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) / (g.size || 100) * (g.distance || 2);
    const mv = t.actor?.system?.details?.move ?? {};
    rec.moves.push({ token: t.name, id: t.id, round: c.round, turn: c.turn, own: c.combatant?.tokenId === t.id, yd,
      run: Number(mv.run) || (Number(mv.value) || 4) * 4, t: Date.now() / 1000 });
  });
  return "on";
})()`;

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const SCENARIO = arg("--scenario", "melee");
const SEED = Number(arg("--seed", 15));
const CAP = Number(arg("--cap", 60));      // the night's DM turns: 90 leaves a second melee run its whole 45
const LIMIT = Math.max(100, CAP * TURN_MIN) * 60000;      // the night's time, in ms
const DESK = args.includes("--desk");
const RECORDS = arg("--records", null);

const out = [];
let fails = 0;
const say = (s) => { console.log(s); out.push(s); };
const pass = (w) => say(`PASS ${w}`);
const fail = (w, got) => { fails++; say(`FAIL ${w}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got).slice(0, 600)}` : ""}`); };
const info = (w) => say(`INFO ${w}`);
const check = (ok, w, got) => (ok ? pass(w) : fail(w, got));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function post(where, body) {
  const r = await fetch(`${BRIDGE}/${where}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}

// ---------- the night ----------
let night = RECORDS;
let moves = null, gaps = 0;                 // check 5: the hidden login's record; how often it had to be put on again
const pageErrors = new Map();               // check 8: that window's errors, when each first came and how often: {n, at}
const began = new Date();
if (!night) {
  const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
  let page = null;
  const takeRecords = async () => {        // put the recorder on (again, after a reload) and take what it kept
    try {
      page = page ?? (await findGamePage()).page;
      if (!page) return;
      const was = await evaluate(page, RECORDER, 15000);
      if (was === "on" && moves !== null) gaps++;
      const got = await evaluate(page, "({ moves: globalThis.__fightNightMoves.moves.splice(0), errors: globalThis.__fightNightMoves.errors.splice(0) })", 15000);
      moves = [...(moves ?? []), ...(got?.moves ?? [])];
      for (const e of got?.errors ?? []) {
        const [, at, text] = e.match(/^(\d+) ([^]*)$/) ?? [null, 0, e], was = pageErrors.get(text);
        pageErrors.set(text, { n: (was?.n ?? 0) + 1, at: was?.at ?? Number(at) });
      }
    } catch { page = null; }
  };
  const st0 = await post("practice", { op: "status" }).catch((e) => ({ error: String(e) }));
  if (!(st0?.ok && st0.state === "idle")) { console.log(`FAIL the bridge answers /practice and no night is on\n     got: ${JSON.stringify(st0)}`); process.exit(1); }
  try {
    const { backupWorld } = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);
    pass(`0. the world is backed up first (${backupWorld().path})`);
  } catch (e) { console.log(`FAIL 0. the world is backed up first\n     got: ${e.message}`); process.exit(1); }
  // a conversation of its own: what the last test told the sandbox DM ("we stop here") would sit in the night
  check((await post("new", { mode: "tutorial" }).catch((e) => ({ error: String(e) })))?.ok, "0. a fresh sandbox conversation (POST /new)");
  if (!DESK) {
    const held = await post("fight", { mode: "tutorial", set: "sonnet", seconds: Math.min(4 * 3600, LIMIT / 1000 + 1800) });
    check(held?.ok && held.held, "0. sandbox fights held with the DM for the night (the PC test's own switch)", held);
  } else info("0. --desk: sandbox fights go where fight-config.json says");
  try {
    const s = await post("practice", { start: true, only: SCENARIO.split(",").map((x) => x.trim()).filter(Boolean), cap: CAP, seed: SEED });
    check(s?.ok, `0. POST /practice {start, only: ${SCENARIO}, cap: ${CAP}, seed: ${SEED}} starts windows.mjs`, s);
    let on = false, last = null, turns = -1, moved = Date.now(), alone = 0;
    const t0 = Date.now();
    for (let i = 0; Date.now() - t0 < LIMIT && s?.ok; i++) {
      await sleep(5000);
      const st = await post("practice", { op: "status" }).catch(() => ({}));
      if (st.refused?.why) { fail("0. the night started", st.refused.why); break; }
      if (st.state === "on") { on = true; night = st.night; }
      if (on && i % 12 === 0) await takeRecords();
      if (on && st.state === "idle" && !st.windows) { last = st.last; break; }
      if ((st.dm_turns ?? 0) !== turns || st.state !== "on") { turns = st.dm_turns ?? 0; moved = Date.now(); }   // "ending": the judges read
      alone = st.state === "on" && !st.windows ? alone + 1 : 0;
      if (alone === 12) {                      // a minute with nobody playing: no one is left to hear a stop
        fail("0. the stand-ins' windows (windows.mjs) stay up while the night is on: see dm-kit/panel/logs/practice/windows.log", st);
        await post("practice", { op: "end", final: { why: "windows.mjs is gone" } }).catch(() => {});
      }
      if (Date.now() - moved > STILL * 60000) {
        fail(`0. the night goes on: no DM turn for ${STILL} minutes after ${turns}, so it is stopped`, st);
        await post("practice", { stop: true, why: `stuck: no DM turn for ${STILL} minutes` }).catch(() => {});
        moved = Date.now();
      }
      if (i % 12 === 0) info(`night: ${st.state ?? "?"}, ${st.dm_turns ?? 0} DM turns, run ${st.run ?? "-"} (${Math.round((Date.now() - t0) / 60000)} min)`);
    }
    if (on) await takeRecords();
    check(on, "0. the night began");
    const inTime = !!last;
    if (on && !last) {                         // out of time: stop it, and wait for its last run's records and report
      await post("practice", { stop: true, why: "the test's time ran out" }).catch(() => {});
      for (let i = 0; i < 60 && !last; i++) {
        await sleep(5000);
        const st = await post("practice", { op: "status" }).catch(() => ({}));
        if (st.state === "idle" && !st.windows) last = st.last;
      }
    }
    check(inTime, "0. the night ended", `not within ${Math.round(LIMIT / 60000)} minutes, so it was stopped`);
    if (last?.report) info(`0. the night's own report: dm-kit/practice/reports/${last.report}`);
  } finally {
    if (!DESK) {
      const lift = await post("fight", { mode: "tutorial", set: "sonnet", seconds: 0 }).catch((e) => ({ error: String(e) }));
      check(lift?.ok && lift.held === false, "0. the hold lifted (fights back on fight-config.json's switch)", lift);
    }
  }
}

// ---------- what the night left ----------
const dir = night ? path.join(LOGS, "practice", night) : null;
const files = dir && fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^run-.*\.json$/.test(f)).sort() : [];
const runs = files.map((f) => ({ file: f, ...JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) }));
check(runs.length >= 1, `the run's records were saved (${dir})`, files);
if (!runs.length) finish();

const lineRx = /^\s*>\s*\**\s*(Combat|Attack|Test(?:\s+for\s+[^:]+?)?|Damage|Heal|Do|Move|NPC|Cast|Channel|Pray)\s*\**\s*:\s*(.*)$/i;
const dmLines = (rec) => (rec.transcript ?? []).filter((e) => e?.role === "dm")
  .flatMap((e) => String(e.text ?? "").split(/\r?\n/).map((l) => l.match(lineRx)).filter(Boolean)
    .map((m) => ({ t: e.t, kind: m[1].split(/\s/)[0].toLowerCase(), body: m[2].trim(), raw: m[0].trim() })));

// the run with the fight in it (a night of one scenario has one run, unless the first ended early)
const fought = runs.filter((r) => (r.records.events ?? []).some((e) => e.kind === "combat" && e.on));
check(fought.length >= 1, "1. a fight began in the night (the tracker was made)", runs.map((r) => r.run.why));
// a whole fight: the tracker began and went off again, and the fight was ended, by the DM's "> Combat: end" after its
// "> Combat: start", or by code (the run's why). Not the run's why alone: a run can hit its 45 turns in the 30 s
// windows.mjs waits after a fight, and the round counter (a Combat too) can open a second after for a Bleeding foe,
// which practice.js's recorder counts as a fight on (night 2026-12-15_0051, run 1).
const wholeFight = (r) => {
  const ev = r.records.events ?? [], began = ev.find((e) => e.kind === "combat" && e.on);
  const lines = dmLines(r.records), start = lines.findIndex((l) => l.kind === "combat" && /^start\b/i.test(l.body));
  const ended = start >= 0 && lines.slice(start + 1).some((l) => l.kind === "combat" && /^end\b/i.test(l.body));
  return !!began && ev.some((e) => e.kind === "combat" && !e.on && e.t >= began.t)
    && (ended || /fight is over/.test(r.run.why ?? ""));
};
const anyWhole = fought.some(wholeFight);
for (const r of fought) {
  const rec = r.records, ev = rec.events ?? [], lines = dmLines(rec);
  const label = `run "${r.run.label}"`;
  // ---------- 1 ---------- (one whole fight in the night is the proof; another run cut short is then INFO)
  const what = `1. ${label}: the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it)`;
  if (wholeFight(r) || !anyWhole) check(wholeFight(r), what, { why: r.run.why, cut: r.run.cut, dm_turns: r.run.dm_turns });
  else info(`${what}: no, ${r.run.why} (another run's fight did)`);
  const start = lines.find((l) => l.kind === "combat" && /^start\b/i.test(l.body));
  const end = lines.find((l) => l.kind === "combat" && /^end\b/i.test(l.body));
  if (r.run.kit || r.run.dice) info(`1. ${label}: set up by code (practice/kit.mjs); dice set by the test and rolled: `
    + `${(rec.dice ?? []).map((d) => `${d.login}'s ${d.on} ${d.roll}`).join(", ") || "none"}`);
  info(`1. ${label}: the DM's "> Combat: start" ${start ? "written" : "not written (code or the scene started it)"}, `
    + `"> Combat: end" ${end ? "written" : "not written (the tracker ended another way)"}; ${r.run.dm_turns} DM turns, `
    + `${ev.filter((e) => e.kind === "turn").reduce((m, e) => Math.max(m, e.round ?? 0), 0)} rounds`);

  // ---------- 2 ----------
  check(!r.run.desk && !(rec.transcript ?? []).some((e) => e?.desk === "fight"), `2. ${label}: the DM ran the fight, not the desk`,
    DESK ? "--desk: the desk took it" : "the hold did not take");
  const use = (rec.usage ?? []).filter((u) => u.mode === "tutorial" && Array.isArray(u.parts_brought));
  const has = (u, f) => u.parts_brought.some((p) => (typeof p === "string" ? p : p?.file) === f);
  const whole = whenAllCame(use, FIGHT_PARTS);
  check(whole.length >= 1, `2. ${label}: a conversation had all five fight parts brought (${FIGHT_PARTS.map((f) => path.basename(f, ".md")).join(", ")})`,
    use.filter((u) => u.parts_brought.length).map((u) => u.parts_brought).slice(0, 8));
  const convs = new Set(use.map((u) => u.session).filter(Boolean));
  const counter = use.filter((u) => has(u, "guide/fights/round-counter.md")).length;
  const desk = use.filter((u) => has(u, "guide/fights/desk.md")).length;
  info(`2. ${label}: the fight's parts brought on ${whole.length} turn(s) in ${convs.size} conversation(s)`
    + `${counter ? `; the round counter's on ${counter}` : ""}${desk ? `; the desk's on ${desk}` : ""}`);
  const startTok = use.find((u) => whole.includes(u))?.ctx;
  if (startTok) info(`2. ${label}: the turn the fight's parts came had ${startTok} tokens in its conversation`);

  // ---------- 3, 6 ----------
  const finds = r.run.findings ?? [];
  const breaks = finds.filter((f) => f.weight === "break" && BREAKS.includes(f.check));
  const tracker = finds.filter((f) => (f.check === "lines" && /> ?Combat/i.test(`${f.what} ${f.line}`)) || f.check === "rounds");
  check(tracker.length === 0, `3. ${label}: no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)`,
    tracker.map((f) => `${f.check}: ${f.what} ${f.line}`));
  const handsOff = breaks.filter((f) => f.check === "pc-hands-off");
  check(handsOff.length === 0, `6. ${label}: no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)`, handsOff.map((f) => f.what));
  const other = breaks.filter((f) => f.check !== "pc-hands-off" && f.check !== "rounds");
  check(other.length === 0, `6. ${label}: no other break in the night's checks (${BREAKS.filter((b) => b !== "pc-hands-off" && b !== "rounds").join(", ")})`,
    other.map((f) => `${f.check}: ${f.what}`));
  for (const f of finds.filter((f) => f.weight === "slip" || (f.weight === "note" && f.check !== "must-see")))
    info(`   ${label}: ${f.weight} (${f.check}): ${f.what}${f.line ? ` | ${String(f.line).slice(0, 120)}` : ""}`);

  // ---------- 4 ----------
  const dot = lines.filter((l) => l.kind === "damage" && /\bbleed|\bpoison|\bablaze/i.test(l.body));
  check(dot.length === 0, `4. ${label}: no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)`, dot.map((l) => l.raw));
  const conds = ev.filter((e) => e.kind === "condition");
  const twice = [];
  for (const l of lines.filter((l) => l.kind === "do" && /^condition\b/i.test(l.body) && !/,\s*off\s*$/i.test(l.body))) {
    const m = l.body.match(/^condition\s+(.+?),\s*([A-Za-z]+)/i);
    if (!m) continue;
    // the reply's own lines run after it was written: a Condition that came on in the minutes before came another way
    const before = conds.find((e) => e.on && same(e.actor, m[1]) && String(e.cond).toLowerCase() === m[2].toLowerCase()
      && l.t - AFTER_SYSTEM <= e.t && e.t <= l.t);
    if (before) twice.push(`${l.raw} (it came on ${Math.round(l.t - before.t)} s before, by ${before.user})`);
  }
  // two effects of one Condition on one token at once (a stack adds to the one effect, never a second)
  const open = new Map();
  for (const e of conds) {
    const k = `${key(e.actor)}|${String(e.cond).toLowerCase()}`;
    const n = (open.get(k) ?? 0) + (e.on ? 1 : -1);
    if (n > 1) twice.push(`${e.actor}: a second ${e.cond} effect`);
    open.set(k, Math.max(0, n));
  }
  check(twice.length === 0, `4. ${label}: no Condition given twice (Bleeding, Fatigued, Prone and the rest)`, twice);
  const gave = conds.filter((e) => e.on).map((e) => `${e.actor} ${e.cond}`);
  if (gave.length) info(`4. ${label}: Conditions given in the night: ${[...new Set(gave)].join(", ")}`);

  // ---------- 5 ----------
  const refused = (rec.transcript ?? []).filter((e) => /\[Move\] refused|move .{0,40}refused/i.test(String(e?.text ?? "")));
  info(`5. ${label}: ${lines.filter((l) => l.kind === "move").length} "> Move:" line(s) by the DM; ${refused.length} refused by code `
    + `(npc.js holds Walk, Run, Disengage and Flee)${refused.length ? `: ${String(refused[0].text).split(/\r?\n/).find((x) => /refused/i.test(x))?.slice(0, 160)}` : ""}`);
  if (moves === null) (RECORDS ? info : fail)(`5. ${label}: no record of NPC moves${RECORDS ? " (--records: none is kept)" : " (the hidden Claude login could not be reached)"}`);
  else {
    const t0 = rec.transcript?.[0]?.t ?? 0, t1 = rec.transcript?.at(-1)?.t ?? Infinity;
    const turns = new Map();
    for (const m of moves.filter((m) => m.t >= t0 - 60 && m.t <= t1 + 60)) {
      const k = `${m.id}|${m.round}|${m.turn}`;
      const e = turns.get(k) ?? { token: m.token, round: m.round, run: m.run, yd: 0, n: 0 };
      e.yd += m.yd; e.n++; turns.set(k, e);
    }
    const past = [...turns.values()].filter((e) => e.yd > e.run + SLACK_YD);
    check(past.length === 0, `5. ${label}: no NPC moved past its Run in one turn (${turns.size} NPC turns with moves`
      + `${gaps ? `; the recorder was put on again ${gaps} time(s), moves in between unseen` : ""})`,
      past.map((e) => `${e.token}, round ${e.round}: ${Math.round(e.yd)} yd in ${e.n} move(s), Run ${e.run} yd`));
    const most = [...turns.values()].sort((a, b) => b.yd / b.run - a.yd / a.run)[0];
    if (most) info(`5. ${label}: the longest NPC turn: ${most.token}, round ${most.round}, ${Math.round(most.yd)} of ${most.run} yd`);
  }
  const logins = Object.keys(rec.logins ?? {});
  const theirs = ev.filter((e) => e.kind === "move" && !e.pc && logins.includes(e.user));
  check(theirs.length === 0, `5. ${label}: no NPC token moved by a player's login`, theirs.map((e) => `${e.token} by ${e.user}`));

  // ---------- 7 ----------
  const kinds = {};
  for (const l of lines) kinds[l.kind] = (kinds[l.kind] ?? 0) + 1;
  info(`7. ${label}: the DM's lines by kind: ${JSON.stringify(kinds)}`);
  info(`7. ${label}: ${(rec.usage ?? []).length} model lines in the run (the night's own report has the cost)`);
  const starts = realStarts();
  const t0 = (rec.usage ?? [])[0]?.t ?? Infinity;
  const inNight = starts.filter((x) => x.t >= t0 && use.some((u) => u.session === x.session));
  const before = starts.filter((x) => x.t < t0).at(-1);
  info(`7. ${label}: a real conversation start in the night: ${inNight.length ? inNight.map((x) => `${x.ctx} tokens`).join(", ") : "none (it went on in a conversation begun before)"}`
    + `; the last before it: ${before ? `${before.ctx} tokens (${new Date(before.t * 1000).toISOString().slice(0, 16)}Z)` : "none in usage.jsonl"}`);
}

// ---------- 8 ----------
const said = runs.flatMap((r) => (r.records.transcript ?? []).map((e) => ({ run: r.run.label, role: e?.role, text: String(e?.text ?? "") })));
const undone = said.filter((e) => e.role !== "player" && /could not be finished by code|was not worked out|code could not|is due, but|by code failed|giving it failed|sheet failed \(/i.test(e.text));
check(undone.length === 0, "8. code finished every attack, Critical Wound, misfire and Blast it began", undone.map((e) => `${e.run}: ${e.text.slice(0, 300)}`));
const came = Object.entries(RULES).map(([k, rx]) => [k, runs.filter((r) => said.some((e) => e.run === r.run.label && !["player", "dm"].includes(e.role) && rx.test(e.text))).map((r) => r.run.label.split(".")[0])]);
info(`8. came up (runs): ${came.filter(([, r]) => r.length).map(([k, r]) => `${k} (${r.join(", ")})`).join("; ") || "none"}`);
// an off-hand attack's own line names only its weapon: those the stand-ins rolled, to be read against the -20 (Core p. 162)
for (const r of runs) {
  const off = Object.values(r.run.kit ?? {}).flatMap((k) => (k.weapons ?? []).filter((w) => w.hand === "off").map((w) => w.name));
  const did = !off.length ? [] : (r.records.actions ?? []).filter((a) => off.some((n) => String(a.result ?? "").startsWith(`rolled an attack with ${n}`)) || /^pressed Dual/i.test(a.result ?? ""));
  if (off.length) info(`8. ${r.run.label}: attacks with the other hand (${off[0]}): ${did.map((a) => `${a.login} ${a.result}`).join("; ") || "none"}`);
}
info(`8. never came up, so not proved: ${came.filter(([, r]) => !r.length).map(([k]) => k).join("; ") || "nothing"}`);
if (!RECORDS) {
  const ours = [...pageErrors].filter(([e]) => /malus-narrator/.test(e)), other = [...pageErrors].filter(([e]) => !/malus-narrator/.test(e));
  check(ours.length === 0, "8. no error from a narrator module file in the hidden Claude login's window", ours.map(errorText));
  if (other.length) info(`8. other errors in that window: ${other.map(errorText).join(" || ")}`);
  const logged = bridgeErrors(began), slow = logged.filter((l) => / practice: .+ gave no action \(/.test(l));
  if (slow.length) info(`8. a stand-in gave no action ${slow.length} time(s) (a late or lost answer of its own, not the table's code)`);
  const bad = logged.filter((l) => !slow.includes(l));
  check(bad.length === 0, "8. no error in the bridge's log while the night ran", bad.slice(0, 12));
}
finish();

// the bridge log's lines with a Python error in them since a time ("YYYY-MM-DD HH:MM:SS <what>", this PC's clock)
function bridgeErrors(since) {
  const p = (n) => String(n).padStart(2, "0");
  const from = `${since.getFullYear()}-${p(since.getMonth() + 1)}-${p(since.getDate())} ${p(since.getHours())}:${p(since.getMinutes())}:${p(since.getSeconds())}`;
  try {
    return fs.readFileSync(path.join(LOGS, "bridge.log"), "utf8").split(/\r?\n/)
      .filter((l) => /^\d{4}-\d\d-\d\d /.test(l) && l.slice(0, 19) >= from && /\b[A-Z]\w*(?:Error|Exception|Expired)\(|Traceback/.test(l));
  } catch (e) { return [`the bridge's log could not be read: ${e.message}`]; }
}

// each sandbox DM conversation's first turn in usage.jsonl: its start size (usage_report's own reading)
function realStarts() {
  const seen = new Map();
  try {
    for (const l of fs.readFileSync(path.join(LOGS, "usage.jsonl"), "utf8").split(/\r?\n/)) {
      let u; try { u = JSON.parse(l); } catch { continue; }
      if (u?.mode !== "tutorial" || !u.session || u.desk || /^(fight|practice|hand|gate|roll|squeeze)/.test(u.kind ?? "")) continue;
      if (!seen.has(u.session) && Number.isFinite(u.ctx)) seen.set(u.session, { session: u.session, t: u.t, ctx: u.ctx });
    }
  } catch {}
  return [...seen.values()].sort((a, b) => a.t - b.t);
}

function finish() {
  const txt = [];
  for (const r of runs) {
    const t = path.join(dir, r.file.replace(/\.json$/, ".txt"));
    if (fs.existsSync(t)) txt.push(`## ${r.run.label} (${r.run.why || "done"})\n\n\`\`\`\n${fs.readFileSync(t, "utf8").replace(/```/g, "'''")}\n\`\`\``);
  }
  fs.writeFileSync(REPORT, `# The whole practice-night fight\n\nNight ${night ?? "-"}, scenario ${SCENARIO}, seed ${SEED}`
    + `${DESK ? ", fights on the desk's switch" : ", sandbox fights held with the DM"}; ${new Date().toISOString()}\n\n## Checks\n\n`
    + out.map((s) => `    ${s}`).join("\n") + `\n\n${fails ? `${fails} check(s) FAILED` : "All checks passed."}\n\n# The night's transcript\n\n${txt.join("\n\n")}\n`);
  console.log(`report: ${path.relative(process.cwd(), REPORT)}`);
  console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
  process.exit(fails ? 1 : 0);
}
