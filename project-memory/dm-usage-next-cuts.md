---
name: dm-usage-next-cuts
description: Where the DM's usage still goes (usage.jsonl 16-23 Nov 2026, read on the PC) and the next cuts offered to Dustin 2026-11-23; not designed, not decided
metadata:
  type: project
  modified: 2026-11-23T09:04:44.284Z
---

Read on the PC 2026-11-23 (usage.jsonl, 16-23 Nov, mostly sandbox test turns), after Dustin asked
"what other things can we cheapen" and "i went from 5 to 14 percent of my 5 hour thing pretty quickly
was it you?" (it was: the #33 thread, its PC session and ten test-desk.mjs runs, each ~15 Sonnet DM
turns, ~50 Haiku desk turns, two Sonnet judge calls).

**Facts:**
- The DM's Sonnet player turns are 61% of all tokens; each request re-reads ~90-100K before a word.
- The DM carries 147 foundry-mcp tools in every request. The fight desk's start was 75,572 tokens with
  148 tools and 22,677 with its 9 (desk-start.mjs), so the DM's tool list is most of its base.
- CORRECTION (same night): the DM's transcripts show 28 ToolSearch calls, so its Claude Code defers some
  tools; how much of its ~91K base the tool list is stays unmeasured ("halve" may be too high; Dustin told).
  Since 16 Nov: 622 prompts, ~800 tool calls; execute-macro 315 (DM Helper status 91, Scene Maker where 24),
  Read 101, Edit 76, Grep 24, Write 16, Glob 15; get-character 31, update-token 30, toggle-token-condition
  21, wfrp4e-update-actor 18, update-document 18, move-token 15; about 30 of 147 Foundry tools used.
- 186 player turns took 312 requests (~1.7 a turn); most extras are tool calls such as DM Helper status.
- Outside fights every engine/roll result wakes the Sonnet DM: 52 roll turns at ~166K each, 14% of all.
  12 quiet turns and some alert turns too.
- Handover turns ~580K each but rare (7); context reached 234K before one trimmed it to 94K.
- Already cheap: rules clerk (Haiku), gatekeeper (~6K a verdict), scribe (local Gemma).

**Offered to Dustin (2026-11-23, 09:05 UTC), not decided:** (1) show the DM only the Foundry tools
its guide uses, as for the desk (estimate: about half of every DM turn; measure first with two short
Sonnet calls, as desk-start.mjs did); (2) status straight into the DM's prompt; (3) roll results,
quiet nudges, alerts on Haiku. Also: campaign gate on and campaign fight desk are his switches.
Guide slimming was off the table then; Dustin changed that 2026-12-03 ([[dm-start-reading]]). Design work: a Fable design thread.
**Dustin, 2026-11-23 09:02 UTC: "roll results quiet nud[g]es and alerts on haiku sound good"** (a yes to
designing (3); asked the coordinator for a design thread). (1) and (2) not answered yet.

**Test cost (told Dustin 2026-11-23, a practice, no build):** a test-desk.mjs run was ~2-3M tokens. After a
fix re-run only the checks it touched (`--only N`), and start the run from a fresh sandbox conversation
(the sandbox DM was at ~160K, so each test turn re-read ~200K). Also offered: refresh sooner (it reached 234K).

**More offered 2026-11-23 09:16 UTC ("any more ideas?"), not decided:** fresh threads and PC sessions for new work
(long ones re-read their history every turn); the fight desk in the campaign after his sandbox fight; Haiku for the
simpler test judges. Campaign gate switched ON the same night ([[gatekeeper-build]]).

Related: [[dm-usage]], [[dm-usage-cut-design]], [[fight-desk-build]], [[gatekeeper-build]]
