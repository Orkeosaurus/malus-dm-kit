// The missing practice scenes (2026-12-28; handoff project-files/briefs/handoff-practice-scenes.md): the real test in
// Foundry of the fifty scenes written for the test card lines that had none. Run from the clone's top folder, with
// nobody in the game and the Gamemaster window in, after the bridge runs the pushed panel code
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//
//   node dm-kit/build-test/practice/test-more-scenes.mjs                         six scenes, one of each sort
//   node dm-kit/build-test/practice/test-more-scenes.mjs --only doors,xp,ooc    the scenes named
//   flags: --cap <DM turns for the whole night, default 12 a scene + 10>, --seed <n, default 7>
//
// (0) nobody is in the game, the Gamemaster window is in, no night is on; (1) a night of only these scenes plays to a
// report; (2) each scene was a run of its own, opened with its own line (the scenario's `say` where it has one, never
// a stage direction of the card), and the DM answered it; (3) what each run's must-sees found, as INFO: a must-see
// "not reached" is a reading for the report, not a failure of this test, but no run at all reaching its must-sees
// is; (4) the table is back on its scene, the practice logins are out and own nothing.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed. It changes nothing outside the sandbox.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const BRIDGE = "http://127.0.0.1:30777";
const LOGS = path.resolve("dm-kit/panel/logs");
const SCEN = path.resolve("dm-kit/practice/scenarios");
const argv = process.argv.slice(2);
const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const ONLY = (arg("--only") ?? "doors,gold-roll,npc-walk,pass-time,world-dice,ooc").split(",").map((s) => s.trim()).filter(Boolean);
const SEED = Number(arg("--seed") ?? 7);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (w) => console.log(`PASS ${w}`);
const fail = (w, got) => { fails++; console.log(`FAIL ${w}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got).slice(0, 600)}` : ""}`); };
const info = (w) => console.log(`INFO ${w}`);
const check = (ok, w, got) => (ok ? pass(w) : fail(w, got));
const done = () => { console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed"); process.exit(fails ? 1 : 0); };
async function bridge(body) {
  const r = await fetch(`${BRIDGE}/practice`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}
const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return null; } };

const card = Object.fromEntries((readJson(path.resolve("dm-kit/sandbox/test-card.json"))?.groups ?? []).flatMap((g) => g.lines).map((l) => [l.id, l]));
const scen = Object.fromEntries(ONLY.map((id) => [id, readJson(path.join(SCEN, `${id}.json`))]));
const missing = ONLY.filter((id) => !scen[id]);
if (missing.length) { console.log(`FAIL no scenario file for: ${missing.join(", ")}`); process.exit(1); }
const opening = (sc) => String(sc.say || card[sc.card]?.say || "").trim();
const CAP = Number(arg("--cap") ?? ONLY.reduce((n, id) => n + Number(scen[id].ends?.dm_turns ?? 45), 0) + 10);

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
const before = await inPage(tableFn);
console.log(`table on "${before.sceneName}", players in: ${before.players.join(", ") || "none"}, Gamemaster window: ${before.gm.join(", ") || "none"}`);
if (before.players.length) { console.log("FAIL run this with nobody in the game"); process.exit(1); }
check(before.gm.length > 0, "0. the Gamemaster window is in (it carries the stand-ins' lines to the DM)", before.gm);
const st0 = await bridge({ op: "status" }).catch((e) => ({ error: e.message }));
check(st0?.ok && st0.state === "idle" && !st0.windows, "0. the bridge answers /practice and no night is on", st0);
if (!(st0?.ok && st0.state === "idle")) done();
for (const id of ONLY) check(opening(scen[id]) && !opening(scen[id]).startsWith("("), `0. ${id} opens with a player's words: "${opening(scen[id]).slice(0, 70)}"`);

// ---------- 1: the night ----------
const start = await bridge({ start: true, only: ONLY, cap: CAP, seed: SEED });
check(start?.ok, `1. POST /practice {start, only: ${ONLY.join(", ")}, cap: ${CAP}, seed: ${SEED}} starts the night`, start);
let on = false, night = null, last = null;
const t0 = Date.now();
const LIMIT_MIN = 25 * ONLY.length + 15;
for (let i = 0; start?.ok && Date.now() - t0 < LIMIT_MIN * 60000; i++) {
  await sleep(5000);
  const st = await bridge({ op: "status" }).catch(() => ({}));
  if (st.refused?.why) { fail("1. the night started", st.refused.why); break; }
  if (st.state === "on") { on = true; night = st.night; }
  if (on && st.state === "idle" && !st.windows) { last = st.last; break; }
  if (i % 12 === 0) info(`the night: ${st.state ?? "?"}, ${st.dm_turns ?? 0} DM turns, run ${st.run ?? "-"} (${Math.round((Date.now() - t0) / 60000)} min)`);
}
check(on, "1. the night began");
check(!!last?.report, "1. the night ended with a report", last);
if (!last?.report && on) {
  info(`no end within ${LIMIT_MIN} minutes: stopping the night`);
  await bridge({ stop: true }).catch(() => null);
}

// ---------- 2 and 3: the runs ----------
const dir = night ? path.join(LOGS, "practice", night) : null;
const files = dir && fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^run-.*\.json$/.test(f)) : [];
const runs = files.map((f) => readJson(path.join(dir, f))).filter(Boolean);
let reachedAll = 0;
for (const id of ONLY) {
  const r = runs.find((x) => x.run?.scenario === id);
  if (!r) { fail(`2. ${id}: a run of its own`, runs.map((x) => x.run?.scenario)); continue; }
  const turns = r.run.dm_turns ?? 0;
  check(turns >= 3 && !r.run.failed, `2. ${id}: the DM took ${turns} turns`, r.run.why);
  const said = (r.records?.actions ?? []).map((a) => a.action?.say ?? "").concat((r.records?.transcript ?? []).map((e) => e.text ?? ""));
  const first = opening(scen[id]);
  check(said.some((s) => String(s).includes(first.slice(0, 40))), `2. ${id}: the run opened with its line`, said.slice(0, 3));
  const not = (r.run.findings ?? []).filter((f) => f.check === "must-see").map((f) => String(f.what).replace(/^not reached: /, ""));
  const must = scen[id].must_see ?? [];
  if (must.length && !not.length) reachedAll++;
  const breaks = (r.run.findings ?? []).filter((f) => f.weight === "break").length;
  info(`3. ${id}: must-see ${must.filter((m) => !not.includes(m)).join(", ") || "none"} reached${not.length ? `; NOT reached: ${not.join(", ")}` : ""}; ${breaks} break${breaks === 1 ? "" : "s"} found`);
}
check(reachedAll > 0, `3. ${reachedAll} of ${ONLY.length} runs reached every must-see (none at all would mean the must-sees cannot be reached)`);
if (last?.report) info(`the report: dm-kit/practice/reports/${last.report}`);

// ---------- 4: afterwards ----------
const after = await inPage(tableFn);
check(after.scene === before.scene, `4. the table is back on "${before.sceneName}"`, after.sceneName);
check(!after.practiceIn.length, "4. the practice logins are out", after.practiceIn);
try {
  const out = execFileSync("node", ["tools/practice-logins.mjs", "--check"], { encoding: "utf8" });
  check(/All checks passed/.test(out), "4. no practice login owns anything, none has a character", out);
} catch (e) { fail("4. tools/practice-logins.mjs --check", String(e.stdout ?? e.message)); }
done();
