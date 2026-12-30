---
name: module-vetting
description: Verdicts on Foundry modules Dustin asked about (2026-11-15, Looting rechecked 12-04), one line each, so none is vetted twice
metadata:
  type: project
---

Thread "Vet suggested Foundry modules" (2026-11-15). Nothing is installed without Dustin's go-ahead. What was
enabled and how the tests went: [[module-vetting-installed]].

- Runware AI Image Generator 1.4.0: v14 ok, paid key every player can read. Optional; Foundry art comes first.
- SongGen 1.1.1: Foundry v11 only, cookie-scraping Suno. Skip.
- Talking Actors: v14, ElevenLabs only. Not needed, overlaps malus-narrator.
- Chat Commander WFRP4e: slash-command autocomplete, verified 13. Harmless, low value (enabled).
- Forien's Ammo Swapper 0.2.0: verified Foundry 12. Skip.
- Item Piles 3.3.4 + Item Piles: WFRP4e: loot piles, merchants, trading. RECOMMENDED (enabled, tested).
- WFRP4e - Assistant 13.3.2 (nPocToI4eJI): v13 / system 9.3.2, patches system scripts, randomises NPCs. Skip.
- Token Action HUD WFRP4e 3.3.0 + Core 2.1.2: RECOMMENDED (enabled); its rolls let the roller pick difficulty.
- Beaver's System Adaption 1.2.0: library for Beaver's Crafting, v13. Skip unless he wants crafting.
- WFRP4e - Generators 2.2.0: v14, fan Liber Fanatica macros (inn, settlement, book, Morrslieb, WIP loot).
  RECOMMENDED, low risk (enabled).
- WFRP4e - Looting (nPocToI4eJI/wfrp4e-looting): 11-15 it was 13.5.2, "wait for v14". RECHECKED 2026-12-04
  (he sent the link again): 13.6.2, still verified only Foundry 13.351 / WFRP4e 9.6.4, and it now REQUIRES the
  same author's "WFRP4e - Tools" 13.1.1 (a quality-of-life and bugfix module for the system, also v13 / 9.6.4
  only). Loot button over dead tokens, a preset per actor, chat card with take and quick sale, item generator.
  Its loot is made up (brass/silver/gold presets, exploding-dice coin, random Qualities and Flaws), not from his
  books. Verdict told to him: skip; look again only if both modules are verified on Foundry 14 and system 10.
  See [[loot-condition-design]].
- Night Vision (WFRP4e) 1.3.2: v14, extends dim light for Night Vision. RECOMMENDED (enabled).
- WFRP4e - Print sheet 13.2.6: v13, read-only export. Optional, not installed.
- Add XP Macro 1.0.5: max Foundry 13. Skip (GM Toolkit has one).
- [WFRP4e] Pursuits 1.0.1: v14, /pursuit simple or complex. RECOMMENDED (enabled).
- Judged earlier, skip: AI Actors, Backstory Generator, Gimme a Hook. Ninjo MCP bridge: own thread.
- Sound packs, looked at 2026-12-27 for [[background-sounds-design]]: WFRP4e - Sounds 13.2.2 (291 .ogg; manifest
  Foundry 13+, system 9+, no upper limit, requires wfrp4e-tools): Dustin 12-27 "Get the whfrp sounds anyway": IN,
  pinned (`tools/wfrp-sounds/`), its files only, module off. WFRP4e - Tools 13.1.2, read in full: sends every roll's
  sound to every window (hidden rolls too), wraps Fortune and rerolls, swaps system scripts written for 9.6.4, logs
  every sheet change: OUT (his card 12-28: "Our code plays the pack's sounds"). PSFX 0.20.0 (verified 14): not needed now. Michael Ghelfi 1.4
  (old), Soundfx Library 1.0.3 (verified 11), gAudioBundle 3.8 (733 MB), Ambience Forge 0.4.1 (no sounds): skip.

Dev and modding tools (linter, types, Quench, fvtt CLI), vetted 2026-12-17: [[dev-tools-vetting]].

Related: [[dm-voice]], [[module-search-v14]], [[module-review-links-2026-11-19]]
