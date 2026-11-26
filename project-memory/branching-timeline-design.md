---
name: branching-timeline-design
description: Branching timeline (#45) design in progress on Fable since 2026-11-26; round 1 of six questions sent to Dustin, awaiting his answers; no brief yet.
metadata:
  type: project
  modified: 2026-11-26T20:33:33.822Z
---

Branching timeline, issue #45 (sub-issue of #30, blocked by #30 Build 2). Dustin 2026-11-21: "if we intervene in an
event that might create a butterfly effect depending on how connected it is". 2026-11-26 he said "work on 45" and chose
"Switch this thread to Fable" (thread "Build the living world timeline", now Fable at high effort for the design).

**Round 1 sent 2026-11-26 (awaiting answers; "recc" = take all):**
1. Connected = links written in timeline.json once, with a strength (strong/medium/loose), each checked against a source;
   code never guesses links in play from shared names or places.
2. Chance: strong always carries, medium 2 in 3, loose 1 in 3, rolled once by code from the world's hidden seed.
3. A ripple can only cancel, delay or shrink an event (smaller size: less reach, shorter region state). Nothing invented.
4. Strict needs run the whole chain (Build 2); softer links stop after two steps, the second weaker.
5. The DM may mark an event "weakened" (one size smaller) when the party really hurt it; talk marks nothing.
6. Book-stated alternative outcomes may be held and used, only where a book states them (an exception to "nothing
   replaces a cancelled event": needs his word).
Left out for now: the party making an event bigger by helping it.

Facts for the design: timeline.json has 643 events, 58 from 2512 on, no pillars or links until Build 2; among those 58,
21 names and 8 places are shared by two or more events. Decided rules it must keep: no model makes or words an event in
play, no made-up events, hidden from players, only what PCs really did counts.

**Next:** on his answers, write project-files/briefs/branching-timeline.md, update #45 (label ready-for-agent), index line.
See [[world-timeline-design]], [[world-timeline-build]].
