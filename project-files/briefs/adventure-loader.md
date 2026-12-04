# Build brief: the adventure loader

Design thread: "Design the adventure loader", 2026-11-23 (Fable). Build on Opus, in the repo
(workflow rule 8), then the PC step.
Status: **READY TO BUILD.** Dustin answered "recc" (all recommended) to both rounds on 2026-11-23
(round 1 at 1:06 AM, round 2 at 4:18 AM Eastern), so every decision below is his. Do not re-ask
them. Three builds; Build 1 has a load half that can start on his word and a table half that
goes next after the builds now on the PC (decision 12). Spec issue: #55
(https://github.com/Orkeosaurus/malus-dm-kit/issues/55).

Dustin plays Gundrik, so this brief holds no story details of any adventure: counts and file
names only. Keep it that way when you edit it.

## Goal

Dustin's ask (2026-11-23): "start adventure loader". It is idea 12 of the list he was given on
2026-11-21: "Point it at any adventure you own and it prepares the GM-only plan, NPC cards from
stat blocks, ready maps, handouts, clocks and a clue list, then reports what is missing. Night of
Blood was done by hand. Large, and the biggest payoff when you change campaign."

So: Dustin names an adventure he owns and says "load". A cloud thread reads the book and writes
an **adventure pack** into the DM kit, plus the world changes that put its people and places into
Foundry. The PC step puts them in when nobody is playing. At the table the DM runs the adventure
from the pack: a small plan at the start of the session and the notes for one scene when the
party gets there. Dustin is told counts and what is missing, never what the adventure holds.

The loader is a tool. It picks no campaign and no next adventure, and it changes no book.

Words used in this brief (the build adds them to the repo's `CONTEXT.md`):

- **Adventure**: a written scenario Dustin owns, with scenes that can be played.
- **Load**: reading an adventure and making or adding to its pack, then putting the pack's world
  half into Foundry.
- **Adventure pack** (a "pack"): everything a load writes for one adventure, in
  `dm-kit/adventures/<slug>/`.
- **Part**: a piece of an adventure that is prepared in full together: a chapter of a long book,
  or the whole of a short one.
- **Outline**: one page on the whole adventure, parts not yet loaded included.
- **Scene notes**: one file for one place or scene the party can be in. (Not "sheet": a sheet is
  a Foundry character sheet. Not "card": what gets a card besides NPCs is ticket #10.)
- **Gap**: something the adventure needs that Dustin's books, modules or maps do not give.
- **Tie**: a link between an adventure and Dustin's own campaign plan. Never made by a load.

## What exists today (read from the repo at main c92a160)

- **Night of Blood was set up by hand** (2026-11-10 to 11-12): 14 actor sheets for 18 creatures
  made one at a time through the old bridge, four scenes drawn by a macro, a GM notes journal with
  map pins. Dustin had all of it deleted from the world on 2026-11-19. The roadmap
  (`project-files/roadmap.md`, step 6) and the campaign plan (`dm-kit/campaign-arc.md`) still have
  it as the first adventure, and the campaign log still stands at its opening. Leftovers that name
  its deleted scenes: `dm-kit/foundry/build-ambience.js`, `dm-kit/foundry/set-note-icons.js`, one
  example path in `dm-kit/handouts/README.md`.
- **The GM-only plan** is one file, `dm-kit/campaign-arc.md` (16 KB), read in full before every
  session with `dm-kit/campaign-log.md`. It is the campaign's own plot and its ties to Night of
  Blood. Nothing holds the plan of an adventure itself: the DM greps the book
  (`dm-kit/books/*.txt` on the PC, kept out of git).
- **NPC cards** are files, `dm-kit/npcs/<slug>.md` (format in its README). The bridge hands a
  card's summary to the DM when the name comes up (`dm-kit/panel/npc_cards.py`), and token looks
  read `met`, `seen_as` and `token`. One card exists.
- **Maps.** The Scene Maker (`dm-kit/foundry/scene-maker.js`) has `find` and `open` for the 77
  maps in `map-catalogue.json` (each with tags, a line of what is on it, ways in and spots),
  `make` and `build` for a place no map fits, `open ... go: false` to prepare a place quietly,
  `cast` for people (a list in one call, hidden, at a named room or spot), `where`, and `rebuild`
  with a kept start. Places are scenes in the folder "Places", found by name.
- **Handouts** are files, `dm-kit/handouts/<id>.json`; the panel makes the journal at once.
  Papers that are prepared hidden and a catalogue of each module's own handout pictures are in
  `project-files/briefs/handouts.md` (issue #28), not built.
- **Offstage clocks** are in the DM Helper: `offstage {op: "add", name, goal, source, steps}` with
  `on:` a date or `inDays:`; `pass` moves them. One call adds one clock.
- **Clues.** The guide's "Think ahead" section already has the rules: three clues for every
  conclusion the players must reach, extra routes to the same fact and never a new fact, two
  skills or actions for each must-find clue. The DM applies them from memory of the book.
- **World changes.** A build's one-off change is a world change file run by
  `tools/world-change.mjs` (`docs/agents/world-change.md`). An NPC or creature is never made from
  nothing: it is imported from a compendium entry and patched, or cloned. Items whose effect runs
  a script on creation hang the hidden login. A build never deletes: it bins. World CLI runs no
  macros, so anything the Scene Maker must do in a PC step is a script on the hidden login.
- **The start-of-session reading** is decided (issue #8, not built): 60 KB of records, of which
  14 KB is "the current part of the GM-only plan". How the plan is split is ticket #12, open.
- **The books.** 19 books as text. On the PC: `dm-kit/books/` (git-ignored), which also holds the
  premium modules' journal text (`foundry_<module>.txt`). In the cloud:
  `/mnt/project-files/wfrp-library/text/` (the PDF books only). Stat blocks in the text are a
  header row (`M WS BS S T I Agi Dex Int WP Fel W`), a row of twelve numbers, a name line above
  and `Traits:`, `Skills:`, `Talents:`, `Trappings:` lines below. Pages run two columns, so a
  line can carry text from both.
- **What Dustin owns that can be loaded**: 4e books as text (Night of Blood; If Looks Could Kill;
  One-Shots of the Reikland, five; Rough Nights and Hard Days, five; the adventures inside the
  Enemy Within companions; Empire in Ruins, which needs volumes he does not own), Foundry modules
  (Enemy in Shadows, with its journals, actors, scenes and 71 fan battle maps already in the
  world), and 2e books (Plundered Vaults, six; Ashes of Middenheim; Spires of Altdorf).

## Decisions

### Round 1: DECIDED (Dustin, 2026-11-23 06:06 UTC, "recc" to all eight; do not re-ask)

1. **What a load is.** Dustin says "load <adventure>" in the project chat. A cloud thread reads
   the book and writes the pack and the world changes; the PC step puts them in with no player in
   the game. The DM never loads an adventure itself at the table. Usage is spent once per
   adventure, away from game night.
2. **Order of kinds.** Build 1 loads 4e books that are text. Build 2 loads Foundry module
   adventures. The 2e books wait: their stat blocks are not 4e.
3. **The first load is Night of Blood**, into the campaign, and that load is Build 1's proof.
4. **Long adventures are loaded by part.** The outline covers the whole book; full prep is made
   for the next part or two. When the party nears the end of what is loaded, Check Malus shows
   yellow and Dustin says "load the next part".
5. **A ready map only when it has every feature the adventure's events need.** Otherwise the
   Scene Maker builds the place to the book's layout. All of an adventure's maps are made ahead,
   kept in its own folder, with doors, lights and named spots set.
6. **Loaded maps stay empty.** The scene notes list who is where at the start, as the book has
   it. When the party arrives the DM puts that place's people in with one call, hidden where the
   PCs cannot see them yet.
7. **A load adds only extra routes to a clue the book already has**, where the book gives fewer
   than three ways to a conclusion the players must reach, each marked as ours. No new people,
   facts or fights. Ties to Dustin's campaign live in a file a load never touches.
8. **Dustin sees counts and gaps by kind**, with the title of any book or module that would fill
   a gap and never a name from the story. Machines check the pack: code compares every number on
   every actor with the book, and the DM answers a 20-question quiz with only the pack in hand.

### Round 2: DECIDED (Dustin, 2026-11-23 09:18 UTC, "recc" to all five; do not re-ask)

9. **Who gets a card.** Everyone in the adventure with a speaking part or a stat block gets a
   card at load, marked not met, with nothing under what the players know or how the NPC feels
   about each PC. Background names stay in the book until the party meets them; the DM makes that
   card then, as today.
10. **Any number of adventures can sit loaded.** Each waits until the party takes its hook. Only
    a started adventure is in the start-of-session reading. Dustin still chooses what is loaded.
11. **A gap only Dustin can settle gets a decision card each time.** When an adventure takes a
    creature or a rule from a book he does not own and prints no numbers for it, the card names
    the missing book and nothing from the story. Three choices: he buys it; the nearest creature
    he owns stands in for that one case; the scene stays marked "can't be run as written" and
    the DM says so if the party goes there. Until he answers it is the third.
12. **Build 1's place in the queue.** The load half touches no shared file and starts when Dustin
    says. The table half goes next after the builds now on the PC, ahead of the rest of the
    queue, because session one needs Night of Blood back in the world.
13. **A finished adventure keeps its maps, sheets and cards.** Its plan leaves the reading.
    Nothing is cleared out unless Dustin asks, and then people the party never met and maps it
    never visited go to the Build bin, never deleted.

### Settled from standing rules (not asked)

- Dustin never reviews what a load writes (spoilers; the world timeline set the pattern). Replies
  and project memory give counts only.
- The DM uses only books and modules Dustin owns, and says so plainly when it lacks something. A
  gap is recorded and reported. It is never filled by invention.
- Actors come only from a stat block: a compendium entry unchanged, or the book's own block put
  on the nearest owned entry. A person with no stat block gets a card and no actor.
- Book fights run at the book's numbers and stat blocks, whoever is at the table.
- Nothing GM-only goes in a Foundry journal, since a player may sit at the Gamemaster login. The
  plan, the scene notes and the clue list are files.
- Book text never goes in the repo. A pack is written in our own words with the book's pages and
  line numbers; cards cite pages and never copy.
- The DM never speaks, acts, thinks or chooses for a player character. So a card's "Feels about
  each PC" starts empty, and the book's read-aloud text is told in the DM's own words with every
  fact kept, never read out where it says what a character does or feels.
- No AI-painted maps. Pre-made art before drawn art. Gridless, 2 yards per 100 px.
- A build never deletes from the world. World changes go through world change files; a step that
  needs a macro is a script on the hidden login.
- Adventures wait for the party (world timeline, decision 9): a loaded adventure does nothing
  until the DM starts it.
- Tools are generic. Nothing in the loader or in the DM's side of it knows one adventure.

## The design

### 1. The pack

    dm-kit/adventures/<slug>/
      pack.json        what this pack is: title, source file and its hash, edition, the parts and
                       which are loaded, the loader's version, the counts
      outline.md       GM-only, the whole adventure on one page (4 KB at most)
      parts/NN-<slug>.md     GM-only, the plan of one part (8 KB at most)
      scenes/NN-<slug>.md    scene notes (4 KB at most each)
      cast.json        every person and creature: card, actor, where its numbers come from
      clues.json       conclusions, the clues to each, the routes to each clue
      clocks.json      the offstage clocks the book gives, not started
      maps.json        for each scene that needs a map: the features it must have, the choice
                       made, the place name it is prepared under
      handouts.json    the adventure's handouts: where the book gives each one, and how it is made
      gaps.json        every gap: its kind, where it bites, what would fill it, what the DM does
                       instead
      quiz.json        the check's questions and answers, GM-only
      report.json      the counts Dustin is told, and nothing else
      ties.md          optional, never written or changed by a load
    dm-kit/npcs/<slug>.md    the cards (their existing home), with a new line `adventure: <slug>`
    world-changes/<date>-load-<slug>-actors.json     the actors
    dm-kit/adventures/<slug>/prepare-maps.json       the Scene Maker calls for the PC step

**`outline.md`**: the premise, the truth behind it, what each side wants, the parts in order
with one line each and what leads from one to the next, what the book needs (a kind of place, a
season, a date, a book it leans on), the rewards the book gives. For a long book it also covers
the parts not loaded yet, so the DM can foreshadow.

**A part file**: the situation as the part opens, what happens if the party does nothing and
when, what each NPC who matters wants and will do, the scenes in the order the book has them with
one line and the path of each scene's notes, the clocks by name, the conclusions the players must
reach (ids from `clues.json`), the part's rewards, its gaps in one line each.

**Scene notes** (one place or one event; the heading order is fixed so the DM finds things):

    ---
    scene: <id>            part: <n>            place: <the name the map is prepared under, or none>
    book: <text file>, lines <a>-<b>, pages <p>-<q>
    map: ready <catalogue id> | made | built | book scene "<name>" | words only
    mood: <a soundscape mood from soundscape-moods.json>
    ---
    ## What is here          the features the events use, each as the map names it
    ## Who is here at the start
    - <card slug or exact bestiary name>, count, where (a room or spot the map lists), hidden or
      in view, what they are doing, what they do next and what sets it off
    ## Put them in           one ready `cast` call for this place (the DM drops who has gone)
    ## What happens          the book's events here, in order, each with what sets it off
    ## Tests the book names  skill, difficulty, what a pass and a fail give, page
    ## What can be found     clue ids, each with where and how
    ## Handouts              id, when the book gives it, to whom
    ## Fights                who, how many, by the book's numbers; never changed
    ## Ways on               where this leads
    ## Gaps here             what is missing and what to do instead

"Who is here" gives the NPC state build (issue #24) its "doing" and "next" when the people are
cast. Where the book places someone by a rule ("in the cellar or the bar"), the notes say the
rule and the cast call uses the first place.

**`cast.json`**, one record per person or creature the adventure names:

    { "name": "...", "card": "<slug or null>", "count": 1,
      "block": { "lines": [a, b], "page": p } | null,
      "actor": { "how": "unchanged", "from": { "pack": "wfrp4e-core.actors", "name": "..." } }
             | { "how": "book block", "base": { "pack": "...", "name": "..." },
                 "numbers": { "m": 4, "ws": 35, ... , "w": 14 },
                 "items": [ { "kind": "trait", "name": "...", "value": "...",
                              "from": { "pack": "...", "name": "..." } | null } ] }
             | null,
      "folder": "Adventures/<Title>" }

Numbers and names are data, not book text. `"from": null` on an item is a gap.

**`clues.json`**: each conclusion (`must: true` when the adventure cannot go on without it), its
clues (where, what it shows, page), and each clue's routes (a skill or an action, and what a pass
tells an expert). A route we added carries `"ours": true` and a line saying which book clue it
reaches. Lint refuses an added route that names a fact no book clue holds.

**`clocks.json`**: the DM Helper's own `offstage` shape (name, goal, source with page, steps with
text and trace), with `inDays` counted from the day the adventure starts, or `on` only where the
book ties a step to the calendar.

**`ties.md`** is where a campaign's own additions to an adventure go (what
`dm-kit/campaign-arc.md` holds today under "Tonight: Night of Blood as act one"). A load reads it
only to keep its ids from clashing. It stays through a reload.

### 2. Making a pack (the load thread, in the cloud)

The steps are written out for load threads in a new `docs/agents/load-adventure.md`. Tools live
in `tools/adventure/`, are pure code and are tested on made-up text.

1. **Find** (`find.py <book text>`): pages, headings, every stat block (name, the twelve numbers,
   the lines below it), every test the text names with its difficulty, every mention of a
   handout, a map or another book's title, every reward line. The output holds book text, so it
   is session scratch and is never committed. It is the load's checklist: at the end every stat
   block, named test and handout it found is either in the pack or listed as not used, with why.
2. **Write.** The thread reads the adventure whole (a long book: the outline pass reads it whole
   once, then each part is written from its own pages) and writes the outline, the part, the
   scene notes, the cards, the cast, the clues, the clocks, the handout list and each map's
   needed features. Our own words, with pages and line numbers.
3. **Match** (`match.mjs`): each cast member against the names in the owned compendia. The names
   come from `tools/adventure/compendium-index.json`, which a PC step writes with
   `node tools/world-change.mjs read compendium.index ...` for every owned pack (names, types and
   pack ids only), and which `tools/premium-module.mjs` refreshes when a module is bought. A
   block the book takes whole from a bestiary is imported unchanged. A block the book prints
   gets the base the book names, or the Core entry for its species, and the book's numbers.
   Each trait, skill, talent, spell and trapping is looked up by exact name: found, it is
   added; not found, it is a gap and the scene notes carry its rule's page.
4. **Maps.** For each scene where positions matter (the standing rule: a map goes up only then),
   list the features the events need. Choose: the book's own scene where a module has one; else a
   ready map from `map-catalogue.json` that has every needed feature by its own description;
   else a `make` or `build` call with the rooms the book lists, each with its use and what it
   opens off; else, where positions never matter, words only. Write the calls to
   `prepare-maps.json`.
5. **The world change file** (`build-change.mjs`): a folder "Adventures/<Title>" for the actors,
   one import and patch per cast member, its items, default ownership none, and a `check` that
   reads each actor back and `equals` each of the twelve numbers with the book's. That check is
   decision 8's "code compares every number".
6. **Lint** (`lint.mjs`, also run by `node --test`): the pack's shape and size limits; every
   scene has its book lines; every cast member has a card or a bestiary name; every clue belongs
   to a conclusion and every `must` conclusion has three routes or says why not; every gap says
   what the DM does instead; cards have `met: false`, an empty "Players know" and an empty "Feels
   about each PC"; `report.json` equals a fresh count of the files; nothing in a pack names a PC.
   **Copy check**, run where the book text is: no five words in a row with three content words,
   and no eight in a row, shared with the book (the timeline's rule).
7. **Recheck.** One checker agent with a fresh context gets the book and the pack and nothing
   else. It checks each scene note, card and clue against the lines it cites and returns what is
   wrong, unsupported or missing. The load thread mends the pack and the checker looks again at
   what was mended.
8. **Quiz.** The checker writes 20 questions from the book, not from the pack, across every part
   loaded: who, where, what happens if, what a test gives, what a clue shows, what a fight holds.
   A Sonnet agent with the DM's guide and the pack, and no book, answers them. The checker marks
   each right, wrong, or "not in the pack". Pass: 18 right and none invented (a "the pack does
   not say" is a miss, never a fail of the second kind). Misses are mended and asked again.
9. **Report** (`report.mjs`): the counts and the gaps by kind, as section 5 has them.

Steps 7 and 8 use two helper agents per load, the checker and the quiz taker. They are decision
8's machine checks, so a load thread starts them without asking again.

Where the thread reads the book: the cloud copy for a PDF book. `pack.json` records the file's
SHA-256, and the PC step refuses the pack if `dm-kit/books/<file>` has another hash, since the
line numbers would be off. A module's journal text is only on the PC: the load thread stages it
through folder access into session scratch and never commits it.

### 3. Putting it in the world (the PC step)

In `docs/agents/pc-step.md` order, with no player in the game and after the world backup:

1. `node tools/world-change.mjs run world-changes/<date>-load-<slug>-actors.json` (rehearse,
   run, check, as every change file).
2. `node dm-kit/build-test/adventure-loader/prepare-maps.mjs <slug>` on the hidden login (a
   script, because World CLI runs no macros; under `build-test/` so the allow-list already covers
   it): each call in `prepare-maps.json` goes to the Scene Maker with
   `go: false`, then `where` is read for each place and written back to
   `prepare-maps-result.json`: the rooms, spots and ways in each map really has. Doors and lights
   are set as the book has them, and each map's start is kept (`rebuild ... keep: true`).
3. The load thread checks every "where" in the scene notes against that result, mends the ones
   the map names differently, looks at one picture of each prepared map (staged through folder
   access) to see that the needed features are there, and pushes again. This is the placement
   brief's "picture check in prep" (issue #2, decision 5).

An adventure's maps go in a folder of their own under "Places" ("Places/<Title>"). The Scene
Maker finds a place by its name and its flag wherever it is filed; if that lookup proves to be
tied to the top folder, teaching it the subfolder is part of this build.

**First thing the build proves, before any pack is written:** that a printed stat block can be
put on a sheet through World CLI without a question opening on the hidden login. A trial in the
sandbox, like World CLI's own: one made-up stat block with a trait that takes a value, a grouped
skill, a talent with an effect and a weapon. The ladder, in order: import the item from the
compendium; make it from the compendium entry's `data`; start from a base that already carries
the item and update its value. What still hangs is listed as a kind of gap ("needs a hand on the
sheet"), and the brief comes back to this thread before Night of Blood is loaded.

### 4. At the table (the DM's side)

- **Start of session.** For each started adventure the DM reads `outline.md` and the current part
  (12 KB at most together), with the campaign plan. When the reading limit of issue #8 is built
  these are "the current part of the GM-only plan"; how they share its 14 KB with the campaign's
  own plan is ticket #12's to say.
- **Scene notes are handed over by the bridge**, like NPC cards: when the table moves to a map
  prepared under a pack's place name, or the DM's reply or a player's line names a scene's place,
  that scene's notes go on the DM's next prompt under a header that says they are the DM's alone.
  Once per conversation unless the file changed. A fresh conversation's first prompt lists the
  started adventures, their current part and the paths of the scenes already visited.
- **`adventure` in the DM Helper** (state in its journal's flags, with the sandbox twin the space
  rule gives it): `{op: "list"}` (loaded adventures by title, each waiting, started or finished:
  decision 10);
  `{op: "start", slug}` (marks it started on today's game date and starts its clocks from
  `clocks.json` in one go, hidden); `{op: "part", slug, n}`; `{op: "scene", slug, id}` (marks a
  scene visited); `{op: "finish", slug}` (stops its clocks that have not ended and takes it out
  of the reading; its maps, sheets and cards stay where they are, decision 13). `status` gains
  one line per started adventure: title, part n of m, loaded to
  k, day d. The pack's machine files reach the macro from the bridge (a new read-only
  `/adventures`), as the cards reach the looks code.
- **Arriving.** `open {place}` shows the prepared map. The DM reads the notes, drops from the
  "Put them in" call anyone the story has moved or killed, and calls `cast` once. Words follow
  the tool's answer, as now.
- **The guide** gets one generic section, "Running a loaded adventure": the pack is your map of
  the book and the book stays the source; read the notes before you narrate a scene; when the
  notes do not answer, open the book at the lines the notes give and nowhere else first; never
  read boxed text out where it speaks for a PC; a gap is said plainly and never filled; book
  fights as written; a clue route marked ours reaches a book fact and adds none; the pack is
  never shown, quoted or put in a journal. The campaign section loses its Night of Blood lines
  that the pack now covers.
- **Cards made by a load** (decision 9: everyone with a speaking part or a stat block, nobody
  else) start `met: false`, with `seen_as` and a plain `seen_token` (no
  question marks), `source` the book and page, and empty "Players know", "Feels about each PC",
  "Promises" and "What happened". The DM fills those in play, as with any card.
- **A reload never overwrites play.** A file the DM has changed since the load (a card with
  something under "What happened", scene notes the DM added to) is left as it is and listed; a
  load only adds new files and updates files nobody has touched. `pack.json` keeps each file's
  hash as loaded so code can tell.

### 5. What Dustin is told

One reply per load, built from `report.json`:

    Loaded: <title>, part 1 of 1.
    Scenes 9. People with a card 11. Stat blocks 7, on 14 sheets. Maps: 3 ready, 1 built,
    5 played in words. Handouts 0. Clocks 2. Conclusions 4, with 13 routes (2 ours).
    Checks: every number on every sheet matches the book. Quiz 19 of 20, nothing invented.
    Gaps: 1 trait not in your modules (the DM has its page). Nothing needs you.

(The figures above are made up.) Kinds of gap: a stat block item not in the owned compendia; a
creature or rule the book takes from a book Dustin does not own, named by that book's title; a
scene with no fitting map that could not be built; a handout that could not be made; a part that
leans on an adventure not owned. A gap only Dustin can settle is put to him on a decision card in
words that give nothing away (decision 11): the load thread posts the card, carries on with
everything else, and records the scene in `gaps.json` as "can't be run as written" until he
answers. "The nearest creature he owns" is then one cast record with `"how": "stand-in"`, his
words and their date beside it, and the scene notes say whose numbers are on the sheet. It
stands in for that one case and is never reused for another.

### 6. Night of Blood, the first load

- Source: `nightofblood_cubicle7.txt`, 434 lines, 11 pages. `find.py` must report 7 stat block
  header rows; the hand-made version had 14 sheets for 18 creatures, and the load's counts are
  compared with those.
- It is placeless in the book. Where and when it happens in this campaign is the tie's business
  and stays in `dm-kit/campaign-arc.md`, untouched.
- The load tidies the leftovers that name the deleted scenes (section "What exists today").
- The campaign log stands at the adventure's opening, so `adventure start` is run by the DM at
  the first session, not by the build.

### 7. Module adventures (Build 2)

The journals, actors, scenes and handouts are already in the world, viewable by players by
Dustin's standing choice. So a load writes the plan, the scene notes, the cards, the clues and
the clocks, points `cast.json` at the actors that exist (no change file for them), and picks
battle maps (the fan battle maps before the module's overview scenes, as the digest already
says). A module scene keeps the tokens its publisher placed: the book put them there, and nothing
in a book scene is moved without Dustin's yes (placement brief, round 2, answer 5). Scene notes
cite the journal and page by name. Handouts come from the handouts build's catalogue
(`dm-kit/handouts/book-handouts.json`) and are prepared hidden, so this build needs handouts
Build 1 (issue #28).

### 8. Long books (Build 3)

`pack.json` knows every part from the outline pass and which are loaded. "Load the next part"
writes the next part and its scenes, people and maps the same way. The load thread first reads
the campaign log and the cards for what play changed (who is dead, what burned, what the party
knows) and marks those differences in the new part's notes; it changes nothing the book says.
Check Malus gains one yellow line, "The next part of <title> is not loaded", when a started
adventure's current part is the last one loaded and the outline has more.

## Builds

- **Build 1: the pack, the tools, the table side, Night of Blood.** Two halves.
  The load half touches no shared file and can start at once: `tools/adventure/`, the pack
  format and its lint, `docs/agents/load-adventure.md`, the compendium name index, the stat block
  trial, the Night of Blood pack, its world change file and its maps.
  The table half goes next after the builds now on the PC (decision 12; it edits `bridge.py`,
  `dm-helper.js` and `dm-kit/CLAUDE.md`, one build at a time on those): the hand-over of scene
  notes, `adventure`, the guide section. Until it is
  in, the campaign plan carries a three-line pointer to the pack so the DM can read it by hand.
- **Build 2: module adventures**, after handouts Build 1 (#28). Proof: the first part of Enemy in
  Shadows loads with no change to the module's own documents. PASSED and LIVE 2026-12-04 at 6ad8e0b (thread
  "Adventure loader Build 2"; PC step: module check 24/24, untouched compare all PASS, table.mjs 20/20). Choices made
  in the build (not Dustin's): a module sheet is `actor.how "module"` with its world id and name, never made or
  moved; the module's own scene is `choice "book scene"`, never prepared; a scene head names `journal: <J> > <Page>`;
  the reads-only `<date>-load-<slug>-module-check.json`; `untouched.mjs` snap/compare around the PC step.
- **Build 3: long books by part**, with the Check Malus line. PASSED and LIVE 2026-11-27 at 574dd8c (thread "Build
  adventure loader Build 3"; PC step: table.mjs 28/28). Choices made in the build (not Dustin's): each part in
  `pack.json` carries its own book lines and pages; a record a later part adds carries `"part": n`;
  a part's clocks start the day `adventure part` reaches it; a later part's file has "What play has
  changed" and its notes mark differences on `Play:` lines; `next-part.mjs --begin` records the
  files play changed (`pack.json` `play`) before a load edits anything, and the seal keeps them the
  DM's; a card the DM made in play is linked with `cardInPlay`. No Check Malus config was needed:
  the check reads the packs and the bridge's state file.
- **Later, not planned here:** the 2e books; cutting a PDF book's handout pictures on the PC.

## Usage

A load reads the adventure about three times (write, recheck, quiz making) and the pack twice.
Night of Blood is 37 KB of text, about 10,000 tokens a read. Rough Nights and Hard Days is 480 KB,
so it is loaded an adventure at a time; Enemy in Shadows is 820 KB, a part at a time. The load
thread says the size before it spends it. At the table a started adventure costs 12 KB at most at
the start of a session and 4 KB at most on arriving somewhere, in place of grepping the book in
the middle of a scene.

## Meets other designs

- **Token placement (#2)**: its named spots and roles are what "where" in the scene notes uses,
  and it said book scenes are marked "in prep when the campaign gets near them". Map prep in a
  load is that prep. Until its Build 1 is in, "where" names rooms and the catalogue's spots.
- **NPC state and movement (#24)**: the notes' "doing" and "next" seed a state when someone is
  cast; arrivals come in by a door as that brief has it.
- **Handouts (#28)**: prepared papers and the book handout catalogue. A load writes the papers
  hidden; the DM hands them over with that brief's line.
- **World timeline (#30)**: its events marked `adventure` wait for the party. `pack.json` carries
  the same title, so `adventure start` can tell the timeline which adventure has begun (wired in
  whichever of the two builds lands second).
- **Campaign memory (#3)**: sizes above fit issue #8's plan share; ticket #12 decides how
  finished parts leave the reading, and this brief's "finish" follows it. A campaign switch
  archives packs with the rest; the layout of that archive is the map's to decide.
- **Token art for known characters (#22)** and no question marks: a load's cards carry `seen_as`
  and a plain picture from the start.
- **Music that fits**: each scene's `mood` is one the soundscape list already has.
- **Region travel**: a load places no pin. The DM pins a place when the party learns of it.
- **The sandbox**: packs are never loaded into the sandbox. Only the stat block trial runs there.
- **Fights by code and the fight desk**: nothing changes; the book's numbers are on the sheets.

## Out of scope

Choosing an adventure or a campaign. Writing ties between an adventure and Dustin's plan.
Changing a book's fights, people or facts. The 2e books. Adventure seeds and hooks that have no
scenes (the Middenheim hooks, the Imperial Zoo expeditions). Painted maps. A load run by the DM
at the table. Dustin reading a pack. Clearing a finished adventure out of the world as a routine
step (decision 13: only when he asks, and then into the Build bin by a world change file).

## Touches

New: `tools/adventure/` (`find.py`, `match.mjs`, `build-change.mjs`, `lint.mjs`, `report.mjs`,
`compendium-index.json`) with tests in `tools/adventure/` and
`tools/test/`; `docs/agents/load-adventure.md`; `dm-kit/adventures/README.md` and
`dm-kit/adventures/night-of-blood/`; cards in `dm-kit/npcs/`; one file in `world-changes/`;
`dm-kit/build-test/adventure-loader/` for the PC step (`prepare-maps.mjs`, the stat block trial).
Changed: `dm-kit/panel/bridge.py`
(shared), `dm-kit/foundry/dm-helper.js`, `dm-kit/CLAUDE.md` (shared), `dm-kit/panel/npc_cards.py`
(the `adventure:` line is read and ignored by recall), `dm-kit/campaign-arc.md` (the pointer),
`CONTEXT.md`, `CLAUDE.md` (the repo's, one table row for loads), `tools/premium-module.mjs`
(refreshes the name index), the Check Malus config in Build 3. Not changed:
`.claude/settings.json` (the PC step's
scripts sit under `dm-kit/build-test/`, which is already allowed). Perhaps changed:
`dm-kit/foundry/scene-maker.js` (shared), only if places in a subfolder are not found.

## How to check it worked

In the cloud, before the push: the unit tests for `find.py` on made-up two-column text (a block
split across columns, a block with no name line, two blocks in a row), `lint.mjs` on a good pack
and on one pack per rule it refuses, `build-change.mjs` output passing
`node tools/world-change.mjs lint`, `node --test tools/test/*.test.mjs`, the bridge tests for the
hand-over (handed once, handed again after a change, never in the sandbox, never to a player's
panel, and with two packs loaded only the started one is in a new conversation's list), `node
--check` on each changed script.

In the PC step, Foundry open and no player in the game:

1. The stat block trial in the sandbox passes, or its failures are listed as a kind of gap.
2. The Night of Blood change file rehearses, runs and passes its own check: every number on
   every sheet equals the book's.
3. `prepare-maps.mjs` prepares every map; each needed feature is found in `where` or in the
   picture; nothing stands on any of them but what the Scene Maker itself makes.
4. From the hidden login in a throwaway conversation: `adventure list`, `start`, `status`, the
   clocks listed hidden, then `finish`, and the world compares equal to before `start`.
5. The hand-over: with the table on a prepared map, the DM's next prompt carries that scene's
   notes once; a player's panel and the story box never show them.
6. The quiz score and the counts go to Dustin; nothing else does.
