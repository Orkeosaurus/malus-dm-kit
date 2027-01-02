// The nightly run of the Foundry tests (review of 2027-01-02, finding 5; brief project-files/briefs/nightly-tests.md).
// The scripts on the list in tools/nightly/nightly.json (silent, sandbox only, no DM turn, nobody needed at the PC) run
// once a night when nobody uses the PC or the game, and the report says what went from green to red:
// dm-kit/build-test/nightly/report.md, which the repo sync commits. The scheduled task "Malus repo sync" starts this
// every 15 minutes (tools\sync-hidden.vbs); a start with nothing due ends at once.
//
// SWITCHED OFF until Dustin's standing yes: "on" in tools/nightly/nightly.json, changed only on his word.
//
//   node tools/nightly-tests.mjs                 the night's run, when the switch is on, the hour is right and it is not done
//   node tools/nightly-tests.mjs --list          the list, checked, in tonight's order (needs no PC)
//   node tools/nightly-tests.mjs --dry           what it sees on the PC and what it would do; runs nothing, writes nothing
//   node tools/nightly-tests.mjs --now           a run by hand, whatever the switch and the hour say; it still gives way
//     --only <name,name>    only the scripts whose name holds one of these
//     --minutes <n>         the run's length (the list's own: night_minutes)
//     --ignore <reason,..>  reasons to pass over, by name (pc-step, idle, screen, ...): the PC test of this runner is
//                           itself a PC step with Dustin near. Only with --now or --dry.
//     --detached            started through Windows, as the night's own run is: it carries on when the session that
//                           asked for it sleeps, and is no child of the sync task (which Windows ends after 10 minutes)
//   node tools/nightly-tests.mjs --watch         the last lines of the run's log, and whether a run is at work
// A PC step runs it as `node dm-kit/build-test/nightly/run.mjs <the same words>` (the allow-list's spelling), and holds it
// off with `node dm-kit/build-test/nightly/hold.mjs`.
//
// It gives way (engine.mjs giveWay) to: a player in the game, anyone logged in to Foundry but the hidden Claude login, a
// fight on the tracker, the DM at work, a practice night, a build's test or world change running, a PC step in the last
// 45 minutes, the PC test line's hold, a build's hold on the repo sync, the keyboard or mouse used in the last 45
// minutes, and a program that keeps the screen awake (a game, a film). What it cannot read counts as in the way. It looks
// again before every script, and stops between two scripts.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { argFaults, dayOf, due, giveWay, idOf, lastCall, lintList, missed, order, report } from "./nightly/engine.mjs";
import { night } from "./nightly/night.mjs";
import * as PC from "./nightly/pc.mjs";
import { runAsMain } from "./run-as-main.mjs";

const pad = (n) => String(n).padStart(2, "0");
const stamp = (d) => `${dayOf(d)}_${pad(d.getHours())}${pad(d.getMinutes())}`;
const quietly = (f) => { try { return f(); } catch { return undefined; } };

export async function main(argv = process.argv.slice(2)) {
  const has = (k) => argv.includes(k), arg = (k) => (has(k) ? argv[argv.indexOf(k) + 1] : null);
  const words = (k) => (arg(k) ? arg(k).split(",").map((s) => s.trim()).filter(Boolean) : null);
  const cfg = PC.loadConfig(), F = PC.files(cfg), results = PC.readResults(cfg), log = path.join(cfg.state_dir, "run.log");
  const say = (l) => { console.log(l); if (has("--night")) quietly(() => appendFileSync(log, `${new Date().toTimeString().slice(0, 8)} ${l}\n`)); };
  const faults = [...lintList(cfg.tests, (s) => existsSync(path.join(PC.TESTS, s))).map((f) => `the list: ${f}`), ...argFaults(argv)];
  const only = words("--only"), by = has("--now"), dry = has("--dry"), ignore = words("--ignore") ?? [];

  if (has("--list")) {
    for (const t of order(cfg.tests, results, only)) say(`${results[idOf(t)]?.last ?? "-    "}  ${idOf(t)}`);
    say(faults.length ? `FAIL ${faults.join("; ")}` : `${cfg.tests.length} scripts on the list; the run is switched ${cfg.on ? "ON" : "off"}`);
    return faults.length ? 1 : 0;
  }
  if (faults.length) { say(`FAIL ${faults.join("; ")}`); return 1; }
  if (process.platform !== "win32") { say("the run itself is for the PC (Windows); here: --list"); return 1; }
  if (has("--watch")) {
    const text = quietly(() => readFileSync(log, "utf8")) ?? "";
    say(text.split("\n").slice(-40).join("\n"));
    const f = await PC.facts(cfg);
    say(f.running ? `a run is at work (process ${f.running})` : "no run is at work");
    return 0;
  }

  const tidied = dry ? null : await PC.tidy(cfg);                                   // what a run that died left behind
  if (tidied) say(tidied);
  const d = new Date(), state = PC.readState(cfg), todo = due(cfg, state, d, { now: by || dry });
  const keep = (n) => { mkdirSync(path.dirname(F.report), { recursive: true }); writeFileSync(F.report, report(n, results, cfg.tests) + "\n"); };
  const status = (o) => quietly(() => { mkdirSync(cfg.state_dir, { recursive: true }); writeFileSync(F.status, JSON.stringify({ at: Date.now(), ...o })); });
  if (!todo.run) {
    if (missed(cfg, state, d)) {                                                    // its hours went by with no run and no word
      const last = quietly(() => JSON.parse(readFileSync(F.status, "utf8")));
      keep({ began: d.getTime(), ran: [], skipped: last?.waiting && dayOf(new Date(last.at)) === dayOf(d) ? last.waiting
        : "the PC was asleep or off in its hours, or the sync task did not start it" });
      PC.writeState(cfg, { ...state, night: dayOf(d) });
    }
    say(todo.why);
    return 0;
  }

  // ---------- the look, and the hand-over to a run of its own ----------
  if (!has("--night")) {
    const facts = await PC.facts(cfg), gives = giveWay(facts, cfg, ignore);
    if (dry) {
      say(JSON.stringify({ ...facts, table: facts.table && { ...facts.table, counts: undefined } }, null, 1));
      say(`the switch is ${cfg.on ? "ON" : "off"}; by its hours it ${due(cfg, state, d).run ? "would begin now" : `would not begin now (${due(cfg, state, d).why})`}`);
      say(gives ? `it gives way: ${gives.why}` : `nothing is in its way; first tonight: ${order(cfg.tests, results, only).slice(0, 5).map(idOf).join(", ")}`);
      return 0;
    }
    if (gives) {
      say(`it gives way: ${gives.why}`);
      if (gives.name === "running") return 0;                                       // the night's run is at work: nothing to note
      status({ waiting: gives.why });
      // the window's last start: tonight there is no run, and the report says why
      if (!by && lastCall(cfg, d)) { keep({ began: d.getTime(), skipped: gives.why, ran: [] }); PC.writeState(cfg, { ...state, night: dayOf(d) }); }
      return 0;
    }
    if (!by || has("--detached")) {
      const started = PC.startOutside(["--night", ...argv.filter((a) => a !== "--detached")]);
      say(`started through Windows (process ${started.pid}); its lines: ${log} (--watch)`);
      return 0;
    }
  }

  // ---------- the run ----------
  if (!PC.claim(cfg)) { say("another nightly run holds the PC"); return 0; }
  const awake = PC.keepAwake();
  let n = null, code = 0;
  try {
    const gives = giveWay(await PC.facts(cfg), cfg, ignore);                        // once more, now that the claim is made
    if (gives) throw Object.assign(new Error(gives.why), { gaveWay: true });
    await PC.holdSync();
    const { backupWorld } = await import("./world-cli/pc.mjs");
    const backup = backupWorld();
    say(`START ${stamp(d)}; world backup: ${backup.path}`);
    const logs = path.join(F.logs, stamp(d));
    n = await night(cfg, cfg.tests, results, {
      now: () => Date.now(), say,
      facts: () => PC.facts(cfg),
      run: (t) => PC.runScript(t, path.join(logs, `${idOf(t).replace(/[^\w.-]+/g, "_")}.log`), cfg.script_minutes, { MALUS_BACKUP_TAKEN: backup.path }),
      // Foundry may be reloading, and a player's window a script logged out can show as in for a little while yet
      settle: async () => { let f; for (let i = 0; i < 12; i++) { f = await PC.facts(cfg); if (f.table && !f.table.others.length) break; await PC.sleep(5000); } return f; },
      sounds: PC.sounds, activate: PC.activate, remember: (was) => PC.remember(cfg, was),
      save: (r) => { mkdirSync(path.dirname(F.results), { recursive: true }); writeFileSync(F.results, JSON.stringify(r, null, 1) + "\n"); },
    }, { ignore, only, minutes: arg("--minutes") ? Number(arg("--minutes")) : undefined });
    if (!n.ran.length && n.stopped) n = { began: n.began, skipped: n.stopped, ran: [] };
  } catch (e) {
    say(e.gaveWay ? `it gives way: ${e.message}` : `FAIL ${e.message}`);
    n = { began: d.getTime(), skipped: e.gaveWay ? e.message : `it could not begin: ${e.message}`, ran: [] };
    code = e.gaveWay ? 0 : 1;
  } finally {
    quietly(() => PC.freeSync());
    quietly(() => PC.unclaim(cfg));
    quietly(awake);
  }
  const red = n.ran.filter((r) => r.change === "went red");
  // A start that ran nothing is tried again at the next start; only the window's last one says "it did not run".
  if (n.ran.length || by || lastCall(cfg, d)) quietly(() => keep(n));
  if (!by && (n.ran.length || lastCall(cfg, d))) PC.writeState(cfg, { ...state, night: dayOf(d) });
  status(n.ran.length ? { ran: n.ran.length, went_red: red.map((r) => r.id), stopped: n.stopped ?? null } : { waiting: n.skipped });
  say(`END ${n.skipped ? `it did not run: ${n.skipped}` : `${n.ran.length} run, ${red.length} went from green to red${n.stopped ? `; stopped early: ${n.stopped}` : ""}; report: ${cfg.report}`}`);
  return code || (red.length ? 1 : 0);
}

if (runAsMain(import.meta.url)) main().then((c) => { process.exitCode = c; }, (e) => { console.log(`FAIL ${e?.stack ?? e}`); process.exitCode = 1; });
