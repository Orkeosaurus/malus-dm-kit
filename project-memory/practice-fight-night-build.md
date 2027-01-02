---
name: practice-fight-night-build
description: Practice fight nights on current code (review item 14): results, issues filed, how to run one, check traps
metadata:
  type: project
---

Thread "Play a practice fight on current code" (12-26), on Dustin's "sawrm it" (12-26 02:50Z); the third and fourth nights by
[[second-night-fixes-build]]'s thread. Brief `project-files/briefs/practice-fight-night.md` (the PC steps and every result are in it).
FIVE NIGHTS PLAYED, READ AND FILED.

- **FIRST 12-29 (`2026-12-29_2257`):** #169 to #173, LIVE and PASSED 12-30 ([[fight-slips-build]]).
- **SECOND 12-30 (`2026-12-30_0928`, `_2128`):** code sets the sheets and a few dice (`dm-kit/practice/kit.mjs`). #194 to #204, LIVE, PASSED 1-1.
- **THIRD 1-1 (`2027-01-01_0644`, `_0703`):** #196 and #199 proved; #209 to #211 filed, LIVE, PASSED 1-1.
- **FOURTH 1-1 (`2027-01-01_2145`, his card 9:27 PM ET "Yes, at the end of the PC line"; commit a2fb447d):** 7 fights, 150 DM turns, 57 minutes, $6.59
  at list price; all five fights ran to their own end.
  #204 proved; #219 to #223 filed, LIVE, PASSED 1-2 ([[second-night-fixes-build]]).
- **FIFTH 1-2 (`2027-01-02_0757`, his card 1-1 11:19 PM ET "Yes, and a fifth night after it"; main 016c23eb):** 5 fights, 127 DM turns, 45 minutes, $4.54
  at list price. Transcript kept: `dm-kit/build-test/guide-room/report-night-2027-01-02.md`.
  - Proved, closed: #201, #219, #222; the DM's closed shell held (40 tool calls, none refused). #202 stays open, five notes in new words.
  - Filed, needs-triage: #230 a character told dead before the Fate choice (once nobody was asked), #231 the DM's words make a second button for a waiting
    test, #232 a sandbox reset leaves old tests waiting (they killed Lambert twice), #233 "???" on the tracker for a foe hidden at the start (the system's own
    hook), #234 the same turn played twice, #235 small ones and the night's own checks. One build for all on the coordinator's go: CLOUD-DONE 1-2 (branch
    claude/project-thread-r6xktb, ac323fcd; brief `fifth-night-slips.md`); his yes to its PC test and to a sixth night asked 1-2. Two Fate buttons on the
    death note are HIS to say (he ruled them out 12-4; card 1-2, open): not in the build.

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
