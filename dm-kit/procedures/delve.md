# Delve: an underground journey
For a day or more underground. The Dwarf book as written (journal "Adventuring Underground";
`books/foundry_wfrp4e-dwarfs.txt`). Stages above ground: `travel.md`. Tables: the DM
Helper's `table` (names in `digests/tables-index.md`); it keeps no Stage count.

1. **Stages.** One a day: 8 hours on the move, about 13 miles. The book's route table gives
   Stages for known routes. One PC may make a Challenging (+0) Navigation Test at the start, +2 SL
   with a decent map: on a pass, one Stage fewer, minimum 1.
2. **Each Stage, in this order:**
   - **Tunnel Conditions,** by where the party is this Stage: `table {name: "Underground Tunnel
     Conditions (Ungdrin Ankor | Dwarfen Frontier | Dread Warrens)"}`; its rule in a `> ` line:
     - Patrolled: +10 to Make Camp; Recuperate allowed; the Encounter roll draws two Encounters
       and the players pick. Fights here: Illuminated, Rock Solid.
     - Maintained: Recuperate allowed. Distant Light, Rock Solid.
     - Deserted: +1 SL to Perception by hearing, -1 SL to Cool, for the Stage. Pitch Black, Weathered.
     - Crumbling: each PC in turn a Challenging (+0) Athletics Test; on a fail the player picks
       Fatigued or +2 Instability (each rise: an Instability roll, step 3). Distant Light, Flimsy.
     - Occupied: each PC an Average (+20) Stealth (Underground) Test. All pass: unnoticed. Any
       fail: a pursuit at Distance 2, +1 for each PC who passed (`pursuit.md`). Distant Light,
       Weathered.
   - **One Delving Endeavour each,** asked of each player by name (Rule Zero), in the order they
     like. A failed test: Fatigued, until the delve ends or a Make Camp succeeds.
     - Find Water: Challenging Outdoor Survival; water for 1 + SL days.
     - Keep Watch: Challenging Perception; nobody Surprised till the next Stage, +20 against
       Lurking Danger.
     - Make Camp: Challenging Heal or Outdoor Survival; removes 1 Fatigued, +1 per SL.
     - Map the Route: Challenging Trade (Cartographer) or Difficult Art (Drawing), every Stage; a
       finished map is worth 1 GC and +20 on this route next time.
     - Recuperate: no test; heal TB extra Wounds a day. Patrolled or Maintained, not Fatigued.
   - **Encounter.** 1d10 (`> Roll for <PC>: 1d10, the tunnel's luck`); 8 or more: `table {name:
     "Delving Encounters Table"}`. A fight still needs a reason in the story and fair warning.
   - **Narrate** the Stage in a few beats, then `pass` its day.
   - **The mine train (Dustin, #214).** Where your story has rails and a Mining Carriage (the Dwarfs book; where rails
     run is yours to tell), the party may ride one Stage: `> Test for <PC>: Drive, Challenging, riding the rails` for
     whoever drives. Passed: no Encounter roll that Stage. Failed: the Stage as usual. On a map, `cast` it by name
     (`carts: 2` hooks carts on: +100 carried, -1 Move each). A Critical on it derails it: no `> Move:` of it works
     until it was lifted back in the story (how is yours; no book test), then `> Do: rails <carriage>`.
3. **A fight underground.** Say these in `> ` lines before the first blow:
   - Space: Rathole (Average Size crawls, Prone by choice; Skaven, Goblins and Contortionist or
     Strider (Rocky) Walk), Underpass (-10 to movement Tests; a Fumble may be 8 Damage to the
     head and Stunned instead of Oops!), Grand Cavern (no rule). Rathole and Underpass:
     no Dodge without Enclosed Fighter, -20 with weapons of longer than Average Reach.
   - Visibility: Pitch Black (-3 SL to anything sight helps, even with Night Vision; faster than a
     Walk is a Challenging Athletics Test at -3 SL), Distant Light (Night Vision sees 20 yards a
     level; others -2 SL melee, -3 SL shooting), Illuminated. The only light-bearer: -10 to sight
     Tests, +20 to shoot at them.
   - Integrity: Rock Solid, Weathered or Flimsy. An act that risks a collapse (a Fumble, Run or
     knock-down by a creature of Average Size or more, blackpowder, a blast, a crewed weapon, a
     tremor) draws its `table {name: "Instability Risk: <act>", mod: 10}` (Weathered) or `mod: 20`
     (Flimsy). Decrease Integrity: one step worse (Flimsy: a Minor Collapse). Minor Collapse:
     1d10 Damage to the head for whoever caused it and all within 3 yards; a Difficult Dodge
     takes 1 + SL off. Cave-In: 1d10 + 10 to the head and Prone for everyone in the fight; each
     trapped creature one Average Endurance or Lore (Geology) Test; 10 SL in all digs out.
     Fate: spent as the rocks fall, a PC reaches an intact tunnel; spent after failing to dig out,
     an NPC rescues them. Damage by `> Damage:` lines.
4. **Arrival:** `travel.md` step 3.
