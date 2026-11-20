---
name: module-search-v14
description: 2026-11-16 exhaustive v14 module search for Malus; ranked shortlist doc and verdicts, nothing installed
metadata:
  type: project
  modified: 2026-11-16T02:54:57.374Z
---

Thread "Find more helpful Foundry modules" (2026-11-16). Research only; nothing installed. Doc: https://claude.ai/artifact/FHKcGuasxT9EzA7eDYJ8fa ("Foundry modules for Malus: v14 shortlist").

Top 10 (all manifest-verified on Foundry 14): Narrator Tools 2.0.6, Calendaria 1.4.10 (needs 3ds-atlas; has calendars/imperial-warhammer.json), Monk's Enhanced Journal 14.02, FXMaster 8.4.2, Simple Weather 2.3.0 (Calendaria adapter), Health Estimate 36.2.1 (wfrp4e provider), Polyglot 2.10.4 (wfrp4e provider), Monk's Common Display 14.01, Automated Animations (lists WFRP4e), Find the Culprit.
Next tier: Global Progress Clocks, Smart Doors, Scene Transitions, Theatre Inserts, Monk's Sound Enhancements, Monk's Little Details, Carousel Combat Tracker, Splatter/Bloodsplats, Mass Edit, Quick Insert, PDF Pager, [WFRP4] Actor Sheet Print (v14 alternative to Print Sheet).

Facts: Simple Calendar still v12, Forien's Quest Log max 13, Token Attacher 13. Monk's TokenBar now verified 14 (still skipped by Dustin). foundryvtt.com and forge-vtt.com are blocked from the cloud container; browse foundryvtt.com via the PC's built-in browser (fetch /packages/<id> and /search?type=package&q=..., sequentially; parallel fetches return empty). GitHub release manifests reachable from the container.

Related: [[module-vetting]].

INSTALLED + ENABLED 2026-11-16 (backup Backups\malus-pre-module-batch-2026-11-16): all 22 (Dustin skipped Health Estimate and Actor Sheet Print; Monk's Bloodsplats chosen over Splatter; 3ds-atlas added for Calendaria). Installed by downloading zips into Data\modules via Remote Control; Foundry needs a restart (Dustin relaunches from Setup, admin password is his) before new modules show. Findings: Monk's Enhanced Journal errors on load (looks for removed wfrp4e.basic compendium; WFRP shop/loot prices won't work), left on. Calendaria set to Imperial calendar, 12 Brauzeit 2512 IC 8:00 (world time negative, expected). Simple Weather attached to Calendaria, FX left off. Polyglot reads WFRP Language skills (17 languages). Bloodsplats ignores Wounds; only splats NPCs marked Dead/defeated.
2026-11-16 follow-up: DM kit CLAUDE.md updated (backup CLAUDE.md.bak-2026-11-16) with "Foundry tools" section; time via bridge get/advance-world-time; other effects via GM-only macro "DM Tools" (narration, weather FX, clocks, title cards, show image, Polyglot lines). Bridge can't run macros until Ninjo's Foundry MCP setting "Macro execution" = all (asked Dustin). Reikwald road scene: FXMaster thunderstorm, darkness 0.72. Simple Weather climate Forest/Temperate/Verdant. Calendaria spams chat with Gregorian holidays on calendar switch; made "Calendar Notes" folder (19 Gregorian + 6 Imperial festival notes).
2026-11-16: Dustin turned ON Ninjo Foundry MCP "Macro execution" = all; bridge ran DM Tools (date, clocks) fine. DM can run any script macro now.

2026-11-20 (thread "Give everyone Reikspiel in chat languages"): Polyglot 2.10.4's WFRP4e provider counts ONLY Language (X) skills. Fix LIVE, PC step PASSED at 43eeadc (code 9a85d7b, 768d8df): malus-narrator/common-tongue.js wraps game.polyglot.provider.getUserLanguages so every player character also knows the common tongue (Polyglot world setting Default Language, else reikspiel) and its species' native tongue (Core p. 124: dwarf khazalid, elf "elthárin" (Polyglot's key has the accent), halfling mootish, gnome ghassally, ogre grumbarth, if listed); readable with Read/Write; sheets unchanged. The chat box starts on the default language (Polyglot drew it before it had a default, so it fell to the PC's first language). Sheets as found: Gundrik dwarf (Khazalid), Miri "welf" with NO Language skill, Lambert human (Bretonnian, Classical, Wastelander). Workaround if it ever breaks in play: right-click the language box (user setting) and messages go out plain. Test: dm-kit/build-test/common-tongue/test-common-tongue.mjs.
