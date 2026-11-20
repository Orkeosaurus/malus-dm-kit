---
name: region-travel-design
description: Region maps for location and travel (design started 2026-11-20): Dustin's rule, which travel maps he owns and where the files are, what the Journey scene already does, round 1 questions and answers
metadata:
  type: project
  modified: 2026-11-20T04:25:46.439Z
---

Thread "Use region maps for travel and location" (design on Fable, started 2026-11-20). Dustin's rule
(2026-11-20 03:56 UTC): "use the region maps to show us where our tokens are in the world and for travel
between regions". Ends in a brief at project-files/briefs/region-travel.md for an Opus build.

**What exists today (Scene Maker Build 2, [[map-maker-design]]):** `journey {show, move, pin, where}` makes ONE
"Journey" scene from an owned region map with a single party marker (a tile, nobody owns it), pins only for
places the party knows, a private gazetteer of the module's own pin names. The DM guide tells the DM to use it
only for a journey played by Stages, so in practice it is hardly ever up. The catalogue knows five region maps
(reikland, barony-bohrn, altdorf-bogenhafen, saponatheim, middenland) and four towns; nothing links one map to
another, so there is no "where are we in the world" and no crossing from one map to the next.

**Travel maps Dustin owns (looked at on the PC 2026-11-20; files under Data\modules\<module>\...):**
- Old World level: `wfrp4e-dwarfs/assets/maps/karaz-ankor(-unlabeled).webp` (Empire, Bretonnia's edge, Border
  Princes, Badlands, World's Edge Mountains, Dark Lands; 7087x10004); `wfrp4e-tribes/assets/maps/tribes-map.webp`
  (same land with every greenskin tribe marked, no unlabelled version: DM's eyes only).
- Empire level: `wfrp4e-zoo/assets/maps/empire-map.webp` (the whole Empire with every province and town named,
  printed bar 0 to 150 miles; 4232x2739); `wfrp4e-soc/assets/maps/sea-of-claws(-unlabeled).webp` (the north
  coast, Norsca, the Wasteland; 13867x8799).
- Province level: Core `maps/reikland.webp` (has small Empire and Old World insets printed on it);
  `wfrp4e-middenheim/assets/maps/middenheim-surrounds(-unlabeled).webp` (Grand Duchy, bar 0 to 20 miles);
  `wfrp4e-soc/assets/maps/nordland.webp` (coast from L'Anguille to Salkalten, bar 0 to 300).
- Local: EiS altdorf-to-bogenhafen, saponatheim-duchy (both with unlabelled versions), Core barony-of-bohrn,
  Zoo expedition-1..3 (crops of the Empire map for its three expeditions).
- No region maps in Up in Arms or Winds of Magic. No own map for most provinces (Averland, Stirland,
  Talabecland, Ostland...), Bretonnia, Kislev, Tilea: those are only on the Empire or Old World map.
- The campaign's own town Frohnbach is on no book map; the party starts on a Reikwald road half a day short of it.

**Round 1 asked 2026-11-20 (five questions, each with a pick); answers: see below when they come.**
1. A marker for each PC with their token picture (replaces the single party marker), PCs only.
2. The DM's tool moves them, only after the players said where they go; players can't drag them.
3. The closest map that shows where the party is, is the resting view whenever no battle map is up; the GM
   screen painting stays for before the recap, breaks and the end of the night.
4. All owned maps linked in one chain (Old World > Empire > province > local > town); the view steps out to the
   Empire map to cross a border and back in on arrival.
5. The marker goes through the towns passed and leaves a dotted trail; miles are rough, the book's days and
   Stages rule; marking every road and river is left for later.

Overview picture for Dustin: /mnt/project-files/previews/region-travel/owned-travel-maps.jpg (not in the repo:
premium art).

Related: [[map-maker-design]], [[token-placement-design]], [[gm-screen]], [[map-rebuild-design]]
