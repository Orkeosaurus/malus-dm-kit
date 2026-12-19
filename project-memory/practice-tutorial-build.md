---
name: practice-tutorial-build
description: Practice players #100 Build 4 (the tutorial played through by stand-ins) as built 2026-12-19; read before its PC test or a fault
metadata:
  type: project
---

Thread "Build practice players Build 4 (tutorial playthrough)" (2026-12-19). Brief practice-players.md section 5,
decision 14, and its "Build 4's readings" list (my readings, tell Dustin if asked). Earlier: [[practice-scenes-build]].
The tutorial's story is kept from Dustin: name lessons by id, never its people, places or plot (here too).

**State: on main at 532e4f2 (2026-12-19 ~08:30Z), NOT PC-tested.** Asked his yes for the PC test, in its turn behind
"Stop the hidden login losing its storage", mounts #111 B3 and world cards #114 B1.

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
