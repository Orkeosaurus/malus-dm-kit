---
name: magi-build
description: MAGI names #112 Build 1 as built (Check Malus MAGI row, usage report names, glossary): state, readings, PC step
---

Thread "Build MAGI names Build 1" (2026-12-16, ran on Opus 5.5, not Fable: told him). Design: [[magi-design]].

**Pushed to main 8de5062 (12-16 ~06:50 UTC); PC step OWED, waits for Dustin's yes** (PC tests one at a time; nemesis
#98 B1 also waits for his yes). Cloud checks green: panel 1478, node 1689, timeline, adventure. A cloud run of
`check_malus.main(["--once","--no-voice"])` into /tmp drew the page and check-last.json as meant.

**What it does:** `check_malus.py` `board(res)`: the page's first row "MAGI" (magi_row) plus "<mind>: <row name>"
titles from one table `MAGI_ROWS` (local=Melchior 1; hand, gate, rules, rolls, fight=Balthasar 2; claude=Casper 3).
`write(res, ...)` renders the board; `check-last.json` keeps the plain rows (no MAGI row, no names) because the DM
reads it at a session's start and tells the table a red row (start.md step 2). The MAGI board artifact reads
check-last.json's fail rows by plain name: still works. `summary_line` skips the magi row.
`usage_report.py`: `MINDS` (sonnet=Casper 3, haiku=Balthasar 2), a "MAGI:" line per mode, "By mind" at the end,
the Melchior no-usage line, "Outside the MAGI: practice"; a line with no model (no call made) is no mind's, except a
DM turn (Sonnet, as price_of). `cost()` unchanged (build-test scripts import it).

**Readings (mine, in the brief's "Build 1 as built"):** stand-in shown only when table_hand.standin_due's switches
are on (read from hand-config/local-config, never written), the bridge is up and the hand row isn't in trouble; a
sign-in warning leaves Casper ready; with the bridge down Balthasar and Casper are off.

**PC step to run:** sync-to-repo pull/deploy as docs/agents/pc-step.md; Check Malus once with the DM up (`python
dm-kit\panel\check_malus.py --once --no-voice`), read logs\check-report.html: MAGI row first, MELCHIOR 1 off
(Balthasar standing in) while KoboldCpp is gone, BALTHASAR 2 and CASPER 3 ready; check-last.json has no "magi" and
no mind names; `python dm-kit\panel\usage_report.py` on the real usage.jsonl prints the MAGI and By mind lines.
No Foundry or world change, no DM turn, no bridge restart needed (Check Malus and the report are not the bridge).

Build 2 (bridge writes magi.json) waits on his word; not started.
