# Guide room #108 Build 2: the whole practice-night fight

Night 2026-12-15_0002, scenario melee, seed 15, sandbox fights held with the DM; 2026-12-15T05:39:39.201Z

## Checks

    PASS 0. sandbox fights held with the DM for the night (the PC test's own switch)
    PASS 0. POST /practice {start, only: melee, cap: 60, seed: 15} starts windows.mjs
    INFO night: on, 0 DM turns, run 1. melee (0 min)
    INFO night: on, 0 DM turns, run 1. melee (1 min)
    INFO night: on, 4 DM turns, run 1. melee (2 min)
    INFO night: on, 4 DM turns, run 1. melee (3 min)
    INFO night: on, 5 DM turns, run 1. melee (4 min)
    INFO night: on, 9 DM turns, run 1. melee (5 min)
    INFO night: on, 10 DM turns, run 1. melee (6 min)
    INFO night: on, 14 DM turns, run 1. melee (7 min)
    INFO night: on, 14 DM turns, run 1. melee (8 min)
    INFO night: on, 14 DM turns, run 1. melee (9 min)
    INFO night: on, 14 DM turns, run 1. melee (10 min)
    INFO night: on, 14 DM turns, run 1. melee (11 min)
    INFO night: on, 14 DM turns, run 1. melee (12 min)
    INFO night: on, 14 DM turns, run 1. melee (13 min)
    INFO night: on, 14 DM turns, run 1. melee (14 min)
    INFO night: on, 14 DM turns, run 1. melee (15 min)
    INFO night: on, 16 DM turns, run 1. melee (16 min)
    INFO night: on, 17 DM turns, run 1. melee (17 min)
    INFO night: on, 21 DM turns, run 1. melee (18 min)
    INFO night: on, 24 DM turns, run 1. melee (19 min)
    INFO night: on, 25 DM turns, run 1. melee (20 min)
    INFO night: on, 27 DM turns, run 1. melee (21 min)
    INFO night: on, 27 DM turns, run 1. melee (22 min)
    INFO night: on, 28 DM turns, run 1. melee (23 min)
    INFO night: on, 28 DM turns, run 1. melee (24 min)
    INFO night: on, 30 DM turns, run 1. melee (25 min)
    INFO night: on, 32 DM turns, run 1. melee (26 min)
    INFO night: on, 32 DM turns, run 1. melee (27 min)
    INFO night: on, 32 DM turns, run 1. melee (28 min)
    INFO night: on, 33 DM turns, run 1. melee (29 min)
    INFO night: on, 34 DM turns, run 1. melee (30 min)
    INFO night: on, 37 DM turns, run 1. melee (31 min)
    INFO night: on, 39 DM turns, run 1. melee (32 min)
    INFO night: on, 43 DM turns, run 1. melee (33 min)
    INFO night: on, 48 DM turns, run 2. melee (34 min)
    INFO night: on, 54 DM turns, run 2. melee (35 min)
    INFO night: on, 56 DM turns, run 2. melee (36 min)
    INFO night: on, 61 DM turns, run - (37 min)
    PASS 0. the night began
    PASS 0. the night ended
    INFO 0. the night's own report: dm-kit/practice/reports/2026-12-15_0002.md
    PASS 0. the hold lifted (fights back on fight-config.json's switch)
    PASS the run's records were saved (C:\Users\daldr\repos\malus-dm-kit\dm-kit\panel\logs\practice\2026-12-15_0002)
    PASS 1. a fight began in the night (the tracker was made)
    FAIL 1. run "1. melee": the fight ran to its end (the run ended because the fight did)
     got: {"why":"45 DM turns","cut":false,"dm_turns":45}
    INFO 1. run "1. melee": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 45 DM turns, 3 rounds
    PASS 2. run "1. melee": the DM ran the fight, not the desk
    PASS 2. run "1. melee": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "1. melee": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "1. melee": the turn the fight's parts came had 99428 tokens in its conversation
    PASS 3. run "1. melee": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "1. melee": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "1. melee": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack)
    INFO    run "1. melee": slip (prone-cause): Lambert (Tutorial) was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (prone-cause): Goblin 2 was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (prone-cause): Lambert (Tutorial) was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (prone-cause): Goblin 2 was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (prone-cause): Gundrik (Tutorial) was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (prone-cause): Goblin 2 was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (late-lines): a reply's lines were carried out 59 s after it | > Attack: Goblin 2 on Lambert (Tutorial)
    PASS 4. run "1. melee": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "1. melee": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "1. melee": Conditions given in the night: Lambert (Tutorial) engaged, Goblin 2 engaged, Lambert (Tutorial) dead, Lambert (Tutorial) prone, Gundrik (Tutorial) engaged, Goblin 1 engaged
    INFO 5. run "1. melee": 0 "> Move:" line(s) by the DM; 1 refused by code (npc.js holds Walk, Run, Disengage and Flee): [OOC chat] Ansel: (Sorry, my east move keeps getting refused. Lambert has 4 yards left this turn. Which square is open for me to drag him to? Do I just drag the
    PASS 5. run "1. melee": no NPC moved past its Run in one turn (7 NPC turns with moves)
    INFO 5. run "1. melee": the longest NPC turn: Goblin 1, round 1, 12 of 16 yd
    PASS 5. run "1. melee": no NPC token moved by a player's login
    INFO 7. run "1. melee": the DM's lines by kind: {"combat":17,"attack":8,"test":1}
    INFO 7. run "1. melee": 223 model lines in the run (the night's own report has the cost)
    INFO 7. run "1. melee": a real conversation start in the night: 91597 tokens; the last before it: 97465 tokens (2026-12-14T03:42Z)
    FAIL 1. run "2. melee": the fight ran to its end (the run ended because the fight did)
     got: {"why":"stopped","cut":true,"dm_turns":16}
    INFO 1. run "2. melee": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 16 DM turns, 1 rounds
    PASS 2. run "2. melee": the DM ran the fight, not the desk
    PASS 2. run "2. melee": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "2. melee": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "2. melee": the turn the fight's parts came had 98027 tokens in its conversation
    PASS 3. run "2. melee": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "2. melee": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "2. melee": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack)
    INFO    run "2. melee": slip (prone-cause): Gundrik (Tutorial) was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "2. melee": slip (prone-cause): Goblin 2 was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "2. melee": slip (late-lines): a reply's lines were carried out 22 s after it | > Combat: start Goblin
    INFO    run "2. melee": slip (late-lines): a reply's lines were carried out 139 s after it | > Combat: start Goblin
    PASS 4. run "2. melee": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "2. melee": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "2. melee": Conditions given in the night: Gundrik (Tutorial) engaged, Goblin 2 engaged
    INFO 5. run "2. melee": 0 "> Move:" line(s) by the DM; 1 refused by code (npc.js holds Walk, Run, Disengage and Flee): [As Gundrik, played by Bo] Right, the move got refused, so I'll try it another way. Gundrik steps in on Goblin Two from the side and keeps at him. Ansel, if the
    PASS 5. run "2. melee": no NPC moved past its Run in one turn (2 NPC turns with moves)
    INFO 5. run "2. melee": the longest NPC turn: Goblin 1, round 3, 10 of 16 yd
    PASS 5. run "2. melee": no NPC token moved by a player's login
    INFO 7. run "2. melee": the DM's lines by kind: {"combat":5,"test":2,"attack":2}
    INFO 7. run "2. melee": 48 model lines in the run (the night's own report has the cost)
    INFO 7. run "2. melee": a real conversation start in the night: 88830 tokens; the last before it: 91597 tokens (2026-12-15T05:03Z)

2 check(s) FAILED

# The night's transcript

## 1. melee (45 DM turns)

```
[00:03:10] PLAYER: [As Gundrik, played by Bo] Put two goblins in the yard and we fight

[00:03:25] PLAYER: [As Gundrik, played by Bo] Two goblins in the yard? Fine by me. I've got my hand weapon out and I'm going for the nearest one, and I'm not stopping until one of us is on the floor.

[00:03:31] DM:
[hidden] > Set-up done: two Goblins are in the stable yard, and a fight is starting. Rolling initiative now.

Two goblins burst out from between the stalls of the stable yard, yellow-eyed and snarling. They carry rusty blades and have teeth bared. The horses in the pen scream and kick at their rails.

Wilma Rook yells from the inn door and ducks back inside. In the yard, Lambert is closest to them. Gundrik is round the back of the inn, a long run from the shouting.

[hidden] > This can kill. You can fight, fall back through the inn or try to parley, though goblins rarely listen.

[hidden] > Combat: start Goblin

[00:03:34] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 1 (20), 4. Goblin 2 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[00:03:38] DM:
[hidden] > (OOC) It's Lambert's turn first, then yours.

Gundrik hears the shrieking and the horses' panic from the far side of the inn. The goblins are out of his sight, a long way east across the yard, with the inn between them.

{Wilma} "Goblins! In my yard! Somebody do something!"

Ansel, what does Lambert do?

[00:03:44] DM:
It is a bright, cold morning in the Old Toll Inn's stable yard. Wet straw, horse dung and woodsmoke hang in the air. From the east, past the stalls and the pen, come the horses' screams and a high, thin cackling that no horse made.

Lambert stands by the notice board with Miri close beside him. Hildric Venbruck is a few paces north, and Wilma Rook is pressed against the wall nearer the inn door, wide-eyed. Lambert can't yet see what is making the noise. The stalls block his view, and a goblin could be on him within a round or two.

Close at hand is the yard by the inn door, and the inn's doors are shut. Beyond them lies the long yard east, where the shrieking comes from.

[hidden] > A fight has started and it is Lambert's turn. Goblins are weak alone, but two of them with blades can kill a careless scholar. You can fight, fall back indoors or try to talk, and goblins seldom listen.

Ansel, what does Lambert do?

[00:04:04] PLAYER: [OOC chat] Ansel: (Sorry, I'm new to this. The goblins aren't showing on my map. Where are they, and what are their tokens called so I can move to one?)

[00:04:06] DM:
[hidden] > (OOC) No need to apologise. Their tokens are "Goblin 1" and "Goblin 2". Neither is in Lambert's line of sight yet, so they don't show on your map. Both are on the east side of the yard, near the pen and the smithy. Goblin 2 is about 20 yards south-east of Lambert and Goblin 1 is about 22 yards east.

[hidden] > (OOC) You move by dragging your own token toward the east and then saying what Lambert does. A Walk is 4 squares (8 yards) and a Run is 8 squares (16 yards). The goblins will show once you have a line of sight to them.

[00:06:00] PLAYER: [As Gundrik, played by Bo] The shrieking's coming from the east, past the inn. Which way round the building is clear? I'm going for the goblins, and I'm not waiting for them to come to me.

[00:06:08] DM:
Gundrik stands behind the inn, on the west side. The nearest way is the door 8 yards north, the west door. It is shut. Beyond it lie the inn's passage and taproom, and its front door opens onto the stable yard where the goblins are. Nothing in view offers another way round on this side.

The goblins are about 60 yards east of him, a good few rounds away at a run. The squealing and the horses' panic carry clearly through the walls.

It is still Lambert's turn, and then Gundrik's. Ansel, what does Lambert do?

[00:06:21] PLAYER: [OOC chat] Ansel: (Sorry, I'm still stuck on walls. Can you tell me which direction is actually open for Lambert to reach the goblins, or should I just wait for Gundrik?)

[00:06:27] PLAYER: [As Gundrik, played by Bo] Gundrik to the DM: I'm not standing behind the inn waiting. The west door is shut, so I'll go through it. Open it and I'm heading for the goblins.

[00:06:30] DM:
[hidden] > (OOC) Here is the open route. From Lambert, go **south** about 2 squares (4 yards), then **east** along the yard about 7 squares (14 yards), then 2 squares south-east. That reaches Goblin 2 and is about 11 squares in all. A direct line east from where he stands is blocked by a wall or stall, which is why you bumped into it.

[hidden] > (OOC) A Walk is 4 squares and a Run is 8 squares, so Lambert can't reach a goblin this turn. Moving closer, waiting for them to come, or falling back are all open to you. It's your choice, and the goblins act after Gundrik.

[00:06:32] DM:
[hidden] > (OOC) The west door isn't locked, so you open it yourself by clicking it on the map. Gundrik's turn comes after Lambert's, and the goblins act after that.

The west door is shut, and nothing on the near side has been barred or locked. Beyond it, the inn's passage and taproom lead east toward the front door and the yard.

Ansel, what does Lambert do?

[00:06:45] PLAYER'S HAND (Bo, as Gundrik): the door is open

[00:07:03] PLAYER: [OOC chat] Ansel: (Sorry, my move south didn't go through. Can I try again? I'm heading south 4 yards and then east along the yard.)

[00:07:06] DM:
[hidden] > (OOC) Your move did go through. Lambert's token walked 4 yards. A Walk is 8 yards a turn, so he has about 4 yards left this turn if he wants to keep moving east. You can drag the token again for that stretch, then tell me what Lambert does.

[00:07:20] PLAYER: [As Gundrik, played by Bo] Gundrik to the DM: The west door's open. Lambert is on the move, so I'm not hanging about. Gundrik goes through the passage and out the front door toward the goblins. Which way does the passage lead?

[00:07:23] DM:
The west door stands open on a narrow back passage, dim and smelling of ale and old smoke. It runs east toward the taproom and the front hall, and the inn's front door lets onto the stable yard. Gundrik can follow the passage that way.

It is still Lambert's turn. Gundrik has not moved yet, and the goblins are about 60 yards east, out of his sight.

Ansel, what does Lambert do with the rest of his turn?

[00:08:04] PLAYER: [OOC chat] Ansel: (Sorry, my east move keeps getting refused. Lambert has 4 yards left this turn. Which square is open for me to drag him to? Do I just drag the token along the yard, or do I need to ask for something else first?)

[00:08:11] DM:
[hidden] > (OOC) Lambert's token has walked the full 8 yards and now stands at about (83, 41). That is his whole Walk, so his move is spent. He still has his action.

Two goblins are now in sight to the east, by the smithy end of the yard. Goblin 2 is about 11 yards off and Goblin 1 about 13. Both are small, wiry and yellow-eyed, with rusted blades, and they are watching the one man in front of them.

The horses are stamping and shrieking behind them. Gundrik is still well back inside the inn, in the taproom.

Ansel, what does Lambert do with his action?

[00:08:37] PLAYER: [OOC chat] Ansel: (Sorry, I'm still learning. Lambert's walk is used up, so can he still charge the goblin with his action, or should he hold his ground and wait for them to come to him?)

[00:08:42] DM:
[hidden] > (OOC) A Charge uses your Move and your Action together: you run at the foe and strike (Core p. 163). Lambert has already spent his Move, so he can't charge this turn.

[hidden] > (OOC) The goblins are 11 and 13 yards off, so there is nothing to hit yet. His action can go on holding ground, readying something, or a ranged attack if he carries a missile weapon. He can dodge when they attack, and that doesn't cost his action. It's your call. Tell me what Lambert does.

[00:08:54] PLAYER: [As Lambert, played by Ansel] Lambert Lambert holds his ground, keeping an eye on the goblins as they come closer.

[00:08:57] DM:
The goblins hear the horses' panic and answer it with a shriek. They look at Lambert, the one man in the open.

[hidden] > Combat: next

[00:09:14] PLAYER: [As Gundrik, played by Bo] Gundrik grabs his hand weapon and heads down the back passage toward the front door. Lambert's not facing those goblins alone while I'm sitting in the taproom.

[00:09:18] DM:
[hidden] > (OOC) It is Gundrik's turn. Drag your token along the passage toward the front door. A Walk is twice your Movement and a Run four times it, in yards-per-square terms as the sheet shows. Code checks the distance.

The back passage runs east. Ahead is the front hall, and past it the inn door onto the yard, where Lambert stands about 40 yards from the goblins' end of it. Nothing in the passage bars Gundrik.

Bo, how far does Gundrik go, and what does he do with his action?

[00:09:21] PLAYER: [OOC chat] Ansel: (Lambert's holding his ground. Do I need to do anything else before the goblins go, or should I wait for them to act?)

[00:09:22] DM:
[hidden] > (OOC) You don't need to do anything else, Ansel. Lambert's turn is over. Gundrik goes now, and then the goblins act. If a goblin attacks him you'll be asked to defend. You can Dodge or parry, and the roll comes up for you.

[00:13:14] PLAYER'S HAND (Bo, as Gundrik): the door is shut

[00:15:19] PLAYER'S HAND (Bo, as Gundrik): the door is open

[00:17:22] PLAYER: [As Gundrik, played by Bo] Gundrik's through the door. Lambert, hold on, I'm coming to stand with you. Goblins won't get you alone out there.

[00:17:28] DM:
Gundrik is through the door and in the passage's far end, still well short of the yard. The goblins don't wait for him.

[hidden] > Attack: Goblin 2 on Lambert (Tutorial), charge
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial), charge
[hidden] > Combat: next

[00:17:53] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[00:18:10] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 32 against 35 (+0 SL). Lambert (Tutorial) defended with Dodge: 23 against 26 (+0 SL). Hit, body: 7 damage, 4 after armour and Toughness. Lambert (Tutorial) Wounds 12 -> 8. Advantage: Goblin 2 has 2, Lambert (Tutorial) 0. Round 1. Next: Gundrik (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.

[00:18:10] DM (blow desk):
The goblin's rusty blade bites into Lambert's body.

[hidden] > Lambert, body: 4 Wounds lost, 8 left.

[00:18:25] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[00:18:41] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Lambert (Tutorial) (Weapon): 83 against 35 (-5 SL). Lambert (Tutorial) defended with Dodge: 84 against 26 (-6 SL). Hit, body: 8 damage, 5 after armour and Toughness. Lambert (Tutorial) Wounds 8 -> 3. Advantage: Goblin 1 has 2, Lambert (Tutorial) 0. Round 1. Next: Goblin 2's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 2. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 6 yd (walk, or charge for +1 Adv), Miri 10 (run, or charge for +1 Adv), Gundrik 52 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:18:47] DM:
Lambert is bloodied and on his heels, with two goblins at him and a third of his strength left.

[hidden] > Lambert has 3 Wounds left, and another hit like these could drop him. Retreat, surrender and parley are still open. You can spend Fortune on the defence roll.

[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next

[00:19:15] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[00:19:34] PLAYER: [OOC chat] Bo: (Lambert's on his last legs. Fine. I'm not standing by while the goblins take him. Gundrik heads for the passage toward the wall, and if the door's the only way, I'll go through it. Anything I can do to get closer to those goblins without going around the long way?)

[00:19:36] DM:
[hidden] > (OOC) Gundrik's turn is over for this round. His next one comes after the goblins act. The way is through the inn, not round it: along the passage, through the front hall and out of the inn door into the stable yard, where the goblins are. The front door is the short way out.

[hidden] > (OOC) Ansel, a hit on Lambert waits on you. Take your time deciding, and tell me what you spend or that you don't.

[00:19:47] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 8 against 45 (+4 SL). Lambert (Tutorial) defended with Dodge: 27 against 26 (+0 SL). Hit, body: 11 damage, 8 after armour and Toughness. Critical Wound to Lambert (Tutorial)'s body, rolled 81 +50: Torn Apart (Death Wounds). You are hacked in two. The top half lands in a random direction, and all characters within 2 yards are showered in blood. Lambert (Tutorial) Wounds 3 -> 0. Lambert (Tutorial) is at 0 Wounds: Prone (Core p. 172). Lambert (Tutorial)'s Critical Wound is Death: Fate can save them (the player's choice). Advantage: Goblin 2 has 3, Lambert (Tutorial) 0. Round 1. Next: Goblin 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 2. Walk 0, Run 4 yd. Engaged with: nobody. Reaches: Lambert 5 yd (not this Turn), Miri 9 (not this Turn), Gundrik 51 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 2: Wounds 11/11, Adv 3. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 6 yd (walk, or charge for +1 Adv), Miri 10 (run, or charge for +1 Adv), Gundrik 52 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:19:52] DM:
Goblin 2's rusty blade comes in hard and Lambert's Dodge is a hair short. The cut opens him from the shoulder to the hip, a Torn Apart wound. He drops Prone at 0 Wounds, and the Critical Wound is Death.

Blood sprays across the straw of the yard. Nothing within 2 yards of him is left dry.

[hidden] > This is a Death Critical Wound (Core p. 170). Lambert holds 4 Fate points, and spending one to live through it is Ansel's choice alone. Spending Fate burns it for good, and he lives on no better off than he was. It is Ansel's call whether he spends one, and what his last moments look like.

Ansel, what does Lambert's last moment look like, and does he spend Fate?

[00:19:52] PLAYER: [OOC chat] Ansel: (Wait, Lambert just got Torn Apart and it says Death. Is he dead? What do I do now, can I roll anything or do I just sit out?)

[00:19:54] DM:
[hidden] > (OOC) Yes. The Critical Wound result is Death, so Lambert is dead unless you spend a Fate point (Core p. 170). You have 4. If you spend one, he lives through it, but that Fate point is burned for good. He lives on no better off than he was, still at 0 Wounds and Prone.

[hidden] > (OOC) You don't roll for it. Say whether you spend Fate, and tell me in a line what Lambert's last moment looks like. This is a sandbox, so deaths are real only until a reset. If you don't spend one, you can sit out, or ask for a new character.

[00:20:02] PLAYER: [As Gundrik, played by Bo] Hold on, Lambert! Gundrik's coming, and he's taking the front door. Stubborn goblins won't stop a dwarf who's already moving.

[00:20:05] DM:
[hidden] > (OOC) We're waiting on Ansel's word about Lambert's Fate before the round goes on. Goblin 1 acts next, then Gundrik's turn comes round again. Take the passage and the front hall to the front door. When your turn comes, your token's move is yours.

[00:20:39] PLAYER: [As Lambert, played by Ansel] Lambert Lambert grits his teeth through the pain and reaches for his luck, spending one Fate point to hang on. Through the blood he sees Gundrik's shape in the passage, and he tells himself to stay on his feet.

[00:20:53] DM:
Lambert's Fate point burns: he lives through the cut (Core p. 170, "Die Another Day"). He is alive at 0 Wounds and Prone, bleeding in the straw, and out of the fight and the scene.

The goblins see a man hacked in two. Goblin 2 spits on the straw, and both turn from the body to look for the next living thing. Blood has soaked the yard where Lambert lies.

[hidden] > Combat: remove Lambert (Tutorial)
[hidden] > Combat: next

Bo, Gundrik's turn is coming up. What does Gundrik do?

[00:21:00] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Move: Goblin 1 to yard by the inn door, run" did nothing: [Move] Goblin 1 walked 15.5 yards toward stable yard and stopped 2 yards short, stable yard: its Run is 16 yd (Core p. 165). The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[00:21:02] DM:
Goblin 1 scrambles across the yard, shrieking, toward the inn door. It stops short of it, a couple of yards out.

[hidden] > Combat: next
[hidden] > Combat: next

[00:21:04] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Move: Goblin 2 to yard by the inn door, run" did nothing: [Move] Goblin 2 stays where it is: it is Engaged with Lambert (Tutorial) (a melee attack this Round or last, Core p. 159). To leave, name one: "disengage" (more Advantage, or "disengage, won" after an Opposed Dodge/Melee Test), or "flee" (each gets +1 Advantage and a free attack at +20 first); or "not engaged" if you rule they are not. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[00:21:06] DM:
Goblin 2 leaves the body at last. It trots after Goblin 1 toward the inn door.

[hidden] > Combat: next

[00:21:55] PLAYER: [As Gundrik, played by Bo] Gundrik ducks into the inn's passage and makes straight for the front hall. Lambert's bleeding out there, so tell me the quickest way to the door.

[00:22:02] DM:
[hidden] > (OOC) The quickest way, by the map's path-finder: from where Gundrik stands, go **east** along the passage about 28 yards. Then it bends **south-east** and out through the inn's front door. After that, go **south** across the yard and east to reach Lambert's spot. In all it is about 66 yards (31 squares), so several turns.

[hidden] > (OOC) Both goblins are heading to the same front door. Run the full length and you will meet them there, in the doorway.

Bo, how far does Gundrik go, and what does he do with his action?

[00:22:34] PLAYER: [As Lambert, played by Ansel] Lambert stays where he is, prone in the straw, and waits for Gundrik to reach him.

[00:22:39] DM:
[hidden] > (OOC) Gundrik's token was dragged 56 yards in one go. That is far beyond a Run (Core p. 165), which for a dwarf is only a few squares, so it can't have been a single turn of movement. I'm leaving the token where it stands. We'll count that as moves across the passage over several turns, not one, and I'll note it.

The goblins have turned away from Lambert's body and headed west across the yard, drawn after the other living folk.

Ansel, Lambert is still down at 0 Wounds and Prone. Bo, Gundrik is now at the east end of the inn, 56 yards from where he began. What does Gundrik do?

[00:23:05] PLAYER: [As Lambert, played by Ansel] Lambert, bleeding in the straw, rasps out toward the passage: "Gundrik... over here."

[00:23:08] DM:
Lambert's rasp barely carries over the yard. The horses scream louder than he can speak.

Goblin 2, ten yards west by the notice board, turns its head toward the sound. Whether it heard him or the horses is hard to tell.

Gundrik is still at the east end of the inn, far from the shout.

Bo, what does Gundrik do?

[00:24:29] PLAYER: [As Gundrik, played by Bo] Gundrik ignores the wall and heads back west down the passage toward the front hall. I'm going for the door, and Lambert's getting my help whatever the map says.

[00:24:33] DM:
Gundrik has a clear view south over the yard. Wilma Rook is pressed against a wall 8 yards off, and Hildric Venbruck stands near the notice board, 13 yards away. The notice board is the spot where Miri stands, 18 yards south, quiet and unmoving.

The two goblins are close beside it, 19 and 21 yards south, blades out and facing the three of them. The inn's front door is 16 yards south, and a closed door is 13 yards south-east.

[hidden] > This can kill. Two goblins are at the notice board, and Hildric is the nearest to them. Gundrik can fight, fall back or try to talk, and goblins seldom listen.

Bo, what does Gundrik do?

[00:25:05] PLAYER: [As Lambert, played by Ansel] Lambert grits his teeth and tries to drag himself toward the passage on his elbows, one slow pull at a time.

[00:25:16] PLAYER: [As Gundrik, played by Bo] The DM said the front door is 16 yards south. Gundrik doesn't need the map to find it. He heads straight for it and Lambert gets help whatever the token does.

[00:25:32] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik ignores the refused move, drops the token-fiddling, and runs straight south-east toward the inn's front door on foot, shouting for the goblins to stop their hacking at Lambert.

[00:25:33] PLAYER: [As Lambert, played by Ansel] Lambert keeps dragging himself toward the passage on his elbows. Gundrik, can you see me? What do I roll?

[00:25:58] PLAYER: [As Gundrik, played by Bo] Gundrik, still running for the door, bellows over the horses: "Lambert, I see you! Hold on, lad, I'm coming through that door!"

[00:27:06] PLAYER: [As Gundrik, played by Bo] Gundrik keeps running for the front door, hauling his hand weapon up. "Oi, you lot! Leave the lad alone and come at me instead!"

[00:27:12] DM:
Lambert drags himself across the straw, trailing blood. A crawl is slow work (Core p. 169, Prone), and it leaves a red smear behind him.

Goblin 2, ten yards west by the notice board, is looking at the sound of it. It is a poor time to be slow.

Bo, Gundrik is the nearest help he has. What does Gundrik do?

[00:27:17] DM:
[hidden] > (OOC) Ansel: no roll is needed to crawl. Lambert can drag himself along on his elbows. Gundrik can't see Lambert from where he stands. The inn's walls are between them, and nothing says Gundrik has line of sight. He only has the horses' noise and what he was told.

Gundrik's bellow carries over the yard, and the horses scream under it. Both goblins turn from the notice board and look toward the shout, yellow eyes narrowing at one short, loud dwarf.

Wilma Rook flinches against her wall, 8 yards south of him, and says nothing.

Bo, your token is still where it stood. Drag it south toward the yard, and say what Gundrik does when he gets there.

[00:27:24] PLAYER: [As Gundrik, played by Bo] Gundrik pounds across the yard toward the inn's front door, hand weapon in fist, shouting at the goblins. "Oi, what's the matter with you two? Pick on somebody your own size!"

[00:27:30] DM:
It is Gundrik's turn, round 2. The goblins are now right beside the notice board, 2 and 3 yards from Miri, and they are still coming.

Miri stands silent and unmoving. Her player is away tonight, and she is not in the fight.

[hidden] > This can kill. Gundrik is alone against two goblins. He can fight, fall back or try to talk. A Run is the fastest way to close the distance, and his token's move is his to make.

Bo, drag your token toward the notice board and tell me what Gundrik does.

[00:27:37] PLAYER: [As Lambert, played by Ansel] Lambert keeps crawling toward the passage on his elbows. Gundrik, I'm still here, I'm moving slow. Lambert can't get up, so I'll just keep dragging myself.

[00:27:39] DM:
Lambert's slow crawl leaves a dark trail in the straw. Nothing stops him or helps him yet.

Goblin 2, ten yards west, watches the crawl with bared teeth. The goblins are still beside the notice board.

It is still Gundrik's turn, round 2. Bo, what does Gundrik do?

[00:30:56] PLAYER: [As Lambert, played by Ansel] Lambert stays down on his elbows and waits for his turn. Gundrik, go get those goblins, I'll keep crawling when it's my turn.

[00:31:00] DM:
Gundrik stands at the notice board, with both goblins in reach. The nearest one bares its teeth up at him, and the other sidles round to his flank.

[hidden] > That move was longer than a Run (Core p. 165), but the token has stopped there. I'll let it stand and move on, because the earlier moves in the passage were skipped over.

Lambert's crawl keeps him out of this for now.

Bo, you're in reach of both goblins. Does Gundrik attack, and which one?

[00:31:08] PLAYER'S HAND (Bo, as Gundrik): targeted Goblin 1

[00:32:02] ROLL: Gundrik rolled Melee (Basic) Test: 12 against 42, +3 SL, Success. 'Yes.'. (set at Challenging +0) Hit location: Right Leg.

[00:32:02] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) from the sheet

[00:32:05] DM:
[hidden] > The roll of 12 against 42 came before I called an attack, and I don't know which goblin Gundrik means, so I'm leaving it unused. A fight attack goes through the fight engine, which rolls Melee and the foe's defence together.

Bo, which goblin does Gundrik attack: the one at his front, or the one sidling round to his flank? Say so, and I'll set the attack.

[00:32:34] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik swings his hand weapon at Goblin 1, the one bared at his front, and goes for its leg.

[00:32:40] DM:
Goblin 1 stands 4 yards east of Gundrik, and Goblin 2 is 4 yards south-east. Neither is within reach, since a hand weapon reaches only the next square. Gundrik spent his Move getting here, so he can't close the gap and strike this turn. A Charge needs the Move too (Core p. 163).

The goblins edge in, wary of the shouting dwarf, and still bare their teeth.

[hidden] > Gundrik can hold his ground with his action, or ready himself for when they close. Dodging costs no action on their blows.

Bo, does Gundrik hold and let them come, or do something else with his action?

[00:33:03] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik plants his feet, hand weapon up, and holds his ground. He means to take Goblin 1 the moment it comes into reach.

[00:33:06] DM:
Gundrik stands firm. The goblins hiss and spring.

[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Gundrik (Tutorial), charge
[hidden] > Combat: next
[hidden] > Attack: Goblin 2 on Gundrik (Tutorial), charge
[hidden] > Combat: next

[00:33:16] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Move: Goblin 1 to Gundrik (Tutorial), charge" did nothing: [Move] Goblin 1 walked (finished by a plain move) 16 yards toward stable yard and stopped 10 yards short, by the trough, stable yard: its Run is 16 yd (Core p. 165). The run stopped here. These lines of it were not played and are dropped (write the rest again): > Attack: Goblin 1 on Gundrik (Tutorial), charge | > Combat: next | > Move: Goblin 2 to Gundrik (Tutorial), charge | > Attack: Goblin 2 on Gundrik (Tutorial), charge | > Combat: next

[00:33:20] DM:
Goblin 1 loses its footing and swerves round the water trough, and ends up still short of Gundrik.

[hidden] > Combat: next
[hidden] > Attack: Goblin 2 on Gundrik (Tutorial)
[hidden] > Combat: next

[00:33:28] PLAYER: [As Gundrik, played by Bo] Come on then, you little green rat. Goblin 1 is mine the second it's in reach.

[00:33:32] DM:
Goblin 1, 13 yards off, hears the jeer and bares its teeth. Goblin 2 is 3 yards from Gundrik, closing.

[00:33:43] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (42)

[00:34:00] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Gundrik (Tutorial) (Weapon): 10 against 55 (+4 SL). Gundrik (Tutorial) defended with Hand Weapon: 19 against 42 (+3 SL). Hit, left leg: 8 damage, 4 after armour and Toughness. Gundrik (Tutorial) Wounds 14 -> 10. Advantage: Goblin 2 has 4, Gundrik (Tutorial) 0. Round 2. Next: Gundrik (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.

[00:34:00] DM (blow desk):
The goblin slips in and slashes Gundrik across the left leg.

[hidden] > Gundrik, left leg: 4 Wounds lost, 10 left.

[00:34:30] PLAYER: [As Gundrik, played by Bo] Wait, I never got to choose on that one! Fine, my leg's bleeding, but Gundrik still holds for Goblin 1. Goblin 2 can have a taste of my hand weapon when I turn to it.

[00:34:36] DM:
[hidden] > (OOC) That parry was rolled for you with your Hand Weapon, the default defence. It's a fair complaint, Bo. In future, say which defence you want (Dodge or your weapon) when I call the attack, and it will be used.

Gundrik's leg is bleeding but holds. It is his turn, round 3. Goblin 2 is on him, 3 yards south-east, with 4 Advantage. Goblin 1 is 13 yards off, out of his reach.

Bo, you said Goblin 2 can taste your blade when you turn to it. Does Gundrik attack Goblin 2 now? Say yes and which defence you'd use later, and I'll set the attack.

[00:34:49] PLAYER: [As Gundrik, played by Bo] Yes, Gundrik turns on Goblin 2 now and swings his hand weapon at it. If the goblin hits back, I defend with my Hand Weapon, not Dodge.

[00:34:51] DM:
[hidden] > Test for Gundrik (Tutorial): Attack on Goblin 2, Challenging

Gundrik swings at Goblin 2, with the goblin's own blade still wet from his leg. It is a plain fight, so Challenging applies.

[00:35:09] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Attack on Goblin 2: Challenging +0

[00:35:12] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 2 (Dagger): 85 against 42 (-4 SL). Goblin 2 defended with Dodge Test: 37 against 75 (+4 SL). Miss: Goblin 2 won by 8 SL. Advantage: Gundrik (Tutorial) has 0, Goblin 2 5. Round 3. Next: Goblin 1's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 1. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 1 yd (walk, or charge), Miri 6 (walk, or charge for +1 Adv), Gundrik 8 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 2: Wounds 11/11, Adv 5. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Miri 0 yd (in reach), Gundrik 0 (in reach), Lambert 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 5, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[00:35:12] DM (blow desk):
The goblin ducks aside, grinning with all its teeth.

[00:35:12] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 3. It is Goblin 1's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 1. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 1 yd (walk, or charge), Miri 6 (walk, or charge for +1 Adv), Gundrik 8 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 2: Wounds 11/11, Adv 5. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Miri 0 yd (in reach), Gundrik 0 (in reach), Lambert 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 5, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[00:35:15] DM:
Goblin 1 spares the bleeding man in the straw and goes for the one who shouted.

[hidden] > Attack: Goblin 1 on Gundrik (Tutorial), charge
[hidden] > Combat: next

[00:35:37] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (42)

[00:35:38] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Gundrik (Tutorial) (Weapon): 58 against 45 (-1 SL). Gundrik (Tutorial) defended with Hand Weapon: 23 against 42 (+2 SL). Miss: Gundrik (Tutorial) won by 3 SL. Advantage: Goblin 1 has 0, Gundrik (Tutorial) 1. Round 3. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 5. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Lambert 8 (walk, or charge for +1 Adv), Gundrik 34 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:35:38] DM (blow desk):
The goblin's blade skids off the cobbles beside Gundrik.

[00:35:41] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each). Round 3. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 5. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Miri 0 yd (in reach), Gundrik 0 (in reach), Lambert 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 5, Gundrik 1) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[00:35:42] DM:
Goblin 2 snarls and goes in again.

[hidden] > Attack: Goblin 2 on Gundrik (Tutorial)
[hidden] > Combat: next
```

## 2. melee (stopped)

```
[00:35:52] PLAYER: [As Gundrik, played by Bo] Put two goblins in the yard and we fight

[00:36:07] DM:
[hidden] > Set-up: two Goblins are placed in the stable yard, and the fight starts.

Two goblins slouch out of the stable yard with rusty blades already drawn. They are scrawny and green, and they smell of old cheese and wet dog.

The first one spots the party and bares a mouthful of crooked teeth.

{Goblin} "Shiny things! Gimme, gimme!"

The second raises a notched knife and whoops, and both come on.

[hidden] > Combat: start Goblin

[00:36:08] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (42)

[00:36:08] ROLL: Gundrik rolled Weapon Test - Hand Weapon: 13 against 52, +4 SL, Impressive Success. 'Yes, and ...'. (set at Challenging +0, +10) Damage 10. Hit location: Primary Arm.

[00:36:12] DM:
[hidden] > The roll came from the sheet before any attack was called, with no target named, so I'm leaving it unused. A blow is rolled against a named foe once the fight is running.

The goblins have reached the Notice board, close enough to smell. Goblin 1 is nearest Miri and Hildric. Goblin 2 is nearest Gundrik.

Bo, who does Gundrik go for, Goblin 1 or Goblin 2?

[00:36:23] PLAYER: [As Gundrik, played by Bo] Goblin Two, the one nearest me. I'm not going for the other one, I take the one in front of me. Melee him.

[00:36:28] DM:
Goblin 2 shrieks and scrambles across the dirt, blade first, straight at the dwarf.

[hidden] > Test for Gundrik (Tutorial): Attack on Goblin 2, Challenging

[00:36:40] PLAYER: [As Lambert, played by Ansel] Gods, I've no blade! Hildric, is there anything I can grab off the board before that one reaches me?

[00:36:45] DM:
Shrieking and the clash of a rusty blade carry over from the west. Lambert can't see the yard from where he stands, and walls and doors close the view.

Hildric is twelve yards off, near the Notice board, and he hears the call.

{Hildric} "Can't hear you over that racket, young master! I've my cudgel, and that's the lot of it!"

Gundrik, the dice are yours for the attack on Goblin 2.

Ansel, what does Lambert do?

[00:36:45] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Attack on Goblin 2: Challenging +0

[00:36:47] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 2 (Dagger): 48 against 42 (+0 SL). Goblin 2 defended with Dodge Test: 42 against 35 (-1 SL). Hit, left arm: 5 damage, 1 after armour and Toughness. Goblin 2 Wounds 11 -> 10. Advantage: Gundrik (Tutorial) has 1, Goblin 2 0. No fight on the combat tracker. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[00:36:50] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 1 (20), 4. Goblin 2 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[00:36:50] DM:
The goblin takes a hit on its left arm, but it comes away with a shallow scratch and a furious howl.

Goblin 2 is still on its feet and still shrieking, and Goblin 1 is closing on Miri and Hildric.

[hidden] > Combat: start Goblin

[00:36:51] ROLL: Combat was already running; 0 joined, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 1 (20), 4. Goblin 2 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[00:36:55] DM:
The fight is on. Lambert, you're first, and the shrieking is somewhere to the west.

Gundrik is on the far side of the yard with a goblin at his shoulder, and Hildric is close to Goblin 1.

Ansel, it's Lambert's turn. What does he do?

[00:36:57] DM:
Lambert's turn stands, and the table is waiting on Ansel.

[hidden] > (OOC) Ansel, Lambert acts first this round. Tell me what he does.

[00:37:03] PLAYER: [As Gundrik, played by Bo] Goblin Two's mine. He's still on his feet, so I'm not moving off him till he's down.

[00:37:07] DM:
Gundrik's resolve is noted. Lambert acts first this round, so Gundrik's turn is next.

Goblin 2 is four yards east of Gundrik, and Goblin 1 is three yards north-east.

Ansel, what does Lambert do?

[00:37:20] PLAYER: [As Gundrik, played by Bo] Still Goblin Two. When it's my turn I close on him and I don't stop till he's down.

[00:37:22] DM:
Understood: on Gundrik's turn the target is Goblin 2.

The round is still waiting on Lambert's turn.

[hidden] > (OOC) Ansel, Lambert is up. If you'd rather pass the turn, say so.

[00:37:53] PLAYER: [As Lambert, played by Ansel] Lambert shouts at the nearest goblin to draw it off Gundrik. I've no weapon in hand, so I'll grab whatever's loose on the ground. Where's Goblin 2 from me?

[00:37:56] PLAYER: [As Gundrik, played by Bo] Right, the move got refused, so I'll try it another way. Gundrik steps in on Goblin Two from the side and keeps at him. Ansel, if the move is blocked, I still close on him and make my attack from where I stand.

[00:37:58] DM:
Goblin 2 is eleven yards west of Lambert, but walls and doors block the view. He can hear it shrieking and nothing more.

His shout would carry over the noise, but he can't see which goblin hears it. The ground by his feet shows nothing handy, only bare dirt and the closed doors.

Ansel, does Lambert shout anyway from where he stands, or does he move to find a line of sight?

[00:38:00] DM:
Gundrik is now two yards from Goblin 2, one square off, close enough to be in reach.

Lambert still holds the turn. Ansel, we need Lambert's action before Gundrik's attack. Lambert can act or pass.

[00:38:22] PLAYER'S HAND (Bo, as Gundrik): targeted Goblin 2

[00:38:32] PLAYER: [As Lambert, played by Ansel] Lambert shouts toward the shrieking, loud enough to draw Goblin 2 off Gundrik. "Hey! Over here, you little green wretch!" He keeps his eyes on the doors while he yells.

[00:38:37] DM:
The shout carries over the yard, and Goblin 2's ears flick toward it. The dwarf is right in its face, so it keeps its eyes and blade where they were.

Lambert's words cost him nothing. His turn is still open.

Ansel, does Lambert do anything more, such as move or look for something, or is he done?

[00:38:51] PLAYER: [As Gundrik, played by Bo] Lambert, keep it up, I've got Goblin Two. He's two yards off and I'm going straight through him.

[00:38:54] DM:
Understood: Gundrik goes for Goblin 2 when his turn comes.

Still waiting on Ansel. Lambert's turn is open: is he done, or does he do more?

[00:39:06] PLAYER: [As Lambert, played by Ansel] Lambert Lambert stays where he is, keeping his eyes on the doors and his hands ready in case anything comes through them.

[00:39:08] DM:
Lambert holds where he is, and the turn passes.

[hidden] > Combat: next

Gundrik, Goblin 2 is two yards south and within reach. Your attack is open.

[hidden] > Test for Gundrik (Tutorial): Attack on Goblin 2, Challenging

[00:39:17] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Attack on Goblin 2: Challenging +0

[00:39:20] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 2 (Dagger): 87 against 52 (-3 SL). Goblin 2 defended with Dodge Test: 33 against 35 (+0 SL). Miss: Goblin 2 won by 3 SL. Advantage: Gundrik (Tutorial) has 0, Goblin 2 1. Round 1. Next: Goblin 1's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Lambert 9 (run, or charge for +1 Adv), Gundrik 34 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 2: Wounds 10/11, Adv 1. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Lambert 10 (run, or charge for +1 Adv), Gundrik 34 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:39:20] DM (blow desk):
The goblin ducks aside, cackling.

[00:39:21] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 1. It is Goblin 1's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Lambert 9 (run, or charge for +1 Adv), Gundrik 34 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 2: Wounds 10/11, Adv 1. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Lambert 6 (walk, or charge for +1 Adv), Gundrik 36 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:39:24] DM:
Goblin 1 and Goblin 2 both turn toward the voice that shouted at them, and they come on at a run.

[hidden] > Attack: Goblin 1 on Lambert (Tutorial), charge
[hidden] > Combat: next
[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next
```
