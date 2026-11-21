---
name: dm-in-chat-build
description: Build state of issue #25 (DM in normal chat + what players see) - Build 3 written, reviewed, rebased onto main on branch claude/project-thread-dsqwt8 (4faf139, 6616f69), NOT on main yet, PC step owed; Builds 1 and 2 not started
metadata:
  type: project
  modified: 2026-11-21T06:43:58.963Z
---

Thread "start issue 25" (Dustin, 2026-11-21). Design and answers: [[dm-in-chat-design]] (don't re-ask). Rule: builds follow the mattpocock implement skill's steps ([[workflow-rules-and-skills]]).

**Build 3 (what players see): WRITTEN and code-reviewed 2026-11-21, commits 4faf139 + 6616f69 on `claude/project-thread-dsqwt8` (rebased onto main 444d5fc, without the Haiku thread's #34), NOT on main, PC step owed.** Cloud checks passed on that base: panel 324, timeline OK, node 277.
- `inview.js` (pure, `tools/test/inview.test.mjs`): the DM's `[In view of <PC>, from Foundry (...)]` block and the `/look` card. `view.js` reads the map (sender's screen via token.isVisible, else walls only via DMHelperWatch.clearSight); `look.js` = `/look`; `panel.js send()` adds `sight`, `direct()` turns it into `view`; `watch.js` posts `views` (every PC, walls only) and `pc` on presence.
- `dm-kit/panel/scene.py` + `bridge.py`: per-DM `scene_due` mark ("[Set the scene first: <why>...]") set at bridge start when the conversation has no DM reply yet, New session, sandbox reset, a new night (RESUME_HOURS), a scene change to a non-GM-screen map, and "Combat started" (with every PC's block); cleared by a delivered reply with a non-"> " line. Late joiner (600 s away rule) gets the JOINED catch-up line on the next turn. bridge.log lines: "scene due", "table lines", "in view", "scene set".
- Guide: dm-kit/CLAUDE.md "Scenes", "Your voice", "No dead air", "Places on the fly", "NPC cards", "DM Helper: eyes on the table"; SANDBOX.md "The opening" (must stay under 8 KB: test_sandbox).
- PC step test: `node dm-kit/build-test/dm-in-chat/test-in-view.mjs` (code only, one headless player login), `--dm` (New session for the sandbox, then four DM turns from the player's panel, a second player login joining late: `--joiner`), `--cleanup`. The review's fixes: only a reply to a prompt that asked clears the mark (or the rest of a reply that opened the map); watch.js posts `sceneAt` at once on a switch; back to the same map after the GM screen is not asked again; /look has no place labels, no DM door labels, "Someone" for an unreadable name; inview.js BLOCK_MAX 1000.

**Handover with the Haiku thread:** CHANGED 2026-11-21 07:58 UTC on Dustin's "go": #34 went to main FIRST and PASSED (main ca5749a; touches bridge.py, chat-kind.js, panel.js chat forward), so Build 3 rebases onto it; #32 (55c5ff6) still goes after Build 3 and rebases onto it (#32 touches bridge.py only in SANDBOX_PROMPT's last sentence, and panel.js parseTests/patchSetup/presetLabel/drawPending/rollTest hook). Tell that thread when Build 3 is on main. PC steps queue through the coordinator: slot order (coordinator, 2026-11-21 07:00 UTC) region travel, Gemma, fresh conversations, repo sync, THIS Build 3, Haiku #34, no-question-marks, GM screen strip; the repo sync thread messages when done; afterwards message thread "Build the Haiku usage cuts". Foundry waits on Dustin.

**Next:** Build 1 (story in Foundry chat, voice per listener), then Build 2 (typing in chat, strip), each with its own PC step.
