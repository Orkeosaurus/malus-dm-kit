# Brief: tests by code (owed tests, NPC dice, Opposed and Extended Tests, Fortune at session start)

Status: BOTH BUILDS PASSED. Build 1 PASSED 2026-12-14 (main 08d4ae5 to 051a411); Build 2 PASSED its PC step 2026-12-15
(run 4 at 80c81fe; main a138592 to 80c81fe; see "As built: Build 2"). Was: READY TO BUILD. Dustin answered "recc" to all eight round 1 questions
(2026-12-03, 11:57 PM ET) and "recc" to all three round 2 questions (11:58 PM ET), so every answer
under "Decisions" is his decision: do not re-ask. Spec issue: #90.
QUEUED (his round 2 answer 3): at the end of the build queue, after routine blows (#88). Build 1 is the
first of the eight automation builds; Build 2 is the seventh, after disease and healing Build 2.
Thread: "Design the open Foundry automation items" (design, Fable, 2026-12-03).
Asked by Dustin 2026-12-03 ("build something", then "ok" to a design of the automation map's open
items). This brief decides the test rows of ticket #73 (the automation map #60: ranks 11, 17, 18
and 20 in `research/foundry-automation/takeover-list.md`) and the session-start row (Fortune).
Money is `shopping.md`.
Build: two builds, each an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9).
**Build 1 is the foundation the other five automation briefs stand on** (`psychology.md`,
`corruption.md`, `magic-and-prayers.md`, `disease-and-healing.md`, `shopping.md`): build it first.

## Goal

Every test the rules call for is rolled with real dice by the right hand, and none is lost.

- A test the rules force on a player's character opens in that player's own window, stays owed until
  they roll it, and the DM is told who still owes one. Code never rolls it and never fails it.
- A test of an NPC's that is not an attack is rolled by code with Foundry's dice, in the open, from
  the NPC's own sheet. The DM stops making numbers up.
- An Opposed Test outside a fight is one line: the player rolls their side, code rolls the NPC's
  side and gives the DM the outcome in the same turn.
- An Extended Test keeps its own running total on the sheet.
- The few rolls the rules let a GM make unseen for a player are made with the character's real
  numbers.
- Fortune comes back at the start of a session without the DM doing sums.

Generic: nothing in the code knows a campaign, a place, a PC or a player.

## What the books say

All Core Rulebook unless said. Own words; the page is the source.

| Fact | Where |
| --- | --- |
| A test is rolled only when failing matters; the GM sets the difficulty | pp. 149-151 |
| Opposed Test: both sides roll, the higher SL wins even when both failed; equal SL, the higher tested Skill or Characteristic wins; no difficulty given means Challenging for both; the winner's margin is the difference | p. 153 |
| Extended Test: the SL of several rolls are added toward a target; if the total ever falls below 0, the next roll starts again from nothing | p. 154 |
| Option, Extended Tests and 0 SL: a pass adds at least +1, a fail takes off at least 1. An option we do not use | p. 155 |
| Fortune returns to the character's Fate at the start of each session | p. 170 |
| Luck: maximum Fortune is Fate plus the times Luck was taken | p. 140 |
| The GM may roll in secret on a player's behalf where knowing a roll happened would give the secret away (a talent's text, and "The Latest News") | pp. 140, 198 |
| Assistance: +10 for each helper, the best chance rolls | p. 155 (already live: `assistance-rule.md`) |

## What is already there (so nothing is built twice)

- **`> Test for <PC>:` lines and gold buttons** (`malus-narrator/panel.js`, `offers.js`): the DM's
  line makes a button that rolls the test at the DM's difficulty and modifier, and the player's roll
  comes back to the DM as a roll turn. This brief adds words to that line; it does not replace it.
- **The round-end pass** (`round-end.js`, `round-end-engine.js`): already opens a PC's test in the
  window that plays them (`windowOf`, `openTest`), rolls an NPC's test in the open with no dialog
  (`setupSkill` with `skipDialog` and `rollMode: "publicroll"`, then `roll()`), reports a PC whose
  player is away, and keeps its own tests out of the roll turns the DM gets (`isRoundEndTest`). The
  test engine is those patterns made general and moved to one place; `round-end.js` then calls it.
- **Food and water (#80, queued)** designs a daily test that opens by itself and a `pass` that stops
  at the dawn a PC's test is due. It uses the same engine when it is built after this.
- **The fight engine** (`fight.js`, `combat.js`) runs the system's Opposed Test for attacks. Opposed
  Tests outside a fight are the DM's by hand today (guide, "Opposed Tests").
- **The roll desk (#54, sandbox only)** hands routine roll turns to Haiku. Corruption, Extended and
  Opposed Tests stay with the Sonnet DM; this brief does not change that. What changes is that the
  sums arrive done.
- **The system** (WFRP4e 10.1.2, read from its public source, not yet run by us for these): an
  Extended Test is an item (`extendedTest`) with a target, a running total, "failing decreases",
  "negative possible" and what happens on completion; `actor.setupExtendedTest(item)` rolls one
  step. A character's Fortune is `system.status.fortune.value`.
- **GM Toolkit 9.2.0 (installed)** has a Reset Fortune macro and a silent group test
  (`research/foundry-automation/helper-modules.md`). Neither is used: its "party" is every login's
  assigned character, so it can miss the PC played from the Gamemaster login and take in sandbox
  copies, where our `party.js` knows who is playing; and its blind roll is shown to every GM
  window, Dustin's included, where an unseen roll must reach the DM alone.
- **Known bug 6** (`research/foundry-automation/system-outside-attacks.md`): a test window closed
  without rolling throws inside the system. `round-end.js` `patchSystem` already catches it; the
  engine keeps that guard.

## Decisions

### Dustin's answers, round 1 (asked 2026-12-03 11:27 PM ET; "recc" to all eight, 11:57 PM ET; numbered as asked)

2. **A forced test left unrolled stays owed.** It reopens when asked, shows as a gold button, and the
   DM is told who owes it. Code never rolls it for the player and never fails it for them.
6. **A PC's roll made unseen: yes, but narrow.** Only for noticing something hidden (Perception,
   Intuition, or a talent whose text says the GM rolls), with the character's real numbers, the
   result to the DM alone, and never for a test where failing costs the character anything.
7. **Real dice in Foundry for an NPC's roll that is not an attack**, shown in the open, at a little
   more usage than a number the DM makes up.

### Dustin's answers, round 2 (2026-12-03, "recc" to all three, 11:58 PM ET)

3. **The queue.** The eight automation builds go at the end of the build queue, after routine blows (#88), in
   this order: tests by code Build 1, Psychology, magic and prayers Build 1, Corruption, disease and healing
   Build 1, disease and healing Build 2, tests by code Build 2, shopping. This brief's Build 1 is first and its Build 2 seventh.

### Settled by earlier answers (told, not asked)

- An NPC always takes a test the rules allow, rolled by code in the open; a PC's test is the
  player's own in the player's window; nothing waits on a window nobody answers (#68, 2026-11-24).
- The system's own roll is used wherever it follows the book (#60 answer 3).
- Open dice at the table (`table-rules.md`), so an NPC's roll is public unless the DM says hidden.
- An away player's character is not rolled for (round end, food and water).
- Rule Zero: code never chooses for a PC. An owed test is a rule's demand, not a choice.

## How it works

### Build 1: the test engine, owed tests, NPC dice, Fortune

**The engine.** New `malus-narrator/tests-engine.js` (pure: who rolls, what is owed, what to say)
and `tests.js` (Foundry: opening, rolling, the socket). One call, `giveTest(actor, spec)`, where
`spec` names the skill or characteristic, the difficulty, a modifier, a short reason, and what to do
with the result (a callback for the caller). The engine runs in the table GM's window (the first GM
not named Claude), like the round-end pass.

- **An NPC** (no player owns it, or it is a hireling): rolled at once, no dialog, public, speaker
  the NPC's token. The result goes back to the caller.
- **A PC whose player is in the game**: the test opens in the window that plays them, with the
  difficulty and modifier set. It is also put on the owed list.
- **A PC whose player is away**: not opened, not rolled. The caller is told "away", and says so to
  the DM.

**Owed tests (decision 2).** The owed list is a world flag (it survives a reload). Each entry: who,
what test, why, who asked (which rule), when. While an entry stands:

- The player sees a gold button in the panel's pending list, worded by the reason ("Cool, Fear 2:
  the troll"), which opens the same test again. Closing the window leaves the button.
- Each prompt to the DM carries one line, "Owed: Miri, Cool for Fear 2 (the troll)", inside the
  `[Table state ...]` block. The DM may remind the player in the story's voice. It may not narrate
  the result of a test that was not rolled.
- When the player rolls it, the entry goes, the caller's callback runs (the rule's result is
  applied by code), and the DM gets one line with the result. The roll is not also sent as an
  ordinary roll turn (the `isRoundEndTest` pattern, made general: `isEngineTest`).
- The DM can drop an owed test that no longer applies with `> Do: owed drop <PC>[, <test>]` (the
  troll is dead, the scene is over). A fight's end drops what the fight alone asked for and says
  which.
- Nothing times out. A test still owed when the session closes is in the scribe's notes and is
  still owed at the next session.

**NPC dice (decision 7).** A new DM Helper action, called like the others
(`execute-macro {macroId: "DM Helper", args: {action: "roll", ...}}`), so the result comes back in
the same turn:

    roll {who: "Orc Boss", test: "Cool", difficulty: "challenging", mod: -10, why: "the bluff", hidden: false}

- `who` is a token on the scene first, then a world actor by name. `test` is a skill or a
  characteristic on that sheet; a skill the NPC does not have is rolled on its characteristic, as
  the system does. No sheet at all (an incidental NPC): `target: 35` in place of `test`, and code
  rolls 1d100 against it in the open and works out SL by the system's own function.
- It is rolled by the engine in the open. `hidden: true` whispers the roll to the hidden Claude
  login alone, so nobody at the table sees it, Dustin's own window included; the action log has it.
- The answer: "Orc Boss Cool 41: rolled 27, +1 SL, Success". The DM tells the outcome from that.
- It refuses a PC (a PC's test is the player's), and an attack (that is an `> Attack:` line).
- The guide's "NPC rolls" bullet changes: any roll of an NPC's that is not an attack is this
  action; the DM never invents a die.

**Fortune at session start.** When the session-start ready check closes (`ready.js`, the same
moment the opening plays), code sets each PC in the game to their maximum Fortune (Fate plus Luck,
read from the sheet, the system's own maximum if it has one) and adds one line to the prompt that
closes the check: "Fortune reset: Miri 3, Gundrik 2, Lambert 3". A player who joins later the same
session gets theirs on joining, once a session. `> Do: sheet <PC>, fortune N` stays for odd cases.
The guide's "Before each session" step 5 becomes "Fortune is reset by code when the ready check
closes; the prompt says so".

### Build 2: Opposed Tests outside a fight, Extended Tests, the unseen roll

**Opposed Tests.** The test line gains an ending:

    > Test for Gundrik: Charm, Challenging, against Sergeant Holst's Cool
    > Test for Miri: Stealth, Hard (-20), against the watchman's Perception, Average for them, hidden
    > Test for Lambert: Gamble, against 45

- The player's button rolls their side as today. When that roll lands, code rolls the other side
  through the engine (the named NPC's skill; or 1d100 against the number given, for an NPC with no
  sheet), and the roll turn the DM gets carries both results and the outcome by Core p. 153: who
  won, by how much, and the tie-break used. `hidden` hides the NPC's side from the table.
- No difficulty for the other side means the same as the PC's (the book's default is Challenging
  for both; a situation's modifier usually counts for both).
- Where the system's own Opposed Test can be started by code outside a fight without a target
  click (the probe decides), it is used. If not, our comparison is used; the numbers are the same.
- PC against PC (`pc-vs-pc.md`): `against Gundrik's Perception` where Gundrik is a PC gives that
  player a gold button too, and the outcome comes when both have rolled. Neither is rolled by code.
- Size in an Opposed Strength Test (Core p. 341, in the guide today) is told in the outcome line:
  code names the Size steps and the book's result.

**Extended Tests.**

    > Test for Miri: Pick Lock, Hard (-20), extended 5, the strongroom lock

- Code puts the system's Extended Test item on the sheet (target 5, failing decreases, no negative
  totals, removed on completion) and the button rolls it. Each roll's turn says "Pick Lock, the
  strongroom lock: +2 SL, 2 of 5". The button stays until the target is reached or the DM ends it
  (`> Do: extended drop <PC>, <name>`). A total that would fall below 0 is 0 (Core p. 154).
- The name is what the player sees on the sheet and the button. A second line with the same name
  for the same PC carries on the same test; it does not start a new one.
- Trade and crafting tests with a talent's bonus SL are whatever the system's scripts already add.

**The unseen roll (decision 6).** A DM Helper action:

    notice {who: "Miri", test: "Perception", difficulty: "hard", why: "the tripwire"}

- `who` is one PC, several, or `everyone` (each PC in the game on the players' scene): one call,
  one answer with each result, so a whole party's Perception is one step for the DM.
- Allowed tests are a short list in `dm-kit/foundry/unseen-rolls.json`: Perception, Intuition, and
  any talent whose own text says the GM rolls. Anything else is refused with the reason.
- It is rolled with the character's real skill, talents and Conditions, whispered to the hidden
  Claude login alone. The player sees nothing. It spends no Fortune and can be neither rerolled nor
  pushed, since the player does not know of it.
- It is refused where failing costs the character (damage, a Condition, Corruption, a lost thing):
  the action takes a `cost: false` the DM must state, and the guide says when that is honest.
  Noticing or not noticing is the only outcome.
- The action log keeps every one, so the table can audit them afterwards. The players' guide
  (`dm-kit/players-guide.md`) gains two sentences saying this happens and when.
- Rule Zero is kept: the roll decides only what the DM tells the player their character notices.

**NPC rule windows.** A general watcher in the engine: when a test window opens in the table GM's
window for an actor no player owns, and its title names a rule's effect (a poison, a spell, a
Condition), code submits it in the open, as the round-end pass does for its own. This is #68's
"code presses NPC cards" for tests that scripts open at odd moments. A window opened by Dustin's
own click on an NPC's sheet is left alone (it has no effect in its title).

### The guide's cap (both builds)

The guide (`dm-kit/CLAUDE.md`) is at its cap (`test_pages.py`: 149,000 bytes since guide look-ups #89 Build 2). This build adds
no net bytes to it: the by-hand steps it takes out pay for the few rule lines it adds, and the how-to goes in
a part, `dm-kit/guide/<subject>/<part>.md` (3 KB at most, first line `When: ...`), listed in
`dm-kit/guide/parts.json`. Where code raises the moment the part rides on that prompt (an `event`); where a
helper's answer starts it, on the answer (`tool`, live since #89 Build 2).

## Out of scope (do not build)

- Any change to how attacks are rolled (fight engine, #88 routine blows).
- The roll desk's split of work (#54). Opposed and Extended Tests stay with the Sonnet DM.
- A timeout that rolls or fails an owed test.
- Unseen rolls for anything but noticing. No secret Corruption, no secret Fear.
- Combined Skill tests (Core p. 155, an option).
- The Extended Tests and 0 SL option.
- XP and the system's XP card (bug 1); `> Do: xp` stays.
- New modules.

## What it touches

- `dm-kit/voice/foundry-module/malus-narrator/`: new `tests-engine.js`, `tests.js`; `narrator.js`
  (loads them); `round-end.js` (calls the engine, behaviour unchanged); `panel.js` and `offers.js`
  (owed buttons, `against`, `extended`, `isEngineTest`); `do.js` (`owed drop`, `extended drop`);
  `ready.js` (Fortune at the check's close); `party.js` (read only).
- `dm-kit/foundry/dm-helper.js`: the `roll` and `notice` actions; `status` and the table state
  block gain the Owed line. `dm-kit/foundry/unseen-rolls.json` (new) and its deploy-map line.
- `dm-kit/panel/`: `do_lines.py` and `do-config.json` (the new forms), `roll_desk.py` and `gate.py`
  (they read test lines: the new endings must parse), `opening.py` or `ready.py` (the Fortune line
  in the closing prompt), their tests.
- `dm-kit/CLAUDE.md`: "NPC rolls", "Opposed Tests" (shorter: code compares), a one-line "Extended
  Tests" bullet, "Before each session" step 5 (and `guide/session/start.md`), the Owed line.
  `dm-kit/guide/` and `parts.json`: a part for the unseen roll, carried by the `notice` answer.
  See "The guide's cap" below.
- `dm-kit/table-rules.md` (owed tests, unseen rolls), `dm-kit/players-guide.md`, `CONTEXT.md`
  (new terms: **Owed test**, **Unseen roll**, **Test engine**).
- `dm-kit/sandbox/check.json`, `tests.md`; `tools/test/` (new `tests-engine.test.mjs`, more in
  `offers.test.mjs`, `do.test.mjs`); `dm-kit/build-test/tests-by-code/` (the PC step's script).
- It shares `dm-helper.js`, `panel.js` and `dm-kit/CLAUDE.md` with other builds: one at a time.

## How to check it worked

In the cloud, before the push: `node --test tools/test/*.test.mjs` with new tests for the engine
(NPC, PC here, PC away; the owed list's add, roll, drop, reload; `isEngineTest`), the line grammar
(`against`, `Average for them`, `hidden`, `against 45`, `extended N`, a name), the Opposed outcome
by Core p. 153 with its tie-breaks, the Extended total with the floor at 0, the unseen roll's
allow-list and refusals; the panel unit tests (`python3 -m unittest discover -s dm-kit/panel -p
"test_*.py"`); `node --check` on each changed script; a parse of each changed JSON file.

The PC step (`docs/agents/pc-step.md`), in the sandbox on the PCs' copies and sandbox tokens, after
a world backup, with forced dice where a roll decides.

### Build 1, PC step

1. **Probe** (read only): that `setupSkill` with `skipDialog` rolls an NPC's characteristic when
   the skill is missing; where the system keeps maximum Fortune and what Luck adds; that a test
   opened for a player's window by socket carries the difficulty.
2. `giveTest` on a sandbox NPC: a public card, the NPC as speaker, the result back to the caller.
3. `giveTest` on a copy whose player is in: the window opens there; an Owed line is in the next
   table state; the gold button is in that player's panel.
4. Close the window: no error, the button stays, the Owed line stays. Press the button: the test
   opens again. Roll it: the entry goes, the callback ran, the DM got one line and no second roll
   turn.
5. F5 in the Gamemaster window with a test owed: it is still owed.
6. `> Do: owed drop`: the entry and the button go.
7. A copy whose player is away: nothing opens, the caller is told "away".
8. `roll` on a sandbox NPC: real dice, public; `hidden: true`: only the Claude login has the
   message (checked from a player login where there is one, else from the message's whisper list);
   `target: 35`; refusals for a PC and for an attack.
9. The round-end pass still passes its own PC step checks (`dm-kit/build-test/round-end/`).
10. Ready check closed in the sandbox: each copy's Fortune is at its maximum, the closing prompt
    has the line; a copy with Luck gets Fate plus Luck; a late joiner gets theirs once.
11. The "Sandbox check" macro is green with its new lines. Nothing reached the campaign PCs.

### Build 2, PC step

1. **Probe**: whether the system's Opposed Test can be started by code between two actors outside
   a fight with no target click; the Extended Test item's field names as they are in the world.
2. `against <NPC>'s <skill>`: the player's roll, then the NPC's roll in the open, then one roll
   turn with both and the outcome. A forced tie uses the higher skill. `hidden` hides the NPC's.
3. `against 45`: a plain d100 against 45, SL right.
4. PC against PC: two buttons, the outcome only when both rolled.
5. `extended 5`: the item is on the sheet; three forced rolls give "2 of 5", "1 of 5" (a fail takes
   off), "5 of 5" and the item is gone; a total below 0 reads 0; `extended drop` removes it.
6. `notice`: the whisper is the Claude login's alone, the player's window shows nothing, the
   action log has it; `test: "Endurance"` is refused; `cost: true` is refused.
7. An NPC rule window (a sandbox NPC given a poison by its script) is submitted in the open; a
   window Dustin opens from an NPC's sheet is left alone.
8. The "Sandbox check" macro is green. Nothing reached the campaign.

Watch list (only a real table proves these): a player on their own PC sees the owed button and can
roll it; two players each with an owed test do not see each other's buttons.

## Readings told to Dustin, not asked

- An owed test never times out and is carried into the next session.
- A hidden NPC roll goes to the Claude login alone, so Dustin does not see it either: he plays
  Gundrik from the Gamemaster window. The action log keeps it.
- An Opposed Test's other side has the PC's difficulty unless the line says otherwise.
- An Extended Test's total stops at 0, never below (Core p. 154, read as the system has it).
- The unseen roll spends no Fortune and cannot be rerolled.
- A hireling is rolled by code like any NPC.
- (Build 2) PC against PC runs one side after the other: the line's PC rolls first, and the other player's gold button
  comes when that roll lands. Neither side is rolled by code.
- (Build 2) Several PCs on one line against the same NPC meet one roll of the NPC's (the watchman makes one Perception
  test against each sneaker's Stealth), and a Fortune reroll meets the same roll.

## As built: Build 2 (2026-12-15, thread "Build tests by code Build 2", branch `claude/project-thread-eeuxbo`)

**The line.** `tests-engine.js` `lineEnds` reads a test line's endings: `against <who>'s <test>` (also `<who>s' <test>`),
`against N` (1 to 200), `<Difficulty> for them` or `+/-N for them`, `hidden`, `extended N[ SL]` (1 to 30) and the
Extended Test's name (the plain part after `extended N`, else the one before it). The roll desk leaves `against` and
`extended` lines to the DM (`roll_desk.py` `test_lines`); `gate.py` needed no change.

**Opposed Tests.** The player's roll goes as today; `panel.js` hands it to `MalusTests.opposed`, which the table GM's
window takes (an 8-second answer, else the panel sends the plain roll with a "compare by hand" note). The table window
rolls the other side with the engine (`rollNPC`: the NPC's sheet by a token on the players' map first, then a world
actor; `target` for a bare number) and sends one roll turn, `src: "opposed"`, with both results and the outcome
(`opposedOutcome`, `opposedText`). The other side is rolled once a line and a reply (kept 30 minutes): several PCs on one
line and a Fortune reroll meet the same roll. The system's own Opposed Test is not used outside a fight (it starts from a
target or a message; the PC step's probe reports it). Size goes into the outcome only when both sides test Strength.
`hidden` cuts the other side's numbers and the outcome out of every login's panel history (`private.js`) and out of
what Table help reads (`table_hand.py`); the bridge's prompt keeps them. The words both look for are exported by
`tests-engine.js` (`OPPOSED_BY_CODE`, `HIDDEN_SIDE`; `test_table_hand.py` keeps the Python copy in step). The tie-break
for a skill the NPC lacks is the characteristic the system rolled (its target less the line's difficulty and modifier).

**PC against PC.** Sequential, never rolled by code: when the line's PC has rolled, the table window gives the other PC
an owed test (asker `"opposed"`, the first side kept on the entry) and the DM is told to wait; that player's roll brings
the outcome through Build 1's `[Owed test rolled ...]` line. A second PC on the same line joins the same owed entry. The
other player's gold button therefore appears once the first side is rolled (reading told to Dustin). A player away:
the DM is told to rule it another way.

**Extended Tests.** The system's own `extendedTest` item (target N, failing decreases, no negative totals, removed on
completion), our flag `malus-narrator.extended` holding the line's name, test, modifier and SL bonus. The table GM's
window puts it on each PC the line names as the reply comes in (`panel.js putExtended`, `tests.js extendedFromLine`:
once a line, the key kept in that browser; a line older than 10 minutes, a reload replaying the history, makes nothing;
`everyone` is each PC whose player is in). Where the table's window shows another mode than the reply's, the player's
first click makes it in their own window (the owner may make items). The sheet's Extended
Tests are gold buttons in that player's panel ("Pick Lock: the strongroom lock, 2 of 5") across sessions; the line's
own button hides once the item is there. Each roll's turn (`src: "extended"`) ends "Extended Test, Pick Lock, the
strongroom lock: +2 SL, 2 of 5." `> Do: extended drop <PC>[, <name>]` (`do_lines.py`, `do.js`, `tests.js extendedLine`).

**The unseen roll.** DM Helper `notice {who, test, why?, difficulty?, mod?, cost: false}`; `who` a PC, several or
`everyone` (in the game, with a token on the players' map). The allow-list is `dm-kit/foundry/unseen-rolls.json`
(Perception, Intuition; Sixth Sense and Nose for Trouble as Intuition, only for a PC with the talent), deployed beside
the DM Helper; `tests.js` keeps the same list if the file is missing. Rolled by `rollNPC` hidden with the PC's sheet;
`isUnseen(test)` keeps it from the panel (no tip, no turn) and from the spend reminders (`options.js`).

**NPC rule windows.** `tests.js onRuleWindow` on `renderApplicationV2`: a GM window that is the table's or the Claude
login's, an actor no player owns, a title whose ` - ` tail names one of the actor's effects (`namesEffect`, the round
end's): marked with `taken.js` (round-end.js and fight.js take theirs first) and submitted public.

**Guide.** The Opposed bullet is shorter (code compares); one new line for Extended Tests; the NPC rolls bullet names
`notice`. Parts `guide/helper/opposed.md` (in the Look-ups table) and `guide/helper/notice.md` (tool `DM Helper/notice`).
Guide 127,665 bytes.

**PC step.** `node dm-kit/build-test/tests-by-code/test-tests-b2.mjs` (checks 1 to 8; the player's rolls are kept from
the bridge by `globalThis.MalusRollsDry`, a dry run in `panel.js send`), then `node dm-kit/build-test/sandbox/test-check.mjs`
(new lines dh-notice-refused, dh-notice-cost, do-extended-drop). It settles: whether `setupExtendedTest` passes our
context through (the forced die, `malusOwed`), the Extended Test item's field names, the system's Opposed Test outside a
fight.

**PC step run 1 (12-15, a138592): 10 FAIL, three found in the build, the rest in the test.** Found: (1) just after an
owed roll the engine took ANY test of that PC as its own for 3 s, so an Extended roll 0.6 s later went untold; the mark
now holds only that same roll. (2) WFRP4e 10.1.2's `setupExtendedTest` sets `context.fields` anew (difficulty from the
item, the rollMode): a line's modifier and SL bonus now ride in `malusFields`, which `panel.js patchSetup` puts back.
(3) Probes: the Extended Test item's fields are as written; `game.wfrp4e.opposedHandler` needs a target or a message, so
our comparison stands. The test now reads the gold buttons on the DM's chat message too, counts the NPC's cards by id,
reads each Extended roll's own send, and checks a modifier on an Extended line.
**Run 2 (bb07ba6):** the modifier fix works (Cool 46 + Average 20 + 20 = 86). Found: 10.1.2's SkillTest (class TestWFRP)
keeps its setup context as `test.options` (`preData.options`); `context.extended` is only the other class's, so the
engine never knew its own Extended rolls and they went to the DM as plain tests: `itemRef` now reads `test.options`
first. The test's chat read crashed on an old card (reading `system.test` rebuilds a test): speaker and time first.
**Run 3 (64b8187):** all of the build's checks passed (Extended rolls told with their totals, +20 counted, no spend note
for the unseen roll); one FAIL was the test's own time margin in check 7, now counted by card id.
**Run 4 (80c81fe): PASSED.** `test-tests-b2.mjs` all checks passed; the Sandbox check 184 of 185 green, its one red line
the known do-options (no player in the game for the copy during the check), the three new lines green. Owed: Dustin's own
look at a sandbox night (test card lines opposed-test, extended-test, unseen-roll).

**For shopping #95's haggle:** an Opposed Test between a PC and a seller is a test line `against <seller>'s Haggle`;
code that needs the comparison itself can call `opposedOutcome` / `opposedText` in `tests-engine.js`.
