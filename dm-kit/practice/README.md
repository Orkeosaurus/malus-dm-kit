# Practice nights (practice/)

Stand-ins play the sandbox DM while nobody is at the table, so Dustin wakes up to a list of where it broke (practice
players, issue #100; brief `project-files/briefs/practice-players.md`). Build 1: practice fights.

- **Start:** the "Practice night" button on the Gamemaster window's panel (sandbox scenes only), or the macro
  "Practice night" (Macros > Sandbox). Pressed again while a night is on, it stops it. The bridge starts
  `windows.mjs`, which drives Foundry; the night's brain is `panel/practice.py`.
- **Stops:** the cap of DM turns, 07:00 by the PC's clock, any real login joining, three failed runs in a row, the
  button. The table, the sound, the sandbox and the logins are put back each time.
- **Stand-ins** are Haiku, each on its own practice login (Bo, Ansel, Mara; made once by
  `tools/practice-logins.mjs`; the password lives only in `%USERPROFILE%\MalusPractice\logins.json` (not AppData: the Claude app keeps its own copy of AppData)). A stand-in is
  told its PC, its player type (`types/`), one or two traps to try (`traps.json`) and the run's goals; it sees only
  what its own window shows and answers one action at a time (`HEAD.md`, `panel/stand_in.py`). The DM is never told.
- **Scenarios** (`scenarios/`): one test card line each, roles `{pc1}` and `{pc2}` for names, what must be seen, which
  owed items they cover. A test card line with no scenario needs a reason in `not-practiced.json`.
- **Grading:** code checks (`panel/practice_checks.py`), then one Sonnet judge a run against `rubric.json`'s guide
  entries; a judge finding counts only when its quote is in the transcript. The report goes to `reports/`.
- **Settings:** `panel/practice-config.json`. Logs: `panel/logs/practice.log`, `panel/logs/practice/<night>/`.
- **PC test:** `dm-kit/build-test/practice/test-practice.mjs`.
