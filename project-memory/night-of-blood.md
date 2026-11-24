---
name: night-of-blood
description: Night of Blood in Malus - actors, the four scenes and how they were built, line of sight, play state, the old solo retune and its 2026-11-17 restore to the book
metadata:
  type: project
  modified: 2026-11-24T08:45:00.000Z
---

Moved here from the MEMORY.md index on 2026-11-17 to keep the index small. Wording unchanged.

**2026-11-24:** everything below is the OLD build (deleted 11-19). The adventure loader loaded it again: pack `dm-kit/adventures/night-of-blood/`, 14 sheets in Actors, 5 maps in Places/Night of Blood; 4 traits still to add by hand. See [[adventure-loader-build]].

- Night of Blood (2026-11-10): 14 actor sheets covering all 18 creatures built in Malus via the MCP bridge from Core bestiary copies (Remote Control session on the PC), all verified against the book. Bridge can read compendiums and create actors but cannot delete tiles; adding traits that need a value (Armour, Corruption) pops a dialog in Foundry that Dustin must answer and can stall the bridge. Sessions on the PC cannot receive image uploads.
- Night of Blood maps ("Build Night of Blood maps" thread): bridge cannot create scenes, so a macro was written at J:\warhammer fantasy roleplay\Malus DM\foundry\build-night-of-blood.js. Four scenes in Malus (forest road, Hooded Man grounds, upstairs, cellar/shrine) with maps, lights, tokens and a GM notes journal with map pins. Dustin declined screen control on the PC once, so do not ask for it again. "Start the adventure" to Dustin means build maps/setup, not narrate.
- Maps finished 2026-11-12 via the Claude user: 11 pins re-iconed with matching built-in icons, hidden tokens fixed on all scenes. Line of sight DONE 2026-11-12: walls auto-traced plus doors/windows, token vision and fog on all four scenes, Gundrik Night Vision 20 yards; all tokens shifted by the scene padding offset the build macro had missed. Known gaps: three Horrors use daemonette art; thread cannot view maps visually.
- Night of Blood play state: story opened on the Reikwald road, 12th Brauzeit 2512 IC (storm, baying to the east); road scene active. 2026-11-12 solo retune DONE: Ulli's tokens and story mentions removed (actor and art kept; Gundrik drives a hired mule cart; DM shouldn't push hirelings, but see 2026-11-17 Up in Arms hireling rule); road = two mutants who flee when one falls; inn mutants one at a time, Grat flees at half Wounds, Endurance test for the stew; cellar Horror arrives hurt and splits into one Blue Horror; 2 road wardens at dawn. Spare enemies are hidden tokens labelled "[2+ players]"/"[3+ players]"; scaling table on page 1 of the GM notes journal.

Related: [[dm-doors-lights-tokens]] (door states fixed to the book 2026-11-16), [[dm-play-setup]], [[players-and-campaign-hook]]

- 2026-11-17 BACK TO THE BOOK (thread "Build clocks, wages and fight sizing"), per Dustin's "dont change book fights" ([[fight-sizing-design]]): GM-notes pages 1, 2, 4, 6, 8, 9, 10 reset to the original book text from build-night-of-blood.js (Solo lines, the 1/2/3+ player table and the Ulli sentence gone); 7 tokens lost their "[2+/3+ players]" or "joins late solo" labels and stay hidden as ordinary foes (road: 2 Beastmen + 4 mutants; inn: 4 road wardens; shrine: 2 Blue Horrors); the Horror token's sheet name "Daemonette of Slaanesh" set to "Horror of Tzeentch" (stat block untouched). The solo retune line above is HISTORY now. Nothing had been resolved in play. Pre-change copy of the pages and tokens: /mnt/project-files/builds/fight-scaling/nob-before.md.
