# Player handouts: papers

Letters, wanted posters, notes and maps the players get to read and keep. Each one is a **paper**: one file,
`handouts/<id>.json`. While Foundry is open with a GM logged in, the "Talk to the DM" panel picks it up
within a few seconds.

**A paper with no `"for"` is prepared** (issue #28, 2026-11-26): nobody has it, and nothing of it exists in
Foundry, so no login can find it early. The DM writes it in prep and hands it over in play with a line in
its reply, which the bridge cuts before anything is shown or spoken (`panel/handouts.py`):

```
> Handout for <PC>: <id>             that PC now holds it, and reads it
> Handout shown to <who>: <id>       they read it; the holder does not change ("Miri and Lambert", "everyone")
> Handout gone: <id>, <how>          nobody holds it now (burned, taken by the watch, left on the bar)
```

Then the table's GM window:

1. makes a journal entry in the **Handouts** folder (Journal tab),
2. lets only its readers' players open it (everyone else, None), for good, also after it is gone,
3. opens it on their screens and puts a private "You receive: <title>" line with an Open button in their
   chat (a PC played from the GM window gets both there while its player login is off),
4. draws where it is at the top of the open paper: "In your hands", "In Miri's hands", or "No longer in
   the party's hands: burned in the grate" (a paper that never had a holder says nothing).

On a Gamemaster login (never the hidden Claude login) a paper not read by the PC played from that window
never opens by itself, and opens covered: "For Miri only." and a Show button for that viewing. A paper the
whole party has read, a recap and "People you've met" are never covered.

Who holds and has read what is kept by the bridge in `papers.json` (never edit it): each paper's holder,
how it went, its readers with how each came to read it, and when (real time, in-world date, scene).
`status.md` is the DM's readable copy, one line per paper. A line that cannot be carried out (no such
paper, a file with an error, a name that is no PC) changes nothing, and the DM's next prompt says why.

## Reading, notes, Show and Give, /papers (Build 2, 2026-11-26)

- **Reading by the book** (Core p. 142, `table-rules.md`): a paper's `text` is written in its `"language"`
  (default the common tongue, Polyglot's default language; `"plain"` for none; recaps are plain unless
  they name one). Each line goes into a Polyglot journal span, so a player whose PC lacks the Read/Write
  talent or that language sees script; Polyglot decides from the sheet, so a PC who learns to read later
  reads old papers at once. The Gamemaster window reads everything. A picture with `"written": true` (a
  book's letter: `book-handouts.json` says which) is blurred for such a player, with "You can't read
  this. Someone who reads <language> could." A `poster` is never blurred. `"seen"` (what anyone holding
  it sees without reading: the seal, the paper, the hand) and `caption` are always plain. The DM's next
  prompt says once per paper and PC who cannot read it.
- **Notes:** `"notes": {"Miri": "The seal is a forgery: the wax is too bright."}` becomes a page "What Miri
  noticed" inside the paper that only Miri's player login sees, opened on their screen when it is added
  or changed. Changing notes never shows the paper itself again, and notes do not go with the paper when
  it is shown or given. On a Gamemaster login another PC's note is folded, with a Show link.
- **Show to... and Give to...:** the holder's player has both on the open paper, each listing the other
  PCs. Show makes them readers (it opens on their screens, "Miri shows you: <title>"); Give does the same
  and moves the holder, after "Give it to <PC>? You will no longer hold it." The player's window asks the
  table's GM window, which asks the bridge (`POST /handout-move`); with no Gamemaster window open the
  button says it can't. The DM is told on its next prompt and takes no turn for it.
- **`/papers`** in the chat: on that player's screen only, "In your hands" and "Read before", each a link
  that opens the paper. It posts nothing. The DM Helper's `status` has a line `Papers: Miri holds 2: ...`.

```json
{ "title": "A letter sealed with black wax", "language": "Khazalid",
  "seen": "Heavy paper, sealed with black wax pressed with a hammer and anvil.",
  "text": "To the bearer: the debt is called in.\n\nKazad Grung remembers.",
  "notes": { "Gundrik": "The hand is old-fashioned: a clan scribe's, not a merchant's." } }
```

**A file with `"for"` works as it always has:** its names are readers (shown once, as before), and it has a
holder only if it says `"holder"`. Recaps (`"for": ["all"]`) are for everyone.

The test sandbox has its own: `sandbox/handouts/<id>.json` (and its own `papers.json`, cleared by the
sandbox reset), same format, served as `sandbox-<id>` into the folders "Sandbox handouts" and "Sandbox
recaps" (`sandbox/SANDBOX.md`). Never put a sandbox handout here, and a sandbox paper named in the
campaign (or the other way round) is refused.

Change the file and the journal is rebuilt and shown again to the old way's readers. In play the DM writes a new paper as a
`[handout <id>]` block in its reply; the bridge writes the file once its JSON parses (`panel\notes.py`, 2026-11-26). Deleting the file
leaves the journal in Foundry (ask Dustin before deleting journals). Files starting with `_` are ignored,
and so are `papers.json` and `book-handouts.json`.

## The books' own handouts

`book-handouts.json` lists every installed module's handout pictures (`Data/modules/<id>/assets/handouts/`):
an id (`eis-handout-2`), the module, the picture's path, the module's name for it and where the adventure
gives it (journal and page), and four fields filled by looking at each picture once: `kind` (letter, bill,
note, sign, map, picture), `written` (true when it is nothing but writing), `language`, and `about` (a few
words of our own). Names and paths only, never book text. `node tools/book-handouts.mjs` (on the PC, the
hidden Claude login in the world) refreshes it and keeps those fields; `tools/premium-module.mjs` runs it
for a newly bought module, and its report's `toLookAt` lists the pictures still to be looked at.

A paper gives one with `"book"`: the picture is used where it lies, unchanged, and the title is the
module's name for it unless the file gives one.

```json
{ "title": "A summons from the town hall", "book": "eis-handout-11" }
```

## Fields

| Field | Meaning |
|---|---|
| `title` | Journal name, shown to players. Required (a `book` paper takes the module's name when it has none). |
| `for` | Old way, and recaps: who may read it, PC names (`"Miri"`), player names (`"Sable"`), or `["all"]`. Leave it out for a paper the DM hands over with a line. |
| `holder` | With `for`: the PC who holds it from the start. |
| `book` | A book handout's id from `book-handouts.json`, instead of `image`. |
| `image` | A picture: a file under `handouts/` (e.g. `"art/letter.webp"`), or a Foundry path such as `"worlds/malus/maps/<adventure>/<map>.webp"`. |
| `poster` | Instead of `image`: draw a woodcut bill (see below). |
| `caption` | Line under the image. |
| `text` | Written text: a letter, a note. Blank line = new paragraph; `*italic*`, `**bold**`. Shown on parchment. |
| `language` | The language it is written in (Polyglot's name: `"Reikspiel"`, `"Khazalid"`, `"Classical"`, ...). Default the common tongue; `"plain"` for no reading rule. |
| `seen` | What anyone holding it sees without reading (the seal, the paper, the hand). Always plain, above the writing. |
| `written` | A picture that is nothing but writing: `true` blurs it for a PC who cannot read its `language`. A `book` paper takes it from `book-handouts.json`. |
| `notes` | `{"<PC>": "what they notice"}`: a page in the paper only that PC's player sees. |
| `show` | Old way only: `true` (default) pops it open for the `for` names; `false` only shares it quietly. |
| `folder` | Journal folder. Default `"Handouts"`; session recaps use `"Recaps"`. |
| `style` | `"letter"` (default: parchment), `"chronicle"` (a traveller's chronicle page: centred title, dateline, drop cap) or `"broadsheet"` (a news-sheet: masthead, rule, dateline, headline, two columns). |
| `dateline` | The in-world date or date range, printed under the title or masthead. |
| `masthead` | Broadsheet only: the sheet's name, printed large across the top. |
| `headline` | Broadsheet only: the main headline. |

A handout needs `image`, `book`, `poster` or `text` (or a picture and text together).

## Session recaps (2026-11-18)

After each session the DM writes `handouts/recap-<YYYY-MM-DD>.json` for everyone, in the
"Recaps" folder, with `"show": false`, which stays false: the page waits in the Journal and nothing
pops it open (CLAUDE.md, "Session recaps", has the rules). The same file carries `"previously"`,
60 to 90 words that the narrator reads at the next session's start, after a title card, when its
session-start ready check closes (`panel/opening.py`; issue #27). Foundry never reads that field.
Two looks:

```json
{ "title": "Session 3: Ashes at the mill", "for": ["all"], "folder": "Recaps", "show": false,
  "style": "chronicle", "dateline": "Bezahltag to Konistag, 14th to 15th Brauzeit 2512 IC",
  "text": "The road to the mill was empty...\n\n**Loose ends**\n\nWho paid the miller? Where did the cart go?",
  "previously": "Previously. The party reached the mill at dusk and found it burned..." }
```

```json
{ "title": "Session 4: Riot in the square", "for": ["all"], "folder": "Recaps", "show": false,
  "style": "broadsheet", "masthead": "The Town Crier", "dateline": "Festag, 16th Brauzeit 2512 IC",
  "headline": "STRANGERS BRAWL WITH THE WATCH",
  "text": "Good folk of the town were set upon...\n\n**Loose ends**\n\nWho threw the first stone?" }
```

## Players and Foundry users

Dustin plays Gundrik from the "Dustin (Player)" login or the Gamemaster login. Gundrik's papers
open on the player login when it is on, else on the GM screen; the GM login can open every journal,
so there another PC's paper stays covered until Show is pressed. Sable (Miri) and Riki (Lambert) need their own Foundry users. A user
counts as theirs if it is assigned their character, or is named Sable / Riki. Until such a user
exists, the handout waits; once it exists it is shared, and shown when they log in.

## Posters

`"poster"` draws a parchment bill in the campaign's woodcut style with
`foundry/draw-wanted-poster.py` (re-drawn whenever the JSON changes):

```json
{
  "title": "Reward for the road warden",
  "for": ["all"],
  "poster": {
    "headline": "REWARD",
    "for_lines": ["for news of the", "ROAD WARDEN", "last seen on the Altdorf road"],
    "called": "answering to the name",
    "name": "HANS JINKERST",
    "reward": "5 SILVER SHILLINGS",
    "terms": "~ NO QUESTIONS ~",
    "order": "Enquire of the Vogt at Frohnbach",
    "portrait": "assets/characters/ulli-portrait.webp",
    "seal": false
  }
}
```

All poster fields are optional. ALL-CAPS lines in `for_lines` print large. `portrait` is a
picture in the world folder (`assets/characters/...`) or under this DM folder; `crop` is
`[left, top, right, bottom]` in its pixels (default: a square from the upper middle). `seal`
stamps the Temple of Sigmar's hammer in red.

## Never put GM secrets in a handout

Players read everything in it. Write only what the paper itself says.
