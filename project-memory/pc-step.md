---
name: pc-step
description: How a build reaches the PC since Dustin's 2026-11-19 rule change (cloud threads write and push, the PC only pulls, deploys and tests) and the allow-list suggested to cut PC approval prompts
metadata:
  type: project
---

**Dustin, 2026-11-19 (project chat):** "why is it working out of my computer and not claude", "change rule 8 to the github repo", "its the source of truth". Reason given to the coordinator: approval prompts on the PC were nonstop. Rule 8 now says all work happens in the GitHub repo; the PC only pulls, deploys with tools\deploy.ps1 and runs the real Foundry test. See [[github-repo]], [[workflow-rules-and-skills]].

**The flow** (repo `CLAUDE.md`, "How work flows"; steps in `docs/agents/pc-step.md`):
1. A cloud thread pulls, edits any file (game files too), checks what runs without Foundry, commits, pushes to main. The 143 panel unit tests run in the cloud: `python3 -m unittest discover -s dm-kit/panel -p "test_*.py"`; also `node --check` and a JSON parse. No PowerShell in the cloud.
2. The PC step, a short Remote Control session in `C:\Users\daldr\repos\malus-dm-kit`: `node tools/game-on.mjs` (must print off); `powershell -NoProfile -ExecutionPolicy Bypass -File tools/sync-to-repo.ps1 -Commit -Push` (this IS the pull: it commits what the DM wrote, checks and merges the push only when no game is on, deploys, pushes; a bare `git pull` skips those guards); `tools/deploy.ps1 -Check` until "clean"; then the brief's checks; report back.
3. A failed test is fixed in the cloud and comes back through the PC step. Nothing is patched on the PC.

**Watch for:** a pushed game file goes live by itself within 15 min when no game is on (the sync job), so push a build when its PC step can follow, and tell Dustin if main holds an untested build. A cloud edit to a file the DM writes (campaign log, NPC cards) can conflict with the PC's unpushed commits: revert the cloud commit, let the PC sync, redo the edit on top.

**Still made on the PC:** what the DM and rules clerk write (the sync job commits it), the PC sessions' notes in project-memory/pc/, what stays out of the repo, and Foundry world changes (run from repo scripts in the PC step, after a world backup). The three builds that were running on the PC at the change did NOT stay there: they pushed handoffs (project-files/briefs/handoff-test-sandbox.md, handoff-map-rebuild.md, handoff-gundrik-theme.md) and stopped; cloud threads "Finish the test sandbox in the repo", "Finish the map rebuild in the repo" and "Finish Gundrik's theme in the repo" continue them.

**Approval prompts:** `docs/agents/pc-step.md` holds a suggested allow-list (PowerShell and Bash rules for the PC step's exact commands, plus a deny list for the never-do git commands) for `C:\Users\daldr\repos\malus-dm-kit\.claude\settings.local.json`. That file is PC-only and counts only in the clone; user-level settings would also loosen the DM and the rules clerk. Or he picks "Yes, and don't ask again" once per command. Dustin chose "Yes, set it up for me" on 2026-11-19 (thread "Update the repo guide for cloud builds"), but a thread CANNOT write it: the device tools answered "Writing to .claude is not permitted via remote tools" (a deliberate block; do not route around it, and the clone had no `.claude` folder). So it is still NOT applied: he either clicks "don't ask again" per command or saves the file himself (a ready copy is at /mnt/project-files/pc-allow-list/settings.local.json). Not built yet: one runner in `tools/` for Foundry test scripts; until then those commands vary per build and still ask.
