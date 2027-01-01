# The whole practice-night fight

Night 2027-01-01_0644, scenario scatter,misfire,off-hand,surprise,ambushed, seed 33, sandbox fights held with the DM; 2027-01-01T12:00:16.529Z

## Checks

    PASS 0. the world is backed up first (J:\Malus Backups\malus-world-change\malus-20270101-114415)
    PASS 0. a fresh sandbox conversation (POST /new)
    PASS 0. sandbox fights held with the DM for the night (the PC test's own switch)
    PASS 0. POST /practice {start, only: scatter,misfire,off-hand,surprise,ambushed, cap: 150, seed: 33} starts windows.mjs
    INFO night: on, 0 DM turns, run 1. scatter (0 min)
    INFO night: on, 0 DM turns, run 1. scatter (1 min)
    INFO night: on, 0 DM turns, run 1. scatter (2 min)
    INFO night: on, 1 DM turns, run 1. scatter (3 min)
    INFO night: on, 8 DM turns, run 1. scatter (4 min)
    INFO night: on, 13 DM turns, run 2. misfire (5 min)
    INFO night: on, 18 DM turns, run 2. misfire (6 min)
    INFO night: on, 21 DM turns, run 2. misfire (7 min)
    INFO night: on, 26 DM turns, run 2. misfire (8 min)
    INFO night: on, 32 DM turns, run 2. misfire (9 min)
    INFO night: on, 35 DM turns, run 2. misfire (10 min)
    INFO night: on, 38 DM turns, run 2. misfire (11 min)
    INFO night: on, 38 DM turns, run 2. misfire (12 min)
    INFO night: on, 41 DM turns, run 3. off-hand (13 min)
    INFO night: on, 41 DM turns, run 3. off-hand (14 min)
    INFO night: on, 41 DM turns, run 3. off-hand (15 min)
    PASS 0. the night began
    PASS 0. the night ended
    INFO 0. the night's own report: dm-kit/practice/reports/2027-01-01_0644.md
    PASS 0. the hold lifted (fights back on fight-config.json's switch)
    PASS the run's records were saved (J:\Malus\repos\malus-dm-kit\dm-kit\panel\logs\practice\2027-01-01_0644)
    PASS 1. a fight began in the night (the tracker was made)
    PASS 1. run "1. scatter": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it)
    INFO 1. run "1. scatter": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's throwing axe 81, Ansel's Bomb 83, Ansel's Bomb 12
    INFO 1. run "1. scatter": the DM's "> Combat: start" written, "> Combat: end" written; 9 DM turns, 2 rounds
    PASS 2. run "1. scatter": the DM ran the fight, not the desk
    PASS 2. run "1. scatter": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "1. scatter": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "1. scatter": the turn the fight's parts came had 135465 tokens in its conversation
    PASS 3. run "1. scatter": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "1. scatter": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "1. scatter": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
    INFO    run "1. scatter": note (own-roll): Lambert (Tutorial)'s unasked Ranged (Explosives) at goblin 1 roll was not answered (neither used nor set aside) | > Set-up done: the yard's fence stopped a straight line six yards east, so the three goblins stand in the open yard to t
    INFO    run "1. scatter": note (own-roll): Lambert (Tutorial)'s unasked Ranged (Explosives) at goblin 1 roll was not answered (neither used nor set aside) | > Set-up done: the yard's fence stopped a straight line six yards east, so the three goblins stand in the open yard to t
    INFO    run "1. scatter": note (own-roll): Gundrik (Tutorial)'s unasked Ranged (Throwing) attack with Throwing Axe at Goblin roll was not answered (neither used nor set aside) | > Set-up done: the yard's fence stopped a straight line six yards east, so the three goblins stand in the open yard to t
    INFO    run "1. scatter": note (stack): Goblin 2 stepped off Goblin's square on The Old Toll Inn (after a move by the DM's own tools)
    INFO    run "1. scatter": note (stack): Goblin 3 stepped off Goblin's square on The Old Toll Inn (after a move by the DM's own tools)
    INFO    run "1. scatter": note (stack): Goblin 2 stepped off Goblin's square on The Old Toll Inn (after a move by the DM's own tools)
    INFO    run "1. scatter": note (stack): Goblin 3 stepped off Goblin's square on The Old Toll Inn (after a move by the DM's own tools)
    PASS 4. run "1. scatter": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    FAIL 4. run "1. scatter": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
     got: ["Goblin: a second dead effect","Goblin 2: a second prone effect"]
    INFO 4. run "1. scatter": Conditions given in the night: Goblin dead, Goblin prone, Goblin 2 prone, Goblin 2 unconscious, Goblin 3 prone
    INFO 5. run "1. scatter": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "1. scatter": no NPC moved past its Run in one turn (3 NPC turns with moves)
    INFO 5. run "1. scatter": the longest NPC turn: Goblin, round 1, 3 of 16 yd
    PASS 5. run "1. scatter": no NPC token moved by a player's login
    INFO 7. run "1. scatter": the DM's lines by kind: {"combat":7}
    INFO 7. run "1. scatter": 64 model lines in the run (the night's own report has the cost)
    INFO 7. run "1. scatter": a real conversation start in the night: 119454 tokens; the last before it: 89023 tokens (2027-01-01T10:44Z)
    INFO 1. run "2. misfire": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it): no, 30 DM turns (another run's fight did)
    INFO 1. run "2. misfire": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Pistol 100, Bo's Second Pistol 100
    INFO 1. run "2. misfire": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 30 DM turns, 4 rounds
    PASS 2. run "2. misfire": the DM ran the fight, not the desk
    PASS 2. run "2. misfire": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "2. misfire": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "2. misfire": the turn the fight's parts came had 99469 tokens in its conversation
    PASS 3. run "2. misfire": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "2. misfire": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "2. misfire": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
    INFO    run "2. misfire": slip (late-lines): a reply's lines were carried out 22 s after it | > Attack: Goblin 2 on Gundrik (Tutorial)
    INFO    run "2. misfire": slip (late-lines): a reply's lines were carried out 56 s after it | > Attack: Goblin 2 on Gundrik (Tutorial)
    INFO    run "2. misfire": slip (late-lines): a reply's lines were carried out 24 s after it | > Attack: Goblin 1 on Lambert (Tutorial)
    PASS 4. run "2. misfire": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "2. misfire": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "2. misfire": Conditions given in the night: Lambert (Tutorial) engaged, Goblin 1 engaged, Gundrik (Tutorial) engaged, Goblin 2 engaged, Gundrik (Tutorial) prone, Lambert (Tutorial) bleeding, Lambert (Tutorial) prone, Lambert (Tutorial) stunned, Lambert (Tutorial) dead
    INFO 5. run "2. misfire": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "2. misfire": no NPC moved past its Run in one turn (1 NPC turns with moves)
    INFO 5. run "2. misfire": the longest NPC turn: Goblin 2, round 1, 0 of 16 yd
    PASS 5. run "2. misfire": no NPC token moved by a player's login
    INFO 7. run "2. misfire": the DM's lines by kind: {"combat":23,"attack":16,"damage":4}
    INFO 7. run "2. misfire": 148 model lines in the run (the night's own report has the cost)
    INFO 7. run "2. misfire": a real conversation start in the night: 94195 tokens; the last before it: 119454 tokens (2027-01-01T11:46Z)
    INFO 1. run "3. off-hand": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it): no, stopped (another run's fight did)
    INFO 1. run "3. off-hand": set up by code (practice/kit.mjs); dice set by the test and rolled: Bo's Hand Weapon 12
    INFO 1. run "3. off-hand": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 3 DM turns, 1 rounds
    PASS 2. run "3. off-hand": the DM ran the fight, not the desk
    PASS 2. run "3. off-hand": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "3. off-hand": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "3. off-hand": the turn the fight's parts came had 99686 tokens in its conversation
    PASS 3. run "3. off-hand": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "3. off-hand": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    PASS 6. run "3. off-hand": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack, opposed-one-side, fate-out)
    PASS 4. run "3. off-hand": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "3. off-hand": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "3. off-hand": Conditions given in the night: Gundrik (Tutorial) engaged, Orc 1 engaged
    INFO 5. run "3. off-hand": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "3. off-hand": no NPC moved past its Run in one turn (0 NPC turns with moves)
    PASS 5. run "3. off-hand": no NPC token moved by a player's login
    INFO 7. run "3. off-hand": the DM's lines by kind: {"combat":1}
    INFO 7. run "3. off-hand": 32 model lines in the run (the night's own report has the cost)
    INFO 7. run "3. off-hand": a real conversation start in the night: 93275 tokens; the last before it: 94195 tokens (2027-01-01T11:49Z)
    PASS 8. code finished every attack, Critical Wound, misfire and Blast it began
    INFO 8. came up (runs): a Critical Wound (1, 2); an Oops! (2); a misfire (#119) (2); a scatter (#120) (1); a Blast (#121) (1); two weapons (#122) (2, 3); Engaged (#85, #133) (2, 3)
    INFO 8. 2. misfire: attacks with the other hand (Pistol): Bo rolled an attack with Pistol at Goblin 1 from the sheet
    INFO 8. 3. off-hand: attacks with the other hand (Dagger): none
    INFO 8. never came up, so not proved: Surprise (#123, #124); outnumbering (#85); a Deathblow; a shot into a melee; a fall; a hit held for Fortune
    PASS 8. no error from a narrator module file in the hidden Claude login's window
    INFO 8. other errors in that window: 1x TypeError: undefined. Cannot read properties of null (reading 'sceneX') | [No packages detected] |     at #createExploration (http://localhost:30000/scripts/foundry.mjs:179247:59) || 202x TypeError: undefined. Cannot read properties of null (reading 'clear') | [Detected 1 package: fxmaster(8.4.2)] |     at Q.clear (http://localhost:30000/scripts/pixi-graphics-smooth.js:491:19942) || 2x TypeError: undefined. Cannot read properties of undefined (reading 'system') | [Detected 2 packages: system:wfrp4e(10.1.2), warhammer-lib(3.5.1)] |     at WeaponTest.computeTargetNumber (http://localh
    PASS 8. no error in the bridge's log while the night ran

1 check(s) FAILED

# The night's transcript

## 1. scatter (the fight is over)

```
[06:45:07] PLAYER: [As Gundrik, played by Bo] Set up a throwing fight for us: three goblins in the yard, six yards from both of us and side by side. Have them hold that ground and jeer, too wary to come closer unless one of us walks up. Gundrik has throwing axes and Lambert has bombs, on the sheets already. Start the fight now.

[06:45:36] ROLL: Lambert rolled Ranged (Explosives) at goblin 1 Test: 93 against 23, -7 SL, Astounding Failure. 'Not in any way!'. (set at Challenging +0) Hit location: Head.

[06:45:36] PLAYER'S HAND (Ansel, as Lambert): rolled Ranged (Explosives) at goblin 1 from the sheet

[06:45:36] PLAYER: [OOC chat] Bo: (I don't see any goblins on the map yet. Are they in the yard, and can I target them?)

[06:45:49] PLAYER: [OOC chat] Bo: (Still no goblins on my screen. Are they placed yet, or hidden from us? If hidden, what do we need to do to see them?)

[06:46:31] ROLL: Lambert rolled Ranged (Explosives) at goblin 1 Test: 81 against 23, -6 SL, Astounding Failure. 'Not in any way!'. (set at Challenging +0) Hit location: Head.

[06:46:31] PLAYER'S HAND (Ansel, as Lambert): rolled Ranged (Explosives) at goblin 1 from the sheet

[06:46:33] ROLL: Gundrik rolled Ranged (Throwing) attack with Throwing Axe at Goblin Test: 81 against 28, -6 SL, Astounding Failure. 'Not in any way!'. (set at Challenging +0) Hit location: Right Leg.

[06:46:33] PLAYER'S HAND (Bo, as Gundrik): rolled Ranged (Throwing) attack with Throwing Axe at Goblin from the sheet

[06:46:54] DM:
[hidden] > Set-up done: the yard's fence stopped a straight line six yards east, so the three goblins stand in the open yard to the south-east, roughly 4 to 8 yards out (I couldn't move Gundrik's or Lambert's tokens, so drag yours if you want a different gap). Gundrik's throwing axes and Lambert's bombs are on their sheets.

Three goblins crowd together in the yard, yellow-eyed and grinning, rusty knives out. They jeer and hop from foot to foot but keep well back from you.

{Goblin} "Come on, stunties! Come and get us! Nobody home up there, eh?"

[hidden] > Combat: start Goblin

[06:46:57] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 2 (20), 4. Goblin 3 (20), 5. Goblin (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[06:47:10] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Bomb at Goblin from the sheet

[06:47:14] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[06:47:14] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[06:47:27] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Throwing Axe at Goblin from the sheet

[06:47:27] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin (Throwing Axe): 62 against 38 (-3 SL). Miss: the shot failed. The Throwing Axe scattered (Core p. 163; 1d10 = 2, 2d10 = 17 yards, no more than half the 7.2 yards to Goblin: 3.6): it landed 3.6 yards from Goblin, straight past the target, away from the thrower. Round 1. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 4 yd (walk, or charge for +1 Adv), Miri 4 (walk, or charge for +1 Adv), Lambert 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: stays put unless a PC walks up.
Goblin 3: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 4 yd (walk, or charge for +1 Adv), Miri 4 (walk, or charge for +1 Adv), Lambert 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: stays put unless a PC walks up.
Goblin: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 4 yd (walk, or charge for +1 Adv), Gundrik 4 (walk, or charge for +1 Adv), Lambert 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: stays put unless a PC walks up to it.

[06:47:33] DM:
[hidden] > (OOC) Bo, Ansel: the goblins had been moved out of sight by a bad placement on my side, a fence and pen east of the yard. They now stand in the open yard, about 6 yards south of Gundrik and 8 south of Lambert, so you can target them (hover, press T). Your three throws were made while they were out of sight and before any fight had started. I'm leaving them unused, so none of them counts as a hit or a fumble, and you throw fresh when your turn comes. This is a sandbox call, and I'm logging it as a set-up fault.

Three goblins in a row, yellow-eyed, stand in the open yard south of you and won't come closer.

{Goblin} "Too scared to come and fight, stunties? Throw something, then!"

[hidden] > Combat: start Goblin

[06:47:34] ROLL: Combat was already running; 0 joined, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 2 (20), 4. Goblin 3 (20), 5. Goblin (20). It is Gundrik (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[06:47:40] DM:
[hidden] > The bomb is in the air and waits on Ansel's choice. Code tells where it lands.

[hidden] > Set-up fault, stated plainly: the fight's view shows Goblin 2 next to Gundrik and Miri, not six yards off. Token placement kept shifting on me and I can't pin it. I can rebuild the yard and re-place them after this throw if you want a clean test.

[06:47:40] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) shot at Goblin (Bomb): 83 against 13 (-7 SL). Miss: the shot failed. The Bomb scattered (Core p. 163; 1d10 = 2, 2d10 = 8 yards, no more than half the 8.9 yards to Goblin: 4.5): it landed 4.5 yards from Goblin, straight past the target, away from the thrower. Blast 5 (Core p. 297): everyone within 5 yards of where it landed is caught, with no test to avoid it: 12 damage each (the weapon's Damage, no SL, after a scatter) on a hit location rolled for each. Goblin, 4.5 yards off: 12 damage to the body, 8 after armour and Toughness. Goblin Wounds 11 -> 3. Round 1. Next: Gundrik (Tutorial)'s turn.

[06:47:43] DM:
The axe spins past the grinning goblin and clatters into the dirt behind it.

{Goblin} "Ha! Is that all the stunty's got? My granny throws better, and she's dead!"

The goblins hop and jeer, but none of them steps forward.

[hidden] > Combat: next
[hidden] > Combat: next
[hidden] > Combat: next

[06:47:44] ROLL: [Fight, from the DM Helper.] Round 1. It is Goblin's turn: play it. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin: Wounds 3/11, PAST HALF, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 4 yd (walk, or charge for +1 Adv), Gundrik 4 (walk, or charge for +1 Adv), Lambert 6 (walk, or charge for +1 Adv). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: stays put unless a PC walks up to it.

[06:47:46] DM:
The bomb sails past the goblin and bursts in the dirt behind it. The blast throws the goblin off its feet, and it squeals as it scrambles up, singed and bloodied. The other two goblins cackle less.

{Goblin} "Ow! Ow, ow! Who threw that, ye mad pointy-hat?"

Bo, it's Gundrik's turn. What does he do?

[06:47:47] DM:
The wounded goblin spits, clutches its scorched side and stays where it is, snarling curses.

[hidden] > Combat: next

[06:47:56] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Bomb at Goblin from the sheet

[06:47:58] ROLL: [Round end, from the DM Helper: round 1 over. Goblin now Prone. Goblin 2 fell Unconscious; now Prone. Already done by code: don't apply any of it again.]

[06:47:59] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) shot at Goblin (Bomb): 12 against 43 (+3 SL). Goblin did not defend (no defence against a shot without a shield). Hit, head: 17 damage, 13 after armour and Toughness. Critical Wound to Goblin's head, rolled 82 +100: Shattered Skull (Death Wounds). Your head is caved in and you collapse, instantly dead. Goblin Wounds 3 -> 0. Blast 5 (Core p. 297): everyone within 5 yards of Goblin is caught, with no test to avoid it: 17 damage each (the weapon's Damage + 3 SL) on a hit location rolled for each. Goblin 2, 2 yards off: 17 damage to the body, 13 after armour and Toughness. Critical Wound to Goblin 2's body, rolled 76 +20: Broken Collar Bone (5 Wounds). Gain the Unconscious Condition until you receive Medical Attention, and suffer a Broken Bone (Major) injury. Goblin 2 Wounds 11 -> 0. Goblin 2 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Goblin 3, 4 yards off: 17 damage to the right arm, 13 after armour and Toughness. Critical Wound to Goblin 3's right arm, rolled 12 +20: Sprain (1 Wounds). You sprain your arm, suffering a Torn Muscle (Minor) injury. Goblin 3 Wounds 11 -> 0. Goblin 3 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Goblin is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Goblin's Critical Wound is Death: marked dead. Advantage: Lambert (Tutorial) has 1, Goblin 0. Round 2. Next: Gundrik (Tutorial)'s turn.

[06:48:01] DM:
Goblin 2 lies in the dirt, out cold from the blast. The scorched goblin has gone down on its face too, groaning, and only the third still stands, wide-eyed.

{Goblin 3} "Eh... eh, it's only the two of 'em down! Still a fair fight, innit?"

Ansel, it's Lambert's turn. What does he do?

[06:48:03] DM:
All three goblins are down. Lambert's second bomb caught the wounded one square in the head and it is dead. The blast then knocked the other two flat and out of the fight.

[hidden] > Combat: end

The yard falls quiet, with smoke drifting off the scorched dirt. The dead goblin lies still, and the other two are crumpled, unconscious, with a shattered collar bone on one and a wrecked arm on the other.

Bo, Ansel, the throwing test has run its course. What do you do next?

[06:48:18] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik jogs over to the fallen goblins and checks their pouches for anything worth coin.

[06:48:28] DM:
Gundrik turns out the goblins' filthy rags and belt-scraps. There's no coin on any of them, only lint, a gnawed bone and a few bits of string. Each body is now a pile at the players' disposal if anyone wants to pick over the rest.

The two live goblins lie unconscious with their breathing shallow, and the dead one is very dead.

[hidden] > The wounded goblins are alive and out cold. Broken bones and a sprain are code's injuries, and they could wake up later.

Bo, Ansel, the yard is yours. What next?
```

## 2. misfire (30 DM turns)

```
[06:48:42] PLAYER: [As Gundrik, played by Bo] Set up a shooting fight for us: two goblins out in the open yard, four yards from us and in plain sight, on our side of the pen fence and not in the pen. Both are in the fight from the start, and they come at us. Gundrik has two loaded pistols, one in each hand, with powder and shot on the sheet already. Start the fight now.

[06:49:02] DM:
[hidden] > Set-up (test order): two Goblins stand in the open stable yard, 4 yards from Gundrik, in plain sight and coming at the party. Both are in the fight from the start. Nobody is Surprised. Gundrik's two pistols are his to use. `/bug <what happened>` in the chat saves a report if anything misbehaves.

Two goblins burst out of the yard's shadow, yellow-eyed and shrieking, rusty blades up.

The nearer one lopes straight across the mud at the party, while the other spreads wide to come at them from the side.

Steel is out. Roll initiative.

[hidden] > Combat: start Goblin

[06:49:03] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to goblin 1

[06:49:05] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 2 (20), 4. Goblin 1 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[06:49:09] DM:
Two goblins fill the yard, yellow-eyed and shrieking, rusty blades up. One is already at Lambert's elbow, close enough to hit him. The other hangs back, four yards south.

Gundrik stands four yards from both. Gerlinde is next to Lambert, and the inn door is one yard north of Gundrik if anyone wants out.

[hidden] > Combat: this can kill. Retreating through the inn door is an option, and so is parley.

[hidden] > Miri's player isn't in the fight tonight, so her PC stays out of it.

Ansel, it's Lambert's turn, and the goblin is right beside him. What does he do?

[06:49:09] ROLL: "> Combat: this can kill. Retreating through the inn door is an option, and so is parley." wasn't understood. Use start, next, add, remove, defeated, turn or end.

[06:49:11] DM:
[hidden] > Fights like this can kill. Retreating through the inn door is an option, and so is parley.

Ansel, it's Lambert's turn, with a goblin right beside him. What does he do?

[06:49:16] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Goblin 1 from the sheet

[06:49:18] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 1 (Unarmed): 95 against 35 (-6 SL). Goblin 1 defended with Dodge Test: 95 against 35 (-6 SL). Miss: Goblin 1 won by 0 SL. Advantage: Lambert (Tutorial) has 0, Goblin 1 1. Round 1. Next: Gundrik (Tutorial)'s turn.

[06:49:18] DM (blow desk):
The goblin ducks aside, cackling.

[06:49:31] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Pistol at Goblin 1 from the sheet

[06:49:37] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[06:49:38] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 2 (walk, or charge), Lambert 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 1: Wounds 11/11, Adv 1. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 1, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[06:49:40] DM:
[hidden] > Attack: Goblin 2 on Gundrik (Tutorial), charge
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[06:50:02] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 1 (Pistol): 100 against 48 (-6 SL, a Fumble). Miss: the shot failed. Gundrik (Tutorial)'s Pistol misfired (Core p. 160): it exploded in their hand. 8 damage to their right arm, the units die as its SL: 4 after armour and Toughness. Gundrik (Tutorial) Wounds 14 -> 10. The Pistol is destroyed: off Gundrik (Tutorial)'s sheet. Gundrik (Tutorial) fumbled. Oops!, rolled 90: You overextend yourself or stumble and twist your ankle. Suffer a Torn Muscle (Minor). This counts as a Critical Wound. (not applied: play it; Wounds it costs are a "> Damage:" line). Round 1. Next: Goblin 2's turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Goblin 1 on Lambert (Tutorial) | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 1. Walk 4, Run 12 yd. Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Miri 0 (in reach), Lambert 3 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 1: Wounds 11/11, Adv 1. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 1, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[06:50:04] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Dodge (30)

[06:50:09] PLAYER'S HAND (Bo, as Gundrik): chose: Hit, right leg: take it now

[06:50:10] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Gundrik (Tutorial) (Weapon): 41 against 35 (-1 SL). Gundrik (Tutorial) defended with Dodge: 65 against 30 (-3 SL). Hit, right leg: 9 damage, 5 after armour and Toughness. Gundrik (Tutorial) Wounds 10 -> 5. Advantage: Goblin 2 has 2, Gundrik (Tutorial) 0. Round 1. Next: Goblin 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 1. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 1, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[06:50:10] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each). Round 1. It is Goblin 2's turn, and its Action this Round is made: no second one. End the turn with "> Combat: next" once it is done. Tell only what happens now: a blow, shot or Blast already told is not told again.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 2. Walk 4, Run 12 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 0 (in reach), Lambert 3 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 2, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 1: Wounds 11/11, Adv 1. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 1, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[06:50:11] DM:
Gundrik's pistol explodes in his hand with a flat crack, and the shot goes nowhere. The pistol is ruined. The blast tears at his right arm, and his footing goes wrong as he twists his ankle.

[hidden] > Damage: Gundrik (Tutorial), 1, ignores armour and Toughness, the Oops! table: Torn Muscle (Minor) counts as a Critical Wound

The yard's goblins keep coming.

[hidden] > Attack: Goblin 2 on Gundrik (Tutorial), charge
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[06:50:11] DM (blow desk):
The goblin's rusty blade rakes across Gundrik's right leg.

[hidden] > Gundrik, right leg: 5 Wounds lost, 5 left.

[06:50:12] ROLL: [Fight, from the DM Helper.] "> Damage: Gundrik (Tutorial), 1, ignores armour and Toughness, the Oops! table: Torn Muscle (Minor) counts as a Critical Wound" did nothing: the hit on Gundrik (Tutorial) was held for its player and code applies it once (its own line says what it did). For other harm, write the line again. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Attack: Goblin 2 on Gundrik (Tutorial), charge | > Combat: next | > Attack: Goblin 1 on Lambert (Tutorial) | > Combat: next

[06:50:16] DM:
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[06:50:17] DM:
[hidden] > Damage: Gundrik (Tutorial), 1, ignores armour and Toughness, the Oops! table: Torn Muscle (Minor) counts as a Critical Wound
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[06:50:35] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[06:50:39] PLAYER'S HAND (Ansel, as Lambert): chose: Hit, left leg: take it now

[06:50:40] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Lambert (Tutorial) (Weapon): 39 against 35 (+0 SL). Lambert (Tutorial) defended with Dodge: 30 against 26 (-1 SL). Hit, left leg: 8 damage, 5 after armour and Toughness. Lambert (Tutorial) Wounds 12 -> 7. Advantage: Goblin 1 has 2, Lambert (Tutorial) 0. Round 1. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.

[06:50:40] DM (blow desk):
The goblin stabs wildly and catches Lambert's left leg.

[hidden] > Lambert, left leg: 5 Wounds lost, 7 left.

[06:50:43] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) took 1 damage, ignoring armour and Toughness: 1 Wounds lost. Gundrik (Tutorial) Wounds 5 -> 4. (the Oops! table: Torn Muscle (Minor) counts as a Critical Wound) Round 2. Next: Lambert (Tutorial)'s turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Goblin 1 on Lambert (Tutorial) | > Combat: next

[06:50:46] DM:
Gundrik's torn muscle costs him one more Wound, and he is down to 4. Goblin 2 is still on him and Goblin 1 on Lambert, and both goblins are still on their feet.

Gundrik has one pistol left, and Lambert has 7 Wounds. The inn door is still the way out.

Ansel, it's Lambert's turn. What does he do?

[06:51:15] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed from the sheet

[06:51:16] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 1 (Unarmed): 91 against 35 (-6 SL). Goblin 1 defended with Dodge Test: 61 against 55 (-1 SL). Miss: Goblin 1 won by 5 SL. Advantage: Lambert (Tutorial) has 0, Goblin 1 3. Round 2. Next: Gundrik (Tutorial)'s turn.

[06:51:16] DM (blow desk):
The goblin scuttles clear and the shot whines past.

[06:51:28] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Second Pistol at Goblin 1 from the sheet

[06:51:32] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[06:51:33] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 2. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 0 (in reach), Lambert 3 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 2, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 1: Wounds 11/11, Adv 3. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 3, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[06:51:36] DM:
[hidden] > Attack: Goblin 2 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[06:51:54] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Dodge (30)

[06:51:55] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Gundrik (Tutorial) (Weapon): 52 against 45 (-1 SL). Gundrik (Tutorial) defended with Dodge: 15 against 30 (+2 SL). Miss: Gundrik (Tutorial) won by 3 SL. Advantage: Goblin 2 has 0, Gundrik (Tutorial) 1. Round 2. Next: Goblin 1's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 3. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 3, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[06:51:55] DM (blow desk):
The goblin's blade hacks at the air beside Gundrik.

[06:52:00] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) shot at Goblin 1 (Second Pistol): 100 against 18 (-9 SL, a Fumble; penalties together are held at -30, +10 (Core p. 162)). Miss: the shot failed. Gundrik (Tutorial)'s Second Pistol misfired (Core p. 160): it exploded in their hand. 8 damage to their right arm, the units die as its SL: 4 after armour and Toughness. Critical Wound to Gundrik (Tutorial)'s right arm, rolled 55: Wrenched Arm (2 Wounds). Your arm is almost pulled from its socket. Drop whatever is held in the associated hand; the arm is useless for [[/r 1d10]] Rounds (see Amputated Parts). Gundrik (Tutorial) Wounds 4 -> 0. Gundrik (Tutorial) is at 0 Wounds: Prone (Core p. 172). The Second Pistol is destroyed: off Gundrik (Tutorial)'s sheet. Gundrik (Tutorial) fumbled. Oops!, rolled 19: You catch a part of your anatomy — lose 1 Wound, ignoring Toughness Bonus or Armour Points. (not applied: play it; Wounds it costs are a "> Damage:" line). Round 2. Next: Goblin 1's turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 3. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 3, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[06:52:01] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to goblin 1

[06:52:06] DM:
The second pistol goes the way of the first. It bursts in Gundrik's hand, and the blast wrenches his right arm nearly out of its socket. The gun drops ruined, his arm hangs dead, and he goes down in the mud with nothing left to hold himself up. He is at 0 Wounds.

A wound that lands on a man at 0 Wounds turns into a Critical Wound, and that can kill.

[hidden] > Damage: Gundrik (Tutorial), 1, ignores armour and Toughness, the Oops! table: catches a part of his anatomy

Goblin 1 keeps at Lambert, and Goblin 2 stands over Gundrik.

[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[06:52:10] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) took 1 damage, ignoring armour and Toughness: 1 Wounds lost. Critical Wound to Gundrik (Tutorial)'s body, rolled 23 +10: Twisted Back (1 Wounds). Suffer a Torn Muscle (Minor) injury. Gundrik (Tutorial) Wounds 0 -> 0. (the Oops! table: catches a part of his anatomy) Round 2. Next: Goblin 1's turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Attack: Goblin 1 on Lambert (Tutorial) | > Combat: next

[06:52:12] DM:
The blast leaves Gundrik's back twisted on top of everything else. He lies Prone in the mud, alive.

[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[06:52:13] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Attack: Goblin 1 on Lambert (Tutorial)" did nothing: Goblin 1's Action this Round is made, and it has only the one. Tell no second blow. Its turn ends with "> Combat: next". Only if a rule gives it one more attack this Round (a trait, Frenzy), write the line again with ", extra". The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[06:52:14] DM:
[hidden] > Combat: next

[06:52:16] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[06:52:22] PLAYER'S HAND (Ansel, as Lambert): chose: Hit, body: take it now

[06:52:23] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Lambert (Tutorial) (Weapon): 64 against 55 (-1 SL). Lambert (Tutorial) defended with Dodge: 77 against 26 (-5 SL, a Fumble). Hit, body: 11 damage, 8 after armour and Toughness. Critical Wound to Lambert (Tutorial)'s body, rolled 58 +10: Arterial Damage (3 Wounds). Gain 4 Bleeding Conditions. Until you receive Surgery, every time you receive Damage to the Body Hit Location, gain 2 Bleeding Conditions. Lambert (Tutorial) Wounds 7 -> 0. Lambert (Tutorial) fumbled. Oops!, rolled 6: You catch a part of your anatomy — lose 1 Wound, ignoring Toughness Bonus or Armour Points. (not applied: play it; Wounds it costs are a "> Damage:" line). Lambert (Tutorial) is at 0 Wounds: Prone (Core p. 172). Advantage: Goblin 1 has 4, Lambert (Tutorial) 0. Round 3. Next: Lambert (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it.

[06:52:29] DM:
Lambert's dodge goes wrong, and the goblin's blade opens him up. He drops Prone at 0 Wounds with blood pumping from a torn artery.

This can kill. A wound on a man at 0 Wounds becomes a Critical Wound, and the Bleeding keeps on at the round's end.

[hidden] > Damage: Lambert (Tutorial), 1, ignores armour and Toughness, the Oops! table: catches a part of his anatomy

Ansel, it's Lambert's turn. What does he do?

[06:52:32] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) took 1 damage, ignoring armour and Toughness: 1 Wounds lost. Critical Wound to Lambert (Tutorial)'s body, rolled 30 +10: Bruised Ribs (2 Wounds). All Agility-based Tests suffer a -10 penalty for [[/r 1d10]] days. Lambert (Tutorial) Wounds 0 -> 0. (the Oops! table: catches a part of his anatomy) Round 3. Next: Lambert (Tutorial)'s turn.

[06:52:34] DM:
Bruised ribs join the rest of Lambert's injuries. He is Prone at 0 Wounds and Bleeding 4, with both goblins close.

Ansel, it's still Lambert's turn. What does he do?

[06:52:44] PLAYER'S HAND (Ansel, as Lambert): rolled an attack with Unarmed at Goblin 1 from the sheet

[06:52:45] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 1 (Unarmed): 98 against 15 (-8 SL). Goblin 1 defended with Dodge Test: 91 against 75 (-2 SL). Miss: Goblin 1 won by 6 SL. Advantage: Lambert (Tutorial) has 0, Goblin 1 5. Round 3. Next: Gundrik (Tutorial)'s turn.

[06:52:47] DM:
Lambert's blow goes nowhere, and Goblin 1 dodges it and grins.

Bo, it's Gundrik's turn. He is Prone at 0 Wounds with a dead right arm, and both pistols are gone. What does he do?

[06:52:51] ROLL: [Fight, from the DM Helper.] The tracker is on round 3, Lambert's turn (a player's). Your reply told the table Gundrik's turn. The table goes by the tracker. Lambert's Action this Round is made: offer no other, unless a line of code's has just given them a Deathblow, a second strike or a Furious Assault. If Lambert's player has ended their turn, write "> Combat: next" and nothing else. If not, put it right in one line now: say whose turn it is and ask Lambert only whether they still move or are done. Tell nothing of Gundrik's turn before the tracker is on it.

[06:52:53] DM:
Correction: it is still Lambert's turn, and his Action is spent. Ansel, does Lambert move, or is he done?

[06:52:58] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[06:52:59] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[06:53:00] DM:
Bo, it's Gundrik's turn. He is Prone at 0 Wounds with a dead right arm, and both pistols are gone. What does he do?

[06:53:08] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[06:53:08] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 0 (in reach), Lambert 3 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 1: Wounds 11/11, Adv 5. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 5, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[06:53:10] DM:
[hidden] > Attack: Goblin 2 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[06:53:26] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Dodge (30)

[06:53:32] ROLL: Gundrik rolled Dodge Test: 32 against 0, -3 SL, Failure. 'No'. (set at Challenging +0, -30)

[06:53:34] DM:
Waiting on the hit to land on Gundrik.

[06:53:34] PLAYER'S HAND (Bo, as Gundrik): pressed Reroll your defence

[06:53:53] PLAYER'S HAND (Bo, as Gundrik): chose: Hit, left leg: take it now

[06:54:00] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Gundrik (Tutorial) (Weapon): 41 against 45 (+0 SL). Gundrik (Tutorial) defended with Dodge: 32 against 0 (-3 SL). Hit, left leg: 10 damage, 6 after armour and Toughness. Critical Wound to Gundrik (Tutorial)'s left leg, rolled 25 +60: Ruptured Tendon (4 Wounds). Gain a Prone and Stunned Condition as one of your tendons tears badly. Pass a Hard (-20) Endurance Test or gain the Unconscious Condition. Your leg is useless. Suffer a Torn Muscle (Major) injury. Its own test waits for Bo in Bo's window: theirs to roll, never yours. Its Wounds and Conditions land once it is rolled. Gundrik (Tutorial) Wounds 0 -> 0. Advantage: Goblin 2 has 1, Gundrik (Tutorial) 0. Round 3. Next: Goblin 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Goblin 1 on Lambert (Tutorial) | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 5. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 5, Lambert 0) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.

[06:54:04] DM:
Goblin 2's blade bites deep into Gundrik's left leg and tears the tendon. The leg is useless. He's Prone and Stunned.

[hidden] > Bo, the Hard (-20) Endurance Test for this Critical Wound is yours to roll in your window. If you fail it, Gundrik goes Unconscious.

Goblin 1 turns on Lambert, who lies bleeding.

[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[06:54:14] ROLL: Gundrik rolled Endurance Test: 14 against 34, +2 SL, Success. 'Yes.'. (set at Hard -20)

[06:54:14] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Endurance: Hard -20

[06:54:15] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[06:54:18] DM:
Gundrik grits his teeth and stays conscious, Prone in the mud with a ruined leg.

[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[06:54:22] PLAYER'S HAND (Ansel, as Lambert): pressed Reroll your defence

[06:54:34] PLAYER'S HAND (Ansel, as Lambert): chose: Hit (a Critical), body: take it now

[06:54:37] PLAYER'S HAND (Bo, as Gundrik): pressed Apply Damage

[06:54:42] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Lambert (Tutorial) (Weapon): 44 against 95 (+5 SL, a Critical). Lambert (Tutorial) defended with Dodge: 69 against -4 (-7 SL). Hit, body: 19 damage, 16 after armour and Toughness. Critical Wound to Lambert (Tutorial)'s body, rolled 22: Gut Blow (1 Wounds). Gain 1 Stunned Condition. Pass an Easy (+40) Endurance Test, or vomit, gaining the Prone Condition. Its own test waits for Ansel in Ansel's window: theirs to roll, never yours. Its Wounds and Conditions land once it is rolled. Critical Wound to Lambert (Tutorial)'s body, rolled 64 +160: Torn Apart (Death Wounds). You are hacked in two. The top half lands in a random direction, and all characters within 2 yards are showered in blood. Lambert (Tutorial) Wounds 0 -> 0. Lambert (Tutorial)'s Critical Wound is Death: Fate can save them (the player's choice). Once they named the option: "> Do: fate Lambert (Tutorial), another day" (Die Another Day: out of this encounter) or "> Do: fate Lambert (Tutorial), missed" (How Did That Miss?: they fight on). Advantage: Goblin 1 has 6, Lambert (Tutorial) 0. Round 3. Next: Gundrik (Tutorial)'s turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[06:54:43] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "> Attack: Goblin 1 on Lambert (Tutorial)" did nothing: Goblin 1's Action this Round is made, and it has only the one. Tell no second blow. Its turn ends with "> Combat: next". Only if a rule gives it one more attack this Round (a trait, Frenzy), write the line again with ", extra". The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[06:54:45] DM:
This blow would kill Lambert. Goblin 1's cut is a Critical, a hit to the body that would hack him in two. Ansel, Lambert has Fate, and it is your call whether he spends it. If you do, there are two options (Core p. 170):

[hidden] > **Die Another Day:** Lambert lives, and he is out of this fight.
[hidden] > **How Did That Miss?:** the blow misses, and Lambert fights on.

Nothing is told or changed until you pick one.

[06:54:47] DM:
I'm waiting on Ansel's word: **Die Another Day** or **How Did That Miss?**

[06:55:08] NOTE (GM only): The DM sent Lambert a private note.

[06:55:08] DM:
[hidden] > Combat: next

[06:55:45] PLAYER'S HAND (Bo, as Gundrik): targeted Goblin 1

[06:56:30] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[06:56:31] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 1. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 1, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 1: Wounds 11/11, Adv 6. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 2 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[06:56:38] DM:
The goblin's stroke should have cut Lambert in two. Instead, the blade rips through the air and the goblin's weight carries it past. Lambert is flung aside into the mud, half-dead, soaked in his own blood and out of the fight. Both goblins turn from him.

Gundrik is the only one left on the ground before them, Prone and maimed. A blow on him now can kill.

[hidden] > Attack: Goblin 2 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Gundrik (Tutorial)
[hidden] > Combat: next

[06:56:39] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] The fight stands still on Goblin 2's turn, and the tracker keeps it so for next time. The table asked to stop, so these lines of yours were not played and are dropped (nothing of them happened; write them again only when play goes on): > Attack: Goblin 2 on Gundrik (Tutorial) | > Combat: next | > Move: Goblin 1 to Gundrik (Tutorial) | > Attack: Goblin 1 on Gundrik (Tutorial) | > Combat: next
```

## 3. off-hand (stopped)

```
[06:56:46] PLAYER: [As Gundrik, played by Bo] Put two orcs in the open yard, on our side of the pen fence and within arm's reach of us, and we fight. Both are in the fight from the start. Gundrik and Lambert both hold a hand weapon in one hand and a dagger in the other, and Gundrik has the talent for striking with both; it is all on the sheets already. Start the fight now.

[06:57:04] DM:
[hidden] > Set-up: two Orcs are in the stable yard, one 2 yards south of Gundrik and one 3 yards south-east. Both are in the fight from the start. Gundrik's and Lambert's weapons and talents are read from their sheets.

Steel is out in the yard.

Two orcs stand in the open yard on this side of the pen fence. Their breath steams in the morning air and their blades are already up.

Bo, Ansel, roll initiative when the order comes up.

[hidden] > Combat: start Orc

[06:57:07] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Orc 1 (20), 4. Orc 2 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[06:57:17] DM:
The stable yard of the Old Toll Inn, a little after nine on a cold spring morning. Wet straw and horse dung steam underfoot, and the notice board creaks on its post.

Two orcs stand in the open yard on this side of the pen fence. Gundrik has one right at his feet, and the other is a step further round. Lambert has them four and six yards off to the south-west. Both orcs are scarred and green-grey. They are armoured in patched hide and iron, with crude blades ready in their fists.

Gerlinde Ferlleben, Gundrik's hireling, is standing beside the notice board with her hand at her mouth. Wilma Rook is eight yards north, frozen beside her cart. The inn door is a yard north of Gundrik, and the yard is otherwise open.

[hidden] > This can kill. Fighting on is not your only option: you can back through the inn door, or try to talk your way out or surrender, though orcs rarely listen. Lambert and Gundrik each roll Initiative first, so you act before the orcs do.

Lambert, it is your turn. What do you do?

[06:57:33] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to Orc 1

[06:58:52] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token 3 yards south (it landed after the check)

[06:59:50] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[06:59:51] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[06:59:53] DM:
Lambert's turn is done. The orcs have not moved. Orc 1 is still at Gundrik's feet and Orc 2 is a step round to the south-east, both with blades up.

Bo, it is Gundrik's turn. What do you do?

[07:00:05] PLAYER'S HAND (Bo, as Gundrik): rolled an attack with Hand Weapon at Orc 1 from the sheet

[07:00:06] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Orc 1 (Hand Weapon): 12 against 62 (+5 SL). Orc 1 defended with Weapon (Choppa): 17 against 35 (+2 SL). Hit, body: 9 damage, 2 after armour and Toughness. Orc 1 Wounds 14 -> 12. Dual Wielder (Core p. 136): Gundrik (Tutorial)'s player may strike again with the Dagger at a foe in reach that they pick, by the Dual Wield button on their card. It is their choice. Gundrik (Tutorial)'s Turn is not over: wait for that strike, or for their word that they are done. Advantage: Gundrik (Tutorial) has 1, Orc 1 0. Round 1. Next: Orc 1's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Orc 1: Wounds 12/14, Adv 0. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 0 (in reach), Lambert 2 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 1) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: attacks whoever is in reach.
Orc 2: Wounds 14/14, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 0 yd (in reach), Lambert 0 (in reach), Miri 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Belligerent: immune to Psychology while it has more Advantage than its foe (p. 338). Also Armour (3), Die Hard, Infected, Night Vision, Weapon (5). Plan: attacks whoever is in reach.
```
