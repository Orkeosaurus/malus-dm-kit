---
name: world-timeline-build
description: World timeline (#30) Build 1 progress: data half pushed 2026-11-21 at 91fad7a, Lexicanum gaps at 3905734; engine half and PC step still to come; counts only, never event details.
metadata:
  type: project
  modified: 2026-11-21T04:10:16.190Z
---

World timeline Build 1 (thread "Build the living world timeline", brief project-files/briefs/world-timeline.md, spec #30).
Dustin does not review the data (spoilers): replies and memory give counts only, never an event's words.
One exception (Dustin, 2026-11-21 04:37Z, "its history i wont meta game"): he was sent the 22 events from 2505 to the
start (12 Brauzeit 2512), then ("most of that stuff is in the past") the 3 dice-dated 2512 ones and the 5 after the start
to 2515. Only the 6 Empire in Ruins plot records stay hidden (offered: he says "send them"); after 2515 not shown.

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

**LEXICANUM (Dustin, 2026-11-21 04:12Z, card answer, don't re-ask): "Also fill gaps from it"** for
https://whfb.lexicanum.com/wiki/Timeline: events the owned books lack are added from the wiki, marked as the wiki and
ranked BELOW every book (tier 4); the Storm of Chaos stays out; a book event always wins over the wiki's. This is an
exception to "the DM uses only books he owns" for the timeline data only.
**DONE 2026-11-21 at 3905734:** 174 wiki records from 163 of the wiki's 238 rows (the rest covered by a book, dated
differently by one, or Storm of Chaos); 14 in 2512 to 2528; file now 643 events, the 469 book events unchanged. Records were
written by hand in our own words; the copy check ran in the browser tab against the page (3 rounds of rewording). The
scratch records/cands for the wiki are session scratch; timeline.json is the product. Brief section 2 rules record it. The cloud cannot fetch the site (web-fetch
refused at the site; curl not allowed): read it through his computer's browser. See [[world-timeline-design]].

**Next (coordinator, 2026-11-21 04:11Z: HOLD until it says so; "Build the Haiku usage cuts" holds dm-kit/CLAUDE.md and the bridge files):** the engine half (world.js, dm-helper.js runDays/status/world, dm-kit/CLAUDE.md,
lore INDEX/DIGEST, sandbox.js, Check Malus, narrator.js import, build-test), then the PC step in queue order.

**BRANCHING TIMELINE (Dustin, 2026-11-21: "if we intervene in an event that might create a butterfly effect depending
on how connected it is"):** issue #45, sub-issue of #30, label needs-info, Blocked by #30 Build 2. Not designed: needs a
Fable design pass and Dustin's answers; it must keep the decided rules (no model makes or words an event, nothing invented).
