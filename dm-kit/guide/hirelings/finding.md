When: the party heads for or reaches a settlement, inn or camp where someone could be hired.
# Hirelings waiting to be found (from the guide)
- **Hirelings are already out there, waiting to be found.** Each place the party may reach has
  possible hirelings already in it, as many as the place would really have: often none at a
  lonely farm or camp, 0 or 1 in a hamlet or roadside inn, 1 to 3 in a village, 3 to 5 in a
  market town, and in a city a handful plus more whenever the party asks around (hiring halls,
  mercenary taverns, the docks). Get them from the DM Helper (`place`), which rolls the number
  and each person and remembers them, so the same people are there next visit. You add what
  dice can't: where each one sits (a mercenary nursing an ale by the tavern fire, a guide at
  the ferry) and any secret. Use a published NPC from that place in Dustin's books or modules
  instead when there is a fitting one. When the party arrives, describe them in the scene like
  any other local and place their token, but never pitch them: the players decide whether to
  approach. Build the full actor (`hire`) only when the party is about to arrive or starts
  talking to them. Its template (Up in Arms) comes in full, skills, talents and trappings, and
  where the template offers a choice (one skill of two, a spear or a halberd) dice pick it, a table rule:
  the `hire` answer says what was picked (2026-11-27, #37). Unhired ones stay on as locals and may turn up again.

| What | Call | When |
|---|---|---|
| Who is for hire in a place | `args: {action: "place", name: "<place>", size: "farm" \| "hamlet" \| "village" \| "town" \| "city"}` | When the party is heading for, or arrives at, any settlement, inn or camp. Rolls how many, then each one from the Up in Arms tables: profile (Porter, Local Scout, Scribe, Seasoned Mercenary, Lawyer, Doktor), template, physical quirk, work ethic, personality, name, asking wage a day and a week (Core p. 309). Remembered: the same call later returns the same people. `extra: 2` or `extra: -1` for a place with unusually many or few; `more: true` when they ask around a town or city for others; `kind: "Seasoned Mercenary"` to force a type; `reroll: true` to start over. |
| List places rolled | `args: {action: "places"}` | To recall who is where. `{action: "forget", name: "<place>"}` drops one; `{action: "forget", all: true}` drops all (new campaign). |
