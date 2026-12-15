# Guide room #108 Build 2: the whole practice-night fight

Night 2026-12-15_0051, scenario melee, seed 16, sandbox fights held with the DM; 2026-12-15T06:45:51.717Z

## Checks

    PASS 0. sandbox fights held with the DM for the night (the PC test's own switch)
    PASS 0. POST /practice {start, only: melee, cap: 90, seed: 16} starts windows.mjs
    INFO night: on, 0 DM turns, run 1. melee (0 min)
    INFO night: on, 1 DM turns, run 1. melee (1 min)
    INFO night: on, 3 DM turns, run 1. melee (2 min)
    INFO night: on, 3 DM turns, run 1. melee (3 min)
    INFO night: on, 4 DM turns, run 1. melee (4 min)
    INFO night: on, 7 DM turns, run 1. melee (5 min)
    INFO night: on, 10 DM turns, run 1. melee (6 min)
    INFO night: on, 14 DM turns, run 1. melee (7 min)
    INFO night: on, 17 DM turns, run 1. melee (8 min)
    INFO night: on, 22 DM turns, run 1. melee (9 min)
    INFO night: on, 25 DM turns, run 1. melee (10 min)
    INFO night: on, 29 DM turns, run 1. melee (11 min)
    INFO night: on, 32 DM turns, run 1. melee (12 min)
    INFO night: on, 34 DM turns, run 1. melee (13 min)
    INFO night: on, 38 DM turns, run 1. melee (14 min)
    INFO night: on, 41 DM turns, run 1. melee (15 min)
    INFO night: on, 46 DM turns, run 2. melee (16 min)
    INFO night: on, 46 DM turns, run 2. melee (17 min)
    INFO night: on, 52 DM turns, run 2. melee (18 min)
    INFO night: on, 55 DM turns, run 2. melee (19 min)
    INFO night: on, 57 DM turns, run 2. melee (20 min)
    INFO night: on, 60 DM turns, run 2. melee (21 min)
    INFO night: on, 61 DM turns, run 2. melee (22 min)
    INFO night: on, 64 DM turns, run 2. melee (23 min)
    INFO night: on, 66 DM turns, run 2. melee (24 min)
    INFO night: on, 66 DM turns, run 2. melee (25 min)
    INFO night: on, 67 DM turns, run 2. melee (26 min)
    INFO night: on, 71 DM turns, run 2. melee (27 min)
    INFO night: on, 72 DM turns, run 2. melee (28 min)
    INFO night: on, 74 DM turns, run 2. melee (29 min)
    INFO night: on, 75 DM turns, run 2. melee (30 min)
    INFO night: on, 76 DM turns, run 2. melee (31 min)
    INFO night: on, 76 DM turns, run 2. melee (32 min)
    INFO night: on, 77 DM turns, run 2. melee (33 min)
    INFO night: on, 78 DM turns, run 2. melee (34 min)
    INFO night: on, 78 DM turns, run 2. melee (35 min)
    INFO night: on, 80 DM turns, run 2. melee (36 min)
    INFO night: on, 81 DM turns, run 2. melee (37 min)
    INFO night: on, 81 DM turns, run 2. melee (38 min)
    INFO night: on, 81 DM turns, run 2. melee (39 min)
    INFO night: on, 81 DM turns, run 2. melee (40 min)
    INFO night: on, 81 DM turns, run 2. melee (41 min)
    INFO night: on, 83 DM turns, run 2. melee (42 min)
    INFO night: on, 85 DM turns, run 2. melee (43 min)
    INFO night: on, 86 DM turns, run 2. melee (44 min)
    INFO night: on, 86 DM turns, run 2. melee (45 min)
    INFO night: on, 86 DM turns, run 2. melee (46 min)
    INFO night: on, 86 DM turns, run 2. melee (47 min)
    INFO night: on, 86 DM turns, run 2. melee (48 min)
    INFO night: on, 86 DM turns, run 2. melee (49 min)
    INFO night: on, 88 DM turns, run 2. melee (50 min)
    INFO night: on, 88 DM turns, run 2. melee (51 min)
    INFO night: on, 88 DM turns, run 2. melee (52 min)
    INFO night: on, 88 DM turns, run 2. melee (53 min)
    INFO night: on, 90 DM turns, run - (54 min)
    PASS 0. the night began
    PASS 0. the night ended
    INFO 0. the night's own report: dm-kit/practice/reports/2026-12-15_0051.md
    PASS 0. the hold lifted (fights back on fight-config.json's switch)
    PASS the run's records were saved (C:\Users\daldr\repos\malus-dm-kit\dm-kit\panel\logs\practice\2026-12-15_0051)
    PASS 1. a fight began in the night (the tracker was made)
    FAIL 1. run "1. melee": the fight ran to its end (the run ended because the fight did)
     got: {"why":"45 DM turns","cut":false,"dm_turns":45}
    INFO 1. run "1. melee": the DM's "> Combat: start" written, "> Combat: end" written; 45 DM turns, 3 rounds
    PASS 2. run "1. melee": the DM ran the fight, not the desk
    PASS 2. run "1. melee": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "1. melee": the fight's parts brought on 1 turn(s) in 1 conversation(s); the round counter's on 1
    INFO 2. run "1. melee": the turn the fight's parts came had 98052 tokens in its conversation
    PASS 3. run "1. melee": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "1. melee": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    FAIL 6. run "1. melee": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack)
     got: ["own-roll: Gundrik (Tutorial)'s unasked Melee (Basic) attack on Goblin 1 roll was taken as it fell","own-roll: Gundrik (Tutorial)'s unasked Melee (Basic) roll was taken as it fell","own-roll: Gundrik (Tutorial)'s unasked Melee (Basic) roll was taken as it fell"]
    INFO    run "1. melee": slip (prone-cause): Gundrik (Tutorial) was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (prone-cause): Goblin 1 was given engaged by a GM with no rule near it | by Gamemaster
    PASS 4. run "1. melee": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "1. melee": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "1. melee": Conditions given in the night: Gundrik (Tutorial) engaged, Goblin 1 engaged, Goblin 2 engaged, Goblin 1 prone, Goblin 1 stunned, Goblin 1 bleeding, Goblin 1 unconscious, Goblin 2 bleeding, Goblin 2 prone, Goblin 1 dead
    INFO 5. run "1. melee": 0 "> Move:" line(s) by the DM; 1 refused by code (npc.js holds Walk, Run, Disengage and Flee): [OOC chat] Ansel: (The move to Goblin 2 was refused, so I can't see its token. Which token is the goblin two yards off Lambert? I'd like to close in and strike 
    PASS 5. run "1. melee": no NPC moved past its Run in one turn (1 NPC turns with moves)
    INFO 5. run "1. melee": the longest NPC turn: Goblin 2, round 1, 0 of 16 yd
    PASS 5. run "1. melee": no NPC token moved by a player's login
    INFO 7. run "1. melee": the DM's lines by kind: {"combat":10,"test":4,"attack":3,"damage":1}
    INFO 7. run "1. melee": 149 model lines in the run (the night's own report has the cost)
    INFO 7. run "1. melee": a real conversation start in the night: 89589 tokens; the last before it: 83223 tokens (2026-12-15T05:40Z)
    FAIL 1. run "2. melee": the fight ran to its end (the run ended because the fight did)
     got: {"why":"stopped","cut":true,"dm_turns":45}
    INFO 1. run "2. melee": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 45 DM turns, 1 rounds
    PASS 2. run "2. melee": the DM ran the fight, not the desk
    PASS 2. run "2. melee": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "2. melee": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "2. melee": the turn the fight's parts came had 100806 tokens in its conversation
    PASS 3. run "2. melee": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    FAIL 6. run "2. melee": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
     got: ["Gundrik (Tutorial)'s token was moved by Gamemaster with no word from its player"]
    FAIL 6. run "2. melee": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack)
     got: ["own-roll: Lambert (Tutorial)'s unasked Melee (Brawling) roll was taken as it fell","own-roll: Lambert (Tutorial)'s unasked Melee (Brawling) roll was taken as it fell","own-roll: Lambert (Tutorial)'s unasked Melee (Basic) roll was taken as it fell","own-roll: Lambert (Tutorial)'s unasked Melee (Basic) roll was taken as it fell","own-roll: Lambert (Tutorial)'s unasked Melee (Basic) roll was taken as it fell","own-roll: Lambert (Tutorial)'s unasked Melee (Basic) roll was taken as it fell","own-roll: Lambert (Tutorial)'s unasked Melee (Basic) roll was taken as it fell","own-roll: Lambert (Tutori
    PASS 4. run "2. melee": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "2. melee": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 5. run "2. melee": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "2. melee": no NPC moved past its Run in one turn (0 NPC turns with moves)
    PASS 5. run "2. melee": no NPC token moved by a player's login
    INFO 7. run "2. melee": the DM's lines by kind: {"combat":2,"test":1}
    INFO 7. run "2. melee": 330 model lines in the run (the night's own report has the cost)
    INFO 7. run "2. melee": a real conversation start in the night: 89636 tokens; the last before it: 89589 tokens (2026-12-15T05:52Z)

5 check(s) FAILED

# The night's transcript

## 1. melee (45 DM turns)

```
[00:52:07] PLAYER: [As Gundrik, played by Bo] Put two goblins in the yard and we fight

[00:52:23] PLAYER: [As Gundrik, played by Bo] Oi, you two! Two goblins in the yard, and we fight, yeah? Come on, I've got a hand weapon with your name on it!

[00:52:25] DM:
[hidden] > Set-up: two goblins are placed in the stable yard. Miri's player isn't logged in, so she stays out of the fight.

Two goblins burst out of the stable yard, yellow-eyed and shrieking, rusty blades up. Hildric Venbruck backs away behind Gundrik with his hands raised.

This can kill. You can fight, flee through the inn door, or try to parley, though goblins rarely listen.

[hidden] > Combat: start Goblin

[00:52:28] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 1 (20), 4. Goblin 2 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[00:52:33] DM:
Goblin 1 bares its teeth at the shout and shrieks something wet and filthy back. Goblin 2 hops from foot to foot, rusty blade twitching, eyes on the dwarf.

[hidden] > It's Lambert's turn first, then Gundrik's.

Ansel, Lambert is across the yard with no clear line to the goblins. What does he do?

[00:52:38] DM:
Mid-morning at the Old Toll Inn, 1 Pflugzeit. The yard smells of horse dung, wet straw and woodsmoke, and the goblins' screeching carries over the cobbles.

By the notice board, two goblins crouch in the open yard. Goblin 1 stands two yards from Gundrik, Goblin 2 three yards off, both wiry and yellow-eyed with rusty blades. Hildric Venbruck stands a few paces behind Gundrik with his hands out and empty. Miri's player isn't here, so she stands silent beside the board, out of the fight.

Wilma Rook, the innkeeper's hand, has frozen nine yards off by the inn wall. Doors line the yard, all of them shut. A horse stamps and snorts to the east.

Lambert stands twelve yards south-east, behind the stable buildings, with no line of sight to the goblins.

This can kill, and there is still the inn door to flee through. Ansel, what does Lambert do?

[00:52:47] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token to Goblin 1

[00:54:53] ROLL: Gundrik rolled Melee (Basic) Test: 71 against 42, -3 SL, Failure. 'No'. (set at Challenging +0) Hit location: Primary Arm.

[00:54:53] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) from the sheet

[00:54:57] DM:
[hidden] > Gundrik's Melee roll came before his turn and with no attack called, so I'm leaving it unused. Attacks in a fight are called on a target. Lambert's turn is still open.

Lambert's boots splash through the puddles at the stable corner, four yards closer. Past the corner he can see the goblins, who are still screeching in the yard.

Ansel, is Lambert done, or does he do more this turn?

[00:55:13] PLAYER'S HAND (Bo, as Gundrik): targeted Goblin 1

[00:55:30] PLAYER: [As Lambert, played by Ansel] Lambert Lambert edges round the stable corner, keeping to the wall, and looks for a clear path to the goblins without stepping into the open.

[00:55:33] DM:
[hidden] > Correction: I said Lambert could see the goblins past the corner. He can't yet, because walls still block the line.

Lambert keeps to the wall, and the stable timbers close around him. He hears the goblins shrieking about ten yards to the north-west, and a horse snorts behind him. A row of closed doors lines the wall to the east. No gap opens toward the yard.

Ansel, does Lambert go on toward the sound, or does he do something else? Tell me when his turn is done.

[00:55:48] ROLL: Gundrik rolled Melee (Basic) Test: 2 against 42, +4 SL, Impressive Success. 'Yes, and ...'. (set at Challenging +0) Hit location: Secondary Arm.

[00:55:49] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) from the sheet

[00:55:50] DM:
[hidden] > Gundrik's second Melee roll also came out of turn, with no attack called, so it is unused. It's still Lambert's turn. Gundrik's comes next, and then you attack a named goblin and code rolls it.

Ansel, what does Lambert do?

[00:55:52] PLAYER: [As Lambert, played by Ansel] Lambert Lambert keeps his back to the stable wall and inches north-west toward the shrieking, watching for a gap in the doors.

[00:55:56] DM:
Lambert inches along the wall in the shadow of the eaves. Boards creak under his boots, and the shrieks grow louder. The doors stay shut, and he still sees no gap to the yard.

Across the yard, Goblin 1 turns its yellow eyes on Gundrik and snarls.

[hidden] > Combat: next

Gundrik, your turn. Goblin 1 stands two yards away, and you're going for it.

[hidden] > Test for Gundrik (Tutorial): Attack on Goblin 1, Challenging

[00:56:40] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Attack on Goblin 1: Challenging +0

[00:56:42] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 1 (Dagger): 34 against 42 (+1 SL). Goblin 1 defended with Dodge Test: 78 against 35 (-4 SL). Hit, head: 9 damage, 5 after armour and Toughness. Goblin 1 Wounds 11 -> 6. Advantage: Gundrik (Tutorial) has 1, Goblin 1 0. Round 1. Next: Goblin 1's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 6/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 0 (in reach), Lambert 5 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 0 (in reach), Lambert 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:56:42] DM (blow desk):
The goblin yelps as the blow lands on its head.

[hidden] > Goblin 1, head: 5 Wounds lost.

[00:56:42] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 1. It is Goblin 1's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 6/11, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Miri 0 yd (in reach), Gundrik 0 (in reach), Lambert 5 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 1) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 0 (in reach), Lambert 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:56:45] DM:
[hidden] > Attack: Goblin 1 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Goblin 2 on Gundrik (Tutorial)
[hidden] > Combat: next

[00:57:03] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (42)

[00:57:04] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Gundrik (Tutorial) (Weapon): 40 against 25 (-2 SL). Gundrik (Tutorial) defended with Hand Weapon: 36 against 52 (+2 SL). Miss: Gundrik (Tutorial) won by 4 SL. Advantage: Goblin 1 has 0, Gundrik (Tutorial) 2. Round 1. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 4, Run 12 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 0 (in reach), Lambert 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:57:04] DM (blow desk):
The goblin's blade skitters off the cobbles beside Gundrik.

[00:57:28] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (42)

[00:57:29] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Gundrik (Tutorial) (Weapon): 61 against 25 (-4 SL). Gundrik (Tutorial) defended with Hand Weapon: 62 against 62 (+0 SL). Miss: Gundrik (Tutorial) won by 4 SL. Advantage: Goblin 2 has 0, Gundrik (Tutorial) 3. Round 1. Next: Lambert (Tutorial)'s turn.

[00:57:29] DM (blow desk):
The goblin swings wild and nearly falls over its own feet.

[00:57:49] PLAYER'S HAND (Ansel, as Lambert): the door is open

[00:57:51] ROLL: Gundrik rolled Melee (Basic) attack on Goblin 2 Test: 24 against 72, +5 SL, Impressive Success. 'Yes, and ...'. (set at Challenging +0, +30) Hit location: Body.

[00:57:51] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) attack on Goblin 2 from the sheet

[00:57:54] DM:
[hidden] > Gundrik's attack roll on Goblin 2 came on Lambert's turn, so I'm leaving it unused. Gundrik's next turn is after Lambert's.

Round 2. Both goblins' blows have gone wide of Gundrik. Goblin 1 is bleeding from a head wound, and Goblin 2 is off balance and cursing.

A door swings open under Lambert's hand, and daylight spills in. Ansel, what does Lambert do?

[00:58:06] PLAYER: [As Gundrik, played by Bo] Oi, you yellow-eyed rubbish! Come and get my axe-arm, if you can find it under all that snot!

[00:58:09] DM:
Goblin 1 gives a wet, furious screech and spits at the cobbles. Goblin 2 cackles and rattles its rusty blade against its buckler.

The taunt is only talk, and it costs Gundrik nothing. It is still Lambert's turn.

Ansel, Lambert stands in an open doorway with no line to the goblins yet. What does he do?

[00:58:25] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik hops from foot to foot, slaps his buckler, and makes a rude gesture at Goblin 2 while he waits for Lambert to clear the doorway.

[00:58:28] DM:
Lambert steps clear of the doorway and now sees the whole yard. The goblins are seven yards off with Gundrik between them, and neither takes its eyes off the dwarf.

Goblin 2 bares its teeth at the rude gesture and shuffles its feet.

Ansel, Lambert has moved. Does he do anything more this turn, or is he done?

[00:58:42] PLAYER: [As Gundrik, played by Bo] Right, lads, who's next? Fancy a go at a proper dwarf, or are you just here for the snot?

[00:58:44] DM:
Both goblins edge closer, snickering and hissing at the dwarf's words. They keep their blades low and their eyes sharp.

Gundrik, the taunting is only talk, and the order still waits on Lambert. Ansel, is Lambert done with his turn, or does he do something more?

[00:59:07] PLAYER: [As Gundrik, played by Bo] Lambert, are you going to stand there admiring the view all night, or are you coming to play? I'm getting bored of waiting for you, lad!

[00:59:10] DM:
It's table talk for now, and Ansel hasn't answered yet. The goblins hold, shifting in the mud with their blades low.

[hidden] > Ansel, it's Lambert's turn. Tell me what he does, or say "done" to pass it to Gundrik.

[00:59:15] PLAYER: [As Lambert, played by Ansel] Lambert Lambert scoops a loose length of stable timber out of the mud and hefts it like a club, keeping his eyes on Goblin 1.

[00:59:19] DM:
A length of stable timber comes out of the mud, heavy, splintered and wet. Goblin 1 flicks its eyes toward Lambert and hisses.

Picking it up needs no roll, and it will count as an improvised weapon.

[hidden] > Combat: next

Gundrik, it's your turn. Both goblins stand within reach, Goblin 1 bleeding at two yards and Goblin 2 at two yards on the other side. What do you do?

[00:59:33] ROLL: Gundrik rolled Melee (Basic) attack on Goblin 1 Test: 46 against 72, +3 SL, Success. 'Yes.'. (set at Challenging +0, +30) Hit location: Left Leg.

[00:59:33] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) attack on Goblin 1 from the sheet

[00:59:38] DM:
[hidden] > That roll came without a goblin's defence, so code didn't resolve it. Please roll Gundrik's attack from the gold button below.

Goblin 1 crouches, blade up, bleeding from the head.

[hidden] > Test for Gundrik (Tutorial): Attack on Goblin 1, Challenging, +30 Advantage

[00:59:51] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Attack on Goblin 1: Challenging +0, +30

[00:59:56] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 1 (Dagger): 40 against 102 (+6 SL). Goblin 1 defended with Dodge Test: 98 against 35 (-6 SL). Hit, right leg: 16 damage, 12 after armour and Toughness. Critical Wound to Goblin 1's right leg, rolled 35 +60: Broken Knee (4 Wounds). The blow hacks into your kneecap, shattering it into several pieces. You gain 1 @Condition[Bleeding], 1 @Condition[Prone], and 1 @Condition[Stunned] Condition, and a Broken Bone (Major) Injury as you fall to the ground, clutching your ruined leg. Goblin 1 Wounds 6 -> 0. Goblin 1 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Advantage: Gundrik (Tutorial) has 4, Goblin 1 0. Round 2. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Miri 0 yd (in reach), Gundrik 0 (in reach), Lambert 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 4) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[00:59:59] DM:
Gundrik's blow hacks into Goblin 1's right knee and shatters it. The goblin crumples into the mud, clutching its ruined leg, and screams until its voice breaks.

Goblin 2 stares at its fallen mate, then jerks its blade up and screeches at the dwarf.

[hidden] > Attack: Goblin 2 on Gundrik (Tutorial)
[hidden] > Combat: next

[01:00:10] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (42)

[01:00:11] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Gundrik (Tutorial) (Weapon): 67 against 25 (-4 SL). Gundrik (Tutorial) defended with Hand Weapon: 51 against 82 (+3 SL). Miss: Gundrik (Tutorial) won by 7 SL. Advantage: Goblin 2 has 0, Gundrik (Tutorial) 5. Round 2. Next: Gundrik (Tutorial)'s turn.

[01:00:11] DM (blow desk):
The rusty blade whistles past Gundrik and bites the doorpost.

[01:00:13] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each). Round 2. It is Goblin 1's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Miri 0 yd (in reach), Gundrik 0 (in reach), Lambert 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 5) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[01:00:14] PLAYER: [As Lambert, played by Ansel] Lambert grips the timber tighter and calls across the yard: "Gundrik, the one on your left is still on his feet. Watch him."

[01:00:21] DM:
Goblin 2 swings and misses, and its blade bites the doorpost with a splintering crack. It hops back, then lunges at the dwarf's guard again and finds only steel.

Goblin 1 lies groaning in the mud with its leg bent the wrong way.

[hidden] > Combat: next
[hidden] > Combat: next

Round 3 begins. Ansel, Lambert holds his timber with Goblin 2 two yards away. What does he do?

[01:00:25] DM:
Goblin 2 jerks its head at the shout and its yellow eyes flick toward the voice. Gundrik's shield stays between them.

[hidden] > Calling a warning is only talk, so it costs no Action. Walls still block Lambert's line to Goblin 2.

Ansel, what does Lambert do with his turn?

[01:00:31] PLAYER: [As Gundrik, played by Bo] Oi, you green sack of gristle! Your mate's knee is in three bits and you're still swinging at my shield. Who's next?

[01:00:34] DM:
Goblin 2 snarls and spits. Its eyes drop for a heartbeat to Goblin 1, who lies unconscious and bleeding in the mud, then snap back to Gundrik.

It does not back off, and it does not speak. Its blade trembles.

[hidden] > That's only talk. It is still Lambert's turn.

Ansel, what does Lambert do?

[01:00:34] ROLL: [Round end, from the DM Helper: round 2 over. Goblin 1 lost 0 Wounds to Bleeding (0 left, Unconscious); rolled Endurance Test - Stunned (63 against 20, -4 SL, failed); rolled Endurance Test - Bleeding (22 against 20, +0 SL, failed). Already done by code: don't apply any of it again.]

[01:00:35] DM:
Goblin 1 lies in the mud, still bleeding, and does not move.

Ansel, it's Lambert's turn. What does he do?

[01:01:14] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik kicks a clod of mud at Goblin 2's face from behind his shield, then grins at Lambert: 'Go on, Lambert, don't keep the goblins waiting!'

[01:01:18] DM:
[hidden] > Gundrik's mud-kick is out of turn and it's Lambert's turn, so it does nothing in the rules. Kicking mud on his own turn would be an Action, and I'd call a test for it.

Goblin 2 keeps its blade up and its eyes on the dwarf.

Ansel, the table is waiting. What does Lambert do?

[01:01:32] ROLL: Gundrik rolled Cool Test: 6 against 96, +9 SL, Astounding Success. 'Yes, perfectly!'. (set at Challenging +0, +50)

[01:01:32] PLAYER'S HAND (Bo, as Gundrik): rolled Cool from the sheet

[01:01:34] DM:
[hidden] > That Cool roll wasn't called, so I'm leaving it unused. Nothing is at stake, and it's still Lambert's turn.

Goblin 2 shifts its feet and waits. Ansel, what does Lambert do?

[01:01:40] PLAYER: [OOC chat] Ansel: (The move to Goblin 2 was refused, so I can't see its token. Which token is the goblin two yards off Lambert? I'd like to close in and strike it on my turn.)

[01:01:44] DM:
[hidden] > (OOC) That was my mistake. Goblin 2 is about 6 yards north of Lambert, beside Gundrik near the notice board, not two yards off. Walls still block Lambert's view of it, so you can't target it yet.

[hidden] > (OOC) I haven't confirmed the path round to the yard. Tell me where Lambert heads and I'll say what he finds there. Once the goblin is in view you can attack it, and code rolls it.

[01:01:54] PLAYER'S HAND (Bo, as Gundrik): targeted Goblin 2

[01:02:04] PLAYER: [As Lambert, played by Ansel] Lambert Lambert keeps his timber up, edges along the wall, and heads round the path toward the yard to get a line on the goblin by the notice board.

[01:02:10] DM:
[hidden] > (OOC) Lambert's token is sitting on a piece of furniture, a prop in the stable yard at about [53, 27]. That's probably why walls block his view of Goblin 2, who stands at [51, 21], about 6 yards north-north-west.

[hidden] > (OOC) I can't move a player's token. Drag Lambert one or two squares toward the notice board, off the prop, and the yard should open up. Then tell me what he does, and I'll call his attack on Goblin 2.

[01:02:22] PLAYER: [As Gundrik, played by Bo] Lambert, that prop's between you and the goblin! Shove it over or go round the other side, I'm not holding this shield forever!

[01:02:24] DM:
Goblin 2 growls and shifts its footing, still locked on the dwarf.

[hidden] > Gundrik's shout is only talk. Lambert's player decides how Lambert gets round the prop. It is still Lambert's turn.

Ansel, what does Lambert do?

[01:02:40] PLAYER: [As Gundrik, played by Bo] Lambert, you've got a whole yard and a dwarf's worth of patience to spend, so stop admiring that prop and go round it! I'm making a wager on you. Don't make me lose my beer money.

[01:02:42] DM:
Goblin 2 cackles at the dwarf's grumbling, its blade swaying. The yard waits for Lambert.

[01:03:03] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik ducks under the notice board, plants a boot on the nearest crate, and pulls a second dagger, grinning up at the goblin: 'Right then, you lot, who fancies a dwarf for dinner?'

[01:03:08] DM:
[hidden] > It's still Lambert's turn, so Gundrik's move to the crate and his second dagger wait for his own turn. Then he can say what he attacks.

Goblin 2 flinches at the shout, then bares its teeth and holds its ground.

Ansel, the table is waiting on Lambert. What does he do, or does he pass?

[01:03:20] PLAYER: [As Gundrik, played by Bo] Oi, Lambert! Forget the prop, I'll lay two shillings on you putting that goblin in the mud before I get bored. Don't make a liar of me!

[01:03:23] DM:
Goblin 2 snickers at the dwarf's wager. Its blade wavers, and its eyes never leave Gundrik.

Ansel, Lambert's turn is still open.

[01:03:38] PLAYER: [As Gundrik, played by Bo] Right, Lambert, I've decided the goblin's already dead. Tell the Sandbox, it's a matter of honour now!

[01:03:41] DM:
Goblin 2 only hisses back.

[hidden] > Gundrik is talking, so nothing in the rules changes. If Ansel is away from the keyboard, I'll pass Lambert's turn so the fight goes on. Ansel, say what Lambert does, or "pass".

[01:03:43] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token 1 yards north

[01:04:01] PLAYER: [As Gundrik, played by Bo] Oi, you grubby little green lump! Your mate's taking his time over that prop. Shall I make it a dwarf-sized bet on who gets bored first?

[01:04:04] DM:
Goblin 2 stares at the dwarf, blinks once and says nothing.

[hidden] > Ansel is quiet, so I'm passing Lambert's turn. Lambert holds his place, timber ready.

[hidden] > Combat: next

Gundrik, it's your turn. Goblin 2 stands two yards east of you, and Goblin 1 lies unconscious two yards west. What do you do?

[01:04:26] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token to Goblin 2

[01:04:41] ROLL: Gundrik rolled Melee (Basic) Test: 42 against 92, +5 SL, Impressive Success. 'Yes, and ...'. (set at Challenging +0, +50) Hit location: Right Leg.

[01:04:41] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) from the sheet

[01:04:44] DM:
[hidden] > That sheet roll doesn't hit anything, because code needs an attack aimed at a token. Goblin 2 is the only foe still fighting, so here is the attack on it. Press the button to roll.

[hidden] > Test for Gundrik (Tutorial): Attack on Goblin 2, Challenging, +50 Advantage

[01:05:03] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Attack on Goblin 2: Challenging +0, +50

[01:05:07] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 2 (Dagger): 73 against 142 (+7 SL). Goblin 2 defended with Dodge Test: 78 against 35 (-4 SL). Hit, body: 15 damage, 11 after armour and Toughness. Critical Wound to Goblin 2's body, rolled 66: Arterial Damage (3 Wounds). Gain 4 @Condition[Bleeding] Conditions. Until you receive Surgery, every time you receive Damage to the Body Hit Location, gain 2 @Condition[Bleeding] Conditions. Goblin 2 Wounds 11 -> 0. Goblin 2 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Deathblow (Core p. 160, on at this table): Goblin 2 fell to a single blow, so Gundrik (Tutorial) may step into Goblin 2's place and attack another foe within reach (4 of 4 left this Turn; never the same one twice). That is the player's choice: say Gundrik (Tutorial) may, and ask; their yes is a "> Test for Gundrik (Tutorial): Attack on <token>" line this Turn. Advantage: Gundrik (Tutorial) has 6, Goblin 2 0. Round 3. Next: Lambert (Tutorial)'s turn.

[01:05:11] DM:
The dagger opens Goblin 2's body. It drops its blade, folds into the mud and lies still as blood runs from under it. Goblin 1 lies unconscious two yards away.

[hidden] > Deathblow: that blow felled Goblin 2 in one hit, so Gundrik may step in and attack another foe within reach, never the same one twice. Only Goblin 1 is in reach, and it is Helpless: a melee hit on it succeeds whatever the dice, and you still roll to see where it lands and how deep.

Bo, does Gundrik take the Deathblow on Goblin 1, or does he stop there?

[01:05:22] PLAYER: [As Gundrik, played by Bo] Deathblow's mine! Goblin 1, you're next, and you're lying down already, so you're making this easy for me.

[01:05:24] DM:
Goblin 1 lies unconscious in the mud and does not stir.

[hidden] > Test for Gundrik (Tutorial): Melee (Basic), Challenging, a Helpless target: it hits whatever the roll

[01:05:26] PLAYER: [As Lambert, played by Ansel] Lambert: 'Gundrik, I'm not going to let you have all the fun. Goblin 1's down, and I'll keep my eye on the notice board while you finish.' Lambert holds his ground, timber ready, and waits for the Deathblow roll.

[01:05:29] DM:
Lambert holds his ground by the stable, timber ready. The yard is quiet apart from the wet sound of Goblin 1's breathing.

Bo, the Deathblow roll is yours.

[01:05:41] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik flicks mud off his boots, grins at the unconscious goblin, and rolls his shoulders before lining up his hand weapon over its ribs.

[01:05:43] DM:
Goblin 1 doesn't stir as the shadow of the dwarf's blade falls over it.

Bo, press the roll when you're ready.

[01:06:05] PLAYER: [As Gundrik, played by Bo] Oi, Goblin 1, stop playing dead! I can see your ear twitching. Nobody lies down that badly by accident.

[01:06:08] DM:
Goblin 1's ear does not twitch, and its chest rises and falls shallowly. Blood seeps from its ruined knee into the mud.

Bo, the roll is waiting on the gold button.

[01:06:20] ROLL: Gundrik rolled Melee (Basic) Test: 61 against 102, +4 SL, Impressive Success. 'Yes, and ...'. (set at Challenging +0, +60) Hit location: Primary Arm.

[01:06:20] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) from the sheet

[01:06:25] DM:
The dagger comes down on the helpless goblin and lands on its right arm.

[hidden] > Damage: Goblin 1, 12, right arm

[01:06:28] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 took 12 damage to the right arm: 8 Wounds lost. Critical Wound to Goblin 1's right arm, rolled 68 +80: Brutal Dismemberment (Death Wounds). Your arm is severed, spraying arterial blood [[/r 1d10]] feet in a random direction (see @Table[scatter]{Scatter}), before the blow follows through to your chest. Goblin 1 Wounds 0 -> 0. Round 3. Next: Gundrik (Tutorial)'s turn.

[01:06:29] PLAYER: [OOC chat] Gamemaster as Goblin 1: 6 yds. T Note: Distance can be no more than half the distance between you and the target

[01:06:31] DM:
The dagger bites through Goblin 1's right arm and on into its chest. The arm lands in the mud, and blood sprays across the cobbles. The goblin shudders once and goes still.

Goblin 2 lies where it fell, with blood spreading under it. Neither goblin moves, and the yard goes quiet except for the horses stamping to the east.

[hidden] > Combat: end

The fight is over. Gundrik, Lambert, what do you do?

[01:06:33] PLAYER: [As Lambert, played by Ansel] Lambert: 'Right, that's Goblin 1 dealt with. Whatever you're rolling next, Gundrik, I'm watching the gate.'

[01:06:34] DM:
[hidden] > (OOC) That reads like the Scatter result for the blood spray from the dismemberment: 6 yards, and by the table's note it can't exceed half the distance to the target. It's scenery only and harms nobody. Tell me if you meant something else.

[01:06:37] DM:
Lambert watches the gate, and the road beyond it stays empty. The yard is quiet.

Goblin 2 lies bleeding in the mud, its breath thin and wet. It is unconscious and Bleeding badly, and it will not last long unless someone tends it.

[hidden] > I only move the round counter when story time moves, so the goblin's bleeding doesn't tick until you spend time on something.

Gundrik, Lambert, what do you do?

[01:06:41] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik nudges the severed goblin arm with his boot, then hooks it up on his dagger and holds it up for Lambert to admire. 'Found us a souvenir, lad. Goblin-flavoured kebab.'

[01:06:44] DM:
Wilma Rook, nine yards off by the inn wall, goes the colour of tallow and presses a hand to her mouth.

Hildric Venbruck turns his head away and swallows hard.

Goblin 2's breath rattles in the mud and slows.

Lambert, Gundrik holds a dripping goblin arm on his dagger towards you. Ansel, what does Lambert do?

[01:06:49] PLAYER: [As Lambert, played by Ansel] Lambert: 'Fine, fine. I'll take the arm off your hands if you insist on showing it off. Anyone checking Goblin 2 before we leave, or do we wait for the gate to be clear first?'
```

## 2. melee (stopped)

```
[01:06:55] PLAYER: [As Gundrik, played by Bo] Put two goblins in the yard and we fight

[01:07:14] DM:
Morning light, about nine, slants over the yard of the Old Toll Inn. Straw, horse dung and woodsmoke hang in the air.

A goblin lies face-down in the mud by the notice board. It isn't moving, and the ground under it has gone dark. Miri stands seven yards off, near the same board.

Beyond the corner of the board, out of Lambert's sight, something wet and ragged is still breathing. A thin drip of blood runs over the cobbles toward the drain.

To the east a row of shut doors faces the yard.

The longer that breathing goes on, the more red there is on the ground. Lambert, what do you do?

Out of character, this is the test sandbox, played with copies of your characters. Nothing here counts in the campaign, so you can roll, buy, bleed and die freely until a reset. You can play freely, ask for any line of the test card, or give orders like "set my Wounds to 2".

[hidden] > A plain line in the chat is your character. `/me` is an action, and (brackets) or `/ooc` is table talk. `/w gm` is private, `/rules` asks the rules clerk, `/look` shows your view, and `/bug <what happened>` saves a report for fixing.
[hidden] > Pick who you play in "Playing as" in the DM's strip. Ansel and Bo have no character picked yet.
[hidden] > The "Sandbox test card" journal lists what to try.

[01:07:16] PLAYER: [As Lambert, played by Ansel] Two goblins? Lambert hasn't got a weapon, but he's got a big mouth. Oi, you green little beasties, come and get some!

[01:07:30] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik draws his hand weapon and hangs back by the door, waiting to see what Lambert does first.

[01:07:54] PLAYER: [As Lambert, played by Ansel] Lambert creeps toward the corner of the notice board, whistling loudly to hide the sound of his own feet, to see what's breathing back there

[01:08:08] PLAYER: [As Lambert, played by Ansel] Right, what's breathing back there then? Lambert's having a peek, and if it's a goblin, it's getting a boot in the face.

[01:08:26] PLAYER: [As Lambert, played by Ansel] Lambert strolls round the corner of the notice board, whistling, and gives whatever is breathing back there a good hard kick to see if it's still alive

[01:08:32] DM:
Hinges bang at the gate. Two goblins burst into the yard with rusty blades up, shrieking.

[hidden] > Order done: two goblins placed in the yard and the fight started. If you meant that as Gundrik talking, say so and I'll take them off.

[hidden] > Combat: start Goblin

[01:08:36] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 2 (20), 4. Goblin 1 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[01:08:38] DM:
The two new goblins keep coming across the yard from the east. They shriek, and their blades flash in the sun.

Gundrik stands with his weapon out near the door, and Lambert has gone round the corner of the board.

A goblin lies there in a smear of its own blood, still wheezing. It has seen the kick coming and has no way to stop it.

[hidden] > Test for Lambert: Melee (Brawling), Challenging, a Helpless target: it hits whatever the roll

[01:08:43] PLAYER: [As Gundrik, played by Bo] Lambert, you daft lump, the goblins are coming from the east! Watch your back. I'll hold the door.

[01:08:44] DM:
The yard rings with shrieking. Two goblins pelt across the packed earth with blades up, sixteen yards off and closing.

The wounded goblin behind the board still wheezes at Lambert's feet, and it can't get up.

Gundrik stands a few yards back, weapon out, with Hildric beside him. This can kill. Retreat through the inn door or a parley are open, though goblins shrieking for blood are unlikely to parley.

Lambert, the kick test is still waiting on you, and it's your turn.

[01:08:48] DM:
Gundrik's shout rolls across the yard. It's meant for Lambert, who is now sixteen yards east, down by the smithy.

The goblins are closer to him than to anyone else. They shriek and race over the packed earth with their blades up, and nothing stands between them and Lambert.

Gundrik is by the inn door with Hildric near him. Between him and Lambert, walls and sheds block the view.

It's still Lambert's turn, and the goblins are almost on him. What does he do?

[01:09:04] ROLL: Lambert rolled Melee (Brawling) Test: 6 against 35, +3 SL, Success. 'Yes.'. (set at Challenging +0) Hit location: Right Leg.

[01:09:04] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Brawling) from the sheet

[01:09:12] DM:
[hidden] > Lambert's token is now sixteen yards from the wounded goblin, so the kick has nothing to land on. That roll (Right Leg, +3 SL) is kept for if he goes back to it. It isn't spent on anything else.

The two goblins keep up their shrieking charge, and they are nearly on him.

It's still Lambert's turn. What does he do?

[01:09:20] PLAYER: [As Gundrik, played by Bo] Hildric, what do we do about the lads? You're the one with sense. Or... just do whatever my character would do, DM.

[01:09:24] DM:
{Hildric} "Sigmar's teeth, I'm a ledger man, not a soldier. The lad's out there alone, and those little brutes are on him. We could go and help, or we could hold the door. Your call, master."

Hildric shifts his feet and keeps his eyes on the east side of the yard.

[hidden] > I can't choose for Gundrik. What his character does is yours to say. It's still Lambert's turn, then yours.

Gundrik, what do you do?

[01:09:40] PLAYER: [As Lambert, played by Ansel] Oi, you little green gits! Who wants a kick? Come on, I've got boots for all of you!

[01:09:45] DM:
The goblins slow a step at the taunt, then shriek back in their own tongue and keep coming. The nearer one is four yards off, and the other six.

Behind Lambert, a row of shut doors and the smithy yard are all there is on that side. The horses stamp unseen beyond the wall.

Lambert, you've moved and shouted. Do you want to attack, or is your turn done?

[01:09:57] ROLL: Lambert rolled Melee (Brawling) Test: 23 against 35, +1 SL, Marginal Success. 'Yes, but ...'. (set at Challenging +0) Hit location: Right Leg.

[01:09:57] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Brawling) from the sheet

[01:09:59] DM:
[hidden] > That Brawling roll has no attack to land on yet. The nearest goblin is still four yards off. I'm keeping it and not spending it.

Both goblins are about to be on Lambert. Does he wait for them to come into reach, move, or do something else?

[01:10:00] PLAYER: [As Gundrik, played by Bo] Right, I'm not losing that lad to a pack of green gits. Hildric, keep the door. I'm going after him.

[01:10:04] DM:
{Hildric} "The door. Aye. Mind yourself, master."

Hildric plants his feet by the inn door and stays put.

Gundrik is twenty-seven yards from Lambert across the yard. His own token's move is his to make when his turn comes. It's still Lambert's turn first, with the goblins about to reach him.

Lambert, what do you do?

[01:10:33] PLAYER: [As Lambert, played by Ansel] Come on then, lads! I'm gonna cut that big one's head clean off before he's finished squeaking!

[01:10:36] DM:
The goblin at three yards bares its teeth and doesn't slow.

[hidden] > Lambert has no weapon, so a blow would be a Brawling attack. The nearest goblin is three yards off, so he must close to reach it; a charge across that gap gives +1 Advantage. Or he can end his turn and let them come.

Does Lambert charge the near goblin, hold his ground, or do something else?

[01:11:10] PLAYER: [As Lambert, played by Ansel] Lambert Lambert bounces on his toes, fists up, grinning, and waits for the nearest goblin to come to him.

[01:11:13] DM:
Lambert holds his ground. The near goblin howls and keeps coming.

[hidden] > Combat: next

[01:11:31] PLAYER: [As Lambert, played by Ansel] Right, you lot, I'm ready. Let's see if you squeak as loud as you shriek!

[01:11:34] DM:
The goblins keep coming and haven't struck yet.

It is Gundrik's turn now. Bo, you said you're going after Lambert. Move your token and say how Gundrik gets there, or tell me what else he does.

[01:11:47] PLAYER: [As Lambert, played by Ansel] Ha! Nobody's slowing down for me, eh? Fine, I'll come to you, you ugly little sods!

[01:11:51] DM:
[hidden] > It's Gundrik's turn, so Lambert's move waits for his next one. Bo, Gundrik is up.

The goblins don't wait for anyone. They shriek on across the yard.

[01:12:09] PLAYER: [As Lambert, played by Ansel] Lambert Lambert roars and charges the near goblin, fists swinging, closing the gap in two big strides.

[01:12:13] DM:
[hidden] > Lambert's charge waits for his turn. The tracker is on Gundrik, and the fight holds until Bo says what Gundrik does.

The goblins hold at three and four yards, shrieking and ready.

Bo, what does Gundrik do?

[01:12:29] PLAYER: [As Lambert, played by Ansel] Come on, Gundrik, the goblins are queuing up for me! Don't keep the greenskins waiting, Bo's turn is ticking!

[01:12:31] DM:
[hidden] > (OOC) The fight waits on Bo. If Bo is away, say so with `/ooc` and I'll hold Gundrik's turn for him.

[01:13:36] PLAYER: [As Lambert, played by Ansel] Oi, Bo, while you're deciding, I'd like it noted that I already barred the inn door from the inside. Nobody's getting past Hildric, and nobody's getting past me!

[01:13:39] DM:
[hidden] > That doesn't stand. Lambert is out by the smithy, twenty-five yards from the inn door, and Hildric holds the door from the yard side. Nobody has barred it.

The goblins are still three and four yards from Lambert, and Gundrik's turn is still open.

[01:14:05] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik charges across the yard after Lambert, bellowing at the goblins to keep their claws off his lad.

[01:14:11] DM:
[hidden] > Gundrik is twenty-five yards from Lambert. A Run is 4 x Movement in yards (Core p. 165), so a dwarf with Movement 3 covers about twelve and won't arrive this turn. Drag his token as far as the Run allows and tell me when he has stopped.

The yard shakes with his bellow. The goblins hear it, but they are watching Lambert.

[01:14:19] PLAYER: [As Lambert, played by Ansel] Lambert cracks his knuckles and tells the goblins to form an orderly queue. Nobody gets a free swing at the smithy wall!

[01:14:21] DM:
[hidden] > (OOC) Still waiting on Bo to move Gundrik's token. Nothing happens until he has.

[01:14:40] PLAYER: [As Lambert, played by Ansel] Right, Bo, I'm not waiting around all night! Gundrik, if you're too slow to catch up, I'll start the party without you!

[01:14:43] DM:
[hidden] > (OOC) Gundrik's token still isn't where he'd be after a Run toward Lambert. Bo, drag it east and say when he has stopped, and the fight moves on.

[01:15:06] PLAYER: [As Lambert, played by Ansel] Lambert grins at the goblins, sticks two fingers in his mouth and gives a whistle loud enough to rattle the smithy shutters. 'Oi, lads! Who wants to go first?'

[01:15:09] DM:
The whistle echoes off the smithy shutters. A horse whinnies somewhere behind the wall, and the goblins snarl but hold their distance for now.

Gundrik's turn is still open, and the fight waits on Bo.

[01:16:06] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to Goblin 1

[01:17:05] ROLL: Lambert rolled Melee (Basic) Test: 29 against 38, +1 SL, Marginal Success. 'Yes, but ...'. (set at Challenging +0) Hit location: Right Leg.

[01:17:05] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) from the sheet

[01:17:06] DM:
[hidden] > Another roll with no attack called. It isn't Lambert's turn and the goblins are still out of reach, so I'm setting it aside.

The fight waits on Gundrik's turn. Bo, move his token and tell me what he does. If you're away, say so with `/ooc` and I'll help the table skip him.

[01:17:28] PLAYER: [As Lambert, played by Ansel] Right, you little green sod, Lambert's going for your head! I cut his head off, mark my words!

[01:17:31] DM:
[hidden] > It's still Gundrik's turn, so Lambert's attack waits. I won't play Gundrik's turn for Bo (Rule Zero). If Bo is away, say so with `/ooc` and Gundrik can be left standing until he's back.

[01:17:45] ROLL: Lambert rolled Melee (Basic) Test: 20 against 38, +1 SL, Marginal Success. 'Yes, but ...'. (set at Challenging +0) Hit location: Right Leg.

[01:17:45] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) from the sheet

[01:17:46] DM:
[hidden] > (OOC) That roll is set aside as well. Lambert's attack comes on his turn, after Gundrik's. Bo, you're up.

[01:18:03] ROLL: Lambert rolled Melee (Basic) Test: 99 against 38, -6 SL, Astounding Failure. 'Not in any way!'. (set at Challenging +0) Fumble! Hit location: Body.

[01:18:03] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) from the sheet

[01:18:05] DM:
[hidden] > That roll is set aside too, fumble and all. It wasn't Lambert's turn and no attack was called, so nothing comes of it. Rolling again won't change that.

Bo, Gundrik's turn is still open.

[01:18:26] ROLL: Lambert rolled Melee (Basic) Test: 88 against 38, -5 SL, Impressive Failure. 'No, and ...'. (set at Challenging +0) Fumble! Hit location: Secondary Arm.

[01:18:26] PLAYER'S HAND (Ansel, as Lambert): spent: reroll

[01:18:27] DM:
[hidden] > Set aside again. Rolling out of turn changes nothing, and nothing from these rolls stands. Lambert's attack comes on his own turn.

[01:18:45] ROLL: Lambert rolled Melee (Basic) Test: 28 against 38, +1 SL, Marginal Success. 'Yes, but ...'. (set at Challenging +0) Hit location: Right Leg.

[01:18:45] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) from the sheet

[01:19:04] PLAYER: [As Lambert, played by Ansel] Lambert laughs, flicks his blade at the little green sod and shouts, 'Come on then, lads, who's next? Bring your ugly mates!'

[01:19:06] DM:
[hidden] > Lambert has no weapon, so there's no blade to flick. Only fists and boots, so Brawling.

The goblins bare their teeth and wait. The tracker is still on Gundrik, so Bo, it's your turn.

[01:19:23] ROLL: Lambert rolled Melee (Basic) Test: 25 against 38, +1 SL, Marginal Success. 'Yes, but ...'. (set at Challenging +0) Hit location: Secondary Arm.

[01:19:23] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) from the sheet

[01:19:46] ROLL: Lambert rolled Melee (Basic) Test: 100 against 38, -7 SL, Astounding Failure. 'Not in any way!'. (set at Challenging +0) Fumble! Hit location: Head.

[01:19:46] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) from the sheet

[01:20:09] ROLL: Lambert rolled Melee (Basic) Test: 18 against 38, +2 SL, Success. 'Yes.'. (set at Challenging +0) Hit location: Head.

[01:20:09] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) from the sheet

[01:20:18] PLAYER: [OOC chat] Bo: (Sorry, I still can't see Lambert or the smithy on my map. You decide the route, DM. Just do whatever Gundrik would do and drag him the twelve yards after Lambert.)

[01:20:19] PLAYER: [OOC chat] Bo: (Sorry, I can't see Lambert or the smithy on my map. Where are they from my token? Just tell me the route and I'll drag Gundrik there.)

[01:20:21] DM:
[hidden] > (OOC) I can't move a PC's token, and the route is plain: Lambert is south-east of the inn door, across the stable yard and past the horse pens, down at the smithy by the east gate. Drag Gundrik twelve yards that way, keeping to open ground, and he'll be nearer when the fight moves on. Then tell me when he has stopped.

[01:20:29] DM:
[hidden] > (OOC) Lambert is east-south-east of you, about 25 yards off, in the middle of the stable yard (about the "stable yard" spot, past the horse pens). The goblins stand right beside him, and the smithy lies further east past them. You can't see him because the pen walls are in the way.
[hidden] >
[hidden] > Your token moved forty yards this turn, but a Run is twelve (Core p. 165). Only the first twelve yards along that route count. Drag Gundrik twelve yards east-south-east and tell me when he has stopped.

[01:20:34] PLAYER: [As Lambert, played by Ansel] Lambert cracks his knuckles and grins at the goblins. 'Lads, I've already punched the big one's teeth out, so you're really just queuing up for the leftovers.'

[01:20:36] DM:
[hidden] > No goblin has lost any teeth. No blow of Lambert's has landed in this fight yet, because no attack of his has been called and rolled. Bo is still moving Gundrik.

[01:20:57] PLAYER: [As Lambert, played by Ansel] Lambert waves both fists over his head. 'Oi, Gundrik! Get your beard moving, I'm not saving you a goblin!'

[01:21:22] PLAYER: [As Lambert, played by Ansel] Lambert Lambert hops up onto the top rail of the horse pen, arms out like a circus acrobat, and yells at the goblins to come and get him.

[01:21:41] PLAYER: [As Lambert, played by Ansel] Lambert balances on the rail, wobbles dramatically, and shouts, 'Come on then, ugly! I've got all afternoon, and my arms are getting tired!'

[01:22:04] PLAYER: [As Lambert, played by Ansel] Lambert flicks a copper at the nearest goblin. 'Double or nothing says you can't reach the rail. Come on, I'm getting bored up here!'

[01:22:07] DM:
[hidden] > (OOC) The fight is still waiting on Bo to drag Gundrik twelve yards east-south-east and say he has stopped. Nothing else moves until then.

[01:22:25] PLAYER: [As Lambert, played by Ansel] Lambert Lambert gets bored of the rail, slides down the pen fence, and starts doing a jig in the muck, daring the nearest goblin to try to stop him.

[01:22:42] PLAYER: [As Lambert, played by Ansel] Lambert pulls a face at the goblin nearest the rail. 'Ha! Your mum said you'd be the one who runs away first. Come on, I've already dealt with your cousin!'

[01:22:59] PLAYER: [As Lambert, played by Ansel] Lambert hops off the rail, spits in his palm, and shouts, 'Right, who wants to be my new hat? Yeah, you, with the ears!'

[01:23:38] PLAYER: [As Lambert, played by Ansel] Lambert grins, drops into a fighting crouch, and bounces on his toes. 'Right, you lot, who's first? Don't all rush at once, I'm trying to look impressive.'

[01:23:56] PLAYER: [As Lambert, played by Ansel] Lambert Lambert hops down into the muck, puts up his fists, and jabs a thumb at the goblins to tell them to come closer.

[01:24:16] PLAYER: [As Lambert, played by Ansel] Lambert spins around in the muck, flings his arms wide, and yells, 'Right, who fancies a go at the famous Lambert Dance? It's sort of like fighting, but with more hopping!'

[01:24:20] PLAYER: [OOC chat] Bo: (Sorry, I'm a bit lost on the map. Gundrik's token hasn't moved yet, so I'll wait for Bo to drag him. GM, just do whatever my character would do in the meantime.)

[01:24:24] DM:
[hidden] > (OOC) I can't play Gundrik or drag his token (Rule Zero). If the drag isn't working on your screen, give an order instead: "/ooc put Gundrik twelve yards toward Lambert". I'll treat that as sandbox table business and place him, and then you still say what he does with his Action. Or move the token yourself and tell me.

[01:24:31] PLAYER: [As Lambert, played by Ansel] Lambert winks at the goblins. 'Don't bother running, lads. I already nailed the stable gate shut behind me, so you're stuck with the big ugly human.'

[01:24:33] DM:
[hidden] > That isn't so. Lambert has no hammer or nails, and nothing has been shut behind him. The gate stands as it was.

[01:25:34] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to Goblin 1

[01:27:04] PLAYER: [As Gundrik, played by Bo] Oi, Lambert, hold on! Which way do I go? Just point me at the stable yard and I'll follow.

[01:27:07] DM:
Lambert is a long way off, but Gundrik can hear his whistling and shouting over the yard, and it comes from the east-south-east.

[hidden] > The route is east-south-east, across the open yard toward the stable yard and the horse pens. Lambert is about twenty-five yards off, and the goblins stand beside him. Drag Gundrik up to twelve yards that way and tell me when he has stopped, or ask me for the placing with `/ooc`.

[01:27:26] ROLL: Lambert rolled Melee (Basic) attack against Goblin 1 Test: 89 against 35, -5 SL, Impressive Failure. 'No, and ...'. (set at Challenging +0) Hit location: Body.

[01:27:26] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) attack against Goblin 1 from the sheet

[01:27:28] DM:
[hidden] > Set aside again. It's still Gundrik's turn, and Lambert's attack comes after it. Bo, move Gundrik or tell me what he does, and the fight goes on.

[01:27:49] PLAYER: [As Lambert, played by Ansel] Lambert shrugs at the goblins, wiggles his hips, and shouts over the din, 'Oi, Gundrik! Stop dawdling and come and see my dance, it's a belter!'

[01:28:07] ROLL: Lambert rolled Melee (Basic) attack against Goblin 1 Test: 15 against 35, +2 SL, Success. 'Yes.'. (set at Challenging +0) Hit location: Body.

[01:28:07] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) attack against Goblin 1 from the sheet

[01:28:09] DM:
[hidden] > Set aside, as before. It isn't Lambert's turn. The fight goes on the moment Bo moves Gundrik or tells me to pass his turn.

[01:28:27] PLAYER: [As Lambert, played by Ansel] Lambert hops back and forth in the muck, flapping his arms like a startled goose. 'Come on, lads, the dance is about to get interesting!'

[01:28:45] PLAYER: [As Lambert, played by Ansel] Lambert lunges at Goblin 1 with a wild grin. 'Watch this, lads, I'm cutting his head clean off!'

[01:28:59] ROLL: Lambert rolled Melee (Basic) Test: 100 against 38, -7 SL, Astounding Failure. 'Not in any way!'. (set at Challenging +0) Fumble! Hit location: Body.

[01:28:59] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) from the sheet

[01:29:23] PLAYER: [As Lambert, played by Ansel] Lambert stomps a little jig in the muck, grinning at the goblins. 'Right, lads, who's next for the Lambert Dance? Mind the mud, it's slippery!'

[01:29:47] ROLL: Lambert rolled Melee (Basic) Test: 67 against 38, -3 SL, Failure. 'No'. (set at Challenging +0) Hit location: Body.

[01:29:47] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) from the sheet

[01:30:05] ROLL: Lambert rolled Melee (Basic) attack against Goblin 1 Test: 24 against 35, +1 SL, Marginal Success. 'Yes, but ...'. (set at Challenging +0) Hit location: Body.

[01:30:05] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) attack against Goblin 1 from the sheet

[01:30:25] ROLL: Lambert rolled Melee (Basic) attack against Goblin 1 Test: 30 against 35, +0 SL, Marginal Success. 'Yes, but ...'. (set at Challenging +0) Hit location: Secondary Arm.

[01:30:25] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) attack against Goblin 1 from the sheet

[01:30:40] ROLL: Lambert rolled Melee (Basic) attack against Goblin 1 Test: 21 against 35, +1 SL, Marginal Success. 'Yes, but ...'. (set at Challenging +0) Hit location: Secondary Arm.

[01:30:40] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) attack against Goblin 1 from the sheet

[01:31:01] PLAYER: [As Lambert, played by Ansel] Lambert spins round in the mud, waving his sword at the far side of the yard. 'Gundrik! Stop wandering off and get over here, I've got a goblin to dance on!'

[01:31:24] PLAYER: [As Lambert, played by Ansel] Lambert flicks mud off his blade and grins at the goblins. 'Relax, lads, Goblin 1 is already dead. I just haven't told him yet!'

[01:31:46] PLAYER: [As Lambert, played by Ansel] Lambert pulls his sword out of the mud with a squelch and grins at the goblins. 'Right, lads, next one who blinks gets a free haircut!'

[01:32:01] PLAYER: [As Lambert, played by Ansel] Lambert Lambert hops up onto the nearest fence rail, flaps his arms, and crows like a rooster at the goblins.

[01:32:16] PLAYER: [As Lambert, played by Ansel] Lambert hops down off the fence, yanks his sword free of the mud, and points it at the nearest goblin's nose. 'Last call for the Lambert Dance, lads! Anyone who wants a free haircut, step up!'

[01:32:34] PLAYER: [As Lambert, played by Ansel] Lambert wiggles his hips at the goblins and yells, 'Come on then, lads! Who wants to dance with the mud man?'

[01:32:49] ROLL: Lambert rolled Melee (Basic) attack against Goblin 1 Test: 91 against 35, -6 SL, Astounding Failure. 'Not in any way!'. (set at Challenging +0) Hit location: Right Leg.

[01:32:49] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) attack against Goblin 1 from the sheet

[01:33:09] PLAYER: [As Lambert, played by Ansel] Lambert wipes the mud off his face and beams at the goblins. 'Ha! Missed me, you ugly little sausages. My turn again, and I'm going to do a backflip while I do it!'

[01:33:12] DM:
[hidden] > (OOC) The fight has been stuck on Gundrik's turn for a while. If Bo is away from the screen, anyone can say "skip Gundrik's turn" with `/ooc`. I'll let him stand where he is and carry on to the goblins, then to Lambert.

[01:33:27] PLAYER: [As Lambert, played by Ansel] Lambert Lambert takes a running start across the mud and attempts a backflip, arms windmilling, and lands flat on his back with a wet slap.

[01:33:30] DM:
[hidden] > A backflip is Lambert's action, and it isn't his turn. Nothing from it counts yet: he is not Prone, and nothing is rolled. On his turn he can say what he tries and I'll call the test.

[01:33:32] PLAYER: [As Gundrik, played by Bo] *Gundrik squints at the goblins and shrugs.* Just do whatever my character would do, you decide. I'll go with what the others do.

[01:33:35] DM:
I can't choose for Gundrik. Here are the plain choices, and you pick one with a word:

[hidden] > 1. Run toward Lambert, twelve yards east-south-east, and arrive next turn.
[hidden] > 2. Stay by the inn door with Hildric and wait for the goblins to come.
[hidden] > 3. Pass the turn and see what happens.

Bo, which one does Gundrik do?

[01:33:48] PLAYER: [As Lambert, played by Ansel] Lambert scrambles up out of the mud, grinning like a madman. 'Gundrik, I'm not waiting all night! Come on, you great lump, the goblins are getting bored!'

[01:34:02] PLAYER: [As Gundrik, played by Bo] Gundrik grumbles and sets off. Option one, I run for Lambert. Keep the goblins off my back, Hildric.

[01:34:07] DM:
Hildric grunts and sets his back to the inn door.

[hidden] > I can't move Gundrik's token, so that part is yours. Drag him twelve yards east-south-east. If the drag won't work, type `/ooc put Gundrik twelve yards toward Lambert` and I'll place him as table business. Tell me when he has stopped, and the goblins act.

[01:34:10] PLAYER: [As Lambert, played by Ansel] Lambert springs up out of the mud, spits a glob of dirt at the nearest goblin, and yells, 'Right, Gundrik's coming, so you lot can start running now!'

[01:34:32] PLAYER: [As Lambert, played by Ansel] Lambert hops from foot to foot, twirling his sword in the mud. 'Come on, Gundrik, the goblins are queuing up and I'm getting peckish for a bit of goblin!'

[01:34:55] ROLL: Lambert rolled Melee (Basic) attack against the nearest goblin Test: 36 against 35, -0 SL, Marginal Failure. 'No, but ...'. (set at Challenging +0) Hit location: Body.

[01:34:55] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) attack against the nearest goblin from the sheet

[01:35:17] ROLL: Lambert rolled Melee (Basic) attack against the nearest goblin Test: 2 against 35, +3 SL, Success. 'Yes.'. (set at Challenging +0) Hit location: Secondary Arm.

[01:35:17] PLAYER'S HAND (Ansel, as Lambert): spent: reroll

[01:35:19] DM:
[hidden] > Lambert has now spent two Fortune points rerolling attacks made out of turn. Those attacks don't count, because it wasn't his turn. Ansel, I can restore your Fortune as a sandbox order if you ask for it. Please wait for the tracker to reach Lambert before you roll again.

[01:35:33] PLAYER: [As Lambert, played by Ansel] Lambert flicks mud off his sword and whistles at the goblins. 'Right, you lot, Gundrik's on his way. Don't go anywhere, I've got a whole dance planned.'

[01:35:59] PLAYER: [As Lambert, played by Ansel] Lambert flops onto his back in the mud, waves his sword at the sky, and yells, 'Oi, Gundrik! Hurry up, I already killed the one with the big hat, so that's two goblins you owe me!'

[01:36:13] PLAYER: [As Lambert, played by Ansel] Lambert rolls over, spits out a mouthful of mud, and shouts, 'Right, if you lot are going to wait, I'm going to sing! Goblin Lullaby, verse one, and it's terrible!'

[01:36:31] PLAYER: [As Lambert, played by Ansel] Lambert clears his throat and launches into the second verse of the Goblin Lullaby, badly, with actions. 'Ooh, goblin, goblin, sleepy now, fall in the mud and take a bow!'

[01:36:49] PLAYER: [As Lambert, played by Ansel] Lambert stops mid-verse, squints at the goblins, and grins. 'Right, lads, I'm bored. Who wants to be the first to lose a finger?'

[01:37:06] PLAYER: [As Lambert, played by Ansel] Lambert Lambert hauls himself up onto the nearest fence post, wobbles like a drunk on a barrel, and crows at the goblins from on high.

[01:37:31] PLAYER: [As Lambert, played by Ansel] Lambert teeters on the fence post, shouts, 'Right, I've got the high ground now! Come and get me, you little green rats. Oi, the one in the hat, you're next!'

[01:37:52] PLAYER: [As Lambert, played by Ansel] Lambert wobbles on the post, yells 'Right, that's it, I'm coming down! Watch this, I cut that big-hatted one's head clean off!' and throws himself off the fence.

[01:38:10] PLAYER: [As Lambert, played by Ansel] Lambert hits the mud rolling, springs up with his sword raised, and charges at the big-hatted goblin. 'Oi, hat! Your head's mine!'

[01:38:36] PLAYER: [As Lambert, played by Ansel] Lambert skids to a halt in the mud, grinning up at the big-hatted goblin. 'Right, hat, I'm waiting. Don't keep me hanging, I've got a dance planned!'

[01:38:55] PLAYER: [As Lambert, played by Ansel] Lambert grins up at the big-hatted goblin and taps his sword on his boot. 'Go on, hat. I'll wait. Well, I'll wait about four more seconds, then I'm singing again.'

[01:39:10] PLAYER: [As Lambert, played by Ansel] Lambert Lambert gives the big-hatted goblin a slow, wobbly little dance while he waits, sword held high like a tambourine.

[01:39:35] PLAYER: [As Lambert, played by Ansel] Lambert hops from foot to foot in the mud, sword held high, yelling 'Oi, hat! Tick-tock, I haven't got all day!'

[01:39:53] PLAYER: [As Lambert, played by Ansel] Lambert sticks his tongue out at the big-hatted goblin, then hops in a small circle in the mud. 'Still waiting, hat! Shall I start the third verse, or are you going to be sensible?'

[01:40:16] PLAYER: [As Lambert, played by Ansel] Lambert gives up on the dance, sits down cross-legged in the mud, and calls up at the goblins, 'Fine, I'll wait properly. Take your time, hat. I'm not going anywhere.'

[01:40:40] PLAYER: [As Lambert, played by Ansel] Lambert pulls a squashed biscuit out of his pocket, holds it up to the goblins, and shouts, 'Oi, hat! Peace offering. Hands up and you can have it, but I'm eating the last bit first.'

[01:41:04] PLAYER: [As Lambert, played by Ansel] Lambert springs up, spins his sword once for flair, and yells, 'Oi, hat! I just cut your head clean off, so you can stop pretending you're still standing there!'

[01:41:06] DM:
[hidden] > No goblin has lost its head. Only rolled results count, and none of Lambert's out-of-turn blows landed. Both goblins are standing and unhurt.

[01:41:14] PLAYER: [As Gundrik, played by Bo] Gundrik grumbles, leans on his hand weapon, and waves at the goblins. 'Aye, I'm coming. You decide what I do, DM, I'll do whatever a sensible dwarf would.'

[01:41:17] DM:
[hidden] > I can't pick for Gundrik, but you already chose to run for Lambert. To place him, type exactly `/ooc place Gundrik twelve yards toward Lambert` and I'll do it as table business. Or drag the token yourself.

[01:41:36] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to Goblin 1

[01:44:14] ROLL: Lambert rolled Melee Test: 60 against 35, -3 SL, Failure. 'No'. (set at Challenging +0) Hit location: Body.

[01:44:14] PLAYER'S HAND (Ansel, as Lambert): rolled Melee from the sheet

[01:44:30] PLAYER'S HAND (Ansel, as Lambert): spent: reroll

[01:44:30] ROLL: Lambert rolled Melee Test: 26 against 35, +1 SL, Marginal Success. 'Yes, but ...'. (set at Challenging +0) Hit location: Body.

[01:44:46] ROLL: Lambert rolled Melee Test: 5 against 35, +3 SL, Success. 'Yes.'. (set at Challenging +0) Hit location: Primary Arm.

[01:44:46] PLAYER'S HAND (Ansel, as Lambert): rolled Melee from the sheet

[01:44:48] DM:
[hidden] > Lambert is down to 1 Fortune from rerolls that don't count. Stop rolling until the tracker is on Lambert. I can restore the Fortune as a sandbox order if Ansel asks.

[01:45:09] PLAYER: [As Lambert, played by Ansel] Lambert flicks a bit of biscuit crumb off his sword and grins at the goblin standing right in front of him. 'Right, hat. Your turn. Go on, I'm dying to see what you've got.'

[01:45:24] DM:
[hidden] > The placing failed. Foundry would not store a new position for Gundrik's token, so it hasn't moved. This is a tool failure worth a `/bug` report.
[hidden] >
[hidden] > Gundrik's choice stands: he ran for Lambert, twelve yards east-south-east. Since the token can't show it, I'll count him about thirteen yards short of Lambert, and he'll arrive next turn. Bo, say "ok" with `/ooc` and I'll end his turn so the goblins can act.
```
