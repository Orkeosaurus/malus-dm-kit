---
name: guide-lookups-build
description: Guide look-ups #89 Build 1 (2026-12-04): what was built, the guide 205,945 -> 149,861 bytes, 43 parts, events brought by code; PC step state
metadata:
  type: project
---

Build 1 of [[guide-lookups-design]], thread "build something" (Opus build), 2026-12-04. Commits 20d1f7f..72c646d on main.

- Guide `dm-kit/CLAUDE.md` 205,945 -> 149,861 bytes (cap 150,000 in test_pages.py; only ~140 bytes headroom:
  Build 2 should take more out). 43 parts in `dm-kit/guide/<subject>/`, each <= 3 KB, first line "When: ...",
  listed with the procedures in `guide/parts.json` (51 look-ups). "Look-ups: read the part first" table replaced
  the Procedures table; stubs under old headings.
- Code brings a part (panel/pages.py, Bringer, once a conversation, sha per file) on: session_start, travel_drop,
  light_low, light_out, payday, world_news (world_news added beyond the brief). Only code-made text (digest,
  alerts), never player lines. Switch: "guide_parts" in watch-config. Desks get none.
- Usage line: parts_brought, parts_read; usage_report shows per part and conversation starts; move-back flag when a
  part is had in more than half of 4+ conversations (move-back rule: two weeks of real play).
- Check Malus "Guide look-ups" line. Proof script: `dm-kit/build-test/guide-lookups/situations.mjs` (13 DM turns +
  old/new conversation start); `nothing_lost.py` checks every sentence of the old guide is somewhere.
- Kept in the guide on purpose: hireling in-play lines, "Ask before a long stretch", darkness and night sight,
  "Reading follows the book", world "never aim it at a PC". Moved beyond the brief to reach the cap: journey/town/
  make/light/rebuild row text, more-actions, prep, Polyglot/FX/clocks, not-for-you, lore start/PDFs, ElevenLabs.
- PC step PASSED 2026-12-04 (20d1f7f..72c646d): deploy clean, 1030 panel tests, Check Malus "51 look-ups there, 6 brought",
  13/13 sandbox situations (after fixes: travel-drop part now asks each player by their own name; week off opens
  procedures/between-adventures.md), no Rule Zero breach. Conversation start 109,342 -> 88,185 tokens (21,157 fewer).
  No real-table start on the new guide yet: usage_report shows it after the next session.
