# Brief: food and water (thirst and starvation)

Status: BUILT and LIVE 2026-12-04, PC step PASSED (7580e95, fixes 66da179); the strip and /food from a player login are tried at the table ("Go hungry"). Was: READY TO BUILD. Dustin answered "recc" to all seven round 1 questions (2026-11-27,
11:09 PM ET), turned down a gallon of water a day in the same minute ("a gallon sounds insane. most
people dont drink a gallon"), and answered "recc" to all six round 2 questions (11:14 PM ET), so every
answer under "Decisions" is his decision: do not re-ask. Spec issue: #80.
QUEUED (Dustin, 2026-11-28, 12:52 AM ET: "q it"): he named no place, so it is last in the build queue,
after player tastes (#77).
Thread: "Track food and water for players" (design, Fable, 2026-11-27).
Asked by Dustin 2026-11-27: "test thirst and starvation. maybe add a tracker to help players know when
they need to eat and drink."
Build: an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9).
This reverses one line of `video-findings.md` (2026-11-18, "Out of scope: ration, starvation or
ammunition counters") for food and water only. Ammunition stays out.

## Goal

When the party is away from anywhere that sells food, the game counts what each character eats and
drinks as the game calendar moves. Food is the real thing on the sheet. A player always sees how many
days they have left. When someone goes without, the book's Thirst and Starvation rule (Core p. 181)
runs by itself: the test is called for the right player at the right difficulty, and its penalty and
damage are applied once, by code. Generic: nothing in the code knows a campaign, a place, a PC or a
player.

## What the books say

Every text in `/mnt/project-files/wfrp-library/text/` was searched on 2026-11-27, the eight Foundry
module texts included.

| Fact | Where |
| --- | --- |
| "Endurance Tests to withstand thirst and hunger become increasingly difficult (cumulative -10 for every test). Characters without food and water cannot heal Wounds or recover Fatigue naturally." | Core p. 181 |
| Water: "Every day without water requires you make an Endurance test. The first failed Test causes a penalty of -10 Intelligence, Willpower, and Fellowship. Second and subsequent failures reduce all Characteristics by -10 and cause 1d10 Damage not modified by Armour Points, with a minimum of 1 Wound lost." | Core p. 181 |
| Food: "Every 2 days without food require an Endurance Test. The first failed Tests causes a penalty of -10 Strength and Toughness. Second and subsequent failures reduce all other Characteristics by -10 and cause 1d10 Damage not modified by Armour Points, with a minimum of 1 Wound lost." | Core p. 181 |
| Stone Soup: "You can subsist on half the amount of food required without any negative penalties (bar feeling really hungry), and need only test for Starvation every 3 days, not 2." Tests: Endurance Tests to resist hunger | Core p. 145 |
| Outdoor Survival, camping: a success gives "sustenance and shelter for the night", each SL one more character; a failure is a Challenging (+0) Endurance Test or Fatigued | Core pp. 126-127 |
| Option, Gathering Food and Herbs (about 2 hours, one Assisted Outdoor Survival Test for the group): foraging feeds one character plus one per SL; hunting or fishing with the right gear feeds two plus two per SL; trapping uses Set Trap | Core p. 127 |
| Fisherman: with a large enough body of water and an hour or so, feeds yourself and others equal to the talent's level, no test. Hunter's Eye: the same in well-stocked lands with time and the right equipment | Core pp. 138-139 |
| Rations, 1 day 2/- (Enc 0); Food, groceries/day 10d (Enc 1); Meal, inn 1/-. Poor food or drink carries a 10% risk of the Galloping Trots | Core p. 302 |
| Waterskin 1/8, Enc 1: "Capacity: 1 gallon of liquid." | Core p. 301 |
| Cost of living: about half your Status a day keeps up appearances | Core p. 289 |
| "Characters and their mounts consume 1 Encumbrance of food daily, at a cost of 2/-, but this may be supplemented by characters using the Forage Endeavour." Food badly stored or kept too long may spoil (Galloping Trots). Dry weather: Forage at -10 | Enemy in Shadows, Travel: On The Road Again |
| A crew member drinks a gallon of water a day; in Hot or Sweltering weather two, "or else suffer from Thirst". Barrel of Fresh Water: 32 gallons. Day's rations of hard tack 1/-, of preserves 2/-. A crew suffering from starvation: -4d10 Morale | Sea of Claws, Provisions; Temperature; Morale |
| Find Water (a Travel Endeavour underground): Challenging (+0) Outdoor Survival, water for a number of companions for 1 + SL days | Dwarf Bundle, Adventuring Underground |

Where the books are silent:

- The first test's Difficulty. Only "cumulative -10 for every test".
- How much water a traveller on land needs. The gallon is a ship's crew's.
- How the penalties end, and what a part ration does (only Stone Soup speaks of half food).
- When stored food spoils.
- Whether "all Characteristics" in the Water rule stacks on the first penalty (the Food rule says
  "all other").

## What is already there (so nothing is built twice)

- **The WFRP4e system ships the four effects.** `game.wfrp4e.config.systemEffects` has `thirst1`
  ("Thirst 1": -10 Int, WP, Fel), `thirst2` ("Thirst 2+": -10 to every characteristic, and a manual
  script that takes 1d10 minus Toughness Bonus Wounds, at least 1), `starvation1` (-10 S, T) and
  `starvation2` (the same shape as `thirst2`). Read from the system's source (`src/system/config-wfrp4e.js`)
  on 2026-11-27. Nothing in the system counts days, eats a ration or calls the test. They have never
  been tried in Malus: the PC step's first check does that.
- **The day engine.** The DM Helper's `runDays` (`dm-kit/foundry/dm-helper.js`) already walks each game
  day once for offstage clocks, the wage ledger and dated accounts. `pass` moves the clock and answers
  with what happened; `tick` does the same after a hand on the calendar (`upkeep.js` on the table GM's
  window) and its lines reach the DM's digest. `pass` prints the dawn `due` lines (06:00).
- **Carried lights are the pattern.** `lights-engine.js` (pure) and `lights.js` (Foundry) keep state on
  the actor, take fuel off the sheet (`system.quantity.value` goes down, nothing is deleted), post a
  chat line, and are settled by `pass` before the clock moves. `sandbox.js` `makeCopy` drops the flag.
- **A quiet strip on every window.** `rounds.js` draws the round counter's strip. This build draws one
  the same way.
- **Tests opened for the right player by code.** `round-end.js` opens a PC's Endurance test on its
  player's screen (`actor.setupSkill`), rolls an NPC's in the open, and tells the DM in one line.
- **Harm that is not an attack.** The `> Damage:` engine applies Wounds with "ignores armour", and
  handles 0 Wounds by the book.
- **Travel.** `travel {stages, days}` already lists what falls due on a trip (accounts, paydays) and
  ends with one food line: "Food: 1 Encumbrance a day for each traveller and mount (2/- a day)."
  `procedures/travel.md` says "The helper keeps no ration count; it lives on the sheets."
- **Two spaces share one world clock.** The campaign and the sandbox each have their own helper
  journal and date (`space.js`).

No module does this (checked 2026-11-27; verdicts in project memory `food-water-design.md`): Mortal
Needs runs on v14 but is hand-dragged meters with a WFRP4e adapter its author never tested; Survival
needs its own calendar in place of Calendaria; the rest are D&D 5e only.

## Decisions

Round 1. Dustin, 2026-11-27, 11:09 PM ET: "recc" to all seven.

1. **Our own build, no module:** inside the DM Helper's day engine beside wages and lights, using the
   system's four effects. (Not chosen: Mortal Needs.)
2. **It counts only away from a place that sells food:** the road, the wilds, underground, at sea, a
   siege. In a town or at an inn the party is assumed fed and nothing is counted. No coin is taken for
   food in town by code.
3. **Food is what the sheet holds, like lamp oil.** Each game day while it counts, one day's food
   comes off each character's sheet by itself, with a chat line. A player can say their character
   skips a day or shares.
4. **Water is free from streams and wells unless the DM marks it scarce** (underground, at sea, a
   drought, a siege). Then it comes from waterskins on the sheet. How much a day: decision 8. Dustin
   turned down the first number: "a gallon sounds insane. most people dont drink a gallon."
5. **Code calls the test.** On the day a test is due the player gets the roll at the right
   difficulty; code then applies the effect and the damage and tells the DM.
6. **Players see a small strip on their own screen** while it counts, such as "Food 3 days · Water
   fine", amber at one day left, red once they go without, and a private chat line each dawn.
7. **Hirelings eat from their employer's food and are counted. Mounts are counted too** (Enemy in
   Shadows), but grazing covers them wherever there is grass.

Round 2. Dustin, 2026-11-27, 11:14 PM ET: "recc" to all six.

8. **Half a gallon of water a day when water is scarce, a labelled table rule.** A full waterskin
   (1 gallon, Core p. 301) is two days. Double in Hot or Sweltering weather (Sea of Claws doubles its
   own number there). A ship's crew keeps the book's gallon.
9. **The first test is Challenging (+0), then 10 harder each test, stopping at Very Hard (-30).** The
   book gives no starting Difficulty; -30 is the hardest the Core has. Labelled a reading.
10. **Penalties by the Foundry system's reading.** First fail: the small penalty. From the second
    fail: -10 to every characteristic, which does not deepen, and 1d10 damage on that and each later
    failed test (armour ignored, Toughness Bonus still counts, at least 1 Wound).
11. **How it ends, a labelled table rule.** The tests stop the moment they eat and drink again. The
    penalties lift after one full day of food and water. Lost Wounds heal as normal.
12. **Foraging feeds people by the book** (Core p. 127), and those people eat nothing off their sheets
    that day. Fisherman and Hunter's Eye feed their owner and friends when the DM says there is water
    or game. Stone Soup is applied by code.
13. **Fair warning.** When a journey is planned the DM is told who carries too little for the days
    ahead, and says so in the world before they leave. Spoiled food stays the DM's call: the book has
    no rule for when.

Settled earlier, not asked:

- The DM never speaks, acts or chooses for a player character (2026-11-14). Eating a day's food by
  itself is Dustin's decision 3; skipping, sharing, foraging and handing food over happen only after
  the player said so.
- The tool is generic and campaign-neutral (2026-11-17).
- A number from no 4e book is labelled a table rule or a reading in the tool's answers, the guide and
  `table-rules.md` (2026-11-17).
- The DM hears the quiet way: in the `pass` answer when it moved the time, in the digest when a hand
  did (awareness decision D1, 2026-11-17).
- Hidden from nobody: unlike offstage clocks, a player sees their own food and water.

## How it works

The names below are a proposal: the build may rename them. The behaviour is the brief.

### State

- **Per space**, on that space's DM Helper journal (flag `world.dmHelperFood`): counting on or off and
  why, since which day; water `free` or `scarce`; `heat`; `crew` (the gallon); `grazing`; a party water
  stock in gallons (barrels, casks); the animals counted and who feeds each; who was fed today and why.
- **Per person**, on the actor (flag `world.malusFood`), so a player's own window can read it: days in
  a row without food and without water, tests made and failed in this spell for each need, water left
  in their skins (in days), a half ration left over (Stone Soup), a test that waits. `sandbox.js`
  `makeCopy` and the sandbox reset drop the flag, as they do for lights.
- A pure engine file (`food-engine.js` in the Malus Narrator module, no Foundry in it) holds every rule
  below, so it is tested in the cloud. `food.js` beside it does the Foundry work and the strip.

### Switching it on and off (decision 2)

- Only the DM switches it: `> Do: DM Helper food {"op": "on", "why": "left Weissbruck by the forest
  road"}` and `{"op": "off", "why": "..."}`. Code never switches it by itself.
- Code reminds, once, where it matters: the `travel` answers (the plan and each Stage) say whether food
  is being counted and how to change it; the Arrival line says to switch it off where food is sold.
- A day covered some other way while it counts (supper at a coaching inn, a farmer's table): `food
  {"op": "fed", "who": "all", "why": "..."}`.
- Water: `food {"op": "water", "scarce": true, "why": "...", "heat"?: true, "crew"?: true}`; `{"op":
  "fill"}` when they reach water (every skin full again; `who` and `days` for a find that covers only
  some, as the Dwarf Bundle's Find Water does); `{"op": "stock", "water": 32}` for a barrel.
- Animals: each counted character's own mount (the system's mount link) is counted. Others by `food
  {"op": "animal", "who": "<actor>", "fed_by": "<PC>"}`. `{"op": "grazing", "on": false}` where
  nothing grows (underground, snow, at sea, a siege).

### Who is counted

- Each PC of the space whose player is at the table (the helper's own "is here" test). An away
  player's character is never counted: no food comes off, no test falls due, and a test that was
  waiting for them is dropped.
- Each employed hireling in the wage ledger, fed from their employer's sheet (decision 7).
- Counted animals, fed from their feeder's sheet when grazing is off.
- Nobody else: no other NPC is ever counted.

### The day

A day runs dawn to dawn, the 06:00 `pass` already uses for its due lines. At each dawn while it
counts, for the day just ended and for each counted person, in this order:

1. Fed today already (foraging, a bought meal)? Then nothing comes off.
2. The player said skip? Then a day without food.
3. Else one day's food comes off the sheet that feeds them. With Stone Soup one day's food covers two
   days.
4. Nothing to take: a day without food.

Water the same when it is scarce: half a gallon from their own skins, then from the party stock; a
gallon with `crew`; double with `heat`. Free water: everyone has drunk and every skin is full.

The first dawn after switching on is due only if it has counted for 12 hours or more (a reading).

What counts as food and water is a data file (`dm-kit/foundry/food-items.json`): item names and what
each is worth. To start: Rations (1 day each), Food, groceries/day (1 day), the Sea of Claws day's
rations of hard tack and of preserves (1 day each); Waterskin (1 gallon), Barrel of Fresh Water and
Barrel of Small Beer (32 gallons). The PC step reads the real item names off the compendia and the PCs'
sheets first (check 1). Something the story gave them goes on the sheet first, as with lights.

### The tests (decisions 5, 9, 10)

- Water: a test at the dawn that ends each day without water. Food: at the dawn that ends every second
  day in a row without food (every third with Stone Soup).
- Difficulty: Challenging (+0), then -10 for each test already made in this spell of that need, never
  past -30. Thirst and hunger each keep their own count (a reading).
- A PC's test opens on their player's screen by itself, the way a round-end test does. The player
  rolls it. While it waits the strip says so, the DM is told, and `pass` is refused across the next
  dawn until it is rolled. A hireling's or an animal's test is rolled by code in the open.
- Passed: nothing more. Failed, the first time in this spell: `thirst1` or `starvation1` goes on.
  Failed again: `thirst2` or `starvation2` goes on in place of the first, and 1d10 Wounds minus
  Toughness Bonus (at least 1, armour ignored) come off through the `> Damage:` engine, so 0 Wounds is
  handled by the book. Each later fail: the damage again.
- The DM gets one line, as for a round's end: `[Food and water, from the DM Helper: <PC> failed
  Endurance (-2 SL) on the second day without water: Thirst 2+ is on, 4 Wounds lost (7 left). Already
  done by code: don't apply any of it again.]`
- **A long `pass` stops at the first dawn a PC's test falls due** and says how much time is left to
  pass. A hand on the calendar cannot be stopped: for a jump of several days each need opens one test,
  at the difficulty and count the last day reached, and the line says how many were folded into it.
- While anyone goes without, the dawn `due` lines add: "<PC>: without food (day 3): no natural healing
  of Wounds, no Fatigue recovery (Core p. 181)". The helper lists; the DM applies, as now.

### How it ends (decision 11)

The dawn that ends a day in which they had the food and the water they needed: their effects come off,
every count goes back to nothing, and they get a line saying so. A day fed and then hungry again starts
from the beginning.

### Foraging and talents (decision 12)

- After the player's Outdoor Survival test: `food {"op": "forage", "kind": "forage" | "hunt" | "camp",
  "sl": 2}` answers how many the book feeds (1 + SL; 2 + 2 per SL; 1 + SL). The players say who eats;
  then `food {"op": "fed", "who": [...], "why": "..."}`. Found water: `water: true` on the same line.
- `food {"op": "status"}` and the `travel` answers name who has Fisherman, Hunter's Eye or Stone Soup
  and what the talent gives. The first two feed people only when the DM says there is water or game:
  then `fed`. Stone Soup needs no line.
- `food {"op": "skip", "who": "<PC>"}` (one day) and `{"op": "share", "from": "<PC>", "to": "<PC>",
  "days": 1}` (moves that much food between sheets) only after the player said so.

### What players see (decision 6)

- **The strip**, on every window while it counts, for that window's own PC: "Food 3 days · Water
  fine". Amber at one day left. Red when going without: "No food, day 2 · test at dawn". "Water fine"
  while water is free. Hidden while it does not count.
- **A private line each dawn** to each player: what their character ate and drank, what is left, and
  any test now waiting. A machine line: it makes no DM turn.
- **`/food`** in the chat shows the same at any time, to that player alone.
- The DM sees everyone: one Food line in `status`, and `food {"op": "status"}` in full.

### Fair warning (decision 13)

`travel {stages, days}` adds, for the days given: what each traveller carries against what they need,
hirelings and animals counted, and who falls short by how much, then "Let the world say it before they
set out." The DM says it through the world (the innkeeper names the road's length, the stable hand asks
about feed). Whether to buy more is the players'.

### What the DM is told to do (guide)

A new section in `dm-kit/CLAUDE.md`, "Food and water": when to switch it on and off; that code eats,
tests and applies, and the DM never applies any of it again; the player's words for skip and share;
Rule Zero for the telling (the rule's effect in one `> ` line, the world's side in words, and what it
looks like on the character is the player's to say); the table rules by name; fair warning before a
journey. `procedures/travel.md` loses "The helper keeps no ration count". `table-rules.md` gains the
table rules and readings (decisions 8, 9, 11, the dawn-to-dawn day), so the rules clerk knows them.

## Out of scope (do not build)

- Spoiled food and the Galloping Trots from poor food. The DM's call.
- Coin for food and lodging in town, and the cost of living.
- Cold and heat Exposure, though the system ships those effects too. A later build if Dustin asks.
- A ship's stores, crew and Morale (Sea of Claws). Only the crew's gallon is kept as a switch.
- Ammunition.
- Any NPC other than hirelings and counted animals.
- A meter of how hungry someone is between tests. The book has none.
- Any change to a sheet's Encumbrance: food items already carry theirs.

## What it touches

- `dm-kit/foundry/dm-helper.js`: the `food` action; `runDays`, `pass` (settle before the clock moves,
  stop at a dawn with a PC's test due), `tick`, `status`, the `due` lines, `travel`.
- `dm-kit/voice/foundry-module/malus-narrator/`: new `food-engine.js` and `food.js`, loaded by
  `narrator.js`; the chat command route for `/food`.
- `dm-kit/foundry/food-items.json` (new), and its line in `tools/deploy-map.json` if it is deployed.
- `dm-kit/hand/do.json`: the `food` ops a line may run (on, off, water, fill, stock, fed, forage, skip,
  share, animal, grazing).
- `dm-kit/foundry/sandbox.js`: `makeCopy` and reset drop the flag; the sandbox's stocked start.
- `dm-kit/sandbox/check.json`, `test-card.json`, `tests.md`. `SANDBOX.md` is at its 8 KB limit: leave it.
- `dm-kit/CLAUDE.md`, `dm-kit/procedures/travel.md`, `dm-kit/table-rules.md`.
- `tools/test/`: the engine's tests. `dm-kit/build-test/food/`: the PC step's script.
- It shares `dm-helper.js` and `dm-kit/CLAUDE.md` with other builds: one at a time (the build queue).

## How to check it worked

In the cloud, before the push: `node --test tools/test/*.test.mjs` with new tests for `food-engine.js`
(the day, the test days, the difficulty and its cap, first and later fails, Stone Soup, the ending,
water by the half gallon, heat, crew, hirelings and animals, an away PC, the folded test after a jump),
the sandbox check's rule that every `food` op is fired or named in `notFired`, the panel unit tests,
`node --check` on each changed script and a parse of each changed JSON file.

The PC step (`docs/agents/pc-step.md`), all of it in the sandbox on the PCs' copies, after a world
backup, with forced dice where a roll decides (`node dm-kit/build-test/food/test-food.mjs`):

1. **Probe.** The real names of the food and water items in the Core and Sea of Claws compendia and on
   the three PCs' sheets; that the four system effects exist and go on and off by code; whether the
   system's own damage script or the `> Damage:` engine is used. A wrong name in `food-items.json` is
   fixed in the cloud first.
2. Counting off: `pass` three days. Nothing is eaten, no line, no strip.
3. Counting on: `pass` one day. One day's food is off each copy's sheet, each player has their private
   line, the `pass` answer names it.
4. `skip`: that copy keeps its food and has a day without.
5. No food: the second dawn opens an Endurance test at Challenging; a forced fail puts Starvation 1 on
   (S and T down 10 on the sheet). The fourth dawn's test is Difficult (-10); a forced fail puts
   Starvation 2 on in place of 1 and takes 1d10 minus Toughness Bonus Wounds, at least 1.
6. A copy given Stone Soup: one ration lasts two days; the test falls on the third day.
7. Water free: nothing. Water scarce: a waterskin lasts two days; then a test each day; Thirst 1, then
   Thirst 2+ and damage. `heat` doubles what is drunk; `crew` makes it a gallon.
8. The fifth test in a row is Very Hard (-30), and so is the sixth.
9. A `pass` of several days stops at the dawn a PC's test falls due and says so; a second `pass` is
   refused until it is rolled. A hireling's test is rolled by code in the open.
10. One day fed: the effects are off, the counts are back to nothing, the line says so.
11. `forage` with +1 SL answers two fed; `fed` for two copies: nothing comes off their sheets at the
    next dawn.
12. A hireling eats from the employer's sheet. A horse eats with grazing off and not with it on.
13. `travel {stages: 2, days: 5}` names who is short and by how much.
14. A hand on the calendar: one day gives the same lines in the digest; a jump of four days opens one
    folded test.
15. An away player's copy is not counted.
16. The dawn `due` lines name the no-healing rule for someone going without.
17. The strip and `/food` from a player's own login (needs a player; else "try at the table").
18. Nothing reached the campaign: the campaign PCs' sheets and flags are the same before and after; a
    sandbox reset clears every flag; the "Sandbox check" macro is green with its new lines.

Then Dustin's own ask, at the table: a new line on the Sandbox test card, "Go hungry" ("We go three
days without food or water"), so he and the players can play thirst and starvation through.

## Readings told to Dustin, not asked

- An away player's character is never counted, and a long `pass` stops at the first dawn a PC's test is
  due (both told with round 2, 2026-11-27; he did not object).
- A day runs dawn to dawn, and the first dawn after switching on is due only after 12 hours of counting.
- Thirst and hunger each keep their own -10 count.
- Both at once stack as the system has them: Thirst 2+ and Starvation 2 together are -20.
- Hirelings and animals are tested by the same rule, rolled by code.
- A hand's jump of several days folds its tests into one for each need.
