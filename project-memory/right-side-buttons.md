---
name: right-side-buttons
description: Dustin's "buttons on the right are missing" in his GM window (11-27, 12-05): what was ruled out, how to see inside
---

Reported 2026-11-27 (thread "Bring back Foundry's right sidebar", guessed folded sidebar + window past screen edge, no fix) and again 2026-12-05 ("the buttons to the right are missing again", thread "Fix Foundry's missing right-side buttons").

Measured 12-05 on the PC (no game on): his GM window is Foundry's own desktop app ("Foundry Virtual Tabletop.exe --world=malus"), maximized 2498 x 1417 on a 2560 x 1440 monitor at 100%, taskbar on the RIGHT edge (62 px), so the window does NOT run past the screen. Second monitor 1920 x 1080 to the right. Interface scale default; Monk's Little Details reopens the sidebar expanded on load; Calendaria bar ends ~x 1089 (not over the tabs); no module updated since 11-19; Monk's Common Display hides nothing; the hidden Claude login shows all 16 sidebar tabs. Reloaded with reload-gm.mjs 21:23 ET.

Blind spot: the desktop app has no debug port, so nothing can read his window's page. Cause still unknown as of 12-05.
