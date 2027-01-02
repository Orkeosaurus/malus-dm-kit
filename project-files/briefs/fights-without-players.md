# A fight with no player character in it, and the raw text across the screen (#226, #227)

Dustin, 2027-01-02, out of his own sandbox fight: "im trying to have it act out a fight but the characters are just moving", and "WHATS WITH THIS GARBAGE" on a
line of link text across the map. Causes: in the two issues. Thread "Keep fights without players going".

**Goal:** four soldiers against five Greenskins, started by one line, fight to the end with nobody typing; and Theatre Inserts shows across the map only
what a person said to the table.

## A fight no player character stands in (#226)

| What | As built |
| --- | --- |
| Which fights | `alone.js` aloneFight(): nobody's character, and no creature lent to a player, stands on the tracker, and two sides do. The sides are the hostile tokens and all others. Where the DM cast both sides alike and no character is on the map, one kind of fighter stands against another ("Soldier 1, 2" against "Greenskin 1, 2"); three kinds are then three sides to code, and the DM knows better |
| A turn with no blow | `fight-table.js` wake() gives the DM its next turn after it, also when a reply ends on a walk. What a walk came to ("fell short") goes in the same prompt, not in one of its own |
| What the DM reads | With nobody's character on the tracker at all, the start's note and each such prompt say that nobody is waited for: play the turns on, several in a reply, to the end |
| Turn sheets | One for every fighter of both sides, each with the nearest three of the other side and the yards |
| The stop | When every fighter has let a whole turn go by and nobody moved, struck or cast, the DM is given no more turns, and one line on the table says so. Also after 10 Rounds with no blow and no spell, so that running in circles ends too. The count then starts again: a word from the table buys another Round. A swarm, whose turn code plays, is counted like the rest |
| One side alone | As before (#138): nobody is woken for it |
| A fight with a character in it | As before |

**Readings taken.** "No standing PC" is as the issue has it: with the only character lying Unconscious the others fight on by themselves, but the DM is not told that nobody
is waited for, and the tracker still stops at that character's own turn. A character awake at 0 Wounds still has their turn (Core p. 172): that fight is as before. The 10 Rounds are this build's own guard; the issue asked for the idle Round only.

## What goes across the map (#227)

`theatre-bar.js`, in every window. Theatre's hook takes the next message of whoever is in Narrator Mode for their words. Ours stands in front of it: a whisper, and a
post no person typed, never reaches it; a line that does has its links by their names. Theatre's own files and the chat stay as they are. If a later Theatre
words its hook so that ours cannot find it, the console says so and the PC test's first check fails.
A Gamemaster whisper did reach a player's screen too, as far as the code shows: Foundry hands whispers to every window and only the chat log leaves them out. The PC test reads the bar in a player's window.

**Out of scope:** #226's third point (a charge at a place is refused and drops the Round's lines): it names no fix, and with both sides' sheets the DM now has names to
charge at. No change to the DM's guide: code's own lines say what is new.

**Touches:** new alone.js, theatre-bar.js; npc.js, blows-engine.js, fight-table.js, fight-run.js, summon-fight.js, combat.js, fight.js (BUILD), narrator.js (one line).
Tests: `tools/test/alone.test.mjs`, `tools/test/theatre-bar.test.mjs`, one in `summon-turns.test.mjs`.

**Merging with the two builds before it in the PC line** (tried 2027-01-02 with both, all 3,922 node tests passed): the fourth practice night's fixes meet it in `BUILD` of
fight.js only. Flying mounts meet it in `BUILD` of npc.js and in `sheetFacts`: take theirs, and put back this build's four changes there (`alone?.against` in `eng`, `others`
in place of the PCs, `alone ? p.name`, the cut at `NEAREST`).

**The PC step** (on Dustin's own yes, at its turn in the PC line; about 40 minutes, a guess; silent, sandbox only; Foundry open at the login page, nobody in the game):

1. Take the push in, deploy, `reload-gm.mjs --if-stale` (docs/agents/pc-step.md); both sound switches off if they are on. No Python changed: the bridge stays up.
2. `node dm-kit/build-test/fights-without-players/as-it-was.mjs --save`: his own sandbox evening is kept (the stopped fight on "The pass road" too). **No test
   here runs the sandbox reset**, which would clear it: so `--keep` on the three shared tests.
3. `node dm-kit/build-test/fights-without-players/test-alone.mjs`: it backs the world up first; its parts `play` and `hold` take real turns of the sandbox DM. One part
   again: `--only <part>` (`--own-talk` when the sandbox DM's conversation is only an earlier run's: it begins a new one).
4. `node dm-kit/build-test/fights-without-players/test-theatre-bar.mjs`
5. What is shared still holds: `as-it-was.mjs --aside` first (his stopped fight on the hub is linked to no map meanwhile, nothing deleted), then
   `node dm-kit/build-test/die-another-day/test-die-another-day.mjs --keep`, `node dm-kit/build-test/blows/test-blows.mjs --keep`,
   `node dm-kit/build-test/magic/test-summoning.mjs --keep --only 1,2,4,5,6` (its part 7 moves the sandbox's clock by a day and touches nothing of this build).
6. `node dm-kit/build-test/fights-without-players/as-it-was.mjs --back`: the tests' tokens and fights go, his copies, tokens and scene stand as they stood.
7. The sound switches on again when it is the line's last test.

**Owed by Dustin:** his own look, `project-files/playtest/sandbox-night.md`.

**What the PC showed, first run** (2027-01-02, 2:46 to 3:05 AM ET, commit a5ae8ec9): `engine` 10 of 10; `play` 10 of 10 (nobody typed: 6 Rounds, 7 blows, both Greenskins
at 0 Wounds, 2 minutes, the longest wait 8 seconds; the first blow fell in Round 5, after 50 yards of ground); Theatre's bar 10 of 10, in the Gamemaster's and a player's
window. `hold` failed twice and the DM never began its fight: the order reached it together with the last fight's end, then together with a login and a change of map, so it
told that news. That was the test's timing (`settle()` mends it). The three shared tests could not set up: a stopped fight of Dustin's stands on the hub's tracker, and
Foundry refuses to link a fight to a map its people are not on; `--aside` now links it to none.

**Second run** (3:07 to 3:31 AM ET, the same game code, test scripts of 229dadfb): **PASSED.** `hold` 7 of 7 (the DM's turn "The line holds. Nobody moves", four times
`> Combat: next`, then code's one line on the table and no more turns in the 90 seconds watched); die another day 37 of 37; blows 69 with 4 FAILs, its failed part 15 of 15
on its one rerun; summoning 48 with 1 FAIL, 49 of 49 on its one rerun; `--back` 20 of 20: Dustin's maps, copies, clock and both stopped fights are as they were. The five
FAILs most likely had one cause, a Gundrik still hurt by what ran before (a Bleeding that grew stopped the run; a fall to 0 Wounds woke the DM); both reruns began with a
healthy Gundrik: `--back`, `--save` and `--aside` between two shared tests. The DM's new sandbox conversation is empty, its three scene notes about the tests are taken out.
Seen and left: on a bare field the Scene Maker says a runner goes "toward outside"; the DM once told 50 yards as "eight hundred paces".
