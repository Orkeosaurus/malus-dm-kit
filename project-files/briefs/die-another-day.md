# Build brief: Die Another Day takes the character out of the fight, and the rest of the night's slips

Issue #138, found by the practice night 2026-12-25_2158 (scenario `death-fate`). Thread "Fix Die Another Day in fights"
(Opus 5.6, 2026-12-26; workflow rule 1 asks for Fable, this thread runs on Opus), on Dustin's "get to work swarm it".

**Status: done, #138 closed 2026-12-30 ET. Live, PC step passed 2026-12-26 (main 7cc49a7 and the test fix 2a96ab2, tested at
d5df4fbd), on Dustin's card "Yes, now, before the practice fight" (21:16Z). Check 5 was played in the practice nights of 2026-12-29 and
2026-12-30; two small slips of the practice players' hands from the first (b5a7424, cfbbb68) did not come back in the second.**

## Goal

A character whose player spends a Fate point on Die Another Day lives and takes no further part in that encounter (Core
p. 170): nothing in the fight can touch them until it is over. With it, the four other things that night showed.

## What the night's own log showed

| Slip | Cause |
| --- | --- |
| The PC was struck and killed again after Die Another Day | The DM told it and took the Fate point off, but the PC stayed on the tracker. Nothing in code knew the rule. The Critical Wound that was Death stayed on the sheet too: the DM cannot delete an item |
| "End my turn" refused four times | The DM wrote the troll's attack while the tracker still stood on the PC before it. Its `> Combat: next` after the blow then only reached the troll. Nobody told the DM, so for twelve minutes it asked players for turns that were not theirs, and their button was rightly absent |
| "Don't defend" and "take the hit" refused until the stand-in said Dodge (most of a 235 s pause) | The practice hands looked for that button only among popups and chat cards. A real player's window was never affected |
| Three pauses of two minutes, each after a stand-in moved | A stand-in gets its next turn when its window shows something new. Its own move shows nothing, so it sat out the 120 s |
| The DM said the troll was three yards off when it stood beside the PC | The In view block, the roster and the DM Helper's status measured from middle to middle. A troll is two squares wide. The turn sheet had it right ("in reach") |
| Five breaks in the report | One true (the bottle thrown on somebody else's turn, from the tracker slip). Four false: code's own Fear item, a Cool test the DM had asked for in words, an attack it had called by a line, and the Wounds line fixed on main before |

## Decisions

1. **One line for both options:** `> Do: fate <PC>, another day` or `> Do: fate <PC>, missed`. The option is the player's; the
   DM writes the line once they named it. `, spent` when the player took the point off themselves, `, undo` for a slip.
2. **Another day:** the point, the dead mark and any Critical Wound that is Death come off the sheet; the PC leaves the
   tracker; a mark on the fight (`world.malusOut`) keeps them out until that fight ends. While it stands: no `> Attack:`,
   spell, Blast or finishing blow reaches them, no turn sheet names them, they are Engaged with nobody, `> Combat: add`
   leaves them out. Wounds stay at 0: the rule heals nothing. Bleeding, Poisoned and Ablaze still on them are named to the DM,
   with the lines that take them off: the rule says they survive, so none may kill them once the fight is over.
3. **Missed:** the point and the Death wound come off, and the DM is told how to put back the Wounds and Conditions that
   blow took. Code does not guess which they were. A tracker that had them down has them up again.
   With either option, a hit still waiting to land (the wait for a Fortune point) is let go, never applied. Nor does `> Damage:`,
   a crash or a spell on its way hurt one who is out, and one who is out attacks nobody: a roll of theirs is played on no one.
4. **A plain `> Do: sheet <PC>, fate -1` is refused in a fight** and names both lines, so an old habit cannot skip the rule.
   After Die Another Day it is refused too: the point is paid. `, undo` takes back either option (How Did That Miss? for an hour).
5. **The tracker follows the story one step, never more.** A foe's `> Attack:` written while the tracker stands on a PC takes
   the turn when three things hold: that PC's player is done (the same rule as a held `> Combat: next`), the foe is the very
   next in order, and the attack is not a free one. Nobody is passed over.
6. **A run of lines that ends on a foe's turn says so**, with the foe's turn sheet, while somebody of the party stands. A foe
   that struck or cast before the tracker came to it is told as having had its Action, so it never acts twice. A
   `> Combat: next` in the reply that took a PC out on their own turn passes nobody over: that turn has moved on already.
7. **One measure of how far:** `npc.js apart`. In reach is said as "in reach"; else the yards run to the nearest square.
   For creatures of one square nothing changes but "in reach" in place of "2 yd" or "3 yd". The players' `/look` card says it too.
8. **The practice hands** press the fight's own buttons whichever way they are asked for, and a refusal names the buttons
   there are. A stand-in that only used its hands goes on at its own pace, three times in a row at most.
9. **The report's new check, `fate-out`** (every run): a PC attacked, or attacking, after Die Another Day in the same fight.

## Out of scope

- Resilience spent to live (Core p. 171) and what happens to the character after the fight: the DM's to tell.
- The `> Attack:` of a foe that is not next in order: the tracker stays, as today.
- The stand-ins' choices (which defence, when to spend).

## What it touches

- New: `malus-narrator/fate.js`, `dm-kit/practice/pace.mjs`.
- Narrator module: `do.js`, `npc.js`, `npc-rules.js`, `combat.js`, `hands.js`, `blows-engine.js`, `fight-words.js`, `fight-table.js`,
  `fight-attack.js`, `fight-run.js`, `fight-blast.js`, `fight-settle.js`, `fight-harm.js`, `fight-finish.js`, `fight-odds.js`,
  `fight-test.js`, `engaged.js`, `magic.js`, `psych.js`, `view.js`, `inview.js`,
  `practice.js`, `practice-engine.js`, `narrator.js`.
- `dm-kit/foundry/dm-helper.js` (`status`), `dm-kit/panel/do_lines.py`, `practice_checks.py`.
- Practice: `windows.mjs`, `HEAD.md`, `traps.json`; `build-test/guide-room/fight-night.mjs` (the new check counts).
- The DM: one line in the guide's Do table, `guide/fights/tracker.md`; `players-guide.md` (the two options).

## How to check it worked

In the cloud: `node --test tools/test/*.test.mjs` (new: `fate`, `fate-fight`, `turn-order`, `how-far`), the panel suite, the lint.

**PC step** (after `docs/agents/pc-step.md` steps 1 to 3, about 25 minutes and then the night):

1. `node dm-kit/build-test/resume-rule/restart-bridge.mjs` (the bridge reads `do_lines.py` and `practice_checks.py`).
2. `python -m unittest discover -s dm-kit/panel -p "test_*.py"`.
3. `node dm-kit/build-test/die-another-day/test-die-another-day.mjs`: every check.
4. Still right after the change: `node dm-kit/build-test/engaged/test-turn-sheet.mjs`,
   `node dm-kit/build-test/rule-zero-slips/test-rule-zero-slips.mjs --no-turn`.
5. With Dustin's Gamemaster window in: `node dm-kit/build-test/guide-room/fight-night.mjs --scenario death-fate --cap 45 --seed 138`
   (about 30 minutes, about $1.50 at list price). Read in it: a Fate spend goes by the line and the PC is struck no more
   (no `fate-out`); no "no such choice is waiting" about a defence; no two-minute pause after a move; no "End my turn" refused
   on a PC's own turn; no "yards off" about a foe in reach.

It passes when 1 to 4 are green and the night shows no break of these five kinds. A night in which nobody spends Fate
proves the other four; Die Another Day is then proved by check 3.

**As run, 2026-12-26 23:15 to 23:26Z:** the panel suite 2,287 tests OK; `test-turn-sheet` and `test-rule-zero-slips --no-turn` all
checks passed; `test-die-another-day` all checks but one, then all. The one was the test's: a foe that struck while the Round's last
fighter still acted is told its Action is made (decision 6), and the test asked for "play it". It now checks both. Seen in Foundry: the
point spent takes the PC off the tracker, an `> Attack:` and a `> Damage:` at them are refused with the reason, `undo` puts them back, a
hit still waiting for a Fortune point is let go, and a foe two squares wide at 3.1 yards from middle to middle is "in reach".

**Check 5, the practice fight night 2026-12-29_2257** (`death-fate` first; read from the runs' own records, 217 acts of the two practice
players, because the night's transcript leaves refused acts out):

- "End my turn": 22 of 22 went through. Nobody was called yards off while in reach.
- Fate: both options were shown after a Death Critical; the player chose How Did That Miss? and it was played right. Die Another Day was
  not chosen, so check 3 stands for it. The report's one `fate-out` was false (the DM had laid out both options), mended in b5a7424.
- The defence popup: 17 of 19 choices went through. Two were refused with "no such choice is waiting": the player named the skill, "Melee
  (Basic)", as `HEAD.md` tells it to, and the buttons name the weapons. Now that is the weapon with the best target (`fightButton`).
- Pauses: two of two minutes, after a move and a target (23:39 and 23:41). Refused steps had used up the three acts in a row; b5a7424.
- Left to others: #171 (the infection test of a wound that How Did That Miss? undid), #169 (a late reroll), #173.

**Again on 2026-12-30** (nights 2026-12-30_0928 and 2026-12-30_2128, seven fights, 218 acts, both with the two mends in):

- The defence popup: 9 of 9 choices went through. None named the skill, so the mend for "Melee (Basic)" is proved by its node test alone.
- Pauses: no player waited more than a minute after a step or a target, also not after two refused steps (09:36:48, 09:37:01).
- "End my turn": 14 of 14 on the player's own turn. Four more were refused rightly: before the tracker was on, on a goblin's turn, and
  twice after the fight.
- Die Another Day was chosen once (09:36:22), 37 seconds after the tracker had gone off, and the run ended there: still check 3 alone.
