# Loading an adventure

Dustin names an adventure he owns and says "load". A cloud thread reads the book and writes an
**adventure pack** into `dm-kit/adventures/<slug>/`, its cards into `dm-kit/npcs/`, and the world
change files that put its people and maps into Foundry; the PC step runs them when nobody plays.
Brief: `project-files/briefs/adventure-loader.md` (Dustin's thirteen decisions, 2026-11-23: do not
re-ask them). The pack's format and every rule its lint checks: `dm-kit/adventures/README.md`.

## The rules a load keeps

- **Dustin never reads a pack**, and nothing a load writes to him, to project memory or to a commit
  message names a person, place or event of the adventure: counts, file names and gap kinds only,
  with the title of a book or module that would fill a gap.
- **Our own words.** No book text in the repo: a pack cites the book by line and page. `lint.mjs
  --book` refuses five words in a row with three content words, or eight in a row, shared with it
  (a run made only of the twelve numbers' short names, a stat block's header, is no copy).
- **Nothing new.** No new people, facts or fights. Where the book gives fewer than three routes to
  a conclusion the players must reach, a load may add routes to a clue the book already has, each
  marked `"ours": true` with the clue it reaches.
- **Only what Dustin owns.** A creature, rule or item from a book he does not own is a gap, never
  filled by invention. A creature with no printed numbers from a book he lacks gets a decision card
  (decision 11): he buys it; the nearest owned creature stands in for that one case; or the scene
  stays "can't be run as written". Until he answers it is the last.
- **Actors only from a stat block**, the book's numbers unchanged. A person with no block gets a
  card and no sheet. Cards start `met: false` with nothing under "Players know", "Feels about each
  PC", "Promises, debts and grudges" or "What happened".
- **Maps stay empty** (decision 6), prepared quietly (`go: false`): a ready map only when it has
  every feature the scene's events need, else `make` or `build` to the book's layout, else words.
- **No player character's name** anywhere in a pack (the lint reads them from the campaign log).
- **Generic tools.** Nothing under `tools/adventure/` knows an adventure. A fix for one book is a
  rule for every book.

## Before the load

1. Say the size before spending it: the book's text in KB and how many reads (about three of the
   book and two of the pack). A long book loads a part at a time (decision 4).
2. The book's text: `/mnt/project-files/wfrp-library/text/<file>.txt` (the PDF books). A Foundry
   module's journal text is `foundry_<module>.txt` beside them: a module load is below.
3. The compendium details: stage `C:\Users\daldr\FoundryMCP\adventure-loader\compendium-details.json`
   through folder access and copy it to `tools/adventure/compendium-details.json` (git ignores it,
   and the commit check refuses it: it holds the bestiaries' own numbers). It must be from the same
   index run as the committed `tools/adventure/compendium-index.json`; the tools say when not.
4. `tools/adventure/methods.json` must carry a passed `"trial"` (below). Until then
   `build-change.mjs` refuses.

## The steps

Book text and `find.py` output are session scratch: keep them in the scratchpad, never commit them.

1. **Find.** `python3 tools/adventure/find.py <book.txt> --out <scratch>/find.json`
   (`--counts` prints only the counts; `--lines A-B` reads one part). Every stat block, named test,
   handout mention, other book's title and reward line, with line and page. It is the checklist:
   at the end each block, test and handout is in the pack or in `pack.json` `notUsed` with why.
2. **Write** the pack: read the adventure whole (a long book: the outline pass reads it whole once,
   writes the outline of every part and lists every part in `pack.json` with its own `lines` and
   `pages`, loaded or not; then the first part, or two, from their own pages; decision 4), then
   `pack.json`, `outline.md`, the part, the scene notes,
   `cast.json` (records with `block` lines and `actor.how`/`base` or `from`, no items yet), the
   cards, `clues.json`, `clocks.json`, `handouts.json`, `gaps.json`, `maps.json`.
3. **Match.** `node tools/adventure/match.mjs <slug> --find <scratch>/find.json --write` fills each
   sheet's twelve numbers and items from the block, each item looked up by exact name
   (`tools/adventure/aliases.json` holds the book words the Core itself equates, such as Sword for
   Hand Weapon). An item it cannot find is a gap: add it to `gaps.json` (kind `item`), with the page
   of its rule. A block it calls "differ" is a book block on that bestiary entry. Items or numbers
   the book gives one creature outside its block (a list line the finder missed, the prose that
   sets one of a shared block's creatures apart) go in the record's `extra` with their lines.
   A trait the Core keeps under `# <name>` because a creature has a number of them (`# Tentacles`)
   is found by its name, and goes on the sheet named with the printed count in front, as the
   bestiaries name theirs ("2 x Tentacles +6" makes "2 Tentacles"). Run it once, on the
   cast as written: a second run reads its own output, and a bestiary entry it turned into a book
   block keeps no note of why. A cast that is all book blocks by then comes out the same, so a mended
   `extra` (or `extra.instead`, a slip of print read as what it is) can be matched again.
   Coin is no item on a sheet: write it on the person's card. A `read:` line gives the words the book
   set after a block's last item: what they say goes in `extra`, on the card or in the scene notes.
   (`build-change.mjs` has `check:` lines too, a skill printed below its characteristic: see the page.)
4. **Maps.** For each scene where positions matter, list the features its events use
   (`maps.json` `needs`), then choose: a module's own scene; a ready map from
   `dm-kit/foundry/map-catalogue.json` whose own description has every need; a `make` or `build`
   with the book's rooms; or words. Write each call to `prepare-maps.json`, always `go: false`.
5. **Change files.** `node tools/adventure/build-change.mjs <slug> --thread "<this thread's title>"`
   writes `world-changes/<date>-load-<slug>-actors.json` (the sheets, and a check that reads every
   number back) and `world-changes/<date>-load-<slug>-map-folder.json` (the prepared maps into
   `Places/<Title>`). An item whose way is "hand" is not made: add its gap (kind `hand`). A Rating
   the Core says already includes Strength Bonus (Weapon, Bite, Horns, Tail Attack, # Tentacles,
   Core pp. 338-343) goes on the sheet less SB, as the bestiaries keep it (a Human's Weapon is 4):
   WFRP4e adds SB back. The numbers check does not see Ratings, so the PC step reads one back.
6. **Lint.** `node tools/adventure/lint.mjs <slug> --book <book.txt> --find <scratch>/find.json`
   until it prints no fault. `node --test tools/test/*.test.mjs` lints every pack again without the
   book, and `node tools/world-change.mjs lint <file>` each change file.
7. **Recheck.** Start one checker agent with a fresh context (model Sonnet; decision 8 needs no
   new ask): give it the book's path, the pack's folder and the cards' paths, and nothing else.
   Ask it to check each scene note, card, clue, clock and gap against the lines it cites, and to
   list what is wrong, unsupported by the cited lines, or missing from the book's own scenes. Mend
   the pack and send it back the list of mended files until it finds nothing.
8. **Quiz.** The checker writes 20 questions from the book (not the pack), across every part
   loaded: who, where, what happens if, what a test gives, what a clue shows, what a fight holds.
   Put them in `quiz.json` (`questions: [{ n, q, a, page }]`). A second agent (Sonnet) gets
   `dm-kit/CLAUDE.md` and the pack and no book, and answers each. The checker marks each `right`,
   `wrong`, `missing` (the pack does not say) or `invented` (`marks: [{ n, mark }]`). Pass: 18
   right and none invented. Mend what was missed and ask those again.
9. **Report.** `node tools/adventure/report.mjs <slug> --write` writes `report.json` and seals the
   pack (each file's hash in `pack.json` `files`, so a reload can tell a file the DM changed in
   play). Its printout is the reply to Dustin, word for word. The DM finds the pack by itself (the
   DM Helper's `adventure` action and the bridge's scene notes, the guide's "Running a loaded
   adventure"); a load writes no pointer in `dm-kit/campaign-arc.md`. Lint once more after the seal: until
   then a file edited since the last seal counts as changed in play and is let off its size.
10. Commit with a message that names the thread and gives counts only, push, and ask for the PC
    step (below).

## The PC step for a load

In this order, nobody playing (`docs/agents/pc-step.md` for the steps before and the spellings):

1. `node tools/world-change.mjs run world-changes\<date>-load-<slug>-actors.json`: its own check
   compares every number on every sheet with the book's. Report each failed check line. Then read
   one sheet's Weapon back (`read actor.list name=...`, `read actor.item.list actorId=... name=Weapon`,
   `read actor.item.get actorId=... itemId=... include=prepared`) and report the damage it shows:
   it should be the book's printed Rating.
2. `node dm-kit/build-test/adventure-loader/prepare-maps.mjs <slug>` (what it would do), then
   with `--go`. It writes `C:\Users\daldr\FoundryMCP\world-change-runs\adventure-loader\<slug>\prepare-maps-result.json`.
3. `node tools/world-change.mjs picture "<place>"` for each place it printed; check each need it
   listed "for the picture" is there, and that nothing stands on the map but what the Scene Maker
   made. Report in words; name no hidden thing.
4. `node tools/world-change.mjs run world-changes\<date>-load-<slug>-map-folder.json`.
5. `node dm-kit/build-test/adventure-loader/table.mjs <slug>` (the bridge up): the DM Helper's
   `adventure` start and finish on the pack, put back after, and the scene notes the DM would get on
   each prepared map. Report each FAIL line.

Back in the cloud:

1. Stage `prepare-maps-result.json` and the pictures through folder access (session scratch). For
   each scene, check every room, spot and way in its notes name ("Who is here", "Put them in",
   "What is here") against the place's `where` answer, and mend the notes where the map names it
   differently. A need the picture does not show: choose again (step 4 above) and run the map
   steps again. This is the placement brief's picture check in prep (issue #2, decision 5).
2. Doors and lights the book sets (a locked cellar, a lamp lit) go in the scene's "What is here"
   in words, by the names `where` gives them; the DM sets them on arrival. Setting them in prep
   is not built yet.
3. `node tools/adventure/report.mjs <slug> --write --numbers matched` (or `mismatch`), lint again,
   commit, and send Dustin the new reply.

## The stat block trial

Once, before the first load, and again after a WFRP4e system or World CLI update. It proves a
printed stat block goes on a sheet with no question opening on the hidden login, and settles how
each kind of item is made (`methods.json`). The plan and the verdict are pure code in
`tools/adventure/trial.mjs` (`tools/test/adventure-trial.test.mjs`); the PC script only reads the
world and writes files outside the repo. Its change files are written in the cloud into
`world-changes/` like every change file. They hold made-up numbers and Core entries' names, never
a bestiary's numbers. Two PC steps, nobody playing, World CLI installed:

**PC step 1.**

    node dm-kit/build-test/adventure-loader/trial.mjs index

It reads every owned pack (the name index and its details) and asks World CLI once each for an
actor and a compendium entry, to learn where its answers hold the numbers and an entry's data. It
writes `compendium-index.json`, `compendium-details.json` and `probe.json` in
`C:\Users\daldr\FoundryMCP\adventure-loader\`.

**In the cloud.** Stage those three through folder access: the index to
`tools/adventure/compendium-index.json`, the details to `tools/adventure/compendium-details.json`
(git ignores it), the probe to scratch. Then

    node tools/adventure/trial.mjs files --probe <scratch>/probe.json --write

writes `world-changes/<date>-adventure-loader-trial-{a-import,b-data,c-wounds,d-asks,tidy}.json`:
four trial sheets (A import, B data, C Wounds set by hand, D an item that may ask a question) and
the tidy file that bins them. Run `node --test tools/test/*.test.mjs`, commit them with
`compendium-index.json`, push.

**PC step 2.**

    node tools/world-change.mjs run world-changes\<date>-adventure-loader-trial-a-import.json
    node tools/world-change.mjs run world-changes\<date>-adventure-loader-trial-b-data.json
    node tools/world-change.mjs run world-changes\<date>-adventure-loader-trial-c-wounds.json
    node tools/world-change.mjs run world-changes\<date>-adventure-loader-trial-d-asks.json
    node dm-kit/build-test/adventure-loader/trial.mjs check
    node tools/world-change.mjs run world-changes\<date>-adventure-loader-trial-tidy.json

A run that stops is reported and the next one still runs: `check` judges what is there. A hang on
D (90 seconds, then World CLI gives up) is the finding the brief allows, not a failure; the
question it leaves open on the hidden login goes at its next reload. `check` first makes the plan
again from the PC's own index and stops if the committed files differ from it. It writes
`trial-report.json` and `methods-suggested.json` in
`C:\Users\daldr\FoundryMCP\world-change-runs\adventure-loader-trial\`.

**A round again.** After a fix, the trial runs as a new round: `trial.mjs files ... --round 2
--write` writes `<date>-r2-adventure-loader-trial-...` files with sheets named "Trial sheet A r2
(import)" and so on. New names, because World CLI skips a step a file already did (by name and
content), and round 1's sheets are in the bin by then. `check` judges the newest round.

What round 1 found (2026-11-24, at 0cceefc): every printed kind went on clean both by import and
from data, including a base skill and trait updated, a grouped skill, a specialisation made from
the Core's blank grouped entry ("Lore ()", renamed), a trait with a rating, a talent with an effect,
a weapon and a plain trapping. Acute Sense hangs made from data as well as imported (its Item
Dialog asks which sense): such items are a `hand` gap. WFRP4e 10 keeps the Wounds switch at
`system.settings.autoCalc.wounds`; the Core Human also carries a leftover `flags.autoCalcWounds`
at null, which the first probe took, so sheet C's Wounds stayed at the Core sum. The probe now
takes only a switch it saw as a yes/no. Round 2 (2026-11-24, at daada80) PASSED: sheets A, B and C
and the Wounds switch (W 15 by hand), D hung as before. `methods.json` holds its methods: found
items by import, the base's own by update, an item that may ask is a `hand` gap, a plain trapping
from data.

**Back in the cloud**, stage those two. Copy `methods-suggested.json` over
`tools/adventure/methods.json` when `"trial"` is set (keep the `note`), commit, and tell Dustin in
one line what passed and which kinds need a hand on the sheet (a gap kind `hand`). When the trial
fails, report its lines to the coordinator before any pack is loaded.

## The compendium index

`tools/adventure/compendium-index.json` (committed) holds each owned pack's entries by name and
type, with yes/no flags for how an item behaves when made. `compendium-details.json` (never
committed) holds each bestiary entry's numbers and items, and what a talent's effect adds. Both come
from `trial.mjs index` (it reads the packs in the hidden login's page: World CLI's
`compendium.index` gives names and ids only, and `compendium.get` one entry a call). After Dustin
buys a module (`tools/premium-module.mjs` says so in its report), run that step again and commit
the new name index.

## Loading a module adventure (Build 2)

A premium module Dustin bought (Enemy in Shadows and the like) is in the world already: its own
sheets, scenes and journals, made by the publisher. A module load writes the same pack, from the
module's journal text, and uses those documents **as they are**: it never changes, moves or makes
again anything of the module's. Everything else is as above.

- **Find.** `find.py foundry_<module>.txt --lines A-B` reads the journal text: its "page" is a
  journal page (`pageNames` gives each page's journal and name), and it lists every link the text
  makes (`links`: the module's actors and scenes by world id, other journal pages, compendium
  entries by module, with `otherModules` counts).
- **pack.json** `kind: "module"`, `module: <module id>`, `source.file: foundry_<module>.txt`. The
  module must be one Dustin owns (a pack in `tools/adventure/compendium-index.json`). Its parts
  are its chapters, each with the lines of its own journals (journals sit in the text in any order,
  so only overlap is checked).
- **Scene notes** add `journal: <Journal> > <Page>` to the head: where the DM reads the module's
  own words in Foundry. Notes cite page names, never book pages.
- **cast.json.** A creature the module has a sheet for (its text links `@UUID[Actor.<id>]`) is
  `actor: { how: "module", from: { pack: "<module>.actors", name }, world: { id, name } }` with
  `actorName` the sheet's own name and no folder, numbers or items. The cast call finds it by that
  name, so the name must be one actor's alone (the read-back file checks). A creature with only a
  printed block is made as for a book, in `Adventures/<Title>`.
- **Maps.** A scene the module made for a place (its text links `@UUID[Scene.<id>]`) is chosen
  first: `maps.json` `choice: "book scene"`, `book: { id, name }`, `place` the scene's own name, and
  the scene note's head `map: book scene "<name>"`. It gets no prepare call: the bridge hands the
  notes when the table is on a scene of that name. Its publisher tokens stay; the PC step reads them
  (`read scene.token.list sceneId=<id>`) so "Put them in" adds only who the module did not place.
  No room of a module's scene has a name the cast call knows, so its `at` is `[x, y]`, yards from
  the map's top left: `node dm-kit/build-test/adventure-loader/rooms.mjs <scene id>` (PC step, reads
  only) prints each room's middle and each door, `picture "<scene>"` shows which room is which.
- **Handouts.** A picture the module gives is `how: "module"`, `book: <id in
  dm-kit/handouts/book-handouts.json>`, `paper: <id>`: the prepared paper
  `dm-kit/handouts/<paper>.json` (`{ "title", "book" }`, no `for` or `holder`) the DM hands over.
- **The checklist** wants every actor and scene link in the cast, the maps or `notUsed` (kinds
  `actor`, `map`), and every link to a module Dustin does not own in a `book` or `adventure` gap's
  `links` (its line numbers) or `notUsed` (kind `link`).
- **Change files.** `build-change.mjs` writes `<date>-load-<slug>-module-check.json`, reads only:
  each module sheet and scene by its id (its name must match) and by its name (the id must
  match). An actors file only when some creature is made from a block.

The PC step, in this order around the load's own steps:

1. `node dm-kit/build-test/adventure-loader/untouched.mjs <slug> snap` once the hidden login is up and before the load's steps (a module that rewrites a document when that page loads would show): every
   actor, scene, journal, item, table and playlist with its last change time.
2. `node tools/world-change.mjs run world-changes\<date>-load-<slug>-module-check.json`; report each
   failed check.
3. For each book scene, `node tools/world-change.mjs read scene.token.list sceneId=<id>`: who the
   module already placed (report counts and names in the thread only).
4. The actors file and the prepared maps, if any, as above.
5. `node dm-kit/build-test/adventure-loader/untouched.mjs <slug> compare`: every module document the
   pack uses is there unchanged, and no document from the module (its compendium source) has changed
   or gone; other changes are notes. Run it before `table.mjs`, which writes the DM Helper journal.
6. Then `table.mjs <slug>`: the scene notes are handed on the module's own scenes too.

Back in the cloud, mend "Put them in" from the token read, then `report.mjs --write --numbers
matched` when the read-back and the compare passed.

## Loading the next part (a long book, Build 3)

Dustin says "load the next part" (Check Malus shows a yellow line, "The next part of <title> is not
loaded", once the party is in the last part loaded). A cloud thread, like any load; the same rules.

1. `node tools/adventure/next-part.mjs <slug>` prints what this load reads and must keep: the part's
   number, title, book lines and pages, the ids already used (the new ones are new; `ties.md`'s
   too), the files the DM has changed in play, and what play has changed: this pack's cards that
   are met or filled in, the campaign log's lines that name its people or places, and cards the DM
   made in play for its people. That printout is the thread's alone: it holds story names. Say the
   size of the part's text before spending it.
2. `node tools/adventure/next-part.mjs <slug> --begin --thread "<this thread's title>"` before any
   edit: it writes the files changed in play into `pack.json` `play` (the seal keeps them the DM's)
   and marks the part loaded. From here the lint wants the part's file and its scenes.
3. Read the cards and log lines it listed. **Write the part as a first load writes one**, from its
   own pages only (`find.py --lines A-B`): the part file with `## What play has changed`, its scene
   notes, and every record it adds with `"part": n` (cast, conclusions, clocks, handouts, gaps).
   Mark each difference play made with a `Play:` line beside the book's words, which stay as the
   book has them; the "Put them in" call leaves out whoever play has killed or taken away. A card
   the DM already made for one of its people is linked (`"card": "<slug>", "cardInPlay": true`),
   never written. Files in `play` are never edited. Earlier parts' files nobody has touched may be
   mended (a "Ways on" that now has a scene to point at). Once the part's people are in
   `cast.json`, run `next-part.mjs <slug>` again: it now also lists the cards and log lines that
   name them (someone the party met before the book got to them), to mark and link the same way.
4. **Match** with `--part n` (`match.mjs <slug> --find <scratch>/find-part-NN.json --part n --write`):
   only the new records, since the finder read only the part's lines.
5. **Maps** for the new scenes as step 4 above; a scene at a place an earlier part prepared uses
   that place and needs no new call.
6. **Change files** with `--part n`: `build-change.mjs <slug> --part n --thread "..."` writes
   `world-changes/<date>-load-<slug>-part-NN-actors.json` (only the new part's sheets; none when it
   adds no sheet) and `...-part-NN-map-folder.json` (only its new maps). The folders are found
   again, not made twice.
7. **Lint, recheck, quiz and report** as steps 6 to 9 above. The quiz covers every part loaded. The
   reply (`report.mjs --write`) says what this part added and the pack's totals; a file the seal
   took again as this load's own edit is listed, so a DM's change taken by mistake shows, and so is
   a file in `play` this load edited anyway (put it back from git before the commit).
8. Commit with counts only, push, and ask for the PC step: the load's PC step above with
   `--part n` on `prepare-maps.mjs` (`prepare-maps.mjs <slug> --part n --go`: the places already
   prepared, perhaps played on, are left alone) and the `part-NN` change files.

At the table nothing more is needed: the DM Helper's `adventure part {slug, n}` starts that part's
own clocks (their `inDays` count from the day the party reaches it), and the bridge hands its scene
notes on arrival as for any part.

## Reloading

A reload never overwrites play. `pack.json` `files` holds each file's hash as loaded: a file whose
hash differs was changed by the DM in play, and the lint keeps only its shape rules. A reload
rewrites only files whose hash still matches, adds the next part, and never touches `ties.md`.
Any later edit to a loaded pack (a next part, or a mend) starts with `next-part.mjs <slug> --begin`
or `--play`, which writes the files play has changed into `pack.json` `play`: the seal then keeps
their old hashes, so a reseal never takes the DM's work as the load's. A card that shows play
(met, or anything under "Players know", "Feels about each PC", "Promises" or "What happened") is
kept so even without it.
