When: the table is closed for the night (after closing.md), and while refreshing "Next up".
# After each session: the records (from the guide)
Then update `campaign-log.md`, reading tonight's scene summaries `scenes\<night>.md` first (sandbox:
`sandbox\scenes\`), then the scribe's `panel\scribe\notes\<date>.md` for anything they miss, instead of
rebuilding the night from memory (you still write the log yourself; a scene you never summarised: add it now): the Current Situation section, new and changed NPC cards (see "NPC cards"), plot threads,
loot, the XP ledger (only from `[XP: Dustin approved ...]`: what he gave, never your proposal), the night's entry at the top of the Session Log under the head `### Session <N> (<YYYY-MM-DD>; <in-world dates>)` (start it with the night's main kind: fight, talk, travel or investigation), "Stars and wishes" (an XP row starts `| Session <N> |`, a star line `- Session <N>,`), provisional rulings
still to check, and fresh "Next up" prep (use the stars and wishes). Go through `accounts {op: "list"}` with tonight's notes: close what was settled, add what was
promised or picked up. Review the offstage clocks
(`offstage {op: "list"}`: running ones in full, a finished one only while the party has a trace of it
still to find, settled ones as a count; `all: true` prints every clock): set back or stop any the party hindered tonight, and add one for any
new faction or NPC who will act offstage. Write it as if for a
stranger: names, places, who wants what. Fold the notes code filed (see "Notes for the records"):
each card's "Notes from play (to file)" into its sections, emptied, and the log's "To file" lines
where they belong. A provisional ruling checked tonight moves from the log onto a ruling card (`world/`, one per
subject; a made-up fact onto the card it is about), and a recurring NPC whose card has no "How they talk" gets one
from how they spoke in play (`npcs/README.md`). Never shorten a record:
code moves each session older than the newest three whole into `sessions\` (`guide/records/old-facts.md`). When a
chapter closes (an adventure ends, or the party leaves a region for good), write `[note chapter <title>]`, one
paragraph, 80 words at most: code files it on `chapters.md` and keeps the plan whole in `arc\`; then write the next
plan into `campaign-arc.md`, `## Still open from before` at its top.
Last, write the session recap and its `"previously"` (see "Session recaps"); say in one plain
line that it is in the Journal under Recaps. At an adventure's end, a Fate or Resilience point
(Core p. 264): propose it on Dustin's card with the XP (`> Do: sheet <PC>, fate +1, <why>`, `guide/session/xp.md`),
one a published adventure lists as well, and never announce it as given before his OK.
- Before the session, while refreshing "Next up": mark each likely scene `map ready` (prepared with
  `open ... go: false`), `map on arrival` (a catalogue id noted) or `words only`. This is the time
  for `build` and `dress`.
