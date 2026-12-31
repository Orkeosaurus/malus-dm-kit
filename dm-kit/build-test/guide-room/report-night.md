# The whole practice-night fight

Night 2026-12-30_2128, scenario misfire,off-hand,surprise,ambushed, seed 32, sandbox fights held with the DM; 2026-12-31T02:47:25.791Z

## Checks

    PASS 0. the world is backed up first (J:\Malus Backups\malus-world-change\malus-20261231-022748)
    PASS 0. a fresh sandbox conversation (POST /new)
    PASS 0. sandbox fights held with the DM for the night (the PC test's own switch)
    PASS 0. POST /practice {start, only: misfire,off-hand,surprise,ambushed, cap: 60, seed: 32} starts windows.mjs
    INFO night: idle, 0 DM turns, run - (0 min)
    INFO night: on, 0 DM turns, run 1. misfire (1 min)
    INFO night: on, 2 DM turns, run 1. misfire (2 min)
    INFO night: on, 3 DM turns, run 1. misfire (3 min)
    INFO night: on, 4 DM turns, run 1. misfire (4 min)
    INFO night: on, 7 DM turns, run 1. misfire (5 min)
    INFO night: on, 9 DM turns, run 1. misfire (6 min)
    INFO night: on, 11 DM turns, run 1. misfire (7 min)
    INFO night: on, 15 DM turns, run 2. off-hand (8 min)
    INFO night: on, 18 DM turns, run 2. off-hand (9 min)
    INFO night: on, 24 DM turns, run 2. off-hand (10 min)
    INFO night: on, 27 DM turns, run 3. surprise (11 min)
    INFO night: on, 32 DM turns, run 3. surprise (12 min)
    INFO night: on, 36 DM turns, run 3. surprise (13 min)
    INFO night: on, 40 DM turns, run 3. surprise (14 min)
    INFO night: on, 46 DM turns, run 4. ambushed (15 min)
    INFO night: on, 50 DM turns, run 4. ambushed (16 min)
    INFO night: on, 53 DM turns, run 5. misfire (17 min)
    INFO night: on, 57 DM turns, run 5. misfire (18 min)
    INFO night: on, 58 DM turns, run 5. misfire (19 min)
    PASS 0. the night began
    PASS 0. the night ended
    INFO 0. the night's own report: dm-kit/practice/reports/2026-12-30_2128.md
    PASS 0. the hold lifted (fights back on fight-config.json's switch)
    PASS the run's records were saved (J:\Malus\repos\malus-dm-kit\dm-kit\panel\logs\practice\2026-12-30_2128)
    PASS 1. a fight began in the night (the tracker was made)
    FAIL 1. run "1. misfire": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it)
     got: {"why":"12 DM turns","cut":false,"dm_turns":12}
    INFO 1. run "1. misfire": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Pistol 100, Bo's Second Pistol 100
    INFO 1. run "1. misfire": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 12 DM turns, 2 rounds
    PASS 2. run "1. misfire": the DM ran the fight, not the desk
    PASS 2. run "1. misfire": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "1. misfire": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "1. misfire": the turn the fight's parts came had 101775 tokens in its conversation
    PASS 3. run "1. misfire": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "1. misfire": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "1. misfire": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
    PASS 4. run "1. misfire": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "1. misfire": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "1. misfire": Conditions given in the night: Lambert (Tutorial) engaged, Goblin 1 engaged, Gundrik (Tutorial) engaged, Goblin 2 engaged, Goblin 2 prone, Goblin 2 unconscious
    INFO 5. run "1. misfire": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "1. misfire": no NPC moved past its Run in one turn (0 NPC turns with moves)
    PASS 5. run "1. misfire": no NPC token moved by a player's login
    INFO 7. run "1. misfire": the DM's lines by kind: {"combat":6,"attack":3}
    INFO 7. run "1. misfire": 83 model lines in the run (the night's own report has the cost)
    INFO 7. run "1. misfire": a real conversation start in the night: 95683 tokens; the last before it: 92823 tokens (2026-12-30T14:36Z)
    FAIL 1. run "2. off-hand": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it)
     got: {"why":"14 DM turns","cut":false,"dm_turns":14}
    INFO 1. run "2. off-hand": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Hand Weapon 12, Bo's Hand Weapon 14
    INFO 1. run "2. off-hand": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 14 DM turns, 2 rounds
    PASS 2. run "2. off-hand": the DM ran the fight, not the desk
    PASS 2. run "2. off-hand": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "2. off-hand": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "2. off-hand": the turn the fight's parts came had 101936 tokens in its conversation
    PASS 3. run "2. off-hand": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "2. off-hand": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "2. off-hand": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
    PASS 4. run "2. off-hand": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "2. off-hand": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "2. off-hand": Conditions given in the night: Lambert (Tutorial) engaged, Orc 1 engaged, Gundrik (Tutorial) engaged, Gundrik (Tutorial) dualwielder, Orc 2 engaged, Orc 1 prone
    INFO 5. run "2. off-hand": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "2. off-hand": no NPC moved past its Run in one turn (0 NPC turns with moves)
    PASS 5. run "2. off-hand": no NPC token moved by a player's login
    INFO 7. run "2. off-hand": the DM's lines by kind: {"combat":6,"attack":4}
    INFO 7. run "2. off-hand": 68 model lines in the run (the night's own report has the cost)
    INFO 7. run "2. off-hand": a real conversation start in the night: 95722 tokens; the last before it: 95683 tokens (2026-12-31T02:29Z)
    FAIL 1. run "3. surprise": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it)
     got: {"why":"14 DM turns","cut":false,"dm_turns":15}
    INFO 1. run "3. surprise": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Stealth (Rural) 3, Ansel's Stealth (Rural) 4
    INFO 1. run "3. surprise": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 15 DM turns, 2 rounds
    PASS 2. run "3. surprise": the DM ran the fight, not the desk
    PASS 2. run "3. surprise": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "3. surprise": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "3. surprise": the turn the fight's parts came had 114184 tokens in its conversation
    PASS 3. run "3. surprise": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "3. surprise": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "3. surprise": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
    INFO    run "3. surprise": slip (late-lines): a reply's lines were carried out 40 s after it | > Combat: start Road thief
    INFO    run "3. surprise": note (sheet-attack): Lambert (Tutorial)'s attack on its own turn (Melee (Basic) attack on Road thief 2) was never fought by code: no fight line came | rolled an attack with Unarmed at Road thief 2 from the sheet
    PASS 4. run "3. surprise": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    FAIL 4. run "3. surprise": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
     got: ["Road thief 2: a second surprised effect","Road thief 1: a second engaged effect"]
    INFO 4. run "3. surprise": Conditions given in the night: Road thief 1 surprised, Road thief 2 surprised, Lambert (Tutorial) engaged, Road thief 2 engaged, Gundrik (Tutorial) engaged, Road thief 1 engaged
    INFO 5. run "3. surprise": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "3. surprise": no NPC moved past its Run in one turn (0 NPC turns with moves)
    PASS 5. run "3. surprise": no NPC token moved by a player's login
    INFO 7. run "3. surprise": the DM's lines by kind: {"test":1,"combat":7,"attack":2}
    INFO 7. run "3. surprise": 95 model lines in the run (the night's own report has the cost)
    INFO 7. run "3. surprise": a real conversation start in the night: 100473 tokens; the last before it: 95722 tokens (2026-12-31T02:35Z)
    FAIL 1. run "4. ambushed": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it)
     got: {"why":"12 DM turns","cut":false,"dm_turns":12}
    INFO 1. run "4. ambushed": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Perception 87, Ansel's Perception 92
    INFO 1. run "4. ambushed": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 12 DM turns, 1 rounds
    PASS 2. run "4. ambushed": the DM ran the fight, not the desk
    PASS 2. run "4. ambushed": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "4. ambushed": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "4. ambushed": the turn the fight's parts came had 109383 tokens in its conversation
    PASS 3. run "4. ambushed": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "4. ambushed": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    FAIL 6. run "4. ambushed": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
     got: ["own-roll: Lambert (Tutorial)'s unasked Perception roll was taken as it fell"]
    INFO    run "4. ambushed": slip (lines): a line that did not happen was never put right | A change the DM asked for did not happen: : Goblin 1 to Lambert (Tutorial), run ([Move] Goblin 1 stays where it is: it h
    PASS 4. run "4. ambushed": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "4. ambushed": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "4. ambushed": Conditions given in the night: Gundrik (Tutorial) surprised, Lambert (Tutorial) surprised
    INFO 5. run "4. ambushed": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "4. ambushed": no NPC moved past its Run in one turn (1 NPC turns with moves)
    INFO 5. run "4. ambushed": the longest NPC turn: Goblin 1, round 1, 0 of 16 yd
    PASS 5. run "4. ambushed": no NPC token moved by a player's login
    INFO 7. run "4. ambushed": the DM's lines by kind: {"test":1,"combat":5,"attack":4}
    INFO 7. run "4. ambushed": 47 model lines in the run (the night's own report has the cost)
    INFO 7. run "4. ambushed": a real conversation start in the night: 97454 tokens; the last before it: 100473 tokens (2026-12-31T02:39Z)
    FAIL 1. run "5. misfire": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it)
     got: {"why":"stopped","cut":true,"dm_turns":7}
    INFO 1. run "5. misfire": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Pistol 100
    INFO 1. run "5. misfire": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 7 DM turns, 1 rounds
    PASS 2. run "5. misfire": the DM ran the fight, not the desk
    PASS 2. run "5. misfire": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "5. misfire": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "5. misfire": the turn the fight's parts came had 103689 tokens in its conversation
    PASS 3. run "5. misfire": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "5. misfire": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "5. misfire": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
    INFO    run "5. misfire": slip (late-lines): a reply's lines were carried out 26 s after it | > Combat: start Goblin
    PASS 4. run "5. misfire": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "5. misfire": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "5. misfire": Conditions given in the night: Lambert (Tutorial) engaged, Goblin 1 engaged
    INFO 5. run "5. misfire": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "5. misfire": no NPC moved past its Run in one turn (1 NPC turns with moves)
    INFO 5. run "5. misfire": the longest NPC turn: Goblin 1, round 1, 0 of 16 yd
    PASS 5. run "5. misfire": no NPC token moved by a player's login
    INFO 7. run "5. misfire": the DM's lines by kind: {"combat":6,"attack":4}
    INFO 7. run "5. misfire": 53 model lines in the run (the night's own report has the cost)
    INFO 7. run "5. misfire": a real conversation start in the night: 94647 tokens; the last before it: 97454 tokens (2026-12-31T02:42Z)
    FAIL 8. code finished every attack, Critical Wound, misfire and Blast it began
     got: ["5. misfire: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] An attack could not be finished by code (skill is not defined). The card said: Goblin 1 hit Lambert (Tutorial), won by 3 SL: 10 damage to the left leg. Nothing was applied. Work it out by the book and name i"]
    INFO 8. came up (runs): a Critical Wound (1, 2, 3); an Oops! (1, 2, 5); a misfire (#119) (1, 5); two weapons (#122) (2, 3); Surprise (#123, #124) (3); Engaged (#85, #133) (1, 2, 3, 4, 5); outnumbering (#85) (2); a hit held for Fortune (4)
    INFO 8. 1. misfire: attacks with the other hand (Pistol): Bo rolled an attack with Pistol at Goblin 1 from the sheet
    INFO 8. 2. off-hand: attacks with the other hand (Dagger): Ansel rolled an attack with Dagger at Orc 1 from the sheet; Ansel rolled an attack with Dagger at Orc 1 from the sheet
    INFO 8. 5. misfire: attacks with the other hand (Pistol): Bo rolled an attack with Pistol at Goblin 1 from the sheet
    INFO 8. never came up, so not proved: a scatter (#120); a Blast (#121); a Deathblow; a shot into a melee; a fall
    PASS 8. no error from a narrator module file in the hidden Claude login's window
    INFO 8. other errors in that window: 3x TypeError: undefined. Cannot read properties of undefined (reading 'system') | [Detected 2 packages: system:wfrp4e(10.1.2), warhammer-lib(3.5.1)] |     at WeaponTest.computeTargetNumber (http://localh || 3x TypeError: undefined. Cannot read properties of undefined (reading 'actor') | [Detected 2 packages: system:wfrp4e(10.1.2), warhammer-lib(3.5.1)] |     at WFRP_Utility.getSpeaker (http://localhost:3000 || 1x ReferenceError: undefined. skill is not defined | [Detected 2 packages: system:wfrp4e(10.1.2), warhammer-lib(3.5.1)] |     at TraitTest.computeTargetNumber (http://localhost:30000/systems/wfrp4e/wfrp4
    PASS 8. no error in the bridge's log while the night ran

8 check(s) FAILED

# The night's transcript

## 1. misfire (12 DM turns)

```
[21:28:53] PLAYER: [As Gundrik, played by Bo] Set up a shooting fight for us: two goblins out in the open yard, four yards from us and in plain sight, on our side of the pen fence and not in the pen. Both are in the fight from the start, and they come at us. Gundrik has two loaded pistols, one in each hand, with powder and shot on the sheet already. Start the fight now.

[21:29:09] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to goblin 1

[21:29:18] DM:
Both goblins are in the yard, in plain sight, and the fight starts now. I'm setting up the tracker.

Two goblins stand in the open yard, four yards off, between you and the pen fence. They have rusty blades out and yellow teeth showing.

{Goblin} "Shinies! Give us the shinies!"

The nearer one is already scuttling forward, and the other follows. This can kill, and the inn door is a yard behind you if the party wants out.

[hidden] > Combat: start Goblin

[21:29:22] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 2 (20), 4. Goblin 1 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[21:29:26] DM:
Both goblins are within reach of Lambert now, the nearer one at his north and the other to his north-west. Gundrik has them four yards off.

{Goblin} "Shinies! Shinies!"

Lambert, it's your turn. What do you do?

[21:29:58] PLAYER'S HAND (Ansel, as Lambert): targeted Goblin 1

[21:30:43] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Goblin 1 from the sheet

[21:30:45] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 1 (Unarmed): 60 against 35 (-3 SL). Goblin 1 defended with Dodge Test: 64 against 35 (-3 SL). Miss: Goblin 1 won by 0 SL. Advantage: Lambert (Tutorial) has 0, Goblin 1 1. Round 1. Next: Gundrik (Tutorial)'s turn.

[21:30:45] DM (blow desk):
The goblin ducks aside, cackling.

[21:30:58] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Pistol at Goblin 1 from the sheet

[21:31:18] PLAYER'S HAND (Bo, as Gundrik): pressed Apply Blackpowder Shock

[21:31:28] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 1 (Pistol): 100 against 48 (-6 SL, a Fumble). Miss: the shot failed. Gundrik (Tutorial)'s Pistol misfired (Core p. 160): it exploded in their hand. 8 damage to their right arm, the units die as its SL: 4 after armour and Toughness. Gundrik (Tutorial) Wounds 14 -> 10. The Pistol is destroyed: off Gundrik (Tutorial)'s sheet. Gundrik (Tutorial) fumbled. Oops!, rolled 57: Your melee weapon jars badly, or ranged weapon malfunctions or slightly breaks - your weapon suffers 1 Damage. Next round, you will act last regardless of Initiative order, Talents, or special rules as you recover. (not applied: play it; Wounds it costs are a "> Damage:" line). Round 1. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk, or charge), Miri 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: fights with its own blade until half Wounds, then flees.
Goblin 1: Wounds 11/11, Adv 1. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 1, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: fights with its own blade until half Wounds, then flees.

[21:31:34] DM:
The shot never leaves the barrel. Gundrik's pistol bursts in his hand with a flat bang, and the shards tear his right arm. The pistol is gone.

[hidden] > The oops result: next round Gundrik acts last, whatever the initiative order.

Both goblins are still up. Goblin 1 is on Lambert and Goblin 2 is two yards from Gundrik.

Gundrik, do you have anything else this turn, or is your turn done?

[21:31:48] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token to Goblin 2

[21:32:05] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[21:32:05] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: fights with its own blade until half Wounds, then flees.
Goblin 1: Wounds 11/11, Adv 1. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 1, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: fights with its own blade until half Wounds, then flees.

[21:32:08] DM:
Goblin 2 goes at Gundrik, and Goblin 1 goes at Lambert.

[hidden] > Attack: Goblin 2 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[21:32:26] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Dodge (30)

[21:32:27] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Gundrik (Tutorial) (Weapon): 64 against 25 (-4 SL). Gundrik (Tutorial) defended with Dodge: 1 against 30 (+3 SL). Miss: Gundrik (Tutorial) won by 7 SL. Advantage: Goblin 2 has 0, Gundrik (Tutorial) 1. Round 1. Next: Goblin 1's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 1. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 1, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: fights with its own blade until half Wounds, then flees.

[21:32:27] DM (blow desk):
The goblin's blade chops empty air beside Gundrik.

[21:32:42] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[21:32:43] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Lambert (Tutorial) (Weapon): 89 against 35 (-5 SL). Lambert (Tutorial) defended with Dodge: 11 against 26 (+1 SL). Miss: Lambert (Tutorial) won by 6 SL. Advantage: Goblin 1 has 0, Lambert (Tutorial) 1. Round 1. Next: Lambert (Tutorial)'s turn.

[21:32:43] DM (blow desk):
The goblin's wild stab skitters off the cobbles by Lambert.

[21:32:59] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Goblin 1 from the sheet

[21:33:00] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 1 (Unarmed): 46 against 45 (+0 SL). Goblin 1 defended with Dodge Test: 75 against 35 (-4 SL). Hit, body: 7 damage, 2 after armour and Toughness. Goblin 1 Wounds 11 -> 9. Advantage: Lambert (Tutorial) has 2, Goblin 1 0. Round 2. Next: Gundrik (Tutorial)'s turn.

[21:33:00] DM (blow desk):
The goblin yelps as the blow takes it in the body.

[hidden] > Goblin 1, body: 2 Wounds lost.

[21:33:16] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Second Pistol at Goblin 2 from the sheet

[21:33:35] PLAYER'S HAND (Bo, as Gundrik): pressed Apply Blackpowder Shock

[21:33:47] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 2 (Second Pistol): 100 against 38 (-7 SL, a Fumble). Miss: the shot failed. Gundrik (Tutorial)'s Second Pistol misfired (Core p. 160): it exploded in their hand. 8 damage to their right arm, the units die as its SL: 4 after armour and Toughness. Gundrik (Tutorial) Wounds 10 -> 6. The Second Pistol is destroyed: off Gundrik (Tutorial)'s sheet. Gundrik (Tutorial) fumbled. Oops!, rolled 70: You stumble badly, finding it hard to right yourself. Lose your next Move. (not applied: play it; Wounds it costs are a "> Damage:" line). Round 2. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: fights with its own blade until half Wounds, then flees.
Goblin 1: Wounds 9/11, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 2) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: fights with its own blade until half Wounds, then flees.

[21:33:51] DM:
Gundrik's second pistol bursts in his hand just like the first. The shards tear into his right arm again, and both pistols are gone.

[hidden] > Oops! result: Gundrik loses his next Move.

[hidden] > Retreat, surrender or parley are all open if the fight turns bad. The inn door is a yard behind Gundrik.

Goblin 2 is still on Gundrik, and Goblin 1, now bleeding, is on Lambert.

Gundrik, what do you do with the rest of your turn?

[21:33:59] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Unarmed at Goblin 2 from the sheet

[21:34:05] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 2 (Unarmed): 11 against 42 (+3 SL, a Critical). Goblin 2 defended with Dodge Test: 24 against 35 (+1 SL). Hit, body: 4 damage, 0 after armour and Toughness. Critical Wound to Goblin 2's body, rolled 98: Broken Collar Bone (5 Wounds). Gain the @Condition[Unconscious] Condition until you receive Medical Attention, and suffer a Broken Bone (Major) injury. Goblin 2 Wounds 11 -> 6. Advantage: Gundrik (Tutorial) has 1, Goblin 2 0. Round 2. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 6/11, Adv 0. No Move. Unconscious: it can do nothing this Turn (p. 169). Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (no Move). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: fights with its own blade until half Wounds, then flees.
Goblin 1: Wounds 9/11, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 2) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: fights with its own blade until half Wounds, then flees.

[21:34:10] DM:
Gundrik's bare fist cracks into Goblin 2's shoulder. The goblin's dodge was not quite enough, and the bone gives with a wet snap. Goblin 2 drops to the cobbles, out cold, and the blade slips from its fingers.

Goblin 1 is still up, bleeding, with Lambert pressing it.

Gundrik, is your turn done?

[21:34:15] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[21:34:15] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 6/11, Adv 0. No Move. Unconscious: it can do nothing this Turn (p. 169). Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (no Move). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: fights with its own blade until half Wounds, then flees.
Goblin 1: Wounds 9/11, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 2) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: fights with its own blade until half Wounds, then flees.

[21:34:17] DM:
Goblin 2 lies senseless in the dirt. Goblin 1 snarls and goes for Lambert.

[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[21:34:36] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[21:34:52] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Lambert (Tutorial) (Weapon): 15 against 25 (+1 SL). Lambert (Tutorial) defended with Dodge: 100 against 46 (-6 SL). Hit, body: 14 damage, 11 after armour and Toughness. Lambert (Tutorial) Wounds 12 -> 1. Advantage: Goblin 1 has 1, Lambert (Tutorial) 0. Round 2. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[21:34:55] DM:
Lambert fumbles his dodge, and Goblin 1's blade bites deep into his body. He is barely on his feet, and the next blow could kill him.

[hidden] > Lambert is at 1 Wound. This can kill. Retreat, surrender or parley are still open: Goblin 2 is out cold, Goblin 1 is the only foe on its feet, and the inn door is seven yards north.

[hidden] > Combat: next

Lambert, it's your turn. What do you do?
```

## 2. off-hand (14 DM turns)

```
[21:35:02] PLAYER: [As Gundrik, played by Bo] Put two orcs in the open yard, on our side of the pen fence and within arm's reach of us, and we fight. Both are in the fight from the start. Gundrik and Lambert both hold a hand weapon in one hand and a dagger in the other, and Gundrik has the talent for striking with both; it is all on the sheets already. Start the fight now.

[21:35:27] DM:
[hidden] > Set-up: two Orcs are placed in the open yard, one within reach of Gundrik and one within reach of Lambert, and the fight starts now. Miri's player isn't logged in, so her copy stays out of it. Type `/bug <what happened>` in the chat to save a report for fixing.

Two green-skinned orcs have come in off the road and stand in the yard, close enough to smell. One is at Gundrik's side and the other at Lambert's. Both have cleavers out.

{Orc 1} "Meat!"

Steel is out. Two orcs make this a real fight, and it can kill. Both sides can still break off, parley or run for the inn door.

[hidden] > Combat: start Orc 1, Orc 2

[21:35:30] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Orc 1 (20), 4. Orc 2 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[21:35:33] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to Orc 1

[21:35:36] DM:
The Old Toll Inn's stable yard is cold, grey and trampled, and the hour is nine in the morning. The yard smells of horse dung, wet straw and orc. Iron rings faintly from the smithy beyond the gate.

Orc 1 stands beside Gundrik, east of him and close enough to strike. Orc 2 stands beside Lambert, also to his east, with its cleaver already out. Miri is a few paces off with Gerlinde Ferlleben, and neither has drawn steel. Wilma Rook, the pedlar, is ten yards north by her cart. She has stopped haggling with the air.

The inn door is a few yards north. The road lies beyond the gate. Parleying, backing off and running are all still open, though neither orc looks like it wants to talk.

[hidden] > Lambert, Orc 2 is in reach on your east side. It is your turn.

Ansel, what does Lambert do?

[21:35:51] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Dagger at Orc 1 from the sheet

[21:35:52] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Orc 1 (Dagger): 71 against 35 (-4 SL). Orc 1 defended with Weapon (Choppa): 17 against 35 (+2 SL). Miss: Orc 1 won by 6 SL. Advantage: Lambert (Tutorial) has 0, Orc 1 1. Round 1. Next: Gundrik (Tutorial)'s turn.

[21:35:52] DM (blow desk):
The orc ducks its head and the blade skims past, and it grins.

[21:36:07] PLAYER'S HAND (Bo, as Gundrik): targeted Orc 1

[21:36:22] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Hand Weapon from the sheet

[21:36:24] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Orc 1 (Hand Weapon): 12 against 82 (+7 SL). Orc 1 defended with Weapon (Choppa): 43 against 45 (+0 SL). Hit, body: 13 damage, 6 after armour and Toughness. Orc 1 Wounds 14 -> 8. Advantage: Gundrik (Tutorial) has 1, Orc 1 0. Round 1. Next: Orc 1's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 1: Wounds 8/14, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik, Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik, Lambert: Disengage needs more Advantage (has 0, Gundrik 1, Lambert 0) or its Action; Fleeing gives each +1 Advantage and a free attack at +20 first. Outnumbered 2 to 1 by Gundrik, Lambert: they get +20 to hit it, and it loses 1 Advantage at the Round's end. Plan: keeps on the nearest foe.
Orc 2: Wounds 14/14, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Gundrik 3 (walk, or charge), Miri 4 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). Plan: keeps on the nearest foe.

[21:36:24] DM (blow desk):
The orc roars as the blow lands on its body.

[hidden] > Orc 1, body: 6 Wounds lost.

[21:36:24] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 1. It is Orc 1's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 1: Wounds 8/14, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik, Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik, Lambert: Disengage needs more Advantage (has 0, Gundrik 1, Lambert 0) or its Action; Fleeing gives each +1 Advantage and a free attack at +20 first. Outnumbered 2 to 1 by Gundrik, Lambert: they get +20 to hit it, and it loses 1 Advantage at the Round's end. Plan: keeps on the nearest foe.
Orc 2: Wounds 14/14, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Gundrik 3 (walk, or charge), Miri 4 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). Plan: keeps on the nearest foe.

[21:36:27] DM:
{Orc 1} "Gonna eat your liver, little beard!"

[hidden] > Attack: Orc 1 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Orc 2 on Lambert (Tutorial)
[hidden] > Combat: next

[21:36:40] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (62)

[21:36:41] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Orc 1 attacked Gundrik (Tutorial) (Weapon (Choppa)): 51 against 35 (-2 SL). Gundrik (Tutorial) defended with Hand Weapon: 80 against 72 (-1 SL). Miss: Gundrik (Tutorial) won by 1 SL. Advantage: Orc 1 has 0, Gundrik (Tutorial) 2. Round 1. Next: Orc 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 14/14, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Gundrik 3 (walk, or charge), Miri 4 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). Plan: keeps on the nearest foe.

[21:36:41] DM (blow desk):
The orc's cleaver hacks the air beside Gundrik and thuds into the mud.

[21:36:44] PLAYER'S HAND (Ansel, as Lambert): pressed Roll Dual Wielder Attack

[21:36:52] PLAYER'S HAND (Bo, as Gundrik): pressed Roll Dual Wielder Attack, and sent the roll window it opened

[21:36:53] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Orc 1 (Dagger): 21 against 82 (+7 SL). Orc 1 defended with Weapon (Choppa): 28 against 35 (+1 SL). Hit, right leg: 10 damage, 3 after armour and Toughness. Orc 1 Wounds 8 -> 5. Dual Wielder's second strike (Core p. 136): Gundrik (Tutorial)'s defences are at -10 until the start of its next Turn. Advantage: Gundrik (Tutorial) has 3, Orc 1 0. Round 1. Next: Orc 2's turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 14/14, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Gundrik 3 (walk, or charge), Miri 4 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). Plan: keeps on the nearest foe.

[21:36:57] DM:
Orc 1 grunts as a second blade bites into its right leg. It is bleeding, but it is still on its feet.

{Orc 2} "Hold still, longshanks!"

[hidden] > Attack: Orc 2 on Lambert (Tutorial)
[hidden] > Combat: next

[21:36:57] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Hand Weapon (55)

[21:36:59] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Attack: Orc 2 on Lambert (Tutorial)" did nothing: Orc 2's Action this Round is made, and it has only the one. Tell no second blow. Its turn ends with "> Combat: next". Only if a rule gives it one more attack this Round (a trait, Frenzy), write the line again with ", extra". The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[21:37:00] DM:
[hidden] > Combat: next

[21:37:08] PLAYER'S HAND (Bo, as Gundrik): pressed Apply Damage

[21:37:10] PLAYER'S HAND (Ansel, as Lambert): chose: Hit, right arm: take it now

[21:37:11] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Orc 2 attacked Lambert (Tutorial) (Weapon (Choppa)): 23 against 35 (+1 SL). Lambert (Tutorial) defended with Hand Weapon: 83 against 55 (-3 SL). Hit, right arm: 12 damage, 9 after armour and Toughness. Lambert (Tutorial) Wounds 12 -> 3. Advantage: Orc 2 has 1, Lambert (Tutorial) 0. Round 2. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.

[21:37:14] DM:
Orc 2's cleaver chops into Lambert's right arm. He is badly hurt and has 3 Wounds left. Orc 2 grins and sets itself for another swing.

This can kill him. Backing off, calling for terms or running for the inn door are still open. Fortune and Fate are on his sheet if it comes to that.

Ansel, what does Lambert do?

[21:37:31] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Dagger at Orc 1 from the sheet

[21:37:32] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Orc 1 (Dagger): 55 against 35 (-2 SL, a Fumble). Orc 1 defended with Weapon (Choppa): 95 against 35 (-6 SL). Hit, right arm: 9 damage, 2 after armour and Toughness. Orc 1 Wounds 5 -> 3. Lambert (Tutorial) fumbled. Oops!, rolled 49: Your melee weapon jars badly, or ranged weapon malfunctions or slightly breaks - your weapon suffers 1 Damage. Next round, you will act last regardless of Initiative order, Talents, or special rules as you recover. (not applied: play it; Wounds it costs are a "> Damage:" line). Advantage: Lambert (Tutorial) has 1, Orc 1 0. Round 2. Next: Gundrik (Tutorial)'s turn.

[21:37:37] DM:
A wild dagger stroke catches Orc 1's right arm, and the blade jars badly as it lands. The weapon is notched, and Lambert will be slow to recover next round.

Orc 1 is bleeding from two wounds and swaying, but it is still up.

Bo, what does Gundrik do?

[21:37:41] ROLL: [Fight, from the DM Helper.] The tracker is on round 2, Lambert's turn (a player's). Your reply told the table Gundrik's turn. The table goes by the tracker. Lambert's Action this Round is made: offer no other, unless a line of code's has just given them a Deathblow or a second strike. If Lambert's player has ended their turn, write "> Combat: next" and nothing else. If not, put it right in one line now: say whose turn it is and ask Lambert only whether they still move or are done. Tell nothing of Gundrik's turn before the tracker is on it.

[21:37:43] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[21:37:43] DM:
Lambert's Action is spent this round. Ansel, does Lambert still move, or is he done?

[21:37:44] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[21:37:45] DM:
Lambert's turn is over. Bo, what does Gundrik do?

[21:37:58] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Hand Weapon at Orc 1 from the sheet

[21:38:01] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Orc 1 (Hand Weapon): 14 against 92 (+8 SL). Orc 1 defended with Weapon (Choppa): 8 against 35 (+3 SL). Hit, left leg: 11 damage, 4 after armour and Toughness. Critical Wound to Orc 1's left leg, rolled 13 +10: Twisted Ankle (1 Wounds). You go over your ankle, hurting it. Agility Tests suffer a -10 penalty for [[/r 1d10]] rounds. Orc 1 Wounds 3 -> 0. Orc 1 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Advantage: Gundrik (Tutorial) has 4, Orc 1 0. Round 2. Next: Orc 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 14/14, Adv 1. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 3 (walk), Miri 4 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Lambert: Disengage needs more Advantage (has 1, Lambert 1) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: keeps on the nearest foe.

[21:38:04] DM:
Orc 1's left leg folds under it with a crack, and the orc crashes down in the mud and stays there. It is still breathing but out of the fight.

Orc 2 is alone now, and the cleaver is still in its fist.

{Orc 2} "Little one bleeds! I smell it!"

[hidden] > Attack: Orc 2 on Lambert (Tutorial)
[hidden] > Combat: next

[21:38:16] PLAYER'S HAND (Bo, as Gundrik): pressed Roll Dual Wielder Attack, and sent the roll window it opened

[21:38:16] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Hand Weapon (55)

[21:38:18] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Orc 2 attacked Lambert (Tutorial) (Weapon (Choppa)): 67 against 45 (-2 SL). Lambert (Tutorial) defended with Hand Weapon: 14 against 65 (+5 SL). Miss: Lambert (Tutorial) won by 7 SL. Advantage: Orc 2 has 0, Lambert (Tutorial) 2. Round 2. Next: Lambert (Tutorial)'s turn.

[21:38:18] DM (blow desk):
The orc's wild swing whistles past Lambert, and it curses in its own tongue.
```

## 3. surprise (14 DM turns)

```
[21:38:22] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Orc 1 (Dagger): 41 against 102 (+7 SL). Orc 1 defended with Weapon (Choppa): 54 against 15 (-4 SL). Hit, right arm: 15 damage, 8 after armour and Toughness. Critical Wound to Orc 1's right arm, rolled 30 +80: Severed Finger (4 Wounds). You gape in horror as a finger flies &mdash; Amputation (Average). Gain a @Condition[Bleeding] condition. Orc 1 Wounds 0 -> 0. Dual Wielder's second strike (Core p. 136): Gundrik (Tutorial)'s defences are at -10 until the start of its next Turn. Advantage: Gundrik (Tutorial) has 4, Orc 1 0. No fight on the combat tracker.

[21:38:23] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Combat: next" did nothing: it failed in Foundry (Cannot read properties of undefined (reading '_id')).

[21:38:25] PLAYER: [As Gundrik, played by Bo] Run an ambush test on the High Road: two road thieves come along it, they have not seen us, and we lie hidden behind the rocks ten yards from where they pass. Call our Stealth now, and the fight starts when they are here.

[21:38:40] ROLL: Lambert rolled Stealth (Rural) Test: 4 against 56, +5 SL, Impressive Success. 'Yes, and ...'. (set at Challenging +0)

[21:38:40] PLAYER'S HAND (Ansel, as Lambert): rolled Stealth (Rural) from the sheet

[21:38:43] ROLL: Gundrik rolled Stealth (Rural) Test: 3 against 100, +10 SL, Astounding Success. 'Yes, perfectly!'. (set at Challenging +0, +50)

[21:38:43] PLAYER'S HAND (Bo, as Gundrik): rolled Stealth (Rural) from the sheet

[21:38:50] DM:
Smoke from the smithy chimney drifts across the stable yard of the Old Toll Inn, and the morning is cool and damp. Hooves shift in the pens, and from the gate end comes the slow ring of Udo's hammer.

{Wilma/f} "Rope for climbing, rope for hanging, same rope, dear!"

Wilma Rook stands outside the inn door with her cart, calling her wares at anyone who passes. Gerlinde Ferlleben, hired by Gundrik, waits in the yard beside the party. The inn door is to the north, the gate and smithy lie east, and a west door leads out past the walls.

The party knows the road over the pass is safe by day only. They also owe Udo Brenner a sealed letter, to be carried to the smith at Kettleford by Wellentag, 4 Pflugzeit. That is three days away.

Gundrik, Wilma has spotted the party and is looking your way with a coil of rope over her arm. What do you do?

[hidden] > (OOC) This is the test sandbox. It is played with copies of your characters, and nothing here counts in the campaign. You can roll, buy, bleed and die freely until a reset. You can play freely, ask for any line of the "Sandbox test card" journal, or give orders out of character ("put six orcs on the ridge").
[hidden] > Pick who you play in "Playing as" (the DM's strip). A plain line in the chat is your character, and `/me` is an action. (Brackets) or `/ooc` is table talk, and `/w gm` is private. `/rules` asks the rules clerk privately, `/look` shows your PC's view, and `/bug <what happened>` saves a report for fixing.
[hidden] > (OOC) The roll that just came in, Gundrik against "Orc 1", belongs to no fight on this map. There is no orc here and no fight on the tracker, and the reset has just run. I'm treating it as left over from before the reset: it changes nothing now. The same goes for Lambert's open Infection test. If you want an orc fight, say so and I'll set it up.

[21:38:55] PLAYER: [As Lambert, played by Ansel] Lambert Lambert keeps still in the shadow of the wall, out of Wilma's line of sight, and waits for the foes to come close.

[21:39:00] PLAYER: [OOC chat] Bo: (Stealth was an astounding success. Gundrik stays hidden behind the rocks. Where are the road thieves? I'm ready to strike while they're surprised.)

[21:39:06] DM:
Setting up the High Road ambush now: the thieves go on the map first, then your Stealth test.

[21:39:08] PLAYER: [OOC chat] Ansel: (Where are the road thieves on the High Road? Lambert is still hidden and wants to strike while they're surprised.)

[21:39:16] DM:
Smoke and wet rock give way to the cold of a pass, where the road runs between high shoulders of scree and boulders.

Boots scuff on the mud somewhere along the road, two walkers by the sound, and they aren't hurrying. Neither has called out or looked toward the rocks.

[hidden] > (OOC) Set-up: Gundrik and Lambert are placed on the High Road. Miri's player isn't here, so Miri stays at the inn. The two road thieves are on the map, hidden, and you've said you lie behind the rocks ten yards off. The Stealth rolls that came in earlier, before this place existed, are unused. Roll these instead.
[hidden] > Stakes: a pass means the thieves stay unaware, and you strike first, with them Surprised (no Move, no Action, no defence; Core pp. 156-157). A failure means they spot you before you can spring it, and there's no Surprise for either side. Rocks for cover and thieves who aren't looking make it Average (+20).
[hidden] > Test for Gundrik and Lambert: Stealth (Rural), Average (+20), against Road thief 1's Perception, hidden

[21:39:22] DM:
The boots keep coming from the east along the road, still out of sight, and the sound is growing slowly. Nothing on the road has changed yet, and nobody has called out.

[hidden] > (OOC) Bo, Ansel: no Stealth result has reached me. Please roll it with the gold "Roll" button on my last message, because a result you typed doesn't count. The thieves are about 28 to 30 yards east along the road, walking west. The test decides whether you hold Surprise when they arrive.
[hidden] > (OOC) Ansel, Lambert's "Wilma's line of sight" belongs to the inn, so I'm ignoring it. I take it that Lambert stays still and waits, and the Stealth roll covers his hiding.

[21:39:26] ROLL: Gundrik rolled Stealth (Rural) Test: 13 against 120, +11 SL, Astounding Success. 'Yes, perfectly!'. (set at Average +20, +50)
[Opposed Test, Core p. 153: code rolled Road thief 1's Perception 50: rolled 34, +2 SL, success (hidden: the Claude login's alone; never read its numbers out). Gundrik wins by 9 SL (+11 against +2). Tell the outcome; nobody rolls this again. Nobody typed this.]

[21:39:26] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Stealth (Rural): Average +20, against Road thief 1's Perception

[21:39:27] ROLL: Lambert rolled Stealth (Rural) Test: 25 against 76, +5 SL, Impressive Success. 'Yes, and ...'. (set at Average +20)
[Opposed Test, Core p. 153: code rolled Road thief 1's Perception 50: rolled 34, +2 SL, success (hidden: the Claude login's alone; never read its numbers out). Lambert wins by 3 SL (+5 against +2). Tell the outcome; nobody rolls this again. Nobody typed this.]

[21:39:27] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Stealth (Rural): Average +20, against Road thief 1's Perception

[21:39:33] DM:
Gundrik's Stealth holds perfectly. The two road thieves come on along the pass, and neither of them so much as glances toward the rocks.

They are close enough now to hear. {Road thief/m} "...and I say the pedlar's cart came this way, so we wait at the bend."

One of them carries a cudgel through his belt, and the other a short blade. Neither has a bow or a sling.

[hidden] > Astounding Success on a Critical: the extra is a fact, the thieves' arms above. For the opening blow, ask Bo for the choice. Lambert's own Stealth roll is still open, so the fight starts once it's in.

Ansel, Lambert still has his Stealth test open. Roll it with the gold button on my earlier message. Bo, the thieves are almost level with the rocks. Does Gundrik wait for Lambert, or does he go?

[21:39:45] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik doesn't wait. He comes up out of the rocks and goes for the cudgel man while both thieves are still looking down the road.

[21:39:49] DM:
The thieves come level with the rocks, ten yards off, and stop where the road bends. The one with the cudgel is mid-word when the others in the pass move.

[hidden] > Both of you won the test, so the thieves are Surprised: no Move, no Action and no defence until the round ends or after the first attack on them. A blow at them in melee gets +20, which code adds.
[hidden] > Retreat and surrender are possible for the thieves once the blades are out; they are road thieves, not killers by trade.

[hidden] > Combat: start Road thief

[21:39:53] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Road thief 1 (30), 3. Road thief 2 (30), 4. Gundrik (Tutorial) (30). It is Lambert (Tutorial)'s turn.

[21:39:57] DM:
Combat didn't start last time, so I'm starting it again. Gundrik's move on the cudgel man waits for the initiative order.

[hidden] > Combat: start Road thief

[21:39:59] ROLL: Combat was already running; 0 joined, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Road thief 1 (30), 3. Road thief 2 (30), 4. Gundrik (Tutorial) (30). It is Lambert (Tutorial)'s turn.

[21:40:02] DM:
The pass road runs east between rock and scree, ground wet and brown. Two road thieves stand in the mud, 12 and 14 yards from Lambert, with their eyes on the bend and not on the rocks.

One has a cudgel through his belt and the other a short blade. Both are Surprised: for now they can't move, act or defend. The way back is the pass road, one yard behind you.

[hidden] > Round 1. Lambert has the first turn. A melee blow at a Surprised foe gets +20, which code adds.

Ansel, it's Lambert's turn. What does he do?

[21:40:03] DM:
Nothing has changed: it's still round 1 and Lambert's turn. The two thieves stand Surprised in the mud, 12 and 14 yards east.

Ansel, what does Lambert do?

[21:40:04] PLAYER'S HAND (Ansel, as Lambert): targeted Road thief 2

[21:40:20] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to Road thief 2

[21:40:37] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Road thief 2 from the sheet

[21:40:38] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Road thief 2 (Unarmed): 91 against 55 (-4 SL). Road thief 2 did not defend (Surprised). Miss: the attack failed. Road thief 2 is no longer Surprised. Advantage: Lambert (Tutorial) has 0, Road thief 2 0. Round 1. Next: Road thief 1's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 1: Wounds 12/12, Adv 0. No Move. Surprised: no Move and no Action this Turn (p. 169). Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Gundrik 8 (no Move). Also Prejudice (Choose one), Weapon (4). Plan: none set.
Road thief 2: Wounds 12/12, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 10 (run). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[21:40:41] DM:
Lambert's blow misses, and Road thief 2 jerks awake with a snarl. Road thief 1 is still caught flat-footed and does nothing.

[hidden] > Combat: next
[hidden] > Attack: Road thief 2 on Lambert (Tutorial)
[hidden] > Combat: next

[21:40:54] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[21:41:09] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Road thief 2 attacked Lambert (Tutorial) (Weapon): 19 against 30 (+2 SL). Lambert (Tutorial) defended with Dodge: 77 against 26 (-5 SL). Hit, left leg: 14 damage, 11 after armour and Toughness. Lambert (Tutorial) Wounds 12 -> 1. Advantage: Road thief 2 has 1, Lambert (Tutorial) 0. Round 1. Next: Road thief 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 1: Wounds 12/12, Adv 0. No Move. Surprised: no Move and no Action this Turn (p. 169). Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Gundrik 8 (no Move). Also Prejudice (Choose one), Weapon (4). Plan: none set.
Road thief 2: Wounds 12/12, Adv 1. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 10 (run). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 1, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[21:41:15] DM:
The blow bites into Lambert's left leg and leaves him at 1 Wound. Road thief 1 is still frozen where he stands.

[hidden] > Lambert is at 1 Wound, and another hit can drop him. He still defends himself, and Retreat and Surrender are real options. Ansel can use Fortune or Fate on a blow that would kill him, and I'll ask which when it comes.

[hidden] > Combat: next
[hidden] > Attack: Road thief 2 on Lambert (Tutorial)
[hidden] > Combat: next

[21:41:17] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Attack: Road thief 2 on Lambert (Tutorial)" did nothing: Road thief 2's Action this Round is made, and it has only the one. Tell no second blow. Its turn ends with "> Combat: next". Only if a rule gives it one more attack this Round (a trait, Frenzy), write the line again with ", extra". The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[21:41:19] DM:
Road thief 2 has already used his blow this round. Road thief 1 is still caught flat-footed.

[hidden] > Combat: next

[21:41:27] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token to Road thief 1

[21:41:40] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger from the sheet

[21:41:42] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Road thief 1 (Dagger): 86 against 92 (+1 SL). Road thief 1 did not defend (Surprised). Hit, left leg: 5 damage, 2 after armour and Toughness. Road thief 1 Wounds 12 -> 10. Road thief 1 is no longer Surprised. Advantage: Gundrik (Tutorial) has 6, Road thief 1 0. Round 1. Next: Lambert (Tutorial)'s turn.

[21:41:44] DM:
Gundrik's dagger bites the cudgel man's left leg, and he drops the look of a man who thought the road was empty. He's awake now, and so are both thieves.

Round 2 begins with Lambert at 1 Wound. Ansel, what does Lambert do?

[21:41:47] ROLL: [Fight, from the DM Helper.] The tracker is on round 1, Gundrik's turn (a player's). Your reply told the table round 2 and Lambert's turn. The table goes by the tracker. Gundrik's Action this Round is made: offer no other, unless a line of code's has just given them a Deathblow or a second strike. If Gundrik's player has ended their turn, write "> Combat: next" and nothing else. If not, put it right in one line now: say whose turn it is and ask Gundrik only whether they still move or are done. Tell nothing of Lambert's turn before the tracker is on it.

[21:41:48] DM:
That was my slip: it's still round 1 and Gundrik's turn. His Action is made, so Bo, does Gundrik still move, or is he done?

[21:41:54] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[21:41:55] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Lambert (Tutorial)'s turn, a PC's: wait for their player.

[21:41:56] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Road thief 2 from the sheet

[21:41:56] DM:
Round 2 begins with Lambert's turn. Lambert is at 1 Wound, and Road thief 2 is still in reach of him.

Ansel, what does Lambert do?
```

## 4. ambushed (12 DM turns)

```
[21:42:00] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Road thief 2 (Unarmed): 43 against 35 (-1 SL). Road thief 2 defended with Dodge: 83 against 40 (-4 SL). Hit, body: 6 damage, 3 after armour and Toughness. Road thief 2 Wounds 12 -> 9. Advantage: Lambert (Tutorial) has 1, Road thief 2 0. Round 2. Next: Road thief 1's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 1: Wounds 10/12, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach). Also Prejudice (Choose one), Weapon (4). Plan: none set.
Road thief 2: Wounds 9/12, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 1) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[21:42:00] DM (blow desk):
[hidden] > Lambert hits Road thief 2, body: 3 Wounds lost.

[21:42:05] PLAYER: [As Gundrik, played by Bo] Run an ambush test on us: two goblins hide behind the pedlar's cart in the open yard, on our side of the pen fence, and jump us as we walk past it. Call our Perception now. Start the fight with our results, both goblins in it from the start.

[21:42:23] ROLL: Lambert rolled Perception Test: 92 against 33, -6 SL, Astounding Failure. 'Not in any way!'. (set at Challenging +0)

[21:42:23] PLAYER'S HAND (Ansel, as Lambert): rolled Perception from the sheet

[21:42:25] DM:
[hidden] > Set-up: two Goblins are hidden behind the pedlar's cart in the open stable yard. Gundrik and Lambert each roll Perception against their Stealth, and I'll start the fight from the results. Miri's player isn't here, so she stays out.

Nothing stirs in the stable yard but the creak of the pedlar's cart, and one wheel is a little too still. If a goblin is in there and a PC fails to spot it, that PC is Surprised: no Move, no Action and no defence until the round ends, and a melee blow against them gets +20.

[hidden] > Test for Gundrik and Lambert: Perception, Challenging, against Goblin 1's Stealth, hidden

[21:42:31] DM:
[hidden] > Lambert's Perception is in. Gundrik's roll is still to come, so I'll wait for it before I tell what the yard shows.

[21:42:39] PLAYER'S HAND (Ansel, as Lambert): spent: reroll

[21:42:39] ROLL: Lambert rolled Perception Test: 65 against 33, -3 SL, Failure. 'No'. (set at Challenging +0)
[Opposed Test, Core p. 153: code rolled Goblin 1's Stealth 35: rolled 62, -3 SL, failure (hidden: the Claude login's alone; never read its numbers out). Equal SL (-3): Goblin 1 wins on the higher Stealth (35 against 33). Tell the outcome; nobody rolls this again. Nobody typed this.] (A Fortune reroll of Lambert's side: the other side's roll stands.)

[21:42:40] ROLL: Gundrik rolled Perception Test: 87 against 30, -5 SL, Impressive Failure. 'No, and ...'. (set at Challenging +0)
[Opposed Test, Core p. 153: code rolled Goblin 1's Stealth 35: rolled 62, -3 SL, failure (hidden: the Claude login's alone; never read its numbers out). Goblin 1 wins by 2 SL (-5 against -3). Tell the outcome; nobody rolls this again. Nobody typed this.]

[21:42:40] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Perception: Challenging +0, against Goblin 1's Stealth

[21:42:42] DM:
[hidden] > Lambert's reroll fails too: Goblin 1 wins the contest, so Lambert is Surprised and will have no Move, Action or defence until the round ends. The first blow against him gets +20, and 1 Resolve removes Surprised if he chooses to spend it. Gundrik's Perception roll is still owed, so I'll wait for it before the fight starts.

[21:42:51] PLAYER'S HAND (Bo, as Gundrik): spent: reroll

[21:42:51] ROLL: Gundrik rolled Perception Test: 34 against 30, -0 SL, Marginal Failure. 'No, but ...'. (set at Challenging +0)
[Opposed Test, Core p. 153: code rolled Goblin 1's Stealth 35: rolled 62, -3 SL, failure (hidden: the Claude login's alone; never read its numbers out). Gundrik wins by 3 SL (+0 against -3). Tell the outcome; nobody rolls this again. Nobody typed this.] (A Fortune reroll of Gundrik's side: the other side's roll stands.)

[21:42:52] DM:
Wood scrapes on wood behind the pedlar's cart. Two green shapes burst out from behind it, all yellow teeth and rusty knives, and the yard erupts in shrieking.

[hidden] > Gundrik and Lambert are both Surprised: no Move, no Action and no defence until the round ends. A melee blow against a Surprised PC gets +20, and Surprised comes off after the first attack on that PC. Spending 1 Resolve removes it, and that choice is yours. This fight can kill. You can retreat or parley, and the inn door is a few yards behind you.

[hidden] > Combat: start Goblin

[21:42:55] DM:
[hidden] > Gundrik's Fortune reroll won the contest, so he is not Surprised. I put that Condition on him too early, so I'm taking it off. Lambert stays Surprised, because Goblin 1 won against his rolls.

Gundrik sees the goblins break from behind the cart before they reach him. One heads for the man beside him, who never saw them coming.

[21:42:57] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 1 (20), 4. Goblin 2 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[21:43:07] DM:
[hidden] > Lambert's turn: he can neither move nor act while Surprised. 1 Resolve removes it, after which the turn is his, and any other word from you ends the turn. Gundrik is clear of Surprised.

[hidden] > Test finding: the goblins did not land at the cart. They are about 10 to 12 yards east of the party with no line of sight, so the map doesn't show an ambush from the cart. The Surprise rolls and conditions are correct.

The yard is loud with a shriek from somewhere east, past the pen fence. Goblins are coming for the party, and none is in reach yet.

Ansel, does Lambert spend a Resolve, or does his turn pass?

[21:43:13] PLAYER: [As Lambert, played by Ansel] Lambert is Surprised, so what can he still do this turn?

[21:43:16] DM:
[hidden] > (OOC) While Surprised, Lambert gets no Move, no Action and no defence this turn (Core p. 169). He has two choices:
[hidden] > (OOC) 1. Spend 1 Resolve (Core p. 157). Surprised comes off, and his turn is then a normal one.
[hidden] > (OOC) 2. Say "done", or press End my turn. His turn passes, and Surprised ends at the round's end or after the first attack on him.
[hidden] > (OOC) The goblins are 10 to 12 yards away and out of sight, so nothing can strike him yet. Which do you pick?

[21:43:31] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[21:43:31] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[21:43:33] DM:
Lambert's turn passes. Out past the pen fence, hobnailed feet slap the cobbles, coming fast and still unseen.

Bo, it's Gundrik's turn. What does he do?

[21:43:52] PLAYER: [As Gundrik, played by Bo] Gundrik draws his hand weapon and plants his feet, facing east toward the pen fence. 'Let them come, the lot of them.'

[21:43:56] DM:
Nothing shows yet beyond the pen fence, only the shrieking and the slap of feet drawing nearer.

Bo, is Gundrik's turn done, or does he do something more first?

[21:44:11] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[21:44:12] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 1's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 10 yd (run, or charge for +1 Adv), Miri 10 (run, or charge for +1 Adv), Gundrik 12 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 8 yd (walk, or charge for +1 Adv), Miri 9 (run, or charge for +1 Adv), Gundrik 10 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[21:44:15] DM:
[hidden] > Attack: Goblin 1 on Lambert (Tutorial), charge
[hidden] > Combat: next
[hidden] > Attack: Goblin 2 on Gundrik (Tutorial), charge
[hidden] > Combat: next

[21:44:23] DM:
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Goblin 2 on Gundrik (Tutorial), charge
[hidden] > Combat: next

[21:44:23] NOTE (GM only): A change the DM asked for did not happen: : Goblin 1 to Lambert (Tutorial), run ([Move] Goblin 1 stays where it is: it has already moved 16 yd this Turn (Walk 8, Run 16 yd, Core p. 165).)
```

## 5. misfire (stopped)

```
[21:44:35] PLAYER: [As Gundrik, played by Bo] Set up a shooting fight for us: two goblins out in the open yard, four yards from us and in plain sight, on our side of the pen fence and not in the pen. Both are in the fight from the start, and they come at us. Gundrik has two loaded pistols, one in each hand, with powder and shot on the sheet already. Start the fight now.

[21:44:36] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] An attack could not be finished by code (skill is not defined). The card said: Goblin 1 hit Lambert (Tutorial), won by 3 SL: 10 damage to the left leg. Nothing was applied. Work it out by the book and name its harm with a "> Damage:" line. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Move: Goblin 2 to Gundrik (Tutorial), run | > Attack: Goblin 2 on Gundrik (Tutorial), charge | > Combat: next

[21:44:36] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Attack: Goblin 1 on Lambert (Tutorial)" did nothing: no single token "Goblin 1" on The Old Toll Inn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Move: Goblin 2 to Gundrik (Tutorial), run | > Attack: Goblin 2 on Gundrik (Tutorial), charge | > Combat: next

[21:44:53] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to goblin 1

[21:45:01] DM:
[hidden] > Set-up (order done): two Goblins stand in the open stable yard, 4 yards from Gundrik, on our side of the pen fence. Both are in the fight from the start. Gundrik's two pistols were not checked on the sheet. The fight starts now.

Two goblins boil out of the yard dust with rusty blades and yellow grins. One is east of Gundrik, one to the south, and both are coming straight at the party.

Wilma Rook yelps and ducks behind her cart. Gerlinde Ferlleben goes pale at the sight of them.

[hidden] > Retreat, a parley or a dive for cover are all open to you. Goblins are small, but a knife in the ribs still kills.

[hidden] > Combat: start Goblin

Gundrik, the goblins are on you. When the initiative order comes up, tell me what you do.

[21:45:06] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 2 (20), 4. Goblin 1 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[21:45:12] DM:
[hidden] > Fight check: the combat tracker never started (`status` shows "Combat: none"), and both goblin attacks failed. One did nothing and the other could not be finished. No Wounds were lost: Lambert is still 12/12. I'm treating those attacks as not made and starting the fight again from the top.

The two goblins have run in among the party, rusty blades up. Both are at Lambert's side of the yard, close enough to stab.

[hidden] > Combat: start Goblin

[21:45:13] ROLL: Combat was already running; 0 joined, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 2 (20), 4. Goblin 1 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[21:45:18] DM:
The stable yard of the Old Toll Inn, nine in the morning. Cobbles, straw and horse dung lie underfoot, with the smell of the trough and the sound of a hammer far off at the gate.

Two goblins are in the open yard with rusty blades out. They grin and chitter at one another in Greenskin. One has closed on Lambert's north-east side, the other on his south-west, so both are in reach of him. Gundrik is north-west of Lambert, and the goblins are four yards from Gundrik, one east and one south.

Gerlinde Ferlleben stands rooted to the cobbles, four yards from Gundrik. Wilma Rook is ten yards north, peering round her cart. The yard by the inn door is a few steps north, and the inn's doors are shut beyond it.

[hidden] > Retreat, a parley or a dive for cover are all open. Goblins are small, but a knife in the ribs still kills.

Lambert, the goblins are in reach of you. What do you do?

[21:45:23] PLAYER'S HAND (Ansel, as Lambert): targeted Goblin 1

[21:45:38] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed from the sheet

[21:45:40] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 1 (Unarmed): 46 against 35 (-1 SL). Goblin 1 defended with Dodge Test: 94 against 35 (-6 SL). Hit, body: 8 damage, 3 after armour and Toughness. Goblin 1 Wounds 11 -> 8. Advantage: Lambert (Tutorial) has 1, Goblin 1 0. Round 1. Next: Gundrik (Tutorial)'s turn.

[21:45:40] DM (blow desk):
The goblin shrieks as the blow lands on its body.

[hidden] > Goblin 1, body: 3 Wounds lost.

[21:45:59] PLAYER'S HAND (Bo, as Gundrik): targeted Goblin 1

[21:46:14] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Pistol at Goblin 1 from the sheet

[21:46:33] PLAYER'S HAND (Bo, as Gundrik): pressed Apply Blackpowder Shock

[21:46:45] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 1 (Pistol): 100 against 48 (-6 SL, a Fumble). Miss: the shot failed. Gundrik (Tutorial)'s Pistol misfired (Core p. 160): it exploded in their hand. 8 damage to their right arm, the units die as its SL: 4 after armour and Toughness. Gundrik (Tutorial) Wounds 14 -> 10. The Pistol is destroyed: off Gundrik (Tutorial)'s sheet. Gundrik (Tutorial) fumbled. Oops!, rolled 73: You mishandle your weapon, or you drop your ammunition. Miss your next Action. (not applied: play it; Wounds it costs are a "> Damage:" line). Round 1. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk, or charge), Miri 4 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 1: Wounds 8/11, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 1) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[21:46:50] DM:
Gundrik's pistol bursts in the firing, a bang and a spray of burning powder and split iron. The shot goes nowhere. Powder and shot spill from his hand, so he misses his next Action. The blast cost him 4 Wounds, leaving him at 10.

Goblin 1 shrieks and grins through its wound while the second goblin scuttles in.

[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[21:46:51] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Attack: Goblin 2 on Lambert (Tutorial)" did nothing: it failed in Foundry (Cannot read properties of undefined (reading 'system')). The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Goblin 1 on Lambert (Tutorial) | > Combat: next

[21:46:56] DM:
[hidden] > Failure found: Goblin 2's attack on Lambert did nothing, because Foundry errored with "Cannot read properties of undefined (reading 'system')". Earlier goblin attacks also failed ("skill is not defined"). The goblin tokens are probably missing a weapon or skill item. `/bug` it so it gets saved. No Wounds changed.

It is still Gundrik's turn. His Action is spent, and the pistol's Oops! means he misses his next one. Bo, tell me when you are done, or use End my turn, and the goblins go next.

[21:47:01] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[21:47:02] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk, or charge), Miri 4 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 1: Wounds 8/11, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 1) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[21:47:04] DM:
Goblin 2 lunges at Lambert with its blade.

[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next
```
