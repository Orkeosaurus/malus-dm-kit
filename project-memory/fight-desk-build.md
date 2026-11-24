---
name: fight-desk-build
description: Haiku fight desk (#33) PASSED its PC step on the tenth run 2026-11-23 at 014f45c, issue closed; sandbox only; the readings I chose
metadata:
  type: project
  modified: 2026-11-23T06:30:00.000Z
---

Thread "start work on all the haiku issues" (Dustin, 2026-11-21). Brief `project-files/briefs/haiku-fights-and-help.md`
(its "Build notes" list every reading), design [[dm-usage-cut-design]] (decisions 8-11, "recc", don't re-ask).

**PASSED 2026-11-23 ~09:07 UTC on the tenth run at 014f45c** (test-desk.mjs all checks; start 28,610 tokens; 3.9x
cheaper than the DM alone; runs 5-9 were 2.5x to 5.7x). #33 CLOSED. Each run's failure and fix is noted in the brief.
Sandbox switch `haiku`; campaign `sonnet` until Dustin plays a sandbox fight on it and says yes. Open elsewhere: #52
(late lines from a background GM window; FIXED 2026-11-24, [[hidden-window-clock]]), #53 (PC crit test wording). A run cost ~2-3M tokens of his plan: re-run
only the touched checks (`--only`) after a fix ([[dm-usage-next-cuts]]).

**History:** ON MAIN since 2026-11-23 ~05:58 UTC (b51e621, a52f38e, 255324c, then 20c5ea2), pushed after #35
passed. First PC step (2026-11-23, 20c5ea2) FAILED 7 checks: all three sandbox copies joined each fight (desk
rightly handed back), the desk's start was 80K (shown every MCP tool), late `> Combat:` lines from a background GM
window. Fixes at a189b8d (brief "First PC step" section): desk shown only the foundry-mcp tools its guide names
(`--disallowedTools` from the DM's init tool list), test hides the other copies, settles 70 s around resets; HEAD.md
"never write > Combat: start". Lag itself filed as #52. PC step 2 asked 2026-11-23 ~06:25 UTC (desk-start.mjs first,
then test-desk.mjs). After it passes: tell the session-opening thread (it holds its push and PC step for this).
Tests 497 Python, 352 node.

**What it is:** `dm-kit/panel/fight_desk.py` + bridge: a third Claude Code conversation per mode on the table hand's
Haiku, folder `J:\warhammer fantasy roleplay\Malus Fight` made at bridge start (CLAUDE.md = `dm-kit/fight/HEAD.md` +
guide sections cut by `panel/fight-config.json`; about 7K tokens). Sonnet's `> Combat: start` reply carries a
`[fight brief]` block (cut, never shown); the next message opens the desk; every message goes to it until its
`> Combat: end` (report, then Sonnet's next prompt carries it), a hand-back line `> Fight: to the DM <reason>` (Sonnet
answers the same message), or a failure (error, 6 min, process gone, empty answer, 100K: the fight word for word).
A fight the tracker ended without the desk's line goes back as ended at the next message. Switch: sandbox `haiku`,
campaign `sonnet` until Dustin plays a Haiku fight and says yes. Fight logs `panel\logs\fight-<mode>-<time>.md`
(with the desk's tool calls). `GET /fight`; `POST /fight {mode, set: "sonnet", seconds}` / `{mode, kill: true}`.
Usage report lines `fight:<kind>` and `fight`. Check Malus line "Fight desk".

**Readings I chose (tell Dustin if asked; not his decisions):** the desk calls `status` itself; three extra cut
pieces (Strangers, An NPC that moves, Dead NPCs); a foe who yields is a hand-back; a sandbox test order in a desk
fight is a hand-back (said in the guide's fight brief bullet: SANDBOX.md is at its 8 KB test cap, so no line there);
100K is a failure-style hand-back, 90K a GM note; the PC test's switch can only hold fights with the DM.

**PC step:** `node dm-kit/build-test/fight-desk/desk-start.mjs` (a minute), then `node dm-kit/build-test/fight-desk/test-desk.mjs` (about 55 min: ~50 Haiku turns, ~15 Sonnet turns, two
Sonnet judge calls; sandbox only). Then Dustin plays a sandbox fight on Haiku.

Related: [[gatekeeper-build]], [[fights-by-code-build]], [[build-queue]], [[pc-step]]
