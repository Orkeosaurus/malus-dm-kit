# Brief: places that age (ruins drawn by age, battlefields that remember)

Status: **READY TO BUILD.** Dustin took every recommended answer of round 1 on 2027-01-01 3:35 AM ET ("recc"): don't re-ask.
Two builds, the third and fourth of the eight, each with its own PC test; the order is in `holy-days.md`. Build 2 starts when Build 1 has passed.
Design thread: "File new Foundry ideas" (on Opus 5.6, not Fable). Checked against main on 2027-01-01.
Spec issues: #190 (ruins, Build 1), #189 (battlefields, Build 2). They share one ladder of ages.

## Goal

An old place looks its age when it is drawn, and a place where the party fought looks like it when they come back, only older.

## Decisions (round 1, questions 11 and 12)

1. Bodies, blood, scorch marks and broken doors stay after a fight.
2. Towns clean up within a day or so. In the wild it goes to bones over weeks.
3. Dwarf stone looks one step younger than its years. Wood, rope and cloth rot as fast as anyone's.
4. These are looks, and a table choice where the books are silent: no owned book gives a rate of decay.

## Build 1: ruins by age

- **One ladder**, in one new file both builds read: `fresh`, `days`, `weeks`, `years`, `decades`, `centuries`, `millennia`.
- **`make` takes `age`**: `decades`, `centuries`, `millennia` or a number of years, for `abandoned` dungeons and for the `ruin` kind. None given: as today.
- **Decades**: more dust and webs, some doors rotten (drawn broken, always passable), chests open and empty.
- **Centuries**: also roots or growth where the packs have them, up to three fallen passages, a flooded room or two.
- **Millennia**: also a third to half the rooms filled in, never one the DM named or one on the only way to it. If `now:` is given, its traces.
- **Dwarf-made** (`theme`): stone, ceilings and floods go by one step younger, wood and cloth by the true age. Other makers: as human work.
- Every room the DM asked for stays reachable: the maker's own path check runs after the ageing. The same name and seed give the same place.
- **The art**: installed packs first. The first PC step lists what they hold for roots, vines, rotten doors and shallow water; what is missing is left out.
- Flooded rooms and rotten doors are told to the DM in the maker's answer (depth "to the ankle", "to the waist"), with no new rule.

## Build 2: battlefields

- **The marks** are laid when the fight ends (`marks.js`'s own `deleteCombat` hook, in the table's window; never the round counter's end), from the fight's own record: a body where each NPC died, blood at Critical Wounds, scorch where fire or a
  Blast landed, a door the DM says was broken. At most 30 a map; the oldest small ones go first. They are tiles with a flag and a date, under tokens.
- **A body**: today a dead NPC's token stays and Monk's Bloodsplats draws it as a splat. That stays so while the place is fresh, so it can be looted and raised as
  now. When the place has aged a step the token is put away (`NPC().putAway`, as summoning does: hidden, never deleted) and a mark lies there. The mark is also
  written in the scene's `bodies` list that Reanimate reads (`bodiesSaid` in `summon.js`), with its kind: `flesh`, later `bones`. What was not looted is gone,
  unless the DM says it lies there still.
- **Time works when the place is opened again** (`open`, or the map activated after a `pass`), not in the background. Wild: after some days animals have been
  at it, after three weeks bones, after a year little. In a town or a house with people: gone after a day, a stain for a week. The DM's word wins:
  `marks {op: "keep" | "clear" | "clean", why}`.
- The DM gets one line on the return: what lies there, how old it looks. Facts, no smell or fear put into a PC.
- A **player character's body** is never touched by code. `rebuild` takes the marks away, as it does everything.

## Out of scope

Disease or a stench by code (the DM's call, by the books). Repairing or rebuilding a place. The home that fills up (#184, on hold), which can use the marks.

## What it touches

Build 1: `scene-maker-dungeon.js`, `scene-maker-themes.json`, `scene-maker.js` (`ruin`), `prop-library.json`, `guide/maps/make.md`. Build 2: new `marks.js` and
`marks-engine.js`, `scene-maker.js` (`open`, `marks`, `rebuild`), `effects.js` and `area-lasting.js` (read only: where a Blast or a fire was), `summon.js` (the
`bodies` list), `loot.js`, `sandbox.js` (the reset takes marks off), `guide/maps/open.md`. Shared, one build at a time: `scene-maker.js`, in both builds.

## How to check it worked

- Cloud: 200 made places at each age, human and Dwarf: every asked room reachable, the counts grow with age, Dwarf stone a step behind, the same seed twice.
- PC, sandbox: a picture of each age looked at; a sandbox fight with a death, a fire and a broken door, then `pass` of 2 days, 4 weeks and a year, with a return each time.
