---
name: dm-usage-cut-design
description: Dustin's twelve decisions (2026-11-20) on cutting the AI DM's usage: self-refreshing conversation, fights by code, Haiku fights and clerk help; three briefs ready, not built
metadata:
  type: project
  modified: 2026-11-20T09:28:54.099Z
---

Thread "Cut the DM's usage with fresh conversations" (Fable design, 2026-11-20). Dustin: "thats a lot of money", "yes have it refresh the chat", then "could haiku have more responsibilities", "split the difference between haiku and sonnet", "maybe haiku could manage damage", "i mean combat".

**DECIDED: Dustin answered "recc" to all twelve questions on 2026-11-20, 4:45 AM ET. The answers below are his decisions: don't re-ask.** The three briefs are READY TO BUILD (Opus, in order, each PC-tested before the next). Build 1 (fresh conversations) BUILT and pushed 2026-11-20, PC step next: [[fresh-conversations-build]]. Builds 2 and 3 not built.

Decisions:
1. Refresh by size, measured by code: ~90K tokens of growth (a setting).
2. Only at a seam (break, fight end, scene change, time passing, two quiet minutes); never in a fight, huddle, open roll or whisper exchange.
3. No seam: at double the line, the next gap after a reply; never in a fight.
4. Carry-over: the outgoing DM updates records and writes a handover note; code adds the last ten exchanges and tonight's whispers word for word; the fresh DM re-reads and is told the night carries on (no recap, Fortune reset, session zero).
5. The table notices nothing; one GM-only panel line.
6. Same rule in sandbox and campaign.
7. Code does fight sums through the WFRP4e system, applied once (replaces his 2026-11-15 "DM applies all damage"; ends double damage).
8. Haiku tells fights in its own short conversation; Sonnet gives a brief, gets a report.
9. Sandbox first; campaign fights stay Sonnet until he has played a Haiku fight and said yes.
10. Haiku hands back on parley, prisoner, newcomer, chase, PC death or Fate; PC-vs-PC fights are Sonnet's.
11. Foundry chat questions go to the Haiku clerk first (rules plus how-to, answered in chat); the panel stays with the DM; the clerk never touches Foundry.
12. Three builds in order: refresh with token counts, fights by code, Haiku fights and clerk help.

Rides along in build 1: campaign nudges must not fire while the table is in the sandbox. Decision 11's door (chat or /ooc) waits for the design "Make the DM narrate clearly in normal chat" (dm-in-chat.md); NPC `> Move:` lines belong to "Give NPCs a state and real movement". All three designs touch bridge.py and panel.js: builds one at a time.

Briefs: `project-files/briefs/dm-fresh-conversations.md`, `fights-by-code.md`, `haiku-fights-and-help.md`. Build 1 answers GitHub issue #13.

Prices per million: Sonnet 5.5 $2 in, $10 out, $0.10 cache read; Haiku 5.5 $0.10 / $0.50 up to a 100K prompt, five times that beyond. Estimate: four-hour night ~$55 without refresh, ~$23 with.

Related: [[dm-usage]], [[campaign-memory-design]], [[campaign-memory-reading]]

**GitHub issues (2026-11-21):** build 1 fresh conversations #31, build 2 fights by code #32, build 3 Haiku fights and help #33. Queue order: [[build-queue]].
