---
name: dm-in-chat-build
description: Build state of issue #25 (DM in normal chat + what players see) - Build 3 on main; PC steps 1-3 each failed one check (unseen watchman twice, then a stranger's real name as the story box speaker); fix a5bfdb9 pushed 2026-11-21 ~20:40 UTC, fourth PC step running; Builds 1 and 2 not started
metadata:
  type: project
  modified: 2026-11-21T20:03:36.234Z
---

Thread "start issue 25" (Dustin, 2026-11-21). Design and answers: [[dm-in-chat-design]] (don't re-ask). Rule: builds follow the mattpocock implement skill's steps ([[workflow-rules-and-skills]]).

**Build 3 (what players see): on main since 2026-11-21 11:20 UTC (463aade, 14e6346).** PC step 1 (19:40 UTC) 25 of 27: the sandbox DM described a watchman the In view block listed as out of view; test 3d read `_stats.createdTime` (v14 tokens lack it; now `flags.world.sceneMaker.placed`). Fix 2afebed (+ bb95ad7 `--reload-table`): SET_SCENE/JOINED/guide say who is in sight comes from the lines above the hidden line; presence `pc` = a login's sandbox copy (party.js `playsNameOf`, was "Riki (Riki)"); a joiner's catch-up carries that PC's walls-only block (scene.table_views pcs). PC step 2: only the watchman ("a watchman's lantern swings" past a wall). Fix fbfab64: line is `- Hidden from <PC> (yours alone): ...`, kept like a real name; a noise told without who makes it. PC step 3: watchman PASS; one FAIL: the DM tagged the stranger `{Jost/m}` before he was met, and the story box/log show a tag's name as the speaker. **Fix a5bfdb9:** `npc_cards.shown(text, beats, cards)` turns a tag naming an unmet card (name, alias, a capitalised name word, unless a met card shares it) into its `seen_as` (else "Stranger") in the shown text and beat speakers; beat `say` keeps the tag, so the voice is the same once met. Bridge `shown_beats()` runs it on every DM reply and whisper. Guide "NPC voices": the tag is the name the table reads. Checks: panel 371, node 295.
- `inview.js` (pure, `tools/test/inview.test.mjs`): the DM's `[In view of <PC>, from Foundry (...)]` block and the `/look` card. `view.js` reads the map (sender's screen via token.isVisible, else walls only via DMHelperWatch.clearSight); `look.js` = `/look`; `watch.js` posts `views` (every PC, walls only) and `pc` on presence.
- `dm-kit/panel/scene.py` + `bridge.py`: per-DM `scene_due` mark, cleared by a story reply to a prompt that asked. Late joiner (600 s away rule) gets the JOINED catch-up on the next turn. bridge.log: "scene due", "table lines", "in view", "scene set".
- PC test: `node dm-kit/build-test/dm-in-chat/test-in-view.mjs` (code only), `--dm` (four sandbox DM turns, a second login joining late), `--reload-table` (reloads the Gamemaster window: Dustin's word 2026-11-21, "you need to press f5"), `--cleanup`.
- On the PC the bridge and the hidden Claude login stopped by themselves on 2026-11-21 (no log line); the RC session restarted both. /look shows "Someone" for a token whose name players can't read: intended.

**Handover:** the GM screen thread ("Show the GM screen beside the map") is next on the PC after this PC step: message it when done. The Haiku thread's #32 rebases onto Build 3.

**Next:** Build 1 (story in Foundry chat, voice per listener), then Build 2 (typing in chat, strip), each with its own PC step.
