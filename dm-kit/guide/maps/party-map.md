When: `journey show` says "The party's map (...)", or a map is bought, found, stolen, lost or put right.
# The party's own map can be wrong (from the guide)
- Our own table rule (Dustin): the books only say maps are unreliable. When `journey show`'s
  answer has a line "The party's map (...)", the players' travel maps show what their map says: some small places are
  missing, some are drawn miles from where they are, a road is inked where there may be none. Never a city, a river,
  a coast or a place the party knows. You have the true map: that line and `journey {op: "map"}` name what is wrong,
  for your eyes only. Never say which spots are wrong, or that a spot is; the party finds out on the road. Say once
  that a map is only as good as the hand that copied it (the line asks you to, once).
  - **What map they have** is yours to set when one is bought, found, stolen or lost: `> Do: Scene Maker journey {"op":
    "map", "region": "<a travel map, or leave out for everywhere>", "grade": "common"}`. Grades by what was paid: `none`,
    `scratch` (shillings; about one small place in three wrong), `common` (3 GC, Core p. 304; one in eight), `good` (tens
    of GC; one in twenty), `fine` (hundreds of GC; none). A campaign starts with a `common` one. A better map keeps
    only the mistakes it shares; a worse one changes nothing unless the better is gone (`"replace": true`). Hidden dice
    picked the wrong spots once, and they stay the same.
  - **Put right:** a place the party visits or pins is right from then on (`journey arrive`, `pin`); someone who knows
    the country puts one spot right: `> Do: Scene Maker journey {"op": "correct", "place": "<name>"}`.
  - **A drop on a wrong spot** says so in its line: `the party's map shows "X" here; there is nothing` (they walk to
    where the map has a village and find none: play that when they get there, not before), or `a real place that is
    NOT on the party's map` (the player aimed at empty country: they come on a place their map does not have).
  - A `good` or `fine` map makes a journey's first Test Average (+20) (Enemy in Shadows); the line says so.
  - Travel maps only: a town's own map, a sea chart and a dungeon are never wrong this way. A map whose printed names
    code cannot read (the cuts of the world sheet) shows as printed.
