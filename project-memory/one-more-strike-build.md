---
name: one-more-strike-build
description: Rune of Fury and Furious Assault by code #179: state, readings, traps, its PC test
metadata:
  type: project
---

Thread "Build one more strike by code" `cmsg_01KARzM13gEMfH6PzGapfBBVSAtj3KDqJJMX33jiU5v8yU`, on Opus 5.6 at medium, not Fable.
Started 12-31 on Dustin's "start the things that havent been started", beside #178 Build 2. Brief
`project-files/briefs/one-more-strike.md` ("As built").

**CLOUD-DONE 12-31 on branch `claude/project-thread-9hf7gd` (b619c00b), NOT on main, never run in Foundry.** Line 17 of the PC line.
Before its test: merge main in, settle `fight-*.js` with whoever is there by then (#178 B2, fight sounds #174 B2, cfm96h).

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
- `tools/test/small-fight.mjs` now acts as the system does in both.
- The two `test_meaning_bridge` tests can fail in the cloud when all suites run at once; alone they pass.

**PC test:** `node dm-kit/build-test/fight-rules/test-one-more-strike.mjs` (about 15 minutes), then `test-fight-rules.mjs --only od`,
`../fight-engine/test-table-rules.mjs`, `../spend-reminders/test-spend.mjs`, `../move-limit/test-move-limit.mjs`, the Sandbox check: about
45 minutes in all, no player in. It opens the sandbox copy's player in a headless window. Close #179 when it passes, and #195 (the
Turn waits for a player's second strike) if its check 1 shows it.
**Not known until then:** whether the card's Dual Wield button shows with one runed weapon, and whether the rune's own line in the
player's dialog adds a second -20.
His own look: `project-files/playtest/sandbox-night.md`.

Related: [[melee-sweep-search]], [[build-queue]], [[area-of-effect-build]], [[pc-step]]
