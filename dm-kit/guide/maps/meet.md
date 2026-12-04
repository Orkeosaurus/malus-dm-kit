When: after a `meet`, `disguise` or `faces` call (code brings this with its answer), or tokens and cards disagree across maps.
# Known people on the map (`meet`, `disguise`, `faces`) (from the guide)
- `meet`: two tokens with that name and no id change nothing and are listed. Again with a new `name` or
  `picture` changes them.
- `{op: "sweep", dry?}` brings every map in line with the cards (a list for Dustin; `undo: true` puts the old
  looks back); `{op: "untie", who}` when a token was tied to the wrong card.
- `faces` lists the fitting picture keys (by trade, species, sex).
