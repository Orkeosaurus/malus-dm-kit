---
name: small-fixes-outage-build
description: Small fixes build (outage item 4): cloud-done 12-28 on a branch, its PC step and traps
metadata:
  type: project
---

Outage item 4 ([[outage-work-plan]]), thread "Make the small fixes from the outage list". **CLOUD-DONE 12-28, NOT on
main:** branch `claude/project-thread-y6b8rt`, commit 98eb2c1. Brief with the PC step:
`project-files/briefs/small-fixes-outage.md` (on the branch). PC step owed, in the queue after the builds already waiting.

Five fixes: (1) the quiet-player line repeats each `quiet_window` (30 min) while a player stays quiet with no moment
yet (`spotlight.py`, new `quiet_at`; nothing after their moment, decision 10 stands); (2) Sandbox check `do-options`
is `refusal: true` (pure helper `doFault` in `sandbox-check.js`); (3) `scene-maker.js` `tokenMid` reads `_source`
(#84's last piece; `fight-blast.js` and `do.js` still read the drawn place); (4) taste notes and spotlight sheets in
`dm-kit/players/` (and `practice/`) left git: `.gitignore` + `tools/check-commit.sh` refuse them, README and
`_template.md` stay; (5) players' guide lists `/tastes` and `/food`.

**Trap for the PC step:** merging this REMOVES the eight tracked note files from the live folder. Order: push
`dm-kit/build-test/player-notes/keep-notes.mjs` alone to main, PC syncs, `keep-notes.mjs aside` (copies to
`J:\Malus Backups\player-notes\<stamp>`), then the branch to main, sync, `keep-notes.mjs back`, `check`.

Told Dustin, not decided by him: old notes stay in GitHub's history (rewriting history is his call); the notes have no
scheduled backup now; review 28's "findings have no open/fixed mark" not done. `guide/session/spotlight.md` is 4 bytes
under its 3,000 cap, so it got no new words.

Checked in the cloud: panel 2,388, node 2,925, timeline and adventure green (with the note files moved off the clone).
