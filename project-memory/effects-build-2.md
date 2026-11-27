---
name: effects-build-2
description: Effects Build 2 (#50: spells, prayers, miscasts, Ablaze flames, DM's named effects) pushed to main 2026-11-27 at b305267; PC step (test-magic.mjs) owed, main holds it untested
metadata:
  type: project
  modified: 2026-11-27T08:46:18.989Z
---

**Effects Build 2: BUILT and PUSHED to main 2026-11-27 at b305267** (thread "Build effects Build 2", after
Dustin's "work on the open ones", his "you might want to consult the winds of magic book" and "go"). **Not yet
proven in Foundry: main holds an untested build until its PC step passes.** Brief
`project-files/briefs/effects-you-can-see.md` (status line and "### Build 2" choices).

- Colours from Core pp. 230-232 and Winds of Magic: **Ulgu is GREY, not the brief's dark purple**; Hysh white.
  The free pack has no white or grey circle, so both use Sequencer's ColorMatrix filter on a coloured one.
- Arcane spells take the Wind of the caster's "Arcane Magic" talent; petty and hedgecraft show a plain cast;
  witchcraft, daemonology, necromancy and the Chaos lores show Dhar's dark green.
- Blind or whispered cards show only to those who may read them. Effects wait for Dice So Nice.
- A card changed in place plays then (Fortune +1 SL).
- Ablaze is a locked, idempotent sync. It never awaits a kept effect's play(). It counts flames Sequencer keeps
  in token flags, so a reload can't light a second one. A player's own switch restarts the flames.
- The setting key `fightEffects` is now named "Effects on the map" and covers every effect.
- DM Tools `effect` is also a `> Do:` line (`dm-kit/hand/do.json`).

**PC STEP (next, after the coordinator says the PC is free):**
1. deploy (loads the DM Tools macro), then reload-gm.mjs.
2. `node dm-kit/build-test/effects/probe.mjs`.
3. `node dm-kit/build-test/effects/test-magic.mjs`, checks 8a to 8k. It reloads the engine's window itself for
   8j. Read the light and shadow circle screenshots and say whether they look white and grey.
4. test-effects.mjs again: Build 1's labels were renamed and its console watch moved to fx-lib.mjs.

Related: [[effects-design]], [[build-queue]], [[pc-step]]
