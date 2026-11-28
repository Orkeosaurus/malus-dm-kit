---
name: weapon-ranges-design
description: Design thread "Show weapon ranges on the map" (2026-11-27, Fable): Dustin's answers, the range rule, brief status; module verdicts are in weapon-ranges-modules.md
metadata:
  type: project
  modified: 2026-11-27T13:11:34.829Z
---

Thread "Show weapon ranges on the map" (design, Fable high; Dustin 2026-11-27: "could ranges be shown"). Design only.
**Brief READY TO BUILD, NOT built: `project-files/briefs/weapon-ranges.md`, spec issue #81 (ready-for-agent), QUEUED
last, after #80.** Design thread closed on his word 11-28 ("ok"). Build = Opus cloud thread + PC step. **RECHECK FIRST:** Dustin
asked for square grids back on the maps 11-28 (thread "Put square grids back on maps"); the brief was written for
gridless maps and its top note lists what to go over (band gap, measuring, rings as squares, test scene). Module verdicts: [[weapon-ranges-modules]].

**The rule (Core p. 297, table p. 161; the system's code agrees):** a weapon's Range is its normal range in yards.
Point Blank = Range/10 (+40), Short = Range/2 (+20), normal = Range (0), Long = Range x2 (-10), Extreme = Range x3
(-30). Long is -10, not -20. Past Extreme the shot is not possible (Foundry still lets it be rolled with no penalty:
dm-kit/digests/foundry-auto-modifiers.md).

**Found (detail in the brief):** WFRP4e 10.1.2 gives every owned ranged weapon `item.system.range.bands` (whole
yards, ammunition and thrown Strength Bonus included) and adds the modifier itself for a target, centre to centre.
**BUG on gridless maps:** the bands leave a one-yard hole between each pair and Foundry 14 measures fractions
(common/grid/gridless.mjs), so a shot at 3.5 or 24.5 yd gets no modifier at all. Read from code, not yet seen on the PC.

**Dustin's nine answers (2026-11-28, 1:57 and 1:59 AM ET, "okay do it recc", "recc"; do not re-ask):**
1. Install Range Finder + our own WFRP4e piece in the narrator module; sandbox first; our own drawing if it misbehaves.
2. All five rings labelled with yards and modifier; a tag over each token in view ("18 yd · +20"); a cross past Extreme.
3. A ruler button beside each ranged or thrown weapon on the sheet and in the token's right-click menu; click to
   show, click again or Esc to clear; nothing pops up by itself.
4. Only the player who asked sees them, own character only; Shift+click shows the table; the GM login any token.
5. Weapons only; spells (one plain ring) in a later build.
6. Fix the band gap in this build, so rings, tags and the roll agree.
7. Past Extreme: a plain warning to the player, the roll is never blocked.
8. Thin outlines with labels, no fill (each player may pick filled); plain circles that ignore walls; tags only on
   tokens that player can see.
9. Last in the build queue, after food and water (#80).
Told, not asked: system's whole-yard edges; no rings on maps in miles; Sniper not drawn in; an Engaged shooter's
tags show no bonus.

Related: [[build-queue]], [[effects-design]]
