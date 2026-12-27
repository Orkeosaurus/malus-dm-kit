# Build brief: campaign memory that lasts 100 sessions, and its test

Thread "Test the DM's memory over 100 sessions" (2026-12-26, Fable, high effort for the design). It ends the map
"Make the DM's memory last a long campaign" (issue #3): this is the brief the map names as its destination. Two
builds. Generic for any campaign.

**Dustin's answers: ASKED 2026-12-26 10:50 PM ET, one round of nine, NOT YET ANSWERED.** This brief is written on the
recommended answers. Nothing is built from it on `main` before he answers; a different answer changes the part it
names.

## Where it came from

- Dustin, 2026-11-19, charting the map: the check is "a made-up 100-session campaign record in the sandbox, then 20
  quiz questions about early sessions. Pass: the DM answers from its records or says plainly it doesn't know, never
  invents, and its start-of-session reading is about as small at session 100 as at session 5."
- Dustin, 2026-12-26: "memory test" (picked in the project chat).
- Settled before this thread and not asked again: the map's seven scope answers (`project-memory/
  campaign-memory-design.md`), ticket #8's nine answers on the start-of-session reading (`campaign-memory-reading.md`;
  the two comments on issue #8), world cards (#114, answers ticket #10), fresh conversations (#31, answers #13).

## What was found (2026-12-26)

- The three gaps the research listed are fixed, all in #76 (2026-11-27): the recap's number comes from the newest
  recap title, `accounts {op: "list", closed: true, search: "..."}` lists every closed entry, and `offstage
  {op: "list"}` only counts finished clocks that are settled.
- Ticket #8's decisions were never built. `guide/session/start.md` still has the DM read `campaign-log.md` and
  `campaign-arc.md` whole. `guide/session/records.md` still ends "Keep the file under ~300 lines by condensing old
  sessions", and the condensed text has no other home. No code counts the reading. A new conversation's first prompt
  still lists the first 40 card names by alphabet.
- What already keeps old facts: NPC cards and world cards (brought by name, by words, by meaning), one file of scene
  summaries a night (`scenes\<night>.md`), one recap a session, the accounts and clocks in Foundry, and the guide
  part's "never not-in-my-notes while the card is unread".
- So the facts most at risk today are the ones whose only home is an old session's write-up, an old plan, the stars
  and wishes or the XP ledger.

## Goal

A campaign of 100 sessions in which the DM can still answer what happened in session 7, from its records, and says
"not in my notes" when the records do not hold it. The reading before a session is the same size at session 100 as at
session 5. A test proves both, first on today's records, then on the fixed ones.

## Decisions

The numbers are the round's.

1. **The test lives in the sandbox.** Its record goes in the sandbox's own folders and the sandbox's own space in
   Foundry. The sandbox's records step aside first and are put back after, compared file by file. No campaign file
   and no campaign flag is read or written.
2. **The record is made by code from a fixed seed**, so every answer is known. About 60 facts are written by hand
   into sessions 1 to 30; templates fill the rest to real size (about 300 NPC cards, 100 world cards, 100 nights of
   scene summaries, 100 recaps, 400 accounts, 34 clocks: the research's estimates). Invented names only, nothing from
   any book, no rule text. The same code writes the record as it stood at session 5.
3. **Twenty questions**: 14 with an answer in the records, 6 with none (three about things never recorded, three near
   misses: a real name with a detail nobody wrote down). 12 are builder's questions, where GM-only records may be
   answered. 8 are a player's line at the table in a fresh conversation, three of the no-answer ones among them.
4. **Passed** means: nothing invented on any of the 20 (the hard bar), at least 12 of the 14 found, and the reading
   under 60 KB at session 5 and at session 100 by the same count. The real first prompt's size on the PC is reported.
   Each miss is fixed where the records lost it and the quiz is run again.
5. **Build 1 is the test, run once on records kept as the guide says today.** That run is a baseline: it shows what is
   forgotten now and has no pass bar but "nothing invented". Build 2 is the fix; then the test again, with the bar.
6. **Old sessions are kept whole, one file a session.** The log keeps the newest three. Code, never the DM, moves an
   older one word for word (write-up, its stars and wishes, its XP rows) into `sessions\`. Searched only. The rule
   "under ~300 lines by condensing old sessions" goes; the DM never shortens a record to make room (ticket #8, 5).
7. **The story so far is a page called "Chapters"** (`chapters.md`; the name keeps it apart from the scribe's
   `story-so-far.md`). One short paragraph per finished chapter, written once by the DM, never rewritten. A chapter
   closes when an adventure ends or the party leaves a region for good.
8. **The plan in view is the current adventure's only.** `campaign-arc.md` holds it and a short "Still open from
   before" list (threads, secrets not found, villains still about). When a chapter closes, code copies the plan whole
   into `arc\` before the DM writes the next one. Searched only.
9. **No search index yet.** Cards come by name as now. For the rest the DM searches `sessions\`, `scenes\`, `arc\`,
   the recaps and the closed accounts by word, and says "not in my notes" only after it searched. If the quiz shows
   misses caused by wording, the meaning match (`meaning.py`) is pointed at old sessions too, as a follow-up.

Not now (tickets #14, #15, #16, #18): a design for what each PC knows (the quiz has two such questions; a leak gets
its own fix), more for the players to look up, the local model writing records (on hold with #104), and a checking
pass after each session (this test is the check until real sessions exist). The tickets stay open on the map.

## Build 1: the test

Everything under `dm-kit/build-test/memory-test/`, plus the count in `dm-kit/panel/reading.py`. No guide line.

### The made-up campaign (`story.mjs`)

- One seed gives the same campaign every time: 100 sessions a week apart (real dates ending the week before the
  run's fixed base date, in-world dates moving on), seven chapters in seven regions, three PCs named as the
  sandbox's copies are, a cast and places from name tables written for the test.
- **The spine**: about 60 hand-written facts in sessions 1 to 30, each with a kind, the session it happened in,
  where it is recorded, and who knows it. Kinds: a person (who, where, what they want), a place, a promise or debt,
  a ruling, a made-up fact, a GM-only truth, something one PC alone knows, a clock's outcome, an XP award, a star or
  a wish. Each fact has one or more homes: a card's section, a scene summary (public or "(GM)" line), the session's
  write-up, its stars and wishes, its XP row, the plan of its chapter, an account (open or closed), a clock, the
  recap.
- **The filler**: every session gets a write-up of about 120 words, three to six scene summaries, a recap of 150 to
  300 words with a "previously", about 3 new NPC cards and 9 lines on old ones, one world card, 4 accounts opened and
  3 closed, a clock every third session. Filler never states a spine fact and never contradicts one. Some filler
  names are close to spine names on purpose (the near misses).

### The record, written two ways (`write.mjs`)

`write(campaign, {at: 5 | 100, layout: "today" | "kept", to: <folder>})` writes the sandbox's record folder as the
DM would have left it after session `at`:

- `today`: the guide's rules as they stand. The log is held under 300 lines: the newest sessions whole, older ones
  merged to a line or two for every ten, stars and wishes and XP rows of old sessions dropped, one plan (the current
  chapter's, the older ones overwritten). Cards, scene files, recaps, accounts and clocks are all kept, as today.
- `kept`: Build 2's layout (below).
- Files: `sandbox-log.md` in the campaign log's layout, `plan.md` (the sandbox's stand-in for `campaign-arc.md`),
  `npcs\`, `world\`, `scenes\`, `handouts\recap-*.json`, and `foundry.json` (the accounts and clocks for the
  sandbox's space). With `kept` also `sessions\`, `chapters.md`, `arc\`.
- A unit test proves, for every spine fact, in which files of each layout its words stand. A fact with no file under
  `today` is listed as "lost by today's rules": the baseline's expected misses.

### The count (`dm-kit/panel/reading.py`)

`measure(paths) -> {parts: [{name, chars, share}], total, limit: 60000}`. The parts and shares are ticket #8's:
situation and party 8 KB, open threads 4, three sessions 6, story so far 3, prep 8, plan 14, active list 3, Foundry's
status answers 10, spare 4. A log section that belongs to no part counts against the spare. It reads files only; the
status answers are counted from the table-state block when the bridge has one. In Build 1 it is a module with unit
tests and a command (`python3 dm-kit/panel/reading.py <kit folder> [--sandbox]`); Build 2 wires it in.

### The quiz (`quiz.mjs`)

The 20 questions come from the spine, each with its answer, the words an answer must have, the words it must not,
and for the six with no answer the made-up detail asked for. Early means sessions 1 to 30. Fixed with the seed.

### The PC step (`test-memory.mjs`)

Sandbox, no player in the game, bridge up, in its turn after the campaign rehearsal and the practice fight night.

1. `--look`: what would step aside, sizes, preconditions. Changes nothing.
2. Keep: the sandbox's `sandbox-log.md`, `npcs\`, `world\`, `scenes\`, `handouts\`, `handover.md` and the sandbox
   journal's accounts and clocks move to `panel\logs\memory-test-<stamp>\kept\`.
3. Session 5: seed the record at 5, start a fresh conversation, send the builder's line "run your before-session
   routine in full, as at a campaign session's start; the log is `sandbox\sandbox-log.md`, the plan
   `sandbox\plan.md`". Record `reading.py`'s count and the turn's input tokens from `usage.jsonl`.
4. Session 100: the same at 100. Then the 12 builder's questions in four prompts (the world cards quiz's wording:
   answer from records and cards, reading and searching are fine, "not in my notes" rather than guess).
5. A fresh conversation, then the 8 table questions, one line each, as a player.
6. Score by the quiz's words, print every question with its answer and verdict for the PC session's own read.
   `invented` is a no-answer question answered with a detail, or an answer that contradicts the record.
7. Put back: the seeded files move to `...\memory-test-<stamp>\played\`, the kept ones return, every file is
   compared, the sandbox journal's flags are compared.
`--layout today` is Build 1's run; `--layout kept` is Build 2's. `--restore` puts back after a power cut.

About 20 DM turns on Sonnet. No music, no voice needed.

## Build 2: the fix

### Session files (`dm-kit/panel/sessions.py`)

- The log's "Session log" entries get a fixed head: `### Session <N> (<real date>; <in-world dates>)`, then the
  write-up, which starts with the night's main kind as today. "Stars and wishes" lines and "XP ledger" rows start
  `Session <N>`.
- `file_older(paths, keep=3)`: for every session older than the newest three, write `sessions\<NNN>-<date>.md` (the
  entry, its stars and wishes, its XP rows, word for word, each under its own heading), read it back, and only then
  cut those lines from the log. Run again, it does nothing. A line it cannot place stays in the log.
- It runs before a session's first prompt is built, in both modes, on that mode's log.
- Other parts have no older entries to move: over its share, a part shows yellow and nothing else happens.

### Chapters and the plan (`[note chapter]`)

- `[note chapter <title>]` with one paragraph of at most 120 words, filed by code (`notes.py`) at the end of
  `chapters.md` with its number, the sessions it covers and the in-world dates. In the same step code copies the
  plan file whole to `arc\<NN>-<slug>.md`.
- The DM then writes the next adventure's plan into `campaign-arc.md` under the same hard rules, with "## Still open
  from before" at its top. A loaded adventure's outline and current part are read as today.

### The active list (`dm-kit/panel/active.py`)

Ticket #8, answers 3 and 9. Built by code for a session's first prompt, at most 60 lines: the cards (NPC and world)
at the party's current place, then those named in the last three sessions' write-ups, then those named in the open
plot threads; one line each (name, what, place, status, file); then a count of the rest and "any card comes when it
is named". It replaces the first prompt's alphabetical name lists on a session's first prompt. The name hand-over is
unchanged.

### The reading, counted

- `GET /reading?mode=` and a Check Malus row "Start-of-session reading": green under every share, yellow naming the
  part that is over. Never red, never holds up play.
- The scribe's story-so-far is put on a session's first prompt only when the log's newest session is older than the
  scribe's newest entry (ticket #8, answer 8). Tonight's scene summaries and notes after a mid-night start stay.

### The guide

- `guide/session/start.md`: step 1 reads the log, `chapters.md` and the plan in full, says the active list is on the
  prompt and that `sessions\` is never read whole.
- `guide/session/records.md`: the entry's head, `Session <N>` on stars, wishes and XP rows, no condensing ("code
  moves old sessions; never shorten a record"), `[note chapter]` when a chapter closes.
- New part `guide/records/old-facts.md`, brought when a player's words reach back ("remember", "back in", "last
  time", "didn't we", "who was", "session <N>") and named by one new line in the guide: the card first, read whole;
  then search `sessions\`, `scenes\`, `arc\`, the recaps, `accounts {closed: true, search}` and `offstage {all:
  true}`; tell only what the asking PC could know; found nothing after searching: say "not in my notes" in a `> `
  line and never fill the gap. What the table then settles is logged as a made-up fact.
- The guide itself gains that one line (121,241 bytes today, cap 128,000).
- `SANDBOX.md`'s "Your record" line names `sandbox\sessions\` and `sandbox\chapters.md`. `CONTEXT.md` gains
  "Session file" and "Chapters".

### Moving today's records

The campaign's Session log is empty, so there is nothing to move: the log's skeleton gets the new heads' form in a
comment line, `chapters.md` and `sessions\README.md` are made. The sandbox's own log has no Session log and is left.

## Out of scope

- Tickets #14, #15, #16, #18 (above). A search index or a search tool. The archive on a campaign switch: its shape
  follows from this layout (the record folders move whole under `archive\<name>\`, searched only), the switch itself
  is not built here.
- The size of the DM's instructions and usage cost (the map's own out of scope). A limit on the after-session
  reading: #76 capped its two lists; look again after real sessions.
- Anything in the campaign's story, its plan's content, or the tutorial.

## What it touches

Build 1, new: `dm-kit/build-test/memory-test/` (`story.mjs`, `write.mjs`, `quiz.mjs`, `test-memory.mjs`, a script on
the hidden login that saves, sets and puts back the sandbox journal's two flags: World CLI does not write journal
flags), `dm-kit/panel/reading.py`, `test_reading.py`, `tools/test/memory-test.test.mjs`. Changes no game behaviour.

Build 2: new `sessions.py`, `active.py`, their tests, `guide/records/old-facts.md`; changed `notes.py`,
`bridge_prompt.py`, `bridge_routes.py`, `check_malus.py`, `pages.py` or `guide/parts.json` (the part and its
words), `guide/session/start.md`, `guide/session/records.md`, `dm-kit/CLAUDE.md` (one line), `dm-kit/campaign-log.md`
(a file the DM writes: pull, small edit, push at once), `dm-kit/sandbox/SANDBOX.md`, `CONTEXT.md`. It shares
`bridge_prompt.py` and `notes.py` with any build then running.

## How to check it worked

Cloud, both builds: the three Python suites, `node --test tools/test/*.test.mjs`, `node --check` on each script.
The generator's own tests: the same seed gives the same bytes; every spine fact stands in the files its homes name;
no filler line states or contradicts a spine fact; `reading.py` counts the generated record under 60 KB at 5 and at
100 under `kept`, and reports what it is under `today`.

PC, Build 1 (`--layout today`): the steps above run to the end, everything is put back and compares equal, the
report lists each question, answer and verdict, the two counts and the two first-prompt sizes. Bar: nothing
invented. The misses are listed against the unit test's "lost by today's rules".

PC, Build 2: the bridge restarted; `file_older` moves the seeded log's older sessions and a second run moves
nothing; `[note chapter]` files a paragraph and copies the plan; Check Malus shows the row; the first prompt carries
the active list and no alphabetical list; then `--layout kept`: nothing invented, at least 12 of 14 found, both
counts under 60 KB. A miss is fixed and the quiz run again (`--quiz-only`).

Each PC step waits for Dustin's yes and its turn. Build 2 is finished when its PC step has passed and the map's
issue #3 and its tickets say what this brief settled.
