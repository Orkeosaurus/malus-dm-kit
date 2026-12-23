# Handoff: the local AI trial at 96 GB (#104 Build 1)

On hold since 2026-12-23, Dustin: "the local ai stops until i get a hard drive". Nothing was downloaded, no memory test
was run. Resume only on his word. Start from this branch (`claude/project-thread-bqdsiq`), which is not on `main`: it
holds the trial kit brought up to 96 GB (`dm-kit/build-test/local-ai-dm/`, 48 cloud tests pass, never run on the PC).

## Fix before it merges (the code review of 2026-12-23, `trial.py`)

1. `ask()` saves a timeout or a server error as an answer; in the grim check that would fail a model for good. Save only
   real answers, in every check and in the notes check.
2. `stop` has gaps: grading, the scene briefs and the model's loading never look at it; `run` deletes a stop asked for
   while it was still checking the memory test; `cmd_stop` says the memory is free when the run has not loaded yet.
3. `player_in_game()` takes `unknown` for "nobody"; `tools/game-on.mjs` says to treat it as on.
4. A first clean memory test is noted against today's sticks even when it is older than they are. Ask for a test newer
   than the hold (2026-12-23) instead.
5. Answers are kept per candidate, so a second file of the same model (`fetch --repo`, `--quant`) reuses the first one's.
   `ram_short` suggests `--quant`, which `run` does not have, and `ram_gb` is fixed.
6. `download()`: a connection that closes early ends without an error; compare the size before the checksum. With no
   published checksum it still prints that it matches. `.bad` files are missed by `delete` and by the 110 GB cap.
7. The free-space message can name C: for J: (the clone's folder is a link). `cmd_results` cuts the memory test's line at
   200 characters, and does not name the model swaps, the 3-bit file, or that `--untested` was used.
8. Suspected, to see on the PC: `background` may leave a console window open, and `run.log` may need `PYTHONUTF8=1`.
9. A "fast" and a "deep" model together (25 + 60 GB) no longer fit in 96 GB: the results must say one model does both, or
   which pair fits.

## What a new drive changes

An SSD (Qwen 3.8 Flash Next reads its word table with every word) with 300 GB free holds all five models at once (about
255 GB). Then put them all there, and drop `SLOW_DRIVES`, `--table-drive` and the 110 GB cap if nothing needs them.
