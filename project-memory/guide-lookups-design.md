---
name: guide-lookups-design
description: Guide look-ups (spec #89, brief READY 2026-12-03): Dustin's decisions to move the DM guide's rarely needed sections into targeted look-ups, two builds, next after loader Build 2
metadata:
  type: project
---

Thread "Stop the DM reading irrelevant adventures" (design, Fable), 2026-12-03.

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

Measurements and the thread's first half: [[dm-start-reading]]. Related: [[dm-usage]], [[build-queue]]

Thread closed on Dustin's "ok" 2026-12-03 5:19 AM ET, after he was told all six answers stand with the targeted design. The build is the coordinator's to start after loader Build 2 and after the thread tightening the never-act-for-a-PC rules has left the guide.
