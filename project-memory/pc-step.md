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

**Approval prompts (Dustin, 2026-11-19: "put it in the repo"):** the allow-list for the PC step's exact commands (PowerShell and Bash rules for game-on.mjs, sync-to-repo.ps1, deploy.ps1, `python -m unittest`, `node dm-kit/build-test/*`) is the repo's `.claude/settings.json`; it reaches the PC with the pull. He first chose "set it up for me" as a PC-only file, but the device tools refuse ("Writing to .claude is not permitted via remote tools"), so he picked the repo after hearing the catch (any thread that can push could change what runs on his PC unasked; he was told the repo is private and pushes already run there through the sync). Change that file only on his word; no deny rules in it (cloud threads load it too and need git checkout). NOT yet seen working on the PC: Claude Code holds repo allow rules until the folder is trusted, so the first PC step may ask him to trust the clone once; that step should report whether the commands ran unprompted. Never put these rules in user-level settings (they would loosen the DM and rules clerk). Not built yet: one runner in `tools/` for Foundry test scripts; until then those commands vary per build and still ask.
