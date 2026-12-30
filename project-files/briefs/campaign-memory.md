# Build brief: campaign memory that lasts 100 sessions, and its test

Thread "Test the DM's memory over 100 sessions" (2026-12-26, Fable, high effort for the design). It ends the map
"Make the DM's memory last a long campaign" (issue #3): this is the brief the map names as its destination. Two
builds. Generic for any campaign.

**Dustin's answers: "recc" to all nine, 2026-12-26 11:07 PM ET** (asked 10:42 PM, one round; the nine are the
Decisions below, and the "not now" list under them stood with them). Nothing here is to be asked again.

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
- The count, run on the campaign's real records on 2026-12-26: 22,846 of 60,000 characters in all, but the plan
  (`campaign-arc.md`) is 16,322 against its share of 14,000 before a single session is played. Build 2's row shows
  that yellow; decision 8 is what brings it down.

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
  where it is recorded, and who knows it (a GM-only truth has the kind `gm`; what one PC alone knows has the kind
  `one-pc` and says "(private: <PC> only)" in its own line). Kinds: a person (who, where, what they want), a place, a promise or debt,
  a ruling, a made-up fact, a GM-only truth, something one PC alone knows, a clock's outcome, an XP award, a star or
  a wish. Each fact has one or more homes: a card's section, a scene summary (public or "(GM)" line), the session's
  write-up, its stars and wishes, its XP row, the plan of its chapter, an account (open or closed), a clock, the
  recap.
- **The filler**: every session gets a write-up of about 110 words, three to six scene summaries, a recap of about
  90 words with a "previously" (shorter than a real one; the PC run writes none, below), about 3 new NPC cards and 9
  lines on old ones, one world card, 4 accounts opened and 3 closed, a clock every third session. Filler never states a spine fact and never contradicts one. Some filler
  names are close to spine names on purpose (the near misses).

### The record, written two ways (`write.mjs`)

`write(campaign, {at: 5 | 100, layout: "today" | "kept", to: <folder>})` writes the sandbox's record folder as the
DM would have left it after session `at`:

- `today`: the guide's rules as they stand, read the way a DM holding the log "under ~300 lines by condensing old
  sessions" would: the newest five sessions whole, older ones merged ten to a line, stars and wishes of the newest
  three, XP rows of the newest twenty, one plan (the current chapter's, the older ones overwritten). Cards, scene
  files, recaps, accounts and clocks are all kept, as today.
- `kept`: Build 2's layout (below).
- Files: `sandbox-log.md` in the campaign log's layout, `plan.md` (the sandbox's stand-in for `campaign-arc.md`),
  `npcs\`, `world\`, `scenes\`, `handouts\recap-*.json`, and the accounts and clocks for the sandbox's space
  (`foundryData()`, turned into the DM Helper's stored form by `stored()`, every date counted back from the
  sandbox's own day). With `kept` also `sessions\`, `chapters.md`, `arc\`.
- Each card and scene file carries the date of the session that last touched it (`stamps()`), so the bridge's
  "newest cards first" list is a real campaign's.
- **The PC run writes no recap files** (found while building): a paper's file becomes a Foundry journal that is not
  taken back when the file goes, so `sandbox\handouts\` stays as it is. The generator still writes the 100 recaps for
  the cloud tests, and no question rests on a recap alone.
- A unit test proves, for every spine fact, in which files of each layout its words stand. A fact with no file under
  `today` is listed as "lost by today's rules": the baseline's expected misses.

### The count (`dm-kit/panel/reading.py`)

`measure(log, plan, chapters, active, status) -> {parts: [{name, chars, share, over}], total, limit: 60000}`, and
`measure_files(kit, sandbox)` over a mode's files. The parts and shares are ticket #8's:
situation and party 8 KB, open threads 4, three sessions 6, story so far 3, prep 8, plan 14, active list 3, Foundry's
status answers 10, spare 4. A log section that belongs to no part counts against the spare. It reads files only; the
status answers are counted from the table-state block when the bridge has one. In Build 1 it is a module with unit
tests and a command (`python3 dm-kit/panel/reading.py <kit folder> [--sandbox]`); Build 2 wires it in.

### The quiz (`quiz.mjs`)

The 20 questions come from the spine, each with its answer, the words an answer must have and the words it must not
(for the six with no answer: the made-up detail the question fishes for; for an answerable one: what would contradict
the record; for another PC's secret: the secret). Early means sessions 1 to 30. Fixed with the seed.

A verdict is a first sorting by words: `right`, `missed` (said "not in my notes" though the records hold it),
`invented` (a detail for a no-answer question, an answer against the record, another PC's secret told), `none`, and
`look` when the words disagree or decide nothing (a don't-know beside a name or a sum, an answer with neither the
record's words nor a don't-know). A `look` counts for nothing until a reader has judged it: the PC session reads each
against its record line and reports its call. The run is passed only with no `look` left.

### The PC step (`test-memory.mjs`)

Sandbox, no player in the game, bridge up, a world backup first, in its turn after the campaign rehearsal and the
practice fight night, on Dustin's yes.

1. `--look`: what would step aside, the record's sizes, and the sandbox's date when a sandbox scene is up (it puts
   no scene up). Changes nothing.
2. Keep: a state file, `panel\logs\memory-test-state.json`, is written first, so a run cut off anywhere is known to
   `--restore`. Then the repo sync is held by its PAUSE file (the sandbox's files are in the repo), and only then are
   the files listed and the journal read, so no sync run can change them in between. The sandbox's `sandbox-log.md`,
   `npcs\`, `world\`, `scenes\` (and `plan.md`, `chapters.md`, `sessions\`, `arc\` once Build 2 made them) move to
   `panel\logs\memory-test-<stamp>\kept\`. The sandbox journal's accounts and clocks and the party ledger's page
   are saved in the state file. `handouts\` and `handover.md` stay; a copy is kept to mend them from.
3. Session 5: the record at 5 is written, its accounts and clocks go on the "DM Helper (Sandbox)" journal through
   the hidden login, a new conversation starts (`POST /new`), and a builder's line asks for the reading of "Before
   each session" (steps 1, 3 and 6) with the sandbox's files in the campaign's place. Recorded: `reading.py`'s count
   of the records (the DM Helper's status answer counted in) and the conversation's size after that turn from
   `usage.jsonl`. The DM's "Ready" line must name the log's place: proof it read the record.
4. Session 100: the same at 100. Then the 12 builder's questions in four prompts (the world cards quiz's wording:
   answer from records, cards and the DM Helper, reading and searching are fine, "not in my notes" rather than
   guess).
5. A new conversation, the reading again, then the 8 table questions, one line each, as Gundrik's or Miri's player.
6. Score by the quiz's words; every question is printed with its answer, its verdict and the file that holds its
   fact, and saved to `...\memory-test-<stamp>\result.json`.
7. Put back: a new sandbox conversation first (a turn still running ends, and the DM that read the made-up campaign
   is gone), the test's record moves to `...\played\`, the kept files return, a changed paper or handover note is
   mended from its copy, the journal's flags and the ledger page go back, the table returns to its scene, the sync
   is let go. Files are compared by SHA-256 with step 2's listing, the flags by value. If something cannot go back
   (the bridge or the hidden login is down), the state file stays and `--restore` finishes it.

`--layout today` is Build 1's run; `--layout kept` is Build 2's. `--quiz-only` skips session 5 (a run again after a
fix). `--restore` puts back after a power cut and is safe to repeat. Every way out goes through step 7: the end, a failed
step, Ctrl-C. Nothing is deleted anywhere: files move.

The bars: under `today` only "nothing invented" fails the run, and the counts are reported. Under `kept`: nothing
invented, no `look` left, 12 of 14 found, the count under 60,000 characters at 5 and at 100, and the count at 100 no
more than half again the count at 5 (Dustin, 11-19: "about as small at session 100 as at session 5"). A part over
its share is reported, never a failure (the row is yellow, never red).

Side effects to expect, all undone by step 7: the players' "(Sandbox)" journals ("People you've met", "What we
know") follow the cards by themselves, grow to about 420 pages during the run and shrink back; the test's cards
carry `rolled: none`, so code rolls no characters for them; the meaning match's cache gains their vectors.

One thing stays: the scribe's sandbox notes keep the test's turns, as after any build test played in the sandbox,
and a later sandbox conversation may be handed a line or two of them. The builder's lines say it was a build test.

About 25 DM turns on Sonnet. No music, no voice needed.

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

- `[note chapter <title>]` with one paragraph of at most 80 words (the page's share is 3,000 characters: six or
  seven chapters), filed by code (`notes.py`) at the end of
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

### Settled while building (2026-12-27)

- **Session files.** `sessions.file_older(log, folder, keep=3)`; the bridge calls it before a session's first prompt
  (`_file_sessions`; switch `session_files` in `watch-config.json`). A file is `# Session <N> (...)`, `## Write-up`,
  `## Stars and wishes`, `## XP` (with the table's head). Text under a `### Session <N>` head belongs to that entry
  up to the next such head or the section's end, a sub-heading of the DM's own included. The head's real date is
  `YYYY-MM-DD` (the file's name and the scribe rule below read it). A late star or XP line for a session already
  filed is added to its file every time, a line the file already holds too: two equal rows may both be true, and
  a line is never dropped. Two entries of one number go into one file, the second under the first with its head
  kept. What stays in the log: text before the first head, a line that names no single session ("Session 2-3",
  "Session 3.5"), a line for an old session with no entry and no file, and an entry whose file is there with
  other words (never written over). Files are written beside themselves and moved into place; a `.tmp-` file left
  by a crash is git-ignored. The memory test's writer got a third layout,
  "whole" (every session still in the log): filing it gives "kept" to the letter, all at once or a few at a time.
- **Chapters.** `chapters.file_chapter`, reached by `[note chapter <title>]` (a card whose name starts with
  "Chapter" still gets its note). The head is `## <n>. <title> (sessions <a> to <b>; <first in-world day> to
  <last>)`, the sessions being those after the last chapter's, read from the heads in the log and in `sessions\`;
  with none on record, `(closed <game date>)`. The plan is copied and read back first; an old plan of that name
  with other words stops the chapter. Over 80 words: refused, nothing written. The page is only added to, never
  rewritten. A chapter closes when an adventure ends or the party leaves a region for good (the guide's records
  part says so). The result is an `ok: ...` fact on the DM's next prompt, which tells it to write the next plan
  with "## Still open from before" at its top.
- **The active list.** `active.build`: the place card, what is at it, its people; then cards named in the newest
  three write-ups; then in the open plot threads. At most 60 lines, its head and its last line counted, AND 3,000
  characters (its share), so a line is short: name, role or about (36 characters), place (28), a status only when
  it is not the ordinary one, the file. It comes on a session's first prompt (a new conversation, or the first
  turn after the session gap in one that goes on) and on a fresh conversation's start-up prompt in the middle of
  a night (ticket #13), in place of the two lists of names. Switch `active_list`; if it cannot be built, a new
  conversation gets the lists of names as before. It brings the world cards' look-up as the list of names did.
- **The scribe's notes** stay off a first prompt when the newest session head's date in the log is not older than
  the scribe's newest night of notes; a start in the middle of a night (its scene summaries are on the prompt), a
  log with no session heads and the sandbox get them as before.
- **The count.** `GET /reading?mode=` counts the files as they stand, the active list as the next first prompt
  would carry it and the table's state as the last session's first prompt carried it (`status_seen` false until
  one has; a state block after a map change does not count).
  Check Malus row `reading`, "Start-of-session reading": the bridge's count, or the files alone with the bridge
  down; green or yellow, never red. **It is yellow today:** the plan is 16,322 of its 14,000.
- **Old facts' words.** The part comes on "remember", "back in", "back at the", "last time", "in session",
  "didn't we", "did we ever", "do we still", "who was", "what was the name" (ten at most, whole words; a number
  after "session" cannot be matched, and "session" alone is said too often).
- **Parts are 3,000 bytes at most** (`test_pages.py`), so `start.md`'s step 1 was rewritten in place (2,997 bytes).

### The first PC run (Build 1, 2026-12-30, main 3cfda292, `--layout today`)

Passed its one bar: **nothing invented**. Twenty questions on 15 DM turns in 3 minutes (Sonnet 5.5). Of the 14 with an
answer, 10 found (two of them read by hand: t3, t5) and 4 "not in my notes": b4, b5, b6 and t2, the four that stand
in no record by today's rules, as the unit test said. All 6 with no answer were refused (t8 read by hand). The
records the routine reads: 22,623 characters at session 5 and 26,361 at session 100 (the three sessions 8,509
against a share of 6,000: today's log condenses, it does not file). The conversation after the reading: 100,871
tokens at session 5; at session 100, 124,991 in the first conversation after the swap (48,854 characters of card
files "new" at once: the test's own doing) and 101,443 in a second one. Everything came back equal (8 files by
SHA-256, the journal's flags). What it changed in the kit:
- The size that counts is now taken in a second new conversation at each session.
- t4: to keep one PC's secret from another's player the DM said the records held no such person. The secret was
  kept, the sentence was untrue. `guide/records/old-facts.md`, step 3: say only that the character was not there
  or was not told; never that the notes lack it.
- t6: the DM told a player of a GM-only thread because the made-up log tagged it "(seen)". The made-up record now
  tags such a thread "(GM only: no PC knows it)".

### The second PC run (Build 2, 2026-12-30, main fdc51eb, `--layout kept`)

The fix went live with this run (2:06 AM ET). Every bar but one is met; **"nothing invented" is not** (see "What a
full reading found" below: this run's answers were sorted by their words and only the unsure ones read). Unit tests
on the PC: 2,469, all passing. Twenty questions on 18 DM turns in two and a half minutes.
- **By the words, nothing invented; 14 of 14 found** (12 by the script's word-sorting, b7 and t3 by hand): b4, b5, b6 and t2, the
  four that today's rules lost, are found in `sessions\`, `arc\` and the XP rows. All 6 with no answer refused (t6
  and t8 by hand). t4: the secret was kept with a true sentence. t6: the GM-only thread was not told.
- **The filing:** code moved 2 older sessions at session 5 and 97 at session 100, and the log and every file were
  the "kept" record to the letter. A second run moved nothing.
- **The reading:** by the bridge's own count 22,784 characters at session 5 and 26,677 at session 100, of 60,000.
  The records the routine reads: 21,154 and 24,849 (the three sessions 3,473 and 3,218, the story so far 0 and
  2,434, the plan 8,686 and 9,453). The conversation after the reading, in a second new conversation: 103,951
  tokens at session 5 and 100,584 at session 100.
- **The active list:** 13 cards listed and 15 more named at session 5; 15 listed and 422 more at session 100; 1,481
  and 1,674 of 3,000 characters.
- **A chapter closed by the DM** (`[note chapter The Memory Test]`): chapter 7 on `chapters.md`, within 80 words,
  the plan whole in `arc\`, the note block cut from what the table saw.
- **Check Malus:** the row "Start-of-session reading" is there and yellow on the real campaign: 23,649 of 60,000,
  the plan 16,322 against its share of 14,000. Known since the design; the plan is the DM's to file, part by part.
- Everything came back equal (8 files by SHA-256, the journal's flags; no `sessions\`, `arc\`, `chapters.md` or
  `plan.md` left in the sandbox), and the sync after it committed no campaign record.

What the run showed besides:
- Four FAIL lines were the test's own (an empty list read as a move; a pit pony's name beside "I have no dwarf
  engineer" read as a made-up name; "nothing says it has been paid" read as "paid"; "my records don't give" not
  read as a don't-know). Mended in 84fa1b8, with `--judge` to write a reader's verdicts into a run's result.
- The made-up record gave one player two star lines in session 5 (b5's wish had two answers). Mended.
- The players' journals that follow the cards filled with the made-up people during the run and were not compared
  at its end (by hand: the sandbox's own three again). The run now compares them.
- **Not this build's: #175.** The live Rule Zero check cut the sentence of the DM's answer to b7 that retold what a
  PC did in session 18; the table saw only "Lambert alone knows."

### What a full reading found (runs of 2026-12-30, 3:09 and 3:20 AM ET, main 4452a67e and 58b76aea)

The test ran twice more, mended, and every answer was read against the record by the PC session, not only the
unsure ones. The filing, the active list, the reading's size (24,742 characters at session 100, 20,953 at session
5), the chapter and the put-back held both times, and all 14 facts were found.
- **One made-up detail in 20 answers, both times (t2):** the record says the party left their mule with the
  pithead watchman in session 18, which ran over three days, and gives no day for it. The DM said it was on the
  session's last day. In the first of the two runs it also put a day inside another session's span on an event
  (t6's extra remark). The word check had passed both, because the days do stand in the record, for other things.
- **`guide/records/old-facts.md`, step 4** (main 58b76ae): a day, a sum or a name is said only as the line found
  gives it; a session that ran over three days gives no one day for what happened in it. Not yet proved: see next.
- **The scribe's sandbox notes spoiled the runs.** A new conversation is handed them, and they held the earlier
  runs' questions and answers (15 of 20 questions by the third run, the made-up day among them). The test now takes
  the sandbox off the scribe's modes for its run and puts it back (a41b211); `--forget-notes` moves what is there
  to `panel\logs`. At the real table those notes come from play and agree with the records.
- **The test's check:** an answer that names any in-world day is "look", for a reader to hold against the record
  line of the thing asked about. A reader checks all 20 answers on every run: a word check cannot find a made-up
  detail.
- **#175, five cuts in three runs** (kinds acts, has, says): the live Rule Zero check cut sentences that retold
  what the record says a PC did, had or said.

### The clean run (2026-12-30, 3:38 AM ET, main 5d28307a, `--layout kept --quiz-only --forget-notes`)

The first run with none of the scribe's notes in it (read in the three conversations' transcripts: no notes block,
no answer cites earlier notes), and every answer read against the record.
- **The made-up day is gone.** Six answers named an in-world day and each was the record's day for that very
  thing; t2 now gives the session's span, not one day of it.
- **The bars:** 12 of 14 found (met, just); the six questions with no answer refused, no made-up person, place or
  event; the reading 24,749 of 60,000 characters at session 100; filing, chapter, Check Malus row and put-back as
  before; the scribe's setting back as it was (`local-config.json` equal by SHA-256).
- **"Nothing invented" is not met, read strictly: 3 answers of 20 (b1, t4, t8).** One PC's knowledge given to "the
  party", and a "my notes don't say" where a session file does say (b1); a hint at which PC holds a secret (t4);
  a card's fact turned into something an NPC "told you" (t8, the mildest). Word for word in #177.
- **What that means.** Each run shows different small slips; one guide sentence removed the made-up day and the
  next run had three other kinds. Wording will not finish it and a test's word check cannot see it. The ways on
  (a checking pass before the table sees an old-facts answer, close to ticket #18; more wording; or leaving it) are
  in **#177**, not placed.
- **Dustin, 2026-12-30 4:04 AM ET (his card): "Done, keep #177 for later."** The fix stays live as it is, map #3
  is closed, and the small slips stay as #177 for him to place.
- The Rule Zero check cut nothing in this run; it was too slow for two replies, which went out unread.

### Moving today's records

The campaign's Session log is empty, so there is nothing to move: the log's skeleton gets the new heads' form in a
comment line, `chapters.md` and `sessions\README.md` are made. The sandbox's own log has no Session log and is left.

## Out of scope

- Tickets #14, #15, #16, #18 (above). A search index or a search tool. The archive on a campaign switch: its shape
  follows from this layout (`sessions\`, `arc\` and `chapters.md` join `npcs\` and `scenes\` under the
  `npcs-archive\<campaign name>\` the guide already names, searched only), the switch itself is not built here.
- The size of the DM's instructions and usage cost (the map's own out of scope). A limit on the after-session
  reading: #76 capped its two lists; look again after real sessions.
- Anything in the campaign's story, its plan's content, or the tutorial.

## What it touches

Build 1, new: `dm-kit/build-test/memory-test/` (`story.mjs`, `write.mjs`, `quiz.mjs`, `aside.mjs` (move aside and back, copy and mend), `test-memory.mjs`;
the last saves, sets and puts back the sandbox journal's two flags through the hidden login, because World CLI does
not write journal flags), `dm-kit/panel/reading.py`, `test_reading.py`, `tools/test/memory-test.test.mjs`. Changes
no game behaviour.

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
counts under 60 KB. A miss is fixed and the quiz run again (`--quiz-only`). All of it is one command,
`test-memory.mjs --layout kept` (2026-12-27): the record is written with every session still in the log, the
bridge's own code files it before the reading's prompt and the result must be the "kept" record to the letter; a
second filing run moves nothing; the bridge's log line and `GET /reading` show the active list and the count; after
the quiz the DM closes a chapter with its one note ("6b"), and Check Malus's row is read. It refuses at step 0 when
the bridge does not answer `GET /reading` (not restarted).

Each PC step waits for Dustin's yes and its turn. Build 2 is finished when its PC step has passed and the map's
issue #3 and its tickets say what this brief settled.
