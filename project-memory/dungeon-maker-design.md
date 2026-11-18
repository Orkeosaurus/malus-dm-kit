---
name: dungeon-maker-design
description: Dungeons, caves and themed places made from scratch (2026-11-18): Dustin's five answers, the theme rule (land + maker), design plan and status
metadata:
  type: project
---

Same thread as [[map-maker-design]] ("Let the DM make maps on the fly"); extends the Scene Maker.

**Dustin, 2026-11-18 06:07 UTC, his words): "work on being able to make dungeons
from scratch. caves, etc".** Design on Fable in the same thread. He answered "recommended" to
all five (06:16 UTC), don't re-ask: 1 code draws each cave/dungeon as ONE picture from the rock
and floor art on the PC (not AI); 2 allowed DURING play (seconds), unlike built rooms; 3 the DM
names the rooms the story needs, the tool lays them out with random twists, same name = same
map; 4 dark, players see only by torch or lantern, rooms appear as they go; 5 kinds first: caves,
stone dungeons and crypts, sewers, mines; forest/road/river ground later. PLUS (06:16, his words): "it
should also adhere to the theme of where the place is. so like a skaven tunnel would be different
from a dwarf tunnel" and (06:17) "a town in kislev would have snow covering the ground and be more
slavic style" = a THEME on every place: the land it is in + who made it. Art survey + canvas probe by Remote
Control in the drop's results\dungeon-survey\. Brief: /mnt/project-files/briefs/dm-dungeon-maker.md.

Book facts for lights (Core p. 308): candle 10 yards, lantern 20, storm lantern 20 (30 aimed, 90
degree arc); Core 4e has no torch entry. Night Vision talent: needs a faint light, sees 20 yards
per level and adds 20 yards per level to light sources. Skaven lore is owned (Horned Rat
Companion); Dwarf Bundle and greenskins digest too; NO Kislev book is owned, so Kislev is look
only (snow, timber), no invented lore.

**Status 2026-11-18 06:20 UTC:** survey running on the PC; brief being drafted (Fable). Build on Opus.

Brief DRAFTED 06:25 UTC (all but the art section): actions `make` (kinds cave, tunnel, dungeon,
crypt, sewer, mine; outdoor kinds in Build 3), `light`, `theme {land}`; themes are rows in
`scene-maker-themes.json` (makers + lands), three builds, preview pictures to Dustin early.

**Survey + probes back 06:35 UTC; brief READY.** PC has stone/cobble/plank floor textures,
Foundry's 30 door pieces, Monk's bone piles, JB2A fires/webs; it has NO rock, earth, grass, snow
or water textures, no pillars, coffins, rails, log walls. So themes use textures MADE BY CODE as
the always-there fallback. Decision card to Dustin: fetch FA's FREE cave and nature art (route
`Malus DM\foundry\fa-fetch-tutorial.py`)? Fetch nothing without his yes. Probe: code-made
4000x3000 cave picture + upload works on v14 in 1.2 s; the bridge's execute-macro runs in
DUSTIN'S Gamemaster window (encode blocks it ~1 s); v14 background lives on `levels[0]`.

**Dustin on the first previews (06:43 UTC):** "they look kind of mid", "theyre too linear", "no
the textures are fine", "they dont feel lived in", "think about the functionality, what are they
servicing?" Brief got a "Function first" section: every place starts from a PURPOSE (hold, burrow,
hideout, mine, prison, lair, tomb...), roles with depth and must-touch rules, a hub with wings and
annexes (no chain), needs added for the folk who live there, rooms furnished for their use and
worn by it, `now:` for squatters. First engine + previews in /mnt/project-files/builds/dungeon-maker/.
