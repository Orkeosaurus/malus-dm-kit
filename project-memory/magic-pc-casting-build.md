---
name: magic-pc-casting-build
description: Magic #93 Build 2 step 2a (a player's spells): state, what it does, and how WFRP4e 10.1.2 rolls a cast
metadata:
  type: project
---

Thread "Build magic Build 2 (a player's caster)". Dustin's "add everything" 12-20 put it at item (e) of the queue
([[build-queue]]). Design answers: [[magic-player-casting-design]]; Build 1: [[magic-build]].

**State:** step 2a LIVE, PASSED 12-23 (main 58188e2 to 9b181cb; PC run 3 54/54, Build 1 magic lines 32/32; his yes 12-20
08:03Z). BUILD "magic 2026-12-23 #93 B2a r4". The thread "Split bridge.py and fight.js by job" (#128) proposes to run
next, before 2b (on Dustin's card 12-23). Step 2b (prayers, Sin, dispelling) not started, no code; what 2a settled for
it is in the brief, "Step 2a as built". Owed: his look at a sandbox night (no PC casts yet; proved on sandbox copies).
effects/test-magic.mjs check 8i (fire-circle video) fails on a first run and passes on the second: slow loading, not proved.

**What 2a does:** magic-pc.js (new). The player's own cast/channel/prayer dialog shows "Added by the rules when you
roll" notes (armour, grimoire, standing modifiers, Malignant Influence ticked) and code adds them at the roll, so the
player cannot take them out and their own numbers stay. A failed roll's miscast waits 15/30 s for Fortune with a gold
"take it now"; a Test that passed gets its miscast at once. Nothing to choose: applied by code. Spare SL, a Critical
Casting boon or no target: owed on a gold button that never times out; `> Do: owed drop <PC>, <spell>` lets it go (a
bare owed drop is about their tests only). A +1 SL on the card later: the new result stands in place of the old, unless
applied. A touch in a fight: the player's gold Brawling button. Held power in the table state; a wound, Surprised or
`> Do: interrupt` gives an owed Hard Cool Test; `> Do: vent` only on the player's word. `> Do: casting|praying
<who|here>, -10 | ±N SL [Lore] | none | off[, N rounds..][, why]`: NPC `> Cast:` lines count them too. Guide part
guide/magic/pc-casting.md (event pc_cast).

**How 10.1.2 rolls a cast (read from its source 12-23):** CastTest.roll() moves context.targets to context._targets every
time, so a reroll and a +1 SL LOSE the targets (we keep them in our card flag). A cast's target number is worked out as
the dialog closes (preData.target): changing testModifier after that does nothing on its own. A reroll keeps preData
(never add a modifier twice) and makes a new card; +1 SL rolls the same card again. The Fortune reroll is offered only on
a failed Test. useFortune is on the test, and does not wait. Closing any roll dialog clears the player's targets.
system.lore.value is a list ([""] = Arcane). Core pack spells come unmemorised; the system doubles their CN itself.

Known limits: an owed held-power Cool reroll also reaches the DM as a normal roll; the system's own Apply button on an
owed cast is not hidden.
