---
name: old-facts-check-build
description: #177, the check on what the DM tells of old sessions: LIVE in both modes; answers, numbers, how, traps
metadata:
  type: project
---

Thread "Stop old details slipping into the DM" (Opus 5.6, 1-1 to 1-2; Dustin: "start 177"). Brief
`project-files/briefs/old-facts-check.md`. Background: [[memory-test-build]], the lessons in [[rule-zero-check-build]].

**LIVE, PC test PASSED 1-2 about 12:55 AM ET (main d0c9c1f9), ON in the sandbox and the campaign; #177 closed.**
Owed: Dustin's look at a sandbox night, once a few sessions are on file (sandbox-night.md).

**Dustin 1-1 10:24 PM ET: "recc" to all four (don't re-ask):**
1. Code searches the old records first and hands the DM the lines; a small Haiku then checks the answer against them
   before the table sees it; plus two sentences in the guide's old-facts part.
2. On a slip the DM writes the answer again once, shown what was wrong; if it is still there, that sentence is cut.
3. Strict on names, days, sums, and who did, said, saw or knows it; loose wording passes.
4. On in the sandbox and the campaign together once its PC test passes.

**Numbers (each run is in the brief, "How it went on the PC"):** three rounds of 51 cases: 61 of 63 slips caught, 3 of 93 good
answers sent back, 1.0 s. The last 20 questions: all right, nothing made up, a planted slip and a real one kept from the table,
one good answer written again for nothing, no true sentence cut. One round on the version that went live: 20 of 21, 2 of 31.

**How:** `panel/old_records.py` (search), `panel/old_facts.py` (check: three warm Haikus, two must agree, 5 s, late = the answer
goes out as written), `panel/bridge_old_facts.py`, `hand/old-facts.md`; switch `hand-config.json` "old_facts": off | search | on;
`GET/POST /old-facts`; log `old-facts.log` (holds story). Readers are cold until the first question about an old session, by design.

**Known, small, left:** a question with three asks in one can pass the 5 s and goes out unread; cases c11 and c30 (good) still sent
back now and then; "the party only knows him as ..." passes.

**Learned from the real Haiku:** it flags first and then writes "so same": the row has a cell for what the lines say before the
verdict. It calls a slip by the wrong name (a wrong sum as "held"): code renames it. A true "I don't know" looks added to it.
More words in the instructions' "now" made it miss old facts: put such rules in code. Cases marked `held` in
`panel/tests/old-facts-cases.json` are never used to tune the instructions. A change to them is tried on the PC with
`build-test/old-facts-check/trial.mjs` (`--once` for one round).

**Learned:** a fake DM process in a bridge test needs `dm.kill` stubbed when it ends in an error, or the turn waits 15 minutes.
#175's check ([[old-session-retells-build]]) has its own record reader; folding the two into one is a tidy-up nobody needs.
Found on the way, filed, not placed: #224 (test_opening.py flake on the PC), #225 (Scene Maker's winter list lacks Nachhexen).
