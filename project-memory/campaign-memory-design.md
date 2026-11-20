---
name: campaign-memory-design
description: Wayfinder map "Make the DM's memory last a long campaign" (GitHub #3, 2026-11-19): Dustin's scope answers, ticket state, code gaps found
metadata:
  type: project
  modified: 2026-11-20T01:52:43.987Z
---

Thread "Make the DM's memory last a long campaign" (Dustin ran `/wayfinder`, picked idea 2 of four; not taken up:
keep the DM lean, easy campaign switch, cut usage per session).

**Dustin's answers 2026-11-19 ("recommended" to all seven; don't re-ask):** map ends in a build brief
`project-files/briefs/campaign-memory.md`, built later in its own thread; design for 100+ sessions; memory = what
happened, people, places, promises/debts, rulings and made-up facts, GM-only plan, what players can look up, AND the
long night (compaction); OUT: rule-instruction size and usage cost (except where memory changes them); one campaign
at a time, old one archived and searchable; PC may run more (e.g. small search model) only if it fits beside Foundry
and Gemma without slowing play; check = made-up 100-session record in the sandbox + 20-question quiz (answer from
records or say "don't know", never invent; start-of-session reading as small at 100 as at 5).

**Map = GitHub issue #3**, sub-issues #4-#18; the map body holds Destination, Notes, Decisions so far, fog, out of
scope. Research #4-#7 DONE and closed (findings in `project-files/research/campaign-memory/`). #18 (checking pass
after each session) added from the research. **Frontier: #8 start-of-session reading, #9 story per session, #10
cards beyond NPCs.** 2026-11-20 01:53 UTC Dustin said "go": a Fable thread for #8 was asked of the coordinator. Work one per sitting with `/wayfinder` on #3, on Fable (rule 1). Blocking = `Blocked by:` line.
Type labels `wayfinder:research`/`grilling` don't exist (cloud can't make labels); tickets carry a `Type:` line.
Glossary: repo `CONTEXT.md`.

**Code gaps found (in the map's Notes):** FIXED 2026-11-19 (thread "Fix the DM carrying one conversation across
nights", 92bceb0, on main via PR #19 merged by Dustin 00:36 UTC 11-20): bridge.py `DM.fresh_if_stale()` applies the
8-hour rule at the top of every say() too (archive + fresh state + end the old claude process; campaign and sandbox).
A running bridge needs a restart to run new bridge.py code: `node dm-kit/build-test/resume-rule/restart-bridge.mjs`
(same python and path, refuses mid-turn); PC step PASSED 2026-11-20 00:46 UTC, bridge restarted on the new code. Ticket #13 (one conversation per night, handover,
noticing compaction) still open. NPC cards FIXED 2026-11-20 (thread "Fix NPC cards going missing for the DM", 7c4677f, PC check
passed 00:48 UTC with the bridge restart, pid 44100): possessives and single-quoted names match; past 3 summaries
the other named cards come as one "Also named here" line with paths (cap 10); first-prompt names newest-changed
first (file time), cap 40, then a Grep pointer. PC check: `node dm-kit/build-test/npc-cards/test-cards.mjs`. Secrets,
promises, "At the table" not in the summary is BY DESIGN (DM reads the full card); left to map #10/#11.
NOT fixed: recap numbering breaks once the log is condensed; closed accounts unlistable after 30 game days; finished
offstage clocks never removed.

Related: [[local-model-design]], [[table-extras-design]], [[workflow-rules-and-skills]]
