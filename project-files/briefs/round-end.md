# Brief: the round end, done by code

**Ready to build (2026-11-26).** Dustin answered both rounds as recommended ("ok" to round 1's eight,
"recc" to round 2's three). Spec issue: #75.

Design thread "Fix round-end and NPC card handling" (2026-11-25), tickets #68 and #66 on map #60
("let the system do every rule it can"). Two builds, in order. Build 1 makes the round end work in a
fight. Build 2 is the round counter outside a fight. Each is a build of its own (rule 9), with its own
PC step.

Words as in `CONTEXT.md`, "Who does the rules": **the system**, **our code**, **by hand**, **round
counter**, and two new ones this brief adds there: **round-end pass** and **table GM / active GM**.

## Goal

At the end of every round, in a fight or on the round counter, each rule the book hangs on a round's
end happens once and by the book, with nobody pressing anything for an NPC. Bleeding, Poisoned and
Ablaze bite. NPC tests are rolled in the open. A player character loses what the rule takes and its
player rolls its own tests. Advantage moves once. After the last enemy drops, whatever still ticks
keeps ticking.

Today none of that holds (`project-files/research/foundry-automation/round-end-trial.md`, #67): the
system's cards and NPC test windows open in the hidden Claude login, a card does nothing until
pressed, one unanswered NPC window holds back every card after it, and Advantage moves twice.

## What the books say

Core Rulebook, printed pages (the long form is the first comment on #66).

- **A round** is "a few seconds, the GM can decide exactly how long" (p156). Rules that say "at the
  end of the Round" happen when all have acted. Rounds may be used outside combat (p156 sidebar).
- **At a round's end** (p167-169): Ablaze 1d10 Wounds less Toughness Bonus and the lowest Armour,
  minimum 1, +1 per extra Ablaze. Bleeding 1 Wound; at 0 Wounds Unconscious, then a 10% chance of
  death per Bleeding each round, a double removing one. Poisoned 1 Wound, and an Endurance Test may
  remove one, plus one per SL. Stunned: a Challenging Endurance Test may remove one, plus one per
  SL. Broken: if not Engaged, a Cool Test may remove one, its Difficulty by the circumstances.
  Blinded and Deafened: one off at the end of every other round. When the last Bleeding, Broken,
  Poisoned or Stunned goes: Fatigued.
- **Up in Arms Bleeding** (p80, on at this table): at 0 Wounds an Endurance Test each round, or fall
  Unconscious.
- **Fear** (p190): an Extended Cool Test, continued at the end of every round.
- **Advantage** (p164): the winner of an Opposed Test +1; "If you lose an Opposed Test during combat,
  suffer any Conditions or lose any Wounds, you lose all Advantage"; lose 1 at a round's end if you
  gained none; all lost when the combat ends.

## What is already there (so nothing is built twice)

- **The system's own round end** (`system-outside-attacks.md`, "What a round or turn change runs").
  On a forward round change it runs every combatant's `endRound` scripts in their owner's window
  (Stunned and a real Fear open their test window there), then in the active GM's window posts one
  card per Bleeding, Poisoned and Ablaze combatant and counts Blinded and Deafened down, then runs
  `startRound` scripts. A card's Apply does the whole rule: the Wound loss, Unconscious at 0 Wounds,
  the Up in Arms test, the death roll. This brief presses and answers. It does not redo the rules.
- **The hidden Claude login is the active GM and the first GM in the user list** whenever Malus runs
  (`world-settings-and-scripts.md`, section 5), so both the cards and every NPC's windows open there.
- **`malus-narrator/fight.js`** runs in the table GM's window: attacks, `> Damage:` lines, Advantage
  for attacks and the round-end loss (`advantageMoves`, `decayAtRoundEnd`, `onCombatUpdate`), Critical
  Wounds. `putCrit` already answers an NPC's test window by code (a `renderApplicationV2` watcher
  that submits the form as it stands) and sends a PC's to its player's window over the module socket
  (`fightCrit`, `critAsk`). The round end reuses both patterns.
- **`malus-narrator/combat.js`**: the DM's `> Combat:` lines, the turn banner and cards.
- **Do lines** (`panel/do_lines.py`, `malus-narrator/do.js`, `dm-kit/hand/do.json`, brief
  `do-lines.md`): a `> Do:` line is run by code and its `ok: <fact>` answer rides on the DM's next
  prompt. `> Do: condition`, `sheet` and `xp` exist.
- **The trial's scripts** (`dm-kit/build-test/foundry-automation/round-end-trial.mjs`, `lib.mjs`):
  how to press a card by code (the message's own `onChatAction` with the card's `conditionScript`
  action and its combatant and Condition ids), how to make an encounter the viewed one, how to make
  a real Fear, how to answer a test window. Start from them.
- **The round counter is decided** (#66, eight answers, copied under Decisions).

## Decisions

### Dustin's answers, round 1 (asked 2026-11-25; "ok" to all eight as recommended, 2026-11-26)

1. **NPC cards.** Our code presses an NPC's Bleeding, Poisoned and Ablaze card by itself, the moment
   it appears. The card stays in chat and shows what was lost.
2. **NPC tests at a round's end.** Our code rolls them at once, dice open in chat, and no window
   stays open: Stunned, the Fear retest, Poisoned's Endurance Test, a creature's own round-end rule.
   An NPC always takes a test the rules allow it. The DM is not asked.
3. **A PC's card.** The loss is not a choice, so our code applies it for PCs too, as it does for a
   hit in a fight. Every test stays the player's own, in their own window: Stunned, Fear, the Up in
   Arms Bleeding test.
4. **A player's unanswered test window.** The round never waits for it. Still open at the next
   round's end, it is closed as "did not try" and the new one opens, so one at most is open. For a
   PC whose player has left the game: the losses apply, no test is rolled, the DM is told.
5. **Advantage.** GM Toolkit's six Advantage settings go off. `fight.js` takes over the one rule
   only GM Toolkit did: a Condition gained in a fight loses all Advantage.
6. **The four bugs.** XP only by the `> Do: xp` line, never the card. Our code removes the system's
   Fear reminder. Our code fills in the missing round mark on Blinded and Deafened. A token-placed
   script running twice is left alone and noted.
7. **The stray encounter** (id `CQNrPg92hiP4t6fl`: no scene, no combatants, never started) is
   deleted in the PC step, after a world backup. This is Dustin's word for this one document; the
   rule that builds bin and never delete stands.
8. **The cut.** One brief, two builds. The four diseases that never start are #72's.

### Dustin's answers, round 2 (2026-11-26, "recc" to all three)

9. **Effects timed in rounds.** A timed effect alone does not open the round counter: it already runs
   out by the game clock outside a fight (#67). It shows on the counter's banner when the counter is
   open for another reason. This amends answer 1 of #66 below.
10. **Tests the system never asks for.** A Poisoned PC gets the Endurance roll from our code each
    round, in the player's own window; rolling it is the player's choice, and a pass takes the
    Condition off. Broken's Cool Test stays the DM's to call, with a reminder of who may try.
11. **The queue.** Build 1 goes next, ahead of Haiku rolls Build 2 (#54) and Do lines Build 2 (#56).
    Build 2 follows right after Build 1.

### The round counter, as decided in #66 (2026-11-25, "all rec"; don't re-ask)

1. It runs whenever a rule counts rounds outside a fight: ticking Conditions, Fear and Terror,
   someone bleeding out, a test against the clock. A tense talk with nothing ticking stays plain
   story. (#66 also listed spells timed in rounds; answer 9 above took them out.)
2. Our code opens it when something that ticks lands on someone outside a fight; the DM opens it
   with a line for the rest. It closes by itself once nothing ticks, unless the DM opened it; then
   the DM closes it.
3. Only the DM moves rounds, with a line, one or several at a time.
4. Moving game time by minutes or hours while something still ticks is refused, with a line naming
   what ticks.
5. Players see a quiet "Round N" banner naming what ticks. No initiative order, no turn cards, no
   narrator calling turns.
6. Not a fight: no initiative, no turn order, no Advantage, the fight engine stays off.
7. A fight that breaks out takes the same counter over: initiative is rolled and the round count
   carries on.
8. On it: the PCs in the game on that scene, plus any NPC with something ticking; anyone else by a
   DM line.

## How it works

### Build 1: the round end in a fight

**Two windows, two jobs.** *Table GM* is what our code has always meant: the first active GM not
named Claude, else the active GM. *Active GM* is Foundry's `game.users.activeGM`, which the system
uses; with both logins in it is the hidden Claude login. The round-end pass runs where the system
puts its work, so it follows the active GM, and it must work the same in Dustin's Gamemaster window
when the hidden login is out. Nothing in it names a login.

**A pure engine, tested with node.** `round-end-engine.js` in the narrator module: from plain data
(the combatants, their Conditions and counts, who is a PC, whose player is in, what a card or a
window is for) it answers what to press, what to roll, what to close and the facts line. Foundry
calls stay in `round-end.js`. New files take their timers from `clock.js` (#52).

**The pass, in order.** It starts when a started encounter's round goes up.

1. *Windows.* While the pass runs, a test window that opens in a GM window for a combatant of this
   encounter is handled at once:
   - an NPC's: submitted as it stands, the roll public. This is the Stunned test, a real Fear's
     retest, the Up in Arms test inside a Bleeding card, and any `endRound` script on a creature
     (twelve world actors carry one, #64).
   - a PC's whose player is not in the game: closed unrolled, and noted for the facts line.
   The watcher is armed by the round change and by each card press, and stands down after 10 seconds
   with no new window or when the tracker moves again. `fight.js`'s crit watcher and this one must
   not both submit the same window: one shared "taken" set.
2. *Cards.* In the active GM's window, each Bleeding, Poisoned and Ablaze card the system posts for
   this round is pressed in the order posted, one at a time, each awaited:
   - first make the card's encounter the viewed one in the pressing window (the button and the
     round mark both read the viewed encounter, #67);
   - an NPC's card, and a PC's whose player is out: pressed here;
   - a PC's whose player is in: pressed in that player's window, asked over the module socket as
     `putCrit` asks, so the Wound loss runs there and any test the card opens (Up in Arms Bleeding
     at 0 Wounds) is the player's own. No answer in 3 seconds (a window not reloaded since the
     push): pressed here.
   A card not pressed after 15 seconds is named in the facts line; nothing retries for ever.
3. *What the system never asks for.*
   - An NPC's Poisoned: after its card, our code rolls its Endurance Test (Challenging, public) and
     on a pass takes off 1 + SL Poisoned with the system's own `removeCondition`.
   - A PC's Poisoned, player in the game: after its card, that player's window opens the Endurance
     Test for their PC (Challenging, the title marked "Poisoned"), the way the system opens Stunned's
     there. Rolled and passed, 1 + SL Poisoned come off. Closed, nothing happens: that is the
     player's "no". Step 4 treats it like any other round-end window. Player not in: no test, and
     the facts line says so.
   - Anyone's Broken: named in the facts line as "may test". The DM calls it with its `> Test for`
     line (an NPC's in its own reply, as today) and takes the Condition off with `> Do: condition`.
     Its Difficulty and whether someone is Engaged are the DM's to judge.
   A PC's round-end test results (the system's Stunned and Fear, our Poisoned) are the round end's
   own: the chat forward does not send them to the DM as a roll turn and the roll desk says nothing
   about an "unasked roll". They go into the facts line; one rolled after the line went rides as its
   own fact on the next prompt.
4. *A player's old window* (every player's window): a round-end test window for the player's own PC
   that is still open when the next round ends is closed before the new one opens. The system's
   script then logs an error and does nothing more (#61 bug 6): that is the "did not try".
5. *The facts line.* When the pass is done the active GM's window hands the bridge one line for the
   DM, for the mode the scene is in:
   `[Round end, from the DM Helper: round 3 over. Bandit lost 1 Wound to Bleeding (4 left) and 4 to
   Ablaze (0 left, Unconscious). Mutant shook off Stunned (Endurance 31, +2 SL). Miri lost 1 Wound
   to Poisoned (7 left) and has her Endurance roll open. May test: Bandit (Broken 2, Cool, not if
   Engaged). Not rolled: Lambert's Stunned test, his player is not in the game. Already done by
   code: don't apply any of it again.]`
   It rides on the DM's next prompt as a Do line's facts do, and starts no DM turn. One exception:
   when someone fell Unconscious or died in the pass, it goes through `/say` as a fight line does, so
   the DM tells the table at once. Nothing happened: no line.

**The round mark on Blinded and Deafened (bug 8).** In the active GM's window: when an encounter
starts, when a combatant joins a started one, and when one of the two Conditions is given to a
combatant of a started encounter, an effect whose `wfrp4e.roundReceived` flag is missing, or is not
that encounter's round at the moment it was given, is set to that encounter's current round. The
system's countdown then never meets a missing mark.

**The Fear reminder (bug 7).** Every client drops the system's own reminder before it is made (a
`preCreateChatMessage` hook). Find it by what the system's code puts on it
(`system/combat.js:313-327`), not by its English words. A real Fear opens its own test each round;
a bare "fear" status set by hand gets nothing, and the guide says not to set one.

**Advantage.** The PC step switches GM Toolkit's six settings off (`automateOpposedTestAdvantage`,
`automateDamageAdvantage`, `automateConditionAdvantage`, `promptMomentumLoss`,
`clearAdvantageCombatJoin`, `clearAdvantageCombatLeave`). `fight.js`, in the table GM's window and
only while a fight runs, sets a combatant's Advantage to 0 when it gains one of the book's twelve
Conditions (Ablaze, Bleeding, Blinded, Broken, Deafened, Entangled, Fatigued, Poisoned, Prone,
Stunned, Surprised, Unconscious) or loses Wounds by any route (a card, a `> Damage:` line), if it
does not already. The system still clears Advantage when the encounter is deleted.

**The stray encounter.** A script on the hidden login (a combat is not a World CLI document; say so
in its header) deletes encounter `CQNrPg92hiP4t6fl` after the world backup, and only if it is still
scene-less, empty and not started; else it reports and stops. Our own code always makes an encounter
on a scene (`combat.js` 261), so where this one came from is not known: Check Malus gains one line
that names any scene-less encounter in the world. It never deletes one.

**The guide** (`dm-kit/CLAUDE.md`; the fight desk's start has a 24K limit and `SANDBOX.md` is at its
cap, so the fight desk gets two sentences and `SANDBOX.md` nothing):

- At a round's end code presses the Condition cards and rolls NPC tests. Never apply Bleeding,
  Poisoned or Ablaze with a `> Damage:` line, never call an NPC's Stunned test, and read the
  "Round end" line for what happened.
- The system adds Fatigued when the last Bleeding, Broken, Poisoned or Stunned comes off, Prone with
  Unconscious and Fatigued on waking. Never add them again.
- "May test" in the line is yours to call. Broken: a Cool Test if not Engaged, Difficulty by the
  circumstances. A Poisoned PC's Endurance roll opens for its player by itself: don't call it.
- XP only by `> Do: xp`. Never post the XP card or its link. Never set a bare "fear" status.
- The by-hand Advantage lines lose "all lost on a Condition" (code does it).

### Build 2: the round counter

**What it is in Foundry.** One encounter on the players' scene, started, flagged as a counter
(`malus-narrator.counter`), with no initiative rolled. Build 1's pass runs on it unchanged: the
system does not check who is in an encounter (#61).

**What ticks.** A token on the players' scene with Bleeding, Poisoned, Ablaze, Stunned, Broken,
Blinded or Deafened, or an actor with a real Fear (the Extended Test the system's Fear makes). An
effect with a duration in rounds does not tick in this sense (answer 9): it never opens the counter
and never holds it open or blocks `pass`, but an open counter's strip names it.

**Opening and closing.** In the table GM's window: when something that ticks lands and no encounter
runs on that scene, the counter opens with the PCs in the game on that scene (`party.js`, as
`combat.js` joins them) and each NPC that has something ticking. Each time the pass ends, a counter
our code opened closes if nothing ticks. One the DM opened stays until the DM ends it.

**Moving.** A new Do line verb, in `do.json` and `do_lines.py` like the others:

| Line | What it does | It answers |
| --- | --- | --- |
| `> Do: round start <why>` | Opens the counter by the DM's word, with the PCs | `ok: Round 1. On it: ...` |
| `> Do: round add <token>` | Puts a token on it | `ok` |
| `> Do: round next` or `next 3` | Moves one round or several, a pass after each | `ok:` and each round's facts |
| `> Do: round end` | Closes it. Refused while something ticks, naming it | `ok` or `refused: ...` |

`next` steps through every combatant's turn without showing it, so rules scripted on a turn's start
or end fire for everyone (13 items in the owned modules, #64), then waits for the pass and answers
with its facts line. Moving several rounds stops after the first round in which someone fell
Unconscious or died. In a fight the lines are refused: the fight's `> Combat:` lines move it.

**The clock.** DM Helper `pass` is refused while something ticks, with a line naming it, as burning
lights settle first. With a counter open and nothing ticking, `pass` goes ahead and closes it. The
build's probe says whether moving a round moves Foundry's game clock (rounds showed as 6 seconds
outside a fight, #67); either is fine, the brief's "What the probe found" records which.

**What players see.** `combat.js` draws its fight banner, turn cards and voice only for an
encounter that is not a counter. For a counter every client shows one quiet strip: "Round 3 · Bandit
is Bleeding · Miri is Poisoned · Lambert: a spell, 2 rounds left". A hidden token reads "Someone
unseen", as in the fight banner.

**A fight breaks out.** `> Combat: start ...` on a scene whose counter is open takes that encounter:
the flag comes off, the named tokens join, initiative is rolled for all, the round number carries on,
the fight engine and banner come on. Round marks stay as they are.

**A fight ends with something still ticking.** `> Combat: end` ends the fight as today (the system
clears Advantage and posts its lists). If something still ticks, the opening rule above opens a
counter at once, and Blinded and Deafened keep their count: one given a round before the fight ended
comes off after one more round, not two.

**The guide** gains a short section, "Rounds outside a fight": when the counter opens by itself, the
four lines, that the clock will not jump while something ticks, and fair warning (say a bleeding PC's
odds before moving the round that rolls them).

## Out of scope

- The four diseases that never start, and everything else about disease, poison items and healing:
  #72. Fear and Terror being *started* by the system's cards, and the fight-start lists: #69. A
  Bleeding given by a rule is still set by the fight engine or a `> Do: condition` line.
- Fixing the system's own code. Every bug here is worked around from outside.
- Engaged, outnumbering and Group Advantage: the DM names them as today.
- Moving Foundry's active GM to Dustin's window or changing the hidden login's role.
- A token-placed script running twice (bug 10): no world actor has one. Noted in the takeover list.
- Pursuits: the Pursuits module's and `procedures/pursuit.md`'s, as #66 left them.
- New modules, new purchases, premium text or script code in the repo.

## What it touches

| File | Build | Change |
| --- | --- | --- |
| `malus-narrator/round-end-engine.js`, `round-end.js` (new), `module.json` | 1 | the pass |
| `malus-narrator/fight.js` | 1 | Advantage on a Condition and on lost Wounds; the shared "taken" set |
| `dm-kit/panel/bridge.py` or `do_lines.py` | 1 | a facts line that rides on the next prompt, if the Do lines' own route cannot carry it |
| `malus-narrator/panel.js`, `dm-kit/panel/roll_desk.py` | 1 | a PC's round-end test result starts no roll turn and no "unasked roll" line |
| `dm-kit/panel/check_malus.py`, `malus-narrator/health.js` | 1 | the scene-less encounter line |
| `dm-kit/build-test/round-end/` (new) | 1, 2 | the probe, the settings script, the stray-encounter script, the tests |
| `dm-kit/CLAUDE.md`, the fight desk's guide pieces | 1, 2 | the lines above |
| `malus-narrator/rounds.js` (new), `combat.js`, `do.js` | 2 | the counter, the banner switch, the `round` verb |
| `dm-kit/hand/do.json`, `dm-kit/panel/do_lines.py` | 2 | the `round` verb |
| `dm-kit/foundry/dm-helper.js` | 2 | `pass` refused while something ticks |
| `tools/test/round-end*.test.mjs`, `dm-kit/panel/test_*.py` | 1, 2 | tests |
| `CONTEXT.md` | design | "round-end pass", "table GM / active GM" |

Shared files: `fight.js`, `combat.js`, `bridge.py`, `panel.js` (the chat forward), `do.js`,
`dm-helper.js`, `dm-kit/CLAUDE.md`. One build at a time. Queue (answer 11): Build 1 next, then Build
2, both ahead of Haiku rolls Build 2 (#54) and Do lines Build 2 (#56). The roll desk (`roll_desk.py`,
#54 Build 1) is live in the sandbox: Build 1 keeps a PC's round-end results away from it. World changes: six module settings
and one deleted encounter, both in Build 1's PC step after its backup. No players in the game.

## How to check it worked

In the cloud: the node and panel suites named in the repo's `CLAUDE.md`, with new tests for the
engine (what is pressed where, who is answered, who is closed, the facts line, the round mark, what
ticks, when the counter opens and closes, the `round` lines).

### Build 1, PC step (sandbox tokens and copies only, as the trial did)

| # | Check | Passes when |
| --- | --- | --- |
| 0 | Settings and the stray encounter | The six settings read false; no "Lose Momentum" window at a new round; the stray encounter is gone; the backup is older than both |
| 1 | An NPC with Bleeding, Poisoned and Ablaze, one round moved, nothing pressed by hand | Its Wounds are down by 1, 1 and Ablaze's own roll within 10 seconds; the three cards show the loss and have no button |
| 2 | A Stunned NPC ahead of it in the order | No test window is open in either GM window; a public Endurance card is in chat; on a pass Stunned is down by SL + 1; check 1's cards still came that round |
| 3 | An NPC with a real Fear | The Cool Test is rolled each round and its SL added to the Fear item; no window left |
| 4 | The NPC's Poisoned test (dice set) | On a pass Poisoned is down by 1 + SL; Fatigued came by itself when the last one went, once |
| 5 | A Bleeding NPC at 0 Wounds | Unconscious by the Up in Arms test our code answered; the next round's death roll is on its card |
| 6 | Advantage | One won Opposed Test gives +1, not +2; gaining a Condition in the fight sets it to 0; the round-end loss comes once |
| 7 | Deafened given with no encounter, then a fight | No error at any round end; it comes off at the end of the fight's second round; the token after it still gets its card |
| 8 | Fear reminders | None at a round end with both GM logins in |
| 9 | A PC's sandbox copy, no player in | Its Bleeding card is pressed; its Stunned window is closed unrolled; the facts line says the test was not rolled and why |
| 9a | The same copy with Poisoned, no player in | Its card is pressed; no Endurance window opens anywhere; the facts line says no test was rolled |
| 10 | The DM in the loop (one fight round with a Bleeding NPC, `play-fight.mjs`) | The DM's next prompt holds the "Round end" line; the round end cost no DM turn of its own; the DM applied nothing again |
| 11 | The whole of `test-fight.mjs` | Still passes |

Proved by node tests only, and put on the watch list for the next sandbox night (#40), unless the
build can open a player login without a password: a card pressed in a player's own window, a
Poisoned PC's Endurance window and what a pass takes off, a player's old window closed at the next
round end, a PC's round-end result starting no DM turn, and the pass in Dustin's Gamemaster window
with the hidden login out (the PC step's own tools need that login).

### Build 2, PC step

| # | Check | Passes when |
| --- | --- | --- |
| 1 | Outside a fight, `> Do: condition <NPC>, Bleeding` | A counter opens on the players' scene at round 1 with the PCs in the game and that NPC; no initiative, no turn card, no voice; the strip names what ticks |
| 2 | `> Do: round next`, then `next 3` | Each round's Bleeding bites; the answers carry the facts; several rounds stop at the round someone drops |
| 3 | The Bleeding is taken off | The counter closes by itself and the strip goes |
| 4 | `> Do: round start picking the lock` | Stays open with nothing ticking until `> Do: round end` |
| 5 | DM Helper `pass` while something ticks, and with nothing ticking | Refused naming it; then allowed, and the counter closes |
| 6 | `> Combat: start` on an open counter | The same encounter, the round number kept, initiative rolled, the fight banner on, round marks kept |
| 7 | `> Combat: end` with a Bleeding token left | A counter is open at once; a Blinded given one round before the end comes off after one more round |
| 8 | The DM in the loop: a PC copy left Bleeding after a fight | The DM moves rounds by line, says the odds first, and never jumps the clock |

The script is `node dm-kit/build-test/round-end/test-counter.mjs` (checks 1 to 8; `--no-dm` leaves out check 8's DM
turn), after a bridge restart and `node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale`. It works on two cast
tokens on the sandbox hub, "RC Bleeder" and "RC Blind", and for check 8 on the sandbox copy that is in the game (played
from the Gamemaster window). Its Do lines go through the bridge (`POST /do`) as the DM's would; `> Combat: start` and
`end` run through `combat.js`'s `combatLine`. Check 2 records how far Foundry's clock moves for one round. The fight
tests (`fight-engine/fight-lib.mjs`'s set-up, used by test-fight, play-fight, the fight desk and the effects tests, and
`round-end/test-round-end.mjs`) set `MalusRounds.hold` while they run, so no counter opens under them on the hub by
itself; their cleanup lets it go.

## Readings told to Dustin, not asked

- The pass runs in whichever window is Foundry's active GM, because the system posts its cards
  there. That is the hidden login whenever Malus runs.
- NPC dice at a round's end are open, by the table's open-dice rule.
- A round end starts no DM turn of its own. The DM gets one line on its next prompt, except when
  someone fell Unconscious or died, which the DM hears at once.
- "Loses all Advantage" also follows lost Wounds, as the same sentence of the book says.
- A Poisoned PC's Endurance roll opens as a test window in the player's own window, as the system's
  Stunned test does, not as a separate button: one behaviour for every round-end test.
- A PC's round-end test results go to the DM in the round's line, not as roll turns of their own.
- A PC's card is pressed in its player's own window when the player is in, so a test it opens is
  theirs.
- Moving several rounds at once stops at the round someone drops, so the table hears it.
- Build 2: the counter opens, moves and closes in Foundry's active GM window (the hidden login whenever Malus runs),
  where the round end's pass runs, not in the table GM's. The table GM's window hands the DM's `round` lines on to it.
- Build 2: `> Do: round next` answers at once ("ok: round 3 is ending"); what each round's end did comes in the round
  end's own line on the DM's next prompt, as in a fight, so moving three rounds costs the DM no extra turn.
- Build 2: moving several rounds also stops when a PC's round-end test is still open for their player, because the
  next round's end would close it as "did not try".
- Build 2: closing the counter ends an encounter, so the system's end-of-encounter lists (Advantage cleared, Corruption,
  Infection, Diseases) run as they do after a fight, and post only when something is due.
- Build 2: a map rebuild is refused while the counter is open, as in a fight (the Scene Maker sees an encounter on the
  scene); `> Do: round end` first. The Combat Tracker Dock may show the counter as an encounter.
- Build 2: each round moved moves Foundry's game clock by its round time, as the tracker's next-round button does
  (check 2 of the PC step records the seconds).

## What Build 1's first PC step found (2026-11-26, at 2ef8665)

- **One failed round-end script stops the round's cards for everyone.** The library awaits each
  combatant's endRound scripts in turn and posts the Bleeding, Poisoned and Ablaze cards (and counts
  Blinded and Deafened down) only after the last; a script that throws ends that loop. WFRP4e
  10.1.2's own Fear script always throws (`setupExtendedTest` rolls the test but returns nothing,
  and the script calls `.roll()` on it), and so does any round-end script whose test window is
  closed unrolled. So with a real Fear in a fight, no card came that round. round-end.js now
  catches a failed endRound script in every window (`patchSystem`, noted in `MalusRoundEnd.failed`)
  and gives a script whose window it closed unrolled a test that rolled nothing, neither passed
  nor failed.
- A failed Fear test adds no SL to the Fear (the system's Extended Test rule: only a pass adds,
  unless the test's "failing decreases" is set). Check 3 reads it so.
- The DM's fights in `play-fight.mjs` never ended a round in nine DM turns (no `> Combat: next`),
  so check 10 now moves the round on by the tracker after two DM turns when none has ended.

## Build 1 PASSED (2026-11-26, at cd654c4)

PC step 3 passed checks 0 to 9a at cd654c4; checks 10 and 11 passed at cd278af, which has the same round-end.js and
play-fight.mjs; the world setup passed at 2ef8665. Step 2's three FAILs were the test's own: Poisoned 2 takes 2 Wounds a
round (Core p167, Multiple Conditions; the system's script takes `effect.conditionValue`), and RE Down's round-2 card is
found by its speaker alias. The line still says "lost 0 Wounds to Bleeding (0 left, Unconscious)" for someone already at
0 Wounds: it names the cause, and the engine test keeps it. World backup `malus-20261126-212323`.

## What Build 2's first PC step found (2026-11-26, at a652f14)

`test-counter.mjs` passed 51 checks and failed 5; `test-round-end.mjs` failed check 5 only; `test-fight.mjs` passed all
58. World backups `malus-20261126-222514` and `malus-20261126-222840`.

- **Foundry throws when an encounter is made already started.** `Combat._onCreate` runs the turn events, and a new
  encounter has no previous round to compare with ("reading 'round'"), once for every counter opened. rounds.js now
  makes the counter unstarted and then moves it to its round with `turnEvents: false`, so nothing runs for that first
  move; the node test checks it is never made with a round.
- **A PC could be on the counter twice.** A PC in the game and that PC's own ticking token were both added. The list
  now takes each token once.
- **The DM asked first, as it should.** In check 8 the DM told the player the odds (2 of 14 Wounds, 10% a round per
  Bleeding) and asked whether they still meant to wait, rather than moving the rounds. That is the fair warning the
  check wants, so the check now gives a second player line ("I understand the risk...") and reads both replies.
- **A death roll on doubles clots.** By the Bleeding rule, a death roll at 0 Wounds that rolls a double takes off one
  Bleeding (the system's card: "blood clots a little and loses 1 Bleeding Condition"). `test-round-end.mjs` check 5 expected a death or a roll line only; it now takes the
  clot too.
- Foundry's game clock moves 6 seconds for each round moved (round time 6, turn time 0), as the tracker's button does.

## What Build 2's second PC step found (2026-11-26, at e1e2b26)

`test-counter.mjs` passed 50 checks and failed 7; `test-round-end.mjs` failed check 5 only. World backups
`malus-20261126-224121` and `malus-20261126-224505`.

- **warhammer-lib takes the counter's first move for a fight starting.** Its own `updateCombat` hook (3.5.1,
  `src/hooks/combat.js`) runs its start of a fight on any update of `{round: 1, turn: 0}` with no direction, and on an
  encounter with nobody on it yet that fails ("Cannot set properties of undefined (setting 'startRound')"), once for
  every counter opened at round 1: the five "no error in this login" FAILs. The counter is now made with turn 0 and
  moved by its round alone, which that hook leaves be; the node test holds every update to the library's rule.
- **The DM moved three rounds on a PC at 2 of 14 Wounds without a word of the cost.** The guide's rule asked for the odds
  only before a round that rolls for a PC. It now asks before any round that costs a PC something, and the counter's
  opening line names each PC who ticks with their Wounds and asks for the warning in one `> ` line.
- The test's own: check 8 looked at the counter before its people were on it, and read the DM's reply from the bridge's
  history, where the Do lines are cut; it now waits for the PC on it, reads the reply as written from the DM's own
  transcript (and sees a move on the counter), and waits for the rounds to end before it sweeps (the sweep had taken the
  Bleeding off mid-round, so that round's line said "Bleeding 1 -> 0"). In `test-round-end.mjs`, RE Down's death roll
  clotted its only Bleeding in round 1 (Rolled99), so no card came in round 2; check 5 now reads the round 1 card then.

## What Build 2's third PC step found (2026-11-26, at d588348)

`test-round-end.mjs` passed every check. `test-counter.mjs` passed 55 and failed 2, both check 1's "on it" reads: the test
looked at the counter the moment it was made, before its people were put on it a moment later (the counter's line,
read just after, names both). Check 1 now waits for them, as check 8 does. Check 8 passed: the DM gave the cost in a
`> ` line in its first reply ("Bleeding costs 1 Wound each round ... Gundrik has 2 of 14 left ... a 10% chance of
death each round"), asked, and moved the rounds in its second; the clock moved 18 s for three rounds. World backups
`malus-20261126-230619` and `malus-20261126-231026`. No module file changed after it, so step 4 runs check 1 to 3 only
(`--only 1`).

## Build 2 PASSED (2026-11-26, at d01da33)

PC step 5 passed checks 0 to 3 at d01da33 (23 PASS, after step 4's turn-card count in check 1, the test's own, was made
to count from the check's start). Checks 4 to 8 and `test-round-end.mjs` passed in step 3 at d588348, which runs the
same module files (1be2d06): after it only the test script changed. Check 8's DM gave the cost first ("Bleeding costs 1
Wound each round ... 2 of 14 left ... a 10% chance of death each round"), asked, and moved three rounds in its next
reply; the clock moved 18 s. World backups `malus-20261126-230619`, `-231026`, `-231552` and `-231824`.
Watch list for the next sandbox night (#40), as Build 1's: a PC's Bleeding card at 0 Wounds on the counter is left open
for its player ("Not pressed: ... it is still open in Gamemaster's window"), as the round end leaves a PC's own test.
