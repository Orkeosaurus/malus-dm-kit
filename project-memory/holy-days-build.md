---
name: holy-days-build
description: Holy days #191: LIVE, PASSED 1-1; how to change the list, what the PC test taught
metadata:
  type: project
---
Thread "Build holy days", `cmsg_01KARzM13gEMfH6PzGapfBBVG9RNJGZB9G5DW5YhQvikcH`. Ran on Opus 5.6, not Fable.

**LIVE, PASSED on the PC 1-1 about 5:30 AM ET, third run (main 2e166d7), on his card "Yes, at its turn in the line". #191 closed.** His look at a sandbox night is owed (on the sandbox-night page). Runs and steps: repo `project-files/briefs/handoff-holy-days.md`.

**What it does:** 27 dated days. The DM is told once from three days off and once on the day; people talk of it till the day after. By the world timeline's own route. No dice, prices or shops change. With the lines comes one on how to play them: in the next scene with people, one of them brings the day up unasked.

**To change the list:** edit `tools/timeline/holy-days.json`, run `python3 tools/timeline/build-timeline.py --holy`, then `node tools/timeline/lint.mjs`.

**Ours, not a book's:** Middenheim's own days are told within 12 miles of it; Graf Boris's birthday stops when he is gone from the world.

**Good to know for other builds:**
- A guide part comes only once in a DM conversation, and a sandbox reset does not start a new one. A rule the DM must follow each time belongs in the line code sends, not only in the part (two runs failed on this).
- The DM's first turn after a sandbox reset is its opening (how to play, where everyone stands): spend it before the turn a test judges, and put the PC's token beside somebody.
- After a reset the day engine holds still for 30 seconds: wait for `MalusSpace.jumping` to end before moving the date.
- Core page numbers counted from the text file are one too low; the number at the foot of the page is right.

Related: [[ideas-design]], [[build-queue]], [[geheimnisnacht-date-clash]]
