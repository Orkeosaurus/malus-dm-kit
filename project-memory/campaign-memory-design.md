---
name: campaign-memory-design
description: Wayfinder effort "Make the DM's memory last a long campaign" (started 2026-11-19): why, where it stands, the map's home
metadata:
  type: project
  modified: 2026-11-19T11:43:38.798Z
---

**Started 2026-11-19** in thread "Make the DM's memory last a long campaign" (Dustin ran `/wayfinder`, asked
"ideas?", picked idea 2 of four offered). The other three ideas offered, not taken up yet: keep the DM lean
(dm-kit/CLAUDE.md was 110 KB, ~27k tokens, read every turn), make switching campaigns easy, cut usage per session.

**Why it matters:** the session log in campaign-log.md is still empty (session 1 began 12 Brauzeit 2512), so
nothing is lost yet; the question is what breaks by session 50 or 100.

**What exists today (2026-11-19):** DM reads campaign-log.md (kept under ~300 lines by condensing) and
campaign-arc.md in full before each session; NPC cards recalled by name by the bridge (npc_cards.Recall);
scribe (local Gemma) story-so-far rolls to story-archive.md past 2000 words; accounts ledger, offstage clocks,
recaps, action log (grep only). Bridge resumes one Claude Code conversation per session (RESUME_HOURS 8).

**Destination, Dustin 2026-11-19 ("recommended" to all five; don't re-ask):**
1. The map ends in a build brief `project-files/briefs/campaign-memory.md` with nothing left to decide; built later in its own thread.
2. Design for 100+ sessions (an Enemy Within-sized campaign).
3. Memory = what happened, people, places, promises/debts, rulings and made-up facts, the GM-only plan, what players
   can look up (recaps, People you've met, party ledger) AND the long night (conversation squeezed mid-session).
   OUT: size of the DM's rule instructions and usage cost (ideas 1 and 4), except where the memory design changes them.
4. One campaign's memory at a time; on a switch the old one is archived and stays searchable.
5. The check: a made-up 100-session campaign record in the sandbox, 20 quiz questions on early sessions; pass = answers
   from records or says plainly it doesn't know, never invents; start-of-session reading about as small at session 100 as at 5.

**Q7 (Dustin, 2026-11-19, "recommended"):** the PC may run more for memory (e.g. a small local search model beside
Gemma) only if it fits beside Foundry and Gemma without slowing the game. Q6: the 14-ticket list accepted as drafted.

**CHARTED 2026-11-19:** map = GitHub issue #3 "Map: make the DM's memory last a long campaign" (label wayfinder:map).
Tickets #4-#17 are its sub-issues, in order. Research #4 conversation squeeze, #5 record search on the PC, #6 prior art
(AI + human GMs), #7 record growth; findings go to `project-files/research/campaign-memory/<slug>.md` on main (no
research branches). Grilling #8 start-of-session reading + size limit (blocked #4 #7), #9 story per session (#6 #7),
#10 cards beyond NPCs (#6), #11 finding an old fact (#5 #8 #10), #12 GM plan/prep across adventures (#8), #13 long
night/compaction (#4 #8), #14 PC secrets and knowledge (#10), #15 what players look up (#9), #16 local model's job
(#5 #9 #11), #17 the 100-session test campaign (#8-#11). Blocking = `Blocked by:` line in each body.
Labels `wayfinder:research`/`wayfinder:grilling` DON'T EXIST and cloud MCP can't create labels: tickets carry a `Type:`
line; a PC session can `gh label create` them. Glossary started: repo `CONTEXT.md` (campaign memory vs project memory,
start-of-session reading, card, compaction, scribe notes, action log).

**RESEARCH DONE 2026-11-19 (~11:55 UTC; #4-#7 closed, answers as comments, findings files on main):** model holds 1M,
squeezes ~967K, one night ~150-450K (est.); today's caps keep start-of-session records ~14k tokens but LOSE detail
(300-line log ~1 line/session by 100, no archive); SQLite FTS5 already in PC Python, embeddings possible on CPU via
KoboldCpp; prior art: three tiers, keyword recall predictable, rolling summaries drift, checking pass after play.
New ticket #18 "Whether a checking pass after each session keeps the records true" (blocked #9 #10; #16 now also
blocked by #18). Fog "keeping records true" and "when record-keeping happens" graduated into #18.
**Frontier now: #8, #9, #10** (work them with `/wayfinder` on map #3, one per sitting, on Fable per rule 1).
**Code gaps found (listed in the map's Notes; NOT fixed):** bridge checks RESUME_HOURS only at start-up and Start
Malus doesn't restart a running bridge, so one DM conversation can run across nights (bridge.py:254-264,
start-malus.ps1:36-40) — matters before the first real session; npc_cards misses possessives, drops a 4th card,
cuts the name list at 40, never hands over Secrets; recap numbering breaks once the log is condensed; closed
accounts unlistable after 30 game days; finished offstage clocks never removed. Offered Dustin a quick fix; no answer yet.

Related: [[local-model-design]], [[table-extras-design]], [[video-findings-design]], [[dm-alerts-design]]
