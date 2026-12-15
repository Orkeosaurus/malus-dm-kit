# Brief: Corruption (exposure tests, the limit, the fight's end)

Status: BUILT, PC step PASSED 2026-12-15 (main 8d2436b + test fix 772d447); issue #92 closed. Was READY TO BUILD: Dustin answered "recc" to all eight round 1 questions
(2026-12-03, 11:57 PM ET) and "recc" to all three round 2 questions (11:58 PM ET), so every answer
under "Decisions" is his decision: do not re-ask. Spec issue: #92. Decides ticket #70 (the automation map
#60: ranks 5, 10 and 13 in `research/foundry-automation/takeover-list.md`), less the mutation card, which
Fallen to Chaos (#82, `fallen-to-chaos.md`, decision 13) already took.
QUEUED (his round 2 answer 3): at the end of the build queue, after routine blows (#88): the fourth of the
eight automation builds, after magic and prayers Build 1. (Since 2026-12-04 magic and prayers Build 2 is
queued between them on Dustin's word, so this build follows that one: `magic-and-prayers.md`.)
Thread: "Design the open Foundry automation items" (design, Fable, 2026-12-03).
Build: one build, an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9).
**Needs `tests-by-code.md` Build 1** (owed tests) **and Fallen to Chaos Build 1** (the mutation
card). Built before #82, a failed test at the limit ends as it does today, with the DM by hand.

## Goal

When a character is exposed to Chaos, one line from the DM gives the right players the right test
in their own windows, the system works out and writes the points, each player is told privately how
much more they can take, and a character pushed over the limit gets the Endurance test at once, in
their own window, with the mutation card after a fail. At a fight's end the DM is told who actually
touched something tainted, so nobody tests for standing in the same field. The DM stops doing sums
and stops setting numbers on sheets. Generic.

## What the books say

Core Rulebook unless said. Own words; the page is the source.

| Fact | Where |
| --- | --- |
| Exposure is Minor, Moderate or Major, each with its list of causes. Contact with a mutant is Minor. The test is Challenging (+0): Endurance for a bodily taint, Cool for a spiritual one | p. 182 |
| Points gained: Minor 1 on a fail; Moderate 2 on a fail, 1 on a bare pass; Major 3 on a fail, 2 on a bare pass, 1 on a fair pass, none at +4 SL or more | p. 182 |
| A Dark Deal: the player may take a point to reroll | p. 182 |
| More points than Willpower Bonus plus Toughness Bonus: a Challenging (+0) Endurance Test at once; a fail loses Willpower Bonus points and the character mutates | p. 183 |
| Dark Whispers: the GM may offer to take a point off if the player lets the dark turn one act | p. 183 |
| The Corruption creature trait names a strength and points to p. 182 | p. 339 |
| "How Much Corruption?": an option box telling the GM to be sparing with tests from fighting tainted foes | Enemy in Shadows |

## What is already there (so nothing is built twice)

- **The system's exposure card** (`/corruption` and `@Corruption[...]` links): a card with a Resist
  button; whoever presses it gets `actor.corruptionDialog(strength, skill)`, a test whose result
  works out the points and writes them. The roll after the dialog is not guarded: a closed window
  throws (bug 6's family).
- **The limit**: when the number changes, the system opens the Endurance "mutate" test in the
  window whose update changed it (`character.js`, `checkCorruption`). A fail takes Willpower Bonus
  points off and whispers the GMs a table link; nothing more.
- **Fallen to Chaos (#82, queued)**: the mutation card (`> Do: mutate <PC>`, the player's own
  "Roll", "I Deny You!" and "Take it"), the counts and the fall. It says a failed mutate test in the
  player's window posts the card by itself.
- **Our `> Do: sheet <PC>, corruption N`** writes the number with `skipCorruption` and tells the DM
  to call the Endurance test (do.js).
- **At a fight's end** the system whispers the GMs "End Combat - Corruption": a count of creatures
  with the Corruption trait and three links. Nobody at our table clicks it.
- **The fight engine** (`fight.js`, `taken.js`) knows every blow of the fight: who attacked whom,
  in melee or at range, and who lost Wounds to whom.
- **The guide** ("Corruption (Core pp. 182-185)") has the lists, tells the DM to set the new total
  on the sheet and to whisper each player how many more they can take, and keeps Dark Deals and
  Dark Whispers as the player's choice.
- **The roll desk (#54)** leaves Corruption tests with the Sonnet DM. Unchanged.

## Decisions

### Dustin's answers, round 1 (asked 2026-12-03 11:27 PM ET; "recc" to all eight, 11:57 PM ET; numbered as asked)

3. **Corruption from fighting tainted creatures: code names who traded melee blows with them or was
   wounded by them; the DM starts the test, and only for real contact.** No test by itself.
2. **A Corruption test left unrolled stays owed** (see `tests-by-code.md`).

### Dustin's answers, round 2 (2026-12-03, "recc" to all three, 11:58 PM ET)

3. **The queue.** The eight automation builds go at the end of the build queue, after routine blows (#88), in
   this order: tests by code Build 1, Psychology, magic and prayers Build 1, Corruption, disease and healing
   Build 1, disease and healing Build 2, tests by code Build 2, shopping. This brief is fourth.

### Settled by earlier answers (told, not asked)

- The mutation card is Fallen to Chaos's, and it is the player's from start to end (#82).
- A PC's test is the player's own in their own window; a PC's loss is applied by code (#68).
- Dark Deals and Dark Whispers are the player's choice, offered in a whisper (the guide; Rule Zero).
- The system's own test is used: it follows the book's points table (#60 answer 3).

## How it works

**The line** (a new `> Do:` form in `do.js`):

    > Do: corruption minor, endurance, everyone, the warpstone shard
    > Do: corruption moderate, cool, Miri and Lambert, the daemon's gaze

- Strength, then the skill (the DM picks by the book: body or spirit), then who (`everyone` is each
  PC in the game on the players' scene), then the source in a few words, which is shown on the test.
- For each named PC the engine opens the system's own corruption test in the window that plays
  them, at Challenging, and puts it on the owed list. The system works out the points and writes
  them. A PC whose player is away is not tested and is named.
- A hireling or other NPC named in the line is refused: NPC Corruption is not tracked.

**The result.** When the last of them has rolled (or at once for a single PC), the DM gets one
line: "Corruption, minor, the warpstone shard: Miri passed (+1 SL), none. Gundrik failed (-2 SL),
+1, now 3 of 6. Lambert is away: not tested." A roll still owed is named as owed and the line is
sent again, complete, when it lands. The results are not also sent as roll turns.

**The private line.** After a gain, code whispers that player: "Corruption 3 of 6. Three more
before the test for mutation." The DM no longer whispers it.

**Over the limit.** Whenever a PC's Corruption stands over the limit and no mutation test has been
rolled since it went over, a mutation test is owed. That one rule covers every way in:

- The player's own roll or Dark Deal pushed it over: the system opens the Endurance test in their
  window by itself. If they close it, our guard catches the error and the test is owed (button,
  Owed line), and pressing the button opens it again.
- `> Do: sheet <PC>, corruption +N` pushed it over: code opens the test in the player's window
  through the engine, in place of telling the DM to call it.
- A failed one: the system takes the Willpower Bonus points off, and Fallen to Chaos's card goes to
  the player by itself. The DM is told the fail in one line and waits, as #82's guide part says.
- A passed one: the DM is told; the count stays where it is, over the limit, and nothing more is
  owed until the number rises again.

**At a fight's end.** Code drops the system's "End Combat - Corruption" whisper before it is made.
If any creature in the fight had the Corruption trait, the fight's closing facts gain a part:
"Tainted: Mutant 1 and 2 (Corruption, Minor). Gundrik traded melee blows with Mutant 1. Miri was
wounded by Mutant 2 in melee. Lambert: no contact. A test is for real contact only (Enemy in
Shadows, How Much Corruption?): `> Do: corruption minor, endurance, <who>, the mutants`."
The DM decides. Shooting one from across the yard is not contact; grappling one, or searching the
body after, is.

**What stays the DM's.**

- Naming an exposure outside a fight (the lists are in the guide).
- Dark Whispers: offered in a whisper; if the player accepts, `> Do: sheet <PC>, corruption -1`.
- Mentioning a Dark Deal when things are desperate. The player presses it on their own roll.
- A tainted thing carried for a long time: a Minor exposure when the DM judges it has been long
  enough. The DM may set a `watch` or an offstage clock for it; no new counter.
- Points lost by absolution or another story cause: `> Do: sheet`.

**The guide.** In "Corruption": "Set the new total on the sheet" becomes the line above; the whisper of how
many more is done by code; the limit's test opens by itself. The lists of causes stay where they are (a rule
of the game never moves out of the guide, #89). The fight-end part and what "real contact" means are a part
(`guide/rules/tainted-fight.md`), carried by the fight's closing facts when a tainted creature fought.
The guide (`dm-kit/CLAUDE.md`) is at its cap (`test_pages.py`: 149,000 bytes since guide look-ups #89 Build 2). This build adds
no net bytes to it: the by-hand steps it takes out pay for the few rule lines it adds, and the how-to goes in
a part, `dm-kit/guide/<subject>/<part>.md` (3 KB at most, first line `When: ...`), listed in
`dm-kit/guide/parts.json`. Where code raises the moment the part rides on that prompt (an `event`); where a
helper's answer starts it, on the answer (`tool`, live since #89 Build 2).

## Out of scope (do not build)

- The mutation card, the counts and the fall (#82).
- Corruption for NPCs and hirelings.
- Any test started by code without the DM's line (decision 3).
- A counter for time spent near a tainted thing.
- Chaos magic's own Corruption costs beyond what the system's spell scripts do.
- New modules.

## What it touches

- `dm-kit/voice/foundry-module/malus-narrator/`: new `corruption.js` (and a small pure
  `corruption-engine.js`: who is owed, the result line, who touched whom from the fight's record);
  `do.js` (`corruption`; the `sheet` form's over-the-limit branch); `combat.js` and `fight.js` (the
  fight-end part, the dropped whisper); `tests.js` (called).
- `dm-kit/panel/do_lines.py`, `do-config.json`, their tests.
- `dm-kit/CLAUDE.md` ("Corruption"; no net bytes), a new guide part and `dm-kit/guide/parts.json`,
  `dm-kit/panel/pages.py` (its event), `dm-kit/table-rules.md` (real contact only).
- `dm-kit/sandbox/check.json`, `tests.md`; `tools/test/` (new `corruption.test.mjs`);
  `dm-kit/build-test/corruption/`.
- It shares `do.js`, `fight.js` and the guide with other builds: one at a time.

## How to check it worked

In the cloud, before the push: `node --test tools/test/*.test.mjs` with tests for the line grammar,
who is tested and who is refused, the grouped result line (complete, part owed, away), the owed
rule at the limit (over and not rolled since; cleared by a roll; raised again by a new gain), the
contact list from a fight's record (melee blows both ways, wounded in melee, ranged only, none);
the panel unit tests; `node --check`; JSON parses.

The PC step, in the sandbox on the PCs' copies and sandbox tokens, after a world backup, with
forced dice:

1. **Probe**: `corruptionDialog` called for a copy in its player's window by socket; how the
   test's result writes the points; what a failed mutate test leaves on the sheet and in chat;
   where the Corruption trait keeps its strength.
2. `> Do: corruption minor, endurance, everyone, a test`: each copy's test opens in its player's
   window; forced pass and forced fail give none and +1; the grouped line is right; each player
   with a gain has the private line.
3. `moderate` with a forced bare pass gives 1; `major` with forced results gives 3, 2, 1 and 0.
4. A window closed unrolled: no error, owed, the button opens it again.
5. A copy pushed over the limit by its own roll: the Endurance test opens there; closed, it is
   owed; a forced fail takes the Willpower Bonus points off and #82's card goes up.
6. `> Do: sheet <copy>, corruption +3` over the limit: the test opens in the player's window, not
   in the Gamemaster window, and the DM is not told to call it.
7. A sandbox fight with a Corruption-trait creature: no "End Combat - Corruption" whisper; the
   closing facts name who traded melee blows and who did not; no test started by itself.
8. A hireling named in the line is refused with the reason.
9. The "Sandbox check" macro is green. Nothing reached the campaign PCs' Corruption.

Watch list (a real table): a player on their own PC gets the test and the private line; a Dark
Deal pressed by a player at the limit.

## Readings told to Dustin, not asked

- The DM picks Endurance or Cool by the book's rule (body or spirit); the player is not asked.
- A passed test at the limit leaves the count over the limit, and the next gain brings the test
  again (Core p. 183).
- A player who is away is not exposed by code. The DM may start their test when they are back.
- Wounding a tainted creature at range is not contact.
