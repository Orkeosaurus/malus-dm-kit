---
name: region-travel-design
description: Region maps for where the party is and for travel: Dustin's rule, all his answers (players drag their own tokens, Gitzman's map as the world sheet, visited places, /map), brief, and the builds' state (Build 1 and Build 2 LIVE, PC steps PASSED 2026-11-20/21)
metadata:
  type: project
---

Thread "Use region maps for travel and location" (design on Fable, 2026-11-20). Dustin's rule (03:56 UTC): "use
the region maps to show us where our tokens are in the world and for travel between regions".
**Brief: project-files/briefs/region-travel.md** (repo, commit 8012194; spec issue #20). Build 1 LIVE (PASSED at e56a443, 2026-11-20) and Build 2 LIVE (PASSED at 2e27370, 2026-11-21), thread "Build region-map travel": [[region-travel-build]]. Maps he owns:
[[owned-travel-maps]].

**Before:** Scene Maker `journey` made one Journey scene with a single party marker tile, used only for journeys
played by Stages; no map knew where it sat on another ([[map-maker-design]]).

**Dustin's answers, 2026-11-20. Don't re-ask:**
- Round 1 (04:43 UTC, "let us drag our tokens. recommended all else"): a token per PC with their own picture,
  PCs only (replaces the single party marker); **the players drag their own tokens** (he turned down "only the DM
  moves them"); whenever no battle map is up the table shows the closest map with the party on it, and the GM
  screen painting ([[gm-screen]]) stays for before the recap, breaks and the end of the night; all maps linked
  in one chain, a journey shown on the closest map holding both ends; the trail goes through the towns passed,
  map miles are rough, the book's days and Stages decide the time, roads and rivers as a network later.
- 04:44: Gitzman's fan map (gitzmansgallery.com/shdmotwow.html, 29,952 x 22,528 px) "for everywhere else": yes,
  as the one world sheet every map is tied to and the map where he owns no official one; cut into an overview
  and region sheets of at most 8,192 px; on the PC only, never the repo. The cloud cannot reach that site: the
  picture is UNSEEN, the build's first PC step fetches and looks at it (fallback frame: the Zoo's Empire map).
- 04:45: "tokens for places we've visited": yes, a marker by itself on arrival; heard-of places fainter.
- Round 2 (04:48, "recc" to all five): a drop means "I go there", the DM plays the road, a stop on the way puts
  the token back on its own line (the only time anything but the player's hand moves it); each drags their
  own, "I go along" in words lets the DM bring a token, a far-off drop is asked about before it is a split;
  the same on book town maps; Frohnbach (on no book map) gets a pin he can drag after seeing a picture; the fan
  "WFRP Travel Distances Guide" is used where books are silent, dropped if poor.
- 04:49: "could there be a /map command for players": yes, like /rules, on that player's screen only.

**Design in short:** pure engine `travel-geo.js` + hooks `travel.js` + `map-command.js` in the narrator module;
catalogue `fit` (ties of four or more shared towns, or an exact cut); `journey` ops show, where, set, halt, bring,
route, pin, arrive; digest line for a drop; `status` line. Build 1 = sheet, engine, Reikland + Empire + two more,
tokens, drag, pins, /map, DM guide. Build 2 = other ties, town maps, trail, distance table, sandbox.
Mine, not Dustin's: unlabelled art where the labelled one shows secrets; legs in the player's colour; no snapping.

Build 1's findings and state: [[region-travel-build]].

Related: [[map-maker-design]], [[token-placement-design]], [[map-rebuild-design]]
