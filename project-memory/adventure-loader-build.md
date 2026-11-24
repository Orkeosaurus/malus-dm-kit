---
name: adventure-loader-build
description: Adventure loader Build 1 (#55), thread "Build the adventure loader": tools half pushed 11-23; stat block trial PASSED round 2 11-24 (methods adopted 151d42c); next the Night of Blood load thread
metadata:
  type: project
  modified: 2026-11-24T05:20:00.000Z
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
A base with several items of one name: fixed 51ef260 (`nth`).

**Round 2 PASSED 11-24 (PC at daada80):** A, B, C and the Wounds switch passed; D hung as allowed.
methods.json adopted at 151d42c (made again in the cloud from the probe and the check's printed lines:
folder tools were refused here after Remote Control). build-change.mjs now writes load files.
PC queue after this: token art thread, then the session opening thread (both told).

**Night of Blood load (thread "Load Night of Blood with the adventure loader", 11-24): PUSHED 0ffad08;
PC step 1 stopped at sheet 1 (Gor base has two Armour traits, one disabled); fixed 51ef260 (World CLI
`$id` inside a document takes `nth`; build-change uses it for duplicated base names, book's keep the
first); rerun of the same file (done steps skip) running.** Pack: 9 scenes, 5 cards, 14 sheets for 24 creatures, 2 clocks, 5 conclusions,
quiz 20/20, 4 `hand` gaps (traits that ask a question). Loader fixes found by it: Weapon, Bite, Horns,
Tail Attack, # Tentacles Ratings go on the sheet LESS SB (Core pp. 338-343; WFRP4e adds SB, every
bestiary keeps it so; before, SB counted twice; the numbers check can't see it, so the PC step reads a
Weapon back); "# Tentacles" found and named "2 Tentacles"; stat keys exempt from the copy check;
match.mjs must run once on the cast as written (a rerun loses the "differ" note).

**Was next:** load Night of Blood in its own load thread (docs/agents/load-adventure.md; its PC step runs
the actors and map-folder files and prepare-maps.mjs, still untested in Foundry). The table half
(bridge.py, dm-helper.js `adventure`, dm-kit/CLAUDE.md) waits its turn in the queue (shared-file rule).

**Choices made in the build (not Dustin's; change only with reason):**
- Index split: `compendium-index.json` (names, types, flags) committed; `compendium-details.json`
  (bestiary numbers) stays on the PC, gitignored, refused by check-commit.sh; same index run for both.
- Trial files are written in the cloud into world-changes/; made-up numbers; talents last in each file;
  a question left open by a hung step is a finding, not a fail. A rerun is a new round (new names).
- prepare-maps.mjs refuses when the PC's book text has another hash than the pack's.
- An unchanged sheet's check uses the book's printed numbers; with no block, only that it exists.
- Not built: doors and lights "as the book has them" in prep (scene notes carry them in words).
