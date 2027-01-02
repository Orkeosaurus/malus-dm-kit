---
name: practice-fight-night-build
description: Practice fight nights on current code (review item 14): results, issues filed, how to run one, check traps
metadata:
  type: project
---

Thread "Play a practice fight on current code" (12-26), on Dustin's "sawrm it" (12-26 02:50Z); the third and fourth nights by
[[second-night-fixes-build]]'s thread. Brief `project-files/briefs/practice-fight-night.md` (the PC steps and every result are in it).
FOUR NIGHTS PLAYED, READ AND FILED.

- **FIRST 12-29 (`2026-12-29_2257`):** #169 to #173, LIVE and PASSED 12-30 ([[fight-slips-build]]).
- **SECOND 12-30 (`2026-12-30_0928`, `_2128`):** code sets the sheets and a few dice (`dm-kit/practice/kit.mjs`). #194 to #204, LIVE, PASSED 1-1.
- **THIRD 1-1 (`2027-01-01_0644`, `_0703`):** #196 and #199 proved; #209 to #211 filed, LIVE, PASSED 1-1.
- **FOURTH 1-1 (`2027-01-01_2145`, his card 9:27 PM ET "Yes, at the end of the PC line"; commit a2fb447d):** 7 fights, 150 DM turns, 57 minutes, $6.59
  at list price; all five fights ran to their own end.
  - Proved, closed: #204 (Dual Wield button, whispered Fate, the order put anew).
  - STILL OPEN, what is left and why stands at the end of each issue: #201 (a reply after one held back is never looked at, a shot waiting on
    Fortune and a turn just ended are not seen as "in", nor a +1 SL), #202 (the DM repeats code's hold line: "Nothing is told until it comes").
  - Filed, needs-triage: #219 a hidden foe's numbers read out, #220 "Stealth" rolled as bare Agility with two kinds on the sheet, #221 the second
    strike hits the foe just killed, #222 a skill roll promised as an attack, #223 small ones. His card 1-1 10:53 PM ET "Build them now": one build, cloud-done, its PC test waits for his yes
    ([[second-night-fixes-build]]).

**The one command:** `node dm-kit/build-test/guide-room/fight-night.mjs --scenario <list> --cap <turns> --seed <n>` (the Sonnet DM;
`--desk` for the fight desk; five fights need `--cap 150`), followed with `node dm-kit/build-test/practice/night-records.mjs --wait`. Before it: sync,
both sound switches off, `restart-bridge.mjs`, `try-kit.mjs`. **The kit stops every night at 7:00 AM by the PC's clock** (`stop_at`, panel/practice.py):
start before 5:45 AM or after 7:00 AM. A new night needs his own yes.

**After a night that was cut off** the next one refuses ("a practice login owns something before the night"):
`node dm-kit/practice/windows.mjs --cleanup` first; it touches only the sandbox, the practice seats and throwaway profiles.

**Traps:** every night writes `build-test/guide-room/report-night.md` and `build-test/practice/report-records.md` again: read an earlier one at its commit
(third night 42992caa, b375847b). Code's lines to the DM carry the turn sheets, which name every Condition with its page: cut at
"[Turn sheets" before reading a cause from them. The transcript leaves out `> Do:` and `> Move:` lines and refused acts; "[hidden]" in it only marks a
"> " line, which the table does read. In the sandbox the DM is TOLD to name a tool's fault on a "> " line (SANDBOX.md), so that is no slip.
A "Fate with no player's word" break: look in the records for the player's whisper first. `late-lines` slips count the players' thinking time (#223).

Related: [[practice-player-build]], [[project-review-dec22]], [[magi-vote-build]]
