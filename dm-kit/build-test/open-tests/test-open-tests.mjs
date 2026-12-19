// The 12-18 practice slips (issue #116, brief project-files/briefs/practice-slips-dec18.md, "How to check it worked",
// PC steps 1 to 6): a called test keeps its gold button through a reply to another player, a practice move is read once
// it has landed, and a practice night shows both. Run from the clone's top folder with no player in the game, after
// the push is in, every GM window reloaded (reload-gm.mjs) and the bridge restarted
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/open-tests/test-open-tests.mjs            checks 0 to 5 in the sandbox, then the sandbox reset
//   node dm-kit/build-test/open-tests/test-open-tests.mjs --keep     the same, without the reset at the end
//   node dm-kit/build-test/open-tests/test-open-tests.mjs --night    check 6: one practice night (session, cap 40,
//                                                                    seed 7; Dustin's Gamemaster window in), then its
//                                                                    records and report read
//   node dm-kit/build-test/open-tests/test-open-tests.mjs --records <night>   check 6 on a night already played
// Checks 0 to 5 need what ../tests-by-code/test-tests-b2.mjs needs: Foundry up with the Malus world and the test
// sandbox, the hidden Claude login (Edge, CDP 9333), the DM bridge, and the sandbox copy's player login without a
// password (logged in from a brand-new headless Edge: the "player's window"). No DM turn: the DM's replies are fed to the
// player's panel (MalusOffers.feed), the table's window keeps its lines (MalusTests.ask "quiet") and the player's window
// keeps its rolls (globalThis.MalusRollsDry). The copy's moves are made in its player's window by practice.js's own act().
//   0. the player's window runs the pushed panel (MalusOffers.openTests) and practice.js; the table's runs tests.js
//   1. "> Test for <PC>: Cool, Challenging, against Test Bandit's Cool", then a reply to another player with no test:
//      the Cool button is still there, and a roll of it would go to the bridge as asked (offer.asked)
//   2. the PC rolls Cool from the sheet: code rolls the Bandit's side, the table sends one roll with the Opposed Test
//   3. a newer test for the PC replaces the carried one; an "Attack on" line is never carried; a fight made on the
//      tracker ends a carried test
//   4. moves of 6 yards each way from the player's window: each word ("moved", "moved N of M yards, then stopped",
//      "refused: ...") agrees with where the token stands after it; never "the move did not happen" for a move that landed
//   5. read only (INFO): the bridge's digest lines on the copy and the token's square in Foundry (the 2232 mismatch)
//   6. --night: no stand-in roll of a test the DM called went without its button (flagged unasked); every recorded move
//      of a stand-in's PC was told "moved" to its stand-in and is a PLAYER'S HAND line for the judge; the judge answered
//      before_roll; the report's owed table has item 116
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const OPEN = /openTests: "([^"]+)"/.exec(fs.readFileSync(path.join(MODULE, "panel.js"), "utf8"))?.[1] ?? null;
const PRACTICE = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODULE, "practice-engine.js"), "utf8"))?.[1] ?? null;
const TESTS = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODULE, "tests.js"), "utf8"))?.[1] ?? null;
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const KEEP = process.argv.includes("--keep");
const NIGHT = process.argv.includes("--night");
const RECORDS = arg("--records");
const BRIDGE = "http://127.0.0.1:30777";
const LOGS = path.resolve("dm-kit/panel/logs");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9341;
const j = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };

async function bridge(p, body) {
  const r = await fetch(BRIDGE + p, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}

if (NIGHT || RECORDS) {
  // ---------- 6. a practice night ----------
  // its own helpers: fight-lib.mjs needs the hidden Claude login at import, and a --records run needs no Foundry
  let fails = 0;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : j(got)}` : ""}`); };
  const info = (what) => console.log(`INFO ${what}`);
  const check = (ok, what, got) => (ok ? console.log(`PASS ${what}`) : fail(what, got));
  const finish = () => { console.log(fails ? `${fails} check(s) FAILED` : "all checks passed"); process.exit(fails ? 1 : 0); };
  let night = RECORDS, last = null;
  if (!night) {
    const st0 = await bridge("/practice", { op: "status" }).catch((e) => ({ error: String(e) }));
    if (!(st0?.ok && st0.state === "idle")) { console.log(`FAIL the bridge answers /practice and no night is on\n     got: ${j(st0)}`); process.exit(1); }
    const s = await bridge("/practice", { start: true, only: ["session"], cap: 40, seed: 7 });
    check(s?.ok, "6. POST /practice {start, only: session, cap: 40, seed: 7} starts windows.mjs", s);
    let on = false;
    const t0 = Date.now();
    for (let i = 0; i < 12 * 100 && s?.ok; i++) {       // up to 100 minutes
      await sleep(5000);
      const st = await bridge("/practice", { op: "status" }).catch(() => ({}));
      if (st.refused?.why) { fail("6. the night started", st.refused.why); break; }
      if (st.state === "on") { on = true; night = st.night; }
      if (on && st.state === "idle" && !st.windows) { last = st.last; break; }
      if (i % 12 === 0) info(`night: ${st.state ?? "?"}, ${st.dm_turns ?? 0} DM turns, run ${st.run ?? "-"} (${Math.round((Date.now() - t0) / 60000)} min)`);
    }
    check(on, "6. the night began");
    check(!!last, "6. the night ended", last);
  }
  const dir = night ? path.join(LOGS, "practice", night) : null;
  check(!!dir && fs.existsSync(dir), `6. the night's records are there (${dir})`);
  if (!dir || !fs.existsSync(dir)) finish();
  // the night read by the panel's own Python (practice.py, practice_checks.py): numbers and short lines only
  const py = `
import sys, os, json, glob
sys.path.insert(0, os.path.join("dm-kit", "panel"))
import practice as P, practice_checks as PC
d = sys.argv[1]
out = {"runs": 0, "called_unasked": [], "moves": 0, "told_moved": 0, "not_told": [], "hands": 0, "landed_late": 0, "judge": []}
for f in sorted(glob.glob(os.path.join(d, "run-*.json"))):
    rec = (json.load(open(f, encoding="utf-8")).get("records") or {})
    out["runs"] += 1
    logins = set((rec.get("logins") or {}).keys())
    acts = rec.get("actions") or []
    for a in acts:
        act = a.get("action") or {}
        if act.get("roll") and act.get("unasked") and PC.called_test(rec, a):
            out["called_unasked"].append(f"{a.get('pc')}: {act.get('roll')}")
    for e in rec.get("events") or []:
        if e.get("kind") != "move" or not e.get("pc") or e.get("gm") or e.get("user") not in logins:
            continue
        out["moves"] += 1
        told = [a for a in acts if a.get("login") == e.get("user") and "move" in (a.get("action") or {})
                and isinstance(a.get("t"), (int, float)) and abs(a["t"] - e["t"]) <= P.LANDED_S]
        if any(str(a.get("result") or "").startswith("moved") for a in told):
            out["told_moved"] += 1
        else:
            out["not_told"].append(f"{e.get('token')} at {e.get('t')}: {[a.get('result') for a in told]}")
    text = P.transcript_text(rec.get("transcript"), acts, rec.get("events"))
    out["hands"] += sum(1 for l in text.splitlines() if "PLAYER'S HAND" in l and "token" in l)
    out["landed_late"] += text.count("(it landed after the check)")
for f in sorted(glob.glob(os.path.join(d, "judge-*.json"))):
    out["judge"].append(json.load(open(f, encoding="utf-8")).get("before_roll"))
print(json.dumps(out))
`;
  let got = null;
  try { got = JSON.parse(execFileSync("python", ["-c", py, dir], { encoding: "utf8" }).trim().split("\n").at(-1)); }
  catch (e) { fail("6. the night's records were read by practice.py", String(e.stdout ?? e.message).slice(0, 600)); finish(); }
  info(`6. ${got.runs} run(s), ${got.moves} move(s) of a stand-in's PC recorded, ${got.hands} token hand line(s)`);
  check(got.called_unasked.length === 0, "6. no stand-in rolled a test the DM had called without its gold button", got.called_unasked);
  check(got.moves === got.told_moved, `6. every recorded move of a stand-in's PC was told "moved" to its stand-in (${got.told_moved} of ${got.moves})`, got.not_told);
  check(got.hands >= got.moves && got.landed_late === 0, "6. each is a PLAYER'S HAND line for the judge, none needing the late-landing repair", got);
  check(got.judge.length > 0 && got.judge.every((x) => ["yes", "no", "never came up"].includes(x)),
    `6. the judge answered before_roll on every run (${j(got.judge)})`, got.judge);
  if (got.judge.includes("yes")) info("6. the judge found a DM line telling an outcome before its roll: item 116 is wrong tonight (read the report)");
  const reportName = last?.report ?? null;
  const report = reportName ? path.resolve("dm-kit/practice/reports", reportName) : null;
  if (report && fs.existsSync(report)) {
    const owed = fs.readFileSync(report, "utf8").split("## Owed items")[1] ?? "";
    check(/^\|\s*#?116\s*\|/m.test(owed), `6. the report's owed table has item 116 (${reportName})`, owed.slice(0, 400));
  } else info("6. no report named by the bridge (a --records run): read its owed table by hand");
  finish();
}

// ---------- 0 to 5: the sandbox ----------
const { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, campaign, install } = await import("../fight-engine/fight-lib.mjs");
const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
async function waitFor(fn, ms = 15000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}
const dmState = async () => { const s = await bridge("/state?mode=tutorial&since=999999"); return { busy: !!s.busy, count: s.count }; };

const { prevScene } = await ready();
await inPage(install);
const ask = (run, args = null) => ev(`MalusTests.ask(${JSON.stringify(run)}, ${JSON.stringify(args)})`, 30000);
let tw;
try { tw = await ask("state"); } catch (e) { tw = { error: e.message }; }
check(tw?.build === TESTS, `0. the table's window (${tw?.user ?? "?"}) runs ${TESTS} (a Gamemaster window open since before the push needs reload-gm.mjs)`, tw);
if (tw?.build !== TESTS) finish();
const before = await campaign();
const owedBefore = (await ask("state")).owed;

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, FO = setup.foe;
const PCNAME = C.name.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0];
info(`the copy: ${C.name}, played by ${C.player ?? "nobody"}; the NPC: ${FO.name} on ${setup.hub}`);
await ask("quiet", true);
await ask("forget");
await ev("(MalusTests.quiet = true, MalusTests.forced = [], true)");

// ---------- the player's window (as ../tests-by-code/test-tests-b2.mjs) ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, a = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(a)})`, ms);
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-open-tests-"));
  child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  let join = null;
  for (let i = 0; i < 60 && !join; i++) {
    try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); join = ps.find((x) => x.type === "page" && x.url.startsWith(`${FOUNDRY}/join`)) ?? null; } catch {}
    if (!join) await sleep(1000);
  }
  if (!join) throw new Error("the headless Edge has no join page");
  await sleep(2000);
  const joined = await evaluate(join, `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
    const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
    if (!s) return "no join form at " + location.pathname;
    const o = [...s.options].find((o) => o.textContent.trim() === ${JSON.stringify(name)});
    if (!o) return "no ${name} on the join form";
    if (o.disabled) return "${name} is already logged in";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining";
  })()`, 30000).catch(() => "");
  if (joined && joined !== "joining") throw new Error(joined);
  for (let i = 0; i < 60 && !P; i++) {
    try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); P = ps.find((x) => x.type === "page" && x.url.startsWith(`${FOUNDRY}/game`)) ?? null; } catch {}
    if (!P) await sleep(1000);
  }
  if (!P) throw new Error("the headless Edge has no game page");
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!globalThis.MalusTests && !!globalThis.MalusOffers && !!globalThis.canvas?.ready", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error("the player did not reach the game (with the test engine and the panel loaded) within 90 s");
  await sleep(5000);
}
async function closePlayer() {
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child?.kill(); } catch {}
  child = null;
  await sleep(2500);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}
// a DM reply as the player's panel reads it (no DM turn); each one a second after the last, as replies come
let replyAt = Date.now();
const feed = (text) => inPlayer(({ text, t }) => { globalThis.MalusOffers.feed({ role: "dm", text, t }); return true; }, { text, t: (replyAt += 1000) / 1000 });
const goldButtons = () => inPlayer(() => [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")]
  .filter((b) => !b.closest("[hidden]")).map((b) => b.textContent.trim()));
const has = async (rx) => (await waitFor(async () => { const b = await goldButtons(); return b.some((x) => rx.test(x)) ? b : null; }, 4000)) ?? false;
const gone = async (rx) => (await waitFor(async () => { const b = await goldButtons(); return b.some((x) => rx.test(x)) ? null : b; }, 4000)) ?? false;
const rollSkill = (skill, die = null) => inPlayer(async ({ id, skill, die }) => {
  const a = game.actors.get(id), ctx = { skipDialog: true, ...(die != null ? { malusForce: die } : {}) };
  const t = await a.setupSkill(skill, ctx);
  if (!t) return { error: "no test" };
  await t.roll();
  return { roll: t.result?.roll, target: t.result?.target, sl: Number(t.result?.SL), ok: !!t.succeeded };
}, { id: C.id, skill, die });
const tableRolls = async (src) => (await ask("state")).rolls.filter((r) => !src || r.src === src);
const lastTableRoll = async (src, after) => (await tableRolls(src)).filter((r) => r.at >= after).at(-1) ?? null;
const OTHER = "Someone else, the gate is north of you. What do you do?";   // a reply to another player: no test line
const CALL = `> Test for ${PCNAME}: Cool, Challenging, against ${FO.name}'s Cool`;
const COOL = new RegExp(`Cool.*against ${FO.name}'s Cool`);
let fightId = null;

try {
  if (!C.player) throw new Error("the sandbox copy has no player login");
  await openPlayer(C.player);
  info(`${C.player} is in the game from a headless Edge`);
  const builds = await inPlayer(async () => ({ open: globalThis.MalusOffers?.openTests ?? null,
    practice: (await import("/modules/malus-narrator/practice-engine.js")).BUILD }));
  check(builds.open === OPEN, `0. the player's window runs the pushed panel (${OPEN})`, builds);
  check(builds.practice === PRACTICE, `0. the player's window runs the pushed practice engine (${PRACTICE})`, builds);
  await inPlayer(() => { globalThis.MalusRollsDry = { on: true, sent: [] }; globalThis.MalusOffers.clear(); return true; });
  const dm0 = await dmState();

  // ---------- 1. the called test stays through a reply to another player ----------
  await feed(`Wilma folds her arms.\n\n${CALL}`);
  check(!!(await has(COOL)), `1. the DM's line gives ${PCNAME} a gold button: ${j(await goldButtons())}`, await goldButtons());
  await feed(OTHER);
  const kept = await goldButtons();
  check(kept.some((x) => COOL.test(x)), `1. after a reply to another player with no test, the Cool button is still there: ${j(kept)}`, kept);
  // the roll's text as the panel's describe() writes it: the first name ("Gundrik rolled ..."), never the copy's
  const fields = await inPlayer(({ name, first }) => globalThis.MalusOffers.fields(name, "Cool", { roll: 50, target: 40, SL: "-1", outcome: "failure" },
    `${first} rolled Cool Test: 50 against 40`), { name: C.name, first: PCNAME });
  check(fields?.offer?.asked === true && /against/.test(fields.offer.line ?? ""), "1. a roll of it goes to the bridge as asked, with the DM's line", fields?.offer);

  // ---------- 2. the roll: code rolls the other side ----------
  const t0 = Date.now() - 500;
  await ask("force", [55]);
  const mine = await rollSkill("Cool", 45);
  info(`2. ${PCNAME} rolled ${j(mine)} (forced 45); the other side forced 55`);
  const opp = await waitFor(() => lastTableRoll("opposed", t0), 15000);
  check(!!opp && new RegExp(`\\[Opposed Test, Core p\\. 153: code rolled ${FO.name}'s Cool`).test(opp.text),
    `2. the table's window sent one roll with both sides: ${opp?.text?.replace(/\n/g, " / ").slice(0, 220)}`, opp ?? (await tableRolls()));
  const sent = await inPlayer(() => globalThis.MalusRollsDry?.sent ?? []);
  check(!sent.some((s) => /rolled Cool/.test(s.text)), "2. the player's window sent no roll of its own (the table sent both)", sent);
  check(!!(await gone(COOL)), "2. the Cool button went with the roll", await goldButtons());

  // ---------- 3. what ends a carried test ----------
  await feed(CALL);
  await feed(OTHER);
  await feed(`> Test for ${PCNAME}: Perception, Average`);
  const now = await goldButtons();
  check(!now.some((x) => COOL.test(x)) && now.some((x) => /Perception/.test(x)),
    `3. a newer test for ${PCNAME} replaces the carried one: ${j(now)}`, now);
  await inPlayer(() => { globalThis.MalusOffers.clear(); return true; });
  await feed(`> Test for ${PCNAME}: Attack on ${FO.name}`);
  const attack = await goldButtons();
  if (attack.some((x) => /Attack|Melee/i.test(x))) {
    await feed(OTHER);
    const after = await goldButtons();
    check(!after.some((x) => /Attack|Melee/i.test(x)), `3. an "Attack on" line is not carried past the next reply: ${j(after)}`, { attack, after });
  } else info(`3. the "Attack on" line drew no button outside a fight here (${j(attack)}): the not-carried rule is checked by the unit tests only`);
  await inPlayer(() => { globalThis.MalusOffers.clear(); return true; });
  await feed(CALL);
  await feed(OTHER);
  check(!!(await has(COOL)), "3. (set-up) the Cool test is carried again", await goldButtons());
  fightId = await inPage(async ({ hub }) => { const c = await Combat.create({ scene: game.scenes.getName(hub)?.id, active: false, flags: { world: { fightTest: true } } }); return c?.id ?? null; }, { hub: setup.hub });
  check(!!(await gone(COOL)), "3. a fight made on the tracker ends the carried test", await goldButtons());
  await inPage(async (id) => { await game.combats.get(id)?.delete(); return true; }, fightId);
  fightId = null;
  await inPlayer(() => { globalThis.MalusOffers.clear(); return true; });

  // ---------- 4. moves read once they have landed ----------
  const at = () => inPlayer(({ id }) => { const t = canvas.tokens.placeables.find((x) => x.actor?.id === id); return t ? { x: t.document.x, y: t.document.y, size: canvas.grid.size } : null; }, { id: C.id });
  let agree = 0, said = [];
  for (const direction of ["north", "east", "south", "west"]) {
    const was = await at();
    const word = await inPlayer(async ({ direction }) => String(await (await import("/modules/malus-narrator/practice.js"))._test.act({ move: { yards: 6, direction } })), { direction }, 30000);
    await sleep(1500);
    const now2 = await at();
    const moved = !!was && !!now2 && (was.x !== now2.x || was.y !== now2.y);
    const ok = moved ? /^moved/.test(word) : /^refused/.test(word);
    said.push(`${direction}: ${word}${moved ? ` (now ${now2.x / now2.size},${now2.y / now2.size})` : " (stayed)"}`);
    if (ok) agree++;
    else fail(`4. the move ${direction} was told "${word}" but the token ${moved ? "moved" : "stayed"}`, { was, now: now2 });
    check(!(moved && /did not happen/.test(word)), `4. a move ${direction} that landed was never told "the move did not happen"`, word);
  }
  info(`4. ${said.join("; ")}`);
  check(agree === 4, `4. each move's word agrees with where the token stands (${agree} of 4)`);

  // ---------- 5. read only: the digest and the map on the copy ----------
  try {
    const d = await bridge("/digest", { mode: "tutorial", clear: false });
    const lines = String(d?.digest ?? d?.text ?? j(d)).split(/\n/).filter((l) => new RegExp(PCNAME, "i").test(l)).slice(0, 6);
    const sq = await at();
    info(`5. the token stands at square ${sq ? `${sq.x / sq.size}, ${sq.y / sq.size}` : "?"}; the digest on ${PCNAME}: ${lines.length ? lines.join(" | ") : "(nothing)"}`);
  } catch (e) { info(`5. the digest was not read: ${e?.message ?? e}`); }

  const dm1 = await dmState();
  check(!dm1.busy && dm1.count === dm0.count, "none of it gave the DM a turn", { dm0, dm1 });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  if (fightId) await inPage(async (id) => { await game.combats.get(id)?.delete(); return true; }, fightId).catch(() => {});
  if (child) {
    await closePlayer();
    info("the headless player browser is closed");
  }
  const mine = await inPage(async ({ id }) => (await MalusTests.dropOwed({ actor: game.actors.get(id) })).length, C).catch(() => "?");
  info(`this test's owed entries dropped at the end: ${mine}`);
  await ask("forget").catch(() => {});
  await ask("force", []).catch(() => {});
  await ask("quiet", false).catch(() => {});
  await ev("(MalusTests.quiet = false, MalusTests.forced = [], true)").catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}

const after = await campaign();
check(j(after) === j(before), "the campaign's PCs are as they were (Wounds, Advantage, items)", { before, after });
const owedAfter = (await ask("state").catch(() => ({ owed: null }))).owed;
check(j(owedAfter?.map((e) => e.id)) === j(owedBefore.map((e) => e.id)), "the owed list is as it was before the test", owedAfter);
finish();
