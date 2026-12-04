---
name: world-timeline-build-3
description: World timeline (#30) Build 3, the novels and newssheets: PC step PASSED 2026-12-04 at f2a27a7 (cab27ca + fixes); counts only, never event details.
metadata:
  type: project
---

World timeline Build 3 (thread "Build the world timeline novels", brief project-files/briefs/world-timeline.md, spec #30).
Dustin does not review the data (spoilers): counts only.

**LIVE, PC step PASSED 2026-12-04 at f2a27a7, all checks incl. new 9a-9d and 8d2.**
- Novels: find-dates.py found 298 dated passages; Haiku workers kept 87; Opus recheck kept 24 (most were novel plot
  scenes, not news; 5 duplicated book events; 2 Storm of Chaos). One links into the chain (needs e-2520-black-fire-pass).
  timeline.json 697 -> 721 events, 24 pillars unchanged. Only 2 of the 24 fall in 2500+, 1 in 2512-2528.
- build-timeline.py --add now keeps pillars and carries `needs` from the fixes file (tests added).
- Newssheet: world op `sheet {at?, ids?, max?, min?, masthead?}` gives a broadsheet handout block printing only `say`,
  then a heard Do line; guide part records/world-news.md; CONTEXT.md term "Newssheet".
- BUG FOUND in Build 2 and fixed (f2a27a7): world.js save() used update(), which MERGES nested flags, so restore and
  test clear never really dropped keys. Now unsetFlag + setFlag. test clear also drops stale p-test-*/e-test-* ids.
- Scratch (book text, candidates) stayed in session scratch and is gone.

Next: branching #45 when Dustin places it ([[branching-timeline-design]]). See [[world-timeline-build-2]], [[world-timeline-design]].
