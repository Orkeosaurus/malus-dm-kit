---
name: magi-board
description: The "MAGI system" board artifact (live status of the three MAGI): where it lives, how it reads the PC, what its states, numbers and emergencies mean
---

Made 2026-12-16 in thread "Rename the AI parts after the MAGI" ([[magi-design]]). His words: "an overlay here on
claude", "dont put it in the game", "design an artifact for it", "base it off that video" (YouTube "HACK:MAGI /
Re:WORK" by UNKNOWNMAER, not watchable from the cloud), then two pictures: "make it actually look like the magi system".

**Where:** artifact "MAGI system" https://claude.ai/artifact/63wUeypEtrhqdon9qabcJQ (slug
28e6c0dc-8bbb-4cb0-a82a-8553662f56bd); source `project-files/magi/magi-system.html` in the repo (edit there, republish
from it). Capabilities desktop (full-access, overlay, notifications) + db. Mods don't run in claude.ai chats, so an
artifact was the route.

**How:** installed as an app from the Claude desktop app on the PC + "Connect to the PC": every 2 s curl on the
bridge /state (both modes) and /gate, Foundry's address; usage.jsonl tail on change; check-last.json and
%LOCALAPPDATA%\MalusRepoSync\status.json each minute; `claude auth status` every 5 min; reads panel\logs\magi.json, the
bridge's live feed (Build 2 of #112, LIVE 12-23, [[magi-build]]). Read-only. Mirrors to db doc `magi/now` so the
project/phone view is live. Installed and connected once (the mirror's last write is 12-16 06:16Z): with the app closed
the page says "PC last seen". Board version 1798054713-8095 (12-23) = repo's magi-system.html at 28ff36fa.

**Look:** blue blocks, Balthasar on top, 提訴/決議, CODE readout, 情報 box (緊急 in an emergency), access code and
question lines. Music button loops tracks HE picks from his own files (no soundtrack in the page) + HACK:MAGI link.

**My picks, told him ("ill let you decide on what the numbers mean"):** verdict flashes 8 s: 承認 APPROVAL done,
否定 OPPOSITE failed/refused, 保留 RESERVATION held (gate TALK), 審議 DISCUSSION a job passed between MAGI (gate DM,
roll/fight hand-back) or two working at once (審議中 under MAGI); the vote #113 reuses the four words. CODE = MAGI jobs
tonight (from 06:00), FILE = MAGI_CMP/MAGI_SBX, EXTENTION = Casper's conversation size in K tokens, EX_MODE ON in an
emergency, PRIORITY AAA/EMERGENCY, ONLINE n/3, question = latest job.
**Emergencies** (red frame, banner, alarm, Windows notice): Foundry up + bridge down 10 s, Casper thinking > 5 min,
Claude signed out, a Check Malus fail < 6 h old, repo sync red. Alarm switch in Settings.
**Alarm sound** (his "the exact beep from the show", then "i dont have it", 12-16): no show audio in the page; built-in
alert = 3 bursts of 3 pips in Web Audio, show-style, told him it isn't the real sound. Settings: Test, "Use a sound
file" (his own clip, kept in the app's IndexedDB, never uploaded, plays up to 12 s), back to built-in.
**Sample copy for others** (his "Make a sample magi I can send to sable", 12-16): artifact "MAGI system (sample)"
https://claude.ai/artifact/8yDcTg1nABLX4rnAxbkKXH (slug 408964ce-9559-40f8-8910-0c6dcabeb95c), from
`project-files/magi/make-demo.py` -> `magi-demo.html` (rerun after a board change, republish). Reads and sends nothing;
jobs loop; "Emergency drill" button. He shares it himself.
