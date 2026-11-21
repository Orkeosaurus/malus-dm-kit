---
name: music-fit-build
description: The score's Build 1, PASSED on the PC 2026-11-20 at e213756 (pins 240d619): what it does, the choices made, lessons
metadata:
  type: project
---

Cloud thread "Build mood-fitting music" built Build 1 of `project-files/briefs/music-fit.md` (6ac9644 on
main, 2026-11-19). PC step 1 (09:31-09:44 UTC): 5 FAIL. Fixes 856338e; PC rerun (~23:40 UTC): 4 FAIL, all in the
test itself (make-actors answered out of order, slider read stale). Fixes e213756 on main 2026-11-19 late;
PC RERUN 2 PASSED 2026-11-20 ~00:40 UTC (exit 0, one WARN: the headless Claude login's sound is locked;
backup malus-2026-11-19_185630-before-music-rerun2). BUILD 1 DONE; thread resolved on Dustin's "ok" 2026-11-19 7:53 PM ET.
Pinned ids (found on the PC): Khazad-dum f44xDz2tW_I, Devil's Dance Floor Q2OC_lDrsRw, Inis Mona mg_Gz8Xg2p4,
"the end" Jz8Y9lXyTNw (Apocalypse Now opening, ask-only; 240d619). findIn also takes words that close a title.
Lessons: a PC test must reload the hidden Claude login itself (a deploy doesn't; it kept the old module);
`AudioHelper.play` never resolves in a sound-locked login (don't await it); v14 join form is
`select[name=userid]` (dm-kit/panel/claude-login.mjs); `Actor.createDocuments` may not answer in the order
asked (match by name); YouTube's `getVolume()` lags `setVolume` (check `_getEffectiveVolume` instead).
score.js ends fight music within 2 s once its combat is gone, and keeps a trail the PC test prints on a FAIL.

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

**Build 2 (upkeep)** has GitHub issue #38 (2026-11-21), not in the build queue: Dustin places it.
