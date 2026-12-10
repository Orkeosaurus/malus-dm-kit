---
name: local-dm-offload-design
description: The local AI DM (#104, brief local-ai-dm.md): Dustin's decisions of 2026-12-10 on a big local model in the 128 GB RAM taking work off Claude; six builds; what is still open
metadata:
  type: project
---

Thread "Design a local AI DM" (Fable, 2026-12-10). Dustin: "design a plan for the local ai dm", "with the new
ram in mind", "like we said before itll take some burden off claude". OFFLOAD, not replace: Claude stays the DM.
Brief `project-files/briefs/local-ai-dm.md` (main f5ad710), spec issue #104 (ready-for-agent). Numbers and
research: [[local-dm-offload-facts]].

**DECIDED, "recc" 4:51 and 4:59 AM ET (read as every open question; told him). Don't re-ask:**
1. How far: local takes the Haiku helper jobs, keeps the night's notes, tells low-stakes moments (rolls outside
   fights, table help, nudges). Sonnet keeps scenes, NPC speech, rulings, fights. No whole local nights.
2. The processor is allowed for the BIG model only (lifts "no dont put it on the cpu" for it). Gemma unchanged.
3. A player waits about 10 s at most on a local line, else Claude as today.
4. Loads with Start Malus, unloads at idle, never while he plays another game.
5. A trial on his PC with downloads on G: or J: (never C:), losers deleted. Candidates: see below.
6. Memory test first; he starts it (Windows Memory Diagnostic).
7. Order: trial; library; rolls, nudges, watches; notes + handover note; remaining helpers. Fights stay Claude's.
8. Local off, busy, slow or unsure = Haiku as today; hand-backs to Sonnet.
9. One all-books search for local jobs, the Sonnet DM and the rules clerk.
10. Adventure text never answers a player: player-facing lines use the rules clerk's manifest shelf only.
11. A "Study night" button; stops at 7 AM or any login; index stays on the PC.
12. Passed = a practice night no worse + the usage report shows the cut; campaign switches are his. Build 1 as
    soon as the PC is free (no shared file); Builds 2 to 5 at the END unless he places them.
13. Build 6 "Sonnet directs, the local model talks" (his idea: "what if the local ai talked to the player
    instead"): GATED on the trial's replay of about 200 real turns and a blind side-by-side of ten turns that he
    judges; then its own design round.
REQUIREMENT ("will you teach it the rules", "it needs to read every book and rule"): no training; an overnight
study pass over all 31 texts writes a page-cited index; answers from the page, never from memory.

It changes, by his "recc": the handover note may be written locally (was the DM's, 11-20); the big local model
may play practice stand-ins (was Haiku only, 12-04).

**Saving told to him (4:57 AM):** 10 to 20% of the DM's Claude usage from Builds 3 to 5 and the library, little
proven; Build 6 a guess of 40 to 55% in total. I corrected two of my own guesses in the thread (the memory
keeper, and rolls as "a quarter of Sonnet's turns").

**CANDIDATES DECIDED 5:09 AM ET ("recc" to the card after his "do some internet research"; replaces the list
in decision 5):** four, tried one at a time (disk never much over 110 GB): Gemma 4 26B-A4B, Qwen 3.6 35B-A3B,
Qwen 3.5 122B-A10B, gpt-oss-120b with a grim-content check first, Mistral Small 4 in its place if it fails.
Nothing is open. Build 1's thread was asked of the coordinator the same minute; it waits on the PC being free
and on his memory test. Ask him before resolving this thread.

Related: [[local-model-design]], [[local-model-vram]], [[dm-usage]], [[build-queue]]
