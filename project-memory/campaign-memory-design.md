---
name: campaign-memory-design
description: Wayfinder map "Make the DM's memory last a long campaign" (GitHub #3, 2026-11-19): Dustin's scope answers, ticket state, code gaps found
metadata:
  type: project
  modified: 2026-11-20T01:52:59.860Z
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
after each session) added from the research. #8 (start-of-session reading) CLOSED 2026-11-19, nine answers in [[campaign-memory-reading]]. **Frontier: #9 story per session, #10 cards beyond NPCs, #12 plan and prep across adventures, #13 the squeeze mid-session.** Work one per sitting with `/wayfinder` on #3, on Fable (rule 1). Blocking = `Blocked by:` line.
Type labels `wayfinder:research`/`grilling` don't exist (cloud can't make labels); tickets carry a `Type:` line.
Glossary: repo `CONTEXT.md`.

**Code gaps the research found:** FIXED and PC-passed 2026-11-20: the 8-hour resume rule now runs before every
prompt (92bceb0; restart a running bridge with `node dm-kit/build-test/resume-rule/restart-bridge.mjs`); NPC card
hand-over matches possessives, names cards past 3, lists newest names first (7c4677f). By design, not a gap: the card
summary leaves out Secrets and promises (the DM reads the full card); that question sits with #10/#11. Wider
compaction design stays with #13. NOT fixed: recap numbering after the log is condensed; closed accounts unlistable
after 30 game days; finished offstage clocks never removed.

Related: [[local-model-design]], [[table-extras-design]], [[workflow-rules-and-skills]]

#13 is answered in substance by brief `dm-fresh-conversations.md` (2026-11-20, see [[dm-usage-cut-design]]): handover note, last ten exchanges word for word, a squeeze or a lost conversation gets the same start. The issue itself is still open on GitHub.
