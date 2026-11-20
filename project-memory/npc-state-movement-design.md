---
name: npc-state-movement-design
description: NPC state and real movement (design thread, 2026-11-20, from Dustin's playtest notes): his words, his nine Round 1 answers, Round 2 status, brief location
metadata:
  type: project
  modified: 2026-11-20T09:52:37.003Z
---

Thread "Give NPCs a state and real movement" (design on Fable, xhigh; the build goes to Opus).

**Dustin (2026-11-20, notes after the three-player sandbox night):** "NPCs need a 'state' and a way for Claude
to track what they're currently doing and their next logical actions within the rules of the game. They need to
be actually moved in game, not just teleported."

**Round 1: "recc" to all nine (2026-11-20 09:42 UTC, 4:42 AM ET). Don't re-ask:**
1. A state = where they are (read off the map by code), what they are doing now, what they do next and what
   sets it off. The DM writes "doing" and "next"; code keeps them on the token and hands the list back when a
   conversation starts fresh, the map changes or a line changes.
2. The DM picks the next action, as roleplay. Code never acts for an NPC by itself; it remembers and works out
   what the rules allow.
3. A turn sheet before each NPC's turn in a fight: Wounds, Conditions and what they stop, Advantage, who is in
   reach, how far it can Walk, Run or Charge and whom that reaches, binding creature traits.
4. In a fight code holds NPC moves to the book (Core p. 165): a move too far stops where the yards run out; an
   NPC leaves a foe's reach only by Disengaging or Fleeing, as the DM names it. No limit outside a fight.
   REPLACES the token placement brief's "how far a foe may move in a Round stays the DM's rules call".
5. A walk: a route round walls and furniture, brisk (two or three seconds across a room); opens an unlocked
   door and leaves it open; a locked door stops it unless the story gives a key.
6. Arrivals come in through a door or the map's edge and walk to their place; leavers walk out and the token is
   put away, not deleted. A token appears on the spot only when the map first opens, where no PC can see, or
   when something truly appears (a spell, a daemon).
7. Moving by themselves: only three routines the DM sets on purpose (follow someone, walk a beat, go somewhere
   at a set hour); no random wandering; all stop when a fight starts; second build.
8. Named people who leave the map keep where they went and what they were doing; crowds and nameless foes are
   forgotten.
9. Build order: token placement Build 1 first, then this on top.

Settled without asking (earlier rules): state is hidden from every player, Dustin included; the DM never moves a
PC's token; map tools never add NPCs by themselves; a book NPC's doing and next follow the book.

**Round 2 (seven questions) ASKED 2026-11-20 about 09:55 UTC, NOT answered yet.** My picks: (1) a "next" whose
trigger code can see arms a hidden watch; (2) a PC's token that goes too far in a fight is never blocked, the
DM is told; (3) a group shares one line until a member does something different; (4) NPCs move one at a time in
a fight, no ruler line, the screen never pulls a player's view; (5) a hireling follows its employer by itself
(Build 2); (6) a stopgap note in the DM's guide now; (7) Build 1 = state, walking, doors, arriving and leaving,
fight limits, turn sheet, tripwires; Build 2 = routines, followers, remembering people off the map.

**Brief:** `project-files/briefs/npc-state-movement.md`, on main at fa2e28c, DRAFT until Round 2 is answered
(token-placement.md got a "Changed 2026-11-20" note). Facts: [[npc-movement-facts]]. Build goes after token
placement Build 1 and fights by code ([[dm-usage-cut-design]]; that thread agreed 2026-11-20).

Related: [[token-placement-design]], [[map-rebuild-design]], [[dm-helper-clocks-and-wages]], [[dm-alerts-design]], [[table-extras-design]]
