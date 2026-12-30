---
name: background-sounds-build
description: Background sounds #174 builds: Build 1's state, its PC step, the picked sound files, known gaps
metadata:
  type: project
---

Thread "Add background sounds to the game" (`cmsg_01KARzM13gEMfH6PzGapfBBVDB1Yov7cBgdDfX9pade6KC`). Design and his answers:
[[background-sounds-design]]; brief `project-files/briefs/background-sounds.md` (its "As built" section has the detail).

**BUILD 1: CLOUD-DONE 12-30 on branch claude/project-thread-vz6yuz, NOT on main. Nothing proved on the PC. Its PC test
is last in the PC line ([[build-queue]]), ON HIS YES (asked 12-30, not answered yet).** Cloud checks: node tests 3,017 of
3,017, panel 2,470, lint clean.

What it is: `malus-narrator/beds-engine.js` (pure picker) + `beds.js` (each window plays its own bed from world state:
place by the scene's mood, hour, weather flag, a boat the PCs' tokens are aboard), data `dm-kit/foundry/sound-beds.json`,
Do line `> Do: sound <name>` (bed, travel, named sound, battle, off, resume), world setting "Background sounds"
(`malus-narrator.bedsOn`), scene flag `world.soundBed`, GM macro "Sounds" (the board, for his ears), door sounds in the
Scene Maker (action `door-sounds` for old doors), guide part `dm-kit/guide/music/sounds.md`.

**Sound files (Dustin allowed opengameart.org for the cloud environment, 12-30):** 19 CC0 files picked there, each with
link, sha256, measured level and what the listening model heard (`heard`) in the data; `node tools/fetch-sounds.mjs
files` downloads them on the PC (about 40 MB kept; one pack zip of 82 MB is downloaded for four of them, the site is
slow). **Every file was judged by the listening model ([[sound-judging-rule]], `tools/judge-sounds.py` on the branch):**
its first run threw out 8 of the first 20 picks (a "steamboat" that is a train, a "horn" that is synth music, a bicycle
bell, a "scream" that is a whoosh). Cloud node's fetch does not go through the proxy: download with curl there.
Still weak, told to him 12-30: `far horn` and `bell` have NO file (their Do lines answer "failed", the DM tells them in
words; the WFRP4e pack's prayer/pray_cast_1.ogg is heard as a church bell, an idea for Build 2); the old "battle" file
is drum MUSIC by the model, not a battle din, and no free din was found; the model cannot tell what the cart (hooves),
the crowd, the old wind, tree creak and fire files are; the wolf howl is 1.3 seconds; dawn uses the day birds file; the
marsh is a night river with crickets and frogs; boat timber reuses the tree creak.
The pack's 291 files judged too: `project-files/research/wfrp-sounds-judged.md` (for Build 2: 6 files are speech, 17
music, 5 mostly silence, outside its funny folders).

**Pack sounds for real things (Dustin 12-30, about 4:08 AM ET: "you could use some of them for actual stuff like ducks
and cows etc", "occassional burps in tavern scenes etc", "and indistinct talking", "and laughter", "same for markets";
his decisions).** Built on the branch: a file entry with `pack` plays straight from `modules/wfrp4e-sounds/sounds/`
(`srcOf`); named `rooster`, `cow`, `horse`, `growl`, `applause`, and `bell` is now the pack's church bell (only `far
horn` has no file); a people place plays the small sounds its mood names (`shots` in soundscape-moods.json): tavern =
talk, laughter, burp, hiccup; market street = talk, laughter, coins; about one a minute. No clean duck in the pack. The
laughter is an opengameart file the model only half hears as laughter; the talk may be words one can follow: his ears.
So the pack must be installed BEFORE test-beds.mjs in the PC step.

**Gaps against his decisions, told to him 12-30:** cart, coach and skycraft sound only on the DM's word (no "under way"
fact in the world yet; a boat the tokens are aboard sounds by itself). Old doors get their sound from the Scene Maker
action, not a world change file.

**PC step (brief, "As built"):** sync and merge the branch, deploy, reload the hidden login, `node
dm-kit/build-test/background-sounds/test-beds.mjs --switch off`, F5 the other windows, `node tools/fetch-sounds.mjs
files` (asks him once: not on the allow-list), `test-beds.mjs`, `test-beds.mjs --doors` (world backup first), Sandbox
check, `--switch on`; then the pack: `node tools/wfrp-sounds/install.mjs files`, `check`. Plays nothing (his 12-08 rule).
Read in that step: `CONFIG.Wall.doorSounds` keys, whether `systems/wfrp4e/sounds/` holds files.

**His owed look:** the Sounds board at a sandbox night (on `project-files/playtest/sandbox-night.md`).

**Builds 2 (fight sounds from the pack; effects.js) and 3 (spot sounds on made maps) are not started;** each at the END.

Related: [[module-vetting]], [[youtube-music]], [[effects-design]]
