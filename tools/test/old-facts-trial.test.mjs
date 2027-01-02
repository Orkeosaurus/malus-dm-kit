// The old-facts check's trial (issue #177), as far as it runs with no Claude: on the made-up 100-session record, code finds the
// record lines every case needs. The answers themselves are read by the real Haiku on the PC (the same command without --lines).
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const TRIAL = fileURLToPath(new URL("../../dm-kit/build-test/old-facts-check/trial.mjs", import.meta.url));

test("code finds the record lines every case needs", () => {
  const r = spawnSync(process.execPath, [TRIAL, "--lines"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /PASS code finds the lines every case needs/);
});

test("a flag it does not know starts nothing", () => {
  const r = spawnSync(process.execPath, [TRIAL, "--all"], { encoding: "utf8" });
  assert.equal(r.status, 2);
});
