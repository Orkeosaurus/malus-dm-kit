# Adventure packs

One folder per adventure Dustin owns that has been loaded: `adventures/<slug>/`. A load thread
writes it from the book; the DM runs the adventure
from it. Everything here is the DM's alone: never shown, quoted, read out or put in a journal.
The book stays the source: a pack is a map of the book, in our own words, with the book's lines
and pages beside every fact. This README is the format and every rule the load's own check holds a
pack to. It knows no adventure.

## The folder

    adventures/<slug>/
      pack.json            what this pack is, its parts, and the seal
      outline.md           the whole adventure on one page (4 KB at most)
      parts/NN-<slug>.md   the plan of one part (8 KB at most)
      scenes/NN-<slug>.md  one place or one event (4 KB at most each)
      cast.json            every person and creature: card, sheet, where its numbers come from
      clues.json           conclusions, their clues, the routes to each clue
      clocks.json          the offstage clocks the book gives, not started
      maps.json            each scene's map: the features it needs and the choice made
      prepare-maps.json    the Scene Maker calls the PC step makes, all go: false
      handouts.json        the adventure's handouts and how each is made
      gaps.json            what the adventure needs that Dustin's books, modules or maps do not give
      quiz.json            the load's check questions and marks
      report.json          the counts Dustin is told, and nothing else
      ties.md              optional: the campaign's own links to this adventure; a load never writes it
    npcs/<slug>.md         the cards, in their usual home, each with `adventure: <pack slug>`

The sheets go into Foundry by a world change file, `world-changes/<date>-load-<slug>-actors.json`,
in the folder "Adventures/<Title>"; the prepared maps go into "Places/<Title>" by
`world-changes/<date>-load-<slug>-map-folder.json`.

Ids (scenes, conclusions, clues, gaps, handouts) are lower-case words with hyphens, each used once
in the pack. A book reference is `<text file>, lines a-b, pages p-q`, inside the book's own line
and page count.

## pack.json

    { "version": 1, "slug": "<the folder's name>", "title": "<the book's title>",
      "edition": "4e", "kind": "book" | "module", "loader": "1",
      "source": { "file": "<book text file>", "sha256": "<its hash>", "lines": n, "pages": n },
      "parts": [ { "n": 1, "title": "...", "file": "parts/01-<slug>.md", "loaded": true,
                   "lines": [a, b], "pages": [p, q], "loadedAt": "YYYY-MM-DD", "thread": "..." } ],
      "notUsed": [ { "kind": "block" | "test" | "handout" | "map" | "actor" | "link", "line": n, "why": "..." } ],
      "thread": "<the load thread's title>", "loadedAt": "YYYY-MM-DD",
      "play": [ "<sealed scene notes or card the DM has changed in play>" ],
      "playSeen": { "<a play file>": "<its hash when next-part.mjs ran>" },
      "files": { "<path>": "<hash as loaded>" } }

- Only 4e books (decision 2). A loaded part's file is in `parts/`.
- **A module adventure** (`kind: "module"`, Build 2) also names `module` (its Foundry id, one Dustin
  owns); its `source.file` is `foundry_<module>.txt`, the module's journal text, and its "pages" are
  journal pages. Its parts are its chapters; their lines must not overlap but need not run in order.
  `notUsed` kinds `actor` and `link` set aside a module actor or a link to an unowned module.
- **A long book** (more than one part, decision 4) lists every part from the outline pass, loaded or
  not, each with its own book `lines` and `pages` (in order, not overlapping), so a later load reads
  only its part. The loaded parts are the first ones, in order: the next part loaded is the first
  not loaded. A part not loaded has no file yet. A part loaded after the first carries the
  `loadedAt` and `thread` of its own load.
- `play` lists the files the DM has changed in play since a load sealed them (written by
  `tools/adventure/next-part.mjs --begin` or `--play` before a later load edits anything). The seal
  keeps their old hashes, so they stay the DM's: the check keeps only their shape rules and no load
  rewrites them. `playSeen` is each one's hash as `next-part.mjs` found it: the seal says aloud a
  play file the load edited anyway, then drops `playSeen`.
- `notUsed` is where a stat block, a named test or a handout the finder found is set aside, with
  why. Everything else the finder found is in the pack (the checklist, with `--find`).
- `files` is the seal: each file's hash as loaded. A file whose hash has changed was changed in
  play by the DM. The check then keeps only its shape rules, and a reload
  leaves it as it is.

## outline.md and the parts

**`outline.md`**: the premise and the truth behind it, what each side wants, the parts in order
with one line each and what leads from one to the next, what the book needs (a kind of place, a
season, a date, a book it leans on), and the rewards it gives. A long book's outline covers the
parts not loaded yet too, so the DM can foreshadow.

**A part**: the situation as it opens; what happens if the party does nothing, and when; what each
NPC who matters wants and will do; the scenes in the book's order, one line each with the path of
its notes (every scene of a loaded part is named in its part); the clocks by name; the conclusions
the players must reach (ids from `clues.json`); the rewards; the gaps in one line each.

**A part loaded after the first** also has a section `## What play has changed`: what the campaign
log and the cards say play has changed that this part's book text does not know (who is dead, what
burned, what the party already knows), each with where the record says so, or "None.". In its
scene notes the same differences are `Play:` lines beside the book's own words, which stay as the
book has them ("`made-up-steward`, 1, in the hall ... Play: dead, campaign log of 3 Nachexen"): the
load changes nothing the book says, and the cast call leaves out whoever play has killed or taken
away. A `Play:` line, like the rest of a pack, never names a player character ("the party knows").

## Scene notes

    ---
    scene: <id>
    part: <n>
    place: <the name its map is prepared under, or none>
    book: <text file>, lines <a>-<b>, pages <p>-<q>
    map: ready <catalogue id> | made | built | book scene "<name>" | words only
    mood: <a mood from foundry/soundscape-moods.json>
    journal: <Journal> > <Page>          (a module pack only: where the module's own words are)
    ---
    ## What is here
    ## Who is here at the start
    ## Put them in
    ## What happens
    ## Tests the book names
    ## What can be found
    ## Handouts
    ## Fights
    ## Ways on
    ## Gaps here

The ten headings, in that order, always (write "None." under one with nothing).

- **What is here**: the features the scene's events use, each named as the map names it.
- **Who is here at the start**: one line each, starting with a cast name or card slug in
  backticks: count, where (a room or spot the map lists), hidden or in view, what they are doing,
  what they do next and what sets it off. Where the book places someone by a rule ("in the cellar
  or the bar"), say the rule; the cast call uses the first place.
- **Put them in**: one ` ```json ` Scene Maker `cast` call for this place, or "None.". Each `name`
  is a sheet's name from `cast.json`; a `card` is a card in `cast.json`. Anyone placed in view has
  an `as` or a `label` (a stranger by looks) unless `known: true`. The DM drops whoever the story
  has moved or killed and calls it once on arrival.
- **What happens**: the book's events here, in order, each with what sets it off and its page.
- **Tests the book names**: skill, difficulty, what a pass and a fail give, page.
- **What can be found**: clue ids in backticks, each with where and how.
- **Handouts**: handout ids in backticks, when the book gives each and to whom.
- **Fights**: who and how many, at the book's numbers. Never changed.
- **Ways on**: where this leads.
- **Gaps here**: gap ids in backticks, and what to do instead.

A scene with a map has a place name; a ready, made or built map has its entry in `maps.json`
under that place.

## cast.json

One record per person or creature the adventure names:

    { "name": "...", "card": "<card slug>" | null, "count": 1,
      "block": { "lines": [a, b], "page": p } | null,
      "actor": null
             | { "how": "unchanged", "from": { "pack": "...", "name": "..." },
                 "numbers": { the book's printed twelve, when it prints the block } }
             | { "how": "book block", "base": { "pack": "...", "name": "..." },
                 "numbers": { "m", "ws", "bs", "s", "t", "i", "ag", "dex", "int", "wp", "fel", "w" },
                 "items": [ { "kind": "trait" | "skill" | "talent" | "spell" | "trapping",
                              "printed": "<as the book prints it>", "name": "...",
                              "from": { "pack": "...", "name": "..." } | null, ... } ] }
             | { "how": "stand-in", "from": {...}, "for": "<the one scene>",
                 "word": { "words": "<Dustin's words>", "date": "YYYY-MM-DD" } }
             | { "how": "module", "from": { "pack": "<module>.actors", "name": "..." },
                 "world": { "id": "<the sheet's id in the world>", "name": "<its own name>" } },
      "folder": "Adventures/<Title>", "actorName": "<optional; else '<name> (<Title>)'>" }

- Everyone has a card, a sheet, or both. A sheet comes only from a stat block, with the book's
  numbers unchanged (the load fills `numbers` and `items` from it); a person with no block gets a card
  and no sheet.
- An item ends up on the sheet named as the owned bestiaries name theirs: a skill's or talent's
  specialisation and a trait's label in brackets ("Lore (Reikland)", "Weapon (Claws)", "Ranged (50)").
  A specialisation with no entry of its own comes `from` the blank grouped entry ("Lore ()"); an item
  the base already carries has `onBase`, and `baseItem` when the base's own goes by another name.
  A counted trait (the Core's "# Tentacles") has `count` and is named with it ("2 Tentacles").
  A Rating that already includes Strength Bonus (Weapon, Bite, Horns, Tail Attack, # Tentacles) is
  written as printed here; the change file puts it on the sheet less SB, as WFRP4e keeps it.
- `part` (a long book): the part whose load added the record; a record with none belongs to the first
  part. The same `part` goes on what a later part's load adds to `clues.json` (on the conclusion),
  `clocks.json`, `handouts.json` and `gaps.json`; it is always a loaded part.
- `cardInPlay: true`: the card is one the DM made in play before the load got to this person. The
  load links it and never writes it: it carries no `adventure` line (or this pack's own), the check
  leaves its contents to the DM, and the seal never takes it.
- `"from": null` on an item is a gap: `gaps.json` has one for it (kind `item`, `hand` or `book`),
  unless the item is made as a plain trapping (`make`) or skipped (`skip`, coin).
- `extra` (`{ "lines": [a, b], "page": p, "lists": { "traits": [...] }, "numbers": { "m": 6 } }`): the
  book's own words for this one creature outside its block, as find.py would write them: a list line
  the other column ran into, or the prose that sets one of several creatures sharing a block apart
  (one record each). Its items join the block's lists and its numbers stand over the block's, so the
  sheet still holds only what the book prints for it. `"instead": [{ "list", "printed", "why", "as" }]` in it
  says how a printed item that is a slip of print or no item at all is read: `as` holds the item or items
  it stands for (with `list` when that is another list); without `as` it is left off the sheet, and the
  record keeps it as skipped with the reason. `printed` may be cut short with `...`, so that no
  sentence of the book's is copied, or be `*` for a whole list the book writes as sentences.
- Several people the book gives one block may share one sheet: the same `actorName` on each record. It is
  made once.
- A `stand-in` is decision 11's answer: the nearest owned creature for one scene only, with
  Dustin's words and their date, never reused for another.
- A `module` sheet (a module pack only) is the module's own, already in the world: used as it is,
  never changed or made again. `actorName` is its own name, and it has no `folder`, `numbers` or
  `items`. Every actor the module's text links is in a record's `world.id` or in `notUsed`.
- Names and numbers are data, not book text.

## clues.json

    { "conclusions": [ { "id": "...", "what": "...", "must": true | false, "why": "<optional>",
        "clues": [ { "id": "...", "where": "...", "shows": "...", "page": p, "lines": [a, b],
          "routes": [ { "by": "<a skill or an action>", "gives": "<what a pass tells an expert>" },
                      { "by": "...", "gives": "...", "ours": true, "reaches": "<a book clue's id>" } ] } ] } ] }

- Every clue is the book's, with its page and lines, and has at least one route. Every clue is in
  some scene's "What can be found".
- A conclusion the adventure cannot go on without (`must: true`) has three routes in all, or says
  why not (`why`).
- A route we added is marked `"ours": true` and names the book clue it reaches, in the same
  conclusion. It adds a way in, never a fact (decision 7).

## clocks.json

The DM Helper's own `offstage` shape, not started (the DM starts them with the adventure):

    [ { "name": "...", "goal": "...", "source": "<book and page>",
        "steps": [ { "text": "what they do", "trace": "what the party could find", "inDays": 2 } ] } ]

`inDays` counts from the day the adventure starts. A step has `inDays` or `on` (only where the
book ties it to the calendar), never both. A long book's clock carries the `part` it belongs to: it
starts the day the party reaches that part (the DM Helper's `adventure part`), and its `inDays`
count from then.

## maps.json and prepare-maps.json

    maps.json:          [ { "scene": "<id>", "needs": ["<feature the events use>"],
                            "choice": "ready" | "make" | "build" | "book scene" | "words",
                            "catalogue": "<id, for ready>", "place": "<name>", "why": "...",
                            "book": { "id": "<scene id>", "name": "<its name>" } (book scene) } ]
    prepare-maps.json:  [ { "scene": "<id>", "place": "<name>",
                            "call": { "action": "open" | "make" | "build", "place": "<name>", ..., "go": false } } ]

- The order of choice: a module's own scene; a ready map from `foundry/map-catalogue.json` whose
  own description has every need; a `make` or `build` with the book's rooms; words, where
  positions never matter.
- Every prepared map has its call, under the same place name, with `go: false` (prepared
  quietly). A ready map is opened from its catalogue id; a `make` or `build` is that call.
- A `book scene` (a module pack only) is the module's own scene, used as it is: `place` is its own
  name, the scene note's map line is `book scene "<name>"`, and no call prepares it. Every scene the
  module's text links is a `book scene` or in `notUsed` (kind `map`).
- Maps stay empty (decision 6): the calls place nobody. The DM's "Put them in" call does that in
  play.

## handouts.json

    [ { "id": "...", "lines": [a, b], "page": p, "scene": "<id>",
        "how": "text" | "image" | "poster" | "module" | "none", "for": "<who gets it in the book>" } ]

`how` is how the handout is made when the DM gives it (`handouts/README.md`); `none` is a handout
that cannot be made, with a `handout` gap. `module` is the module's own picture: `book` is its id in
`handouts/book-handouts.json` (the pack's own module) and `paper` the prepared paper
`handouts/<paper>.json` (`{ "title", "book" }`, no `for` or `holder`) the DM hands over.

## gaps.json

    [ { "id": "...", "kind": "item" | "hand" | "book" | "map" | "handout" | "adventure",
        "where": ["<scene ids, cast names, handout ids>"], "item": "<as printed, for an item>",
        "fills": "<the title that would fill it>" | null, "page": p,
        "instead": "<what the DM does instead>",
        "status": "can't be run as written", "settled": { "words": "...", "date": "YYYY-MM-DD" },
        "links": [<module text lines>] } ]

- `item`: a stat block item not in the owned compendia (the DM applies its rule from the page).
  `hand`: an item that opens a question when made, so it needs a hand on the sheet. `book`: a
  creature or rule from a book Dustin does not own. `map`: a scene that needs a map no choice
  gives. `handout`: a handout that cannot be made. `adventure`: a part that leans on an
  adventure he does not own.
- Every gap says what the DM does instead, and where it bites. A missing book or adventure is
  named by its title. A `book` gap stays "can't be run as written" until Dustin settles it
  (decision 11), and `settled` carries his words and their date.
- `links` (a module pack): the lines of the module's text whose links to a module Dustin does not own
  this `book` or `adventure` gap answers.
- A gap is said plainly at the table and never filled by invention.

## quiz.json and report.json

    quiz.json:    { "questions": [ { "n", "q", "a", "page" } ] x 20, "marks": [ { "n", "mark" } ] }
    report.json:  { "counts": {...}, "checks": { "numbers": "not run" | "matched" | "mismatch" },
                    "gapTitles": ["<titles that would fill a gap>"] }

A mark is `right`, `wrong`, `missing` (the pack does not say) or `invented`; the load passes at 18
right and none invented. `report.json` is written last and equals a fresh
count of the pack; its printout is the one reply Dustin gets: counts and kinds of gap, never a
name from the story.

## Cards made by a load

A load makes a card (`npcs/<slug>.md`, `npcs/README.md` for the format) for everyone with a
speaking part or a stat block, and nobody else (decision 9). On top of the usual format:

- `adventure: <pack slug>`, and `source:` the book and page.
- `met: false`, with `seen_as` (how the party would describe them before they know them) and a
  plain `seen_token`, neither with a question mark.
- `actor:` the sheet's name when `cast.json` gives them one, else empty.
- Nothing under "Players know", "Feels about each PC", "Promises, debts and grudges" or "What
  happened": the DM fills those in play, as with any card. Once the DM has changed a card, the
  check leaves its contents to the DM.

## Rules for every file

- **Our own words.** No book text: no five words in a row with three content words, and no eight
  in a row, shared with the book. Cite the lines and page instead.
- **Nothing new.** No new people, facts or fights; only the routes marked `ours`.
- **No player character's name** anywhere in a pack, as the load writes it.
- **Size.** Outline 4 KB, a part 8 KB, a scene 4 KB.
- **A reload never overwrites play.** It rewrites only files whose hash still matches the seal,
  adds the next part, and never touches `ties.md`. It begins with `next-part.mjs --begin` (a next
  part) or `--play` (any other mend), which records in `play` what the DM has changed before it
  edits anything.
