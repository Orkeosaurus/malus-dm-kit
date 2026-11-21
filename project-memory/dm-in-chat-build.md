---
name: dm-in-chat-build
description: Build state of issue #25 (DM in normal chat + what players see) - Build 3 ON MAIN 2026-11-21 (463aade, 14e6346; mirror 838818f), PC step running from 11:20 UTC; Builds 1 and 2 not started
metadata:
  type: project
  modified: 2026-11-21T11:12:36.808Z
---

Thread "start issue 25" (Dustin, 2026-11-21). Design and answers: [[dm-in-chat-design]] (don't re-ask). Rule: builds follow the mattpocock implement skill's steps ([[workflow-rules-and-skills]]).

**Build 3 (what players see): written, code-reviewed, pushed to main 2026-11-21 ~11:20 UTC as 463aade + 14e6346 (on 804894c); PC step started then (Remote Control session in the clone).** Cloud checks passed on that base: panel 366, timeline OK, node 295.
- `inview.js` (pure, `tools/test/inview.test.mjs`): the DM's `[In view of <PC>, from Foundry (...)]` block and the `/look` card. `view.js` reads the map (sender's screen via token.isVisible, else walls only via DMHelperWatch.clearSight); `look.js` = `/look`; `panel.js send()` adds `sight`, `direct()` turns it into `view`; `watch.js` posts `views` (every PC, walls only) and `pc` on presence.
- `dm-kit/panel/scene.py` + `bridge.py`: per-DM `scene_due` mark ("[Set the scene first: <why>...]") set at bridge start when the conversation has no DM reply yet, New session, sandbox reset, a new night (RESUME_HOURS), a scene change to a non-GM-screen map, and "Combat started" (with every PC's block); cleared by a delivered reply with a non-"> " line. Late joiner (600 s away rule) gets the JOINED catch-up line on the next turn. bridge.log lines: "scene due", "table lines", "in view", "scene set".
- Guide: dm-kit/CLAUDE.md "Scenes", "Your voice", "No dead air", "Places on the fly", "NPC cards", "DM Helper: eyes on the table"; SANDBOX.md "The opening" (must stay under 8 KB: test_sandbox).
- PC step test: `node dm-kit/build-test/dm-in-chat/test-in-view.mjs` (code only, one headless player login), `--dm` (New session for the sandbox, then four DM turns from the player's panel, a second player login joining late: `--joiner`), `--cleanup`. The review's fixes: only a reply to a prompt that asked clears the mark (or the rest of a reply that opened the map); watch.js posts `sceneAt` at once on a switch; back to the same map after the GM screen is not asked again; /look has no place labels, no DM door labels, "Someone" for an unreadable name; inview.js BLOCK_MAX 1000.

**Handover:** #34 went to main first and PASSED (Dustin's "go", 07:58 UTC); Build 3 is on top of it. The repo sync thread handed the PC over at 11:08 UTC. The Haiku thread ("start work on all the haiku issues") was told Build 3 is on main; its #32 (fights by code) rebases onto Build 3 and goes after. When this PC step is done, message the GM screen thread ("Show the GM screen beside the map"), next in the queue file. Foundry waits on Dustin.

**Next:** Build 1 (story in Foundry chat, voice per listener), then Build 2 (typing in chat, strip), each with its own PC step.
