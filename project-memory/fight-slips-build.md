---
name: fight-slips-build
description: Build that fixed the practice fight night's slips #169-#173: result, readings, the link drops' cause, traps
metadata:
  type: project
---

Thread "Fix the practice night's fight slips" (Dustin "swarm it", then "go" 12-30 2:00 AM ET; ran on Opus 5.6, not Fable).
**LIVE, PASSED on the PC 12-30 about 8 AM ET** (19f4c69, #170 mended in c50c503, link script 32718f7 and 273665f).
#169 to #173 closed. Brief: `project-files/briefs/fight-slips.md`.

**What it does:** a Fortune spend on a missed attack counts while its turn lasts or 15 seconds after the miss was told, later the
point comes back and nothing changes (#169, `late-spend.js`); a sheet attack at nobody waits, and the foe its player targets next
that turn takes the same roll (#170, `fight-handback.js`); How Did That Miss? takes its blow off the infection record (#171);
`dm-kit/panel/working_notes.py` cuts the DM's notes to itself (#172); Foundry's Skip Defeated is switched on at a fight's start, a
PC's own attack or spell counts as their Action, a table's result is no longer read as the player's words, leaving a foe's reach
gives the DM one line to write (#173).

**Readings Claude took:** #169 says "once the tracker has left the turn"; code moves the tracker about a second after a miss, so
that would end nearly every reroll of a miss: hence the 15 seconds.

**THE LINK DROPS (#173 part 5), cause found in the Foundry MCP's log on the PC:** the MCP module pings every 30 seconds and closes
the link when the last answer is over 60 old; a browser runs a covered window's timers once a minute, so a covered Gamemaster window
cut its own link every few minutes (32 of its 44 drops on the same second of the minute, none of the hidden login's 15). That the
window was covered at a drop is inferred, not seen. **Changed 12-30 7:57 AM ET, world backed up first:** the module's world setting
`heartbeatInterval` 30 to 45 (45, not 60: a timer a hair late would meet 120 against 120). Undo or look:
`node dm-kit/build-test/fight-slips/link-heartbeat.mjs [--set 30]`. It counts only for a link opened after the change.
A module update or a new world may put 30 back. **HELD: from 8:00 to 11:30 AM ET the module cut no
link** (three ended with a reload of the window, about 17 seconds away; a heartbeat cut is back in 2); one stood 110 minutes, longer than
any before (84). How long the window was covered then is not known: a drop at second 49 or 50 on a practice night would reopen #173.

**Trap:** the chat card of a roll made from a SHEET names token and actor but NO scene, so `tokenDoc(speaker)` gives null; use
`rollerToken(test)` in `fight-table.js` (#170 failed its first PC run on this).
**Trap:** on the PC `dm-kit` is a link, so a script there that imports `../../../tools/...` or compares its own path to be "main"
breaks; load tools with `path.resolve("tools/...")` from the clone's top.

**Known limits:** a working note in words the patterns do not know still gets through; a sheet attack made at a door can become an
attack on a foe targeted later the same turn.

**Still open:**
- #186 (the system's "Test Failed: Automatically lose opposed tests" notice woke the DM): this build's `chat-kind.js` counts it as a
  machine post (cloud test in `hand.test.mjs`); NOT seen in Foundry. The next PC run with a missed shot shows it.
- A practice night with no working note in its transcript (the second night, place 13 of the PC line, will show it).
- His own look: `project-files/playtest/sandbox-night.md`, stop 2.

Related: [[practice-fight-night-build]], [[rules-slips-build]], [[build-queue]]
