---
name: round-end-build
description: Round end in fights, #75 Build 1 (thread "Build the fight round end", 2026-11-26): what was built, its commits, its PC step state, what later builds must know
metadata:
  type: project
  modified: 2026-11-26T21:40:00.000Z
---

Spec #75, brief `project-files/briefs/round-end.md`; design in [[round-end-design]]. Built on Opus in thread
"Build the fight round end". Pushed to main 2026-11-26: 2d3086c (the build), 8692691 (PC step scripts),
cd278af (the script guard), cd654c4 (test fixes). **PC step PASSED 2026-11-26 ~21:30 UTC at cd654c4** (checks 0-9a;
10, 11 at cd278af; world setup at 2ef8665). LIVE. World backup malus-20261126-212323.

**What the PC steps found:** the system's Fear endRound script always throws (setupExtendedTest rolls itself and
returns undefined, then the script calls .roll()), and a closed test window throws the same way; one throw aborted
the library's endRound loop, so NO Bleeding/Poisoned/Ablaze cards came. round-end.js now patches the actor
prototype (`patchSystem`): each endRound script's failure is caught (`MalusRoundEnd.failed`), and an empty
_setupTest for a window we closed returns a not-rolled stub. Poisoned N / Bleeding N take N Wounds (Core p167).
The DM in play-fight never wrote `> Combat: next` in 9 turns, so no round ended there; the test moves the round.

**What it is:**
- `round-end.js` (every window) + `round-end-engine.js` (pure) + `taken.js` (a window taken once, shared with
  fight.js's crit watcher). The pass runs in Foundry's active GM window (the hidden Claude login): it presses each
  round-end card (an NPC's there; a PC's in the window that plays them, else there), rolls an NPC's round-end test
  in the open, opens a PC's test in the player's window and leaves it to them, closes it unrolled when nobody plays
  them, drops the system's Fear reminder, adds the round mark to Blinded/Deafened, then sends one line to the DM.
- A test window counts as a round end's ONLY when our own press/openTest opened it, or its title ends in
  " - <an effect on that actor>". A test opened from a sheet in the same seconds is left alone.
- fight.js: all Advantage lost when a Condition comes on or Wounds are lost in a fight (Core p164). GM Toolkit's
  six Advantage settings go off in the PC step (`dm-kit/build-test/round-end/world-setup.mjs`), which also deletes
  the stray encounter CQNrPg92hiP4t6fl on Dustin's word for that one document.
- bridge.py `POST /round-end`: the line rides on the DM's next prompt (do_facts); a turn of its own only when
  someone fell. panel.js leaves round-end tests out of the roll forward, so roll_desk.py was not changed.
- Check Malus warns of an encounter on no scene. dm-kit/CLAUDE.md has "The round's end (code does it)".
- PC step hooks: `MalusRoundEnd.quiet`, `.lines`, `.forced` (Poisoned dice), `.ping()` (each window's build),
  `.patched`, `.failed`.

**Proved by node tests only (watch list #40):** a card pressed in a player's own window, a Poisoned PC's
Endurance window, a player's old window closed at the next round end, the pass with the hidden login out.

**Next:** Build 2, the round counter (#66 decided). It touches combat.js, do.js, do_lines.py, do.json,
dm-helper.js. #24 ("Build NPC state and movement") said 2026-11-26 21:27 UTC it is done with all five (09cd997,
4d8a086): keep its npc/move forms in do.js and do_lines.py (STATE_LINE, _state_line), the doSeq wait on MalusNPC.ran
in combat.js pollDM, sheetText on the start message, stateWords on dm-helper.js's Others lines, tokenId/owner on watch
add. #24 still changes scene-maker.js, narrator.js (initNPC), dm-kit/CLAUDE.md (an "NPCs: state and turns" section,
Move/NPC Do lines). PC order after this build: token placement's step 2, then DM in chat.

Related: [[fights-by-code-build]], [[build-queue]], [[foundry-automation-map]]
