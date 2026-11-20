---
name: failed-tests-no-prone
description: Dustin's 2026-11-20 complaint that the DM knocked PCs Prone on failed tests; what caused it, the rule now in the DM kit, and what is still to prove on the PC
metadata:
  type: feedback
  modified: 2026-11-20T07:57:56.483Z
---

"the dm keeps knocking us prone whenever we fail" (Dustin, 2026-11-20 07:46 UTC, during a sandbox
playtest). Thread: "Stop the DM knocking PCs prone on failures".

**The rule (in main at 3a6c801):** a failed test never gives Prone, another Condition or lost
Wounds by itself. In a fight the rules already say what a roll does: SL is not read on the
Outcomes Table there (Core p. 159), a melee attack is always opposed, a failed attack misses, a
Fumble is only the Oops! table (p. 160, which has no Prone result). Prone comes only from a rule
(0 Wounds, a Critical Wound, a fall costing more than TB, waking from Unconscious, a spell,
talent or trait, Up in Arms' Batter, the pursuit table at -5 SL) or a risk named before the roll.
Outside a fight a failure's cost is sized by the Outcomes Table (p. 152) and varied.

**Why:** not a WFRP4e rule; it punished every bad roll the same way.

**How to apply:** keep it intact in any edit to the DM's rules. Where it lives: dm-kit/CLAUDE.md
("When to roll" and "Rules: how we resolve things"), dm-kit/table-rules.md and
rules-clerk/table-rules.md, build test dm-kit/build-test/failed-tests/test-failed-tests.mjs.

**What caused it (read from panel\state-tutorial.json, the DM's own words, and the action log):**
no instruction told the DM to do it. In a long live sandbox conversation it read the roll card's
"Impressive Failure / No, and ..." on an attack as calling for an extra setback ("On a roll like
that I gave you a stumble"), skipped the defender's roll, ruled a fumble as a trip before the
Oops! roll, and then repeated it for consistency when Dustin asked "shouldn't she be knocked
prone?". The instructions had no guard: nothing said combat SL is not the Outcomes Table and
nothing listed where Prone comes from. My reading: a fresh DM on the OLD rules got all four
rehearsal turns right, so rehearsals cannot reproduce it; only live play proves the fix.

**Status:** cloud checks passed (189 python, 167 node, four DM turns on Sonnet in the cloud). PC
step NOT run: players were in the game. Owed: `node dm-kit/build-test/failed-tests/test-failed-tests.mjs`
on the PC, then a real fight. A running DM conversation keeps the old rules until it restarts
(see [[pc-vs-pc]], [[pc-step]]); Dustin was given a one-line table rule to tell the DM that night.

**Handy:** the DM's words for a sandbox night are in `J:\warhammer fantasy roleplay\Malus DM\panel\state-tutorial.json`
(campaign: `state.json`; archived to `panel\logs`), with times; the action log
([[malus-action-log]]) holds rolls and effects but not the DM's narration.
