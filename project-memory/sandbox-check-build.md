---
name: sandbox-check-build
description: Test sandbox Build 2, the "Sandbox check" macro (#36): PASSED and LIVE 2026-11-27 at ce5278e; what it is and how it is tested
metadata:
  type: project
  modified: 2026-11-27T08:38:46.198Z
---

Thread "Build the sandbox check" (2026-11-27, from Dustin's "work on the open ones"). **PASSED and LIVE 2026-11-27**
at ce5278e (holds 82481d3): 143 of 143 lines green in about 25 s; "YouTube Music" renamed went red on yt-status only;
campaign the same before and after. First PC step (5264684) had one wrong expectation (finding #66, fixed 82481d3).
Handoff: project-files/briefs/handoff-sandbox-check.md. Thread closed on Dustin's word ("yes", 2026-11-27).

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
