---
name: sandbox-check-build
description: Test sandbox Build 2, the "Sandbox check" macro (#36): pushed to main 5264684 on 2026-11-27, PC step owed; what it is and how it is tested
metadata:
  type: project
  modified: 2026-11-27T08:38:46.198Z
---

Thread "Build the sandbox check" (2026-11-27, from Dustin's "work on the open ones"). Pushed to main at 5264684.
**PC step owed** (needs the coordinator's go, one build at a time). Handoff: project-files/briefs/handoff-sandbox-check.md.

- GM macro "Sandbox check" (Macros > Sandbox, id jYXwF2hwGZ46Fvc3; code dm-kit/foundry/sandbox-check.js): with nobody
  playing it resets the sandbox, fires every tool once with space "sandbox" (data: dm-kit/sandbox/check.json, 115 lines
  and 17 bridge endpoints), round trips (paper, recap, people journal, whisper, bug command; a DM line only with dm: true),
  the date switch both ways, a reset after, and a campaign before/after comparison. Page: bridge /sandbox-check-page;
  record logs\sandbox-check-last.json; each red line a finding (kind "sandbox check"). Check Malus line "Sandbox check".
- A new DM Helper or Scene Maker action must get a check.json line or a notFired entry: tools/test/sandbox-check.test.mjs fails otherwise.
- PC test: restart the bridge (dm-kit/build-test/resume-rule/restart-bridge.mjs), Dustin's Gamemaster window open, then
  `node dm-kit/build-test/sandbox/test-check.mjs` (green run; "YouTube Music" renamed for one run goes red on yt-status only).
- dm-kit/sandbox/SANDBOX.md is at its 8 KB limit (test_sandbox): it was left unchanged.

See [[sandbox-design]], [[sandbox-orc-camp]].
