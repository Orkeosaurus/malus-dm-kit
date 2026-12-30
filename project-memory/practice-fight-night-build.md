---
name: practice-fight-night-build
description: Practice fight night on current code (review item 14): how to run it, what is owed, check traps
metadata:
  type: project
---

Thread "Play a practice fight on current code" (Opus 5.6, 12-26), on Dustin's "sawrm it" (12-26 02:50Z). Brief
`project-files/briefs/practice-fight-night.md` (the PC step is in it). No game file changed.

**State 12-28 03:00Z: NOT PLAYED YET. Three tries on 12-27 ET, each ended by the power ([[pc-unclean-restarts]]):** 7:56 PM (33 of
150 DM turns of melee without a fault; no records, they are kept only when a fight ends), 8:50 PM before the start, about 10 PM ("Power
is out for good", Dustin). His card 12-26 03:33Z "Yes, several fights" stands (don't re-ask; it covers filing what breaks;
nothing is fixed or placed there).
**When the PC is back, in this order:** the world against its newest J: backup from before 10 PM (9:50 PM ET), Malus closed; then open
Malus; the kit's clean-up of a night cut off (below); then ask Dustin for his Gamemaster window; then the night. The PC goes first to
this; after it Book of Grudges (10 min), the rehearsal fixes' last test, the memory test over 100 sessions, the trailer's
filming, the ships' pictures: tell them when the night is over.

**The one command:** `node dm-kit/build-test/guide-room/fight-night.mjs --scenario death-fate,melee,scatter,surprise,off-hand,misfire
--cap 150 --seed 26` (death-fate first: #138's thread waits to hear how it went; so does the rehearsal's thread, on a Fate choice by
whisper) (the Sonnet DM, not the fight desk; `--desk` for the desk). 60 DM turns are about 36 min and $1.85 at list price; a run is
45 turns at most. Steps before it: sync, `reload-gm.mjs --check` (never a reload: it can log him out), `restart-bridge.mjs`.

**After a night that was cut off** the next one refuses ("a practice login owns something before the night"):
`node dm-kit/practice/windows.mjs --cleanup` first; it touches only the sandbox, the practice seats and throwaway profiles.

**Fixed in the night's checks (false faults since the 12-15 night):** a `> Heal:` line stopped the whole "lines" check;
Engaged put on by code counted as a slip; Conditions, Critical Wounds and misfired weapons that code gave by a rule
counted as a hand on the PC; Wounds a player's set-up order asked for counted as lost with no cause; 12-27: "..., so she ends her
turn" in a longer line ends a turn, as in hands-engine.js (change both together: END_SAID in practice_checks.py).

**Traps for such checks:** code's lines to the DM carry the turn sheets, which name every Condition with its page: cut at
"[Turn sheets" before reading a cause from them. An error of the fight engine in the Gamemaster window cannot be read from
outside; it shows only as a "could not be finished by code" line.

**Stand-ins now see the fight banner** (`dm-kit/practice/banner.mjs`): they were told nothing of whose turn it is, and a
fight in the campaign rehearsal stood 26 minutes on it.

Related: [[practice-player-build]], [[project-review-dec22]], [[magi-vote-build]]
