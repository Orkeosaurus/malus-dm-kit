---
name: weather-survey
description: "Weather: research done 1-1, seven questions asked, nothing built; key facts"
metadata:
  type: project
---

Dustin 2027-01-02 (1-1 about 10:16 PM ET): "research weather". Full notes with numbers and pages: repo `project-files/research/weather.md`
(safe for a player to read). Short reading copy: Claude Doc https://claude.ai/artifact/EskHYSAp5buhtcd5TahsJN. Ran on Opus 5.6, not Fable.

**State:** Dustin 1-1 10:25 PM ET "recc" to all seven (don't re-ask). Brief READY: `project-files/briefs/weather.md`, spec #216,
two builds at the END of the queue after #206's. Nothing built. The brief's "small calls" were told to him with it; his word changes any of them.

**His answers:** two builds at the END of the queue: (1) one weather, (2) weather that counts. Simple Weather switched off, not removed. Drawn each
dawn, once a Stage on a played journey. North and south: Middenland, Hochland, Ostermark +10; Nordland, Ostland +20; Kislev, Norsca +30; Averland,
Wissenland -10; Border Princes -20; Tilea, Estalia -30; the rest 0. Fights, never both books: Rain shots -10; Downpour shots -20, physical tests
and blows -10; Blizzard no shooting, blows -20; Snow nothing unless the DM calls it deep (-30). A cloak counts as a coat in rain and downpour, not
in snow or blizzard; each player told once before a cold or wet journey what they lack. Tomorrow's sky: one Outdoor Survival test a day, +0, true.

**Worth knowing:**
- The game has TWO land weathers that do not know each other: the Simple Weather module's public card at dawn (°F, one mild forest for the whole
  world, not from a book) and the Stage's draw on Enemy in Shadows' season table (`travel {stage}` in dm-helper.js).
- Enemy in Shadows has the only land weather table in the owned books, by Stage of a journey. No land wind, fog or temperature rule, no weather
  for a day in town, and it names no provinces for its north and south shift.
- By code today: the sea (all of it), river and air wind, the Drive test. By hand on land: every penalty, Exposure, picture and sound.
- On 1-1 no PC owned a coat or a tent (Miri has a cloak and a blanket). Endurance 35, three winter Stages: 94% fail at least once without
  both, 26% with both.

**Slip found, NOT mended, no issue filed:** at sea the code puts someone the cold brings to 0 Wounds Prone; Core p. 181 says Unconscious
(`sail.js`, `exposed()`); a sealskin's +1 SL is not counted there either. Meant for build 2.

Related: [[economics-survey]] (foul weather raises food prices, #215), [[build-queue]]
