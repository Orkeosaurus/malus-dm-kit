---
name: practice-tutorial-build
description: Practice players #100 Build 4 (the tutorial played through by stand-ins) as built 2026-12-19; read before its PC test or a fault
metadata:
  type: project
---

Thread "Build practice players Build 4 (tutorial playthrough)" (2026-12-19). Brief practice-players.md section 5,
decision 14, and its "Build 4's readings" list (my readings, tell Dustin if asked). Earlier: [[practice-scenes-build]].
The tutorial's story is kept from Dustin: name lessons by id, never its people, places or plot (here too).

**State: on main at 532e4f2; PC test run 12-19 ~20:40-21:25Z (night 2026-12-19_1537, his card "Yes, in its turn").**
Every check passed but 3, all the test misreading the report's Windows line endings (split on "\n## Tutorial\n");
the fixed split passes on the real report (checked in the cloud). Fixes on main, unit-tested, NOT PC-run: a17b6c7
(test reads CRLF; a tutorial run plays once a night: the plan going round had begun a 2nd run, cut at the night
cap), 4bf41e0 (two report lines tidied). Run: 140 DM turns (its own cap), beat 6 of 8, 15 of 23 lessons, stuck
on `doors`; long stalls (30 and 39 DM turns with no new lesson); 2 pc-hands-off breaks; none explained wrong;
$6.59 list. **PASSED: Dustin's card "Pass it" 2026-12-20 00:24Z**; brief marked (83b684c); #100 CLOSED (all four
builds done). The fixes get proved at the next practice night. DM slips offered for filing, no answer (issues only on his word).
The tutorial start's reset clears DM-made sandbox world cards (2 from the world cards test stayed gone): by design.

**What it adds:** scenarios `tutorial-newcomers` (3 plain newcomers, `practice/HEAD-newcomer.md`: no rules, no
how-to; hands type/press/sheet/drag/click/target/open/menu/wait) and `tutorial-trouble` (troublesome types, traps,
ordinary head). `panel/practice_tutorial.py` grades from the tutorial's own record (POST /tutorial status): reached,
stuck (next lesson after the furthest reached; 10 DM turns with no new lesson; same how-to twice), the judge's
verdict per player lesson (wrong counts only with a kept quote), clean playthroughs in the tally. Report "Tutorial"
part: lesson ids and rule names only; report and its first line scrubbed of story names (`story_names()`, plus
`sandbox/tutorial/story/names.json`) when the night had a tutorial run. windows.mjs starts the tutorial, claims a
character per stand-in (seed order), ends it after the run and before any other run; a night refuses to start while
a tutorial runs. Practice tutorial: no host, no report page (`end {practice}`), clock x2 (`tutorial_clock`).
Plays first when the tutorial's files or the guide changed (never-finished one first); otherwise only by `only`.
BUILD "practice 2026-12-19a".

**Leak closed:** tutorial start copies its NPC cards and papers into dm-kit/sandbox/npcs and handouts; the sync job's
"Auto:" commit message lists file paths. The bridge now writes a `.gitignore` in both folders before the copy and
removes it after the stocked reset (bridge restart needed for this to be live).

**PC test:** `node dm-kit/build-test/practice/test-practice-tutorial.mjs` (--cap 150 default, --seed 11): one
newcomers run to the end or a named stuck lesson, about an hour and a guess of $5 (Build 3: 40 turns, 16 min,
$1.50); needs the Gamemaster window in and nobody in the game; restart the bridge first. Counts story names in the
report and in commit messages since its start, never prints them.
