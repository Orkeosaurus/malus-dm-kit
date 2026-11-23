---
name: lights-burn-design
description: Design of "lights that burn down" (carried torches, lanterns and candles run on the game clock), started 2026-11-23 - the book burn times found, what exists today, the questions put to Dustin and his answers
metadata:
  type: project
  modified: 2026-11-23T05:57:28.844Z
---

Design thread "Design lights that burn down" (2026-11-23, Fable). Dustin: "start lights that burn" (idea 11 of the
ideas list: torches and lanterns run on the game clock and go dark when spent, where the books give a burn time).
Ends in `project-files/briefs/lights-burn.md` and a spec issue. NOT built.

**Book facts (searched all 19 books in /mnt/project-files/wfrp-library/text; nobody needs to re-read):**
- 4e Core p. 309: Lamp Oil "enough fuel for 4 hours of standard use, or 8 hours of low flame equivalent to a
  candle". Candle lights 10 yards, Lantern 20, Storm Lantern 20 (30 when targeted, a 90 degree arc, or darkened
  altogether; shutters keep wind off the flame), Davrich Lamp the light of a candle. Prices p. 308.
- 4e gives NO burn time for a candle and has NO torch at all in its trappings list (no price, distance or time).
  Torches appear only in the Light spell.
- 4e Core p. 241, Light (petty spell): lasts Willpower minutes, "roughly equivalent to a torch"; may be raised to a
  lantern's light or lowered to a candle's. So a torch sits between a candle (10) and a lantern (20).
- Horned Rat Companion p. 98 (Horror in the Darkness): "One vial of oil keeps a lantern burning for 4 hours at full
  brightness, or 8 hours with the strength of a candle. Make sure you keep note of how many vials..." Same numbers,
  and the only 4e text that tells the GM to track fuel.
- 2e Core p. 117, Illumination table (older edition, the only owned book with these): match 1 round, candle 2 hours,
  lamp 4 hours, torch 1 hour, lantern 4 hours, camp fire "varies"; oil vial = 4 hours (p. 116).
- Core p. 141 Night Vision: +20 yards per level to any light source's distance. Core p. 161: close combat in darkness
  Hard (-20), shooting in darkness Very Hard (-30).
- Silent everywhere: camp fires, hearths, braziers, wind or rain putting a flame out (only the storm lantern's
  shutters are mentioned), how long exploring a room takes.
- NOT searched: the Foundry-only modules' full text (Enemy in Shadows, Winds of Magic, Dwarfs, Tribes, Sea of
  Claws, Imperial Zoo) is on the PC only; their digests in dm-kit/digests say nothing on lights. Owed: a check in
  the build's PC step (also whether any compendium has a "Torch" item).

**What exists today:** Scene Maker `light {who, source, aimed?}` sets a token's carried light (CARRIED table in
dm-kit/foundry/scene-maker.js: candle 10, lantern 20, storm lantern 20/30, torch 20, davrich lamp 10); it keeps no
time, checks no sheet and does not follow the carrier to the next map. Game time moves only by DM Helper `pass`
(answers with clock steps and wage lines) or a hand on the calendar (upkeep.js, lines to the digest). `dress`
douse/light for map fires. Underground maps are dark at every hour; the guide tells the DM to ask each player
what they carry.

**Questions and answers:** round 1 posted 2026-11-23 (seven questions, each with a recommended answer). Answers go here.

Related: [[dungeon-maker-design]], [[dm-helper-clocks-and-wages]], [[dm-doors-lights-tokens]], [[dm-alerts-design]]
