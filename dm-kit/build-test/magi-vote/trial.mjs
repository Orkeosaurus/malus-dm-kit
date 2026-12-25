#!/usr/bin/env node
// The trial of the MAGI vote (project-files/briefs/magi-vote.md, "The trial", issue #113): 24 written cases, three times
// each, on the real models. It starts dm-kit/panel/tests/run_magi_cases.py, so the PC step can run it from the allow-list.
// No Foundry, no DM turn; nothing written but the usage log and panel\logs\magi-trial\. About 12 minutes.
//   node dm-kit/build-test/magi-vote/trial.mjs                    the trial
//   node dm-kit/build-test/magi-vote/trial.mjs --effort medium    again, with more thinking in Melchior's seat
//   node dm-kit/build-test/magi-vote/trial.mjs --once             every case once (4 minutes): does it all run?
// Exit 0: every line of the bar is met.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PANEL = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "panel");
const run = spawn("python", ["-u", path.join(PANEL, "tests", "run_magi_cases.py"), ...process.argv.slice(2)],
  { stdio: "inherit", env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
run.on("error", (e) => { console.log(`FAIL python did not start: ${e.message}`); process.exit(1); });
run.on("exit", (code) => process.exit(code ?? 1));
