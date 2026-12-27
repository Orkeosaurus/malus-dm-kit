---
name: world-backups
description: Where world backups live since 2026-12-23 (J:, not C:), the PC's drives, and what fills C:
metadata:
  type: project
---

Dustin 12-22 11:54 PM ET "work on 1, 2, 6, 8" (project review item 1). Brief `project-files/briefs/backups-off-c.md`,
main f02fef87.

**World backups go to `J:\Malus Backups\`**, never to C: with the live world: `malus-world` (Start Malus, newest 10),
`malus-world-change` (World CLI `backupWorld` and the test scripts, newest 5), `malus-world-builds` (made by hand in a PC
step), `older` (the early `pre-...` ones). 46 old copies (2.9 GB) moved 12-23, every file compared first
(`node dm-kit/build-test/world-backups/move-backups.mjs [--move]`, allow-listed). Older notes that name
`Backups\malus-world-builds\...` on C: now mean the same folder name under `J:\Malus Backups`. Still on C: on purpose:
`Backups\malus-narrator-installed-2026-11-18` and `malus-narrator-pre-player-login-2026-11-17`.
New test-run backups seen landing on J: 12-23; owed: Start Malus's own, at the next Foundry start.
**Weekly copy off the PC:** "OneDrive, by itself" and "Yes, keep it running" (his cards 12-23, don't re-ask).
`tools/weekly-copy.mjs` LIVE 12-23 (main 42c65bc7), started by the "Malus repo sync" task; first zip made 4:22 AM ET into
`C:\Users\daldr\OneDrive\Malus Backups`. NOT UPLOADED yet: CCleaner 7 holds OneDrive asleep (it closes at once), its start
with Windows is off, last sign-in on record 2026-06-03. Asked him 4:30 AM ET to wake it in CCleaner, sign in and look at the
free storage; if that is full, a USB stick was his card's other choice.

**12-25: the live world itself left C: for `B:\Malus\FoundryVTT`; backups stay on J:, another disk on purpose** ([[off-c]]).
Free 12-25 9:06 PM ET: B: 54, C: 17, J: 104 GB; 12-26 8:15 PM: B: 68, C: 28, J: 28.
**J: is filling, mostly not by us** (sizes read 12-26): of the last 10 GB about 3 are the project's (half of that a rehearsal's
browser profiles in `J:\Malus\Temp`, gone when its windows close). Ours without a limit: a campaign rehearsal's own backup in
`J:\Malus Backups` (0.3 GB each) and `malus-world-builds` (1.2 GB). The rest of J: was not looked at.

**Drives, read on the PC 12-23:** C: 249 GB SATA disk 1 (E: is on the same disk), J: 2 TB NVMe disk 2, B: 500 GB SATA disk 0,
I: 1 TB NVMe disk 3, G: "My Passport" USB disk 4 (Foundry's program). RAM reads 96 GB. OneDrive folder exists (sign-in not
checked). D: and F: (the failing Seagate) no longer show.
**What fills C:** (`disk-use.mjs`): 5.96 GB free after the move. `C:\$Windows.~BT` 15.6 GB and `SoftwareDistribution\Download`
15.4 GB (old Windows update files), NVIDIA shader cache 8 GB, Ollama 3.9 GB plus a 2.1 GB installer. Outside the project:
told Dustin how to clear the Windows ones in Settings; don't clear them for him.

**A build-test script that needs `tools/`** loads it from the folder it is run in (`path.resolve("tools/...")`), never by a
relative import: `dm-kit` is a link to J: on the PC, so `../../../tools` is not there. Cloud tests don't show it.

Related: [[pc-step]], [[project-review-dec22]], [[start-foundry]]
