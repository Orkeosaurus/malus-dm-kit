---
name: dev-tools-vetting
description: Verdicts on modding/dev tools for building the Malus kit (linter, types, Quench, fvtt CLI), 2026-12-17
metadata:
  type: project
---

Thread "Find modding tools worth installing" (2026-12-17). Dustin asked "are there any modding tools you
should install". Research only; nothing installed in the repo or on the PC. Trials ran in a scratch folder
of the cloud container. Verdicts, so none is vetted twice:

- **ESLint 10.17.0 (cloud check only): the one worth adding, small gain.** Trial on 277 scripts (narrator
  module, dm-kit/foundry, tools, foundry-macros) with error rules only: 0 undefined names, 1 real slip
  (`malus-narrator/health.js` writes the key `world` twice, line 48 the world id and line 61 the timeline's
  health, so the id is lost; harmless today, Check Malus reads the id from Foundry's status API), 1 slip in a
  test (`tools/test/stack.test.mjs:294` self-assign), 212 unused variables (cosmetic). Set-up facts: the 13
  macro bodies (`foundry-macros/*.js`, `dm-kit/foundry/*.js` with a top-level `return` and `await`) do not
  parse as files; lint them wrapped in `(async function(){ ... })()`, with `args` and `scope` as globals.
  Needs a package.json + lockfile + `node_modules/` in .gitignore, one line in the repo CLAUDE.md check
  list. CHOSEN by Dustin 12-17 ("Add the code checker") and built in `tools/lint/`, LIVE and PASSED 12-17: [[code-checker-build]]
  (it also found 2 small slips in old PC test scripts once build-test was read).
  BOTH TRIAL SLIPS SETTLED (checked 12-19, thread "Fix the health report losing the world id"; don't re-offer):
  health.js fixed in ce70450 (`world` = timeline health only; Check Malus reads the world id from /api/status);
  stack.test.mjs:294 `pc.mesh.sort = pc.mesh.sort` is deliberate (pokes a setter), rule set `props: false`.
- **fvtt-types (League of Foundry Developers) beta 14.370.0-beta.20261211: skip as a checker.** It matches
  his Foundry 14.370, but `tsc --checkJs` on the narrator module gave 1,702 errors in 4 s, all false alarms
  in the samples read (it does not know WFRP4e's actor methods, our own settings, or document fields such
  as `combatant.tokenId`, `actorId`, `sceneId`, `defeated`). 109 MB of node_modules.
- **Quench 0.10.0 (in-Foundry Mocha test runner): skip.** Verified Foundry 13 only (minimum 13.341), last
  release April 2025; `dm-kit/build-test/` through the hidden Claude login already does this job.
- **Developer Mode 1.15.4: skip.** No Foundry 14 verification in its manifest; its debug flags add nothing
  the hidden login's console does not give.
- **@foundryvtt/foundryvtt-cli 3.0.5 (official `fvtt`, packs and unpacks compendium databases): skip.** We
  ship no compendium; world data goes through World CLI change files and reads through the hidden login.
- **@rayners/foundry-test-utils 1.2.2 (Vitest mocks): skip.** `tools/test/` has its own Foundry mocks on
  `node:test` (116 files).
- Already on the PC and enough: Find the Culprit, libWrapper, socketlib, Sequencer, Tagger, Mass Edit,
  World CLI, headless Edge with a debug port (the hidden Claude login).
- Not looked at further: a second Foundry in the cloud for tests (licence is his, foundryvtt.com is blocked
  from the cloud container, premium content would have to leave the PC).

Related: [[module-vetting]], [[pc-step]], [[world-cli-design]]
