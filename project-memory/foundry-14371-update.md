---
name: foundry-14371-update
description: The Foundry 14.370 to 14.371 update and the hold on WFRP4e 10.1.2; read before any Foundry or system update
metadata:
  type: project
---

Dustin 12-22 11:54 PM ET: "work on 1, 2, 6, 8" (2 = Foundry 14.371) and "10" (hold WFRP4e).

**Foundry 14.371:** brief `project-files/briefs/foundry-14-371.md`, READY, not run. Waits for his download of the installer
(only his foundryvtt.com account can; asked 12-23) and a PC slot of about 45 minutes with him at the PC; it closes
Foundry. Same program folder on G:. Way back made first on J:. Checked in the code 12-23: `keepId: true` on an id that
exists is now refused; our tools and warhammer-lib's hooks only keep an id that is free; warhammer-lib's premium import
makes folders with kept ids and no check, so a SECOND import of a premium module's content may fail there.

**WFRP4e HOLD at 10.1.2** until after the first real night with all three players, then an update build of its own (brief
`wfrp4e-10-2-hold.md`; 10.2.1 is out, 18 narrator module files name facts about 10.1.2). Check Malus's Versions row warns
when the system is not `system_pin` in `check-config.json`. Nobody presses "Update All" in Setup.
The file-by-file reading against 10.2.1 was done ahead on 12-28 (31 files by then): [[wfrp4e-10-2-port-list]].

Related: [[foundry-setup]], [[world-backups]], [[project-review-dec22]]
