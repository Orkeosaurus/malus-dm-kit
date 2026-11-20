---
name: region-travel-build
description: Region travel Build 1 (2026-11-20): how the maps are tied to Gitzman's sheet (warp, via, anchor), where Frohnbach and the party were put, the cuts, and the PC step's state
metadata:
  type: project
  modified: 2026-11-20T06:46:30.903Z
---

Thread "Build region-map travel", brief project-files/briefs/region-travel.md, design [[region-travel-design]].
PC step PASSED in Foundry at d593a8e (2026-11-20, second run; the first found 4 failures, fixed in d593a8e). Frohnbach
and the party re-placed at e56a443, PASSED on the PC 2026-11-20 06:46 UTC (pin on the west bank, party at Trosreut,
picture checked against the map's mile bar). Only Gundrik and Miri are on the travel map: the party is PCs with a
player login, and Riki (Lambert) had none at the build; Dustin made Riki's user on 2026-11-20, so Lambert's token is now owed on the travel map. Test scenes and journals from both runs BINNED 2026-11-20 09:48 UTC on Dustin's "Bin them" (13 documents into "Build bin", backup malus-world-change\malus-20261120-094758); the two empty "zz Travel test" folders were left. Thread RESOLVED 2026-11-20 09:52 UTC (Dustin: "good to close"); Lambert left for the DM to set at first play (my offer to put him on the cart now went unanswered). Build 2 (upkeep) is next.

Found and decided while building (mine, not Dustin's):
- Dustin merged the thread's pull request #21 himself at 06:01 UTC (main then held the unfinished build). The repo
  rule is still straight to main, no PRs; the Claude Code UI opened #21.
- The sheet's scale: 0.1965 miles a pixel from its own bar. The sheet draws towns its own way: a plain fit misses
  by up to 6.6% on the Reikland. So each tied map has a warp on top of its affine fit (travel-geo.js fitTies:
  Gaussian, exact-ish at ties, never folds, reach chosen by leaving one tie out). Reikland: 18 sheet towns, ties
  within 0.9%. The Empire (Imperial Zoo scene, new catalogue entry `empire`): 16 towns, 1.2%. Altdorf-Bögenhafen:
  tied THROUGH the Reikland (`fit.via`, 17 shared towns, 0.8%). Middenland: the sheet's Middenland is its own
  layout (about 1.6x wider east), so it is set by Middenheim plus its own scale, north up (`fit.anchor`).
- Miles caveat: the DM's miles come from the sheet, which squeezes some stretches (Trosreut to Bögenhafen about 24
  sheet miles against 44.5 on the Enemy in Shadows map's bar; party to Frohnbach about 7 sheet miles against 12
  road-miles on that map). Build 2 could take miles from the closest official
  map's own scale.
- Frohnbach: pinned (heard of), read on the Altdorf and Bögenhafen map (EiS) by its own mile bar: 6.75% across,
  70.0% down, on the Bögen's west bank between road and river, 12 road-miles south of Trosreut. The party at the
  bend by Trosreut, 8.1%, 64.9% (no ferry is drawn: that bend is read as the Hooded Man's ferry). The first spot,
  read on the Reikland map, landed 4 miles off this map's river. Dustin drags the pin if wrong.
- Frohnbach picture for Dustin: on the PC at Data\assets\malus-maps\old-world\look\frohnbach.jpg (map art plus marks).
- Cuts: Bretonnia, Estalia, Tilea, Border Princes, Badlands, Kislev, Norsca, four Empire quarters, the Old World,
  plus the overview (world-sheets.json).
