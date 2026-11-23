---
name: session-opening-design
description: Design "a spoken Previously... opens each session" (2026-11-20) - Dustin's six answers ("recc", DECIDED), what already existed; spec issue #27, LIVE, PC step PASSED 2026-11-23 at 904cf07 (session-opening-build)
metadata:
  type: project
  modified: 2026-11-22T00:00:00.000Z
---

Thread "Add a 'previously on' session recap" (design, Fable, 2026-11-20). Dustin picked ideas 1 and 2 of five the coordinator offered ("work on 1 and 2"); idea 2 is the thread "Give players handouts from the DM" (brief `handouts.md`).

**Found first: both ideas were ALREADY BUILT** (session recaps, table extras 2026-11-18; player handouts, `dm-kit/handouts/README.md`). Dustin was told. No real session has been played, so no recap has run in play. Check `project-files/roadmap.md` "Done" and the DM guide before offering him a "new" idea. See [[table-extras-design]].

**DECIDED: Dustin answered "recc" to all six on 2026-11-20, 5:34 AM ET. Don't re-ask:**
1. A spoken "Previously...": the DM writes 60 to 90 words into the recap file (`"previously"`) in the same step as the recap page. Not the whole page read aloud.
2. Code plays it, not the DM: when the session-start ready check closes, a title card, then the narrator reads it with the words on screen. No DM turn; the DM's prompt says what was heard.
3. The recap page stops popping open at session start (`"show"` stays false); the opening names it. Replaces table extras Q1's "opens for everyone".
4. The DM stops asking a player to retell: one question to one named player, then the scene. The go-round stays for gaps of 3+ weeks (`procedures/where-we-stand.md`).
5. An opening theme: one piece of his own music under the card and the voice, the same every session; silent until he names a track or gives a link (a cloud thread then adds it to `music-library.json`).
6. Nothing is posted outside the PC (no Discord) in this build; easy to add later if he asks.

**Settled without asking:** the Sonnet DM writes it, no helper model ([[haiku-small-jobs-design]] round 1 answer 4, [[local-model-design]] L4); the recap's secrecy rules and Rule Zero apply; no tutorial opening; the sandbox can test it.

**Brief:** `project-files/briefs/session-opening.md`, spec issue #27. **LIVE: on main, PC step PASSED 2026-11-23 at 904cf07: see [[session-opening-build]].** One small build: new `panel/opening.py` and `malus-narrator/opening.js`, an `opening` entry in `music-library.json`, edits to `bridge.py` (`_ready_events`), `ready.py`, `score.js`, `dm-kit/CLAUDE.md` ("Session recaps", step 7), `procedures/where-we-stand.md`. Rides along: recap numbering (N = newest recap's number + 1), the gap listed in [[campaign-memory-design]].

**Joins:** the handouts thread owns every other handout field; this brief owns `previously`, "Session recaps" and step 7, and leaves `handouts.js` and `_list_handouts` alone. Meets [[dm-in-chat-design]] (Build 3's scene mark is not cleared by the opening; Build 1's voice queue replaces the hold on the DM's first reply). A conversation refresh never plays it ([[dm-usage-cut-design]]). Suggested queue place: after dm-in-chat Build 3; shares `bridge.py` and `dm-kit/CLAUDE.md`.

**Later idea, not asked for:** the DM closing the books by itself when the table empties without a goodbye (with issue #18).
