---
name: fresh-conversations-build
description: Build 1 of the DM usage cut (2026-11-20): the bridge refreshes the DM's conversation itself, token log, report, PC test scripts; state and what is owed
metadata:
  type: project
  modified: 2026-11-21T10:36:39.201Z
---

Thread "Build the DM's fresh conversations" (Opus, 2026-11-20), brief `project-files/briefs/dm-fresh-conversations.md` (build 1 of 3; decisions in [[dm-usage-cut-design]], all "recc", don't re-ask).

**State: PC step PASSED 2026-11-21 (all five checks, c3b98ea and 6bbb9b3); LIVE. Owed: one real night with `python panel\usage_report.py` (#31 stays open for it).** Pushed to main 2026-11-20.

What is where:
- `dm-kit/panel/refresh.py` (pure: when, seams, blocks, prompts, exchanges), `usage.py` (TurnMeter: real counts from the stream-json, tools and macros per turn), `usage_report.py` (a night 06:00-06:00, API-equivalent dollars as a yardstick), `refresh-config.json` (grow 90K, hard 180K, keep 10, timeout 180 s, 2 failures stop the night).
- `bridge.py`: turn kinds `handover` and `startup` (never shown or spoken), `GET /refresh?mode=` (status), `POST /refresh {mode, keep?}`; note `panel\handover\campaign.md` / `sandbox\handover.md` (git-ignored), copies and records in `panel\logs` (`handover-*.md`, `refresh-*.json`, `usage.jsonl`).
- `watch.js` posts mode, combat and worldTime. Until the table's GM window is reloaded (F5), the DM's own `> Combat: start/end` stand in for the fight block.
- Choices made in the build (not in the brief): refresh also waits while a ready check is open, and while the table is on the other mode's scene unless asked; `POST /refresh` takes `keep` for the quiz.

PC step 2026-11-20: sync, deploy, unit tests, bridge restart PASSED; quiz played its 14 scripted turns, then the handover hit the account's usage limit at 08:12 ET (failure path held: conversation untouched). Rerun owed (queue on the PC: region travel, then Gemma, then this, then "Stop PC leaks"): sync, restart the bridge (c7902b9: no refresh of a stale conversation or a stopped table), full `quiz.mjs` (the 08:12 sandbox conversation is past the 8-hour rule, so `--again` no longer fits), then `test-fresh.mjs --reload`. A GM window loaded before a watch.js push must be F5'd (else the bridge hears no table state).
2026-11-21 rerun PASSED (RC cse_011nMT7tYXMAM2H5Zge8cfD4): quiz 12/12 right, 0 "not in my notes", refresh 104K->91K tokens, 18/18 usage lines match transcripts; fight holds refresh; failed handover harmless. Check 5 had skipped (table started on sandbox, campaign empty): 6bbb9b3 makes `test-fresh.mjs --only nudge` move the table to "GM Screen (player side)" and arm the sandbox quiet timer with a stand-in presence event; PASSED. #13 closed, map #3 updated.
PC step as first planned: restart the bridge (`node dm-kit/build-test/resume-rule/restart-bridge.mjs`), F5 in Dustin's GM window if open, then `node dm-kit/build-test/fresh-conversation/quiz.mjs` (~18 sandbox turns), then `test-fresh.mjs` (fight, failed handover, nudge; ~15 min). Then one real night with `python panel\usage_report.py`.

The usage.jsonl line format is shared with the Haiku thread ("hand:quiet", "gate" kinds, `model` field): [[haiku-small-jobs-design]].

**GitHub issue #31 (2026-11-21)** tracks this build; open only for the real-night report. #13 CLOSED 2026-11-21 (answered by #31).
