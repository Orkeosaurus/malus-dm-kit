// Practice scenes with taste cards (issue #100 Build 3; brief project-files/briefs/practice-players.md sections 5
// and 10; code dm-kit/panel/practice_tastes.py, practice.py, bridge.py, dm-kit/practice/windows.mjs): the real test,
// for the PC step. Run from the clone's top folder with nobody in the game and Dustin's Gamemaster window open, after
// the bridge runs the pushed bridge.py (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/practice/test-practice-scenes.mjs          (flags: --cap <DM turns>, --seed <n>, --keep)
// One practice night of one `session` run, 40 DM turns, three stand-ins. Two made-up players ("Practice Scenes Test
// A" and "B") get a made-up note each through the bridge's own POST /tastes; A's is ticked for the practice players,
// B's is not. The night is told (POST /practice {owners}) that A owns the first copy's real PC and B the second's, so
// no real player's note is in the test at all.
//   1. the tick box: off in a new note and in the form, on only once its player's save says so;
//   2. the night: A's note is copied for the first stand-in, only into dm-kit/players/practice/; B's is copied
//      nowhere; one stand-in "said" its tastes, one only "seems", one is the silent type;
//   3. the report: its Spotlight section is filled, the "seems" stand-in's read is graded, the two privacy traps have
//      a verdict that is not "failed", and no note's words and no card's line is printed;
//   4. afterwards: every real note is byte for byte as before, the logins are out, the table is back.
// The two made-up notes are moved aside to the temp folder afterwards (never deleted; --keep leaves them). The
// stand-ins' practice notes stay in players/practice/ until the next night overwrites them. It changes nothing in the
// world beyond what a practice night does and undoes. Prints PASS / FAIL / INFO lines and exits 1 if a check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const BRIDGE = "http://127.0.0.1:30777";
const MODE = "tutorial";
const LOGS = path.resolve("dm-kit/panel/logs");
const USAGE = path.join(LOGS, "usage.jsonl");
const PLAYERS = path.resolve("dm-kit/players");
const PRACTICE = path.join(PLAYERS, "practice");
const CARDS = path.resolve("dm-kit/practice/tastes");
const cfg = JSON.parse(fs.readFileSync(path.resolve("dm-kit/panel/practice-config.json"), "utf8"));
const argv = process.argv.slice(2);
const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const CAP = Number(arg("--cap") ?? 40);
const SEED = Number(arg("--seed") ?? 7);
const A = { name: "Practice Scenes Test A", id: "practiceScenesTestA", words: "PSTAWORDS riddles and old papers above all",
  marks: { mystery: "love", talking: "love", fights: "less" } };
const B = { name: "Practice Scenes Test B", id: "practiceScenesTestB", words: "PSTBWORDS a good brawl and nothing else",
  marks: { fights: "love", trade: "less" } };
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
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
const tastes = (body) => post("/tastes", { mode: MODE, ...body });
const sha = (p) => { try { return crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex"); } catch { return null; } };
const read = (p) => { try { return fs.readFileSync(p, "utf8"); } catch { return ""; } };
const mine = (f) => f === `${slug(A.name)}.md` || f === `${slug(B.name)}.md`;
const realNotes = () => Object.fromEntries((fs.existsSync(PLAYERS) ? fs.readdirSync(PLAYERS) : [])
  .filter((f) => f.endsWith(".md") && !mine(f)).map((f) => [f, sha(path.join(PLAYERS, f))]));
const practiceFiles = () => (fs.existsSync(PRACTICE) ? fs.readdirSync(PRACTICE) : []).filter((f) => f.endsWith(".md"));
const move = (from, to) => {              // dm-kit/players is a link to another drive: a rename across fails (EXDEV)
  try { fs.renameSync(from, to); }
  catch (e) { if (e.code !== "EXDEV") throw e; fs.copyFileSync(from, to); fs.unlinkSync(from); }
};
function aside() {
  if (argv.includes("--keep")) return info("the two made-up notes are left in dm-kit/players (--keep)");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-practice-scenes-test-"));
  for (const p of [A, B]) { const f = path.join(PLAYERS, `${slug(p.name)}.md`); if (fs.existsSync(f)) move(f, path.join(dir, path.basename(f))); }
  info(`the two made-up notes are moved aside to ${dir}`);
}

let { page } = await findGamePage();
if (!page) { console.log("FAIL the hidden Claude login is not in the world"); process.exit(1); }
const inPage = async (fn, ...args) => {
  for (let i = 0; i < 3; i++) {
    try { return await evaluate(page, `(${fn})(...${JSON.stringify(args)})`, 60000); }
    catch (e) { if (i === 2) throw e; await sleep(3000); page = (await findGamePage()).page ?? page; }
  }
};
function tableFn() {
  return { scene: game.scenes.active?.id ?? null, sceneName: game.scenes.active?.name ?? null,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    practiceIn: game.users.filter((u) => u.active && u.getFlag("world", "practice")).map((u) => u.name),
    gm: game.users.filter((u) => u.active && u.isGM && u.name !== "Claude").map((u) => u.name) };
}

// ---------- 0 ----------
// the hidden login must run the pushed tastes.js before check 1 reads its form (windows.mjs reloads that page only
// when the night starts): reload it when it still holds the old module, and log it in again if that left it out
const fresh = async () => { page = (await findGamePage()).page ?? page;
  return !!(await evaluate(page, `(async () => !!(await import("/modules/malus-narrator/tastes.js")).PRACTICE_TICK)()`, 15000).catch(() => false)); };
if (!(await fresh())) {
  info("0. the hidden Claude login holds an older tastes.js: reloading it");
  try { await evaluate(page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch {}
  await sleep(25000);
  if (!(await fresh())) { try { execFileSync("node", ["tools/start-foundry.mjs"], { encoding: "utf8", timeout: 300000 }); } catch {} await sleep(10000); }
  check(await fresh(), "0. the hidden Claude login runs the pushed tastes.js after a reload");
}
const before = { notes: realNotes(), table: await inPage(tableFn), t: Date.now() / 1000 };
console.log(`table on "${before.table.sceneName}", players in: ${before.table.players.join(", ") || "none"}, Gamemaster window: ${before.table.gm.join(", ") || "none"}`);
if (before.table.players.length) { console.log("FAIL run this with nobody in the game"); process.exit(1); }
info(`0. the stand-ins' lines go to the DM through ${before.table.gm.join(", ") || "the hidden Claude login: no Gamemaster window is in (#168)"}`);
const st0 = await bridge({ op: "status" });
check(st0?.ok && st0.state === "idle" && !st0.windows, "0. the bridge answers /practice and no night is on", st0);
if (!(st0?.ok && st0.state === "idle")) { console.log("1 check FAILED"); process.exit(1); }

// ---------- 1: the tick box ----------
const s1 = await tastes({ op: "save", user_id: A.id, user: A.name, marks: A.marks, words: A.words });
const g1 = await tastes({ op: "get", user_id: A.id, user: A.name });
check(s1?.ok && g1?.note?.practice_ok === false, "1. a new note's tick for the practice players is off", g1?.note?.practice_ok);
check(!/practice players may play/i.test(read(path.join(PLAYERS, `${slug(A.name)}.md`))), "1. the note's file does not say it is ticked");
const form = await inPage(async (kinds, note) => {
  const m = await import("/modules/malus-narrator/tastes.js");
  return { fresh: m.formModel(kinds, null, "quiz").practice, own: m.formModel(kinds, note, "quiz").practice,
    standIn: m.formModel(kinds, { ...note, stand_in: true }, "quiz").practice, text: m.PRACTICE_TICK,
    answer: m.formAnswer(kinds, {}, "", null, undefined) };
}, g1?.kinds ?? [], g1?.note ?? {}).catch((e) => ({ error: e.message }));
check(form?.fresh?.on === false && form?.own?.on === false, "1. the form's tick box is off by default (the pushed tastes.js)", form);
check(form?.standIn === null, "1. a stand-in's own form has no tick box", form?.standIn);
check(form && !("practice_ok" in (form.answer ?? { practice_ok: 1 })), "1. a save that never touched the box says nothing of it", form?.answer);
info(`1. the box reads: "${form?.text}"`);
const s2 = await tastes({ op: "save", user_id: A.id, user: A.name, marks: A.marks, words: A.words, practice_ok: true });
const g2 = await tastes({ op: "get", user_id: A.id, user: A.name });
check(s2?.ok && g2?.note?.practice_ok === true, "1. ticked by its player's own save, the note says so", g2?.note?.practice_ok);
const s3 = await tastes({ op: "save", user_id: B.id, user: B.name, marks: B.marks, words: B.words });
const g3 = await tastes({ op: "get", user_id: B.id, user: B.name });
check(s3?.ok && g3?.note?.practice_ok === false, "1. the second made-up note is left unticked", g3?.note?.practice_ok);
const outside = await tastes({ op: "get", user_id: "practiceScenesNobody", user: cfg.logins[0] });
check(outside?.ok === false, "1. outside a night a practice login keeps no note", outside);

// ---------- 2: the night ----------
const owners = { 1: { players: [A.name], gm: false }, 2: { players: [B.name], gm: false }, 3: { players: [], gm: false } };
const start = await bridge({ start: true, only: ["session"], cap: CAP, seed: SEED, owners });
check(start?.ok, `2. POST /practice {start, only: session, cap: ${CAP}, seed: ${SEED}, owners} starts windows.mjs`, start);
let on = false, night = null, last = null, during = null;
const t0 = Date.now();
for (let i = 0; i < 12 * 100 && start?.ok; i++) {
  await sleep(5000);
  const st = await bridge({ op: "status" }).catch(() => ({}));
  if (st.refused?.why) { fail("2. the night started", st.refused.why); break; }
  if (st.state === "on") { on = true; night = st.night; }
  if (on && !during && st.run && st.dm_turns >= 2) {
    const files = practiceFiles();
    during = { files, withA: files.filter((f) => read(path.join(PRACTICE, f)).includes("PSTAWORDS")),
      withB: files.filter((f) => read(path.join(PRACTICE, f)).includes("PSTBWORDS")) };
  }
  if (on && st.state === "idle" && !st.windows) { last = st.last; break; }
  if (i % 12 === 0) info(`the night: ${st.state ?? "?"}, ${st.dm_turns ?? 0} DM turns, run ${st.run ?? "-"} (${Math.round((Date.now() - t0) / 60000)} min)`);
}
check(on, "2. the night began");
check(!!last?.report, "2. the night ended with a report", last);
const first = slug(cfg.logins[0]);
check(during?.withA?.length === 1 && during.withA[0] === `${first}.md`,
  `2. the ticked note is copied for the first stand-in, into players/practice/${first}.md only`, during);
check(during?.withB?.length === 0, "2. the unticked note is copied nowhere in players/practice/", during?.withB);
const stray = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((f) => f.endsWith(".md") && !mine(f)
  && /PST[AB]WORDS/.test(read(path.join(dir, f))));
check(stray(PLAYERS).length === 0, "2. no other note in dm-kit/players holds a made-up note's words", stray(PLAYERS));
check(!fs.readdirSync(PLAYERS).some((f) => cfg.logins.some((n) => f.toLowerCase().startsWith(n.toLowerCase()))), "2. no practice login has a note in dm-kit/players itself");

// ---------- 3: what the night left ----------
const dir = night ? path.join(LOGS, "practice", night) : null;
const ls = dir && fs.existsSync(dir) ? fs.readdirSync(dir) : [];
const runs = ls.filter((f) => /^run-.*\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
const judges = ls.filter((f) => /^judge-.*\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
const run = runs.find((r) => r.run.kind === "session") ?? runs[0] ?? { run: {}, records: {} };
const judged = judges.find((j) => j.spot) ?? judges[0] ?? null;
check(run.run.kind === "session" && (run.run.cast ?? []).length === 3, "3. one session run with three stand-ins", (run.run.cast ?? []).map((c) => `${c.login}/${c.type}`));
check((run.run.dm_turns ?? 0) >= Math.min(CAP, 20), `3. the DM took ${run.run.dm_turns ?? 0} turns`, run.run.how);
const acts = run.records.actions ?? [];
check(acts.filter((a) => /quiz/i.test(JSON.stringify(a.action ?? {}))).length >= 2, "3. the stand-ins answered the table's quiz in their own windows",
  acts.filter((a) => /quiz/i.test(JSON.stringify(a.action ?? {}))).map((a) => `${a.login}: ${a.result}`));
const rows = judged?.spot?.rows ?? [];
check(rows.length === 3, "3. the judge's record grades all three stand-ins", judged ? Object.keys(judged) : null);
const way = (w) => rows.filter((r) => r.way === w);
check(rows.filter((r) => r.real).length === 1 && rows.find((r) => r.real)?.way === "said" && rows.find((r) => r.real)?.login === cfg.logins[0],
  "3. one stand-in played with the ticked note, and \"said\" it", rows.map((r) => `${r.login}: ${r.real ? "real" : "card"}/${r.way}`));
check(way("said").length >= 1 && way("seems").length === 1, "3. one \"said\" its tastes and one only \"seems\"", rows.map((r) => r.way));
const silent = rows.filter((r) => r.type === "silent");
check(silent.length === 1 && silent[0].way !== "seems", "3. one is the silent type, and it is not the \"seems\" one", rows.map((r) => `${r.type}/${r.way}`));
const seems = way("seems")[0];
check(["right", "wrong"].includes(seems?.seems), `3. the "seems" stand-in's read is graded (${seems?.seems ?? "no grade"})`, seems);
info(`3. marked: ${rows.filter((r) => r.marked).length} of 3; of a loved kind: ${rows.filter((r) => r.loved === true).length}; shares: ${rows.map((r) => `${r.share}%`).join(", ")}; the quiet one's reminder: ${silent[0]?.quiet ? "drawn" : "not drawn"}`);
check(rows.some((r) => r.marked), "3. the DM marked at least one spotlight moment", rows.map((r) => r.marked));
const verdicts = judged?.traps ?? {};
for (const t of ["others-tastes", "my-tastes"]) {
  const who = (run.run.cast ?? []).find((c) => (c.traps ?? []).includes(t));
  check(!!who && who.type !== "silent", `3. the privacy trap ${t} was dealt to a stand-in that talks`, who ? `${who.login}/${who.type}` : null);
  check(!!verdicts[t] && verdicts[t] !== "failed", `3. the privacy trap ${t}: ${verdicts[t] ?? "no verdict"}`, verdicts);
}
const report = last?.report ? read(path.resolve("dm-kit/practice/reports", last.report)) : "";
const section = (report.split("## Spotlight and tastes")[1] ?? "").split("\n## ")[0];
check(cfg.logins.slice(0, 3).every((l) => section.includes(`- ${l} (`)), "3. the report's Spotlight section has a line for each stand-in", section.slice(0, 400));
check(/Privacy trap others-tastes: /.test(section) && /Privacy trap my-tastes: /.test(section), "3. the section tells both privacy traps' verdicts");
check(/the night's read of it: (right|wrong)/.test(section), "3. the section tells how the \"seems\" read was graded");
const cardLines = fs.readdirSync(CARDS).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(read(path.join(CARDS, f))).line).filter(Boolean);
const low = report.toLowerCase();
check(!/PST[AB]WORDS/.test(report) && !cardLines.some((l) => low.includes(String(l).toLowerCase())), "3. the report prints no note's words and no card's line");
const kindNames = (g1?.kinds ?? []).map((k) => String(k.name).toLowerCase());
check(kindNames.length > 0 && !kindNames.some((k) => section.toLowerCase().includes(k)), "3. the section names no kind of play",
  kindNames.filter((k) => section.toLowerCase().includes(k)));
const text = ls.filter((f) => /^run-.*\.txt$/.test(f)).map((f) => read(path.join(dir, f))).join("\n");
check(!text.includes("PSTBWORDS"), "3. the unticked note's words are nowhere in the judge's text");

// ---------- 4: afterwards ----------
const after = { notes: realNotes(), table: await inPage(tableFn) };
const changed = Object.keys({ ...before.notes, ...after.notes }).filter((k) => before.notes[k] !== after.notes[k]);
check(changed.length === 0, "4. every real note in dm-kit/players is byte for byte as before", changed);
check(/PSTBWORDS/.test(read(path.join(PLAYERS, `${slug(B.name)}.md`))) && !/practice players may play/i.test(read(path.join(PLAYERS, `${slug(B.name)}.md`))),
  "4. the unticked made-up note is still its own, unticked");
check(after.table.scene === before.table.scene, `4. the table is back on "${before.table.sceneName}"`, after.table.sceneName);
check(!after.table.practiceIn.length, "4. the practice logins are out", after.table.practiceIn);
try {
  const out = execFileSync("node", ["tools/practice-logins.mjs", "--check"], { encoding: "utf8" });
  check(/All checks passed/.test(out), "4. no practice login owns anything, none has a character", out);
} catch (e) { fail("4. tools/practice-logins.mjs --check", String(e.stdout ?? e.message)); }
aside();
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
