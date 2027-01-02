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

## As built (cloud, 2027-01-01, thread "Build maps that can be wrong")

State: coded and checked in the cloud on branch `claude/project-thread-p6pdt2`; NOT on main; nothing tried in Foundry yet. The switch starts OFF.

- **Files**: `malus-narrator/party-map-engine.js` (the rules and the dice, 13 node tests in `tools/test/party-map.test.mjs`), `party-map.js` (the covers, the DM's words, the map
  piece), `party-map-setting.js` (the switch), `dm-kit/foundry/party-map.json` (cities, names that are no settlement, how a cover looks), guide part `dm-kit/guide/maps/party-map.md`.
  A few lines each in `travel.js`, `handouts.js`, `narrator.js`, `scene-maker.js` (`journey` ops `map` and `correct`), `hand/do.json`, `tools/deploy-map.json`.
- **The party's map** is kept with the travel state (`partyMap`: one seed, the grade of the map of everywhere, a grade for each travel map they hold one of, the places put right).
  The best map held that shows a spot counts there.
- **Covers** are Foundry drawings flagged `world.travel.cover`: paper patches in a colour read off the map's own picture, a false name with its dot, a false road. Nothing is deleted:
  a cover no longer wanted is hidden. A Gamemaster window never draws one; the DM gets words (`journey show`, `journey {"op": "map"}`, a drop's line).
- **Settled by Claude while building** (not Dustin's, easy to change): one set of dice for a space, so a better map is wrong in fewer of the same places and never in new ones; a worse
  map bought later changes nothing unless `replace: true`; a moved name is 4 to 10 miles off on a small map and further on a big one, so a drop can tell the two spots apart;
  "told once" is a line that asks the DM to say it, once, plus three lines in the players' guide; the build adds no line to the guide (one row names the new part).
- **Limits**: a map whose printed names code cannot read (a cut of the world sheet, a map that is a picture only) shows as printed. Code does not know the real roads: a false road may
  lie where a real one is, and a real road is never taken off. On a map whose picture has no printed names nothing is moved, only missing. The same village may be drawn off in a
  different spot on two maps of different size. Which names are settlements rests on patterns and a list of cities: the PC test prints the names for a look.
- **PC step** (after main is merged in; `scene-maker.js` meets the battlefields build there): deploy, `node dm-kit/panel/claude-login.mjs`, then
  `node dm-kit/build-test/bad-maps/test-bad-maps.mjs --trial` (pictures of the Reikland at each grade in `build-test/bad-maps/shots/`: LOOK at them, tune `party-map.json`), then the
  same without `--trial` (all checks, a fresh player window, a map piece), then `--cleanup` on Dustin's OK. The test turns the switch on for its own run and puts it back.
