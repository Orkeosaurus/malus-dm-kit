---
name: split-bridge-fight-design
description: Splitting bridge.py and fight.js by job (#128): state, turn, what was proved, traps
metadata:
  type: project
---

Thread "Split bridge.py and fight.js by job" (Opus 5.6, 12-23), from Dustin's "work on 1, 2, 6, 8" (review item 8,
[[project-review-dec22]]). Brief `project-files/briefs/split-bridge-and-fight.md`, spec #128.

**State 12-23 ~07:50Z: BUILT on branch claude/project-thread-jtj99z (two commits plus the brief, on main 5b05c8d), NOT on
main.** Magic 2a passed 07:15Z, so it is its turn; the PC is free. Waits only on Dustin's card of 05:24Z ("Run the split
of bridge.py and fight.js right after magic 2a?"). On his yes: rebase, push main, the PC step in the brief. If main's
bridge.py or fight.js changed by then, run the scripts beside the brief again. The magic thread codes 2b meanwhile, off
both files, and pushes after this one: tell it when the split passes, or if he puts it off.

**Proved 12-23:** same code word for word; panel tests 1,832, node tests 2,099; old and new bridge gave the same answers
to 114 requests; two reviews found no change in behaviour. Not yet run in Foundry.

**Facts worth keeping:**
- The PC's Python is 3.10: a test that uses `dis` positions (3.11+) passes in the cloud and fails there. In the cloud
  `uv python install 3.10` gives one to test with.
- Two runs of the panel tests at once in one folder share state files and fail at random (old code too): one process a
  clone, or a copy of the folder for each.
- The bridge catches most errors and only logs them, so a lost name shows as a missing feature, not a crash. The guard
  tests `test_bridge_parts.py` and `fight-parts.test.mjs` are for that.
- BUILD is in fight.js alone: a change to any part changes it, and `fight-lib.mjs` now fetches the module's files past
  the browser's cache before it reloads the hidden login.

After the PC step: the shared-files rule in [[build-queue]] names the parts, not the two files; tell the threads of
magic 2b, MAGI #112 B2 and the Rule Zero check #127.
