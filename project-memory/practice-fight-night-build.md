---
name: practice-fight-night-build
description: Practice fight night on current code (review item 14): how to run it, what is owed, check traps
metadata:
  type: project
---

Thread "Play a practice fight on current code" (Opus 5.6, 12-26), on Dustin's "sawrm it" (12-26 02:50Z). Brief
`project-files/briefs/practice-fight-night.md` (the PC step is in it). No game file changed.

**State 12-26 03:10Z: cloud part done on branch claude/project-thread-ktqwva (f6ae4a9), NOT on main.** Dustin's card
12-26 03:33Z: "Yes, several fights" (don't re-ask; it covers filing what breaks). The PC night waits for its turn: after sailing's
map half, the MAGI vote's night, #135 and the campaign rehearsal. It needs his own Gamemaster window logged in and a
bridge restart (the bridge imports practice_checks.py). What breaks is filed as issues, nothing is fixed or placed there.

**The one command:** `node dm-kit/build-test/guide-room/fight-night.mjs --scenario melee,scatter,surprise,off-hand,misfire
--cap 150 --seed 26` (the Sonnet DM, not the fight desk; `--desk` for the desk). 60 DM turns are about 36 min and $1.85
at list price; a run is 45 turns at most.

**Fixed in the night's checks (false faults since the 12-15 night):** a `> Heal:` line stopped the whole "lines" check;
Engaged put on by code counted as a slip; Conditions, Critical Wounds and misfired weapons that code gave by a rule
counted as a hand on the PC; Wounds a player's set-up order asked for counted as lost with no cause.

**Traps for such checks:** code's lines to the DM carry the turn sheets, which name every Condition with its page: cut at
"[Turn sheets" before reading a cause from them. An error of the fight engine in the Gamemaster window cannot be read from
outside; it shows only as a "could not be finished by code" line.

**Open:** night 2026-12-25_2000: Lambert went 12 to 0 Wounds and nobody ordered it (raw records on the PC only).

Related: [[practice-player-build]], [[project-review-dec22]], [[magi-vote-build]]
