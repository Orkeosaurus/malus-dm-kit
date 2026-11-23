---
name: fight-desk-build
description: Haiku fight desk (#33) ON MAIN at 20c5ea2 (2026-11-23), PC step running (test-desk.mjs); the readings I chose
metadata:
  type: project
  modified: 2026-11-21T12:18:47.503Z
---

Thread "start work on all the haiku issues" (Dustin, 2026-11-21). Brief `project-files/briefs/haiku-fights-and-help.md`
(its "Build notes" list every reading), design [[dm-usage-cut-design]] (decisions 8-11, "recc", don't re-ask).

**Where it is:** ON MAIN since 2026-11-23 ~05:58 UTC (b51e621, a52f38e, 255324c, then 20c5ea2), pushed after #35
passed; PC step `test-desk.mjs` asked at once. After it passes: tell the session-opening thread its PC step may run.
Tests 485 Python, 344 node.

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

**PC step:** `node dm-kit/build-test/fight-desk/test-desk.mjs` (about 45 min: ~50 Haiku turns, ~15 Sonnet turns, two
Sonnet judge calls; sandbox only). Then Dustin plays a sandbox fight on Haiku.

Related: [[gatekeeper-build]], [[fights-by-code-build]], [[build-queue]], [[pc-step]]
