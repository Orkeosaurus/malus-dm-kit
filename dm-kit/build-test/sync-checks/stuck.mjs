// The PC step of thread "Stop the repo sync's stuck processes" (2026-11-20). On 2026-11-20 the PC had 36 Git
// Bash processes of tools/check-commit.sh (the repo's safety check) left running, the oldest from 22:31 the
// night before. The fix: the check reads git's output from files instead of pipes and gives up at a time
// limit (tools/check-commit.sh), and the sync job counts leftovers in status.json (stuckChecks).
//
//   node dm-kit/build-test/sync-checks/stuck.mjs          look, read only: the stuck checks (who started them,
//                                                         what kind), Git's version, the sync log around them
//   node dm-kit/build-test/sync-checks/stuck.mjs --test   prove the fix in a throwaway clone in %TEMP%: the old
//                                                         and the new check, each run 20 times as the sync job
//                                                         runs it and 8 times through the pre-commit hook, then
//                                                         the time limit; ends only the processes it started
//   node dm-kit/build-test/sync-checks/stuck.mjs --end    ONLY on Dustin's yes: end every bash.exe running
//                                                         check-commit.sh that is over 10 minutes old (with /T,
//                                                         so their git children go too), then look again
//
// Run from the clone's top folder (C:\Users\daldr\repos\malus-dm-kit). Writes no repo file: --test works in its
// own clone under %TEMP% and removes it after. Prints PASS / FAIL / INFO lines; exits 1 if a check failed.
// Windows only. Imports nothing from tools/ (dm-kit is a link to the DM's folder).

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

const REPO = process.cwd();
const MODE = process.argv.includes("--end") ? "end" : process.argv.includes("--test") ? "test" : "look";
const STUCK_MINUTES = 10;
const OLD_CHECK = "d27349b";          // main just before the fix: tools/check-commit.sh with process substitution
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const pass = (what, info = "") => console.log(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, info = "") => { failed++; console.log(`FAIL ${what}${info ? `: ${info}` : ""}`); };
const note = (what) => console.log(`INFO ${what}`);

function ps(script) {
  // -EncodedCommand: no quoting trouble with the paths' spaces and double quotes
  const enc = Buffer.from(script, "utf16le").toString("base64");
  return execFileSync("powershell", ["-NoProfile", "-NonInteractive", "-EncodedCommand", enc],
                      { encoding: "utf8", maxBuffer: 64 << 20, windowsHide: true }).trim();
}

function processes() {
  const out = ps(`Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name,
    @{n='Start';e={ if ($_.CreationDate) { $_.CreationDate.ToString('o') } else { '' } }}, CommandLine |
    ConvertTo-Json -Compress`);
  const list = JSON.parse(out || "[]");
  return (Array.isArray(list) ? list : [list]).map((p) => ({
    pid: p.ProcessId, ppid: p.ParentProcessId, name: p.Name || "", cmd: p.CommandLine || "",
    start: p.Start ? new Date(p.Start) : null,
  }));
}

const isCheck = (p) => /^bash\.exe$/i.test(p.name) && /check-commit(-old)?\.sh/i.test(p.cmd);
const ageMin = (p) => (p.start ? (Date.now() - p.start.getTime()) / 60000 : Infinity);
const hhmm = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} `
  + `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}` : "?");
const short = (s, n = 140) => (s.length > n ? s.slice(0, n) + "..." : s);

function gitExe() {
  const r = spawnSync("where", ["git"], { encoding: "utf8", windowsHide: true });
  return (r.stdout || "").split(/\r?\n/).map((l) => l.trim()).find((l) => /git\.exe$/i.test(l)) || "";
}
function gitBash() {   // as tools/sync-to-repo.ps1 finds it: <Git>\cmd\git.exe -> <Git>\bin\bash.exe
  const g = gitExe();
  return g ? path.join(path.dirname(path.dirname(g)), "bin", "bash.exe") : "";
}

// ---------- look ----------
function look() {
  const all = processes();
  const byPid = new Map(all.map((p) => [p.pid, p]));
  const stuck = all.filter((p) => isCheck(p) && ageMin(p) > STUCK_MINUTES).sort((a, b) => a.start - b.start);
  const v = spawnSync("git", ["--version"], { encoding: "utf8", windowsHide: true });
  note(`git: ${(v.stdout || v.stderr || "").trim()} (${gitExe() || "git.exe not found"})`);
  const bash = gitBash();
  if (bash) {
    const t = spawnSync(bash, ["-c", "if test -x /usr/bin/timeout; then echo timeout=yes; else echo timeout=MISSING; fi; echo runtime=$(uname -r)"],
                        { encoding: "utf8", windowsHide: true, timeout: 30000 });
    const kv = Object.fromEntries((t.stdout || "").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => l.split("=")));
    note(`Git Bash ${bash}: /usr/bin/timeout ${kv.timeout || "?"}; MSYS2 runtime ${kv.runtime || "?"}`);
  }
  note(`stuck safety checks (bash.exe running check-commit.sh, over ${STUCK_MINUTES} minutes old): ${stuck.length}`);
  if (stuck.length) {
    const range = stuck.filter((p) => /--range/.test(p.cmd)).length;
    note(`  kinds: ${range} from the sync's check of incoming commits (--range), ${stuck.length - range} from commits (the pre-commit hook)`);
    note(`  oldest ${hhmm(stuck[0].start)}, newest ${hhmm(stuck[stuck.length - 1].start)}`);
    const stuckPids = new Set(stuck.map((p) => p.pid));
    let gone = 0, inSet = 0;
    for (const p of stuck) {
      const parent = byPid.get(p.ppid);
      if (!parent) gone++; else if (stuckPids.has(parent.pid)) inSet++;
      const kids = all.filter((c) => c.ppid === p.pid && !stuckPids.has(c.pid)).map((c) => `${c.name} ${c.pid}`);
      note(`  pid ${p.pid} started ${hhmm(p.start)} parent ${p.ppid} ${parent ? `${parent.name}${stuckPids.has(parent.pid) ? " (stuck too)" : ""}` : "(gone)"}`
        + `${kids.length ? ` children: ${kids.join(", ")}` : ""} | ${short(p.cmd)}`);
    }
    note(`  parents: ${gone} gone, ${inSet} another stuck check, ${stuck.length - gone - inSet} still running`);
    const tops = stuck.filter((p) => byPid.has(p.ppid) && !stuckPids.has(p.ppid)).map((p) => byPid.get(p.ppid));
    for (const t of [...new Map(tops.map((t) => [t.pid, t])).values()])
      note(`  live parent ${t.name} ${t.pid} started ${hhmm(t.start)} | ${short(t.cmd)}`);
  }
  const dir = path.join(process.env.LOCALAPPDATA || "", "MalusRepoSync");
  try {
    const s = JSON.parse(fs.readFileSync(path.join(dir, "status.json"), "utf8").replace(/^\uFEFF/, ""));
    note(`status.json: ${s.state} at ${s.time}, stuckChecks ${s.stuckChecks ?? "(not written yet: the sync job before this fix)"}; ${short(s.message || "", 200)}`);
  } catch (e) { note(`status.json: unreadable (${e.message})`); }
  try {
    const lines = fs.readFileSync(path.join(dir, "sync.log"), "utf8").split(/\r?\n/).filter(Boolean);
    const when = (l) => { const m = l.match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)/); return m ? new Date(`${m[1]}T${m[2]}`) : null; };
    note(`sync.log: ${lines.length} lines from ${lines[0]?.slice(0, 19)}; "busy; skipped" ${lines.filter((l) => /busy; skipped/.test(l)).length} times`);
    const near = new Set();
    for (const p of stuck) for (const l of lines) {
      const t = when(l);
      if (t && p.start && Math.abs(t - p.start) <= 120000) near.add(l);
    }
    const show = [...near].slice(0, 60);
    if (show.length) { note(`sync.log within 2 minutes of the stuck checks' starts (${near.size} lines${near.size > 60 ? ", first 60" : ""}):`); show.forEach((l) => note(`  ${short(l, 220)}`)); }
    else if (stuck.length) note("sync.log has no line within 2 minutes of any stuck check's start (the log may have been trimmed, or another caller started them)");
  } catch (e) { note(`sync.log: unreadable (${e.message})`); }
  return stuck;
}

// ---------- end (only on Dustin's yes) ----------
async function end() {
  const stuck = processes().filter((p) => isCheck(p) && ageMin(p) > STUCK_MINUTES);
  note(`ending ${stuck.length} stuck safety check(s), each with its children`);
  for (const p of stuck) {
    const r = spawnSync("taskkill", ["/T", "/F", "/PID", String(p.pid)], { encoding: "utf8", windowsHide: true });
    note(`  pid ${p.pid}: ${((r.stdout || "") + (r.stderr || "")).trim().split(/\r?\n/).pop() || `exit ${r.status}`}`);
  }
  await sleep(3000);
  const left = processes().filter((p) => isCheck(p) && ageMin(p) > STUCK_MINUTES);
  if (left.length) fail("stuck safety checks ended", `${left.length} still running: ${left.map((p) => p.pid).join(", ")}`);
  else pass("stuck safety checks ended", `${stuck.length} ended, none left`);
}

// ---------- test (a throwaway clone in %TEMP%) ----------
function run(cmd, args, opts) {
  const t0 = Date.now();
  const r = spawnSync(cmd, args, { encoding: "utf8", windowsHide: true, timeout: 180000, ...opts });
  return { code: r.status, err: ((r.stderr || "") + (r.error ? ` ${r.error.message}` : "")).trim(), ms: Date.now() - t0 };
}

async function phase(label, { clone, tag, bash, script, env }) {
  const g = (...a) => run("git", ["-C", clone, ...a], { env });
  const started = Date.now();
  const codes = {}, slow = [];
  let max = 0;
  for (let i = 0; i < 20; i++) {                                  // as the sync job: bash.exe <script> --range A..B
    const r = run(bash, [path.join(clone, "tools", script), "--range", "HEAD~30..HEAD"], { env });
    codes[r.code] = (codes[r.code] || 0) + 1; max = Math.max(max, r.ms);
    if (r.code !== 0) slow.push(`range run ${i + 1}: exit ${r.code} ${short(r.err, 160)}`);
  }
  let commits = 0;
  for (let i = 0; i < 8; i++) {                                   // as the sync's commits: through the pre-commit hook
    fs.writeFileSync(path.join(clone, "zz-hook-test.md"), `hook test ${label} ${i}\n`);
    g("add", "zz-hook-test.md");
    const r = g("commit", "-q", "-m", `hook test ${label} ${i}`);
    max = Math.max(max, r.ms);
    if (r.code === 0) commits++; else slow.push(`commit ${i + 1}: exit ${r.code} ${short(r.err, 160)}`);
  }
  await sleep(5000);
  const left = processes().filter((p) => p.cmd.includes(tag) && p.start && p.start.getTime() >= started - 2000);
  note(`${label}: 20 runs as the sync job (exit codes ${JSON.stringify(codes)}), ${commits}/8 commits through the hook, slowest ${max} ms`);
  slow.slice(0, 5).forEach((s) => note(`  ${s}`));
  note(`${label}: processes of this test still running 5 s after: ${left.length}`);
  left.slice(0, 12).forEach((p) => note(`  ${p.name} ${p.pid} parent ${p.ppid} started ${hhmm(p.start)} | ${short(p.cmd)}`));
  return { codes, commits, left };
}

function endOwn(tag) {   // only processes whose command line points into this test's own folder
  for (const p of processes().filter((p) => p.cmd.includes(tag) && p.pid !== process.pid))
    spawnSync("taskkill", ["/T", "/F", "/PID", String(p.pid)], { windowsHide: true });
}

async function test() {
  if (!fs.existsSync(path.join(REPO, ".git")) || !fs.existsSync(path.join(REPO, "tools", "check-commit.sh")))
    return fail("start", `run it from the clone's top folder (now in ${REPO})`);
  const bash = gitBash();
  if (!bash || !fs.existsSync(bash)) return fail("start", `Git Bash not found (${bash || "no git.exe on PATH"})`);
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "malus-check-test-"));
  const tag = path.basename(base);
  const clone = path.join(base, "repo");
  const env = { ...process.env, GIT_AUTHOR_NAME: "check test", GIT_AUTHOR_EMAIL: "check-test@localhost",
                GIT_COMMITTER_NAME: "check test", GIT_COMMITTER_EMAIL: "check-test@localhost" };
  note(`throwaway clone: ${clone}`);
  try {
    let r = run("git", ["clone", "-q", "--no-hardlinks", REPO, clone], { env });
    if (r.code !== 0) return fail("clone", r.err);
    run("git", ["-C", clone, "config", "core.hooksPath", "tools/git-hooks"], { env });
    const old = spawnSync("git", ["-C", REPO, "show", `${OLD_CHECK}:tools/check-commit.sh`], { encoding: "utf8" }).stdout || "";
    if (!old.includes("< <(")) return fail("old check", `could not read it from ${OLD_CHECK}`);
    const fresh = fs.readFileSync(path.join(REPO, "tools", "check-commit.sh"), "utf8");
    if (fresh.includes("< <(")) return fail("new check", "the clone's tools/check-commit.sh is still the old one: sync first");

    // Before: the old check, through the hook too (the hook runs tools/check-commit.sh)
    fs.writeFileSync(path.join(clone, "tools", "check-commit.sh"), old);
    const before = await phase("old check", { clone, tag, bash, script: "check-commit.sh", env });
    if (before.left.length) note(`the leak came back with the old check: ${before.left.length} process(es) left, ending them (this test's own)`);
    else note("the old check left nothing this time (the leak did not show in 28 runs)");
    endOwn(tag);
    await sleep(2000);

    // After: the new check
    fs.writeFileSync(path.join(clone, "tools", "check-commit.sh"), fresh);
    const after = await phase("new check", { clone, tag, bash, script: "check-commit.sh", env });
    if (after.codes[0] === 20 && after.commits === 8) pass("new check runs", "20 sync-style runs exit 0, 8 hook commits go in");
    else fail("new check runs", `exit codes ${JSON.stringify(after.codes)}, ${after.commits}/8 commits`);
    if (after.left.length === 0) pass("new check leaves nothing running");
    else fail("new check leaves nothing running", `${after.left.length} left`);
    endOwn(tag);

    // The time limit: a limit too short to finish must end the check with 124 and leave nothing behind
    const started = Date.now();
    const limits = {};
    for (const s of ["0.05", "0.2", "0.5"]) {
      const t = run(bash, [path.join(clone, "tools", "check-commit.sh"), "--range", "HEAD~30..HEAD"],
                    { env: { ...env, CHECK_COMMIT_SECONDS: s } });
      limits[s] = `${t.code} in ${t.ms} ms${/gave up/.test(t.err) ? " (gave up)" : ""}`;
    }
    note(`time limit runs: ${JSON.stringify(limits)}`);
    await sleep(5000);
    const timedLeft = processes().filter((p) => p.cmd.includes(tag) && p.start && p.start.getTime() >= started - 2000);
    const gaveUp = Object.values(limits).filter((v) => /^124 .*gave up/.test(v)).length;
    if (gaveUp >= 1 && Object.values(limits).every((v) => /^(124|0) /.test(v))) pass("time limit", `${gaveUp} of 3 gave up with exit 124`);
    else fail("time limit", JSON.stringify(limits));
    if (timedLeft.length === 0) pass("time limit leaves nothing running");
    else { fail("time limit leaves nothing running", `${timedLeft.length} left`); timedLeft.slice(0, 8).forEach((p) => note(`  ${p.name} ${p.pid} | ${short(p.cmd)}`)); }
    endOwn(tag);
  } finally {
    await sleep(1000);
    // the throwaway clone only: under %TEMP%, made above, and no links in it (git checks out plain folders)
    if (base.startsWith(os.tmpdir()) && path.basename(base).startsWith("malus-check-test-")) {
      try { fs.rmSync(base, { recursive: true, force: true }); note("throwaway clone removed"); }
      catch (e) { note(`throwaway clone left at ${base}: ${e.message}`); }
    }
  }
}

if (process.platform !== "win32") { console.log("FAIL start: Windows only (the PC step)"); process.exit(1); }
if (MODE === "look") look();
else if (MODE === "end") { await end(); look(); }
else await test();
process.exit(failed ? 1 : 0);
