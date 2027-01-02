#!/usr/bin/env node
// The trial of the check on what the DM tells of old sessions (project-files/briefs/old-facts-check.md, issue #177): it
// writes the memory test's made-up 100-session record into panel\logs\old-facts-trial\record and starts
// dm-kit/panel/tests/run_old_facts_cases.py on it. No Foundry, no DM turn, no record of the kit read or changed.
//   node dm-kit/build-test/old-facts-check/trial.mjs            every case, three times over, on the real Haiku (about 6 minutes, a guess; the PC)
//   node dm-kit/build-test/old-facts-check/trial.mjs --once     every case once
//   node dm-kit/build-test/old-facts-check/trial.mjs --lines    code's half alone: does it find the lines each case needs? (no Claude)
// Exit 0: the bar is met.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { campaign } from "../memory-test/story.mjs";
import { files, save } from "../memory-test/write.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const flags = process.argv.slice(2);
const bad = flags.filter((f) => !["--once", "--lines"].includes(f));
if (bad.length) {
  console.log(`FAIL unknown: ${bad.join(" ")} (--once, --lines or nothing)`);
  process.exit(2);
}
// the same seed gives the same files, so they are written over each time; logs never goes into the repo
const dir = path.join(HERE, "..", "..", "panel", "logs", "old-facts-trial", "record");
fs.mkdirSync(dir, { recursive: true });
save(files(campaign({}), { at: 100, layout: "kept" }), dir);
const runner = path.join(HERE, "..", "..", "panel", "tests", "run_old_facts_cases.py");
const run = spawnSync(process.platform === "win32" ? "python" : "python3", ["-u", runner, dir, ...flags],
  { stdio: "inherit", env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
if (run.error) console.log(`FAIL python did not start: ${run.error.message}`);
process.exit(run.status ?? 1);
