# Build brief: the fight desk starts under its limit again

Thread "Shrink the fight desk's start under its limit" (Opus 5.6, 2026-12-23). Issue #130. Dustin's "swarm it again even
more" (12-23, 09:28 UTC) started it.

**Status: LIVE, PASSED 2026-12-23, second PC run (`main` 0a6c02f4 + 82f5ce54; Dustin's card "Yes, in its turn", 19:32 UTC).
Real sandbox fights now start at 24.1K to 26.2K tokens (five fights); the last one before the build started at 36.0K.**

## Goal

The fight desk (#33, Haiku tells a sandbox fight) starts a fight under 30,000 tokens again, with room to spare, and
cannot grow past the limit unseen. The table notices nothing: the same voice, the same rules, the same lines.

## Why it is 39K

Read off the PC's `usage.jsonl` and fight logs (every desk fight 11-23 to 12-23) and off what Claude Code sends (a
throwaway look at its requests, with nothing behind them). First turn of the last fight: 38,624 tokens.

| What the desk reads before its first word | 11-23 | 12-23 |
| --- | --- | --- |
| Claude Code's own instructions for a programmer: how to edit files, keep a memory, use git | 3.5K | 3.6K |
| The descriptions of its Foundry tools: 9 tools, 2 of them (`search-compendium`, `manage-actors`) more than half of it | 5.5K | 6K |
| The rest of Claude Code's own part (Read, the folder, the system line) | 1.5K | 1.8K |
| Its guide: `HEAD.md` and the cut of the DM's guide | 12K | 20.4K |
| The fight's first prompt: the DM's brief, six exchanges, cards, the turn sheets | 4.3K | 3.9K |
| The `status` call and its answer | 1.8K | 2.9K |

(The rows are worked out from sizes; only the totals are measured.) Three things follow:

1. **The guide grew by 8K**, as #130 says: whole sections are copied, so every fight rule a build adds lands in it.
2. **The kit's own count was wrong.** `fight_desk.tokens` counted four characters a token. The PC's figures give 2.6 for
   this text, so the guide "of 13,270 tokens" is really about 20,000, and the test that should have caught the growth
   (`under 15,000`) let it through.
3. **About 11K never helped a fight.** Its 36 logged fights (11-23 to 12-23) hold 73 `status` calls, 2 of the Scene
   Maker and none of `toggle-token-condition`. Its 23 other Foundry calls were strays: a tool's own help, lists of doors,
   searches for "Thug", and in the first runs an actor made and a turn moved by hand, past the table's own lines.

## Decisions (technical, made in this thread; none needs Dustin)

The limit stays 30,000: it is the target of the brief he approved (`haiku-fights-and-help.md`), and a fight is dearer on
every turn for each token at its start.

1. **Its own instructions replace Claude Code's** (`--system-prompt`, as the gatekeeper, the roll desk and the table hand
   have had since November). `CLAUDE.md` in its folder still loads. About 3.6K less.
2. **Two Foundry tools, by a fixed list:** `execute-macro` and `toggle-token-condition` (`fight_desk.OWN_TOOLS`). Before,
   it was shown every tool its guide named in backticks, so a sentence in the DM's guide could add 2K to every fight. A
   change that needs another tool is a line (`> Do:`, `> Move:`) or the DM's. With no compendium search left, a rule its
   guide does not settle, when the next beat hangs on it, is a hand-back (its list of those already ended "when in doubt,
   hand back"): it never makes one up. About 5K less.
3. **Five rare rules come as look-ups**, brought by code at the moment they are needed and once a fight, as the DM gets
   them (#89, #108): Deathblow, shooting into melee, leaping and falling, a roll nobody called, a change that failed
   (`look_ups` in `fight-config.json`). The guide's own words for them already say "code brings it". They follow the DM's
   switch (`guide_parts`), and the DM still gets its own copy when the desk hands the same message back. About 2.4K less.
4. **What is not a fight's is left out** of the sections it copies (`leave_out` in `fight-config.json`): looking rules up
   with a tool it no longer has, XP, the due lines after a fight and at dawn, NPC routines, hirelings who follow, people
   who left, how a dead PC's player comes back. A new bullet in a copied section still reaches the desk by itself. The
   long bullet on walking a token by hand goes too; `HEAD.md` keeps its rule in three lines. About 1.3K less.
5. **The count is right and guarded.** `tokens()` counts 2.6 characters a token. A cloud test adds up the desk's fixed
   part, its guide and a fight's biggest first turn seen, and fails before a build takes the start past the limit; its
   message says what to do. The limit is written once, in `fight_desk.py`.

Expected start: 26K to 28K. The test's careful sum is 28.5K, so the sections the desk copies can grow by about 4,000
characters before a build has to move something.

## Out of scope

- The `status` answer (`dm-helper.js`, a shared file) and the six exchanges (Dustin's word-for-word decision).
- The DM's own guide: not one word of it changes.
- The switch: sandbox `haiku`, campaign `sonnet`, as they are.
- The roll desk's own count (`bridge_rolls.py`, `test_roll_desk.py`) still takes four characters a token. By the right one
  its text is about 10,250 tokens, not 6,660, against its test's 10,000. Its start was never measured against a limit here.
- More look-ups for the desk (spells and prayers, mounted fights, Surprise, Fear): the DM gets these parts in a fight and
  the desk never has. The way in is now one line each in `look_ups`, at no cost to the start. Offered, not built.

## Touches

`dm-kit/panel/fight_desk.py`, `fight-config.json`, `dm-kit/fight/HEAD.md`, `pages.py` (`Bringer` can hold a short list),
`bridge_fight.py`, `bridge_prompt.py`, `check_malus.py`, `practice_checks.py`, `README.md`, their tests,
the two fight desk test scripts, the guide room's `nothing_lost.py` (it now knows `look_ups` and `leave_out`) and a line of
`CONTEXT.md`. None of the one-build-at-a-time files. `pages.py` is also open in #129's branch, in other places.

## How to check it worked

Cloud: the panel tests, the node tests, `node --check` on the two scripts, and
`python3 dm-kit/build-test/guide-room/nothing_lost.py 7569802e`: the desk lost what `leave_out` names and the bullet on
walking a token by hand, nothing else.

PC step (no player in the game; the bridge restarted after the deploy; sandbox only; his Haiku usage, a few Sonnet turns):

1. `node dm-kit/build-test/fight-desk/desk-start.mjs` (a minute, two Haiku calls): the desk is shown its two tools, its
   guide is in its start, and the start leaves room for a fight's first turn under the limit.
2. `node dm-kit/build-test/fight-desk/test-desk.mjs --only 1,2,3`: the start size under 30K in a real fight; every line
   well formed, Rule Zero, nobody Prone from a failed test, the fight ended by the desk with a report; a parley handed
   back. Checks 2 and 3 are run again because the desk lost Claude Code's own instructions and seven tools.
3. `bridge.log` since the restart: no NameError, AttributeError or ImportError.

Undo: `git revert` of the build's commit.

## What the PC runs found (12-23)

- Run 1 (0a6c02f4): the start and the parley passed. Check 2 failed because Gundrik was left off the tracker: a PC played
  from a closed Gamemaster window joins a fight only when the start line names him. The test's order now asks the DM for
  both names, and stops at once when the PC is not in the fight.
- Run 1 also showed the desk telling the table that an old attack was "still open, waiting for its result". `HEAD.md` now
  says such a message is answered with `> (quiet)`. The unit tests cover it; no live fight has needed it yet.
- Run 2 (82f5ce54): checks 1, 2 and 3 passed. A fight that goes on to 11 replies ended at 37.1K tokens of conversation; the
  limit is for the start only.
- A look-up reached the desk in a live fight (`leap-fall.md`, by the word "jump").
- Seen, not this build's: the bandit was told as running out into the street while his token stayed on the map ("it is
  walled off from there"). The turn sheets read "Engaged with: nobody" even after melee blows, in most desk fights since
  12-08 (`npc.js sheetFacts`). Neither is looked into or filed.
