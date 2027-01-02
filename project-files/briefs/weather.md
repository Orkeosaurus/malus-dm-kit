# Brief: one weather, and weather that counts

Status: **READY.** Dustin took every recommended answer of round 1 on 2027-01-01 10:25 PM ET ("recc"). Don't re-ask.
Two builds, each with its own PC test. They go at the END of the queue, after #206's two. Build 2 starts when Build 1 is on main.
Design thread: "Research weather in the Old World" (on Opus 5.6, not Fable). Checked against main on 2027-01-01.
Spec issue: #216. The facts and pages: `project-files/research/weather.md`. EiS = Enemy in Shadows, its "Travel" journal.

## Goal

The party is under one sky. Code draws it from the book's own table, and the players' card, the DM, the driver's Test, the map's picture and its sound all follow it. Then the sky
counts by itself: out of doors on shots and tests, and on the road on whoever has no coat or tent. Generic: any campaign, any place.

## Decisions (round 1)

1. **Two builds,** one weather first, at the end of the queue.
2. **Simple Weather is switched off, not removed.** Only the book's table speaks.
3. **Drawn each dawn; on a played journey once a Stage** (EiS), and it holds for that Stage's days.
4. **North and south,** added to the d100: Middenland, Hochland, Ostermark +10; Nordland, Ostland +20; Kislev, Norsca +30; Averland, Wissenland -10; the Border Princes -20; Tilea, Estalia
   -30; everywhere else 0. (EiS says only "between 10 and 30"; the list is ours.)
5. **In a fight, never both books.** Rain: shots -10. Downpour: shots -20, physical tests and blows -10. Blizzard: no shooting, blows -20. Snow: nothing, unless the DM calls it deep (-30 to
   attack or dodge, Core p. 161).
6. **A cloak counts as a coat in rain and downpour, not in snow or blizzard.** Before a journey in a wet or cold season code tells each player once what they lack.
7. **A player may read tomorrow's sky:** one Outdoor Survival test a day, Challenging (+0), and the answer is true.

**Small calls made in writing this up** (told to him with the brief; his "ok" 2027-01-01 10:35 PM ET):
- A Stage that begins on a new day takes that day's weather, which came off the very same table; a second Stage begun on the same day draws anew. So a sky somebody has read stays true.
- A failed look at the sky tells the player they cannot say. It never gives a wrong answer.
- Weather the DM sets for the story lasts to the next dawn. A map whose weather the DM set by hand keeps it until the DM gives it back.
- Passengers inside a covered coach, and anyone who slept at an inn, count as sheltered; the driver does not.

## Build 1: one weather

**The sky** is kept for each space on its DM Helper journal (flag `world.dmHelperSky`, so the sandbox has its own and a reset puts it back): today's result with its die, season, shift and
where it holds from and to; tomorrow's die; the province; who has read it; the last ten days.

- **New files:** `weather-engine.js` (pure: shift, result, lines, days), `weather.js` (`globalThis.MalusWeather`), and `dm-kit/foundry/weather.json`: each province's shift, the towns with their province
  (EiS's and Core's own words), and for each of the six results the DM's line, the players' line and the map's picture. `WEATHER` in `dm-helper.js` moves there.
- **The odds are read from the world's own tables** as `travel {stage}` does now (`Weather Table - <Season>`), never copied. No table or no season: it says so and draws nothing.
- **At dawn** (06:00), by `pass` and by `tick`, as the mail does: today takes yesterday's "tomorrow" die, and a new die is thrown for tomorrow. The die is kept, not the result, so a party that crossed into
  Nordland gets Nordland's weather; once somebody has read it, the result stands. Several days in one pass: the DM gets them in one line, the players a card for the last day only.
- **The players' card** at each dawn and each new Stage: the sky in words and its one rule, no degrees. None while the party is underground or at sea. Held during a date switch (`space.js`), as Simple Weather's was.
- **A Stage** (`travel {stage, of, days?}`): as in the small calls above. The plan's days per Stage are kept with the journey; not given, the Stage holds one day and the answer says so. A player's own die
  (`roll`) still counts, unless the day's sky was read. `shift` by hand still wins over the province.
- **The province** is that of the nearest listed town to where the travel maps have the party, within 60 miles (ours); else the last one the DM named; else 0, and the DM is asked once. A split party: the largest group's.

**The DM's calls:**

    weather {op: "now"}        weather {op: "set", sky: "Rain", why}        weather {op: "here", province}
    weather {op: "read", who}  the Outdoor Survival test, owed in their own window; once a day for each PC; the answer goes to that player and the DM

`set` and `here` also as `> Do:` lines (`do_lines.py` holds `weather` a look-up today: these two ops come out of that). DM Tools `weather` answers with the same sky.

**On the DM's turn:** one line, as the voyage has (`watch.js` `seaLines`, `bridge_prompt.py` `_sea_block`), only when it changed: "The sky: Rain since dawn (Stage 2 of 3). 75 ft sight, shots -10." Also in `status`. At sea the
voyage's line stands in its place, and the land's card, picture and line are still until they are ashore.

**The map.** On the active outdoor map (`mapKind` "outdoor") the picture follows the sky through DM Tools `fx`: Rain `rain`, Downpour `thunderstorm`, Snow `snow`, Blizzard `blizzard`, Fair and Dry off. It is set when the sky
changes and when a map is opened without `weather`. A preset by hand (`fx`, `open {weather}`, an adventure's own map) is marked as the DM's and left alone until `fx {preset: "day"}`; the answer says when the two differ. The sound needs no
change: `beds.js` follows the same scene flag.

**Simple Weather goes off** by a script on the hidden login (`switch-simple-weather.mjs --off`, `--on` puts it back), since a module switch is no world change file; it reloads the windows, so only with no player in. Its
handling in `space.js` stays, and does nothing while the module is off. Calendaria's own weather stays off.

**The DM's guide:** a new part `guide/helper/weather.md` (comes with the call), `guide/tools/weather-fx.md` cut to the picture, `guide/helper/journeys.md` and `procedures/travel.md` step "Weather" ("Set DM Tools `fx`" and "say its one
rule" go). One line at most in the guide itself.

## Build 2: weather that counts

**Out of doors, on a test.** One place: `panel.js`'s set-up of every test, right after `MalusSail.onDeck`, calls `MalusWeather.outdoors(...)`. It counts for anyone standing on the active outdoor map, PC or NPC, and not for anyone under way at
sea. It adds its number to the modifier and to `malusMinus`, so the book's -30 limit holds (`limits.js`), and the card says "Rain -10".

| Sky | Shots | Blows | Dodge and other physical tests |
| --- | --- | --- | --- |
| Rain | -10 | | |
| Downpour | -20 | -10 | -10 |
| Blizzard | refused before the dice | -20, to attack | |
| Deep snow (the DM's word) | | -30, to attack | -30 to dodge |
| Fog (the DM's word) | -20 (Core p. 161) | | |

- Physical: tests on Weapon Skill, Strength, Toughness, Agility and Dexterity (ours; the book gives no list). A shot has its own number, never both. Endurance that code itself asks for carries its own difficulty.
- `weather {op: "set", more: "deep snow" | "fog" | "none"}` lays the DM's word on top of the day's sky, to the next dawn. Fog and rain on one shot: the higher, never both (ours, by decision 5).
- **The DM's own number wins.** A line whose words name the weather with a modifier is left alone, and "under cover" on a line takes the weather off that test. The DM's line then ends "code counts it".
- A Blizzard refuses every ranged weapon, thrown ones too. Spells are left to the DM, who has the sight distance.
- `travel {pace: "trot" | "canter"}` is refused in Snow and Blizzard (EiS). In a fight, moving is not changed (decision 5).

**On the road.** At a Stage's start in Snow or Blizzard each PC along gets the Endurance test, +20 or +0, or Fatigued. At its end:

    travel {stage: 2, end: true, night: "inn" | "camp" | "open", woodcraft?: true, sheltered?: ["<name>"], outside?: ["<name>"]}

- **Coat** is read off the sheet: Coat or Sealskin, and a Cloak in rain and downpour. **Shelter:** `inn` is enough for all; `camp` counts the party's tents by the people they sleep (four, two or eight, Core p. 309); too few, and it asks who lay
  outside. The names are read off the real compendia in the PC step.
- **Who tests** (EiS): Rain or Snow, whoever lacks coat or shelter, Challenging (+0); Downpour or Blizzard, everyone, +0, -10 lacking one, -20 lacking both. `woodcraft: true` (the Endeavour passed): nobody. A Sealskin gives +1 SL. Each test is owed in its
  player's own window.
- The next Stage and the Arrival are refused, once, while a bad Stage's end has not been told.
- Others along (hirelings, NPCs) test only if the DM names them in `also`; their dice are code's.

**What the cold does** (Core p. 181) goes into one new part, `exposure.js`, which `sail.js` uses too: one count of failures for each person, on land and at sea, the effects on the sheet as the sea puts them now.
- **The slip:** someone the cold brings to 0 Wounds gets Unconscious, not Prone. Heat stays as it is. A Sealskin's +1 SL counts at sea too.
- **Warm again:** `inn`, a night passed with a good rest under a roof, or `weather {op: "warm", who}` takes the effects off. Wounds stay lost.
- **The cold on arrival:** in Winter or Spring, whoever failed on this journey has the Common Cold (the EiS item) when the last Stage's end is told, broken out at once, through `MalusSick`.
- A freezing night outside a journey is the DM's call: `weather {op: "exposure", who, hours}`, a test every 4 hours, 2 if extreme.

**Before they set out,** with `travel {stages}`, when the chance of Rain or worse is 40% or more (the season and the province; ours): a note in each player's own window, once a journey, with what they lack: "You have no coat, and nobody has a
tent." Facts only, never what to do about it. The DM sees the same.

## Out of scope

Degrees, wind and fog rolled on land, climates of far countries, storm damage (no owned book has rules for them). Sight on the map cut short by rain or snow: the line gives the feet, the DM holds to them. Bare gunpowder and bolting animals: the line
reminds, the DM rules. The Events table's Foul and Glorious Weather (Core p. 193): food prices are #215's `market` marks, a different thing from the day's sky; the rest stays by hand. Magic that turns on the weather (Winds of Magic). Any change to
the weather at sea, the river's wind or the air's.

## What it touches

- **Shared, one build at a time:** `dm-helper.js` (`weather`, `travel`, `pass`, `tick`, `status`), a row of `dm-kit/CLAUDE.md`, `do.json`, `do_lines.py`; Build 1 also `scene-maker.js` (`open`); Build 2 also `panel.js` (one call).
- Build 1: new `weather.js`, `weather-engine.js`, `dm-kit/foundry/weather.json`; `foundry-macros/dm-tools.js` (`weather`, `fx`), `watch.js`, `bridge_prompt.py`, `space.js` (its card held in a jump), `sandbox.js` (the reset), `narrator.js`, `tools/deploy-map.json`,
  `guide/parts.json`, the guide parts named above, `dm-kit/sandbox/check.json`, `chat-kind.js` (the card never wakes the DM), a new "Weather" rule in both `table-rules.md` files (there is none today).
- Build 2: `weather.js`, `weather-engine.js`, new `exposure.js`, `sail.js` (`exposed`, `warmed`), `fight-odds.js` (`shotBlocked`), the same guide parts and the same rule.
- Rule Zero: code never rolls a PC's test, and never says what a PC feels about the weather.

## How to check it worked

Cloud, Build 1: every season's table at both ends with each shift; a party that changes province overnight; a read sky that then stands; a failed look; five days in one pass; a Stage on a new day, a second on the same day, one of three days; no season; two
spaces apart; a date switch posts nothing; at sea and underground no card; a picture by hand left alone.
Cloud, Build 2: each cell of the table for a PC and an NPC; the -30 limit with rain and range together; the DM's own number left alone; "under cover"; indoors nothing; tents for four with five people; each sky with both, one and neither; Woodcraft; Sealskin; the third
failure at 1 Wound; a failure at sea, then one on land, counted as two; the cold on arrival in spring and not in summer.

PC, sandbox, Build 1 (the sound switch off, as always):
1. Simple Weather off; `pass` to the next dawn: one card in a player's window, in words. The sky, the DM's line, the map's picture and the flag the sound follows all say the same.
2. `travel {stage}` by cart on a die set to Downpour: the card, the driver's Test and the picture agree. A forest map opened then shows the storm by itself.
3. A throwaway player reads the sky and passes; `pass` a day: it is what they were told.
4. Over to the campaign and back: each has its own sky, and no card was posted.
5. One real DM turn: the DM opens a scene in that weather without rolling or naming another.

PC, sandbox, Build 2:
1. A bow shot, a sword blow and a Dodge in a Downpour, by a PC and by an NPC: -20, -10, -10 on the cards. Indoors: nothing. In a Blizzard the bow is refused.
2. A two-Stage journey in snow with a coat on one PC and a tent for four: who is asked, at what; a failure is on the sheet; the inn takes it off; the cold breaks out on arrival.
3. Someone at 1 Wound fails a third time: Unconscious. The same at sea.
4. One real DM turn in a rainy fight: the DM adds no -10 of their own.

**Watch list** (a real table): is a card each dawn too much on a long rest; does the DM count the weather twice; is a winter road so hard that nobody travels (then the DM's `set` and an inn a night are the ways out); does the picture slow a weak computer.
