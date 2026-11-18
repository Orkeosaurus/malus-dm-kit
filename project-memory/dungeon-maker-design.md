---
name: dungeon-maker-design
description: Dungeons, caves and themed places made from scratch (2026-11-18): Dustin's answers, function-first design, makers/lands, what is LIVE and what is next
metadata:
  type: project
  modified: 2026-11-18T11:40:00.000Z
---

Same thread as [[map-maker-design]] ("Let the DM make maps on the fly"); extends the Scene Maker.
Brief: /mnt/project-files/briefs/dm-dungeon-maker.md. Ideas page: https://claude.ai/artifact/YT3fQCbiBYDSpUbJodq5J4

**Dustin's decisions (2026-11-18, don't re-ask):** "work on being able to make dungeons from scratch.
caves, etc". Five "recommended" answers: code draws each place as ONE picture from PC art (not AI);
allowed DURING play; DM names rooms, tool lays out with twists, same name = same map; dark, seen only
by carried light; kinds first caves/dungeons/crypts/sewers/mines, outdoor later. THEME = land + maker
("a skaven tunnel would be different from a dwarf tunnel"; Kislev town = snow, slavic look, no
invented lore: no Kislev book owned). On previews: "too linear", "dont feel lived in", "what are they
servicing?" ("textures are fine") -> function first. "a dwarf hold would have to have very wide rooms";
"work on vampire, tomb kings, goblin/orc looks"; "the dm should also be able to improvise".

**2026-11-18 12:14-12:20 (Dustin):** "Orcs wouldn't have human buildings" (built: huts for orc/goblin/beastmen, scratch only);
"you're drawing those maps and not using the tools at your disposal"; RULE "dont draw for maps if theres a better
pre-made option" -> rebuild painting on FA art (fa-free got Woodlands/Mountain/Swamp/Underdark/walls/palisades at 06:40 UTC).

**Book light facts (Core p. 308):** candle 10 yd, lantern 20, storm lantern 20 (30 aimed, 90 deg); no
torch entry. Night Vision: needs faint light, 20 yd per level.

**LIVE on the PC (tested in Foundry, main ea24465, 07:50 UTC):** Scene Maker actions `make`, `light`,
`theme`. Engine `scene-maker-dungeon.js` + looks `scene-maker-themes.json` (in deploy-map). Purposes
(hold, outpost, burrow, lair, cave, hideout, cellars, prison, mine, tomb), hub + wings + annexes,
rooms furnished by use, makers natural/human/dwarf/skaven/orc/goblin/beastmen/vampire/tombkings/
undead/cult, maps up to 72x54, DM rooms {name, use, off, side} + `only`. Make ~2.5 s. Upload needs a login under 24 h old (else press F5). Sources and tests in
/mnt/project-files/builds/dungeon-maker/ and repo branch cloud/dungeon-maker (cloud can't push main).
Test left a Core "Goblin" actor in folder "Places: cast".

**DM kit CLAUDE.md** has make/light/theme rows; NPC rule bullet (a4e1e9d). **Build 2 LIVE** (main 9229f30): crypt/sewer/mine kinds,
`now:` squatters (traces only, never tokens), fallen roofs, channels/sumps/rails. **Build 3 (outdoor)**: kinds village, farm, camp,
clearing, road, riverbank, ruin; lands reikland/kislev (winter + palisade + log corners by default)/mountains/marsh/forest/south;
`season`; outdoor makers dwarf/orc/goblin/beastmen; fences sight 0; daylight by hour. Sources on branch cloud/dungeon-maker-b3
(6367997), install notes builds/dungeon-maker/install-build3.md (also has the 2 build 2 fixes). LIVE and tested in Foundry: main 3cf703e (11:42 UTC); makes 0.9-2.2 s, 0 tokens.
Previews sent: previews/previews-outdoor.jpg. Scratch engine: edit outdoor.js then re-splice (never splice an old outdoor.js: it
once wiped fixes). **Art-first rebuild (12:20-12:45 UTC, scratch, not installed):** themes.art/artFit tables, drawThing/drawBit/trees/palisade/fence/bridge/ruins/roofs/ground/water use FA art, JB2A campfire/brazier tiles over cold pits (fireTiles); 15 free leafy trees fetched to fa-free (no free snow textures exist; free tents exist). Dustin saved skill `battlemap-procgen` (12:43) after "maybe procedural generation skills would help".
**Next/polish (RC notes):** mill has no wheel and sits back from the river; no reeds; orc camp has no bones and neat ridge tents; ruined tower drawn square; land rows for find/open (winter versions of ready maps).
