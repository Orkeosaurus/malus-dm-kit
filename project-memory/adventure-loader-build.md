---
name: adventure-loader-build
description: Adventure loader Build 1 (#55), thread "Build the adventure loader": tools half pushed 11-23; stat block trial round 1 failed on Wounds 11-24, round 2 pushed (daada80) and waits for the PC; then Night of Blood
metadata:
  type: project
  modified: 2026-11-24T04:33:33.853Z
---

Thread "Build the adventure loader" (Opus), on Dustin's "do it" 2026-11-23 09:42 UTC. Design and the
thirteen decisions: [[adventure-loader-design]]; facts: [[adventure-loader-facts]]; queue: [[build-queue]].

**Tools half PUSHED 2026-11-23 (a35bd74, 10aff3f), no shared file touched:** `tools/adventure/`,
`dm-kit/build-test/adventure-loader/` (trial.mjs index|check, prepare-maps.mjs), `docs/agents/load-adventure.md`,
`dm-kit/adventures/README.md`, CONTEXT.md's Adventures words. No pack loaded; nothing the DM reads changed.

**Stat block trial (Dustin "go" 2026-11-24 03:19 UTC).** PC step 1 (index, probe) PASSED. 0cceefc: the
committed compendium-index.json, round 1's files, and the matcher fixed for real Core shapes ("Lore ()"
blank grouped entry, "Ranged (Range)" placeholder, labelled traits named "Weapon (Claws)"; the Core
Human's skills have 0 advances). Round 1: A import and B data PASSED for every kind; D hung on Acute
Sense from data too (a hand gap); C FAILED: the probe took the leftover flags.autoCalcWounds (null),
the real switch is system.settings.autoCalc.wounds. Coordinator told. Fix and round 2 (files
"<day>-r2-...", sheets "Trial sheet A r2 (import)") PUSHED daada80; its PC step waits for the session
opening thread's PC step, which messages this thread when done.
Known for the load, not fixed: a base with several items of one name (a wolf's "Trained") makes
ambiguous remove steps.

**Next:** PC step for round 2 (sync, deploy check, run the four r2 files, `trial.mjs check`, r2 tidy);
then message the token art thread (it has the PC next, coordinator 11-24); stage trial-report.json and methods-suggested.json; adopt methods (keep the note); commit; tell Dustin
in one line. Then load Night of Blood (a load thread). The table half (bridge.py, dm-helper.js
`adventure`, dm-kit/CLAUDE.md) waits its turn in the queue (shared-file rule).

**Choices made in the build (not Dustin's; change only with reason):**
- Index split: `compendium-index.json` (names, types, flags) committed; `compendium-details.json`
  (bestiary numbers) stays on the PC, gitignored, refused by check-commit.sh; same index run for both.
- Trial files are written in the cloud into world-changes/; made-up numbers; talents last in each file;
  a question left open by a hung step is a finding, not a fail. A rerun is a new round (new names).
- prepare-maps.mjs refuses when the PC's book text has another hash than the pack's.
- An unchanged sheet's check uses the book's printed numbers; with no block, only that it exists.
- Not built: doors and lights "as the book has them" in prep (scene notes carry them in words).
