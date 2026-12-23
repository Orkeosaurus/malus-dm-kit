---
name: magic-build
description: Magic #93 Build 1 (an NPC casts or prays) as built and PASSED 2026-12-15: what it does, PC findings, what is owed
metadata:
  type: project
---

Thread "Build magic Build 1" (Opus 5.5 medium). Dustin "Yes, run them now" 12-15 19:16Z (other chat, relayed).
**LIVE, PC step PASSED 12-15 (main e0e3c17 to bc7b829; brief marked 9d4049d), BUILD string "magic 2026-12-15 #93 B1 r5".**

What: `> Cast:`/`> Channel:`/`> Pray:` lines roll an NPC's own spell or prayer through the system (magic-engine.js +
magic.js, fight.js spellHarm/touchAttack); armour penalty, Malignant Influence (`> Do: influence on[, why]|off`, on the
active scene), overcast, Critical Casting boon, miscast/Wrath tables in the open, damage, a touch's Opposed Test,
resist tests via the test engine (PC owed). Guide part guide/magic/npc-casting.md (event magic_cast), one guide row.

PC findings fixed on the way (5 runs): BUILD string must change every push or the PC test won't reload the hidden
login; the system takes 1 Sin after a Wrath without awaiting (answer works it out); warhammer-lib throws "Failed to
apply Effect" for an item-aimed effect when the target has no items; an effect's own script can open a dialog in the
GM window (Twitch: Dexterity Test): applyEffect gets 8 s, then the answer says it waits there; channel held SL read
after the system's update. No Core spell outside touch has a custom-avoid effect: the PC test makes a copy.

Owed/not done: sandbox check red on do-options only (predates it; needs his Gamemaster window open); his look at a
sandbox night. Build 2 (a player's caster) next in queue ([[build-queue]], [[magic-player-casting-design]]).
