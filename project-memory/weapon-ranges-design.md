---
name: weapon-ranges-design
description: Design thread "Show weapon ranges on the map" (2026-11-27, Fable): Dustin's answers, the range rule, brief status; module verdicts are in weapon-ranges-modules.md
metadata:
  type: project
  modified: 2026-11-27T13:11:34.829Z
---

Thread "Show weapon ranges on the map" (design, Fable high; Dustin 2026-11-27: "could ranges be shown", after
"how do players know how far their weapon can fire"). Design only, nothing built or installed here.
**Status: round 1 of questions asked 2026-11-27, waiting for Dustin. Brief not written yet**
(it will be `project-files/briefs/weapon-ranges.md`). Module verdicts: [[weapon-ranges-modules]].

**The rule (Core p. 297, table p. 161; the system's code agrees):** a weapon's Range is its normal range in yards.
Point Blank = Range/10 (+40), Short = Range/2 (+20), normal = Range (0), Long = Range x2 (-10), Extreme = Range x3
(-30). Long is -10, not -20. Past Extreme the shot is not possible (Foundry still lets it be rolled with no penalty:
dm-kit/digests/foundry-auto-modifiers.md).

**How WFRP4e 10.1.2 does it (read from wfrp4e.js on the PC):**
- Every owned ranged weapon has `item.system.range.bands` = `{pb, short, normal, long, extreme}`, each
  `{range: [from, to], modifier, label}` in whole yards (`computeRangeBands`, ~line 37155). The range already has the
  thrown formula (Strength Bonus) and the ammunition's change in it. Melee weapons have none.
- With a target, the attack dialog measures token centre to token centre (`canvas.grid.measurePath(...).distance`) and
  adds the band's modifier itself (`_computeRangeModifiers`, ~21460; world setting `rangeAutoCalculation`, default on).
- **Gap to prove on the PC:** the bands are whole yards ([0,3], [4,12], [13,24]...) and the test is
  `distance >= from && distance <= to`. On a gridless map a distance of 3.5 or 24.5 yd may fall in no band and get no
  modifier at all. Not yet checked whether v14 gives a fraction there.

**Dustin's answers:** none yet.

Related: [[effects-design]]
