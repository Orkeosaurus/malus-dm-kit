// The MAGI board's live feed (spec #112 Build 2, brief project-files/briefs/magi-names.md, "Build 2 as built"): the PC
// step. Run from the clone's top folder with no player in the game, after the bridge runs the pushed code
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/magi-feed/test-magi-feed.mjs
// It reads dm-kit\panel\logs\magi.json ten times a second, keeps every version it sees, and gives the minds work:
//   1 at rest: the three minds with a state and words each, the last jobs newest first, and a sign of life (the board
//     drops a feed older than 15 s);
//   2 Check Malus's own small call to the table hand (POST /hand-test): Balthasar at it while it runs, not after, and
//     the job in the list;
//   3 one question to the rules clerk, asked as the hidden "Claude" login (its answer is a whisper to that login);
//   4 a sandbox test order, one public roll and one private one, played by the roll desk's own test
//     (roll-desk/test-rolls.mjs --only 2,5: a fresh sandbox conversation, one DM turn or two, two tellings and a judge
//     call, about 4 minutes): Casper at the table, "telling <PC>'s roll" for each, so the private one looks like the
//     public one. That test's own PASS and FAIL lines are printed as INFO: it judges the roll desk, not this feed;
//   5 over the whole run: written at most twice a second, never silent for 15 s, not three words in a row of what was
//     typed, rolled, asked, told or whispered, no login's name, a PC's name nowhere but in a telling, no error in
//     bridge.log.
// It changes nothing in the world but that whisper and the test's chat cards. Prints PASS / FAIL / INFO lines; exits 1 if
// any check failed. GENERIC: it knows no campaign, PC or player; the names come from Foundry.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { KIT, PANEL, MODE, sleep, pass, fail, info, check, done, post, state, preflight, cast } from "../fresh-conversation/lib.mjs";

const FILE = path.join(PANEL, "logs", "magi.json"), LOG = path.join(PANEL, "logs", "bridge.log");
const MINDS = ["melchior", "balthasar", "casper"], STATES = ["working", "ready", "idle", "off"];
const QUESTION = "Is Dodge an action?";
// What was said, as its runs of three words: none may be in the feed.
const threes = (text) => {
  const w = String(text ?? "").toLowerCase().match(/[a-z0-9']+/g) ?? [];
  return w.slice(2).map((_, i) => w.slice(i, i + 3).join(" "));
};
const now = () => Date.now() / 1000;
const logSize = (() => { try { return fs.statSync(LOG).size; } catch { return 0; } })();

const seen = [];                                    // {at, text, j}: every version of the file, as it came
const timer = setInterval(() => {
  let text;
  try { text = fs.readFileSync(FILE, "utf8"); } catch { return; }      // being replaced
  if (text === seen.at(-1)?.text) return;
  try { seen.push({ at: now(), text, j: JSON.parse(text) }); } catch (e) { info(`a half-written file: ${e.message}`); }
}, 100);
const last = () => seen.at(-1)?.j;
const from = (at) => seen.filter((s) => s.at >= at).map((s) => s.j);
const did = (at, mind, re) => from(at).some((j) => j.minds[mind].state === "working" && re.test(j.minds[mind].doing));
const words = (at, mind) => [...new Set(from(at).map((j) => `${j.minds[mind].state}: ${j.minds[mind].doing}`))];
async function until(test, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (test()) return true; await sleep(200); }
  return !!test();
}

// ---------- 0. the table, and a bridge that writes the feed ----------
const { f, table } = await preflight();
const { a: A, b: B } = cast(table);
const logins = await f.ev("game.users.map((u) => u.name)"), me = await f.ev("({ id: game.user.id, name: game.user.name })");
if (!A || !B) { fail("0. two logins with a PC, to roll for", table.party); done(); }
if (!(await until(() => last() && now() - last().t < 10, 12000))) {
  fail("0. the bridge writes logs\\magi.json: restart it with node dm-kit/build-test/resume-rule/restart-bridge.mjs",
    last() ? `${Math.round(now() - last().t)} s old` : "no file");
  done();
}
pass("0. the bridge writes logs\\magi.json");

// ---------- 1. at rest ----------
let at = now();
await sleep(13000);
const j = last(), times = j.recent.map((r) => r.t);
check(MINDS.every((m) => STATES.includes(j.minds[m]?.state) && j.minds[m].doing), "1. each mind has a state and its words", j.minds);
check(j.recent.length <= 14 && times.every((t, i) => !i || t <= times[i - 1]), `1. the last jobs, newest first (${j.recent.length})`, times);
check(from(at).length >= 2, `1. a sign of life while nothing happens (${from(at).length} in 13 s)`);
for (const m of MINDS) info(`1. ${m}: ${j.minds[m].state}, "${j.minds[m].doing}"${j.minds[m].standin ? `, standing in for ${j.minds[m].standin}` : ""}`);
info(`1. emergencies: ${j.emergencies.join(" / ") || "none"}`);
info(`1. last jobs: ${j.recent.slice(0, 5).map((r) => `${r.mind} ${r.job} (${r.v})`).join("; ") || "none"}`);

// A finished job: its mind no longer at it, and the job in the list since `at`.
const ended = (mind, re, job) => until(() => {
  const x = last();
  return !(x.minds[mind].state === "working" && re.test(x.minds[mind].doing)) && x.recent.some((r) => r.mind === mind && r.job === job && r.t >= at - 1);
}, 10000);

// ---------- 2. the table hand ----------
at = now();
const h = await post("/hand-test", { mode: MODE }).catch((e) => ({ ok: false, why: String(e?.message ?? e) }));
if (!h.ok) info(`2. the table hand's own answer: ${h.why}`);
check(did(at, "balthasar", /^answering Check Malus$/), "2. Balthasar was at the table hand's call while it ran", words(at, "balthasar"));
check(await ended("balthasar", /Check Malus/, "answered Check Malus"), "2. and is done with it: the job is in the list", last().recent.slice(0, 3));

// ---------- 3. the rules clerk ----------
at = now();
const q = await post("/rules", { text: QUESTION, user_id: me.id, user: me.name });
check(q.ok && await until(() => did(at, "balthasar", /^answering a rules question$/), 20000), "3. Balthasar was at the clerk's question", q.ok ? words(at, "balthasar") : q);
check(await until(() => last().recent.some((r) => r.job === "answered a rules question" && r.t >= at), 150000), "3. and the answer is in the list",
  last().recent.slice(0, 3));

// ---------- 4. the DM and the roll desk ----------
at = now();
const out = [];
const child = spawn(process.execPath, [path.join(KIT, "build-test", "roll-desk", "test-rolls.mjs"), "--only", "2,5"], { stdio: ["ignore", "pipe", "pipe"] });
for (const s of [child.stdout, child.stderr]) s.on("data", (d) => out.push(String(d)));
const code = await new Promise((r) => { child.on("exit", r); setTimeout(() => { child.kill(); r("stopped after 9 minutes"); }, 9 * 60000).unref(); });
for (const l of out.join("").split(/\r?\n/).filter((x) => /^(PASS|FAIL)/.test(x))) info(`4. the roll desk's own test: ${l}`);
info(`4. it ended with ${code}`);
check(did(at, "casper", / · sandbox$/), "4. Casper was at the sandbox's table while the DM thought", words(at, "casper"));
check(did(at, "balthasar", new RegExp(`^telling ${A.pc}'s roll$`)), `4. Balthasar: "telling ${A.pc}'s roll" while the public roll was told`, words(at, "balthasar"));
check(did(at, "balthasar", new RegExp(`^telling ${B.pc}'s roll$`)), `4. the private one looks the same: "telling ${B.pc}'s roll"`, words(at, "balthasar"));
check(last().recent.some((r) => r.mind === "casper" && r.job === "answered the table" && r.mode === "sandbox" && r.t >= at)
  && last().recent.some((r) => r.job === "told a roll" && r.t >= at), "4. both jobs are in the list", last().recent.slice(0, 6));
for (const m of MINDS) info(`4. ${m} went through: ${words(at, m).join(" | ")}`);
const rest = await until(() => last().minds.casper.state === "ready", 60000);
check(rest && !(await state(MODE, 999999)).busy, "4. Casper is back to waiting for the table", last().minds.casper);

// ---------- 5. the whole run ----------
clearInterval(timer);
const ts = seen.map((s) => s.j.t), gaps = ts.slice(1).map((t, i) => t - ts[i]);
info(`5. ${seen.length} versions seen in ${Math.round(ts.at(-1) - ts[0])} s`);
check(Math.min(...gaps) >= 0.4, `5. written at most twice a second (the shortest gap: ${Math.min(...gaps).toFixed(1)} s)`);
check(Math.max(...gaps) < 15, `5. never silent for 15 s (the longest: ${Math.max(...gaps).toFixed(1)} s)`);
const all = [...new Set(seen.flatMap((s) => [...MINDS.map((m) => s.j.minds[m].doing), ...s.j.recent.map((r) => r.job), ...s.j.emergencies]))];
const said = [QUESTION, ...(await state(MODE)).history.map((e) => e.text)];
try { said.push(...JSON.parse(fs.readFileSync(path.join(PANEL, "whispers.json"), "utf8")).whispers.map((w) => w.text)); } catch { info("5. no whispers.json to read"); }
const spoken = new Set(said.flatMap(threes)), told = all.filter((w) => threes(w).some((x) => spoken.has(x)));
check(spoken.size > 100 && !told.length, `5. nothing typed, asked, rolled, told or whispered is in it (${said.length} texts)`, told);
check(!all.some((w) => logins.some((n) => n !== "Claude" && w.includes(n))), "5. no login's name is in it", all);
const named = all.filter((w) => !/^telling \S+'s roll$/.test(w) && table.party.some((p) => w.includes(p.pc.split(/\s+/)[0])));
check(!named.length, "5. a PC's name shows only while its own roll is told", named);
const log = (() => { try { return fs.readFileSync(LOG, "utf8").slice(logSize); } catch { return ""; } })();
const bad = log.split(/\r?\n/).filter((l) => /magi feed error|NameError|AttributeError|ImportError/.test(l));
check(!bad.length, "5. no error in bridge.log", bad.slice(0, 5));
info(`5. every word it used: ${all.join(" | ")}`);
done();
