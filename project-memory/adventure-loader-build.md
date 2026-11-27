---
name: adventure-loader-build
description: Adventure loader Build 1 (#55): tools pushed 11-23; Night of Blood load PASSED 11-24 (83e7079); table half PASSED and LIVE 11-27 at 6258d46 (table.mjs 23/23)
metadata:
  type: project
  modified: 2026-11-24T08:45:00.000Z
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

**Round 2 PASSED 11-24 (PC at daada80):** A, B, C and the Wounds switch passed; D hung as allowed.
methods.json adopted at 151d42c (made again in the cloud from the probe and the check's printed lines:
folder tools were refused here after Remote Control). build-change.mjs now writes load files.
PC queue after this: token art thread, then the session opening thread (both told).

**Night of Blood load PASSED 2026-11-24 (thread "Load Night of Blood with the adventure loader").**
PC steps: sheets at 325dde5 (14/14 checks, Weapon reads match the book), 5 maps prepared, folder file at
83e7079 (5/5). Pack: 9 scenes, 5 cards, 14 sheets for 24 creatures, quiz 20/20, report sealed "numbers
matched", 4 `hand` gaps (traits to add by hand in Foundry). Loader fixes it found: `nth` (51ef260),
`entryType` (325dde5), Ratings less SB, "# Tentacles" as "2 Tentacles", stat keys exempt from the copy
check, match.mjs runs once; map-folder checks by exact name (a list's name filter matches part of a name).
Scene Maker gaps seen (not filed): the coaching-inn upper floor's `where` repeats the ground floor's; no
kitchen spot; farm `make` draws a named main building small; made maps carry no storm; a room "under"
another is drawn on the same level. Scene notes tell the DM. Next: the table half waits in the queue.

**Choices made in the build (not Dustin's; change only with reason):**
- Index split: `compendium-index.json` (names, types, flags) committed; `compendium-details.json`
  (bestiary numbers) stays on the PC, gitignored, refused by check-commit.sh; same index run for both.
- Trial files are written in the cloud into world-changes/; made-up numbers; talents last in each file;
  a question left open by a hung step is a finding, not a fail. A rerun is a new round (new names).
- prepare-maps.mjs refuses when the PC's book text has another hash than the pack's.
- An unchanged sheet's check uses the book's printed numbers; with no block, only that it exists.
- Not built: doors and lights "as the book has them" in prep (scene notes carry them in words).

**Table half BUILT 2026-11-27 (thread "Build the adventure loader's DM half"), commit 63b23cd on branch
claude/project-thread-2yt5ar, NOT on main (pushed to main only at its PC turn, end of the PC queue).** panel/adventures.py
(scene notes handed once a conversation when the table is on a pack's place or a line names a STARTED adventure's place;
first prompt lists started ones; campaign only), GET/POST /adventures (state copy in panel/state-adventures.json), DM
Helper `adventure` list|start|part|scene|finish + status line (start adds pack clocks tagged `adventure`, hidden; finish
stops them), `> Do: DM Helper adventure` scene op, guide section "Running a loaded adventure", PC check
`node dm-kit/build-test/adventure-loader/table.mjs night-of-blood` (needs deploy + bridge restart first).
Choices: unstarted pack's notes still handed on arrival on its map, with a "start it" line; one scene in full per prompt,
others at that place as paths; inDays 0 clock steps are told as "due today" (the engine only moves on later days).
PC queue (coordinator 11-27 03:57 UTC): after this PC step, message the Handouts Build 3 thread (cmsg_01KARzM13gEMfH6PzGapfBBV7V3MfxzrLNWyv4JQwtgudc), which goes next.

**Table half PASSED and LIVE 2026-11-27 at 6258d46** (pushed to main at its PC turn; PC step: sync green, deploy clean, bridge restarted, 36 unit tests, table.mjs night-of-blood 23 PASS 0 FAIL, journal put back). Night of Blood waits until the DM starts it at the first session.
Dustin 2026-11-27 05:15 UTC "ok" to resolving the thread and to keeping notes handed on arrival before an adventure is started (with a "start it" line); thread resolved on his word.
