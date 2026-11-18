# DM kit text for dungeon maker build 3 (outdoor places by land, snow)

Applies to the DM kit's `CLAUDE.md`, section "Places on the fly (Scene Maker)".
Backup first: `CLAUDE.md.pre-make-b3.bak`. Three exact replacements; if any `old` text is not
found exactly once, change nothing and report it.

1. old: `kind: "cave" \| "tunnel" \| "dungeon" \| "crypt" \| "sewer" \| "mine", by?, purpose?, folk?, rooms?, only?, size?, state?, now?, features?, land?, lit?, go?}`
   new: `kind: "cave" \| "tunnel" \| "dungeon" \| "crypt" \| "sewer" \| "mine" \| "village" \| "farm" \| "camp" \| "clearing" \| "road" \| "riverbank" \| "ruin", by?, purpose?, folk?, rooms?, only?, size?, state?, now?, features?, land?, season?, lit?, go?}`

2. old: `(`features: ["no collapse"]` for none, `["collapse"]` to ask for one). |`
   new: `(`features: ["no collapse"]` for none, `["collapse"]` to ask for one). Outdoor kinds (village, farm, camp, clearing, road, riverbank, ruin) take the land's ground, roofs and trees, and snow in winter (`season: "winter"`; Kislev is winter unless you say `season: "summer"`); `by: "dwarf"` gives stone and slate, `"orc"`, `"goblin"` or `"beastmen"` a camp of their own. They get daylight by the hour. Their buildings have walls and a door; the insides are words (or `build` in a break). |`

3. old: `- A place no book scene and no ready map fits (a cave, a burrow, a cellar, a crypt, a hold):`
   new: `- A place no book scene and no ready map fits (a cave, a burrow, a cellar, a crypt, a hold, or outside: a hamlet, a farm, a camp, a clearing, a ford, a ruin):`
