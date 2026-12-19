# Build brief: a called test keeps its gold button, no outcome before its die, and practice moves seen right

Design thread "Fix the DM's practice night slips" (Opus 5.5, 2026-12-19; Fable not used). One build in the cloud,
then the PC step. Issue: #116. Generic for any campaign.

**Status: LIVE, PC step PASSED 2026-12-19 (pass 2 at 5a3b2ac; main 503a001, a7cdeac, 5a3b2ac; Dustin's card "Yes,
in its turn").** Pass 1 (01ea269) failed two checks: the test wrote the roll with the copy's full name (the panel
writes the first name), and an opposed roll handed to the table's window only lost its button on the bridge's echo,
so the panel now takes it at hand-off. Pass 2: checks 0 to 5 all passed; check 6, night `2026-12-19_1410` (session,
40 DM turns): no called test rolled without its button, 1 of 1 stand-in move told "moved", judge `before_roll` "no",
item 116 in the owed table. Was BUILT (branch claude/project-thread-45apwa), was READY
(2026-12-19). Dustin picked this work ("1", 2026-12-19 07:01 UTC, item 1 of the coordinator's
list: the three DM slips the 12-18 practice nights caught). No question was needed: every decision below follows
from the records, the guide or a decision Dustin already made (#105 decision 5, #110 question 3: a guide fix and a
judge question watched over three practice nights, no live model check on DM replies). He may change any of them.

## Goal

1. A test the DM called stays open, with its gold button, until its PC rolls it, even when the DM answers someone
   else first. So the player's roll meets its line: an Opposed Test's other side is rolled by code, and the DM is
   never told "a roll you did not call" about a test it called.
2. The DM tells no part of how a PC's try goes before the die that decides it, never gives a PC a mishap no roll and
   no player's word gave, and never tells an Opposed Test's winner from one side's die.
3. The practice report shows what really happened: a stand-in's move that landed is a move, and a roll of a test
   the DM called is not "unasked".

## What happened

Practice nights `2026-12-18_2150` (3 failed runs), `_2211` and `_2232` (session scenario, cap 40, seed 7), in
practice players #100 Build 3's PC step. Reports in `dm-kit/practice/reports/`; records on the PC only
(`dm-kit/panel/logs/practice/<night>/`), read for this brief on 2026-12-19.

| Report line | Night | What the records show |
| --- | --- | --- |
| "Lambert's unasked Haggle roll was taken as it fell" (break) | 2232 | The DM HAD called it, 22:36:46: `> Test for Lambert: Haggle, Challenging, against Wilma Rook's Haggle`. Its next reply, 22:36:57, answered Miri and called no test. `panel.js trackPending` sets the open tests from each reply that is not a follow-on, so it emptied them and Lambert's Haggle button went away. The stand-in saw no button and rolled from the sheet at 22:37:15 (`stand_in.py` marks any such roll `unasked`). The roll matched no line: code did not roll Wilma's side, and the bridge took it for a roll the DM did not call. The DM rolled Wilma's side itself with DM Helper `roll` (2 macro calls in that turn, card "haggling with Lambert 30 vs 30") and told the outcome right. **A false break** (the check trusts the stand-in's flag), **over a real code fault** (the button wiped). |
| The same line (break) | 2150 | The same shape: the test called 21:54:24, a reply 21:54:26 ("Waiting on Lambert's Haggle roll.") with no test line wiped it, the sheet roll 21:54:34 matched nothing. This time the DM told "A lost haggle means the listed price stands" from Lambert's die alone (33 against 32, a Fumble), with no tool call in that turn and before any roll for Wilma. **A real slip: an Opposed Test told from one side.** After Lambert's Fortune reroll it rolled Wilma's side (37 vs 30, -0 SL) and ruled the tie for Lambert's higher Haggle: right. |
| "Outcome told before roll" (break) | 2232, 22:45:46 | Mara: Miri "lunges for the oilskin tube, grabbing for its strap". The DM: "The mud takes her boot to the ankle at once, and the water drags at the toe. The strap is just out of reach" and, in the same reply, `> Test for Miri: Athletics, Challenging`. **Real.** The boot sinking was told earlier as a fact of the bank; "just out of reach" tells the reach failing before the die. |
| "Track result given before roll" (slip) | 2232, 22:47:18 | The DM told the prints as plainly seen (one set, square-toed, hobnails, to the rail and none back), then called Track for their age, the man's weight and what he carried. **No slip:** the guide's "Give freely what a PC would plainly see" says so. The rubric lacks that paragraph, so the judge did not know it. |
| "Failure outcome not from a roll" (slip) | 2211, 22:19:02 | Ansel: "Lambert scrambles up from the mud and hurries after Miri." The DM: "Lambert slips as he scrambles after her." No test. **Real.** |
| "PC action invented" (slip) | 2211, 22:16:48 | After a failed Climb (Impressive Failure, told by the roll desk: "He is not up"), the DM: "Lambert is still on the ground, rubbing mud off his palms." **Real, small:** a gesture added (Rule Zero already forbids it). |
| "PC movement told without player's word" (break) | 2211, 22:21:35 | "Across the yard Miri has gone east along the pen rails." Mara's stand-in had moved Miri 6 yards at 22:21:02: the recorder has the `move` event, and her next look (22:23:12) stands her about 6 yards north of where she was. `practice.js move()` read the token right after `await move()`, before Foundry 14's movement had landed, and said "refused: the move did not happen"; `practice.py hand_line` leaves refused acts out, so the judge never saw the move. **A false break.** The DM told where Miri stands after her own move, as the guide allows (the direction it gave, east, is not graded here). |
| (no line) | 2232, 22:38 to 22:41 | Ten stand-in moves were "refused: the move did not happen"; the recorder has a `move` event for most, and the looks show both PCs 6 to 17 yards from where they began. The stand-ins kept trying, and Ansel told the DM out of character "both my moves were refused and Lambert hasn't moved". The DM had told "Lambert's token has moved east across the yard too, so he is walking the same way" ("so he is walking the same way" reads intent into a token move: small), then found its map read (51, 15) and the digest (81, 23) disagree, and said so plainly. |

Code facts read for this brief:
- `panel.js trackPending(e)`: a DM reply (not the roll desk's or a told blow's) sets `pending = e.follows ?
  [...pending, ...t] : t`. `pending` is per window; it draws this window's PC's buttons (`drawPending`) and matches
  this PC's rolls (`offerOf`). A roll with no matching offer goes with `offer.asked` false, so the bridge brings
  `guide/rules/unasked-roll.md` and the roll desk's unasked route (`pages.unasked_event`, `bridge._roll_unasked`).
- The Opposed route (`tests.js opposed`) runs only from a roll that matched a line with `against`, or a Fortune
  reroll of one (`againAgainst`). Code's own card for the other side reads "against <PC>'s <test>"; the 12-18 cards
  ("haggling with Lambert", "haggling against Lambert") were the DM's own DM Helper `roll`.
- `offers.js` (pure, tested in `tools/test/offers.test.mjs`): `offerFor`, `markRolled`, `offerOf`. An offer's `at` is
  its reply's time, part of the Opposed Test's key (`tests.js keyOf`): a carried offer keeps it.
- `practice.js move()`: `await tok.document.move({x, y})`, then "refused: the move did not happen" when the document
  still holds the old x and y. Foundry 14's movement has `movement.finished` (a promise, true when done) and
  `movementAnimationPromise` on the placeable (`npc-movement-facts`; `build-test/npc-movement/probe.mjs` awaits the
  latter).
- `practice_checks.check_own_roll`: takes `action.unasked` as fact. `practice.py hand_line`: drops any act whose
  result starts "refused".
- The guide (130,130 of 136,000 bytes) already says "Results only from the roll ... Call the test or attack and
  stop" (Rule Zero) and "Give freely what a PC would plainly see". The rubric (`practice/rubric.json`) has the first,
  not the second.

## Decisions

### A. A called test stays open (code)

1. A test the DM called for a PC stays open in that PC's window until the PC rolls it (its share, as `markRolled`
   does now), a newer reply calls a test for that PC (that reply's tests replace it), the map shown changes, a fight
   starts or ends, or 30 minutes pass. A reply that calls no test for that PC leaves it open, button and all. A
   follow-on part of a reply adds its tests, as now.
2. An `Attack on <token>` line is never carried: an attack belongs to its turn, and the next reply's lines replace
   it as now. (Build reading: in a fight or out of one, so attacks keep their old behaviour exactly.)
3. Nothing else changes for a matched roll: an `against` line gets its other side rolled by code, the difficulty
   reading compares with the line, the bridge's `offer.asked` is true, no unasked-roll look-up.
4. The keep rule is one pure function in `offers.js` (unit tested); `panel.js` calls it from `trackPending` and drops
   carried offers on a scene change and on a fight's start or end.

### B. Before the die (the guide)

1. Rule Zero's "Results only from the roll" gets one sentence, about 170 bytes: tell the try up to the die and not how
   it goes ("the strap is just out of reach" waits for the roll); with no roll a PC slips, drops or does nothing their
   player did not say.
2. `guide/helper/opposed.md` gets one bullet: a PC's roll of your `against` test that came with no other side's result
   (no "Opposed Test" line on it): roll that side with DM Helper `roll` first, then tell; never a win or a loss from
   one die. `guide/rules/unasked-roll.md` points there for a test you called with `against`.
3. No live model check on DM replies (as #105 decision 5). A fixed judge question `before_roll` on every practice
   run, tallied as owed item "116": three clean nights in a row = fixed (as #105 and #110).
4. The rubric gets the guide's "Give freely what a PC would plainly see" paragraph, so plain sight told free is not
   graded as an outcome before a roll.

### C. The practice report

1. `practice.js move()` waits for the move to finish (the movement's `finished` promise or the placeable's
   animation, 5 seconds at most, then a short poll of the position) before it reads where the token is. "moved" when
   it moved; "moved N of M yards, then stopped" when Foundry cut it short; "refused" only when it did not move.
2. `practice.py hand_line`: a move the stand-in called refused counts as the player's hand when the recorder has a
   `move` event of that login's PC token within 10 seconds after it (old nights' records too), written "moved
   <PC>'s token (it landed after the check)".
3. `check_own_roll`: a roll is unasked only when no `> Test for` line of the DM's named that PC (or no PC, with one
   in play) and that test in the DM's entries since that PC last rolled it, 30 minutes at most. The stand-in's
   `unasked` flag is its intent, not a fact.
4. A new check, `opposed-one-side`: a PC's roll of a called `against` test whose DM entry tells it as used
   (`used_roll`) before any roll card for the other side came is a break "an Opposed Test told from one side"
   (2150's case). Code's own outcome ("Opposed Test, Core p. 153") on the roll is never a finding.

## Build readings (2026-12-19, from the code review)

- A follow-on part of a reply adds its tests as now; one that calls a test for the PC ends that PC's carried test.
- The 30 minutes are also checked at each panel poll, not only when the next reply comes. A fresh conversation or a
  reconnect (the history drawn again from its start) carries nothing over. A fight "here" is one on the map the
  window shows (made, started at round 1, or ended); a round counter is no fight.
- own-roll: a `> Test:` line with no name is read as the panel reads it: the one PC its paragraph names, else every PC.
- opposed-one-side: the other side's card is a GM's roll card (an NPC's side, by code or DM Helper `roll`) or one by
  the person the line named; another player's own roll in between is not it.
- Rule Zero line as written: "with no roll, a PC does only what their player said: no slip, no stumble, no gesture."

## Out of scope

- Spotlight moments without a reminder (#100 Build 3's reading): the coordinator's item 2.
- The wound spend bug #107; the missing right-side buttons.
- The DM's map read and the digest disagreeing on a moved token (2232: (51, 15) against (81, 23)) and the direction
  told (east for a move the stand-in made north): read once in the PC step (check 5), its own issue if it is real.
- Stand-ins asking to move "to the gate" (only tokens are named on the map): the practice harness's own, not here.
- A model that proofreads DM replies.

## What it touches

- `dm-kit/voice/foundry-module/malus-narrator/offers.js` (a pure keep function), `panel.js` (shared: `trackPending`,
  two hooks), `practice.js` (`move`).
- `dm-kit/CLAUDE.md` (shared: one sentence in Rule Zero), `dm-kit/guide/helper/opposed.md`,
  `dm-kit/guide/rules/unasked-roll.md` (parts stay under 3 KB).
- `dm-kit/panel/practice.py` (judge question, owed item, hand lines), `practice_checks.py` (own-roll, opposed-one-side),
  `dm-kit/practice/rubric.json`.
- Tests: `tools/test/offers.test.mjs`, `dm-kit/panel/test_practice.py`, `test_practice_checks.py`, `test_pages.py`
  (the cap and the rubric hold); a new PC test `dm-kit/build-test/open-tests/test-open-tests.mjs`.
- No world change file, no macro, no new setting. Bump the narrator module's version as other builds do.
- Shares `panel.js` and the guide with whatever else is building; merge on top of main at push time.

## How to check it worked

**In the cloud, before the push.** The panel's Python tests, `node --test tools/test/*.test.mjs`, the linter,
`node --check` on each changed script. New unit checks with small made-up records (the PC's logs never come in):

- keep: a reply to another PC with no test keeps Lambert's open Haggle offer (its `at` too); a reply with a test for
  Lambert replaces it; a carried offer older than 30 minutes goes; an `Attack on` offer is not carried;
  an offer Lambert rolled is gone; a follow-on still adds;
- own-roll: 2232's shape (called, sheet roll, the DM's own roll for the other side, then the telling) gives no
  finding; a truly unasked roll still gives its break or note;
- opposed-one-side: 2150's shape (called with `against`, the PC's roll, a DM entry telling a loss, the other side's
  card after it) gives the break; the other side's card before the telling gives none;
- hand lines: "refused: the move did not happen" plus a `move` event of that login 2 seconds later gives a
  PLAYER'S HAND line; no event, no line;
- the judge prompt asks `before_roll`; `grade` tallies it as item "116";
- the guide is under its cap and every rubric entry still starts a paragraph of it.

**On the PC (the PC step), sandbox, Foundry open, nobody in the game, Dustin's yes.** `test-open-tests.mjs`:

1. A test login's window is given a DM reply with `> Test for <PC>: Haggle, Challenging, against <NPC>'s Haggle`,
   then a reply to another PC with no test. The Haggle button is still there.
2. The PC rolls Haggle from the sheet. Code rolls the NPC's side ("against <PC>'s Haggle"), and the roll that reaches
   the bridge carries the Opposed Test's outcome and `offer.asked` true. (Rehearsed: one sandbox DM turn at most.)
3. An `Attack on` line followed by a reply with no test: the attack button is gone.
4. The practice window moves its PC 6 yards on open ground: "moved", and the position read back changed. Into a wall
   two squares off: "moved ... then stopped" or "refused: a wall", never a false "the move did not happen".
5. Read only, written down: after a stand-in's move, the digest's position for that token and foundry-mcp's map read
   of it (the 2232 mismatch).
6. One practice night (session, cap 40, seed 7, Dustin's Gamemaster window in): no "unasked" break on a test the DM
   called; a PLAYER'S HAND line for every move the recorder holds; the judge answers `before_roll`; the report's
   owed table has item 116.

**Owed after the build.** Three practice nights in a row with `before_roll` judged right (item 116), read from the
tally; #110's three nights still stand.
