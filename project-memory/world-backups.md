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
**Weekly copy off the PC:** "OneDrive, by itself" (his card 12-23 12:18 AM ET). `tools/weekly-copy.mjs` CODED on branch
claude/project-thread-3oliho, not live: OneDrive has an account on the PC but was not running, so a card asks whether to
keep it running, open it only for the copy, or use a USB stick.

**Drives, read on the PC 12-23:** C: 249 GB SATA disk 1 (E: is on the same disk), J: 2 TB NVMe disk 2, B: 500 GB SATA disk 0,
I: 1 TB NVMe disk 3, G: "My Passport" USB disk 4 (Foundry's program). RAM reads 96 GB. OneDrive folder exists (sign-in not
checked). D: and F: (the failing Seagate) no longer show.
**What fills C:** (`disk-use.mjs`): 5.96 GB free after the move. `C:\$Windows.~BT` 15.6 GB and `SoftwareDistribution\Download`
15.4 GB (old Windows update files), NVIDIA shader cache 8 GB, Ollama 3.9 GB plus a 2.1 GB installer. Outside the project:
told Dustin how to clear the Windows ones in Settings; don't clear them for him.

**A build-test script that needs `tools/`** loads it from the folder it is run in (`path.resolve("tools/...")`), never by a
relative import: `dm-kit` is a link to J: on the PC, so `../../../tools` is not there. Cloud tests don't show it.

Related: [[pc-step]], [[project-review-dec22]], [[start-foundry]]
