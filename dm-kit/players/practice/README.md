# Practice notes (players/practice/)

The practice logins' own taste notes (practice players, issue #100; brief `project-files/briefs/practice-players.md`,
sections 9 and 10). Written fresh at each practice night's start (Build 3,
`panel/practice_tastes.py`, `bridge.py` class `PracticeTastes`): one note per practice login, empty until its quiz or
the run's read fills it, or a copy of a real player's note. A real note is copied here only when its player ticked
"Let the practice players play with my tastes" in My tastes, or when the PC the stand-in copies is the one played from
the Gamemaster window. `spotlight-tutorial.json` is the practice table's spotlight sheet, cleared for each session run.

- A practice login (user flag `world.practice`) never has a file in `players/`, and the night's read of a real night
  skips its lines (`panel/tastes.py` `night_items(skip=...)`, `bridge.py` refuses its `/tastes` saves outside a night; in a night they land here).
- These notes are graded by practice and never read into a real one.
