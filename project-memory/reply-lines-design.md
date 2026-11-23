---
name: reply-lines-design
description: Design started 2026-11-23 - the DM's small Foundry changes written as lines in its reply and carried out by code (idea 1 of pure-code-survey); round 1 of six questions ASKED, not answered; no brief yet
metadata:
  type: project
  modified: 2026-11-23T09:29:08.403Z
---

Thread "Cut DM usage with changes by code" (Fable design, 2026-11-23). Dustin after the survey
([[pure-code-survey]]): "ok get started on that" (idea 1). He asked whether it affects map making (no:
open, make, cast stay tool calls) and wanted it in simple terms: explain to him plainly, no jargon.

**Round 1 ASKED 2026-11-23 4:29 AM ET, NOT answered yet (recommended answers in brackets):**
1. What moves first [Conditions, hide/show a token already there, doors, lights, Fortune/Corruption/XP,
   the party ledger, watches, music cues, title cards, `meet`; maps, placing people, moving time and
   look-ups stay tool calls].
2. A failed change [a silent DM turn at once to put it right; other choice: wait for the next reply].
3. Code refuses what his rules forbid [yes: never moves or hides a PC's token, never deletes, never
   lowers Wounds outside the fight rules].
4. NPC cards, handouts, campaign-log notes as blocks [a second build; the DM tidies cards at the
   hourly update].
5. Code hands the DM the table's state at set moments [yes, Build 1: session start, after a refresh, a
   new map; the small form of the "status in the prompt" idea].
6. Where it is on [sandbox and campaign alike after the PC step, one off switch].

**Code facts found (mine, for the brief):**
- A tool round is one more request re-reading the conversation; lines cost none. Existing lines:
  `> Table:` cut by the bridge (watch.take_table_lines), `> Combat:` (combat.js), `> Attack:`/`> Damage:`
  (fight.js), blocks `[whisper]` and `[fight brief]` cut by the bridge.
- The bridge cannot run a macro. Its route into Foundry is the chore queue: `Chores` in table_hand.py,
  `GET /chores?wait=25` long-polled by hand.js on the table GM's window, `runChore`, `POST /chores-done`.
  New line kinds can be chores; failures can ride back in the DM Helper's block or as a quiet turn.
- `pass` stays a call (its clock, wage and due lines are needed in the same reply). `move-token` is
  #24's (`> Move:`). The DM guide is 141 KB: keep the guide's new text short (no guide slimming rule).
- The count of which tool calls are fire-and-forget needs usage.jsonl ("tools", "macros" per turn) on
  the PC: make it step 0 of the PC step, as #54 does. PC not read on 11-23 (tests running).

**Idea 2 (enemy turns grouped) explained to him, NOT started:** initiative order kept, only enemies in
a row with no PC between; he still rolls each defence himself; code stops and hands back if a target
drops. Design it only on his word.

Related: [[dm-usage-next-cuts]], [[rolls-nudges-alerts-haiku-design]], [[haiku-small-jobs-design]], [[build-queue]]
