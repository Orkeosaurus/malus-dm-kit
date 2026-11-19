# Build brief: music that fits the moment (the score)

Design thread: "Make the music fit the mood and map", 2026-11-19 (Fable). Build on Opus, in the repo,
then the PC step (`docs/agents/pc-step.md`).
Status: **READY TO BUILD.** Dustin answered questions 1 to 13. Questions 14, 15 and 16 were asked at
the end and are built on Claude's pick, each marked "(pick, not confirmed)" below: check the thread and
`project-memory/music-fit-design.md` for his answer before building those three.

Files with this brief: `music-fit-tags.json` (the draft data: cues, foe words, place lines and a tag
line for each of the 116 saved tracks) and `music-fit-tags.md` (the same tags as a list for Dustin).

## Goal

Dustin's words: "work on having the music fit the mood, context, map, etc".

Today each scene has an ambience track by mood (Foundry Tube layer 2), his YouTube playlist "foundry"
is a blind shuffle that plays only when he asks (layer 1), and fights use the built-in "Tension: Combat"
loop that the DM starts by hand. A Kislev steppe, a Skaven warren and a funeral all get the same
shuffle.

After this build every track has tags for what it fits, and the game plays the fitting one at the
right moment by itself: a fight starts, the party arrives somewhere, the story turns to dread or
grief, a character is corrupted. Only Dustin's own music is used: his playlist and links he gives.
It is built for any campaign: nothing in the code names a foe, a place or a character. All of that
is data in `music-library.json`.

Words used here:

- **cue**: one kind of moment that music can fit (terror, battle, sorrow ...). The list is data.
- **the score**: the code that chooses a cue and a track and plays it on layer 1.
- **ambience**: the scene's soundscape on layer 2, or the built-in "Ambience:" playlist. Unchanged
  as the sound between moments.
- **theme**: a character's own music, as built for Gundrik's deal.

## Decisions (Dustin, 2026-11-19; his words in quotes; do not re-ask)

He volunteered:

- "skaven, orc, goblin music should be the terrifying music that's classical that was used in the
  shining"
- "chaos fits those tracks too maybe"
- "creepy crawly enemies also fit that like spiders"
- "miri's theme is flogging molly and inis mona", and later https://youtu.be/ysUhh-JQZRw "also miri"
- "khazad dum also for my dwarf" and "and dwarf related fights"
- https://youtu.be/eQ31R5B8-Eo "this could be a corruption track", and https://youtu.be/zSDFaw078Hc
  "slaanesh related corruption"
- https://youtu.be/KdV05cskpc4 "skaven tunnel". Claude's reading, told to him: it is the ambience
  (layer 2) of any place made or held by Skaven, playing the whole time the party is there, with
  the Shining music over it when the Skaven show themselves. If he says it is a music track for a
  moment, tag it `terror` with `picked: true` instead and drop the mood below.

Round 1 ("yes", "recommended all else"):

1. **"Only when I ask" changes in part.** A track tagged as fitting the moment may start on its
   own. The shuffle of the whole playlist stays only when he asks.
2. **Music at moments, not all the time:** arriving somewhere new, a fight, dread, a death, a win.
   The scene's ambience plays in between.
3. **The game chooses.** It picks from what it already knows (the map's theme, time, weather, a
   fight starting, who the foes are). The DM only names the story mood when it turns. Dustin's word
   overrides both. The local model stays out of it.
4. **Fight music by itself:** it starts when initiative is rolled, matches the foes, and what played
   before comes back when the fight ends. The built-in Combat loop is the fallback.
5. **Singing and metal:** choir pieces and heavy instrumentals may play on their own, the heavy
   ones in fights only. Songs with words and metal with harsh vocals play only when he asks.
6. **The music drops to about half while the narrator speaks**, and comes back up after.
7. **The Shining set also takes the same-style pieces that were not in the film:** Penderecki's
   Threnody, Fluorescences and Kosmogonia, the Ligeti Kyrie and the Xenakis pieces.
8. **The Total War Skaven tracks and A Band of Orcs play only when he asks.** They are no longer
   the automatic pick for those foes. (Claude told him the Total War Chaos tracks go the same way
   once Chaos joined the Shining set; he said "yes to all" after.)

Round 2 ("yes to all"):

9. **Tags:** Claude tags every track from title and artist and gives him the list. A track he adds
   later is tagged by the DM the first time it sees it. When he says a pick is wrong, the game
   remembers it for that cue. (Not chosen: one YouTube playlist per mood.)
10. **The Shining music starts when the DM brings those foes into the story** (tracks, eyes in the
    dark, drums) and carries through the fight. It does not wait for initiative.
11. **The match for the rest** (the `cues` and `tags` in `music-fit-tags.json` are this table):
    - Chaos, cultists, mutants, daemons: the Shining set, with Masked Ball and Conan's "Gift of
      Fury" for cult rites
    - undead and tombs: Dies Irae, the Brahms funeral song, the Trioxin theme, the Egyptian pieces
    - beastmen and monsters in the wild: Conan's "Riders of Doom" and "Battle of the Mounds"
    - human foes: Mars, Medieval 2, Berserk's "Murder", Dance of the Knights
    - Kislev: the Total War Kislev tracks
    - nobles and courts: Barry Lyndon, Berserk's "Ball", the Shostakovich waltz, La Campanella
    - villages, roads and taverns at peace: Tristram, Wilderness, Berserk's "Guts" and "Earth",
      Dead Man, the Irish reels, Fanfare Ciocarlia
    - sorrow and death: the Sunshine Adagio, Canon in D, "Column of Sadness"
    - a win: "The Lighting of the Beacons", Berserk's "Forces", "Riddle of Steel"
12. **Lambert's theme waits for session zero**, so Riki picks. (Miri's he then set himself, above.)
13. **Miri's theme is "Devil's Dance Floor" (Flogging Molly) and Inis Mona.** Both are in his live
    playlist (read on the PC 2026-11-19, see `handoff-gundrik-theme.md`). His later link
    https://youtu.be/ysUhh-JQZRw ("also miri") is the theme's third track; read its title on the PC.

Asked last, built on Claude's pick until he answers:

14. **When Miri's theme plays (pick, not confirmed):** when Sable has Miri do something daring: a
    sprint, a climb, a leap, a chase. It ends when the moment is over, like Gundrik's.
15. **What a dwarf fight is (pick, not confirmed):** a fight in a dwarf place (a hold, a dwarf
    mine) or one with other dwarfs among the foes or allies. Not "any fight Gundrik is in": he is
    in all of them. The DM may also cue Khazad-dum as Gundrik's theme for his own big moment in any
    fight (a charge, holding a doorway). In a dwarf hold overrun by goblins the Shining music plays
    for the creeping and Khazad-dum takes over when the fight starts.
16. **When corruption music plays (pick, not confirmed):** by itself when a character gains a
    Corruption point, and when the DM brings something corrupting into the scene (warpstone, a
    daemon's whisper, a Dark Deal on offer). The Slaanesh track plays when the source is Slaanesh,
    the other for everything else. A few minutes, then it fades back to the ambience.

Standing rules that shape this (project memory): build generic; the DM never speaks, acts or chooses
for a player character (a theme is cued only after the player has the character start the moment,
"never to push them into one"); the DM never announces a sound change; music the DM searches for on
YouTube is not part of the score (only Dustin's playlist and links).

## Settled in the design (Claude's calls; change them in the build only with a reason)

- **Cue list:** terror, rite, undead, beasts, dwarf, battle, kislev, court, peace, corruption,
  dread, sorrow, triumph. "dread" is Claude's addition for question 2's "dread" when no foe has a
  name yet: it uses quiet uneasy pieces (Berserk's "Behelit" and "Ghosts", the Umineko pair), so
  that the Shining set keeps meaning Skaven, greenskins, Chaos and crawling things.
- **A track nobody has confirmed plays only when asked.** 25 of the 116 saved tracks have
  `check: true`: Claude could not tell what they are from the title, or was guessing whether they
  have vocals. The PC step reads their channel names (the live playlist read returns the author) so
  they can be confirmed.
- **What wins on layer 1**, highest first: music Dustin asked for; a character theme; a fight cue;
  a story cue the DM named; an arrival cue. A higher one replaces a lower one. A lower one never
  interrupts a higher one. When Dustin asks for music, the score holds off until he stops it or
  says to go back to automatic, and the status line says it is held.
- **How long a moment lasts:**
  - arrival: one track, or the cue's `minutes` (default 4) if the track is longer, then a fade out.
    Once per place per session.
  - fight: the cue's tracks in shuffled order, no repeats until all have played, until the combat
    ends. Then a fade out, and what layer 1 held before comes back (the theme code's "before").
  - story cue: until the DM ends it, the active scene changes, or 10 minutes (the cue's `minutes`
    if set; triumph is one track). The status line reminds the DM while one is on, as for themes.
  - a fight that starts while its own cue is already playing (terror for foes the DM brought in)
    keeps the track going. Nothing restarts.
- **A cue can hand on to another** (`then`): dwarf has one track, so after it the fight carries on
  with the battle tracks.
- **Flavours:** a track tagged `corruption:slaanesh` plays when the DM names that flavour; plain
  `corruption` is the fallback for a flavour with no track.
- **Two musics never fight each other.** While a cue plays on layer 1, layer 2 drops to half, and
  the music bed of a playing built-in "Ambience:" playlist is faded the way `ambience.js` already
  does for Suno music. Both come back when layer 1 goes quiet.
- **Fades:** about 3 seconds out and 2 seconds in between tracks of different cues. Tracks inside
  one cue follow each other without a fade.
- **Fallbacks:** if the score cannot play (Foundry Tube off, no internet, sound still locked in the
  Gamemaster window, no confirmed track for the cue), a fight starts the built-in "Tension: Combat"
  playlist and stops it at the end; any other moment stays on the ambience. The failure goes on the
  status line. A request made while sound is locked is dropped when its moment is over (a fight
  that has ended does not start music on the later click).
- **Ambience follows night and weather.** The DM guide already tells the DM to switch the mood by
  hand for night and weather; the code does it now (Part 5).
- **A made place gets an ambience by itself.** Today a place the Scene Maker makes has no mood
  unless the DM passes one (only ready maps carry a mood in the catalogue). Part 5 gives made
  places one from who made them and what kind they are.

## What to build

Two builds. Build 1 is the whole experience. Build 2 is upkeep.

### Build 1

**Part 1. The data.** Merge `music-fit-tags.json` into `dm-kit/foundry/music-library.json` as a
`score` block (`cues`, `foes`, `places`, `tags`), and update the file's `note`. Then:

- Refresh `music.foundry.tracks` from the live playlist on the PC (the saved list is 2026-11-19 and
  lacks his newest tracks). The PC step prints id, title and author for every live track that has
  no tag line, and for every `check: true` track.
- Add tag lines for the live-only tracks: "The End" (The Doors) is `voice: "words"`, asked only.
  Khazad-dum gets `cues: ["dwarf"]`, `picked: true`. Miri's two are theme tracks.
- Add themes: `"miri's dare"` (for Miri: the two playlist tracks and the linked ysUhh-JQZRw, `when` as question 14, volume 35) and
  `"gundrik's stand"` (for Gundrik, the Khazad-dum track, `when` as question 15, volume 35).
  `theme {pc: "Gundrik"}` now finds two: answer with both names and their `when` so the DM picks.
- Read the titles of the two corruption links on the PC and put them in their tag lines.
- `music.foundry.when` and `skipThemes` stay. Theme tracks never play in a cue.

**Part 2. The score** (new file `dm-kit/voice/foundry-module/malus-narrator/score.js`, loaded by
`narrator.js`; it uses `soundscape.js` for layer 1 rather than a second copy of the queue code).
Keep the choosing in plain functions that take data and return a choice, so they run under
`node --test` without Foundry:

- `cueForFoes(foes, score)`: each foe is `{species, name, folder}`. Whole-word, case-blind match
  against `score.foes`, in the file's order. The fight takes the cue most foes share; a tie goes to
  the cue listed first; no match is `battle`. Dwarf by question 15: the place is a dwarf place
  (`sceneMaker.make.by` or `now` is dwarf), or a dwarf other than a PC is in the combat on either
  side.
- `cueForPlace(scene flags, score)`: tries `sceneMaker.make.now`, `make.by`, `make.land`, then the
  scene's ambience mood, against `score.places`. A scene flag `world.score` wins over all of them:
  `{cue: "court"}` keeps a cue for the place, `{cue: null}` means no arrival music there.
- `pool(cue, {fight, asked})`: the tag lines with that cue, minus `check: true`, minus voice
  `words` and `harsh` unless `picked` or asked, minus `heavy` unless a fight is on or the cue's
  `heavy` is `"always"`, minus theme tracks, minus tracks marked wrong for this cue (Build 2).
  With `asked`, the `asked` words count too and the voice and check rules do not apply.
- A shuffle bag per cue per session, so nothing repeats until the cue's tracks have all played.

Signals, all on the table GM's window only (the existing `tableGM()` rule):

- **Fight:** Foundry's combat start (a started combat appears) and its end (`deleteCombat`). Foes
  are the combatants that are not PCs (`party.js`) and whose token is hostile. Read the species
  from the WFRP4e actor (`system.details.species.value`): the PC step checks that field on real
  creature, NPC and character actors and adjusts.
- **Arrival:** the active scene changes. Wait for the soundscape to settle (it schedules itself 2
  seconds after the change), then play the place's cue if this place has not had one this session.
- **Corruption:** a PC's Corruption value rises (`watch.js` already watches that vital). Plays the
  plain `corruption` cue unless a flavoured one was named in the last few minutes.
- **Story:** the DM's call (Part 3).

Players and levels:

- Every client keeps a small gain for layers 1 and 2 on top of Foundry Tube's own volume (Foundry
  Tube sets a player's volume as the GM's mix times that player's master, in `_applyVolume(tab)`;
  wrap that one function on the app instance so the gain survives a slider move). Fades and the
  dips are that gain changing over time on each client. The table GM sends one small message on
  the module's socket channel to start a fade; nothing is saved.
- **Under the narrator:** every client lowers layer 1 to half while a narrator clip plays and
  brings it back about half a second after the voice stops. Find the voice by what is playing
  locally (clips whose path starts `malus-narrator/` or `malus-combat/`), since some clients get
  the clip through Foundry's own `playAudio` and not through our code.
- Volumes come from the cue (`volume`, 26 to 32 in the draft). Levels stay under the voice.

**Part 3. The DM's and Dustin's hands** (the "YouTube Music" macro and `soundscape.js` `handle`,
new op `score`; never a reserved word as an args key):

| Call | What it does |
|---|---|
| `{action: "score"}` | what is playing and why, whether the score is held, and the cues with their one-line "when" |
| `{action: "score", cue: "sorrow"}` | start a story cue now; `flavour: "slaanesh"` picks a flavoured track |
| `{action: "score", foe: "goblins"}` | the DM has brought a foe into the story: plays that foe's cue if the library has one, and says so if not |
| `{action: "score", end: true}` | end the cue; layer 1 fades out and what was before comes back |
| `{action: "score", next: true}` | skip this track, same cue |
| `{action: "score", keep: "court"}` / `keep: false` | keep a cue for this scene, or none (the `world.score` flag) |
| `{action: "score", hold: true}` / `hold: false` | Dustin's switch: no automatic music until he turns it back on |
| `{action: "score", want: "skaven"}` | Dustin asked for a kind of music: plays from cues and `asked` words, voice rule off |

`{action: "music", name: "foundry"}` (the whole shuffle) holds the score the same way as `hold`.
`{action: "stop"}` on layer 1 ends a cue. The DM Helper status line gains one short sentence while
a cue plays or the score is held.

**Part 4. The DM guide** (`dm-kit/CLAUDE.md`; keep every other rule in these sections intact):

- "YouTube music": replace the bullet "Music on layer 1 only when Dustin asks ..." with the new
  rule. The game plays fitting music from Dustin's library by itself at moments. The DM does three
  things: names a foe when it enters the story before a fight (`foe`), names the story mood when it
  turns (`cue`: rite, corruption, dread, sorrow, triumph, court), and ends it when the moment is
  over. Fights, arrivals and Corruption points need no call. Never announce music. Never start the
  whole "foundry" shuffle, a search or a preset unless Dustin asks. When Dustin says a pick is
  wrong or asks for a kind of music, use `next`, `want` or (Build 2) `wrong`.
- Add the table rows above. Say which cues exist by pointing at `{action: "score"}`, not by
  listing them, so a new cue in the library needs no guide edit.
- "Ambient sound": the line "Start Combat when initiative is rolled and stop it when the last foe
  falls" becomes: fight music starts and stops by itself; "Tension: Combat" is what you hear when
  the score cannot play. "Tension: Standoff" stays the DM's call. The line about changing the mood
  for weather becomes: night and weather change the ambience by themselves (Part 5); `op: "play"`
  is still there for a change of place inside one map.
- "The party": Miri's theme and Gundrik's second theme, in the words of questions 14 and 15, beside
  the line for Gundrik's deal. A theme is cued only after that PC's player has the character start
  such a moment.
- `dm-kit/sandbox/tests.md` and `dm-kit/sandbox/test-card.json`: add lines for fight music, a
  story cue and the dip under the narrator. Another thread is building the sandbox: pull first,
  keep the edit to added lines, and do not touch its other files.

**Part 5. Ambience follows the place, night and weather** (`soundscape.js`,
`soundscape-moods.json`, `scene-maker.js`). The scene keeps its mood; what plays is chosen when it
starts:

- `soundscape-moods.json` gains the mood `"skaven tunnel"` (https://youtu.be/KdV05cskpc4, Dustin's
  link; read its title and length on the PC, and check it plays embedded). The live mood list is
  the DM Helper config, seeded once from this file, so the build also adds the mood there
  (`soundscape {op: "mood", ...}` in the PC step).
- `soundscape-moods.json` gains `"made"`: the mood for a place the Scene Maker makes when the DM
  passes none. Who holds it now, then who made it, then its kind: `{"now": {"skaven": "skaven
  tunnel"}, "by": {"skaven": "skaven tunnel"}, "kind": {"cave": "cave", "tunnel": "cellar or
  dungeon", "dungeon": "cellar or dungeon", "crypt": "cellar or dungeon", "mine": "cellar or
  dungeon", "sewer": "sewer", "village": "village", "farm": "village", "camp": "campfire", "road":
  "road", "riverbank": "river", "clearing": "forest by day"}}`. A kind with no line gets none, as
  now. `mood` passed by the DM still wins, and `mood: null` still means no sound.

- `soundscape-moods.json` gains `"night": {"forest by day": "forest at night", "road": "forest at
  night", "market street": "city at night"}` and `"weather": {"rain": "rain and storm", "storm":
  "rain and storm", "snow": "snow and mountain", "blizzard": "snow and mountain"}`. Weather applies
  to outdoor scenes only and wins over night.
- Night is the world clock (the Scene Maker's `clock()` and `partOfDay()`: night is 22:00 to
  05:00). Weather is whatever the Scene Maker's `weather` / DM Tools `fx` preset left on the scene:
  find where that is kept, and if nothing readable is kept, store the preset name in a scene flag
  when it is set.
- Re-check when the world clock crosses into or out of night and when the scene's weather changes.
  A mood the DM switched by hand (`op: "play"`) is left alone until `resume` or the next scene.

### Build 2 (upkeep)

- **New tracks.** The status line tells the DM when the live playlist has tracks with no tag line
  ("3 tracks in "foundry" have no tags"). `{action: "score", untagged: true}` lists them with
  title and author. `{action: "score", tag: "<video id>", cues: [...], voice: "...", weight:
  "..."}` tags one. The guide tells the DM to tag only a piece it actually knows from the title and
  artist, and to leave the rest: an untagged track plays only when asked. The code moves cues to
  `asked` by itself when the voice is `words` or `harsh`.
- **A wrong pick.** `{action: "score", wrong: true}` takes the current cue off the playing track,
  skips to the next and says what it did. `{action: "score", tag: ...}` can put it right again.
- Tags and corrections made in play are kept in the DM Helper config (`score`), laid over the
  file's tags (the config wins), the way soundscapes are kept. `{action: "score", export: true}`
  prints them so a cloud thread can fold them into `music-library.json`.
- Check Malus shows the count of untagged and unconfirmed tracks as a yellow line, never red.

## What it touches

- `dm-kit/foundry/music-library.json`, `dm-kit/foundry/soundscape-moods.json`,
  `dm-kit/foundry/scene-maker.js` (the made place's mood, in `make` and `open`): all deployed
  copies that `tools/deploy-map.json` already lists
- `dm-kit/voice/foundry-module/malus-narrator/`: new `score.js`; `soundscape.js` (op `score`,
  night and weather, the gain); `narrator.js` (loads it); `ambience.js` (the bed fade also for
  layer 1); maybe `watch.js` (the Corruption rise) and `combat.js` (nothing should need changing)
- `foundry-macros/youtube-music.js` (action `score` handed to soundscape.js, like `music`)
- `dm-kit/CLAUDE.md`, `dm-kit/sandbox/tests.md`, `dm-kit/sandbox/test-card.json`
- `tools/test/` (new `score.test.mjs` beside `soundscape-music.test.mjs`), `dm-kit/build-test/music-fit/`
- Build 2: `dm-kit/panel/check_malus.py` and its test
- No change inside the Foundry world beyond what the deploy loads. No new module.

## Out of scope

- A theme for Lambert (session zero).
- Music from anywhere but Dustin's playlist and links. No YouTube search by the score.
- Suno tracks (waiting on Suno's approval), and the built-in CC0 ambience files.
- Ambience that changes as tokens cross regions inside one scene (roadmap, "left out on purpose").
- The local model choosing or tagging music.
- A screen for editing tags. Dustin says it in words; the DM or a thread changes the data.
- Per-track start points and trimming long pieces.

## How to check it worked

In the cloud, before the push (`node --test tools/test/*.test.mjs`, `node --check` on each changed
script, a parse of each changed JSON file, and the panel tests if `check_malus.py` changed):

- foes: three goblins give terror; two bandits give battle; one goblin and two bandits give battle;
  "Sorcerer" does not match "orc"; an unknown creature gives battle
- dwarf: a fight in a place made by dwarfs gives dwarf; Gundrik alone among humans does not; a
  dwarf NPC ally does
- place: now, by, land and mood are tried in that order; `world.score {cue: null}` gives none
- pool: a `check` track, a `words` track and a `harsh` track never come out unless asked; a `heavy`
  track comes out of terror only in a fight; a `picked` track with words does come out; theme
  tracks never; dwarf hands on to battle; `corruption:slaanesh` is found by flavour and plain
  corruption is the fallback
- no repeat until a cue's tracks have all played
- what wins: a theme is not interrupted by an arrival; a fight replaces a story cue; the end of a
  fight brings back the theme or asked-for music that was there; a held score starts nothing
- a fight that ends while sound was locked starts no music on the later click
- a made place: a tunnel made by Skaven gets "skaven tunnel"; a dwarf mine held by Skaven gets it
  too; a cave gets "cave"; a ruin gets none; a mood the DM passes wins
- night and weather: forest by day at 23:00 plays forest at night; rain outdoors wins over night;
  an indoor scene ignores weather; a mood switched by hand is left alone

On the PC (the PC step: no player in the game, a world backup first, one click in the Gamemaster
window so its sound is unlocked). Run through the bridge and `dm-kit/build-test/music-fit/`:

1. `{action: "score"}` lists the cues and says nothing is playing.
2. Start a combat with a Goblin token: within a few seconds layer 1 plays a terror track at the
   cue's volume, layer 2 is at half, "Tension: Combat" is not playing. End the combat: layer 1
   fades out and layer 2 comes back up.
3. The same with a human bandit: a battle track. With two creatures of unknown kind: battle.
4. `{action: "theme", name: "Gundrik's deal"}`, then start and end a fight: the theme comes back.
5. `{action: "score", foe: "skaven"}` with no fight: a terror track. Start a fight with a Skaven
   actor: the track keeps playing, it does not restart.
6. `{action: "score", cue: "corruption", flavour: "slaanesh"}` plays zSDFaw078Hc. Raise a PC copy's
   Corruption by one on a tutorial copy: the plain corruption track (eQ31R5B8-Eo) plays.
7. Open a Kislev place with the Scene Maker: one kislev track, then quiet after it or after 4
   minutes. Open it again: no music the second time.
8. Play a narrator line while a cue plays: on the Gamemaster window and on a player login (headless
   Edge as "Dustin (Player)", see `project-memory/pc`) the music drops and comes back. Check the
   player's own volume slider still works after.
9. `{action: "music", name: "foundry"}`, then start a fight: the shuffle keeps playing, and the
   status line says the score is held. `{action: "score", hold: false}` lets the next fight play.
10. Turn Foundry Tube off (or name a cue with no tracks) and start a fight: "Tension: Combat" plays
    and stops with the fight, and the status line says why.
11. Make a Skaven tunnel with the Scene Maker and open it: layer 2 plays Dustin's "skaven tunnel"
    track. Then set the world clock to 23:00 on a "forest by day" scene: the night track plays. Back to noon:
    the day track.
12. The printout of live tracks with no tag and of `check` tracks, with authors, goes into the
    report for Dustin.
13. Report whether the PC step's commands ran without approval prompts.

Then tell Dustin what was checked, update `project-memory/music-fit-design.md` and
`youtube-music.md` in project memory, and run `tools/mirror-memory.sh`.
