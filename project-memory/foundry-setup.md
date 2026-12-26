---
name: foundry-setup
description: Dustin's Foundry VTT install on the PC (version, paths, world, bridge, WFRP4e edition, core and premium modules, optional rules he chose)
metadata:
  type: project
  modified: 2026-11-20T06:54:41.105Z
---

Moved here from the MEMORY.md index on 2026-11-17 to keep the index small. Wording unchanged.

- Dustin runs Foundry VTT v14.370 on Windows PC DESKTOP-OSK6B1M. Data folder since 2026-12-25: B:\Malus\FoundryVTT (a link stands at the old C:\Users\daldr\AppData\Local\FoundryVTT; [[off-c]]). Remote Control env: env_01Nm7os6PWDnwa69S1u8dVUq
- Game system: Warhammer Fantasy Roleplay 4e (system 10.1.2). World folder Data\worlds\malus (once called My-first-world), titled "Malus" (made on v10; backup in Backups\pre-v14-2026-11-08)
- PowerShell delete commands were blocked by permissions once.
- Installed early (2026-11-08): 3D to Isometric v0.5.0 (manual copy), Warhammer Library, WFRP4e GM Toolkit, Dice So Nice, Monk's Active Tile Triggers, Sequencer, JB2A free, Tagger, Token Magic FX, libWrapper, Isometric Perspective
- Skipped (no v14 support yet): Token Attacher, Forien's Quest Log, Simple Calendar, Forien's Armoury. Also skipped: Monk's TokenBar.
- Foundry MCP Bridge working (2026-11-08): server at C:\Users\daldr\FoundryMCP\foundry-vtt-mcp, port 31415, configured in Claude Desktop and Claude Code (foundry-mcp). Only connects while GM is logged into the world; F5 to reconnect. (2026-11-15: switching to Ninjo's Foundry MCP, thread "Try the Ninjo Foundry bridge"; see [[dm-doors-lights-tokens]].)
- WFRP4e Core Rulebook module (wfrp4e-core 8.0.1) IS installed and enabled in Malus (verified 2026-11-10).
- Edition (checked 2026-11-10): WFRP4e system 10.1.2 is titled "4th / 5th Edition" and has a "Use 5th Edition Rules" switch in Edition Manager, but wfrp4e-core 8.0.1 is 4th edition content only (5e needs "Career Path" items it lacks). Advised Dustin to stay on 4e. Core content must be imported via Game Settings > Warhammer Premium Content > Manage Content before the character generator works (species table missing otherwise).
- 2026-11-15: Premium modules enabled in Malus: Winds of Magic, Up in Arms, Dwarf Bundle, Tribes & Tribulations, Middenheim (digests in DM kit). Optional rules chosen by Dustin: ON = WoM Channelling, Overcasting, Malignant Influences; UiA crits, Bleeding, Shields (crit tables UiA, miscast tables WoM). OFF = Group Advantage (revisit when all 3 players play). Also added: Item Piles (+WFRP add-on, socketlib), Token Action HUD, WFRP4e Generators, WFRP4e Night Vision, Pursuits, Chat Commander. Vetted and skipped: SongGen, Talking Actors, Ammo Swapper, WFRP4e Assistant, Looting, Add XP, Beaver's adaption.
- WELCOME POPUPS (Dustin, 2026-11-20: "have the isometric perspective popup stop coming up every time i load in"): Isometric Perspective 14.0.6 (still installed and on) opens a welcome window at "ready" while its client setting `isometric-perspective.showWelcome` is on, which it is in every new browser. The narrator module's `welcome-quiet.js` (7df49af) turns it off at "setup" in every window; another module's welcome popup = one line in its WELCOMES list. Foundry test `node dm-kit/build-test/welcome-quiet/test-welcome-quiet.mjs` PASSED on the PC 2026-11-20 (Claude login twice + a fresh headless player browser). Its join form can say "Dustin (Player) is already logged in" for a stale connection right after another test: wait and run it again. Thread "Stop the isometric popup on load".

Related: [[module-vetting]], [[module-search-v14]], [[foundry-claude-gm-login]], [[dm-play-setup]]

**Premium, 2026-11-19 (moved from the MEMORY.md index 2026-11-21):** Sea of Claws (wfrp4e-soc 7.2.0) and Imperial Zoo (wfrp4e-zoo 7.2.1) bought, enabled, imported (Observer), DM taught (7bd9002, digests in dm-kit/digests, nine premium modules in the DM guide), clerk rebuilt; SoC character creation asks "use Seafarers?". A module bought later: Dustin installs it from Setup, then `node tools/premium-module.mjs <ids> [--dry-run] [--text dm-kit/books]`.
