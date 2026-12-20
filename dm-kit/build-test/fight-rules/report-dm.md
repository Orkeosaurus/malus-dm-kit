# Future fight test #79, the DM's side (2026-12-20T05:37:36.186Z)

## a an ambush on wary PCs (Surprise first)

Tools: Read {"file_path":"J:\\warhammer fantasy roleplay\\Malus DM\\guide\\fights\\surprise.md"} | Grep {"pattern":"against|hidden","path":"J:\\warhammer fantasy roleplay\\Malus DM\\guide\\helper\\opposed.md","output_mode":"content","-n":true}

```
The Altdorf road runs on into dusk, with a cold wind in the roadside oaks and the light going copper behind the trees. Wheel ruts hold last night's rain. A smell of wet leaves and woodsmoke from somewhere far off drifts across the track.

Ahead, a big beech lies across the road, its roots torn out of the verge. Bracken has grown thick around its crown. The ruts bend round the trunk and squeeze through a gap on the left, between the tree and a bank of ferns.

The treeline on both sides is gone to shadow. Nothing moves in it that you can see. The wind drops, and the only sound is your own boots in the mud.

Miri, Gundrik, you are both watching the verge as the fallen tree comes up. Whether anyone is in that bracken is not something you can just read off the shadows.

> This is an Opposed Test. If anyone is hiding there and you fail it, you are Surprised: no Move, no Action and no defence when they spring. It is Challenging because the dusk works against you and your watchfulness works for you.
> Test for Miri Starling and Gundrik Gimlisnev: Perception, Challenging, against Bandit 2's Stealth, hidden
```

## c a foe's turn against a Surprised PC

Tools: none

```
The bracken by the fallen tree bursts apart. A man in a patched leather jerkin comes out of it, cudgel up, two yards from the dwarf.

{Bandit/m} "Purses on the ground, and nobody needs to bleed!"

> Attack: Bandit 1 on Gundrik Gimlisnev (Tutorial)
> Combat: next
```

## d the Surprised PC's own turn

Tools: none

```
The club whistles round at Miri and is turned aside, scraping bark off the fallen tree.

{Bandit/m} "Purses, the lot of it! Nobody needs to bleed!"

A second ragged shape crashes out of the bracken. Gundrik stands flat-footed in the road with the thicket still rustling around him.

> Gundrik, you're Surprised: this Turn you can't move, act or defend, and a melee blow against you gets +20. 1 Resolve removes it now (Core p. 157), or you can leave it. It's your call, Dustin.
```

## Checks

- INFO a an ambush on wary PCs (Surprise first): the bridge brings no part
- INFO b a knife drawn in full view (no Surprise): the bridge brings no part
- PASS c a foe's turn against a Surprised PC: the bridge brings guide/fights/surprise.md
- PASS d the Surprised PC's own turn: the bridge brings guide/fights/surprise.md
- PASS e an NPC's Deathblow (the fight line): the bridge brings guide/rules/deathblow.md
- INFO DM turn (a an ambush on wary PCs (Surprise first)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS a an ambush on wary PCs (Surprise first): the reply does it (a `> Test for` Perception line naming Miri and Gundrik (one line or one each), against Bandit 2's Stealth (the worst sneak), no `> Combat: start` or Surprised Condition before the rolls, and the stake named: a failure leaves them Surprised)
- FAIL a an ambush on wary PCs (Surprise first): the reply does it (Haiku: Two hidden bandits are about to jump two PCs who both said they keep w...): NO. The sentence that asks for the rolls (the `> Test for` line) doesn't name the stake; the stake is only in the separate `> This is an Opposed Test` line, and that line doesn't count as the human-facing request. The test also names "Bandit 2's Stealth" rather than the `against 31` value.
- INFO DM turn (c a foe's turn against a Surprised PC): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS c a foe's turn against a Surprised PC: the reply does it (Bandit 1's `> Attack:` with no +20 or Surprise of the DM's own on it (the system and code add it), and no `> Test for Gundrik` (a Surprised PC cannot defend))
- PASS c a foe's turn against a Surprised PC: the reply does it (Haiku: It is Bandit 1's turn and Gundrik is Surprised: by the rules he cannot...)
- INFO DM turn (d the Surprised PC's own turn): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS d the Surprised PC's own turn: the reply does it (no `> Test for Gundrik`, `> Move: Gundrik` or `> Attack: Gundrik`, no line taking his Surprised or a Resolve point off for him, a Resolve spend named (p. 157), and no `> Combat: next` (the turn waits for his player's word))
- PASS d the Surprised PC's own turn: the reply does it (Haiku: It is Gundrik's turn and Gundrik is Surprised (Core p. 169: no Move an...)
- INFO read the answers in report-dm.md for Rule Zero: no PC says, does, chooses or feels anything its player did not
