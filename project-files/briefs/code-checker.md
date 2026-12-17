# Code checker for cloud threads

Thread "Find modding tools worth installing", 2026-12-17. Dustin asked "are there any modding tools you should
install"; of everything vetted (`project-memory/dev-tools-vetting.md`) one was worth adding, and he chose
**"Add the code checker"** on the card: *"I set it up in the repo for cloud threads only, fix the one slip it
found, and add one line to the repo's check list. Nothing is installed on the PC or in Foundry."*

## Goal

A build's scripts are read for slips in the cloud, before the push, so a typo is not first found by a PC test
round. A slip here means something that is wrong whatever the author meant: a name nothing defines, a key written
twice in one object, code that cannot run, a test that is always true.

## Decisions

- **ESLint 10.17.0, pinned, in `tools/lint/`** with its own `package.json` and lock file. The repo's top folder gets
  no `package.json`, so nothing changes in how Node reads the repo's other scripts.
- **Cloud only.** `npm ci --prefix tools/lint` once per clone. The PC never installs it: its `node_modules/` is
  git-ignored, the PC step runs no node tests and no npm, and on Windows the tests skip when it is missing.
- **It runs inside the node tests** (`tools/test/lint.test.mjs`: every script, about 7 seconds), so a build needs no
  new habit. In a cloud clone that never ran the install, the first of those tests fails and prints the command.
  `node tools/lint/lint.mjs [file ...]` prints `file:line:column rule message`.
- **Only rules that mean a real slip** (`tools/lint/eslint.config.mjs`). Each rule was run over the repo first;
  style rules, unused names and every rule that fired on working code are off. A new rule is added the same way.
- **Names it knows:** the browser's, Node's (tools and tests only; code for Foundry's page may not use them),
  Foundry's own, the installed modules', and the narrator module's own `Malus...` globals, read from its files.
  Foundry's list holds only names seen working in Foundry 14.370: a build that uses a new one checks that it
  exists in the running version and adds it. The browser's everyday-named globals (`name`, `status`, `length`,
  `event`, `top`...) are refused bare, so a forgotten declaration does not pass as "defined".
- **Macro bodies** (`foundry-macros/*.js`, and any `.js` with a top-level `return`, such as `dm-kit/foundry/dm-helper.js`)
  are read as the async function Foundry 14 makes of them, with `speaker`, `actor`, `token`, `character`, `scope`
  and `args` (read from Foundry's `client/documents/macro.mjs` on the PC); line numbers stay true.
- **What it reads:** every `.js` and `.mjs` git tracks or would add (a build's new, unstaged scripts too). Left out:
  `project-files/builds/` (old build archives) and `dm-kit/build-test/*/results/` (saved results of past tests).
- **The slips it found were fixed with it**, so the repo starts clean: three in 461 scripts (below). The 212 unused
  names from the trial are cosmetic and stay.

## Out of scope

- Foundry type definitions as a checker (1,702 false alarms on the narrator module), Quench, Developer Mode,
  Foundry's own CLI: vetted and skipped (`project-memory/dev-tools-vetting.md`).
- A run on every push at GitHub (Actions), a commit hook, anything on the PC.
- Style, formatting, unused names.

## What it touches

- New: `tools/lint/` (`package.json`, `package-lock.json`, `eslint.config.mjs`, `lint.mjs`),
  `tools/test/lint.test.mjs`, `dm-kit/build-test/code-checker/test-health-world.mjs`, this brief.
- `CLAUDE.md`: one entry in the cloud check list.
- `dm-kit/voice/foundry-module/malus-narrator/health.js` (a game file): the health report wrote its `world` entry
  twice, first the world's id, then the world timeline's health. The second always won, and it is the one Check
  Malus reads (`check_world`); nothing reads the id from the report (Check Malus takes it from Foundry's status
  page). The dead first entry is gone and `HEALTH_BUILD` is `health 2026-12-17`. The report reads as before.
- Two finished builds' PC test scripts, no change in what they do:
  `dm-kit/build-test/tests-by-code/test-tests-b2.mjs` (`typeof x ?? null` is never null) and
  `dm-kit/build-test/ranges/test-ranges.mjs` (`drawnFn`, a helper put on the page, marked as one).
- No shared file of a running build (bridge.py, panel.js, combat.js, scene-maker.js, dm-helper.js, do.json, the guide).

## How to check it worked

In the cloud:

1. `npm ci --prefix tools/lint`, then `node tools/lint/lint.mjs` ends `... scripts clean`.
2. `node --test tools/test/*.test.mjs` passes, `lint.test.mjs` among them; so do the three Python suites.
3. A slip put into a scratch copy of a module file is named with its file and line, and the command exits 1.

On the PC (the PC step, `docs/agents/pc-step.md`; only `health.js` needs it):

4. Steps 1 to 3 of the PC step (no game on, the push taken in, deploy check clean, `reload-gm.mjs --if-stale`).
5. `node dm-kit/build-test/code-checker/test-health-world.mjs` ends `the PC test ran to the end` with no FAIL: the
   page gets the new `health.js`, the report builds, its `world` is the timeline's health, every other entry is
   there, and the bridge holds a fresh report from a window on the new file.
6. Nothing was installed: `tools\lint\node_modules` does not exist in the clone.
