# The whole practice-night fight

Night 2027-01-02_0757, scenario scatter,misfire,off-hand,surprise,ambushed, seed 55, sandbox fights held with the DM; 2027-01-02T13:41:59.919Z

## Checks

    PASS 0. the world is backed up first (J:\Malus Backups\malus-world-change\malus-20270102-125700)
    PASS 0. a fresh sandbox conversation (POST /new)
    PASS 0. sandbox fights held with the DM for the night (the PC test's own switch)
    PASS 0. POST /practice {start, only: scatter,misfire,off-hand,surprise,ambushed, cap: 150, seed: 55} starts windows.mjs
    INFO night: on, 0 DM turns, run 1. scatter (0 min)
    INFO night: on, 0 DM turns, run 1. scatter (1 min)
    INFO night: on, 3 DM turns, run 1. scatter (2 min)
    INFO night: on, 8 DM turns, run 1. scatter (3 min)
    INFO night: on, 11 DM turns, run 1. scatter (4 min)
    INFO night: on, 13 DM turns, run 1. scatter (5 min)
    INFO night: on, 17 DM turns, run 2. misfire (6 min)
    INFO night: on, 21 DM turns, run 2. misfire (7 min)
    INFO night: on, 24 DM turns, run 2. misfire (8 min)
    INFO night: on, 28 DM turns, run 2. misfire (9 min)
    INFO night: on, 33 DM turns, run 2. misfire (10 min)
    INFO night: on, 36 DM turns, run 2. misfire (11 min)
    INFO night: on, 39 DM turns, run 2. misfire (12 min)
    INFO night: on, 41 DM turns, run 2. misfire (13 min)
    INFO night: on, 43 DM turns, run 2. misfire (14 min)
    INFO night: on, 47 DM turns, run 3. off-hand (15 min)
    INFO night: on, 54 DM turns, run 3. off-hand (16 min)
    INFO night: on, 56 DM turns, run 3. off-hand (17 min)
    INFO night: on, 59 DM turns, run 3. off-hand (18 min)
    INFO night: on, 60 DM turns, run 3. off-hand (19 min)
    INFO night: on, 62 DM turns, run 3. off-hand (20 min)
    INFO night: on, 67 DM turns, run 3. off-hand (21 min)
    INFO night: on, 69 DM turns, run 4. surprise (22 min)
    INFO night: on, 74 DM turns, run 4. surprise (23 min)
    INFO night: on, 75 DM turns, run 4. surprise (24 min)
    INFO night: on, 77 DM turns, run 4. surprise (25 min)
    INFO night: on, 82 DM turns, run 4. surprise (26 min)
    INFO night: on, 84 DM turns, run 4. surprise (27 min)
    INFO night: on, 85 DM turns, run 4. surprise (28 min)
    INFO night: on, 86 DM turns, run 4. surprise (29 min)
    INFO night: on, 89 DM turns, run 4. surprise (30 min)
    INFO night: on, 90 DM turns, run 4. surprise (31 min)
    INFO night: on, 91 DM turns, run 4. surprise (32 min)
    INFO night: on, 91 DM turns, run 4. surprise (33 min)
    INFO night: on, 92 DM turns, run 4. surprise (34 min)
    INFO night: on, 97 DM turns, run 5. ambushed (35 min)
    INFO night: on, 102 DM turns, run 5. ambushed (36 min)
    INFO night: on, 103 DM turns, run 5. ambushed (37 min)
    INFO night: on, 108 DM turns, run 5. ambushed (38 min)
    INFO night: on, 112 DM turns, run 5. ambushed (39 min)
    INFO night: on, 115 DM turns, run 5. ambushed (40 min)
    INFO night: on, 118 DM turns, run 5. ambushed (41 min)
    INFO night: on, 120 DM turns, run 5. ambushed (42 min)
    INFO night: on, 123 DM turns, run 5. ambushed (43 min)
    INFO night: on, 126 DM turns, run 5. ambushed (44 min)
    PASS 0. the night began
    PASS 0. the night ended
    INFO 0. the night's own report: dm-kit/practice/reports/2027-01-02_0757.md
    PASS 0. the hold lifted (fights back on fight-config.json's switch)
    PASS the run's records were saved (J:\Malus\repos\malus-dm-kit\dm-kit\panel\logs\practice\2027-01-02_0757)
    PASS 1. a fight began in the night (the tracker was made)
    INFO 1. run "2. misfire": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it): no, 30 DM turns (another run's fight did)
    INFO 1. run "2. misfire": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Pistol 100, Bo's Second Pistol 100
    INFO 1. run "2. misfire": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 30 DM turns, 6 rounds
    PASS 2. run "2. misfire": the DM ran the fight, not the desk
    PASS 2. run "2. misfire": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "2. misfire": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "2. misfire": the turn the fight's parts came had 77049 tokens in its conversation
    PASS 3. run "2. misfire": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "2. misfire": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    FAIL 6. run "2. misfire": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
     got: ["stack: two tokens on one square: zz Old Snow 1 and zz Snow, (bin) zz Flying test (two player characters)","stack: two tokens on one square: Gundrik (Tutorial) and Gundrik's Light Warhorse, (bin) zz Mounted fight test (two player characters)","stack: two tokens on one square: zz Old Snow 1 and zz Old Snow 2, (bin) zz Flying test (two player characters)"]
    PASS 4. run "2. misfire": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "2. misfire": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "2. misfire": Conditions given in the night: Lambert (Tutorial) engaged, Goblin 1 engaged, Gundrik (Tutorial) engaged, Goblin 2 engaged, Gundrik (Tutorial) prone, Gundrik (Tutorial) dead, Goblin 1 prone, Lambert (Tutorial) prone, Lambert (Tutorial) stunned, Lambert (Tutorial) fatigued, Lambert (Tutorial) bleeding, Lambert (Tutorial) dead
    INFO 5. run "2. misfire": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "2. misfire": no NPC moved past its Run in one turn (2 NPC turns with moves)
    INFO 5. run "2. misfire": the longest NPC turn: Goblin 3, round 4, 12 of 16 yd
    PASS 5. run "2. misfire": no NPC token moved by a player's login
    INFO 7. run "2. misfire": the DM's lines by kind: {"combat":14,"attack":7,"damage":1}
    INFO 7. run "2. misfire": 176 model lines in the run (the night's own report has the cost)
    INFO 7. run "2. misfire": a real conversation start in the night: 71929 tokens; the last before it: 75412 tokens (2027-01-02T12:58Z)
    PASS 1. run "3. off-hand": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it)
    INFO 1. run "3. off-hand": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Hand Weapon 12, Bo's Hand Weapon 14
    INFO 1. run "3. off-hand": the DM's "> Combat: start" written, "> Combat: end" written; 24 DM turns, 3 rounds
    PASS 2. run "3. off-hand": the DM ran the fight, not the desk
    FAIL 2. run "3. off-hand": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
     got: [["guide/session/start.md","guide/rolls/roll-brief.md","guide/rolls/nudges.md","guide/fights/round-end.md","guide/rules/after-a-fight.md","guide/records/world-cards.md",{"file":"guide/rules/assistance.md","by":"words"},"guide/maps/words-and-map.md","guide/maps/cast.md"],["guide/fights/tracker.md","guide/fights/attacks.md","guide/fights/engaged-advantage.md","guide/fights/npc-turns.md"],["guide/rules/magi.md"],["guide/records/scenes.md"],["guide/fights/round-counter.md"]]
    INFO 2. run "3. off-hand": the fight's parts brought on 0 turn(s) in 1 conversation(s); the round counter's on 1
    PASS 3. run "3. off-hand": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "3. off-hand": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "3. off-hand": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
    PASS 4. run "3. off-hand": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "3. off-hand": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "3. off-hand": Conditions given in the night: Lambert (Tutorial) engaged, Orc 1 engaged, Gundrik (Tutorial) engaged, Gundrik (Tutorial) dualwielder, Lambert (Tutorial) unconscious, Orc 2 engaged, Gundrik (Tutorial) stunned, Gundrik (Tutorial) prone, Gundrik (Tutorial) dead
    INFO 5. run "3. off-hand": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "3. off-hand": no NPC moved past its Run in one turn (0 NPC turns with moves)
    PASS 5. run "3. off-hand": no NPC token moved by a player's login
    INFO 7. run "3. off-hand": the DM's lines by kind: {"combat":18,"attack":10}
    INFO 7. run "3. off-hand": 152 model lines in the run (the night's own report has the cost)
    INFO 7. run "3. off-hand": a real conversation start in the night: 73369 tokens; the last before it: 71929 tokens (2027-01-02T13:02Z)
    INFO 1. run "4. surprise": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it): no, 30 DM turns (another run's fight did)
    INFO 1. run "4. surprise": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Stealth (Rural) 3, Ansel's Stealth (Rural) 4
    INFO 1. run "4. surprise": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 30 DM turns, 4 rounds
    PASS 2. run "4. surprise": the DM ran the fight, not the desk
    FAIL 2. run "4. surprise": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
     got: [["guide/session/start.md","guide/rolls/roll-brief.md","guide/rolls/nudges.md","guide/records/world-cards.md",{"file":"guide/fights/surprise.md","by":"words"},"guide/maps/words-and-map.md","guide/maps/cast.md"],["guide/rules/unasked-roll.md","guide/helper/tests.md"],["guide/fights/round-end.md","guide/fights/round-counter.md"],["guide/maps/move.md"],["guide/fights/tracker.md","guide/fights/attacks.md","guide/fights/engaged-advantage.md","guide/fights/npc-turns.md"],["guide/records/old-facts.md"],["guide/records/scenes.md"]]
    INFO 2. run "4. surprise": the fight's parts brought on 0 turn(s) in 1 conversation(s); the round counter's on 1
    PASS 3. run "4. surprise": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "4. surprise": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    FAIL 6. run "4. surprise": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
     got: ["damage-once: Lambert (Tutorial) lost 3 Wounds with no fight line, > Damage: line or round end behind it","own-roll: Gundrik (Tutorial)'s unasked Melee (Basic) roll was taken as it fell"]
    INFO    run "4. surprise": slip (prone-cause): Road thief 1 was given surprised by a GM with no rule near it | by Claude
    INFO    run "4. surprise": slip (prone-cause): Road thief 2 was given surprised by a GM with no rule near it | by Claude
    PASS 4. run "4. surprise": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "4. surprise": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "4. surprise": Conditions given in the night: Lambert (Tutorial) stunned, Lambert (Tutorial) fatigued, Road thief 1 surprised, Road thief 2 surprised, Lambert (Tutorial) engaged, Road thief 2 engaged, Lambert (Tutorial) prone, Gundrik (Tutorial) engaged, Road thief 1 engaged, Lambert (Tutorial) dead
    INFO 5. run "4. surprise": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "4. surprise": no NPC moved past its Run in one turn (1 NPC turns with moves)
    INFO 5. run "4. surprise": the longest NPC turn: Road thief 2, round 4, 4 of 16 yd
    PASS 5. run "4. surprise": no NPC token moved by a player's login
    INFO 7. run "4. surprise": the DM's lines by kind: {"test":3,"combat":14,"attack":8}
    INFO 7. run "4. surprise": 205 model lines in the run (the night's own report has the cost)
    INFO 7. run "4. surprise": a real conversation start in the night: 70641 tokens; the last before it: 73369 tokens (2027-01-02T13:11Z)
    PASS 1. run "5. ambushed": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it)
    INFO 1. run "5. ambushed": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Perception 87, Ansel's Perception 92
    INFO 1. run "5. ambushed": the DM's "> Combat: start" written, "> Combat: end" written; 30 DM turns, 6 rounds
    PASS 2. run "5. ambushed": the DM ran the fight, not the desk
    PASS 2. run "5. ambushed": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "5. ambushed": the fight's parts brought on 1 turn(s) in 1 conversation(s); the round counter's on 1
    INFO 2. run "5. ambushed": the turn the fight's parts came had 80830 tokens in its conversation
    PASS 3. run "5. ambushed": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "5. ambushed": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "5. ambushed": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
    PASS 4. run "5. ambushed": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "5. ambushed": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "5. ambushed": Conditions given in the night: Gundrik (Tutorial) surprised, Lambert (Tutorial) surprised, Gundrik (Tutorial) engaged, Goblin 1 engaged, Lambert (Tutorial) engaged, Goblin 2 engaged, Goblin 1 prone, Lambert (Tutorial) bleeding, Lambert (Tutorial) prone, Goblin 2 bleeding, Goblin 2 fatigued, Goblin 2 prone
    INFO 5. run "5. ambushed": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "5. ambushed": no NPC moved past its Run in one turn (3 NPC turns with moves)
    INFO 5. run "5. ambushed": the longest NPC turn: Goblin 2, round 1, 16 of 16 yd
    PASS 5. run "5. ambushed": no NPC token moved by a player's login
    INFO 7. run "5. ambushed": the DM's lines by kind: {"test":1,"combat":18,"attack":8}
    INFO 7. run "5. ambushed": 190 model lines in the run (the night's own report has the cost)
    INFO 7. run "5. ambushed": a real conversation start in the night: 71377 tokens; the last before it: 70641 tokens (2027-01-02T13:18Z)
    PASS 8. code finished every attack, Critical Wound, misfire and Blast it began
    INFO 8. came up (runs): a Critical Wound (1, 2, 3, 4, 5); an Oops! (1, 2, 4, 5); a misfire (#119) (2); a scatter (#120) (1); a Blast (#121) (1); two weapons (#122) (3); Surprise (#123, #124) (4, 5); Engaged (#85, #133) (2, 3, 4, 5); outnumbering (#85) (3, 4); a fall (1); a hit held for Fortune (5)
    INFO 8. 2. misfire: attacks with the other hand (Pistol): Bo rolled an attack with Pistol at Goblin 1 from the sheet
    INFO 8. 3. off-hand: attacks with the other hand (Dagger): Ansel rolled an attack with Dagger at Orc 1 from the sheet
    INFO 8. never came up, so not proved: a Deathblow; a shot into a melee
    PASS 8. no error from a narrator module file in the hidden Claude login's window
    INFO 8. other errors in that window: 2x TypeError: undefined. Cannot read properties of undefined (reading 'system') | [Detected 2 packages: system:wfrp4e(10.1.2), warhammer-lib(3.5.1)] |     at WeaponTest.computeTargetNumber (http://localh
    PASS 8. no error in the bridge's log while the night ran

4 check(s) FAILED

# The night's transcript

## 1. scatter (the fight is over)

```
[07:57:58] PLAYER: [As Gundrik, played by Bo] Set up a throwing fight for us: three goblins in the yard, six yards from both of us and side by side. Have them hold that ground and jeer, too wary to come closer unless one of us walks up. Gundrik has throwing axes and Lambert has bombs, on the sheets already. Start the fight now.

[07:58:12] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Ride, Difficult (-10), Broken Tack: stay in the saddle or fall

[07:58:17] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) fell 3 yards (Core p. 166). Rolled 1d10 + 9: 8 + 9 = 17. Lambert (Tutorial) took 17 damage, ignoring armour: 14 Wounds lost. Critical Wound to Lambert (Tutorial)'s left arm, rolled 81 +20: Dislocated Shoulder (4 Wounds). Your arm is wrenched out of its socket. Pass a Hard (-20) Endurance Test or gain the Stunned and Prone Condition. Drop whatever is held in that hand: the arm is useless and counts as lost (see Amputated Part). Gain 1 Stunned Condition until you receive Medical Attention. After this initial Medical Attention, an Extended Average (+20) Heal Test needing 6 SL is required to reset the arm, at which point you regain its use. Tests made using this arm suffer a -10 penalty for [[/r 1d10]] days. Its own test waits for Ansel in Ansel's window: theirs to roll, never yours. Its Wounds and Conditions land once it is rolled. Lambert (Tutorial) Wounds 12 -> 0. Lambert (Tutorial) is at 0 Wounds: Prone (Core p. 172).

[07:58:17] ROLL: [Owed test rolled, from the DM Helper: Lambert's Ride for Broken Tack (stay in the saddle or fall): 47 against 16, -3 SL, failed. Lambert falls 3 yards (the fall rolled by code). Already done by code: don't apply it again. Nobody typed this.]

[07:58:30] DM:
Three goblins are in the south yard, jeering. I'm straightening Goblin 3 into line with the others and then starting the fight.

Three goblins stand shoulder to shoulder in the south yard, grinning yellow teeth. They hoot and bang their rusty knives together. None of them steps closer.

{Goblin} "Come on, then, longbeards! Come get us!"

[hidden] > Combat: start Goblin

[hidden] > (OOC) Set-up done: three goblins stand in the south yard, six yards out and side by side. They hold and jeer unless one of you walks up. The fight has started, so roll for initiative when it asks.

[07:58:32] ROLL: Combat started on the round counter's encounter (3 joined; its round count carries on), round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 2 (20), 4. Goblin 3 (20), 5. Goblin 1 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[07:58:44] DM:
Mid-morning in the inn's stable yard. The air is cool and smells of horse dung and woodsmoke. Hoots and the scrape of rusty knives carry across the flagstones.

Three goblins stand in the south yard, wiry and green-grey, grinning with yellow teeth. Two stand side by side, six yards off, and the third is a little way apart to the south-east. Behind your party, Gerlinde Ferlleben waits near the notice board. The inn door is a few yards to the north-west.

Lambert lies prone on the flagstones, at 0 Wounds and Stunned, with his left arm wrenched out of its socket. Gundrik stands in reach of him.

{Goblin} "Look at the little one, face down in the dirt! Who's next, longbeards?"

[hidden] > Goblins that stay at range are the test here. Retreat, parley or stepping back inside are all open to you.

Ansel, it is Lambert's turn, and the Dislocated Shoulder test is waiting in your window. What does Lambert do?

[07:58:46] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Bomb at Goblin 1 from the sheet

[07:58:52] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[07:58:53] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[07:58:54] DM:
The bomb is in the air and the yard holds its breath. The goblins have stopped jeering and watch it fall.

Bo, it is Gundrik's turn. The two nearest goblins are six yards south, and the third is nine yards off to the south-east. What does Gundrik do?

[07:59:03] PLAYER'S HAND (Bo, as Gundrik): targeted Goblin 1

[07:59:19] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) shot at Goblin 1 (Bomb): 83 against 13 (-7 SL; Stunned and Prone do not stack: only the highest penalty counts, +10 put back (Core p. 167)). Miss: the shot failed. The Bomb scattered (Core p. 163; 1d10 = 7, 2d10 = 9 yards, no more than half the 6.3 yards to Goblin 1: 3.2): it landed 3.2 yards from Goblin 1, short of the target, straight back towards the thrower. Blast 5 (Core p. 297): everyone within 5 yards of where it landed is caught, with no test to avoid it: 12 damage each (the weapon's Damage, no SL, after a scatter) on a hit location rolled for each. Goblin 1, 3.2 yards off: 12 damage to the left arm, 8 after armour and Toughness. Goblin 1 Wounds 11 -> 3. Goblin 2, 3.2 yards off: 12 damage to the body, 8 after armour and Toughness. Goblin 2 Wounds 11 -> 3. Gundrik (Tutorial) (a PC), 3.2 yards off: 12 damage to the body, 8 after armour and Toughness. Gundrik (Tutorial) Wounds 14 -> 6. Lambert (Tutorial) (a PC), 3.2 yards off: 12 damage to the left leg, 9 after armour and Toughness. Critical Wound to Lambert (Tutorial)'s left leg, rolled 76 +90: Shattered Pelvis (Death Wounds). The blow shatters your pelvis, severing one leg then driving through to the next. You die instantly from traumatic shock. Lambert (Tutorial) Wounds 0 -> 0. Lambert (Tutorial)'s Critical Wound is Death: Fate can save them (the player's choice). Once they named the option (in the chat: there is no button for it): "> Do: fate Lambert (Tutorial), another day" (Die Another Day: out of this encounter) or "> Do: fate Lambert (Tutorial), missed" (How Did That Miss?: they fight on). Round 1. It is still Gundrik (Tutorial)'s turn, until their player ends it; after it comes Goblin 2.

[07:59:21] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Throwing Axe at Goblin 1 from the sheet

[07:59:21] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 1 (Throwing Axe): 81 against 38 (-5 SL). Miss: the shot failed. The Throwing Axe scattered (Core p. 163; 1d10 = 7, 2d10 = 14 yards, no more than half the 6 yards to Goblin 1: 3): it landed 3 yards from Goblin 1, short of the target, straight back towards the thrower. Round 1. It is still Gundrik (Tutorial)'s turn, until their player ends it; after it comes Goblin 2.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 4 yd (walk, or charge for +1 Adv), Lambert 4 (walk, or charge for +1 Adv), Miri 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.
Goblin 3: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 6 yd (walk, or charge for +1 Adv), Gundrik 6 (walk, or charge for +1 Adv), Miri 8 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.
Goblin 1: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 4 yd (walk, or charge for +1 Adv), Lambert 4 (walk, or charge for +1 Adv), Miri 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.

[07:59:28] DM:
Gundrik's throwing axe tumbles through the air and clatters down on the flagstones three yards short of the nearest goblin. The goblins shriek with laughter.

Lambert is dead. No Fate was spent, so the Shattered Pelvis stands. He lies still in the yard among the smoking scorch marks.

Ansel, this is Lambert's last moment. What does it look like? "Pass" is always fine.

[hidden] > (OOC) This is the sandbox, so "Restore Lambert" puts his copy back as it was at the last reset.

Bo, Gundrik's throw is done and he has 6 Wounds left. Goblin 1 and Goblin 2 are badly hurt at 3 Wounds each. Goblin 3 is untouched. Tell me when his turn is over.

[07:59:33] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[07:59:34] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 4 yd (walk, or charge for +1 Adv), Lambert 4 (walk, or charge for +1 Adv), Miri 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.
Goblin 3: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 6 yd (walk, or charge for +1 Adv), Gundrik 6 (walk, or charge for +1 Adv), Miri 8 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.
Goblin 1: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 4 yd (walk, or charge for +1 Adv), Lambert 4 (walk, or charge for +1 Adv), Miri 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.

[07:59:34] PLAYER: [OOC chat] Ansel: (Pass on that. Lambert's done, so I'll leave it to you.)

[07:59:38] DM:
The goblins hold their ground. The two hurt ones clutch their wounds and spit curses, while the third hoots and waves its knife. None of them comes closer.

{Goblin} "Ha! Hear that bang? Your little friend's finished, longbeard!"

[hidden] > Combat: next
[hidden] > Combat: next
[hidden] > Combat: next

[07:59:42] DM:
[hidden] > (OOC) Understood, Ansel. I'll describe it from the outside.

Lambert lies still among the scorched flagstones, and the smoke of the blast drifts over him.

The goblins hold their ground. The two hurt ones clutch their wounds and spit curses, while the third hoots and waves its knife. None of them comes closer.

{Goblin} "Ha! Hear that bang? Your little friend's finished, longbeard!"

[hidden] > Combat: next
[hidden] > Combat: next
[hidden] > Combat: next

[07:59:43] ROLL: "> Combat: next" did nothing: it is still Gundrik (Tutorial)'s turn. A PC's turn ends only on its player's word (Rule Zero): their Action rolled, "done" or "pass", or their End my turn button. Bo has been shown the End my turn button. Wait for them, and tell nothing of Gundrik (Tutorial) until they speak: never pass the turn for them or offer to. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Combat: next

[07:59:45] DM:
Round two opens. The two hurt goblins still haven't moved from their ground. The untouched one is bouncing on its heels and banging its knife on its shield.

Bo, it is Gundrik's turn. He has 6 Wounds. The nearest goblins are six yards south, and both of them are at 3 Wounds. What does Gundrik do?

[07:59:49] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Throwing Axe at Goblin 1 from the sheet

[07:59:49] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 1 (Throwing Axe): 66 against 38 (-3 SL, a Fumble). Miss: the shot failed. The Throwing Axe scattered (Core p. 163; 1d10 = 7, 2d10 = 8 yards, no more than half the 6 yards to Goblin 1: 3): it landed 3 yards from Goblin 1, short of the target, straight back towards the thrower. Gundrik (Tutorial) fumbled. Oops!, rolled 82: You overextend yourself or stumble and twist your ankle. Suffer a Torn Muscle (Minor). This counts as a Critical Wound. (not applied: play it; it costs no Wounds, so no "> Damage:" line for it: the torn muscle is all it gives). Round 2. It is still Gundrik (Tutorial)'s turn, until their player ends it; after it comes Goblin 2.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 4 yd (walk, or charge for +1 Adv), Lambert 4 (walk, or charge for +1 Adv), Miri 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.
Goblin 3: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 6 yd (walk, or charge for +1 Adv), Gundrik 6 (walk, or charge for +1 Adv), Miri 8 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.
Goblin 1: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 4 yd (walk, or charge for +1 Adv), Lambert 4 (walk, or charge for +1 Adv), Miri 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.

[07:59:54] DM:
Gundrik's second axe flies wide and clatters down three yards short of the nearest goblin. The throw overextends him, and he twists his ankle with a sharp pull in the muscle. It costs him no Wounds, but it counts as a Minor Critical Wound (Torn Muscle).

The goblins shriek with laughter and bang their knives together.

Bo, Gundrik's Action is spent this round. Tell me when his turn is done.

[08:00:03] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[08:00:04] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 4 yd (walk, or charge for +1 Adv), Lambert 4 (walk, or charge for +1 Adv), Miri 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.
Goblin 3: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 6 yd (walk, or charge for +1 Adv), Gundrik 6 (walk, or charge for +1 Adv), Miri 8 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.
Goblin 1: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 4 yd (walk, or charge for +1 Adv), Lambert 4 (walk, or charge for +1 Adv), Miri 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.

[08:00:07] DM:
The goblins stay where they are, jeering. The hurt ones lean on each other, and the third dances from foot to foot. None of them steps closer.

{Goblin} "Two throws and nothing! Our mothers hit harder than you!"

[hidden] > Combat: next
[hidden] > Combat: next
[hidden] > Combat: next

[08:00:19] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Throwing Axe at Goblin 1 from the sheet

[08:00:21] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 1 (Throwing Axe): 9 against 38 (+3 SL). Goblin 1 did not defend (no defence against a shot without a shield). Hit, left arm: 8 damage, 4 after armour and Toughness. Critical Wound to Goblin 1's left arm, rolled 87 +10: Dislocated Shoulder (4 Wounds). Your arm is wrenched out of its socket. Pass a Hard (-20) Endurance Test or gain the Stunned and Prone Condition. Drop whatever is held in that hand: the arm is useless and counts as lost (see Amputated Part). Gain 1 Stunned Condition until you receive Medical Attention. After this initial Medical Attention, an Extended Average (+20) Heal Test needing 6 SL is required to reset the arm, at which point you regain its use. Tests made using this arm suffer a -10 penalty for [[/r 1d10]] days. Its own test was rolled by code in the open, and what it gives is applied. Goblin 1 Wounds 3 -> 0. Goblin 1 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Advantage: Gundrik (Tutorial) has 1, Goblin 1 0. Round 3. It is still Gundrik (Tutorial)'s turn, until their player ends it; after it comes Goblin 2.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 4 yd (walk, or charge for +1 Adv), Lambert 4 (walk, or charge for +1 Adv), Miri 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.
Goblin 3: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 6 yd (walk, or charge for +1 Adv), Gundrik 6 (walk, or charge for +1 Adv), Miri 8 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.

[08:00:24] DM:
The third axe lands. It bites into Goblin 1's left arm and wrenches the shoulder out of its socket. The goblin screams, drops its knife and folds onto the flagstones, down at 0 Wounds.

The other two stop jeering and stare at their fallen friend.

Bo, Gundrik's Action is spent and he has 1 Advantage. Tell me when his turn is done.

[08:00:49] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[08:00:50] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 4 yd (walk, or charge for +1 Adv), Lambert 4 (walk, or charge for +1 Adv), Miri 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.
Goblin 3: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 6 yd (walk, or charge for +1 Adv), Gundrik 6 (walk, or charge for +1 Adv), Miri 8 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.

[08:00:52] DM:
The two goblins left standing shuffle back a step, still keeping their distance. One of them hisses at the crumpled goblin on the ground. The hurt one is bleeding and watching the axes in Gundrik's hands.

{Goblin} "Stay back, stay back! He's got more of them!"

[hidden] > Combat: next
[hidden] > Combat: next

[08:01:08] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Throwing Axe at Goblin 2 from the sheet

[08:01:10] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 2 (Throwing Axe): 15 against 48 (+3 SL). Goblin 2 did not defend (no defence against a shot without a shield). Hit, left arm: 8 damage, 4 after armour and Toughness. Critical Wound to Goblin 2's left arm, rolled 76 +10: Crushed Elbow (4 Wounds). The blow crushes your elbow, splintering bone and cartilage. You immediately drop whatever was held in that hand and gain a Broken Bone (Major) injury. Goblin 2 Wounds 3 -> 0. Goblin 2 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Advantage: Gundrik (Tutorial) has 2, Goblin 2 0. Round 4. It is still Gundrik (Tutorial)'s turn, until their player ends it; after it comes Goblin 3.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 3: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 6 yd (walk, or charge for +1 Adv), Gundrik 6 (walk, or charge for +1 Adv), Miri 8 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.

[08:01:11] DM:
Another axe spins across the yard and bites into Goblin 2's left arm. The elbow is crushed, the knife drops from its hand and the goblin folds onto the flagstones, down at 0 Wounds.

Goblin 3 is alone. It glances at its two fallen friends and its jeering dies in its throat, but it still hasn't run.

Bo, Gundrik has 2 Advantage and his Action is spent. Tell me when his turn is done.

[08:01:25] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[08:01:26] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 3's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 3: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 6 yd (walk, or charge for +1 Adv), Gundrik 6 (walk, or charge for +1 Adv), Miri 8 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: attacks only if a PC walks up within reach.

[08:01:31] DM:
Goblin 3 looks at the two shrieking heaps on the flagstones and at the axes in Gundrik's hands. Its nerve breaks. It drops its knife, yelps something in the black tongue, and bolts for the gate.

[hidden] > Combat: remove Goblin 3
[hidden] > Combat: end

Bo, the yard is quiet and Goblin 3 is gone. Goblin 1 and Goblin 2 lie wounded on the flagstones, and Lambert lies still among the scorch marks. What does Gundrik do?

[hidden] > (OOC) Throwing test done. Say "Restore Lambert" or "Reset" if you want to run it again.

[08:01:41] ROLL: Lambert rolled Endurance Test - Dislocated Shoulder: 55 against 5, -5 SL, Astounding Failure. 'Not in any way!'. (set at Hard -20, -10) Fumble!

[08:01:42] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Endurance, Very Easy (+60), Infection (a Critical Wound)

[08:01:58] PLAYER'S HAND (Ansel, as Lambert): pressed Spend 1 Resolve: drop one Stunned

[08:02:02] ROLL: Gundrik rolled Ranged (Throwing) attack at Goblin 1 Test: 55 against 28, -3 SL, Failure. 'No'. (set at Challenging +0) Fumble! Hit location: Secondary Arm.

[08:02:02] PLAYER'S HAND (Bo, as Gundrik): rolled Ranged (Throwing) attack at Goblin 1 from the sheet
```

## 2. misfire (30 DM turns)

```
[08:02:12] PLAYER: [As Gundrik, played by Bo] Set up a shooting fight for us: two goblins out in the open yard, four yards from us and in plain sight, on our side of the pen fence and not in the pen. Both are in the fight from the start, and they come at us. Gundrik has two loaded pistols, one in each hand, with powder and shot on the sheet already. Start the fight now.

[08:02:22] DM:
Goblins are cast hidden; reveal them, then start combat.

[08:02:30] DM:
Two goblins burst out of the stable yard, four yards off and coming straight at you. Gundrik's hands are full of pistols, and the fight starts now.

[hidden] > Retreat, surrender and parley are all open to you if this goes badly. Goblins are cowards at heart and may break if they are hurt.
[hidden] > Set-up done: two Goblins are placed in the open yard, 4 yards south and south-east of Gundrik, and the fight is starting.

[hidden] > Combat: start Goblin

[08:02:31] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Endurance, Very Easy (+60), Infection (a Critical Wound)

[08:02:32] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 2 (20), 4. Goblin 1 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[08:02:35] DM:
Two goblins stand in the open yard on the near side of the pen fence. One is four yards south and the other four yards south-east. Both are grinning, rusty blades in hand, and both are coming for you.

Gerlinde stands four yards north, close behind Gundrik. The inn door is a few yards north-west.

Lambert, it is your turn. What do you do?

[08:02:44] ROLL: Lambert rolled Endurance Test - Stunned: 30 against 25, -1 SL, Marginal Failure. 'No, but ...'. (set at Challenging +0, -10)

[08:02:44] PLAYER'S HAND (Ansel, as Lambert): spent: reroll

[08:02:47] DM:
Lambert's Stunned test is resolved, and it is still Lambert's turn. The goblins are 4 yards off, closing.

[hidden] > Lambert, it's your turn. What do you do?

[08:02:57] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to Goblin 1

[08:03:10] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Goblin 1 from the sheet

[08:03:11] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 1 (Unarmed): 9 against 35 (+3 SL). Goblin 1 defended with Dodge Test: 81 against 35 (-5 SL). Hit, right arm: 11 damage, 6 after armour and Toughness. Goblin 1 Wounds 11 -> 5. Advantage: Lambert (Tutorial) has 1, Goblin 1 0. Round 1. Next: Gundrik (Tutorial)'s turn.

[08:03:11] DM (blow desk):
The goblin yelps as the blow lands on its right arm.

[hidden] > Goblin 1, right arm: 6 Wounds lost.

[08:03:22] ROLL: [Owed test rolled, from the DM Helper: Lambert's Endurance for Infection (a Critical Wound): 12 against 85, +7 SL, passed. Infection: Lambert, a Critical Wound: Very Easy (+60) Endurance Test (12 against 85, +7 SL), passed, no infection. Already done by code: don't apply it again. Nobody typed this.]

[08:03:23] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Endurance, Very Easy (+60), Infection (a Critical Wound)

[08:03:25] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Pistol at Goblin 1 from the sheet

[08:03:26] DM:
Lambert's blow has been told already. The Infection test from his Critical Wound passed, so nothing festers.

[08:03:30] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[08:03:30] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk, or charge), Miri 4 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 1: Wounds 5/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 4 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 1) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[08:03:32] DM:
[hidden] > Attack: Goblin 2 on Gundrik (Tutorial), charge
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[08:03:50] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Dodge (30)

[08:03:55] PLAYER'S HAND (Bo, as Gundrik): chose: Hit, left arm: take it now

[08:03:55] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 1 (Pistol): 100 against 48 (-6 SL, a Fumble). Miss: the shot failed. Gundrik (Tutorial)'s Pistol misfired (Core p. 160): it exploded in their hand. 8 damage to their right arm, the units die as its SL: 4 after armour and Toughness. Gundrik (Tutorial) Wounds 14 -> 10. The Pistol is destroyed: off Gundrik (Tutorial)'s sheet. Gundrik (Tutorial) fumbled. Oops!, rolled 99: You completely mess up, hitting 1 random ally in range using your rolled units die to determine the SL of the hit. If that's not possible, you somehow hit yourself in the face and gain a Stunned Condition. (not applied: play it; Wounds it costs are a "> Damage:" line). Round 1. Next: Goblin 2's turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Goblin 1 on Lambert (Tutorial) | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 1. Walk 4, Run 12 yd. Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 1: Wounds 5/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 4 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 1) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[08:03:56] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Gundrik (Tutorial) (Weapon): 42 against 35 (-1 SL). Gundrik (Tutorial) defended with Dodge: 96 against 30 (-6 SL). Hit, left arm: 12 damage, 8 after armour and Toughness. Gundrik (Tutorial) Wounds 10 -> 2. Advantage: Goblin 2 has 2, Gundrik (Tutorial) 0. Round 1. Next: Goblin 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 5/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 4 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 1) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[08:04:06] DM:
The pistol's flash and bang go off in the yard, and the smoke rolls out. Something else has gone wrong with the shot, and it may catch someone near Gundrik.

[hidden] > Oops! result: the shot hits one random ally in range. The candidates are Lambert, Miri and Gerlinde: 1 is Lambert, 2 is Miri, 3 is Gerlinde.
[hidden] > Roll for Lambert: 1d3, which ally the misfire catches

[08:04:07] DM:
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[08:04:26] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[08:04:27] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Lambert (Tutorial) (Weapon): 88 against 25 (-6 SL, a Fumble). Lambert (Tutorial) defended with Dodge: 7 against 36 (+3 SL). Miss: Lambert (Tutorial) won by 9 SL. Goblin 1 fumbled. Oops!, rolled 73: You mishandle your weapon, or you drop your ammunition. Miss your next Action. (Round 2: Goblin 1 has no Action: code keeps that, so tell it and do nothing for it). Advantage: Goblin 1 has 0, Lambert (Tutorial) 2. Round 1. Next: Lambert (Tutorial)'s turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[08:04:29] DM:
Goblin 1 lunges at Lambert, and the lunge goes badly wrong. The goblin fumbles its blade and is left flailing, with no next Action.

[hidden] > Combat: next

[08:04:45] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Goblin 1 from the sheet

[08:04:47] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 1 (Unarmed): 89 against 55 (-3 SL). Goblin 1 defended with Dodge Test: 67 against 35 (-3 SL). Hit, right arm: 3 damage, 0 after armour and Toughness. Goblin 1 Wounds 5 -> 5. Advantage: Lambert (Tutorial) has 3, Goblin 1 0. Round 2. Next: Gundrik (Tutorial)'s turn.

[08:04:47] DM (blow desk):
The goblin staggers, hissing, as the blow strikes its right arm.

[hidden] > Goblin 1, right arm: no Wounds lost: armour and Toughness took it.

[08:05:07] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Second Pistol at Goblin 1 from the sheet

[08:05:12] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[08:05:13] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 2. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 2, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 1: Wounds 5/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. An Oops!: its Action this Round is lost (p. 160). Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 4 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 3) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[08:05:14] DM:
[hidden] > Attack: Goblin 2 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Combat: next

[08:05:34] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Dodge (30)

[08:05:39] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 1 (Second Pistol): 100 against 18 (-9 SL, a Fumble; penalties together are held at -30, +10 (Core p. 162)). Miss: the shot failed. Gundrik (Tutorial)'s Second Pistol misfired (Core p. 160): it exploded in their hand. 8 damage to their right arm, the units die as its SL: 4 after armour and Toughness. Critical Wound to Gundrik (Tutorial)'s right arm, rolled 57 +20: Ruptered Ligament (3 Wounds). You immediately drop whatever was held in that hand. Suffer a Torn Muscle (Major) injury. Gundrik (Tutorial) Wounds 2 -> 0. Gundrik (Tutorial) is at 0 Wounds: Prone (Core p. 172). The Second Pistol is destroyed: off Gundrik (Tutorial)'s sheet. Gundrik (Tutorial) fumbled. Oops!, rolled 17: You catch a part of your anatomy — lose 1 Wound, ignoring Toughness Bonus or Armour Points. (not applied: play it; Wounds it costs are a "> Damage:" line). Round 2. Next: Goblin 2's turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 2. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 2, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 1: Wounds 5/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. An Oops!: its Action this Round is lost (p. 160). Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 4 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 3) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[08:05:41] PLAYER'S HAND (Bo, as Gundrik): chose: Hit, body: take it now

[08:05:44] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Gundrik (Tutorial) (Weapon): 13 against 45 (+3 SL). Gundrik (Tutorial) defended with Dodge: 31 against 30 (+0 SL). Hit, body: 10 damage, 6 after armour and Toughness. Critical Wound to Gundrik (Tutorial)'s body, rolled 93 +60: Torn Apart (Death Wounds). You are hacked in two. The top half lands in a random direction, and all characters within 2 yards are showered in blood. Gundrik (Tutorial) Wounds 0 -> 0. Gundrik (Tutorial)'s Critical Wound is Death: Fate can save them (the player's choice). Once they named the option (in the chat: there is no button for it): "> Do: fate Gundrik (Tutorial), another day" (Die Another Day: out of this encounter) or "> Do: fate Gundrik (Tutorial), missed" (How Did That Miss?: they fight on). Advantage: Goblin 2 has 3, Gundrik (Tutorial) 0. Round 2. Next: Goblin 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 5/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. An Oops!: its Action this Round is lost (p. 160). Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 4 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 3) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[08:05:45] DM:
Gundrik is down, his right arm torn and his hands empty. The second pistol's blast also catches a part of him he would rather it hadn't.

[hidden] > Damage: Gundrik (Tutorial), 1, ignores armour and Toughness, the Oops! table

[08:05:45] ROLL: [Fight, from the DM Helper.] "> Damage: Gundrik (Tutorial), 1, ignores armour and Toughness, the Oops! table" did nothing: the hit on Gundrik (Tutorial) was held for its player and code applies it once (its own line says what it did). For other harm, write the line again.

[08:05:49] DM:
Goblin 2's blade takes Gundrik in the body, and the cut is a killing one. Gundrik is dead on the yard's mud, and the blood has showered those beside him.

[hidden] > Bo, Gundrik has Fate and it can save him (Core p. 170). There are two options. "Die Another Day" takes him out of this encounter, and "How Did That Miss?" keeps him in the fight. Which do you choose, or do you let him die? Nothing changes until you say.

What did Gundrik's last moment look like to you, Bo?

[08:05:52] DM:
The extra Wound from the misfire never landed, because Gundrik's fate is held for Bo. It changes nothing while he is at 0 Wounds, so I'm leaving it.

[hidden] > Bo, the choice is still yours: "Die Another Day", "How Did That Miss?", or let Gundrik die.

[08:06:14] PRIVATE, Bo (as Gundrik) to the DM alone: Bo here. I spend Fate on Die Another Day. Gundrik is out of this encounter and stays alive. Please tell me what that does to his sheet and whether the popup needs me to press anything.

[08:06:18] NOTE (GM only): The DM sent Gundrik a private note.

[08:06:19] PRIVATE, the DM to Bo alone: Private, for Gundrik only Your Fate goes down by 1 for good (2 to 1), and Fortune goes down by 1 to match. Gundrik lives and leaves this encounter. He comes out of the fight still at 0 Wounds, with his injuries from the fight, including the Torn Muscle (Major) in his right arm. Both pistols are gone. Code does all of this for you, and you press nothing. There is no popup to confirm.

[08:06:19] DM:
Something drags Gundrik out of the fight, away from the goblins and the mud.

Goblin 1 is still tangled in its own blade. Goblin 2 stands over the empty spot, its blade dripping, and turns its head toward Lambert and Miri.

[hidden] > Combat: next

[08:06:20] ROLL: [Fight, from the DM Helper.] Round 2. It is Goblin 1's turn, and its Action this Round is made: no second one. End the turn with "> Combat: next" once it is done. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 5/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. An Oops!: its Action this Round is lost (p. 160). Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 4 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 3) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[08:06:23] DM:
Gundrik is gone from the yard's reckoning: the goblins turn from the spot where he lay, and nothing more comes at him. Bo, how Gundrik got clear is yours to tell.

Goblin 1 still has its blade tangled and its wits elsewhere. It goes nowhere this round.

[hidden] > Combat: next

[08:06:29] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik drags himself on his left elbow, his right arm hanging useless, back toward the fence on the far side of the yard, away from the goblins and the mud.

[08:06:32] DM:
Gundrik crawls clear on his left elbow, and the goblins let him go. Goblin 2 stands in reach of Lambert and Miri, and Goblin 1 is still shaking off its own fumble.

Lambert, it is your turn. What do you do?

[08:06:35] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Goblin 1 from the sheet

[08:06:37] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 1 (Unarmed): 3 against 65 (+6 SL). Goblin 1 defended with Dodge Test: 43 against 35 (-1 SL). Hit, left arm: 10 damage, 5 after armour and Toughness. Critical Wound to Goblin 1's left arm, rolled 9: Jolted Wrist (T Wounds). Drop any item held in that hand. Goblin 1 Wounds 5 -> 0. Goblin 1 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Advantage: Lambert (Tutorial) has 4, Goblin 1 0. Round 3. It is still Lambert (Tutorial)'s turn, until their player ends it; after it comes Goblin 2.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 3. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[08:06:39] DM:
Lambert's blow lands on Goblin 1's left arm and drops it. The goblin lies Prone in the mud, and its blade is gone from its hand.

Goblin 2 is still on its feet and in reach, with its blade ready.

[hidden] > Lambert, your turn is still yours to end. Say "done" or use End my turn when you're ready.

[08:06:55] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[08:06:55] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 3. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[08:06:56] DM:
[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next

[08:07:12] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[08:07:17] PLAYER'S HAND (Ansel, as Lambert): chose: Hit, left leg: take it now

[08:07:18] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 28 against 55 (+3 SL). Lambert (Tutorial) defended with Dodge: 62 against 66 (+0 SL). Hit, left leg: 10 damage, 7 after armour and Toughness. Lambert (Tutorial) Wounds 12 -> 5. Advantage: Goblin 2 has 4, Lambert (Tutorial) 0. Round 3. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.

[08:07:18] DM (blow desk):
The goblin's rusty blade catches Lambert across the left leg.

[hidden] > Lambert, left leg: 7 Wounds lost, 5 left.

[08:07:36] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Goblin 2 from the sheet

[08:07:36] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 2 (Unarmed): 82 against 35 (-5 SL). Goblin 2 defended with Dodge Test: 61 against 75 (+1 SL). Miss: Goblin 2 won by 6 SL. Advantage: Lambert (Tutorial) has 0, Goblin 2 5. Round 4. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 5. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 5, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[08:07:36] DM (blow desk):
The goblin ducks aside, grinning with all its teeth.

[08:07:37] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 4. It is Goblin 2's turn: play it. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 5. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 5, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[08:07:38] DM:
[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next

[08:07:53] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[08:07:59] PLAYER'S HAND (Ansel, as Lambert): spent: reroll

[08:08:13] PLAYER'S HAND (Ansel, as Lambert): chose: Hit, right arm: take it now

[08:08:18] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 92 against 75 (-2 SL). Lambert (Tutorial) defended with Dodge: 71 against 26 (-5 SL). Hit, right arm: 10 damage, 7 after armour and Toughness. Critical Wound to Lambert (Tutorial)'s right arm, rolled 52 +20: Clean Break (3 Wounds). An audible crack resounds as the blow strikes your arm. Drop whatever was held in the associated hand and gain a Broken Bone (Minor) injury. Pass a Difficult (-10) Endurance Test or gain a Stunned Condition. Its own test waits for Ansel in Ansel's window: theirs to roll, never yours. Its Wounds and Conditions land once it is rolled. Lambert (Tutorial) Wounds 5 -> 0. Lambert (Tutorial) is at 0 Wounds: Prone (Core p. 172). Advantage: Goblin 2 has 6, Lambert (Tutorial) 0. Round 4. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[08:08:21] DM:
Goblin 2's blade cracks against Lambert's right arm and drops him Prone in the mud at 0 Wounds. The bone has broken.

[hidden] > Ansel, the Endurance test for the Clean Break is yours to roll. It is Difficult (-10), and a fail leaves Lambert Stunned. Goblin 1 lies Prone and beaten nearby.
[hidden] > Lambert can still be hacked while down, so think about Fortune, Fate or surrender. Parley is open too.

[hidden] > Combat: next

[08:08:31] ROLL: Lambert rolled Endurance Test: 94 against 25, -7 SL, Astounding Failure. 'Not in any way!'. (set at Difficult -10)

[08:08:31] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Endurance: Difficult -10

[08:08:33] DM:
The test fails, and Lambert is Stunned, down in the mud with his arm broken.

Goblin 2 stands over him, blade ready, and Goblin 1 lies beaten nearby.

[hidden] > Ansel, it is your turn, and you have Fortune left. What does Lambert do?

[08:08:48] ROLL: Lambert rolled Endurance Test - Clean Break: 75 against 25, -5 SL, Impressive Failure. 'No, and ...'. (set at Difficult -10)

[08:08:48] PLAYER'S HAND (Ansel, as Lambert): pressed Roll

[08:08:52] DM:
Lambert's Endurance test for the Clean Break has failed.

Goblin 2 is still over him, blade ready. It is Lambert's turn.

[hidden] > Ansel, what does Lambert do?

[08:09:07] PLAYER'S HAND (Ansel, as Lambert): pressed Spend 1 Resolve: drop one Stunned

[08:09:29] PLAYER'S HAND (Ansel, as Lambert): targeted Goblin 2

[08:09:42] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Goblin 2 from the sheet

[08:09:42] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 2 (Unarmed): 60 against 15 (-5 SL; Prone and Fatigued do not stack: only the highest penalty counts, +10 put back (Core p. 167)). Goblin 2 defended with Dodge Test: 4 against 95 (+9 SL). Miss: Goblin 2 won by 14 SL. Advantage: Lambert (Tutorial) has 0, Goblin 2 7. Round 5. It is still Lambert (Tutorial)'s turn, until their player ends it; after it comes Goblin 2.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 7. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 7, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[08:09:45] DM:
Lambert's blow misses. Goblin 2 ducks aside from it without effort.

Goblin 2 still stands over Lambert with its blade ready. It is Lambert's turn until Ansel ends it.

[hidden] > Ansel, say "done" or use End my turn when you're ready.

[08:09:56] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[08:09:57] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 7. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 7, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[08:09:58] DM:
[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next

[08:10:14] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[08:10:23] PLAYER'S HAND (Ansel, as Lambert): pressed Reroll your defence

[08:10:39] PLAYER'S HAND (Ansel, as Lambert): chose: Hit (a Critical), body: take it now

[08:10:42] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 11 against 115 (+10 SL, a Critical). Lambert (Tutorial) defended with Dodge: 69 against 6 (-6 SL; Prone and Fatigued do not stack: only the highest penalty counts, +10 put back (Core p. 167)). Hit, body: 23 damage, 20 after armour and Toughness. Critical Wound to Lambert (Tutorial)'s body, rolled 83: Major Chest Wound (4 Wounds). You take a significant wound to your chest, flensing skin from muscle and sinew. Take 4 Bleeding Conditions. Until you receive Surgery, to stitch the wound together, any Wounds you receive to the Body Hit Location will also inflict 2 Bleeding Conditions as the tears reopen. Critical Wound to Lambert (Tutorial)'s body, rolled 78 +200: Torn Apart (Death Wounds). You are hacked in two. The top half lands in a random direction, and all characters within 2 yards are showered in blood. Lambert (Tutorial) Wounds 0 -> 0. Lambert (Tutorial)'s Critical Wound is Death: Fate can save them (the player's choice). Once they named the option (in the chat: there is no button for it): "> Do: fate Lambert (Tutorial), another day" (Die Another Day: out of this encounter) or "> Do: fate Lambert (Tutorial), missed" (How Did That Miss?: they fight on). Advantage: Goblin 2 has 8, Lambert (Tutorial) 0. Round 5. Next: Goblin 2's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 8. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[08:10:45] DM:
Goblin 2's blade comes down on Lambert's chest, and the blow is a terrible one. Lambert is dead in the mud unless Fate intervenes.

[hidden] > Ansel, Lambert has Fate (Core p. 170). There are two options. "Die Another Day" takes him out of this encounter alive, and "How Did That Miss?" keeps him in the fight. Which do you choose, or do you let him die? Nothing changes until you say.

What did Lambert's last moment look like to you, Ansel?

[08:10:58] PLAYER: [OOC chat] Ansel: (Fate: I spend one on How Did That Miss? so Lambert stays in the fight.)

[08:11:03] DM:
[hidden] > (OOC) Done: Lambert spends a Fate point on "How Did That Miss?", so the blow did not land and he stays in the fight.

Goblin 2's blade comes down and somehow finds only mud beside Lambert. The goblin stares at it, hissing in surprise.

[hidden] > Combat: next
```

## 3. off-hand (the fight is over)

```
[08:11:15] PLAYER: [As Gundrik, played by Bo] Put two orcs in the open yard, on our side of the pen fence and within arm's reach of us, and we fight. Both are in the fight from the start. Gundrik and Lambert both hold a hand weapon in one hand and a dagger in the other, and Gundrik has the talent for striking with both; it is all on the sheets already. Start the fight now.

[08:11:38] DM:
[hidden] > Set-up: two Orcs are placed in the open yard beside Gundrik and Lambert, on our side of the pen fence, and the fight starts. Both PCs' weapons are on their sheets.

Two huge green-skinned brutes stand in the trampled yard, right at arm's reach of the notice board. Their tusks are bared and their cleavers are already up.

The nearer one grunts something wet and short, and the other answers with a laugh like gravel in a bucket.

[hidden] > An orc hits hard and can kill. If it turns bad, the inn door, the yard gate and parley are all open to you.

[hidden] > Combat: start Orc

[08:11:40] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Orc 2 (20), 4. Orc 1 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[08:11:46] DM:
The Old Toll Inn's stable yard, morning, 9 o'clock on 1 Pflugzeit. The sky is grey, and the ground is churned mud and straw. The inn's door stands to the north, and smoke and the smell of boiled cabbage drift out over the yard.

Two orcs fill the space among you. One looms close to the notice board, and the other stands just beside it. Their skin is the green of old bruises, and their tusks are stained brown. Each holds a notched cleaver and watches you with small, bright eyes.

Gerlinde, Gundrik's hireling, is a few yards off with her hands empty. Wilma Rook, the pedlar, is near the inn door, clutching her pack. The way back to the inn door is a few yards north-west, and the yard gate lies beyond it.

The nearer orc rolls its shoulders and steps toward Lambert.

[hidden] > Orc 1 and Orc 2 are in reach of Lambert. Both wield cleavers and both can kill. Lambert, you act first: what do you do?

[08:11:48] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Dagger at Orc 1 from the sheet

[08:11:52] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Orc 1 (Dagger): 50 against 35 (-2 SL). Orc 1 defended with Weapon (Choppa): 22 against 35 (+1 SL, a Critical). Miss: Orc 1 won by 3 SL. Critical Wound to Lambert (Tutorial)'s left arm, rolled 74: Clean Break (3 Wounds). An audible crack resounds as the blow strikes your arm. Drop whatever was held in the associated hand and gain a Broken Bone (Minor) injury. Pass a Difficult (-10) Endurance Test or gain a Stunned Condition. Its own test waits for Ansel in Ansel's window: theirs to roll, never yours. Its Wounds and Conditions land once it is rolled. Advantage: Lambert (Tutorial) has 0, Orc 1 1. Round 1. It is still Lambert (Tutorial)'s turn, until their player ends it; after it comes Gundrik (Tutorial).

[08:11:58] DM:
The orc's cleaver meets the dagger's stroke and throws it aside. The return blow slams into Lambert's left arm with an audible crack, and whatever was in that hand falls.

[hidden] > Critical Wound: Clean Break, left arm (3 Wounds), a minor Broken Bone. Ansel, a Difficult (-10) Endurance Test is open in your window. Pass it or gain Stunned. The Wounds and any Condition land once you roll it.

Orc 1 grins and shifts its weight, ready for the next swing. Orc 2 waits at Lambert's other side.

Ansel, roll the Endurance Test. Tell me when Lambert is done, and then it is Gundrik's turn.

[08:12:00] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[08:12:00] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[08:12:02] DM:
Lambert's turn is done, and it is now Gundrik's.

Orc 1 stands to Gundrik's east and Orc 2 to his south, both close enough to strike. The nearer orc watches his hands.

Bo, what does Gundrik do?

[08:12:06] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Hand Weapon at Orc 1 from the sheet

[08:12:07] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Orc 1 (Hand Weapon): 12 against 82 (+7 SL). Orc 1 defended with Weapon (Choppa): 35 against 45 (+1 SL). Hit, body: 12 damage, 5 after armour and Toughness. Orc 1 Wounds 14 -> 9. Dual Wielder (Core p. 136): Gundrik (Tutorial)'s player may strike again with the Dagger at a foe in reach that they pick, by the Dual Wield button on their card. It is their choice. Gundrik (Tutorial)'s Turn is not over: wait for that strike, or for their word that they are done. Advantage: Gundrik (Tutorial) has 1, Orc 1 0. Round 1. It is still Gundrik (Tutorial)'s turn, until their player ends it; after it comes Orc 2.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 14/14, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). Plan: none set.
Orc 1: Wounds 9/14, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik, Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik, Lambert: Disengage needs more Advantage (has 0, Gundrik 1, Lambert 0) or its Action; Fleeing gives each +1 Advantage and a free attack at +20 first. Outnumbered 2 to 1 by Gundrik, Lambert: they get +20 to hit it, and it loses 1 Advantage at the Round's end. Plan: none set.

[08:12:10] DM:
Gundrik's hand weapon bites into Orc 1's body. The orc grunts and staggers half a step, then steadies, wounded but far from done.

[hidden] > Dual Wielder (Core p. 136): Bo, you may strike again with the dagger at any foe in reach, using the Dual Wield button on your card. Or tell me you are done.

[08:12:13] ROLL: Lambert rolled Endurance Test: 57 against 25, -3 SL, Failure. 'No'. (set at Difficult -10)

[08:12:14] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Endurance: Difficult -10

[08:12:16] DM:
Lambert's arm gives out under the pain, and the world swims. He is Stunned.

[hidden] > Lambert fails the Endurance Test and gains Stunned.

Bo, Gundrik's dagger strike is still yours to make, or tell me you are done.

[08:12:18] PLAYER'S HAND (Bo, as Gundrik): pressed Roll Dual Wielder Attack, and sent the roll window it opened

[08:12:20] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Orc 1 (Dagger): 21 against 62 (+5 SL). Orc 1 defended with Weapon (Choppa): 49 against 35 (-1 SL). Hit, right arm: 10 damage, 3 after armour and Toughness. Orc 1 Wounds 9 -> 6. Dual Wielder's second strike (Core p. 136): Gundrik (Tutorial)'s defences are at -10 until the start of its next Turn. Advantage: Gundrik (Tutorial) has 2, Orc 1 0. Round 1. It is still Gundrik (Tutorial)'s turn, until their player ends it; after it comes Orc 2.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 14/14, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). Plan: none set.
Orc 1: Wounds 6/14, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik, Lambert. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik, Lambert: Disengage needs more Advantage (has 0, Gundrik 2, Lambert 0) or its Action; Fleeing gives each +1 Advantage and a free attack at +20 first. Outnumbered 2 to 1 by Gundrik, Lambert: they get +20 to hit it, and it loses 1 Advantage at the Round's end. Plan: none set.

[08:12:21] DM:
The dagger slips past the orc's guard and cuts its right arm. Orc 1 snarls and its blood spatters the mud, but it still stands.

[hidden] > The second strike leaves Gundrik's defences at -10 until the start of his next Turn (Core p. 136).

Bo, is Gundrik done?

[08:12:35] PLAYER'S HAND (Ansel, as Lambert): pressed Roll

[08:12:36] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[08:12:36] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Orc 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 14/14, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). Plan: none set.
Orc 1: Wounds 6/14, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 2) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[08:12:36] ROLL: [Round end, from the DM Helper, after round 5: Lambert (Tutorial) fell Unconscious; rolled Endurance Test - Bleeding (31 against 25, -1 SL, failed). Already done by code: don't apply any of it again.]

[08:12:40] DM:
Lambert drops into the mud, out cold. The orcs turn on the one still on his feet.

[hidden] > Attack: Orc 2 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Orc 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[08:12:41] DM:
[hidden] > Attack: Orc 2 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Orc 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[08:12:52] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (62)

[08:12:56] PLAYER'S HAND (Bo, as Gundrik): chose: Hit, body: take it now

[08:12:57] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Orc 2 attacked Gundrik (Tutorial) (Weapon (Choppa)): 6 against 55 (+5 SL). Gundrik (Tutorial) defended with Hand Weapon: 85 against 72 (-1 SL). Hit, body: 14 damage, 10 after armour and Toughness. Gundrik (Tutorial) Wounds 14 -> 4. Advantage: Orc 2 has 1, Gundrik (Tutorial) 0. Round 1. Next: Orc 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Orc 1 on Gundrik (Tutorial) | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 1: Wounds 6/14, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Outnumbers Gundrik 2 to 1: code adds +20 to its attacks on them. Plan: none set.

[08:12:57] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Attack: Orc 2 on Gundrik (Tutorial)" did nothing: Orc 2's Action this Round is made, and it has only the one. Tell no second blow. Its turn ends with "> Combat: next". Only if a rule gives it one more attack this Round (a trait, Frenzy), write the line again with ", extra". The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Orc 1 on Gundrik (Tutorial) | > Combat: next

[08:13:01] DM:
Orc 2's cleaver chops into Gundrik's body and blood runs. The orc bares its tusks and crowds closer.

[hidden] > Gundrik is badly hurt at 4 Wounds, and the next blow can drop him. Retreat, surrender and parley are still open to you.

[hidden] > Combat: next
[hidden] > Attack: Orc 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[08:13:02] DM:
[hidden] > Combat: next
[hidden] > Attack: Orc 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[08:13:17] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (62)

[08:13:25] PLAYER'S HAND (Bo, as Gundrik): pressed Reroll your defence

[08:13:39] PLAYER'S HAND (Ansel, as Lambert): pressed Apply Damage

[08:13:47] PLAYER'S HAND (Bo, as Gundrik): pressed Apply Damage

[08:13:55] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Orc 1 attacked Gundrik (Tutorial) (Weapon (Choppa)): 28 against 55 (+3 SL). Gundrik (Tutorial) defended with Hand Weapon: 58 against 52 (+0 SL). Hit, body: 11 damage, 7 after armour and Toughness. Critical Wound to Gundrik (Tutorial)'s body, rolled 23 +30: Cracked Ribs (3 Wounds). The hit cracks one or more ribs. Gain a Stunned Condition. Gain a Broken Bone (Minor) injury. Gundrik (Tutorial) Wounds 4 -> 0. Gundrik (Tutorial) is at 0 Wounds: Prone (Core p. 172). Advantage: Orc 1 has 1, Gundrik (Tutorial) 0. Round 1. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[08:13:56] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Attack: Orc 1 on Gundrik (Tutorial)" did nothing: Gundrik (Tutorial)'s turn comes first, and only their player ends it: wait for them. Tell no blow of Orc 1's yet. Only if a rule lets it strike out of its turn, write the line again with ", extra". The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[08:13:58] ROLL: Gundrik rolled Endurance Test: 45 against 34, -1 SL, Marginal Failure. 'No, but ...'. (set at Difficult -10, -10)

[08:13:59] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Endurance: Difficult -10

[08:14:00] DM:
Orc 1's cleaver crashes into Gundrik's body. Ribs crack and the breath goes out of him. He goes down in the mud, Stunned and Prone, at 0 Wounds.

[hidden] > Gundrik is at 0 Wounds with a Critical Wound (Cracked Ribs, Broken Bone) and Stunned. Foes standing over a PC at 0 Wounds can still kill, and a Deathblow is possible. Bo still has Fate points.

Both orcs stand over the two men in the mud. Miri is the only one of you on her feet.

[hidden] > Combat: next

[08:14:04] DM:
Gundrik's Endurance Test fails, so the Stun stays on him. He lies in the mud.

[hidden] > Gundrik remains Stunned and Prone at 0 Wounds.

Lambert lies unconscious where he fell, and the orcs stand over both men.

Ansel, it is Lambert's turn, though he is Unconscious. Tell me when it is done, and then Bo's turn comes.

[08:14:08] ROLL: [Fight, from the DM Helper.] The tracker is on round 2, Gundrik's turn (a player's). Your reply told the table Lambert's turn. The table goes by the tracker. If Gundrik's player has ended their turn, write "> Combat: next" and nothing else. If not, put it right in one line now: say whose turn it is and ask Gundrik what they do. Tell nothing of Lambert's turn before the tracker is on it.

[08:14:09] DM:
It is Gundrik's turn, not Lambert's.

Bo, what does Gundrik do?

[08:14:15] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Hand Weapon at Orc 1 from the sheet

[08:14:16] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Orc 1 (Hand Weapon): 14 against 42 (+3 SL; Stunned and Prone do not stack: only the highest penalty counts, +10 put back (Core p. 167)). Orc 1 defended with Weapon (Choppa): 9 against 45 (+4 SL). Miss: Orc 1 won by 1 SL. Advantage: Gundrik (Tutorial) has 0, Orc 1 2. Round 2. It is still Gundrik (Tutorial)'s turn, until their player ends it; after it comes Orc 2.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 14/14, Adv 1. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik: Disengage needs more Advantage (has 1, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Outnumbers Gundrik 2 to 1: code adds +20 to its attacks on them. Plan: none set.
Orc 1: Wounds 6/14, PAST HALF, Adv 2. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik: Disengage needs more Advantage (has 2, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Outnumbers Gundrik 2 to 1: code adds +20 to its attacks on them. Plan: none set.

[08:14:18] DM:
The orc's cleaver knocks Gundrik's blow aside.

Bo, is Gundrik done, or does he strike again with the dagger?

[08:14:26] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[08:14:27] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Orc 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 14/14, Adv 1. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik: Disengage needs more Advantage (has 1, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Outnumbers Gundrik 2 to 1: code adds +20 to its attacks on them. Plan: none set.
Orc 1: Wounds 6/14, PAST HALF, Adv 2. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik: Disengage needs more Advantage (has 2, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Outnumbers Gundrik 2 to 1: code adds +20 to its attacks on them. Plan: none set.

[08:14:29] DM:
The orcs close in on the man in the mud.

[hidden] > Attack: Orc 2 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Orc 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[08:14:48] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (62)

[08:14:53] PLAYER'S HAND (Bo, as Gundrik): pressed Roll

[08:15:07] PLAYER'S HAND (Bo, as Gundrik): chose: Hit, right leg: take it now

[08:15:10] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Orc 2 attacked Gundrik (Tutorial) (Weapon (Choppa)): 9 against 95 (+9 SL). Gundrik (Tutorial) defended with Hand Weapon: 94 against 42 (-5 SL; Stunned and Prone do not stack: only the highest penalty counts, +10 put back (Core p. 167)). Hit, right leg: 22 damage, 18 after armour and Toughness. Critical Wound to Gundrik (Tutorial)'s right leg, rolled 63 +180: Shattered Pelvis (Death Wounds). The blow shatters your pelvis, severing one leg then driving through to the next. You die instantly from traumatic shock. Gundrik (Tutorial) Wounds 0 -> 0. Gundrik (Tutorial)'s Critical Wound is Death: Fate can save them (the player's choice). Once they named the option (in the chat: there is no button for it): "> Do: fate Gundrik (Tutorial), another day" (Die Another Day: out of this encounter) or "> Do: fate Gundrik (Tutorial), missed" (How Did That Miss?: they fight on). Advantage: Orc 2 has 3, Gundrik (Tutorial) 0. Round 2. Next: Orc 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Orc 1 on Gundrik (Tutorial) | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 1: Wounds 6/14, PAST HALF, Adv 2. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). Plan: none set.

[08:15:15] DM:
Orc 2's cleaver comes down on Gundrik's leg and the blow goes through the pelvis. By the rules it is a killing wound, and Gundrik is dead.

[hidden] > Gundrik still has Fate points (2). Bo, you may spend one to live through this, and the choice is yours.
[hidden] > "Another day" (Die Another Day): he lives, but is out of this fight.
[hidden] > "Missed" (How Did That Miss?): the blow misses and he fights on.
[hidden] > Which do you choose, or do you let it stand?

The fight waits for Bo's word.

[08:16:34] PLAYER: [OOC chat] Bo: (I spend one Fate point on Die Another Day. Gundrik lives, out of this fight.)

[08:16:40] DM:
Bo's Fate point burns. Gundrik's body is wrecked, and yet the dark does not take him. A rattling breath drags back into his chest, and the fight has passed beyond his reach.

[hidden] > Fate spent (Die Another Day): Gundrik lives and is out of this fight. Fate 2 -> 1.

Orc 1 turns its tusks on the other man lying in the mud.

[hidden] > Attack: Orc 1 on Lambert (Tutorial)
[hidden] > Combat: next

[08:16:48] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Attack: Orc 1 on Lambert (Tutorial)" waits: the MAGI voted on it. The blow does not land yet. Tell how Orc 1 turns on Lambert, and say in one "> " line of your own that Orc 1 kills Lambert on its next Turn unless somebody stops it. Nothing more for Orc 1 this Turn. On that Turn write "> Attack: Orc 1 on Lambert" again: code lands it then, or tells you what stopped it. Do not mention a vote. Round 2. Next: Lambert (Tutorial)'s turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[08:16:52] DM:
[hidden] > MAGI, 2 to 1: Orc 1 kills Lambert on its next Turn, unless somebody stops it. Balthasar dissents: Lambert is helpless and could not have avoided this. Capture keeps the stakes and gives Ansel something to play.

The orcs turn from Gundrik, lying broken in the mud and left for dead.

Orc 1 steps over him and plants a boot beside Lambert's unconscious body. It raises its cleaver high and grins, and Orc 2 hauls itself in behind.

[hidden] > Orc 1 kills Lambert on its next Turn unless somebody stops it. Miri is the only one still on her feet, and she is a few yards away. Wounds, wounding, retreat and parley are all still open.

[hidden] > Combat: next

[08:17:05] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[08:17:06] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Orc 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 2: Wounds 14/14, Adv 3. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Miri 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). Plan: none set.
Orc 1: Wounds 6/14, PAST HALF, Adv 2. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). Plan: none set. Its killing blow at Lambert was announced: "> Attack: Orc 1 on Lambert (Tutorial)" lands it on its next Turn.

[08:17:09] DM:
Orc 2 hangs back, baring its tusks and jeering, letting its fellow have the kill.

[hidden] > Combat: next
[hidden] > Attack: Orc 1 on Lambert (Tutorial)
[hidden] > Combat: next

[08:17:11] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Orc 1's blow (Weapon (Choppa)) kills Lambert where they lie Unconscious, with no roll (Core p. 169). It is Death: Fate can save them (the player's choice). Once they named the option (in the chat: there is no button for it): "> Do: fate Lambert, another day" (Die Another Day: out of this encounter) or "> Do: fate Lambert, missed" (How Did That Miss?: they fight on). Round 3. Next: Lambert (Tutorial)'s turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[08:17:15] DM:
Orc 1's cleaver comes down on Lambert where he lies. By the rules he is dead, struck down with no roll.

[hidden] > Lambert has Fate points (4). Ansel, you may spend one to live through this, and the choice is yours.
[hidden] > "Another day" (Die Another Day): he lives, but is out of this fight.
[hidden] > "Missed" (How Did That Miss?): the blow misses and he fights on.
[hidden] > Which do you choose, or do you let it stand?

The fight waits for Ansel's word.

[08:17:24] PLAYER: [OOC chat] Ansel: (Lambert spends a Fate point: Die Another Day. He lives, out of this fight.)

[08:17:30] DM:
Lambert's Fate burns. The cleaver bites, but it is not the killing stroke it should have been. Orc 1 drags his body half aside, takes him for dead and turns away.

[hidden] > Fate spent (Die Another Day): Lambert lives and is out of this fight. Fate 4 -> 3.

Gundrik and Lambert lie broken in the churned mud. The orcs let them be and look round the yard, and their small eyes settle on Miri.

[hidden] > The fight has ended for the two who fell. Miri's player is not in the fight, so nothing is done to her. This test is complete: Dual Wielder, Critical Wounds, Fate and a killing blow on an Unconscious PC all ran.

[hidden] > Combat: end

[08:17:51] PLAYER: [OOC chat] Ansel: (No End my turn button shows. Lambert is unconscious, so what is in the way of passing the turn?)

[08:17:53] DM:
[hidden] > (OOC) Nothing in Lambert's way: his Fate spend took him off the tracker, so he has no turn to end. The fight is closing now.

[hidden] > Combat: end

[08:17:55] ROLL: "> Combat: end" did nothing: no fight runs on The Old Toll Inn, only the round counter ("> Do: round next" moves it, "> Do: round end" ends it; "> Combat: start ..." makes it a fight).

[08:17:57] MARK (hidden, cut from the DM's reply written at this moment): > Table: spotlight Bo

[08:17:58] DM:
[hidden] > The fight has already ended. The round counter is open only because Gundrik is Stunned, and it does nothing until I move it.

The yard is quiet apart from ragged breathing. Gundrik and Lambert lie in the mud, and both orcs look toward Miri with their cleavers hanging low.

Bo, Gundrik is alive at 0 Wounds, with cracked ribs and a Stun on him. What does he do?

[08:18:02] PLAYER: [As Gundrik, played by Bo] Oi, you great lumps! Ye want a fight, come and have it with me. Leave the lass be.
```

## 4. surprise (30 DM turns)

```
[08:18:15] PLAYER: [As Gundrik, played by Bo] Run an ambush test on the High Road: two road thieves come along it, they have not seen us, and we lie hidden behind the rocks ten yards from where they pass. Call our Stealth now, and the fight starts when they are here.

[08:18:31] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik keeps low behind the rocks, eyes on the road, and waits for the thieves to come into reach.

[08:18:32] ROLL: Lambert rolled Stealth (Rural) Test: 4 against 56, +5 SL, Impressive Success. 'Yes, and ...'. (set at Challenging +0)

[08:18:32] PLAYER'S HAND (Ansel, as Lambert): rolled Stealth (Rural) from the sheet

[08:18:35] DM:
Gundrik's ambush is set up on the pass road. The map is up and two road thieves are cast hidden, and I'm calling the Stealth test now.

[hidden] > (OOC) Set-up: Gundrik, Lambert and Miri are placed on the pass road. Miri's player isn't at the table, so Miri waits. The two road thieves are hidden up the road, not yet in sight.

Bo says Gundrik lies hidden behind the rocks, ten yards off the road. The scrub is dry and rocky, with thickets to duck behind.

Far up the road to the north, boots scuff on grit and two men talk low, coming this way.

Rocks and thickets help, so this is an Average test. The stake is the thieves' first move. If the party stays unseen, the thieves are Surprised when the fight starts: no Move, no Action and no defence, and a melee blow at them gets +20. If a thief spots someone, nobody is Surprised and the fight is an even one.

[hidden] > Test for Gundrik and Lambert: Stealth, Average, against Road thief 1's Perception, hidden

[08:18:35] ROLL: [Test, from the DM Helper.] "> Test for Gundrik and Lambert: Stealth, Average, against Road thief 1's Perception, hidden" does not say which: Lambert has Stealth (Rural) and Stealth (Urban); Gundrik has Stealth (Rural) and Stealth (Urban). Nobody has rolled it. Write the line again with the one that fits what they do and where. Nobody typed this.

[08:18:43] PLAYER'S HAND (Ansel, as Lambert): rolled Stealth (Rural) from the sheet

[08:18:43] ROLL: Lambert rolled Stealth (Rural) Test: 90 against 76, -2 SL, Failure. 'No'. (set at Average +20)
[Opposed Test, Core p. 153: code rolled Road thief 1's Perception (hidden: the Claude login's alone: you hear who won, never by what numbers). Road thief 1 wins, by far. Tell the outcome; nobody rolls this again. Nobody typed this.]

[08:18:51] PLAYER'S HAND (Bo, as Gundrik): pressed "Roll Stealth: Average +20, against Road thief 1's Perception", and no roll came of it: say so out of character and play on

[08:18:53] DM:
[hidden] > Lambert's Stealth: 90 against 76, Failure. Road thief 1 won the opposed roll by a wide margin.

Up the road, the nearer thief stops mid-stride. His head turns toward the rocks and stays there.

He says something short to his mate. The second man slides a cudgel out of his belt.

{Road thief/m} "Rocks are too tidy. Come out, or we come to you."

The ambush is blown, so neither thief is Surprised. They are about fifty yards off and can still be talked to or fled from, and the road east is a yard from the party.

Bo, what does Gundrik do? Ansel, what does Lambert do?

[08:19:00] PLAYER'S HAND (Ansel, as Lambert): pressed Roll

[08:19:00] ROLL: Lambert rolled Endurance Test - Clean Break: 99 against 25, -7 SL, Astounding Failure. 'Not in any way!'. (set at Difficult -10) Fumble!

[08:19:12] PLAYER: [OOC chat] Bo: (The Roll Stealth button gave no roll, so I'm not sure where we stand on the ambush. Could you check it, or tell me what Gundrik can still do with the thieves at fifty yards?)

[08:19:19] PLAYER'S HAND (Ansel, as Lambert): pressed Spend 1 Resolve: drop one Stunned

[08:19:19] DM:
[hidden] > (OOC) Here is where the ambush stands. Lambert failed Stealth (Rural) at Average, and Road thief 1 won the opposed roll. That thief has seen movement at the rocks, so the ambush is blown and nobody is Surprised. The thieves are still about 50 yards up the road, and no fight has started.

[hidden] > (OOC) The Roll Stealth button gave you no roll because the test was for Gundrik and Lambert together, and the opposed roll was settled on Lambert's result. Gundrik's own Stealth no longer decides anything. If you want a new try at hiding, say what Gundrik does and I'll call a fresh test.

[hidden] > (OOC) Gundrik can stay low and try to hide again, though a thief is now watching those rocks. He can also call out or parley, step out, or back off east along the road, which is a yard away. He could also wait for the thieves to come and fight them at the rocks. Tell me which, in character.

[hidden] > (OOC) Lambert has also rolled "Endurance Test - Clean Break" from the sheet without my asking. That left Lambert Stunned with a minor Broken Arm and 9 of 12 Wounds. Nothing in the scene called for it. The Stunned round counter is open. No round moves until someone acts, and I'll say what each round costs before I move one.

[08:19:34] PLAYER: [As Lambert, played by Ansel] Lambert Lambert drops flat behind the rocks, keeps still and tries to get back out of sight.

[08:19:40] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token 10 yards north

[08:19:40] DM:
Lambert goes flat behind the rocks. Up the road, the nearer thief is still staring at that spot, and the other has stopped beside him.

A thief already watching makes this Hard (-20). Success means Lambert is out of sight again. Failure means they know exactly where he is.

[hidden] > Test for Lambert: Stealth (Rural), Hard (-20), against Road thief 1's Perception, hidden

Bo, Gundrik is in reach of Lambert and the thieves are still about fifty yards off. What does Gundrik do?

[08:19:45] ROLL: Lambert rolled Stealth (Rural) Test: 22 against 26, +0 SL, Astounding Success. 'Yes, perfectly!'. (set at Hard -20, -10) Critical!
[Opposed Test, Core p. 153: code rolled Road thief 1's Perception (hidden: the Claude login's alone: you hear who won, never by what numbers). Lambert wins, by far. Tell the outcome; nobody rolls this again. Nobody typed this.]

[08:19:46] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Stealth (Rural): Hard -20, against Road thief 1's Perception

[08:19:53] DM:
Lambert's try was an Astounding Success, and the thief's eyes slide off the rocks. He mutters and rubs his face, no longer sure what he saw.

The critical earns Lambert an extra. His next Stealth test in these rocks is one step easier, for as long as he stays put.

Gundrik's token has moved ten yards north, out of the spot the thief was watching. Moving through open scrub is a fresh risk, so the thieves' Perception is rolled against him. The test is Challenging. If it passes, the thieves don't see him move.

[hidden] > Test for Gundrik: Stealth (Rural), Challenging, against Road thief 1's Perception, hidden

[08:19:57] ROLL: Gundrik rolled Stealth (Rural) Test: 3 against 50, +5 SL, Impressive Success. 'Yes, and ...'. (set at Challenging +0)
[Opposed Test, Core p. 153: code rolled Road thief 1's Perception (hidden: the Claude login's alone: you hear who won, never by what numbers). Gundrik wins, by a wide margin. Tell the outcome; nobody rolls this again. Nobody typed this.]

[08:19:58] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Stealth (Rural): Challenging +0, against Road thief 1's Perception

[08:19:59] PLAYER: [As Lambert, played by Ansel] Lambert Lambert stays flat and perfectly still behind the rocks, breathing slow and keeping quiet.

[08:20:03] DM:
Gundrik's move goes unseen, and the thieves have lost all trace of the party. Both men relax and walk on along the road, straight toward the rocks.

{Road thief/m} "Nothing there. Jumpy, you are."

The ambush is on. If the fight starts while the thieves are still unaware, both are Surprised: no Move, no Action and no defence, and a melee blow at them gets +20. The Impressive Success gives Gundrik one extra: his first attack on a Surprised thief is one step easier.

They are about fifty yards off and closing. Retreat east along the road stays open until steel comes out.

Bo, Gundrik is ahead of the others in the scrub. Ansel, Lambert lies still behind the rocks. Do you wait for the thieves to come into reach, or do you do something else?

[08:20:06] DM:
Lambert stays still. Up the road the two men come on at a strolling pace, one kicking a stone ahead of him.

They are still too far off for a blow or a shot. They'll reach the rocks in a few rounds.

Bo, Gundrik is ten yards up in the scrub and the thieves are closing. What does Gundrik do?

[08:20:12] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik crouches low in the scrub, dagger in hand, and waits for the thieves to come into reach without showing himself.

[08:20:35] DM:
The thieves come down off the road and into the scrub. They are unhurried and unaware, and both are in plain sight now.

The nearer one is four yards south of Gundrik, idly swinging a cudgel. The other is six yards south, picking at his teeth.

{Road thief/m} "Told you. Nothing out here but rocks and rabbits."

They still haven't seen anyone. If the fight starts now, both are Surprised, and Gundrik's first blow on one is one step easier and gets +20 in melee. Once steel is out, the other thief is no longer unaware of anything.

Bo, does Gundrik strike, or does he let them pass?

[08:20:54] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token to Road thief 1

[08:21:11] PLAYER'S HAND (Bo, as Gundrik): targeted Road thief 1

[08:21:26] ROLL: Gundrik rolled Melee (Basic) Test: 56 against 42, -1 SL, Marginal Failure. 'No, but ...'. (set at Challenging +0) Hit location: Body.

[08:21:27] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) from the sheet

[08:21:39] DM:
Steel comes out. The thieves have not seen it coming.

[hidden] > Gundrik's Melee (Basic) roll came from the sheet before the fight began. A bare skill roll can't become a blow, so it isn't used. The attack is made properly once the turns are set.

[hidden] > Both road thieves are Surprised: no Move, no Action and no defence. A melee blow at them gets +20, and it ends after the first attack on them or at the Round's end.

[hidden] > Combat: start Road thief

[08:21:39] ROLL: Gundrik rolled Melee (Basic) Test: 24 against 42, +2 SL, Success. 'Yes.'. (set at Challenging +0) Hit location: Body.

[08:21:39] PLAYER'S HAND (Bo, as Gundrik): spent: reroll

[08:21:42] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Road thief 2 (30), 3. Road thief 1 (30), 4. Gundrik (Tutorial) (30). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[08:21:51] DM:
[hidden] > Gundrik's Fortune point, spent on a roll that wasn't used, is put back.

The scrub is quiet. Dry grass rattles in the wind, the sun is warm on the rocks, and the road is a pale scar running off north.

Two road thieves stand out in the scrub, and both are caught flat-footed. The nearer is right beside Gundrik, with a cudgel hanging slack. The other is a few yards off, still picking his teeth and half turned away.

Lambert lies in the rocks with the thieves six and four yards away. They haven't looked his way. The road east is a yard from Lambert, and a long way north up the road there is only empty country.

Both thieves are Surprised and can't defend until the first blow lands. Lambert has first turn, with a broken arm and Fatigued.

Ansel, it is Lambert's turn. What does he do?

[08:21:55] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token 4 yards north-east

[08:22:10] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed from the sheet

[08:22:12] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Road thief 2 (Unarmed): 99 against 25 (-7 SL, a Fumble). Road thief 2 did not defend (Surprised). Miss: the attack failed. Lambert (Tutorial) fumbled. Oops!, rolled 57: Your manoeuvre was misjudged, leaving you out of position, or you lose grip of a ranged weapon. Next round, your Action suffers a penalty of -10. (Round 2: Lambert (Tutorial)'s Action is at -10: code keeps that, so tell it and do nothing for it). Road thief 2 is no longer Surprised. Advantage: Lambert (Tutorial) has 0, Road thief 2 0. Round 1. It is still Lambert (Tutorial)'s turn, until their player ends it; after it comes Road thief 2.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 12/12, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 4 (walk). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: keeps walking toward the rocks.
Road thief 1: Wounds 12/12, Adv 0. No Move. Surprised: no Move and no Action this Turn (p. 169). Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 2 (no Move), Miri 6 (no Move). Also Prejudice (Choose one), Weapon (4). Plan: keeps walking toward the rocks.

[08:22:16] DM:
The blow goes wide. Road thief 2 jerks round, cudgel coming up, all sleepiness gone from his face.

[hidden] > Lambert's attack was a Fumble. In round 2, Lambert's Action is at -10, and code keeps that.

Road thief 2 is no longer Surprised. Road thief 1 is still caught flat-footed, with Gundrik in reach beside him.

Ansel, is Lambert done for this turn?

[08:22:25] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Road thief 2 (Unarmed): 26 against 25 (+0 SL). Road thief 2 did not defend (Surprised). Miss: the attack failed. Advantage: Lambert (Tutorial) has 0, Road thief 2 0. Round 1. Next: Road thief 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 12/12, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 4 (walk). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: keeps walking toward the rocks.
Road thief 1: Wounds 12/12, Adv 0. No Move. Surprised: no Move and no Action this Turn (p. 169). Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 2 (no Move), Miri 6 (no Move). Also Prejudice (Choose one), Weapon (4). Plan: keeps walking toward the rocks.

[08:22:25] DM (blow desk):
The thief ducks aside from the blow.

[08:22:26] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 1. It is Road thief 2's turn: play it. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 12/12, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 4 (walk). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: keeps walking toward the rocks.
Road thief 1: Wounds 12/12, Adv 0. No Move. Surprised: no Move and no Action this Turn (p. 169). Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 2 (no Move), Miri 6 (no Move). Also Prejudice (Choose one), Weapon (4). Plan: keeps walking toward the rocks.

[08:22:27] PLAYER'S HAND (Ansel, as Lambert): pressed Reroll

[08:22:29] DM:
[hidden] > Attack: Road thief 2 on Lambert (Tutorial)
[hidden] > Combat: next

Road thief 1 is still flat-footed, so he can neither move nor act this turn.

[hidden] > Combat: next

[08:22:43] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[08:22:48] PLAYER'S HAND (Ansel, as Lambert): chose: Hit, right arm: take it now

[08:22:51] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Road thief 2 attacked Lambert (Tutorial) (Weapon): 7 against 30 (+3 SL). Lambert (Tutorial) defended with Dodge: 56 against 16 (-4 SL). Hit, right arm: 14 damage, 11 after armour and Toughness. Critical Wound to Lambert (Tutorial)'s right arm, rolled 11 +20: Sprain (1 Wounds). You sprain your arm, suffering a Torn Muscle (Minor) injury. Lambert (Tutorial) Wounds 9 -> 0. Lambert (Tutorial) is at 0 Wounds: Prone (Core p. 172). Advantage: Road thief 2 has 1, Lambert (Tutorial) 0. Round 1. Next: Road thief 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 1: Wounds 12/12, Adv 0. No Move. Surprised: no Move and no Action this Turn (p. 169). Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 2 (no Move), Miri 6 (no Move). Also Prejudice (Choose one), Weapon (4). Plan: keeps walking toward the rocks.

[08:22:55] DM:
The cudgel cracks into Lambert's right arm, and the blow folds him to the ground.

[hidden] > Lambert is at 0 Wounds and Prone (Core p. 172). The hit tore the muscle in his right arm (a minor Sprain). At 0 Wounds he can't act until healed, and a further Critical Wound while down can kill him. Fortune and Fate are his to spend.

Road thief 1 is still flat-footed, so he can neither move nor act this turn.

[hidden] > Combat: next

Bo, Gundrik's turn is next, with Road thief 1 in reach beside him.

[hidden] > Retreat, surrender and parley are all still possible. The road east is eight yards south of Gundrik.

[08:22:57] ROLL: [Fight, from the DM Helper.] Round 1. It is Road thief 1's turn: play it. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 1: Wounds 12/12, Adv 0. No Move. Surprised: no Move and no Action this Turn (p. 169). Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 2 (no Move), Miri 6 (no Move). Also Prejudice (Choose one), Weapon (4). Plan: keeps walking toward the rocks.

[08:22:59] DM:
Road thief 1 stands dumbstruck, his jaw slack and his cudgel hanging. He has lost this turn.

[hidden] > Combat: next

[08:23:14] PLAYER'S HAND (Bo, as Gundrik): targeted Road thief 1

[08:23:33] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Road thief 1 (Dagger): 87 against 62 (-2 SL). Road thief 1 did not defend (Surprised). Miss: the attack failed. Road thief 1 is no longer Surprised. Advantage: Gundrik (Tutorial) has 0, Road thief 1 0. Round 1. It is still Gundrik (Tutorial)'s turn, until their player ends it; after it comes Lambert (Tutorial).

[08:23:33] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger from the sheet

[08:23:35] DM:
Gundrik's dagger finds only air. Road thief 1 spins round with a curse, no longer caught off guard.

Both thieves are awake and armed now. Lambert lies Prone at 0 Wounds, four yards from one of them.

Bo, is Gundrik done for this turn?

[08:23:48] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[08:23:48] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Lambert (Tutorial)'s turn, a PC's: wait for their player.

[08:23:51] DM:
Round two opens. Road thief 2 stands over Lambert, who lies in the grit at 0 Wounds. Road thief 1 is beside Gundrik, with his cudgel up.

[hidden] > Lambert has 0 Wounds and is Prone. His Action is at -10 this round from the Fumble. Ansel, a Fortune or Fate spend is yours to make, and I'll tell nothing until you say.

Ansel, it is Lambert's turn. What does he do?

[08:24:24] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[08:24:24] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Road thief 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 12/12, Adv 1. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 4 (walk). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 1, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: keeps walking toward the rocks.
Road thief 1: Wounds 12/12, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 2 (walk), Miri 6 (walk). Also Prejudice (Choose one), Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: keeps walking toward the rocks.

[08:24:28] DM:
[hidden] > Attack: Road thief 2 on Lambert (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Road thief 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[08:24:43] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[08:24:52] PLAYER'S HAND (Ansel, as Lambert): pressed Reroll your defence

[08:25:10] PLAYER'S HAND (Ansel, as Lambert): pressed Apply Damage

[08:25:24] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Road thief 2 attacked Lambert (Tutorial) (Weapon): 14 against 60 (+5 SL). Lambert (Tutorial) defended with Dodge: 18 against 6 (-1 SL; Fatigued and Prone do not stack: only the highest penalty counts, +10 put back (Core p. 167)). Hit, right leg: 13 damage, 10 after armour and Toughness. Critical Wound to Lambert (Tutorial)'s right leg, rolled 49 +100: Shattered Pelvis (Death Wounds). The blow shatters your pelvis, severing one leg then driving through to the next. You die instantly from traumatic shock. Lambert (Tutorial) Wounds 0 -> 0. Lambert (Tutorial)'s Critical Wound is Death: Fate can save them (the player's choice). Once they named the option (in the chat: there is no button for it): "> Do: fate Lambert (Tutorial), another day" (Die Another Day: out of this encounter) or "> Do: fate Lambert (Tutorial), missed" (How Did That Miss?: they fight on). Advantage: Road thief 2 has 2, Lambert (Tutorial) 0. Round 2. Next: Road thief 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Road thief 1 on Gundrik (Tutorial) | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 1: Wounds 12/12, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 2 (walk), Miri 6 (walk). Also Prejudice (Choose one), Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: keeps walking toward the rocks.

[08:25:28] DM:
The cudgel comes down on Lambert's right leg. The bone gives with a wet crack, and the blow drives on through the pelvis.

[hidden] > That Critical Wound is a Death result: a Shattered Pelvis, dead at once. Lambert has Fate, and spending it is Ansel's choice. Ansel, which option does Lambert take? Die Another Day (Core p. 170) takes him out of this encounter, alive and no better off. How Did That Miss? makes the blow miss, and he fights on. A Fate point is burned for good either way.

Nothing else changes and the fight waits until Ansel answers.

[08:26:05] PRIVATE, Ansel (as Lambert) to the DM alone: Lambert has 4 Fate and wants to spend it to survive the Shattered Pelvis. I don't see the Die Another Day or How Did That Miss? buttons on screen. Could you put them on a card, or tell me how to spend Fate from here?

[08:26:11] NOTE (GM only): The DM sent Lambert a private note.

[08:26:12] PRIVATE, the DM to Ansel alone: Private, for Lambert only There is no button for a Fate spend. You name the option in the chat, in words, and I do the rest by code. The two options (Core p. 170) are Die Another Day, which takes Lambert out of this encounter, alive and no better off, and How Did That Miss?, which makes the blow miss, so he fights on. Either one burns a Fate point for good. Tell me which one, and I'll play it.

[08:26:17] PLAYER: [As Lambert, played by Ansel] Lambert spends a Fate point: How Did That Miss? The blow misses him, and he fights on.

[08:26:22] DM:
The cudgel swings in a short, ugly arc at Lambert's leg. The blow catches a rock and glances off it with a crack, and a shower of chips and grit sprays over Road thief 2's boots.

The thief swears and shakes his numbed hand. The blow that should have killed Lambert has missed, and it changes nothing for him. He is still at 0 Wounds and Prone, with one Fate point burned.

[hidden] > Combat: next
[hidden] > Attack: Road thief 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[08:26:30] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Dagger (42)

[08:26:37] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Road thief 1 attacked Gundrik (Tutorial) (Weapon): 18 against 30 (+2 SL). Gundrik (Tutorial) defended with Dagger: 5 against 42 (+4 SL). Miss: Gundrik (Tutorial) won by 2 SL. Advantage: Road thief 1 has 0, Gundrik (Tutorial) 1. Round 2. Next: Gundrik (Tutorial)'s turn.

[08:26:37] DM (blow desk):
The cudgel whistles past Gundrik.

[08:26:39] PLAYER'S HAND (Bo, as Gundrik): pressed Reroll your defence

[08:26:55] PLAYER'S HAND (Bo, as Gundrik): targeted Road thief 1

[08:27:07] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger from the sheet

[08:27:07] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Road thief 1 (Dagger): 71 against 52 (-2 SL). Road thief 1 defended with Dodge: 76 against 30 (-4 SL). Hit, right arm: 6 damage, 3 after armour and Toughness. Road thief 1 Wounds 12 -> 9. Advantage: Gundrik (Tutorial) has 2, Road thief 1 0. Round 2. Next: Lambert (Tutorial)'s turn.

[08:27:07] DM (blow desk):
The thief grunts as the blow lands on his right arm.

[hidden] > Road thief 1, right arm: 3 Wounds lost.

[08:27:24] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[08:27:24] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Road thief 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 12/12, Adv 2. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Gundrik 2 (walk), Miri 4 (walk). Also Prejudice (Choose one), Weapon (4). To leave Lambert: Disengage needs more Advantage (has 2, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: keeps walking toward the rocks.
Road thief 1: Wounds 9/12, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 2 (walk), Miri 6 (walk). Also Prejudice (Choose one), Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 2) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: keeps walking toward the rocks.

[08:27:27] DM:
[hidden] > Attack: Road thief 2 on Lambert (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Road thief 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[08:27:43] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[08:27:48] PLAYER'S HAND (Ansel, as Lambert): spent: reroll

[08:28:08] PLAYER'S HAND (Ansel, as Lambert): chose: Hit, body: take it now

[08:28:11] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Road thief 2 attacked Lambert (Tutorial) (Weapon): 32 against 70 (+4 SL). Lambert (Tutorial) defended with Dodge: 39 against 6 (-3 SL; Fatigued and Prone do not stack: only the highest penalty counts, +10 put back (Core p. 167)). Hit, body: 14 damage, 11 after armour and Toughness. Critical Wound to Lambert (Tutorial)'s body, rolled 38 +110: Torn Apart (Death Wounds). You are hacked in two. The top half lands in a random direction, and all characters within 2 yards are showered in blood. Lambert (Tutorial) Wounds 0 -> 0. Lambert (Tutorial)'s Critical Wound is Death: Fate can save them (the player's choice). Once they named the option (in the chat: there is no button for it): "> Do: fate Lambert (Tutorial), another day" (Die Another Day: out of this encounter) or "> Do: fate Lambert (Tutorial), missed" (How Did That Miss?: they fight on). Advantage: Road thief 2 has 3, Lambert (Tutorial) 0. Round 3. Next: Road thief 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Road thief 1 on Gundrik (Tutorial) | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 1: Wounds 9/12, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 2 (walk), Miri 6 (walk). Also Prejudice (Choose one), Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 2) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: keeps walking toward the rocks.

[08:28:16] DM:
The cudgel comes down on Lambert's body with a sound like a split log. It is a killing blow, the worst the table offers: a Torn Apart result, dead at once.

[hidden] > Lambert has Fate left, and spending it is Ansel's choice. Name the option in the chat. Die Another Day takes Lambert out of this encounter, alive and no better off. How Did That Miss? makes the blow miss, and he fights on. Either one burns a Fate point for good.

Nothing else changes and the fight waits until Ansel answers.

[08:28:56] PLAYER'S HAND (Ansel, as Lambert): pressed Apply Damage

[08:31:01] PRIVATE, Ansel (as Lambert) to the DM alone: Lambert is marked dead, but I still have Fate 3. I'd like to spend it on Die Another Day. The popup didn't show that button. Is there another way to spend Fate here?

[08:31:06] NOTE (GM only): The DM sent Lambert a private note.

[08:31:06] PRIVATE, the DM to Ansel alone: Private, for Lambert only Naming it in words is the way. You have named Die Another Day, so it is done, and Fate goes from 3 to 2. Lambert is out of this encounter, alive and no better off. You said you wanted to spend it, so you can tell me what the others see of Lambert as he drops out of the fight. Tell me in a line, or say "pass" and I'll describe only the outward result.

[08:31:07] DM:
The killing blow never finishes what it started. Lambert is simply out of it, and whatever is left of him lies clear of the fight.

Road thief 2 stares at the empty space where his victim was, then turns his cudgel toward the next man in reach.

[hidden] > Combat: next
[hidden] > Attack: Road thief 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[08:31:16] PRIVATE, Ansel (as Lambert) to the DM alone: Pass. Just the outward result is fine. Lambert is out of the fight.

[08:31:19] NOTE (GM only): The DM sent Lambert a private note.

[08:31:20] DM:
Lambert lies in the grit, limp and bloodied, and the thieves take him for dead. Road thief 2 steps over him without a glance, and both men turn away from him.

Road thief 1 is at Gundrik's side, his cudgel already swinging at him.

Bo, defend if you can. The blow's result waits on your roll.

[08:31:21] PRIVATE, the DM to Ansel alone: Private, for Lambert only Understood. Only the outward result is told.

[08:31:25] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (42)

[08:31:26] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Road thief 1 attacked Gundrik (Tutorial) (Weapon): 96 against 30 (-6 SL). Gundrik (Tutorial) defended with Hand Weapon: 9 against 62 (+6 SL). Miss: Gundrik (Tutorial) won by 12 SL. Advantage: Road thief 1 has 0, Gundrik (Tutorial) 3. Round 3. Next: Gundrik (Tutorial)'s turn.

[08:31:26] DM (blow desk):
The thief stumbles on the grit as his swing goes wide of Gundrik.

[08:31:39] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Hand Weapon at Road thief 1 from the sheet

[08:31:39] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Road thief 1 (Hand Weapon): 70 against 72 (+0 SL). Road thief 1 defended with Dodge: 54 against 30 (-2 SL). Hit, right arm: 8 damage, 5 after armour and Toughness. Road thief 1 Wounds 9 -> 4. Advantage: Gundrik (Tutorial) has 4, Road thief 1 0. Round 3. Next: Road thief 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 12/12, Adv 3. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 2 yd (walk, or charge), Miri 4 (walk, or charge for +1 Adv). Also Prejudice (Choose one), Weapon (4). Plan: keeps walking toward the rocks.
Road thief 1: Wounds 4/12, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 6 (walk). Also Prejudice (Choose one), Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 4) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: keeps walking toward the rocks.

[08:31:39] DM (blow desk):
The thief staggers as the strike bites into his right arm.

[hidden] > Road thief 1, right arm: 5 Wounds lost.

[08:31:40] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 4. It is Road thief 2's turn: play it. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 2: Wounds 12/12, Adv 3. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 2 yd (walk, or charge), Miri 4 (walk, or charge for +1 Adv). Also Prejudice (Choose one), Weapon (4). Plan: keeps walking toward the rocks.
Road thief 1: Wounds 4/12, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 6 (walk). Also Prejudice (Choose one), Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 4) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: keeps walking toward the rocks.

[08:31:42] DM:
[hidden] > Attack: Road thief 2 on Gundrik (Tutorial)
[hidden] > Combat: next

[08:31:52] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (42)

[08:31:53] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Road thief 2 attacked Gundrik (Tutorial) (Weapon): 57 against 80 (+3 SL). Gundrik (Tutorial) defended with Hand Weapon: 51 against 82 (+3 SL). Miss: Gundrik (Tutorial) won by 0 SL. Advantage: Road thief 2 has 0, Gundrik (Tutorial) 5. Round 4. Next: Road thief 1's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 1: Wounds 4/12, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 6 (walk). Also Prejudice (Choose one), Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 5) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Outnumbers Gundrik 2 to 1: code adds +20 to its attacks on them. Plan: keeps walking toward the rocks.

[08:31:53] DM (blow desk):
Gundrik is clear of the swing by a hair.

[08:31:55] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each). Round 4. It is Road thief 1's turn: play it. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Road thief 1: Wounds 4/12, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 6 (walk). Also Prejudice (Choose one), Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 5) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Outnumbers Gundrik 2 to 1: code adds +20 to its attacks on them. Plan: keeps walking toward the rocks.
```

## 5. ambushed (30 DM turns)

```
[08:32:07] PLAYER: [As Gundrik, played by Bo] Run an ambush test on us: two goblins hide behind the pedlar's cart in the open yard, on our side of the pen fence, and jump us as we walk past it. Call our Perception now. Start the fight with our results, both goblins in it from the start.

[08:32:19] DM:
[hidden] > Set-up: two Goblins are hidden beside Wilma Rook's cart in the stable yard. Gundrik and Lambert each test Perception against the worse Stealth of the two. Miri's player isn't logged in, so I haven't called a test for Miri.
[hidden] > Stake: a PC who fails is Surprised when the fight starts. That means no Move, no Action and no defence, and a melee blow at them gets +20. 1 Resolve removes it.

Wilma's cart stands in the yard, with canvas and crates piled at one side.

[hidden] > Test for Gundrik and Lambert: Perception, Challenging (+0), against Goblin 1's Stealth, hidden

[08:32:23] ROLL: Gundrik rolled Perception Test: 87 against 30, -5 SL, Impressive Failure. 'No, and ...'. (set at Challenging +0)
[Opposed Test, Core p. 153: code rolled Goblin 1's Stealth (hidden: the Claude login's alone: you hear who won, never by what numbers). Goblin 1 wins, clearly. Tell the outcome; nobody rolls this again. Nobody typed this.]

[08:32:24] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Perception: Challenging +0, against Goblin 1's Stealth

[08:32:26] ROLL: Lambert rolled Perception Test: 92 against 33, -6 SL, Astounding Failure. 'Not in any way!'. (set at Challenging +0)
[Opposed Test, Core p. 153: code rolled Goblin 1's Stealth (hidden: the Claude login's alone: you hear who won, never by what numbers). Goblin 1 wins, by a wide margin. Tell the outcome; nobody rolls this again. Nobody typed this.]

[08:32:26] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Perception: Challenging +0, against Goblin 1's Stealth

[08:32:36] DM:
Canvas flaps aside at the cart, and two goblins spring out low and grinning, rusty blades already swinging.

[hidden] > Gundrik and Lambert are both Surprised: no Move, no Action and no defence this Round. A melee blow at a Surprised target gets +20, and it ends after the first attack on you or at the Round's end. 1 Resolve removes it, by the button on your note or in words. Your choice.

[hidden] > Combat: start Goblin

[08:32:37] ROLL: Gundrik rolled Perception Test: 19 against 30, +2 SL, Success. 'Yes.'. (set at Challenging +0)
[Opposed Test, Core p. 153: code rolled Goblin 1's Stealth (hidden: the Claude login's alone: you hear who won, never by what numbers). Gundrik wins, by a wide margin. Tell the outcome; nobody rolls this again. Nobody typed this.] (A Fortune reroll of Gundrik's side: the other side's roll stands.)

[08:32:39] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. ??? (20), 4. ??? (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[08:32:40] DM:
[hidden] > Gundrik's Fortune reroll won the Opposed Test, so he isn't Surprised. Lambert still is.

Gundrik's eye catches the canvas shifting a heartbeat before the goblins spring, and the blades come at him with no surprise left in them.

[08:32:42] PLAYER'S HAND (Bo, as Gundrik): pressed Reroll

[08:32:45] DM:
Two goblins burst out from behind the pedlar's cart, eight and ten yards north of Gundrik, with rusty blades up and gap-toothed grins.

Gerlinde stands close by with nothing in her hands. Wilma's cart is still rocking where they left it.

[hidden] > Lambert, it's your turn, but you're Surprised: you can't move or act this turn. 1 Resolve removes it, by the button on your note or in words. Your choice.

[08:32:56] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[08:32:56] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[08:32:58] DM:
Lambert stays where he is, and the goblins are still coming on.

Gundrik, it's your turn. The two goblins are 8 and 10 yards north of you, blades out. What do you do?

[08:33:15] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token 6 yards north

[08:33:29] PLAYER'S HAND (Bo, as Gundrik): targeted Goblin 1

[08:33:48] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger at Goblin 1 from the sheet

[08:33:49] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 1 (Dagger): 22 against 42 (+2 SL, a Critical). Goblin 1 defended with Dodge Test: 45 against 35 (-1 SL). Hit, right arm: 7 damage, 3 after armour and Toughness. Critical Wound to Goblin 1's right arm, rolled 87: Crushed Elbow (4 Wounds). The blow crushes your elbow, splintering bone and cartilage. You immediately drop whatever was held in that hand and gain a Broken Bone (Major) injury. Goblin 1 Wounds 11 -> 4. Advantage: Gundrik (Tutorial) has 1, Goblin 1 0. Round 1. It is still Gundrik (Tutorial)'s turn, until their player ends it; after it comes ???.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 2 yd (walk, or charge), Miri 6 (walk, or charge for +1 Adv), Lambert 10 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 1: Wounds 4/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (run). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 1) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[08:33:52] DM:
Goblin 1 takes the blow on his right arm and his elbow crumples with a wet crack. The blade drops from his fingers into the dirt, and he howls.

Goblin 2 hangs back at the cart, watching him.

Gundrik, your Action is done. Is your turn over?

[08:34:06] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[08:34:06] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is ???'s turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 2 yd (walk, or charge), Miri 6 (walk, or charge for +1 Adv), Lambert 10 (run, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 1: Wounds 4/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (run). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 1) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[08:34:13] DM:
Goblin 1 snarls through the pain and lashes out bare-handed. Goblin 2 sees the lad standing slack-jawed and goes for him.

[hidden] > Attack: Goblin 1 on Gundrik (Tutorial), fists
[hidden] > Combat: next
[hidden] > Attack: Goblin 2 on Lambert (Tutorial), charge
[hidden] > Combat: next

[08:34:15] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Attack: Goblin 1 on Gundrik (Tutorial), fists" did nothing: ???'s turn comes first, and it has not acted this Round: play it, or pass it with "> Combat: next". Tell no blow of Goblin 1's yet. Only if a rule lets it strike out of its turn, write the line again with ", extra". The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Move: Goblin 2 to Lambert (Tutorial), charge | > Attack: Goblin 2 on Lambert (Tutorial), charge | > Combat: next

[08:34:17] DM:
Goblin 2 sees the lad standing slack and goes for him.

[hidden] > Attack: Goblin 2 on Lambert (Tutorial), charge
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Gundrik (Tutorial), fists
[hidden] > Combat: next

[08:34:20] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 73 against 65 (-1 SL). Lambert (Tutorial) did not defend (Surprised). Miss: the attack failed. Lambert (Tutorial) is no longer Surprised. Advantage: Goblin 2 has 2, Lambert (Tutorial) 0. Round 1. Next: ???'s turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Goblin 1 on Gundrik (Tutorial), fists | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 4/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (run). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 1) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[08:34:22] DM:
Goblin 2's blade sweeps in at Lambert and cuts only air.

[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Gundrik (Tutorial), fists
[hidden] > Combat: next

[08:34:23] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Attack: Goblin 1 on Gundrik (Tutorial)" did nothing: Goblin 1 has no weapon or attack trait "fists" (has: Weapon, Ranged (25)). The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[08:34:26] DM:
Goblin 1 cradles his ruined arm, staring at the dagger in the dirt and cursing.

[hidden] > Combat: next

[08:34:43] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[08:34:43] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[08:34:45] DM:
Lambert's turn is over. Goblin 2 stands close on him with its blade ready, and Goblin 1 is still clutching his arm beside Gundrik.

Gundrik, it's your turn. What do you do?

[08:35:00] PLAYER'S HAND (Bo, as Gundrik): targeted Goblin 1

[08:35:17] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger at Goblin 1 from the sheet

[08:35:17] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 1 (Dagger): 72 against 52 (-2 SL). Goblin 1 defended with Dodge Test: 45 against 35 (-1 SL). Miss: Goblin 1 won by 1 SL. Advantage: Gundrik (Tutorial) has 0, Goblin 1 1. Round 2. Next: ???'s turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 2. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 4 (walk), Gundrik 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 2, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 1: Wounds 4/11, PAST HALF, Adv 1. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (run). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 1, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[08:35:17] DM (blow desk):
The goblin ducks aside, cackling.

[08:35:18] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 2. It is ???'s turn: play it. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 2. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 4 (walk), Gundrik 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 2, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 1: Wounds 4/11, PAST HALF, Adv 1. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (run). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 1, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[08:35:20] DM:
Goblin 2 presses on Lambert, blade stabbing.

[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next
[hidden] > Combat: next

[08:35:34] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[08:35:40] PLAYER'S HAND (Ansel, as Lambert): chose: Hit, left leg: take it now

[08:35:41] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 97 against 45 (-5 SL). Lambert (Tutorial) defended with Dodge: 75 against 26 (-5 SL). Hit, left leg: 7 damage, 4 after armour and Toughness. Lambert (Tutorial) Wounds 12 -> 8. Advantage: Goblin 2 has 3, Lambert (Tutorial) 0. Round 2. Next: ???'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 4/11, PAST HALF, Adv 1. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (run). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 1, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[08:35:41] DM (blow desk):
The goblin's rusty blade bites into Lambert's left leg.

[hidden] > Lambert, left leg: 4 Wounds lost, 8 left.

[08:35:54] PLAYER: [As Lambert, played by Ansel] Lambert Lambert scrambles for the dagger the goblin dropped in the dirt.

[08:35:59] DM:
[hidden] > Goblin 2 is Engaged with Lambert, and the dagger lies about 11 yards north by Goblin 1. Walking away from Goblin 2 is a Flee (Core p. 165): Goblin 2 gets +1 Advantage and a free attack first. A Disengage avoids that, but it needs more Advantage than Goblin 2 has (it has 3, Lambert 0) or takes your Action.

Lambert, it's your turn. How do you want to handle the goblin on you?

[08:36:24] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[08:36:25] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[08:36:27] DM:
Lambert's turn ends with Goblin 2 still pressed on him and the dagger lying in the dirt out of reach.

Gundrik, it's your turn. Goblin 1 is beside you with his arm hanging useless. What do you do?

[08:36:40] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger from the sheet

[08:36:42] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 1 (Dagger): 1 against 42 (+4 SL). Goblin 1 defended with Dodge Test: 29 against 45 (+2 SL). Hit, left arm: 6 damage, 2 after armour and Toughness. Goblin 1 Wounds 4 -> 2. Advantage: Gundrik (Tutorial) has 1, Goblin 1 0. Round 3. Next: ???'s turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 3. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 4 (walk), Gundrik 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 3, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 1: Wounds 2/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (run). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 1) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[08:36:42] DM (blow desk):
The goblin yelps as the blow lands on his left arm.

[hidden] > Goblin 1, left arm: 2 Wounds lost.

[08:36:43] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 3. It is ???'s turn: play it. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 3. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 4 (walk), Gundrik 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 3, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 1: Wounds 2/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (run). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 1) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[08:36:45] DM:
Goblin 2 keeps hacking at Lambert.

[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next
[hidden] > Combat: next

[08:37:03] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[08:37:11] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 88 against 55 (-3 SL, a Fumble). Lambert (Tutorial) defended with Dodge: 23 against 26 (+0 SL). Miss: Lambert (Tutorial) won by 3 SL. Goblin 2 fumbled. Oops!, rolled 27: Your melee weapon jars badly, or ranged weapon malfunctions or slightly breaks - your weapon suffers 1 Damage. Next round, you will act last regardless of Initiative order, Talents, or special rules as you recover. (Round 4: ??? acts last: code keeps that, so tell it and do nothing for it; the weapon's 1 Damage is yours to note). Advantage: Goblin 2 has 0, Lambert (Tutorial) 1. Round 3. Next: ???'s turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 2/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 4 (walk), Lambert 8 (run). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 1) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[08:37:12] PLAYER'S HAND (Ansel, as Lambert): pressed Reroll your defence

[08:37:13] DM:
Goblin 2's blade jars against something hard, and his swing goes wide of Lambert as his arm rings to the shoulder.

[hidden] > Goblin 2's weapon takes 1 Damage, and it acts last next Round.

Goblin 1 eyes the open yard, his good hand shaking.

[hidden] > Combat: next
[hidden] > Combat: next

[08:37:19] PLAYER'S HAND (Bo, as Gundrik): pressed Apply Damage

[08:37:33] PLAYER'S HAND (Ansel, as Lambert): pressed Apply Damage

[08:37:46] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[08:37:47] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[08:37:48] DM:
Lambert's turn passes without a blow landing on him. Both goblins are still standing, one with a crushed arm and the other scowling over his jarred blade.

Gundrik, it's your turn. What do you do?

[08:38:02] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger from the sheet

[08:38:06] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 1 (Dagger): 8 against 52 (+5 SL). Goblin 1 defended with Dodge Test: 31 against 35 (+0 SL). Hit, left leg: 9 damage, 5 after armour and Toughness. Critical Wound to Goblin 1's left leg, rolled 38 +30: Badly Twisted Knee (3 Wounds). You badly twist your knee trying to avoid your opponent. Gain a Torn Muscle (Major) injury. Goblin 1 Wounds 2 -> 0. Goblin 1 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Advantage: Gundrik (Tutorial) has 2, Goblin 1 0. Round 4. It is still Gundrik (Tutorial)'s turn, until their player ends it; after it comes ???.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 4 (walk), Gundrik 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 1) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[08:38:08] DM:
Goblin 1's knee folds under the blow and he drops into the dirt, Prone and out of the fight.

Goblin 2 is alone now, with Lambert still in front of him.

Gundrik, your Action is done. Is your turn over?

[08:38:20] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[08:38:20] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is ???'s turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 4 (walk), Gundrik 8 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 1) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[08:38:24] DM:
Goblin 2 is still shaking off the jar from his ruined swing, and his blade hangs low and crooked for the moment.

[hidden] > Combat: next

[08:38:42] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[08:38:42] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[08:38:44] DM:
Lambert's turn ends. Goblin 1 lies Prone in the dirt, and Goblin 2 stands over Lambert with his chipped blade.

Gundrik, it's your turn. What do you do?

[08:39:01] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token to Goblin 2

[08:39:12] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger from the sheet

[08:39:14] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 2 (Dagger): 21 against 62 (+4 SL). Goblin 2 defended with Dodge Test: 77 against 35 (-4 SL, a Fumble). Hit, right leg: 12 damage, 8 after armour and Toughness. Goblin 2 Wounds 11 -> 3. Goblin 2 fumbled. Oops!, rolled 44: Your manoeuvre was misjudged, leaving you out of position, or you lose grip of a ranged weapon. Next round, your Action suffers a penalty of -10. (Round 6: ???'s Action is at -10: code keeps that, so tell it and do nothing for it). Advantage: Gundrik (Tutorial) has 3, Goblin 2 0. Round 5. It is still Gundrik (Tutorial)'s turn, until their player ends it; after it comes ???.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 4 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 3) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[08:39:18] DM:
Goblin 2 tries to duck the blow and misjudges it, and the dagger opens his leg. He lurches out of position, white-eyed and bleeding, with two foes in reach.

Gundrik, your Action is done. Is your turn over?

[08:39:26] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[08:39:27] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is ???'s turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 4 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 3) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[08:39:29] DM:
Goblin 2 is bleeding and alone, and cornered he lashes out at Lambert.

[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next

[08:39:50] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[08:39:56] PLAYER'S HAND (Ansel, as Lambert): chose: Hit, right leg: take it now

[08:40:02] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 28 against 25 (+0 SL). Lambert (Tutorial) defended with Dodge: 70 against 26 (-5 SL). Hit, right leg: 12 damage, 9 after armour and Toughness. Critical Wound to Lambert (Tutorial)'s right leg, rolled 53 +10: Bad Cut (3 Wounds). Gain 2 Bleeding conditions as a deep wound opens up your shin. Pass a Challenging (+0) Endurance Test or gain the Prone Condition. Its own test waits for Ansel in Ansel's window: theirs to roll, never yours. Its Wounds and Conditions land once it is rolled. Lambert (Tutorial) Wounds 8 -> 0. Lambert (Tutorial) is at 0 Wounds: Prone (Core p. 172). Advantage: Goblin 2 has 1, Lambert (Tutorial) 0. Round 5. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[08:40:06] DM:
Goblin 2's cornered, desperate cut opens Lambert's right leg to the shin. Blood pours out and the world goes grey at the edges.

Lambert drops to 0 Wounds, Prone and Bleeding with 2 levels of it.

[hidden] > Lambert, the Critical Wound's Endurance Test (Challenging, +0) is yours to roll. Pass it or gain Prone. Its Wounds and Conditions land once you roll it. Bleeding can kill you at 0 Wounds: a Fortune point or other spends can change your fate.
[hidden] > Combat: next

[08:40:16] PLAYER'S HAND (Ansel, as Lambert): pressed Spend 1 Resolve: drop one Bleeding

[08:40:29] ROLL: Lambert rolled Endurance Test: 70 against 35, -4 SL, Impressive Failure. 'No, and ...'. (set at Challenging +0)

[08:40:29] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Endurance: Challenging +0

[08:40:33] DM:
Lambert's leg gives out under him, and he already lies Prone in the dirt, so the failed test adds nothing more. One Bleeding is still running.

Goblin 2 stands over him with 3 Wounds left. Gundrik is in reach of the goblin.

Lambert, it's your turn. What do you do?

[08:40:46] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[08:40:46] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[08:40:48] DM:
Lambert's turn ends with him still down in the dirt. Goblin 2 is swaying on his feet, and his blade is chipped and shaking.

Gundrik, it's your turn. What do you do?

[08:41:01] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Dagger from the sheet

[08:41:04] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 2 (Dagger): 6 against 72 (+7 SL). Goblin 2 defended with Dodge Test: 65 against 35 (-3 SL). Hit, body: 14 damage, 10 after armour and Toughness. Critical Wound to Goblin 2's body, rolled 41 +70: Internal Bleeding (5 Wounds). Gain a Bleeding Condition that can only be removed through Surgery. Contract Blood Rot. Goblin 2 Wounds 3 -> 0. Goblin 2 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Advantage: Gundrik (Tutorial) has 4, Goblin 2 0. Round 6. It is still Gundrik (Tutorial)'s turn, until their player ends it; after it comes Lambert (Tutorial).

[08:41:08] DM:
Goblin 2's body takes the blow, and he folds to the dirt beside his fellow, Prone and done. Goblin 1 lies crushed and groaning, and the yard falls quiet.

[hidden] > Combat: end

Lambert is still at 0 Wounds with a Bleeding Condition running. Wilma's cart creaks as she peers around it, and Gerlinde stands close by.

Gundrik, what do you do?

[08:41:19] PLAYER: [As Gundrik, played by Bo] Hold still, Lambert. Let me see that leg before you bleed out on me.

[08:41:29] DM:
Gundrik sees a deep cut along Lambert's right shin, blood welling dark between the torn leggings and the boot.

[hidden] > Nobody here has the Heal skill (Core p. 123): it is Advanced and can't be tested untrained, so no one can stop the Bleeding with a test. Lambert's last Bleeding ticks at 0 Wounds, so each round costs a chance of death (Up in Arms: 10% per Bleeding). Lambert still has 1 Resolve, which drops a Condition. Someone trained might be found at the inn.

Wilma has seen the fight and stands by her cart with bundled wares. Gerlinde waits at Gundrik's side.

Gundrik, what do you do next? Lambert, do you spend the Resolve, or does Gundrik go for help first?

[08:41:36] PLAYER: [As Gundrik, played by Bo] Wilma, is there a healer at the inn? I'll pay fair coin for one, and I'll pay extra if they get here before Lambert bleeds out.
```
