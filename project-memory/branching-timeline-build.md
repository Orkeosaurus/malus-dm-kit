---
name: branching-timeline-build
description: Branching timeline #45, LIVE, PASSED 12-23; what is in it, how to test it, traps. Counts only.
metadata:
  type: project
---

Thread "Build the branching timeline" (Opus 5.6, 12-23), from Dustin's "swarm it" (build-queue item 31 (h)). Brief
`project-files/briefs/branching-timeline.md`; its last section says what the build settled. Dustin does not review the
data (spoilers): replies and memory give counts only.

**LIVE, PASSED 12-23, first PC run** (34 PASS 0 FAIL at eae83f72; main bece692; his card "Yes, in its turn"; #45 CLOSED).

- Touches: world-engine.js, world.js, dm-helper.js, timeline.json, dm-kit/CLAUDE.md (one row reworded, 119,991 bytes),
  guide/records/world-chain.md, parts.json, tools/timeline (lint, build-timeline.py, list-pairs.mjs).
- Data: 722 events, 24 pillars, 92 leans (73 strong, 13 medium, 6 loose; 84 smaller, 8 later, none stops), 18 new
  strict needs, 1 alternative. Every tie checked against its source by a second reader.
- New DM Helper world ops: `weaken`, `changed`; every mark's answer says what differs and how it got there; `status`
  counts "Changed by the party: N".
- In a world nobody marked the same events happen as before; 11 of them can get another hidden day.

**Test again:** `node dm-kit/build-test/branching-timeline/test-branching.mjs` (`--no-dm` skips the one real DM turn);
sandbox only, puts its world state back; prints no timeline content. Cloud: `tools/test/world-branch.test.mjs`.

**Owed:** his look at it in real play: the first time the party changes a world event.

**Traps:**
- The engine works a plan out fresh each time: nothing of a ripple is stored but the DM's marks.
- Change BUILD in world.js when world.js or world-engine.js changes, or the test runs old code.
- Book text and candidates stayed in session scratch, never in the repo or project files.

See [[branching-timeline-design]], [[world-timeline-build-3]], [[build-queue]], [[pc-step]].
