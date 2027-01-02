---
name: second-night-fixes-build
description: Fixes for the second practice night, #194 to #204: LIVE, PASSED 1-1; his #200 answer, what is owed, traps
metadata:
  type: project
---

Thread "Fix what the second practice night broke" `cmsg_01KARzM13gEMfH6PzGapfBBV7SWbYY4qtSxLViEshAP6bN` (Dustin 12-31 "start the
things that havent been started"; ran on Opus 5.6, not Fable). One build, all eleven issues. Brief:
`project-files/briefs/second-night-slips.md` (causes, decisions, how it meets #176, #178 and #179, "What the PC showed").

**LIVE, PASSED on the PC 1-1 4:12 AM ET** (main ac3c722, no game file mended after it; test scripts d1ed96e, 944c9bd, 7dab1d9; his
yes on a card 2:59 AM ET, "Yes, at its turn in the line"). Closed: #194, #195, #197 to #200, #203. The world's Oops! table is put right.

**His answer (card 12-31 1:32 AM ET, don't re-ask), #200:** a player's second attack in one turn: **"Stop it before the dice"**.

**What it does:** a foe's attack works again after a misfire (#194); the turn waits for a Dual Wielder's second strike (#195); a Blast
catches the others though its target falls (#196); a foe out of reach walks up first or is refused (#197); the Oops! table by the book
(#198); an Oops! that reaches into the next Round is kept by code (#199); the DM waits for a roll or a fight's start that is on its way
(#201, `bridge_overtaken.py`); its notes to itself are cut (#202); small slips (#203); the practice night lets go of what is open between
runs, five fights of 30 turns need `--cap 150` (#204).

**THIRD PRACTICE NIGHT PLAYED 1-1** ([[practice-fight-night-build]]): #196 proved and closed. What was left of #201, #202, #204 and the new #209 to
#211 are ONE MORE BUILD, same thread: **LIVE, PASSED on the PC 1-1 8:07 PM ET** (main f341f94, no game file mended after it; test scripts 3f243ac,
4e15b36, 24373ce; his card 7:09 PM ET "Yes, at its turn in the line"). #209, #210, #211 closed. Brief, "After the third practice night".
While a blow waits for a PC's defence only a weapon, Melee, Dodge (or steering) answers it, or a Skill the DM's line calls "as a defence";
`> Attack: <foe> on <PC>, called off` takes it back; the line says "It is still X's turn" until X's player ends it.
**FOURTH PRACTICE NIGHT PLAYED 1-1 9:45 to 10:43 PM ET** ([[practice-fight-night-build]]): #204 proved and closed. **STILL OPEN: #201, #202**, a part
left of each (at the end of each issue, with causes); new: #219 to #223. His card 10:53 PM ET **"Build them now"**: one build for all seven,
same thread, brief `fourth-night-slips.md`: **CLOUD-DONE 1-1, branch claude/project-thread-r6xktb, NOT on main**; its PC test
(`build-test/fourth-night/test-fourth-night.mjs`) has HIS YES, with a FIFTH practice night right after it (card 11:19 PM ET, "Yes, and a fifth night after it"), at its turn in the PC line, after flying. After it #219 to #223 can close but for #219 and #222, which
with #201 and #202 want a practice night. `test_do_lines` (early beat and whisper) and `test_meaning_bridge` fail now and then on a busy machine, on main
too: run them again alone.
**OWED:** his own look, `project-files/playtest/sandbox-night.md`, stop 2.
**Limit:** #203 part 6 (prose about Bleeding that is not on the sheet) has nothing built, only noted in the brief.

**Causes worth keeping:** #198: the Core module's own Oops! table has its first three rows misplaced; ours is a world copy, so a module
update does not undo the fix, a new import of the Core module would.

**Traps:**
- A foe's `> Attack:` before its turn is refused, naming whose turn comes first: a PC test that lets a foe strike out of turn writes `, extra`.
- A PC whose player is not in the game is left out of a Blast, Breath, Vomit and spreading shot unless on the tracker.
- A sheet attack at no target goes to the one foe its fighter is Engaged with before those in reach count: a test clears the combat's
  world flag `malusEngaged` first.
- A player's copy holds no more weapons than hands: put its own away before giving one; the secondary hand goes in its own update.
- `malus-world-change` keeps only the newest 5 backups: later tests' own backups push a world change's out the same night.
- The fight_start pack (tracker, attacks, engaged-advantage, npc-turns, round-end) stands at exactly its 8,192 bytes: a word added there
  needs one taken out. A PC build test imports the fight engine through `fight.js`, never a part (`fight-parts.test.mjs`).
- A DM's `> Attack:` lines run through `onceARound`; a test reaches that with `MalusFight.ask("run", ...)`, not `ask("attack")`.

Related: [[practice-fight-night-build]], [[fight-slips-build]], [[die-another-day-build]], [[build-queue]]
