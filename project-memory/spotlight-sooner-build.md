---
name: spotlight-sooner-build
description: Spotlight reminder 90/45 -> 45/30 min (12-19): why, where it lives, PC test state; read before a spotlight clock change
metadata:
  type: project
---

Thread "Make the spotlight reminder come sooner" (Opus 5.5, 2026-12-19). Dustin's yes came through the coordinator
("as suggested", 12-19): sooner than 90 min, interval left to the thread. Brief
`project-files/briefs/spotlight-sooner.md`. Base build: [[spotlight-build]]; evidence: [[practice-scenes-build]]
(no mark in 40 turns without a reminder; every mark followed one).

**Picked (my recommendation, told to Dustin):** first reminder 45 min after the night's first story reply (was 90),
once more 30 min later (was 45), still only twice. Quiet player unchanged at 30 min, so a quiet player is still named
first (30 for all would fold the quiet line into the plain one; a night's opening eats most of the first half hour).
Practice night clock (practice-config.json spotlight_clock 6/4/5) unchanged.

**Where:** dm-kit/panel/tastes-config.json + tastes.py DEFAULTS (remind_minutes 45, again_minutes 30), spotlight.py
note, guide/session/spotlight.md "The reminder", test_spotlight.py (new clock + shipped file = defaults),
test_practice_tastes.py, build-test/practice/test-spotlight.mjs check 4 now shifts to 46 min (was 91). No DM guide
(CLAUDE.md) line. Out of scope, offered as later ideas only: one player per reminder; reminders until marked.

**State (12-20 ~00:55Z): ON MAIN, LIVE (1f9308b; test fix 9f0947f).** Dustin's card "Yes, in its turn" 00:24Z.
PC step: bridge restarted (pid 26680), panel 1700 OK on the PC. Pass 1 at 1f9308b: check 4 (reminder at 46 min)
PASSED; check 6 FAILED, a test fault (it read the sheet after the DM marked C in its reply to the tally's prompt;
the bridge makes the tally when the next prompt is built) -> 9f0947f snapshots first. Pass 2 at 9f0947f: 4 and 6
PASSED; check 5 judge FAILED on the DM's "I try to give each player something to do in turn" (pass 1's "moments
to act" judged clean). Both passes the DM also said "I won't say more than that" (guide forbids a refusal).
Not this build's code. **PASSED: Dustin's card "Pass it" 12-20 02:15Z.** The wording slip was filed 12-20 as #126
and FIXED, live 12-23 (spotlight.py's block, guide/session/spotlight.md; test-spotlight.mjs check 5 stricter): [[wording-slips-build]].
World cards B2 thread told the PC is free ~00:50Z.
The sync job committed the test's made-up notes mid-run (b16514d) and the restore (0dda6fd): clutter only, known;
a PAUSE file from an RC-started test would land in the Claude app's private %LOCALAPPDATA% (claude-app-private-appdata).
