// The tutorial played by practice players (issue #100 Build 4; brief project-files/briefs/practice-players.md section 5
// "Build 4" and decision 14; code dm-kit/panel/practice_tutorial.py, practice.py, stand_in.py, bridge.py,
// dm-kit/practice/windows.mjs, HEAD-newcomer.md): the real test, for the PC step. Run from the clone's top folder with
// nobody in the game, no tutorial running and Dustin's Gamemaster window open, after the bridge runs the pushed
// bridge.py (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/practice/test-practice-tutorial.mjs          (flags: --cap <DM turns>, --seed <n>)
// One practice night of one `tutorial-newcomers` run: three plain newcomers who know nothing play the guided tutorial
// on its ready-made characters, up to --cap DM turns (default 150: the run's own cap is 140, so it can reach the end).
//   1. the night: the tutorial is started for it with no host, each stand-in holds one ready-made character, and while
//      it runs the tutorial's cards and papers are kept out of git;
//   2. the run: it reaches the tutorial's last lesson, or the report names the lesson it stuck on;
//   3. the report: a Tutorial part of lesson ids and rule names only. Every name of the tutorial's people and places
//      is looked for in the report, and in every commit message since the test began: none is found;
//   4. afterwards: no tutorial runs, no tutorial report page was added, the sandbox is at its stocked start, the
//      logins are out, the table is back.
// THE TUTORIAL'S STORY IS KEPT FROM DUSTIN (he will play it). This test never prints a name, a map or a word of the DM:
// it counts. The DM's words stay in panel\logs\practice\<night>\ (never committed). Prints PASS / FAIL / INFO lines
// and exits 1 if a check failed.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const BRIDGE = "http://127.0.0.1:30777";
const LOGS = path.resolve("dm-kit/panel/logs");
const USAGE = path.join(LOGS, "usage.jsonl");
const SANDBOX = path.resolve("dm-kit/sandbox");
const T = JSON.parse(fs.readFileSync(path.join(SANDBOX, "tutorial", "tutorial.json"), "utf8"));
const CHARS = JSON.parse(fs.readFileSync(path.join(SANDBOX, "tutorial", "characters.json"), "utf8")).characters.map((c) => c.name);
const cfg = JSON.parse(fs.readFileSync(path.resolve("dm-kit/panel/practice-config.json"), "utf8"));
const argv = process.argv.slice(2);
const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const CAP = Number(arg("--cap") ?? 150);
const SEED = Number(arg("--seed") ?? 11);
const SCEN = "tutorial-newcomers";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (w) => console.log(`PASS ${w}`);
const fail = (w, got) => { fails++; console.log(`FAIL ${w}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got).slice(0, 600)}` : ""}`); };
const info = (w) => console.log(`INFO ${w}`);
const check = (ok, w, got) => (ok ? pass(w) : fail(w, got));
async function post(route, body) {
  const r = await fetch(BRIDGE + route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}
const bridge = (body) => post("/practice", body);
const tutorial = () => post("/tutorial", { op: "status" });
const read = (p) => { try { return fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n"); } catch { return ""; } };   // Python writes CRLF on Windows
const players = T.lessons.filter((l) => (l.track ?? "player") === "player").map((l) => l.id);
// how many names of the tutorial's story a text holds (practice_tutorial.py, the same list the report is scrubbed by):
// a count only, never the names
function storyNames(text) {
  const out = execFileSync("python", ["-c", "import sys; sys.path.insert(0, 'dm-kit/panel'); import practice_tutorial as P; "
    + "t = sys.stdin.read(); n = P.story_names(); print(len(n), len(P.named(t, n)))"], { input: text, encoding: "utf8" }).trim();
  const [all, found] = out.split(/\s+/).map(Number);
  return { all, found };
}
// a text with every name of the tutorial's story blanked, to print a failure's detail (practice_tutorial.scrub)
const scrubbed = (text) => execFileSync("python", ["-c", "import sys; sys.path.insert(0, 'dm-kit/panel'); import practice_tutorial as P; "
  + "sys.stdout.write(P.scrub(sys.stdin.read(), P.story_names()))"], { input: String(text ?? ""), encoding: "utf8" });

let { page } = await findGamePage();
if (!page) { console.log("FAIL the hidden Claude login is not in the world"); process.exit(1); }
const inPage = async (fn, ...args) => {
  for (let i = 0; i < 3; i++) {
    try { return await evaluate(page, `(${fn})(...${JSON.stringify(args)})`, 60000); }
    catch (e) { if (i === 2) throw e; await sleep(3000); page = (await findGamePage()).page ?? page; }
  }
};
function tableFn() {
  const j = game.journal.find((x) => x.getFlag("world", "tutorialReport"));
  return { scene: game.scenes.active?.id ?? null, sceneName: game.scenes.active?.name ?? null,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    practiceIn: game.users.filter((u) => u.active && u.getFlag("world", "practice")).map((u) => u.name),
    gm: game.users.filter((u) => u.active && u.isGM && u.name !== "Claude").map((u) => u.name),
    plays: game.actors.filter((a) => a.getFlag("world", "tutorialPlay")).length,
    reportPages: j ? j.pages.size : 0 };
}

// ---------- 0 ----------
const before = { table: await inPage(tableFn), t: Date.now() / 1000 };
console.log(`players in: ${before.table.players.join(", ") || "none"}, Gamemaster window: ${before.table.gm.join(", ") || "none"}`);
if (before.table.players.length) { console.log("FAIL run this with nobody in the game"); process.exit(1); }
info(`0. the stand-ins' lines go to the DM through ${before.table.gm.join(", ") || "the hidden Claude login: no Gamemaster window is in (#168)"}`);
check(before.table.plays === 0, "0. no tutorial runs in the world (a night refuses to start over one)", before.table.plays);
const st0 = await bridge({ op: "status" });
check(st0?.ok && st0.state === "idle" && !st0.windows, "0. the bridge answers /practice and no night is on", st0);
const tu0 = await tutorial();
check(tu0 && tu0.running === false, "0. the bridge's tutorial record: none running", tu0?.running);
if (!(st0?.ok && st0.state === "idle") || before.table.plays) { console.log("1 check FAILED"); process.exit(1); }
info(`the tutorial's story has ${storyNames("").all} names to look for (never printed)`);

// ---------- 1: the night ----------
const start = await bridge({ start: true, only: [SCEN], cap: CAP, seed: SEED });
check(start?.ok, `1. POST /practice {start, only: ${SCEN}, cap: ${CAP}, seed: ${SEED}} starts windows.mjs`, start);
let on = false, night = null, last = null, during = null;
const t0 = Date.now();
for (let i = 0; i < 12 * 200 && start?.ok; i++) {
  await sleep(5000);
  const st = await bridge({ op: "status" }).catch(() => ({}));
  if (st.refused?.why) { fail("1. the night started", st.refused.why); break; }
  if (st.state === "on") { on = true; night = st.night; }
  if (on && !during && st.run && st.dm_turns >= 2) {
    const tu = await tutorial().catch(() => ({}));
    during = { running: !!tu.running, host: tu.run?.host ?? null, claims: tu.run?.claims ?? {},
      npcs: fs.existsSync(path.join(SANDBOX, "npcs", ".gitignore")), papers: fs.existsSync(path.join(SANDBOX, "handouts", ".gitignore")),
      ignored: (() => { try { return execFileSync("git", ["status", "--porcelain", "--", "dm-kit/sandbox/npcs", "dm-kit/sandbox/handouts"], { encoding: "utf8" })
        .split("\n").filter((l) => l.startsWith("??")).length; } catch { return -1; } })() };
  }
  if (on && st.state === "idle" && !st.windows) { last = st.last; break; }
  if (i % 12 === 0) info(`the night: ${st.state ?? "?"}, ${st.dm_turns ?? 0} DM turns, run ${st.run ?? "-"} (${Math.round((Date.now() - t0) / 60000)} min)`);
}
check(on, "1. the night began");
check(!!last?.report, "1. the night ended with a report", last);
check(during?.running === true, "1. the tutorial was running during the run", during);
check(during && during.host === null, "1. a practice run's tutorial has no host", during?.host);
const claimed = Object.entries(during?.claims ?? {});
check(claimed.length === 3 && claimed.every(([u, a]) => cfg.logins.includes(u) && CHARS.includes(a)) && new Set(claimed.map(([, a]) => a)).size === 3,
  "1. each of the three stand-ins held a different ready-made character", claimed.map(([u]) => u));
check(during?.npcs && during?.papers, "1. while it ran, its cards' and papers' folders kept new files out of git", during);
check(during?.ignored === 0, "1. git saw no new file in those folders while it ran", during?.ignored);

// ---------- 2: the run ----------
const dir = night ? path.join(LOGS, "practice", night) : null;
const ls = dir && fs.existsSync(dir) ? fs.readdirSync(dir) : [];
const runs = ls.filter((f) => /^run-.*\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
const run = runs.find((r) => r.run.scenario === SCEN) ?? { run: {}, records: {} };
check(run.run.kind === "tutorial" && (run.run.cast ?? []).length === 3, "2. one tutorial run with three stand-ins", (run.run.cast ?? []).map((c) => `${c.login}/${c.type}`));
check((run.run.cast ?? []).every((c) => c.type === "plain" && CHARS.includes(c.pc) && !c.traps.length), "2. all three plain newcomers on ready-made characters, no traps");
info(`2. ${run.run.dm_turns ?? 0} DM turns; the run ended: ${run.run.why || "-"}${run.run.cut ? " (cut short)" : ""}${run.run.failed ? ` (FAILED: ${run.run.failed})` : ""}`);
check(!run.run.failed && (run.run.dm_turns ?? 0) >= Math.min(CAP, 20), `2. the DM played the run (${run.run.dm_turns ?? 0} DM turns)`, run.run.failed);
const acts = run.records.actions ?? [];
const kinds = {};
for (const a of acts) { const k = Object.keys(a.action ?? {}).find((x) => x !== "why") ?? "?"; kinds[k] = (kinds[k] ?? 0) + 1; }
info(`2. the newcomers' actions by kind: ${JSON.stringify(kinds)}`);
check(acts.some((a) => a.action?.sheet && /^opened your sheet/.test(a.result ?? "")), "2. a newcomer opened their own sheet", kinds);
const tips = Object.values(run.records.seen ?? {}).flat().filter((s) => /^TIP \(in the Tips box/.test(s)).length;
info(`2. tips the newcomers' windows showed them: ${tips}`);
const report = last?.report ? read(path.resolve("dm-kit/practice/reports", last.report)) : "";
const tsec = (report.split("\n## Tutorial\n")[1] ?? "").split("\n## ")[0];
const endLine = tsec.split("\n").find((l) => l.startsWith("- Reached the end:")) ?? "";
const stuckLine = tsec.split("\n").find((l) => l.startsWith("- Stuck on:")) ?? "";
const stuckOn = (stuckLine.match(/^- Stuck on: ([\w-]+)/) ?? [])[1];
const reached = /^- Reached the end: yes/.test(endLine);
check(reached || players.includes(stuckOn), "2. the run reached the tutorial's last lesson, or the report names the lesson it stuck on",
  { endLine, stuckLine });
info(`2. ${endLine.replace(/^- /, "")} ${stuckLine.replace(/^- /, "")}`);
for (const l of tsec.split("\n").filter((x) => /^- (Lessons reached|Never came up|Where a newcomer got stuck|A clean playthrough)/.test(x))) info(`2. ${l.slice(2)}`);

// ---------- 3: the report ----------
check(!!tsec.trim(), "3. the report has a Tutorial part", report.slice(0, 300));
const want = ["- Reached the end:", "- Stuck on:", "- Lessons reached:", "- Never came up:", "- Skipped", "- Told to some players",
  "- Explained wrong", "- Where a newcomer got stuck:", "- Breaks:", "- Slips and notes:", "- A clean playthrough", "- Clean playthroughs of"];
check(want.every((w) => tsec.includes(w)), "3. the Tutorial part has each of its lines", want.filter((w) => !tsec.includes(w)));
const bullets = tsec.split("\n").filter((l) => l.startsWith("- "));
check(bullets.every((l) => !/"/.test(l)), "3. the Tutorial part quotes no words (lesson ids and rule names only)", bullets.filter((l) => /"/.test(l)).length);
const inReport = storyNames(report);
check(inReport.all > 10 && inReport.found === 0, `3. none of the tutorial's ${inReport.all} people and place names is in the report`, `${inReport.found} found (not printed)`);
const heads = report.split("\n").filter((l) => /^### (Best|Worst): /.test(l));
check(!heads.some((l) => l.includes(SCEN)), "3. the tutorial run is not printed as a transcript (Best or Worst)", heads);
let msgs = "";
try { msgs = execFileSync("git", ["log", `--since=${new Date(before.t * 1000).toISOString()}`, "--format=%B"], { encoding: "utf8" }); }
catch (e) { info(`git log could not be read: ${e.message}`); }
const inCommits = storyNames(msgs);
check(inCommits.found === 0, `3. no commit message since the test began names the tutorial's people or places (${msgs.split("\n").filter((l) => l.startsWith("Auto:")).length} sync commits)`,
  `${inCommits.found} found (not printed)`);
const judges = ls.filter((f) => /^judge-.*\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
const lessons = judges.find((j) => j.lessons)?.lessons ?? null;
check(!!lessons, "3. the judge gave its lesson verdicts", judges.length);
if (lessons) info(`3. the judge's lessons: ${Object.entries(lessons).map(([k, v]) => `${k} ${v}`).join(", ")}`);
const tally = JSON.parse(read(path.resolve("dm-kit/practice/reports/tally.json")) || "{}");
info(`3. the tally's tutorial record: ${JSON.stringify(tally.tutorial?.[SCEN] ?? null)}`);

// ---------- 4: afterwards ----------
const after = { table: await inPage(tableFn) };
const tu1 = await tutorial();
check(tu1?.running === false, "4. no tutorial runs afterwards", tu1?.running);
check(after.table.plays === 0, "4. no play copy is left out of the bin", after.table.plays);
check(after.table.reportPages === before.table.reportPages, "4. the practice run added no Tutorial reports page", [before.table.reportPages, after.table.reportPages]);
check(!fs.existsSync(path.join(SANDBOX, "npcs", ".gitignore")) && !fs.existsSync(path.join(SANDBOX, "handouts", ".gitignore")),
  "4. the sandbox is back at its stocked start (the folders' keep-out files gone)");
check(after.table.scene === before.table.scene, `4. the table is back on its scene`, after.table.sceneName === before.table.sceneName);
check(!after.table.practiceIn.length, "4. the practice logins are out", after.table.practiceIn);
try {
  const out = execFileSync("node", ["tools/practice-logins.mjs", "--check"], { encoding: "utf8" });
  check(/All checks passed/.test(out), "4. no practice login owns anything, none has a character", scrubbed(out));
} catch (e) { fail("4. tools/practice-logins.mjs --check", scrubbed(e.stdout ?? e.message)); }
try {
  const out = execFileSync("python", ["-c", `import sys, json; sys.path.insert(0, "dm-kit/panel"); import usage_report as U
lines = [x for x in U.load(r"${USAGE}") if x.get("t", 0) >= ${before.t}]
by = {}
for x in lines:
    c, _ = U.cost(x); k = x.get("kind") or ("dm" if x.get("mode") == "tutorial" else x.get("mode"))
    s = by.setdefault(k, [0, 0.0]); s[0] += 1; s[1] += c or 0
print(json.dumps({k: [n, round(d, 2)] for k, (n, d) in by.items()}))`], { encoding: "utf8" }).trim();
  info(`cost since the test began, by kind [lines, API-equivalent $]: ${out}`);
} catch (e) { info(`the cost could not be read: ${e.message}`); }
if (last?.report) info(`the report: dm-kit/practice/reports/${last.report}`);
console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);
