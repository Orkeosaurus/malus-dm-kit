---
name: branching-timeline-design
description: Branching timeline (#45): Dustin's six "recc" answers of 2026-11-26, the design in short, brief READY, not built, blocked by #30 Build 2.
metadata:
  type: project
  modified: 2026-11-26T23:30:59.917Z
---

Branching timeline, issue #45 (sub-issue of #30, label ready-for-agent, Blocked by #30 Build 2). Designed on Fable in the
thread "Build the living world timeline" (Dustin 2026-11-26: "work on 45", chose "Switch this thread to Fable").
**Brief: `project-files/briefs/branching-timeline.md`. BOTH BUILDS LIVE, PASSED 12-23: [[branching-timeline-build]].**

Dustin's idea (2026-11-21): "if we intervene in an event that might create a butterfly effect depending on how connected
it is".

**Decided ("recc" to all six, 2026-11-26 6:27 PM ET; don't re-ask):**
1. Connected = links ("leans") written in timeline.json once, with a strength (strong/medium/loose), each checked
   against a source; code never guesses links in play from shared names or places.
2. A ripple is a chance: strong always, medium 2 in 3, loose 1 in 3, rolled once by code from the world's hidden seed.
3. A ripple can only stop, delay or shrink an event (one size down: less reach, shorter region state). Nothing invented.
4. Strict needs run the whole chain (Build 2 of #30); leans stop after two steps, the second weaker.
5. A `weaken` mark: an event the party really hurt happens one size smaller; talk marks nothing.
6. Alternatives only where a book itself states what happens instead (never the fan wiki); the one exception to
   "nothing replaces a cancelled event".
Left out: the party making an event bigger; a "what if" look ahead for the DM.

**Worked out in the design (ours; told to Dustin with the brief, he answered "ok" 2026-11-26 6:43 PM ET, so they stand, don't re-ask):** strength criteria (source says it
follows / same named figure or thing / same force and region within five years); a lean's effect is written on it
(`smaller` usual); a weakened target rolls one strength lower; a move in time alone fires no lean; later = the lean's days
or 100; at most one size down; the same seed always gives the same roll; done, pre-start, adventure events never change;
Opus writes and rechecks the leans; counts only to Dustin.

**Builds:** 1 = engine + marks on made-up chains (shares world-engine.js, world.js, dm-helper.js, dm-kit/CLAUDE.md;
changes nothing in play until leans exist); 2 = the leans and alternatives on the real data + PC step. Both after #30's
Build 2; not yet placed in the build queue (the coordinator and Dustin place it).

See [[world-timeline-design]], [[world-timeline-build]], [[build-queue]].
