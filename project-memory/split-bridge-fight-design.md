---
name: split-bridge-fight-design
description: Splitting bridge.py and fight.js by job (#128): state, turn, what was proved, traps
metadata:
  type: project
---

Thread "Split bridge.py and fight.js by job" (Opus 5.6, 12-23), from Dustin's "work on 1, 2, 6, 8" (review item 8,
[[project-review-dec22]]). Brief `project-files/briefs/split-bridge-and-fight.md` READY, spec #128. **No game code moved
yet.** The move is done by scripts beside the brief (`split_bridge.py`, `split_fight.mjs`), so a build that lands first
costs nothing: run the script's report again on the new file.

**Turn (this thread's proposal, card to Dustin 12-23):** right after magic 2a (#93, branch 7j5jww) passes; before magic
2b, MAGI #112 B2 and the Rule Zero check #127. fight.js waits for #121 (sbgk6u) and 2a, the only branches that change
it; no waiting branch touches bridge.py. Two commits, one PC step (list in the brief).

**Proved on a throwaway copy 12-23:** same code word for word; panel tests 1,811, node tests 2,053; old and new bridge
gave the same answers to 114 requests; the fight.js script also ran on main with both waiting branches merged in.

**Facts worth keeping:**
- The PC's Python is 3.10: a test that uses `dis` positions (3.11+) passes in the cloud and fails there. In the cloud
  `uv python install 3.10` gives one to test with.
- Two runs of the panel tests at once in one folder share state files and fail at random (old code too): one process a
  clone, or a copy of the folder for each.
- The bridge catches most errors and only logs them, so a lost name shows as a missing feature, not a crash. The two
  guard tests (`test_bridge_parts.py`, `fight-parts.test.mjs`, in the brief's folder until the build) are for that.
- `restart-bridge.mjs` reads bridge.py's text: without the brief's patch every PC step's restart prints a FAIL.

After the build: the shared-files rule in [[build-queue]] names the parts, not the two files.
