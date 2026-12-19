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

**State:** commit 0553fc7 on branch claude/project-thread-nsma4n, NOT on main (main goes live by the sync job). Cloud
checks green (panel 1695, node 1955, lint, timeline, adventure). PC test owed in its turn after guide room B4,
tutorial playthrough #25, group fight test #79, MAGI names B1, on Dustin's yes: push to main, deploy, restart the
bridge, `node dm-kit/build-test/practice/test-spotlight.mjs`.
