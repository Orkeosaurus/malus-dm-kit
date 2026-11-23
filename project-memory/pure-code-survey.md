---
name: pure-code-survey
description: Survey 2026-11-23 of every AI call in the kit - which could be pure code, which partly, which must stay AI; ranked list offered to Dustin, nothing decided or designed
metadata:
  type: project
  modified: 2026-11-23T09:22:28.115Z
---

Thread "Find AI features that could be pure code" (Fable, research only, 2026-11-23). Dustin: "are there any
features that could be switched to pure code instead of ai". Read from the repo and [[dm-usage-next-cuts]]; the
PC was NOT read (tests were running), so shares are arithmetic on the 16-23 Nov figures, not a fresh count.

**Main finding:** the helpers that could most easily be code (quiet check, music mood, gate, rules clerk) are
Haiku and already cost next to nothing. The usage is the Sonnet DM, and inside it the mechanical part is the
tool call: every tool round is one more request that re-reads the whole conversation. 186 player turns took 312
requests, so about 40% of player-turn requests (roughly a quarter of all tokens, my arithmetic) are tool rounds.

**Offered, ranked (NOT decided, NOT designed; each would need a Fable design and a count on the PC first):**
1. Foundry changes and record writes as lines or blocks in the DM's reply that code carries out afterwards,
   as `> Combat:`, `> Attack:`, `[whisper]` and `[fight brief]` already work: conditions, hide/reveal, doors,
   Fortune/Corruption, accounts, watches, pass time, score cues, title card; NPC card and handout files as
   blocks. Guess 5 to 10% of DM usage on top of status-on-prompt (already offered, its "before" half).
   Of ~800 tool calls: status 91 + where 24; Edit 76 + Write 16; ~100 plain Foundry updates.
2. NPC turns in a fight batched: today every `> Attack:` result is its own DM turn (fight.js tellDM, kind
   roll). A run of NPC turns written in one reply and answered with one combined result would cut fight
   turns for Sonnet campaign fights and for the Haiku desk. Not counted.
3. The refresh: the handover turn was ~580K each (7 in the week, ~6% by my arithmetic). Code could file the
   note from the DM's reply, paste the records and status into the start-up prompt, and leave record updates
   to the fresh, smaller conversation. Touches his decision 4 in [[dm-usage-cut-design]]: his word needed.
4. Session-start chores by code (Fortune back to Fate, Foundry check, check-last.json, status): ~1% a night.
5. Tests: scripted DM replies for checks that test plumbing, code checks instead of a Sonnet judge where a
   pattern decides. Not a game feature, but ten test-desk runs were most of the week's usage.
6. Small, save under 1% together: ready check "still waiting" line by code (a Sonnet turn today, ready.py
   NUDGE), quiet check by rule, music mood by cue words, table requests by keyword, `/rules <Condition>`
   straight from the GM screen panels file, `met: true` set on the card by code when `meet` runs.

**Must stay AI:** story and scene setting (Sonnet; no Haiku scene descriptions without his OK), NPC speech,
rulings, whispers, when to roll and what is at stake, the fight brief, recaps, campaign log, NPC card text,
the handover note's content, session zero, any hand-back.

**Already code or already designed (not re-offered):** fights by code #32, gate #35, fight desk #33, rolls and
nudges #54, NPC movement #24 (`> Move:`), token placement #2, lights #51, session opening #27, weather posts.

Related: [[dm-usage]], [[dm-usage-next-cuts]], [[rolls-nudges-alerts-haiku-design]], [[fights-by-code-build]]
