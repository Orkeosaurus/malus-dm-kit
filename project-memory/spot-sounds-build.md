---
name: spot-sounds-build
description: Spot sounds (background sounds #174 Build 3): LIVE, PASSED; how it works, readings, gaps, traps
metadata:
  type: project
---

Thread "Add spot sounds (background sounds Build 3)" (`cmsg_01KARzM13gEMfH6PzGapfBBV3rbmEM92AfbfP9WvcQrVmB`). Built on Opus
5.6, not Fable. Detail: brief `project-files/briefs/background-sounds.md`, "Build 3 as built". Design and his answers:
[[background-sounds-design]].

**LIVE, PC test PASSED 01-01-2027 about 5:36 AM ET** (123c4ff, no game file mended after it; test fix de6503a; run on 2e166d7).
Proved in Foundry, silently: made camp, smithy, riverbank and inn hold their sounds; `rebuild` (an old start too); two sandbox
resets; the files decode; the hearth louder when near, muffled but heard behind a wall, silent when put out or switched off; a
bed leaves its own fire out; `test-beds.mjs` ALL PASS. His three sound files are on the PC (his typed yes 01-01 3:27 AM ET).
NOT proved: how it sounds in the game (nobody has heard it there). His look was the video
`/mnt/project-files/background-sounds/spot-sounds.mp4` (1:24; scripts in `source/spots/` beside it), his card 12-31 2:13 AM ET.

What it is: campfire, hearth, forge, well, mill wheel and river on Scene Maker maps are Foundry AmbientSounds flagged
`world.sceneMaker.spot` (`spots-engine.js` pure, `spots.js` runtime, table `spots` in sound-beds.json; `spotSounds` in
scene-maker.js; `restoreSounds` in sandbox.js). Each window reads a fire's light itself, so `lights.js` did not change.
Same switch as the beds ("Background sounds"). A bed leaves out what the map sounds itself. An old map gets its sounds on its
next `rebuild`.

**Readings of his answers, told to him 12-31:** a forge sounds as its fire only, no hammering (that would say a smith is
at work); a well drips, no windlass turning; the maker draws no waterfall, so that sound went to a mill's wheel.
**The fire sound is weak:** the listening model only half hears it as fire (a real fireplace recording); no free file
tried did better. His ears decide; it is one file to swap (sound-beds.json, `spots/fire.wav`).

**Still silent:** the river of an old map made with rooms or folk of its own; the well of a map made before 11-26.

**Foundry 14 traps:** `walls: true` silences a sound behind a wall, it never muffles; so `walls: false` with
`effects.muffled` (low pass, 1100 minus 100 x intensity Hz). A token exactly on the point hears full loudness. A GM window with
no token chosen hears no spots at all. A one-channel file plays at full strength in both ears; ffmpeg's `-ac 2` takes 3 dB off.
A plain token `update({x, y})` is a walk and stops at the first wall: a test that needs a token behind one uses `move()` with
`constrainOptions.ignoreWalls`. `fetch-sounds.mjs` refuses while any player login is in, a test's too.

Related: [[background-sounds-build]], [[fight-sounds-build]], [[sound-judging-rule]]
