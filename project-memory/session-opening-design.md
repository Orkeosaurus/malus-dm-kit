---
name: session-opening-design
description: Design "a spoken Previously... at the start of each session" (thread "Add a 'previously on' session recap", 2026-11-20) - what already exists, the six questions asked, brief path, state
metadata:
  type: project
  modified: 2026-11-20T10:28:07.801Z
---

Thread "Add a 'previously on' session recap" (design, Fable, 2026-11-20). The coordinator offered Dustin five ideas; he said "work on 1 and 2" (1 = session recap, this thread; 2 = handouts, thread "Give players handouts from the DM", brief `handouts.md`).

**Fact found first: both ideas were ALREADY BUILT.** Session recaps (table extras, 2026-11-18: an in-world broadsheet or chronicle page in Journal > Recaps, popped open at the next session's start) and player handouts (`dm-kit/handouts/README.md`). Dustin was told. No real session has been played yet, so no recap has ever been written in play. Before offering Dustin a "new" idea, check `project-files/roadmap.md` "Done" and the DM guide: see [[table-extras-design]].

**What is really missing:** nothing is spoken. So the design is "the session opening": at the end of a night the DM also writes a short text into the recap file (`"previously"`, 60 to 90 words); at the next session's start, when the session-start ready check closes, CODE shows a title card and the narrator reads it, with no DM turn; an optional opening theme from Dustin's music plays under it.

**STATE: six questions asked 2026-11-20 about 5:30 AM ET, answers PENDING** (recommended answers in brackets): (1) add the spoken "Previously..." [yes, 60-90 words]; (2) code plays it at the ready check with a title card, no DM turn [yes]; (3) the recap page stops popping open at session start, a line names it instead [yes; changes table extras Q1's "opens for everyone"]; (4) the DM stops asking a player to retell, asks one named player one question then sets the scene; the go-round stays for 3+ week gaps [yes]; (5) an opening theme slot, silent until he names a track [yes]; (6) post the recap outside Foundry, e.g. Discord [not in this build]. When he answers, write them here as DECIDED and set the brief to READY.

**Settled without asking (earlier decisions):** the Sonnet DM writes it in the same file and step as the recap page (recaps stay the DM's, [[haiku-small-jobs-design]] round 1 answer 4; no local-model text for players, [[local-model-design]] L4); recap secrecy rules and Rule Zero apply; no tutorial opening; sandbox can test it.

**Brief:** `project-files/briefs/session-opening.md` (DRAFT until he answers). New `panel/opening.py`, `malus-narrator/opening.js`, a top-level `opening` entry in `music-library.json`; edits `bridge.py` (`_ready_events`), `ready.py`, `score.js`, `dm-kit/CLAUDE.md` ("Session recaps", step 7 of "Before each session"), `procedures/where-we-stand.md`. Rides along: the recap numbering fix (N = newest recap's number + 1), a gap listed in [[campaign-memory-design]]. No GitHub issue yet (opened when READY).

**Joins:** agreed with the handouts thread 2026-11-20: it owns every other handout field and the "Player handouts" section; this brief owns `previously`, "Session recaps" and step 7; `handouts.js` and `_list_handouts` are not touched here. Meets [[dm-in-chat-design]] (Build 3's scene mark is not cleared by the opening; Build 1's voice queue replaces the hold on the DM's first reply) and [[dm-usage-cut-design]] (a refresh never plays the opening). Suggested queue place: after dm-in-chat Build 3.

**Later idea, not asked for:** the DM closing the books by itself when the table empties without a goodbye (with issue #18).
