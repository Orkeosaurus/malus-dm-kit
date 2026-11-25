---
name: round-end-design
description: Round end by code (#68, thread "Fix round-end and NPC card handling", 2026-11-25): the eight questions put to Dustin with recommendations, his answers, where the brief goes
metadata:
  type: project
  modified: 2026-11-25T08:30:00.000Z
---

Thread "Fix round-end and NPC card handling" (design, Fable), started 2026-11-25 on Dustin's "1" (fix what the
automation trial found). Ticket #68 on map #60 ([[foundry-automation-map]]); the round counter #66 is already decided.

**Round 1, asked 2026-11-25 ~08:00 UTC, NOT ANSWERED YET (don't ask again; wait for his reply in that thread).**
Each line is the recommendation put to him:
1. NPC Bleeding, Poisoned, Ablaze cards: our code presses them by itself as they appear.
2. NPC round-end tests (Stunned, Fear retest, Poisoned's Endurance, a creature's own round-end rule): our code
   rolls them, dice open, no window; an NPC always takes a test the rules allow; no DM turn.
3. A PC's Bleeding, Poisoned, Ablaze loss: our code applies it too (as fight damage already is); every test stays
   the player's, in their own window.
4. An unanswered player test window: the round never waits; still open at the next round end, it is closed as
   "did not try". A PC whose player left: losses apply, no test rolled, the DM is told.
5. Advantage twice: GM Toolkit's six Advantage settings off; fight.js takes over "a Condition loses all
   Advantage" (Core p164).
6. Bugs: XP only by the Do line (no card); our code removes the system's Fear reminder; our code fills in the
   missing round mark on Blinded and Deafened; the token-placed script twice is left and noted.
7. Delete the stray empty scene-less encounter (id CQNrPg92hiP4t6fl) after a world backup: asked because builds
   never delete.
8. One brief, two builds: Build 1 the round end in fights, Build 2 the round counter (#66). The four diseases
   that never start stay out (#72).

**Decided by the design without asking (mine):** the work runs in whichever window is Foundry's active GM (the
hidden Claude login), since the system's cards land there; NPC dice are open (table rule).

**Draft brief** `project-files/briefs/round-end.md` is on branch `claude/project-thread-mju0vo` only (b0e6ae4),
written on the recommendations; it goes to main once he answers. **Round 2, held for after his answers:** (a)
amend #66: a round-timed effect alone does not open the counter, since #67 found it expires by the game clock;
(b) a PC's Poisoned test offered by our code, Broken's test stays the DM's (Difficulty, Engaged).

**Next:** his answers, round 2, the brief to main, a spec issue, #68 closed with the answer, CONTEXT.md terms
("round-end pass", "table GM / active GM"), then the build in its own Opus thread (shares fight.js, combat.js,
bridge.py, dm-kit/CLAUDE.md with #56 B2 and #54: one at a time).

Related: [[fights-by-code-build]], [[foundry-claude-gm-login]], [[build-queue]]
