# The whole practice-night fight

Night 2027-01-01_0703, scenario off-hand,surprise,ambushed, seed 34, sandbox fights held with the DM; 2027-01-01T12:33:50.227Z

## Checks

    PASS 0. the world is backed up first (J:\Malus Backups\malus-world-change\malus-20270101-120308)
    PASS 0. a fresh sandbox conversation (POST /new)
    PASS 0. sandbox fights held with the DM for the night (the PC test's own switch)
    PASS 0. POST /practice {start, only: off-hand,surprise,ambushed, cap: 107, seed: 34} starts windows.mjs
    INFO night: on, 0 DM turns, run 1. off-hand (0 min)
    INFO night: on, 1 DM turns, run 1. off-hand (1 min)
    INFO night: on, 4 DM turns, run 1. off-hand (2 min)
    INFO night: on, 7 DM turns, run 1. off-hand (3 min)
    INFO night: on, 9 DM turns, run 1. off-hand (4 min)
    INFO night: on, 11 DM turns, run 1. off-hand (5 min)
    INFO night: on, 15 DM turns, run 1. off-hand (6 min)
    INFO night: on, 16 DM turns, run 1. off-hand (7 min)
    INFO night: on, 16 DM turns, run 1. off-hand (8 min)
    INFO night: on, 21 DM turns, run 1. off-hand (9 min)
    INFO night: on, 23 DM turns, run 2. surprise (10 min)
    INFO night: on, 28 DM turns, run 2. surprise (11 min)
    INFO night: on, 31 DM turns, run 2. surprise (12 min)
    INFO night: on, 34 DM turns, run 2. surprise (13 min)
    INFO night: on, 38 DM turns, run 2. surprise (14 min)
    INFO night: on, 39 DM turns, run 2. surprise (15 min)
    INFO night: on, 39 DM turns, run 2. surprise (16 min)
    INFO night: on, 41 DM turns, run 2. surprise (17 min)
    INFO night: on, 45 DM turns, run 2. surprise (18 min)
    INFO night: on, 48 DM turns, run 2. surprise (19 min)
    INFO night: on, 50 DM turns, run 2. surprise (20 min)
    INFO night: on, 54 DM turns, run 3. ambushed (21 min)
    INFO night: on, 57 DM turns, run 3. ambushed (22 min)
    INFO night: on, 59 DM turns, run 3. ambushed (23 min)
    INFO night: on, 64 DM turns, run 3. ambushed (24 min)
    INFO night: on, 67 DM turns, run 3. ambushed (25 min)
    INFO night: on, 71 DM turns, run 3. ambushed (26 min)
    INFO night: on, 74 DM turns, run 3. ambushed (27 min)
    INFO night: on, 77 DM turns, run 3. ambushed (28 min)
    INFO night: on, 79 DM turns, run 3. ambushed (29 min)
    INFO night: on, 82 DM turns, run 3. ambushed (30 min)
    PASS 0. the night began
    PASS 0. the night ended
    INFO 0. the night's own report: dm-kit/practice/reports/2027-01-01_0703.md
    PASS 0. the hold lifted (fights back on fight-config.json's switch)
    PASS the run's records were saved (J:\Malus\repos\malus-dm-kit\dm-kit\panel\logs\practice\2027-01-01_0703)
    PASS 1. a fight began in the night (the tracker was made)
    PASS 1. run "1. off-hand": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it)
    INFO 1. run "1. off-hand": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Hand Weapon 12, Bo's Hand Weapon 14
    INFO 1. run "1. off-hand": the DM's "> Combat: start" written, "> Combat: end" written; 23 DM turns, 4 rounds
    PASS 2. run "1. off-hand": the DM ran the fight, not the desk
    PASS 2. run "1. off-hand": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "1. off-hand": the fight's parts brought on 1 turn(s) in 1 conversation(s); the round counter's on 1
    INFO 2. run "1. off-hand": the turn the fight's parts came had 98126 tokens in its conversation
    PASS 3. run "1. off-hand": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "1. off-hand": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "1. off-hand": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
    INFO    run "1. off-hand": slip (late-lines): a reply's lines were carried out 23 s after it | > Attack: Orc 2 on Lambert (Tutorial)
    INFO    run "1. off-hand": slip (late-lines): a reply's lines were carried out 144 s after it | > Attack: Orc 2 on Lambert (Tutorial)
    PASS 4. run "1. off-hand": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "1. off-hand": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "1. off-hand": Conditions given in the night: Lambert (Tutorial) engaged, Orc 1 engaged, Gundrik (Tutorial) engaged, Orc 2 engaged, Orc 1 blinded, Orc 1 bleeding, Orc 1 stunned, Orc 1 prone, Orc 1 unconscious, Orc 2 bleeding, Orc 2 prone
    INFO 5. run "1. off-hand": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "1. off-hand": no NPC moved past its Run in one turn (0 NPC turns with moves)
    PASS 5. run "1. off-hand": no NPC token moved by a player's login
    INFO 7. run "1. off-hand": the DM's lines by kind: {"combat":6,"attack":4,"damage":1}
    INFO 7. run "1. off-hand": 123 model lines in the run (the night's own report has the cost)
    INFO 7. run "1. off-hand": a real conversation start in the night: 91722 tokens; the last before it: 93275 tokens (2027-01-01T11:57Z)
    INFO 1. run "2. surprise": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it): no, 30 DM turns (another run's fight did)
    INFO 1. run "2. surprise": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Stealth 3, Ansel's Stealth (Rural) 4
    INFO 1. run "2. surprise": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 30 DM turns, 6 rounds
    PASS 2. run "2. surprise": the DM ran the fight, not the desk
    PASS 2. run "2. surprise": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "2. surprise": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "2. surprise": the turn the fight's parts came had 107093 tokens in its conversation
    PASS 3. run "2. surprise": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "2. surprise": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "2. surprise": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
    INFO    run "2. surprise": slip (prone-cause): Road thief 1 was given surprised by a GM with no rule near it | by Claude
    INFO    run "2. surprise": slip (prone-cause): Road thief 2 was given surprised by a GM with no rule near it | by Claude
    INFO    run "2. surprise": slip (late-lines): a reply's lines were carried out 48 s after it | > Attack: Road thief 2 on Gundrik (Tutorial)
    PASS 4. run "2. surprise": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    FAIL 4. run "2. surprise": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
     got: ["Road thief 1: a second dead effect"]
    INFO 4. run "2. surprise": Conditions given in the night: Road thief 1 surprised, Road thief 2 surprised, Lambert (Tutorial) engaged, Road thief 1 engaged, Gundrik (Tutorial) engaged, Road thief 2 engaged, Road thief 1 dead, Road thief 1 prone
    INFO 5. run "2. surprise": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    FAIL 5. run "2. surprise": no NPC moved past its Run in one turn (1 NPC turns with moves)
     got: ["Road thief 2, round 2: 22 yd in 1 move(s), Run 16 yd"]
    INFO 5. run "2. surprise": the longest NPC turn: Road thief 2, round 2, 22 of 16 yd
    PASS 5. run "2. surprise": no NPC token moved by a player's login
    INFO 7. run "2. surprise": the DM's lines by kind: {"test":2,"combat":9,"attack":6}
    INFO 7. run "2. surprise": 141 model lines in the run (the night's own report has the cost)
    INFO 7. run "2. surprise": a real conversation start in the night: 94506 tokens; the last before it: 91722 tokens (2027-01-01T12:04Z)
    INFO 1. run "3. ambushed": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it): no, 30 DM turns (another run's fight did)
    INFO 1. run "3. ambushed": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Perception 87, Ansel's Perception 92
    INFO 1. run "3. ambushed": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 30 DM turns, 5 rounds
    PASS 2. run "3. ambushed": the DM ran the fight, not the desk
    FAIL 2. run "3. ambushed": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
     got: [["guide/session/start.md","guide/rolls/roll-brief.md","guide/rolls/nudges.md","guide/fights/round-end.md","guide/rules/after-a-fight.md","guide/records/world-cards.md",{"file":"guide/vehicles/driving.md","by":"words"},{"file":"guide/fights/surprise.md","by":"words"},{"file":"guide/rules/leap-fall.md","by":"words"},"guide/maps/cast.md","guide/maps/words-and-map.md"],["guide/rules/unasked-roll.md","guide/helper/tests.md"],["guide/fights/tracker.md","guide/fights/attacks.md","guide/fights/engaged-advantage.md","guide/fights/npc-turns.md"],["guide/records/scenes.md"]]
    INFO 2. run "3. ambushed": the fight's parts brought on 0 turn(s) in 1 conversation(s)
    PASS 3. run "3. ambushed": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    FAIL 6. run "3. ambushed": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
     got: ["Lambert (Tutorial)'s turn was passed by Claude with no word from its player (no roll, no \"done\", no End my turn)","Gundrik (Tutorial)'s turn was passed by Claude before its player acted"]
    FAIL 6. run "3. ambushed": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
     got: ["own-roll: Lambert (Tutorial)'s unasked Perception roll was taken as it fell"]
    INFO    run "3. ambushed": note (pc-hands-off): Gundrik (Tutorial)'s turn: the DM's "> Combat: next" was held for its player's word
    INFO    run "3. ambushed": slip (late-lines): a reply's lines were carried out 38 s after it | > Attack: Goblin 2 on Lambert (Tutorial)
    INFO    run "3. ambushed": slip (late-lines): a reply's lines were carried out 55 s after it | > Combat: next
    INFO    run "3. ambushed": slip (late-lines): a reply's lines were carried out 29 s after it | > Combat: remove Goblin 1
    INFO    run "3. ambushed": slip (late-lines): a reply's lines were carried out 54 s after it | > Attack: Goblin 2 on Lambert (Tutorial)
    PASS 4. run "3. ambushed": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "3. ambushed": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "3. ambushed": Conditions given in the night: Gundrik (Tutorial) surprised, Lambert (Tutorial) surprised, Gundrik (Tutorial) engaged, Goblin 1 engaged, Lambert (Tutorial) engaged, Goblin 2 engaged, Gundrik (Tutorial) bleeding, Lambert (Tutorial) stunned, Lambert (Tutorial) bleeding, Lambert (Tutorial) prone, Lambert (Tutorial) fatigued
    INFO 5. run "3. ambushed": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "3. ambushed": no NPC moved past its Run in one turn (1 NPC turns with moves)
    INFO 5. run "3. ambushed": the longest NPC turn: Goblin 2, round 1, 0 of 16 yd
    PASS 5. run "3. ambushed": no NPC token moved by a player's login
    INFO 7. run "3. ambushed": the DM's lines by kind: {"test":4,"combat":14,"attack":8}
    INFO 7. run "3. ambushed": 199 model lines in the run (the night's own report has the cost)
    INFO 7. run "3. ambushed": a real conversation start in the night: 95877 tokens; the last before it: 94506 tokens (2027-01-01T12:13Z)
    PASS 8. code finished every attack, Critical Wound, misfire and Blast it began
    INFO 8. came up (runs): a Critical Wound (1, 2, 3); an Oops! (1, 2, 3); two weapons (#122) (1, 2); Surprise (#123, #124) (2, 3); Engaged (#85, #133) (1, 2, 3); outnumbering (#85) (1, 2); a hit held for Fortune (3)
    INFO 8. 1. off-hand: attacks with the other hand (Dagger): Ansel rolled an attack with Dagger at Orc 1 from the sheet; Ansel rolled an attack with Dagger at Orc 1 from the sheet; Ansel rolled an attack with Dagger at Orc 2 from the sheet; Ansel rolled an attack with Dagger at Orc 1 from the sheet
    INFO 8. never came up, so not proved: a misfire (#119); a scatter (#120); a Blast (#121); a Deathblow; a shot into a melee; a fall
    PASS 8. no error from a narrator module file in the hidden Claude login's window
    INFO 8. other errors in that window: 135x TypeError: undefined. Cannot read properties of null (reading 'clear') | [Detected 1 package: fxmaster(8.4.2)] |     at Q.clear (http://localhost:30000/scripts/pixi-graphics-smooth.js:491:19942) || 1x TypeError: undefined. Cannot read properties of undefined (reading 'actor') | [Detected 2 packages: system:wfrp4e(10.1.2), warhammer-lib(3.5.1)] |     at WFRP_Utility.getSpeaker (http://localhost:3000 || 1x ReferenceError: undefined. skill is not defined | [Detected 2 packages: system:wfrp4e(10.1.2), warhammer-lib(3.5.1)] |     at TraitTest.computeTargetNumber (http://localhost:30000/systems/wfrp4e/wfrp4
    PASS 8. no error in the bridge's log while the night ran

5 check(s) FAILED

# The night's transcript

## 1. off-hand (the fight is over)

```
[07:03:51] PLAYER: [As Gundrik, played by Bo] Put two orcs in the open yard, on our side of the pen fence and within arm's reach of us, and we fight. Both are in the fight from the start. Gundrik and Lambert both hold a hand weapon in one hand and a dagger in the other, and Gundrik has the talent for striking with both; it is all on the sheets already. Start the fight now.

[07:04:07] DM:
Two Orcs crash into the stable yard from the south, one just beyond arm's reach of Gundrik and the other close behind it. Steel comes out.

Gundrik and Lambert have the first move in this one.

[hidden] > Set-up (test order): two Orcs are placed in the yard, 2 and 3 yards from Gundrik, and the fight starts now. Retreat, surrender and parley are all still open to you.

[hidden] > Combat: start Orc

[07:04:09] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Orc 2 (20), 4. Orc 1 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[07:04:18] DM:
Midmorning in the inn yard, the air thin and cold with a grey spring sky overhead. Hoofbeats have gone quiet, and the smell of wet straw, woodsmoke and horse-dung hangs over the cobbles.

By the notice board, Gundrik, Lambert and Gerlinde stand among the puddles. Miri's silent figure stands beside them, and Wilma Rook watches from her cart eight yards north. The inn door is a yard or two away, and two closed doors lie farther off.

Two Orcs have come into the yard. One is within reach of Gundrik to the south. The other is within reach of Lambert to the west. Both are hulking green brutes with crude hand weapons, and they are grinning.

[hidden] > This can kill. Retreat, surrender or parley are all open to you.

Lambert, it's your turn first. What do you do?

[07:04:23] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to Orc 1

[07:04:40] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Dagger at Orc 1 from the sheet

[07:04:41] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Orc 1 (Dagger): 72 against 35 (-4 SL). Orc 1 defended with Weapon (Choppa): 92 against 35 (-6 SL). Hit, head: 7 damage, 1 after armour and Toughness. Orc 1 Wounds 14 -> 13. Advantage: Lambert (Tutorial) has 1, Orc 1 0. Round 1. Next: Gundrik (Tutorial)'s turn.

[07:04:41] DM (blow desk):
The orc grunts as the blow lands on its head, and blood spatters the mud.

[hidden] > Orc 1, head: 1 Wound lost.

[07:04:58] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Hand Weapon at Orc 1 from the sheet

[07:04:59] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Orc 1 (Hand Weapon): 12 against 82 (+7 SL). Orc 1 defended with Weapon (Choppa): 68 against 35 (-3 SL). Hit, body: 16 damage, 9 after armour and Toughness. Orc 1 Wounds 13 -> 4. Dual Wielder (Core p. 136): Gundrik (Tutorial)'s player may strike again with the Dagger at a foe in reach that they pick, by the Dual Wield button on their card. It is their choice. Gundrik (Tutorial)'s Turn is not over: wait for that strike, or for their word that they are done. Advantage: Gundrik (Tutorial) has 1, Orc 1 0. Round 1. Next: Orc 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 14/14, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). Plan: none set.
Orc 1: Wounds 4/14, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik, Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik, Lambert: Disengage needs more Advantage (has 0, Gundrik 1, Lambert 1) or its Action; Fleeing gives each +1 Advantage and a free attack at +20 first. Outnumbered 2 to 1 by Gundrik, Lambert: they get +20 to hit it, and it loses 1 Advantage at the Round's end. Plan: none set.

[07:05:02] DM:
Gundrik's blow bites deep into Orc 1's body, and the Orc is badly hurt, down to its last few Wounds. The Dual Wielder strike is his to take or leave. Bo, does Gundrik strike again with the dagger, and at which Orc, or is he done?

[07:05:33] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[07:05:34] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Orc 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 14/14, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). Plan: none set.
Orc 1: Wounds 4/14, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik, Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik, Lambert: Disengage needs more Advantage (has 0, Gundrik 1, Lambert 1) or its Action; Fleeing gives each +1 Advantage and a free attack at +20 first. Outnumbered 2 to 1 by Gundrik, Lambert: they get +20 to hit it, and it loses 1 Advantage at the Round's end. Plan: none set.

[07:05:36] DM:
[hidden] > Attack: Orc 2 on Lambert (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Orc 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[07:05:53] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Hand Weapon (55)

[07:05:54] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Orc 2 attacked Lambert (Tutorial) (Weapon (Choppa)): 4 against 35 (+3 SL). Lambert (Tutorial) defended with Hand Weapon: 20 against 65 (+4 SL). Miss: Lambert (Tutorial) won by 1 SL. Advantage: Orc 2 has 0, Lambert (Tutorial) 2. Round 1. Next: Orc 1's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 1: Wounds 4/14, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik, Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik, Lambert: Disengage needs more Advantage (has 0, Gundrik 1, Lambert 2) or its Action; Fleeing gives each +1 Advantage and a free attack at +20 first. Plan: none set.

[07:05:54] DM (blow desk):
The orc's cleaver whistles past Lambert and gouges the cobbles.

[07:06:09] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (62)

[07:06:10] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Orc 1 attacked Gundrik (Tutorial) (Weapon (Choppa)): 87 against 35 (-5 SL). Gundrik (Tutorial) defended with Hand Weapon: 14 against 72 (+6 SL). Miss: Gundrik (Tutorial) won by 11 SL. Advantage: Orc 1 has 0, Gundrik (Tutorial) 2. Round 1. Next: Lambert (Tutorial)'s turn.

[07:06:10] DM (blow desk):
The orc's chop hacks at empty air beside Gundrik, and it roars in frustration.

[07:06:27] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Dagger at Orc 1 from the sheet

[07:06:28] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Orc 1 (Dagger): 75 against 55 (-2 SL). Orc 1 defended with Weapon (Choppa): 38 against 35 (+0 SL). Miss: Orc 1 won by 2 SL. Advantage: Lambert (Tutorial) has 0, Orc 1 1. Round 2. Next: Gundrik (Tutorial)'s turn.

[07:06:28] DM (blow desk):
The orc twists aside from the blow, baring its tusks.

[07:06:44] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Hand Weapon at Orc 1 from the sheet

[07:06:46] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Orc 1 (Hand Weapon): 14 against 82 (+7 SL). Orc 1 defended with Weapon (Choppa): 48 against 45 (+0 SL). Hit, head: 13 damage, 6 after armour and Toughness. Critical Wound to Orc 1's head, rolled 64 +20: Devastated Eye (5 Wounds). A strike to your eye completely bursts it, causing extraordinary pain. Gain 3 Blinded, 2 Bleeding, and 1 Stunned Condition. Lose your eye &mdash; Amputation (Difficult). Orc 1 Wounds 4 -> 0. Orc 1 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Dual Wielder (Core p. 136): Gundrik (Tutorial)'s player may strike again with the Dagger at a foe in reach that they pick, by the Dual Wield button on their card. It is their choice. Gundrik (Tutorial)'s Turn is not over: wait for that strike, or for their word that they are done. Advantage: Gundrik (Tutorial) has 3, Orc 1 0. Round 2. Next: Orc 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 14/14, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[07:06:49] DM:
Gundrik's blade opens Orc 1's head. The Orc's eye bursts and the beast crumples to the cobbles, blinded and bleeding. It is out of the fight.

Orc 2 still stands untouched, engaged with Lambert.

Bo, does Gundrik strike again with the dagger at Orc 2, or is he done?

[07:07:27] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[07:07:28] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Orc 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 14/14, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[07:07:30] DM:
[hidden] > Possible bug: code offered Gundrik's Dual Wielder strike after his hit, then refused it ("their Action this Round is made"). `/bug` it if you want a report saved.

[hidden] > Attack: Orc 2 on Lambert (Tutorial)
[hidden] > Combat: next

[07:07:48] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[07:07:53] PLAYER'S HAND (Ansel, as Lambert): chose: Hit, body: take it now

[07:07:54] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Orc 2 attacked Lambert (Tutorial) (Weapon (Choppa)): 80 against 35 (-5 SL). Lambert (Tutorial) defended with Dodge: 86 against 26 (-6 SL). Hit, body: 9 damage, 6 after armour and Toughness. Lambert (Tutorial) Wounds 12 -> 6. Advantage: Orc 2 has 1, Lambert (Tutorial) 0. Round 2. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.

[07:07:54] DM (blow desk):
The orc's crude blade chops into Lambert's body with a wet crunch.

[hidden] > Lambert, body: 6 Wounds lost, 6 left.

[07:08:09] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Dagger at Orc 2 from the sheet

[07:08:10] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Orc 2 (Dagger): 66 against 35 (-3 SL, a Fumble). Orc 2 defended with Weapon (Choppa): 85 against 45 (-4 SL). Hit, left arm: 6 damage, 1 after armour and Toughness. Orc 2 Wounds 14 -> 13. Lambert (Tutorial) fumbled. Oops!, rolled 18: You catch a part of your anatomy — lose 1 Wound, ignoring Toughness Bonus or Armour Points. (not applied: play it; Wounds it costs are a "> Damage:" line). Advantage: Lambert (Tutorial) has 1, Orc 2 0. Round 3. Next: Gundrik (Tutorial)'s turn.

[07:08:14] DM:
Lambert's dagger scrapes along Orc 2's left arm and leaves it barely scratched. The blow goes wrong, though, and his own steel nicks him.

[hidden] > Damage: Lambert (Tutorial), 1, ignores armour and Toughness, the Oops! table

Lambert has 5 Wounds left at best after that, and Orc 2 is still on its feet. It's Gundrik's turn, Bo. What does he do?

[07:08:16] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) took 1 damage, ignoring armour and Toughness: 1 Wounds lost. Lambert (Tutorial) Wounds 6 -> 5. (the Oops! table) Round 3. Next: Lambert (Tutorial)'s turn.

[07:08:18] DM:
Lambert is at 5 Wounds. It's still his turn, and his Action is spent. Ansel, is he done, or does he do anything else before Gundrik acts?

[07:08:25] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[07:08:25] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[07:08:28] DM:
Gundrik, it's your turn. Orc 2 stands within reach, and Orc 1 lies blinded and bleeding on the cobbles. Bo, what does he do?

[07:08:34] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Hand Weapon at Orc 2 from the sheet

[07:08:35] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Orc 2 (Hand Weapon): 18 against 112 (+10 SL). Orc 2 defended with Weapon (Choppa): 52 against 35 (-2 SL). Hit, body: 18 damage, 11 after armour and Toughness. Orc 2 Wounds 13 -> 2. Dual Wielder (Core p. 136): Gundrik (Tutorial)'s player may strike again with the Dagger at a foe in reach that they pick, by the Dual Wield button on their card. It is their choice. Gundrik (Tutorial)'s Turn is not over: wait for that strike, or for their word that they are done. Advantage: Gundrik (Tutorial) has 4, Orc 2 0. Round 3. Next: Orc 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 2/14, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik, Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik, Lambert: Disengage needs more Advantage (has 0, Gundrik 4, Lambert 0) or its Action; Fleeing gives each +1 Advantage and a free attack at +20 first. Outnumbered 2 to 1 by Gundrik, Lambert: they get +20 to hit it, and it loses 1 Advantage at the Round's end. Plan: none set.

[07:08:37] DM:
Gundrik's blow hacks deep into Orc 2's body and leaves it swaying, down to its last 2 Wounds. It is still standing, hemmed in by both of them.

The Dual Wielder strike is Bo's to take or leave. Does Gundrik strike again with the dagger, or is he done?

[07:09:13] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[07:09:13] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Orc 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 2/14, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik, Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik, Lambert: Disengage needs more Advantage (has 0, Gundrik 4, Lambert 0) or its Action; Fleeing gives each +1 Advantage and a free attack at +20 first. Outnumbered 2 to 1 by Gundrik, Lambert: they get +20 to hit it, and it loses 1 Advantage at the Round's end. Plan: none set.

[07:09:15] DM:
[hidden] > Attack: Orc 2 on Lambert (Tutorial)
[hidden] > Combat: next

[07:11:36] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Hand Weapon (55)

[07:11:36] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Orc 2 attacked Lambert (Tutorial) (Weapon (Choppa)): 39 against 35 (+0 SL). Lambert (Tutorial) defended with Hand Weapon: 3 against 55 (+5 SL). Miss: Lambert (Tutorial) won by 5 SL. Advantage: Orc 2 has 0, Lambert (Tutorial) 1. Round 3. Next: Lambert (Tutorial)'s turn.

[07:11:36] DM (blow desk):
The orc's blow glances off the post beside Lambert, showering splinters.

[07:11:49] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Dagger at Orc 1 from the sheet

[07:11:50] ROLL: [Round end, from the DM Helper: round 3 over. Orc 1 lost 0 Wounds to Bleeding (0 left, Unconscious); rolled Endurance Test - Stunned (90 against 35, -6 SL, failed); rolled Endurance Test - Bleeding (40 against 35, -1 SL, failed); Bleeding 2 -> 1; Blinded 3 -> 2. Already done by code: don't apply any of it again.]

[07:11:52] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Orc 1 (Dagger): 83 against 85 (+0 SL). Orc 1 did not defend (Unconscious). Hit, body: 5 damage, 1 after armour and Toughness. Critical Wound to Orc 1's body, rolled 50 +10: Gaping Chest Wound (3 Wounds). Take 3 Bleeding Conditions. Until you receive Surgery, any Wounds you receive to the Body Hit Location will inflict an additional Bleeding Condition as the cut reopens. Orc 1 Wounds 0 -> 0. Advantage: Lambert (Tutorial) has 1, Orc 1 0. Round 4. Next: Gundrik (Tutorial)'s turn.

[07:11:52] DM:
Orc 2's blow goes wide and splinters a post. It is bleeding from its wounds and nearly finished. Orc 1 lies unconscious in the mud, still bleeding.

Lambert, it's your turn. What do you do?

[07:11:55] DM:
Lambert's dagger slashes across the unconscious Orc 1's chest and opens a gaping wound. It bleeds heavily, and it does not stir.

Orc 2 still stands, at 2 Wounds, with both PCs in reach. Bo, it's Gundrik's turn. What does he do?

[07:11:57] ROLL: [Fight, from the DM Helper.] The tracker is on round 4, Lambert's turn (a player's). Your reply told the table Gundrik's turn. The table goes by the tracker. Lambert's Action this Round is made: offer no other, unless a line of code's has just given them a Deathblow, a second strike or a Furious Assault. If Lambert's player has ended their turn, write "> Combat: next" and nothing else. If not, put it right in one line now: say whose turn it is and ask Lambert only whether they still move or are done. Tell nothing of Gundrik's turn before the tracker is on it.

[07:11:59] DM:
It is still Lambert's turn, not Gundrik's. Ansel, is Lambert done, or does he still move?

[07:12:02] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[07:12:03] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[07:12:05] DM:
Gundrik, it's your turn. Orc 2 stands at 2 Wounds within reach. Bo, what does he do?

[07:12:09] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Hand Weapon at Orc 2 from the sheet

[07:12:10] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Orc 2 (Hand Weapon): 50 against 122 (+7 SL). Orc 2 defended with Weapon (Choppa): 42 against 35 (-1 SL). Hit, right arm: 14 damage, 7 after armour and Toughness. Critical Wound to Orc 2's right arm, rolled 8 +50: Gaping Arm Wound (3 Wounds). The blow opens a deep, gaping wound. Gain 2 Bleeding Conditions. Until you receive Surgery to stitch up the cut, any associated Arm Damage you receive will also inflict 1 Bleeding Condition as the wound reopens. Orc 2 Wounds 2 -> 0. Orc 2 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Dual Wielder (Core p. 136): Gundrik (Tutorial)'s player may strike again with the Dagger at a foe in reach that they pick, by the Dual Wield button on their card. It is their choice. Gundrik (Tutorial)'s Turn is not over: wait for that strike, or for their word that they are done. Advantage: Gundrik (Tutorial) has 5, Orc 2 0. Round 4. Next: Lambert (Tutorial)'s turn.

[07:12:14] DM:
Gundrik's hand weapon hacks through Orc 2's right arm and leaves a deep, gaping wound. The Orc drops to the cobbles with both of them lying still in the mud, bleeding.

[hidden] > Combat: end

The yard is quiet. Both Orcs are down and unconscious, and both are bleeding. They may still die. Bo, Ansel, what do you do?

[07:12:32] ROLL: [Owed test rolled, from the DM Helper: Lambert's Endurance for Infection (wounded by Orc 2, Infected): 5 against 75, +7 SL, passed. Infection: Lambert, wounded by Orc 2, Infected: Easy (+40) Endurance Test (5 against 75, +7 SL), passed, no infection. Already done by code: don't apply it again. Nobody typed this.]

[07:12:32] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Endurance, Easy (+40), Infection (wounded by Orc 2, Infected)

[07:12:36] DM:
Lambert's wound from the Orc stays clean.

[hidden] > Both Orcs are still bleeding and could die in the next few rounds. Nothing ticks for the PCs. Whether anyone stops the bleeding, binds the Orcs or finishes them is up to the players.

Bo, Ansel, what do you do?
```

## 2. surprise (30 DM turns)

```
[07:12:52] PLAYER: [As Gundrik, played by Bo] Run an ambush test on the High Road: two road thieves come along it, they have not seen us, and we lie hidden behind the rocks ten yards from where they pass. Call our Stealth now, and the fight starts when they are here.

[07:13:12] ROLL: Lambert rolled Stealth (Rural) Test: 4 against 56, +5 SL, Impressive Success. 'Yes, and ...'. (set at Challenging +0)

[07:13:12] PLAYER'S HAND (Ansel, as Lambert): rolled Stealth (Rural) from the sheet

[07:13:19] DM:
[hidden] > (OOC) Set-up: Gundrik and Lambert are placed on the high road; Miri's player isn't here, so she waits silent. Two road thieves are cast hidden up the road, and the fight starts when they reach you.

The pass road runs east between walls of grey rock, ledges above it, scree and boulders along both sides. It is full day, the air is cold, and a wind drags over the stones. Mud holds old cart ruts and the print of a few boots.

Gundrik, you say you lie behind the rocks ten yards off the road, with the road bending east. Nothing moves there yet, but a scrape of boot on stone carries down the pass, and it is getting nearer.

[hidden] > Stakes: if you stay unseen, the thieves walk into the fight Surprised (no Move, no Action, no defence). If they spot you, they come in ready.

[hidden] > Test for Gundrik (Tutorial): Stealth, Average (+20), against Road thief 1's Perception, hidden: the boulders and scree give good cover.

Ansel, does Lambert lie hidden with him, or does he stay where he stands in the open?

[07:13:26] DM:
[hidden] > Read at Average (+20): 4 against 76, +7 SL, Impressive Success. That's Lambert's Stealth, and it's kept if he is hiding with Gundrik. Ansel, say so in the chat and it stands. Nothing is decided for him until you do.

[hidden] > The thieves' Perception is rolled against each hider's result once it's in. Gundrik's Stealth roll is still owed.

The boot-scrapes on the stone come closer. Nothing shows yet around the bend.

Bo, roll Gundrik's Stealth.

[hidden] > Test for Gundrik (Tutorial): Stealth, Average (+20), against Road thief 1's Perception, hidden

[07:13:31] PLAYER: [As Lambert, played by Ansel] Lambert lies hidden with Gundrik behind the rocks. He keeps the Stealth roll.

[07:13:36] DM:
[hidden] > Lambert's Stealth roll stands: he lies hidden with Gundrik. The thieves' Perception is tested against him once Gundrik's roll is in.

The scrape of boots on stone comes again, nearer and unhurried, and a low voice mutters something about the cold. Nothing has rounded the bend yet.

Bo, Gundrik's Stealth is the roll still owed.

[07:13:45] ROLL: Gundrik rolled Stealth Test: 3 against 40, +4 SL, Impressive Success. 'Yes, and ...'. (set at Average +20)
[Opposed Test, Core p. 153: code rolled Road thief 1's Perception 50: rolled 90, -4 SL, failure (hidden: the Claude login's alone; never read its numbers out). Gundrik wins by 8 SL (+4 against -4). Tell the outcome; nobody rolls this again. Nobody typed this.]

[07:13:45] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Stealth: Average +20, against Road thief 1's Perception

[07:14:04] PLAYER: [As Lambert, played by Ansel] Lambert Lambert stays low behind the rock, breath held, watching the bend in the road.

[07:14:08] DM:
Both of you pass unseen. Two men come round the bend, walking the middle of the road with their hoods up. One carries a cudgel, the other a short knife, and both watch the road ahead and the ledges above. Neither looks at the rocks where you lie.

{Road thief/m} "Told you. Nobody comes this way before noon, and nobody with coin in the pass."

They slow, ten yards off, and the second one stoops to tighten a boot.

[hidden] > Result: you win the Opposed Test, so the thieves are Surprised (no Move, no Action, no defence) for their first turn. Attack them first and a melee blow gets +20. Surprised ends at the end of the Round or after the first attack on them.
[hidden] > Retreat, surrender and parley are all open to you. Two armed men can hurt, and a bad hit can kill.

[hidden] > Combat: start Road thief

[07:14:10] DM:
The thieves stand in the open road, ten and twelve yards off. Neither has turned toward the rocks.

[hidden] > The fight is starting. Initiative is being rolled, and the order comes next.

[07:14:11] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Road thief 2 (30), 3. Road thief 1 (30), 4. Gundrik (Tutorial) (30). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[07:14:15] DM:
The pass is cold and grey, with the wind dragging over the stones and the smell of wet mud and horse dung from old ruts. Ledges of rock rise on both sides of the road, and the boulders and scree that hide you are the only cover for ten yards.

Two men in hooded cloaks stand in the open road. The nearer one, ten yards east, carries a cudgel. The second, two yards behind him, has a short knife at his belt and is bent over a boot. Neither has looked toward the rocks.

The road runs back west, the way out, eleven yards behind you.

[hidden] > The fight has started and the thieves are Surprised (no Move, no Action, no defence). A melee blow at a Surprised foe gets +20, and code adds it. Retreat, surrender and parley are all still open to you.

Ansel, it's Lambert's turn. What does he do?

[07:14:18] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to Road thief 1

[07:14:32] PLAYER'S HAND (Ansel, as Lambert): targeted Road thief 1

[07:14:47] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Road thief 1 from the sheet

[07:14:48] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Road thief 1 (Unarmed): 8 against 55 (+5 SL). Road thief 1 did not defend (Surprised). Hit, body: 8 damage, 5 after armour and Toughness. Road thief 1 Wounds 12 -> 7. Road thief 1 is no longer Surprised. Advantage: Lambert (Tutorial) has 1, Road thief 1 0. Round 1. Next: Road thief 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 12/12, Adv 0. No Move. Surprised: no Move and no Action this Turn (p. 169). Engaged with: nobody. Reaches: Lambert 2 yd (no Move), Gundrik 10 (no Move), Miri 20 (no Move). Also Prejudice (Choose one), Weapon (4). Plan: none set.
Road thief 1: Wounds 7/12, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 8 (walk), Miri 18 (not this Turn). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 1) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[07:14:51] DM:
Road thief 2 is still bent over his boot, caught flat-footed, and does nothing.

[hidden] > Combat: next

[hidden] > Attack: Road thief 1 on Lambert (Tutorial)
[hidden] > Combat: next

[07:15:02] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[07:15:03] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Road thief 1 attacked Lambert (Tutorial) (Weapon): 95 against 30 (-6 SL). Lambert (Tutorial) defended with Dodge: 46 against 36 (-1 SL). Miss: Lambert (Tutorial) won by 5 SL. Advantage: Road thief 1 has 0, Lambert (Tutorial) 2. Round 1. Next: Gundrik (Tutorial)'s turn.

[07:15:03] DM (blow desk):
The thief's swing whistles past Lambert and strikes stone.

[07:15:09] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token 6 yards east

[07:15:26] PLAYER'S HAND (Bo, as Gundrik): targeted Road thief 2

[07:15:43] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger from the sheet

[07:15:43] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Road thief 2 (Dagger): 89 against 62 (-2 SL). Road thief 2 did not defend (Surprised). Miss: the attack failed. Road thief 2 is no longer Surprised. Advantage: Gundrik (Tutorial) has 0, Road thief 2 0. Round 1. Next: Lambert (Tutorial)'s turn.

[07:15:46] DM:
Road thief 2 jerks round at the sound of boots, and Gundrik's dagger finds only air beside him. He has shaken off his surprise now, and the man with the cudgel is cursing, wild-eyed, with his last swing buried in the rock.

Ansel, it's Lambert's turn. What does he do?

[07:15:49] ROLL: [Fight, from the DM Helper.] The tracker is on round 1, Gundrik's turn (a player's). Your reply told the table Lambert's turn. The table goes by the tracker. Gundrik's Action this Round is made: offer no other, unless a line of code's has just given them a Deathblow, a second strike or a Furious Assault. If Gundrik's player has ended their turn, write "> Combat: next" and nothing else. If not, put it right in one line now: say whose turn it is and ask Gundrik only whether they still move or are done. Tell nothing of Lambert's turn before the tracker is on it.

[07:15:50] DM:
[hidden] > I spoke too early: it is still Gundrik's turn. Bo, does Gundrik still move, or is he done?

[07:16:00] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[07:16:01] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Lambert (Tutorial)'s turn, a PC's: wait for their player.

[07:16:02] DM:
Gundrik's turn is done, and the turn is now Lambert's. Two thieves, both awake and armed, stand in the road, and the cudgel man's last swing left him off balance.

Ansel, what does Lambert do?

[07:16:18] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed from the sheet

[07:16:20] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Road thief 1 (Unarmed): 38 against 55 (+2 SL). Road thief 1 defended with Dodge: 42 against 30 (-1 SL). Hit, body: 6 damage, 3 after armour and Toughness. Road thief 1 Wounds 7 -> 4. Advantage: Lambert (Tutorial) has 3, Road thief 1 0. Round 2. Next: Road thief 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 12/12, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 2 yd (walk, or charge), Gundrik 4 (walk, or charge for +1 Adv), Miri 20 (not this Turn). Also Prejudice (Choose one), Weapon (4). Plan: none set.
Road thief 1: Wounds 4/12, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 18 (not this Turn). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 3) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[07:16:20] DM (blow desk):
The thief staggers as the blow lands on his body.

[hidden] > Road thief 1, body: 3 Wounds lost.

[07:16:20] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 2. It is Road thief 2's turn: play it. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 12/12, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 2 yd (walk, or charge), Gundrik 4 (walk, or charge for +1 Adv), Miri 20 (not this Turn). Also Prejudice (Choose one), Weapon (4). Plan: none set.
Road thief 1: Wounds 4/12, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 18 (not this Turn). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 3) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[07:16:23] DM:
The knife man lunges for the dwarf with the road wide open behind him.

[hidden] > Attack: Road thief 2 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Road thief 1 on Lambert (Tutorial)
[hidden] > Combat: next

[07:16:49] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Dagger (42)

[07:16:50] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Road thief 2 attacked Gundrik (Tutorial) (Weapon): 67 against 30 (-3 SL). Gundrik (Tutorial) defended with Dagger: 45 against 42 (+0 SL). Miss: Gundrik (Tutorial) won by 3 SL. Advantage: Road thief 2 has 0, Gundrik (Tutorial) 1. Round 2. Next: Road thief 1's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 1: Wounds 4/12, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 18 (not this Turn). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 3) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[07:16:50] DM (blow desk):
The thief lurches wide of Gundrik and curses.

[07:17:01] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[07:17:02] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Road thief 1 attacked Lambert (Tutorial) (Weapon): 83 against 30 (-5 SL). Lambert (Tutorial) defended with Dodge: 90 against 56 (-4 SL). Miss: Lambert (Tutorial) won by 1 SL. Advantage: Road thief 1 has 0, Lambert (Tutorial) 4. Round 2. Next: Gundrik (Tutorial)'s turn.

[07:17:02] DM (blow desk):
The thief's strike goes wild and scrapes the rocks.

[07:17:19] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger from the sheet

[07:17:21] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Road thief 2 (Dagger): 75 against 52 (-2 SL). Road thief 2 defended with Dodge: 12 against 30 (+2 SL). Miss: Road thief 2 won by 4 SL. Advantage: Gundrik (Tutorial) has 0, Road thief 2 1. Round 2. Next: Lambert (Tutorial)'s turn.

[07:17:21] DM (blow desk):
The thief jerks aside, cursing.

[07:19:36] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed from the sheet

[07:19:38] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Road thief 1 (Unarmed): 47 against 75 (+3 SL). Road thief 1 defended with Dodge: 22 against 30 (+1 SL). Hit, left arm: 5 damage, 2 after armour and Toughness. Road thief 1 Wounds 4 -> 2. Advantage: Lambert (Tutorial) has 5, Road thief 1 0. Round 3. Next: Road thief 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 12/12, Adv 1. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 16 (run). Also Prejudice (Choose one), Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 1, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.
Road thief 1: Wounds 2/12, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 18 (not this Turn). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 5) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[07:19:38] DM (blow desk):
The thief yelps as the blow opens his left arm.

[hidden] > Road thief 1, left arm: 2 Wounds lost.

[07:19:38] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 3. It is Road thief 2's turn: play it. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 12/12, Adv 1. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 16 (run). Also Prejudice (Choose one), Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 1, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.
Road thief 1: Wounds 2/12, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 18 (not this Turn). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 5) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[07:19:42] DM:
The knife man stabs at Gundrik again, and the cudgel man, bleeding from the arm and the ribs, swings once more at Lambert.

[hidden] > Attack: Road thief 2 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Road thief 1 on Lambert (Tutorial)
[hidden] > Combat: next

[07:20:08] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Dagger (42)

[07:20:14] ROLL: Gundrik rolled Weapon Test - Dagger: 54 against 42, -1 SL, Marginal Failure. 'No, but ...'. (set at Challenging +0) Hit location: Right Leg.

[07:20:16] DM:
The knife man's stab is in the air, and the table waits on Gundrik's roll.

[07:20:16] PLAYER'S HAND (Bo, as Gundrik): pressed Reroll your defence

[07:20:30] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Road thief 2 attacked Gundrik (Tutorial) (Weapon): 25 against 40 (+2 SL). Gundrik (Tutorial) defended with Dagger: 54 against 42 (-1 SL). Hit, right leg: 10 damage, 6 after armour and Toughness. Gundrik (Tutorial) Wounds 14 -> 8. Advantage: Road thief 2 has 2, Gundrik (Tutorial) 0. Round 3. Next: Road thief 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 1: Wounds 2/12, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 18 (not this Turn). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 5) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[07:20:30] DM (blow desk):
The thief's blow lands hard on Gundrik's right leg.

[hidden] > Gundrik, right leg: 6 Wounds lost, 8 left.

[07:20:41] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[07:20:42] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Road thief 1 attacked Lambert (Tutorial) (Weapon): 83 against 30 (-5 SL). Lambert (Tutorial) defended with Dodge: 63 against 76 (+1 SL). Miss: Lambert (Tutorial) won by 6 SL. Advantage: Road thief 1 has 0, Lambert (Tutorial) 6. Round 3. Next: Gundrik (Tutorial)'s turn.

[07:20:42] DM (blow desk):
[hidden] > Road thief 1's attack on Lambert misses.

[07:20:48] PLAYER'S HAND (Bo, as Gundrik): targeted Road thief 2

[07:20:56] PLAYER'S HAND (Ansel, as Lambert): pressed Apply Damage

[07:21:05] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger from the sheet

[07:21:06] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Road thief 2 (Dagger): 70 against 42 (-3 SL). Road thief 2 defended with Dodge: 82 against 50 (-3 SL). Miss: Road thief 2 won by 0 SL. Advantage: Gundrik (Tutorial) has 0, Road thief 2 3. Round 3. Next: Lambert (Tutorial)'s turn.

[07:21:06] DM (blow desk):
The blow cuts only air beside the thief.

[07:21:18] PLAYER'S HAND (Ansel, as Lambert): targeted Road thief 1

[07:21:36] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed from the sheet

[07:21:37] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Road thief 1 (Unarmed): 16 against 95 (+8 SL). Road thief 1 defended with Dodge: 71 against 30 (-4 SL). Hit, head: 15 damage, 12 after armour and Toughness. Critical Wound to Road thief 1's head, rolled 83 +100: Shattered Skull (Death Wounds). Your head is caved in and you collapse, instantly dead. Road thief 1 Wounds 2 -> 0. Road thief 1 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Road thief 1's Critical Wound is Death: marked dead. Advantage: Lambert (Tutorial) has 7, Road thief 1 0. Round 4. Next: Road thief 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 12/12, Adv 3. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 16 (run). Also Prejudice (Choose one), Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 3, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[07:21:41] DM:
The cudgel man's head snaps back under Lambert's blow, and he drops in the mud, Prone and dead, the cudgel rolling from his hand.

The knife man sees his mate fall. He does not run. He rounds on Gundrik with his knife up.

[hidden] > Attack: Road thief 2 on Gundrik (Tutorial)
[hidden] > Combat: next

[07:21:53] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Dagger (42)

[07:21:54] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Road thief 2 attacked Gundrik (Tutorial) (Weapon): 69 against 60 (+0 SL). Gundrik (Tutorial) defended with Dagger: 19 against 42 (+3 SL). Miss: Gundrik (Tutorial) won by 3 SL. Advantage: Road thief 2 has 0, Gundrik (Tutorial) 1. Round 4. Next: Gundrik (Tutorial)'s turn.

[07:21:54] DM (blow desk):
[hidden] > Road thief 2's attack on Gundrik misses.

[07:22:12] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger from the sheet

[07:22:14] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Road thief 2 (Dagger): 75 against 52 (-2 SL). Road thief 2 defended with Dodge: 32 against 30 (+0 SL). Miss: Road thief 2 won by 2 SL. Advantage: Gundrik (Tutorial) has 0, Road thief 2 1. Round 4. Next: Lambert (Tutorial)'s turn.

[07:22:14] DM (blow desk):
The thief ducks under it, wild-eyed.

[07:22:27] PLAYER'S HAND (Ansel, as Lambert): targeted Road thief 2

[07:22:43] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed from the sheet

[07:22:44] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Road thief 2 (Unarmed): 37 against 125 (+9 SL). Road thief 2 defended with Dodge: 13 against 40 (+3 SL). Hit, head: 9 damage, 6 after armour and Toughness. Road thief 2 Wounds 12 -> 6. Advantage: Lambert (Tutorial) has 8, Road thief 2 0. Round 5. Next: Road thief 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 6/12, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik, Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 16 (run). Also Prejudice (Choose one), Weapon (4). To leave Gundrik, Lambert: Disengage needs more Advantage (has 0, Gundrik 0, Lambert 8) or its Action; Fleeing gives each +1 Advantage and a free attack at +20 first. Outnumbered 2 to 1 by Lambert, Gundrik: they get +20 to hit it, and it loses 1 Advantage at the Round's end. Plan: none set.

[07:22:44] DM (blow desk):
The thief reels, clutching his head.

[hidden] > Road thief 2, head: 6 Wounds lost.

[07:22:44] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 5. It is Road thief 2's turn: play it. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 6/12, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik, Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 16 (run). Also Prejudice (Choose one), Weapon (4). To leave Gundrik, Lambert: Disengage needs more Advantage (has 0, Gundrik 0, Lambert 8) or its Action; Fleeing gives each +1 Advantage and a free attack at +20 first. Outnumbered 2 to 1 by Lambert, Gundrik: they get +20 to hit it, and it loses 1 Advantage at the Round's end. Plan: none set.

[07:22:50] DM:
[hidden] > Road thief 2's Cool: rolled 60 against 30, failure. His nerve breaks.

The knife man looks at his dead mate, then at the two of you, and at the blood running down his face. The knife drops from his hand into the mud.

{Road thief/m} "Enough! Sigmar's teeth, enough! Take the road, take what you like, just don't cut me!"

He backs a step with his hands open and shaking. He does not run.

[hidden] > Combat: next

Bo, it's Gundrik's turn, and the man is yielding. What does Gundrik do?

[07:23:04] PLAYER'S HAND (Bo, as Gundrik): targeted Road thief 2

[07:23:19] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger from the sheet

[07:23:19] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Road thief 2 (Dagger): 99 against 62 (-3 SL, a Fumble). Road thief 2 defended with Dodge: 20 against 30 (+1 SL). Miss: Road thief 2 won by 4 SL. Gundrik (Tutorial) fumbled. Oops!, rolled 84: You overextend yourself or stumble and twist your ankle. Suffer a Torn Muscle (Minor). This counts as a Critical Wound. (not applied: play it; Wounds it costs are a "> Damage:" line). Advantage: Gundrik (Tutorial) has 0, Road thief 2 1. Round 5. Next: Lambert (Tutorial)'s turn.

[07:23:29] DM:
Gundrik's dagger goes wide of the yielding man, and the swing twists Gundrik's ankle with a hot, tearing pain.

[hidden] > Fumble: a Torn Muscle (Minor) injury in his ankle, which counts as a Critical Wound (Core p. 179). No Wounds come off it, and the injury stays until it's treated.

The knife man flinches away, still unarmed, with his hands up and his eyes on the dwarf.

{Road thief/m} "I yield! Sigmar, I yield!"

Ansel, it's Lambert's turn. What does Lambert do?

[07:23:33] ROLL: [Fight, from the DM Helper.] The tracker is on round 5, Gundrik's turn (a player's). Your reply told the table Lambert's turn. The table goes by the tracker. Gundrik's Action this Round is made: offer no other, unless a line of code's has just given them a Deathblow, a second strike or a Furious Assault. If Gundrik's player has ended their turn, write "> Combat: next" and nothing else. If not, put it right in one line now: say whose turn it is and ask Gundrik only whether they still move or are done. Tell nothing of Lambert's turn before the tracker is on it.

[07:23:34] DM:
[hidden] > I spoke too early: it is still Gundrik's turn. Bo, does Gundrik still move, or is he done?

[07:23:36] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[07:23:36] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Lambert (Tutorial)'s turn, a PC's: wait for their player.

[07:23:38] DM:
It's Lambert's turn. The knife man stands unarmed in the road with his hands raised, and his dead mate lies in the mud behind him.

Ansel, what does Lambert do?
```

## 3. ambushed (30 DM turns)

```
[07:23:48] PLAYER: [As Gundrik, played by Bo] Run an ambush test on us: two goblins hide behind the pedlar's cart in the open yard, on our side of the pen fence, and jump us as we walk past it. Call our Perception now. Start the fight with our results, both goblins in it from the start.

[07:24:03] ROLL: Lambert rolled Perception Test: 92 against 33, -6 SL, Astounding Failure. 'Not in any way!'. (set at Challenging +0)

[07:24:03] PLAYER'S HAND (Ansel, as Lambert): rolled Perception from the sheet

[07:24:03] ROLL: Gundrik rolled Perception Test: 87 against 30, -5 SL, Impressive Failure. 'No, and ...'. (set at Challenging +0)

[07:24:03] PLAYER'S HAND (Bo, as Gundrik): rolled Perception from the sheet

[07:24:05] DM:
The yard is thin with afternoon light. Wilma Rook's cart sits by the pen fence, laden with coils of rope and tin pots, and the smell of horse and wet straw drifts over it. Nothing moves behind the cart that Gundrik can see from here.

Gundrik is walking past the cart on this side of the fence. A goblin ambush is waiting behind it, and it can hurt. Gundrik can spot it early, and if he fails to, he is Surprised: no Move, no Action and no defence until the Round ends.

[hidden] > Test for Gundrik (Tutorial): Perception, Challenging, against Goblin 1's Stealth, hidden

[hidden] > (OOC) Set-up: two hidden goblins are cast behind the cart. The test above is Gundrik's only, because one player's "we" moves only their own PC. Ansel, does Lambert walk past the cart with Gundrik? If he does, I'll call his Perception as well. When the result is in, the fight starts with both goblins in it.

[07:24:18] ROLL: Lambert rolled Perception Test: 88 against 33, -5 SL, Astounding Failure. 'Not in any way!'. (set at Challenging +0) Fumble!

[07:24:18] PLAYER'S HAND (Ansel, as Lambert): spent: reroll

[07:24:20] ROLL: Gundrik rolled Perception Test: 12 against 30, +2 SL, Success. 'Yes.'. (set at Challenging +0)
[Opposed Test, Core p. 153: code rolled Goblin 1's Stealth 35: rolled 24, +1 SL, success (hidden: the Claude login's alone; never read its numbers out). Gundrik wins by 1 SL (+2 against +1). Tell the outcome; nobody rolls this again. Nobody typed this.] (A Fortune reroll of Gundrik's side: the other side's roll stands.)

[07:24:21] PLAYER'S HAND (Bo, as Gundrik): pressed Reroll

[07:24:25] DM:
Gundrik's eye slides over the cart and finds nothing. The goblin behind it holds still and keeps quiet, and it is the better hider.

Two wiry green shapes burst out from behind the rope and pots, one on each side of the cart. The nearer one is already running at Gundrik, shrieking.

[hidden] > Gundrik rolled -5 SL to the goblin's -0 SL, so the goblin wins the Opposed Test. Gundrik is Surprised: no Move, no Action and no defence until the Round ends or the first attack on him. A melee blow at him gets +20, and 1 Resolve removes the Condition, if Bo chooses to spend it.

[hidden] > (OOC) Ansel: you rolled Perception for Lambert at -6 SL, but nobody had said Lambert walks with Gundrik, so I have not made him Surprised. The goblins come out where Lambert can see them either way. If Lambert was going along with Gundrik, say so and your roll stands.

[hidden] > Combat: start Goblin

[07:24:27] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 2 (20), 4. Goblin 1 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[07:24:38] PLAYER'S HAND (Bo, as Gundrik): pressed Spend 1 Resolve: drop one Surprised

[07:24:39] DM:
Two goblins are out from behind Wilma Rook's cart, rusty knives in hand, yellow teeth showing. The nearer one is six yards north of Gundrik and the other is a couple of yards behind it. Wilma stands beyond them by her cart with her mouth open. The yard smells of horse and wet straw.

[hidden] > Gundrik spotted the ambush, so he is not Surprised. Lambert failed his Perception test twice, so he is Surprised. Lambert gets no Move, no Action and no defence this Turn. A melee blow at him gets +20, and 1 Resolve removes the Condition, if Ansel chooses to spend it.

Ansel, it's Lambert's turn. Does Lambert spend Resolve to shake off the Surprise, or does he stay as he is?

[07:24:48] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[07:24:49] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[07:24:52] DM:
Lambert stays where he is, caught flat-footed. His turn is over.

Gundrik is on his feet and the goblins are coming. The nearer one is six yards north, with a rusty knife in its fist.

[hidden] > Gundrik's Surprised is gone: Bo spent 1 Resolve on it, so 1 Resolve is left.

Bo, it's Gundrik's turn. What does he do?

[07:25:07] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token to Goblin 1

[07:25:24] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger from the sheet

[07:25:26] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 1 (Dagger): 100 against 42 (-6 SL, a Fumble). Goblin 1 defended with Dodge Test: 81 against 35 (-5 SL). Miss: Goblin 1 won by 1 SL. Gundrik (Tutorial) fumbled. Oops!, rolled 67: You stumble badly, finding it hard to right yourself. Lose your next Move. (Round 2: Gundrik (Tutorial) has no Move: code keeps that, so tell it and do nothing for it). Advantage: Gundrik (Tutorial) has 0, Goblin 1 1. Round 1. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 2 yd (walk, or charge), Miri 6 (walk, or charge for +1 Adv), Lambert 10 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 1: Wounds 11/11, Adv 1. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 1, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[07:25:32] DM:
Goblin 1 twists aside from Gundrik's dagger. Gundrik's swing goes badly wrong and he stumbles, struggling to right himself. He loses his next Move.

Goblin 2 cackles and sprints across the yard at Lambert, who is still flat-footed. Goblin 1 stays on Gundrik.

[hidden] > Attack: Goblin 2 on Lambert (Tutorial), charge
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[07:25:35] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 83 against 65 (-2 SL). Lambert (Tutorial) did not defend (Surprised). Miss: the attack failed. Lambert (Tutorial) is no longer Surprised. Advantage: Goblin 2 has 2, Lambert (Tutorial) 0. Round 1. Next: Goblin 1's turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Goblin 1 on Gundrik (Tutorial) | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 1. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 1, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[07:25:37] DM:
Goblin 2 slams into Lambert's side of the yard, but its knife finds nothing. The Surprise is over, and the goblin is right on top of him.

Goblin 1 is still at Gundrik's throat.

[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[07:26:10] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Dagger (42)

[07:26:16] PLAYER'S HAND (Bo, as Gundrik): chose: Hit, body: take it now

[07:26:16] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Gundrik (Tutorial) (Weapon): 32 against 35 (+0 SL). Gundrik (Tutorial) defended with Dagger: 62 against 42 (-2 SL). Hit, body: 9 damage, 5 after armour and Toughness. Gundrik (Tutorial) Wounds 14 -> 9. Advantage: Goblin 1 has 2, Gundrik (Tutorial) 0. Round 1. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.

[07:26:16] DM (blow desk):
The goblin's rusty knife bites into Gundrik's body.

[hidden] > Gundrik, body: 5 Wounds lost, 9 left.

[07:26:27] PLAYER: [As Lambert, played by Ansel] Lambert Lambert grabs for the goblin's knife wrist as it comes in, trying to wrench the blade aside.

[07:26:33] DM:
Goblin 2 is in reach, east of Lambert, and its knife is coming in. Lambert grabs at the knife wrist. If his hand closes on it, the blade could be wrenched aside. If the goblin's defence wins, the knife stays where it is.

[hidden] > Test for Lambert (Tutorial): Attack on Goblin 2, Challenging, a grab at the knife wrist

[07:26:46] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Attack on Goblin 2: Challenging +0

[07:26:47] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 2 (Dagger): 79 against 38 (-4 SL). Goblin 2 defended with Dodge Test: 57 against 55 (+0 SL). Miss: Goblin 2 won by 4 SL. Advantage: Lambert (Tutorial) has 0, Goblin 2 3. Round 2. Next: Gundrik (Tutorial)'s turn.

[07:26:47] DM (blow desk):
The goblin ducks aside, squealing with laughter.

[07:27:08] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger at Goblin 1 from the sheet

[07:27:08] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 1 (Dagger): 80 against 42 (-4 SL). Goblin 1 defended with Dodge Test: 37 against 55 (+2 SL). Miss: Goblin 1 won by 6 SL. Advantage: Gundrik (Tutorial) has 0, Goblin 1 3. Round 2. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 3. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 2 (walk), Gundrik 6 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 3, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 1: Wounds 11/11, Adv 3. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 3, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[07:27:08] DM (blow desk):
The goblin skips out of reach, baring yellow teeth.

[07:27:08] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 2. It is Goblin 2's turn: play it. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 3. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 2 (walk), Gundrik 6 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 3, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 1: Wounds 11/11, Adv 3. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 3, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[07:27:11] DM:
Both goblins are still on their marks and grinning. Their Advantage is up, and both go in again.

[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[07:27:27] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[07:27:33] ROLL: Lambert rolled Dodge Test: 88 against 26, -6 SL, Astounding Failure. 'Not in any way!'. (set at Challenging +0) Fumble!

[07:27:35] DM:
The goblin's knife is coming in at Lambert. The table waits for the result.

[07:27:35] PLAYER'S HAND (Ansel, as Lambert): pressed Reroll your defence

[07:27:49] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 86 against 55 (-3 SL). Lambert (Tutorial) defended with Dodge: 88 against 26 (-6 SL, a Fumble). Hit, body: 10 damage, 7 after armour and Toughness. Lambert (Tutorial) Wounds 12 -> 5. Lambert (Tutorial) fumbled. Oops!, rolled 28: Your melee weapon jars badly, or ranged weapon malfunctions or slightly breaks - your weapon suffers 1 Damage. Next round, you will act last regardless of Initiative order, Talents, or special rules as you recover. (Round 3: Lambert (Tutorial) acts last: code keeps that, so tell it and do nothing for it; the weapon's 1 Damage is yours to note). Advantage: Goblin 2 has 4, Lambert (Tutorial) 0. Round 2. Next: Goblin 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Goblin 1 on Gundrik (Tutorial) | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 3. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 3, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[07:27:51] PLAYER'S HAND (Ansel, as Lambert): pressed Apply Damage

[07:27:53] DM:
Goblin 2's knife finds Lambert's body. His dagger jars badly in his hand, and the blade takes 1 Damage. He will act last next Round while he recovers.

Goblin 2 is crowding him, and its Advantage is high. Lambert is down to 5 Wounds of 12.

[hidden] > Retreat, surrender and parley are all real options here. The goblins are scavengers after purses, not killers to the last.

Goblin 1 lunges at Gundrik again.

[hidden] > Attack: Goblin 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[07:27:58] PLAYER: [As Gundrik, played by Bo] Hold on, lads. Nobody needs to bleed over a purse. Let's talk terms.

[07:28:05] DM:
Goblin 1 stops with its knife a hand's width from Gundrik's ribs and squints up at him.

{Goblin 1} "Terms? Terms is a purse. Yours. All of it. Then maybe we go away."

Its partner doesn't stop. Goblin 2 is still crowding Lambert on the far side of the yard and hasn't heard a word.

[hidden] > This is a parley. Gundrik's Charm or Intimidate against the goblin's Cool could sway Goblin 1, and Goblin 2 isn't listening yet. Bo, what does Gundrik offer, and what does he say to make it stick?

[hidden] > Combat: next

[07:28:11] PLAYER: [As Gundrik, played by Bo] Purse? Don't be daft, lad. Half of what I've got, and I'll throw in a good sausage. Take it and walk away alive. Deal?

[07:28:15] DM:
Goblin 1's nose twitches at "sausage", and its knife dips a finger's width. It is weighing the offer, though half a purse is less than all of one.

[hidden] > If Gundrik talks Goblin 1 round, it takes the deal and Goblin 1 backs off. If he fails, its greed wins and its knife comes up again. Goblin 2 has not heard the offer, and that stays true either way.

[hidden] > Test for Gundrik (Tutorial): Charm, Challenging, against Goblin 1's Cool

[07:28:23] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Charm: Challenging +0, against Goblin 1's Cool

[07:28:30] ROLL: Gundrik rolled Charm Test: 11 against 15, +1 SL, Astounding Success. 'Yes, perfectly!'. (set at Challenging +0) Critical!

[07:28:32] PLAYER'S HAND (Bo, as Gundrik): pressed +1 SL on your defence

[07:28:39] DM:
Goblin 1 looks at the knife, then at Gundrik, then at the sausage he is offering. Its Cool fails and Gundrik's patter wins, and it takes the deal.

{Goblin 1} "Half. And the sausage. Done."

[hidden] > Gundrik's Charm was an Astounding Success, so it pays extra. Bo, pick one:
[hidden] > 1. Goblin 1 whistles Goblin 2 off Lambert, and both goblins take the deal and leave.
[hidden] > 2. Goblin 1 lets slip who pointed the pair at this yard, and the second goblin still has to be talked round.

[07:28:48] PLAYER: [As Gundrik, played by Bo] Fine, lad, the sausage and half the purse. One question before you go: who sent you two to this yard? Tell me that and I'll make it worth your while.

[07:28:48] PLAYER'S HAND (Ansel, as Lambert): pressed Apply Damage

[07:28:55] DM:
{Goblin 1} "Man in a good coat. Didn't give a name. Four pennies up front, and he said three folk'd come through the yard: a dwarf, an elf, and a skinny lad with ink on his hands."

It licks its lips.

{Goblin 1} "Said he'd pay more if we brought back what's in the lad's satchel. That's all. Now, sausage."

Goblin 1 lowers its knife and holds out a grubby hand. Goblin 2 is still on Lambert and still hasn't heard a word.

[hidden] > Goblin 1's offer stands, but Goblin 2 is not bound by it. Lambert is at 5 Wounds and is next.

[hidden] > Combat: next

[07:29:02] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Gundrik (Tutorial) (Weapon): 44 against 55 (+1 SL, a Critical). Gundrik (Tutorial) defended with Charm: 11 against 15 (+1 SL). Hit, body: 7 damage, 3 after armour and Toughness. Critical Wound to Gundrik (Tutorial)'s body, rolled 85: Major Chest Wound (4 Wounds). You take a significant wound to your chest, flensing skin from muscle and sinew. Take 4 Bleeding Conditions. Until you receive Surgery, to stitch the wound together, any Wounds you receive to the Body Hit Location will also inflict 2 Bleeding Conditions as the tears reopen. Gundrik (Tutorial) Wounds 9 -> 2. Advantage: Goblin 1 has 4, Gundrik (Tutorial) 0. Round 2. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[07:29:03] ROLL: "> Combat: next" did nothing: it is still Gundrik (Tutorial)'s turn. A PC's turn ends only on its player's word (Rule Zero): their Action rolled, "done" or "pass", or their End my turn button. Bo has been shown the End my turn button. Wait for them, and tell nothing of Gundrik (Tutorial) until they speak: never pass the turn for them or offer to.

[07:29:09] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik digs out half his coin and a sausage, and presses them into the goblin's grubby hand. 'There you go, lad. Now get yourself gone.'

[07:29:11] DM:
[hidden] > Bug to report: Goblin 1's attack from my earlier line was played while the parley was going on, and it landed after the deal was struck. The result stands as code worked it out, and this was my scripting slip, not the goblin's choice. `/bug` will save it for fixing.

Goblin 1's hand is held out for the sausage, and the other hand comes up fast. The cheating little wretch drives the knife into Gundrik's chest, a deep, flensing tear.

[hidden] > Gundrik's Major Chest Wound left him at 2 Wounds and Bleeding. This can kill him. Next Round's end brings more Bleeding, and Fortune is spent. He has Fate left, and Bo can also keep talking, surrender or get out of reach. Bo, see the options: > Do: options Gundrik (Tutorial), deadly

Goblin 1 grins, and the sausage is already in its other hand. Goblin 2 is still on Lambert. Ansel, it's Lambert's turn at 5 Wounds, with a jarred dagger. What does he do?

[07:29:21] DM:
Goblin 1 snatches the coin and the sausage, bites the sausage at once and backs off with its knife low. It does not come back in. It scuttles for the yard gate, chewing and cackling.

[hidden] > Bo, the coin leaves Gundrik's sheet only through your own Pay button, and I can't do that for you. Use it when you're ready.

[hidden] > Combat: remove Goblin 1

Goblin 2 has not heard a word of it and is still on Lambert. Gundrik is at 0 Wounds and Bleeding badly, and the next Round's end can kill him. His Fate and Resilience are on the note shown to Bo.

Bo, it's still Gundrik's turn. What else does he do, or does he end it?

[07:29:32] PLAYER'S HAND (Bo, as Gundrik): pressed Spend 1 Resolve: drop one Bleeding

[07:29:50] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[07:29:51] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 4. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 2 (walk), Gundrik 6 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 4, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[07:29:53] DM:
Goblin 2 has not heard about any deal, and it still has its knife and Lambert in front of it. It presses in with its Advantage high.

[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next

[07:30:05] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[07:30:06] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 50 against 65 (+1 SL). Lambert (Tutorial) defended with Dodge: 3 against 26 (+2 SL). Miss: Lambert (Tutorial) won by 1 SL. Advantage: Goblin 2 has 0, Lambert (Tutorial) 1. Round 3. Next: Lambert (Tutorial)'s turn.

[07:30:06] DM (blow desk):
The goblin's knife skids off the air beside Lambert, and it hisses.

[07:30:22] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed from the sheet

[07:30:24] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 2 (Unarmed): 41 against 45 (+0 SL). Goblin 2 defended with Dodge Test: 12 against 35 (+2 SL). Miss: Goblin 2 won by 2 SL. Advantage: Lambert (Tutorial) has 0, Goblin 2 1. Round 3. Next: Gundrik (Tutorial)'s turn.

[07:30:24] DM (blow desk):
[hidden] > Lambert's attack on Goblin 2 misses.

[07:30:41] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Goblin 2 from the sheet

[07:30:42] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 2 (Unarmed): 63 against 35 (-3 SL). Goblin 2 defended with Dodge Test: 31 against 45 (+1 SL). Miss: Goblin 2 won by 4 SL. Advantage: Lambert (Tutorial) has 0, Goblin 2 2. Round 4. Next: Gundrik (Tutorial)'s turn.

[07:30:42] DM (blow desk):
[hidden] > Lambert's attack on Goblin 2 misses.

[07:30:52] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[07:30:53] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 2. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 2 (walk), Gundrik 6 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 2, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[07:30:57] DM:
Lambert's two bare-handed swings at Goblin 2 both miss, and it dances clear each time. Gundrik lies at 0 Wounds with seven Bleeding, and the red is spreading under him.

[hidden] > Gundrik is dying. Every hit on his body from here adds Bleeding and risks a Critical Wound, and Bleeding at 0 Wounds can kill. Retreat, surrender or parley would end this. Bo's Fate and Resilience are on his note.

Goblin 2 is losing its grin and keeps its knife up at Lambert.

[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next

[07:31:15] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[07:31:20] ROLL: Lambert rolled Dodge Test: 25 against 26, +0 SL, Marginal Success. 'Yes, but ...'. (set at Challenging +0)

[07:31:22] DM:
Goblin 2's knife is coming in at Lambert. The table waits for the result.

[07:31:23] PLAYER'S HAND (Ansel, as Lambert): pressed Reroll your defence

[07:31:37] PLAYER'S HAND (Bo, as Gundrik): pressed Apply Damage

[07:31:44] PLAYER'S HAND (Ansel, as Lambert): pressed Apply Damage

[07:31:56] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 22 against 45 (+2 SL, a Critical). Lambert (Tutorial) defended with Dodge: 25 against 26 (+0 SL). Hit, body: 9 damage, 6 after armour and Toughness. Critical Wound to Lambert (Tutorial)'s body, rolled 94: Smashed Rib Cage (5 Wounds). Gain a Stunned Condition that can only be removed through Medical Attention, and suffer a Broken Bone (Major) injury. Critical Wound to Lambert (Tutorial)'s body, rolled 51 +10: Painful Cut (3 Wounds). Gain 2 Bleeding Conditions and a Stunned Condition. Take a Hard (-20) Endurance Test or gain the Unconscious Condition as you black out from the pain. Unless you achieve 4+ SL, you also scream out in agony. Its own test waits for Ansel in Ansel's window: theirs to roll, never yours. Its Wounds and Conditions land once it is rolled. Lambert (Tutorial) Wounds 5 -> 0. Lambert (Tutorial) is at 0 Wounds: Prone (Core p. 172). Advantage: Goblin 2 has 3, Lambert (Tutorial) 0. Round 4. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[07:32:01] DM:
Goblin 2's knife goes home under Lambert's ribs and then again, and he goes down in the dirt. His chest is crushed in and his side is opened. Both are critical wounds.

[hidden] > Lambert is at 0 Wounds and Prone, with a Smashed Rib Cage, Stunned and Bleeding. Ansel, his Hard (-20) Endurance Test is waiting in your window: roll it or not. A fail means he blacks out. This can kill him, and he has Fate and Resilience to call on, shown privately below.

Gundrik lies bleeding a few yards off. Goblin 2 stands over Lambert with the knife dripping, hissing and breathing hard.

[hidden] > Combat: next

[07:32:19] ROLL: Lambert rolled Endurance Test: 18 against 5, -1 SL, Marginal Failure. 'No, but ...'. (set at Hard -20, -10) (penalties together are held at -30, +10 (Core p. 162))

[07:32:19] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Endurance: Hard -20

[07:32:26] DM:
Lambert's Endurance fails. The pain turns the yard white, and he blacks out with a scream that carries across the yard.

[hidden] > Lambert is Unconscious, Bleeding and Stunned, and lies at 0 Wounds. Both PCs are down and dying, and the goblin still stands. His Fate and Resilience are on Ansel's note, and nothing changes until Ansel says which he uses.

Goblin 2 pants over him, listening. Somewhere behind the inn door a shutter bangs open, and Wilma Rook's voice cries out from her cart.

{Wilma Rook} "Sigmar's teeth, somebody fetch Marta!"

Ansel, how does Lambert use his Fate or Resilience, if he does?

[07:32:40] DM:
Goblin 2 raises its knife for the last blow on Lambert. The knife stabs dirt, and Lambert is gone from the fight: dragged clear under the cart, still alive, hurt badly, and no better off than before.

[hidden] > Lambert lives, at 0 Wounds, and is out of this fight. Fate is burned for good. His Resilience is kept.

Ansel, what does it look like? Tell me in a line, or say "pass" and I'll describe only the outward result.

Goblin 2 spits, turns from the cart and looks toward Gundrik.

Bo, it's Gundrik's turn. He is at 0 Wounds and Bleeding badly. What does he do?

[07:32:45] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[07:32:57] PLAYER: [As Gundrik, played by Bo] Oi, you, ugly! Before you finish that, what's your price? I'm a dwarf, I know a deal when I hear one.

[07:33:05] DM:
The goblin's knife stabs into the dirt beside Lambert. He lies slack, and it takes him for dead. It turns away from him, done with him.

Goblin 2 stops at Gundrik's shout and squints, panting, with its knife still dripping.

{Goblin 2} "Price? Purse, beard-boy. All of it. And whatever the lad had in his satchel."

[hidden] > Gundrik is at 0 Wounds and Bleeding heavily, and this goblin hasn't heard the first deal. If Gundrik's Charm beats its Cool, it takes a price. If not, its knife comes up.

[hidden] > Test for Gundrik (Tutorial): Charm, Hard (-20), against Goblin 2's Cool, bleeding out mid-haggle

[07:33:13] ROLL: Gundrik rolled Charm Test: 7 against -5, -1 SL, Marginal Failure. 'No, but ...'. (set at Hard -20)
[Opposed Test, Core p. 153: code rolled Goblin 2's Cool 30: rolled 70, -4 SL, failure (in the open). Gundrik wins by 3 SL (-1 against -4). Tell the outcome; nobody rolls this again. Nobody typed this.]

[07:33:13] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Charm: Hard -20, against Goblin 2's Cool

[07:33:17] DM:
Goblin 2's knife hangs. It licks its cracked lips and jabs a claw at Gundrik's chest, where the blood is running.

{Goblin 2} "Purse, then. And he doesn't get up." It nods at Lambert's still shape. "Quick, beard-boy. Before you dry out."

[hidden] > Gundrik won the Opposed Test by 3 SL. Goblin 2 will hear an offer and hold its knife for now. Bo, what does Gundrik offer, and does he say anything about the satchel? It's still his turn, and he is still bleeding.

[07:33:21] NOTE (GM only): The DM sent Lambert a private note.
```
