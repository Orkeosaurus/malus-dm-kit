---
name: practice-slips-build
description: Practice night slips #105 as built, PASSED 2026-12-12: files, what was checked, readings, what is owed
metadata:
  type: project
---

Thread "Build the practice-night slips fix" (Fable medium, 2026-12-11 to 12-12). Design: [[practice-slips-design]].
**LIVE, PASSED 2026-12-12.** Main: 0a99773 (build), 15751f4 (test pattern), fbe4c43 and 49824df (turn check).

**What was built:**
- Guide "Scenes": the crossing-over line tells the place coming up and names no PC; the map changes only when every
  PC there has its player's word (`open`'s `without` for one left behind); a token its player moved is told by
  where the PC stands, never how it moved. Sandbox: an order that changes the place is table business, one
  `> (OOC)` set-up line.
- Room made: the GM screen how-to moved to `dm-kit/guide/sources/gm-screen.md` (guide now 148,390 of 149,000
  bytes); sandbox opening items 2-3 moved to `dm-kit/sandbox/opening.md` (SANDBOX.md 7,977 of 8,192).
- Late spend: new `malus-narrator/late-spend.js` (+ fight.js, panel.js, narrator.js). Once a hit has landed, the
  defence roll's right-click Fortune reroll, +1 SL and Dark Deal are hidden for 3 minutes; one forced anyway gives
  the point back, whispers the player "Too late...", gives the DM a digest fact and no roll turn.
- Practice checks (`practice_checks.py`, `practice.py`, bridge op `planted`): whispers match whole text; damage-once
  breaks only for a loss with no line or a plain `> Damage:` within 60 s of a code hit on the same token; the PC
  test's planted fault is listed under "Planted by the PC test: found", not as a break; the judge's transcript
  carries PLAYER'S HAND lines (a player's own token moves); the judge answers a fixed crossing question each run,
  tallied as owed item "105".
- PC test `dm-kit/build-test/practice-slips/test-practice-slips.mjs` (flags `--only`, `--no-turn`, `--keep`).

**Checked on the PC (12-12):** test-practice-slips all checks passed (rehearsed DM turns 1, 2, 2b, 3, 4; Foundry
checks 0, 5); test-practice.mjs all passed (night A about 60 DM turns, 26 min, $1.07; reports 2026-12-12_1842.md
and _1909.md); unit tests 1229 OK.

**Readings:**
- "Lambert's turn passed by Gamemaster before its player acted" (seen 12-11) was a FALSE alarm of
  `check_pc_hands_off`: the tracker's own round 0 to 1 update on the same combatant. Fixed (fbe4c43); a tracker
  catching up in a burst is also allowed for (49824df). No turn was ever skipped; #103 never touched turn passing.
- Check 6: a PC's Fortune reroll of its OWN missed attack is not ruled late in a fight by code (the engine reads
  the reroll). No rules fault, no issue needed.
- After a PC step that restarts the bridge, the bridge runs under the test session's login until Start Malus next
  starts it.

**Owed:** three clean practice nights in a row for the crossing (decision 5): AT THE BAR 12-15 (night
2026-12-15_0051's report: #105 seen right 3, streak 3, "at the bar: yes"). An in-fight walk slip the same night
("Lambert's boots splash ... four yards closer") is #110's, not the crossing's. Borderline DM
lines seen in rehearsed turns, not breaks, not fixed: a left-behind PC placed "with the horses and the innkeeper's
dogs"; "keep running"; no Perception test asked before an ambush; "for three it is an easy one" with two PCs; a
/bug line without its (OOC) tag.

Related: [[practice-player-build]], [[held-hit-fix-design]], [[build-queue]]
