---
name: rules-button-build
description: Rules question button #109 as built and PASSED (12-15): commits, choices, PC results, findings
metadata:
  type: project
---

Thread "Build the rules question button" (Opus 5.5, the model it started on), 2026-12-15. Brief
`project-files/briefs/rules-button.md` has an "As built" section. Spec #109.

**State: LIVE, PASSED on the PC 12-15** (Dustin's card "Yes, main and full PC test" 09:14Z). Main 550a5d1 build,
d71b00c review fixes, PC-test fixes 1dd6131 (--dm puts the table on a sandbox scene) and 452c765 (check 6 tries three
out-of-library questions: the clerk called "How do I play a game of Blood Bowl?" not a rules question; "What are the
spells of the Lore of Hashut?" gapped). Run 1 (1dd6131, --dm) all but check 6; run 2 (452c765, no --dm) all passed.
The hidden Claude login stood in as the table GM (his window logged out on reload-gm; Dustin: "You know you can log
into the Gm account yourself"). Unit tests 1,383 OK on the PC.

**Choices (mine, told to him in the thread):** answers carry `kind` (answer, gap, not_rules, failed, refused); "Show
the table" only under a real answer. Whisper flags `malusRulesId` + `malusRulesText`. Answer ids `r<ms>-<8 hex>`
(random part, so a forged relay `from` can't show another player's answer). `/rules-show` answered in the table GM
window via panel.js `relayLocal`. One-click answers re-made at bridge start, after a table-rules copy-in, and on a
GET /rules-quick that finds one stale; a button shows once its answer was good once. Gaps in
dm-kit/panel/rules-gaps.jsonl (the sync job commits it; an empty file is fine).

**Found, not fixed (pre-existing, not filed):** the panel relay trusts the message's `from` field for every path
(/say, /rules, /tastes, /bug). The PC probe showed Foundry v14 DOES pass the real sender's user id as a module
socket handler's second argument, so a fix can check `from` against it.

**PC step:** restart-bridge, reload-gm --if-stale, then `node dm-kit/build-test/rules-button/test-rules-button.mjs`
(`--dm` adds check 5 on a sandbox scene, one sandbox DM turn). Check 3 edits dm-kit/table-rules.md ~2 min and
restores it byte for byte.
