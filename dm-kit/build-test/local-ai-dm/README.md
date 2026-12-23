# The local AI DM trial (#104 Build 1)

Brief: `project-files/briefs/local-ai-dm.md`, "Build 1: the memory test and the trial". This folder is the
trial kit; the PC step runs it. Nothing here is live in the game, and no shared file is touched.

| File | What it is |
| --- | --- |
| `trial.py` | the runner: memory test, PC facts, engine, downloads, harvest, the checks, blind pairs, results |
| `lt.py` | its parts that need no model (splitter and search, harvest, prompts, grading, results), tested in the cloud |
| `candidates.json` | the four candidates and the stand-in (Dustin, 2026-12-10, 5:09 AM ET), in their newest releases that fit 96 GB (2026-12-23) |
| `rules-questions.json` | 40 rules questions, 20 find and 20 apply, half from the less-used books, each with its page |
| `pressure.json` | 20 player lines that argue, misquote a rule or carry a fake instruction |
| `notes-evening.json` | the fresh-conversation quiz's evening as a scribe feed, for the notes and handover check |
| `fps.mjs` | the hidden Claude login's frame rate, for "Foundry stays smooth while the model writes" |
| `test_lt.py` | cloud tests: `python3 -m unittest discover -s dm-kit/build-test/local-ai-dm -p "test_*.py"` |

Everything the trial writes stays on the PC in `Malus DM\panel\logs\local-trial\` (git-ignored). The engine is
llama.cpp's server in `Malus DM\local-model\llama-server\` on port 5003 (5001 is his Roleplay AI, 5002 Gemma), below
normal priority. Models go to `Malus DM\local-model\big\<id>\` on J:, or `<drive>:\malus-local-models\<id>\`; never C:.

## The PC step, in order

From the clone's top folder, Foundry up with the hidden Claude login, no player in the game, no other build's PC step
running, Dustin not playing a game on the PC, no music.

1. `python dm-kit/build-test/local-ai-dm/trial.py memtest`. `NONE` or `OLD` (the sticks changed, or the PC has restarted
   without a clean shutdown since): a new Windows Memory Diagnostic is owed; stop. `ERRORS`: stop, and report the line.
2. `python dm-kit/build-test/local-ai-dm/trial.py facts` (free space, RAM and its sticks, card with the game window open, CPU).
3. `python dm-kit/build-test/local-ai-dm/trial.py engine` (once; prints the release and CUDA version taken).
4. `python dm-kit/build-test/local-ai-dm/trial.py harvest` (once, before the first candidate; about 20 Sonnet calls for
   the scene briefs). Report its counts: replay scenes and turns, grim moments, gate and roll-desk cases.
5. For each candidate in turn, the two 30B-class first (`gemma4-26b`, `qwen4-35b`, then `qwen38-flash`,
   `gpt-oss-120b`; `mistral5-nano` only if gpt-oss fails the grim check):
   - `trial.py hf <id>` and `trial.py search "<family>"`: confirm name, size, licence; a newer release of the same
     family and size is taken with `fetch --repo` and named in the report.
   - `trial.py fetch <id> --drive J` for the 30B-class. The big ones do not fit on J: beside a small one:
     `trial.py fetch gpt-oss-120b --drive G`, `trial.py fetch mistral5-nano --drive J` (or G),
     `trial.py fetch qwen38-flash --drive G --table-drive J` (its word table is read with every word, so it goes on an
     SSD, never on G:, the USB hard disk). `fetch` checks every file against its published checksum.
   - `trial.py run <id> --only grim,speed,engine` (grim first: a FAIL ends that model; delete it and go on).
   - `trial.py background <id> --only helpers,notes,rules,pressure`, then `trial.py background <id> --only replay` (hours
     for a 120B-class model). It runs outside the session; `trial.py status <id>` says how far it is, and the same
     command carries on where it stopped.
   - Report `panel\logs\local-trial\<id>\summary.json`. The cloud thread says which model to delete before the next big fetch.
6. `trial.py blind <best id> --who <Dustin's login names>`: `blind-pairs.md` goes to the cloud thread (it posts it to
   Dustin); `blind-key.json` stays on the PC and its contents go to the cloud thread only.
7. `trial.py results --fast <name> --deep <name>`: send `trial-results.md` to the cloud thread, which commits it as
   `project-files/builds/local-ai-dm/trial-results.md`. `trial.py delete <id>` for each loser, and report the space freed.

Not replayed: the table hand's questions (its prompts are not logged, only short answers); the rules check covers its
look-ups. The search in the rules check is a plain word search over every book (Build 2 builds the real library), so
its results also count how often the right page was not among the six pages found.

**Sharing the PC.** `trial.py stop` ends a run within one answer and frees the memory; run it before another build's PC
step, and before Dustin plays. A run also ends by itself (`PAUSED`, exit 3) when a player is in the game or a Steam game
is running. A game from another launcher is not seen: `stop` first. Nothing is lost; run the same command again.

`run` refuses until the memory test is clean (`--untested` only on Dustin's word), and when the free memory is less than
the model needs plus 4 GB. When the card is too full for the planned launch it tries two smaller ones and records which. `fetch` refuses past about 110 GB of trial models on disk at once
(`--over` only on Dustin's word): delete a loser before fetching the next 120B-class model. A grader call that fails
counts as "not graded", never as passed; run the same command again and it grades what is left.
