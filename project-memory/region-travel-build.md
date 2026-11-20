---
name: region-travel-build
description: Region travel builds (2026-11-20): Build 1 PASSED and binned; Build 2 built at 0e71f6b on the thread branch, its PC step and its own decisions (fan table kept, EiS scale bars off)
metadata:
  type: project
  modified: 2026-11-20T11:05:17.835Z
---

Thread "Build region-map travel", brief project-files/briefs/region-travel.md, design [[region-travel-design]].

**Build 1** PASSED in Foundry at d593a8e; Frohnbach and the party re-placed at e56a443 (PASSED 06:46 UTC). Test scenes
binned 09:48 UTC on Dustin's "Bin them"; thread resolved 09:52 ("good to close"), reopened for Build 2 on his "go"
(10:16 UTC). Party = PCs with a player login; Riki's login came after Build 1, so Lambert had no travel place.

**Build 2** (2026-11-20): commit 0e71f6b on branch claude/project-thread-k25vpa, NOT on main yet (game files go live in
15 min; asked Dustin's OK to push and run the PC step together). Contents: ties for Sea of Claws, Nordland, Karaz
Ankor, the Zoo's three expedition maps (crops of `empire`), Saponatheim (new fit kind `on`, drawn on
altdorf-bogenhafen, 0.3%); town maps with tokens (bogenhafen, altdorf, weissbruck, middenheim; fit.at + reach);
journey route/trail (dots, older legs faint, trail clear hides, nothing deleted); miles from the closest kept own-scale
map (Core Reikland: Altdorf to Bögenhafen 103 mi vs the sheet's 92); the sandbox's own state and copies' tokens.

Decisions mine (Build 2), not Dustin's:
- EiS maps' mile bars are switched off (own: false): Altdorf to Bögenhafen 140 straight by the bar vs 102 Core map, 90
  road in the fan table. Nordland's bar is untrusted too (1.6x the sheet): no own scale.
- The fan table (Jackdays, "Travel Distances in the Empire", 279 routes) is KEPT: fan-table.mjs/.py make
  dm-kit/books/fan_travel_distances.txt on the PC only (books/ is gitignored); the DM names it as fan-made, books win.
- Karaz Ankor's top-left inset can't be tied (noted in its says).
- Old travel scenes switch once to the catalogue's unlabelled `art` (adopt, flag artSet), unless someone chose another.

PC step order (Build 2): push main; game-on; sync; deploy; restart the bridge (watch.py changed); proof.mjs; fan-table.mjs;
test-travel.mjs; with-party.mjs (Lambert set at Gundrik's, why "on the cart with Gundrik (campaign log, Current
situation)"); sandbox-start.mjs; `test-travel.mjs --cleanup` only on Dustin's OK. Report campaign scenes in words.
