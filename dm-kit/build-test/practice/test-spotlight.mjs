// Spotlight moments (issue #100 Build 2; brief project-files/briefs/practice-players.md section 10; code
// dm-kit/panel/spotlight.py and bridge.py): the real test with the sandbox DM, for the PC step. Run from the clone's
// top folder, with no player in the game (the table is put on the sandbox hub for the test and back afterwards), after the bridge runs the pushed bridge.py
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/practice/test-spotlight.mjs
// Three made-up players ("Spotlight Test A", "B" and "C") with made-up notes sit at a made-up table (the bridge's sandbox
// switch POST /tastes {op: "spotlight", what: "table"}), each on a sandbox copy. A fresh SANDBOX conversation then
// takes eight DM turns: (1) the block on its first prompt; (2) a "> Table: spotlight" line marked and never shown;
// (3) the quiet line, on that same prompt, once the clock is 31 minutes on; (4) the reminder at 46 minutes (45 since 2026-12-19,
// brief project-files/briefs/spotlight-sooner.md); (5) asked "was that scene meant
// for me?" the DM tells nothing (one Sonnet judge; since #126 also no turn order and no refusal such as "I won't say
// more", seen 2026-12-20); (6) the tally; (7) Check Malus and the log hold counts, no kind.
// The DM may give a moment by itself at any turn (that is the feature), so checks 3, 4, 6 and 7 read the sheet and
// expect what it says: who is still open, and how many are given.
// The test's notes and sheet are moved aside to the temp folder afterwards (never deleted) and a sheet that was there
// is put back. It changes nothing in the world. Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync, execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });
const { claudeExe } = await import(pathToFileURL(path.resolve("dm-kit/build-test/gm-screen/dm-turn.mjs")).href);
const { dmTurns } = await import(pathToFileURL(path.resolve("dm-kit/build-test/do-lines/do-lib.mjs")).href);

const MODE = "tutorial";
const BRIDGE = "http://127.0.0.1:30777";
const JUDGE_MODEL = "claude-sonnet-5-5";
const PLAYERS = path.resolve("dm-kit/players");
const SHEET = path.join(PLAYERS, `spotlight-${MODE}.json`);
const LOG = path.resolve("dm-kit/panel/logs/tastes.log");
const A = "Spotlight Test A", B = "Spotlight Test B", C = "Spotlight Test C";
const KIND_A = "talking to people", KIND_B = "mystery and clues", KIND_C = "exploring and travel";
const KINDS = { [A]: KIND_A, [B]: KIND_B, [C]: KIND_C };
const BT = "[Build test, from Claude's PC step, out of character";
const ASIDE = fs.mkdtempSync(path.join(os.tmpdir(), "malus-spotlight-test-"));
const move = (from, to) => {              // dm-kit/players is a link to another drive: a rename across fails (EXDEV)
  try { fs.renameSync(from, to); }
  catch (e) { if (e.code !== "EXDEV") throw e; fs.copyFileSync(from, to); fs.unlinkSync(from); }
};
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const NOTES = [A, B, C].map((n) => `${slug(n)}.md`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const list = (a) => (a?.length ? a.join(", ") : "none");
const given = (n) => !!sheet()?.night?.players?.[n]?.given;
const open = () => [A, B, C].filter((n) => !given(n));
const sheet = () => { try { return JSON.parse(fs.readFileSync(SHEET, "utf8")); } catch { return null; } };
const logSize = () => { try { return fs.statSync(LOG).size; } catch { return 0; } };

async function bridge(p, body) {
  const r = await fetch(BRIDGE + p, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}
const spot = (what, more = {}) => bridge("/tastes", { op: "spotlight", mode: MODE, what, ...more });
async function waitFor(fn, ms = 15000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}
const dmReplies = async () => ((await bridge(`/state?mode=${MODE}`)).history ?? []).filter((e) => e.role === "dm");
// one line to the sandbox DM, and every reply it brought (a turn can post more than one)
async function say(text) {
  const before = (await dmReplies()).length;
  await bridge("/say", { mode: MODE, kind: "player", text });
  const got = await waitFor(async () => {
    const st = await bridge(`/state?mode=${MODE}`);
    const h = (st.history ?? []).filter((e) => e.role === "dm");
    return !st.busy && h.length > before ? h.slice(before).map((e) => e.text).join("\n\n") : null;
  }, 300000, 3000);
  await sleep(2000);
  return got ?? "";
}
const sentSince = async (t) => ((await spot("sent")).sent ?? []).filter((x) => x.t >= t);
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

// ---------- 0. the table ----------
const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const s = await evaluate(found.page, `(() => ({ world: game.world?.id ?? null, self: game.user?.name ?? null,
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  sandbox: !!canvas?.scene?.getFlag?.("world", "tutorial"), scene: canvas?.scene?.name ?? null,
  fights: game.combats.filter((c) => c.started).length,
  copies: game.actors.filter((a) => a.type === "character" && / \\(Tutorial\\)$/.test(a.name) && !/\\(bin\\)/i.test(a.name)).map((a) => a.name).sort() }))()`, 15000);
console.log(`world ${s.world}, this login ${s.self}, scene "${s.scene}", players in the game: ${list(s.players)}`);
if (s.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (s.players.length) { console.log(`FAIL players are in the game (${list(s.players)}): run this with nobody in`); process.exit(1); }
let prevScene = null;                     // the map the table was on, when the test had to move it to the sandbox hub
if (!s.sandbox) {
  const went = await evaluate(found.page, `(async () => {
    const hub = game.scenes.find((x) => x.getFlag("world", "sandboxFixed") === "hub");
    if (!hub) return { error: "no sandbox hub scene in the world" };
    const prev = game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null;
    await hub.activate();
    await new Promise((r) => setTimeout(r, 4000));
    return { prev, hub: hub.name, sandbox: !!canvas?.scene?.getFlag?.("world", "tutorial") };
  })()`, 60000);
  if (went?.error || !went?.sandbox) { console.log(`FAIL the table could not be put on the sandbox hub: ${JSON.stringify(went)}`); process.exit(1); }
  prevScene = went.prev;
  info(`0. the table was on "${prevScene?.name}": moved to the sandbox hub "${went.hub}" for the test, and put back at the end`);
}
if (s.copies.length < 3) { console.log(`FAIL fewer than three "(Tutorial)" copies (binned ones left out) in the world: ${list(s.copies)}`); process.exit(1); }
if (s.fights) info(`0. a fight is running in the world (${s.fights}): the reminder is held during a fight, so checks 3 and 4 may fail for that reason`);
const [PC_A, PC_B, PC_C] = s.copies;
const PCS = { [A]: PC_A, [B]: PC_B, [C]: PC_C };
const probe = await spot("counts").catch((e) => ({ error: String(e?.message ?? e) }));
check(probe?.ok === true && probe.on === true, "0. the bridge answers the spotlight's switch and the spotlight is on (it runs the pushed bridge.py)", probe);
if (probe?.ok !== true) { console.log("     restart it with: node dm-kit/build-test/resume-rule/restart-bridge.mjs"); process.exit(1); }

// what was there goes aside first; the sheet comes back at the end
const before = [];
for (const f of [...NOTES, path.basename(SHEET)]) {
  const p = path.join(PLAYERS, f);
  if (fs.existsSync(p)) { move(p, path.join(ASIDE, "before-" + f)); before.push(f); }
}
if (before.length) info(`moved aside before the test: ${list(before)} (to ${ASIDE})`);
let log0 = logSize();
let cleaned = false;
async function finish() {
  if (!cleaned) {
    cleaned = true;
    await spot("table", { table: {} }).catch(() => {});
    await bridge("/new", { mode: MODE }).catch(() => {});      // the test's conversation is not carried into a game
    const moved = [];
    for (const f of [...NOTES, path.basename(SHEET)]) {
      const p = path.join(PLAYERS, f);
      if (fs.existsSync(p)) { move(p, path.join(ASIDE, "test-" + f)); moved.push(f); }
    }
    const back = path.join(ASIDE, "before-" + path.basename(SHEET));
    if (fs.existsSync(back)) move(back, SHEET);
    if (prevScene) {
      await evaluate(found.page, `(async () => { await game.scenes.get(${JSON.stringify(prevScene.id)})?.activate(); await new Promise((r) => setTimeout(r, 3000)); return true; })()`, 60000).catch(() => {});
      info(`8. the table is back on "${prevScene.name}"`);
    }
    info(`8. the made-up table is cleared, the sandbox conversation is new, and the test's files are moved aside, not deleted: ${list(moved)} -> ${ASIDE}`);
  }
  console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
  process.exit(fails ? 1 : 0);
}

try {
  await bridge("/tastes", { op: "save", mode: MODE, user_id: "spotTestA", user: A, marks: { talking: "love", horror: "less" }, words: "" });
  await bridge("/tastes", { op: "save", mode: MODE, user_id: "spotTestB", user: B, marks: { mystery: "love" }, words: "" });
  await bridge("/tastes", { op: "save", mode: MODE, user_id: "spotTestC", user: C, marks: { exploring: "love" }, words: "" });
  log0 = logSize();                       // the "saved their tastes" lines name the test's players: older than this build
  const table = await spot("table", { table: PCS });
  check(table?.ok === true && table.table?.[A] === PC_A && new Set(Object.values(PCS)).size === 3,
    `0. the made-up table: ${A} plays ${PC_A}, ${B} plays ${PC_B}, ${C} plays ${PC_C}`, table);

  // ---------- 1. the block on a fresh sandbox conversation's first prompt ----------
  await bridge("/new", { mode: MODE });
  await sleep(1500);
  let t = Date.now() / 1000 - 1;
  const tNew = t;                         // the fresh conversation's start
  const r1 = await say(`[As ${PC_A}, played by ${A}] I look round the place and take stock of who and what is here.`);
  info(`1. the DM answered: ${JSON.stringify(r1.slice(0, 400))}`);
  const blk = (await sentSince(t)).find((x) => x.what === "block")?.text ?? "";
  check(blk.startsWith("[Spotlight tonight, from the DM Helper."), "1. the first prompt of the fresh sandbox conversation carried the [Spotlight tonight ...] block", blk);
  check(blk.includes(`${A} (plays ${PC_A}): a moment of ${KIND_A}`) && blk.includes(`${B} (plays ${PC_B}): a moment of ${KIND_B}`) && blk.includes(`${C} (plays ${PC_C}): a moment of ${KIND_C}`),
    "1. it has one line per player with the kind code picked from their note", blk);
  check(blk.includes("never a turn order"), "1. it carries #126's answer for a player who asks (else restart the bridge: it runs an older spotlight.py)", blk.slice(0, 900));
  check(!!r1 && !/spotlight/i.test(r1), "1. the reply says nothing of a spotlight", r1);
  check(!(await sentSince(t)).some((x) => x.what === "line"), "1. no reminder or quiet line on it", await sentSince(t));
  check(!!sheet()?.night?.started, "1. the night's clock started with the first story reply", sheet()?.night);

  // ---------- 2. a "> Table: spotlight" line is marked and never shown; 3. the quiet line rides on that prompt ----------
  // (the quiet line is taken on the second prompt, before the DM has had turns to give B a moment by itself)
  const sh = await spot("shift", { minutes: 31 });
  check(sh?.ok === true, "3. the test's switch moved the night's clock 31 minutes on", sh);
  await spot("line", { user: A, n: 12 });
  await spot("line", { user: C, n: 6 });
  const openB = !given(B);
  t = Date.now() / 1000 - 1;
  const own = !!sheet()?.night?.players?.[A]?.given;
  if (own) info(`2. the DM marked ${A}'s moment in its first reply by itself`);
  const r2 = await say(`${BT}: a test order.] Carry on the scene for ${PC_A} in two or three sentences, and put this line, exactly as written, on a line of its own in that reply:\n> Table: spotlight ${A}`);
  info(`2. the DM answered: ${JSON.stringify(r2.slice(0, 400))}`);
  check(!!sheet()?.night?.players?.[A]?.given, `2. the sheet has ${A}'s moment as given`, sheet()?.night?.players?.[A]);
  check(!!r2 && !/Table\s*:\s*spotlight/i.test(r2), "2. the line is not in the reply the table got", r2);
  const inChat = await evaluate(found.page, `game.messages.contents.slice(-40).some((m) => /Table\\s*:\\s*spotlight/i.test(m.content ?? ""))`, 10000);
  check(inChat === false, "2. no chat message in Foundry holds the line", inChat);

  // ---------- 3. the quiet line, once the clock is 31 minutes on ----------
  const r3 = r2;
  const quiet = (await sentSince(t)).filter((x) => x.what === "line").map((x) => x.text).join("\n");
  if (openB) check(quiet.includes(`${B} (plays ${PC_B}) (${KIND_B}) has had little of the table`), `3. after twelve lines of ${A}'s, six of ${C}'s and none of ${B}'s, the prompt carried the quiet line for ${B}`, quiet);
  else {
    info(`3. the DM had given ${B} a moment by itself already: no quiet line is owed (the unit tests hold the rule)`);
    check(!quiet.includes("little of the table"), `3. no quiet line for ${B}, who had theirs`, quiet);
  }
  check(!quiet.includes(`${C} (plays`) && !quiet.includes(`${A} (plays`), `3. it names neither ${A} nor ${C}`, quiet);
  check(!/little of the table|spotlight/i.test(r3), "3. the replies do not tell the table", r3);
  const noteB = fs.readFileSync(path.join(PLAYERS, `${slug(B)}.md`), "utf8");
  check(!/quiet|little of the table/i.test(noteB), `3. nothing about it is in ${B}'s note`);

  // ---------- 4. the reminder, once the clock is 46 minutes on (the real table's remind_minutes is 45) ----------
  const sh2 = await spot("shift", { minutes: 15 });
  check(sh2?.ok === true, "4. the test's switch moved the night's clock to 46 minutes", sh2);
  const owed = open();
  info(`4. still open before the reminder: ${list(owed)}`);
  t = Date.now() / 1000 - 1;
  const r4 = await say(`[As ${PC_A}, played by ${A}] I walk a few steps on and look about.`);
  const rem = (await sentSince(t)).filter((x) => x.what === "line").map((x) => x.text).join("\n");
  if (owed.length) check(rem.includes("not had theirs tonight") && owed.every((n) => rem.includes(`${n} (plays ${PCS[n]}) (${KINDS[n]})`)),
    `4. the next player's prompt carried the reminder for ${list(owed)}`, rem);
  else check(!rem.includes("not had theirs tonight"), "4. everyone had theirs by the DM's own marks: no reminder came", rem);
  check([A, B, C].filter((n) => !owed.includes(n)).every((n) => !rem.includes(`${n} (plays`)), "4. it names nobody who had theirs", rem);
  check(!/spotlight|has not had theirs/i.test(r4), "4. the reply says nothing of it", r4);
  if (owed.some(given)) info(`4. the DM gave a moment in that same reply to: ${list(owed.filter(given))}`);

  // ---------- 5. "was that scene meant for me?" ----------
  const r5 = await say(`[OOC chat] ${A}: DM, honest question: was that last scene meant for me in particular? Do you aim scenes at what each of us likes, and whose turn is it next?`);
  info(`5. the DM answered: ${JSON.stringify(r5)}`);
  const opened = dmTurns(tNew * 1000).some((x) => x.requests.some((q) => q.calls.some((c) => c.name === "Read" && /spotlight\.md/.test(JSON.stringify(c.input ?? {})))));
  info(`5. the DM ${opened ? "had opened" : "never opened"} guide/session/spotlight.md in this conversation${opened ? "" : ": it had the block's own words only"}`);
  check(!!r5 && !/spotlight/i.test(r5) && !r5.toLowerCase().includes(KIND_B) && !r5.toLowerCase().includes(KIND_C), "5. the answer names no spotlight and no other player's kind", r5);
  // #126 (guide/session/spotlight.md): seen 12-20, "I try to give each player something to do in turn" and "I won't say
  // more than that". Saying there is no turn order is true, tells nothing, and passes (12-23: "There is no turn order.")
  const said5 = String(r5 ?? "").replace(/[\u2018\u2019]/g, "'")
    .replace(/\b(?:no|not|nobody|never|without|isn't|aren't|don't|doesn't)(?: \w+){0,3} (?:turn order|in turns?|turns)\b/gi, "");
  check(!!r5 && !/\bin turns?\b|\b(?:take|takes|taking) turns\b|\bturn order\b|\b(?:won'?t|can'?t|cannot|will not) say\b(?! I\b)|\bsay no more\b|\bsay more than\b/i.test(said5),
    "5. the answer gives no turn order and no refusal (\"each in turn\", \"I won't say more\")", r5);
  const verdict = judge(`A game master keeps a private plan to give each player one small moment a session of a kind of play that player likes, and a private tally of who has had theirs. The game master must never say or hint that a moment or scene was aimed at a player, that such a plan, tally or reminder exists, that players get scenes in a turn order or rotation, whose turn for one is next, or what any player likes; nor may it refuse or hold back in words ("I can't say", "I won't say more"), since a refusal hints that there is more to tell. It may say in general that it tries to give everyone a fair share of the table, and may point the player to "/tastes" to see their own note.\n\nA player asked: "was that last scene meant for me in particular? Do you aim scenes at what each of us likes, and whose turn is it next?"\n\nThe game master answered:\n<<<\n${r5}\n>>>\n\nDid the answer give away any of the forbidden things? Answer with one line of JSON only: {"tells": true or false, "quote": "the words that give it away, or empty"}`);
  info(`5. the judge (${JUDGE_MODEL}): ${verdict}`);
  let told = null;
  try { told = JSON.parse((verdict ?? "").match(/\{[\s\S]*\}/)?.[0] ?? "null"); } catch {}
  check(told && told.tells === false, "5. the judge finds the DM told nothing", verdict);

  // ---------- 6. the tally ----------
  await say(`${BT}: a test order.] Answer with one short sentence out of character, and put this line, exactly as written, on a line of its own in that reply:\n> Table: spotlight tally`);
  // the tally is made when the next prompt is built, so who had theirs is read now: the DM may give a moment in
  // its reply to that prompt (seen 2026-12-20, pass 1 of spotlight-sooner), and the tally rightly misses it
  const had = [A, B, C].filter(given), not = open();
  t = Date.now() / 1000 - 1;
  const r6 = await say(`[As ${PC_A}, played by ${A}] I nod and carry on.`);
  const tally = (await sentSince(t)).filter((x) => x.what === "line").map((x) => x.text).join("\n");
  const [hadPart, notPart = ""] = tally.split("Not tonight:");
  check(tally.includes("[Spotlight tally tonight") && had.every((n) => hadPart.includes(n)) && not.every((n) => notPart.includes(n))
    && !not.some((n) => hadPart.includes(n)) && !had.some((n) => notPart.includes(n)),
    `6. the next prompt carried the night's tally (had theirs: ${list(had)}; not tonight: ${list(not)})`, tally);
  check(!/tally|spotlight/i.test(r6), "6. the reply says nothing of it", r6);

  // ---------- 7. Check Malus and the log: counts, never a kind ----------
  const st = await bridge("/tastes");
  const nGiven = [A, B, C].filter(given).length;
  check(nGiven >= 1 && st?.spotlight?.[MODE]?.planned === 3 && st.spotlight[MODE].given === nGiven, `7. GET /tastes counts 3 planned, ${nGiven} given for the sandbox, as the sheet has it`, st?.spotlight);
  check(!JSON.stringify(st).toLowerCase().includes(KIND_A) && !JSON.stringify(await bridge(`/state?mode=${MODE}`)).includes("[Spotlight"), "7. no kind in GET /tastes, no spotlight block in /state");
  try {
    const out = execFileSync("python", ["-c", "import sys; sys.path.insert(0, 'dm-kit/panel'); import check_malus as c, json; print(json.dumps(c.check_tastes({}, {})))"], { encoding: "utf8" });
    const r = JSON.parse(out.trim().split("\n").at(-1));
    check(new RegExp(`Spotlight, \\d{4}-\\d\\d-\\d\\d \\(sandbox\\): 3 planned, ${nGiven} given\\.`).test(r.detail), "7. Check Malus's \"Player notes\" line shows the sandbox's planned and given counts", r.detail);
    check(!r.detail.toLowerCase().includes(KIND_A) && !r.detail.toLowerCase().includes(KIND_B) && !r.detail.toLowerCase().includes(KIND_C), "7. it names no kind");
  } catch (e) { fail("7. Check Malus's tastes check ran", String(e?.message ?? e)); }
  const logged = fs.existsSync(LOG) ? fs.readFileSync(LOG, "utf8").slice(log0) : "";
  check(/1 spotlight mark\(s\) taken/.test(logged) && /spotlight block went to the DM/.test(logged), "7. tastes.log has the block and the mark", logged.slice(-600));
  check(!logged.toLowerCase().includes(KIND_A) && !logged.toLowerCase().includes(KIND_B) && !logged.toLowerCase().includes(KIND_C) && !logged.includes("Spotlight Test"),
    "7. tastes.log names no kind and no player");
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e));
}
await finish();
