---
name: module-review-links-2026-11-19
description: Verdicts on the Foundry modules/tools Dustin linked 2026-11-19 (khuris, Tusk's Vault, Gambit's Forge, Scry, RP Creations, Phil's AI, Map Splitter, World CLI); nothing installed
metadata:
  type: project
  modified: 2026-11-19T09:55:25.342Z
---

Thread "Review Foundry modules for the game" (2026-11-19). Read only, nothing installed. Install only on Dustin's word, through a PC step with a world backup first. Setup: Foundry v14, wfrp4e 10.1.2.

- WFRP4e Character Detail Generator 1.3.x (rpg.khuris.com, free; manifest rpg.khuris.com/wfrp-modules/wfrp4e-character-details/module.json): /mycharacterdetails rolls birthday, birthplace, star sign, distinguishing mark, family; drag onto sheet. Verified Foundry 13 / WFRP4e 9 only, no maximum (installs on v14 with a warning). Some marks come from a fan PDF, not the books. Verdict: TRY for session zero, test first.
- RPG Audio Player (khuris): standalone Windows Electron app for local music, no Foundry link; players would not hear it. Verdict: skip (narrator module + music-fit cover music).
- Tusk's Vault 1.1.1 (KochiTusker, MIT, v13-14 verified 14, 5 commits, 0 stars): /tusk answers lore questions from chosen journal folders with citations; Lite is offline, optional Gemini key; Bridge mode to a desktop app (Claude etc.). Verdict: skip for now; second chat bot beside the DM; idea only for campaign-memory ([[campaign-memory-design]]).
- Gambit's Forge (gambitsforge.online, $10-20/mo after 10 free): AI-generated battle maps, D&D 5e NPC shops and loot; claims v14; no WFRP. Verdict: skip (Scene Maker + art rule).
- Scry 0.3.0 (getscrying.com; v13-14): sends public chat, rolls, combat, scene names to its cloud; OpenAI writes recaps/wiki; Discord voice recording; free 3 sessions, Pro $150/yr. Verdict: skip, overlaps DM kit recaps, NPC cards, action log, campaign memory.
- Random Procedural Creations 2.0.3 (gitlab rpgm-tools, needs rp-core): AI homebrew generator, WFRP4e listed; last update Aug 2023, verified Foundry 11; Patreon for unlimited. Verdict: skip (stale, likely broken on v14; DM already improvises; WFRP4e Generators installed).
- Phil's AI Assistant 1.4.x (GPLv3, verified Foundry 13, tuned for 5e/PF2e): copy prompt to web AI, paste JSON back, or Ollama. Verdict: skip (bridge already reads/writes; paste loop breaks the no-pasting rule; local model is Gemma on KoboldCpp).
- Map Splitter 0.0.1 (brunocalado, GPLv3, verified 14 only): cuts a big scene into up to 15 scenes with teleport regions; copies walls, lights, sounds, notes, tiles; original untouched; tokens not copied. Verdict: keep in pocket only if a big ready map lags for remote players; new scenes would be unknown to Scene Maker starts, token spots, doors index, soundscapes.
- World CLI for Foundry VTT 1.4.0 (DroiD16, MIT, v13-14 verified, active, 171 commits): Node CLI + bridge module in a paired GM browser; typed commands through Foundry's APIs, --dry-run, per-command allow/ask/deny (deletes ask by default, macro.execute off by default), scene snapshot images, ships a Claude Code skill. Same job as Ninjo's Foundry MCP + the hidden Claude login (tools/claude-login.mjs), with better guard rails. Verdict: most interesting; worth a design look, not a swap now.

Related: [[module-vetting]], [[module-search-v14]].
