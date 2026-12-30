---
name: pc-unclean-restarts
description: The PC's stops without a shutdown (power cuts 12-27, crashes 12-10 to 12-17); read before a long PC run
metadata:
  type: project
---

**12-27 ET, two stops, 8:18 PM and about 8:50 PM: POWER CUTS** (Dustin 9:04 PM ET: "power is back on"), and a third at
about 10 PM: "Power is out for good" (10:00 PM). FIRST when it is back: the world compared with its J: backup of 9:50 PM, Malus closed, by the
thread "Play a practice fight on current code"; no thread opens Foundry before that. The memory test he had just
said yes to was called off for the night; it is worth a night some time (the sticks were changed after the last clean test of
12-10; it was also on hold with the local AI, [[local-ai-dm-build]]), nothing waits for it. Don't ask for it again unprompted.

Read from Windows' logs on 12-27, the stops before that:
- Power button: 12-11 4:05 AM, 12-13 6:50 PM, 12-17 8:09 PM. Crash code: 12-10 (0x50), 12-12 8:19 PM (0x1A), both of the kind bad
  memory gives. No cause logged (a power cut looks like this): 12-11 12:07 AM, 12-12 5:04 PM, 12-13 6:34 PM.
- One WHEA "fatal hardware error" in 30 days, 12-25 12:55 PM: its data names the disk driver (storahci) and the Samsung SSD 860
  EVO 500G, the disk of B: (Foundry's data and the live world since 12-25 9:06 PM). Windows calls that disk healthy. World
  backups are on J:, another SSD. Dustin was told.

**Malus did NOT open by itself after the 8:23 PM sign-in** (`sign-in.log` 0 bytes): issue #149, not placed ([[no-windows-stops-build]]).
`node tools/start-foundry.mjs` brings everything back; Dustin's Gamemaster window then needs him.

**For a long PC run:** save as you go; a practice night keeps a fight's records only when that fight ends. A Remote Control session
sleeps when it is idle, and a background command may end with it: keep it awake with a poll, or start the work through the bridge.
