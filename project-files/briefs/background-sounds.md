# Brief: background sounds (nature and weather beds, sounds of a fight, sounds at a spot on the map)

Status: **READY.** Dustin has answered all eight round 1 questions (asked 2026-12-27, about 10:05 PM ET, each with a
recommended answer). Question 3, 2026-12-27, 11:20 PM ET: "Get the whfrp sounds anyway". His card, 2026-12-28, 12:51 AM
ET: "Our code plays the pack's sounds". Questions 1, 2 and 4 to 8, 2026-12-30, 2:01 AM ET, in the project chat: "recc",
to the coordinator's list of the seven in short form (its wording is quoted under each decision where it is shorter
than the question he was first asked). Every answer under "Decisions" is his decision: do not re-ask.
Spec issue: #174.
Asked for by Dustin, 2026-12-27, 9:53 PM ET, in the project chat: "lets add background sounds", "like nature, sounds of
battle, etc", "i mean to the game itself".
Thread: "Add background sounds to the game" (design, Fable 5.2 at high effort).
Builds: three, each coded in the cloud on its own branch and then its PC step (workflow rules 1, 5, 8 and 9).
Place in the queue: each build's PC test goes at the end of the line (the coordinator's placing, 2026-12-30, on his
"swarm it"; he can move it). Build 1 is LIVE, PASSED (2026-12-30).
What Build 1 built, and where it differs from the design below, is under "Build 1 as built" at the end. Build 3 is
LIVE, its PC test PASSED (2027-01-01): "Build 3 as built", the last section.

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

## The WFRP4e - Sounds pack (read in the cloud on 2026-12-27, both zips, all of the code)

- **WFRP4e - Sounds 13.2.2** (nPocTo_4eJI): 291 `.ogg` files, 8 MB, and one 1.6 KB script that only offers to point a
  Tools setting at the folder. Folders: `weapon` (swings by kind, bow, crossbow, gun, misfire, reload, throw, bite,
  claw, breath), `hit` (flesh, leather, mail, plate, blunt, slash, pierce, bullet, soaked, Critical), `opposed` (parry
  on metal, wood, unarmed, heavy; shield block; dodge; a melee miss), `magic` (a cast by lore, channelling, three
  miscasts), `prayer`, `skill`, `item` (equip, coins), `combat` (fight start, round start). Each has a `funny` folder,
  which is not used. Manifest: Foundry 13 or later (verified 13.351, no upper limit), system 9 or later (verified
  9.6.4), requires `wfrp4e-tools`. Its page: sounds from Freesound (CC0) and Pixabay (Pixabay License).
- **Pinned and ready:** `tools/wfrp-sounds/pin.json` (zip sha256, what was read) and `tools/wfrp-sounds/install.mjs`
  (`check`, `files`, `remove`). `files` unpacks the pack into `Data\modules\wfrp4e-sounds` and switches nothing on.
  Foundry serves the files from there whether the module is on or off.
- **WFRP4e - Tools 13.1.2** is the module that plays them (4,808 lines, no network call outside its own folder). What
  it does when on, and why the recommendation is to leave it out:
  - The window that rolls picks a sound and sends it to **every** window: for every weapon, trait, skill, cast, prayer
    and channel test, every opposed result, damage, an item equipped, a reload, coins changing, a new Critical Wound,
    a fight's start and every round. A hidden NPC's failed Stealth test sounds at the whole table. The DM's rolls run in
    the hidden login, so nearly all of these would come from there. It plays at the roll, not when a blow is settled.
  - It wraps the system's `useFortune`, `reroll` and `useDarkDeal` (the kit's held hits, late spends and Fortune
    refusals sit on the same calls), swaps five system effect scripts by id (written for system 9.6.4), replaces the
    system's ItemDialog and, by default, Foundry's notifications.
  - Its changelog writes a user flag and a socket message for every actor and item change, and the kit changes sheets
    by code all night.
  - It adds a scene-controls tab for every player (roll statistics, macros), a Defensive status, a hint in the roll
    dialog and a flag on every test message.

## Decisions (all his; do not re-ask)

1. **Three builds, in this order.** Build 1: nature and weather beds from real sound files with no music in them, and
   door sounds. Build 2: sounds of a fight. Build 3: sounds at a spot on the map. *(his answer: "recc", 12-30)*
2. **Sounds of battle.** Every blow gets a sound with the effect it already shows: a swing, steel on steel on a parry,
   the thud of a hit, a bowstring, a gunshot, a spell, a prayer, a miscast. This replaces his 11-23 "no sounds" answer.
   The din of a wider battle plays only when the DM says one rages around the party. *(his answer: "recc", 12-30)*
3. **Where the sounds come from.** Foundry's own first: its built-in door sounds for doors. **The "WFRP4e - Sounds"
   pack for blows, spells and prayers: HIS DECISION** (2026-12-27, 11:20 PM ET: "Get the whfrp sounds anyway", after
   being told it needs a second module, is verified on Foundry 13 only and is built for another WFRP4e than his 10.1.2).
   Do not re-ask. Public-domain (CC0) files for nature, weather, travel and anything the pack lacks. Nothing paid,
   nothing from YouTube, nothing generated. PSFX, recommended before his answer, is not needed now and is left out.
   *(the rest stands with his "Get the whfrp sounds anyway": he took the pack and changed nothing else)*
   - **Who plays the pack's files: HIS DECISION** (card, 2026-12-28, 12:51 AM ET: "Our code plays the pack's sounds";
     the other option was both modules on for a sandbox trial). Our own code plays them (Build 2 below). The pack's
     module is never switched on and "WFRP4e - Tools" is not installed.
4. **The game picks.** From the kind of place, indoors or out, the hour, the weather, a lit fire, a cart on the road, a
   boat, the sea, an airship. The DM only overrides, with a line, and never announces it. *(his answer: "recc",
   12-30, to "the game picks by place, indoors or out, hour, weather, fire, cart or boat, and the DM only overrides")*
5. **A sound a player could take for a clue plays only when the DM puts it in the story.** By itself the game plays only
   harmless things (birds, gusts, a creaking beam, a log popping). A howl, a scream, a far horn, a tolling bell, the din
   of a battle: the DM's call, every time. Code never invents a clue. *(his answer: "recc", 12-30)*
6. **The YouTube scene tracks.** Where there is a bed (forest, road, river, rain, snow, cave, camp, swamp), it replaces
   the YouTube track, and music comes from the score. YouTube stays for places whose sound is people: tavern, market
   street, village, docks, temple, city at night. This changes part of his 2026-11-17 answer (table extras Q7: "a
   scene's YouTube soundscape replaces the built-in ambience there"). *(his answer: "recc", 12-30, to "where a
   real-sound bed exists (forest, road, river, rain, snow, cave, camp), it replaces the YouTube track. Taverns, markets,
   temples and cities keep YouTube"; village and docks keep YouTube too, as first asked on 12-27)*
7. **Spot sounds.** On maps the Scene Maker makes: a campfire, hearth, forge or river sounds from where it stands,
   louder as a token nears it, muffled through walls (Foundry's own AmbientSound). Pre-made maps get them later. Travel
   and town maps get none. *(his answer: "recc", 12-30)*
8. **Loudness.** Everything sits under the narrator and the music. Beds use Foundry's Environment slider, so each
   player sets their own level. Blow sounds get a switch for each player beside the effects switches, on by default.
   *(his answer: "recc", 12-30)*

Settled already by his standing rules, not asked:

- Foundry's own tools and installed assets before anything else (art rule, 2026-11-15).
- PC tests play no music, ambience or score (2026-12-08). Beds and blow sounds count as that. So a PC step checks
  everything except the sound in his ears, and his listen at a sandbox night is the last check.
- Audio never goes into the repo. A module is confirmed for Foundry 14 and WFRP4e before it is installed.
- Never announce a sound change (DM guide, "Ambient sound").

Nothing is open. The place in the queue is the coordinator's (see the top); ask him only if two builds want the PC at once.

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

- **The pack's files are put on the PC in the PC step:** `node tools/wfrp-sounds/install.mjs files`, then `check`.
  No module is switched on and the world is not changed (his card of 2026-12-28).
- **One sound plan per attack**, made where the picture's plan is made (`effects.js` `planFor`, data in
  `effects-data.js`): the swing or the shot by weapon group and name words (`weapon/`), then by the result: a hit by
  what it landed on (`hit/` flesh, leather, mail or plate at the location struck; soaked when no Wounds are lost; a
  Critical), a parry (`opposed/parry_*` by the defender's weapon), a block with a shield, a dodge, a plain miss, a
  misfire. Spells get the cast sound of their lore, prayers theirs, a miscast its own by size. The table from the
  kit's facts to the pack's file names is data; a name the pack lacks is silence, never an error. Where a name has
  numbered variants, one is picked by the sequence's seed, so every window plays the same file.
- **Loudness.** The pack's files differ a lot in level (its own player evens them out as it plays). The PC step
  measures each file once and writes the levels into the data, as `build-ambience.js` did for the beds.
- **Not used from the pack:** the `funny` folders, `skill/` (a sound for a skill test would tell the table about a
  roll it should not know of), `item/` and `combat/` (the kit changes sheets by code too often for an equip or coin
  sound to mean anything). Any of these can be asked for later.
- **Same moment, same people.** The sound is a `.sound()` piece of the same Sequencer sequence, so it plays when
  `settle()` is final, never at the roll, and only for the players who get the picture. Nothing sounds for a hidden
  token. A rerolled result plays its second sound with its second picture.
- **Switches.** Client setting "Play fight sounds on my screen", on by default, beside the effects switches. The world
  switch "Effects on the map" off means no fight sounds either. Sounds play on the environment channel.
- **Where the pack has nothing** (a sling, a net), a CC0 file fetched as in Build 1, or silence.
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
- Any paid pack, any generated audio, PSFX, and switching on any module (the pack's files are played by our code;
  WFRP4e - Tools stays out, his card of 2026-12-28).
- Spot sounds on owned pre-made maps, travel maps, town maps and the GM screen.
- Changing a player's volume for them.

## Touches

- Build 1: new `malus-narrator/beds-engine.js`, `beds.js`, `dm-kit/foundry/sound-beds.json`, `tools/fetch-sounds.mjs`,
  a "Sounds" macro, `dm-kit/guide/music/sounds.md` and `parts.json`; changes in `soundscape.js`, `do.js`,
  `soundscape-moods.json`, `scene-maker.js` (door sounds), `tools/deploy-map.json`, `foundry-macros/macros.json`,
  `foundry-assets/malus-ambient/CREDITS.md`, one line of `dm-kit/CLAUDE.md`; one world change file for old doors.
- Build 2: `effects.js`, `effects-data.js`, their node tests; `tools/wfrp-sounds/` (pin, installer, already on `main`
  with `tools/test/wfrp-sounds.test.mjs`). On the PC: one new folder, `Data\modules\wfrp4e-sounds`. Nothing in the world.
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

**Build 2's PC step:** `install.mjs check` says the pack is there as pinned and Tools is not. Then, forced dice,
sounds off: a hit, a parry, a miss, a shot, a misfire, a spell, a prayer and a miscast each carry the planned file,
every planned file is on the disk and decodes in the hidden login, a hidden attacker's blow carries none,
a player with the switch off is not in the sound's audience. `test-effects` and `test-fight` still pass.

**Build 3's PC step:** a made camp, inn, smithy and riverbank each hold the planned AmbientSounds, flagged; a fire put
out silences its sound; `rebuild` and a sandbox reset put them back; a wall stands between a token and a hearth.

**Then his ears,** at a sandbox night of his choosing, with the "Sounds" macro: which files are wrong, too loud or too
quiet. Changes after that go to a new thread.

## Build 1 as built (2026-12-30, cloud; branch `claude/project-thread-vz6yuz`, not on main; nothing proved on the PC)

**Parts.** `malus-narrator/beds-engine.js` (the picker, pure) and `beds.js` (each window plays its own bed from world
state); data `dm-kit/foundry/sound-beds.json`; `bed`, `indoor` and `underground` on the moods in
`soundscape-moods.json`; the Do line `> Do: sound <name>` (`do_lines.py`, `do.js`); world setting "Background sounds"
(`malus-narrator.bedsOn`, on by default); scene flag `world.soundBed`; GM macro "Sounds" (a board that plays one layer
or sound in his own window); door sounds in `scene-maker.js`; `tools/fetch-sounds.mjs`; the guide part
`dm-kit/guide/music/sounds.md` and one clause on the guide's Music and sound row.

**Where it differs from the design above.**
- **Travel (decision 4).** A boat the PCs' tokens are aboard on the map sounds by itself (river boat, or ship when the
  craft is on a voyage). A cart, a coach and a skycraft sound only on the DM's word (`> Do: sound cart`): the world holds
  no "under way" fact for them yet. Dustin was told.
- **Old doors.** The Scene Maker action `door-sounds` (`{ all: true }`, `dry` first) gives a sound to every door that
  has none, after a world backup. It is not a world change file: the sound depends on the kind of place, which is code.
- **PC check 4** (a bed mood starts no YouTube track) is proved by the node tests and his ears, not by the PC test: the
  PC test plays nothing.
- **Levels.** Each picked file's mean loudness was measured in the cloud (ffmpeg) and its level set so a bed plays at
  about -30 dB and a named sound at about -22 dB. Several quiet files sit at level 1.

**Sound files.** opengameart.org is reachable from the cloud since 2026-12-30 (Dustin allowed the host). Nineteen CC0
files were picked there. Each has its link, sha256, page, author, measured level and what the listening model heard in
the data, and each link was proved by a second download; four come out of one pack's zip (82 MB download), six out of
small packs (`member` in the data). About 40 MB on the PC in all.

**Every sound is judged by a listening model (Dustin's rule, 2026-12-30: "have it judge every sound", "note that as a
rule").** Claude cannot hear, so `python3 tools/judge-sounds.py <files>` runs YAMNet over each file in the cloud and
says what it hears. Its first run threw out 8 of the first 20 picks (a "steamboat engine" that is a train with a horn,
a "horn" that is synthesizer music, a bicycle bell, a "scream" that is a whoosh) and found a real wolf howl. A later
build judges its files the same way before it uses them. What is still weak, to listen for first:
- `far horn` and `bell`: no file. Their Do lines answer "failed" and the DM tells them in words alone.
- The wider battle (`combat/medieval-battle.mp3`, on the PC since 11-14): drum music by the model, not a battle din.
  No free din was found. It plays only on the DM's word.
- The model cannot tell what these are: the cart (hooves), the crowd, and the older wind, tree creak and fire files.
- The wolf howl is 1.3 seconds long. Dawn uses the day birds file. The marsh is a night river with crickets and
  frogs. Boat timber is the tree creak.
The WFRP4e pack's 291 files are judged in `project-files/research/wfrp-sounds-judged.md`, for Build 2.
To change a file: judge it, then put its link, `member` if it is in a zip, sha256, page and author in
`sound-beds.json`, add its row to `foundry-assets/malus-ambient/CREDITS.md`, and run the fetch tool on the PC.

**Sounds out of the WFRP4e pack for real things (Dustin, 2026-12-30, about 4:08 AM ET: "you could use some of them
for actual stuff like ducks and cows etc", "occassional burps in tavern scenes etc", "and indistinct talking", "and
laughter", "same for markets").** A file entry with `pack` in `sound-beds.json` is played straight out of the pack's
folder (`modules/wfrp4e-sounds/sounds/`), so nothing of the pack is copied. Fourteen are used:
- Named sounds, on the DM's word only: `rooster`, `cow`, `horse`, `growl`, `applause`, and `bell` (the pack's church
  bell). Only `far horn` is left without a file. No clean duck is in the pack.
- A people place has no bed, but its mood may name small sounds (`shots` in `soundscape-moods.json`), played at long
  uneven gaps under its music track: a tavern gets talk, laughter, a burp, a hiccup or cough; a market street gets
  talk, laughter and coins. About one small sound a minute in all. The DM's `sound off` silences them.
- To listen for: the laughter is an opengameart file the model only half hears as laughter; the talk (the pack's two
  "gossip" files) may be words one can follow.

**The PC step, in this order** (sandbox, no player in, nothing is heard):
1. Sync, merge the branch into `main` (`docs/agents/pc-step.md`), deploy, reload the hidden login.
2. `node dm-kit/build-test/background-sounds/test-beds.mjs --switch off`, then F5 any other open window.
3. The pack first, since Build 1 plays 14 of its files: `node tools/wfrp-sounds/install.mjs files`, then `check`
   (291 files, the module off, Tools not there). Then `node tools/fetch-sounds.mjs files` (not on the allow-list: it asks him once; the big pack takes some minutes).
   It must end with every picked file there and its sha256 right; the horn is listed as not picked.
4. `node dm-kit/build-test/background-sounds/test-beds.mjs` (the plans on each sandbox map, the Do lines, a named sound
   asked of every window once, every file decodes; it also reads the keys of `CONFIG.Wall.doorSounds`).
5. `node dm-kit/build-test/background-sounds/test-beds.mjs --doors` (backs the world up, then the old doors).
6. The Sandbox check is green. `test-beds.mjs --switch on`.

## Build 2 as built (2026-12-31; LIVE, PC step PASSED 2026-12-31 about 3:15 AM ET, main 91d3668)

**Proved on the PC, silently, first run:** effects 137 checks, magic 566, fight engine 58, the sandbox check 16, the sounds 12
of 13: every swing, shot, hit, parry, dodge, misfire, spell, prayer and miscast carries the sound it should, the pack is as
pinned, its 67 files decode, and one sound started on the Environment channel at its level. The one open check: the four gun and
cannon files are not on the PC until Dustin says yes to their download; those shots are silent till then and nothing breaks.
**Not proved:** how it sounds and how loud it is in the game (his ears).

**Parts.** `malus-narrator/effects-sounds.js` (new): the files with their measured loudness, the tables (weapon, armour,
defence, lore, prayer, miscast) and two pure functions, `addFightSounds` and `addMagicSounds`, that put sound pieces
into a plan `effects.js` has made. `effects.js` sends the plan with its sounds and each screen plays them.
`fight-settle.js` hands the settled attack three more facts: what is worn where the blow landed (read before a hit
damages it), what the defender held it off with, and a misfire. `effects-data.js` is untouched. A change of sound is a line
in `effects-sounds.js`. `python3 tools/wfrp-sounds/measure.py <files>` prints a new file's numbers.

**Where it differs from the design above.**
- **Not Sequencer's own `.sound()`.** With no place on the map, Sequencer 4.3.0 always plays that one on the Interface
  slider, whatever channel it is given, and it tries again every 100 ms while a browser holds sound back (a burst later).
  So the sound is a step of the same sequence that our own code plays on the Environment channel, at the same moment as
  the picture. A sound that cannot play is silence and never holds the picture up.
- **One more world switch, "Fight sounds"** (`malus-narrator.fightSounds`, on by default): off, nobody hears any and the
  pictures still play. A PC step turns it off first and on last (`docs/agents/pc-step.md`), and `fight-lib.mjs` does so by
  itself for the tests built on it. A practice night already mutes every window it uses, the Environment slider too.
- **A Gamemaster window is silent while its own player's window is in and hears the same sound** (as the narrator's voice
  is), and so is the hidden Claude login: nobody hears a blow twice.
- **Loudness** was measured in the cloud, not in the PC step: the loudest fifth of a second of each file, and each kind of
  sound set to one level (`WANT`), meant to lie under the narrator and over the beds. A gun, a blast and a Critical Wound
  are the loudest, for under a second. Whether the voice stays clear over them is for his ears.
- **A plain miss with a blade is its swing alone**, and a bullet that misses is the shot alone. An arrow, a bolt, a stone or
  a thrown knife that misses thumps down behind.
- **A Spread gun's shot and a Whirlwind of Death** (#178 Build 2) sound once, as they go out (`addBlowSound`); each one they hit
  then has its own hit.
- **No sound yet for a breath, a howl or another area** (#178 Build 3 gave them their pictures, `onBlow` and `onLands` in
  effects.js), a spit, a web or a net. The pack has a breath (`trait_breath_1`, heard as frying). A spell that lands on an area
  sounds once, with its circle; the landing after it is silent. A catapult has the sling's whoosh.
- **A hidden token's blow makes no sound at all**, also where its impact is still drawn on the one it hits.
- **Damage with no attack** (`> Damage:`, a fall, a trap) has no sound: the design is about attacks.

**The sounds, judged by the listening model.** 67 files of the pack and 4 CC0 ones. The pack has no gunshot, cannon,
sling or net. Guns are three firework bangs the model hears as gunshots, the cannon a recording of one (all CC0,
`FETCH`, about 280 KB); a sling is a whoosh. Pack files the model hears as something else are not used, and something it
does hear so stands in: the sword, axe, dagger, fencing and heavy swings (its plain whooshes), Nurgle (a gurgling belly),
daemonology (Shadow's groan, also for Death, Dark and Undivided), a minor and a major miscast (two sizes of explosion).
Light, Metal, Life, petty and hedge magic have the plain cast sound. **Used, though the model cannot put a name to them; to
listen for first:** the bow and crossbow shots (a crack, a cap gun), a bite and a claw, a cut and a stab in flesh (short dry
sounds it scores low on everything), necromancy (0.13 for speech, then a rattle; a quiet file played at full level), beasts
(a growl, quiet too), witchcraft (an animal), slaanesh (a theremin), the prayers (choirs, heard as music).

**The PC step, in this order** (sandbox, no player in, nothing is heard):
1. Sync, merge the branch into `main` (`docs/agents/pc-step.md`), deploy, restart the hidden login, F5 the other windows.
2. `node tools/fetch-sounds.mjs files` (it asks him once: not on the allow-list; four small new files, the rest are there).
3. `test-beds.mjs --switch off` (the places' sounds). Then `node dm-kit/build-test/background-sounds/test-fight-sounds.mjs
   --switch off`, and the same without it: the pack as pinned, every file on the PC and decoding, a
   player with the switch off out of the audience, one sound started in the muted hidden login at its level and channel.
4. `node dm-kit/build-test/effects/test-effects.mjs`: a hit, a dodge, a parry, two shots, a miss, a Critical Wound, a hidden
   attacker and a misfire, each with the kinds of sound it should carry.
5. `node dm-kit/build-test/effects/test-magic.mjs`: spells, prayers, a Wrath and miscasts, the same way.
6. `node dm-kit/build-test/fight-engine/test-fight.mjs`.
7. The Sandbox check is green. Last, `test-fight-sounds.mjs --switch on` and `test-beds.mjs --switch on`.

## Build 3 as built (2026-12-31; LIVE, its PC test PASSED 2027-01-01 on main 2e166d7)

**Proved in Foundry, silently:** a made camp, smithy, riverbank and inn hold their sounds; `rebuild` gives them back, to a
map from before this build too; two sandbox resets; the three files decode; a token hears the hearth at 0.61 from 3 yards
and 0.13 from 8.5 yards, and at 0.43, muffled, from 5 yards behind a wall; put out, or with "Background sounds" off, it is
silent; a bed leaves its own fire out; Build 1's test and the Sandbox check are green. No game file changed after the first
run: what failed on the way was the three missing files, and two faults of the test itself (a token moved by a plain
`update({x, y})` stops at the first wall). **Not proved:** how it sounds and how loud, in the game. That is his ears.

**Parts.** `malus-narrator/spots-engine.js` (pure: what of a place sounds, where, with which settings, when a fire is
heard, what a bed leaves out) and `spots.js` (each window: whether one of ours is heard now); the table `spots` in
`dm-kit/foundry/sound-beds.json`; `spotSounds` in `scene-maker.js`, called by `make`, `build`, `dress` and `rebuild`, and
its action `spot-sounds`; `restoreSounds` in `sandbox.js`; `covered` in `beds-engine.js`; the spots on the "Sounds" board;
`tools/make-wav.mjs` for the two files the fetch tool puts together; three lines in the guide part
`dm-kit/guide/music/sounds.md`, none in the guide. `lights.js` and `scene-maker-themes.json` did not need a change.

**How it works.**
- A spot is one Foundry AmbientSound, flagged `world.sceneMaker.spot`. `walls` is off and the muffled effect is a low
  pass: in Foundry 14 `walls: true` silences a sound behind a wall and never muffles it.
- A fire gets a sound only where a light stands on it (a fire drawn cold has none). Each window reads the light itself, so
  nothing is written to the world when a fire goes out: hidden, turned down to nothing or taken away, it is silent. A
  torch laid down beside it does not count as its light.
- "Background sounds" off, a test's mute and the DM's `sound off` silence the spots with the beds. An AmbientSound
  that is not ours is never touched.
- A window with a token to hear by leaves the map's river and fire out of its bed. A Gamemaster window with no token
  chosen hears no spot at all (that is Foundry's rule), so there the bed keeps them, but not a fire that is out.
- Files with the same path play as one sound at the nearest spot's loudness, so a river's ten spots are one river.
- An old map gets its spots on its next `rebuild`: fires and wells from its kept marks and lights, the river from its
  seed when the walls and the picture's width come out the same (small and large are tried too). What still stays without:
  the river of an old map made with rooms or folk of its own (from now on these are kept with the seed), and the well of
  a map made before 2026-11-26, whose furniture was never marked; its fires sound where its own lights stand.
- A sandbox start kept before this build gets them at the next reset. If they cannot be made then (a window on the old
  code), the reset says so and keeps nothing, so the next one tries again.
- A campfire or a well the DM puts down with `dress` sounds on any battle map of ours, an opened ready map too.

**Readings of the design, told to Dustin.** The forge sounds as its fire alone: hammering would say that a smith is
at work (decision 5). A well drips; its windlass does not turn by itself, for the same reason. The Scene Maker draws no
waterfall, so the waterfall's sound went to the one place where water falls: a mill's wheel in the river.

**Sound files, judged by the listening model.** The river is Build 1's (Water 0.58, Stream 0.56). The mill's wheel is
heard as Stream, Water, Waterfall. The well's drops are heard as Plop and Drip. **The fire is weak:** a real fireplace
recording that the model hears first as a vehicle, for its low rumble; with the rumble filtered out it says Fire
first. None of the other free fire sounds tried was clearly heard as fire either. His ears decide. Hearth, campfire and forge share it.

**The PC step, in this order** (sandbox, no player in, nothing is heard; about 30 minutes, on his yes, at its turn):
1. The cloud thread has merged the branch into `main` and pushed. On the PC: steps 1 to 3 of `docs/agents/pc-step.md`,
   then `node dm-kit/panel/claude-login.mjs`.
2. `node dm-kit/build-test/background-sounds/test-beds.mjs --switch off` and `test-fight-sounds.mjs --switch off`, then the
   Gamemaster window's reload if one is open.
3. `node tools/fetch-sounds.mjs files spots/` (asks him once; 29 MB down, 5 MB kept): its three files there, sha256 right.
   Without `spots/` it would fetch Build 2's gun and cannon files too, which wait for his own yes.
4. `node dm-kit/build-test/background-sounds/test-spots.mjs` (a made camp, smithy, riverbank and inn hold their sounds;
   `rebuild` puts them back; a token hears the hearth louder near it, muffled behind a wall, silent when it is out).
5. `node dm-kit/build-test/background-sounds/test-spots.mjs --reset`, then `--cleanup`.
6. `node dm-kit/build-test/background-sounds/test-beds.mjs` again (Build 1 still whole), the Sandbox check green,
   both switches on if it is the night's last test.
