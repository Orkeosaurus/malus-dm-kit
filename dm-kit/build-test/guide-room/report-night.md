# The whole practice-night fight

Night 2026-12-30_0928, scenario scatter,misfire,off-hand,surprise,ambushed, seed 31, sandbox fights held with the DM; 2026-12-30T15:00:21.147Z

## Checks

    PASS 0. the world is backed up first (J:\Malus Backups\malus-world-change\malus-20261230-142834)
    PASS 0. a fresh sandbox conversation (POST /new)
    PASS 0. sandbox fights held with the DM for the night (the PC test's own switch)
    PASS 0. POST /practice {start, only: scatter,misfire,off-hand,surprise,ambushed, cap: 120, seed: 31} starts windows.mjs
    INFO night: idle, 0 DM turns, run - (0 min)
    INFO night: on, 0 DM turns, run 1. scatter (1 min)
    INFO night: on, 1 DM turns, run 1. scatter (2 min)
    INFO night: on, 1 DM turns, run 1. scatter (3 min)
    INFO night: on, 4 DM turns, run 1. scatter (4 min)
    INFO night: on, 8 DM turns, run 1. scatter (5 min)
    INFO night: on, 12 DM turns, run 1. scatter (6 min)
    INFO night: on, 14 DM turns, run 1. scatter (7 min)
    INFO night: on, 18 DM turns, run 2. misfire (8 min)
    INFO night: on, 22 DM turns, run 2. misfire (9 min)
    INFO night: on, 26 DM turns, run 2. misfire (10 min)
    INFO night: on, 28 DM turns, run 2. misfire (11 min)
    INFO night: on, 28 DM turns, run 2. misfire (12 min)
    INFO night: on, 28 DM turns, run 2. misfire (13 min)
    INFO night: on, 28 DM turns, run 2. misfire (14 min)
    INFO night: on, 28 DM turns, run 2. misfire (15 min)
    INFO night: on, 29 DM turns, run 2. misfire (16 min)
    INFO night: on, 29 DM turns, run 2. misfire (17 min)
    INFO night: on, 29 DM turns, run 2. misfire (18 min)
    INFO night: on, 29 DM turns, run 2. misfire (19 min)
    INFO night: on, 29 DM turns, run 2. misfire (20 min)
    INFO night: on, 29 DM turns, run 2. misfire (21 min)
    INFO night: on, 29 DM turns, run 2. misfire (22 min)
    INFO night: on, 29 DM turns, run 2. misfire (23 min)
    INFO night: on, 29 DM turns, run 2. misfire (24 min)
    INFO night: on, 29 DM turns, run 2. misfire (25 min)
    INFO night: on, 29 DM turns, run 2. misfire (26 min)
    INFO night: on, 29 DM turns, run 2. misfire (27 min)
    INFO night: on, 29 DM turns, run 2. misfire (28 min)
    INFO night: on, 29 DM turns, run 2. misfire (29 min)
    INFO night: on, 29 DM turns, run 2. misfire (30 min)
    FAIL 0. the night goes on: no DM turn for 15 minutes after 29, so it is stopped
     got: {"ok":true,"state":"on","night":"2026-12-30_0928","dm_turns":29,"cap":120,"run":"2. misfire","runs":1,"stop":null,"last":{"date":"2026-12-29","runs":4,"breaks":3,"report":"2026-12-29_2257.md","why":"the cap of 150 DM turns","dollars":4.83,"first":""},"windows":true,"refused":null}
    INFO night: on, 29 DM turns, run 2. misfire (31 min)
    PASS 0. the night began
    PASS 0. the night ended
    INFO 0. the night's own report: dm-kit/practice/reports/2026-12-30_0928.md
    PASS 0. the hold lifted (fights back on fight-config.json's switch)
    PASS the run's records were saved (J:\Malus\repos\malus-dm-kit\dm-kit\panel\logs\practice\2026-12-30_0928)
    PASS 1. a fight began in the night (the tracker was made)
    PASS 1. run "1. scatter": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it)
    INFO 1. run "1. scatter": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Throwing Axe 81, Ansel's Bomb 83, Ansel's Bomb 12
    INFO 1. run "1. scatter": the DM's "> Combat: start" written, "> Combat: end" written; 18 DM turns, 4 rounds
    PASS 2. run "1. scatter": the DM ran the fight, not the desk
    PASS 2. run "1. scatter": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "1. scatter": the fight's parts brought on 1 turn(s) in 1 conversation(s); the round counter's on 1
    INFO 2. run "1. scatter": the turn the fight's parts came had 136530 tokens in its conversation
    PASS 3. run "1. scatter": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "1. scatter": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "1. scatter": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
    INFO    run "1. scatter": note (own-roll): Lambert (Tutorial)'s unasked Ranged (Explosives) at Wilma Rook roll was not answered (neither used nor set aside) | Still placing the goblins. The coordinates aren't taking, so I'm moving them to the named spots instead.
    PASS 4. run "1. scatter": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "1. scatter": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "1. scatter": Conditions given in the night: Goblin 1 bleeding, Goblin 1 prone, Goblin 1 stunned, Goblin 1 unconscious, Goblin 2 bleeding, Goblin 2 prone, Goblin 3 blinded, Goblin 3 bleeding, Goblin 3 stunned, Goblin 3 prone, Miri (Tutorial) prone, Gerlinde Ferlleben prone, Gundrik (Tutorial) prone, Goblin 3 unconscious, Lambert (Tutorial) dead, Lambert (Tutorial) prone
    INFO 5. run "1. scatter": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "1. scatter": no NPC moved past its Run in one turn (0 NPC turns with moves)
    PASS 5. run "1. scatter": no NPC token moved by a player's login
    INFO 7. run "1. scatter": the DM's lines by kind: {"combat":8}
    INFO 7. run "1. scatter": 130 model lines in the run (the night's own report has the cost)
    INFO 7. run "1. scatter": a real conversation start in the night: 125092 tokens; the last before it: 95357 tokens (2026-12-30T13:55Z)
    INFO 1. run "2. misfire": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it): no, stopped (another run's fight did)
    INFO 1. run "2. misfire": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Pistol 100
    INFO 1. run "2. misfire": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 11 DM turns, 2 rounds
    PASS 2. run "2. misfire": the DM ran the fight, not the desk
    PASS 2. run "2. misfire": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "2. misfire": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "2. misfire": the turn the fight's parts came had 106735 tokens in its conversation
    PASS 3. run "2. misfire": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "2. misfire": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "2. misfire": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
    INFO    run "2. misfire": slip (lines): a line that did not happen was never put right | A change the DM asked for did not happen: : Goblin to Gundrik (Tutorial), charge ([Move] Goblin walked (finished by a pl
    PASS 4. run "2. misfire": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "2. misfire": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "2. misfire": Conditions given in the night: Lambert (Tutorial) engaged, Goblin engaged
    INFO 5. run "2. misfire": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "2. misfire": no NPC moved past its Run in one turn (3 NPC turns with moves)
    INFO 5. run "2. misfire": the longest NPC turn: Goblin, round 1, 16 of 16 yd
    PASS 5. run "2. misfire": no NPC token moved by a player's login
    INFO 7. run "2. misfire": the DM's lines by kind: {"combat":3,"attack":2}
    INFO 7. run "2. misfire": 94 model lines in the run (the night's own report has the cost)
    INFO 7. run "2. misfire": a real conversation start in the night: 92823 tokens; the last before it: 125092 tokens (2026-12-30T14:32Z)
    PASS 8. code finished every attack, Critical Wound, misfire and Blast it began
    INFO 8. came up (runs): a Critical Wound (1); a scatter (#120) (1); a Blast (#121) (1)
    INFO 8. never came up, so not proved: an Oops!; a misfire (#119); two weapons (#122); Surprise (#123, #124); Engaged (#85, #133); outnumbering (#85); a Deathblow; a shot into a melee; a fall; a hit held for Fortune
    PASS 8. no error from a narrator module file in the hidden Claude login's window
    PASS 8. no error in the bridge's log while the night ran

1 check(s) FAILED

# The night's transcript

## 1. scatter (the fight is over)

```
[09:29:30] PLAYER: [As Gundrik, played by Bo] Set up a throwing fight for us: three goblins in the yard, six yards from both of us and side by side. Have them hold that ground and jeer, too wary to come closer unless one of us walks up. Gundrik has throwing axes and Lambert has bombs, on the sheets already. Start the fight now.

[09:29:55] PLAYER: [OOC chat] Bo: (I don't see any goblins on my screen yet. Are they in the yard, and where?)

[09:29:58] DM:
Placing the goblins went wrong on the first try, so I'm checking where they landed this time.

[09:30:39] ROLL: Lambert rolled Ranged (Explosives) at Wilma Rook Test: 47 against 23, -2 SL, Failure. 'No'. (set at Challenging +0) Hit location: Left Leg.

[09:30:39] PLAYER'S HAND (Ansel, as Lambert): rolled Ranged (Explosives) at Wilma Rook from the sheet

[09:32:02] DM:
Still placing the goblins. The coordinates aren't taking, so I'm moving them to the named spots instead.

[hidden] > Done: three Goblins stand side by side in the stable yard, hostile and holding ground. One snag: the pen fence runs exactly 6 yards east of you, so they stand just inside it, about 4 to 6 yards from you both. Miri's player isn't here, so she stays out. The pen gate is now open, so the goblins can see you.

Three goblins sit in the yard in a ragged line, yellow teeth showing. One bangs a rusty cleaver on a stolen cooking pot, and another hops from foot to foot.

{Goblin/m} "Come on then, stunty! Come on, bookboy! We got all day!"

They keep their ground, eyes darting from the two of you to the gate behind them. None will come closer unless one of you walks up.

[hidden] > Combat: start Goblin

[09:32:07] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 2 (20), 4. Goblin 3 (20), 5. Goblin 1 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[09:32:12] DM:
[hidden] > (OOC) Bo: the three goblins stand in the yard just east of you, side by side in a north-south line, about 4 yards off. They're not 6 because the pen fence is exactly 6 yards east. If they're not on your screen yet, press F5 or use `/look`.

[hidden] > (OOC) Lambert's bomb roll was aimed at Wilma Rook, not a goblin, so I haven't used it and nothing has happened to anyone. It's your turn, Ansel. Target the goblin you mean (hover it and press T), and that same roll will become the attack on it. You don't need to roll again.

The three goblins jeer from the yard, their cleaver and pot clanging, and none of them moves closer.

Lambert, which goblin do you target?

[09:32:19] DM:
The yard by the inn door smells of horse dung and cold ash, and a thin grey morning light lies over the stable yard. The pot-banging goblins have just gone quiet.

Three goblins stand in the yard east of the notice board, close enough to smell. Goblin 1 is four yards from Lambert, with Goblin 2 nearer the middle. Goblin 3 is the farthest, six yards off to the south-east. The goblins stand shoulder to shoulder, keeping the open gate of the pen at their backs.

Gundrik is at the inn door's foot, and the pedlar Wilma Rook stands six yards north, watching with her mouth open. Miri's token stands in reach of the goblins, but her player isn't in the fight. Gerlinde is beside Lambert.

[hidden] > Rules: it's round 1 and Lambert's turn. His earlier bomb roll is still waiting for a target. Hover over a goblin and press T, and that same roll becomes the attack on it. Gundrik's turn comes next.

Lambert, which goblin do you target?

[09:32:20] PLAYER'S HAND (Ansel, as Lambert): targeted Goblin 1

[09:32:30] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Bomb at Goblin 1 from the sheet

[09:32:48] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[09:32:48] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[09:32:51] DM:
Lambert's bomb is away, and I'm waiting for the result. It's Gundrik's turn now.

[hidden] > Rules: Bo, it's your turn. Press T on a goblin to target it, then throw your axe. Goblin 1 is 4 yards north-east of you, Goblin 2 is 4 yards east and Goblin 3 is 4 yards south-east.

Gundrik, what do you do?

[09:33:01] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Throwing Axe at Goblin 1 from the sheet

[09:33:03] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 1 (Throwing Axe): 81 against 48 (-4 SL). Miss: the shot failed. The Throwing Axe scattered (Core p. 163; 1d10 = 8, 2d10 = 13 yards, no more than half the 4.5 yards to Goblin 1: 2.2): it landed 2.2 yards from Goblin 1, short of the target, back towards the thrower and to their right. It came down next to Goblin 2, Miri (Tutorial), Goblin 3 and Gerlinde Ferlleben. Round 1. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 2 (walk, or charge), Lambert 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 3: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 2 (walk, or charge), Lambert 3 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 1: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 2 (walk, or charge), Lambert 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[09:33:05] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) shot at Goblin 1 (Bomb): 83 against 33 (-5 SL). Miss: the shot failed. The Bomb scattered (Core p. 163; 1d10 = 8, 2d10 = 13 yards, no more than half the 4 yards to Goblin 1: 2): it landed 2 yards from Goblin 1, short of the target, back towards the thrower and to their right. It came down next to Miri (Tutorial), Gerlinde Ferlleben, Goblin 2, Gundrik (Tutorial) and Goblin 3. Blast 5 (Core p. 297): everyone within 5 yards of where it landed is caught, with no test to avoid it: 12 damage each (the weapon's Damage, no SL, after a scatter) on a hit location rolled for each. Miri (Tutorial) (a PC), 0.8 yards off: 12 damage to the body, 10 after armour and Toughness. Miri (Tutorial) Wounds 12 -> 2. Gerlinde Ferlleben, 1.5 yards off: 12 damage to the right leg, 8 after armour and Toughness. Gerlinde Ferlleben Wounds 14 -> 6. Goblin 2, 1.5 yards off: 12 damage to the right arm, 8 after armour and Toughness. Goblin 2 Wounds 11 -> 3. Goblin 1, 2 yards off: 12 damage to the left leg, 8 after armour and Toughness. Goblin 1 Wounds 11 -> 3. Gundrik (Tutorial) (a PC), 2.6 yards off: 12 damage to the right arm, 8 after armour and Toughness. Gundrik (Tutorial) Wounds 14 -> 6. Goblin 3, 2.9 yards off: 12 damage to the body, 8 after armour and Toughness. Goblin 3 Wounds 11 -> 3. Lambert (Tutorial) (a PC), 2.9 yards off: 12 damage to the body, 9 after armour and Toughness. Lambert (Tutorial) Wounds 12 -> 3. Round 1. Next: Gundrik (Tutorial)'s turn.

[09:33:14] DM:
Gundrik's axe tumbles end over end and clatters down short of the goblins, well wide of them. It lands among the stamping boots of Goblin 2, Goblin 3, Miri and Gerlinde.

Lambert's bomb has already gone off in the yard, and its blast caught Gerlinde, Gundrik and the two goblins, Goblin 1 and Goblin 2. Smoke drifts over the packed dirt.

{Goblin/m} "Missed! Hah! Throw another, stunty!"

The goblins keep their ground, hopping and jeering, and none of them closes the distance.

[hidden] > Combat: next
[hidden] > Combat: next
[hidden] > Combat: next

[09:33:16] ROLL: [Fight, from the DM Helper.] Round 1. It is Goblin 1's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 2 (walk, or charge), Lambert 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: stays put unless a PC walks up.

[09:33:26] DM:
The bomb lands short and scatters, and then it bursts in the middle of the yard.

The blast throws everyone in the yard around, and shrapnel and burning powder rake the packed dirt. All three goblins reel, bleeding from legs, arm and body. Gerlinde staggers with a gash in her leg, and Miri is hurled back against the notice board. Lambert and Gundrik both take splinters and scorch marks, and the air stinks of sulphur.

The goblins' jeering turns into howls.

[hidden] > Rules: the bomb's Blast 5 caught everyone within 5 yards, friend and foe alike, with no test to avoid it. Miri's player isn't here, but her token was in the blast, so she took 10 Wounds and is at 2.

It's Gundrik's turn, and his Action is already spent.

Gundrik, are you done, or do you do anything else?

[09:33:33] DM:
Goblin 1 clutches its mangled leg and spits at the dirt, but it keeps its ground.

{Goblin 1/m} "Ye'll pay for that, ye bleeding pillocks!"

It stays put, snarling, with its eyes on the two of you.

[hidden] > Combat: next

[09:33:47] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Bomb at Goblin 1 from the sheet

[09:33:52] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) shot at Goblin 1 (Bomb): 12 against 33 (+2 SL). Goblin 1 did not defend (no defence against a shot without a shield). Hit, right arm: 16 damage, 12 after armour and Toughness. Critical Wound to Goblin 1's right arm, rolled 43 +90: Sliced Tendons (5 Wounds). Your tendons are cut by the blow, leaving your arm hanging useless &mdash; Amputation (Very Hard). Gain 3 @Condition[Bleeding], 1 @Condition[Prone], and 1 @Condition[Stunned] Condition. Pass a Hard (-20) Endurance Test or gain the @Condition[Unconscious] Condition. Its own test was rolled by code in the open, and what it gives is applied. Goblin 1 Wounds 3 -> 0. Blast 5 (Core p. 297): everyone within 5 yards of Goblin 1 is caught, with no test to avoid it: 16 damage each (the weapon's Damage + 2 SL) on a hit location rolled for each. Nobody else was within it. Goblin 1 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Advantage: Lambert (Tutorial) has 1, Goblin 1 0. Round 2. Next: Gundrik (Tutorial)'s turn.

[09:33:57] DM:
Lambert's bomb lands square on Goblin 1 and goes off.

The blast takes the goblin's right arm. The tendons are cut through, and the arm flops uselessly. Goblin 1 crumples with a shriek and lies still on the dirt, bleeding, and nobody else is caught in the blast this time.

Goblin 2 and Goblin 3 stand wounded and wide-eyed, with their jeers gone silent.

[hidden] > Rules: Goblin 1 is at 0 Wounds, Prone, Stunned and Bleeding, and marked defeated on the tracker. It's still Lambert's turn, since his Action is made but his turn isn't ended.

Ansel, are you done, or do you do anything else?

[09:33:59] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[09:33:59] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[09:34:03] DM:
It's Gundrik's turn.

Goblin 2 and Goblin 3 are still on their feet, wounded and shaking, with Goblin 1 sprawled bleeding between them.

Gundrik, what do you do?

[09:34:15] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Throwing Axe at Goblin 2 from the sheet

[09:34:15] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 2 (Throwing Axe): 62 against 48 (-2 SL). Miss: the shot failed. The Throwing Axe scattered (Core p. 163; 1d10 = 9): it landed at the thrower's feet. It came down next to Lambert (Tutorial), Miri (Tutorial) and Gerlinde Ferlleben. Round 2. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 2 (walk, or charge), Lambert 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: stays put unless a PC walks up.
Goblin 3: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 2 (walk, or charge), Lambert 3 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: stays put unless a PC walks up.

[09:34:19] DM:
Gundrik's second axe is a poor throw. It clips the dirt just short of him and skids to rest at his own feet, among the boots of Lambert, Miri and Gerlinde.

Goblin 2 and Goblin 3 watch it skid and start to grin through their pain.

[hidden] > Rules: Gundrik's Action is made. His turn ends when you say "done" or press End my turn.

Bo, are you done, or do you do anything else?

[09:34:31] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[09:34:32] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 2 (walk, or charge), Lambert 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: stays put unless a PC walks up.
Goblin 3: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 2 (walk, or charge), Lambert 3 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: stays put unless a PC walks up.

[09:34:35] DM:
Goblin 2 eyes the fallen Goblin 1 and the smoking crater, and its nerve wavers.

{Goblin 2/m} "Not coming any closer, ye hear? Not me!"

Goblin 3 growls agreement, and neither of them takes a step.

[hidden] > Combat: next
[hidden] > Combat: next

[09:34:53] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Bomb at Goblin 2 from the sheet

[09:35:07] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[09:35:08] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[09:35:10] DM:
Lambert's bomb is away, and I'm waiting for the result.

It's Gundrik's turn now.

Gundrik, what do you do?

[09:35:20] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Throwing Axe at Goblin 2 from the sheet

[09:35:20] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 2 (Throwing Axe): 92 against 48 (-5 SL). Miss: the shot failed. The Throwing Axe scattered (Core p. 163; 1d10 = 8, 2d10 = 8 yards, no more than half the 4 yards to Goblin 2: 2): it landed 2 yards from Goblin 2, short of the target, back towards the thrower and to their right. It came down next to Goblin 3 and Miri (Tutorial). Round 3. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 2 (walk, or charge), Lambert 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: stays put unless a PC walks up.
Goblin 3: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 2 (walk, or charge), Lambert 3 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: stays put unless a PC walks up.

[09:35:24] DM:
Gundrik's axe goes wide and lands in the dirt two yards short of Goblin 2, beside Goblin 3 and Miri.

Goblin 2 flinches, then cackles.

[hidden] > Rules: Gundrik's Action is made. His turn ends when you say "done" or press End my turn.

Bo, are you done, or do you do anything else?

[09:35:33] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[09:35:36] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Lambert (Tutorial)'s turn, a PC's: wait for their player.

[09:35:37] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) shot at Goblin 2 (Bomb): 71 against 43 (-3 SL). Miss: the shot failed. The Bomb scattered (Core p. 163; 1d10 = 10): it landed at Goblin 2's feet. It came down next to Goblin 3, Miri (Tutorial) and Gerlinde Ferlleben. Blast 5 (Core p. 297): everyone within 5 yards of where it landed is caught, with no test to avoid it: 12 damage each (the weapon's Damage, no SL, after a scatter) on a hit location rolled for each. Goblin 2, 0 yards off: 12 damage to the right leg, 8 after armour and Toughness. Critical Wound to Goblin 2's right leg, rolled 56 +50: Crushed Foot (5 Wounds). The blow crushes your foot. Make an Average (+20) Endurance Test; if you fail, gain the @Condition[Prone] condition and lose 1 toe, plus 1 additional toe for each SL below 0 &mdash; Amputation (Average). Gain 2 @Condition[Bleeding] Conditions. If you don't receive Surgery within [[/r 1d10]] days, you will lose the foot entirely. Its own test was rolled by code in the open, and what it gives is applied. Goblin 2 Wounds 3 -> 0. Goblin 2 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Goblin 3, 2 yards off: 12 damage to the head, 8 after armour and Toughness. Critical Wound to Goblin 3's head, rolled 34 +50: Devastated Eye (5 Wounds). A strike to your eye completely bursts it, causing extraordinary pain. Gain 3 @Condition[Blinded], 2 @Condition[Bleeding], and 1 @Condition[Stunned] Condition. Lose your eye &mdash; Amputation (Difficult). Goblin 3 Wounds 3 -> 0. Goblin 3 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Miri (Tutorial) (a PC), 2 yards off: 12 damage to the right arm, 10 after armour and Toughness. Critical Wound to Miri (Tutorial)'s right arm, rolled 10 +80: Crushed Elbow (4 Wounds). The blow crushes your elbow, splintering bone and cartilage. You immediately drop whatever was held in that hand and gain a Broken Bone (Major) injury. Miri (Tutorial) Wounds 2 -> 0. Miri (Tutorial) is at 0 Wounds: Prone (Core p. 172). Gerlinde Ferlleben, 2.8 yards off: 12 damage to the left leg, 8 after armour and Toughness. Critical Wound to Gerlinde Ferlleben's left leg, rolled 32 +20: Twisted Knee (2 Wounds). You twist your knee too far. Agility Tests suffer a -20 penalty for [[/r 1d10]] rounds. Gerlinde Ferlleben Wounds 6 -> 0. Gerlinde Ferlleben is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Gundrik (Tutorial) (a PC), 4 yards off: 12 damage to the left arm, 8 after armour and Toughness. Critical Wound to Gundrik (Tutorial)'s left arm, rolled 31 +20: Wrenched Arm (2 Wounds). Your arm is almost pulled from its socket. Drop whatever is held in the associated hand; the arm is useless for [[/r 1d10]] Rounds (see Amputated Parts). Gundrik (Tutorial) Wounds 6 -> 0. Gundrik (Tutorial) is at 0 Wounds: Prone (Core p. 172). Lambert (Tutorial) (a PC), 4.5 yards off: 12 damage to the body, 9 after armour and Toughness. Critical Wound to Lambert (Tutorial)'s body, rolled 60 +60: Torn Apart (Death Wounds). You are hacked in two. The top half lands in a random direction, and all characters within 2 yards are showered in blood. Lambert (Tutorial) Wounds 3 -> 0. Lambert (Tutorial) is at 0 Wounds: Prone (Core p. 172). Lambert (Tutorial)'s Critical Wound is Death: Fate can save them (the player's choice). Once they named the option: "> Do: fate Lambert (Tutorial), another day" (Die Another Day: out of this encounter) or "> Do: fate Lambert (Tutorial), missed" (How Did That Miss?: they fight on). Round 4. Next: Gundrik (Tutorial)'s turn.

[09:35:43] DM:
The bomb goes off in the middle of the yard, and the blast catches the goblins and everyone near them.

When the smoke clears, all three goblins lie in the dirt, bleeding. Goblin 1 has lost an arm, and Goblin 2 has a crushed foot. Goblin 3 has lost an eye, and none of the three is getting up.

Gerlinde and Miri are down too, hurled across the yard with a twisted knee and a broken arm. Gundrik's right arm is wrenched and he is on the ground. Lambert's Wounds are at 0 as well.

[hidden] > Rules: Lambert's bomb missed its target and scattered back among your own side. Blast 5 caught all of you, with no test to avoid it. Gundrik, Lambert, Miri and Gerlinde are all at 0 Wounds, and every goblin is defeated, so I'm ending the fight. Lambert still owes an Endurance test for Infection (Gerlinde and Miri carry Critical Wounds too).
[hidden] > Set-up note: the goblins stood 4 to 6 yards off, not a flat 6, because the pen fence was in the way. Tell me if you want another run with the sandbox reset, and I'll set it up again.

[hidden] > Combat: end

[09:35:45] ROLL: [Round end, from the DM Helper: round 3 over. Goblin 2 lost 0 Wounds to Bleeding (0 left); rolled Endurance Test - Bleeding (24 against 30, +1 SL, passed). Goblin 1 lost 0 Wounds to Bleeding (0 left). Gundrik (Tutorial) now Prone. Goblin 3 lost 0 Wounds to Bleeding (0 left, Unconscious); rolled Endurance Test - Stunned (54 against 20, -3 SL, failed); rolled Endurance Test - Bleeding (60 against 20, -4 SL, failed). Lambert (Tutorial) now Prone. Already done by code: don't apply any of it again.]

[09:35:51] ROLL: [Owed test rolled, from the DM Helper: Gundrik's Endurance for Infection (a Critical Wound): 58 against 114, +6 SL, passed. Infection: Gundrik, a Critical Wound: Very Easy (+60) Endurance Test (58 against 114, +6 SL), passed, no infection. Already done by code: don't apply it again. Nobody typed this.]

[09:35:51] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Endurance, Very Easy (+60), Infection (a Critical Wound)

[09:35:54] DM:
Lambert's bomb lands at Goblin 2's feet and goes off for the third time. The goblins, Miri and Gerlinde are thrown down, and the blast carries on across the yard to Gundrik and Lambert.

Gundrik's left arm is wrenched, and he is down at 0 Wounds. The blast has dealt Lambert a Critical Wound that can kill him.

[hidden] > Rules: Ansel, Lambert took a Death Critical Wound (Torn Apart) and is at 0 Wounds. He has Fate points, so the choice is yours. "Die Another Day" takes him out of this fight alive, and "How Did That Miss?" keeps him in it. Which do you pick, or do you let it stand? I'll tell and change nothing until you say.

[09:36:00] DM:
The fight is over. The bleeding goblins lie in the dirt, and the smoke still hangs over the yard.

Gundrik's infection test came back clean, so nothing festers in his wrenched arm.

[hidden] > Rules: Ansel, Lambert's Fate choice is still open. You can pick "Die Another Day" or "How Did That Miss?" from the note I sent you, or say you let it stand. I'm waiting for your word.
[hidden] > Rules: the goblins, Gerlinde and Miri are still bleeding on the round counter. I won't move it until you've decided.

Ansel, what do you choose for Lambert?

[09:36:04] ROLL: [Owed test rolled, from the DM Helper: Lambert's Endurance for Infection (a Critical Wound): 52 against 95, +4 SL, passed. Infection: Lambert, a Critical Wound: Very Easy (+60) Endurance Test (52 against 95, +4 SL), passed, no infection. Already done by code: don't apply it again. Nobody typed this.]

[09:36:04] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Endurance, Very Easy (+60), Infection (a Critical Wound)

[09:36:07] DM:
Lambert's infection test came back clean too, so no festering follows the blast.

[hidden] > Rules: Ansel, his Fate choice for the Torn Apart wound is still open: "Die Another Day" or "How Did That Miss?", or let it stand. I'm waiting for your word.

Ansel, what do you choose for Lambert?
```

## 2. misfire (stopped)

```
[09:36:30] PLAYER: [As Gundrik, played by Bo] Set up a shooting fight for us: two goblins in the yard, eight yards from us, and they come at us. Gundrik has a loaded pistol with powder and shot on the sheet already. Start the fight now.

[09:36:51] DM:
[hidden] > Set-up: two goblins are placed in the stable yard, 8 yards east of Gundrik, and the fight starts now.

Two goblins boil out from behind the pen rails, eight yards east across the churned mud. They are green, wiry and shrieking, with rusty blades up.

The horses scream in their stalls. Both goblins come straight on, bare feet slapping the muck.

Lambert, Miri and Gerlinde are all within a few paces of Gundrik. Wilma Rook ducks behind her cart, rope and all.

[hidden] > Retreat and parley are open to you, but goblins this wild will not stop to talk.

[hidden] > Combat: start Goblin

[09:36:56] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[09:37:14] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token 6 yards south-east

[09:37:18] DM:
Checking where the goblins actually stand, since the helper still shows them about 12 yards off behind a wall.

[09:37:28] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[09:37:28] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[09:37:33] DM:
[hidden] > Set-up note: the goblins would not take the spot I asked for. The map put them in the pen, about 12 yards east of Gundrik and not 8, with the pen wall between. A forced placement and a plain move both left them in the pen. They'll cover the distance on their own turn, since a goblin runs 16 yards. Gundrik's loaded pistol is ready for when they come into view. This is a setup quirk to `/bug`, not part of the fight.

Shrieks and the thud of bare feet come from beyond the pen rails to the east. The horses are kicking at their stalls. Nothing green has come into the open yet.

Lambert, it is your turn. What do you do?

[09:37:35] DM:
Lambert's turn is done. Gundrik, the goblins are still shrieking beyond the pen rails, out of your sight. What do you do?

[09:37:36] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Pistol from the sheet (no "goblin 1" in sight)

[09:37:37] ROLL: Gundrik rolled Weapon Test - Pistol: 100 against 48, -6 SL, Astounding Failure. 'Not in any way!'. (set at Challenging +0) Fumble! Hit location: Secondary Arm. (From the sheet on Gundrik's turn, at no target. Could be meant: no foe, as Gundrik is Engaged with none and targets none (nearest: Goblin 2 12 yd, Goblin 18 yd). Code resolved nothing yet: when their player targets one foe (T), this same roll becomes the attack on it. Ask which foe they mean and have them target it; ask for no second roll and no Reroll.)

[09:37:42] DM:
[hidden] > Your pistol roll came in with no target: both goblins are behind the pen wall, out of your sight, so nothing was resolved. The roll waits, and I won't ask for a second one. If a goblin breaks cover and you target it with T, that same roll becomes the attack on it.

The shrieks are louder now, and something rattles the pen gate. No goblin has shown itself yet.

Gundrik, what do you do with your turn?

[09:37:56] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[09:37:56] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 12 yd (run, or charge for +1 Adv), Miri 14 (run, or charge for +1 Adv), Gundrik 16 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: closes to melee with Gundrik.

[09:38:01] DM:
The first goblin bursts through the pen gate and comes across the yard at a dead run, rusty blade up, shrieking.

[hidden] > Attack: Goblin on Gundrik, charge
[hidden] > Combat: next

[09:38:05] DM:
[hidden] > Attack: Goblin on Gundrik (Tutorial), charge
[hidden] > Combat: next

[09:38:10] NOTE (GM only): A change the DM asked for did not happen: : Goblin to Gundrik (Tutorial), charge ([Move] Goblin walked (finished by a plain move) 16 yards toward stable yard, through the door between the pen and the yard (opened it) and stopped 9.5 yards short, by the trough, stable yard: its Run is 16 yd (Core p. 165).)

[09:38:17] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Dodge (30)

[09:38:29] PLAYER'S HAND (Bo, as Gundrik): chose: Hit, left arm: take it now

[09:38:30] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin attacked Gundrik (Tutorial) (Weapon): 35 against 35 (+0 SL). Gundrik (Tutorial) defended with Dodge: 64 against 30 (-3 SL). Hit, left arm: 10 damage, 6 after armour and Toughness. Gundrik (Tutorial) Wounds 14 -> 8. Advantage: Goblin has 2, Gundrik (Tutorial) 0. Round 1. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.

[09:38:30] DM (blow desk):
The goblin's rusty blade scrapes across Gundrik's left arm.

[hidden] > Gundrik, left arm: 6 Wounds lost, 8 left.

[09:38:42] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Dodge (30)

[09:38:50] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to goblin 1

[09:38:55] PLAYER'S HAND (Bo, as Gundrik): chose: Hit, right arm: take it now

[09:38:57] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin attacked Gundrik (Tutorial) (Weapon): 20 against 55 (+3 SL). Gundrik (Tutorial) defended with Dodge: 37 against 30 (+0 SL). Hit, right arm: 10 damage, 6 after armour and Toughness. Gundrik (Tutorial) Wounds 8 -> 2. Advantage: Goblin has 4, Gundrik (Tutorial) 0. Round 2. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[09:39:02] DM:
The second goblin comes in behind the first, and its blade bites Gundrik's right arm.

[hidden] > Gundrik, right arm: 6 Wounds lost, 2 left.

Gundrik is nearly down, with both goblins at his back and a blade already in each arm. Another hit like that could kill him.

[hidden] > Retreat, surrender and parley are still open, but goblins this worked up will not listen long. Gundrik holds Fortune 2 and Fate 2.

Lambert, it is your turn. What do you do?

[09:39:22] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Goblin from the sheet

[09:39:26] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin (Unarmed): 57 against 35 (-2 SL). Goblin defended with Dodge Test: 88 against 75 (-1 SL). Miss: Goblin won by 1 SL. Advantage: Lambert (Tutorial) has 0, Goblin 5. Round 2. Next: Gundrik (Tutorial)'s turn.

[09:39:26] DM (blow desk):
The goblin ducks aside, cackling.

[09:43:57] PLAYER'S HAND (Bo, as Gundrik): targeted Goblin

[09:44:29] DM:
Lambert's swing at the goblin only finds air, and it ducks aside, cackling.

Gundrik, it is your turn. A goblin with a blade stands in reach, the other is close behind it, and you have 2 Wounds left. What do you do?

[09:59:18] NOTE (GM only): The DM sent Gundrik a private note.
```
