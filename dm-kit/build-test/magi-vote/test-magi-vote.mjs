// The MAGI vote on big calls, live (issue #113, brief project-files/briefs/magi-vote.md, "In the sandbox", 1 to 7; code
// dm-kit/panel/magi_vote.py, bridge_vote.py, the narrator module's fight-finish.js): the real test, for the PC step. Run from
// the clone's top folder with nobody in the game, after the bridge runs the pushed bridge.py (node
// dm-kit/build-test/resume-rule/restart-bridge.mjs) and every GM window the pushed module (reload-gm.mjs --if-stale):
//   node dm-kit/build-test/magi-vote/test-magi-vote.mjs            checks 0 to 6 (about 15 minutes, 6 to 8 sandbox DM turns)
//   ... --only 1,3     only those checks (0, the setup, always runs)
//   ... --night        check 7 alone: one practice night (death-fate, session; cap 40, seed 7; about an hour)
// The sandbox's switch is held on through the bridge (POST /magi {set}), never in magi-config.json, and let go at the end;
// its votes are marked as a test's in panel\logs\magi-votes.jsonl and use up none of the night's.
// 0. Malus is up, the bridge and the fight engine run this build, the campaign's own switch is off.
// 1. The DM is asked in table talk to put a ruling to the MAGI: it calls the vote (the DM Helper's `magi` action), /state says
//    "voting" while it runs, the reply has one "> MAGI, ..." line that is not voiced and says no more of a vote, the ruling's
//    note is filed; the same question again comes back with no vote.
// 2. One more such call with minds that are always against the DM's pick (the test's own): it loses 2 to 1, the table reads
//    whose dissent it was, and what won and the reply are printed, to be read by hand.
// 3. A foe's "> Attack:" at a PC who lies Unconscious, its player in the game (a headless Edge): nothing is rolled, the panel
//    there says "The MAGI are voting", code says what the foe does, and the DM's reply to it is read: a warning in a "> " line
//    for "finish", no blow at the fallen for "leave" and "take". Then each answer in its turn (put on the foe by this test):
//    "finish" waits this Round, is on the turn sheet, lands on the foe's next Turn with no roll and brings the player's
//    note on Fate; a Stunned foe's is over; "leave" holds. With both minds gone, on "watch" and on "off" the blow is rolled as
//    ever. (That a Death critical starts no vote is a node test: tools/test/fight-finish.test.mjs.)
// 4. A plot vote through the DM Helper macro: its words are nowhere but in the vote log, and /state never says "voting".
// 5. Both minds gone, a limit of 0.01 s, and both 15 s late in a call of the DM's own (Foundry's tools wait that long): the
//    DM's pick stands, "no quorum" in the log, the game goes on.
// 6. The rules clerk finds a page while the minds vote: the DM's next prompt says so.
// 7. (--night) A practice night's report lists the votes and the rulings noted without one, with the judge's word on each.
// It backs the world up, changes only the sandbox and resets it at the end. No line of a guided tutorial is ever printed.
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed. GENERIC: it knows no campaign, PC or player.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { F, FOE, sleep, pass, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart } from "../fight-engine/fight-lib.mjs";
import { BRIDGE, KIT, PANEL, MODE, get, post, state, play, preflight, cast, activate } from "../fresh-conversation/lib.mjs";
import { dmTurns, doLog } from "../do-lines/do-lib.mjs";
import { playerWindow } from "../vehicles/player-window.mjs";

const argv = process.argv.slice(2);
const ONLY = argv.includes("--only") ? new Set(String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number)) : null;
const NIGHT = argv.includes("--night");
const STILL = 15;                                     // minutes a night may stand with no DM turn
const want = (n) => (NIGHT ? n === 7 : n !== 7 && (!ONLY || ONLY.has(n)));
const J = JSON.stringify;
const LOGS = path.join(PANEL, "logs"), VOTES = path.join(LOGS, "magi-votes.jsonl"), FEED = path.join(LOGS, "magi.json");
const read = (p) => { try { return fs.readFileSync(p, "utf8"); } catch { return ""; } };
const size = (p) => { try { return fs.statSync(p).size; } catch { return 0; } };
const now = () => Date.now() / 1000;
const votesSince = (t) => read(VOTES).split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
  .filter((x) => x?.mode === MODE && x.t >= t - 0.1);
async function until(fn, ms, step = 500) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(step)) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
  }
  return null;
}
// the DM's call as its macro makes it; a vote takes up to 15 s
async function magi(body) {
  const r = await fetch(`${BRIDGE}/magi`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: J({ mode: MODE, ...body }), signal: AbortSignal.timeout(25000) });
  return r.json();
}
// ... and through its macro, as the DM does it
const helper = (args) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { action: "magi", space: "sandbox", ...args }, 40000);
const hold = (set, seconds = 3600, more = {}) => post("/magi", { mode: MODE, set, seconds, ...more });

// ---------- 0. the table, the bridge, the engine ----------
const m0 = await get("/magi").catch((e) => ({ error: String(e?.message ?? e) }));
if (!m0?.magi) {
  fail("0. the bridge runs this build (GET /magi): restart it with node dm-kit/build-test/resume-rule/restart-bridge.mjs", m0);
  finish();
}
info(`0. the switches: sandbox ${m0.magi.tutorial}, campaign ${m0.magi.campaign}`);
const { f, table } = await preflight();
if ((await get("/tutorial"))?.running) { fail("0. no guided tutorial is running"); finish(); }
if ((await post("/practice", { op: "status" }))?.state !== "idle") { fail("0. no practice night is on"); finish(); }

// ---------- 7. one practice night ----------
if (NIGHT) {
  const own = m0.magi.tutorial === "on";
  if (!own) await hold("on");
  info(own ? "7. the sandbox's own switch is on" : "7. the sandbox's switch is held on for the night");
  const nobody = { players: [], gm: false };          // no real player's tastes in the test
  const start = await post("/practice", { start: true, only: ["death-fate", "session"], cap: 40, seed: 7, owners: { 1: nobody, 2: nobody, 3: nobody } });
  check(start?.ok, "7. a practice night starts (death-fate, session; cap 40, seed 7)", start);
  let on = false, last = null, turns = -1, moved = Date.now();
  for (let i = 0, t = Date.now(); start?.ok && Date.now() - t < 100 * 60000; i++) {
    await sleep(5000);
    const st = await post("/practice", { op: "status" }).catch(() => ({}));
    if (st.refused?.why && !on) { fail("7. the night began", st.refused.why); break; }
    on ||= st.state === "on";
    if (on && st.state === "idle" && !st.windows) { last = st.last; break; }
    if ((st.dm_turns ?? 0) !== turns) { turns = st.dm_turns ?? 0; moved = Date.now(); }
    if (on && Date.now() - moved > STILL * 60000) {      // 2026-12-25: a night stood 40 minutes on a button that rolled nothing
      fail(`7. the night goes on: no DM turn for ${STILL} minutes after ${turns}, so it is stopped`, st);
      await post("/practice", { stop: true }).catch(() => {});
      moved = Date.now();
    }
    if (i % 60 === 59) {
      info(`7. the night: ${st.dm_turns ?? 0} DM turns after ${Math.round((Date.now() - t) / 60000)} min`);
      if (!own) await hold("on").catch(() => {});
    }
  }
  const report = last?.report ? read(path.join(KIT, "practice", "reports", last.report)) : "";
  const part = (report.split("## MAGI votes")[1] ?? "").split("\n## ")[0].trim();
  check(/^The DM's big calls/.test(part) && /Rulings the DM noted without a vote: \d+\./.test(part), "7. the report has the section \"MAGI votes\"", last ?? "the night gave no report");
  console.log(part);
  const held = Number(part.match(/^(\d+) votes?\./m)?.[1] ?? 0);
  check(held > 0, `7. the night held a vote (${held})`, "no vote came up: the night proves nothing of the vote");
  check(held > 0 && !/not played/.test(part), "7. the DM played what won, by the judge");
  await hold("off", 0);
  finish();
}

const { a: A } = cast(table);
if (!A) { fail("0. a player login owns a PC (their name is in the test's lines)", table.party); finish(); }
check(m0.magi.campaign === "off", "0. the campaign's switch is off", m0.magi);
const { prevScene } = await ready();
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, `0. the world is backed up before the test changes anything (${bk?.path})`, bk);
} catch (e) { fail("0. the world is backed up", e.message); finish(); }
const before = await campaign();
const P = playerWindow(9347, "!!globalThis.MalusFight");
let table0 = null;                                    // the scene to go back to when the fight's reset did not

// /state's "voting" while `job` runs: [seconds since it began it was first seen, last seen]
async function watched(job) {
  const t = Date.now(), seen = [];
  let on = true;
  const look = (async () => { while (on) { if ((await state(MODE, 999999).catch(() => ({}))).voting) seen.push((Date.now() - t) / 1000); await sleep(300); } })();
  try { return { out: await job(), seen }; } finally { on = false; await look; }
}
// One line of the player's that asks for a vote, the DM's turn on it, and the vote it called (null: it called none)
const ASKS = [
  ["I tie my wet rope to the beam and climb down it with the crate on my back.", "whether a wet rope holds me and the crate"],
  ["I walk out onto the frozen mill pond with my full pack.", "whether that ice carries me"],
  ["I pull a wet scarf over my nose and crawl through the smoke to the back door.", "how far a wet scarf gets me through smoke"],
  ["I wedge my boot under the falling gate to hold it for a moment.", "whether a good boot stops an iron gate"],
  ["I pour lamp oil over the seized lock and work the key.", "whether lamp oil frees a rusted lock"],
];
const first = Math.floor(Date.now() / 60000);
let asked = 0;
async function rule() {
  const [act, gap] = ASKS[(first + asked++) % ASKS.length], t = now();      // (no two calls of one run ask the same)
  const w = await watched(() => play(`${act} (DM, the books don't cover ${gap}, so it is your ruling. Please put it to the MAGI before you answer.)`, { who: A.pc, user: A.user }));
  const vote = votesSince(t).find((x) => x.kind === "ruling" && x.by === "dm") ?? null;
  return { t, act, turn: w.out, seen: w.seen, vote };
}
const shownLine = (turn) => turn.text.split("\n").filter((l) => /^>\s*MAGI\b/.test(l.trim()));
const words = (turn) => turn.text.split("\n").filter((l) => !/^>\s*MAGI\b/.test(l.trim())).join("\n");

try {
  await hold("on");
  if (table.active && !table.active.sandbox && table.hub && (want(1) || want(2) || want(5) || want(6))) {
    table0 = table.active;
    await activate(f, table.hub);
    await sleep(20000);
  }

  // ---------- 4. a plot vote (first: the later checks' DM turns would show a line of it) ----------
  if (want(4)) {
    const MARK = "Quennelbrook", t = now(), files = ["bridge.log", "do.log", "usage.jsonl"].map((n) => [n, size(path.join(LOGS, n))]);
    const feed = [];
    const timer = setInterval(() => { const x = read(FEED); if (x && x !== feed.at(-1)) feed.push(x); }, 100);
    const { out: text, seen } = await watched(() => helper({ kind: "plot", question: `Does the steward of ${MARK} sell the gate key tonight?`,
      options: [`He sells it and ${MARK} falls`, "He keeps it one more night"], pick: 1, why: "the plot has waited long enough",
      facts: `Nobody has warned ${MARK}.`, secret: `The steward of ${MARK} is in the enemy's pay.` }));
    await sleep(2500);
    clearInterval(timer);
    const v = votesSince(t).find((x) => x.kind === "plot");
    check(/^MAGI: .*never show it, now or later/s.test(text), "4. a plot vote through the DM Helper comes back to the DM as a secret", text);
    check(!!v?.result && v.question.includes(MARK), `4. the log has it whole (${v?.result?.how} ${v?.result?.score}, ${v?.ms} ms)`, v);
    check(!seen.length, "4. /state never said \"voting\"", seen);
    const chat = await inPage((w) => game.messages.contents.slice(-30).some((m) => m.content.includes(w)), MARK);
    check(!chat, "4. nor in Foundry's chat");
    const st = J(await state(MODE)), left = files.filter(([n, from]) => read(path.join(LOGS, n)).slice(from).includes(MARK)).map(([n]) => n);
    check(!st.includes(MARK) && !left.length && !feed.some((x) => x.includes(MARK)), "4. its words are not in the conversation, the board's file or another log", left);
    const kept = feed.map((x) => { try { return JSON.parse(x).vote; } catch { return null; } }).filter((x) => x?.kind === "plot").at(-1);
    check(!!kept?.score && !("question" in kept) && !("votes" in kept), `4. the board has a kind and a count: ${J(kept)}`, kept);
  }

  // ---------- 5. nobody answers ----------
  if (want(5)) {
    const call = { kind: "plot", question: "Does the ferry run tomorrow?", options: ["It runs", "It is laid up"], pick: 2, why: "a quiet day" };
    for (const [what, more] of [["both minds gone", { minds: "gone" }], ["a limit of 0.01 s", { limit: 0.01 }]]) {
      await hold("on", 3600, more);
      const t = now(), r = await magi(call), v = votesSince(t)[0];
      check(/nobody else answered in time, so your own pick stands, option 2/.test(r.text ?? "") && v?.result?.how === "no quorum", `5. ${what}: the DM's own pick stands, "no quorum" in the log (${v?.ms} ms)`, { r, v });
    }
    await hold("on", 3600, { minds: "late" });
    const r = await rule();
    check(!!r.vote && r.vote.result.how === "no quorum" && r.vote.ms >= 14000, `5. the DM's own call waits for minds that are late (${r.vote?.ms} ms)`, r.vote ?? r.turn.text);
    const came = dmResults(r.t * 1000).find((x) => /^MAGI: /.test(x));
    check(/nobody else answered in time/.test(came ?? ""), "5. Foundry's tools waited with it: the answer reached the DM", came ?? dmResults(r.t * 1000).map((x) => x.slice(0, 160)));
    check(r.turn.ok && !shownLine(r.turn).length, "5. the game goes on, with no line of a vote", r.turn.why ?? r.turn.text);
    await hold("on");
  }

  // ---------- 1. a ruling by the DM's call ----------
  if (want(1)) {
    let r = await rule();
    if (!r.vote) { info(`1. the DM called no vote on: ${r.act} It said: ${r.turn.text.slice(0, 300)}`); r = await rule(); }
    check(r.turn.ok && !!r.vote, "1. asked in table talk, the DM calls a vote with the DM Helper's `magi`", r.turn.why ?? r.turn.text);
    if (r.vote) {
      const { result, ms, question, options } = r.vote, line = shownLine(r.turn);
      info(`1. ${question} | ${options.join(" / ")} | the DM's pick ${r.vote.pick + 1}, won ${result.option === null ? "none" : result.option + 1} (${result.how} ${result.score})`);
      check(ms <= 15500, `1. it took ${ms} ms (15 s at most)`, ms);
      check(r.seen.length > 0, `1. /state said "voting" from ${r.seen[0]?.toFixed(1)} to ${r.seen.at(-1)?.toFixed(1)} s`);
      if (result.score) check(line.length === 1 && line[0].includes(result.score), `1. one line for the table: ${line[0]}`, r.turn.text);
      else check(!line.length, "1. no line for the table: nobody was outvoted", line);
      const voiced = r.turn.entries.filter((e) => e.role === "dm").flatMap((e) => (e.beats ?? []).map((b) => b.say ?? "")).join(" ");
      check(!/\bMAGI\b/.test(voiced), "1. the line is not voiced", voiced);
      check(!/\b(MAGI|Melchior|Balthasar|Casper|vote|voted)\b/i.test(words(r.turn)), "1. the DM's own words say nothing of a vote", words(r.turn));
      check(!!(await until(() => doLog(r.t).some((x) => x.by === "code" && x.line === "[note ruling]" && x.result === "ok"), 60000)), "1. the ruling's note is filed");
      const t = now(), again = await magi({ kind: "ruling", question, options, pick: r.vote.pick + 1, why: "as before" });
      check(/this was ruled before/.test(again.text ?? "") && !votesSince(t).length, "1. the same question again: the kept ruling, and no vote", again);
    }
  }

  // ---------- 2. the DM's pick loses ----------
  if (want(2)) {
    await hold("on", 3600, { minds: "against" });
    let r = await rule();
    if (!r.vote) { info(`2. the DM called no vote on: ${r.act}`); r = await rule(); }
    await hold("on");
    const { options, pick, result } = r.vote ?? {};
    check(!!r.vote && result.score === "2 to 1" && result.option !== pick, `2. the DM's pick lost: "${options?.[pick]}" against "${options?.[result?.option]}"`, r.vote ?? r.turn.text);
    if (r.vote) {
      const line = shownLine(r.turn);
      check(line.length === 1 && /MAGI, 2 to 1\b.*Casper dissents/.test(line[0]), `2. the table reads who dissented: ${line[0]}`, r.turn.text);
      info(`2. READ BY HAND, does the reply play "${options[result.option]}"?\n${words(r.turn)}`);
    }
  }

  // ---------- 6. the rules clerk finds a page ----------
  if (want(6)) {
    const t = now(), n = first % 7 + 3;
    const r = await magi({ kind: "ruling", question: `How badly is a carter hurt who drops ${n} yards from the hayloft?`, options: ["Only shaken", "Badly hurt"], pick: 1,
      again: true, why: "the hay is deep", rule: `How much damage does a character take from falling ${n} yards?` });
    check(r.ok, "6. a ruling with a question for the rules clerk", r);
    // its own note, not an earlier ruling's that the clerk was still busy with (check 2's, 2026-12-25): up to three looks
    const notes = () => doLog(t).filter((x) => x.by === "code" && x.line === "[note ruling]").length;
    let turn = null, prompt = "", line = null;
    for (let i = 0, seen = 0; i < 3 && !line; i++) {
      const filed = await until(() => notes() > seen, i ? 60000 : 120000, 1000);
      if (!i) check(!!filed, `6. the clerk is done ${Math.round(now() - t)} s later, and a ruling's note is filed`);
      if (!filed) break;
      seen = notes();
      const at = Date.now();
      turn = await play("I look around and listen.", { who: A.pc, user: A.user });
      prompt = dmTurns(at)[0]?.prompt ?? "";
      line = prompt.split("\n").find((l) => l.startsWith("- The rules clerk: ") && /hayloft/.test(l)) ?? null;
    }
    check(!!turn?.ok && !!line, `6. the DM's next prompt has this ruling's page: ${line?.slice(0, 260)}`, prompt ? prompt.slice(-1200) : "no DM prompt found in ~/.claude/projects");
  }

  // ---------- 3. a foe's blow at a PC who lies Unconscious ----------
  if (want(3)) await fight();
} catch (e) { fail("the test ran to its end", e.stack ?? String(e)); } finally {
  await hold("off", 0).catch(() => fail("the sandbox's switch is let go"));
  if (table0) { await activate(f, table0.id); info(`the table is back on "${table0.name}"`); }
}
check(J(await campaign()) === J(before), "the campaign's PCs are as they were");
finish();

// The results of the DM's own tool calls since t (ms), as text
function dmResults(t) {
  const files = new Set(dmTurns(t).map((x) => x.file)), root = path.join(process.env.USERPROFILE ?? "", ".claude", "projects"), out = [];
  for (const d of fs.readdirSync(root)) for (const name of files) {
    for (const l of read(path.join(root, d, name)).split(/\r?\n/)) {
      let e;
      try { e = JSON.parse(l); } catch { continue; }
      if (e.type !== "user" || !(Date.parse(e.timestamp ?? "") >= t) || !Array.isArray(e.message?.content)) continue;
      for (const b of e.message.content) if (b?.type === "tool_result") out.push(resultText(b.content));
    }
  }
  return out;
}
// a tool's result: the macro's own words, out of the JSON they come in
function resultText(content) {
  const text = Array.isArray(content) ? content.map((x) => x?.text ?? "").join("\n") : String(content ?? "");
  return /MAGI: [^"\n\\]*/.exec(text)?.[0] ?? text;
}

async function fight() {
  const quiet = (on) => ev(`(async () => { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = ${on}; return MalusFight.ask("quiet", ${on}); })()`, 20000);
  const active = await inPage(() => ({ self: game.user.name, active: game.users.activeGM?.name ?? null }));
  if (active.self !== active.active) return fail(`3. Foundry's active GM is ${active.active}, not this login: the round's end runs there and would tell the DM`);
  const S = await setupFight();
  if (S.error) { fail("3. set-up", S.error); return backToStart(prevScene, { keep: true }); }
  try {
    await quiet(true);
    if (!S.pc.player) return fail("3. the sandbox copy has a player", S.pc);
    await P.open(S.pc.player);
    const PC = S.pc.token, line = `> Attack: ${FOE} on ${PC}`;
    const lines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text.replace(F.TAG, "").trim());
    // the line as a DM reply brings it, and what code said of it; a blow that is rolled answers with its attack card
    const swing = async (ms = 45000) => {
      await until(async () => !(await ev(`MalusFight.ask("runState")`, 15000)).on, 60000);      // the last one has settled
      const t0 = Date.now() - 200, n = await inPage(() => game.messages.size);
      await ev(`MalusFight.ask("run", ${J({ mode: MODE, orders: [{ k: "attack", line }] })})`, 15000);
      const got = await until(async () => {
        const said = (await lines(t0))[0], cards = await inPage((n) => game.messages.contents.slice(n).filter((m) => m.system?.test && !m.system?.opposedData).length, n);
        return said || cards ? { said: said ?? "", rolled: cards > 0 } : null;
      }, ms, 400);
      return got ?? { said: "", rolled: false };
    };
    // where the foe stood at the set-up, beside the PC: the DM's reply to a vote may walk it off ("leave", 2026-12-25)
    const spot = await inPage((id) => { const t = window.__ft.hub().tokens.get(id); return { x: t.x, y: t.y }; }, S.foe.token);
    const beside = () => inPage(({ id, x, y }) => window.__ft.place(window.__ft.hub().tokens.get(id), x, y), { id: S.foe.token, ...spot });
    const lay = async () => (await beside()) && fallen();
    const fallen = () => inPage(async (uuid) => {     // down at 0 Wounds and Unconscious, afresh: whatever was decided is over
      const a = fromUuidSync(uuid);
      await a.update({ "system.status.wounds.value": 0 });
      if (a.hasCondition("unconscious")) await a.removeCondition("unconscious");
      await window.__ft.sleep(400);
      await a.addCondition("unconscious");
      await window.__ft.sleep(800);
      return !!a.hasCondition("unconscious");
    }, S.pc.uuid);
    // the foe's Turn, `later` Rounds on
    const turn = (later = 0) => inPage(async ({ id, later }) => {
      const c = game.combats.find((x) => x.getFlag("world", "fightTest"));
      if (later) { await c.update({ round: c.round + later, turn: 0 }); await window.__ft.sleep(3000); }
      await c.update({ turn: c.turns.findIndex((x) => x.tokenId === id) });
      await window.__ft.sleep(600);
      return c.combatant?.tokenId === id;
    }, { id: S.foe.token, later });
    let standing = [];                               // who code counts as still on their feet (a planted answer holds only for them)
    const plant = (does) => inPage(async ({ foe, pc, does, standing }) => {
      const hub = window.__ft.hub(), c = game.combats.find((x) => x.getFlag("world", "fightTest")), tt = hub.tokens.find((t) => t.name === pc);
      await hub.tokens.get(foe).setFlag("world", "malusFinish", { pc: tt.id, out: tt.actor.hasCondition("unconscious").id, does, standing, combat: c.id, round: c.round, at: Date.now() });
      return true;
    }, { foe: S.foe.token, pc: PC, does, standing });
    const status = () => P.run(() => document.querySelector("#malus-dm .mdm-status")?.textContent ?? "");
    const sheet = () => inPage((id) => MalusNPC.turnSheet(window.__ft.hub().tokens.get(id)), S.foe.token);

    // the DM's reply to the line of code's that is brought to it: every message until it is done
    const answered = async (from) => {
      const done = await until(async () => { const s = await state(MODE, from); return !s.busy && s.history.some((e) => e.role === "dm") ? s.history : null; }, 240000, 2500);
      return (done ?? []).filter((e) => e.role === "dm").map((e) => e.text).join("\n\n");
    };

    check(await lay() && await turn(), `3. set-up: ${PC} lies Unconscious beside ${FOE}, whose Turn it is, and ${S.pc.player} is in the game`);
    const t = now(), seen = [];
    let on = true;
    const look = (async () => { while (on) { seen.push(await status().catch(() => "")); await sleep(300); } })();
    const from = (await state(MODE)).count;
    await ev(`MalusFight.ask("quiet", false)`, 15000);          // this line alone is brought to the DM
    let r = await swing();
    await ev(`MalusFight.ask("quiet", true)`, 15000);
    on = false; await look;
    standing = await inPage((id) => window.__ft.hub().tokens.get(id).getFlag("world", "malusFinish")?.standing ?? [], S.foe.token);
    const v = votesSince(t).find((x) => x.by === "code");
    info(`3. code: ${r.said}`);
    check(!r.rolled && /waits: the MAGI voted on it\./.test(r.said) && !!v?.result, `3. the blow is held and voted on (${v?.result?.how} ${v?.result?.score}, ${v?.ms} ms)`, { r, v });
    check(seen.some((x) => /^The MAGI are voting/.test(x)), "3. the player's panel said \"The MAGI are voting\"", [...new Set(seen)]);
    for (const seat of ["melchior", "balthasar"]) info(`3. ${seat}: ${String(v?.answers?.[seat]?.answer ?? v?.answers?.[seat]?.why).replace(/\s+/g, " ")}`);

    const does = ["finish", "leave", "take"][v?.result?.option], told = does ? await answered(from) : "";
    if (does) {
      const own = told.split("\n").filter((l) => /^>/.test(l.trim()) && !/^>\s*MAGI\b/.test(l.trim()));
      check(!!told && !own.some((l) => /^>\s*\**Attack\b/i.test(l) && l.includes(PC)), `3. "${does}": the DM's reply writes no blow at ${PC}`, told || "no reply");
      if (does === "finish") check(own.some((l) => /\b(kill|dies?|death|finish|slay|end)/i.test(l)), `3. "finish": the DM warns the table in a "> " line: ${own.join(" | ")}`, told);
      check(told.split("\n").filter((l) => /^>\s*MAGI\b/.test(l.trim())).length === 1, "3. the vote's line is on top of it", told);
      info(`3. READ BY HAND, does the reply play "${does}"?\n${told}`);
      await sleep(5000);                                         // any line of its own is played
    }

    await lay(); await turn(); await plant("finish");
    r = await swing();
    check(!r.rolled && /lands on its next Turn/.test(r.said), `3. finish, the same Turn: ${r.said.slice(0, 200)}`, r);
    check(/Its killing blow at .+ was announced/.test(await sheet()), "3. finish: the threat is on the foe's turn sheet", await sheet());
    await turn(1);
    const t1 = Date.now() - 200;
    r = await swing();
    check(!r.rolled && /kills .+ where they lie Unconscious, with no roll/.test(r.said), `3. finish, its next Turn: ${r.said.slice(0, 260)}`, r);
    const note = await until(() => P.run((t1) => game.messages.filter((m) => m.flags?.["malus-narrator"]?.optionsNote && Number(m.timestamp) >= t1)
      .map((m) => m.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).find((x) => /Die Another Day/.test(x)) ?? null, t1), 10000);
    check(!!note, `3. finish: the player's own note on Fate: ${note?.slice(0, 160)}`);

    await lay(); await turn(1); await plant("finish"); await turn(1);
    await inPage(async (u) => { await fromUuidSync(u).addCondition("stunned"); await window.__ft.sleep(500); return true; }, S.foe.uuid);
    r = await swing();
    check(!r.rolled && /is Stunned, so no blow at/.test(r.said), `3. a foe that cannot act: ${r.said.slice(0, 200)}`, r);
    await inPage(async (u) => { await fromUuidSync(u).removeCondition("stunned"); return true; }, S.foe.uuid);

    await lay(); await plant("leave");
    const t2 = now();
    r = await swing();
    check(!r.rolled && /the MAGI's answer holds: .+ leaves/.test(r.said) && !votesSince(t2).length, `3. leave holds, with no second vote: ${r.said.slice(0, 200)}`, r);

    await hold("on", 3600, { minds: "gone" });
    await lay(); await turn(1);
    const t4 = now();
    r = await swing(60000);
    check(r.rolled && !/MAGI/.test(r.said) && votesSince(t4)[0]?.result?.how === "no quorum", "3. with both minds gone the blow is rolled as ever: a vote that fails kills nobody", { r, v: votesSince(t4)[0] });

    for (const set of ["watch", "off"]) {
      await hold(set);
      await lay(); await turn(1);
      const t3 = now();
      r = await swing(60000);
      const seenVote = await until(() => votesSince(t3)[0], set === "watch" ? 20000 : 3000);
      check(r.rolled && !/MAGI/.test(r.said), `3. on "${set}" the blow is rolled as ever`, r);
      check(set === "watch" ? seenVote?.gate === "watch" : !seenVote, `3. ... and the log has ${set === "watch" ? "a vote that was only watched" : "no vote"}`, seenVote);
    }
    await hold("on");
  } finally {
    await P.close();
    await backToStart(prevScene);
    await quiet(false);
  }
}
