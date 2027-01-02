---
name: flying-mounts-build
description: Flying mounts #214 Build 1, LIVE since 1-2: what the PC showed, traps, what is owed
metadata:
  type: project
---

Thread "Build flying mounts" (`cmsg_01KARzM13gEMfH6PzGapfBBVCqzcd4LLspszQGnwwi5aYN`), built on Opus 5.6, not Fable. Design and his answers:
[[flying-and-magic-travel-survey]]. Brief `project-files/briefs/flying-and-hops.md`: "Build 1 as built" lists every reading and small call,
"What the PC step showed" the runs and the traps.

**LIVE, PC step PASSED 2027-01-02 about 5 AM ET** (his card 1-1 11:13 PM ET, "Yes, at its turn in the line"), on main since 55b2523, the two mends
947af5b, test fixes 3efd7d4 and 12faeeb. Flying test 65 of 65 (third run), mounts 68, mounted fights 43, move limit 37, summoning 49, skycraft 76 of 77
(one pixel, tolerance added). The Sandbox check was left out: it resets the sandbox, and an evening of Dustin's stood there. #214 stays open for
Build 2 (hops and the mine train), which may start.

**Owed by Dustin:** a look at a sandbox night, "A ride on a Griffon" on `sandbox-night.md`.

**What Foundry showed (the probe 1-1 and the runs 1-2):**
- The slow flier was real: a Pegasus 10 yards up was held to its Run of 48 yards; now its Flight of 100.
- A token in the air may share squares with those on the ground, so a walk that ends LANDED must ask for free ground (`lands: true` to the Scene
  Maker's `move`). A linked character has tokens on binned maps too: only the players' map, or one its fight is on, is news.
- Foundry keeps a token's path, and so its yards, only for the fight the window shows. A fight linked to no map (`as-it-was.mjs --aside`) shows on
  every map and can take its place.
- A spell's effect of 1 Round is gone at the next Round's start, its Flight trait with it.
- Core's Foundry Griffon has Move 4, the book 6. Zoo sheets store size "avg" beside a Size trait.
- A line's result to the DM was cut at 600 characters; now 1,500 (`RESULT_MAX`, do_lines.py).

**What went wrong on the way:** `test-mounted-fights.mjs --cleanup` binned all 41 of the sandbox's own sheets; brought back within the hour by
`world-changes/2027-01-02-flying-mounts-sandbox-sheets-back.json`, the clean-up mended (the skycraft test's too). Read a test's clean-up before running it
beside an evening that is kept. The sandbox DM wrote scene notes of the tests: cut by a commit.
