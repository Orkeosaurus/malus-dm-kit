---
name: slow-mail-build
description: Slow mail #183: state of the build, its PC test, how letters travel by code
metadata:
  type: project
---
Thread "Build slow mail", `cmsg_01KARzM13gEMfH6PzGapfBBVGo3JdJFrVgF37YT4AzT4Gd`. Ran on Opus 5.6, not Fable.

**STATE 1-1: CLOUD-DONE on branch claude/project-thread-rdkva8, NOT on main.** Reviewed (two reviewers), cloud checks green. It stands on drunk mode's branch (d7bscr), so it never goes to main before #182 has PASSED. Its PC test (about 25 minutes, a guess; no DM turn; nobody needed at the PC) needs Dustin's own yes: asked in the thread 1-1. Steps: repo `project-files/briefs/handoff-slow-mail.md`.

**What it does:** a player writes a letter (`/letter`, or "Write a letter" under the new "Papers" button) and presses Send, which tells the DM once. The DM sends it with `> Do: DM Helper mail {...}`; code works out the days from the travel maps and brings it on its day (`pass`). The DM alone decides late, lost or opened, no dice; an opened one reaches a PC with a broken seal. An NPC's answer goes the same way back. The party moved on: it waits where it was sent.

**From the books:** miles a day = Movement x 6 hours (Core p. 262): on foot 24, post and coach 36, rider 42, barge 48; EiS's own messenger times win on their two routes. No owned book prices a letter or gives odds of losing one.

**Good to know:**
- A paper the players can open is their window on it: editing a player's own letter in `handouts/` redraws it for its writer, so a changed letter is played, never edited.
- A paper "still to come" has no journal in Foundry; once handed over it has one (flag `world.handout`, sandbox ids start `sandbox-`): that is how code knows a letter was delivered.
- `tick` returns early when the calendar goes back: anything collected before that line must be put in its answer.
- A new function in a `bridge_*.py` part is called as `B.name` and re-exported in `bridge.py`, or `test_bridge_parts` fails.
- Files for bad maps (#188) to mind: `travel.js` has a new `whereIs`, `handouts.js` is at BUILD 6 with the letter and the broken seal.

Related: [[ideas-design]], [[build-queue]], [[drunk-mode-build]]
