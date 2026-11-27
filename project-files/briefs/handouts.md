# Build brief: handouts the DM hands over, and players hold, read and pass

Design thread: "Give players handouts from the DM", 2026-11-20 (Fable, high effort).
Build on Opus, in the repo (workflow rule 8), then the PC step.
Status: **Build 1 PASSED and LIVE 2026-11-26 (92000ba); Build 2 PASSED and LIVE 2026-11-27 (c1ac18a); Build 3 PASSED and LIVE 2026-11-27 (91e74d6; PC step four runs, fixes c351e42, f8a2af4, 91e74d6).** Both rounds are answered by Dustin, 2026-11-20 ("recc" to all six at
10:33:00 UTC and to all seven at 10:33:36 UTC). Three builds, each with its own PC step, in this
order: **Build 1** (book handouts, prepared papers, the hand-over line, holder and readers, the
Gamemaster window cover), **Build 2** (reading by the book, private notes, Show and Give,
`/papers`), **Build 3** (looks, map handouts, papers on a map, reading aloud). They join the build
queue behind what is already waiting (his answer 13). Each PC step needs Foundry open and no
player in the game; push a build only when its PC step can follow at once. Other READY briefs
change the same shared files (`bridge.py`, `dm-kit/CLAUDE.md`): see "Meets another design" before
starting.
Spec issue: #28 on the repo.

## Goal

Handouts already exist (built 2026-11-17, recaps added 2026-11-18): the DM writes
`handouts/<id>.json` and the paper becomes a journal that only the named players can open, popped
open on their screens. This brief makes them behave like paper at a real table:

- the book's own handout is used when the adventure has one;
- a paper is prepared out of sight and appears when the story reaches it;
- the game knows which PC holds a paper and who has read it;
- players show and pass papers themselves, with no DM turn;
- reading follows the book (the Read/Write talent and the paper's language);
- what one PC notices about a paper stays with the paper, for that player alone.

Everything is generic: no campaign, PC or player name in code. Who plays whom comes from
`party.js`, as now.

## What is there today (read from the code, main 9ea6e79)

- **The file.** `dm-kit/handouts/<id>.json` with `title`, `for`, and `image`, `poster` or `text`;
  optional `caption`, `show`, `folder`, `style` (`letter`, `chronicle`, `broadsheet`), `dateline`,
  `masthead`, `headline`. Field list: `dm-kit/handouts/README.md`. Files starting with `_` are
  templates.
- **The bridge** (`dm-kit/panel/bridge.py`, `list_handouts`, `_list_handouts`): serves them at
  `GET /handouts`, each with a `rev` (a hash of the file and its image's time), copies a kit
  image into `Data\worlds\malus\handouts\`, uses a Foundry path (`worlds/`, `modules/`,
  `systems/`) where it is, and draws a `poster` with `foundry/draw-wanted-poster.py` into
  `handouts/art/<id>.webp`. `POST /handout-status` writes `handouts/status.md`.
- **The module** (`malus-narrator/handouts.js`): every 4 seconds the table GM window (never the
  Claude login while another GM is on) makes or updates one JournalEntry per handout (flag
  `world.handout {id, rev, shownTo}`, folder "Handouts" or the file's `folder`), gives the named
  players' logins Observer, takes it from players no longer named, and sends Foundry's
  `showEntry` to the recipients who are logged in and have not had it shown. A PC played from the
  Gamemaster window gets it opened there. A changed file is rebuilt and shown again.
- **The sandbox**: `sandbox/handouts/`, served as `sandbox-<id>` into "Sandbox handouts" and
  "Sandbox recaps"; its reset puts the start's files back. The hub's notice board is a map note
  that opens its handout (`foundry/sandbox.js`, `noticePin`).
- **Recaps** are handouts in the folder "Recaps" (`for: ["all"]`, a `style`). "People you've met"
  borrows `handoutFolder`. Neither changes here.
- **In play so far:** one campaign handout, `miri-wanted-poster` (for Miri and Gundrik), shared
  with the logins Sable and Dustin (Player) and shown (status of 2026-11-19 03:31, PC time).
- **The DM's guide**: "Player handouts (letters, posters, maps)" tells the DM to write the file
  with the Write tool, then narrate; "The party" lists the existing handouts by hand.

## What was found

1. **The books' own handouts are not used.** The Enemy in Shadows module has 11 handout pictures
   and the Purple Hand sign (`modules/wfrp4e-eis/assets/handouts/handout-1.webp` to
   `handout-11.webp`, `purple-hand.webp`); the Middenheim module has four
   (`modules/wfrp4e-middenheim/assets/handouts/`: `gotthards-note`, `guild-license`,
   `nikse-letter`, `rudolf-wanted`). The Core and Sea of Claws modules have no handouts folder;
   the other four premium modules were not looked at. The Enemy in Shadows digest says "Handouts
   1-11" with no paths, and the guide has no rule to give the book's own handout. `image` already
   takes a `modules/...` path, so nothing stops it but knowing.
2. **A handout appears before its words.** The pop-up follows the file within 4 seconds, in the
   middle of the DM's turn; the reply reaches the table when the turn ends (`_reader`, the
   `result` event, then `_deliver`). There is no prepared state either: a file needs `for`
   (otherwise "NOT SHARED"), and `"show": false` still puts the journal where its players can
   open it.
3. **Nobody holds anything.** `for` is who may open the journal. Nothing says which PC has the
   paper, that it was burned, taken or left on a wall, or who can show it to a guard.
4. **Showing it to someone costs a DM turn.** The guide: "one who sees it later gets added then
   (edit the file)". A player cannot let another player see a journal.
5. **Everyone reads everything.** Core p. 142, Read/Write: "You are one of the rare literate
   individuals in the Old World. You are assumed to be able to read and write (if appropriate)
   all of the Languages you can speak." Polyglot 2.10.4 (installed, verified for Foundry 14)
   already does this for journals: text inside `<span class="polyglot-journal"
   data-language="...">` is shown as script in that language's font to a viewer who is not a GM,
   not the entry's owner, and whose character is not literate in it; for WFRP4e, literate means
   the talent its setting "Read/Write Talent" names (`getUserLanguages`, `scrambleSpansV2`).
   `malus-narrator/common-tongue.js` already adds the common tongue and the native tongue to
   every PC, to the written set too when the PC has the talent. Handouts never use the span.
6. **What one PC notices is lost.** A forged seal spotted, a hand recognised: today a whisper,
   which scrolls away and is not with the paper next session.
7. **The Gamemaster window opens every handout.** `handouts/README.md` says so. Whispers are
   folded there since c282e08 (`whispers.js`, `private.js`); handouts are not.
8. **Looks.** Three text looks and one poster drawer. The WFRP4e system ships print faces (Caslon
   Antique, Adobe Caslon, Lusitana) and Polyglot ships Olde English; there is no handwriting font
   on the PC.

## The design

Words used below. A **paper** is one handout. Its **holder** is the one PC who has it, or nobody.
Its **readers** are the PCs who have been handed or shown it; a reader's player can open it for
good. A **prepared** paper is a file no PC has been handed or shown yet. A **book handout** is a
picture or page a module ships as a handout.

### Build 1: prepared papers, the hand-over line, holder and readers, book handouts, the cover

**A. Prepared papers.** A file with no `for` (or an empty one) is prepared: the bridge serves it
marked so, and the module makes **no journal** for it. Nothing of it exists in Foundry until it is
handed over, so no login, the Gamemaster window included, can find it early. A file with `for`
works exactly as today (recaps and old files depend on it): its `for` names are readers, and it
has no holder unless the file says `"holder": "<PC>"`.

**B. The hand-over line.** Machine-read lines in the DM's reply, like `> Test for` and
`> Combat:`. They are taken out before anything is shown or spoken.

```
> Handout for <PC>: <id>                that PC now holds the paper and reads it
> Handout shown to <who>: <id>          they read it; the holder does not change
> Handout gone: <id>, <how>             nobody holds it now (burned, taken by the watch, left on the bar)
```

- `<who>` is one PC, several (`Miri and Lambert`), or `everyone` (the PCs whose players are at the
  table now). `for` takes one PC: with several names the first holds it and the rest are shown it,
  and with `everyone` it is `shown to everyone` with no holder; the DM is told either way.
- The bridge carries the line out when that part of the reply is delivered (`_deliver`, and the
  early beat when the line is in it), never before. So the paper appears with its words.
- **Inside a `[whisper <PC>]` block** the line is carried out with the whisper and nobody else
  learns of it (a note slipped into a hand). Its names must be among the whisper's; otherwise
  it is held and the DM is told.
- **What the players named get:** the paper opens on their screen (Foundry's `showEntry`, as
  now), and a private Foundry chat whisper from "The DM" as the record they can scroll back to:
  "You receive: <title>" or "You are shown: <title>", with an Open button. The Gamemaster window
  gets both for a PC played from it while that PC's player login is off (`party.js`, as now).
  Nobody else gets a line: what the others see is the DM's narration. Foundry shows GM logins
  every whisper, so on a GM login the line for another PC is folded as `whispers.js` folds
  whispers (title hidden until Show).
- A player who is offline or has no login yet gets it when they log in, as now.
- **A line that cannot be carried out** (no such file, a file with an error, a name that is no
  PC, a sandbox paper named in the campaign or the other way round) changes nothing for the
  players. The DM gets one fact line in its next digest: `- Handout line not carried out:
  no paper "letter-x" (prepared: a, b, c).`

**C. Holder and readers.** The bridge keeps them in `handouts/papers.json` (written by the
bridge, never by the DM; the sandbox has its own in `sandbox/handouts/`, cleared by the sandbox
reset): for each paper its holder, how it went (`gone`), its readers with how each came to read it
(handed by the DM, shown by the DM, shown by a PC, an old file's `for`), and the real time, the
in-world date and the scene's name at each change (the GM window reports the date and scene).
`handouts/status.md` stays the DM's readable copy, now one line per paper: title, holder or how it
went, readers, who has not opened it yet, and anything waiting for a login. The first run fills
`papers.json` from the journals that exist (`miri-wanted-poster`: readers Miri and Gundrik, no
holder).

- The journal's flag carries the holder, the readers and `gone`, so every window can draw them.
- Every reader's player login has Observer for good, also after the paper is gone: what a player
  has read stays the player's.
- The open paper says where it is, for each viewer, drawn when the sheet renders (no page is
  rewritten for it): "In your hands", "In <PC>'s hands", or "No longer in the party's hands:
  <how>". A paper that never had a holder (a bill on a wall) says nothing.
- `> Handout for <PC>` on a paper another PC holds moves it and says so in the DM's digest
  ("was in <PC>'s hands"), so a slip by the DM is seen.

**D. Book handouts.** `tools/book-handouts.mjs` (PC step, through the hidden Claude login) lists
every owned module's handout pictures: the files under `Data/modules/<id>/assets/handouts/`, each
with the journal page that shows it (the page's own name, its journal, and the page that links to
it where one does). It writes `dm-kit/handouts/book-handouts.json`: for each one an id
(`eis-handout-2`), the module, the picture's path, the module's name for it, where the adventure
gives it (journal and page names, the book page where the digest has it), and three fields the
build thread fills by looking at each picture once from the cloud (stage it through folder
access, as the GM screen thread did): `kind` (letter, bill, note, sign, map, picture), `written`
(true when it is nothing but writing) and `language`. No book text goes in the file: names and
paths only. `tools/premium-module.mjs` runs it for a newly bought module and leaves the three
fields empty; an empty `written` means "shown as it is".

- A paper file gives a book handout with `"book": "<catalogue id>"`: the picture is used where it
  lies, unchanged, and the title is the module's name for it unless the file gives one.
- Guide rule: before writing a paper for a published adventure, look in
  `handouts/book-handouts.json`; the book's own handout is given, unchanged, at the moment the
  book gives it. The DM writes its own only when the book has none. Each premium module's digest
  gets one line listing its handout ids.

**E. The Gamemaster window cover (round 2, answer 7).** Someone may play a PC from the
Gamemaster window, and a GM login can open every journal. So on a GM login (never the hidden
Claude login) a paper whose readers do not include the PC played from that window (`party.js`
`gmPC`) never opens there by itself, and when it is opened by hand it is covered: "For <PC
names> only." and a Show button that uncovers it for that viewing. The same for another PC's
private note page (Build 2) and for a `"written"` picture. Never covered: a paper every PC of the
party has read, a recap, "People you've met". The Journal list still shows titles.

**F. The guide and the kit.** `dm-kit/CLAUDE.md` "Player handouts" is rewritten around this:
prepare papers in prep ("Next up" marks each likely scene's papers `paper ready: <id>`), hand over
with the line, and

- `for` only once the paper is in that PC's hands by the story: an NPC puts it there, or the
  player said they take it. A paper a PC only looks at is `shown to`. Rule Zero: the DM never has
  a PC take, keep, pass or show a paper; the player says so, or uses the buttons (Build 2).
- Never read a paper's words out in the open narration. Hand it over and stop: who reads it
  aloud, and to whom, is the players' doing. An NPC may read one aloud in their own voice.
- `> Handout gone` when the story takes it (burned, confiscated, handed to an NPC because the
  player said so, left behind).
- "The party" no longer lists handouts by hand: `handouts/status.md` is the list.
`handouts/README.md` gets the new fields and lines. `sandbox/SANDBOX.md` and `sandbox/tests.md`
(the `handout` test) follow.

### Build 2: reading by the book, private notes, players show and give, finding papers

**G. Reading (Core p. 142).** A paper's writing is in a language: `"language": "<name>"`, by
default the common tongue (Polyglot's default language; Reikspiel in the Empire). `"language":
"plain"` means no reading rule at all; recaps (the folder "Recaps") and every non-paper page are
plain by default, so nothing changes for them.

- `text` is put into Polyglot's journal spans, one per run of text (a span cannot hold a
  paragraph), so a reader whose PC lacks Read/Write or the language sees script, and one who has
  both reads it. Polyglot decides, from the sheet; a PC who learns to read later can read old
  papers at once.
- New field `"seen"`: one or two sentences of what anyone holding it can see without reading
  (the seal, the paper, the hand, a drawing). Always plain, above the writing. `caption` stays
  plain too.
- A picture is shown as it is. A picture marked `"written": true` (a book's letter, say) is
  blurred for a viewer who cannot read its language, with the line "You can't read this. Someone
  who reads <language> could." The same check as Polyglot's (`game.polyglot`), made in that
  window. A `poster` is a picture with a face on it and is never blurred.
- The Gamemaster window reads everything, as Polyglot has it for GMs; the cover (E) is what
  keeps another PC's paper shut there.
- The DM learns who could not read it from a fact line in its next digest, once per paper and PC:
  `- "A letter sealed with black wax" (Khazalid): Miri cannot read it.` Before handing over a
  paper that matters, `who-has {skill: "Read/Write"}` says who can (it lists talents too).
- `dm-kit/table-rules.md` gets the rule with its date, so the rules clerk knows it: reading
  needs the Read/Write talent and the paper's language, Core p. 142.
- Guide: a paper nobody present can read is still handed over; say in one `> ` line that someone
  who reads could read it to them (another PC, a hired scribe, an NPC who may or may not read it
  out truly).

**H. What one reader notices.** `"notes": {"<PC>": "what they notice"}` in the paper's file.
Each becomes a page "What <PC> noticed" inside that paper that only that PC's player login can
see (the page's own ownership), and opens on their screen when it is added. Changing `notes`
never shows the paper to anyone again. Notes do not travel when the paper is shown or given.
Guide: when a PC's test, trade or past tells them something about a paper, add it to `notes` in
the same reply (one Edit) as well as whispering it.

**I. Show and give.** The holder's player gets two buttons on the open paper: **Show to...** and
**Give to...**, each listing the other PCs of the party. Show makes them readers and opens it on
their screens; Give does the same and moves the holder (after "Give it to <PC>? You will no
longer hold it."). The player's window asks the table GM window over the module's socket (as
`/map` does), which changes the journal and tells the bridge (`POST /handout-move`); with no
Gamemaster window on it says so. The DM is told in its next digest and takes no turn for it:
`- Miri (Sable) showed "A letter sealed with black wax" to Gundrik.` If the story cannot have
it (they are streets apart), the DM says so in one `> ` line. Giving to an NPC is said in words;
the DM answers with `> Handout gone`.

**J. Finding papers (round 2, answer 8).** `/papers` in the chat, on that player's screen only,
as `/map` and `/rules` work: "In your hands" and "Read before", each a link that opens the paper. It posts
nothing and the DM is not told. On the Gamemaster window it lists the papers of the PC played
there. The DM Helper's `status` gains one line per PC that holds papers (`Papers: Miri holds 2:
...`), so a fresh DM conversation knows who has what.

### Build 3: looks, map handouts, papers on a map, reading aloud

**K. Looks (answer 9).** New `style` values beside `letter`, `chronicle` and `broadsheet`, all
drawn with CSS, no generated art:

| `style` | What it is | Extra fields |
|---|---|---|
| `note` | a torn scrap in a hurried hand, a little askew | `hand` |
| `bill` | an official printed notice: a big head, a rule, a signature line | `headline`, `signed` |
| `ledger` | a ruled page from an account book | `rows: [["12 bolts of cloth", "4 GC"], ...]`, `text` above it |
| `page` | a leaf torn from a printed book: print face, a page number, a drop cap | `number` |

- `hand`: `neat` or `rough`, for `letter` and `note` (default: `neat` for a letter, `rough` for a
  note). `seal`: `red`, `black`, `green` or a Foundry icon path; a wax seal at the foot, drawn
  from one of Foundry's own icons (the build picks ones that exist in v14 and names them in the
  README).
- Print (`bill`, `page`, `broadsheet`) uses the WFRP4e system's Caslon Antique, which the system
  already loads (take the family name from `systems/wfrp4e/wfrp4e.css`).
- Handwriting needs fonts the PC does not have: two open-licence (SIL OFL) handwriting fonts, a
  neat and a rough one, each under 200 KB, in `malus-narrator/fonts/` with their licence texts,
  loaded by the module. If the cloud thread cannot fetch them, it says so and the two hands fall
  back to italic Caslon until the files are in.
- A reader who cannot read still sees Polyglot's script in place of the hand; the paper's shape,
  seal and `seen` line stay.
- `handouts/README.md` gets one example of each; the guide one line on which look fits what.

**L. Map handouts (answer 10).** A paper may be a piece of a travel map Dustin owns:

```json
{ "title": "A map scratched on the back of a bill", "map": { "of": "The Reikland",
  "around": "Weissbruck", "miles": 30, "marks": [{ "at": "Weissbruck", "label": "X" }],
  "look": "sketch" } }
```

- `of` is a travel map by name or id (Scene Maker `journey {op: "maps"}` lists them); `around`
  and a mark's `at` are a place the party knows, or `[x, y]` per cent across and down that map;
  `miles` is the half-width of the piece.
- The table GM window makes the picture when the paper is first handed over, from the travel
  scene's own picture and the travel state's places (`travel.js`, `travel-geo.js`; used, not
  changed): cut square, marks as ink crosses with labels in the rough hand, and for `"look":
  "sketch"` (the default) drained of colour and tinted like ink on parchment with soft edges;
  `"plain"` leaves the colours.
- It is saved with Foundry's own upload to `worlds/<world>/handouts/maps/<id>.webp`. It is cut
  from book or fan-map art, so it is **never written under `dm-kit/`** and never reaches the repo.
- A name printed inside the piece is visible to the player. Guide: choose the piece knowing that
  (`journey where` lists the printed names the party may not know), and pin what the party now
  knows with `journey pin`, as the guide already says.
- A map is a picture: no reading rule.

**M. Papers on a map (answer 11).** `"pin": {"scene": "<scene name>", "at": "<a spot or way in
the Scene Maker's where lists>" | [x, y] in yards from the map's top-left, "label": "Notice
board"}` puts a marker on that scene that opens the paper.

- A pinned paper is out in the world for anyone to find: its journal is made at once, every
  player login may open it, and it pops up for nobody. A player who opens it becomes a reader
  (their window tells the table GM window, which tells the bridge), and the DM's digest says so
  once: `- Miri (Sable) read "Notice on the inn board" (pinned on "Old Toll Inn").` A player
  opening it is that PC reading it, as a token moved by its player is that PC moving.
- It has no holder until the DM hands it to someone (`> Handout for <PC>` when a player says they
  tear it down); the pin then goes.
- The reading rule applies as for any paper.
- **A player must see and be able to click the marker without changing any Foundry setting.**
  Foundry hides map notes behind a per-user switch unless told otherwise; the build proves from a
  player login which of Foundry's own means does it in v14 (a note shown to all, or a small tile
  with a click through Monk's Active Tiles, which is installed) and uses that.
- The sandbox's notice board keeps working. Moving it from its own code (`sandbox.js`
  `noticePin`) to this field is optional, and only when no other build holds `sandbox.js`.

**N. Read it to me (answer 12).** A button on a text paper, for a viewer who can read it (the
same check as G; never on a covered paper, a scrambled one or a picture).

- The window asks the table GM window over the module's socket, which asks the bridge (`POST
  /handout-voice {id, mode}`): players on their own computers cannot reach the bridge themselves.
  The bridge renders the paper's `text` the way a whisper's clips are rendered (`_render_beats`,
  `voice.py`) into the folder Foundry serves whisper clips from, named by the paper's id and rev,
  so a second press and a second listener cost nothing.
- The voice is the narrator's, or the writer's: `"voice": "<a name in voice/cast.json>"`.
- It plays in the window that asked and nowhere else, with a Stop button. It never starts by
  itself. The `seen` line and private notes are not read out.
- Voice off or failing: the button says so and nothing else happens.

## Decisions

### Round 1: DECIDED (Dustin, 2026-11-20 10:33 UTC, "recc" to all six; do not re-ask)

1. A catalogue of every owned module's handout art; the book's own handout is given unchanged,
   and the DM writes its own only when the book has none.
2. Papers are prepared hidden and handed over by a line in the DM's reply, at the moment the
   story reaches them, with no tool call in play.
3. Each paper has one holder (a PC or nobody) and its readers; a reader's player can always
   reopen it; a paper that is gone says so.
4. The holder's player has Show and Give buttons; no DM turn; the DM is told.
5. Reading follows the book: Read/Write and the paper's language, through Polyglot.
6. A paper can carry a private note per PC.

### Round 2: DECIDED (Dustin, 2026-11-20 10:33:36 UTC, "recc" to all seven; do not re-ask)

7. On the Gamemaster window a paper that is not for the PC played there never pops up and opens
   covered, with a Show button, as whispers are folded there.
8. A private chat line with an Open button when a player gets a paper, and `/papers` to list what
   their character holds and has read. Journal > Handouts stays.
9. More looks: a torn scrap in a rough hand, an official printed bill, a ledger page, a page torn
   from a book, wax seals. No generated art: Foundry's icons, the system's print font, two free
   handwriting fonts added to the module.
10. Map handouts cut from a region map he owns, marked like an ink sketch; the picture stays on
    the PC, never in the repo.
11. Any paper can be pinned on a map; whoever clicks the pin reads it.
12. "Read it to me": a button; the voice plays on that player's computer only, in the writer's
    voice when the DM has given one; never by itself.
13. Three builds in the order above, each tested in Foundry before the next; they join the build
    queue behind what is already waiting.

Told to him as left out, with no objection: a paper as an item among a PC's trappings, and
players writing their own papers.

### Settled from standing rules (not asked)

- Rule Zero: the DM never has a PC take, keep, show or pass a paper.
- Owned books only; the book's handout is never rewritten or redrawn. Book text and book art
  stay out of the repo (the catalogue holds names and paths).
- Foundry's own tools first (art rule): the journal, Polyglot, Foundry's icons, the system's
  fonts. No Claude-generated art.
- Generic: no campaign names in code; the sandbox gets every part, in its own folders.
- A build never deletes from the world: a paper's journal is kept when its file goes.
- Recaps and "People you've met" are not papers and get none of the reading rule.

## Meets another design

- **"Add a 'previously on' session recap"** (`project-files/briefs/session-opening.md`): adds the
  field `previously` to recap files, read only by its own new bridge code; it leaves
  `handouts.js` and `_list_handouts` alone. This brief leaves the recap part of the guide and
  step 7 of "Before each session" to it. Shared files: `bridge.py`, `dm-kit/CLAUDE.md`.
- **`dm-in-chat.md` (#25).** Its Build 1 turns a reply into chat messages and gives each listener
  its own voice queue; its Build 2 shrinks the panel to a strip. The hand-over line is taken out
  by the bridge before delivery, and the record is a Foundry chat whisper, so this brief works
  with today's panel and after the move. Once that Build 1 is in, a hand-over should open on a
  listener's screen when that listener's voice reaches its place in the reply; until then it
  opens when the reply arrives. Both change `bridge.py`'s reply path: one build at a time.
- **`dm-fresh-conversations.md`, `fights-by-code.md`, `haiku-*.md`, `token-placement.md` (#2),
  `npc-state-movement.md` (#24)**: all change `bridge.py` or `dm-kit/CLAUDE.md`. One at a time;
  the coordinator's queue in project memory decides the order.
- **Campaign memory (map #3).** `papers.json` and `status.md` are records of who knows what
  (#14) and something players can look up later (#15). Nothing here adds to the start-of-session
  reading (#8, 60 KB): the DM learns who holds what from `status`.
- **Private whispers** (c282e08): the cover (E) is the same rule on the Gamemaster window, and the
  "You receive" line is folded there by the same code path as a whisper.

## Out of scope

- A paper as an item among a PC's trappings on the sheet.
- Players writing their own papers (a forged pass, a note left behind).
- Any change to recaps, to "People you've met", or to who may open premium module journals.
- Generated art, and any redrawing of a book's handout.
- Deleting journals or files; tidying old handouts.

## What it touches

- `dm-kit/panel/`: `bridge.py` (`list_handouts`, `_list_handouts`, a `_take_handouts` beside
  `_take_table` and inside `_take_whispers`, `write_handout_status`, the sandbox reset, new
  `POST /handout-move`), a new `handouts.py` (the lines, the state, the status text; no Foundry,
  unit-tested like `ready.py`), `watch.py` (the new digest lines), `README.md`, new
  `test_handouts.py`; in Build 3 `POST /handout-voice` and the clip it renders
  (`_render_beats`, `dm-kit/voice/voice.py` used as it is).
- `dm-kit/voice/foundry-module/malus-narrator/`: `handouts.js`, a new pure file for what a
  window decides (who sees what, the "where it is" line, the fold, the reading check; node
  tests, like `offers.js`), a new `papers.js` (`/papers`, Show and Give, Build 2),
  `narrator.js` (loading them); in Build 3 a `fonts/` folder with two fonts and their licences.
  `travel.js` and `travel-geo.js` are used by the map handouts, not changed.
- `dm-kit/handouts/`: `README.md`, `_example.json`, new `book-handouts.json`, `papers.json` and
  `status.md` (written by the bridge). `dm-kit/sandbox/`: `SANDBOX.md`, `tests.md`, the start's
  handouts.
- `dm-kit/CLAUDE.md`: "Player handouts", the handout bullet under "The party", the last bullet
  of "Private whispers", "Think ahead" (papers in prep). `dm-kit/table-rules.md` (Build 2).
  `dm-kit/digests/`: one line per module that has handouts.
- `dm-kit/foundry/dm-helper.js`: `status` (Build 2).
- `tools/`: new `book-handouts.mjs`, `premium-module.mjs` (calls it), `test/*.test.mjs`. A new
  `dm-kit/build-test/handouts/`.
- No world change file: journals and chat cards are made by the running game. Nothing is
  deleted from the world.

## How to check it worked

In the cloud before each push: `python3 -m unittest discover -s dm-kit/panel -p "test_*.py"`,
`node --test tools/test/*.test.mjs`, `node --check` on each changed script, a parse of each
changed JSON file. Unit tests cover: the three lines and their odd forms (several names,
`everyone`, a line inside a whisper, a wrong id, a sandbox id in the campaign); holder and
reader changes; old files with `for`; the status text; what each kind of window may see.

In the PC step (Foundry open, no player; restart the bridge with
`node dm-kit/build-test/resume-rule/restart-bridge.mjs`; Dustin presses F5 in the Gamemaster
window first, because a window opened before the push runs the old module): a test script in
`dm-kit/build-test/handouts/` that logs headless player logins in itself (as
`build-test/common-tongue/test-common-tongue.mjs` does) and works only on sandbox papers, which
the sandbox's own clean-up removes.

**Build 1**
- A prepared paper has no journal anywhere; the Gamemaster window cannot find it.
- After `> Handout for <copy A>: <id>`: the journal exists; only A's login can open it; it is
  open on A's screen; A has the chat whisper with Open; the other player login has neither and
  cannot open it; `papers.json` and `status.md` name A as holder.
- The same line inside a `[whisper]` block: the same result, and nothing in the table's story.
- `shown to` adds a reader and leaves the holder; `gone` clears the holder and the open paper
  says so, while the reader can still open it.
- A wrong id changes nothing in Foundry and the next digest carries the line.
- On the Gamemaster window a paper for a copy not played there did not open by itself, opens
  covered, and Show uncovers it; its "You receive" chat line is folded there.
- `miri-wanted-poster` is as it was (same journal, same players), and a recap file still works.
- `node tools/book-handouts.mjs` lists the Enemy in Shadows and Middenheim pictures; a paper
  with `"book"` shows the module's own picture.
- One real DM turn in the sandbox hands over a prepared paper with the line and no Write call.

**Build 2**
- A text paper in a language no test login knows is script for both player logins and plain in
  the Gamemaster window; in the common tongue it is plain for a login whose PC has Read/Write.
  Whether a PC without the talent sees script is proved by the unit test of the check and by
  Polyglot's own rule, unless a sandbox copy lacks the talent, in which case it is tested live.
- A recap is plain for everyone.
- A note for A is a page only A's login can see, and adding it shows nothing to B.
- A's Show opens the paper for B and makes B a reader; Give moves the holder; the digest has the
  line and no DM turn ran; with the Gamemaster window off, the button says it cannot.
- `/papers` lists the right papers on each login and posts nothing.

**Build 3**
- Each new `style` renders with its own shape, and the two handwriting fonts are loaded
  (`document.fonts.check`) in a player window.
- A map handout's picture exists under `worlds/<world>/handouts/maps/`, shows the marks, and
  nothing new lies under `dm-kit/handouts/art/`.
- A pinned paper's marker is on the scene; a player login with untouched settings sees it, opens
  the paper by clicking, and the digest has the "read" line once; `> Handout for` takes the pin
  away.
- "Read it to me" plays in the window that pressed it and in no other; a second press makes no
  new clip; a scrambled or covered paper has no button.

**What Dustin sees:** in the sandbox, the DM hands one player a letter in the middle of a
scene. It opens on that player's screen as the DM tells it, that player shows it to another with
the button, and the DM carries on without being asked.

## Build 1: choices made in the build (Opus thread "Build handouts", 2026-11-26)

- The lines are cut in `_take_whispers` (inside a block with that block's names, then what is left), so every
  route that delivers a reply (the early beat, the result, a whisper's answer with no block) carries them out as
  it is delivered. A handover or start-up reply carries none out and says so.
- A bare `Handout for <PC>: <id>` with no `> ` is read too (never shown), and a full stop after the id is fine.
- The digest facts ride with the Do lines' facts (`do_facts`) on the next prompt; no change to `watch.py`.
- Which PCs exist comes from what the table's window last posted (`/hand-state` users); when it has posted
  nothing, a name is taken as written and the module resolves it as before.
- An old file's `for` names are readers with `t` 0: they are shown the old way (`shownTo`, `show`). A line's
  readers carry the time it went up to them (`t`); the module opens it and posts "You receive" when that changes,
  so a sandbox reset that reuses an id starts clean.
- A file with `holder` and no `for` is not prepared: its holder is a reader.
- The cover hides every part of the paper (not only the first screen) until Show.
- `POST /handout-line {mode, text, whisper?}` carries lines out as a reply's are (the PC test's route).
- `book-handouts.json` was first filled from the cloud (16 pictures looked at once through folder access);
  `tools/book-handouts.mjs` adds the module's page names and where the adventure gives each, and keeps the
  looked-at fields (also for a module switched off at the time).
- PC test: `dm-kit/build-test/handouts/test-handouts.mjs` (checks 1 to 9 above; `--no-dm-turn` leaves out the
  real DM turn).

## Build 2: choices made in the build (Opus thread "Build handouts Build 2", 2026-11-26)

- Reading is Polyglot's own: each line of the writing (and a dateline, masthead, headline or chronicle title) is a
  `span.polyglot-journal` in the paper's language, so Polyglot 2.10.4 scrambles it on a player login whose PC lacks
  Read/Write or the language (`renderDocumentSheetV2`, `provider.conditions` = `literateLanguages`). The language is
  resolved against Polyglot's list by key or label, accents aside; a name it does not list is kept as written (only
  GMs read it). Recaps are any folder named "Recaps" (the sandbox's "Sandbox recaps" too). A `poster` has no rule.
- The table's window waits up to a minute after load for Polyglot's WFRP4e languages before its first sync, so a
  paper's language key is settled before its pages are made.
- A paper's pages carry a hash (`body` in the flag): a file change that leaves the pages as they were (its `notes`
  alone) rebuilds nothing and shows nothing again; a Build 1 journal is rebuilt once into the new page format
  without being shown again. Note pages are never deleted by a rebuild.
- "Cannot read it" is worked out on the table's window from each reader's sheet (`provider.getUserLanguages`, the
  common tongue's wrap included) and posted with `/handout-status` (`unreadable`); the bridge tells the DM once per
  paper and PC (`cannotRead` in `papers.json`) and `status.md` lists it.
- A `written` picture is blurred by a class on the open sheet (so a page drawn after the render hook is caught),
  with the line above it. `book` papers take `written` and `language` from `book-handouts.json` unless the file sets them.
- A paper with `seen` and no `text` gets a page "What you see".
- Show and Give: the buttons sit on the "where it is" line for the viewer whose PC holds it (`pcOf`, so the PC
  played from the Gamemaster window too). The table's window checks the asker's PC holds it, then `POST
  /handout-move {id, op, by, to, player, party}`; `handouts.move` refuses a non-holder, a non-PC, the holder
  themself and a give to several. The new reader's line reads "Miri shows you: ..." / "Miri gives you: ...".
  "No Gamemaster window" is said when no GM login at all is active; the hidden Claude login counts as one (it runs
  the table when Dustin's window is off).
- `/papers` opens a small window on that screen (no chat message) and lists the papers of the table the viewer's
  scene belongs to (sandbox or campaign). The DM Helper's `status` line comes from the journals' flags
  (`MalusPapers.statusLine`).
- `who-has {skill: "Read/Write"}` answers for a talent asked by name ("has Read/Write" or "no Read/Write").
- PC test: `dm-kit/build-test/handouts/test-reading.mjs` (checks 10 to 16; needs both player logins).

## Build 3: choices made in the build (Opus thread "Build handouts Build 3", 2026-11-27)

- Fonts: Pinyon Script (neat) and Caveat Brush (rough), from Fontsource's npm packages (SIL OFL 1.1, latin subset with
  the German letters, 39 KB and 67 KB), in `malus-narrator/fonts/` with their licences; families `MalusHandNeat` and
  `MalusHandRough`, loaded on every window at start. Print is the system's `CaslonAntique` (`systems/wfrp4e/wfrp4e.css`);
  the broadsheet moved to it too. A letter is now in the neat hand by default (an old letter's pages are rebuilt once,
  shown to nobody again).
- Seals: a CSS wax disc (red, black, green) with one of Foundry's own icons pressed into it (default
  `icons/svg/castle.svg`; any `icons/svg/*.svg` v14 ships, e.g. skull, holy-shield, tower-flag, sun). `signed` works on
  every look; a bill draws it on its signature line.
- A file whose `style`, `hand`, `seal`, `rows`, `map` or `pin` is wrong is an error the module shows
  (`handouts.file_problem`), never shared.
- Map pieces: cut on the table's window from the travel scene's own picture (or the chain catalogue's art when that map
  has no scene yet), 1024 px square, `around` default where the party is, `miles` default 30 (half-width, the world
  sheet's scale at that point), saved by `FilePicker.upload` to `worlds/<world>/handouts/maps/<id>-<rev>.webp`; the
  journal flag keeps it for that rev, so it is cut once.
- Pins: a map note (`global: true`, Foundry's book icon) with flag `world.paperPin`. Foundry v14 hides the whole notes
  layer behind each user's `notesDisplayToggle`; while that is off the module shows the layer on that window with only
  the paper pins on it (others stay hidden), so nobody changes a setting. Players open it by a double-click on the token
  layer. A taken-down pin is kept, its entry cleared and greyed, never deleted. A PC played from the Gamemaster window
  reads a pin there (not while that player's own login is on). A pin gone before anyone read it, or taken out of its
  file, comes down and its journal closes to non-readers. `at` by name is resolved from the Scene Maker's `where`
  answer (its ways in and spots).
- Read it to me: `POST /handout-voice {id}` answers `{ok, src}`, `{ok, pending}` or `{ok: false, why}`; the window asks
  again every 2 s, up to about two minutes. It reads the headline, dateline, text, a ledger's rows and the signature,
  never the title, `seen` or notes; `"voice"` wraps it in one `{Name} "..."` tag for voice.py. Clip
  `Data\malus-narrator\paper-<served id>-<rev>.mp3`, one render per clip under a lock; it plays with
  `AudioHelper.play(..., false)` in that window only; closing the paper stops it.
- `BUILD` in handouts.js is 4 (Build 2's PC runs had used 3). PC test: `dm-kit/build-test/handouts/test-looks.mjs`
  (checks 17 to 20; both player logins).
- Not done (optional in the brief): the sandbox's notice board stays on its own `noticePin` code.
