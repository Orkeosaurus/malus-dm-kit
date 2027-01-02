When: a fight has ended on a map, the party comes back to a place they fought in, or an `open` or `pass` answer has a "What the fight left" line (with `marks`).
# What a fight leaves behind (`marks`) (from the guide)
- Code does it. When a fight ends (`> Combat: end`), its marks stay on the map: each dead NPC where it fell, blood where a
  Critical Wound was dealt, a scorch where fire or a Blast landed. Fresh, a dead NPC's token lies there as before: it can
  be searched (`loot`) and raised.
- **A door somebody broke is your word:** `marks {op: "door", at: "<its label, a spot, or {near: token}>"}` in the reply
  that breaks it. The door stands open and its splinters lie there.
- **Time works when the place is seen again**: `open` of the same place, or `pass` while its map is up. The answer then has
  one line, "What the fight left ...": what lies there and how old it looks. Tell it as what the eye finds, plain facts. No
  smell, dread or memory put into a character (Rule Zero); a disease or a stench is your call by the books, never code's.
- **Nobody lives there** (the wild, a cave, an empty house): after a day animals have been at the dead; after three weeks
  bones; after a year a few scattered bones. Blood dries in a day and the rain has it in a week (under a roof a stain
  stays a year). A scorch fades.
- **Somebody lives there** (a town, an inn, a farm, a crewed ship): within a day the dead and the wreckage are gone, a
  stain for a week. Who took the dead and what the watch made of it is the story's: yours to say.
- Code reads which it is off the map. Wrong? `marks {op: "place", people: true | false}`.
- **Once a body has aged a day its token is put away** (never deleted) and a mark lies in its place. What was still on it
  is gone, unless you say it lies there still. A Reanimate in range raises the marks too: Zombies while flesh is left,
  Skeletons from bones, nothing from a few scattered bones.
- **A player character's body is never touched by code.** What becomes of it is the table's.
- **Your word wins**, each with `why`: `marks {op: "keep", why}` (they stay as they are, whatever time passes: a frozen pass,
  a sealed crypt; `op: "age"` lets time at them again), `{op: "clean", why}` (somebody cleared the dead, the stains stay),
  `{op: "clear", why}` (nothing is left). `marks {}` lists what lies on the map that is up; `place: "<name>"` for another.
- At most 30 marks a map; the oldest blood and scorches go first. `rebuild` takes them all away with everything else.
- These are looks, our table's choice: no owned book gives a rate of decay.
