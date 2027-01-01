---
name: holy-days-build
description: Holy days #191: state of the build, its PC test, how to change the list of festivals
metadata:
  type: project
---
Thread "Build holy days", `cmsg_01KARzM13gEMfH6PzGapfBBVG9RNJGZB9G5DW5YhQvikcH`. Ran on Opus 5.6, not Fable.

**STATE 1-1: CLOUD-DONE on branch claude/project-thread-uobct9, NOT on main.** Reviewed, cloud checks green. Its PC test (about 15 minutes, a guess; one DM turn; nobody needed at the PC) needs Dustin's own yes and its turn: after line 12 and the sound downloads (16, 18), first of the eight ideas. "recc" and "swarm it" were not that yes. Steps: repo `project-files/briefs/handoff-holy-days.md`.

**What it does:** 27 dated days. The DM is told once from three days off and once on the day; people talk of it till the day after. By the world timeline's own route. No dice, prices or shops change.

**To change the list:** edit `tools/timeline/holy-days.json`, run `python3 tools/timeline/build-timeline.py --holy`, then `node tools/timeline/lint.mjs`.

**Ours, not a book's:** Middenheim's own days are told within 12 miles of it; Graf Boris's birthday stops when he is gone from the world.

**Good to know:** Core page numbers taken from the text file by counting pages are one too low; the number at the foot of the page is the right one. After a sandbox reset the day engine holds still for 30 seconds: a PC test that moves the date waits for `MalusSpace.jumping` to end first. His look at a sandbox night is on the sandbox-night page.

Related: [[ideas-design]], [[build-queue]], [[geheimnisnacht-date-clash]]
