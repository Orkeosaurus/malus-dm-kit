---
name: slow-mail-build
description: Slow mail #183: LIVE, PASSED 1-1; how letters travel by code, what is owed
metadata:
  type: project
---
Thread "Build slow mail", `cmsg_01KARzM13gEMfH6PzGapfBBVGo3JdJFrVgF37YT4AzT4Gd`. Ran on Opus 5.6, not Fable.

**LIVE, PASSED 1-1 about 9:43 PM ET** (on main as e9b1441, second run; his card "Yes, at its turn in the line"). Its test 40 of 40, the sickness test 55 of 55. #183 closed.

**Owed:** his look at a sandbox night (repo `project-files/playtest/sandbox-night.md`).

**What it does:** a player writes a letter (`/letter`, or "Write a letter" under the new "Papers" button) and presses Send, which tells the DM once. The DM sends it with `> Do: DM Helper mail {...}`; code works out the days from the travel maps and brings it on its day (`pass`). The DM alone decides late, lost or opened, no dice; an opened one reaches a PC with a broken seal. An NPC's answer goes the same way back. The party moved on: it waits where it was sent.

**From the books:** miles a day = Movement x 6 hours (Core p. 262): on foot 24, post and coach 36, rider 42, barge 48; EiS's own messenger times win on their two routes. No owned book prices a letter or gives odds of losing one.

**Good to know:**
- Foundry lays a journal window's content out side by side: a line of ours put into `.window-content` takes the paper's own width. Every open paper was squeezed so until this build; our lines stand in `.mdm-paper-bars` now, between the title and the content (`barsOf`, handouts.js BUILD 7).
- A PC test that only reads text finds no bad layout: measure the page (`getBoundingClientRect`) and look at a picture.
- The calendar posts a public weather card as the clock moves: a test that counts chat messages leaves it out.
- A paper the players can open is their window on it: editing a player's own letter in `handouts/` redraws it for its writer, so a changed letter is played, never edited.
- A paper "still to come" has no journal in Foundry; once handed over it has one (flag `world.handout`, sandbox ids start `sandbox-`): that is how code knows a letter was delivered.
- `tick` returns early when the calendar goes back: anything collected before that line must be put in its answer.
- A new function in a `bridge_*.py` part is called as `B.name` and re-exported in `bridge.py`, or `test_bridge_parts` fails.

Related: [[ideas-design]], [[build-queue]], [[drunk-mode-build]]
