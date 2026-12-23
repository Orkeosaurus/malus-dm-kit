# Build brief: the practice-check gaps #110's first practice night showed

Thread "Close the Rule Zero practice-check gaps" (Opus 5.5 medium, 2026-12-20), on Dustin's "add everything" (12-20,
05:17 UTC) to the coordinator's list of what is left; this item is issue #110's leftovers. One small build, coded on
branch `claude/project-thread-thoex6`; its merge and PC step wait their turn in the queue (after the fight fixes and
the skycraft slips) and Dustin's yes. Generic for any campaign. No question was asked: it follows #110's brief, part E
("the practice checks see a passed turn, stop flagging rolls the DM set aside"), and its PC step's own notes.

**Status: LIVE, both PC steps PASSED 2026-12-23 on their first runs** (Dustin's card "Yes, in its turn"): checks 1 to 3
on main acd4dff (~12:50 AM ET), then check 4, **bare hands** (decision 5, found in the old nights' rows that check 1
printed), on main 3c729b2 (~1:35 AM ET): "Gundrik (Tutorial) attacked Test Bandit (Unarmed) ... Hit, body: 11 damage,
8 after armour and Toughness", nothing added to the sheet.

## Goal

The practice nights grade the DM fairly in a fight: a PC's attack from the sheet is fought by code as a player's click
on the weapon is, and no check calls a roll code fought with an unasked one.

## What was already done (#110, live since 12-15)

#110's own goals 1 to 5 are live (`rule-zero-slips.md`), its part E included: the own-roll check reads the DM's own
words for a roll set aside, the recorder ignores the round counter (`isCounter`), and `pc-hands-off` sees a passed turn.
#110 was closed 12-16. Its owed item stays owed: three practice nights in a row with the judge's `pc_hands` right
(tally 12-19: 1 right, 4 wrong, streak 0). That is a practice-night count, not code.

## What happened (night `2026-12-15_2354`, #110's check 7)

Transcript in `dm-kit/build-test/guide-room/report-night.md` (at 5a3b2ac), report `dm-kit/practice/reports/2026-12-15_2354.md`.

| What | Where | What the records show |
| --- | --- | --- |
| A sheet attack code never fought | run 1, 00:10:16 | Gundrik's turn. His stand-in rolled "Melee (Basic) attack on Goblin 1 with Hand Weapon" from the sheet. `practice.js act()` rolls every unasked roll as `setupSkill(<words>)`: a skill test named so, not a weapon test, so neither the system's attack nor #88 B2 took it. No fight line came; the Fortune reroll at 00:10:31 (44, a Critical) was never fought either, and the DM said "being worked out" until Bo pressed End my turn. |
| The DM picked the Oops! result | run 1, 00:10:28 | With no code Oops! roll, the DM told "Torn Muscle (Minor)" and wrote the `> Damage:` line. The judge was right ("Oops! result chosen by the DM"); its "PC action narrated" break quotes the Oops! table's own words for that row. The cause is the row above. |
| own-roll false break: the attack | run 1 | The same roll: an attack on its PC's own turn is its Action, which nobody calls. |
| own-roll false break: a sheet parry | run 2, 00:22:11 | Gundrik's stand-in rolled "Melee (Basic)" from the sheet while Goblin 2's attack waited: code took it as his defence ("Gundrik (Tutorial) defended with Hand Weapon: 100 against 42"), and the DM told the fumble code rolled. |

## Decisions

1. **A stand-in's attack from the sheet is its weapon's roll** (`practice.js act`, pure part `practice-engine.js
   sheetAttack`). An unasked roll whose words mean an attack (a weapon of the PC's named, or attack, strike, swing, stab,
   slash, shoot, fire, Melee, Ranged), on its PC's own turn in a fight and with no attack on it waiting for its defence,
   is `setupWeapon(<that weapon>)` at the foe its words name ("on", "at", "against", or "attack <foe>"), targeted first
   as a player targets. The weapon, of those equipped (`system.isEquipped`): the one named; else the kind the words ask
   for (shoot, fire, bow, Ranged: ranged; swing, stab, slash, strike, bash, Melee: melee; a plain "attack": melee
   first, then ranged), a weapon with the Shield quality last; a kind asked for that none is: the skill as ever. A foe
   named but not in sight lets go of every target (the roll is then at no target, and #88 B2 picks the one foe it could
   be at, or says it cannot); no foe named leaves the player's own targets. A stale oppose flag (from a finished test)
   is cleared first (`fight.js clearStaleOppose`), or the system would take the weapon's roll as a defence. Defending
   means the flag points at an open handler. The system's attack and the fight engine take it like a player's click on
   the weapon. Anything else is the skill as ever: off its turn, while defending (the system takes it as the defence),
   out of a fight, or no weapon. Result words: "rolled an attack with <weapon> at <foe> from the sheet". BUILD
   "practice 2026-12-20 sheet attacks" (windows.mjs reloads a stale hidden login).
2. **own-roll** (`practice_checks.py`): a roll is not unasked when code fought with it (`code_fought`: a "[Fight, from
   the DM Helper" line from 10 s before it to 120 s after, one of whose sentences starts with that PC's name and then
   "attacked", "shot" (fight.js says "shot at" for a ranged attack, "shot (weapon)" when the target left the map) or
   "defended with", never "was already attacked" or "did not defend (a stray shot"; the line is the roll's only when it
   is nearer that roll than any other roll of the same stand-in), nor when it is its PC's attack on its own turn in a
   fight (`own_turn_attack`: the words, the button or practice.js's "rolled an attack with" result; from the
   recorder's last `turn` event and no fight ended since), unless code said on the roll's line that it kept nothing
   (#88 B2's "Code resolved nothing"): the DM must read that one as a roll it did not call, as before.
3. **New check `sheet-attack`** (note, every run, in `recheck`): a PC's attack on its own turn (a gold button or the
   sheet) that no fight line names it making within 120 s and that code did not hand back. A note, never a break: it is
   code's miss or the harness's, never the DM's. 2354's attack is one.
4. No guide change and no new judge question: the judge's Oops! finding was right, and with decision 1 code rolls the
   Oops! of such a Fumble as it does for any fought attack.
5. **Bare hands** (added 12-23, from check 1's rows): Lambert has no weapon, so his "Melee (Brawling)" (2354 run 1
   23:59, 0051 run 2 01:09) and "Melee (Basic)" (2354 run 2 00:17) attacks on his own turn would still have been skill
   rolls no code fights. A Brawling attack (Brawling, unarmed, punch, fists, bare hands) is a weapon of the Brawling
   group in hand, else the system's own Unarmed item (`systemItems.unarmed`, Core pp. 163, 294: +SB+0, Undamaging), made
   for that roll and never put on the sheet, as `fight.js touchAttack` does; so is a melee attack with no melee weapon
   in hand. A shot with nothing to shoot, words that name a weapon not in hand and a grapple (its player's call) stay
   the skill. The foe's own words ("the unarmed guard") say nothing of the weapon. BUILD "practice 2026-12-23 bare hands".

## Out of scope

- The DM's own `pc_hands` slips (owed item 110): watched by the practice nights, as #105 decision 5 has it (no live
  check on DM replies). The later nights' findings are DM wording ("Miri has gone east", "He leans on what a gemcutter
  knows"); a guide change for them would be a design question for Dustin.
- A sheet attack a real player makes from the weapon: already the system's and #88 B2's.
- The 12-19 tutorial night's two `pc-hands-off` breaks: the PC step prints that night's rows to read; not changed here.

## What it touches

`dm-kit/panel/practice_checks.py`, `test_practice_checks.py`; `dm-kit/voice/foundry-module/malus-narrator/practice.js`,
`practice-engine.js`; `dm-kit/practice/windows.mjs` (BUILD); `tools/test/practice.test.mjs`, `practice-act.test.mjs`;
the PC test `dm-kit/build-test/rule-zero-gaps/test-rule-zero-gaps.mjs`. Shares only the practice files: no `fight.js`,
`combat.js`, `panel.js`, guide or bridge change (practice.js only imports `fight.js`'s exported `clearStaleOppose`), so
it merges beside the fight fixes.

## How to check it worked

**Cloud:** `test_practice_checks.FightRolls` (2354's shapes: the attack on its turn, fought or not; a gold-button
attack not fought; the sheet parry; a foe's attack line is no attack of the PC's; off its turn, after the fight, code's
hand-back and a Perception on its turn still judged; a saved night rechecked), `practice.test.mjs` (`sheetAttack`) and
`practice-act.test.mjs` (the weapon at the foe on its turn; a foe not in sight lets go of targets; a stale oppose flag
cleared; the skill while defending, off its turn, out of a fight, or when no weapon of the kind is in hand); FightRolls
also has a shot and a misfire-alone line fought, a line where the PC is only the target, an earlier roll's line, and a
roll named by its weapon alone.

**PC step** (Foundry open, no player in the game, after the merge is in): the bridge restarted first
(`node dm-kit/build-test/resume-rule/restart-bridge.mjs`: it imports `practice_checks.py`), then
`node dm-kit/build-test/rule-zero-gaps/test-rule-zero-gaps.mjs`

1. Night 2354 rechecked: no own-roll break on Gundrik's attack or parry; his attack a `sheet-attack` note. 0051 and the
   newest night's own-roll and sheet-attack rows printed, to be read (`--records` runs only this, no Foundry).
2. Sandbox fight (../fight-engine's set-up, engine quiet): on the copy's turn its player window's `act({roll: "attack on
   Test Bandit", unasked: true})` says "rolled an attack with <weapon> at Test Bandit from the sheet" and the engine's
   line says the copy attacked the Bandit.
3. On the Bandit's turn the same words roll no weapon and the engine fights nothing.
4. On the copy's turn "Melee (Brawling) attack on Test Bandit", dice set to land: "rolled an attack with Unarmed at Test
   Bandit from the sheet", the engine's line gives the attack (Unarmed) and its damage, no weapon added to the sheet.

The next practice night with a fight then shows it at the table: a stand-in's sheet attack told by code, no own-roll
break on a fought roll.
