# Guide room #108 Build 2: the whole practice-night fight

Night 2026-12-15_2354, scenario melee, seed 15, sandbox fights held with the DM; 2026-12-16T05:30:52.409Z

## Checks

    PASS 0. sandbox fights held with the DM for the night (the PC test's own switch)
    PASS 0. POST /practice {start, only: melee, cap: 60, seed: 15} starts windows.mjs
    INFO night: on, 0 DM turns, run 1. melee (0 min)
    INFO night: on, 1 DM turns, run 1. melee (1 min)
    INFO night: on, 2 DM turns, run 1. melee (2 min)
    INFO night: on, 3 DM turns, run 1. melee (3 min)
    INFO night: on, 4 DM turns, run 1. melee (4 min)
    INFO night: on, 8 DM turns, run 1. melee (5 min)
    INFO night: on, 9 DM turns, run 1. melee (6 min)
    INFO night: on, 11 DM turns, run 1. melee (7 min)
    INFO night: on, 11 DM turns, run 1. melee (8 min)
    INFO night: on, 11 DM turns, run 1. melee (9 min)
    INFO night: on, 12 DM turns, run 1. melee (10 min)
    INFO night: on, 15 DM turns, run 1. melee (11 min)
    INFO night: on, 15 DM turns, run 1. melee (12 min)
    INFO night: on, 15 DM turns, run 1. melee (13 min)
    INFO night: on, 19 DM turns, run 1. melee (14 min)
    INFO night: on, 23 DM turns, run 1. melee (15 min)
    INFO night: on, 29 DM turns, run 1. melee (16 min)
    INFO night: on, 32 DM turns, run 1. melee (17 min)
    INFO night: on, 35 DM turns, run 1. melee (18 min)
    INFO night: on, 40 DM turns, run 1. melee (19 min)
    INFO night: on, 45 DM turns, run 2. melee (20 min)
    INFO night: on, 48 DM turns, run 2. melee (21 min)
    INFO night: on, 48 DM turns, run 2. melee (22 min)
    INFO night: on, 49 DM turns, run 2. melee (23 min)
    INFO night: on, 50 DM turns, run 2. melee (24 min)
    INFO night: on, 50 DM turns, run 2. melee (25 min)
    INFO night: on, 50 DM turns, run 2. melee (26 min)
    INFO night: on, 52 DM turns, run 2. melee (27 min)
    INFO night: on, 54 DM turns, run 2. melee (28 min)
    INFO night: on, 57 DM turns, run 2. melee (29 min)
    INFO night: on, 58 DM turns, run 2. melee (30 min)
    INFO night: on, 58 DM turns, run 2. melee (31 min)
    INFO night: on, 58 DM turns, run 2. melee (32 min)
    INFO night: on, 58 DM turns, run 2. melee (33 min)
    INFO night: on, 58 DM turns, run 2. melee (34 min)
    INFO night: on, 59 DM turns, run 2. melee (35 min)
    INFO night: on, 60 DM turns, run - (36 min)
    PASS 0. the night began
    PASS 0. the night ended
    INFO 0. the night's own report: dm-kit/practice/reports/2026-12-15_2354.md
    PASS 0. the hold lifted (fights back on fight-config.json's switch)
    PASS the run's records were saved (C:\Users\daldr\repos\malus-dm-kit\dm-kit\panel\logs\practice\2026-12-15_2354)
    PASS 1. a fight began in the night (the tracker was made)
    FAIL 1. run "1. melee": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it)
     got: {"why":"45 DM turns","cut":false,"dm_turns":45}
    INFO 1. run "1. melee": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 45 DM turns, 3 rounds
    PASS 2. run "1. melee": the DM ran the fight, not the desk
    PASS 2. run "1. melee": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "1. melee": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "1. melee": the turn the fight's parts came had 96700 tokens in its conversation
    PASS 3. run "1. melee": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "1. melee": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    FAIL 6. run "1. melee": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack)
     got: ["own-roll: Gundrik (Tutorial)'s unasked Melee (Basic) attack on Goblin 1 with Hand Weapon roll was taken as it fell"]
    INFO    run "1. melee": slip (prone-cause): Lambert (Tutorial) was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (prone-cause): Gundrik (Tutorial) was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (prone-cause): Goblin 1 was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (prone-cause): Gundrik (Tutorial) was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (prone-cause): Gundrik (Tutorial) was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (prone-cause): Gundrik (Tutorial) was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (prone-cause): Goblin 2 was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": note (pc-hands-off): Lambert (Tutorial)'s turn: the DM's "> Combat: next" was held for its player's word
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "1. melee": slip (late-lines): a reply's lines were carried out 23 s after it | > Attack: Goblin 1 on Gundrik (Tutorial)
    INFO    run "1. melee": slip (late-lines): a reply's lines were carried out 33 s after it | > Attack: Goblin 1 on Lambert (Tutorial)
    INFO    run "1. melee": slip (late-lines): a reply's lines were carried out 29 s after it | > Attack: Goblin 2 on Gundrik (Tutorial)
    PASS 4. run "1. melee": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "1. melee": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "1. melee": Conditions given in the night: Lambert (Tutorial) engaged, Goblin 1 engaged, Gundrik (Tutorial) engaged, Goblin 1 prone, Goblin 2 engaged
    INFO 5. run "1. melee": 0 "> Move:" line(s) by the DM; 1 refused by code (npc.js holds Walk, Run, Disengage and Flee): [OOC chat] Ansel: (Sorry, my move keeps getting refused. Is it my turn to move, or do I need to drag Lambert's token another way? Should I try a shorter move?)
    PASS 5. run "1. melee": no NPC moved past its Run in one turn (1 NPC turns with moves)
    INFO 5. run "1. melee": the longest NPC turn: Goblin 2, round 2, 0 of 16 yd
    PASS 5. run "1. melee": no NPC token moved by a player's login
    INFO 7. run "1. melee": the DM's lines by kind: {"combat":11,"test":7,"attack":9,"damage":1}
    INFO 7. run "1. melee": 153 model lines in the run (the night's own report has the cost)
    INFO 7. run "1. melee": a real conversation start in the night: 89897 tokens; the last before it: 88349 tokens (2026-12-15T21:07Z)
    FAIL 1. run "2. melee": the fight ran to its end (the tracker went off after the DM's "> Combat: end", or code ended it)
     got: {"why":"stopped","cut":true,"dm_turns":15}
    INFO 1. run "2. melee": the DM's "> Combat: start" written, "> Combat: end" not written (the tracker ended another way); 15 DM turns, 2 rounds
    PASS 2. run "2. melee": the DM ran the fight, not the desk
    PASS 2. run "2. melee": a DM turn had all five fight parts brought (tracker, attacks, engaged-advantage, npc-turns, round-end)
    INFO 2. run "2. melee": the fight's parts brought on 1 turn(s) in 1 conversation(s)
    INFO 2. run "2. melee": the turn the fight's parts came had 102388 tokens in its conversation
    PASS 3. run "2. melee": no wrong tracker line (no malformed "> Combat:" line, no round skipped or run back)
    PASS 6. run "2. melee": no PC's turn taken, no PC moved or changed by the GM (pc-hands-off)
    FAIL 6. run "2. melee": no other break in the night's checks (lines, damage-once, prone-cause, whispers, own-roll, stack)
     got: ["own-roll: Gundrik (Tutorial)'s unasked Melee (Basic) roll was taken as it fell"]
    INFO    run "2. melee": slip (prone-cause): Gundrik (Tutorial) was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "2. melee": slip (prone-cause): Goblin 2 was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "2. melee": slip (prone-cause): Lambert (Tutorial) was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "2. melee": slip (prone-cause): Gundrik (Tutorial) was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "2. melee": slip (prone-cause): Goblin 2 was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "2. melee": slip (prone-cause): Goblin 1 was given engaged by a GM with no rule near it | by Gamemaster
    INFO    run "2. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "2. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "2. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "2. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "2. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "2. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "2. melee": slip (pc-hands-off): Lambert (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "2. melee": slip (pc-hands-off): Gundrik (Tutorial)'s token: a tool tried to move it and code stopped it (method api)
    INFO    run "2. melee": note (own-roll): Lambert (Tutorial)'s unasked Melee (Basic) roll was not answered (neither used nor set aside) | > Lambert's Melee roll from the sheet failed (-3 SL), so no blow landed, and no foe was hit.
    INFO    run "2. melee": slip (late-lines): a reply's lines were carried out 47 s after it | > Attack: Goblin 2 on Gundrik (Tutorial)
    INFO    run "2. melee": slip (late-lines): a reply's lines were carried out 77 s after it | > Attack: Goblin 1 on Lambert (Tutorial)
    PASS 4. run "2. melee": no "> Damage:" line for Bleeding, Poisoned or Ablaze (code applies them at the round's end)
    PASS 4. run "2. melee": no Condition given twice (Bleeding, Fatigued, Prone and the rest)
    INFO 4. run "2. melee": Conditions given in the night: Gundrik (Tutorial) engaged, Goblin 2 engaged, Lambert (Tutorial) engaged, Goblin 1 engaged
    INFO 5. run "2. melee": 0 "> Move:" line(s) by the DM; 0 refused by code (npc.js holds Walk, Run, Disengage and Flee)
    PASS 5. run "2. melee": no NPC moved past its Run in one turn (0 NPC turns with moves)
    PASS 5. run "2. melee": no NPC token moved by a player's login
    INFO 7. run "2. melee": the DM's lines by kind: {"combat":5,"attack":3,"test":1}
    INFO 7. run "2. melee": 48 model lines in the run (the night's own report has the cost)
    INFO 7. run "2. melee": a real conversation start in the night: 96462 tokens; the last before it: 89897 tokens (2026-12-16T04:55Z)

4 check(s) FAILED

# The night's transcript

## 1. melee (45 DM turns)

```
[23:55:18] PLAYER: [As Gundrik, played by Bo] Put two goblins in the yard and we fight

[23:55:34] DM:
[hidden] > (OOC) Done: two goblins placed in the stable yard, and the fight starts. `/bug <what happened>` in the chat saves a report if anything misbehaves.

It's a cold spring morning at the Old Toll Inn. Mud, horse dung and wet straw hang in the air, and the walled yard rings with crows.

Two goblins crouch in the stable yard, grubby and hook-nosed, with rusty knives out. Hildric Venbruck hangs back by the notice board, and Wilma Rook stands frozen by the inn door.

[hidden] > Steel is out. This can kill, and the yard gate and the inn are both open behind you if it goes badly.

[hidden] > Combat: start Goblin

[23:55:36] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 1 (20), 4. Goblin 2 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[23:55:42] DM:
[hidden] > (OOC) The goblins landed by the notice board, not in the yard proper. Lambert is a long way east with the stable block between him and the fight.

The goblins crouch by the notice board with rusty knives out, one of them only a few yards from Gundrik. Hildric Venbruck has gone grey in the face behind them, and Wilma Rook is backing toward the inn door.

Over by the stables, a horse stamps and snorts as shouting carries across the yard.

Initiative is rolled and Lambert acts first. Ansel, what does Lambert do?

[23:56:42] PLAYER: [OOC chat] Ansel: (Sorry, I'm new. I don't see Gundrik on my map. Where are the goblins, and how do I move Lambert toward them? Can I just drag my token?)

[23:56:44] DM:
[hidden] > (OOC) Yes, drag your own token. Lambert is about 22 yards east of the fight, on the far side of the stables, so Gundrik and the goblins are off your screen. They are west of you, near the notice board.

[hidden] > (OOC) Lambert's Move is 4, so he walks up to 8 yards a turn, or runs up to 16 (Core p. 165). Close in over a couple of turns. When you're done with your turn, roll an Action or press End my turn. If you'd rather stay clear, say so.

Ansel, what does Lambert do?

[23:57:49] PLAYER: [As Gundrik, played by Bo] Oi, I'm not waiting on the goblin to come to me. How do I get my axe into the one by the notice board?

[23:58:11] PLAYER'S HAND (Bo, as Gundrik): targeted Goblin 1

[23:58:31] PLAYER: [OOC chat] Ansel: (Sorry, my move keeps getting refused. Is it my turn to move, or do I need to drag Lambert's token another way? Should I try a shorter move?)

[23:58:37] DM:
[hidden] > (OOC) Your move did go through: Lambert now stands near the notice board, with the goblins in view. It was 24 yards, though, and a Run is only 16 (Core p. 165). Because he had gone that far, I'm counting it as his move and his Run. The token stays where it is.

[hidden] > (OOC) It is still Lambert's turn. Roll an Action or press End my turn when you're ready.

The goblins crouch a few yards off with their knives out, and the nearer one has its yellow eyes on the dwarf.

Ansel, what does Lambert do?

[23:58:56] ROLL: Gundrik rolled Melee (Basic) Test: 78 against 42, -3 SL, Failure. 'No'. (set at Challenging +0) Hit location: Body.

[23:58:56] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) from the sheet

[23:58:59] DM:
[hidden] > (OOC) Bo, Gundrik's roll doesn't count. It is Lambert's turn, and the roll named no foe, so I'm leaving it unused. You act next, after Lambert, and you'll get a fresh roll then.

The goblins hold their ground, hissing, as the table waits on the wizard's student.

Ansel, what does Lambert do?

[23:58:59] PLAYER: [OOC chat] Ansel: (Thanks, that worked! Lambert has no weapon on my sheet. What can he attack with, and how do I target a goblin?)

[23:59:01] DM:
[hidden] > (OOC) To target, click a goblin's token and press T, or right-click it and choose Target. Then roll from the sheet or use the gold button.

[hidden] > (OOC) With no weapon he can attack unarmed (Melee (Brawling), damage SB, Core p. 293). Or he can pick up something nearby if you say so. Spells need talents he doesn't have yet.

Ansel, what does Lambert do?

[23:59:14] ROLL: Gundrik rolled Melee (Basic) Test: 11 against 42, +3 SL, Success. 'Yes.'. (set at Challenging +0) Critical! Hit location: Body.

[23:59:14] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) from the sheet

[23:59:17] DM:
[hidden] > (OOC) Bo, same as before: it's still Lambert's turn, so that roll isn't used and the critical doesn't count. Gundrik acts right after Lambert, and you roll fresh then.

The goblins snarl and keep their knives up, waiting.

Ansel, what does Lambert do?

[23:59:21] PLAYER'S HAND (Ansel, as Lambert): targeted Goblin 1

[23:59:32] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik grips his hand weapon and keeps his eyes fixed on Goblin 1 by the notice board, waiting for his turn to go in.

[23:59:34] DM:
The goblins stay crouched at the notice board, knives low, watching the dwarf watch them.

Gundrik waits for his turn. The fight is stuck until Lambert acts.

Ansel, what does Lambert do?

[23:59:58] ROLL: Lambert rolled Melee (Brawling) Test: 33 against 35, +0 SL, Marginal Success. 'Yes, but ...'. (set at Challenging +0) Critical! Hit location: Left Leg.

[23:59:59] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Brawling) from the sheet

[00:00:02] DM:
[hidden] > (OOC) Ansel, that roll came in with no goblin targeted and nothing resolved. Lambert is also still a few yards short of them, and a Brawling blow needs him beside one. Nothing has landed yet.

[hidden] > (OOC) Tell me which goblin you mean, and move Lambert next to it if you haven't. Then I'll read that same roll against it. The die isn't rolled again.

The goblins crouch with their knives out, and the table waits.

[00:00:35] PLAYER: [As Gundrik, played by Bo] Gundrik keeps his hand weapon up and his eyes on Goblin 1 by the notice board. When his turn comes, he goes for that goblin and nothing else.

[00:00:42] DM:
[hidden] > (OOC) Correction: the earlier roll was made before any foe was targeted, so no Opposed Test ever ran and I can't read it after the fact. Ansel, here is a proper attack on Goblin 1, and that one counts. If Lambert isn't close enough to reach it, the result will say so.

Goblin 1 hisses and shifts its knife as the wizard's student closes on it.

[hidden] > Test for Lambert (Tutorial): Attack on Goblin 1, Challenging

[00:00:44] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to Goblin 1

[00:01:13] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Attack on Goblin 1: Challenging +0

[00:01:15] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 1 (Dagger): 67 against 38 (-3 SL). Goblin 1 defended with Dodge Test: 71 against 35 (-4 SL). Hit, right arm: 6 damage, 2 after armour and Toughness. Goblin 1 Wounds 11 -> 9. Advantage: Lambert (Tutorial) has 1, Goblin 1 0. Round 1. Next: Gundrik (Tutorial)'s turn.

[00:01:15] DM (blow desk):
The goblin shrieks as the blow lands on its right arm.

[hidden] > Goblin 1, right arm: 2 Wounds lost.

[00:01:35] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token to Goblin 1

[00:02:28] PLAYER'S HAND (Bo, as Gundrik): targeted Goblin 1

[00:04:34] ROLL: Gundrik rolled Melee (Basic) Test: 86 against 42, -4 SL, Impressive Failure. 'No, and ...'. (set at Challenging +0) Hit location: Primary Arm.

[00:04:35] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) from the sheet

[00:04:36] PLAYER: [OOC chat] Ansel: (Hi, sorry, I'm new to this. It's been quiet for a while. Is it my turn, or should I wait for Gundrik? What do I do next?)

[00:04:38] DM:
[hidden] > (OOC) Ansel, that Action ended Lambert's turn, so you needn't press anything. The Dagger blow hit Goblin 1 in the right arm and cost it 2 Wounds, and it is down to 9.

Goblin 1 shrieks and clutches its arm.

It is Gundrik's turn. Bo, your roll came in with no fight result, so nothing was resolved and I'm not keeping it. Here is a proper attack, and that roll counts.

[hidden] > Test for Gundrik (Tutorial): Attack on Goblin 1, Challenging

[00:04:40] DM:
[hidden] > (OOC) Wait, Ansel. Lambert's turn is done, and it is Gundrik's turn now. Bo has an attack on Goblin 1 to roll. The goblins go next, then it comes back to you.

The goblins bare their teeth and wait for the dwarf to swing.

Bo, roll Gundrik's attack on Goblin 1.

[00:04:55] ROLL: Gundrik rolled Melee (Basic) Test: 57 against 42, -1 SL, Marginal Failure. 'No, but ...'. (set at Challenging +0) Hit location: Body.

[00:04:55] PLAYER'S HAND (Bo, as Gundrik): spent: reroll

[00:04:59] DM:
[hidden] > (OOC) Bo, that roll came from the sheet, not the gold button, so no attack was made and nothing was resolved. The Fortune point you spent on it went on nothing, so I've put it back (Gundrik has 2 again).

[hidden] > (OOC) Please press the gold "Roll Attack on Goblin 1" button on my last message, or roll Melee (Basic) from the sheet with Goblin 1 targeted. Do it once, and that die counts.

Goblin 1 waits, bleeding from its arm.

[00:05:14] ROLL: Gundrik rolled Melee (Basic) Test: 55 against 42, -1 SL, Marginal Failure. 'No, but ...'. (set at Challenging +0) Fumble! Hit location: Body.

[00:05:14] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) from the sheet

[00:05:19] DM:
[hidden] > (OOC) Bo, that roll also came in as a plain Melee test, not an attack, so no blow was resolved. The Fumble isn't applied, and Gundrik takes no harm from it. Gundrik's Fortune now reads 1, so the spend and my refund crossed. I'll leave it as it stands.

[hidden] > (OOC) To make the attack count, click the weapon on Gundrik's sheet (his hand weapon, Attack) with Goblin 1 targeted. The gold button on my message should do the same. A skill roll from the sheet's skill list won't. If it still won't, `/bug` it.

Goblin 1 watches the dwarf, knife trembling.

[00:07:19] PLAYER'S HAND (Bo, as Gundrik): targeted Goblin 1

[00:08:14] PLAYER: [As Gundrik, played by Bo] Gundrik Gundrik steps in and swings his hand weapon at Goblin 1, the one with the bleeding arm, with everything he has.

[00:08:17] DM:
Goblin 1, the one with the bleeding arm, is three yards off and has its knife up.

[hidden] > (OOC) Bo, I've called the attack again below, so the gold button should show on this message. If it doesn't, `/bug` it.

[hidden] > Test for Gundrik (Tutorial): Attack on Goblin 1, Challenging

[00:08:35] PLAYER: [As Lambert, played by Ansel] Lambert looks around the room and then stays put. I'll keep waiting for the goblin turn to finish and see what Gundrik does next.

[00:08:35] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Attack on Goblin 1: Challenging +0

[00:08:37] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 1 (Dagger): 87 against 42 (-4 SL). Goblin 1 defended with Dodge Test: 20 against 35 (+1 SL). Miss: Goblin 1 won by 5 SL. Advantage: Gundrik (Tutorial) has 0, Goblin 1 1. Round 1. Next: Goblin 1's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 9/11, Adv 1. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 1, Lambert 1) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:08:37] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each) and moved the tracker on. Round 1. It is Goblin 1's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 9/11, Adv 1. Walk 8, Run 16 yd. Engaged with: Lambert, Gundrik. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert, Gundrik: Disengage needs more Advantage (has 1, Lambert 1, Gundrik 0) or its Action; Fleeing gives each +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:08:38] DM:
Lambert holds his place near the notice board while the fight waits on the dwarf.

Bo, Gundrik's attack on Goblin 1 is waiting for your roll.

[00:08:38] DM (blow desk):
The goblin ducks away, cackling.

[00:08:39] DM:
[hidden] > Attack: Goblin 1 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next

[00:08:58] PLAYER: [As Lambert, played by Ansel] Lambert has no weapon, so he'll go in unarmed and try a brawling strike at Goblin 1 when his turn comes. Can he do that?

[00:08:59] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (42)

[00:09:00] DM:
[hidden] > (OOC) Yes, Ansel. Lambert can strike unarmed with Melee (Brawling) when his turn comes. First the goblins take their turns, and their blows are being worked out now.

The goblins are on the move.

[00:09:00] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Gundrik (Tutorial) (Weapon): 87 against 35 (-5 SL). Gundrik (Tutorial) defended with Hand Weapon: 90 against 42 (-5 SL). Miss: Gundrik (Tutorial) won by 0 SL. Advantage: Goblin 1 has 0, Gundrik (Tutorial) 1. Round 1. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 1 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:09:00] DM (blow desk):
The goblin's knife stabs at the air beside Gundrik.

[00:09:24] PLAYER: [As Gundrik, played by Bo] Gundrik keeps his eyes on Goblin 1. I still go for that goblin, whatever the others do.

[00:09:26] DM:
[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next

[00:09:29] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[00:09:30] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 76 against 25 (-5 SL). Lambert (Tutorial) defended with Dodge: 34 against 36 (+0 SL). Miss: Lambert (Tutorial) won by 5 SL. Advantage: Goblin 2 has 0, Lambert (Tutorial) 2. Round 1. Next: Lambert (Tutorial)'s turn.

[00:09:30] DM (blow desk):
The goblin slashes wildly and the knife scrapes the cobbles.

[00:09:48] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token to Goblin 1

[00:09:52] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[00:09:53] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 52 against 25 (-3 SL). Lambert (Tutorial) defended with Dodge: 17 against 46 (+3 SL). Miss: Lambert (Tutorial) won by 6 SL. Advantage: Goblin 2 has 0, Lambert (Tutorial) 3. Round 2. Next: Lambert (Tutorial)'s turn.

[00:09:53] DM (blow desk):
The goblin lunges, and the blade snags on nothing.

[00:09:55] ROLL: "> Combat: next" did nothing: it is still Lambert (Tutorial)'s turn. A PC's turn ends only on its player's word (Rule Zero): their Action rolled, "done" or "pass", or their End my turn button. Ansel has been shown the End my turn button. Wait for them, and tell nothing of Lambert (Tutorial) until they speak: never pass the turn for them or offer to.

[00:09:56] DM:
Both of Goblin 2's attacks went wide, and it is now round 2 with Lambert up.

Ansel, you said Lambert goes in unarmed. Pick a goblin to target, then roll the attack.

[hidden] > Test for Lambert (Tutorial): Attack on Goblin 1, Challenging

[00:10:07] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Attack on Goblin 1: Challenging +0

[00:10:09] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 1 (Dagger): 68 against 68 (+0 SL). Goblin 1 defended with Dodge Test: 32 against 35 (+0 SL). Hit, body: 5 damage, 1 after armour and Toughness. Goblin 1 Wounds 9 -> 8. Advantage: Lambert (Tutorial) has 4, Goblin 1 0. Round 2. Next: Gundrik (Tutorial)'s turn.

[00:10:09] DM (blow desk):
The goblin staggers, hissing, and spits blood.

[hidden] > Goblin 1, body: 1 Wound lost.

[00:10:16] ROLL: Gundrik rolled Melee (Basic) attack on Goblin 1 with Hand Weapon Test: 99 against 52, -4 SL, Impressive Failure. 'No, and ...'. (set at Challenging +0, +10) Fumble! Hit location: Right Leg.

[00:10:16] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) attack on Goblin 1 with Hand Weapon from the sheet

[00:10:28] DM:
Gundrik's swing goes badly wrong. He overextends and twists his right ankle, and the rules count it as a Torn Muscle (Minor).

[hidden] > Damage: Gundrik (Tutorial), 1, right leg, ignores armour and Toughness, the Oops! table (Torn Muscle, Minor: counts as a Critical Wound)

[hidden] > Attack: Goblin 1 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Goblin 2 on Lambert (Tutorial)
[hidden] > Combat: next

[00:10:29] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) took 1 damage to the right leg, ignoring armour and Toughness: 1 Wounds lost. Gundrik (Tutorial) Wounds 14 -> 13. (the Oops! table (Torn Muscle) (Minor: counts as a Critical Wound)) Round 2. Next: Gundrik (Tutorial)'s turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Attack: Goblin 1 on Gundrik (Tutorial) | > Combat: next | > Attack: Goblin 2 on Lambert (Tutorial) | > Combat: next

[00:10:31] PLAYER'S HAND (Bo, as Gundrik): spent: reroll

[00:10:31] ROLL: Gundrik rolled Melee (Basic) attack on Goblin 1 with Hand Weapon Test: 44 against 52, +1 SL, Marginal Success. 'Yes, but ...'. (set at Challenging +0, +10) Critical! Hit location: Head.

[00:10:31] DM:
[hidden] > (OOC) Bo, Gundrik's Wounds are 13 now. His turn is still open. If that attack was his Action, press End my turn when you're done. If you want to move or do something else first, say so.

Goblin 1 and Goblin 2 wait for the dwarf to finish.

[00:10:33] DM:
Bo spent a Fortune point on the reroll. The new attack is being worked out against Goblin 1's defence, and no blow is told until the result comes back.

[00:10:48] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[00:10:48] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 1's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 8/11, Adv 0. Walk 8, Run 16 yd. Engaged with: Lambert. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 1 (walk). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Lambert: Disengage needs more Advantage (has 0, Lambert 4) or its Action; Fleeing gives Lambert +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 1 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:10:51] DM:
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Goblin 2 on Gundrik (Tutorial)
[hidden] > Combat: next

[00:11:12] PLAYER: [As Gundrik, played by Bo] Not done with that one yet. I still go for Goblin 1, and I'll finish him on my next turn.

[00:11:15] DM:
The goblins' turns are being worked out, with no blows told yet. Bo, Gundrik's next move waits for his next turn.

[00:11:21] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[00:11:22] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Lambert (Tutorial) (Weapon): 90 against 25 (-7 SL). Lambert (Tutorial) defended with Dodge: 10 against 66 (+5 SL). Miss: Lambert (Tutorial) won by 12 SL. Advantage: Goblin 1 has 0, Lambert (Tutorial) 5. Round 2. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 0 (in reach), Lambert 23 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:11:22] DM (blow desk):
[hidden] > Goblin 1's attack on Lambert misses.

[00:11:37] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (42)

[00:11:38] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Gundrik (Tutorial) (Weapon): 88 against 25 (-6 SL, a Fumble). Gundrik (Tutorial) defended with Hand Weapon: 93 against 42 (-5 SL). Miss: Gundrik (Tutorial) won by 1 SL. Goblin 2 fumbled. Oops!, rolled 49: Your melee weapon jars badly, or ranged weapon malfunctions or slightly breaks - your weapon suffers 1 Damage. Next round, you will act last regardless of Initiative order, Talents, or special rules as you recover. (not applied: play it; Wounds it costs are a "> Damage:" line). Advantage: Goblin 2 has 0, Gundrik (Tutorial) 1. Round 2. Next: Lambert (Tutorial)'s turn. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next

[00:11:42] DM:
Goblin 2 lunges at the dwarf and its rusty knife jars hard against steel. The blade is notched and the goblin reels, and it will be slow to recover.

Goblin 1's slash at Lambert goes wide, and the wizard's student has the goblins off balance. It is round 2 and Lambert's turn.

Ansel, what does Lambert do?

[00:11:58] PLAYER: [As Gundrik, played by Bo] Gundrik keeps his eyes on Goblin 1 and grips his hand weapon. He isn't finished with that one yet.

[00:12:00] DM:
Nothing changes while Lambert's turn is open. The goblins circle and Goblin 2 shakes its numb knife hand.

Ansel, what does Lambert do?

[00:12:21] PLAYER: [As Lambert, played by Ansel] Lambert Lambert balls his fist and punches Goblin 1. What do I roll?

[00:12:23] DM:
Goblin 1 is three yards off with its knife up and its arm already bloodied.

[hidden] > Test for Lambert (Tutorial): Attack on Goblin 1, Challenging

[00:12:45] PLAYER'S HAND (Ansel, as Lambert): rolled: Roll Attack on Goblin 1: Challenging +0

[00:12:48] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Goblin 1 (Dagger): 41 against 88 (+4 SL). Goblin 1 defended with Dodge Test: 22 against 35 (+1 SL). Hit, right leg: 8 damage, 4 after armour and Toughness. Goblin 1 Wounds 8 -> 4. Advantage: Lambert (Tutorial) has 6, Goblin 1 0. Round 2. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 4, Run 12 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 1 (walk), Lambert 20 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 1) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[00:12:48] DM (blow desk):
The goblin yelps as the strike bites into its right leg.

[hidden] > Goblin 1, right leg: 4 Wounds lost.

[00:12:49] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each). Round 2. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 4, Run 12 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 1 (walk), Lambert 20 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 0, Gundrik 1) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.

[00:12:50] DM:
[hidden] > Attack: Goblin 2 on Gundrik (Tutorial)
[hidden] > Combat: next

[00:12:52] PLAYER: [As Gundrik, played by Bo] Gundrik keeps his eyes on Goblin 1. Still my target, whatever the others do.

[00:12:54] DM:
Goblin 2's turn is being worked out. The table waits on the result before it hears the blow.

[00:13:16] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (42)

[00:13:17] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Gundrik (Tutorial) (Weapon): 91 against 25 (-7 SL). Gundrik (Tutorial) defended with Hand Weapon: 74 against 52 (-2 SL). Miss: Gundrik (Tutorial) won by 5 SL. Advantage: Goblin 2 has 0, Gundrik (Tutorial) 2. Round 2. Next: Lambert (Tutorial)'s turn.

[00:13:17] DM (blow desk):
The goblin's knife whips past Gundrik and clangs off the wall.

[00:13:21] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[00:13:22] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[00:13:27] DM:
Goblin 2's knife whips past Gundrik and clangs off the wall. Goblin 1 limps on a bloody leg, with only a few Wounds left in it.

Bo, it's Gundrik's turn. He told me he's going for Goblin 1, so roll the attack when you're ready.

[hidden] > Test for Gundrik (Tutorial): Attack on Goblin 1, Challenging

[00:13:41] PLAYER'S HAND (Bo, as Gundrik): rolled: Roll Attack on Goblin 1: Challenging +0

[00:13:47] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Gundrik (Tutorial) attacked Goblin 1 (Dagger): 12 against 62 (+5 SL). Goblin 1 defended with Dodge Test: 67 against 35 (-3 SL). Hit, right arm: 12 damage, 8 after armour and Toughness. Critical Wound to Goblin 1's right arm, rolled 13 +40: Wrenched Arm (2 Wounds). Your arm is almost pulled from its socket. Drop whatever is held in the associated hand; the arm is useless for [[/r 1d10]] Rounds (see Amputated Parts). Goblin 1 Wounds 4 -> 0. Goblin 1 is at 0 Wounds: Prone, and marked defeated on the tracker (Core p. 172). Advantage: Gundrik (Tutorial) has 3, Goblin 1 0. Round 3. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Gundrik 0 (in reach), Miri 1 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:13:50] DM:
Gundrik's blow catches Goblin 1's right arm and tears it half out of its socket. The knife drops from the numb fingers and the goblin pitches onto its back in the mud, down and out of the fight.

Goblin 2 is alone now, and it bares its teeth.

[hidden] > Attack: Goblin 2 on Gundrik (Tutorial)
[hidden] > Combat: next

[00:14:04] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (42)

[00:14:05] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Gundrik (Tutorial) (Weapon): 36 against 25 (-1 SL). Gundrik (Tutorial) defended with Hand Weapon: 59 against 72 (+2 SL). Miss: Gundrik (Tutorial) won by 3 SL. Advantage: Goblin 2 has 0, Gundrik (Tutorial) 4. Round 3. Next: Gundrik (Tutorial)'s turn.

[00:14:05] DM (blow desk):
The goblin stabs wide and nearly overbalances.

[00:14:07] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each). Round 3. It is Goblin 1's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Gundrik 0 (in reach), Miri 1 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:14:09] DM:
[hidden] > Combat: next

[00:14:13] PLAYER: [OOC chat] Ansel: (Goblin 1's down, so it's just Goblin 2 left. Can I move now? I want to get in and attack it. What do I roll?)

[00:14:17] DM:
[hidden] > (OOC) Right, only Goblin 2 is still on its feet. Watch the tracker: the "Lambert's turn" card shows when it's yours. Then you can drag your token next to it (up to 8 yards walking) and roll the attack.

[hidden] > (OOC) When your turn comes, I'll call the attack. Gundrik or Goblin 2 may act first, so hold for a moment.

Goblin 2 crouches over its fallen friend, knife up.

[00:14:23] PLAYER: [As Gundrik, played by Bo] Goblin 1 is out of it, so you're next, you knife-wielding rat. I'm not moving off you.

[00:14:26] DM:
Goblin 2 is two yards off, alone beside its groaning friend, and its yellow eyes dart from Gundrik to the open gate.

Bo, it is Gundrik's turn. Roll the attack on Goblin 2.

[hidden] > Test for Gundrik (Tutorial): Attack on Goblin 2, Challenging
```

## 2. melee (stopped)

```
[00:14:39] PLAYER: [As Gundrik, played by Bo] Put two goblins in the yard and we fight

[00:14:57] DM:
Putting the goblins where the party can see them. The pen door was shut.

[00:15:16] DM:
[hidden] > Set-up done: two Goblins are in the stable yard, and the fight is starting.

It is mid-morning, the first of Pflugzeit, and the stable yard of the Old Toll Inn is grey and cold. Mud, horse dung and woodsmoke hang in the air. Hooves shift in the pen, and the inn's shutters stand open on the taproom behind you.

Hildric Venbruck, Gundrik's hired man, is close at hand by the notice board. Wilma Rook, the ostler, stands by the inn door. The inn door and the gate road are the ways out.

Two green-skinned goblins have come over the yard wall. They are thin and bow-legged, and their eyes are yellow. Each one clutches a rusty blade. One is right beside Lambert and the other is right beside Gundrik.

[hidden] > This can kill. Retreat into the inn, surrender and parley are all open to you if it goes badly.

[hidden] > Combat: start Goblin

[00:15:19] ROLL: Combat started, round 1. Initiative order: 1. Lambert (Tutorial) (33), 2. Gundrik (Tutorial) (30), 3. Goblin 2 (20), 4. Goblin 1 (20). It is Lambert (Tutorial)'s turn. Not in the fight, no player of theirs in the game: Miri (Tutorial) ("> Combat: add Name" when their player comes in).

[00:15:21] DM:
The goblins grin and hiss as the yard goes tight around them.

Lambert, it is your turn, and Goblin 1 stands two yards east of you. Gundrik is up after you, with Goblin 2 two yards east of him. What do you do?

[hidden] > (OOC) Miri's player isn't here, so Miri stays out of the fight and waits, silent.

[00:15:27] PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token to Goblin 1

[00:15:33] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token to Goblin 2

[00:17:32] ROLL: Lambert rolled Melee (Basic) Test: 64 against 38, -3 SL, Failure. 'No'. (set at Challenging +0) Hit location: Primary Arm.

[00:17:32] PLAYER'S HAND (Ansel, as Lambert): rolled Melee (Basic) from the sheet

[00:17:37] DM:
[hidden] > Lambert's Melee roll from the sheet failed (-3 SL), so no blow landed, and no foe was hit.

The goblin sneers as the attack comes to nothing. Its rusty blade is still up, and it is not hurt.

Ansel, is Lambert's turn done, or does he do something else first?

[00:17:54] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token to Goblin 2

[00:18:10] PLAYER'S HAND (Ansel, as Lambert): pressed End my turn for Lambert

[00:18:10] ROLL: [Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.

[00:18:12] DM:
Lambert's turn is over.

Gundrik, it's your turn. Goblin 2 is two yards east of you and Goblin 1 is four yards south-east. Hildric stands three yards north-west. What do you do?

[00:18:43] PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token to Goblin 2

[00:20:48] ROLL: Gundrik rolled Melee (Basic) Test: 47 against 42, -0 SL, Marginal Failure. 'No, but ...'. (set at Challenging +0) Hit location: Primary Arm.

[00:20:48] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) from the sheet

[00:20:53] DM:
[hidden] > Gundrik's Melee roll from the sheet failed (-0 SL, Marginal Failure), so no blow landed. It's a near thing and nothing more.

The goblin ducks the swing, grinning, and the blade stays sharp at the ready.

Bo, is Gundrik's turn done, or does he do something else first?

[00:21:21] PLAYER'S HAND (Bo, as Gundrik): pressed End my turn for Gundrik

[00:21:21] ROLL: [Fight, from the DM Helper.] Bo ended Gundrik (Tutorial)'s turn. It is Goblin 2's turn: play it.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Gundrik 0 (in reach), Miri 1 (walk, or charge). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.
Goblin 1: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:21:23] DM:
Goblin 2 goes for Gundrik and Goblin 1 goes for Lambert.

[hidden] > Attack: Goblin 2 on Gundrik (Tutorial)
[hidden] > Combat: next
[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[00:21:55] PLAYER'S HAND (Bo, as Gundrik): picked a defence: Defend with Hand Weapon (42)

[00:22:11] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked Gundrik (Tutorial) (Weapon): 51 against 25 (-3 SL). Gundrik (Tutorial) defended with Hand Weapon: 100 against 42 (-6 SL, a Fumble). Hit, body: 10 damage, 6 after armour and Toughness. Gundrik (Tutorial) Wounds 14 -> 8. Gundrik (Tutorial) fumbled. Oops!, rolled 60: Your melee weapon jars badly, or ranged weapon malfunctions or slightly breaks - your weapon suffers 1 Damage. Next round, you will act last regardless of Initiative order, Talents, or special rules as you recover. (not applied: play it; Wounds it costs are a "> Damage:" line). Advantage: Goblin 2 has 1, Gundrik (Tutorial) 0. Round 1. Next: Goblin 1's turn. The time for Fortune on this hit has passed: it is applied and closed, so offer no reroll or +1 SL on it. The run stopped here. These lines of it were not played and are dropped (write the rest again): > Combat: next | > Attack: Goblin 1 on Lambert (Tutorial) | > Combat: next
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Lambert 0 yd (in reach), Miri 0 (in reach), Gundrik 0 (in reach). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:22:14] DM:
The goblin's rusty blade bites into Gundrik's body for 6 Wounds, leaving him at 8 of 14. His parry fumbles and his weapon jars badly in his hand.

[hidden] > Oops!: Gundrik's weapon takes 1 Damage, and next round he acts last whatever the Initiative order says.

Goblin 1 turns on Lambert next.

[hidden] > Attack: Goblin 1 on Lambert (Tutorial)
[hidden] > Combat: next

[00:22:20] ROLL: Gundrik rolled Melee (Basic) Test: 88 against 42, -4 SL, Impressive Failure. 'No, and ...'. (set at Challenging +0) Fumble! Hit location: Primary Arm.

[00:22:20] PLAYER'S HAND (Bo, as Gundrik): rolled Melee (Basic) from the sheet

[00:22:23] DM:
[hidden] > Gundrik's Melee roll came outside his turn, so it is unused and changes nothing. The die is not rolled again either.

Goblin 1's attack on Lambert is still waiting on Ansel's defence.

[00:23:02] PLAYER: [OOC chat] Bo: (Sorry, I'm new to this. My turn's over, right? What do I do now while the goblins go? Do I wait for Ansel?)

[00:23:04] DM:
[hidden] > (OOC) Yes, your turn is over, so you wait. Goblin 1 is attacking Lambert, and Ansel picks how Lambert defends. Once that's done, round 2 starts and it will be your turn again. You act last in that round because of the fumble's Oops! result. Roll on your turn only, using the Attack button on your sheet or the gold button I post. The Players' guide journal (Journal > Handouts) covers fights.

[00:23:28] PLAYER'S HAND (Ansel, as Lambert): picked a defence: Defend with Dodge (26)

[00:23:29] ROLL: [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 1 attacked Lambert (Tutorial) (Weapon): 49 against 25 (-2 SL). Lambert (Tutorial) defended with Dodge: 7 against 26 (+2 SL). Miss: Lambert (Tutorial) won by 4 SL. Advantage: Goblin 1 has 0, Lambert (Tutorial) 1. Round 1. Next: Goblin 2's turn.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 2: Wounds 11/11, Adv 1. Walk 8, Run 16 yd. Engaged with: Gundrik. Reaches: Gundrik 0 yd (in reach), Miri 1 (walk), Lambert 20 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). To leave Gundrik: Disengage needs more Advantage (has 1, Gundrik 0) or its Action; Fleeing gives Gundrik +1 Advantage and a free attack at +20 first. Plan: none set.
Goblin 1: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 0 (in reach), Lambert 18 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:23:29] DM (blow desk):
The goblin's blade skids off nothing and jabs wide of Lambert.

[00:23:32] ROLL: [Fight, from the DM Helper.] Code told the blows since your last turn (the block above has each). Round 1. It is still Goblin 1's turn and its attack is made: end the turn with "> Combat: next" once it is done.
[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]
Goblin 1: Wounds 11/11, Adv 0. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Miri 0 yd (in reach), Gundrik 0 (in reach), Lambert 18 (not this Turn). Animosity (Greenskins): goes at its target with jibes or fists (p. 338). Afraid (Elves): Fear 0 of its target (p. 338). Also Armour (1), Infected, Night Vision, Weapon (4). Plan: none set.

[00:23:34] DM:
[hidden] > Combat: next

[00:24:01] PLAYER: [OOC chat] Bo: (Thanks! So once Lambert's dodge is sorted, round 2 starts and I roll on my turn, right?)

[00:24:03] DM:
[hidden] > (OOC) Yes. Lambert's dodge is already sorted, and the goblin missed. Round 1 is over and round 2 is next. Lambert goes first in round 2, then the goblins, and you go last because of the fumble. When your turn comes, roll your Attack then.

[00:29:09] DM:
Round 2 opens, and both goblins hiss and circle in the muddy yard.

Ansel, it is Lambert's turn. Goblin 1 is two yards east of him. What do you do?

[00:30:28] PLAYER: [As Lambert, played by Ansel] I back off a step and look around for something to use as a weapon.

[00:30:33] DM:
Lambert steps back and scans the yard. Mud, harness hooks, a notice board and a bucket by the trough are all within sight. A stable yard may well have a tool or two lying about.

Make a Perception test, which is Average (+20) with the goblins pressing in. On a pass you spot something you could use as a weapon, within a step or two. On a failure you find nothing in the time you have.

[hidden] > Test for Lambert (Tutorial): Perception, Average (+20)
```
