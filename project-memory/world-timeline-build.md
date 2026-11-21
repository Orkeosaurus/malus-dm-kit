---
name: world-timeline-build
description: World timeline (#30) Build 1 progress: data half pushed 2026-11-21 at 91fad7a; engine half and PC step still to come; counts only, never event details.
metadata:
  type: project
  modified: 2026-11-21T04:10:16.190Z
---

World timeline Build 1 (thread "Build the living world timeline", brief project-files/briefs/world-timeline.md, spec #30).
Dustin does not review the data (spoilers): replies and memory give counts only, never an event's words.

**Data half: pushed to main 2026-11-21 at 91fad7a** (no shared file touched; nothing in play reads it yet).
- `dm-kit/foundry/timeline.json`: 469 events from 25 owned sources (+94 merged in as other sources), 44 in 2512 to 2528,
  6 marked `adventure` (Empire in Ruins plot), 0 pillars/needs (Build 2). Deployed beside world-sheets.json (deploy-map).
- Made by: `tools/timeline/find-dates.py` (655 candidates) -> Haiku workers (batches of 25) -> Opus recheck ->
  `tools/timeline/build-timeline.py` (merge, places, copy check: 5 words with 3 content words or 8 in a row) ->
  `tools/timeline/lint.mjs` (also in node --test). Gazetteer `tools/timeline/places.json` is ours, rough.
- Recheck: every 2510-2528 record checked; random 40 had 4 wrong (>2), so Empire in Ruins Companion, Dwarf Bundle and
  Winds of Magic were redone by Opus. Workers copied phrases in ~143 records; all rewritten.
- Build 2/3 add to the file with `build-timeline.py --add` (keeps existing events). The candidates, worker records and
  the recheck's fixes file were session scratch (book text) and are gone; timeline.json is the product.
- The Haiku workers made stray tool calls (one tried send_message); reported to the coordinator and Dustin.
- Calendar months live in timeline.json `calendar.months` (400 days, six festival days) for the lint and world.js.

**2026-11-21 Dustin sent the Lexicanum timeline link**; the site refused the cloud fetch. Decision card asked how to use it
(recc: cross-check only, so the DM still uses only owned books); answer pending. See [[world-timeline-design]].

**Next (coordinator, 2026-11-21 04:11Z: HOLD until it says so; "Build the Haiku usage cuts" holds dm-kit/CLAUDE.md and the bridge files):** the engine half (world.js, dm-helper.js runDays/status/world, dm-kit/CLAUDE.md,
lore INDEX/DIGEST, sandbox.js, Check Malus, narrator.js import, build-test), then the PC step in queue order.
