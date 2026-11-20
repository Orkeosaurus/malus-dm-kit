---
name: world-cli-design
description: World CLI (fvtt-world-cli 1.4.0) design: Dustin's six round-1 answers (2026-11-19), the catch (guards do not see inside macros), status; NOT installed; brief project-files/briefs/world-cli.md
metadata:
  type: project
  modified: 2026-11-19T23:41:18.880Z
---

Thread "Design using World CLI for world changes" (Fable, 2026-11-19). NOTHING installed yet. Brief: `project-files/briefs/world-cli.md` (facts read from the package, the design, the trial).

**Dustin, 2026-11-19: "recommended all" to round 1 (don't re-ask):**
1. Job: it sits BESIDE the others with one job. A build's one-off world change (actors, journals, scenes, folders, ownership, compendium imports) is a list of World CLI commands in the repo ("world change file"); the PC step rehearses, runs and checks it. The live DM keeps Ninjo's MCP and the world macros; deploy and build tests stay on the hidden Claude login.
2. Deletes: a build NEVER deletes from the world. It moves the thing into a "Build bin" folder in Foundry; the bin is emptied only on his word.
3. World CLI never runs macros or changes settings: both stay switched off.
4. It works through the hidden Claude login; the PC step gives the one-time pairing yes itself. His own screen is never touched.
5. Allow-list: ONE new rule in `.claude/settings.json`, for the runner `tools/world-change.mjs` only (game off, backup, rehearse, run, check).
6. Trial on the sandbox first, after a world backup, pinned version; it stays only if the trial passes, else it comes out.

**The catch (he was told):** its guards cover only its own typed commands. Our tools are macros, and it cannot see what a macro deletes, so it would not have caught the 2026-11-19 sandbox accident as built ([[sandbox-design]]). It has no undo; the backup stays the safety net. One-person project, 1 star, this version a week old: pin, never auto-update (CLI and module must be the same release or they refuse to connect).

**Compatibility:** docs say Foundry v13 and v14 (v14 scene levels handled); the manifest's exact verified number was not readable from the cloud, so the install step reads it first. WFRP4e is not named anywhere: system-agnostic, untested, hence the trial.

**Round 2, "recommended" (2026-11-19, don't re-ask):** 7. things inside other things (token, wall, light, item on a sheet, journal page) may be removed through World CLI after the runner saves a copy of the parent; whole actors, scenes, journals, items only go to the bin. 8. A change touches a player character (party.js rule; Lambert has no owner) only when he asked for that exact change; sandbox copies are free. 9. He plays Gundrik: he gets pictures of sandbox and test maps only; campaign maps are judged by the PC step and reported in words. 10. The helper (daemon) runs only during a change, never during a game; the module stays enabled.

Decision 2 is read as: one-off world changes and new build code removing pre-existing documents; a test still cleans up what it made in the same run, running tools keep their own rules.

**Status:** brief READY TO BUILD. Dustin chose "Start the build, resolve this" on the card (2026-11-20 00:39 UTC): build thread asked of the coordinator (Opus; two PC steps, install then sandbox trial; queue behind the music-fit rerun); design thread resolved on his word. The build thread writes its results here.

Related: [[foundry-claude-gm-login]], [[pc-step]], [[module-review-links-2026-11-19]]
