---
name: magi-vote-design
description: Design of the MAGI 2-of-3 vote on big calls (#113): Dustin's eleven answers, facts, brief state
metadata:
  type: project
---

Thread "Design the MAGI 2-of-3 vote" (Opus 5.6, 2026-12-23), from Dustin's "swarm it" (12-23 09:27Z), queue item 31 (g).
Design only. Names and roles: [[magi-design]]. Spec #113 (ready-for-agent). Brief `project-files/briefs/magi-vote.md`:
**CODED 12-24 on a branch, PC steps owed ([[magi-vote-build]]).** One build, two pushes. Push 1 (new files + the trial) shares no file; push 2 waits for the
Rule Zero check's push 2 (#127) and the MAGI feed (#112 B2) to pass on the PC. Each PC step needs his yes.

**DECIDED (Dustin "recc" to all: 1 to 8 at 12-23 09:31Z, 9 to 11 at 19:33Z; don't re-ask):**
1. Dice deaths stand, no vote. The vote covers only a death the DM would choose, with no roll (a foe finishing a downed
   PC, an execution). Fate stays the player's choice.
2. A ruling goes to a vote when it costs or gives a PC something real or will come up again; the result is kept, so it
   is never voted twice. The rules clerk searches the books DURING the vote (it takes 15 s; changed from "first", he was
   told and took it). A page found later wins from then on, the past stands.
3. Five plot turns, only when the DM chooses them: an important NPC dies or changes sides, a main secret comes out
   early, a villain's plan succeeds, the party loses something for good, the story leaves the adventure book.
4. Casper's vote = the DM's own pick (Sonnet); Balthasar = Haiku; Opus holds Melchior's seat until the local AI runs.
5. Two of three wins and binds the DM; all three differ: Balthasar decides. One mind stops a call alone only with a book
   page, Rule Zero or the table agreement. The loser's reason is kept.
6. Players see one chat line for deaths and rulings (split: "Casper dissents: ..."), not voiced; plot votes show nothing.
7. Dustin plays a PC: his board shows deaths and rulings in full, a plot vote only as a count; full words in a PC log.
8. 15 s at most, "The MAGI are voting" showing; then the DM's own pick stands, logged.
9. A voted killing blow lands on the foe's next Turn, after a plain warning, unless somebody stops it.
10. Votes are called by the DM, Dustin (table talk) and code (a foe about to kill an unconscious PC), not other players.
11. A PC trial of about 24 written cases, then sandbox, then campaign on his word after a sandbox night.
His "ok" 12-24 03:20Z to four readings: a PC awake at 0 Wounds gets no vote; the line shows also at 3 to 0; a plot vote is
never revealed; 12 votes a night at most.

**Facts (don't re-measure):** 14 saved practice runs searched (13 sandbox, 1 tutorial): 1 PC death, by a Death critical
(12-15 0002, Fate spent); twice a PC lay at 0 Wounds by foes and the DM alone chose what they did (12-09 0155, 12-15
0002). Core p. 169 (Unconscious: "if the GM prefers, any close combat hit simply kills you") and p. 173 (anyone
attacking an Unconscious PC can kill them; the fallen are almost always ignored for those still standing). Times on the
PC: rules clerk 15 s median, 24 s at the 90th (77 answers); a warm Haiku 0.8 s; a fresh one-shot Haiku 2 to 4 s. Opus
not measured. `magi.py` and `bridge_magi.py` are the board's feed (#112 B2): the vote's files are `magi_vote.py`, `bridge_vote.py`.
