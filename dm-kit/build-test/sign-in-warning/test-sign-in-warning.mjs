// The sign-in warning and the small fixes of the project review of 2027-01-02 (brief project-files/briefs/sign-in-warning.md):
// the PC step. Run from the clone's top folder with no player in the game, once the sync has taken the push in and the
// bridge runs the pushed code (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//
//   node dm-kit/build-test/sign-in-warning/test-sign-in-warning.mjs              about 4 minutes, one short sandbox turn
//   node dm-kit/build-test/sign-in-warning/test-sign-in-warning.mjs --no-turn    without the DM's turn (no usage)
//
//   1 the daily look asks Claude Code and keeps its record; under 10 days it owes a warning page (shown with --show
//     by the sync job; here its words are only read);
//   2 the repo sync's status carries the look's word;
//   3 Check Malus's sign-in row says the same, and the local model's row says it is on hold;
//   4 the bridge keeps the local model on hold, with the scribe's switch still on;
//   5 a sandbox turn is timed from the line to the first words (logs\waits.jsonl), and the usage report prints the wait
//     and the failed Do lines by kind;
//   6 the sign-in start's own check: start-foundry.mjs --check with Malus already open starts Check Malus, which writes
//     a fresh check-last.json and opens no page unless a row is red.
// It changes nothing in the world. Prints PASS / FAIL / INFO lines; exits 1 if any check failed. GENERIC.
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { PYTHON } from "../game-programs.mjs";
import { PANEL, sleep, info, check, done, play, state } from "../fresh-conversation/lib.mjs";

const argv = process.argv.slice(2);
const LOGS = path.join(PANEL, "logs");
const json = (p) => { try { return JSON.parse(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "")); } catch { return null; } };
const lines = (p) => { try { return fs.readFileSync(p, "utf8").split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const py = (args, timeout = 120000) => spawnSync(PYTHON, args, { cwd: PANEL, encoding: "utf8", timeout, windowsHide: true });

// 1. the daily look
const look = py([path.join(PANEL, "sign_in_look.py"), "--force"]);
const said = String(look.stdout ?? "").trim().split(/\r?\n/).pop() ?? "";
const word = said.split(" ")[0];
const rec = json(path.join(LOGS, "sign-in-look.json"));
check(["ok", "warn", "fail"].includes(word), "1. the look asked Claude Code and got an answer", { said, stderr: String(look.stderr ?? "").slice(-300), code: look.status });
check(rec && rec.state === word && Date.now() / 1000 - rec.t < 120, "1. its record is kept (logs\\sign-in-look.json)", rec);
if (word === "ok") {
  check(look.status === 0 && typeof rec?.left === "number" && rec.left >= 10, "1. ten days or more left: nothing owed", { code: look.status, left: rec?.left });
  info(`1. the sign-in is good for ${rec?.left} more days; the warning starts under 10`);
} else if (word === "warn") {
  check(typeof rec?.left === "number" && rec.left < 10 && /claude auth login/.test(rec.fix), "1. under ten days left: the look warns and names the fix", rec);
  check(look.status === 3 || rec.shown_day, "1. a warning page is owed, or was shown today", { code: look.status, shown: rec.shown_day });
  info(`1. ${said}`);
} else if (word === "fail") info(`1. ${said}`);
const again = py([path.join(PANEL, "sign_in_look.py")]);
check(String(again.stdout ?? "").trim().split(/\r?\n/).pop() === said, "1. a second run within the hour asks nobody and says the same", again.stdout);

// 2. the repo sync's status
const status = json("J:\\Malus\\MalusRepoSync\\status.json");
check(status && typeof status.signIn === "string" && ["ok", "warn", "fail", "unknown"].includes(status.signIn), "2. the repo sync's status carries the look's word (signIn)", status);
if (status && status.signIn === "warn") check(/Claude's sign-in: /.test(status.message ?? "") && status.state !== "red", "2. a sign-in that ends soon is in its message, and alone it does not turn the status yellow", status);

// 3. Check Malus
const before = Date.now();
const cm = py([path.join(PANEL, "check_malus.py"), "--once", "--no-voice"], 240000);
const last = json(path.join(LOGS, "check-last.json"));
const row = (id) => (last?.results ?? []).find((r) => r.id === id);
check(last && last.t * 1000 >= before - 5000, "3. Check Malus ran", { code: cm.status, stderr: String(cm.stderr ?? "").slice(-300) });
check(row("claude")?.state === word, "3. its sign-in row agrees with the look", row("claude"));
check(/On hold/.test(row("local")?.detail ?? ""), "3. its local model row says it is on hold", row("local"));

// 4. the bridge
const st = await state().catch((e) => ({ error: e.message }));
const cfg = json(path.join(PANEL, "local-config.json"));
check(cfg?.on_hold === true && cfg?.enabled === true && cfg?.scribe === true, "4. local-config.json: on hold, the scribe's switch on", cfg && { on_hold: cfg.on_hold, enabled: cfg.enabled, scribe: cfg.scribe });
check(st.scribe_on === true, "4. the bridge has the scribe's switch on", st.scribe_on ?? st);

// 5. a turn, timed
if (argv.includes("--no-turn")) info("5. no DM turn was asked for (--no-turn): the wait is not checked");
else {
  const t0 = Date.now() / 1000;
  const r = await play("[Build test: answer in one short sentence, change nothing.] What is the weather like?", { timeoutMs: 240000 });
  check(r.ok, "5. the sandbox DM answered", r.why);
  await sleep(3000);
  const w = lines(path.join(LOGS, "waits.jsonl")).filter((l) => l.t >= t0 - 1 && l.mode === "tutorial" && l.lines > 0);
  check(w.length >= 1, "5. the turn left a line in logs\\waits.jsonl", lines(path.join(LOGS, "waits.jsonl")).slice(-3));
  const x = w.at(-1) ?? {};
  check(x.wait_ms > 0 && x.first_ms > 0 && x.wait_ms >= x.first_ms && x.turn_ms >= x.first_ms, "5. it is timed from the line to the first words", x);
  if (x.wait_ms) info(`5. the wait was ${(x.wait_ms / 1000).toFixed(1)} s (${(x.queued_ms / 1000).toFixed(1)} s before the turn began, ${(x.first_ms / 1000).toFixed(1)} s to its first words, ${(x.turn_ms / 1000).toFixed(1)} s the whole turn)`);
  const after = (await state().catch(() => ({}))).local;
  check(after?.state === "off" && after?.reason === "on hold", "4. after a line to the DM the local model is off, on hold, and was not looked for", after);
  const rep = py([path.join(PANEL, "usage_report.py")]);
  check(/the wait at the table: from a player's line to the DM's first words, median/.test(rep.stdout ?? ""), "5. the usage report prints the night's wait", String(rep.stdout ?? "").slice(-600));
}
const all = py([path.join(PANEL, "usage_report.py"), "--all"], 240000);
check(/failed and refused by kind: \d+ x /.test(all.stdout ?? ""), "5. the usage report lists the failed Do lines by kind", String(all.stdout ?? "").slice(-400));
const kinds = /failed and refused by kind: (.*)/.exec(all.stdout ?? "")?.[1];
if (kinds) info(`5. all nights, by kind: ${kinds}`);
check(!/plain move/.test(kinds ?? ""), "5. a walk that ended at its Run is not among them", kinds);

// 6. the sign-in start's own check (Malus is open: it only brings the login back if needed, then starts the check)
const t6 = Date.now();
let out = "";
try { out = execFileSync(process.execPath, [path.join(process.cwd(), "tools", "start-foundry.mjs"), "--check"], { encoding: "utf8", timeout: 12 * 60000 }); }
catch (e) { out = `${e.stdout ?? ""}${e.stderr ?? ""}${e.message}`; }
check(/INFO Check Malus started, process \d+/.test(out), "6. start-foundry.mjs --check starts Check Malus at its end", out.slice(-400));
let fresh = null;
for (const end = Date.now() + 5 * 60000; Date.now() < end; await sleep(5000)) {
  fresh = json(path.join(LOGS, "check-last.json"));
  if (fresh && fresh.t * 1000 > t6) break;
}
check(fresh && fresh.t * 1000 > t6, "6. that check ran to its end (a fresh check-last.json)", fresh?.when);
const red = (fresh?.results ?? []).filter((r) => r.state === "fail" || r.state === "wait");
info(red.length ? `6. ${red.length} row(s) red, so its page opened: ${red.map((r) => r.name).join(", ")}` : "6. no row is red, so no page opened: Dustin's look, nothing new on his screen");
done();
