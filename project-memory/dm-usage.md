---
name: dm-usage
description: What a night of the AI DM costs in usage, how it was measured (2026-11-20 sandbox playtest), and where exact token counts live
metadata:
  type: project
  modified: 2026-11-20T07:55:21.920Z
---

First real measure of the DM's usage: the 2026-11-20 three-player sandbox playtest (thread "Measure tonight's playtest usage"), 01:49 to 02:50 AM Eastern (the PC's clock is Eastern).

- Turns in that hour: sandbox DM 106 (89 player messages and whispers, 17 rolls), one every ~34 s; campaign DM 5 (2 player messages, 3 quiet-table nudges that fired while the table was in the sandbox, one of which narrated an Old Toll Inn opening); rules clerk 1 question (Haiku, about nothing); scribe off (local model had no video memory).
- About a third of sandbox turns were table help (Foundry how-to, music skips, token names, ownership, combat rules), not story.
- ESTIMATE only (no token counts are logged): sandbox ~244 requests, ~45M cached tokens re-read, ~0.3M written, ~0.15M output, about $7 at API list prices (range $4 to $15); campaign about $0.80, mostly one cache rebuild on resume. Cost per turn climbs through a night because every request re-sends the whole conversation (context ~80K at start to ~290K after the hour, mid case).
- The bridge ignores the stream's `result` usage; `logs\bridge.log` only logs turns that carry a digest. Turn counts come from `panel\state*.json` history (role, text, t).
- Exact counts live only in Claude Code's transcripts, `C:\Users\daldr\.claude\projects\J--warhammer-fantasy-roleplay-Malus-DM\<session_id>.jsonl` (per-request usage). Device folder tools cannot read `.claude`; it needs a PC Remote Control step (one approval from Dustin). Session ids are in `state.json` / `state-tutorial.json`.
- Plan share: Anthropic publishes no token figure for plan limits; claude.ai Settings > Usage shows it live (it also counts build threads).
- Guide slimming: Dustin said no on 2026-11-19 ([[roadmap-answers]]) and CHANGED that on 2026-12-03: its rarely needed sections move to look-up files ([[dm-start-reading]]). Related: [[campaign-memory-design]] (fresh conversation per night with a handover).
- The fight (02:23 on) was 61 of the 106 sandbox turns and about 70% of the cost (late turns re-read the biggest context). Dustin (2026-11-20, 3:13 AM): "maybe haiku could manage damage", "i mean combat"; taken to the existing design thread "Cut the DM's usage with fresh conversations" (damage by code from Foundry's opposed result, a separate small Haiku fight conversation, Haiku for table help). Haiku 5.5 costs 5x past 100K-token prompts, so it needs its own short context.
