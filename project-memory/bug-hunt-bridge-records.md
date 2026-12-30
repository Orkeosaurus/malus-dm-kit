---
name: bug-hunt-bridge-records
description: Second cloud bug hunt (12-28), bridge and records code: issues #164-#167, the unmerged branch, what was checked
metadata:
  type: project
---

Thread "Hunt bugs in the bridge and records code" (Fable), outage item 8 ([[outage-work-plan]]), same method as [[bug-hunt-dec28]].
The PC had no power, so nothing here is PC-tested and **no game file went to main**.

**Branch `claude/project-thread-4udw59`** (from main 022ab83) holds the fixes, one commit an issue. Owed once the PC is back:
`git pull --rebase origin main`, push to main, restart the bridge, then the PC test each issue names. Ask Dustin before merging:
the fixes change what the live game does. It touches `bridge.py`, `bridge_fight.py`, `roll_desk.py`, `notes.py`, `npc_cards.py`,
`nemesis.js` (BUILD "nemesis 2026-12-28 B2"), `nemesis-engine.js`.

**Issues filed:**
- #164 FIXED (6429851): two `[whisper]` blocks in one reply and the first `[/whisper]` forgotten: the first player got the second
  player's secret, the second got nothing. A block now also ends where the next `[whisper` opens (`bridge.WHISPER_BLOCK`,
  `roll_desk.WHISPER`). PC test: `private-whispers/test-private-whispers.mjs`.
- #165 FIXED (232f980): two `[note]`/`[card]`/`[world]` blocks and the first close forgotten: the second was filed inside the first,
  "ok", DM not told. `notes.take` now ends the unclosed block at the next block opening on its own line; it stays UNFILED and the DM
  hears "no [/note] closed it" (as an open block at a reply's end always did); the next block is filed. Left for his word: file the
  forgotten block up to the next one instead. PC test: `do-lines/test-notes.mjs`.
- #166 FIXED (dec0032): the sandbox DM's NPC card block said `Card: npcs\<slug>.md` and "NPC cards on file (npcs\)", the campaign's
  folder its rules forbid. `npc_cards.Recall/summary/names_line` take `rel`; the bridge passes `NPC_REL[mode]`. Same slip in nemesis
  `get`, `forget` and the to-do line. Campaign text unchanged. PC test: `npc-cards/test-cards.mjs`, `nemesis/test-nemesis.mjs`.
- #167 NOT FIXED (needs-triage): a night begun before midnight whose FIRST scene summary is filed after midnight has every summary
  read 24 h early (`world_cards.read_scenes` adds a day only when the clock goes back). Cost: the scribe's notes pass reads the whole
  night each time, a fresh conversation's block is larger, a new session that night starts a new scene file. Needs a heading format
  choice (suggested `## 1. 00:20 +1d`); `scribe.bullets_after` has the mirror fault.
At dec0032 the branch is green in the cloud: 2,395 Python, 2,917 node tests.

**Read and found right (don't read again):** `notes.py` filing (append_under, entry, find_card, set_meta, card_lines); `npc_cards.py`
parse, match, says, shown, Recall.block; `refresh.py`, `bridge_refresh.py`, `bridge_records.py`, `bridge_do.py`, `bridge_prompt.py`,
`bridge_say.py`, `bridge_reader.py`, `bridge_turns.py`, `reading.py`, `world_cards.py` (bar #167), `scribe.py` (bar #167);
`world-engine.js` (dates, plan, walk, days, history, ask); `handouts.take_lines` on the guide's lines (a line with words after the
id is refused and the DM is told, by design).

**Seen, not proven, not filed:** `fresh_if_stale` (the 8-hour rule) does not drop a fight desk, end an opening, reset the alert
scheduler or force the scribe as `new_session` does; `[whisper Miri And Lambert]` with a capital "And" is one name (the split has no
ignore-case, `handouts.split_names` has). **Not read:** `bridge_routes.py`, `bridge_eyes.py`, `bridge_gate.py`, `bridge_rolls.py`,
`bridge_handouts.py`, `bridge_tastes.py`, `bridge_sandbox.py`, `bridge_vote.py`, `bridge_nudges.py`, `bridge_opening.py`,
`tools/timeline/*.py`, `world.js`.

**How it went:** the first hunt's patterns again. New here: (4) where a block has an opening and a closing tag, write two in one
reply and forget the first close; (5) where a mode has its own folder, read what that mode's DM is actually handed.

Related: [[bug-hunt-dec28]], [[build-queue]]
