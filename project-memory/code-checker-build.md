---
name: code-checker-build
description: Code checker (ESLint, cloud only): LIVE, PC step PASSED 2026-12-17; where it lives, the choices made
metadata:
  type: project
---

Thread "Find modding tools worth installing". Dustin chose **"Add the code checker"** on a card 2026-12-17
(3:46 AM ET): set up for cloud threads only, fix the slip it found, one line in the repo's check list, nothing
installed on the PC or in Foundry. Brief: `project-files/briefs/code-checker.md`. Vetting: [[dev-tools-vetting]].

**As built: LIVE, PC step PASSED 2026-12-17 (main ce70450 to 2ee9efd).** Every cloud clone now needs the install once:
- `tools/lint/` (ESLint 10.17.0 + globals 17.15.0 pinned, own package.json; no package.json at the repo's top).
  `npm ci --prefix tools/lint` once per cloud clone. `node tools/lint/lint.mjs [file ...]` prints
  `file:line:column rule message`; exit 0 clean, 1 slips, 2 could not run.
- It runs inside the node tests (`tools/test/lint.test.mjs`, every script, 7 s). In a cloud (Linux) clone without
  the install the first test FAILS and prints the command; on Windows (the PC) those tests skip.
- Rules: real slips only (undefined name, key twice, unreachable code, constant test...). Off because they fired
  on working code: unused names, no-promise-executor-return, no-useless-assignment, no-unmodified-loop-condition
  (wait loops), no-control-regex, no-unsafe-finally, no-unreachable-loop, no-constant-condition.
- Names: Foundry's list holds only names the repo already used on 14.370 (a new one is added once seen to exist in
  v14); narrator `Malus...` globals are read from the module's files; page code (dm-kit/voice, dm-kit/foundry,
  foundry-macros) may not use Node's names; the browser's loose globals (`name`, `status`, `length`, `event`...)
  are refused bare.
- Macro bodies (foundry-macros/*.js, any .js with a top-level return) are read as Foundry 14's async function:
  `speaker, actor, token, character, scope` + each scope key (ours: `args`). Read from the PC's
  `resources/app/client/documents/macro.mjs` (folder G:\foundry\Foundry Virtual Tabletop, read-only grant).
- Reads every .js/.mjs git tracks or would add; leaves out `project-files/builds/` and
  `dm-kit/build-test/*/results/`. 461 scripts clean.
- Fixed with it: `health.js` wrote `world` twice (dead first entry removed, HEALTH_BUILD "health 2026-12-17";
  nothing read the id from the report); `test-tests-b2.mjs` `typeof x ?? null`; `test-ranges.mjs` drawnFn marked
  as a page helper. Told to Dustin as three, not the one first found (the trial had not read build-test).
- Review (two sub-agents, per the implement steps) found six real faults in the first cut of lint.mjs; all fixed.

**PC test (PASSED first run, 13:30Z 12-17, on Dustin's "Yes, run it now"):**
`node dm-kit/build-test/code-checker/test-health-world.mjs` reloads the hidden Claude login, reads the report in
the page and at the bridge, changes nothing: all 9 checks PASS (new stamp, `world` = the timeline's health with
build, error, events, version; every other entry there; the bridge's report came from his Gamemaster window on
the new file). Sync green, deploy clean, `tools\lint\node_modules` absent on the PC. It ran third on the PC,
after the combat move limit #115's first run. No issue was filed for this build (card + brief only).

Related: [[pc-step]], [[build-queue]]
