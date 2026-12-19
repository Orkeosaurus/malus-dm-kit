---
name: practice-slips-dec18
description: The 12-18 practice-night slips (#116): what each really was, what was built, PASSED 12-19, what is owed
metadata:
  type: project
---

Thread "Fix the DM's practice night slips" (Opus 5.5, 2026-12-19; Dustin's "1"). Issue #116 (closed 12-19),
brief `project-files/briefs/practice-slips-dec18.md`. No question asked: decisions follow the records, the guide and
his #105/#110 pattern. Source: nights 2026-12-18_2150, _2211, _2232.

**What each slip really was:**
- "Unasked Haggle roll": the DM HAD called the test; its next reply to another player wiped the PC's gold button
  (panel.js trackPending replaced `pending` on every reply). A REAL TABLE BUG. 2150: DM told "lost" from Lambert's die
  alone (real slip); 2232: DM rolled the other side itself (false break).
- "Outcome before roll": "the strap is just out of reach" (2232) and "Lambert slips" (2211): real. Track prints: not.
- "PC movement invented" (2211): FALSE. practice.js checked before Foundry 14's move finished ("refused: the move did
  not happen"), so the judge never saw the move. "rubbing mud off his palms": real, small.

**LIVE, PC step PASSED 12-19 (pass 2 at 5a3b2ac; main 503a001, a7cdeac, 5a3b2ac; brief ea45ece).**
- offers.js `keepOpen`/`dropStale` + panel.js: a called test keeps its button until rolled, a newer test for that PC,
  map change, fight on this map (made, round 1, ended), reconnect, or 30 min; `Attack on` never carried. A roll handed
  to the table's window (opposed, Heal) takes its button at hand-off (`handedOff`), not only on the bridge's echo.
  Marker `MalusOffers.openTests` "open-tests 2026-12-19b".
- Guide: one line under Rule Zero "Results only from the roll"; bullets in guide/helper/opposed.md and
  guide/rules/unasked-roll.md (roll the other side first, never tell from one die).
- Practice: move waits for the move (practice-engine.js moveResult), late-landing moves get hand lines, own-roll reads
  the DM's lines, new `opposed-one-side` check, judge question `before_roll` = owed item "116", rubric "Give freely".
  BUILD "practice 2026-12-19b".
- PC test `node dm-kit/build-test/open-tests/test-open-tests.mjs` (checks 0-5, sandbox, no DM turn), `--night`
  (session, cap 40, seed 7), `--records <night>`.

**PC step:** pass 1 (01ea269) 2 fails: the test wrote "Gundrik (Tutorial) rolled" (rollOf reads one word; the panel
writes the first name), and the opposed button waited for the echo (fixed above). Pass 2: all passed; night
`2026-12-19_1410`: no called test rolled without its button, 1 of 1 stand-in move told "moved" (one case only),
judge `before_roll` "no", item 116 in the owed table.

**Owed:** three practice nights in a row with `before_roll` judged right (item 116; this night is the first).

Related: [[practice-scenes-build]], [[practice-slips-design]], [[rule-zero-slips-build]], [[tests-by-code-b2-build]]
