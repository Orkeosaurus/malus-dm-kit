---
name: world-cards-build
description: World cards #114 Build 1: what was built, the branch, the PC test script and what its PC step must do
---

Thread "Build world cards Build 1" (2026-12-19, ran on Opus 5.5, not Fable: told him). Brief
`project-files/briefs/world-cards.md`, design [[world-cards-design]].

**State 12-19 ~18:40Z: CODED, NOT ON MAIN, NOT PC-TESTED.** Branch `claude/project-thread-x4zqux`, commits ce3b658
(build) + 45d8f18 (review fixes), rebased on main 85ae649 = guide room B3 (1,678 panel + 1,918 node tests green;
guide 125,835 bytes, cap 134,000 left alone as the guide-room brief puts raising it out of scope; that thread told).
PC test: Dustin's card "Yes, in its turn" 18:05Z, right AFTER mounts #111 B3's PC step (its thread asked to say when
the PC is free); after mine, tell "Build practice players Build 4" (its PC test is next, ~1 h, needs the GM window).
Merge to main only when its PC step can follow at once (a game file push goes live in 15 min).

**What it is:** `dm-kit/panel/world_cards.py` (cards, Recall, scene file, SceneWatch). Folders `world\`, `scenes\`
(campaign) and `sandbox\world\`, `sandbox\scenes\`; sandbox start cards in `sandbox\start\world\` (The Old Toll Inn,
The toll rights). Blocks `[world <slug>]` and `[note scene]` (notes.py). Bridge: `_world_block` on every non-desk
prompt, place people via NPC recall `brought`, reminder from `scene_watch.due`, `_tonight` + `last_night` on first
prompts, fresh start carries tonight's summaries (6 KB) + cards the kept exchanges name; handover heading now "This
scene so far". Scribe: summaries head its pass (4,000 chars), transcript only after the last one, covered passes skip
the model, rollup from summaries. Check Malus "World cards" row; usage report counts. Switch: `world_cards` in
watch-config (default on). Guide +1 line (Records row), parts records/world-cards.md and scenes.md.

**Review fixes (45d8f18):** a reminder "pays the scene before" only in the reply to it; a new night/session owes
nothing; a place brought by name brings its people; travel place only on the map the drop came in on; a new session
past midnight keeps yesterday's file if it had a summary in the last 6 h.

**PC step:** restart the bridge, then `node dm-kit/build-test/world-cards/test-world-cards.mjs` (about 13 real
sandbox DM turns + up to 15 min waiting for the scribe stand-in); `--peek-only` runs checks 0-2 with no DM turn
(passed in the cloud against a stand-in bridge). Seeds eight wc-* cards, moves them aside to panel\logs at the end.
