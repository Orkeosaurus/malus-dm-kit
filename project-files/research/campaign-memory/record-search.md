# Ways to search the DM's records on Dustin's PC

Research for ticket #5, part of map #3 ("Make the DM's memory last a long campaign"). 2026-11-19.
Facts and options only; the decisions are Dustin's. Where a line says **(mine)** it is this
researcher's opinion, and where it says **estimate** or **untested** nothing was measured on the PC.

## Answer

1. **Finding an exact name is already solved and stays cheap at session 100.** Claude Code's Grep
   (ripgrep) searched a made-up 100-session record set (730 files, 3.3 MB, plus 26 MB of action
   logs) in about 10 ms in a cloud test. The cost of a lookup is the DM's extra tool step and the
   text it reads back, not the search.
2. **The bridge's name hand-over (`npc_cards.py`) scales in speed but not in reach.** 246 cards
   took about 10 ms per prompt in the same test. It fires only on a card's exact name or alias, the
   first-prompt name list stops at 40, and it misses a possessive typed with a plain apostrophe
   ("Marthe's letter" hands over nothing today).
3. **SQLite full-text search (FTS5) is in the PC's Python already** (checked in CPython's Windows
   build files for 3.10.6, which the launchers pin, and for 3.13). It needs no install, no GPU and
   no model; the test index built in 0.1 s, is 7 MB, and answers in under 1 ms with ranking, word
   stems (owes / owed / owing) and folded accents (Bogenhafen finds Bögenhafen). It still matches
   words, not meaning.
4. **"The innkeeper who owed us money", when the record says "taproom keeper ... still owes", is
   where the first three are weak:** they find it only if someone supplies the record's own words.
   An embedding model is the option built for that; none was run for this ticket. KoboldCpp
   1.123.1 (the version on the PC) can serve one itself with `--embeddingsmodel`, on the CPU by
   default, beside Gemma on the same port. Small models are 84 to 640 MB files. Nothing here needs
   video memory, and none should take it: about 0.9 to 1.3 GB is free beside Foundry and Gemma.
5. **The DM cannot call an index today.** It has Read, Grep, Glob, Edit, Write and the Foundry
   tools. An index reaches it either pushed into the prompt by the bridge (as cards are) or through
   a new tool. That is a design choice for the brief.
6. **Recommendation (mine):** keep Grep and Read as the base, widen the bridge hand-over to the other
   record kinds, add FTS5 as the ranked search, and add embeddings only if the 20-question quiz
   shows misses the first three leave. If added: CPU only, vectors kept in the same SQLite file.

## How this was checked

- **Repo code** is cited as `path:line` at the commit this file was written against.
- **Outside sources** are each tool's own docs, README, model card or source, linked inline.
  KoboldCpp facts come from its source at tag `v1.123.1`, the version on the PC
  (`project-memory/local-model-design.md:17`), and its wiki.
- **Timings marked "cloud test"** were run for this ticket in a Linux container (4 cores, Python
  3.13.18, SQLite 3.53.1, ripgrep 14.1.0) on a made-up record set: 100 session write-ups, 100
  recaps, 100 scribe-note files, 100 ruling files, 246 NPC cards and 84 place files (730 files,
  3.3 MB, 560,000 words), plus 100 action-log files of 2,000 lines each (26 MB). One fact was
  planted once, in session 7: "The taproom keeper at the Red Moon, Emmerich Zwiebel, still owes
  the party nine shillings for the mule he lost at dice." The set is random words around real
  names, so it shows speed and exact-match behaviour, not how well meaning-search works. The PC is
  faster than this container, but **nothing below was run on the PC**.
- **Not done:** no embedding model was run (the model hosts are blocked from the cloud container),
  so every embedding speed and quality line is from a model card or is an estimate.

## What is there to search

Today the records are tiny: `dm-kit/campaign-log.md` is 100 lines (5.9 KB), `campaign-arc.md` is
16 KB, and there is one NPC card. The DM reads the log and the arc in full before each session
(`dm-kit/CLAUDE.md:343`) and keeps the log under about 300 lines by condensing old sessions
(`dm-kit/CLAUDE.md:400`).

At session 100 (**estimate, mine**): 700 to 1,000 files and 3 to 5 MB of written records, about
half a million words, if each session leaves a write-up, a recap, scribe notes and a few rulings
and the party has met 250 to 400 people, places and things. The action log is separate and much
bigger: one file per Foundry load, a new part every 2,000 lines, in Foundry's `Data\malus-log\`
outside the DM folder (`dm-kit/CLAUDE.md:406`). The DM folder also holds the novels (about 30
million words, `dm-kit/CLAUDE.md:773`) and the rulebook extracts, which are not records and
should stay out of any record search.

Two kinds of question matter, and the options differ most on the second:

- **Exact:** "What did Emmerich Zwiebel promise?" The name is known and spelled.
- **Paraphrase:** "Who was the innkeeper who owed us money?" No name, and the words may not be the
  ones in the record.

## Option 1: Grep and Read, which the DM already has

**How it works.** The bridge starts the DM as a Claude Code process in the DM folder with
`--allowedTools "mcp__foundry-mcp,Read,Grep,Glob,Edit,Write"` (`dm-kit/panel/bridge.py:389`,
`:396`). Grep "is built on ripgrep and uses ripgrep's regex syntax"; it returns file paths by
default, or matching lines with line numbers, or counts, and can be narrowed with a `glob` or a
`path` ([Claude Code tools reference, "Grep tool behavior"](https://code.claude.com/docs/en/tools-reference)).
On Windows, Grep and Glob are part of the default tool set (same page, "Glob tool behavior").
Read returns a file with line numbers, at most 25,000 tokens per call, and refuses a whole file
over 256 KB unless it is read in parts (same page, "Read tool behavior", "Large files"). The DM
guide already tells the DM to work this way: Grep the action log and never load old files whole
(`dm-kit/CLAUDE.md:418`), Grep `npcs/` for a place on arrival (`dm-kit/CLAUDE.md:842`).

**What it finds well.** Any exact string or pattern, anywhere, with no setup and no index that
can go stale. In the cloud test `zwiebel` over all 830 files (30 MB) took 10 to 11 ms, and 8 ms
with the action logs left out. ripgrep's own benchmark searches the whole Linux kernel tree in
0.082 s ([ripgrep README](https://github.com/BurntSushi/ripgrep/blob/master/README.md)). File
count is not a problem at this size.

**What it finds badly.**
- **Paraphrase.** In the test, `innkeeper` found nothing, because the record says "taproom
  keeper". The DM can widen the pattern itself (`innkeeper|landlord|taproom|owes|owed|debt`), and
  it is good at that, but each try is another tool step and a common word returns many lines.
- **No ranking.** Results come in file order, not best first. `kolb` matched 290 record files in
  the test set. A name that appears in most sessions needs a second filter.
- **Accents are literal.** `bogenhafen` matched 0 files and `bögenhafen` 323 in the test. ripgrep
  has no accent folding; the pattern must carry the umlaut or an alternative (`b[oö]genhafen`).
- **Word forms are literal.** `owed` does not find "owes" unless the pattern allows it (`ow(e|es|ed|ing)`).

**Setup on Windows.** None. Two things to know:
- ripgrep skips files matched by `.gitignore`, `.ignore` and `.rgignore`, hidden files and binary
  files, and does not follow links; `.gitignore` rules count only inside a git repository
  ([ripgrep GUIDE, "Automatic filtering"](https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md)).
  The DM's live folder has no `.git` above it (repo `CLAUDE.md`, "The DM and the rules clerk never
  see git"), so on the PC an unscoped Grep from the DM folder also walks the novels and rulebook
  extracts. Records in one folder tree, and a `path` on every record search, avoids that.
- Paths outside the DM folder (the action log) go through the read-permission check for outside
  directories (tools reference, top note). The DM reads the action log today, so this already works.

**Cost.** Disk 0, RAM and video memory 0, search time about 10 ms (cloud test). The real cost is
per lookup: one model step for the Grep, usually one more for the Read, and the tokens of what
comes back. Neither was measured; a model step is seconds, not milliseconds (**estimate**).

**Fit with today's code.** It is today's code. It gets better with no new software if the records
are written to be grepped (**mine**): one fact per line, a fixed front-matter block (`role:`,
`place:`, `aliases:` as the cards have, `dm-kit/npcs/README.md`), the same spelling every time, and
a one-line-per-entry index file per kind (name, role, place, last seen) that turns "the innkeeper"
into a Grep for `innkeeper` over 300 short lines.

## Option 2: the bridge hands records over when a name comes up

**How it works today** (`dm-kit/panel/npc_cards.py`):
- On every prompt the bridge reads every card in `npcs\` again from disk (`load`, lines 89-105,
  called from `Recall.block`, line 219), skipping the template and README.
- **Matching** (lines 108-139): for each card it takes the `name` and each `aliases` entry, drops
  one-word terms shorter than 3 letters, and searches the prompt text for the term as a whole word
  or phrase, any case, any spacing between the words. The text searched is the player's message,
  the table digest and the alert lines (`dm-kit/panel/bridge.py:653`, `:656`). Hits are ordered by
  where they first appear.
- **What is handed over** (lines 152-180, 201-242): a summary of at most 600 characters per card
  (name, role, place, status, Wants, Knows, Feels, the two newest "What happened" lines, the card's
  path), at most 3 cards per prompt, under a one-line header. So the block is at most about
  1,900 characters, roughly 500 tokens (**estimate**, at 4 characters per token). A card is
  handed over again only when its file changed or 20 prompts have passed. The first prompt of a
  conversation also lists the card names, up to 40, then "(+N more)" (lines 237-241).
- It never reaches the players (`dm-kit/panel/bridge.py:64-68`).

**Measured in the cloud test** with the real module on 246 made-up cards: 10 to 11 ms per prompt;
a first prompt with three cards and the name list was 1,871 characters.

**What it finds well.** A carded name typed by a player or shown in the digest: the DM gets the
card before it answers, with no tool step and no chance of forgetting to look. That is the one
thing a search tool cannot do: it works when the DM does not know there is something to look up.

**What it finds badly.**
- **Nothing without the exact name or alias.** "the innkeeper who owed us money" hands over
  nothing (tested). Accents and spelling must match the card; aliases are the only slack.
- **A possessive with a plain apostrophe is missed.** The pattern refuses a match followed by `'`
  (line 123). With the real card: "What did Marthe say?" hands over Marthe Kolb; "I read Marthe's
  letter" hands over nothing; the same line with a curly apostrophe (’) matches. "Marthe Kolb's
  man" matches only because the alias "Marthe" is followed by a space. This is today's behaviour,
  found by running the module; it is not fixed here.
- **Only what a prompt carries.** A name the DM is about to bring up itself triggers nothing.
- **The name list stops at 40** (line 23). At 300 cards the first prompt shows 40 names and
  "(+260 more)", so the DM no longer sees who has a card.
- **Three cards a prompt** (line 21): a crowded scene hands over the first three named.

**How it could grow** (options, not decisions):
- The same matcher over more folders: places, things, factions, rulings, each with a name and
  aliases. `Recall` takes a folder (line 204), so one instance per kind, or one over several.
- A budget for the whole block instead of 3 cards, so two people, a place and a ruling can ride
  together.
- Matching through an index (option 3) instead of a regular expression per name: gets word stems,
  accent folding and ranking, and could also hand over the best one or two record snippets for a
  prompt that names nobody. That last step costs tokens on every prompt it fires and can hand
  over noise; it needs a score cut-off and the quiz to judge it.
- Caching the parsed cards by file time. Not needed for speed at 250 cards (10 ms); it would be
  at several thousand.

**Setup.** None; it runs in the bridge. **Cost:** disk 0, video memory 0, about 10 ms per prompt
at 246 cards (cloud test), and up to about 500 tokens on a prompt where it fires (**estimate**).

**Fit.** It exists, has tests (`dm-kit/panel/test_npc_cards.py`) and a switch (`npc_cards` in
`watch-config.json`, `dm-kit/panel/watch.py:46`). It is campaign-neutral and keeps the sandbox's
cards apart (`dm-kit/panel/bridge.py:680-683`).

## Option 3: a plain-text index

### SQLite FTS5 from the bridge's Python

**Is it there?** Yes, by the build files, for both Python versions in question:
- The ticket says the bridge is Python 3.13. The repo says 3.10.6: the launchers pin
  `Python310` (`dm-kit/panel/start-malus.ps1:12`, `dm-kit/panel/check-config.json:10`,
  `README.md:59`, `project-memory/local-model-design.md:22`). Both were checked.
- CPython's Windows build compiles its own SQLite with `SQLITE_ENABLE_FTS4;SQLITE_ENABLE_FTS5;SQLITE_ENABLE_RTREE`:
  [3.10.6 `PCbuild/sqlite3.vcxproj` line 101](https://github.com/python/cpython/blob/v3.10.6/PCbuild/sqlite3.vcxproj),
  [3.13 the same file, line 101](https://github.com/python/cpython/blob/3.13/PCbuild/sqlite3.vcxproj).
- The bundled SQLite is 3.37.2 for Python 3.10.6
  ([`PCbuild/get_externals.bat` line 57](https://github.com/python/cpython/blob/v3.10.6/PCbuild/get_externals.bat))
  and 3.50.4 on the 3.13 branch
  ([same file, line 58](https://github.com/python/cpython/blob/3.13/PCbuild/get_externals.bat)).
- FTS5 has been part of the SQLite amalgamation since 3.9.0
  ([FTS5 docs, section 2.1](https://www.sqlite.org/fts5.html)).
- **Untested on the PC.** One line settles it (see Open points).

**How it works.** A virtual table holds the text, cut into chunks (a card section, a session
paragraph), with the file path beside each chunk. A query returns the best chunks first. From the
[FTS5 docs](https://www.sqlite.org/fts5.html):
- **Ranking:** `bm25()` and the built-in `rank` column score each match; columns can be weighted,
  so a hit in a name or title column counts more (sections 5.1.1, 5.2).
- **Tokenizers** (section 4.3): `unicode61` (the default) folds case and "by default, diacritics
  are removed from all Latin script characters"; `porter` adds English stemming, so "correction"
  matches "corrected"; `trigram` matches any substring of 3 or more characters, for part of a
  name. Trigram needs SQLite 3.34.0 or later
  ([3.34.0 release notes](https://www.sqlite.org/releaselog/3_34_0.html)); 3.37.2 has it.
- **Queries** (section 3): phrases, a prefix with `*`, `NEAR(a b, 10)`, AND / OR / NOT, and a
  filter to one column.
- **Snippets:** `snippet()` returns up to 64 tokens around the match with markers (section 5.1.3),
  so a result can be three lines instead of a file.
- One limit on the PC's version: "contentless-delete" tables need SQLite 3.43.0 (section 4.4.2).
  An ordinary FTS5 table does not.

**Cloud test** (Python 3.13.18, SQLite 3.53.1; 730 record files cut into 3,244 chunks):

| Index | Build | File size | Query time |
| --- | --- | --- | --- |
| Records, `porter unicode61` | 0.11 s | 7.1 MB | 0.1 to 0.9 ms |
| Records, `trigram` | 0.42 s | 19.4 MB | 0.2 to 3.2 ms |
| Records and 26 MB of action logs, `porter unicode61` | 1.13 s | 56.1 MB | 0.1 to 10 ms |

Opening the database cold and running one query took 0.3 ms. Rebuilding everything costs a
fraction of a second, so the index can simply be rebuilt, or updated per changed file, at any time.

**What it finds well.** Exact names, ranked, with a snippet. Word forms: `owed` and `owing` both
found the planted "owes" line. Accents: `bogenhafen` found the 665 chunks that say "Bögenhafen".
Several words at once: `owe* AND shilling* AND mule` found the one line in 0.5 ms. Part of a name
with the trigram table: `wiebe` found Zwiebel.

**What it finds badly.** Meaning. `innkeeper` alone found nothing; `innkeeper OR taproom OR keeper`
found it. So a paraphrase still needs someone to supply the other words: the DM writing the
query, or a fixed synonym step. The trigram table does not fold accents unless told to
(`remove_diacritics 1`, section 4.3.4), and its queries need 3 characters or more.

**Setup on Windows.** Nothing to install: `import sqlite3`. One new file beside the records (the
index). It is made from the records, so it belongs with runtime state: out of git (a `.gitignore`
line, as for `dm-kit/panel/scribe/`).

**Cost.** Disk 7 to 20 MB for the records (56 MB with action logs, cloud test). RAM a few MB.
Video memory 0. Build under a second, queries about a millisecond.

**Fit.** The bridge can query it in-process on every prompt (option 2's matcher) at no visible
cost. For the DM to query it by itself it needs a tool, see "Getting an index to the DM".

### Pure-Python BM25

The same ranking with no SQLite. A 30-line version written for the cloud test (word counts per
chunk in dictionaries) built in 0.73 s over the 3,244 chunks, answered in 21 ms, used about
16 MB, and ranked the planted line first for `taproom keeper owes shillings mule`. Libraries exist:
[bm25s](https://github.com/xhluca/bm25s) ("all you need is Numpy", stemming optional) and
[rank_bm25](https://github.com/dorianbrown/rank_bm25). Against FTS5 it has no phrases, prefixes,
NEAR, snippets or accent folding unless written by hand, the index lives in memory and is rebuilt
at each bridge start, and a library is one more thing to install. It is the fallback if FTS5
turned out to be missing on the PC, which the build files say it is not.

## Option 4: a small local embedding (search) model

**How it works.** A model turns each chunk of the records into a list of numbers (a vector, 384
to 1,024 long) once, and stores it. A question is turned into a vector the same way, and the
chunks whose vectors point the same way come back first. It matches meaning, so "innkeeper who
owed us money" can land on "taproom keeper ... still owes the party nine shillings" with no word
in common but "the". This was **not run** for this ticket.

**What it should find well and badly** (**expectation, mine; the quiz must test it**): well, a
paraphrase and "what was that scene about" questions. Badly, the campaign's own made-up names,
which the model has never seen and which FTS5 and Grep find exactly; and it always returns
something, so a question with no answer in the records still gets five confident-looking chunks.
The pass rule in map #3 ("says plainly it doesn't know, never invents") makes that second point
matter. A common build is both together: FTS5 and vectors, results merged.

### Small models

All figures are from each model's own card. The scores are from different benchmark versions
(the older MTEB and the newer "MTEB English v2"), so compare within a row group, not across.

| Model | Size | Vector | Reads at once | Card's score | Notes |
| --- | --- | --- | --- | --- | --- |
| [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) | 22.7M parameters | 384 | 256 word pieces | none on its card; 42.92 MTEB retrieval per the [potion card](https://huggingface.co/minishlab/potion-retrieval-32M) | Apache-2.0. The old small default. |
| [bge-small-en-v1.5](https://huggingface.co/BAAI/bge-small-en-v1.5) | 33.4M parameters | 384 | 512 tokens | MTEB average 62.17, retrieval 51.68 | MIT. Questions get the prefix "Represent this sentence for searching relevant passages:". The default model of fastembed. |
| [snowflake-arctic-embed-m-v1.5](https://huggingface.co/Snowflake/snowflake-arctic-embed-m-v1.5) | 109M parameters | 768, can be cut to 256 | 512 tokens | MTEB retrieval 55.14 | Apache-2.0. Same question prefix. GGUF listed on the card. KoboldCpp's own starter pack uses "arctic-snowflake-m" as its embedding model ([KoboldCpp wiki](https://github.com/LostRuins/koboldcpp/wiki)). |
| [nomic-embed-text-v1.5](https://huggingface.co/nomic-ai/nomic-embed-text-v1.5) | 137M parameters; [GGUF](https://huggingface.co/nomic-ai/nomic-embed-text-v1.5-GGUF) 84 MB (Q4_K_M), 146 MB (Q8_0), 274 MB (F16) | 768, can be cut down to 64 | 8,192 tokens (llama.cpp defaults to 2,048 with these files) | MTEB 62.28 at 768, 61.04 at 256 | Apache-2.0, English. Text must start with `search_document:` or `search_query:`. |
| [EmbeddingGemma 300m](https://huggingface.co/google/embeddinggemma-300m) | 300M parameters; [GGUF](https://huggingface.co/ggml-org/embeddinggemma-300M-GGUF) 334 MB (Q8_0) | 768, can be cut to 512 / 256 / 128 | 2,048 tokens | MTEB English v2 69.67 (69.31 at 4-bit); multilingual v2 61.15 | Gemma licence, download needs a login and accepting terms. "Under 200 MB of RAM when quantized" ([Hugging Face blog](https://huggingface.co/blog/embeddinggemma)). Prompts: `task: search result \| query: ` and `title: none \| text: `. |
| [EmbeddingGemma 2](https://ai.google.dev/gemma/docs/embeddinggemma/model_card_2) | 740M parameters in all, 270M with text only | 768, can be cut to 512 / 256 / 128 | 8,192 tokens | MTEB English v2 68.46; multilingual v2 61.36 | Apache 2.0. Card updated 2026-10-28. Its card names only Sentence Transformers and Transformers as ways to run it; a GGUF that KoboldCpp can load was not confirmed. |
| [Qwen3-Embedding-0.6B](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B-GGUF) | 0.6B parameters; GGUF 639 MB (Q8_0), 1.2 GB (F16) | up to 1,024, any size from 32 | 32K tokens | MTEB English v2 70.70; multilingual 64.33 | Apache-2.0. Takes an instruction with the question. llama.cpp needs `--pooling last`. |
| [potion-retrieval-32M](https://huggingface.co/minishlab/potion-retrieval-32M) (Model2Vec) | 32.3M parameters | not stated on the card | no model pass: a lookup table | MTEB retrieval 35.06 (81.69% of all-MiniLM-L6-v2) | MIT. Not a neural pass at query time: "up to 500 times faster on CPU", only needs numpy ([Model2Vec README](https://github.com/MinishLab/model2vec)). |

For English campaign records on this PC the practical candidates are (**mine**) nomic-embed-text-v1.5
(small file, long input, plain licence), EmbeddingGemma 300m (better scores, licence click-through)
and Qwen3-Embedding-0.6B (best scores, biggest). Which of them finds a WFRP record from a
paraphrase is a question for the quiz, not for a leaderboard.

### Where the model could run

**A. Inside the KoboldCpp that already runs Gemma.** Supported in the version on the PC:
- "GGUF embedding models can now be loaded with `--embeddingsmodel` and accessed from
  `/v1/embeddings` or `/api/extra/embeddings` ... You can also offload embeddings model layers to
  GPU with `--embeddingsgpu` (not recommended as there is minimal speedup)"
  ([KoboldCpp wiki, "What are Embeddings and how can they be used?"](https://github.com/LostRuins/koboldcpp/wiki)).
- In the source at v1.123.1 the embedding model gets 0 GPU layers unless `--embeddingsgpu` is given
  ([`koboldcpp.py` line 3447](https://github.com/LostRuins/koboldcpp/blob/v1.123.1/koboldcpp.py)),
  so by default it runs on the CPU. `--embeddingsmaxctx` caps its input (default 4,096, lines 57
  and 13917). The request takes `input` as a string or a list and answers in OpenAI's shape
  (lines 3456-3486, 8503-8522); vectors come back normalised
  ([`otherarch/embeddings_adapter.cpp` line 240](https://github.com/LostRuins/koboldcpp/blob/v1.123.1/otherarch/embeddings_adapter.cpp)).
- The change would be one more pair in `launch_args` (`dm-kit/panel/local-config.json:9`), which
  `Engine._launch` passes through (`dm-kit/panel/local_model.py:264-266`), plus a small `embed()`
  beside `ask()` (`dm-kit/panel/local_model.py:108-125`) calling `/v1/embeddings` on port 5002.
- **Catches.** (1) Embedding and chat requests take the same lock in KoboldCpp (`modelbusy`,
  `koboldcpp.py` line 7829), so they queue: an embedding call waits behind a scribe pass, and a
  chat-screen call (3 s time-out, `dm-kit/panel/local-config.json:13`) would wait behind a long
  embedding batch. Index building would have to go in small pieces or outside play. (2) The model
  only runs during a game and stays off when video memory is short
  (`project-memory/local-model-design.md:45-46`, `dm-kit/panel/local_model.py:254-260`), so search
  by meaning would be off exactly then, and the index could not be refreshed after the game
  without starting it. (3) Which embedding GGUFs this build loads through `--embeddingsmodel` is
  **untested**: the wiki names arctic-snowflake-m, and Qwen3-Embedding-0.6B only as a music
  embedding model (`koboldcpp.py` line 10277).

**B. A second KoboldCpp, CPU only, with just the embedding model.** KoboldCpp accepts an
embeddings model as the only model (`has_valid_model`, `koboldcpp.py` line 1375) and has `--usecpu`
("Do not use any GPU acceleration", line 13754). Its own port (not 5001 or 5002), its own lock,
no video memory, no tie to Gemma's guard. `Engine` takes its config and pid file as arguments
(`dm-kit/panel/local_model.py:169-171`), so a second one is possible. **Untested.**

**C. Ollama, which is already a service on the PC** (0.40.16 on 127.0.0.1:11434,
`project-memory/local-model-design.md:20`). `POST /api/embed` takes a model and text and keeps the
model loaded 5 minutes by default
([Ollama API docs](https://github.com/ollama/ollama/blob/main/docs/api.md)).
[nomic-embed-text](https://registry.ollama.ai/library/nomic-embed-text) is a 274 MB download and
[embeddinggemma](https://registry.ollama.ai/library/embeddinggemma) needs Ollama 0.11.10 or later.
But Dustin's decision L1 was "Nothing on C:, Ollama, Stheno and his Roleplay AI launcher
untouched" (`project-memory/local-model-design.md:44`), and Ollama picks GPU or CPU itself. This
route needs his word.

**D. llama.cpp's own server.** `llama-server --embeddings` serves `/v1/embeddings`
([llama.cpp server README](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md)).
A second program to install for what B does with the one already there.

**E. Inside the bridge's Python, no server.** [fastembed](https://github.com/qdrant/fastembed)
runs bge-small-en-v1.5 by default on ONNX Runtime: "We don't require a GPU and don't download GBs
of PyTorch dependencies". [Model2Vec](https://github.com/MinishLab/model2vec) needs only numpy
and is the lightest of all, with the weakest scores in the table. Both are pip installs into the
PC's Python; whether they install cleanly on its 3.10.6 is **untested**.

### Where the vectors are kept

At this size (about 3,000 chunks) the store is small and every search can compare against all of
them. Cloud test with random vectors in place of real ones:

| Store | Size for 3,244 chunks | One search | Needs |
| --- | --- | --- | --- |
| A float32 file (or a BLOB column in the FTS5 database), compared in plain Python | 5.0 MB at 384 long, 10.0 MB at 768 | 51 ms at 384, 98 ms at 768 | nothing |
| The same, compared with numpy | same | under 6 ms | numpy on the PC's Python (not checked) |
| [sqlite-vec](https://github.com/asg017/sqlite-vec) `vec0` table in the same database | similar | not measured | `pip install sqlite-vec` |

sqlite-vec is "written in pure C, no dependencies", and its README warns it is "pre-v1, so expect
breaking changes". PyPI has a Windows wheel (`sqlite_vec-0.1.9-py3-none-win_amd64.whl`, 293 KB,
fetched for this ticket). It is loaded with `enable_load_extension`
([sqlite-vec Python docs](https://github.com/asg017/sqlite-vec/blob/main/site/using/python.md)),
which the Windows build of Python has by its source (3.13 defines `PY_SQLITE_ENABLE_LOAD_EXTENSION`
in [`PCbuild/_sqlite3.vcxproj` line 97](https://github.com/python/cpython/blob/3.13/PCbuild/_sqlite3.vcxproj);
3.10.6 compiles the method unless `SQLITE_OMIT_LOAD_EXTENSION` is set, which the Windows project
does not set, [`Modules/_sqlite/connection.c` line 1238](https://github.com/python/cpython/blob/v3.10.6/Modules/_sqlite/connection.c)).
**Untested on the PC.** The same docs recommend SQLite 3.41 or later ("will work with older
versions, but certain features and queries will only work correctly in >=3.41") and note that
Windows Python "statically compiles its own SQLite library", so the PC's 3.37.2 can only change by
changing Python. Its search is brute force too
([KNN docs](https://github.com/asg017/sqlite-vec/blob/main/site/features/knn.md)), so at 3,000
chunks it adds a dependency and no speed over a BLOB column (**mine**).

Vectors in the same SQLite file as the FTS5 table keeps one index file per campaign, which also
suits the archive: an old campaign's file stays searchable as it is.

### Cost

- **Video memory:** 0 on the CPU, which is KoboldCpp's default for embeddings. With
  `--embeddingsgpu`, KoboldCpp's own layer planner sets aside the larger of 350 MB and 1.5 times
  the file (`koboldcpp.py` lines 1893-1894). The card has 8,151 MiB; Foundry, Chrome and Discord
  use 3,753 (`project-memory/local-model-design.md:14-15`) and Gemma needs about 3,525
  (`project-files/builds/local-model/model-trial-results.md:20`), which leaves about 870 MiB; the
  trial itself saw 6,819 MiB used with Gemma loaded, so about 1,330 free. An embedding model on
  the GPU would fit on paper and eat a third or more of that margin for "minimal speedup"
  (KoboldCpp wiki). There is no reason to put it there.
- **RAM:** about the file size plus working space: 84 to 640 MB for the GGUF candidates. The PC has
  31.8 GB (`project-memory/local-model-design.md:22`).
- **Disk:** the model file (84 MB to 1.2 GB) plus 5 to 10 MB of vectors.
- **Speed (estimates, untested):** a question is 10 to 30 tokens, so embedding it on the CPU
  should take well under a second. Building the first index is about 750,000 tokens for the test
  set's 560,000 words: minutes on the CPU, once. After that only changed chunks are embedded. No
  primary source gives tokens per second on this CPU; it has to be timed on the PC.
- **The game:** an index build would load the CPU for minutes. The Gemma trial measured Foundry at
  58.8 fps with the GPU model writing flat out against 58.5 without
  (`project-files/builds/local-model/model-trial-results.md:24`); nothing like that exists for a
  CPU load. Building outside play avoids the question; single questions are too small to matter
  (**estimate**).

### Fit with today's code

`local_model.py` already says "Any OpenAI-compatible server works" (line 13), reads its settings
from `local-config.json` on each use, and never raises (`ask`, lines 108-125): an `embed()` with a
plain fallback (no vectors, use FTS5) follows the same pattern. New code needed: chunking, an index
keyed by file hash (as `npc_cards.load` already hashes each card, line 100), the store, and a
re-embed step after the DM's after-session update. The scribe's `(private, ...)` lines
(`dm-kit/CLAUDE.md`, "DM Helper: the scribe") and GM secrets would be in the index, so the index
is GM-only like the notes, and the rules clerk must never be pointed at it.

## Getting an index to the DM

Options 3 and 4 build something the DM cannot open with Read or Grep. The ways in:

1. **Pushed by the bridge** into the prompt, like the card block. No new tool, no model step. The
   bridge decides what is relevant, from the player's words only.
2. **A search tool for the DM.** A small local MCP server with one tool ("search the records for
   X, return the best five snippets with their file paths"), added to the DM's `--allowedTools`
   beside `mcp__foundry-mcp` (`dm-kit/panel/bridge.py:389`). Claude Code runs local stdio servers
   as plain processes ([Claude Code MCP docs](https://code.claude.com/docs/en/mcp)), and
   `--allowedTools` is what lets a tool run without asking
   ([CLI reference](https://code.claude.com/docs/en/cli-reference)). The DM then asks in its own
   words, which is where paraphrase questions come from. It costs one model step per search, the
   same as a Grep.
3. **Both.** Push for names in the player's message, pull for the DM's own questions.

The DM has no Bash tool, so "run a search script" is not open to it without adding one to the
allow-list, which is a wider door than a single search tool (**mine**).

## Comparison

| | 1. Grep and Read | 2. Bridge hands over | 3. FTS5 index | 4. Embedding model |
| --- | --- | --- | --- | --- |
| Exact name | Yes, everywhere | Yes, if it has a card and the name or alias is typed (not "Name's" with a plain apostrophe today) | Yes, ranked, with snippet | Weak (expected) |
| Other word form, missing accent | Only if the pattern allows it | No | Yes (stemming, accents folded) | Yes |
| "The innkeeper who owed us money" | Only if the DM guesses the record's words | No | Only with the right other words | Yes (expected; untested) |
| Best first | No | Order of mention, 3 at most | Yes (BM25) | Yes |
| Works when the DM doesn't think to look | No | Yes | Only if pushed by the bridge | Only if pushed by the bridge |
| Says "nothing found" honestly | Yes | Yes | Yes | No: always returns its nearest chunks |
| Search time | about 10 ms (cloud test) | about 10 ms per prompt at 246 cards (cloud test) | under 1 ms (cloud test) | under 1 s on CPU (estimate) plus 1 to 100 ms compare |
| Cost to the DM | 1 to 2 model steps, tokens read | 0 steps, up to about 500 tokens when it fires | as 1 or as 2, by how it is delivered | as 1 or as 2 |
| Setup on the PC | none | none (exists) | none to install; new code | a model file; maybe a second process or pip packages; new code |
| Disk | 0 | 0 | 7 to 20 MB (56 MB with action logs) | 84 MB to 1.2 GB model, 5 to 10 MB vectors |
| RAM | 0 | 0 | a few MB | 0.1 to 0.7 GB while loaded |
| Video memory | 0 | 0 | 0 | 0 on CPU (default); 350 MB or more if put on the GPU |
| Can go stale | No | No (reads files each prompt) | Yes; rebuild takes under a second | Yes; changed chunks need the model to re-embed |
| New things that can break | none | none | one index file | model, server or library, index, queueing with Gemma |

## Recommendation (mine; the decisions are Dustin's)

1. **Keep Grep and Read as the base**, and shape the records for them: one folder tree, fixed
   front matter, one fact per line, a short index file per record kind. Free, and it is what makes
   every other option work better.
2. **Widen the bridge hand-over** from NPC cards to the other named records, with a block budget
   instead of three cards, and fix the plain-apostrophe miss. It is the only option that helps
   when the DM does not know to look.
3. **Add FTS5** as the ranked search behind both: the bridge's matcher and one search tool for the
   DM. No install, no video memory, a millisecond, and it closes the word-form and accent gaps.
4. **Hold the embedding model until the quiz asks for it.** Run the 20 questions against 1 to 3
   first, with several asked as paraphrases. If paraphrase questions still fail, add a small model
   on the CPU (option B or E), vectors in the same SQLite file, merged with FTS5 results. Not on
   the GPU in any case.

## Open points

1. **Which Python runs the bridge?** The ticket says 3.13; the repo pins 3.10.6. Either has FTS5 by
   its build files. A PC step should run:
   `python -c "import sqlite3; c=sqlite3.connect(':memory:'); c.execute('create virtual table t using fts5(x, tokenize=trigram)'); c.enable_load_extension(True); print(sqlite3.sqlite_version)"`
   with the launcher's Python, and note whether numpy is installed.
2. **Grep on the PC from the DM folder:** does an unscoped search walk `lore\text` and `books\`
   (no git repository there, so `.gitignore` should not apply), and how long does it take? The
   tools reference says only "Grep respects `.gitignore`".
3. **KoboldCpp 1.123.1 embeddings on this PC:** which GGUFs load through `--embeddingsmodel`
   (nomic, EmbeddingGemma, Qwen3), tokens per second on the CPU, RAM used, whether video memory
   moves at all, and whether a CPU-only second instance starts cleanly. All untested.
4. **Queueing with Gemma** if one KoboldCpp serves both: how long an embedding call waits behind a
   scribe pass, and whether a batch can make the chat screen miss its 3 s limit.
5. **Does meaning-search add anything over the DM widening its own Grep or FTS5 query?** Only the
   quiz can say. It needs paraphrase questions, questions with no answer in the records, and
   made-up names, on real-looking records (the cloud test set is random words).
6. **Push, pull or both** for the index, and whether the DM's allow-list gets a search tool. The
   allow-list for the DM lives in the bridge, not in `.claude/settings.json`; still a change
   Dustin should see.
7. **What gets indexed.** Chunk rules per record kind; whether the action log is indexed (it
   works: 56 MB, 1 s) or stays Grep-only; the scribe's private lines; `campaign-arc.md`. The index
   is GM-only and must stay out of the rules clerk's folder and out of git.
8. **One index per campaign** (and one for the sandbox, as the cards are split today), so an
   archived campaign keeps its own searchable file. The archive layout is still open on the map.
9. **The first-prompt name list** (40 names) needs a decision once there are hundreds of cards:
   drop it, or replace it with the per-kind index file.
10. **Ollama** as the embedding server needs Dustin's word (decision L1).
11. **EmbeddingGemma 2:** no GGUF or KoboldCpp support was confirmed; its card names only Python
    libraries.
12. **Token cost per lookup** (Grep plus Read against a pushed block against a search tool's five
    snippets) was estimated at 4 characters per token, not measured. Usage per session is out of
    scope on the map, except where the memory design changes it; this is such a place.
