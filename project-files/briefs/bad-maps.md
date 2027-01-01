# Brief: bad maps (the table sees what the party's map says)

Status: **READY TO BUILD.** Dustin took every recommended answer of round 1 on 2027-01-01 3:35 AM ET ("recc"): don't re-ask.
One build, the last of the eight; the order is in `holy-days.md`.
Design thread: "File new Foundry ideas" (on Opus 5.6, not Fable). Checked against main on 2027-01-01.
Spec issue: #188.

## Goal

The travel map the players see is the map the party owns: a cheap one has villages missing and roads wrong. The DM has the true one.

## Decisions (round 1, questions 9 and 10)

1. The players see their party's own version of the travel map. It keeps the true map's shape, so tokens, miles and days still work.
2. Only the DM and code use the true one.
3. The price sets how many mistakes, and hidden dice pick them. Our own table rule: the books only say that maps are unreliable.

## The design

- **The map a party has** is one state for each space and region: none, or a grade by what was paid: `scratch` (shillings), `common` (3 GC, Core p. 304), `good` (tens of GC),
  `fine` (hundreds). The DM sets it when one is bought, found or stolen: `> Do: Scene Maker journey {"op": "map", "region": "...", "grade": "common"}`.
- **How it is shown**: the same scene and picture, with **covers** laid over the wrong spots: a patch of the map's own paper over a village's name, a name moved to another spot, a
  road drawn in ink where there is none. No picture is changed or stored; art stays on the PC.
- **What can be wrong**: small places only. Never a city, never a place the party has been, never the coast or a river's course. About one small place in three for a scratch, one in eight
  for a common one, one in twenty for a good one, none for a fine one. The dice are kept with the map, so it is wrong the same way each time.
- **A dropped token** is where it is by the true miles. If the player aimed at a place that is only on their map, the DM's line says so: `the party's map shows "X" here; there is nothing.`
- **Put right**: visiting a spot takes its cover off. A better map takes off what it shows truly. Asking around: the DM's `{"op": "correct", "place"}`.
- **No map**: the travel map shows only cities, where the party has been and what it has heard of; the rest is under plain paper.
- **The book's rule** stays: a proper map makes the journey's first Test Average (+20) (Enemy in Shadows); code names it when the grade is good or fine.
- Players are told once that maps can be wrong, not which spots.
- **An off switch** for the table: "The party's map can be wrong". It starts off until Dustin has looked at one in the sandbox and says yes.

## Settled by Claude, easy to change (Dustin was told 2027-01-01)

- **At the start of a campaign** the party has a `common` map, its own or a borrowed one, so the travel maps are not empty on the first night. One line of the DM's
  changes it.
- **`/map`** shows the same covers as the table's map, and so does a map piece cut for a paper.

## Out of scope

Town maps, sea charts, maps of dungeons. Players drawing their own map (Enemy in Shadows' Extended Test).

## What it touches

`travel.js`, `travel-geo.js`, new `party-map.js`, `map-command.js`, `handouts.js` (a map piece takes the same covers), `scene-maker.js` (`journey`), `guide/maps/travel-maps.md`, `guide/papers/map-and-wall.md`. Shared, one build at a time:
`scene-maker.js`.
This is the build with the most unknowns: its first step is a trial of the covers on one map in the sandbox, with a picture.

## How to check it worked

- Cloud: what may be wrong and what never, the same mistakes twice, a visit that puts one right, a drop on a place that is not there.
- PC, sandbox: the Reikland map at each grade, a picture of each, a throwaway player drags to a false village; the DM's window shows the true map.
