---
name: bug-hunt-dec28
description: Cloud bug hunt of the last two weeks' code (12-28): what was checked, issues filed, the unmerged branch
metadata:
  type: project
---

Thread "Hunt bugs in the newest fight and vehicle code" (Fable), on Dustin's "Do cloud work" and "Keep it busy for days" (12-28 04:19Z).
The PC had no power until about 12-30, so nothing here is PC-tested and **no game file went to main**.

**Branch `claude/project-thread-23att7`** (from main 6b75c0c) holds the fixes, one commit an issue. Owed once the PC is back:
`git pull --rebase origin main`, push to main, then the PC test each issue names. Ask Dustin before merging: the fixes change what the
live game does.

**Issues filed (each fixed on the branch, with a cloud test that was red before):**
- #150 (after #145): a line typed AS THE CHARACTER ("I pause for a moment", "we stop for the night") set the bridge's `stop_at`, which
  drops the foes' lines still to play. `gate.py`: `TABLE_STOP` keeps "tonight / the session / call it a night"; new `TABLE_REST` counts
  only out of character or to the DM by name (9451146). Left for his word: "I call it a night" typed as the character still stops the table.
  PC test: `node dm-kit/build-test/rehearsal-fixes/test-fixes.mjs --stop`.
- #151 (after #138): `> Do: fate <PC>, another day, undo` was refused though the guide teaches it (15e9cfd, `do_lines.py`). No PC test.
- #152 (after #146): XP said to be "on Dustin's card" (the kit's own words) with no line written was not caught (28b77cd, `awards.py`).
  PC test: `test-fixes.mjs --xp`.
- #161 (after #131): a test reason that only sounds like vehicle work ("mending her cloak") put "No river boat called ... was found" on
  the roll's line (1e06ef3, `vehicle-own.js`). PC test: `vehicles/test-vehicles.mjs`, `test-boats.mjs`.
- #162 (old code): a Test line's reason that opens with a difficulty word changed the roll ("Perception, Challenging, hard to see" rolled
  at Hard). New pure `lineDifficulty` in `tests-engine.js`, used by `panel.js` `parseTests` (bdfb52b). PC test: `tests-by-code/test-tests-b2.mjs`.
- #163 (sailing #132): a broadside's `shot` in more words loaded the wrong shot ("incendiary bomb" a Bomb, "a round of grapeshot" a
  ball). `ship-engine.js` `shotOf` reads the rarer word first (33d9e2f). PC test: `sailing/test-big-ship.mjs`.
At 33d9e2f the branch is green in the cloud: 2,916 node, 2,387 Python tests.

**Not mine:** #153 to #160 are the rules audit thread's (numbers against the books). This hunt is logic and word patterns.

**Checked and found right (don't check again):** the rules tables in `vehicle-wreck-engine.js`, `boat-engine.js`, `sail-engine.js`,
`ship-engine.js` (Crew Tests, Morale, stores, guns, misfires), `grudges-engine.js`; every `globalThis.Malus<Name>.<method>` called exists;
the Rule Zero cutter throws on none of its recorded cases; `bridge_rule_zero.py`'s flow; the one-Action-a-Round guard (#141) and the
Deathblow chain; every Do line the guide teaches AND every Do line code itself tells the DM to write parses (bar #151); every `sail` and
`travel` option the vehicle and sailing guides teach is read by code; the Attack, Damage, Move, Cast and Heal line readers on the
guide's lines; `boat-wreck.js` hits, pulling off (the Enc penalty is the book's) and going down.

**How the hunt went:** reading rules tables against the books found nothing (each build had done that). Every bug came from word
patterns: (1) feed a pattern the lines a player or the DM would really type, a reason in plain words above all; (2) compare what the
guide teaches with what the reader takes; (3) where a table of words takes the FIRST match, try two of its words in one phrase.

Related: [[campaign-rehearsal-build]], [[build-queue]]
