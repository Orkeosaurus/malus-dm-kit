---
name: bug-hunt-dec28
description: Bug hunt of the fight and vehicle code (12-28): six fixes LIVE and PC-tested 12-30, what was checked, how
metadata:
  type: project
---

Thread "Hunt bugs in the newest fight and vehicle code" (Fable), on Dustin's "Do cloud work" and "Keep it busy for days" (12-28 04:19Z).
Found and fixed in the cloud during the power cut; his go for the PC test: "recc" 12-30 07:01Z (coordinator's item 11).

**LIVE, PASSED 12-30 (PC step 8:50 to 9:25 AM ET, main efb2e69, then 039936a).** The six commits are 7a7d228 to efb2e69 (rebased on
that day's main; one conflict in `vehicle-own.js` with the airship work #148, both kept). On the PC: unit tests 2,509 OK; test-fixes
`--stop` and `--xp` all passed; test-vehicles all passed; test-boats 87/0; test-big-ship 65/0; test-tests-b2 55/0; Sandbox check 216 of
216. All six issues CLOSED 12-30. Branch `claude/project-thread-23att7` is merged history only.

**The six (each with a cloud test that was red before):**
- #150 (after #145): a line typed AS THE CHARACTER ("I pause for a moment", "we stop for the night") set the bridge's `stop_at`, which
  drops the foes' lines still to play. `gate.py`: `TABLE_STOP` keeps "tonight / the session / call it a night"; new `TABLE_REST` counts
  only out of character or to the DM by name. Left for his word: "I call it a night" typed as the character still stops the table.
- #151 (after #138): `> Do: fate <PC>, another day, undo` was refused though the guide teaches it (`do_lines.py`).
- #152 (after #146): XP said to be "on Dustin's card" (the kit's own words) with no line written was not caught (`awards.py`).
- #161 (after #131): a test reason that only sounds like vehicle work ("mending her cloak") put "No river boat called ... was found" on
  the roll's line (`vehicle-own.js`, `tests.js`).
- #162 (old code): a Test line's reason that opens with a difficulty word changed the roll ("Perception, Challenging, hard to see" rolled
  at Hard). New pure `lineDifficulty` in `tests-engine.js`, used by `panel.js` `parseTests`.
- #163 (sailing #132): a broadside's `shot` in more words loaded the wrong shot ("incendiary bomb" a Bomb, "a round of grapeshot" a
  ball). `ship-engine.js` `shotOf` reads the rarer word first.

**Learnt in the PC step:**
- **A PC test must not find "new" chat cards by time alone.** test-tests-b2's check 4 failed twice (54/55) with nothing wrong in the
  game: it read "cards since `Date.now() - 500`", and on the PC as it runs now one step follows the last in under half a second, so the
  step before's cards counted. Fixed in the script (039936a): note the ids there before the step, count only the others. Other test
  scripts use the same `cardsSince(t0)` window with a 500 ms slack and may trip the same way.
- A long test's output gets cut off in the session: send it to a scratch file outside the clone (Git Bash) and read that.
- Filed, not mine to fix: **#193** (needs-triage), `bridge.py` `_save` threw `PermissionError: [WinError 5]` on `os.replace` of
  `state.json.tmp` once in the PC's unit run; no caller catches it.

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

Related: [[campaign-rehearsal-build]], [[build-queue]], [[pc-step]]
