# Build brief: WFRP4e stays on 10.1.2, then gets its own update build

Thread "Review the whole project for changes" (Opus 5.6, 2026-12-22 ET). Suggestion 10 of the project review; Dustin
picked it at 11:54 PM ET ("10").

**Status: the hold is coded with `backups-off-c.md` and goes live with it. The update itself is NOT started: it waits for
the first real night with all three players.**

## Goal

Nobody updates the game system by accident before the first real night, and the update, when it comes, is a tested build.

## Why

The PC runs WFRP4e 10.1.2; 10.2.0 and 10.2.1 are out (Foundry's package page, read 2026-12-22). 18 files of the narrator
module name facts about 10.1.2's insides (where a SkillTest keeps its context, how `_preUpdate` treats the off hand, when
a misfire is marked). An update could change one of them with no error on screen.

## Decisions

1. **Hold at 10.1.2** until after the first real night. `check-config.json` `system_pin` names it, and Check Malus's
   Versions row warns when the installed system is any other version.
2. Nobody presses "Update All" in Foundry's Setup; a Foundry update (`foundry-14-371.md`) leaves systems and modules alone.
3. **The update is one build of its own**, in this order: read the 10.2.0 and 10.2.1 release notes; go through the 18
   files (`grep -rl "10\.1\.2" dm-kit/voice/foundry-module/malus-narrator`) against the new code; back up the world and the
   10.1.2 system folder to J:; update the system; move the pin; run the whole fight and rules test set.
   **The file-by-file reading against 10.2.1 was done ahead, 2026-12-28: `wfrp4e-10-2-port-list.md`** (31 files name
   10.1.2 by then; two breaks sit in files that name no version, so the `grep` alone does not find them).
4. A fault in 10.1.2 that a real night shows and 10.2 fixes is the one reason to bring the update forward; Dustin decides.

## Out of scope

New features of 10.2, and any other module's update.

## What it touches

Now: `dm-kit/panel/check_malus.py`, `check-config.json` and their test. Later: the narrator module, wherever step 3 finds a
changed fact.

## How to check it worked

- Now: Check Malus's Versions row reads "game system 10.1.2" with no warning; the unit test
  `test_the_game_system_is_pinned` passes.
- Later: `test-table-rules`, `test-engaged`, `test-fight-rules` (all parts), the sandbox check, and one practice night, each
  at least as good as its last run on 10.1.2.
