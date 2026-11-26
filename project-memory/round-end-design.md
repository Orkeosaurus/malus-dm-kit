---
name: round-end-design
description: Round end by code (#68 closed, spec #75, brief round-end.md; Build 1 pushed 11-26, PC step running): Dustin's eleven answers 2026-11-26 ("ok", "recc"), two builds, queued next
metadata:
  type: project
  modified: 2026-11-26T10:20:00.000Z
---

Thread "Fix round-end and NPC card handling" (design, Fable), 2026-11-25/26, on Dustin's "1" (fix what the
automation trial found). Map #60 ([[foundry-automation-map]]). Brief `project-files/briefs/round-end.md`, spec #75
(ready-for-agent). **Build 1 pushed 2026-11-26 (2d3086c, 8692691) in thread "Build the fight round end" (Opus); PC step running: [[round-end-build]].**

**Dustin's answers (round 1 "ok" 2026-11-26 09:05 UTC, read as yes to all eight and told so; round 2 "recc"
09:06 UTC). Don't re-ask:**
1. NPC Bleeding, Poisoned, Ablaze cards: our code presses them by itself as they appear.
2. NPC round-end tests (Stunned, Fear retest, Poisoned's Endurance, a creature's own round-end rule): our code
   rolls them, dice open, no window; an NPC always takes a test the rules allow; no DM turn.
3. A PC's Bleeding, Poisoned, Ablaze loss: our code applies it (as fight damage already is); every test stays the
   player's, in their own window.
4. An unanswered player test window: the round never waits; still open at the next round end, it is closed as
   "did not try". A PC whose player left: losses apply, no test rolled, the DM is told.
5. Advantage twice: GM Toolkit's six Advantage settings off; fight.js takes over "a Condition loses all
   Advantage" (Core p164).
6. Bugs: XP only by `> Do: xp` (no card); our code drops the system's Fear reminder; our code fills in the missing
   round mark on Blinded and Deafened; the token-placed script twice is left and noted.
7. The stray empty scene-less encounter (id CQNrPg92hiP4t6fl) is DELETED in Build 1's PC step after a backup:
   his word for this one document only; builds still never delete.
8. One brief, two builds: Build 1 the round end in fights, Build 2 the round counter (#66).
9. A round-timed effect alone does NOT open the counter (it expires by the game clock, #67); it shows on the
   banner. Amends #66 answer 1.
10. A Poisoned PC gets the Endurance roll from our code each round, in the player's own window, theirs to roll or
    not; Broken's Cool test stays the DM's to call, with a reminder.
11. QUEUE: Build 1 goes NEXT, ahead of #54 Build 2 and #56 Build 2; Build 2 right after ([[build-queue]]).

**Decided by the design, told not asked (in the brief's last section):** the pass runs in whichever window is
Foundry's active GM (the hidden Claude login whenever Malus runs); NPC dice open; a round end starts no DM turn (one
line on the next prompt, at once only when someone fell Unconscious or died); lost Wounds also lose all Advantage;
a PC's card is pressed in its player's own window; `> Do: round start|add|next [N]|end` moves the counter and
several rounds stop at the round someone drops.

**Not provable in a PC step (no players in):** anything in a player's own window; node tests plus the watch list (#40).

Related: [[fights-by-code-build]], [[foundry-claude-gm-login]], [[do-lines-build]], [[roll-desk-build]]
