---
name: campaign-memory-design
description: Map "Make the DM's memory last a long campaign" (GitHub #3): Dustin's scope answers, ticket state, what is built and not, the 100-session test thread
metadata:
  type: project
---

Thread "Make the DM's memory last a long campaign" (Dustin ran `/wayfinder` 2026-11-19, picked idea 2 of four).

**Dustin's answers 2026-11-19 ("recommended" to all seven; don't re-ask):** map ends in a build brief
`project-files/briefs/campaign-memory.md`; design for 100+ sessions; memory = what happened, people, places,
promises/debts, rulings and made-up facts, GM-only plan, what players can look up, AND the long night; OUT:
rule-instruction size and usage cost; one campaign at a time, old one archived and searchable; PC may run more only
if it fits beside Foundry and Gemma; check = made-up 100-session record in the sandbox + 20-question quiz (answer
from records or say "don't know", never invent; start-of-session reading as small at 100 as at 5).

**Map = GitHub issue #3**, sub-issues #4-#18. Research #4-#7 closed (`project-files/research/campaign-memory/`).
#8 (start-of-session reading) closed, nine answers in [[campaign-memory-reading]]. #13 closed (fresh conversations
build). #10 answered by world cards #114 ([[world-cards-design]]). Glossary: repo `CONTEXT.md`.

**State read 2026-12-26 (thread "Test the DM's memory over 100 sessions"):**
- The three old gaps are FIXED, all by #76 on 11-27 (don't list them as open again): recap numbering (N = newest
  recap title + 1), old closed accounts (`accounts {op: "list", closed: true, search: "..."}`), finished clocks
  (`offstage list` counts settled ones; `all: true` prints all).
- #8's decisions were NEVER BUILT: `guide/session/start.md` still has the DM read `campaign-log.md` and
  `campaign-arc.md` whole, and `records.md` still says "under ~300 lines by condensing old sessions" with nowhere for
  the full text to go. No code counts the reading, no active list, no `sessions\` folder.
- Already there for old facts: NPC and world cards by name, words and meaning; scene summaries one file a night
  (`scenes\<night>.md`); recaps; the guide's "never not-in-my-notes while the card is unread".
- Still open on GitHub: #9, #11, #12, #14, #15, #16, #17, #18. This thread asked Dustin one round of nine questions
  covering #17, #9, #11, #12, with #14, #15, #16, #18 "not now": he answered "recc" to all 12-26 11:07 PM ET.
  The answers, the brief and the builds' state are in [[memory-test-design]].
- The sandbox DM runs no campaign routine (SANDBOX.md "No plot and no routine"): a campaign-shaped test there must
  ask for the routine, or use the rehearsal's way ([[campaign-rehearsal-build]]).

Related: [[local-model-design]], [[table-extras-design]], [[workflow-rules-and-skills]]
