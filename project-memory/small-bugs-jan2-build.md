---
name: small-bugs-jan2-build
description: The four small bugs #207, #208, #212, #213: LIVE, PASSED 1-1; how each works, what the PC showed, traps
metadata:
  type: project
---

Thread "Fix the small bugs the tests found" (`cmsg_01KARzM13gEMfH6PzGapfBBVJU7UADy4Q6UKWGSjp4RqGU`), branch
`claude/project-thread-4aotrq`, on Dustin's "start threads for more work" (1-1 10:07 PM ET). Ran on Opus 5.6, not Fable.
Brief: `project-files/briefs/small-bugs-207-208-212-213.md` (every decision, the PC step's commands, "What the PC showed").

**LIVE, PASSED on the PC 1-1 late evening ET** (main d9c2802, map pieces mended in 9db8eb4, test fix 15c9880; his card 10:33 PM ET
"Yes, at its turn in the line"). All four issues closed. Nothing was looked at in a player's own window.

**What it does:**
- #213: `bridge.py` keeps every state file under `STATE_DIR`: the panel folder when it RUNS, a temporary folder when a test imports it. A new
  state file must hang from `STATE_DIR` (`test_log_isolation.py` holds it). Settings files still come from the panel folder. So the unit
  tests may run on the PC while a guided tutorial is under way.
- #212: a dead token that is put away gets Monk's Bloodsplats' own kind "none"; its old kind comes back when it is shown again.
- #207: new `injury-side.js` answers the system's "Left or Right?" in the hidden login: the blow's side, else the one still there, else a die
  for an NPC. A player's character gets no made-up side: "Eye (side not settled)", and the DM's Carrying line asks for it.
- #208: a recipe's piece marked `"sure": true` in scene-maker-themes.json (kitchen hearth, hideout fire) always stands, smaller in a small
  room; soft dust; the packs' stones darkened in filled rooms; round rings, no roots out of pillars, smooth mounds.

**Small things kept (seen on the PC):** the cold hearth looks a little like an emblem at full-map size; stones in a filled shrine are faint.

**Traps:**
- A new piece in a made room changes the dice for the rooms after it: walls and doors stay, other furniture may move.
- A piece marked `built: true` (hearth, forge) stays square to its wall at every age; without it an old one stands askew like loose furniture.
- A PC test finds the sandbox's own NPCs by the flag `sandbox`; `tutorialNPC` is only on the tutorial's.
- Many very faint layers in an 8-bit canvas turn green into brown; `colorType: "float16"` on a small canvas keeps the colour.
- The engine can be painted in the cloud with Playwright (load scene-maker-dungeon.js in a page, `paint(made, tex)`), with stand-ins for
  the packs' art; the packs' real art is only on the PC, and only looking there found the askew hearth.

Related: [[scars-build]], [[ruins-age-build]], [[battlefields-build]], [[build-queue]]
