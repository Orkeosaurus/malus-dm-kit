---
name: world-cli-design
description: World CLI (fvtt-world-cli 1.4.0) design: Dustin's eleven answers (2026-11-19/20), the catch (guards do not see inside macros); brief project-files/briefs/world-cli.md; build status in world-cli-build
metadata:
  type: project
  modified: 2026-11-20T00:49:59.095Z
---

Design thread "Design using World CLI for world changes" (Fable, 2026-11-19, resolved). Brief: `project-files/briefs/world-cli.md`. Build: [[world-cli-build]].

**Dustin's answers, all "recommended" (don't re-ask):**
1. It sits BESIDE Ninjo's MCP and the hidden login with one job: a build's one-off world change is a "world change file" of World CLI commands in the repo; the PC step rehearses, runs, checks it.
2. A build NEVER deletes from the world; it moves things to a "Build bin" folder, emptied only on his word.
3. World CLI never runs macros or changes settings.
4. Hidden Claude login only; the PC step gives the pairing yes itself; his screen is never touched.
5. ONE allow-list rule (both shells) for `tools/world-change.mjs`.
6. Sandbox trial first after a backup, pinned version; out again if the trial fails.
7. Embedded things (token, wall, light, item on a sheet, journal page) may be removed after the runner saves the parent; whole documents only go to the bin.
8. A change touches a PC (party.js rule; Lambert has no owner) only on his word for that exact change; sandbox copies are free.
9. He plays Gundrik: pictures of sandbox/test maps only; campaign maps judged in words.
10. The helper (daemon) runs only during a change, never during a game; the module stays enabled.
11. (2026-11-20 card) Every unpaired GM window would get a permanent "not paired" notice: Malus Narrator turns off World CLI's "Connect automatically" in every GM window except the hidden Claude login.

Decision 2 is read as: one-off changes and new build code removing pre-existing documents; a test still cleans up what it made in the same run.

**The catch (he was told):** its guards cover only its own commands, not what a macro deletes, so it would not have caught the 2026-11-19 sandbox accident ([[sandbox-design]]). No undo; the backup is the net. One author, 1 star: pin, never auto-update (CLI and module must match).

Related: [[foundry-claude-gm-login]], [[pc-step]]
