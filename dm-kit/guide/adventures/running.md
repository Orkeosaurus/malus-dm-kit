When: starting a loaded adventure, a `[Started adventures ...]` block, a part done or the last part loaded near its end, an adventure finished (code brings this with an `adventure` answer and with that block).
# Running a loaded adventure: the pack and its course (from the guide)
- **What a pack holds** (`adventures/README.md`): `outline.md` (the whole adventure on one page),
  `parts/` (the plan of each part), `scenes/` (one file of notes per place or event, always the same
  ten headings), `cast.json`, `clues.json`, `clocks.json`, `gaps.json`, and cards in `npcs/` with
  `adventure: <slug>`. Every fact carries the book's lines and page.
- **Start it** when the party takes its hook: `adventure {op: "start", slug}` (DM Helper). It marks
  it started on today's game date and adds the book's offstage clocks, hidden. Its answer lists any
  clock step due that same day: play those as the book has them and `offstage advance` each when it
  happens. `adventure {op: "list"}` shows what is loaded, waiting, started or finished.
- **Before each session**, for each started adventure, read its `outline.md` and its current part
  (a new conversation's first prompt lists them under `[Started adventures ...]`), with the campaign
  plan. A part done: `adventure {op: "part", slug, n}`; it starts that part's own offstage clocks,
  counted from that day. A long book is loaded a part or two ahead: a part not loaded yet is Dustin's
  word ("load the next part"). When `part` or the first prompt says the party is in the last part
  loaded, tell him in one `> ` line as they near its end (Check Malus shows it yellow too).
- **What play changed.** A part loaded after the party has played marks, on `Play:` lines, what the
  campaign log and the cards say play changed (who is dead, what burned, what the party knows). The
  book's words beside them stay as the book has them; play wins at the table.
- **Finished:** `adventure {op: "finish", slug}` stops its clocks still running and takes it out
  of the reading. Its maps, sheets and cards stay; clearing them out is only on Dustin's word.
