---
name: assistance-rule
description: Assistance (Core p. 155) added to the DM's rules 2026-11-28 on Dustin's "yes"; what the rule says, where it lives, its build test and PC step status
metadata:
  type: project
  modified: 2026-11-28T07:26:55.102Z
---

Dustin 2026-11-28 (2:16 AM ET, project chat): "is it using extended tests / is it using assistance rolls", then "yes"
to a check and adding Assistance if missing. Thread "Add Assistance rolls to the DM".

**Found:** Extended Tests were already in (dm-kit/CLAUDE.md "When to roll": "an Extended Test for how long it takes";
the digest has the book mechanics, p. 154; the fight code uses the system's Extended Tests for Reload, Fear,
Channelling). Assistance was only named for hirelings.

**Added (main e0a2fda, then a8121a8):** a bullet "**Assistance (Core p. 155; added 2026-11-28)**" in "When to roll": each helper +10;
the best chance rolls; a helper needs 1 Advance in the skill and is normally beside the roller; no more helpers than
the roller's Characteristic Bonus; no help to resist disease, poison, Fear or a hazard. Helping is the PLAYER's choice
(Rule Zero): the DM may name the chance, never decide it. Line: `> Test for <roller>: <skill>, <difficulty>, +10
Assistance (<helper>)`, roller alone named; the best chance only picks whose skill is rolled, NEVER who does what (a8121a8: the DM had offered that the silent helper "would be the one to go up"; never offer to swap who acts) (an unnamed line whose paragraph names two PCs gives both a button). A
group task is one Assisted test; on an Extended Test the help counts each roll; a hireling only ever helps. No code
change: panel.js parseTests already reads "+20 Assistance (A, B)" as +20 (commas in brackets are kept).
Also: digest line fixed to the book; sandbox test card line `assistance` + tests.md entry (shows on the card after
the DM's next mark or reset).

**Build test:** `node dm-kit/build-test/assistance/test-assistance.mjs` (`--no-turn` = file checks only, cloud):
four DM turns (helper joins -> best chance rolls +10; helper with no Advance; silent PC never counted; help to resist
poison refused). Costs four DM turns: don't rerun needlessly.

**Status: PASSED and LIVE 2026-11-28** (PC steps at e0a2fda: all four turns; at a8121a8: `--only c` with the new "who acts stays" check). Seen in turn a (not this rule's): the DM gave a PC a small thought ("Anselm knows where he means to start"), a Rule Zero slip under the existing rule. Thread left open for Dustin's word on resolving.

Related: [[dm-helper-clocks-and-wages]], [[failed-tests-no-prone]], [[pc-step]], [[sandbox-design]]
