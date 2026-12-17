When: after an `offstage` call (code brings this with its answer), or choosing a clock's pace, or moving, delaying or editing one.
# Offstage clocks: the ops and the paces (`offstage`) (from the guide)
- `pace`: "dice" (default: a hidden d10 each game day, a step on 8+; `speed` "slow" 10 / "steady" 8+ / "fast"
  6+), "dates", "every" (with `every: N` days), "manual". "Dice" pace is a table rule, not a book rule (about
  one step every three days).
- Then `op: "list"` (`all: true` for finished clocks in full), `"advance" {id, by?}`, `"setback" {id, by?}`
  (undo steps whose trace isn't found) or `{id, days: N}` (delay), `"pause"`/`"resume" {id}`, `"found" {id,
  step}`, `"edit" {id, steps}` (the steps not yet reached), `"remove" {id}`, `"clear"`.
- A fallen PC's own clock: `add` with `fallen: "<its name>"` (three to five steps, each with a trace; its last step
  waits for the old player's new character): `guide/corruption/hook.md`.
