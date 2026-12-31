---
name: fight-sounds-build
description: Fight and spell sounds (#174 Build 2): state, how to change a sound, its PC test, traps
metadata:
  type: project
---

Background sounds #174, Build 2. Thread "Add fight sounds (background sounds Build 2)"
`cmsg_01KARzM13gEMfH6PzGapfBBVE2S57rS7Bub6CoTxwYJiby`, on Opus 5.6 (not Fable). Brief `project-files/briefs/background-sounds.md`,
its section "Build 2 as built". Design and his answers: [[background-sounds-design]].

**State: CLOUD-DONE 12-31, branch `claude/project-thread-6z3ig3`, NOT on main. Nothing of it has run in Foundry.** All node,
Python and lint checks pass, two reviews done. The video (his look, as he asked for sounds) was posted 12-31.
**HIS YES TO THE PC TEST IS IN** (card, 12-31 2:07 AM ET, "Yes, when it's free"; don't re-ask). He named no sound to change.

**The video:** `/mnt/project-files/background-sounds/fight-sounds-trailer.mp4` (3:09, 48 numbered sounds on the films he already
saw, picked and timed by the game's own code, about 7 dB louder than the game). Redraw: `source-fights/` beside it (plans.mjs, mix.py, video.mjs).

**How it works:** data and pure functions in `malus-narrator/effects-sounds.js` (not named fight-*: a node test keeps those
for fight.js's own parts). A change of sound is a line there; `tools/wfrp-sounds/measure.py` gives a new file's numbers; judge
it first ([[sound-judging-rule]]). Switches: world "Fight sounds" (`malus-narrator.fightSounds`), own "Play fight sounds on my screen".
**For #178 Build 3 (area pictures):** a breath has no sound yet; the pack's `weapon/trait_breath_1.ogg` is heard as frying.

**Weak or replaced sounds, told to him 12-31:** the pack has no gunshot, cannon, sling or net (guns and cannon are 4 CC0 files, a
sling is a whoosh, a net is silent). The model is unsure of the bow, crossbow, bite, claw, flesh cuts and necromancy.

**Trap:** Sequencer 4.3.0's own `.sound()` with no place on the map always plays on the Interface slider, whatever channel it
is given. So our code plays the file on the Environment channel at that step of the sequence.

**PC test (his yes needed), at the END of the PC line, about an hour, no player in, nothing heard:** the seven steps in the brief.
Silent PC tests once this is on main: `test-fight-sounds.mjs --switch off` beside `test-beds.mjs --switch off` first, both
`--switch on` last (`docs/agents/pc-step.md`); `fight-lib.mjs` does the fights' one by itself.

Related: [[background-sounds-build]], [[effects-design]], [[spell-looks-design]], [[build-queue]]
