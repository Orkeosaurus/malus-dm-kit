---
name: campaign-rehearsal-build
description: Rehearsal of the DM in campaign mode (review item 13): how to run it, state, traps
metadata:
  type: project
---

Thread "Fix what the campaign rehearsal found" (Opus 5.6), on Dustin's "sawrm it" (12-26 02:50Z) and "Fix the issues the test
campaign found" (18:56Z). Briefs `project-files/briefs/campaign-rehearsal.md` (every evening's result) and `rehearsal-fixes.md`.

**First evening** 12-26 1:14 AM ET: five problems, issues #139 (gatekeeper), #140 (session zero), #141 (the DM's turn and the
tracker), #142 (silent table), #143 (Rule Zero cuts). Report for him, no story: https://claude.ai/artifact/UCHKKF9xtaLvk2Wso7jsLL.
**All five DONE:** LIVE (main 947f2cda), PC-tested, and the **fourth evening** (12-27, 5:18 to 6:06 PM ET, whole, with a fight) met the
bar on every one; issues closed 12-27.
**The fourth evening's new slips**, issues #145 (a fight went on after the session was stopped and killed a PC), #146 (XP said to be with
Dustin, never written) and #147 (five small ones): brief part 7. **All three DONE: LIVE (main 2bb46a56 to 5898369a), PASSED on the PC 12-27 to 12-30, closed.** No further whole evening planned.
To watch at a real table: asked for XP lines it had left out, the DM wrote one only for the player who had spoken, not for all three.
PC test: `node dm-kit/build-test/rehearsal-fixes/test-fixes.mjs` (`--stop`, `--xp`, `--second` alone; `--second` only with no Gamemaster window in).

**The run:** `node dm-kit/build-test/campaign-rehearsal/rehearse.mjs --look`, then `--try` (about 4 min, no DM reply),
then `--run` (30 to 80 min; caps: 80 DM replies, 150 min). `--watch` follows, `--stop` ends the evening early, `--restore` puts
everything back after a power cut (safe to repeat). It closes and opens Foundry twice, his Gamemaster window too.

**What it does:** saves the world and the campaign's records to `J:\Malus Backups\rehearsal-<stamp>` (300 MB each, six there), plays
on a copy of the world (the real folder steps aside to `B:\Malus\rehearsal`), three stand-ins on the players' own logins, a script
presses Approve for the XP on the copy, then puts every file back and compares by SHA-256. The repo sync is held by its PAUSE file.

**SPOILERS:** the evening is the opening of Dustin's own adventure and he plays Gundrik. The transcript and errors stay in
the J: folder (files named STORY); only `report.md` is for him. Never quote plot, NPCs or scene text to him. A Gamemaster
login that comes in during an evening sees the story: every evening one came in by hand in the Foundry app's own window (no script of ours).

**Traps:**
- Auto mode stops the PC session's read of the transcript; it went through once Dustin's own messages were attached.
- The bridge's `/state` busy hides turns nobody asked for (handover, watches); `/refresh` has the raw busy.
- Killing the bridge alone leaves its Claude process to finish its turn and write to the kit: kill it with its children.
- The practice check `pc-hands-off` reads an approved campaign award, and code placing the party on a new map, as a hand on a player.
- `game-programs.mjs` (close Foundry, the bridge and the hidden login; hold the sync) is shared: use it, don't copy it.

Related: [[project-review-dec22]], [[xp-by-the-book-build]], [[off-c]], [[rule-zero-check-build]]
