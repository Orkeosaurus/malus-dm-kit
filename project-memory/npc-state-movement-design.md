---
name: npc-state-movement-design
description: NPC state and real movement (design thread opened 2026-11-20 from Dustin's playtest notes): his words, round status, what already binds the design
metadata:
  type: project
  modified: 2026-11-20T09:28:48.679Z
---

Thread "Give NPCs a state and real movement" (design on Fable, xhigh; the build goes to Opus).

**Dustin (2026-11-20, notes after the three-player sandbox night):** "NPCs need a 'state' and a way for Claude
to track what they're currently doing and their next logical actions within the rules of the game. They need to
be actually moved in game, not just teleported."

**Status:** Round 1 (nine questions) ASKED 2026-11-20 about 09:45 UTC, NOT answered yet. No brief yet. When he
answers: record the answers here, then write `project-files/briefs/npc-state-movement.md`.
Facts already looked up (the cause of tonight's standing NPCs, Foundry v14 movement, the book's movement rules
and behaviour traits): [[npc-movement-facts]].

**What already exists and binds this design (don't re-ask):**
- Token placement (designed, NOT built, [[token-placement-design]]) decided R2-3: a moved NPC token walks a
  route round walls and through open doors, no way through is said plainly, the DM may force. Its brief has
  `move` and the pure engine `placement.js` with `route`. It left "how far a foe may move in a Round" to the DM;
  Round 1 here asks to change that.
- Map tools never add NPCs by themselves; the DM never moves a PC's token; words and map agree ([[map-rebuild-design]]).
- NPC cards hold wants, knows and feelings ([[table-extras-design]]); offstage clocks are long plans, not what
  someone is doing now ([[dm-helper-clocks-and-wages]]).
- Watches, clocks and the digest are hidden from every player, Dustin included ([[dm-alerts-design]]), so NPC
  state is hidden too. Stated to him, not asked.
- Usage: 106 DM turns an hour ([[dm-usage]]), so state rides on calls the DM already makes.

**My direction (mine, not Dustin's until he answers):** state = "doing" and "next" on a token flag, the place
read off the map by code; the DM decides, code remembers and works out what the rules allow; a turn sheet for
each NPC in a fight; `move` held to Walk, Run and Charge and to Disengage or Fleeing; arrivals and exits through
doors and map edges; routines (follow, walk a beat, a timed step) in a second build; built after token
placement Build 1.
