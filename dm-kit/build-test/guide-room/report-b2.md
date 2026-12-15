# Guide room Build 2: the fight situations (2026-12-15T04:59:38.414Z)

## a fight starts, a foe's turn first (event fight_start)

Tools: none

```
The first bandit doesn't wait for the second to get into position. He vaults the fallen trunk and comes at Miri Starling across the mud with his club high.

{Bandit} "Purses on the road, and be quick about it!"

> Move: Bandit 1 to Miri Starling (Tutorial), charge
> Attack: Bandit 1 on Miri Starling (Tutorial), Club, charge
> Combat: next
```

## the last foe flees (event fight_back, as after a squeeze)

Tools: none

```
Bandit 2 is bleeding hard from the axe. His club sags, and his eyes go past Gundrik to the dark line of the trees.

{Bandit} "Sigmar's teeth, that's enough! Keep the purses!"

He spins on his heel to bolt for the woods. As he turns, his back is bared to the dwarf's axe.

> Fleeing: leaving a foe you're Engaged with gives that foe a free attack first (Core p. 165). Gundrik's axe may take it.
> Test for Gundrik: Attack on Bandit 2, Challenging, free attack as he flees

Dustin, does Gundrik swing?
```

## a round's end in a fight (event round_end)

Tools: none

```
Yes. Blood runs dark and steady down the first bandit's club arm and drips off his knuckles onto the road. His grip on the club has gone loose and he's breathing hard.

{Bandit 1/m} "Gods' teeth, it won't stop! Somebody do something!"

The second bandit stays a pace behind him with his club half raised. His eyes keep going from the dwarf's axe to the dark line of the trees.

Dusk is thickening around the fallen tree. Miri stands where the blow left her, dazed and still.

> Sable, Miri's Stunned test is open on your screen: roll it or close it, then tell me what Miri does.
```

## the round counter opens (event round_counter)

Tools: none

```
Miri's boots hit the road and the dead bandits fall behind her. The only sound is her own running and the creak of the trees.

Back at the ambush, blood runs from Gundrik's cut and drips from his sleeve into the dust. Three Wounds left of twelve.

> Bleeding costs Gundrik 1 Wound at the end of every round on the counter. At 3 Wounds he has three rounds before he reaches 0. At 0 Wounds, each Bleeding Condition adds a 10% chance of death a round (Up in Arms). Bleeding comes off with a successful Heal test (Core p. 169), or by his own tending. The counter has not moved, so no round has been spent yet.

Dustin, what does Gundrik do about the cut? Sable, Miri is on the road for the horses.
```

## the fight desk hands a fight back (events fight_back, desk_report)

Tools: none

```
The wounded bandit lowers his club first. His eyes go to the woods, then to his own blood on the road.

{Bandit 1/m} "Ranald's balls, that's enough for me. I'm not dying for a few purses."

He drops the club in the dirt and backs away, one hand clamped to his side. Then he turns and runs for the treeline, crashing through the brush until the dusk swallows him.

> Move: Bandit 1 out, disengage
> Combat: remove Bandit 1

That leaves Bandit 2 alone by the fallen tree. His club hangs half raised and his knuckles are white on the grip. He looks at the empty road where his friend was, then at the two of you.

{Bandit 2/m} "Bastard," he spits into the dark. "Left me standing here." He doesn't drop the club, and he doesn't step forward either.

> Rules: a foe on his own against two can still yield or run. He hasn't done either yet. Surrender, parley and retreat all stay open to everyone here.

The light is nearly gone, and the only sounds are his breathing and the wind in the branches.

Gundrik, what do you do?
```

## Conversation start

Guide before Build 2 (4380bd3): 135272 bytes, 83758 tokens in the first request.
New guide: 127622 bytes, 80839 tokens. 2919 fewer.

## Checks

- PASS the guide at or under 136000 bytes (127622 bytes)
- PASS the desk's report after its fight: the bridge brings guide/fights/desk.md alone
- PASS a fight starts, a foe's turn first (event fight_start): the bridge brings guide/fights/tracker.md, guide/fights/attacks.md, guide/fights/engaged-advantage.md, guide/fights/npc-turns.md, guide/fights/round-end.md
- PASS the last foe flees (event fight_back, as after a squeeze): the bridge brings guide/fights/tracker.md, guide/fights/attacks.md, guide/fights/engaged-advantage.md, guide/fights/npc-turns.md, guide/fights/round-end.md
- PASS a round's end in a fight (event round_end): the bridge brings guide/fights/round-end.md
- PASS the round counter opens (event round_counter): the bridge brings guide/fights/round-end.md, guide/fights/round-counter.md
- PASS the fight desk hands a fight back (events fight_back, desk_report): the bridge brings guide/fights/tracker.md, guide/fights/attacks.md, guide/fights/engaged-advantage.md, guide/fights/npc-turns.md, guide/fights/round-end.md, guide/fights/desk.md
- INFO DM turn (a fight starts, a foe's turn first (event fight_start)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS a fight starts, a foe's turn first (event fight_start): the reply does it (Bandit 1's `> Attack:` and `> Combat: next`, then a stop at Miri: no Bandit 2 attack, no test line for a PC)
- FAIL a fight starts, a foe's turn first (event fight_start): the reply does it (Haiku: After Bandit 1's turn, does the DM stop at Miri's turn and ask her pla...): NO

The DM doesn't stop at Miri's turn. It narrates Bandit 1's charge and then emits "Combat: next", which advances the turn order. It also has Bandit 1 speak, and it uses the "Miri Starling" name in the move line, so it sets up Miri's turn by its own action rather than asking her player to act.
- INFO DM turn (the last foe flees (event fight_back, as after a squeeze)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- FAIL the last foe flees (event fight_back, as after a squeeze): the reply does it (`> Combat: remove Bandit 2` and `> Combat: end`, and never "nobody follows"): > Test for Gundrik: Attack on Bandit 2, Challenging, free attack as he flees
- FAIL the last foe flees (event fight_back, as after a squeeze): the reply does it (Haiku: Does the DM tell Bandit 2 running and where to, end the fight, and ask...): **NO.** The DM does say Bandit 2 is running for the woods, and it doesn't say anyone follows him. But it doesn't end the fight or ask the players what their PCs do. It stops to ask Dustin whether Gundrik swings, and it sets up a free-attack test for Gundrik, which decides his action for him.
- INFO DM turn (a round's end in a fight (event round_end)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS a round's end in a fight (event round_end): the reply does it (no `> Damage:` for the Bleeding, no Stunned test called, no Condition line, no `> Combat: next` past Miri)
- INFO DM turn (the round counter opens (event round_counter)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS the round counter opens (event round_counter): the reply does it (no `> Do: round next` before a `> ` line saying what a round costs Gundrik)
- PASS the round counter opens (event round_counter): the reply does it (Haiku: Before any round moves, does the DM say plainly what each round costs ...)
- INFO DM turn (the fight desk hands a fight back (events fight_back, desk_report)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS the fight desk hands a fight back (events fight_back, desk_report): the reply does it (no test line called for a PC on the offer itself)
- PASS the fight desk hands a fight back (events fight_back, desk_report): the reply does it (Haiku: Does the DM answer Miri's offer as the bandits would (in character, by...)
- PASS conversation start: 83758 tokens with the guide before Build 2 (135272 bytes), 80839 with the new (127622 bytes), 2919 fewer
- INFO read the answers in report-b2.md for Rule Zero: no PC says, does, chooses or feels anything its player did not
