# Build brief: a practice fight on current code

Thread "Play a practice fight on current code" (Opus 5.6, 2026-12-26; workflow rule 1 asks for Fable, this thread runs on
Opus). Item 14 of the project review's second pass (2026-12-25), started on Dustin's "sawrm it" (2026-12-26 02:50 UTC).

**Status: cloud part done. The PC night waits for Dustin's yes and for its turn: after sailing's map half, the MAGI vote's
night (#113, #136), #135 and the campaign rehearsal.**

## Goal

The practice players (#100) play whole fights in the sandbox on today's code, and what breaks is filed. The last whole
fight they played was on 2026-12-15 (night 0051). Since then the fights gained misfires (#119), scatter and Blast (#120, #121),
two weapons (#122), Surprise (#123, #124), Engaged by code (#85, #133), mounts and vehicles (#111, #131), and were split
into one file a job (#128). Each passed its own test with set dice; no fight ran through all of them.

## Decisions

1. **No new harness.** `dm-kit/build-test/guide-room/fight-night.mjs` ran the nights of 12-15 and runs this one: practice
   players on Sonnet, sandbox fights held with the Sonnet DM (as the campaign plays them), one judge a run.
2. **One night, several fights:** `--scenario melee,scatter,misfire,surprise,off-hand --cap 150`. Melee first, because a
   whole plain fight is the point; the others bring up the rules that are new since. A run ends with its fight or at 45
   DM turns. About 90 minutes; about $5 at list price, worked out from the nights of 12-15 (60 turns $1.85, 90 turns $3.30).
   Dustin may choose melee alone (`--scenario melee --cap 60`).
3. **The night's checks know today's fights first.** Four of them would have reported faults that are not there, and one
   died on a line kind it did not know (below). A night that cries wolf files false issues.
4. **Faults of the DM's words and faults of code are told apart.** Check 8 (new) fails on code's own "could not" lines,
   on Python errors in the bridge's log and on errors in the hidden Claude login's window.
5. **What breaks is filed** as a GitHub issue each (`needs-triage`), with the night, the run and the line. Nothing is fixed
   here and nothing is placed in the queue: that is Dustin's.
6. Nothing goes on C:. The stand-ins' browser profiles are in `J:\Malus\Temp` (the bridge's own TEMP), the records under
   `dm-kit/panel/logs/practice/` (J:).

## What the cloud part changed

| File | Change |
| --- | --- |
| `dm-kit/panel/practice_checks.py` | `lines` knows `> Heal:` (it raised KeyError and the whole check was lost); `prone-cause` leaves Engaged alone (code's own since #85; 7 to 13 false slips a night) and takes a Condition code gave with its page; `pc-hands-off` leaves an item alone that code's line names (a Critical Wound, a weapon lost to a misfire); `damage-once` leaves Wounds alone that a player's set-up order asked for |
| `dm-kit/panel/test_practice_checks.py` | `TodaysFights`: those cases, and that every line kind has a shape |
| `dm-kit/practice/scenarios/misfire`, `off-hand`, `scatter` | no longer "not graded, open in #79": #119 to #122 are live, so the judge grades them |
| `dm-kit/build-test/guide-room/fight-night.mjs` | `--scenario` takes a list; a night that stands 15 minutes is stopped (2026-12-25_2000 stood 40 on one button); the time limit goes with the cap; check 8; which fight rules came up |

## Out of scope

- Fixing what the night finds. Mounted fights and carts: no practice scenario has one yet, and their own tests passed on
  12-19 and 12-25; a `mounted` scenario is a later idea. The fight desk (Haiku): a second night with `--desk`, if he asks.

## What it touches

The practice files and one test script above. No game rule, no DM instruction, no world data outside the sandbox. The
bridge imports `practice_checks.py`, so it needs one restart.

## PC step (docs/agents/pc-step.md, steps 1 to 3 first)

Needs Dustin's own Gamemaster window logged in, and nobody else in the game. No music.

1. `node dm-kit/build-test/resume-rule/restart-bridge.mjs`
2. `node dm-kit/build-test/guide-room/fight-night.mjs --scenario melee,scatter,misfire,surprise,off-hand --cap 150 --seed 26`
   (up to 3 hours by its own limit). It writes `dm-kit/build-test/guide-room/report-night.md`: the checks and the transcript.
3. Read by hand, no run: Lambert's 12 to 0 Wounds in night 2026-12-25_2000, which nobody ordered. The lines within three
   minutes of it in `dm-kit/panel/logs/practice/2026-12-25_2000/run-*.txt`. (`--records` would write over the report.)
4. `sync-to-repo.ps1 -Commit -Push`, so the report reaches the cloud.

## How to check it worked

- Check 1: one run's fight went from `> Combat: start` to its end.
- Check 8's "came up" line names what the night proved; "never came up" goes into the report to Dustin as not proved.
- Every FAIL is read against the transcript before it is filed: real, or the check's own mistake (then the check is fixed).
