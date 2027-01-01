# Brief: holy days (the Empire's, the Dwarfs' and the Halflings' festivals reach the table)

Status: **BUILT IN THE CLOUD 2027-01-01, its PC test to come** (`handoff-holy-days.md`). Dustin took every recommended answer of round 1 on 2027-01-01 3:35 AM ET ("recc"): don't re-ask.
One build, the first of the eight. The eight builds of the 12-30 ideas go at the END of the queue, in this order: #191, #182, #190, #189, #183, #181, #187, #188.
Design thread: "File new Foundry ideas" (on Opus 5.6, not Fable). Checked against main on 2027-01-01.
Spec issue: #191. The calendar bug it needed (#205) is fixed and live since 2026-12-31.

## Goal

When a festival is near or on, the DM knows it, knows who keeps it here, and has the town and its people show it. Dustin, 2026-12-30: "holy
days yes", "maybe npcs could be weighted to mention the holiday as well". Generic: any campaign, any place.

## Decisions (round 1, question 13)

1. Code tells the DM the festival and who keeps it, from three days before to the day after. The DM plays the rest.
2. No change to dice, prices or shops: no owned book gives one (`project-files/research/holy-days.md`). A shut shop is the DM's call, as story.
3. NPCs bring it up by themselves on those days, those who keep it most.

## The design

- **The list** is data: `holyDays` in `dm-kit/foundry/timeline.json`, from the research file, each with its day (month and day, a festival
  day, or "the night before"), span, name, what is done in our own words, book and page, who keeps it (`everyone`, a god, `dwarf`,
  `halfling`) and where (none, or a place and miles, as Middenheim's own days).
- **Where the books differ** (Sigmar's day, 18 or 28 Sigmarzeit) Core's date is used, the edition played (28), and the line says so.
- **The line** rides the world timeline's own route (`days()` in `world-engine.js`, the `pass` answer and the digest); no second route. One line
  when it is three days off, one on the day, none in between. The day after is said in the day's own line ("still talked of tomorrow").
  `Holy day, in 3 days: Pie Week (1 to 8 Erntezeit; Halflings, many humans join in): baking and eating. [2e p. 174]`
- It does not take one of the day's three news places, and is not told twice to one space.
- **Who mentions it:** the line ends with the kinds of people here who keep it. The guide part says how: one NPC in a scene brings it up in passing,
  a priest or a believer more, a Dwarf only their own days. Never a player character's faith: that is their player's.
- **Geheimnisnacht and Hexensnacht:** the line says people stay in after dark and why. Nothing else changes.
- A long `pass` over several festivals gives only the last two days' worth in full, the others by name.

## Out of scope

Shut shops, prices and crowds by code. Festivals with no date in the books (Day of Folly, Day of Remembrance, Brodag). Elf festivals (none
found). Local fairs inside campaign books. A sheet of holidays for the players.

## What it touches

`tools/timeline/build-timeline.py`, `timeline.json`, `world-engine.js`, `world.js` (BUILD), `dm-kit/guide/records/world-news.md` (its "When" line too).
The guide itself: nothing. None of the files that only one build at a time may change. Tests: `tools/test/world-*.test.mjs`, `tools/timeline/test_*.py`, `dm-kit/build-test/world-timeline/test-world.mjs`.

## How to check it worked

- Cloud: each of the listed days gives its line on the right days and no other, for a town in the Empire, for Middenheim, and in a year that turns.
- PC, sandbox: move the date over Mitterfruhl by `pass`: the line comes three days before and on the day, once. One real DM turn on the day: an NPC
  mentions it, no player character is given a belief.
