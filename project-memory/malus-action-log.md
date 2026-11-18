---
name: malus-action-log
description: Full timestamped action log of the Malus Foundry game (log.js in malus-narrator), where it writes and how the DM uses it
metadata:
  type: project
  modified: 2026-11-16T02:54:47.238Z
---

2026-11-16 (Dustin asked for a log of every action): `log.js` added to the malus-narrator module
(loaded by a dynamic import in narrator.js's ready hook, so no module.json change or enabling needed;
source copy in J:\warhammer fantasy roleplay\Malus DM\voice\foundry-module\malus-narrator).
One GM client (table GM, else the Claude login) uploads via Foundry's FilePicker to
C:\Users\daldr\AppData\Local\FoundryVTT\Data\malus-log\YYYY-MM-DD_HHMM.md, one file per Foundry load,
new part every 2000 lines, flushed ~4 s after a change. Logs chat/whispers, WFRP tests (roll, target,
SL, outcome), token moves in yards, doors, lights, actor/item/effect diffs old -> new, combat turns,
scenes, journal visibility, sounds, logins, pauses. DM kit CLAUDE.md has an "action log" section
(backup CLAUDE.md.pre-log.bak). Only takes effect after the GM client reloads (F5).

**How to apply:** for "what happened" questions, grep the newest file there before guessing.
Related: [[dm-play-setup]]
