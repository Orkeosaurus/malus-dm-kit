---
name: dm-in-chat-build
description: Build state of issue #25 (DM in normal chat + what players see) - Build 3 on main; PC steps 1 and 2 each failed only on the DM narrating an unseen watchman; fix 3 fbfab64 ("Hidden from <PC> (yours alone)") pushed 2026-11-21 ~20:15 UTC, third PC step owed; Builds 1 and 2 not started
metadata:
  type: project
  modified: 2026-11-21T19:51:53.989Z
---

Thread "start issue 25" (Dustin, 2026-11-21). Design and answers: [[dm-in-chat-design]] (don't re-ask). Rule: builds follow the mattpocock implement skill's steps ([[workflow-rules-and-skills]]).

**Build 3 (what players see): on main since 2026-11-21 11:20 UTC (463aade, 14e6346). First PC step, 19:40 UTC: code checks all PASS; `--dm` 25 of 27.** Real fault: the sandbox DM described a watchman the In view block listed as out of view (in the opening, the catch-up whisper and a later reply). Test fault: 3d read `_stats.createdTime`, which v14 tokens lack (the Scene Maker's `flags.world.sceneMaker.placed` showed the token 2.8 s before the words). **Fix 2afebed** (+ bb95ad7 `--reload-table`): block line now `- Unseen by <PC> (a sound at most): ...`; guide "Scenes" and eyes-on-the-table, SET_SCENE and JOINED say who is in sight comes from the lines above it (`where`/`status` list every token); the presence `pc` names a login's sandbox copy (party.js `playsNameOf`; before, Riki came through as "Riki (Riki)"); a joiner's catch-up carries that PC's own walls-only block (scene.table_views pcs, matched by first name). Checks: panel 367, node 295. **Second PC step (2afebed), 19:50 UTC:** everything passed (3d, the joiner's own view, "Lambert (Riki)") but the watchman: the DM wrote "past a wall, a watchman's lantern swings" and the catch-up "you can hear a watchman's lantern". **Fix fbfab64:** the line is `- Hidden from <PC> (yours alone): ...`; guide: kept like a stranger's real name, no sight, light or word of them, a noise told without who makes it.
- `inview.js` (pure, `tools/test/inview.test.mjs`): the DM's `[In view of <PC>, from Foundry (...)]` block and the `/look` card. `view.js` reads the map (sender's screen via token.isVisible, else walls only via DMHelperWatch.clearSight); `look.js` = `/look`; `panel.js send()` adds `sight`, `direct()` turns it into `view`; `watch.js` posts `views` (every PC, walls only) and `pc` on presence.
- `dm-kit/panel/scene.py` + `bridge.py`: per-DM `scene_due` mark ("[Set the scene first: <why>...]"), cleared by a story reply to a prompt that asked. Late joiner (600 s away rule) gets the JOINED catch-up line on the next turn. bridge.log lines: "scene due", "table lines", "in view", "scene set".
- PC test: `node dm-kit/build-test/dm-in-chat/test-in-view.mjs` (code only), `--dm` (New session for the sandbox, four DM turns, a second player login joining late), `--reload-table` (reloads the Gamemaster window from the Claude login: Dustin's word 2026-11-21, away, "you need to press f5"), `--cleanup`.
- On the PC both the bridge and the hidden Claude login stopped by themselves between 11:43 and 19:30 UTC on 2026-11-21 (no log line); the RC session restarted both. /look shows "Someone" for a token whose name players can't read (the test's pedlar): intended.

**Handover:** the GM screen thread ("Show the GM screen beside the map") is next on the PC after this PC step: message it when done. The Haiku thread's #32 rebases onto Build 3. Foundry waits on Dustin.

**Next:** Build 1 (story in Foundry chat, voice per listener), then Build 2 (typing in chat, strip), each with its own PC step.
