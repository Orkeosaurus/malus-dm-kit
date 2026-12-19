---
name: practice-slips-dec18
description: The 12-18 practice-night slips (#116, brief practice-slips-dec18.md): what each really was, the decisions, build state
metadata:
  type: project
---

Thread "Fix the DM's practice night slips" (Opus 5.5, 2026-12-19; Dustin's "1" = item 1 of the coordinator's list).
Spec issue #116 (`ready-for-agent`), brief `project-files/briefs/practice-slips-dec18.md` READY (6d1f40f). No question
asked: decisions follow the records, the guide and his #105/#110 pattern (guide fix + judge question, three clean
nights, no live model check). Source: nights 2026-12-18_2150, _2211, _2232 (records on the PC, panel/logs/practice).

**What each slip really was (read in the records 12-19):**
- "Unasked Haggle roll taken as it fell" (2150, 2232): the DM HAD called `> Test for Lambert: Haggle, ..., against
  Wilma Rook's Haggle`. Its next reply to another player (no test line) wiped the open tests: `panel.js trackPending`
  sets `pending` from every non-follow-on reply, so the gold button vanished. Stand-in rolled from the sheet
  (`stand_in.py` flags any such roll `unasked`); no line matched, code did not roll Wilma. 2232: DM rolled Wilma
  itself (DM Helper roll) and told it right = false break. 2150: DM told "lost" from Lambert's die alone before any
  roll for Wilma = real slip. A REAL TABLE BUG TOO: answering another player wipes a PC's open test button.
- "Outcome before roll" (2232): "The strap is just out of reach" in the reply calling Athletics: real. "Lambert slips
  as he scrambles after her" (2211, no roll): real. Track prints (2232): NOT a slip (guide: give plain sight free;
  rubric lacked that paragraph).
- "PC movement invented" (2211, Miri east): FALSE. Her stand-in's move landed; `practice.js move()` checked before
  Foundry 14's move finished, said "refused: the move did not happen"; `hand_line` drops refused acts, so the judge
  never saw it. Same fault made stand-ins tell the DM "my moves were refused" (2232). "rubbing mud off his palms"
  (2211): real, small (gesture).

**Decisions (brief):** A called test stays open until rolled, replaced by a newer test for that PC, map change, fight
start/end or 30 min; `Attack on` in a fight not carried (offers.js pure fn + panel.js). One sentence in Rule Zero
"Results only from the roll"; a bullet in guide/helper/opposed.md (roll the other side first, never tell from one
die). Practice: move waits for the move, hand lines from recorded move events, own-roll reads the DM's lines not the
flag, new `opposed-one-side` check, judge question `before_roll` = owed item "116", rubric adds "Give freely".
Owed after: three nights `before_roll` right.

**Build: CODED 12-19 on branch claude/project-thread-45apwa (8bf3c29 build, 214bfe9 review fixes), on top of PP
Build 4 (532e4f2), NOT on main.** PC test: Dustin's card "Yes, in its turn" 12-19 18:05Z (queue item 28, after
#27); merge to main only when its PC step can follow at once. Practice BUILD "practice 2026-12-19b" (B4 used "a"). Panel marker
`MalusOffers.openTests`. Cloud: 1,585 Python + 1,906 node tests pass. Rechecking the staged 12-18 records with the new
checks: 2150 gives the one real `opposed-one-side` break; 2232's false own-roll break is gone; 2211/2232 had 3 and 7
stand-in moves told "refused" that had landed (all of them). PC test `node dm-kit/build-test/open-tests/test-open-tests.mjs`
(checks 0-5, sandbox, no DM turn) then `--night` (session, cap 40, seed 7, his Gamemaster window in). Review readings:
follow-on part ends a carried test only when it calls one for that PC; 30 min also at each poll; fights only on the
window's map; unnamed `> Test:` read by paragraph; other side = a GM's card or the named person's.

Related: [[practice-scenes-build]], [[practice-slips-design]], [[rule-zero-slips-design]], [[tests-by-code-b2-build]]
