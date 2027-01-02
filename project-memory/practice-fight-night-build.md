---
name: practice-fight-night-build
description: Practice fight nights on current code (review item 14): results, issues filed, how to run one, check traps
metadata:
  type: project
---

Thread "Play a practice fight on current code" (12-26), on Dustin's "sawrm it" (12-26 02:50Z); the third night by [[second-night-fixes-build]]'s
thread. Brief `project-files/briefs/practice-fight-night.md` (the PC steps and every result are in it). THREE NIGHTS PLAYED, READ AND FILED.

**FIRST NIGHT 12-29 (`2026-12-29_2257`):** 151 DM turns, 67 minutes, $4.83 at list price. #169 to #173, LIVE and PASSED 12-30 ([[fight-slips-build]]).

**SECOND NIGHT 12-30 (`2026-12-30_0928`, `_2128`):** misfires, scatter, Blasts, two weapons, Surprise; code sets the sheets and a few dice
(`dm-kit/practice/kit.mjs`). #194 to #204, LIVE and PASSED on the PC 1-1 ([[second-night-fixes-build]]).

**THIRD NIGHT 1-1 (`2027-01-01_0644`, `_0703`; his card 4:37 AM ET "Yes, at the end of the PC line"):** five fights, 126 DM turns, 46 minutes, $5.39. Two
fights ended by themselves, three ran to their 30-turn limit.
- Proved: #196 (closed), an Oops! kept into the next Round (#199), no fight spills into the next.
- Still open, causes known, a part left each: #201 (the DM told a roll just rerolled), #202 ("the table waits for the result"), #204 (the stand-ins'
  Dual Wield button, the judge reads no whispers).
- Filed, needs-triage: #209 a Charm roll for a parley became the defence of a waiting blow; #210 "Next: ..." while the tracker still waits for a
  player; #211 five small ones. All six were one build, LIVE, PASSED 1-1 8:07 PM ET ([[second-night-fixes-build]]); #209 to #211 closed, #201, #202
  and #204 wait for a fourth night, which needs his yes.

**The one command:** `node dm-kit/build-test/guide-room/fight-night.mjs --scenario <list> --cap <turns> --seed <n>` (the Sonnet DM;
`--desk` for the fight desk; five fights need `--cap 150`), followed with `node dm-kit/build-test/practice/night-records.mjs --wait`. Before it: sync,
both sound switches off, `restart-bridge.mjs`, `try-kit.mjs`. **The kit stops every night at 7:00 AM by the PC's clock** (`stop_at`, panel/practice.py):
start before 5:45 AM or after 7:00 AM.

**After a night that was cut off** the next one refuses ("a practice login owns something before the night"):
`node dm-kit/practice/windows.mjs --cleanup` first; it touches only the sandbox, the practice seats and throwaway profiles.

**Traps:** every night writes `build-test/guide-room/report-night.md` and `build-test/practice/report-records.md` again: read an earlier one at its commit
(third night 42992caa, b375847b). Code's lines to the DM carry the turn sheets, which name every Condition with its page: cut at
"[Turn sheets" before reading a cause from them. The transcript leaves out `> Do:` and `> Move:` lines and refused acts; "[hidden]" in it only marks a
"> " line, which the table does read. In the sandbox the DM is TOLD to name a tool's fault on a "> " line (SANDBOX.md), so that is no slip.
A "Fate with no player's word" break: look in the records for the player's whisper first.

Related: [[practice-player-build]], [[project-review-dec22]], [[magi-vote-build]]
