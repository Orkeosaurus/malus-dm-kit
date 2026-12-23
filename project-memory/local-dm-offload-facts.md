---
name: local-dm-offload-facts
description: Measured usage shares (usage.jsonl to 12-09), local model speeds and the 2026-12-10 research behind the local AI DM design; read before quoting a saving or a speed
metadata:
  type: project
---

For [[local-dm-offload-design]] (#104). Full text and links: the brief `project-files/briefs/local-ai-dm.md`.

**Measured 2026-12-10 from `Malus DM\panel\logs\usage.jsonl` (20 Nov to 9 Dec, 2,501 turns; all Sonnet turns
are sandbox/"tutorial" mode, no campaign night yet):**
- Sonnet DM about 90%+ of usage; Haiku jobs under a tenth (fight desk ~4%, stand-ins 2.6%, table hand 1.6%,
  gate 0.7%, token-weighted). `total_cost_usd` in the log looks cumulative per process (NOT checked): don't sum it.
- The DM's fixed start is 93 to 105K tokens; a player turn's context is a median 103 to 122K, so the growing
  conversation is only about a fifth of what a request reads. A player turn is 2.2 requests.
- Most Sonnet roll turns are fight lines (count of 11-25 in [[roll-desk-build]]: a desk could tell 27 of 182).
- Handover turns: 15, about 508K read each. Big cache rewrites follow pauses over 5 min (test runs).
- The library: 31 texts, 1.95M words (/mnt/project-files/wfrp-library/text/).

**PC, told by the coordinator from Dustin's other chat (NOT verified):** board MSI PRO B760-P WIFI DDR4, BIOS
E7D98IMS.1J0; one RAM slot's latches broken (stick held by friction); BIOS on CSM, so Above 4G decoding and
Resizable BAR are off (reversible with MBR2GPT). Card: RTX 5060 8 GB, about 4 GB free in a game.

**Speeds (web, nothing run on his PC):** gpt-oss-120b 13 tok/s on an 8 GB card + 64 GB DDR4-3600, 18 to 22 on
a 12 GB card + 128 GB DDR4-3600, reads about 130 tok/s; my estimate in a game 8 to 15. 30B-class with 3B
active: 19 on a weak PC. RAM read speed is the limit (three quarters of a token's time on DDR4-3200), so XMP
and the memory test matter. Mistral Small 4: sources disagree (1 to 2 up to several times that). Dense 30B from
RAM 1 to 3: unusable. A local job needs a short prompt with its fixed head kept warm (llama.cpp server slots).

**Research 2026-12-10 ("do some internet research"):** working local game masters let code decide outcomes and
the model only word them (Quilltouched, a Gemma 4 DM project, NarrativeEngine); bigger is not better (CriticaLLM:
a 9B Gemma beat a 70B Llama; Qwen 35B-A3B above Mistral Small 4 at following instructions); gpt-oss is reported
heavily censored (refuses ordinary fiction), a risk for grim WFRP; handing a model the rulebook lifts finding a
rule to 73% but applying it only to 64% (ICLR 2026), so the local clerk quotes and never rules; players beat
models by arguing and fake instructions; numbers and names must be copied by code, never summarised. Foundry
modules with local models exist (RPGX AI Assistant, Chronicle Keeper, Foundry Familiar and others): not vetted,
not needed.

**Read on the PC 2026-12-10 10:20 UTC (Build 1 thread, read-only RC):** NO Windows Memory Diagnostic result yet
(asked Dustin to run it). RAM 4x32 GB at 3600 (A1, A2, B1, B2), 107.7 GiB free idle. Card 6.4 GB free, Foundry
closed, driver 617.14. Free: C: 12.7 GB, J: 55.6 GB (was 169 on 11-17), B: 90.7, I: 88.2, F: 68.2 (F: "Data"
health WARNING). G: (USB, Foundry) NOT attached. **KoboldCpp GONE: the whole `J:\Claude Projects\ERP` folder is
missing**, so Gemma's scribe (local-config.json exe) cannot start; v1.123.1 had moecpu/overridetensors but
parallelrequests=1 and no jinja. Ollama 0.40.21 running (llama3.2:3b only). The trial uses llama.cpp server
(`Malus DM\local-model\llama-server\`, port 5003). Asked Dustin (card) where the 120B downloads go: J: too small.