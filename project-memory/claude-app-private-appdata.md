---
name: claude-app-private-appdata
description: Why things a PC step starts can see a different %LOCALAPPDATA% (the Claude app's private copy), and the rule that follows
metadata:
  type: project
  modified: 2026-12-19
---

**Found 2026-12-19** (thread "Stop the hidden login losing its storage", brief `project-files/briefs/hidden-login-storage.md`).
The Claude desktop app on the PC is a packaged Windows app (`Packages\Claude_pzs8sxrjxfjjc`). Everything it starts (a
Remote Control session, and every command that session runs) sees `%LOCALAPPDATA%` through Windows' package
virtualization: a NEW file lands in `C:\Users\daldr\AppData\Local\Packages\Claude_pzs8sxrjxfjjc\LocalCache\Local\...`,
and a file there is opened before the real one. Processes started outside the app (Start Malus, the bridge, the sync
task, anything started through Windows) see only the real folder.

**What it broke:** the hidden Claude login's Edge profile `MalusClaudeLogin`. A PC step's `node dm-kit/panel/claude-login.mjs`
ran Edge inside the app (private store, begun 11-15), `start-foundry.mjs` ran it outside (real store), and each start
deleted the other side's newest Local Storage log. That is why World CLI kept coming unpaired (see [[world-cli-design]]).
Also: Chromium writes page storage out only about once a minute, so the old `Stop-Process -Force` restart lost recent
writes too. Fix pushed 12-19 at 4754b02: Edge started through Windows (`Win32_Process.Create`), old one closed with
Browser.close first. PC step PASSED 12-19 at 57d6369 (`node dm-kit/build-test/hidden-login-storage/test-storage.mjs`):
three restarts from an RC session kept the store; World CLI's pairing survived a restart after one put-back.

**Rule for builds (in `docs/agents/pc-step.md`):** anything a PC step starts that keeps state under `%LOCALAPPDATA%` and is
also used from outside the app starts through Windows (`Win32_Process.Create`, as `tools/start-foundry.mjs` does).
Reading such a folder from an RC session or the device folder tools shows the app's copy in front of the real files:
judge a store by what the program itself reads back.

**Also in the private copy (not looked at):** `MalusPlayerChrome` (the "Play Malus (Player)" Chrome profile),
`MalusPractice` (practice logins file, already handled in practice/windows.mjs), `FoundryMCPServer`, `claude-cli-nodejs`.
No `FoundryVTT` folder: Foundry's data has never been split.

Related: [[foundry-claude-gm-login]], [[pc-step]], [[start-foundry]]
