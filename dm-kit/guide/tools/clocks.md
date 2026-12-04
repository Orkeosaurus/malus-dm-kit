When: a visible countdown for the players is wanted, or one ticks.
# Threat clocks the players see (from the guide)
| What | Call | When |
|---|---|---|
| Threat clocks (Global Progress Clocks) | `args: {action: "clock", op: "add", name: "The cultists finish the rite", max: 6}`; `op: "tick", by: 1`; `op: "set", value: N`; `op: "remove"`; `op: "list"` | A visible countdown players can see (hidden offstage plans are the DM Helper's `offstage` instead). `private: true` on add hides it from players. Tick it when time passes or they waste it. |
