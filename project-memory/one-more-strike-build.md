---
name: one-more-strike-build
description: Rune of Fury and Furious Assault by code #179: state, readings, traps, its PC test
metadata:
  type: project
---

Thread "Build one more strike by code" `cmsg_01KARzM13gEMfH6PzGapfBBVSAtj3KDqJJMX33jiU5v8yU`, on Opus 5.6 at medium, not Fable.
Brief `project-files/briefs/one-more-strike.md` ("As built", "What the PC showed").

**LIVE, PASSED on the PC 12-31 about 3:30 AM ET** (main 9d193c5d; 32e8f0ba, b619c00b, test fix 47775fa0; his yes on a card 2:07 AM).
#179 and #195 (a player's second strike came on a foe's turn) closed.

**What it does:** one weapon with a Rune of Fury strikes twice (Dual Wielder's second strike, the wielder picks whom). A melee hit
by one with Furious Assault opens one extra attack a Round for 1 Advantage or the Move: an NPC's by the DM's line
`> Attack: <NPC> on <token>, furious assault[, by move]`, a PC's by the buttons on their private note, or in words by
`> Test for <PC>: Attack on <token>, furious assault`.
**Files:** `furious-engine.js` (pure), `fight-furious.js`; also fight-chain, two-weapon-engine, options*, move-limit*, npc, panel.

**Readings Claude took (each easy to change, in the brief):** the extra attack opens no second strike of its own; close combat
only; a hit out of the fighter's own Turn opens nothing; a hit Fortune makes after the tracker moved on still does, and the DM is
told to hold the next one; an NPC's goes without the talent's +1 SL a level (code skips the system's dialog for every talent).

**Traps found:**
- The system's roll dialog answers NOBODY when it is closed: `await setupWeapon(...)` hangs for ever. Pass `{resolveClose: true}` as the
  third argument of `setupWeapon`/`setupTrait`. A charge's +1 Advantage was never given back for this reason: mended in panel.js.
- A Fortune reroll belongs to the Turn of the roll it replaces (`turnOf` in late-spend.js), not to where the tracker stands.
- A miss set up in a PC test needs a defence that succeeds: 99 against a foe's 94 is still a hit by 1 SL.
- With the engine quiet (every scripted fight) code never moves the tracker, so "it stayed" proves nothing: read the line's
  `blow.routine` from `MalusFight.ask("state")`.
- The two `test_meaning_bridge` tests can fail in the cloud when all suites run at once; alone they pass.

**PC test:** `node dm-kit/build-test/fight-rules/test-one-more-strike.mjs [--only rune,furious,player]` (about 15 minutes, no player in).
**Not seen:** the tracker waiting at a real table, a mounted fighter's Furious Assault.
**OWED:** his own look, `project-files/playtest/sandbox-night.md`.

Related: [[melee-sweep-search]], [[build-queue]], [[area-of-effect-build]], [[pc-step]]
