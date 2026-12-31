# The practice fight night's slips (#169 to #173)

Built 2026-12-30 in the cloud on Dustin's "swarm it" (thread "Fix the practice night's fight slips"), on branch
`claude/project-thread-tvjfct`. The issues are the spec; this page holds the readings they left open, what is touched, and
the PC step. Dustin has not placed this build, so its PC test stands at the END of the line, on his yes.

## What it does

| Issue | Now |
| --- | --- |
| #169 a late Fortune reroll | A miss's card carries the turn it was made in. Fortune counts while that turn lasts, or for 15 seconds after the miss was told when code has moved the tracker on. Once that fighter's next turn has come, or the fight is over, it changes nothing: the point (or the Dark Deal's Corruption) comes back, the player reads why, and no attack is played. A hit of the player's own that code has applied takes no Fortune either |
| #170 a sheet attack at no target | The roll waits for its foe while the turn lasts: the one foe its player targets next is the one it is at, with the same die. Until then its card offers no Fortune |
| #171 How Did That Miss? and infection | The blow it undoes comes off the fight's infection record, its Critical Wound too, Death or not; `undo` puts it back. A Critical Wound that was not Death is named to the DM, who takes it off the sheet |
| #172 the DM's working notes | `dm-kit/panel/working_notes.py` cuts them, a sentence at a time, from what the DM writes before a tool call, and a word about a glitch from the rest of a reply. A story beat still shows at once. What was cut is in `bridge.log`. One guide line says the same |
| #173 1 the tracker and the fallen | `> Combat: start` switches Foundry's own "Skip Defeated" on (a world setting, its other values kept) |
| #173 2 a PC asked to act again | A PC's own attack or spell on their own turn is noted as their Action. The DM's correction and the tracker line on its prompt say so. A Deathblow or a second strike is still theirs. No other roll of theirs counts, so an Endurance Test owed for a wound does not |
| #173 3 a table's result as table talk | A post that no typed line made (`made-by.js` marks it) goes in the DM's digest, never as the player's words |
| #173 4 leaving a foe's reach | By the code the line did reach the DM's digest, but it named three choices and asked for none. It now says what leaving costs by the numbers (Core p. 165) and gives the line to write. Code takes no Advantage itself: the player may have spent their Action on it |
| #173 5 the link drops | The Foundry MCP module in the Gamemaster window cut its own link: it pings every 30 seconds and gives up at 60, and a browser lets a covered window's timers run only once a minute. Its own setting goes from 30 to 45 (`link-heartbeat.mjs`), so a covered window has 90 |

**Readings.** #169 says "once the tracker has left the turn". Code moves the tracker about a second after a told miss, which
would end nearly every reroll of a miss, so 15 seconds are left for it. A Fate point spent after the fight has ended does not
take off an infection test: it is owed by then, and the record it stood on is gone with the fight.

**Known limits.** A sheet attack at a thing (a door) looks to code like one at nobody: should its player target a foe later in
the same turn, that roll becomes the attack on the foe. `working_notes.py` knows the kinds of notes the DM writes, not every
one: where a sentence could be story it is shown.

**Out of scope.** Any change to how long a held hit waits.

## What it touches

The narrator module's `late-spend`, `fight-luck`, `fight-settle`, `fight-attack`, `fight-handback` (new), `fight-table`,
`fight`, `blows-engine`, `options`, `panel`, `hands`, `sick`, `sick-engine`, `fate`, `combat`, `turn-check`, `chat-kind`, `npc`,
`magic-pc`, and the BUILD line of `hand`, `hands-engine` and `magic`; the bridge's `bridge`, `bridge_turns`, `bridge_reader`, `tracker` and `working_notes` (new); one guide line, one guide part, the players' guide.
No sheet or scene is changed. Conflicts to settle once the branches before it are on main (tried with `git merge-tree` on
2026-12-30): `cfm96h` (`fight`, `fight-attack`, `fight-settle`, `panel`, `sick`, `magic`, `magic-pc`) and `6gauve` (`fight-settle`).
`rsefyx`, `23att7` and `5sbgjq` meet it in no file of its own.

## PC step (docs/agents/pc-step.md, steps 1 to 3 first)

No player in the game, no music. The bridge changed, so restart it.

1. `node dm-kit/build-test/resume-rule/restart-bridge.mjs`
2. `node dm-kit/build-test/fight-slips/test-fight-slips.mjs` (about 10 minutes; it backs the world up first)
3. The neighbours: `node dm-kit/build-test/blows/test-blows.mjs --only sheet,button`,
   `node dm-kit/build-test/rehearsal-fixes/test-fixes.mjs`, `node dm-kit/build-test/square-grid/test-square-grid.mjs`
4. `node dm-kit/build-test/fight-slips/link-heartbeat.mjs --set 45`, and the same without `--set` half an hour later: no
   Gamemaster link opened after the change has dropped after a whole number of minutes.
5. A practice night with a fight, when one is next played: no working note of the DM's in its transcript.

## How to check it worked

Step 2 prints `all checks passed`, step 3 passes as before, and the cloud checks are green: `late-turn`, `handback`, `turn-check`,
`npc-roster`, `hand`, `combat-join`, `sick-foundry`, `fate` in `tools/test/`, and `test_working_notes.py`, which reads every
DM reply of the night of 2026-12-29 and cuts exactly the five lines the issue names.

**PASSED on the PC 2026-12-30** at c50c5031, a Gamemaster window open: every part of the fight slips test (at 19f4c69 the part
"nobody" failed: a sheet roll's card named its token and no scene, mended), blows, rehearsal fixes, square grid, 2,489 panel tests.
