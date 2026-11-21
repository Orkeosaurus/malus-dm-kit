---
name: region-travel-build
description: Region travel builds: Build 1 PASSED (e56a443), Build 2 PASSED on the PC at 2e27370 (2026-11-21), its own decisions (fan table kept, EiS bars off, fit.holes), what is left
metadata:
  type: project
  modified: 2026-11-21T10:21:04.254Z
---

Thread "Build region-map travel", brief project-files/briefs/region-travel.md, design [[region-travel-design]], spec #20.

**Build 1** PASSED at d593a8e; Frohnbach and the party re-placed at e56a443. Its test scenes binned on Dustin's "Bin them"
(2026-11-20 09:48 UTC). Party = PCs with a player login.

**Build 2** LIVE: on main at 7271942 (Build 2), f9f2b62 (sandbox digest clear), 95c626e (Karaz Ankor inset), 2e27370
(holes on 7 more maps, test fixes). PC step PASSED 2026-11-21 ~10:20 UTC at 2e27370 (test run rt-202611211018):
proof.mjs, fan-table.mjs (281 routes to dm-kit/books/fan_travel_distances.txt on the PC), test-travel.mjs "all steps
passed", with-party.mjs (Lambert set at Gundrik's point, why "on the cart with Gundrik (campaign log, Current
situation)"), sandbox-start.mjs (copies at The Old Toll Inn, [55, 22] on the Reikland, pinned visited; card line
"The travel maps"). No shown token or trail dot in a hole on any of 17 scenes.

Decisions mine (Build 2), not Dustin's:
- EiS maps' mile bars off (own: false; they run ~1.4x long). Nordland's bar untrusted (1.6x): no own scale. Miles
  come from the closest kept own scale (Core Reikland, Middenland) else the sheet.
- The fan table (Jackdays, "Travel Distances in the Empire") is KEPT; the DM names it as fan-made, books win.
- `fit.holes` (catalogue, [l, t, r, b] per cent): insets at another scale, title boxes, scale boxes, frames and blank
  margins hold no point; a token dropped there goes back, trail dots there are dropped. Measured on the PC 2026-11-21
  for reikland, altdorf-bogenhafen, saponatheim, middenland, empire, sea-of-claws, nordland, karaz-ankor; the Zoo
  expeditions have none. A test checks no tie town or crop sits in one. A new map's boxes: measure on its picture.
- Old travel scenes switch once to the catalogue's unlabelled `art` (adopt, flag artSet).
- The sandbox's prepared travel map is the Reikland while `journey show` there opens Altdorf to Bögenhafen
  (the closest): known, left as is.

State after the PC step: the campaign's only travel scene is "Journey: Altdorf to Bögenhafen"; the party's resting map
is Saponatheim (Trosreut), whose scene the first `journey show` at the table makes. Three test runs' scenes are in
the world (rt-202611210953, -0954, -1018): `node dm-kit/build-test/region-travel/test-travel.mjs --cleanup` bins
them, only on Dustin's OK. Only Dustin can check at a sitting: dragging from his player login, Sable from her PC,
`/map` on a player's screen, load speed for her. Later: roads and rivers as a network.
