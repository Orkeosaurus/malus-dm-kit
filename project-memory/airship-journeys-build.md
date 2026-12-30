---
name: airship-journeys-build
description: Airship journeys #148 builds 1 and 2: state, branches, PC steps, readings told not asked
metadata:
  type: project
---

Design and Dustin's 14 answers: [[airship-journeys-design]]. Brief `project-files/briefs/airship-journeys.md`; its sections
"Build 1 as built" and "Build 2 as built" list every reading and known limit.

**Build 1 (journeys): LIVE, PC step PASSED 2026-12-30 4:50 AM ET** (on main: 2b29e4a and the three before it, test fixes
521cee8, b3003c9; tested at 928a6ae5): test-air-journey.mjs 54 of 54, test-skycraft.mjs 77 of 77, Sandbox check green,
panel tests 2,469. Owed by Dustin: a look at one flight at a sandbox night. #148 stays open for Build 2.
What the PC showed: the pack's Airship (Medium) has a BLANK `system.details.motivePower` (code takes the book's word:
wind craft); Coal as a "trapping" item is weighed by the system (`status.encumbrance.current`); an NPC made in a test
needs `Actor.create(data, { skipItems: true, skipSpecialisationChoice: true })` or WFRP4e's "Add Basic Skills?" box
hangs the hidden login (reload it with `node dm-kit/panel/claude-login.mjs`); a decked boat is not cast as a token since
#131 B3, so test-skycraft.mjs now picks a Rowboat, Skiff or Coracle.
Thread "Build airship journeys Build 1", branch `claude/project-thread-0fi58j`. The deck plan it was
to wait for was not needed: a journey by air needs no map (her state is on the craft's sheet, flag `world.malusAir`; coal
is the item "Coal" on the sheet), and the build stayed out of ship-token.js, vehicle.js, boat.js, mount.js, scene-maker.js
and map-catalogue.json.

**What Build 1 does that is not word for word in the brief (told in the as-built section, not asked):** a call must name
the pilot (`driver`) and fins or steam (`power`) or code asks (Rule Zero); mending says "pass 15 minutes" and does not move
the clock; a hull spill takes only the coal's share off the sheet; both wind dice again after more than a watch with no
check.

**Build 2 (air fights): CLOUD-DONE 2026-12-28, NOT on main, NOT PC-tested.** Thread "Build airship fights in the air",
branch `claude/project-thread-6gauve`. The rest of Build 2's state (its PC step, its readings) is in the project's
memory file of this name, which is the master; this copy was written by Build 1's thread.
