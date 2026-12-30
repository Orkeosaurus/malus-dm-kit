---
name: background-sounds-design
description: Background sounds (nature beds, blow sounds, spot sounds): Dustin's ask 12-27, round 1 asked, facts found
metadata:
  type: project
---

Design thread "Add background sounds to the game" (2026-12-27 ET, Fable 5.2 high). Dustin, 9:53 PM ET: "lets add
background sounds", "like nature, sounds of battle, etc", "i mean to the game itself" (the game, not the trailer).

**STATE 12-30: ALL EIGHT ANSWERED, brief READY, spec #174. Don't re-ask.** Q1, 2, 4 to 8: "recc", 12-30 2:01 AM ET in
the project chat, to the coordinator's short list of the seven (so the recommended answers below are his). Three
builds; each PC test at the END of the line (coordinator's placing on his "swarm it"), on his yes. Build 1 is coded
in the design thread on branch claude/project-thread-vz6yuz; its state is in [[background-sounds-build]].
**Q3, 12-27 11:20 PM ET, "Get the whfrp sounds anyway": the WFRP4e - Sounds pack is IN (his decision, don't re-ask).**
**CARD ANSWERED 12-28 12:51 AM ET: "Our code plays the pack's sounds" (his decision, don't
re-ask): our effects code plays the files when a blow is settled, only for players who see it; WFRP4e - Tools stays
OUT and the pack's module stays off.** Draft brief `project-files/briefs/background-sounds.md`, not READY.

**The pack, done in the cloud 12-27:** both zips downloaded and all code read. Pin and installer on main:
`tools/wfrp-sounds/pin.json`, `install.mjs` (`check`, `files`, `remove`; unpacks 291 .ogg into
`Data\modules\wfrp4e-sounds`, switches nothing on), test `tools/test/wfrp-sounds.test.mjs`. NOT yet on the PC: no power
until about 12-30 ([[pc-unclean-restarts]]); then `node tools/wfrp-sounds/install.mjs files` in a PC step (asks him once).
Why Tools is not recommended (13.1.2, read in full): the rolling window sends a sound for every roll to EVERY window (a
hidden NPC's Stealth too), at the roll; it wraps useFortune/reroll/useDarkDeal, swaps five system scripts by id (for
system 9.6.4), replaces ItemDialog and notifications, writes a user flag for every actor/item change. PSFX is dropped.

**The eight questions and the recommended answers (his answer goes beside each when it comes):**
1. What to add: three builds in order: nature and weather beds from real sound files with no music; sounds of a fight;
   sounds at a spot on the map.
2. Battle: every blow gets a sound with the effect it shows (this REPLACES his 11-23 "no sounds" answer for effects,
   only if he says so); the din of a wider battle only when the DM says one rages around the party.
3. Sources: Foundry's built-in door sounds, the free PSFX module for blows and spells, CC0 files for nature. Nothing
   paid, nothing from YouTube. Not the "WFRP4e - Sounds" pack.
4. The game picks (place, indoors or out, hour, weather, fire, cart, boat, sea, airship); the DM only overrides.
5. A sound a player could take for a clue (howl, scream, horn, bell) plays only when the DM puts it in the story;
   code plays only harmless things by itself.
6. Where a real-sound bed exists (forest, road, river, rain, snow, cave, camp) it replaces the YouTube scene track;
   YouTube stays for people places (tavern, market, village, docks, temple, city at night). Changes part of his 11-17 Q7.
7. Spot sounds on maps the Scene Maker makes (campfire, hearth, forge, river), muffled by walls; none on travel or
   town maps; pre-made maps later.
8. Loudness: under the narrator and the music; beds on Foundry's Environment slider (each player's own); blow sounds
   get a per-player switch beside the effects switches, on by default.

**Facts found 12-27 (repo and web):**
- Today: one YouTube track per scene mood on Foundry Tube layer 2 (19 moods, `dm-kit/foundry/soundscape-moods.json`),
  night 22:00-05:00 and weather swap the whole track; built-in CC0 playlists (storm, taproom, upstairs, cellar, grim
  music, Tension: Standoff/Combat) are the fallback; fight music by the score. No blow sounds, no AmbientSound
  placeable anywhere, no door sound set by our code.
- WFRP4e has a `soundPath` setting (default `systems/wfrp4e/sounds/`), unused; whether that folder holds files on the
  PC is unread (read it in the first PC step).
- Scene Maker themes already name campfire, hearth, forge, well, riverbank: it knows where they stand.
- Audio never goes in the repo; files are fetched on the PC. opengameart.org is reachable from the cloud since 12-30 (Dustin allowed the host), so files are picked and measured in the cloud.
- PC tests stay silent (his 12-08 rule): his ears at a sandbox night are the last check.
- Module verdicts (also in [[module-vetting]]): PSFX 0.20.0 free, verified Foundry 14, registers in Sequencer's
  database; WFRP4e - Sounds 13.2.2 needs WFRP4e - Tools, verified 13.351 only, system 10.2.1: skip; Michael Ghelfi
  pack 1.4 nearly 4 years old; Soundfx Library 1.0.3 verified 11; gAudioBundle 3.8 verified 14 but 733 MB, source
  of the audio not stated; Ambience Forge 0.4.1 (v14) only orchestrates, brings no sounds.

Related: [[table-extras-design]], [[music-fit-design]], [[effects-design]], [[youtube-music]]
