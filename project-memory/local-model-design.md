---
name: local-model-design
description: DM Helper local model (chat screen + story-so-far scribe): Gemma 4 E4B built and live 2026-11-17, PC facts (8 GB card, about 4 GB free beside Foundry), Dustin's answers
metadata:
  type: project
  modified: 2026-11-20T10:35:00.000Z
---

Design thread "Add a local model to the DM Helper" (2026-11-17, Fable). This is the "second build"
after the awareness build ([[dm-alerts-design]]), which is LIVE on the PC (panel\watch.py,
watch.js, watch-config.json; the chat screen seam is `watch.chat_for_dm`).

PC facts measured 2026-11-17 10:05 UTC (read-only check, so nobody measures again):
- GPU: RTX 5060, 8151 MiB total. With Foundry, a Chrome YouTube tab, Discord etc. open: 3753 MiB
  used, 4144 MiB FREE. So a local model must fit in about 3.5 GB including its context: a
  4B-class model at 4-bit, not an 8B. Stheno 8B Q5 (5.7 GB file) cannot run beside Foundry.
- KoboldCpp at `J:\Claude Projects\ERP\koboldcpp\koboldcpp.exe` is v1.123.1 (`--version` prints
  it and exits without loading a model). Dustin's "Launch Roleplay AI.bat" runs it on port 5001
  with Stheno, 16k context, `--usecublas --gpulayers 99 --flashattention --quantkv 1`.
- Ollama 0.40.16 runs as a service on 127.0.0.1:11434; only `llama3.2:3b` (2.0 GB) on C:;
  OLLAMA_MODELS is not set. Free space: C: 14.4 GB, G: 203.9 GB, J: 169.1 GB.
- CPU i7-14700F, 31.8 GB RAM, Python 3.10.6 (the bridge's Python).
- BUILT AND LIVE 2026-11-17 (build thread, Opus): model kept = **Gemma 4 E4B Q4_K_M**
  (`J:\warhammer fantasy roleplay\Malus DM\local-model\gemma-4-E4B-it-Q4_K_M.gguf`, 5.0 GB file).
  Launch: `--usecublas --gpulayers 99 --contextsize 8192 --flashattention --quantkv 1 --batchsize 128`
  on port 5002; needs about 3.5 GB VRAM (batch 128 saves 0.4 GB), 53 tok/s; min_free_vram_mb 3850.
  Screen median about 100 ms. Loser Qwen 3.5 4B file left in the same folder (3.0 GB, Dustin's call
  to delete): it THINKS unless KoboldCpp gets `--jinja --jinja_kwargs {"enable_thinking": false}`,
  and its notes embellished more. Live tutorial test passed (start on first message, idle stop +
  rollup, guard, switch). Results: /mnt/project-files/builds/local-model/model-trial-results.md.
  Design choice kept: whispers are in the notes file word for word but NOT in the first-prompt
  block (prompt points the DM at the notes file instead).

Build brief, READY TO BUILD (for an Opus build thread):
**/mnt/project-files/briefs/dm-helper-local-model.md**. Design in short: the bridge owns a
KoboldCpp process on port 5002 (never 5001, his Roleplay AI); `panel\local_model.py` talks to any
OpenAI-style URL; chat screen = model with the old regex as fallback; scribe = feed file, notes
per session date, story-so-far rollup, block on the first prompt of a new conversation; whispers
recorded by code, never through the model.

Dustin's decisions ("recommended to all", 2026-11-17; don't re-ask):
- L1 Engine and model: his KoboldCpp on J: used in place, plus a new plain 4B-class model file on
  J:. The build tries Gemma 4 E4B and Qwen 3.5 4B and keeps the better; his yes covers those two
  downloads (about 3 GB each). Nothing on C:, Ollama, Stheno and his Roleplay AI launcher untouched.
- L2 Runs only during a game: the bridge starts it when someone talks to the DM, stops it after
  30 min with no game; stays off if video memory is short (e.g. his Roleplay AI is running).
- L3 The chat screen may overrule the "?"/DM-word rule both ways; unsure = send; a line naming
  the DM always goes; model off or slow = the old rule.
- L4 Story-so-far is for the DM only (GM-only scribe's notes); campaign-log.md stays the master
  record, written only by the DM; players get recaps from the DM. No player-facing journal.
- L5 Name notes ("lorebook") are their own small build AFTER this one (needs no model, only code).
- Settled from standing rules, not asked: generic; tutorial gets no scribe notes; whispers go in
  the notes marked private (notes are never shown to any player, Dustin included).

**2026-11-20, thread "Get Gemma loading reliably during games" (Opus):**
- Why it was off in the 2026-11-20 playtest (01:46-02:50 local): free video memory 3306 MB, then
  1808 after the "Play Malus (Player)" Chrome window opened at 01:47, then about 1050, then 670-870 MB.
  Two Foundry clients on this PC plus Discord, NVIDIA Overlay, GOG Galaxy, Edge and dwm used about
  7.3 GB of the 8151 MB card. Earlier nights (11-17, 11-18) were refused the same way (2.9-3.7 GB free).
- Measured: Gemma takes 3.53 GB on the card (2.88 GB weights, the rest CUDA context, KV under 0.1 GB,
  compute 0.14 GB; context size barely matters). Windows keeps about 320 MB of the card free even when
  it is overfull. GM window plus background apps alone: about 4.3 GB free. Windows' per-process GPU
  counters overcount (Discord read 8.3 GB), so use them only to see who is on the card.
- On the processor (KoboldCpp --usecpu, 8 threads): load 21 s, notes pass 31 s, chat screen 0.6 s warm
  and about 6 s cold, 60 tok/s prompt, 9 tok/s output, no video memory.
- **DECISION (Dustin, 2026-11-20 10:21 UTC): "no dont put it on the cpu". Don't re-ask.** The code
  keeps setting "gpu": "always" (the card or off). "auto"/"never" (processor paths, built in fa97b14)
  stay in local_model.py unused. 818a5b7 put "always" back.
- **DECISION (Dustin, 2026-11-20 10:24 UTC, card): "Only when there's room". Don't re-ask.** Gemma runs
  on the card when 3850 MB is free, else stays off, retries every 5 minutes, and the panel's Scribe
  tooltip and Check Malus say why. Not chosen: loading it first at Start Malus and keeping it all night
  (was recommended), freeing up the card (Discord, NVIDIA Overlay, GOG Galaxy, Edge).
- C: FILLED (found 2026-11-20 15:00 UTC): KoboldCpp.exe is a one-file program that unpacks about 1 GB
  (_MEI...) into TEMP on every start and deletes it only on a normal exit; taskkill /T /F stops left ten
  in C:'s temp (mostly this thread's PC tests). Fix 974cbb2: TMP/TEMP = Malus DM\local-model\koboldcpp-tmp
  (J:), local_model.sweep() deletes unused ones there at bridge start and 5 s after a stop. PC test
  dm-kit/build-test/local-model-tmp/test-tmp.mjs NOT YET RUN (needs C: room for git first). Deleting the
  old C: ones is Dustin's call (raised in thread "Build region-map travel").

Related: [[dm-play-setup]], [[workflow-rules-and-skills]]
