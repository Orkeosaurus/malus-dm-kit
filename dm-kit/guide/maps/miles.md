When: how far it is between two towns, when the owned books give no distance or days.
# Miles between towns (from the guide)
- **Miles between towns from a fan table** (Dustin, 2026-11-20): `books/fan_travel_distances.txt` is
  the text of Jackdays' "Travel Distances in the Empire", a fan-made table, not a book: about 280
  routes between the Empire's towns and out to Marienburg, Kislev, Bretonnia, Norsca, the dwarf
  holds and the Border Princes, by road, river (up or downstream, naming the river or canal) or sea,
  each with three figures in miles: the average, Gitzman's map's, the official maps'. Grep both towns:
  the Grep tool, pattern `altdorf.*nuln|nuln.*altdorf`, path `books/fan_travel_distances.txt`, case ignored. Use the average only
  where the owned books give no distance or days, and name it when you say it ("about 90 miles by
  road, by a fan-made table"). How long it takes still comes from the travel rules
  (`procedures/travel.md`). No file or no line for that pair: the map's miles.
