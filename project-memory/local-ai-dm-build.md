---
name: local-ai-dm-build
description: Local AI DM #104 Build 1 (memory test + model trial): ON HOLD until Dustin has a new drive; the kit, his answers, PC facts
metadata:
  type: project
---

**ON HOLD (Dustin 12-23 3:54 AM ET): "the local ai stops until i get a hard drive".** The memory test and its restart are
part of the hold. Resume only on his word. His card "Download the trial's AI models?" = "Not yet": the next thread asks
again before any download (the PC session refuses one without his yes in that thread). NOTHING downloaded, engine neither.

Brief `project-files/briefs/local-ai-dm.md`; design [[local-dm-offload-design]], facts [[local-dm-offload-facts]].
Threads: "Build local AI trial Build 1" (12-10), "Restart the local AI DM trial at 96 GB" (12-23).

**Kit:** main has the 12-10 one (`dm-kit/build-test/local-ai-dm/`, README = the PC step in order). The 96 GB version is on
branch **claude/project-thread-bqdsiq, NOT merged**: newest releases that fit, old memory tests refused, checksums, a
background run, stop/status. Its review found bugs to fix BEFORE it merges:
`project-files/briefs/handoff-local-ai-trial.md` on that branch.

**Models (12-23, newer releases of the families he picked):** Gemma 4 26B-A4B 17 GB, Qwen4 35B-A3B 33 GB, Qwen 3.8 Flash
Next 125B 89 GB (29 of it a word table that must sit on an SSD), gpt-oss-120b 63 GB, spare Mistral 5 Nano 95B 53 GB. All
kept at once about 255 GB; the brief's one-at-a-time way about 110 GB. A big model may take about 60 GB of memory.

**PC, read 12-23 ~3:46 AM ET:** three 32 GB sticks (A1, A2, B1) at 2667, not 3600 as in the four-stick days: big models write
about a quarter slower. 67 GB free with Foundry up. Free: G: 137 GB (USB hard disk), J: 74 (NVMe), B: 41 (SATA SSD), I: 27
(NVMe), C: 5.8. Claude CLI signed in. llama.cpp b13647 has a CUDA 12.4 Windows build.
**Memory is suspect:** the clean test (12-10 9:09 PM ET) is from before the stick changes. Since then a Windows crash 12-12
8:19 PM (0x1A, memory management), 3 unexplained sudden restarts (12-11, 12-12, 12-13) and 3 by the power button; none after
12-17. A new Windows Memory Diagnostic is owed before a long run (he said yes to a restart for it, then put it all on hold).

Harvest so far (no Sonnet briefs yet): 150 replay turns in 18 scenes, 10 grim, 30 gate, 25 roll cases; may be run again.
Readings told to Dustin 12-10: table hand jobs not replayed (prompts not logged); notes check uses the quiz evening; rules
search is plain word search (31/40 right pages in the top six); a failed grader = not graded.
His KoboldCpp folder is still missing (Gemma scribe can't start: not this build's job, told him 12-10).
