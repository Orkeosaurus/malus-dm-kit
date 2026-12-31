---
name: spot-sounds-build
description: Spot sounds (background sounds #174 Build 3): state, sounds, readings, PC step, traps
metadata:
  type: project
---

Thread "Add spot sounds (background sounds Build 3)" (`cmsg_01KARzM13gEMfH6PzGapfBBV3rbmEM92AfbfP9WvcQrVmB`), branch
`claude/project-thread-pdm37g`. Built on Opus 5.6, not Fable. Detail: brief `project-files/briefs/background-sounds.md`,
"Build 3 as built". Design and his answers: [[background-sounds-design]].

**STATE 12-31, about 2:10 AM ET: CLOUD-DONE, NOT on main, nothing proved on the PC.** Reviewed; all node and Python tests pass.
His look is the video `/mnt/project-files/background-sounds/spot-sounds.mp4` (1:24; scripts in `source/spots/` beside it);
his verdict and his yes for the PC test: asked 12-31, not in yet.

What it is: campfire, hearth, forge, well, mill wheel and river on Scene Maker maps are Foundry AmbientSounds flagged
`world.sceneMaker.spot` (`spots-engine.js` pure, `spots.js` runtime, table `spots` in sound-beds.json; `spotSounds` in
scene-maker.js; `restoreSounds` in sandbox.js). Each window reads a fire's light itself, so `lights.js` did not change.
Same switch as the beds ("Background sounds"). A bed leaves out what the map sounds itself.

**Readings of his answers, told to him 12-31:** a forge sounds as its fire only, no hammering (that would say a smith is
at work); a well drips, no windlass turning; the maker draws no waterfall, so that sound went to a mill's wheel.
**The fire sound is weak:** the listening model only half hears it as fire (a real fireplace recording); no free file
tried did better. His ears decide.

**Merging with Build 2 (branch 6z3ig3, ahead in the line):** tried 12-31, two files conflict: the brief and
`tools/fetch-sounds.mjs` (both sides add to it). Settle them when B2 is on main, then run the cloud checks again.

**Still silent:** the river of an old map made with rooms or folk of its own; the well of a map made before 11-26.

**Foundry 14 traps:** `walls: true` silences a sound behind a wall, it never muffles; so `walls: false` with
`effects.muffled` (low pass, 1100 minus 100 x intensity Hz). A token exactly on the point hears full loudness. A GM window with
no token chosen hears no spots at all. A one-channel file plays at full strength in both ears; ffmpeg's `-ac 2` takes 3 dB off.

**PC step (brief, about 30 minutes, silent, on his yes, at its turn at the END of the line):** the cloud thread merges to
main first; `test-beds.mjs --switch off`; `node tools/fetch-sounds.mjs files` (asks him once); `test-spots.mjs`, then
`--reset`, then `--cleanup`; `test-beds.mjs` again; Sandbox check; `--switch on`.

Related: [[background-sounds-build]], [[fight-sounds-build]], [[sound-judging-rule]]
