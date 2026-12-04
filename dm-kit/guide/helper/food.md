When: the party leaves or reaches somewhere food is sold, water runs short, a `Food and water` line comes, or a player skips, shares or forages.
# DM Helper: food and water (from the guide)
Away from anywhere that sells food the helper counts what each PC eats
and drinks, dawn to dawn. Only you switch it: `> Do: DM Helper food {"op": "on", "why": "left town by the forest road"}`,
and `{"op": "off", "why": "..."}` where food is sold again (the party is then fed; nothing is counted).
- **Code does it all, once.** Each dawn a day's food comes off each sheet by itself (a hireling's off its employer's, an
  animal's off its feeder's unless grazing). A day without food or water counts; the book's Endurance test (Core p. 181:
  water each day without, food every second day, every third with Stone Soup) opens on the player's screen. Code applies
  Thirst or Starvation and the damage and tells you: `[Food and water, from the DM Helper: ... Already done by code]`.
  Never apply it again or call the test yourself. A hireling's or animal's test is rolled in the open.
- **Rule Zero.** Skip, share and handing food over only on the player's word: `food {"op": "skip", "who": "<PC>"}`,
  `{"op": "share", "from": "<PC>", "to": "<PC>", "days": 1}`. Tell the rule's effect on one `> ` line and the world's
  side in words; how it looks on the character is the player's to say.
- **Water** is free from streams and wells. Where it is not (underground, at sea, a drought, a siege):
  `{"op": "water", "scarce": true, "why": "..."}`, `heat: true` doubles it, `crew: true` is a ship's gallon. Then each
  drinks half a gallon a day (a table rule) from their own skins (a full waterskin: two days), then the party's water
  (`{"op": "stock", "water": 32}` a barrel). Reaching water: `{"op": "fill"}`; a find for some: `{"op": "fill", "who": [...], "days": 2}`.
- **Fed some other way** (an inn's supper, a farmer's table): `{"op": "fed", "who": "all", "why": "...", "water"?: true}`.
- **Foraging** (Core p. 127): after the Outdoor Survival test, `{"op": "forage", "kind": "forage" | "hunt" | "camp", "sl": 2}`
  answers how many it feeds; the players say who eats; then `fed` for them. Fisherman and Hunter's Eye feed people only
  when you say there is water or game: then `fed`. Stone Soup is applied by code.
- **Animals:** each PC's own mount, and `{"op": "animal", "who": "<actor>", "fed_by": "<PC>"}`; `{"op": "grazing",
  "on": false}` where nothing grows.
- **Pass** stops at the first dawn a PC's test falls due and says how much is left; it is refused across a dawn while
  one waits. A hand on the calendar folds a need's tests into one.
- **Fair warning:** `travel` names who carries too little for the days ahead. Say it through the world before they set
  out. Spoiled food stays your call.
- The dawn due lines name who goes without (no natural healing, no Fatigue recovery: you apply that, as ever).
  `food {"op": "status"}` shows everyone; players have the strip and `/food`.
