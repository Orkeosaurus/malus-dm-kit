# The second practice night's slips (#194 to #204)

Written 2026-12-31 in the cloud on Dustin's "start the things that havent been started" (thread "Fix what the second practice
night broke"), on branch `claude/project-thread-r6xktb`. The issues are the spec: each holds what was seen, the code's reason and
what is wanted. This page holds the causes found since, the readings the issues left open, what is touched, and the PC step.
Dustin placed the build at the END of the queue (12-30 10:01 PM ET). **LIVE, PASSED on the PC 2027-01-01 4:12 AM ET** (his card 2:59 AM ET,
"Yes, at its turn in the line"): see "What the PC showed" at the end.

**Goal.** Nothing the second practice night showed goes wrong again: no turn fails or is passed over, a Blast and an Oops! do what
the book says, a fighter gets one Action a Round, the DM never tells what is no longer so, and the next practice night's
fights run to their end.

## What it does

| Issue | Now |
| --- | --- |
| #194 a card that cannot be read | Every card is read through one guarded reader. A card the system can no longer build again (its weapon is gone) counts as a roll of that turn and stops nothing |
| #195 Dual Wielder | A PC's first strike that opened a second one keeps the turn: code does not move the tracker on, the DM's line says the second strike is still to come, and a foe's attack does not step past it. It ends when the strike is made or the player ends the turn |
| #196 Blast on a foe that falls | Who a Blast, a scatter and an area reach is measured from where the tokens stand (the saved place), never from where this window has them drawn |
| #197 melee from any distance | A foe's melee attack at a target out of reach is refused: how far off, and how far the foe can still move this Turn |
| #198 the Oops! table | The Core module's own table has its first three rows in the wrong order (read in the world 2026-12-31). Code goes by the number rolled and Core p. 160. The world's table is put right by a world change file |
| #199 what an Oops! costs later | Code keeps it on the fighter and applies it when due: acts last next Round, -10 to the next Action, no Move, no Action. The DM and the player are told when it falls due |
| #200 a second attack in one Turn | Stopped before the dice; the player reads why, the DM is told. (Dustin, card 2026-12-31 1:32 AM ET: "Stop it before the dice") |
| #201 the DM speaks before the news | A roll the DM asked several players for waits a few seconds for the others. A reply that was overtaken (an asked roll, a reroll or "Combat started" came in while it was written) is not shown: the news has the DM's next turn, with a line that says so. After its own `> Combat: start` the rest of the reply waits a moment for the fight to be there |
| #202 working notes | `working_notes.py` knows the sentences of that night |
| #203 nine small slips | See below |
| #204 the practice night | See below |

### #203
1. Foes stand where they were asked to: `cast` takes `{near: "<token>", yards: 8, side?}`, on open ground that far from the token, in its
   sight and with nothing between; the answer says OUT OF SIGHT of any other spot no player's character can see. (Why the goblins stood
   behind a wall is not proved: the DM's Scene Maker calls are not in the transcript, but no form for "so far off, in sight" existed.)
2. `> Combat: start Goblin` takes "Goblin" and "Goblin 2" (and `add`). A name with a number still means that one alone.
3. A shot at nobody whose turn ends is told to its player and the DM: it came to nothing (and that it was a misfire or a Fumble).
4. A failed double on any defence in a fight is a Fumble with its Oops! (Core p. 160), Dodge included (the system marks only a weapon's).
5. A foe's "> Attack:" before its turn: when all before it are done (an Action made, a Move made, down, Unconscious, Surprised, a PC's turn that is
   over or whose player is away; a PC awake at 0 Wounds still has their turn) the tracker goes on to it; otherwise it is refused, naming whose turn comes first. `, extra`, `, free` and `, second strike` are let through.
6. "Bleeding" in the DM's prose with no such Condition: the attacks look-up already says a Condition is named only when it is
   there. Code cannot tell a colourful word from a Condition, so nothing is built (known limit).
7. The Rule Zero check leaves a rule's words alone: "acting last", "goes last", "loses the next Action" are what a table gave.
8. One Blast told twice: the second telling came with the wake for the next foe's turn. The line of a turn now says that what came before it
   is told already.
9. A PC whose player is not in the game takes no Blast, as they take no part in the fight. The DM is told who was spared.

### #204
1. A night's cap is shared out: a fight of the night begins only with turns enough left to end it, and a fight scenario runs to its end.
2. What is open when a run ends (a held blow, an owed defence, a second strike, a roll at nobody) is let go before the next run begins.
3. A run's reset sets every PC's Advantage to 0.
4. A stand-in who may spend Fortune is asked at once, ahead of any other wait.
5. A stand-in is offered only the buttons of its own character's cards.
6. `key()` keeps a number at a name's end; `own-roll` takes a roll the DM asked for in the reply that ran beside it as asked.

## Readings taken

- **#198.** The roll is right and the table's rows are not, so the number decides. The world's table is corrected too, since the
  DM or a player can roll on it by hand; a new import of the Core module would bring the fault back, and code would still be right.
- **#199.** "Your next Action" and "your next Move" are the next ones the fighter would have: this Round's if it is still to come,
  else the next Round's. "Next Round" is the next Round. Acting last changes the order for that one Round only. Losing a Wound,
  the weapon's Damage, the Torn Muscle and hitting an ally stay as they are: told at once, played by the DM.
- **#200.** What gives a second attack: a Deathblow, Dual Wielder's second strike, Frenzy, a free attack, Furious Assault, a reroll
  of the same attack. Outside a fight nothing is stopped.
- **#201.** Only what the reply could be wrong about counts: a roll one of its open tests asked for, a reroll of one, its own fight's start.
  A fight's ordinary blows never hold a reply back. A reply is held back once; the next one is shown whatever comes.
- **#203.9.** "An away player's character takes no part" is Dustin's rule for fights since the pre-flight; this puts Blasts under it.
  A PC played from the Gamemaster window, or one the DM added to the fight, is hit as ever.

## Build notes, and what stays as it is

- **#194.** `log.js` and `practice.js` read cards too; both were looked at and already guard it.
- **#196.** In a covered window Foundry draws a token late: `td.x` is where it is drawn, `_source.x` where it stands. The Blast's
  point came from one and its people from the other. That this is what happened that night is inferred from the code, not seen: the
  PC test throws a Bomb at a foe who falls and prints each token's saved and drawn place and height, before and after.
- **#197.** Measured for the DM's lines. A player's own attack from the sheet at a foe out of reach is not checked. An attack `, over` a wall or a
  table is let through when the DM writes the word.
- **#198, #199.** Kept by code: acting last, -10, the lost Move, the lost Action. The -10 goes on an attack only (a spell or another Test is
  the DM's), and for a moment at the Round's start the tracker can show the old order.
- **#195, #200.** Not stopped before the dice: a trait rolled as an attack, a spell after an attack, a Dual Wield press after a miss. With Frenzy
  on the sheet a melee attack is let through, since code does not know whether it applies. The hidden Claude login is
  exempt (its build tests roll many attacks in one Round) unless `MalusFight.stopHere` is set.
- **With one more strike (#179), on main since 12-31 3:30 AM ET.** It cured #195 too: its words on the DM's line are the ones kept, and this
  build's hold on the turn stays beside them, for a Furious Assault as well: a foe's early attack or `> Combat: next` does not step past
  either one. A Furious Assault goes by its button or the DM's line, where it is paid for, so a second attack from the sheet by one
  who has the talent is now stopped before the dice and points at that button. A Move lost to an Oops! cannot pay for one.
- **With summoning (#176), on main since 12-31 5:10 AM ET.** A spell's creatures share one turn, so #203 5 reads them together: a DM's line for
  "the Skeletons of <caster>" before their turn is refused like one foe's, and their turn is done once one of them has acted or none of them can.
  A creature lent to a player is waited for like a player's character; a swarm's turn is code's, and the DM is told to wait for it, not to
  play it. An Oops! that costs one of a group its Action or Move costs that one alone; "acts last" is left to the DM there, since it has
  no turn of its own to put last.
- **With creatures and guns (#178 Build 2), merged in 01-01.** A Breath and a Vomit go as far as their own rule says and a Tongue as far as the
  yards behind its name, so #197 leaves those to them; a Bite and a Tail need their target in reach. What is paid for beside the Action (a Breath, a
  Bite, a Furious Assault) does not take the -10 of an Oops!: that is the next Action's. A player's Whirlwind of Death counts as their
  Action from its roll, and the turn stays theirs until the DM has picked who opposes it. A character whose player is away is left out of a Breath, a
  Vomit and a spreading shot too (#203 9), and the DM is told. A practice night lets go of an open pick and an open line as well (#204).
- **#203 3.** The roll's Fumble is named to the DM, and no Oops! or misfire is rolled for it.
- **#203 9.** Only a thrown or shot Blast. An area spell asks nobody who is away (#178).

## What it touches

In the narrator module: `fight-*.js` (new `fight-oops.js`), `fight.js`, new `oops-engine.js`, `blows-engine.js`, `two-weapon-engine.js`, `hands*.js`, `combat.js`,
`npc.js`, `npc-rules.js`, `move-limit*.js`, `turn-check.js`, `magic.js`, `magic-pc.js`, `area.js`, `area-ops.js`, `hand.js`, `nemesis.js`, `panel.js` and `practice*.js`. The Scene Maker (`placement.js`,
`scene-maker.js`, `sandbox.js`). The bridge: new `overtaken.py` and `bridge_overtaken.py`, `bridge.py` and its `reader`, `rolls`, `say`, `turns` and `practice` parts, `gather.py`,
`roll_desk.py`, `tracker.py`, `working_notes.py`, `rule_zero.py`, `practice.py`, `practice_checks.py`. `dm-kit/practice/`; one line of the guide (changed, none added) and
`guide/maps/cast.md`. The branches `cfm96h` (rules slips) and `9hf7gd` (one more strike) and #178 Build 2 change
several of the same `fight-*.js`: whoever comes second settles it. `BUILD` of `fight.js` conflicts each time: keep both halves.

## Out of scope

Area spells, Breath and Howl (#178), Furious Assault and Rune of Fury by code (#179), the rules audit's slips (branch `cfm96h`), how
long a held hit waits, who tells what in a fight.

## How to check it worked

**In the cloud:** the checks of the repo's CLAUDE.md. The night's own cards and lines are the tests' cases.

**The PC step** (after Dustin's yes and in its turn; about an hour, Foundry open, no player in, nobody needed at the PC):

1. Take the push in, deploy, `reload-gm.mjs --if-stale` (docs/agents/pc-step.md, steps 1 to 3); restart the bridge
   (`node dm-kit/build-test/resume-rule/restart-bridge.mjs`), since its Python changed.
2. `node tools/world-change.mjs run world-changes/2026-12-31-second-night-slips-oops-table.json` (it takes its own backup): the Oops! table's rows.
3. `node dm-kit/build-test/second-night/test-second-night.mjs`: all of it passes. One part again: `--only <part>`.
4. What is shared still holds: `node dm-kit/build-test/fight-rules/test-fight-rules.mjs --only to`,
   `node dm-kit/build-test/fight-slips/test-fight-slips.mjs`, `node dm-kit/build-test/die-another-day/test-die-another-day.mjs`,
   `node dm-kit/build-test/blows/test-blows.mjs`, `node dm-kit/build-test/fight-rules/test-one-more-strike.mjs` (15 minutes; #179, which this build meets),
   `node dm-kit/build-test/magic/test-summoning.mjs --only 1,6,2` (#176's fights: an NPC's group, a swarm, a player's own creatures),
   `node dm-kit/build-test/fight-rules/test-area-attacks.mjs` (#178 Build 2).
5. `python -m unittest discover -s dm-kit/panel -p "test_*.py"`.

The practice nights' transcript of 2026-12-30 that `test_working_notes.py` reads is in the repo with it (no book text).

**Owed to a practice night** (his yes for it is a question of its own; five fights of 30 turns need `--cap 150`): #201, #202, #204, and whether a fight that
runs to its end shows an Oops! kept into the next Round.

## What the PC showed (2027-01-01, ac3c722; the test scripts as of 7dab1d9)

- The build's own test passes: six of its ten parts in the first run, the other four in the second. The world's Oops! table has its rows by the
  book's numbers. No game file had to be mended.
- The eight Foundry tests beside it pass (`test-fight.mjs` was added to the list above), and the panel's 2,591 Python tests.
- Eleven checks failed at first, all through the tests. Five were this test's own set-up: a third weapon in a copy's hands, which the system
  refuses, and a foe left Engaged by the part before, whom code then takes for a sheet attack at no target. Six came from two tests that
  still expected the old behaviour: a foe that strikes out of turn (`test-die-another-day.mjs`, now refused by #203 5), and a second copy
  nobody plays inside a Breath (`test-area-attacks.mjs`, now left out by #203 9 unless it is on the tracker).
- **#196 is right but its cause is still not seen.** The Bomb killed the Bandit and caught the Thug beside it, and spared the copy whose player was
  away. Each token's drawn place was its saved one before and after, so the covered window of that night was not recreated. The issue
  stays open for the next practice night, with #201, #202 and #204.

## After the third practice night (2027-01-01)

Played on his card 4:37 AM ET; what it showed is in `practice-fight-night.md`, "The third night". #196 is closed. What was left of #201, #202 and #204
and the three new issues #209 to #211 are one more build, LIVE since 2027-01-01 (main f341f94; "What the PC showed" at the end).

| Issue | What went wrong | As built |
| --- | --- | --- |
| #201 | A reply told the result of a roll that had just been rerolled | `overtaken.py`: such a reply is held back when it names the one who rolled and tells an outcome |
| #201 | The guard hid the DM's correction because its own fight had begun | A reply that answers an asked roll passes, unless it starts the fight again |
| #201 | A player was asked for his turn just after his attack | A reply that asks a fighter for their turn is held back when their attack came in meanwhile |
| #202 | "The table waits for the result" | Fortune on a roll of a blow already opposed is the engine's to tell (`fight-attack.js` rerolledSide), so the DM gets no turn; the sentence is cut wherever it stands (`working_notes.py`) |
| #204 | The Dual Wield button, for the stand-ins | The attacker in the result card's own test says whose button it is (`practice.js` mineCard) |
| #204 | The judge reads no whispers | A stand-in's whisper and the DM's private answer stand in its text, marked PRIVATE (`practice.py` private_lines) |
| #204 | Two checks that fail for nothing | The order put anew at a Round's start is no passed turn (`practice_checks.py`); the Run check measures from the saved place (`fight-night.mjs`) |
| #209 | A Charm Test for a parley became the defence of a waiting blow | New `fight-aside.js`: while an attack waits on somebody, only a weapon, Melee, Dodge, or Ride, Drive, Sail or Row rolled unasked, answers it. Any other roll goes past it and the blow waits on. "as a defence" in the DM's `> Test for` line lets another Skill oppose it (Core p. 159: the GM's word) |
| #209 | The DM could not take a waiting blow back | `> Attack: <foe> on <PC>, called off` ends it: nobody is struck, no button is left, and a run that waited for it stops and names its unplayed lines. The DM hears of the line when the blow begins to wait |
| #210 | "Next: Lambert's turn" while the tracker waited for Gundrik's player | "It is still Gundrik's turn, until their player ends it; after it comes Lambert." (`rounds-engine.js` turnWords; fight, spell and summoning lines). "Next" stays where the tracker goes on: a foe's turn, and a player's blow that code tells itself |
| #210 | "Next" named one who acts last in the next Round | The next Round's order counts (`oops-engine.js` nextRoundFirst), on the DM's tracker line too (`turn-check.js`) |
| #211 1 | A Round's end told the next Round's first blow | The fight engine says when its harm begins and ends; the Round's line is made without it (`round-end.js` harmed, `round-end-engine.js` without) |
| #211 2 | `dead` or Prone stood twice | Code waits 0.8 seconds after a Critical Wound for the Conditions it brings, and puts on only what is missing (`fight-harm.js` putOnce) |
| #211 3 | "The shot whines past" for a punch | `guide/fights/blow-lines.md`: name no weapon of a PC's |
| #211 4 | A Torn Muscle from an Oops! cost a Wound | The words "Wounds it costs" go only with the two results that cost some |
| #211 5 | Surprised put on for a Perception roll nobody opposed | `guide/fights/surprise.md`: only the losers of the Opposed Test; a roll with no Stealth against it settles nothing |

**Readings taken.** Unasked Charm, Intimidate or Leadership from the sheet is no defence by itself: the DM's word makes it one. A test the book itself asks for
(an Endurance Test owed) never answers a blow. `called off` is for a blow that waits for a defence, never for one already rolled.
Not covered: a Condition a spell gives (no damage) in the seconds of a Round's end may still be told with it.

**The PC step** (on Dustin's own yes, at the end of the PC line; about 30 minutes, a guess, Foundry open at the login page, nobody in the game):

1. Take the push in, deploy, `reload-gm.mjs --if-stale` (docs/agents/pc-step.md); both sound switches off if they are on; restart the bridge
   (`node dm-kit/build-test/resume-rule/restart-bridge.mjs`), since its Python changed.
2. `node dm-kit/build-test/third-night/test-third-night.mjs`: all of it passes. One part again: `--only <part>`.
3. What is shared still holds: `node dm-kit/build-test/second-night/test-second-night.mjs`, `node dm-kit/build-test/blows/test-blows.mjs`,
   `node dm-kit/build-test/magic/test-summoning.mjs --only 1,6,2`, `node dm-kit/build-test/round-end/test-round-end.mjs`.
4. `python -m unittest discover -s dm-kit/panel -p "test_*.py"`; the sound switches on again when it is the line's last test.

**Owed to a practice night** (a question of its own): #201, #202 with the DM in the loop, and the stand-ins' Dual Wield button.

**What the PC showed (2027-01-01 from 7:40 to 8:07 PM ET, on his card "Yes, at its turn in the line"): PASSED.** Main f341f94; no game file had to be mended.

- The build's own test passes whole. One check failed at first through a slip in the test itself (3f243ac).
- Beside it: second-night 46 of 46, blows 77, summoning (1, 6, 2) 40, Die Another Day 38, the Round's end 34, and the panel's 2,640 Python tests.
- Two checks of the Round's end test failed at first: it let a fighter strike from 4 yards off, which #197 refuses since 2026-12-31. Its tokens are put
  side by side now, walls or not (24373ce).
- `test_chat_story.py` deleted the live bridge's `state.json` and `state-tutorial.json` whenever the Python tests ran from the live kit. Mended (24373ce).
  The campaign's file was gone on the PC (no campaign has started, so nothing is lost); the sandbox's was written again by the bridge.
  The tests still count turns into a guided tutorial that is under way: #213, filed, not placed.
- Closed: #209, #210, #211. #201, #202 and #204 stay open for a practice night.
