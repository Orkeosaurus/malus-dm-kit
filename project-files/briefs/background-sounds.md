# Brief: background sounds (nature and weather beds, sounds of a fight, sounds at a spot on the map)

Status: **DRAFT, not READY.** Round 1 (eight questions, each with a recommended answer) was put to Dustin on 2026-12-27,
about 10:05 PM ET. He has not answered yet. Everything under "Decisions" is the RECOMMENDED answer, written down so the
brief can be finished fast; none of it is his decision until his answer is noted beside it. Do not build from this draft.
Spec issue: none yet (filed when the brief is READY).
Asked for by Dustin, 2026-12-27, 9:53 PM ET, in the project chat: "lets add background sounds", "like nature, sounds of
battle, etc", "i mean to the game itself".
Thread: "Add background sounds to the game" (design, Fable 5.2 at high effort).
Builds: three, each a cloud thread and then its PC step (workflow rules 1, 5, 8 and 9). Place in the queue: not asked yet.

## Goal

The game sounds like the place the party is in, without anyone asking for it and without YouTube. In a wood by day there
are birds and wind in the leaves; at night, crickets; in rain, rain. A fight has the sound of its blows. On a made map
the river is loudest at the bank and the hearth crackles at the hearth. The game picks every sound from what it already
knows (the place, the hour, the weather, a lit fire, a boat). The DM only overrides and never announces a sound.
Generic: any map, any campaign, no campaign names.

## What is already there (read from the repo on 2026-12-27; nothing changed)

- **Scene soundscapes** (`malus-narrator/soundscape.js`, 2026-11-18): one long YouTube track per scene mood on Foundry
  Tube layer 2, played from the table's Gamemaster window. Nineteen moods in `dm-kit/foundry/soundscape-moods.json`
  (tavern, quiet interior, forest by day, forest at night, rain and storm, road, village, market street, city at night,
  river, docks, cellar or dungeon, cave, temple, campfire, swamp, snow and mountain, sewer, skaven tunnel). Night
  (22:00 to 05:00) and the weather swap the whole track. Most nature tracks have music mixed in. A player who reloads
  hears it from the next change. YouTube can fail, and shows ads.
- **Built-in playlists** (`dm-kit/foundry/build-ambience.js`, 2026-11-14): CC0 files in `Data\assets\malus-ambient`
  (rain and thunder, wind, tree creak, fireplace, fire crackle, drips, two drones, a battle track and a standoff track
  not in use). They are the fallback when YouTube fails. `foundry-assets/malus-ambient/CREDITS.md` lists them.
- **The score** (`score.js`): fight music and music for a moment, on layer 1. Not touched here.
- **Effects** (`effects.js`, `effects-data.js`, spec #50): one Sequencer sequence per attack, spell and prayer, with
  JB2A animations. Dustin's answer 6 of 2026-11-23 was "No sounds". Each player has switches for effects and shake.
- **Nothing** plays a sound for a blow, no map has an AmbientSound, and no code sets a door's sound.
- The Scene Maker's themes already name campfire, hearth, forge, well and riverbank, so it knows where they stand.
- WFRP4e has a `soundPath` setting (default `systems/wfrp4e/sounds/`). Whether that folder holds files on the PC has
  not been read.

## Decisions (RECOMMENDED; his answer goes beside each)

1. **Three builds, in this order.** Build 1: nature and weather beds from real sound files with no music in them, and
   door sounds. Build 2: sounds of a fight. Build 3: sounds at a spot on the map. *(his answer: )*
2. **Sounds of battle.** Every blow gets a sound with the effect it already shows: a swing, steel on steel on a parry,
   the thud of a hit, a bowstring, a gunshot, a spell, a prayer, a miscast. This replaces his 11-23 "no sounds" answer.
   The din of a wider battle plays only when the DM says one rages around the party. *(his answer: )*
3. **Where the sounds come from.** Foundry's own first: its built-in door sounds for doors. The free PSFX module
   (JimHPerry, 0.20.0, verified on Foundry 14, in Sequencer's database, made to line up with JB2A's animations) for
   blows and spells. Public-domain (CC0) files for nature, weather, travel and anything PSFX lacks. Nothing paid, nothing
   from YouTube, nothing generated. Not the "WFRP4e - Sounds" pack (needs "WFRP4e - Tools", verified on Foundry 13.351
   only, built for system 10.2.1; he holds 10.1.2). *(his answer: )*
4. **The game picks.** From the kind of place, indoors or out, the hour, the weather, a lit fire, a cart on the road, a
   boat, the sea, an airship. The DM only overrides, with a line, and never announces it. *(his answer: )*
5. **A sound a player could take for a clue plays only when the DM puts it in the story.** By itself the game plays only
   harmless things (birds, gusts, a creaking beam, a log popping). A howl, a scream, a far horn, a tolling bell, the din
   of a battle: the DM's call, every time. Code never invents a clue. *(his answer: )*
6. **The YouTube scene tracks.** Where there is a bed (forest, road, river, rain, snow, cave, camp, swamp), it replaces
   the YouTube track, and music comes from the score. YouTube stays for places whose sound is people: tavern, market
   street, village, docks, temple, city at night. This changes part of his 2026-11-17 answer (table extras Q7: "a
   scene's YouTube soundscape replaces the built-in ambience there"). *(his answer: )*
7. **Spot sounds.** On maps the Scene Maker makes: a campfire, hearth, forge or river sounds from where it stands,
   louder as a token nears it, muffled through walls (Foundry's own AmbientSound). Pre-made maps get them later. Travel
   and town maps get none. *(his answer: )*
8. **Loudness.** Everything sits under the narrator and the music. Beds use Foundry's Environment slider, so each
   player sets their own level. Blow sounds get a switch for each player beside the effects switches, on by default.
   *(his answer: )*

Settled already by his standing rules, not asked:

- Foundry's own tools and installed assets before anything else (art rule, 2026-11-15).
- PC tests play no music, ambience or score (2026-12-08). Beds and blow sounds count as that. So a PC step checks
  everything except the sound in his ears, and his listen at a sandbox night is the last check.
- Audio never goes into the repo. A module is confirmed for Foundry 14 and WFRP4e before it is installed.
- Never announce a sound change (DM guide, "Ambient sound").

Still to ask (round 2, with his round 1 answers): where the three builds go in the build queue. Recommended: at the end.

## Design (mine; the builds may change how, not what)

### Build 1: beds, and door sounds

- **A bed is layers.** A place layer (wood, open road, riverbank, shore, marsh, hills in snow, cave, camp, quiet room),
  an hour layer outdoors (dawn chorus 05:00 to 08:00, day birds, dusk, night crickets and night air), and a weather
  layer (rain, storm with thunder, snow wind, high wind; indoors the same rain at a low level, as rain on the roof).
  On the move: hooves and wheels in a cart or coach on the road, water and creaking timber in a river boat, wind in the
  rigging and the hull working at sea, wind and the engine on a skycraft. A layer is one looping file at a set level.
- **Data, not code.** `dm-kit/foundry/sound-beds.json`: every file (path under `assets/malus-ambient/`, source page,
  author, licence, sha256, level), every layer, and the table from facts to layers. `soundscape-moods.json` gains a
  `bed` name on each mood that has one.
- **A pure engine.** `malus-narrator/beds-engine.js`: facts in (the scene's mood or made kind, indoor, underground,
  hour, weather, travelling by what, a lit fire), layers and levels out. Node tests cover every row.
- **Each window plays its own bed.** `malus-narrator/beds.js` reads the facts on every client from world state (the
  viewed scene's flags, the world clock, the weather flag `world.weather`) and plays the layers there, on Foundry's
  environment channel, with a 3 second fade between beds. Why: a player who joins or reloads hears the bed at once, a
  covered or sound-locked Gamemaster window cannot hold it back, and nothing is written to the world when the hour or
  the weather turns. The build checks Foundry 14's audio API on the PC before it is used.
- **The DM's override** is a world fact every window reads: a scene flag set by the table's window. A Do line
  `> Do: sound <bed>` switches the bed until the next scene, `> Do: sound resume` gives it back to the game, and
  `> Do: sound off` is silence. The DM Helper's `soundscape` keeps working as now and names a bed where a mood has one.
- **Harmless one-shots.** A bed may list small sounds (a bird call, a gust, a beam creaking, a log popping) that play
  at long, uneven gaps. Seeded by the clock, so every window hears the same one. Only sounds on the bed's harmless list.
- **The DM's named sounds.** `> Do: sound <name>` also plays a one-shot from a short list for everyone: wolf howl,
  scream, far horn, bell, thunderclap, raven, a door slammed, a crowd's roar. And `> Do: sound battle` starts the din
  of a wider battle (the spare `combat/medieval-battle.mp3` is already on the PC), `> Do: sound battle off` ends it.
  How-to in a new guide part `dm-kit/guide/music/sounds.md`; the guide's "Music and sound" row gains its pointer, which
  is this build's one guide line.
- **With YouTube.** A scene whose mood has a bed does not start a YouTube track; layer 2 stops when the party arrives
  there. A people place keeps its YouTube track and gains only the weather layer. The old "Ambience:" playlists stay as
  the fallback for a failed YouTube track.
- **Doors.** Every door the Scene Maker makes gets one of Foundry's built-in door sounds by its kind (wood, heavy wood,
  metal, stone, a gate). Doors on maps already in the world get theirs by one world change file. Foundry then plays the
  sound itself when a door opens, closes or is found locked.
- **Getting the files.** `tools/fetch-sounds.mjs`, run in the PC step: downloads each file in `sound-beds.json` to
  `B:\Malus\FoundryVTT\Data\assets\malus-ambient\`, checks its sha256, measures its loudness and prints the level to
  set, so every bed lands 6 to 10 dB under the narrator. `CREDITS.md` gains a row per file. The cloud thread picks the
  files (OpenGameArt and other CC0 sources, loops of a minute or more) but cannot hear them.
- **A sound board for his ears.** A GM-only "Sounds" macro: every bed, layer and named sound with a play button and
  its level, so he can listen to all of it in five minutes and say which file is wrong.
- **Switches.** One world setting, "Background sounds", on by default. A test run turns it off and puts it back.

### Build 2: sounds of a fight

- **PSFX is installed and switched on in the PC step**, after its page is read again for Foundry 14. A script on the
  hidden login does it (a module switch is code, not a world change file), after a world backup.
- **One sound plan per attack**, made where the picture's plan is made (`effects.js` `planFor`, data in
  `effects-data.js`): the swing or the shot by weapon group and name words, then by the result: a hit (flesh, or armour
  where the location is armoured), a parry (steel on steel, when the defender won with a weapon), a block with a
  shield, a dodge or a plain miss (the swing only), a misfire. Spells get a cast sound by lore, prayers one soft sound,
  a miscast an ugly one. Names from Sequencer's database, never file paths; a missing name is silence, never an error.
- **Same moment, same people.** The sound is a `.sound()` piece of the same Sequencer sequence, so it plays when
  `settle()` is final, never at the roll, and only for the players who get the picture. Nothing sounds for a hidden
  token. A rerolled result plays its second sound with its second picture.
- **Switches.** Client setting "Play fight sounds on my screen", on by default, beside the effects switches. The world
  switch "Effects on the map" off means no fight sounds either. Sounds play on the environment channel.
- **Where PSFX has nothing** (a whip, a sling, a blackpowder misfire), a CC0 file fetched as in Build 1, or silence.
- Routine blows told by code (#88) and fights by the fight desk get the same sounds: the plan hangs on the settled
  attack, not on who told it.

### Build 3: sounds at a spot on the map

- The Scene Maker places a Foundry AmbientSound where it puts a campfire, hearth, forge, a well with a windlass, a
  waterfall, and along a river (one every few squares, so the whole bank sounds). Walls block, the sound eases with
  distance, and the muffled effect is used where Foundry 14 has it. Each is flagged as ours, so `rebuild` and a sandbox
  reset put them back and the bin rule holds.
- A fire's sound follows its light: when lights that burn down (#51) put a fire out, its sound stops; relit, it starts.
- A scene with river spots drops the water layer from its bed, so the river is heard once, from the right side.
- Maps made before this build get their spot sounds on their next `rebuild`. Owned pre-made maps: a later build.

## Usage

No AI call is added. The DM's guide gains one line (Build 1). The helper that reads the DM's replies for the score is not
asked to pick sounds.

## Meets other designs

- **Soundscapes and the score (2026-11-18, 2026-11-19):** beds take over nature and weather from YouTube; the score and
  character themes are untouched. Music still drops under the narrator; beds are quiet enough not to need it.
- **Effects (#50):** Build 2 adds a sound to each plan. The audience, the timing and the off switches are the effects' own.
- **Lights (#51), weather (`world.weather`), the world clock, region travel (#20), vehicles (#131), sailing (#132),
  skycraft (#111, #148):** read only. Each supplies a fact to the engine.
- **Scene Maker, map rebuild, sandbox reset:** Build 3 adds one kind of thing they make, flag and restore.
- **Practice nights and every PC test:** silent. The harness turns "Background sounds" and fight sounds off for the run.
- **The trailer:** waits for nothing here.

## Out of scope

- Music of any kind, the score's rules, character themes.
- A voice for NPCs or monsters (growls, war cries), footsteps, sounds for skill tests.
- Any paid pack, any generated audio, any other module than PSFX.
- Spot sounds on owned pre-made maps, travel maps, town maps and the GM screen.
- Changing a player's volume for them.

## Touches

- Build 1: new `malus-narrator/beds-engine.js`, `beds.js`, `dm-kit/foundry/sound-beds.json`, `tools/fetch-sounds.mjs`,
  a "Sounds" macro, `dm-kit/guide/music/sounds.md` and `parts.json`; changes in `soundscape.js`, `do.js`,
  `soundscape-moods.json`, `scene-maker.js` (door sounds), `tools/deploy-map.json`, `foundry-macros/macros.json`,
  `foundry-assets/malus-ambient/CREDITS.md`, one line of `dm-kit/CLAUDE.md`; one world change file for old doors.
- Build 2: `effects.js`, `effects-data.js`, their node tests; a module-switch script for PSFX.
- Build 3: `scene-maker.js`, `scene-maker-themes.json`, map rebuild and the sandbox reset, `lights.js`, `beds-engine.js`.

## How to check it worked

In the cloud, each build: the node tests (engine tables, sound plans, spot placement), `node --check`, the JSON parses,
the lint, the guide's size test.

**Build 1's PC step**, in the sandbox, after a world backup, with "Background sounds" off so nothing is heard:
1. `fetch-sounds.mjs` ends with every file present, every sha256 right, every level inside its band.
2. On each sandbox map, at noon and at midnight, dry and in rain, the plan each window would play is the table's.
3. A Do line switches the bed, `resume` gives it back, a named sound is asked of every window once.
4. A bed mood starts no YouTube track; a people place keeps its track and gains the rain layer.
5. A made door has a door sound; the world change gave one to every old door and changed nothing else.
6. Each file decodes in the hidden login. The Sandbox check is green.

**Build 2's PC step:** forced dice, sounds off: a hit, a parry, a miss, a shot, a misfire, a spell, a prayer and a
miscast each carry the planned sound name, every name is in Sequencer's database, a hidden attacker's blow carries none,
a player with the switch off is not in the sound's audience. `test-effects` and `test-fight` still pass.

**Build 3's PC step:** a made camp, inn, smithy and riverbank each hold the planned AmbientSounds, flagged; a fire put
out silences its sound; `rebuild` and a sandbox reset put them back; a wall stands between a token and a hearth.

**Then his ears,** at a sandbox night of his choosing, with the "Sounds" macro: which files are wrong, too loud or too
quiet. Changes after that go to a new thread.
