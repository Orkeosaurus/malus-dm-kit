---
name: module-vetting-installed
description: The modules enabled in Malus on 2026-11-15 after vetting, the backup, the test results and the quirks found (Item Piles pile actor, Token Action HUD patch)
metadata:
  type: project
---

ENABLED in Malus 2026-11-15 (backup `Backups\malus-pre-item-piles-2026-11-15`): Item Piles 3.3.4, Item Piles:
WFRP4e, socketlib, Chat Commander + Chat Commander WFRP4e, Token Action HUD Core + WFRP4e, WFRP4e Generators,
Night Vision (WFRP4e), WFRP4e Pursuits. No new console errors. Print Sheet not installed.

- Item Piles set coins GC/SS/BP by itself (1 GC = 20 SS = 240 BP). Monk's Active Tiles switched off its own
  drop-items feature (expected). Keep the compendium "item-piles-item-backup-do-not-delete".
- Item Piles runs its GM-side work on the Claude login. Keep the "Default Item Pile" actor: making a new pile
  actor pops WFRP4e's "Add Basic Skills?" window, which stalls it.
- Token Action HUD WFRP4e 3.3.0 had a missing-quote typo in its container icon that broke the HUD for actors with
  backpacks or sacks; patched locally (original in `FoundryVTT\Backups`). An update may undo the patch.
- Tests PASSED 2026-11-15: a loot pile (coins add up), a /pursuit card, Night Vision (Miri already had the talent
  and 20 yd token vision; play scenes are in yards, overland in miles).
- Details of each module as vetted (why skipped, versions): the 11-15 thread; Forien's Ammo Swapper would not
  have fixed Miri's "no ammo" (arrows must be owned and selected); Night Vision gives nothing in total darkness;
  Pursuits fits Night of Blood's fleeing mutants; Assistant would alter book-checked Night of Blood stats.

Related: [[module-vetting]], [[foundry-setup]]
