---
name: magic-praying-build
description: Magic #93 Build 2 step 2b (a player's prayers, Sin, dispelling): state, what it does, what differs
metadata:
  type: project
---

Thread "Build magic Build 2 (a player's caster)". Step 2a and how 10.1.2 rolls a cast: [[magic-pc-casting-build]].

**State (12-23):** BUILT and code-reviewed on branch claude/project-thread-7j5jww (d46945b5), NOT on main, not run in
Foundry. Merges cleanly with the bridge.py/fight.js split (#128, [[split-bridge-fight-design]]), all node tests pass with
both. Its PC test needs Dustin's own yes (card asked 12-23); order: the split first if he lets it go. PC scripts:
dm-kit/build-test/magic/test-pc-praying.mjs (new), test-pc-casting.mjs, test-magic-lines.mjs (shared pc-lib.mjs).
Brief: magic-and-prayers.md, "Step 2b as built".

**What 2b does:** a player's prayer runs from their sheet like a cast; the Wrath of the Gods is rolled by code, once a
prayer, and takes exactly 1 Sin; `> Do: sheet <PC>, sin +1, why` for the DM (a warning first, once a stricture). An NPC's
spell waits while a PC who may dispel it picks "Dispel" or "let it come": never times out, code never picks, ends without
them only a minute after they left the game. An NPC that can dispels by default (`> Do: dispel <name>, off|on`). One dispel
a Round. +1 Advantage for a second spell of the same Lore on one target in a Round. Guide parts sin.md, dispel.md.

**Why not the system's own Dispel:** 10.1.2 answers it by rolling the cast's card again with less SL; doubles and a Fortune
+1 SL then survive any dispel, targets are lost, a second ingredient is spent. Ours weighs the two rolls and sets the card.

**2a faults fixed in 2b (live in 2a until 2b lands):** overcasting after Total Power, and after a Fortune +1 SL, gave the
wrong number of steps.
