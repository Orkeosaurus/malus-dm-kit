# Build brief: the spotlight reminder comes sooner

Thread "Make the spotlight reminder come sooner" (Opus 5.5, 2026-12-19; Fable not used). One small build in the
cloud, then the PC step. Part of practice players #100 (Build 2's spotlight moments, brief `practice-players.md`
section 10). Generic for any campaign.

**Status: LIVE, PASSED 2026-12-20 (main 1f9308b; test fix 9f0947f; Dustin's cards "Yes, in its turn" and "Pass it").**
Pass 1 at 1f9308b: the reminder came at 46 minutes (check 4 PASSED); check 6 FAILED on a test fault (it read who had
theirs after the DM's reply to the tally's prompt; the bridge makes the tally when that prompt is built), fixed in
9f0947f. Pass 2 at 9f0947f: checks 4 and 6 PASSED; check 5's judge FAILED on the DM's answer to "do you aim scenes?"
("I try to give each player something to do in turn"; pass 1's like answer was judged clean). Not this build's code;
Dustin passed the build, and the wording slip is kept for later (not filed).

Dustin's word: he approved making the DM's spotlight reminder come sooner than every 90 minutes ("as suggested",
2026-12-19, through his own agent to the coordinator). The interval was left to this thread to pick and recommend.

## Goal

Each player's spotlight moment comes in the first hour of a night instead of the second, so a night that ends early,
or a fight that holds the reminder, still leaves room for every player's moment.

## Why

Practice players #100 Build 3's PC step (pass 2, 12-18 ET): without a reminder the DM marked no moment in 40 turns
and never read `guide/session/spotlight.md`; in pass 3 every mark came within seconds of a reminder. So at the real
table the reminder sets when the first moments come. At 90 minutes, a three-hour night has none in its first half,
then everyone's at once, and a fight running at 90 minutes holds the reminder further.

## Decisions

1. **First reminder at 45 minutes** after the night's first story reply (or after a late joiner came), was 90.
2. **Once more 30 minutes after that** for a player still without one, was 45. Still only twice: the DM is never
   nagged more than it was.
3. **The quiet player stays at 30 minutes** (`quiet_window`, `quiet_share` unchanged), so a player who has typed
   and rolled little is still named sooner than the rest, as decision 10 of the design asked. Not 30 for everyone:
   that would fold the quiet line into the plain one, and a night's opening (the "Previously...", the first scene)
   takes much of the first half hour.
4. Nothing else changes: never during a fight (the line waits for the first prompt after it), never to a player who
   has had theirs, the wording, the block, the tally, the privacy. The practice night's own short clock
   (`practice-config.json` `spotlight_clock`, 6 / 4 / 5 minutes) stays.

## Out of scope

- Naming one player per reminder (spreading the moments over the night instead of naming everyone still owed at
  once). The sandbox DM has given three moments in four turns when told of all three; watch at a real session first.
- Reminders that repeat until a moment is marked.
- The DM guide `dm-kit/CLAUDE.md`: no line changes (its spotlight bullet names no minutes).

## What it touches

- `dm-kit/panel/tastes-config.json`: `remind_minutes` 45, `again_minutes` 30.
- `dm-kit/panel/tastes.py`: the same two defaults.
- `dm-kit/panel/spotlight.py`: the module note's minutes.
- `dm-kit/guide/session/spotlight.md`: "The reminder" bullet's minutes.
- Tests: `dm-kit/panel/test_spotlight.py` (the new clock, and the shipped file agrees with the defaults),
  `dm-kit/panel/test_practice_tastes.py` (the real table's clock is 45),
  `dm-kit/build-test/practice/test-spotlight.mjs` (check 4 at 46 minutes instead of 91).
- `practice-players.md` section 10's settings line points here.

Shares no file with another running build: guide room B4 changes `dm-kit/CLAUDE.md` and guide parts it moves, not
`guide/session/spotlight.md`.

## How to check

In the cloud: `python3 -m unittest discover -s dm-kit/panel -p "test_*.py"`, `node --check` on the changed script,
`node --test tools/test/*.test.mjs`, a JSON parse of `tastes-config.json`.

On the PC (the PC step, in its turn): deploy, restart the bridge (`node dm-kit/build-test/resume-rule/restart-bridge.mjs`),
then `node dm-kit/build-test/practice/test-spotlight.mjs`, Foundry open and no player in the game. It passes when every
check passes: the block on the first prompt, a mark taken and never shown, the quiet line at 31 minutes, **the
reminder at 46 minutes for everyone still owed**, nothing told when asked "was that for me?", the tally, and counts
only in Check Malus and the log.
