---
name: campaign-rehearsal-build
description: Rehearsal of the DM in campaign mode (review item 13): how to run it, state, traps
metadata:
  type: project
---

Thread "Rehearse the DM in campaign mode" (Opus 5.6, 12-26), on Dustin's "sawrm it" (12-26 02:50Z). Brief
`project-files/briefs/campaign-rehearsal.md` (decisions, the PC step, the report's checks). A test: no game file changed.

**State 12-26: scripts on main (d7a8fe6, f3635a1), tested in the cloud and reviewed; the Windows and Foundry parts are NOT
proved.** Dustin's card 12-26 03:33Z: "Yes, in its turn" (the short trial, then the evening; don't re-ask). Its turn: after sailing's map half, the MAGI vote's
practice night and #135. The practice fight night (item 14) comes right after it and must be told when the PC is free,
or if this is dropped ([[practice-fight-night-build]]).

**The run:** `node dm-kit/build-test/campaign-rehearsal/rehearse.mjs --look`, then `--try` (about 10 min, no DM reply),
then `--run` (about 1.5 h; caps: 80 DM replies, 150 min). `--watch` follows, `--stop` ends the evening early, `--restore` puts
everything back after a power cut (safe to repeat). It closes and opens Foundry twice, his Gamemaster window too.

**What it does:** saves the world and the campaign's records to `J:\Malus Backups\rehearsal-<stamp>`, plays on a copy of the
world (the real folder steps aside to `B:\Malus\rehearsal`), three stand-ins on the players' own logins, a script presses
Approve for the XP on the copy, then puts every file back and compares by SHA-256. The repo sync is held by its PAUSE file.

**SPOILERS:** the evening is the opening of Dustin's own adventure and he plays Gundrik. The transcript and errors stay in
the J: folder (files named STORY); only `report.md` is for him. Never quote plot, NPCs or scene text to him.

**Traps found while building it:**
- The bridge's `/state` busy hides turns nobody asked for (handover, watches); `/refresh` has the raw busy.
- Killing the bridge alone leaves its Claude process to finish its turn and write to the kit: kill it with its children.
- The practice check `pc-hands-off` reads an approved campaign award as a hand on a player's sheet.
- `game-programs.mjs` (close Foundry, the bridge and the hidden login; hold the sync) is shared: use it, don't copy it.
- The campaign's gatekeeper holds plain table talk: a scripted player line names "DM" or starts as an act.

Related: [[project-review-dec22]], [[xp-by-the-book-build]], [[off-c]]
