---
name: die-another-day-build
description: Practice night slips #138 (Die Another Day, whose turn, practice hands): state, how to test, traps
metadata:
  type: project
---

Thread "Fix Fate point not leaving the fight" (Opus 5.6, 12-26), on Dustin's "get to work swarm it" (12-26 18:48Z). Brief
`project-files/briefs/die-another-day.md` (causes, 9 decisions, the PC step).

**State: LIVE, PC step PASSED 12-26 (main 7cc49a7 + test fix 2a96ab2, tested at d5df4fbd; his card "Yes, now, before the
practice fight" 21:16Z).** Run 1 had one FAIL, a wrong line in the test: a foe that struck early is told its Action is made.
OWED, #138 stays open for it: the stand-ins' hands (defence popup, no 2-minute pause after a move, "End my turn"), which only
a night with players shows. The practice fight night plays `death-fate` second (its thread's yes, 12-26) and writes to this
thread how it went; it waits for the rehearsal fixes and Dustin's Gamemaster window. Clean: close #138.

**What it does:** `> Do: fate <PC>, another day | missed[, spent]`, `> Do: fate <PC>, undo` (`fate.js`). Another day: off the
tracker, a mark on the fight (`world.malusOut`, `MalusNPC.isOut`), nothing strikes, hurts or names them until it ends. Missed:
the blow never landed. A hit still waiting for a Fortune point is let go by either (`MalusFight.letGo`). A plain `fate -1` is
refused in a fight. A foe's attack right after a PC's finished turn takes the tracker on one step (`takeTurn`); a run that ends
on a foe's turn wakes the DM; `hasActed` stops a foe being told to act twice.

**PC test:** `node dm-kit/build-test/die-another-day/test-die-another-day.mjs` (no window of his needed). A practice night of
scenario `death-fate` proves the practice hands and pauses; it needs his Gamemaster window.

**Shared with the rehearsal fixes** (thread "Fix what the campaign rehearsal found", brief rehearsal-fixes.md part 3):
combat.js, fight-run.js, fight-table.js. That thread tried both branches together 12-26 (its branch claude/project-thread-yn1762
with this one at 4e214dc1): all tests pass, only the BUILD lines of fight.js and hands-engine.js conflict. This build is on
main first, so that branch merges main and keeps both halves of those two lines.

**Traps:** a new part of the fight engine that applies harm must ask `isOut` first (fight-harm.js, settle and onHandler do). In
tests two fights with one id share what `hasActed` remembers: give each its own id. `npm ci --prefix tools/lint` first, or 14
lint tests fail for no fault of the code.

Related: [[magi-vote-build]], [[practice-fight-night-build]], [[rule-zero-slips-build]]
