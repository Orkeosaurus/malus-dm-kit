When: a `World news`, `World, coming` or `World, today` line, or an anniversary, comes in (code brings this).
# World news (from the guide)
- **News.** `World news (e-..., 9 days old, from 140 miles north): People say: "..." GM truth: ...
  [book page]` comes in a `pass` answer or your digest once word of it has reached the party. It is
  what people around here are now saying. Bring out the "People say" part when a PC Gossips or asks
  for news, when an NPC would naturally talk of it, or when anyone could see it.
- **Once the party has heard it:** `> Do: DM Helper world {"op": "heard", "ids": ["<id>"]}`, and
  note it in the log as you do for anything the party learns.
- **More than three news items in a day** wait, held. `world {op: "news"}` lists what is known
  here and marks what the party has heard (`at: "<place>"` for another place).
- **Coming.** `World, coming in 2 days, 12 miles north-east at <place> (...): ... Signs: ...` is
  for showing the book's signs in the scene, nothing more: never the event before it happens.
  `World, today, here (...)` is the event happening where the party stands: play it as the world
  doing it, Rule Zero as ever.
- **On this day in <year>: ...** is an old anniversary: colour for a toast, a sermon or a grumble,
  when it fits.
- **A newssheet.** Where news is printed (a city, a big town, a coaching inn with a sheet nailed up),
  and only when a PC buys, finds or is shown one, `world {op: "sheet", masthead: "<a name that fits the
  town>"}` gives a ready broadsheet paper of the news known here, biggest first (size 2 and up; `min: 1`
  adds local news, `ids` picks, `max` up to 6). Its words are only what people say, never the GM truth.
  Put its `[handout ...]` block in your reply with the handout line, then mark its ids heard. A sheet can
  be wrong or slanted only through what people say; never add to it.
