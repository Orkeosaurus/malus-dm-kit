# Build brief: the DM asks a clerk for rules and lore

Status: **SET ASIDE 2026-12-30 (Dustin's card: "Set aside, count again in the campaign").** The count found 0.2% of the
DM's usage, under the 2% line ("As counted" below), so nothing is built. After the first few campaign nights, and within 30
days of them, run the count again with `--since` the first night; tell him if it has passed 2%. The brief itself is READY. Design thread "Design a rules and lore clerk for the DM" (outage plan item 11).
Spec #58. Dustin's eight answers: "Recc to all eight" on the decision card (2026-12-29, 10:35 PM ET). Placed by
decision 8: at the END of the build queue, and its first step is a count on the PC that can still end it. Two
builds. Build on Fable at medium effort (workflow rule 1), following the implement skill's steps (rule 9).

## Goal

When the DM needs a rule or a piece of lore from Dustin's books, it asks a clerk in one call and gets back a
short answer with the page it came from, instead of searching a book and reading pages into its own
conversation. The DM's usage goes down, a look-up takes seconds, and every answer can be checked against its
page. The DM still makes every ruling.

## Where it came from

Dustin, 2026-11-23, thread "Cut the DM's usage with code": "what if the dm asked the rules clerk about rules
instead", "and about lore", then "file that as a future idea" (issue #58). He picked it for the outage's
cloud-only list on 2026-12-28 (item 11, "Recc: all twelve, as ranked").

## What is already there (read from the code at main a672b23, so nothing is built twice)

- **How the DM looks things up today.** Its guide's "Rules sources" tells it to Grep the book texts in `books\`
  (31 texts, about 1.95 million words, two-column pages that interleave) and read around a hit; the novels in
  `lore\text\` (about 390 books, about 30 million words) the same way (`guide/sources/where-to-look.md`). Each
  step is one more request that re-reads the whole conversation (a start of 88 to 105 thousand tokens), and each
  page read stays in the conversation until the next fresh conversation.
- **What was counted so far.** 16 to 23 November: 622 prompts, about 800 tool calls, Read 101, Grep 24, Glob 15
  (`dm-usage-next-cuts`). How many of those were book or lore look-ups and not the DM's own records was never
  counted. The usage line counts tools by name only (`usage.py`); the paths are in Claude Code's transcripts on
  the PC.
- **The players' rules clerk** (live since 2026-11-18, `rules-clerk/`, `dm-kit/panel/rules_clerk.py`): a
  one-shot Haiku with Read, Grep and Glob in its own folder, player rules only (Dustin, 2026-11-17: no creature
  statistics, no GM chapter, no adventure). 120 words and a `Source:` line. It takes 15 s at the median and 24 s
  at the 90th of 100 (77 answers, read on the PC 2026-12-23). The MAGI vote asks it during a ruling vote
  (`bridge_vote.py`). **It is not changed by Build 1 or 2.**
- **The page splitter** in `rules-clerk/build-rules-library.py`: one file per printed page for a PDF text
  (`core\p171.txt`), one per journal page for a Foundry module text, each headed by its citation line.
- **The local AI's library** (#104 Build 2, ON HOLD since 2026-12-23 "until i get a hard drive"): the same
  splitter run over every book, a player shelf and a DM shelf, a word search over the pages, and "one call that
  returns the page" for the Sonnet DM (#104 decision 9). This brief brings forward the part of it that needs no
  local model: the pages, the shelves and the search. The study pass, the Study night button and every local
  model stay on hold.
- **A macro that waits.** The DM Helper asks the bridge through `bridgeJSON`; the MAGI vote's call waited 15 s
  inside Foundry's MCP in its PC test. A fresh one-shot Haiku with no tools answers in 2 to 4 s on the PC
  (`table_hand.run_claude`, measured 2026-12-23).
- **A part tied to a tool** (guide look-ups #89 Build 2): the bridge hands the DM a guide part with a helper's
  answer, only for a call it saw the DM itself make, once a conversation (`lookups.js`, `pages.py`).
- **Matching by meaning** (#114 Build 3): fastembed with bge-small is installed on the PC, on the processor.
- **Found on 2026-12-14** (`rules-index-eval`): the DM's rule slips in play were rules it thought it knew (Prone
  on a failed test, a day's walk, Fortune after a hit), not failed searches. A clerk does not stop those.

## Decisions (Dustin, 2026-12-29, "recc" to all eight; don't re-ask)

1. **A second clerk, only for the DM.** The players' rules clerk and its book list stay exactly as they are.
2. **Two shelves.** The **rules shelf**: every 4th edition rule page Dustin owns (the Core with its GM chapter
   and bestiary, the errata, the GM screen booklet, Up in Arms, the premium modules' rules, the companions' rules
   chapters) and `table-rules.md`. The **lore shelf**: the setting chapters of the same books first, then the
   novels as colour; 2nd edition books for lore only, marked as 2nd edition. **Never an adventure's pages** (the
   adventure loader keeps those, so no other adventure's plot reaches the story) and **never the campaign's own
   records** (world cards, NPC cards, the log: code already brings those).
3. **Code finds the page, Haiku reads it.** The all-books page library and a word search are built now; Haiku
   gets the found pages in its prompt and has no tools. About 5 s (an estimate, from the measured 2 to 4 s call).
4. **What comes back:** 120 words at most, the page, and the deciding sentence quoted. Code checks the quote and
   every number against the cited page and flags an answer that does not match. The DM can ask for the page
   itself. A lore answer says for each point whether a 4th edition book or a novel says it. The DM rules.
5. **Clerk first.** For any book or novel look-up the DM asks the clerk first; it may still open a page itself
   when the clerk fails or an answer looks off. The GM screen quick reference (`wfrp_gmscreen_panels.txt`), the
   DM Helper's `table` and `search-compendium` stay as they are.
6. **20 seconds at most.** A late clerk is dropped for that question: the DM gets the names of the pages found
   and reads one itself.
7. **What Dustin sees** (he plays a PC): the MAGI board shows a rules question and its answer in full, and a lore
   question only as a count, as it does for plot votes. A rules question the books could not answer goes on
   Check Malus's list; a lore gap is only counted.
8. **Count, proof, place.** The PC count of the DM's past look-ups is the build's first step. Under 2% of the
   DM's usage: Dustin is told before any code is written and can drop it. Otherwise it builds at the END of the
   queue, is proved by about 45 written questions with known pages and a practice night, then is on in sandbox
   and campaign with an off switch.

The words of each decision are the recommended answer as he read it on 2026-12-28; the detail under "How it
works" is the design thread's and can change in the build where it does not touch a decision.

Settled from standing rules (not asked): Haiku 5.5 is the clerk's model and Balthasar's work on the board; owned
books only, and "not in the books" said plainly; the novels are colour, never a source of events or dates (the
world timeline's), never quoted to players, never a novel's hero on stage; a table rule beats the errata, the
errata beats the book, an optional rule counts only when `table-rules.md` or the guide says it is ON; the guide
gets one line and the how-to goes in a part; no book text enters the repo.

## Step 0: the count (PC, read-only, before any code)

A small script, written in the cloud, run once on the PC in a read-only Remote Control step. It reads Claude
Code's transcripts of the DM's folder (`%USERPROFILE%\.claude\projects\J--warhammer-fantasy-roleplay-Malus-DM\
*.jsonl`, from 2026-11-16 on) and `panel\logs\usage.jsonl`, and prints:

- Every Read, Grep and Glob of the DM sorted by what it opened: `books\`, `lore\`, the book digests in
  `digests\`, guide parts, the DM's own records, anything else.
- For the book and lore look-ups: how many, per hour of play and per kind of night (sandbox, practice,
  tutorial), by book; the chains (look-up requests that follow one another in one turn) and how long each
  took; the requests spent on them and the tokens those requests re-read; the size of what each look-up put
  into the conversation and how many later requests re-read it.
- One figure: the share of the DM's tokens that look-ups cost, and what the same nights would have cost with
  one call and about 250 tokens a look-up.
- The words the DM searched for, most used first (to a file, not the screen: below). They seed the test questions.

It prints numbers only, never a page's text. The result goes in this brief under "As counted"
and in project memory. Say with it that no campaign night exists yet: every turn counted is a sandbox, practice
or test turn, and a campaign with towns and cults to look up may differ.

My guess before the count (told to Dustin 2026-12-28): 2 to 6% of the DM's usage.

**The script (written 2026-12-30, build thread): `node dm-kit/build-test/dm-clerk/count-lookups.mjs`**, from the clone's
top folder. It needs no Foundry, starts no model and changes nothing in the game. How it reads the points above:

- The figure is the requests that did nothing but look things up, plus what each look-up left in the conversation times
  the later requests that re-read it. It is given in tokens and at list prices. An adventure's text, the GM screen's
  quick reference and the digests are no look-up a clerk would take over (decisions 2 and 5), so they are left out of
  it; a second figure has them in, as the most it could be. When tokens and prices fall on different sides of 2%,
  Dustin is told as if it were under.
- With the clerk, a chain of look-ups in one turn is one question: one call and 250 tokens a chain.
- The novels are one row, never named (decision 7: a lore look-up reaches Dustin as a count only).
- Build tests that asked a DM without the bridge (the guide quizzes, the GM screen test) left transcripts in the same
  folder. They asked rules questions on purpose, so they are counted apart. The usage log tells which they are.
- The words searched for go to `panel\logs\lookup-words.json` on the PC, never to the screen: one can name a person or
  place of a story kept from Dustin. The build thread reads that file for the test questions.
- Claude Code deletes a transcript 30 days after its last use (its `cleanupPeriodDays`, default 30, checked in its
  documentation 2026-12-30), so on 30 December the ones from before about 30 November are probably gone and a day more
  goes each day the count waits. The report says how many DM turns of `usage.jsonl` have no transcript left, and how
  often those called Read, Grep and Glob.

### As counted

Run on the PC 2026-12-30 (script at `e287a26`, from a copy outside the clone, 1.8 s, nothing in the game touched).
**UNDER 2%, far under: 4 book look-ups in 1,783 DM turns.** By decision 8 Dustin was told before
any clerk code; he set it aside until campaign nights can be counted (2026-12-30).

- Book look-ups cost **0.2%** of the DM's tokens and 0.2% at list prices (335.6M tokens, $91.51, 2577 requests, 112
  transcripts, 2026-11-16 to 2026-12-29). With the clerk: 0.0% less tokens, 0.1% less at list prices.
- The most it could be, with adventure texts, the GM screen and the digests counted too: 0.7% (0.5%).
- Left out: 120 turns of build tests that asked a DM without the bridge (8 book look-ups, 1.5% of their 20.6M tokens).
- Not counted: 789 turns (2026-11-20 to 2026-12-27) whose transcripts are gone. The log has their calls by name only: 158
  Read, 25 Grep, 12 Glob, 0.25 a turn, against 0.19 a turn in the counted ones.
- The DM in the game has no shell and no subagents (`bridge_reader.py`), so Read, Grep and Glob are all its ways to a
  book file. Its compendium searches go through Foundry; the clerk would not have changed those (decision 5).

| What Read, Grep and Glob opened | Read | Grep | Glob | Tokens put in |
| --- | --- | --- | --- | --- |
| books, the ones a clerk would answer from | 0 | 4 | 0 | 2K |
| books, an adventure's text (no clerk gives those) | 1 | 1 | 0 | 4K |
| the book digests | 0 | 8 | 0 | 4K |
| the guide, its parts, the procedures | 44 | 2 | 0 | 46K |
| the DM's own records | 237 | 26 | 7 | 477K |
| anything else | 0 | 3 | 1 | 165 |

| Kind of night | DM turns | Hours of play* | Book look-ups | An hour | The DM's tokens | Look-ups' share |
| --- | --- | --- | --- | --- | --- | --- |
| before the usage log | 283 | 3.9 | 2 | 0.5 | 85.4M | 0.5% |
| sandbox and PC tests | 656 | 10.1 | 1 | 0.1 | 99.1M | 0.2% |
| practice night | 695 | 6.5 | 0 | 0.0 | 119.5M | 0.0% |
| the tutorial, by stand-ins | 149 | 0.7 | 1 | 1.5 | 31.6M | 0.5% |
| all | 1783 | 21.1 | 4 | 0.2 | 335.6M | 0.2% |

*Silences of more than 10 minutes between two turns are left out.

- Four chains of one look-up each, 5 s at the median; 810 tokens a chain at the median, re-read by 55 later requests.
- No campaign night exists yet: every turn counted is a sandbox, practice or test turn. A campaign with towns and cults to
  look up may differ. The count can be run again in seconds; transcripts last 30 days, so within a month of the nights.

## How it works

### The library (`dm-kit/panel/library.py`, pages on the PC only)

- The splitter moves out of `build-rules-library.py` into a shared module that both use, with its tests. The
  players' clerk's `books\` folder is built exactly as before (a test compares the file list and a hash of each
  file before and after the move, on the PC).
- `dm-kit/library/shelves.json` (in the repo) names every text in `Malus DM\books\` and says, by page range or
  by journal title as `rules-manifest.json` does: its citation form, its edition, and which pages are **rules**,
  **lore**, **adventure** or **out** (covers, credits, adverts). A page can be rules and lore. Every page of
  every book has one of the four: a test fails on a page with none. The Core's bestiary and GM chapter are
  rules; Glorious Reikland is lore and rules both; an adventure book is adventure throughout; a companion is
  split by chapter. The 2nd edition Core is lore only.
- Pages are written to `Malus DM\library\pages\<book>\` and indexed in one SQLite file
  (`Malus DM\library\library.db`, full-text search, a row per page with its shelf marks). Both are git-ignored
  and added to `tools/check-commit.sh`. Built by `python library.py --build`; a book whose text or shelf lines
  changed is rebuilt alone. The bridge never builds during a game: Check Malus says when the library is stale.
- The search takes a shelf and words, and returns the best pages with their citation line and the line that
  matched. A page that is not on the asked shelf can never come back: that is in code, with a test, not in the
  clerk's instructions. If the test questions show pages that words cannot find, the build adds bge-small
  (already installed) to widen the search and says so.

### The clerk's call (`dm-kit/panel/dm_clerk.py`, bridge part `bridge_clerk.py`)

1. The search runs on the question (rules: the best 6 pages; lore: the best 8), 10,000 words at most.
2. One Haiku call with no tools (`table_hand.run_claude`): its instructions (`dm-kit/library/clerk.md`), the
   whole of `table-rules.md`, the pages, the question. It answers in 120 words or fewer, then `Quote:` lines
   (the deciding sentence, word for word) and a `Source:` line in the page's citation form. It may answer once
   `LOOK: <other words>` when the pages do not hold the rule; code searches again and asks once more. It
   answers "Not in the books I was given." when they still do not.
3. **The check, by code.** The quote's words must be on the cited page in that order (words between them are
   allowed, since two columns interleave), and every number in the answer must be on a cited page, in
   `table-rules.md` or in the question. An answer that fails is still given, under the line
   `[Not checked against the page: read <page file> before you rule on it.]`.
4. The answer goes back with the page file's path under it. The same question on the same shelf, with the same
   library and table rules, is answered from a kept copy for the rest of the night (`panel\cache\`).
5. Late (decision 6), failed, or the off switch: the DM gets the search's page names and matched lines, with
   "The clerk did not answer. Read the page yourself." It never gets a guess.

The clerk's instructions say what the players' clerk's say, for the DM's side: only what the pages say, never
from memory; table rule over errata over book; an optional rule only when the table has it ON; name the rule's
conditions and exceptions when they are on the page; never advise what the DM should do in the scene. For lore:
book points first, each marked `(book)` or `(novel)`; a novel gives places, kinds of people, names and how they
talk, never events or dates; a novel's main characters are named so the DM can keep them off stage.

### The door for the DM

One DM Helper action, as its other tools are (no new MCP server):

    execute-macro {macroId: "DM Helper", args: {action: "ask", about: "rules" | "lore", q: "<the question>"}}
    execute-macro {macroId: "DM Helper", args: {action: "ask", page: "Core p. 171"}}      the page itself

The macro asks the bridge (`POST /clerk`) and waits with its own limit (decision 6). The bridge answers only a
call it saw the DM itself make in this turn's stream, as `GET /part` does, so no player's window and no other
macro can read the DM's shelf; a test stand-in exists in the sandbox only. The DM's own Read and Grep stay
allowed (decision 5).

The guide gets one line under "Rules sources": ask the clerk first, with the action. The how-to (what to ask,
what the flag means, when to read the page, that lore from a novel is colour) is a part,
`dm-kit/guide/sources/clerk.md`, 3 KB at most, tied to the tool so it comes with the first answer of a
conversation. `guide/sources/where-to-look.md` gets the lore half. The fight desk, the roll desk and the gate
are not changed.

### What is kept and shown

- `bridge.log`: each question, the pages found, the seconds, whether the check passed.
- `usage.jsonl`: a line of kind `clerk:dm` (Haiku), so the usage report shows what the clerk cost beside the
  book reads the DM still made (`reads` under `books\` and `lore\` are counted on the DM's line from now on).
- The MAGI board (decision 7): a rules question and answer in full; a lore question as "a lore look-up" with no
  words. The usage report and Check Malus follow the same rule.
- `panel\dm-clerk-gaps.jsonl`: rules questions the books could not answer, date and question, shown in Check
  Malus beside the players' clerk's gaps. Lore gaps are a count.
- Check Malus line "DM's clerk": library fresh or stale, books and pages, asked tonight, late, unchecked.
- A switch per mode in `watch-config.json` (`dm_clerk`).

## Builds

- **Build 1: the count, the library, the rules shelf and the door.** Step 0 first. Then the shared splitter,
  `shelves.json` for every book, the search, the clerk's call with its check, the `ask` action, the guide line
  and part, the log, usage, board and Check Malus lines. Lore from the books' setting chapters works from this
  build on (`about: "lore"` searches the lore pages of the books).
- **Build 2: the novels.** `lore\text\*.txt` (not `omnibus\`) cut into pieces of about 60 lines, each headed by
  its book, into the same search file (a few hundred MB on J:, built once, in the background, never in a game).
  The lore answer's `(novel)` rules. `lore/INDEX.md` gives each novel's region and era for the citation line.
- **Later, placed by Dustin: the players' clerk on the same search**, player shelf only (#104 decision 9 already
  says the clerk gets it). It would cut a player's wait from 15 to 24 s to about 5. Not in this brief's builds.

## Out of scope

- The players' rules clerk, its book list, the rules button, the gatekeeper, the MAGI vote's clerk call.
- The local AI: the study pass, its index, the Study night button, any local model. When #104 comes off hold
  its Build 2 starts from this library instead of building one.
- A written rules index for the guide (dropped by Dustin 2026-12-14).
- Checking the DM's own replies for rule slips. This brief only answers what the DM asks.
- Adventures: the adventure loader stays the only way an adventure's text reaches the DM.
- Turning the Altdorf and Starter Set zips into text.

## What it touches

- New: `dm-kit/panel/library.py`, `dm_clerk.py`, `bridge_clerk.py` and their tests; `dm-kit/library/
  shelves.json`, `clerk.md`; `dm-kit/guide/sources/clerk.md`; `dm-kit/build-test/dm-clerk/` (the count, the
  questions, the PC test).
- Changed: `rules-clerk/build-rules-library.py` (uses the shared splitter), `bridge.py` and `bridge_routes.py`
  (the route), `dm-helper.js` and its loader (the action), `usage.py`, `usage_report.py`, `magi.py`,
  `check_malus.py`, `watch-config.json`, `dm-kit/CLAUDE.md` (one line), `guide/parts.json`,
  `guide/sources/where-to-look.md`, `.gitignore`, `tools/check-commit.sh`, `foundry-macros` if the action needs
  a macro change.
- On the PC only: `Malus DM\library\` (pages and the search file), `panel\cache\`, `panel\dm-clerk-gaps.jsonl`.
- Shared files, one build at a time: `bridge*.py`, `dm-helper.js`, the guide, `usage_report.py`,
  `check_malus.py`, `magi.py`.

## How to check it worked

In the cloud, before the push:

- Unit tests with made-up pages (never book text): the splitter gives the same files as before; every page of
  a made-up book has a shelf; a search on one shelf never returns another shelf's page or an adventure page;
  the quote check passes a quote split by a second column and fails a changed word; the number check fails a
  number that is on no cited page; late, failed and off give page names and never an answer; a lore question
  leaves no words on the board's feed; the same question twice costs one call.
- `dm-kit/build-test/dm-clerk/questions.json`: about 30 rules questions and 15 lore questions, each with its
  shelf, the page that answers it and one number or name the answer must hold. Pages and numbers only, no book
  text. Half come from the count's search words, the rest cover the GM chapter, the bestiary, a table rule
  that overrides the book, an optional rule that is OFF, an errata change, and three questions the books do
  not answer.

On the PC (`node dm-kit/build-test/dm-clerk/test-dm-clerk.mjs`):

1. The library builds; Check Malus shows it fresh; the players' clerk's `books\` is byte for byte as before.
2. The search finds the right page among its best 6 for at least 9 questions in 10.
3. The clerk cites the right page and holds the right number for at least 9 in 10. No answer with a number
   that is on no cited page leaves without the flag. The three unanswerable questions get "Not in the books".
4. The median answer is under 8 s and none is over 20 s; a macro held 20 s by a slow stand-in comes back with
   page names (this also shows how long Foundry's MCP lets a macro wait: 15 s is proven, 20 s is not).
5. No adventure page comes back for ten questions that name an adventure's people and places.
6. Five sandbox DM turns that each need a rule the guide does not hold: the DM uses `ask` in at least four,
   and rules itself. No Rule Zero breach.
7. A lore question shows on the board as a count with no words.
8. A practice night no worse than the last, and its usage report shows the clerk's line and fewer book reads
   on the DM's line than the count's rate.

## Risks and things to watch

- **Haiku misreads a rule.** Finding a rule and applying it are different skills (#104's research: about 3 in 4
  found, 2 in 3 applied). So the clerk quotes and cites, code checks the quote and numbers, and the DM rules.
  The check cannot catch a true quote that does not answer the question: the part tells the DM to read the
  page before a ruling that costs a PC something real.
- **Words miss the page.** "Can I shoot into a fight" is on a page headed "Shooting into Melee". `LOOK:` and,
  if needed, bge-small are for this. The test's 9 in 10 says whether it is enough.
- **The saving may be small.** The count decides (decision 8). What stays even then: page-true answers, the
  novels within reach in a scene, and the library #104 needs.
- **The shelf lines are hand work.** Every book's pages are sorted once in `shelves.json`. A wrong line can put
  an adventure page on the lore shelf: check 5 and the every-page test are the guard, and the build reads each
  book's contents page rather than guessing.
- **Not checked from the cloud:** how long Foundry's MCP lets a macro wait past 15 s; whether the bridge's
  Python has SQLite's full-text search (the standard Windows build does); the size and build time of the
  novels' search file.
