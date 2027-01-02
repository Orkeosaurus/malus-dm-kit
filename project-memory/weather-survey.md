---
name: weather-survey
description: "Weather: research done 1-1, seven questions asked, nothing built; key facts"
metadata:
  type: project
---

Dustin 2027-01-02 (1-1 about 10:16 PM ET): "research weather". Full notes with numbers and pages: repo `project-files/research/weather.md`
(safe for a player to read). Short reading copy: Claude Doc https://claude.ai/artifact/EskHYSAp5buhtcd5TahsJN. Ran on Opus 5.6, not Fable.

**State:** seven questions asked in the thread 1-1, each with a recommended answer; HIS ANSWERS ARE NOT IN. Nothing built, no brief, no issue.
Once he answers: a brief, a spec issue, two builds at the END of the queue: (1) one weather, (2) weather that counts.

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
