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
- #167 FIXED 12-30 (a788123): a night begun before midnight whose FIRST scene summary is filed after midnight had every summary
  read 24 h early (`world_cards.read_scenes` added a day only when the clock went back). Now a heading past midnight carries its
  day, `## 1. 00:20 +1d` (the format is Dustin's "recc" of 12-30); a heading without one reads as before. The scribe's notes
  headings carry the same mark (`### 00:05 to 00:20 +1d`); its side only failed when the night's notes file was begun again after
  midnight. Also touches `scribe.py`, `world_cards.py`, `dm-kit/scenes/README.md`. PC test: `world-cards/test-world-cards.mjs`.
At a788123 the branch is green in the cloud: 2,400 Python, 2,917 node tests.

**Dustin's "recc" 12-30 02:01 AM ET (coordinator's items 9 to 11, don't re-ask):** #167's heading format as above; #165's forgotten
note STAYS UNFILED and the DM is told (as coded); go for this branch's PC tests and the first hunt's, at the END of the PC line (the
coordinator keeps the order; the first hunt's thread was told).

**LIVE 12-30, PC step run 8:28 to about 9:10 AM ET** (main a16b36f = the four fixes rebased; PC commit 7465f71; bridge restarted
8:29:41 AM ET). PASSED: sync green, deploy clean, GM window reloaded, 2,507 panel unit tests on the PC's Python, `test-cards.mjs`,
`test-private-whispers.mjs` (with the fresh-browser player), `test-nemesis.mjs` (BUILD "nemesis 2026-12-28 B2"). NOT shown live:
no test leaves a `[/whisper]` or a block unclosed or files a summary past midnight, so #164, #165, #167 rest on their unit tests.
Failed checks, none in the fixes' code, filed as **#192** (needs-triage): world cards test, the inn scene's reminder did not ride on
the prompt after the map change (maybe spent on a Rule Zero "write it again" prompt: `SceneWatch.due()` gives it to the next prompt
composed; not settled, the bridge logs no seams); notes test, the DM once wrote a new card with Write, not a `[card]` block; and two
slips of the notes test itself, fixed in 99cbe0f, not yet run again (turn count included `rulezero` usage lines; `- none` counted
as a note). The remote branch now equals main; nothing waits on it.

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
