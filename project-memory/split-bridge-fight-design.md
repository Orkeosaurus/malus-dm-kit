---
name: split-bridge-fight-design
description: bridge.py and fight.js are split by job (#128): state, how to work in the parts, PC counts, traps
metadata:
  type: project
---

Thread "Split bridge.py and fight.js by job" (Opus 5.6, 12-23), from Dustin's "work on 1, 2, 6, 8" (review item 8,
[[project-review-dec22]]). Brief `project-files/briefs/split-bridge-and-fight.md`.

**LIVE, PASSED 12-23, first PC run** (main 79f96af8 to 247b30f3; his card "Yes, in its turn" 08:42Z; #128 CLOSED). No
change in behaviour.

**Working in the parts:**
- The map at the top of bridge.py and of fight.js says which file holds what. Everybody outside imports bridge.py or
  fight.js, never a part (two guard tests: `test_bridge_parts.py`, `fight-parts.test.mjs`).
- In a bridge part every bridge name is written `B.<name>`, the part's own too: tests and `main()` swap them while it runs.
- A change to any fight-*.js changes `BUILD` in fight.js. `fight-lib.mjs` fetches the module's files past the browser's
  cache before it reloads the hidden login.
- The bridge catches most errors and only logs them: a lost name shows as a missing feature, not a crash. Search
  `panel\logs\bridge.log` for NameError, AttributeError and ImportError after a change.

**PC counts to compare with (12-23):** engaged 104, fight 58, table rules 37, fight rules 171, effects without shots 98,
held hit 3,5,6 15, magic lines 32, blows 75, ready check 18, gather 1,2 12, rolls 3 12, fresh fight 8, unit tests 1,832.
Red before the split too: the sandbox check's do-options line with no Gamemaster window open; test-desk's start size (39K,
limit 30K: #130, filed, not placed). Not tested: his own Gamemaster window (it was closed).

**Traps:**
- The PC's Python is 3.10: a test that uses `dis` positions (3.11+) passes in the cloud and fails there. In the cloud
  `uv python install 3.10` gives one to test with.
- Two runs of the panel tests at once in one folder share state files and fail at random: one process a clone.
- A note in the repo's mirror can lag: build-queue.md there had lost lines of item 31 (put back 12-23).
