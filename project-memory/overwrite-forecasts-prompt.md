---
name: overwrite-forecasts-prompt
description: Why Simple Weather asks "Overwrite existing forecasts?" and how the narrator module answers it (fix a43d607, 2026-11-26)
metadata:
  type: project
  modified: 2026-11-26T23:57:26.126Z
---

Dustin 2026-11-26: "why does it always ask me overwrite weather".
Cause: Simple Weather 2.3.0 (generateForecast in scripts/index.js) asks on EVERY GM client when the clock moves
forward more than one day while forecasts exist for the next 7 days; a one-day step never asks and keeps them.
Fix a43d607 (malus-narrator/space.js holdWeatherDuringJumps): answer No on every GM window at any time
(before: only the hidden Claude login and 30 s date jumps). No = keep forecast days, roll missing ones, so no weather lost.
Status: pushed, PC step owed (reload GM, pass 3 days, no dialog left open, forecasts kept). See [[pc-step]].
