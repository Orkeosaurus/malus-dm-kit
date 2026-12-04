# Brief: Psychology (Fear and Terror started by code)

Status: DRAFT, written on the recommended answers. Round 1 was asked 2026-12-03, 11:27 PM ET
(question 1 is this brief's, question 2 is shared with `tests-by-code.md`); Dustin has not answered
yet. Nothing under "Decisions" is his decision until he has. Not built. Decides ticket #69 (the
automation map #60: ranks 6, 7, 13 and 19 in `research/foundry-automation/takeover-list.md`).
Thread: "Design the open Foundry automation items" (design, Fable, 2026-12-03).
Build: one build, an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9).
**Needs `tests-by-code.md` Build 1** (the test engine and owed tests). The round-end pass (#75,
live) already carries a Fear on from round to round; this brief is how a Fear or Terror *starts*.

## Goal

When a creature that causes Fear or Terror faces the party, the rule runs without the DM doing
anything by hand and without anyone forgetting it: the right characters test Cool at once, a failed
Terror gives the right number of Broken, the Fear that follows is the system's own (so the round end
carries it on), the feared creature's name is kept, and Fear's side rules are applied when a token
moves. The DM starts one outside a fight with one line. Generic: nothing in the code knows a
campaign, a creature or a PC.

## What the books say

Core Rulebook. Own words; the page is the source.

| Fact | Where |
| --- | --- |
| Psychology Test: a Cool Test, the difficulty set by the GM, taken when the thing is met; a pass lasts the encounter | p. 190 |
| Fear (Rating): to overcome it, an Extended Cool Test to the rating, tested again at the end of each round. Until then: -1 SL on every test to affect the source; no moving closer to it without a Challenging (+0) Cool Test; if it comes closer, a Challenging (+0) Cool Test or gain a Broken | p. 190 |
| Terror (Rating): on first meeting it, a Cool Test; a fail gives Broken equal to the rating plus the SL below 0. After the test, pass or fail, the creature causes Fear at the same rating | p. 191 |
| Size: an aggressive creature larger than you causes Fear, and Terror if it is two or more steps larger; the rating is the number of steps | p. 341 |
| Fear and Terror as Creature Traits, Immunity to Psychology | pp. 338-342 |
| Animosity, Hatred, Prejudice (a Psychology Test or be subject to it), Frenzy (a Willpower Test the character chooses to make) | pp. 190-191 |
| Broken: must flee; a Cool Test at the round's end, if not Engaged, takes one off | p. 168 |

## What is already there (so nothing is built twice)

- **The system starts nothing by itself.** At a fight's start the first GM gets a whisper, speaker
  "Fear & Terror" (`system/combat.js`, `checkFearTerror`): every combatant with the Fear or Terror
  trait, and every pair of unlike-sided combatants where one is larger. Each is a link the GM must
  click, then choose targets, then press Apply. Nobody at our table clicks it: the active GM is the
  hidden Claude login.
- **`actor.applyFear(rating, name)`** puts the system's Fear on a character (an Extended Test item
  with the rating as its target and the source's name kept) and rolls the first Cool Test in that
  window. **`actor.applyTerror(rating, name)`** runs the Terror effect's script and drops the name
  (bug 5); if its test window is closed unrolled it throws and nothing is applied (bug 6).
- **The round-end pass (#75, live)**: a real Fear is retested each round, a PC's in their own
  window, an NPC's by code in the open; the system's own Fear reminder is dropped. Broken's
  shake-off is the DM's to call, named in the facts line as "may test" (round-end answer 10).
- **The guide** today: "Psychology limits what a PC may do. State the effect in `> ` lines; the
  player says what their PC does within it", never set a bare "fear" status, and after a failed
  Fear or Terror test ask "What do we see of <PC>?" (Rule Zero).
- **Token moves by line**: NPC state and movement (#24) `> Move:` and the fight engine's charge.
- **The "Combat started" message** (`malus-narrator/combat.js`, where the initiative order is
  told) is where the fight-start list goes.

## Decisions

### Round 1 (asked 2026-12-03; written on the recommended answers, waiting for Dustin)

1. **At a fight's start code starts Fear and Terror by itself**, from the creatures' own traits and
   from Size. Outside a fight the DM starts one with a line.
2. **A Fear or Terror test left unrolled stays owed** (see `tests-by-code.md`). Code never rolls or
   fails a player's.

### Settled by earlier answers (told, not asked)

- NPCs are tested too, by code, in the open (#68).
- Broken's shake-off stays the DM's to call (round-end answer 10).
- The system's Fear is used as it is; only Terror is our own flow, because the system's loses the
  name and breaks on a closed window (#60 answer 3: our code where the system gets it wrong).
- What a frightened PC does is the player's (Rule Zero). Code applies numbers; the DM states the
  limit; the player plays it.

## How it works

**The line** (new `> Do:` forms in `do.js`):

    > Do: fear 2, Troll
    > Do: terror 3, the thing in the well, on Miri and Lambert
    > Do: fear 1, Ogre Bodyguard, on Goblin 1, Goblin 2, -10 it is chained

- The source is a token on the scene where there is one (then the side rules and the -1 SL work),
  else free words.
- No `on`: the party, meaning each PC in the game on the players' scene and the hirelings with
  them. `on <names>` is exactly those tokens, NPCs allowed.
- A difficulty word or `+/-N reason` sets the Cool Test (default Challenging).

**At a fight's start, and when a creature joins one.** Code makes the system's own list (the Fear
and Terror traits with their ratings; Size between tokens of unlike disposition where the larger
one is hostile to the smaller), drops the system's "Fear & Terror" whisper before it is made, and
starts each one. The "Combat started" message gains a part: "Fear 2, Troll: Miri, Gundrik, Lambert
test Cool. Terror 2, Giant (Size): Goblin 1 broke (Broken 3), Goblin 2 held."

- A neutral token's Size starts nothing (the book says aggressive). The DM starts it by a line if
  it turns on someone.
- A trait wins over Size where both apply and the trait's rating is not lower; else the higher
  rating wins. Terror wins over Fear from the same creature.

**Starting a Fear.**

- A PC: the engine gives the system's own Fear (`applyFear` with the source's name) in the window
  that plays them. Its first Cool Test is an owed test; while it is unrolled the Fear already
  stands, as the system has it.
- An NPC: `applyFear` from the table GM's window, the test rolled in the open.
- The result line to the DM: who is afraid of what, and who overcame it at once.

**Starting a Terror** (our flow, around bugs 5 and 6).

1. The engine gives a Cool Test, "Terror 3: the thing in the well". A PC's is owed; an NPC's is
   rolled in the open.
2. A fail: code adds Broken equal to the rating plus the SL below 0.
3. Pass or fail: the Fear starts at the same rating, with the source's name, as above. The Cool
   Test just rolled is not counted toward that Fear; the Fear's own first test follows.
4. One line to the DM with all of it. After a PC's failed test the DM asks that player what we see
   of their character, as the guide says now.

**Who is skipped.**

- A character with Immunity to Psychology, or with a system effect that makes them immune to this
  source (read from the sheet by the probe).
- A victim who already overcame this kind of creature in this encounter, or is afraid of it now.
  "Kind" is the source's actor, so six goblins of one actor are one Fear at the highest rating, not
  six. An encounter is the fight, or outside one the round counter's run or the scene.
- A PC whose player is away: not tested, named to the DM.
- Fearless and its like, where the talent's words name what it covers: code cannot read free text,
  so the test is given and the DM's line adds "Gundrik has Fearless (Greenskins)". The DM drops the
  owed test with `> Do: owed drop Gundrik` if it applies.

**The -1 SL.** The probe finds whether the system's Fear already takes 1 SL off when our code rolls
with no dialog against the feared creature (a gold button, the fight engine's attack). Where it
does not, the fight engine and the test button take it off for an attacker afraid of their
target's kind and say so in the line. Never twice.

**Fear's side rules, when a token moves** (in a fight or under the round counter).

- *The source comes closer.* When the source's `> Move:` or charge ends nearer to an afraid
  character than it began, the engine gives that character a Challenging (+0) Cool Test (a PC's is
  owed, an NPC's rolled); a fail adds one Broken by code. Once for each of the source's moves.
- *The afraid character goes closer.* When an afraid PC's token ends a move nearer to the source,
  the engine gives the Challenging (+0) Cool Test at once and tells the DM the result. Code does
  not block the token or put it back: on a fail the DM says the character cannot close this turn
  and the player chooses again. (Round 2 asks Dustin this.) An afraid NPC moved closer by the DM's
  own `> Move:` is tested by code first, and the move is refused on a fail.

**Psychology the DM still calls.** Animosity, Hatred and Prejudice compel a character, and Frenzy
is a choice: both are the DM's to call with a `> Test for <PC>:` line and the limit stated, as
today. Code helps in two small ways: the DM Helper's `status` names each PC's Psychology traits in
one line, and an NPC's own Psychology Test (an orc with Animosity meeting the elf) is the `roll`
action. The probe reads what the system's scripts on those traits add to a roll, so the guide can
say what is already counted.

**The guide.** "Psychology" grows from two lines to a short section: Fear and Terror start by
themselves in a fight; the two lines outside one; what code applies (never apply it again); what
stays the DM's (stating the limit, Broken's shake-off, the other four); the Rule Zero question
after a failed test.

## Out of scope (do not build)

- A marker or status for "subject to Hatred" and the like, or any enforcement of them.
- Blocking or moving a player's token.
- Broken's shake-off by code (decided: the DM's).
- Intimidate, and Fear from spells and prayers beyond what their own scripts do (`magic-and-prayers.md`).
- Mounts and riders as one Size.
- New modules.

## What it touches

- `dm-kit/voice/foundry-module/malus-narrator/`: new `psych-engine.js` (pure: the list, who is
  skipped, the highest rating, nearer or not) and `psych.js`; `combat.js` (the fight-start part,
  a joiner); `do.js` (`fear`, `terror`); `fight.js` and `panel.js` (the -1 SL where the system
  does not); `npc.js` (a source's or an afraid NPC's `> Move:`); `tests.js` (called).
- `dm-kit/foundry/dm-helper.js`: `status` (the Psychology traits line).
- `dm-kit/panel/do_lines.py`, `do-config.json` and their tests (the new forms).
- `dm-kit/CLAUDE.md` (the Psychology section; the Combat section's start), `dm-kit/table-rules.md`.
- `dm-kit/sandbox/check.json`, `tests.md`; `tools/test/` (new `psych-engine.test.mjs`);
  `dm-kit/build-test/psychology/`.
- It shares `combat.js`, `fight.js`, `do.js` and the guide with other builds: one at a time.

## How to check it worked

In the cloud, before the push: `node --test tools/test/*.test.mjs` with tests for the list (traits,
Size by disposition, a neutral token, trait against Size, Terror over Fear), who is skipped, one
Fear for a kind at the highest rating, Broken from a failed Terror (rating plus SL below 0), the
nearer-or-not test, the line grammar; the panel unit tests; `node --check`; JSON parses.

The PC step, in the sandbox on the PCs' copies and sandbox tokens, after a world backup, with
forced dice:

1. **Probe** (read, then one run on a sandbox NPC): `applyFear` from code with a name; what the
   Fear's scripts add to a roll with no dialog; how Immunity to Psychology and Fearless show on a
   sheet; the trait names and where the rating is.
2. `> Do: fear 2, <sandbox troll>`: each copy has the system's Fear with the troll's name, an owed
   Cool Test and a gold button; the DM's line names them.
3. A forced pass at +2 SL overcomes it at once; a forced fail leaves it, and the round end retests.
4. `> Do: terror 3, ...` with a forced fail at -2 SL: Broken 5 on that copy, then a Fear 3 with the
   name. With a forced pass: no Broken, the Fear 3 still starts.
5. The Terror test's window closed unrolled: no error, still owed, nothing applied yet.
6. An NPC victim: rolled in the open, Broken and Fear applied, no window left.
7. A fight started with a Fear-trait creature and a larger hostile creature: no "Fear & Terror"
   whisper; the "Combat started" message has the part; each victim is started once.
8. A second creature of the same actor joins: no second Fear. A neutral large token: nothing.
9. A copy with Immunity to Psychology is skipped. A copy whose player is away is named, not tested.
10. An afraid copy attacks the feared token: -1 SL once (by the system or by us, never both).
11. The source's `> Move:` nearer: an owed Challenging Cool Test; a forced fail adds one Broken.
12. An afraid copy's token dragged nearer: the Cool Test opens, the DM gets the result, the token
    stays where the player put it.
13. `status` names the copies' Psychology traits.
14. The "Sandbox check" macro is green. Nothing reached the campaign.

Watch list (a real table): a player on their own PC gets the Fear window and the button; the
fight-start part reads well aloud.

## Readings told to Dustin, not asked

- A passed Terror test still leaves the Fear to overcome (Core p. 191).
- The Terror test does not count toward the Fear's Extended Test.
- Several creatures of one kind are one Fear at the highest rating; different kinds are separate.
- Having overcome a creature's Fear lasts the encounter (Core p. 190, the Psychology Test).
- Size causes Fear only from a hostile token.
- Fearless is named to the DM, not applied by code.
