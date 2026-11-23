---
name: gatekeeper-build
description: Haiku gatekeeper (#35) PASSED its PC step at 0836150 (2026-11-23), live, issue closed; ON IN THE CAMPAIGN since 1991b8a (Dustin, 2026-11-23); lessons from the first failed run
metadata:
  type: project
  modified: 2026-11-23T09:15:55.775Z
---

Thread "start work on all the haiku issues" (Dustin, 2026-11-21). Brief `project-files/briefs/haiku-gatekeeper.md`,
design [[haiku-small-jobs-design]].

**CAMPAIGN SWITCH ON (Dustin, 2026-11-23 09:14 UTC, decision card "On now"), pushed 1991b8a:** after a ten-line
sandbox sitting (`node dm-kit/build-test/gate/sitting.mjs`, a495177): 9 of 10 as expected, verdicts 0.77-1.12 s,
the miss ("can i dodge a crossbow bolt?") went to the DM, who answered it. hand-config.json read on each use (no
bridge restart). Read `python panel\gate_report.py` after his next real night.

**Where it is:** on main since 2026-11-23 ~03:10 UTC (80496d2). First PC step FAILED 4 checks; fix 0836150
PASSED every check 2026-11-23 ~05:55 UTC (case median 829 ms, Table help 2.0 s, GM "next song" really skipped),
live, #35 closed. 20c5ea2: per-verdict api_ms (Claude Code's duration_api_ms is cumulative). Lessons (in the brief's "First PC step" section):
- Dustin's Gamemaster window runs in the background: its timers may run once a minute. Anything there that must be
  quick has to wake on network or socket events (hand.js now long-polls GET /chores?wait=25&who=<page>).
- A Python or node test started from the PC step's Claude Code session inherits CLAUDECODE / CLAUDE_CODE_*: its
  Haiku ran ~3 s a verdict against the bridge's ~1 s. table_hand.child_env strips them for every Haiku call.
- prompts.log is off (watch-config debug_log_prompts false): read the DM's prompts from its transcript
  (~/.claude/projects/*Malus-DM, lib.mjs isDMProject; the clone's folder also matches a loose /Malus-DM/).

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
- The asked-by-name rule skips questions (reviewer: a departure from the brief's wording; kept, Dustin's call if he asks).
- Review fixes (a9ca876): the gate has its own 150-an-hour cap (`gate.per_hour`); a failed or untaken Table help
  chore gives the line to the DM; straight lines never wait; chat the gate can't sort uses the question-mark rule.

**PC step:** `node dm-kit/build-test/gate/test-gate.mjs` (runs `tests/run_gate_cases.py` for check 1; ~80
verdicts, 7 sandbox DM turns, ~15 min). Then Dustin plays a sandbox sitting and reads `gate_report.py`; the
campaign switch goes to `on` only on his word.

Related: [[fights-by-code-build]], [[dm-in-chat-build]], [[build-queue]], [[pc-step]]
