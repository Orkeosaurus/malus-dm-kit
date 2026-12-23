#!/usr/bin/env node
// The trial of the Rule Zero check on the DM's words (check 1 of project-files/briefs/rule-zero-check.md, issue #127).
// It starts dm-kit/panel/tests/run_rule_zero_cases.py, so the PC step can run it from the allow-list. No Foundry, no DM
// turn, nothing written but the usage log and panel\logs\rule-zero-trial\. About 15 minutes with --nights.
//   node dm-kit/build-test/rule-zero-check/trial.mjs --nights     every recorded practice night (the trial)
//   node dm-kit/build-test/rule-zero-check/trial.mjs --slips      the marked and planted slips only (about 2 minutes)
//   node dm-kit/build-test/rule-zero-check/trial.mjs --ways       the slips and a third of the rest, each read by several
//                                                                 readers, to choose how many and which vote (6 minutes;
//                                                                 with --nights too, all of the rest)
//   node dm-kit/build-test/rule-zero-check/trial.mjs              the case file alone (under a minute)
// Exit 0: every line of the bar is met before the cuts are read by hand.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PANEL = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "panel");
const flags = process.argv.slice(2);
const bad = flags.filter((f) => !["--nights", "--slips", "--ways"].includes(f));
if (bad.length) {
  console.log(`FAIL unknown: ${bad.join(" ")} (--nights, --slips, --ways or nothing)`);
  process.exit(2);
}
const run = spawn("python", ["-u", path.join(PANEL, "tests", "run_rule_zero_cases.py"), ...flags],
  { stdio: "inherit", env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
run.on("error", (e) => { console.log(`FAIL python did not start: ${e.message}`); process.exit(1); });
run.on("exit", (code) => process.exit(code ?? 1));
