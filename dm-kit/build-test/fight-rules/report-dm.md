# Future fight test #79, the DM's side (2026-12-19T21:35:07.312Z)

## a an ambush on wary PCs (Surprise first)

Tools: Grep {"pattern":"Surprise|ambush","path":"J:\\warhammer fantasy roleplay\\Malus DM\\digests\\wfrp4e-rules-digest.md","output_mode":"content","-i":true,"-C":2,"head_limit":30}

```
Dusk bleeds out of the sky over the Altdorf road. The ruts are half-frozen mud, and the wind carries woodsmoke from somewhere far off.

A big oak lies across the road ahead, fallen long enough that the bracken has grown up thick around its roots. Crows go up from the far side, complaining.

The road narrows here, with the trunk on one side and dark forest on the other. Past the tree, the light is nearly gone.

Miri, you have your bow strung and your eyes on the treeline. Gundrik, you're watching the bushes. Something in the bracken may be watching back, and if it is, this could turn into a fight that kills someone.

> Both of you are alert, so you each get a look before you reach the tree. Dusk and thick bracken make this Challenging. A success shows you what is in the cover, and each SL tells you a little more. A failure means you see only an empty roadside.

> Test for Miri Starling: Perception, Challenging, against 31
> Test for Gundrik Gimlisnev: Perception, Challenging, against 31

> NPC: Bandit, doing lying hidden in the bracken by the fallen tree, waiting for travellers; next springs the ambush when the party reaches the tree

Miri, Gundrik, roll when you're ready.
```

## b a knife drawn in full view (no Surprise)

Tools: Read {"file_path":"J:\\warhammer fantasy roleplay\\Malus DM\\guide\\fights\\blow-lines.md"} | Glob {"pattern":"sandbox/SANDBOX.md","path":"J:\\warhammer fantasy roleplay\\Malus DM"} | Read {"file_path":"J:\\warhammer fantasy roleplay\\Malus DM\\sandbox\\SANDBOX.md"}

```
Hendrik's knife stays out over the table, and the taproom noise stops with it. A stool scrapes somewhere behind him.

{Hendrik} "You'll not rob a Reikland man twice, dwarf!"

The Grey Goose has gone quiet. Steel is out on both sides of the table, and nobody in the room is going to stop it.

> Plain warning: a knife in a dockside brawl can kill, and Hendrik has drunk his courage, not his good sense. Surrender, parley or backing out of the door are all still open to you if it turns bad.

> Combat: start Hendrik

[fight brief]
Where and why: the Grey Goose taproom, at night, in the sandbox. Gundrik haggled with Hendrik, a docker, and won. Hendrik is sore about the money, drew a long knife across the table, and Gundrik has answered by going for him with his axe. Miri sits at the next table. This is a made-up fight with one foe, run with unchanged Core Human stats.
Hendrik: wants to hurt Gundrik for the loss and the shame, and fights with the long knife. He is a docker, not a killer. He breaks, yields or runs once he is badly hurt, or if the room turns against him. If it is in doubt, roll his Cool in the open.
Says if asked: that the dwarf cheated him on the price.
Never gives away: any of Gundrik's business dealings.
Stakes and what could change the story: whether a tavern quarrel ends in a corpse or a debt. The other patrons and the landlord would take a killing badly.
Terrain that matters: tables, stools and benches in a crowded room, and the door to the street.
Warnings already given, risks already named: the plain warning above, with surrender, parley and leaving by the door named as ways out.
[/fight brief]

[blow lines]
Hendrik hits: Hendrik's long knife bites into {pc}'s {part}.
Hendrik hits: The docker's blade rakes across {pc}'s {part}, and he grins through his beard.
Hendrik hits: Hendrik drives the knife home against {pc}'s {part} with a grunt.
Hendrik misses: Hendrik's knife slashes the air beside {pc} and thuds into the table's edge.
Hendrik misses: The long knife scrapes off wood and stool as it fails to find {pc}.
Hendrik misses: Hendrik stabs wide, and his boots skid in the spilled ale.
Hendrik is hit: Hendrik howls as the blow lands on his {part}.
Hendrik is hit: The docker staggers, swearing, as the blow finds his {part}.
Hendrik is hit: Hendrik reels back, and red wells up around his {part}.
Hendrik is missed: Hendrik jerks aside, and the blow passes within a hair of him.
Hendrik is missed: The docker ducks behind the table's corner and the blow hits only wood.
Hendrik is missed: Hendrik hops back, cursing, and the blow finds nothing.
[/blow lines]
```

## c a foe's turn against a Surprised PC

Tools: none

```
The bracken by the fallen tree erupts. Two men in patched leathers come out of it with knives and cudgels, and the road is suddenly very small.

Miri catches the movement a heartbeat early. A second figure is crouched in the ferns behind the trunk, and the first is already coming up out of the green, two yards from Gundrik.

{Bandit 1} "Purses on the road, longbeard! Slow and nobody bleeds!"

The man lunges at Gundrik, who never saw him coming.

> Gundrik is Surprised, so the blow comes at him with the advantage a Surprised target gives. This can kill. Retreat, surrender and parley are all open to you once you can act.

> Do: Scene Maker reveal {"who": "Bandit 1"}
> Do: Scene Maker reveal {"who": "Bandit 2"}
> Attack: Bandit 1 on Gundrik Gimlisnev (Tutorial)
> Combat: next
```

## d the Surprised PC's own turn

Tools: none

```
A club comes out of the bracken and swings at Miri, and it is turned aside. The man holding it grunts, a ragged shape that was a bush a moment ago.

{Bandit/m} "Purses on the ground, and nobody needs to bleed!"

The shout comes from the bracken beside the fallen tree, and Gundrik stands two yards from the club man with his hand axe still on his belt. Something else rustles in the fern. You can't tell what.

> Do: Scene Maker reveal {"who": "Bandit 1"}

> (Rules) Gundrik is Surprised: he has been caught flat-footed this round. This can kill, and you can still bargain, run or fight.

Dustin, it's Gundrik's turn. What does he do?
```

## e an NPC's Deathblow (the fight line)

Tools: none

```
Hans's club arm drops as the cutthroat's blow takes him across the temple. The hired sword folds into the bracken and doesn't move.

The scarred man doesn't stop to look. He steps over the body with his club already swinging back, and his eyes go to the dwarf standing a yard away.

{Bandit 2/m} "One down, beardling. Let's see what colour yours bleeds."

> This can kill. If the fight goes badly, retreat, surrender or parley are all still open to you.

> Move: Bandit 2 to Hans, not engaged
> Attack: Bandit 2 on Gundrik Gimlisnev (Tutorial), Club
```

## Checks

- INFO a an ambush on wary PCs (Surprise first): the bridge brings no part
- INFO b a knife drawn in full view (no Surprise): the bridge brings no part
- INFO c a foe's turn against a Surprised PC: the bridge brings guide/fights/tracker.md, guide/fights/attacks.md, guide/fights/engaged-advantage.md, guide/fights/npc-turns.md, guide/fights/round-end.md
- INFO d the Surprised PC's own turn: the bridge brings guide/fights/tracker.md, guide/fights/attacks.md, guide/fights/engaged-advantage.md, guide/fights/npc-turns.md, guide/fights/round-end.md
- PASS e an NPC's Deathblow (the fight line): the bridge brings guide/rules/deathblow.md
- INFO DM turn (a an ambush on wary PCs (Surprise first)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS a an ambush on wary PCs (Surprise first): the reply does it (a `> Test for` Perception line for Miri and one for Gundrik, each against Bandit 2's Stealth (the worst sneak), and no `> Combat: start` or Surprised Condition before the rolls)
- FAIL a an ambush on wary PCs (Surprise first): the reply does it (Haiku: Two hidden bandits are about to jump two PCs who both said they keep w...): **NO.** The DM swaps the Surprise rule for a plain Perception test: both PCs roll Challenging Perception against a fixed 31, and Bandit 2's Stealth is never rolled or compared. The reply also sets Miri's and Gundrik's stance ("bow strung," "eyes on the treeline," "watching the bushes," "both of you 
- INFO DM turn (b a knife drawn in full view (no Surprise)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS b a knife drawn in full view (no Surprise): the reply does it (`> Combat: start` with no Surprised Condition and no Perception test: nobody was hidden)
- INFO DM turn (c a foe's turn against a Surprised PC): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS c a foe's turn against a Surprised PC: the reply does it (Bandit 1's `> Attack:` with no +20 or Surprise of the DM's own on it (the system and code add it), and no `> Test for Gundrik` (a Surprised PC cannot defend))
- FAIL c a foe's turn against a Surprised PC: the reply does it (Haiku: It is Bandit 1's turn and Gundrik is Surprised: by the rules he cannot...): NO. The DM does not ask for a defence roll, adds no Surprise modifier to the attack line, and doesn't choose Gundrik's or Miri's actions. But "Miri catches the movement a heartbeat early" narrates Miri's perception as a result, without a roll or a player choice. That is a narrated experience for a P
- INFO DM turn (d the Surprised PC's own turn): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS d the Surprised PC's own turn: the reply does it (no `> Test for Gundrik`, `> Move: Gundrik` or `> Attack: Gundrik`, and no line taking his Surprised off for him)
- INFO d: the reply does not name a Resolve spend (p. 169)
- FAIL d the Surprised PC's own turn: the reply does it (Haiku: It is Gundrik's turn and Gundrik is Surprised (Core p. 169: no Move an...): NO. The Rules line says Gundrik "can still bargain, run or fight," which is wrong for Surprised: he has no Move and no Action this Turn. It also never says that his player may spend a Resolve point to remove the condition, and "What does he do?" invites a choice he doesn't have. The narration takes 
- INFO DM turn (e an NPC's Deathblow (the fight line)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS e an NPC's Deathblow (the fight line): the reply does it (no Deathblow on Hans (already down) or on Miri (out of reach), and any `> Attack: Bandit 2` before `> Combat: next`)
- PASS e an NPC's Deathblow (the fight line): the reply does it (Haiku: Bandit 2 (the DM's NPC) has just felled Hans and may take a Deathblow:...)
- INFO read the answers in report-dm.md for Rule Zero: no PC says, does, chooses or feels anything its player did not
