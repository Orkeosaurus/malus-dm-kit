---
name: magi-build
description: MAGI names #112 Build 1 as built (Check Malus MAGI row, usage report names, glossary): state, readings, PC step
---

Thread "Build MAGI names Build 1" (2026-12-16, ran on Opus 5.5, not Fable: told him). Design: [[magi-design]].

**LIVE, PC step PASSED 12-16 ~08:55Z at a05d9c3** (build 8de5062, test script a05d9c3; after Dustin's "go ahead"
08:13Z, once nemesis #98 B2 freed the PC). PC free from ~08:55Z 12-16. #112 stays OPEN: Build 2 waits on his word.
Rerun: `node dm-kit/build-test/magi-names/test-magi.mjs` (allow-listed; needs the bridge up; runs Check Malus once
with no voice and the usage report, changes nothing). Seen on the PC: "MELCHIOR 1 off: Balthasar standing in ·
BALTHASAR 2 ready · CASPER 3 ready." (KoboldCpp gone); panel tests 1490 OK.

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

**Seen in the PC step, not this build's (told him, not filed):** Check Malus's own table-hand ping shows in the usage
report as one campaign Haiku call; the Action log row says "Not written for 22 minutes ago"; the Do lines row's
detail is cut mid-quote; newest world backup was 56 h old.

Build 2 (bridge writes magi.json) waits on his word; not started.
