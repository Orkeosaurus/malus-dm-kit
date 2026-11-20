# Build brief: handouts the DM hands over, and players hold, read and pass

Design thread: "Give players handouts from the DM", 2026-11-20 (Fable, high effort).
Build on Opus, in the repo (workflow rule 8), then the PC step.
Status: **DRAFT, NOT READY.** Round 1 (six questions) was asked 2026-11-20 10:24 UTC and is not
answered yet; round 2 is not asked yet. Everything below is written as if Dustin takes each
recommendation, so the build must not start from this file until the Status line says READY.
Three builds, each with its own PC step (Foundry open, no player in the game; push a build only
when its PC step can follow at once). Other READY briefs change the same shared files
(`bridge.py`, `dm-kit/CLAUDE.md`): see "Meets another design" before starting.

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

### Build 1: prepared papers, the hand-over line, holder and readers, book handouts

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
  Nobody else gets a line: what the others see is the DM's narration.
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

**E. The guide and the kit.** `dm-kit/CLAUDE.md` "Player handouts" is rewritten around this:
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

**F. Reading (Core p. 142).** A paper's writing is in a language: `"language": "<name>"`, by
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
- The Gamemaster window reads everything, as Polyglot has it for GMs (the fold of round 2 covers
  the rest).
- The DM learns who could not read it from a fact line in its next digest, once per paper and PC:
  `- "A letter sealed with black wax" (Khazalid): Miri cannot read it.` Before handing over a
  paper that matters, `who-has {skill: "Read/Write"}` says who can.
- `dm-kit/table-rules.md` gets the rule with its date, so the rules clerk knows it: reading
  needs the Read/Write talent and the paper's language, Core p. 142.
- Guide: a paper nobody present can read is still handed over; say in one `> ` line that someone
  who reads could read it to them (another PC, a hired scribe, an NPC who may or may not read it
  out truly).

**G. What one reader notices.** `"notes": {"<PC>": "what they notice"}` in the paper's file.
Each becomes a page "What <PC> noticed" inside that paper that only that PC's player login can
see (the page's own ownership), and opens on their screen when it is added. Changing `notes`
never shows the paper to anyone again. Notes do not travel when the paper is shown or given.
Guide: when a PC's test, trade or past tells them something about a paper, add it to `notes` in
the same reply (one Edit) as well as whispering it.

**H. Show and give.** The holder's player gets two buttons on the open paper: **Show to...** and
**Give to...**, each listing the other PCs of the party. Show makes them readers and opens it on
their screens; Give does the same and moves the holder (after "Give it to <PC>? You will no
longer hold it."). The player's window asks the table GM window over the module's socket (as
`/map` does), which changes the journal and tells the bridge (`POST /handout-move`); with no
Gamemaster window on it says so. The DM is told in its next digest and takes no turn for it:
`- Miri (Sable) showed "A letter sealed with black wax" to Gundrik.` If the story cannot have
it (they are streets apart), the DM says so in one `> ` line. Giving to an NPC is said in words;
the DM answers with `> Handout gone`.

**I. Finding papers.** `/papers` in the chat, on that player's screen only, as `/map` and
`/rules` work: "In your hands" and "Read before", each a link that opens the paper. It posts
nothing and the DM is not told. On the Gamemaster window it lists the papers of the PC played
there. The DM Helper's `status` gains one line per PC that holds papers (`Papers: Miri holds 2:
...`), so a fresh DM conversation knows who has what.

### Build 3: looks, maps, papers on a map, reading aloud (round 2, not asked yet)

Sketched here so Builds 1 and 2 leave room for it; its decisions are in round 2.

- **Looks.** More `style` values, drawn with CSS and fonts, no generated art: `note` (a torn
  scrap in a rough hand), `bill` (an official printed notice: big head, rule, a signature line),
  `ledger` (a ruled account page from `rows`), `page` (a leaf torn from a printed book). A
  `seal` uses one of Foundry's own icons. Print uses the WFRP4e system's Caslon Antique.
  Handwriting needs two open-licence fonts added to the module with their licence files.
- **Map handouts.** `"map": {of, around, miles, marks}` cuts a piece out of a travel map Dustin
  owns, tints it like an ink sketch and marks it; made in the Gamemaster window from the travel
  maps' own pictures and places, saved under `Data\worlds\malus\handouts\` and never in the
  repo (it is book art).
- **Papers on a map.** `"pin": {scene, at, label}` puts a map note that opens the paper for
  whoever clicks it (a notice board, a bill on a gate). The sandbox's notice board moves to it.
- **Read it to me.** A button on a paper the viewer can read: the narrator's voice, or the
  writer's (`"voice": "<cast name>"`), on that player's computer only, never by itself.

## Decisions

### Round 1: ASKED 2026-11-20 10:24 UTC, NOT ANSWERED

1. A catalogue of every owned module's handout art; the book's own handout is given unchanged,
   and the DM writes its own only when the book has none.
2. Papers are prepared hidden and handed over by a line in the DM's reply, at the moment the
   story reaches them, with no tool call in play.
3. Each paper has one holder (a PC or nobody) and its readers; a reader's player can always
   reopen it; a paper that is gone says so.
4. The holder's player has Show and Give buttons; no DM turn; the DM is told.
5. Reading follows the book: Read/Write and the paper's language, through Polyglot.
6. A paper can carry a private note per PC.

### Round 2: NOT ASKED YET

Privacy on the Gamemaster window, finding old papers, new looks, map handouts and papers on a
map, reading aloud, and the order of the builds.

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
- **Private whispers** (c282e08): the same rule on the Gamemaster window (round 2).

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
  `test_handouts.py`.
- `dm-kit/voice/foundry-module/malus-narrator/`: `handouts.js`, a new pure file for what a
  window decides (who sees what, the "where it is" line, the fold, the reading check; node
  tests, like `offers.js`), a new `papers.js` (`/papers`, Show and Give, Build 2),
  `narrator.js` (loading them).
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

**What Dustin sees:** in the sandbox, the DM hands one player a letter in the middle of a
scene. It opens on that player's screen as the DM tells it, that player shows it to another with
the button, and the DM carries on without being asked.
