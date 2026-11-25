---
name: gather-table-build
description: Gather the table #57 build: PASSED on the PC 2026-11-25 at c3f5aef (all test-gather checks), live; count fix c45ae30; sandbox count at most 58 of 444 lines saved
metadata:
  type: project
  modified: 2026-11-25T02:38:35.056Z
---

Thread "Build the gather table" (Opus), from Dustin's "work on something" 2026-11-25 01:45 UTC and the queue
([[build-queue]]: #57 after #52). Design and Dustin's six answers: [[gather-table-design]]; brief
`project-files/briefs/gather-table.md` ("Readings the build chose", "What the count found").

**PASSED and LIVE 2026-11-25.** On main: 70b7aac (the build), c3f5aef (code review fixes), c45ae30 (the count
in the brief; count-lines.mjs compares real paths, because on the PC dm-kit\ is a junction and the plain
spelling printed nothing). PC step at c3f5aef: sync green, deploy clean, reload-gm PASS (so the GM window's
sound waited for one click afterwards), bridge restarted, 594 unit tests OK, `test-gather.mjs` checks 1-7 all
passed (10 model turns). Rule Zero read of the replies: no breach (check 5's "in his hand" was the closest).
PC re-run after c45ae30 (11-25): the plain spelling prints both tables (sandbox now 457 lines, 64 saved at 15 s,
because test-gather's own run added a conversation; campaign unchanged). The sync committed the test's sandbox
files (6743a63).

**The count (step 0):** sandbox 444 players' lines, 68 within 15 s of another player's; gathering saves at most
18 / 39 / 58 turns at 5 / 10 / 15 s. Campaign 101 lines, none within 15 s (mostly one-player nights). The real
figure comes from a night with Sable or Riki: `gather.log`, "lines per DM turn" in `usage_report.py`.

Files: `dm-kit/panel/gather.py` (pure: the hold, Typing, riders, merged prompt), `gather-config.json` (15 s,
grace 0.8, fresh 6, merge on, 8 lines), `bridge.py` (POST /typing, GET/POST /gather, /state "waiting", worker
`_work` -> `_take_group` -> `_together_turn` or `_one`; usage.jsonl `lines`, `held_ms`), `refresh.py`,
`usage_report.py`, `check_malus.py` ("Gather" line), `malus-narrator/typing.js`, `panel.js`, `hand.js`,
dm-kit/CLAUDE.md (lines that came together: one reply, every PC by name; up to ~200 words; rolls in order).
Tests: `test_gather.py`, `tools/test/typing.test.mjs`; PC test `dm-kit/build-test/gather/` (count-lines.mjs,
test-gather.mjs with `--only N`, `--no-new`).

**Choices made in the build (not Dustin's; change only with reason):** a line in the gatekeeper counts as typing
until it comes out (30 s cap); a GM login counts at the table only once it types (10 min); riders step over a
whisper only; the typer sees "waiting for you"; chat box: plain, /ic, /ooc, /emote, /me count; a sent line sends
no "off"; POST /gather set {fight: true} is the test's fight.

Next in the queue: #56 do-lines, then #54 Haiku rolls.
