---
name: haiku-small-jobs-design
description: Design "Haiku does the DM's small jobs, then a gatekeeper" (Dustin, 2026-11-20) - what he approved and refused, both rounds DECIDED (nine answers), two briefs READY and NOT built, playtest facts, joins
metadata:
  type: project
  modified: 2026-11-20T09:59:44.008Z
---

Thread "Give Haiku the DM's small jobs and gatekeeping" (design, Fable, 2026-11-20). Extends [[dm-usage-cut-design]].

**Dustin's words (2026-11-20, about 4:50 AM ET):** "i dont know about scene descriptions but go ahead with small jobs. then do gatekeeper"; "go ahead with haiku being the notetaker if gemma is offline".
**Approved:** small jobs, then the gatekeeper, then Haiku as note-taker only when Gemma is offline. **Not approved (don't build, don't re-offer unasked):** Haiku writing scene descriptions (he is unsure), short briefs.

**Round 1 DECIDED: Dustin answered "recc" to all four on 2026-11-20, 5:03 AM ET. Don't re-ask:** (1) quiet table: Haiku decides whether a push would help, the DM writes it, Haiku never writes story; (2) music mood: after each DM reply Haiku names the cue from the score's list, code plays it (fight, arrival, Corruption music stay automatic; his word wins); (3) token names: the same read spots a stranger becoming known and calls the token-art `meet`; Haiku sees only what the whole table was told; (4) note-taker: when Gemma is off Haiku stands in for the SCRIBE (running notes and story-so-far, same files) and hands back when Gemma is up; the campaign log, NPC cards, recaps and handover note stay the DM's (asked outright; "recc").

**Round 2 (gatekeeper) DECIDED: "recc" to all five, 5:04 AM ET. Don't re-ask:** (1) sort every typed line by what it is, not by its door: story to the DM, how-to and rules to Haiku, table requests done by code, chatter held; (2) unsure = the DM, a character's line is never left unanswered, "DM" in a line always reaches the DM, plain speech and action skip the gate; (3) Haiku acts alone only on music (skip, louder, quieter, a kind, stop; shared music only on Dustin's logins) and reads a player's own purse, Wounds or Fortune back; (4) Haiku is the gate, not Gemma (Gemma keeps the notes); (5) on in the sandbox when built, watch-only in the campaign until he has played with it and said yes.

**Briefs:** `project-files/briefs/haiku-small-jobs.md` (BUILT 2026-11-21 as "the table hand", commit d197954 on branch claude/project-thread-q7wob5, not on main; PC step `node dm-kit/build-test/table-hand/test-hand.mjs` owed): "the table hand", one-shot Haiku calls, no tools, one-line answers from a fixed menu, public text only (so it cannot leak a secret), unsure or failed = today's behaviour. Also, no model: module posts ("Today's Weather") never wake the DM. `haiku-gatekeeper.md` (READY TO BUILD, build 5, NOT built): a warm Haiku process, replaces the routing of part B of haiku-fights-and-help.md.

**Facts found (PC logs read 2026-11-20):** 11 of 13 logged quiet nudges woke the DM to answer `> (quiet)`; ten weather posts on 2026-11-19 each cost a DM turn; a one-shot `claude -p` Haiku call takes at least 5 s (the clerk's refusal, rules.log), so the gatekeeper needs a warm process, the small jobs do not; about 37 of the playtest's 96 player lines were table business typed in the in-character panel (music, how-to, rules, ownership), so a gate must sort by what a line IS, not by its door. My estimate, told to him: small jobs save about 3% of a night, the gatekeeper is the large one.

**Joins (2026-11-20):** asked "Build the DM's fresh conversations" to log tool calls by name in usage.jsonl; told "Get Gemma loading reliably during games" that `local_model.Engine` (ready, state, reason) is the one truth for "Gemma is down" and the stand-in starts after about 3 minutes not ready (rare since fa97b14: a short card now starts Gemma on the processor). Told the chat design thread how the gate meets its doors. Build order asked of the coordinator: usage builds 1-3, token art and the Gemma fix, then small jobs (build 4), then the gatekeeper (build 5).

Related: [[dm-usage]], [[dm-in-chat-design]], [[local-model-design]], [[music-fit-design]], [[token-art-known-design]]

**GitHub issues (2026-11-21):** small jobs #34, gatekeeper #35. Queue order: [[build-queue]].
