---
name: local-model-vram
description: Scribe's Gemma on the 8 GB card: why it was off in the 2026-11-20 playtest, measured VRAM numbers, Dustin's "no cpu" and "only when there's room" decisions, the KoboldCpp C: unpack leak fix
metadata:
  type: project
  modified: 2026-11-21T10:31:00.000Z
---

Thread "Get Gemma loading reliably during games" (2026-11-20, Opus). Design: [[local-model-design]].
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
  (J:), local_model.sweep() deletes unused ones there at bridge start and 5 s after a stop.
  PC test 2026-11-21 of 974cbb2: 4 PASS, FAIL 3: **Windows DOES rename a folder whose DLLs a running
  server has loaded** (only deleting a loaded DLL is refused), so the rename-lock sweep hit a live folder.
  Fix 8a93334: a folder goes only if over 2 min old and its python3NN.dll deletes; skip if launched since.
  **PASSED on the PC 2026-11-21 10:35 UTC** (all checks; a running folder kept its 1297 files through a
  bridge restart and a no-margin sweep; KoboldCpp's DLL is python38.dll). 2 old _MEI folders remain in C: Temp, untouched.

Related: [[local-model-design]], [[pc-step]]

**GitHub issue #39 (2026-11-21):** the PC step for this fix; PASSED at 8a93334. C: had 12 GB free after it.
