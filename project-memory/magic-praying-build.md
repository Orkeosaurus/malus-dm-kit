---
name: magic-praying-build
description: Magic #93 Build 2 step 2b (a player's prayers, Sin, dispelling): PASSED, what it does, what differs
metadata:
  type: project
---

Thread "Build magic Build 2 (a player's caster)". Step 2a and how 10.1.2 rolls a cast: [[magic-pc-casting-build]].

**State:** LIVE, PASSED 12-23 (main 64ba0f8f, test fix 2f9d7bd1; PC run 2: test-pc-praying 64/64, test-pc-casting 54/54,
test-magic-lines 32/32, sandbox check 202 green + do-options red, which needs a player in the game; his card "Yes, in its
turn" 08:42Z); #93 CLOSED. BUILD "magic 2026-12-23 #93 B2b r1". Owed: his look at a sandbox night (no PC casts or prays
yet; proved on the sandbox copies). Not re-run for 2b: effects/test-magic.mjs. Brief: magic-and-prayers.md, "Step 2b as built".

**What 2b does:** a player's prayer runs from their sheet like a cast; the Wrath of the Gods is rolled by code, once a
prayer, and takes exactly 1 Sin; `> Do: sheet <PC>, sin +1, why` for the DM (a warning first, once a stricture). An NPC's
spell waits while a PC who may dispel it picks "Dispel" or "let it come": never times out, code never picks, ends without
them only a minute after they left the game. An NPC that can dispels by default (`> Do: dispel <name>, off|on`). One dispel
a Round. +1 Advantage for a second spell of the same Lore on one target in a Round. Guide parts sin.md, dispel.md.
It also fixed two overcasting faults of 2a (after Total Power, and after a Fortune +1 SL).

**Why not the system's own Dispel:** 10.1.2 answers it by rolling the cast's card again with less SL; doubles and a Fortune
+1 SL then survive any dispel, targets are lost, a second ingredient is spent. Ours weighs the two rolls and sets the card.

**For PC tests of magic:** the table's window keeps only its last 30 DM lines (MalusMagic state().lines): find new ones by
their time (`at`), never by count. Magic Resistance (Gundrik's copy, a dwarf) takes 2 SL off every spell cast at it.
The system logs "Failed data migration for SpellModel ... 'enabled'" when only `system.cn.SL` is updated: harmless.
