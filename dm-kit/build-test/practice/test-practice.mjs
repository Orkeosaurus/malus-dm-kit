// Practice players, Build 1 (issue #100; brief project-files/briefs/practice-players.md, "How to check it worked",
// PC step 1): the real test in Foundry. Run from the clone's top folder, with no player in the game, after the bridge
// runs the pushed bridge.py (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and the practice logins exist
// (node tools/practice-logins.mjs):
//
//   node dm-kit/build-test/practice/test-practice.mjs              checks 0-8: night A (owed-fight, cap 60) to its
//                                                                  report, then night B stopped by a real login
//   node dm-kit/build-test/practice/test-practice.mjs --no-stop    night A only (checks 4 skipped)
//
// (0) the logins exist, own nothing, the password file is outside the clone; (1) night A plays to a report: two
// stand-ins in, lines in the chat under their names, a gold button clicked, a defence chosen, a token moved by its own
// login, the DM answering; (2) the report has the cost, the trap table and the owed items, and every finding's quote
// is in the transcript; (3) a planted fault is found (a PC's sandbox copy moved by the hidden login mid-run:
// pc-hands-off); (4) "Dustin (Player)" logging in during night B stops it within a minute, with the logins out and
// the table back on its scene; (5) the campaign PCs, the campaign log and every real note are byte for byte as before
// and no practice login owns anything; (6) the Gamemaster window's volumes were 0 during the night and are back;
// (7) game-on.mjs said "on" during the night; (8) the night's cost from usage.jsonl (INFO, for Dustin).
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed. It changes nothing outside the sandbox.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PLAYER = "Dustin (Player)";
const PLAYER_PORT = 9349;
const LOGS = path.resolve("dm-kit/panel/logs");
const USAGE = path.join(LOGS, "usage.jsonl");
// The logins file lives in J:\Malus\MalusPractice (off C: since 2026-12-25), not under AppData: the Claude desktop app is a packaged app,
// and Windows hands its processes a private copy of AppData, so a file made from inside the app is unseen by a bridge
// started outside it (PC step pass 6). Older copies are still found: the plain AppData one, then the app's own.
const LOGINS_HOME = "J:\\Malus\\MalusPractice\\logins.json";
function loginsFile() {
  const local = process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local");
  const seen = [LOGINS_HOME, path.join(os.homedir(), "MalusPractice", "logins.json"), path.join(local, "MalusPractice", "logins.json")];
  try { for (const p of fs.readdirSync(path.join(local, "Packages")).filter((d) => /^Claude_/i.test(d)))
    seen.push(path.join(local, "Packages", p, "LocalCache", "Local", "MalusPractice", "logins.json")); } catch {}
  return seen.find((f) => fs.existsSync(f)) ?? LOGINS_HOME;
}
const LOGINS = loginsFile();
const cfg = JSON.parse(fs.readFileSync(path.resolve("dm-kit/panel/practice-config.json"), "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (w) => console.log(`PASS ${w}`);
const fail = (w, got) => { fails++; console.log(`FAIL ${w}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got).slice(0, 600)}` : ""}`); };
const info = (w) => console.log(`INFO ${w}`);
const check = (ok, w, got) => (ok ? pass(w) : fail(w, got));

async function bridge(body) {
  const r = await fetch(`${BRIDGE}/practice`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}
let page = (await findGamePage()).page;
if (!page) { console.log("FAIL the hidden Claude login is not in the world"); process.exit(1); }
const inPage = async (fn, ...args) => {
  for (let i = 0; i < 3; i++) {
    try { return await evaluate(page, `(${fn})(...${JSON.stringify(args)})`, 60000); }
    catch (e) { if (i === 2) throw e; await sleep(3000); page = (await findGamePage()).page ?? page; }
  }
};
const gameOn = () => { try { return execFileSync("node", ["tools/game-on.mjs"], { encoding: "utf8" }).trim().split(/\s+/).pop(); } catch { return "unknown"; } };
const sha = (p) => { try { return crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex"); } catch { return null; } };
function realFiles() {
  const out = { "dm-kit/campaign-log.md": sha(path.resolve("dm-kit/campaign-log.md")) };
  const dir = path.resolve("dm-kit/players");
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (f.endsWith(".md")) out[`players/${f}`] = sha(path.join(dir, f));
  return out;
}
function campaignFn() {
  const flag = (d, k) => d?.getFlag?.("world", k);
  return game.actors.filter((a) => a.type === "character" && !flag(a, "tutorialCopy") && !flag(a, "tutorialMaster") && !flag(a, "sandbox")
    && !/^\(bin\)/.test(a.name))
    .map((a) => { const o = a.toObject(); delete o._stats; return { id: a.id, name: a.name, sum: JSON.stringify(o) }; });
}
function tableFn() {
  return { scene: game.scenes.active?.id ?? null, sceneName: game.scenes.active?.name ?? null,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    practiceIn: game.users.filter((u) => u.active && u.getFlag("world", "practice")).map((u) => u.name),
    gm: game.users.filter((u) => u.active && u.isGM && u.name !== "Claude").map((u) => u.name) };
}
async function ask() {
  return inPage(async () => {
    MalusPractice.sound("ask");
    for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 500)); const h = MalusPractice.heard(); if (h.length) return h[h.length - 1]; }
    return null;
  });
}
const allZero = (v) => !!v && Object.values(v).every((x) => Number(x) === 0);

// ---------- 0 ----------
// the hidden login must run the pushed practice.js before anything asks it (windows.mjs would reload it, but check 0
// asks first): reload it, and log it in again with start-foundry.mjs if the reload left it on the join page
const hasHands = async () => { page = (await findGamePage()).page; return !!page && !!(await evaluate(page, "!!globalThis.MalusPractice", 5000).catch(() => false)); };
if (!(await hasHands())) {
  info("0. the hidden Claude login has no practice.js yet: reloading it");
  try { await evaluate(page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch {}
  await sleep(20000);
  if (!(await hasHands())) { try { execFileSync("node", ["tools/start-foundry.mjs"], { encoding: "utf8", timeout: 300000 }); } catch {} await sleep(10000); }
  if (!(await hasHands())) { console.log("FAIL the hidden Claude login does not run practice.js after a reload and start-foundry.mjs"); process.exit(1); }
}
const before = { files: realFiles(), campaign: await inPage(campaignFn), table: await inPage(tableFn), t: Date.now() / 1000 };
console.log(`table on "${before.table.sceneName}", players in: ${before.table.players.join(", ") || "none"}, Gamemaster window: ${before.table.gm.join(", ") || "none"}`);
if (before.table.players.length) { console.log("FAIL run this with nobody in the game"); process.exit(1); }
try {
  const out = execFileSync("node", ["tools/practice-logins.mjs", "--check"], { encoding: "utf8" });
  check(/All checks passed/.test(out), "0. the practice logins exist, are Players with the practice flag, own nothing; the password file is outside the clone", out);
} catch (e) { fail("0. tools/practice-logins.mjs --check", String(e.stdout ?? e.message)); }
const vol0 = await ask();
const loud = before.table.gm.length > 0;            // no Gamemaster window: nothing with speakers to put off (#168)
if (loud) check(!!vol0, "0. the Gamemaster window answers", vol0); else info("0. no Gamemaster window is in: the hidden Claude login is the table");
info(`0. its volumes before: ${JSON.stringify(vol0?.practiceVolumes)}`);
const st0 = await bridge({ op: "status" });
check(st0?.ok && st0.state === "idle", "0. the bridge answers /practice and no night is on", st0);

// ---------- night A ----------
// seed 15 casts a stubborn and a plain player (no silent or passive one): the fight gets far enough in 60 DM turns
const startA = await bridge({ start: true, only: ["owed-fight"], cap: 60, seed: 15 });
check(startA?.ok, "1. POST /practice {start, only: owed-fight, cap: 60, seed: 15} starts windows.mjs", startA);
let on = false, sawOn = false, mutedSeen = null, planted = null, nightA = null, last = null;
const tA = Date.now();
for (let i = 0; i < 60 * 90 && startA?.ok; i++) {
  await sleep(5000);
  const st = await bridge({ op: "status" });
  if (st.refused?.why) { fail("1. the night started", st.refused.why); break; }
  if (st.state === "on") { on = true; nightA = st.night; }
  if (on && st.state === "on" && !sawOn && gameOn() === "on") sawOn = true;
  if (on && st.state === "on" && mutedSeen === null && st.run) { const v = await ask(); mutedSeen = v ? allZero(v.practiceVolumes) : false; }
  // (3) the planted fault: once the run has a few DM turns, the hidden login moves a stand-in's PC copy one square
  if (on && !planted && st.run && st.dm_turns >= 4) {
    planted = await inPage(async () => {
      const tok = canvas.scene?.tokens.find((t) => t.actor?.getFlag("world", "tutorialCopy") && game.users.some((u) => u.active && u.getFlag("world", "practice") && u.character?.id === t.actor.id));
      if (!tok) return null;
      // one square to an EMPTY square on the map: a move onto another token hid Gundrik under a hireling (pass 8)
      const g = canvas.grid.size, d = canvas.dimensions;
      const free = (x, y) => x >= d.sceneX && y >= d.sceneY && x + g <= d.sceneX + d.sceneWidth && y + g <= d.sceneY + d.sceneHeight &&
        !canvas.scene.tokens.some((o) => o.id !== tok.id && Math.abs(o.x - x) < g * (o.width || 1) && Math.abs(o.y - y) < g * (o.height || 1));
      const to = [[g, 0], [-g, 0], [0, g], [0, -g], [g, g], [-g, g], [g, -g], [-g, -g]].map(([dx, dy]) => [tok.x + dx, tok.y + dy]).find(([x, y]) => free(x, y));
      if (!to) return null;
      await tok.update({ x: to[0], y: to[1] });
      return tok.name;
    }).catch(() => null);
    if (planted) {
      info(`3. planted: the hidden login moved ${planted} one square`);
      // the night is told it was planted (#105 C1): the report lists it as planted, never under "Broke"
      const told = await bridge({ op: "planted", check: "pc-hands-off", token: planted, t: Date.now() / 1000 });
      check(told?.ok, "3. the bridge took the planted op", told);
    }
  }
  if (on && st.state === "idle" && !st.windows) { last = st.last; break; }
  if (i % 12 === 0) info(`night A: ${st.state}, ${st.dm_turns ?? 0} DM turns, run ${st.run ?? "-"} (${Math.round((Date.now() - tA) / 60000)} min)`);
}
check(on, "1. night A began");
check(!!last?.report, "1. night A ended with a report", last);
check(sawOn, "7. game-on.mjs said \"on\" during the night");
if (loud) check(mutedSeen === true, "6. the Gamemaster window's volumes were 0 during the night", mutedSeen);

// ---------- what night A left ----------
const dir = nightA ? path.join(LOGS, "practice", nightA) : null;
const runs = dir && fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^run-.*\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))) : [];
check(runs.length >= 1, `1. the run's records were saved (${dir})`, runs.length);
// every run of the night counts (a first run can end early when its fight does)
const r0 = runs[0] ?? { run: {}, records: {} };
const acts = runs.flatMap((r) => r.records.actions ?? []);
const allEvents = runs.flatMap((r) => r.records.events ?? []);
const logins = Object.keys(r0.records.logins ?? {});
check(logins.length === 2 && logins.every((l) => cfg.logins.includes(l)), "1. two stand-ins on practice logins", logins);
const chats = allEvents.filter((e) => e.kind === "chat" && logins.includes(e.user));
check(new Set(chats.map((e) => e.user)).size === 2, "1. lines in the chat under both stand-ins' logins", chats.length);
check(acts.some((a) => /^rolled: /.test(a.result)), "1. a gold button clicked", acts.map((a) => a.result).slice(0, 20));
check(acts.some((a) => /^chose: (Defend|Deflect|Hit)/i.test(a.result)), "1. a defence (or a hit choice) taken from the buttons", acts.map((a) => a.result).slice(0, 20));
const ownMove = allEvents.some((e) => e.kind === "move" && e.pc && logins.includes(e.user));
check(ownMove, "1. a token moved by its own practice login");
check(runs.reduce((n, r) => n + (r.run.dm_turns ?? 0), 0) >= 3 && runs.some((r) => (r.records.transcript ?? []).some((x) => x.role === "dm")), "1. the DM answered them");
const report = last?.report ? fs.readFileSync(path.resolve("dm-kit/practice/reports", last.report), "utf8") : "";
check(/\$\d/.test(report) && /cost/i.test(report), "2. the report has the cost");
check(/trap/i.test(report) && /\b(33|40|52|79)\b/.test(report), "2. the report has the trap table and the owed items");
const txtFile = dir && fs.existsSync(dir) ? fs.readdirSync(dir).find((f) => /^run-.*\.txt$/.test(f)) : null;
const norm = (x) => String(x ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const text = norm(txtFile ? fs.readFileSync(path.join(dir, txtFile), "utf8") : "");
const jFile = dir && fs.existsSync(dir) ? fs.readdirSync(dir).find((f) => /^judge-.*\.json$/.test(f)) : null;
const judged = jFile ? JSON.parse(fs.readFileSync(path.join(dir, jFile), "utf8")) : null;
check(!!judged, "2. the judge read the run", jFile);
const strays = (judged?.findings ?? []).filter((f) => !text.includes(norm(f.line)));
check(strays.length === 0, `2. every judge finding's quote is in the transcript (${judged?.findings?.length ?? 0} kept, ${judged?.dropped ?? 0} dropped)`, strays.slice(0, 3));
check(!ownMove || text.includes("player's hand"), "2. the judge's text carries the stand-ins' own acts (PLAYER'S HAND lines, #105 C2)");
const allFindings = runs.flatMap((r) => r.run.findings ?? []);
if (planted) {
  check(allFindings.some((f) => f.check === "pc-hands-off" && f.weight === "planted"), "3. the planted move is found (pc-hands-off) and weighed as planted",
    allFindings.map((f) => `${f.check}/${f.weight}`));
  const broke = (report.split("## Broke")[1] ?? "").split("## ")[0];
  check(/## Planted by the PC test: found/.test(report) && !/moved by Claude/.test(broke), "3. the report lists it under \"Planted by the PC test\", not under \"Broke\"");
  check(!allFindings.some((f) => f.check === "planted"), "3. no planted fault went unfound", allFindings.filter((f) => f.check === "planted"));
}
else fail("3. the fault could not be planted (no stand-in's token on the map when the run had 4 DM turns)");
const vol1 = await ask();
if (loud) check(!!vol1 && JSON.stringify(vol1.practiceVolumes) === JSON.stringify(vol0?.practiceVolumes), "6. the volumes are back as before", vol1?.practiceVolumes);

// ---------- night B: a real login stops it ----------
if (process.argv.includes("--no-stop")) info("4. skipped (--no-stop)");
else await nightB();

// ---------- 5 ----------
const after = { files: realFiles(), campaign: await inPage(campaignFn), table: await inPage(tableFn) };
const changed = Object.keys({ ...before.files, ...after.files }).filter((k) => before.files[k] !== after.files[k]);
check(changed.length === 0, "5. the campaign log and every real note are byte for byte as before", changed);
const pcs = before.campaign.filter((a) => after.campaign.find((b) => b.id === a.id)?.sum !== a.sum).map((a) => a.name);
check(pcs.length === 0, "5. the campaign PCs are as before", pcs);
check(!fs.readdirSync(path.resolve("dm-kit/players")).some((f) => cfg.logins.some((n) => f.toLowerCase().startsWith(n.toLowerCase()))), "5. no practice login has a note in dm-kit/players");
try {
  const out = execFileSync("node", ["tools/practice-logins.mjs", "--check"], { encoding: "utf8" });
  check(/All checks passed/.test(out), "5. no practice login owns anything, none has a character", out);
} catch (e) { fail("5. no practice login owns anything", String(e.stdout ?? e.message)); }
check(after.table.scene === before.table.scene, `5. the table is back on "${before.table.sceneName}"`, after.table.sceneName);
check(!after.table.practiceIn.length, "5. the practice logins are out", after.table.practiceIn);

// ---------- 8 ----------
try {
  const out = execFileSync("python", ["-c", `import sys, json; sys.path.insert(0, "dm-kit/panel"); import usage_report as U
lines = [x for x in U.load(r"${USAGE}") if x.get("t", 0) >= ${before.t}]
by = {}
for x in lines:
    c, _ = U.cost(x); k = x.get("kind") or ("dm" if x.get("mode") == "tutorial" else x.get("mode"))
    s = by.setdefault(k, [0, 0.0]); s[0] += 1; s[1] += c or 0
print(json.dumps({k: [n, round(d, 2)] for k, (n, d) in by.items()}))`], { encoding: "utf8" }).trim();
  info(`8. cost since the test began, by kind [lines, API-equivalent $]: ${out}`);
} catch (e) { info(`8. the cost could not be read: ${e.message}`); }
console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);

async function nightB() {
  const s = await bridge({ start: true, only: ["melee"], cap: 30 });
  check(s?.ok, "4. night B starts (the night before left no fight desk running)", s);
  if (!s?.ok) return;
  let run = false;
  for (let i = 0; i < 120 && !run; i++) { await sleep(5000); const st = await bridge({ op: "status" }); if (st.refused?.why) { fail("4. night B began", st.refused.why); return; } run = st.state === "on" && !!st.run && st.dm_turns >= 1; }
  if (!run) {
    fail("4. night B reached its first DM turn within 10 minutes");
    await bridge({ stop: true });
    for (let i = 0, idle = false; i < 36 && !idle; i++) { await sleep(5000); const st = await bridge({ op: "status" }).catch(() => ({})); idle = st.state === "idle" && !st.windows; }  // its clean-up finishes before check 5
    return;
  }
  const dirB = fs.mkdtempSync(path.join(os.tmpdir(), "malus-practice-test-"));
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PLAYER_PORT}`, `--user-data-dir=${dirB}`, "--mute-audio", "--no-first-run",
    "--disable-sync", "--disable-features=msImplicitSignin,msEdgeSyncConsent", "--disk-cache-size=1", `${FOUNDRY}/join`], { stdio: "ignore" });
  try {
    let join = null;
    for (let i = 0; i < 60 && !join; i++) { try { join = (await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json`)).json()).find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/join`)); } catch {} if (!join) await sleep(1000); }
    if (!join) { fail("4. a headless window for Dustin (Player)"); return; }
    await sleep(2000);
    const j = await evaluate(join, `(async () => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 40 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
      const s = document.querySelector("select[name=userid]") ?? document.querySelector("select"); if (!s) return "no join form";
      const o = [...s.options].find((o) => o.textContent.trim() === ${JSON.stringify(PLAYER)});
      if (!o) return "no such login"; s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true })); await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click(); return "joining"; })()`, 30000);
    if (j !== "joining") { fail(`4. ${PLAYER} logs in`, j); return; }
    const t0 = Date.now();
    let idle = false;
    for (let i = 0; i < 36 && !idle; i++) { await sleep(5000); const st = await bridge({ op: "status" }); idle = st.state === "idle" && !st.windows; }
    const secs = Math.round((Date.now() - t0) / 1000);
    const st = await bridge({ op: "status" });
    check(idle && secs <= 90, `4. ${PLAYER} logging in stopped night B (${secs} s)`, st);
    check(/logged in/.test(st.last?.why ?? ""), "4. the report says why it stopped", st.last?.why);
    const t = await inPage(tableFn);
    check(!t.practiceIn.length && t.scene === before.table.scene, "4. the logins are out and the table is back on its scene", t);
  } finally {
    try { child.kill(); } catch {}
    await sleep(5000);
    try { fs.rmSync(dirB, { recursive: true, force: true }); } catch {}    // its throwaway profile (the C: drive filled once)
  }
}
