When: a small boat puts out to sea, a voyage is under way (`At sea: ...`), or something lies ahead of a boat there.
# Small boats at sea (Sea of Claws)
DM Helper `sail` does the wind, weather, miles and tests; you tell what it answers. Who steers, rows, navigates or
pushes is each player's word: ask, never pick. Rivers: Death on the Reik Companion. A big ship: `crew-tests.md`.
- **Put out:** `sail {op: "out", boat: "<its sheet>", to, miles, heading: "east", tiller: "<PC>", navigator: "<PC>"}`.
  `from: "<port>"` for miles between two great ports; `coast: true` while land stays in sight (no navigator); `how: "oars",
  rowers: ["<PC>", ...]`; `warm: true` on southern seas; someone with no sheet: `{name: "Old Hans", skill: 45}`.
  Without Sail nobody steers a sailing boat at sea; they may row. The chart: `journey {op: "show", map: "Sea of Claws"}`.
- **Sail on:** `{op: "shift"}` is eight hours under sail, two at the oars, one in a gale or off rocks; `{op: "day"}` goes
  shift by shift to dusk, then the navigator's test (`lighthouse: true` in sight, `bell: true` heard). Use `shift` where
  something will happen. Add what the scene fixes: `seas: "calm" | "choppy" | "gale" | "rocks" | "maw"` (else the
  weather says), `strait: "weak" | "average" | "dire", current: "north"`, `hours: N`, `night: true` (else she lies to at
  dusk), `anchor: true` in a storm, a new `heading`, `to`, `miles`, `tiller`. At the oars `{op: "day", close: true}` ends it.
- **Then `pass` the hours it names**, before anything else sails. It moves the light, food and water.
- **Push it** is a button on the hand's own panel (or `push: 1`, on their player's word; with `day`, for all of it): +1 Move, harder tests.
- **Owed tests** hold the stretch: wait for the gold button; the result comes with your next prompt.
- **Weather on deck is counted by code** on every test of those aboard: never write rain or fog on a `> Test` line.
- **Yours alone:** where she truly is, and what a failed Navigation did. The players see on their "At sea" card what the
  navigator believes. Tell only what they see: no coast where there should be one, the sun on the wrong side.
- **Something ahead:** `{op: "sight", hazard: "rocks" | "shallows" | "iceberg" | "flotsam", at: <yards seen from>, lookout: "<PC>"}`
  (who keeps watch: ask once): three chances to see it, the tiller's test, then the blow. Before rocks that can sink them, show signs first (surf, birds).
  A whirlpool (`"whirlpool"`, `"gentle rotation"`, `"powerful vortex"`, `"maelstrom"`): `{op: "round"}` each Round.
- **On a battle map** with water (north is up) code gives her yards by the wind, and a Manoeuvre test for what lay in her way: cast
  her by name, with her crew.
- **Hull:** `{op: "hull", aground: false}` once pulled free, `snagged: false`, `foul: 0` after a dock.
- **Arrive:** `{op: "in"}`; elsewhere `at: "<where>"`. Then `journey {op: "set"}` puts their tokens there; note on its card where the boat lies.
