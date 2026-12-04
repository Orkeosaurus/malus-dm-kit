---
name: world-timeline-build-2
description: World timeline (#30) Build 2, the chain: built 2026-12-04 (8ec15db, cff41f1), PC step PASSED all checks 1-8 at cff41f1; counts only, never event details.
metadata:
  type: project
  modified: 2026-12-04T07:44:31.848Z
---

World timeline Build 2 (thread "Build the world timeline chain", brief project-files/briefs/world-timeline.md, spec #30).
Dustin does not review the data (spoilers): replies and memory give counts only.

**Built and LIVE 2026-12-04; PC step PASSED at cff41f1, all checks 1 to 8.**
- Engine (world-engine.js, 8ec15db): world ops gone {what, why}, avert {id, why}, delay {id, days, why}, restore
  {what}, who {name}, newparty, reset {confirm: "back to the books"}; region states (line once on arrival, in status);
  the end line once and `ended` in status. A pillar is found by id, exact name or alias (fold), not by part of a name.
- Sandbox test op (cff41f1) also takes `pillar: name` (a made-up p-test-N), `needs`, `ends`, `end: true`; clear removes
  test pillars, their gone/averted/delayed entries and a test end.
- DM guide part `dm-kit/guide/records/world-chain.md` (listed in parts.json; guide 148,456 bytes).
- Data (timeline.json, cff41f1): 697 events, 24 pillars (stat null: no owned 4e stat block), 54 new End Times records
  (tier 2, "line N" refs), links put on 21 records already there (incl. Khazrak and Black Fire Pass). One end record,
  autumn 2528. Simulated 300 worlds: no linked event drops by the book; the end always lands late autumn 2528; with
  Archaon or the rift artefact gone it does not come.
- Made by: section pass, 35 End Times sections to Haiku workers -> Opus wrote the spine from them, spot-checked
  the key links against source lines, copy check via build-timeline.py's shared_runs. Scratch (book text) is gone.
- PC step note: run 1 failed at check 0 (hidden login came back on /join after the test's reload; start-foundry.mjs
  fixed it); run 2 all PASS. Seen before; not caused by this build.

Next: Build 3 (the novels), then branching #45 ([[branching-timeline-design]]). See [[world-timeline-build]], [[world-timeline-design]].
