---
name: practice-fight-night-build
description: Practice fight night on current code (review item 14): how to run it, what is owed, check traps
metadata:
  type: project
---

Thread "Play a practice fight on current code" (Opus 5.6, 12-26), on Dustin's "sawrm it" (12-26 02:50Z). Brief
`project-files/briefs/practice-fight-night.md` (the PC step is in it). No game file changed.

**State 12-26 23:15Z: on main (0515d5d), the night NOT run. Dustin's card 12-26 03:33Z: "Yes, several fights" (don't re-ask;
it covers filing what breaks).** It waited overnight for his Gamemaster window; now its turn is after #138, the river boats'
pictures and "Fix what the campaign rehearsal found" (told to message this thread). Then ask him to log in his window, start a PC
session in J:\Malus\repos\malus-dm-kit (the clone's new place), sync, restart the bridge (it imports practice_checks.py) and run
the command below. What breaks is filed as issues, nothing is fixed or placed there.

**The one command:** `node dm-kit/build-test/guide-room/fight-night.mjs --scenario melee,death-fate,scatter,surprise,off-hand,misfire
--cap 150 --seed 26` (#138's thread waits to hear how death-fate went) (the Sonnet DM, not the fight desk; `--desk` for the desk). 60 DM turns are about 36 min and $1.85
at list price; a run is 45 turns at most.

**Fixed in the night's checks (false faults since the 12-15 night):** a `> Heal:` line stopped the whole "lines" check;
Engaged put on by code counted as a slip; Conditions, Critical Wounds and misfired weapons that code gave by a rule
counted as a hand on the PC; Wounds a player's set-up order asked for counted as lost with no cause.

**Traps for such checks:** code's lines to the DM carry the turn sheets, which name every Condition with its page: cut at
"[Turn sheets" before reading a cause from them. An error of the fight engine in the Gamemaster window cannot be read from
outside; it shows only as a "could not be finished by code" line.

**Stand-ins now see the fight banner** (`dm-kit/practice/banner.mjs`): they were told nothing of whose turn it is, and a
fight in the campaign rehearsal stood 26 minutes on it.

Related: [[practice-player-build]], [[project-review-dec22]], [[magi-vote-build]]
