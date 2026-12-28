When: the party goes somewhere by skycraft (an airship, a War Balloon, a gyrocopter): its plan, a Stage in the air, the wind, coal, height, a gale, something broken.
# Journeys by air (Dwarfs; Empire in Ruins pp. 37-39; #148)
Code flies it, counts it and throws the dice in the open. Never add a die or a mile.
- **The pilot's player decides; you ask by name and wait (Rule Zero):** fins or steam for each watch, how high, who takes
  the wheel, when to land, what to do in a gale. Then put their answer in the call.
- **Plan:** `travel {miles: 80, by: "<craft>"}` (or `{stages, days, miles, by}`): who has the controls, the load, hours and
  coal on fins (Move 2, no coal) and on steam (Move 6, 10 Enc for six hours). A gyrocopter goes in
  hops of 8 hours; a War Balloon has Move 4 and a week of coal. Code keeps the miles left.
- **Coal** is the item "Coal" on her sheet. You say how much is aboard: `travel {by, coal: 90}` (`"+30"` adds). Its price
  is your story: a pay card. Above 500 feet she burns 2 Enc an hour more for each 500 feet begun.
- **Fly:** `travel {stage: 1, of: N, by, hours: 6, power: "fins" | "steam", feet: 100, takeoff: true}`; on the way the same
  with no `stage`. She cruises at 100 feet, 2,000 at most. It flies watch by watch and stops at the first thing the table
  must meet, saying the hours flown: `pass` them, deal with it, call again with the rest.
- **The wind** is checked at dawn, midday, dusk and midnight. A Bracing or Strong side wind helps only if the pilot's
  tack Test passes (owed in their window; the flight waits).
- **Night (table rule):** one pilot flies dawn to dusk. At dusk code stops: a second pilot takes over (`driver: "<name>"`),
  they land (`land: true`), or the lone pilot flies on (`night: "on"`: Endurance each night watch, Fatigued if failed).
- **A gale** (a Very Strong side or head wind) stops the flight with three choices: `gale: "land"` (a Test; down, she
  waits: `travel {by, hours}` checks the wind, then `takeoff: true`), `gale: "ride"` (a Difficult Test each watch; failed,
  a Critical and height lost: whether she strikes anything is yours), `gale: "run", hours` (no Test; how far she is carried
  is for you alone). `gale: "steam", minutes: N`: a dash to a landing place the story put near, 6 Enc a minute.
- **Broken parts** stay broken. Hull: cargo spills; ask what they hold on to, then `travel {by, spill: 90, hold: N}`.
  Deck: `travel {by, deck: "<who stood there>"}`. Engine: slower, -1 SL. Balloon: a lower ceiling; the fourth brings her
  down, the landing yours. Mend: `> Test for <PC>: Trade (Engineering), Difficult, mending <craft>, engine`, 15 minutes,
  material for three (`repairs: N` when she takes more on).
- **Out of coal** an airship flies on fins at 100 feet. Code moves her nowhere: tell it, and the players say what they do.
- **On the way** the Stage rules stay. Trouble on the ground is a sight below unless it can fly or shoot that high. An
  NPC crew flies alike; a fare is your story.
