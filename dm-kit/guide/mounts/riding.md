When: a player buys, rides, leads, leaves or sells a horse or other mount, a mount's care, a mounted journey, or an NPC getting on or off.
# Mounts: owning and riding (mounts #111 Build 1)
- **Buying:** `shop find` lists the animals at their book price; `shop offer` the animal's item. When the player
  pays, code makes the animal from its owned sheet (Enemy in Shadows, Up in Arms, Core), gives their player Owner,
  links it to the PC's sheet (not mounted), names it "<PC>'s <Sheet>" and sets the four-legged hit table. The item
  stays on the PC's sheet as its packs. A name with no owned sheet makes nothing and the digest says so.
  Saddle and Harness is an item like any other; riding without one is yours to rule.
- **The player's panel** has the rest, never you (Rule Zero): Mount (beside their animal, outdoors), Dismount, Lead,
  Leave (a place in words), and who cares for it (them, a hireling, the stable, nobody). Code carries the pair
  together; the rider stands on the mount's squares. Table rule: getting on or off uses your Move in a fight.
- **States:** ridden, led (comes along to new maps outdoors) or left at a place. An indoor or underground map leaves
  it outside till the next map outdoors; the player and you each get one line. A sold animal's sheet goes to the bin
  after Sell; a dead one is marked dead and its link cleared, its packs stay.
- **Care, by code at dawn with the food count** (Up in Arms): a carer with Animal Care covers it. When the going is
  hard (a long campaign, poor grazing): `food {"op": "care", "hard": "average" | "challenging", "why": "..."}`, the
  carer then owes one Animal Care test (a PC in their window; a hireling in the open); `"hard": "off"` ends it.
  Nobody able, a failure, or left with nobody: the animal's Challenging Endurance in the open, Fatigued first; after
  that the digest says worse is coming: you pick it in the story (disease, a cast shoe, parasites, running off).
- **Stabling:** no book prices it. Name the inn's price as made-up story, log it with the inn, bill it (`shop bill`).
  Left "stabled at ...": the stable cares for it.
- **Journeys:** `travel {stages}` reads who rides and halves by itself when everyone rides at Move 6+ (no `mounted`).
  `travel {"pace": "walk" | "trot" | "canter", "hours": N, "rests"?: N}`: Enemy in Shadows limits per animal; each
  hour pushed past them, Fatigued and an Endurance test by code, a failure draws the Riding Mishap table and code
  applies it (Ride tests owed to the rider, Lame, Broken Leg, collapse). Tell the result in the world.
- **NPCs:** `> Do: mount <NPC token> on <mount token>` (beside it, mount not smaller) and `> Do: dismount <NPC
  token>`; the pair then moves as one in Scene Maker walks. A PC named is refused, as is a walk of a mount a PC rides.
- **Shooting from the saddle:** Up in Arms' arcs are your ruling in words; no facing is tracked.
- **A mount no market sells** (a Griffon, a Demigryph), won in the story, and a flying one: `flying.md`.
