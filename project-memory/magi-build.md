---
name: magi-build
description: MAGI names #112 Build 1 as built (Check Malus MAGI row, usage report names, glossary): state, readings, PC step
---

Thread "Build MAGI names Build 1" (2026-12-16, ran on Opus 5.5, not Fable: told him). Design: [[magi-design]].

**LIVE, PC step PASSED 12-16 ~08:55Z at a05d9c3** (build 8de5062, test script a05d9c3; after Dustin's "go ahead"
08:13Z, once nemesis #98 B2 freed the PC). PC free from ~08:55Z 12-16. Build 2: at the end.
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

**Slips fix (Dustin 12-17 "fix the slips"): LIVE, PC step PASSED 12-19 ~22:15Z at 5444ba2** (main c59c061; run in its
turn on his yes after the group fight test; test-magi.mjs all passed incl. 5c; panel tests 1699 OK on the PC). PC
handed to the spotlight reminder thread at ~22:15Z (told: bridge pid 31672 runs code older than bridge.py until
restarted). Not seen live, unit-tested only: the Action log warn wording and the Do row's "..." cut. usage_report.py
puts hand:test (Check Malus's ping) on its own "Check Malus"
line, not campaign (still Balthasar's, in the total); check_malus.py Action log "Last written N ago, although the
Gamemaster is on", Gamemaster row "it last checked in N ago", Do lines row cut at a word with "..." (`clip`).
PC test = rerun `node dm-kit/build-test/magi-names/test-magi.mjs` (new check 5c). Panel tests 1497 OK in the cloud.

**Build 2 (the bridge writes `panel\logs\magi.json`), 12-23, thread "Build the MAGI board's live feed" (Opus 5.6), on his
"swarm it" 09:27Z:** LIVE, PASSED 12-23 ~19:37Z, first PC run (main 28ff36fa, tested at 54dc2add; his card "Yes, in its
turn"); #112 CLOSED; PC free from ~19:38Z, fight desk #130 thread told. Code: `magi.py` (words, verdicts, file; pure),
`bridge_magi.py` (looks twice a second); the brief's "Build 2 as built" has every reading.
- Rerun: `node dm-kit/build-test/magi-feed/test-magi-feed.mjs` (1 min on 12-23, two sandbox rolls; a FAIL inside its INFO
  lines is the roll desk's own test, not the feed's).
- Owed: his look at the board in the MAGI app (it last ran 12-16; the feed's words show only while the app is open).
- A new job kind needs words in magi.py (DONE and the mind's table), the page's JOBS or HAND, and a line in
  `panel/tests/magi-lines.json` (both test suites read it). `rulezero` has its finished word already; when #127's push 2
  adds its Gate, `_magi_balthasar` needs it too.
