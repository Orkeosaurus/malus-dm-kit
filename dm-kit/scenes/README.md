# Scene summaries

One file a night, `scenes\<night>.md`, `<night>` the date the night began (a gap of 6 hours or more starts a new
one). The DM writes them, two to four plain lines a scene, as a `[note scene]` block in the reply that ends the scene
(a fight is one scene, summarised when it ends); the bridge files them (`panel\notes.py`) and only ever appends:

```markdown
## 3. 21:40 · 13 Brauzeit 2512 IC
At the Crooked Mill: Miri and Gundrik searched the cellar; Hans Muller watched from the race.
They found the brass key under the millstone. (GM) Hans saw them take it.
```

The heading is the bridge's: the summary's number, the real clock and the game date. A summary filed past midnight
carries its day after the clock, `## 4. 00:20 +1d`, so its real time can be read back (#167).

Where, who, what happened, what changed. What the players said their PCs did, never a PC's thought, feeling or plan
(Rule Zero). A line the DM alone should know is marked "(GM)". GM only: never shown to a player.

What reads them (brief `project-files/briefs/world-cards.md`, decisions 7, 8 and 15):
- A fresh conversation in the same night starts from tonight's summaries ("Tonight so far", word for word, 6 KB at
  most), in place of the scribe's notes for tonight.
- The session log paragraph and the recap are written from them first, then the scribe's notes for anything missing.
- The scribe's notes pass (Melchior, or the table hand standing in) has them at its head, and a night's
  story-so-far entry is rolled up from them.
- After the night the file is only searched (Grep `scenes\`), never read in full at a start; the next night's first
  prompt points at it.

The test sandbox keeps its own in `sandbox\scenes\`; a reset moves them to `panel\logs`.
A new campaign moves `scenes\` into `npcs-archive\<campaign name>\scenes\` with the NPC cards.
