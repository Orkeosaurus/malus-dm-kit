---
name: music-fit-build
description: The score's Build 1 as built 2026-11-19 (6ac9644): what it does, the choices made in the build, what the PC step must do
metadata:
  type: project
---

Cloud thread "Build mood-fitting music" built Build 1 of `project-files/briefs/music-fit.md` (6ac9644 on
main, 2026-11-19). UNTESTED on the PC: the PC step waits for the sandbox PC rerun to pass (coordinator).

**What it is:** `malus-narrator/score.js` (new, loaded by soundscape.js), YouTube Music `{action: "score",
cue | foe | end | next | keep | hold | want}` (no reserved words as keys). Fight music on initiative (foes'
species, name, folder pick the cue; a dwarf place or a dwarf on either side gives Khazad-dum then battle;
Kislev stands in for battle there), arrival music once per place, Corruption on a PC. Fades 3 s out, 2 s
in; layer 1 at half under narrator clips (`malus-narrator/`, `malus-combat/` paths); layer 2 at half under
any layer-1 music; "Tension: Combat" only as the fallback (YouTube down, sound locked). Score state is kept
in the Gamemaster window's sessionStorage across F5. Ambience: made places get a mood (soundscape-moods.json
`made`), night 22:00-05:00 and weather change it outdoors; DM Tools `fx` keeps the preset in scene flag
`world.weather`. Moods in the file join the DM Helper's mood list by themselves.

**Choices made in the build (tell Dustin if asked):** `hold: false` lets go of music he asked for (the next
fight plays over it, its end brings it back); a fight never interrupts a character theme (it waits and
starts when the theme ends); a cue named during a fight waits and plays after it (triumph); the macro's
`stop` ends a theme or cue for good; a PC with two themes answers `pc` with both (ask by name); a track
named by title (`find`) that fits two titles finds none ("the end" vs the End Times tracks).

**PC step:** `node dm-kit/build-test/music-fit/test-score.mjs` (checks 1-13; one click in the Gamemaster
window; makes and deletes only "zz Music test" docs by id and flag; raises a sandbox copy's Corruption and
puts it back; moves the clock within the day and back). It prints untagged and `check` tracks with authors
and the ids the `find` lines resolve to: pin those ids in music-library.json in the cloud afterwards.
Mock tests: tools/test/score.test.mjs, tools/test/soundscape-music.test.mjs.

Related: [[music-fit-design]], [[youtube-music]], [[sandbox-design]], [[pc-step]]
