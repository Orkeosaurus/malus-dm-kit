---
name: practice-fight-night-build
description: Practice fight night on current code (review item 14): its results, how to run it again, check traps
metadata:
  type: project
---

Thread "Play a practice fight on current code" (Opus 5.6, 12-26), on Dustin's "sawrm it" (12-26 02:50Z). Brief
`project-files/briefs/practice-fight-night.md` (both PC steps are in it). No game rule changed.

**FIRST NIGHT 12-29 (`2026-12-29_2257`), on his card 12-26 "Yes, several fights":** 151 DM turns, 67 minutes, $4.83 at list price. Filed,
fixed, LIVE and PASSED 12-30 ([[fight-slips-build]]): #169 to #173.

**SECOND NIGHT (his card 12-30 2:00 AM ET "Yes, at the end of the PC line", don't re-ask):** only misfires, scatter, Blasts, two weapons
and Surprise, about an hour, $4 at list price, his Gamemaster window in. Code sets the sheets and a few dice (`dm-kit/practice/kit.mjs`).
- **Half played 12-30, 9:28 to 10:00 AM ET (`2026-12-30_0928`):** 29 DM turns, $2.18. `scatter` whole: scatter #120 and Blast #121 came up and
  work. `misfire` stood still in round 2 and the night stopped itself. Not played: off-hand, surprise, ambushed.
- **Mended 12-30 on branch claude/project-thread-ktqwva** (foes in the open yard: the hub's pen fence is 6 yards east of the party; two
  loaded pistols; a run with no DM turn for 8 minutes is ended and the next one plays; 52 turns at most). READY for its second go:
  Part 2 of the brief, "PC step, second go", about 40 minutes.
- To settle from the PC's own records (`node dm-kit/build-test/practice/night-records.mjs <night> --log 09:33-09:35`), then file: a Blast
  on a hit that caught nobody though others stood in reach; a shot at no target dropped without a word when its turn ends; the same
  goblin attacked twice in one turn; `> Combat: start Goblin` left "Goblin 2" off the tracker; DM notes still told to the table (#172).
- Watch in off-hand: code passes the turn right after a PC's plain hit, before a Dual Wielder's second strike (read, not seen).
- With #168 live a night may need no Gamemaster window; both touch practice.js, practice-engine.js, windows.mjs (one BUILD name).
- It owes #138's thread a line: refused defences and two-minute pauses, from night-records.mjs.

**The one command:** `node dm-kit/build-test/guide-room/fight-night.mjs --scenario <list> --cap <turns> --seed <n>` (the Sonnet DM;
`--desk` for the fight desk), followed with `node dm-kit/build-test/practice/night-records.mjs --wait` (allow-listed, no prompt). Before it: sync,
`reload-gm.mjs --check` (never a reload: it can log him out), `restart-bridge.mjs`, `try-kit.mjs`.

**After a night that was cut off** the next one refuses ("a practice login owns something before the night"):
`node dm-kit/practice/windows.mjs --cleanup` first; it touches only the sandbox, the practice seats and throwaway profiles.

**Traps:** every night writes `build-test/guide-room/report-night.md` again: a test that needs one night keeps its own copy
(`report-night-2026-12-29.md`). Code's lines to the DM carry the turn sheets, which name every Condition with its page: cut at
"[Turn sheets" before reading a cause from them. The transcript leaves out `> Do:` lines and refused acts. An error of the fight engine in
the Gamemaster window shows only as a "could not be finished by code" line. A fired pistol is empty: the system rolls no attack with it.

Related: [[practice-player-build]], [[project-review-dec22]], [[magi-vote-build]]
