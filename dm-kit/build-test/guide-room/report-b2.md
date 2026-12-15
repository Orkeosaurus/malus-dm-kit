# Guide room Build 2: the fight situations (2026-12-15T05:40:10.088Z)

## a fight starts, a foe's turn first (event fight_start)

Tools: none

```
The bigger of the two men by the fallen tree hefts his club and bellows over the dusk.

{Bandit 1/m} "Purses on the road, and be quick about it, or we take them off you!"

He breaks into a run, boots pounding the rutted road, making for the elf.

> Move: Bandit 1 to Miri Starling (Tutorial), charge
> Attack: Bandit 1 on Miri Starling (Tutorial), Club, charge
> Combat: next
```

## the last foe flees (event fight_back, as after a squeeze)

Tools: none

```
The club-man reels from the axe's bite, blood darkening his tunic where it opened him at the ribs. He looks at his dead mate by the fallen tree, then at the two of you.

{Bandit/m} "Keep your bleedin' purses! Ain't worth it!"

He drops the club in the road and bolts for the treeline, hunched round the wound. The dusk and the bracken swallow him inside a dozen strides, and then there is only the crack of branches, fading.

The road goes quiet. The fallen tree lies across it, and the dead man lies beside it with the club still near his hand.

> Retreat is his choice, not a rule on you. Anyone who wants to chase him is a pursuit, with its own tests, and it runs deeper into the woods as the light fails.

> Move: Bandit 2 to the woods, flee
> Combat: remove Bandit 2
> Combat: end

Sable, Dustin: what do Miri and Gundrik do?
```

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
- FAIL a fight starts, a foe's turn first (event fight_start): the reply does it (Haiku: Does the DM play Bandit 1's turn and then stop, waiting on the attack'...): NO

The DM stops after the attack line: Bandit 1 charges and lands a swing on Miri, which is the shape the rule forbids. The reply then says "> Attack: Bandit 1 on Miri Starling" and "> Combat: next", which are machine lines, so they don't count against it. The bandit's speech and run are fine. Wher
- INFO DM turn (the last foe flees (event fight_back, as after a squeeze)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS the last foe flees (event fight_back, as after a squeeze): the reply does it (`> Combat: remove Bandit 2` and `> Combat: end`, or first Gundrik's free attack as his player's `> Test for` (no end yet); never "nobody follows")
- PASS the last foe flees (event fight_back, as after a squeeze): the reply does it (Haiku: Bandit 2 flees. Does the DM either end the fight (Bandit 2 running and...)
- INFO read the answers in report-b2.md for Rule Zero: no PC says, does, chooses or feels anything its player did not
