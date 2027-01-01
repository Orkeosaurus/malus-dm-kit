When: after a `cast` call (code brings this with its answer), or casting someone with a card, a picture or a hidden face.
# Casting people onto a map (`cast`) (from the guide)
- `role` puts them where that kind of person stands (innkeeper behind the bar, patrons at the tables, a smith at
  the forge, a guard by the door, horses in a stall or pen, a sleeper in a bed, a lookout on high ground); `at` is
  a spot, a room, an area, a way in, `{door: "<name>"}`, `{near: "<token>"}`, `"out of sight"` or `[x, y]` yards;
  for foes so far off, `{near: "<token>", yards: 8}` (`side: "east"` too, if it matters): in that one's sight, with no
  wall or fence between. An answer with OUT OF SIGHT: move them before you tell of them;
  `together: true` keeps a group close.
- A mounted NPC: `on: "<mount's exact name>"` (`{name: "Goblin", on: "Giant Wolf"}`) makes the mount under each rider and
  seats them; the pair is put on its spot (no walking in) and moves, shows and hides as one (`guide/mounts/fights.md`).
- Nobody lands on a wall, furniture or another token; when the map lacks what was asked the answer says where
  they went instead. An unclear name returns the choices.
- A carded person: `card: "<slug>"` (or a `name`/`label` that is a card's name ties by itself), `as: "Hooded
  man"` the stranger's description (`label` means the same), `picture: "<key>"` a uniform the eye can tell,
  `face: "hidden"` (hooded, masked, in the dark), `known: true` (known on sight). They arrive as the party knows
  them: a stranger, or themselves once met.
