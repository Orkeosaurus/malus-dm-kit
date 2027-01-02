---
name: fight-sounds-build
description: Fight and spell sounds (#174 Build 2): state, how to change a sound, its PC test, traps
metadata:
  type: project
---

Background sounds #174, Build 2. Thread "Add fight sounds (background sounds Build 2)"
`cmsg_01KARzM13gEMfH6PzGapfBBVE2S57rS7Bub6CoTxwYJiby`, on Opus 5.6 (not Fable). Brief `project-files/briefs/background-sounds.md`,
its section "Build 2 as built". Design and his answers: [[background-sounds-design]].

**State: LIVE, PASSED on the PC 12-31 about 3:15 AM ET** (main 91d3668, first run; effects 137, magic 566, fight engine 58, sandbox
check 16). His yes was the card of 12-31 2:07 AM ET; he named no sound to change after the video. The four gun and cannon files came
on his typed yes of 1-1 7:10 PM ET, and the sound test then passed whole (all 71 files there and decoding; main 65b5b4fd). #174 closed.
NOT proved: how it sounds and how loud in the game (his ears owed, a sandbox night).
**Trap:** a download on the PC needs his yes typed in the SAME thread: a yes in another thread, a card tap or its message id passed on did
not reach the PC session. Ask for it in the thread that runs the PC step, before its turn.

**The video:** `/mnt/project-files/background-sounds/fight-sounds-trailer.mp4` (3:09, 48 numbered sounds on the films he already
saw, picked and timed by the game's own code, about 7 dB louder than the game). Redraw: `source-fights/` beside it (plans.mjs, mix.py, video.mjs).

**How it works:** data and pure functions in `malus-narrator/effects-sounds.js` (not named fight-*: a node test keeps those
for fight.js's own parts). A change of sound is a line there; `tools/wfrp-sounds/measure.py` gives a new file's numbers; judge
it first ([[sound-judging-rule]]). Switches: world "Fight sounds" (`malus-narrator.fightSounds`), own "Play fight sounds on my screen".
**With the area pictures (#178 B3):** a spell that lands on an area sounds once, with its circle; the landing (`onLands`) and a
creature's area (`onBlow`: breath, howl and so on) have no sound yet. The pack's `weapon/trait_breath_1.ogg` is heard as frying.

**Weak or replaced sounds, told to him 12-31:** the pack has no gunshot, cannon, sling or net (guns and cannon are 4 CC0 files, a
sling is a whoosh, a net is silent). The model is unsure of the bow, crossbow, bite, claw, flesh cuts and necromancy.

**Trap:** Sequencer 4.3.0's own `.sound()` with no place on the map always plays on the Interface slider, whatever channel it
is given. So our code plays the file on the Environment channel at that step of the sequence.

**Silent PC tests now:** `test-fight-sounds.mjs --switch off` beside `test-beds.mjs --switch off` first, both `--switch on` last
(`docs/agents/pc-step.md`); `fight-lib.mjs` does the fights' one by itself.

Related: [[background-sounds-build]], [[effects-design]], [[spell-looks-design]], [[build-queue]]
