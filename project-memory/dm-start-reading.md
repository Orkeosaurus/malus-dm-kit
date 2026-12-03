---
name: dm-start-reading
description: What the DM reads when a conversation starts (measured 2026-12-03), the fix that keeps unstarted adventures' NPC cards out of its prompts, and the guide look-up question put to Dustin
metadata:
  type: project
  modified: 2026-12-03T10:00:44.394Z
---

Thread "Stop the DM reading irrelevant adventures" (Fable), 2026-12-03. Dustin: "when the dm loads up does it
read every single adventure", "it shouldnt be reading stuff thats irrelevant", "have it not do that".

**Answer given: no.** At a conversation's start the DM reads no adventure unless one is started; then only its
`outline.md` and current part (about 7 KB for Night of Blood), and scene notes one place at a time on arrival
(panel/adventures.py). Night of Blood is loaded, not started (it waits for session one).

**Measured (panel\logs\usage.jsonl, 20 Nov to 2 Dec; sandbox conversations only, the campaign DM took no real
turn in that time):**
- Every conversation's first turn opened 1 or 2 files (Read), never a pack.
- A start is about 112K tokens (30 Nov) and costs about $0.32 to $0.47 at API prices, nearly all of it writing
  the base to the cache. It grew from 88K (20 Nov, guide 132 KB) as the guide grew.
- About 16K of it is shared between conversations (Claude Code's own instructions and built-in tools); the
  Foundry tools are deferred (ToolSearch), so the tool list is NOT the big part (settles the open question in
  [[dm-usage-next-cuts]]).
- dm-kit/CLAUDE.md is 204 KB, my ESTIMATE about 70K tokens (about 2.9 characters a token, from how the start
  grew with the guide), so about 60% of a start. Biggest sections: Running the table 20 KB, Scene Maker 19 KB,
  Rules 17 KB, Party size and hirelings 11 KB, DM Helper eyes 9 KB, DM Helper dice 9 KB, YouTube music 8 KB.
- Campaign start reading: campaign-log.md 6 KB, campaign-arc.md 16 KB.

**The one real leak, fixed here:** a new conversation's first prompt lists up to 40 card names, newest changed
first, and any card is handed over when a prompt names its NPC. A load's cards (`adventure: <slug>`, `met:
false`) were in both, so a big load (Enemy in Shadows, loader Build 2, same day) would fill the list and push
the party's own contacts off it. Now `npc_cards.Recall.block(..., in_play=)` leaves out an unmet card whose
adventure still waits to be started (`out_of_play`); `adventures.in_play` is every adventure but a waiting one,
and a waiting pack counts while the table is on a map it prepared (its notes are handed there too); a finished
adventure's cards stay (decision 13); bridge `_npc_block` passes `adventures_in_play(mode)`, the fight desk's
recall too; the sandbox holds nothing back; token looks and "People you've met" unchanged. Guide ("NPC cards")
and npcs/README.md say so. PC live check: `node dm-kit/build-test/npc-cards/in-play.mjs` (reads only, prints
counts, never a name). With no state copy at all every pack counts as waiting, as for the scene notes.

**GUIDE LOOK-UPS, DECIDED, brief READY (spec #89, `project-files/briefs/guide-lookups.md`, c896aa7). Don't
re-ask any of it.** Dustin 2026-12-03 (ET): 5:02 AM card "Move rare sections to look-ups" (replaces his
2026-11-19 "no" to slimming the guide, [[roadmap-answers]]); 5:11 AM "recc" to all six questions; 5:11 AM "what
about more targetted lookups".
1. Moves: how-to needed less than once in most hours of play (session start and end, recaps, hirelings and
   wages, making papers, lights, music, travel-map handling, map maker extras, rare helper actions, premium
   modules list), about 57 KB of 204 KB.
2. Never moves: Rule Zero, how the DM talks, every rule of the game, rolls, fights, NPCs, whispers, the
   campaign's section.
3. Code brings a look-up at the moment wherever it can tell; the DM opens the rest from a list in the guide.
4. Proof: about twelve sandbox situations, run once on the new guide.
5. A cloud test fails when the guide passes 150 KB.
6. Queue: NEXT after adventure loader Build 2.
7. Targeted (MY READING of his words, told to him, not confirmed): short parts (a file of 3 KB at most per
   moment, `dm-kit/guide/<subject>/`, `parts.json`), three kinds: tied to an event (rides on the event's line),
   tied to a tool (the helper's answer carries it), opened by the DM from the list.
Two builds (my choice, told to him): Build 1 parts + list + events (guide, bridge); Build 2 helper answers
(dm-helper.js, scene-maker.js), a guessed 15 to 20 KB more. The fight and roll desks' cut lines do not move.
Cost rule behind it: text the DM opens itself costs an extra request and then stays in the conversation, so
only what most conversations never need moves, as short as the moment allows, brought by code where it can.

Related: [[dm-usage]], [[dm-usage-next-cuts]], [[adventure-loader-build]], [[build-queue]]

**Status: the card fix is LIVE, PC step PASSED 2026-12-03 (tested at 11992ba, holding 832c06a):** game off, sync
green, deploy clean, bridge restarted (new pid answers, both conversations answer), 993 panel tests OK on the
PC, in-play.mjs all checks passed (5 of 6 cards out of play: Night of Blood waits), test-cards.mjs 10 PASS.
Made in this Fable thread as a quick fix. Loader Build 2's thread was told.
