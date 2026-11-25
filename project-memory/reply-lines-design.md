---
name: reply-lines-design
description: Do lines (2026-11-23) - the DM's small Foundry changes written as lines in its reply and carried out by code; Dustin's six answers ("recc", DECIDED); brief briefs/do-lines.md, spec #56; Build 1 built and pushed 2026-11-25 (18ccb31), see do-lines-build
metadata:
  type: project
  modified: 2026-11-23T09:37:27.460Z
---

Thread "Cut DM usage with changes by code" (Fable design, 2026-11-23). Dustin after [[pure-code-survey]]:
"ok get started on that". Brief `project-files/briefs/do-lines.md` (main 68354ae), spec issue #56.
Build 1 BUILT and PUSHED 2026-11-25 at 18ccb31 on Dustin's "okay fine build it" ([[do-lines-build]]).

**DECIDED: "recc" to all six on 2026-11-23, 4:29 AM ET. Don't re-ask:**
1. What moves to code first: Conditions, hide/show a token already on the map, doors, lights,
   Fortune/Corruption/XP on a sheet, the party ledger, watches, music cues, title cards, a token's name
   when the party learns it. Maps, placing people, moving time and every look-up stay tool calls.
2. A failed change: the DM gets a silent turn straight away to put it right.
3. Code refuses what his rules forbid: never moves or hides a player's token, never deletes, never
   lowers Wounds outside the fight rules.
4. NPC cards, handouts, campaign-log notes: a SECOND build; the DM jots a note in its reply, code files
   it, the DM tidies the cards at its hourly update.
5. Code hands the DM the table's state (status) at session start, after a refresh and on a new map, in
   Build 1: the small form of "status in the prompt" (so that offer is answered in this form).
6. On in sandbox and campaign alike once its Foundry test has passed, one switch to turn it off.

**Estimate told to him:** 5 to 10% of DM usage for Build 1, a guess; Build 1's PC step counts first
(usage.jsonl tools and macros per turn) and that count replaces it: tell him the real figure then.

**Readings I chose (mine; tell him if asked):** `> Do: <form>` lines, a registry `dm-kit/hand/do.json`
that goes a little past his list (captions, weather effects, the scene's sound, wage ledger, travel
pins); run through the chore queue by hand.js (`do.js`); a failed line's turn kind is `fix`, rides on
the next prompt when one is queued, never loops; the fight desk writes lines too; `pass` stays a call.
He asked if it affects map making: no. Explain things to him in plain words.

Related: [[usage-ideas-2026-11-23]], [[dm-usage-next-cuts]], [[rolls-nudges-alerts-haiku-design]], [[build-queue]]
