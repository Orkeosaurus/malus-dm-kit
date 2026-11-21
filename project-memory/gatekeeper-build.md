---
name: gatekeeper-build
description: Haiku gatekeeper (#35) BUILT in the cloud 2026-11-21 on branch claude/project-thread-q7wob5, stacked on #25 Build 3 and #32; not on main, PC step owed; the readings I chose
metadata:
  type: project
  modified: 2026-11-21T11:07:12.499Z
---

Thread "start work on all the haiku issues" (Dustin, 2026-11-21). Brief `project-files/briefs/haiku-gatekeeper.md`,
design [[haiku-small-jobs-design]]. All tests pass in the cloud (422 Python, 313 node).

**Where it is:** commits d32cc77 + c0cf3ce (+ review fixes) on `claude/project-thread-q7wob5`, on top of #32
(c75cf4b) on top of #25 Build 3 (3f2a007, e53bc5d, branch claude/project-thread-dsqwt8). Order to main:
#25 B3 (its PC step), then #32 (its PC step), then this, each pushed just before its PC step.

**What it is:** `dm-kit/panel/gate.py` (rules, prompt, verdict, code checks, one warm stream-json Haiku, fresh one
every 40 verdicts or 30K tokens, 4 s or error = DM), bridge `say()` routes kinds player and chat (never rolls,
whispers, huddles, breaks); HELP and DO go to hand.js as chores `post` / `request` ("Table help" posts, flagged
world.malusDM kind help); CLERK to the rules clerk with public answers; TALK held. Digest event kind `help`.
`hand-config.json` `"gate": {"tutorial": "on", "campaign": "watch", "owners": []}`. Log `panel\logs\gate.log`
(JSON lines), `gate_report.py`, Check Malus line "Gatekeeper". Part B's pieces built here: `rules-clerk/how-to.md`,
clerk answers exactly `FOR THE DM` for non-rules (private asker gets a friendly line).

**Readings I chose (tell Dustin if asked; not his decisions):**
- Music from a login that isn't the table's own gets a HELP line saying why and where their own volume slider is.
- "Dustin's logins" = GM logins + players of the PC played from the GM window (hand.js reports, rechecks) + ids
  in gate.owners.
- The "DM asked you by name" straight-through rule skips lines that are themselves questions.
- Gate verdicts share the table hand's 150 calls an hour.
- PC test check 7 uses a runtime switch `POST /gate {mode, set, seconds}`, so no campaign turns are played.

**PC step:** `node dm-kit/build-test/gate/test-gate.mjs` (runs `tests/run_gate_cases.py` for check 1; ~80
verdicts, 7 sandbox DM turns, ~15 min). Then Dustin plays a sandbox sitting and reads `gate_report.py`; the
campaign switch goes to `on` only on his word.

Related: [[fights-by-code-build]], [[dm-in-chat-build]], [[build-queue]], [[pc-step]]
