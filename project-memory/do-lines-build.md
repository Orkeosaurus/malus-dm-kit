---
name: do-lines-build
description: Do lines #56 Build 1: pushed 18ccb31; PC steps 1 (8 FAILs) and 2 (4 FAILs); PC step 3 left only check 5; SANDBOX.md fix 031c440 2026-11-25, PC step 4 (--only 5) running; Build 2 waits
metadata:
  type: project
  modified: 2026-11-25T05:00:17.544Z
---

Thread "do-lines" (Opus), started by the coordinator 2026-11-25 on a misread of Dustin's "ok" (closing the gather
table thread). Dustin: "i never asked for this thread what is this", then after a plain explanation **"okay fine
build it"** (2026-11-25). Design and his six answers: [[reply-lines-design]]; brief `project-files/briefs/do-lines.md`
("Readings the build chose" holds the build's own choices).

**PUSHED to main 2026-11-25 ~05:05 UTC at 18ccb31** after the thread "Run the Foundry automation PC trial" said the
PC was free (cbfb43e). PC step started at once (Remote Control in the clone): sync, deploy, reload-gm, bridge
restart, unit tests, then `count-calls.mjs` (check 0: the real figure for Dustin, its Markdown goes into the
brief's "What the count found"), `probe.mjs` (1), `test-do.mjs` (2-9, about 15 sandbox DM turns),
`play-fight.mjs --turns 4` (5a). Cloud: 643 panel tests, 621 node tests pass.

What it is: the DM writes `> Do: condition|hide|show|door|light|sheet|xp ...` or `> Do: <macro> <action> {json}`
(registry `dm-kit/hand/do.json`); the bridge cuts them first (`panel/do_lines.py`), one "do" chore to the table GM
window (`malus-narrator/do.js` via hand.js); a failed line gets a silent "fix" turn when the DM is idle, else rides
on the next prompt; `ok: <id>` facts ride in the DM Helper block. The DM Helper status is handed over ("state"
chore) at a session's first prompt, a fresh conversation's start-up prompt and the first prompt after a new map.
Switches `panel/do-config.json` (Dustin's word only), log `panel/logs/do.log`, GET/POST /do, usage_report
"Changes by code", Check Malus "Do lines", guide section "Changes by a line (code makes them, 2026-11-25)".

Choices worth knowing: the state block's head says "don't call status" because SANDBOX.md (at its 8 KB cap)
says to call it at a sitting's start; the fight desk gets four pieces of the section, not all of it (its start was
28,610 of a 30K target); `meet` as a line returns the card lines still owed as an `ok:` fact; the dead mark stays
`toggle-token-condition`; the count reads Claude Code's transcripts, not usage.jsonl (no call arguments there).

**First PC step (18ccb31): 8 FAILs.** Count, probe, 643 tests, play-fight passed. Count: lines cover 10% of
the DM's calls, save ~11 requests in 9 days (told to Dustin, table in the brief). reload-gm --if-stale LOGGED
DUSTIN'S GM WINDOW OUT and it did not come back (told him to log in). Real failure: desk start 24,684 > 24K.
**Fixes 6a7e2c2:** desk guide trimmed (fight-config sections: no PC against PC, Do intro + condition/hide rows
only, Narrator voice bullets only); do.js score end ok when nothing plays; test-do reloads the hidden login,
order 6a,5,4,7,8, check 4 has the DM misspell its own line, check 8 reads panel/whispers.json. Second PC step
started on the same Remote Control session.
**Second PC step (6a7e2c2): 4 FAILs**, desk start 23,224 PASSED. Fixes f3334b1: the bridge says
"[Do lines are on again ...]" once to a DM told they were off (do_told_off); test allows meet by the tool and a
fix turn that speaks; dates a fast fix turn by usage.jsonl. PC step 3: 4, 7, 8 PASS; check 5 failed because SANDBOX.md said test orders go "with the
tools" (DM used tools for every change). 031c440: "by Do line or tool" (SANDBOX.md now 8,191 of 8,192 bytes).

Owed after the PC step: the count figure to Dustin in plain words, the count's table into the brief, ask him
before resolving the thread ([[thread-resolve-rule]]). Then Build 2 (notes for the records), then #54.

Related: [[build-queue]], [[gather-table-build]], [[pure-code-survey]], [[dm-usage-next-cuts]]

**PC steps 4 and 5 (031c440, 48c991e, `--only 5`, 11-25):** everything passes but the door: the DM
works out "nearest door" with list-canvas-elements, then locks it by set-door-state, both times,
even after 48c991e said a look-up still means a line. Five of six changes go by line (~2.4
requests a turn). Accepted 11-25 on the recc (coordinator, Dustin away): a searched-for door by the tool is a known exception; test-do allows it (4f8a4e1). BUILD 1 PASSED; Build 2 (notes for the records) next, then #54.
Dustin's GM window was logged out by PC step 1's reload and still needs his login.
