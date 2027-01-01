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
- **Letters (slow mail, #183).** `/letter` or "Write a letter" in that window makes `letter-<pc>-<n>.json` in the PC's
  hands; its `letter` field (`{by, to, at, penned?}`) is written by the bridge. Its "Send" button tells the DM once. How a
  paper travels, comes late, opened or never: `guide/papers/mail.md`. `papers.json` keeps `asked` (Send was pressed) and
  `broken` (opened on the way: the paper shows a broken seal).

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

## Looks, map pieces, pins, Read it to me (Build 3, 2026-11-27)

**Looks.** `style` picks the paper; everything is drawn with CSS, no generated art. Print (`bill`, `page`,
`broadsheet`) is in the WFRP4e system's Caslon Antique; a hand (`letter`, `note`) is one of two free handwriting
fonts in the narrator module's `fonts/` (Pinyon Script, neat; Caveat Brush, rough; both SIL Open Font Licence,
licences beside them). A PC who cannot read it still sees Polyglot's script in place of the hand; the shape,
the seal and the `seen` line stay.

| Look | What it is | Fits |
|---|---|---|
| `letter` (default) | parchment in a hand (`hand`: neat by default) | letters, summons, a will |
| `note` | a torn scrap, a little askew, in a hand (`hand`: rough by default) | a warning under the door, a dead drop's slip |
| `bill` | an official printed notice: a big `headline`, a rule, a `signed` line | a reward, an edict, a wanted bill without a face |
| `ledger` | a ruled account-book page: `text` above, `rows` of cells | a carter's book, a tally, a fence's accounts |
| `page` | a leaf torn from a printed book: a drop cap and its `number` | a prayer book, a treatise, a pamphlet |
| `chronicle`, `broadsheet` | as before (recaps) | a traveller's account, a news-sheet |

`seal`: `"red"`, `"black"` or `"green"` wax, pressed with Foundry's castle, or a Foundry icon path in red wax
(`"icons/svg/skull.svg"`, `"icons/svg/holy-shield.svg"`, `"icons/svg/tower-flag.svg"`, `"icons/svg/sun.svg"`, any
`icons/svg/*.svg` that v14 ships). `signed` adds a signature at the foot of any look.

```json
{ "title": "A scrap pushed under the door", "style": "note", "text": "They know about the warehouse.\nDon't come tonight." }
{ "title": "Notice on the inn board", "style": "bill", "headline": "Reward", "signed": "By order of the Watch",
  "text": "Ten silver shillings for word of the thieves who broke the toll-house strongbox." }
{ "title": "A page from the carter's book", "style": "ledger", "text": "Taken on at Weissbruck:",
  "rows": [["12 bolts of cloth", "4 GC"], ["Passage for one, no questions", "10 SS"]] }
{ "title": "A leaf torn from a prayer book", "style": "page", "number": 117, "text": "And Sigmar took up the hammer..." }
{ "title": "A letter sealed in black wax", "seal": "black", "hand": "rough", "signed": "A friend", "text": "Burn this." }
```

**Map pieces.** `"map"` instead of a picture: a piece of a travel map Dustin owns, cut on the table's GM window the
first time the paper is handed over and saved with Foundry's own upload to `worlds/<world>/handouts/maps/<id>-<rev>.webp`.
It is cut from book or fan-map art, so it never lands under `dm-kit/` and never reaches the repo.

```json
{ "title": "A map scratched on the back of a bill", "map": { "of": "The Reikland",
  "around": "Weissbruck", "miles": 30, "marks": [{ "at": "Weissbruck", "label": "X" }], "look": "sketch" } }
```

`of` is a travel map by name or id (Scene Maker `journey {op: "maps"}`); `around` (default: where the party is) and
each mark's `at` are a place pinned or printed on the travel maps, or `[x, y]` per cent across and down that map;
`miles` (default 30) is the half-width of the piece. `"sketch"` (default) drains the colour and tints it like ink on
parchment with soft edges; `"plain"` keeps the colours. Marks are ink crosses, labelled in the rough hand. **A name
printed inside the piece is visible to the player:** `journey where` lists the printed names the party may not know.
A map is a picture: no reading rule.

**Pins.** `"pin": {"scene": "<scene name>", "at": "<a spot or way in from the Scene Maker's where>" | [x, y] yards
from the map's top-left, "label": "Notice board"}` puts a map note on that scene that opens the paper. A pinned paper
is out in the world: its journal is made at once, every player login may open it (from the note, a double-click), and
it pops up for nobody. A player who opens it is that PC reading it: their window tells the table's GM window, which
tells the bridge (`POST /handout-read`), and the DM's next prompt says so once: `- Miri (Sable) read "Notice on the
inn board" (pinned on "Old Toll Inn").` It has no holder until a line hands it to someone; the note is then taken
down (kept, opening nothing; never deleted). Foundry hides map notes behind each user's own switch; the module shows
the paper pins on their own while that switch is off, so nobody changes a setting.

**Read it to me.** A button on the open paper for a viewer who can read its writing (never on a covered or scrambled
paper, a picture or map, or a recap). The window asks the table's GM window, which asks the bridge (`POST
/handout-voice`); the bridge reads its title-free writing (`headline`, `dateline`, `text`, `rows`, `signed`; never
`seen` or notes) in the narrator's voice, or the writer's with `"voice": "<a name in voice/cast.json>"`, into
`Data\malus-narrator\paper-<id>-<rev>.mp3`, once: a second press or listener costs nothing. It plays in that window
only, with Stop, and never starts by itself. With the voice off, the button says so.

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
| `style` | `"letter"` (default: parchment in a hand), `"note"`, `"bill"`, `"ledger"`, `"page"` (Build 3, above), `"chronicle"` (a traveller's chronicle page: centred title, dateline, drop cap) or `"broadsheet"` (a news-sheet: masthead, rule, dateline, headline, two columns). |
| `hand` | `"neat"` or `"rough"`, for a letter (default neat) or a note (default rough). |
| `seal` | `"red"`, `"black"`, `"green"` or a Foundry icon path: a wax seal at the foot. |
| `signed` | A signature at the foot (a bill's signature line). |
| `rows` | Ledger only: `[["12 bolts of cloth", "4 GC"], ...]`, one list of cells per row. |
| `number` | Page only: the printed page number. |
| `map` | Instead of `image`: a piece of a travel map, `{of, around?, miles?, marks?: [{at, label?}], look?: "sketch" \| "plain"}`. |
| `pin` | `{scene, at, label?}`: a map note that opens the paper, for anyone to find. |
| `voice` | "Read it to me" in this voice (a name in `voice/cast.json`); default the narrator's. |
| `dateline` | The in-world date or date range, printed under the title or masthead. |
| `masthead` | Broadsheet only: the sheet's name, printed large across the top. |
| `headline` | Broadsheet and bill: the main headline. |

A handout needs `image`, `book`, `poster`, `map` or `text` (or a picture and text together; a ledger may have `rows` alone).
A file whose `style`, `hand`, `seal`, `rows`, `map` or `pin` is wrong is not shared, and `status.md` says why.

## Session recaps (2026-11-18)

After each session the DM writes `handouts/recap-<YYYY-MM-DD>.json` for everyone, in the
"Recaps" folder, with `"show": false`, which stays false: the page waits in the Journal and nothing
pops it open (`guide/session/recap.md` has the rules). The same file carries `"previously"`,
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
