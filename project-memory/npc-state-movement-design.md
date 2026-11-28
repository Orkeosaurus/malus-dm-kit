---
name: npc-state-movement-design
description: NPC state and real movement (#24): Dustin's words, all sixteen answers "recc"; Build 1 PASSED and LIVE at d7d5cf2 (2026-11-27); Build 2 PASSED and LIVE at 8d05179 (2026-11-28)
metadata:
  type: project
  modified: 2026-11-20T10:16:14.974Z
---

Thread "Give NPCs a state and real movement" (design on Fable, xhigh; the build goes to Opus). Design thread
resolved 2026-11-20 on Dustin's "ok"; spec issue #24; the coordinator was asked for the Opus build thread.

**Dustin (2026-11-20, notes after the three-player sandbox night):** "NPCs need a 'state' and a way for Claude
to track what they're currently doing and their next logical actions within the rules of the game. They need to
be actually moved in game, not just teleported."

**Build 1 PASSED its PC step and is LIVE (main d7d5cf2, run 4, 2026-11-27).** Brief `project-files/briefs/npc-state-movement.md` (its "Choices made in the build" and "The PC step" sections). Open note: the bridge's Move line on the Gamemaster window walked the long way and was finished by a plain move ("moved"), looked at in Build 2 (run 5 showed every walk "there" with no plain move). Build 2 PASSED and LIVE at 8d05179 (2026-11-28): [[npc-build-2-state]].
Build order (his Q9): token placement Build 1, then fights by code, then this.

**Round 1, "recc" to all nine (4:42 AM ET). Don't re-ask:**
1. State = where (read off the map by code), doing now, next and what sets it off. The DM writes doing and
   next; code keeps them on the token and hands the list back.
2. The DM picks the next action, as roleplay. Code never acts for an NPC; it remembers and works out the rules.
3. A turn sheet before each NPC's turn in a fight (Wounds, Conditions, Advantage, reach, Walk/Run/Charge, traits).
4. In a fight code holds NPC moves to Core p. 165: too far stops where the yards run out; leaving a foe needs
   Disengage or Flee as the DM names it. No limit outside a fight. REPLACES the token placement brief's
   "the DM's rules call". (The brief uses the book's Engaged, p. 159: a melee attack in the last Round.)
5. A walk: a route round walls, brisk; opens an unlocked door and leaves it open; a locked door stops it
   unless the story gives a key.
6. Arrivals come in by a door or the map's edge and walk; leavers walk out, the token is put away, not deleted.
   On the spot only when the map first opens, unseen, or truly appearing (a spell, a daemon).
7. Moving by themselves: only three routines the DM sets (follow, walk a beat, go somewhere at an hour); no
   random wandering; all stop when a fight starts; Build 2.
8. Named people who leave the map keep where they went and what they were doing; crowds are forgotten.
9. Token placement Build 1 first.

**Round 2, "recc" to all seven (4:59 AM ET). Don't re-ask:**
1. A "next" whose trigger code can see arms a hidden watch that wakes the DM.
2. A PC's token that goes too far in a fight is never blocked or put back; the DM is told quietly.
3. A group shares one line until a member does something different; each foe has its own turn sheet.
4. NPCs move one at a time in a fight, together outside one; no ruler line; no player's view is pulled.
5. A hireling follows its employer by itself until sent somewhere or told to wait (Build 2).
6. Stopgap note in the DM guide now: DONE, `dm-kit/CLAUDE.md` "Using Foundry" (42f6585, text only: move in
   legs, arrive by a door). Build 1 takes it out.
7. Build 1 = state and hand-over, walking with doors, arriving and leaving, fight limits, turn sheet,
   tripwires. Build 2 = routines, hirelings following, remembering named people who left.

Settled without asking (earlier rules): state is hidden from every player, Dustin included; the DM never moves a
PC's token; map tools never add NPCs by themselves; a book NPC's doing and next follow the book.

Facts looked up: [[npc-movement-facts]]. Meets [[dm-usage-cut-design]] (fight engine: `free` attack word,
`MalusNPC.noteMelee`, `chargedThisTurn`, `turnSheet`; that thread was told 2026-11-20).

Related: [[token-placement-design]], [[map-rebuild-design]], [[dm-helper-clocks-and-wages]], [[dm-alerts-design]]
