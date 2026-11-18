---
name: dm-helper-local-model
description: "DM Helper local model (KoboldCpp on 5002, gemma-4-E4B) live-tested 2026-11-17; VRAM cost, process quirks, whisper filter question"
metadata:
  node_type: memory
  type: project
  originSessionId: 8a3de9e3-e016-4dbd-84ba-0925d172ce22
  modified: 2026-11-17T16:29:47.915Z
---

The DM Helper's local model (KoboldCpp, gemma-4-E4B-it-Q4_K_M, port 5002, managed by panel\local_model.py) passed its live test on 2026-11-17 (build-test\tests\live_test.py; reports in build-test\live-test).

- Port 5001 had no listener at all during the test. "Untouched" means it is still empty.
- The model loads in 23 to 27 s and takes about 3.5 GB of video memory. Free memory drops from about 4,595 MB to about 1,060 MB. The guard (min_free_vram_mb 3850) is checked before start.
- Each launch shows two koboldcpp.exe processes on 5002 (a launcher and its child). Stopping it removes both.
- Under scribe load Foundry held about 59 fps (p95 22 ms).
- Open question for Dustin: scribe.py drops "(private ...)" whisper lines from the notes block it gives a new DM conversation after New. The whisper stays in the notes file only.
- prompts.log and logs\local-model.log are not removed by the test's cleanup.

**Why:** these facts set what a game with the scribe on costs the GPU and how to read the test reports.
**How to apply:** check this before re-running the live test or tuning VRAM settings, and don't re-ask Dustin about the whisper filter once he has answered. Related: [[dm-alerts-design]], [[foundry-bridge-quirks]].
