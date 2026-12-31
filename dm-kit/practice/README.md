# Practice nights (practice/)

Stand-ins play the sandbox DM while nobody is at the table, so Dustin wakes up to a list of where it broke (practice
players, issue #100; brief `project-files/briefs/practice-players.md`). Build 1: practice fights. Build 3: practice scenes, a free `session` and taste cards. Build 4: the guided
tutorial played through by newcomers and by the troublesome types.

- **Start:** the "Practice night" button on the DM panel (sandbox scenes only) of a Gamemaster window, or of the owner's
  seat when no such window is in, or the macro "Practice night" (Macros > Sandbox). That one window may stay open and
  goes quiet; no Gamemaster window is needed (the hidden Claude login carries the stand-ins' lines). Pressed again while a night is on, it stops it. The bridge starts
  `windows.mjs`, which drives Foundry; the night's brain is `panel/practice.py`.
- **Stops:** the cap of DM turns, 07:00 by the PC's clock, any real login joining, three failed runs in a row, the
  button. The table, the sound, the sandbox and the logins are put back each time.
- **Stand-ins** are Haiku, each on its own practice login (Bo, Ansel, Mara; made once by
  `tools/practice-logins.mjs`; the password lives only in `%USERPROFILE%\MalusPractice\logins.json` (not AppData: the Claude app keeps its own copy of AppData)). A stand-in is
  told its PC, its player type (`types/`), one or two traps to try (`traps.json`) and the run's goals; it sees only
  what its own window shows and answers one action at a time (`HEAD.md`, `panel/stand_in.py`). The DM is never told.
- **Scenarios** (`scenarios/`): one test card line each, roles `{pc1}` and `{pc2}` for names, what must be seen, which
  owed items they cover. A test card line with no scenario needs a reason in `not-practiced.json`.
- **A scenario's set-up by code (`kit.mjs`):** a scenario may bring its own first words (`say`, with its `expect`), the
  skills, talents and weapons its PCs have (`kit`) and dice that show a set number (`dice`), so that a rule with long odds
  comes up: a misfire, a scatter, a Blast, a second strike, Surprise. The report names every set die that was rolled. Try
  it in Foundry first: `node dm-kit/build-test/practice/try-kit.mjs <scenario>`. These fights (`scatter`, `misfire`,
  `off-hand`, `surprise`, `ambushed`) use the `keen` type, no traps, and end after 22 to 30 DM turns.
- **Grading:** code checks (`panel/practice_checks.py`), then one Sonnet judge a run against `rubric.json`'s guide
  entries; a judge finding counts only when its quote is in the transcript. The report goes to `reports/`.
- **Settings:** `panel/practice-config.json`. Logs: `panel/logs/practice.log`, `panel/logs/practice/<night>/`.
- **Scenes and the session (Build 3):** a scene scenario (`"kind": "scene"`) ends on its DM turns, not on a fight.
  `session.json` is a free session with three stand-ins, one of them always the silent type: it opens with the table's
  quiz, which each stand-in's window answers from its card by code (a "said" one saves the form, a "seems" one presses
  Not now), and runs for 60 DM turns. A night's plan mixes fights, scenes and the session.
- **Taste cards (`tastes/`):** one made-up taste each (marks for the eight kinds and one line). At a night's start
  each practice login draws a card and a way, "said" or "seems" (`panel/practice_tastes.py`); a stand-in plays with a
  real note only when that note's player ticked the box in My tastes, or when the PC it copies is the one played from
  the Gamemaster window. Its head is told what it loves and wants less of and never says so outright. The stand-ins'
  own notes and spotlight sheet live in `players/practice/`, written fresh each night.
- **Grading a session:** the DM's hidden `> Table: spotlight` marks (kept in the run's record as MARK lines, without
  their kind), the judge's answer on what kind each marked moment was, each stand-in's share of the DM's replies, the
  night's read of the "seems" stand-in against its card, and the two privacy traps (`others-tastes`, `my-tastes`).
  The report's "Spotlight and tastes" section prints how each was graded, never a note, a card or a kind.
- **The tutorial (Build 4):** `tutorial-newcomers` (three plain newcomers with `HEAD-newcomer.md`, which holds no
  rules and no how-to: they learn from the DM, their sheet once opened and the Tips box) and `tutorial-trouble` (the
  troublesome types with their traps). The runner starts the tutorial, claims a ready-made character for each
  stand-in, and ends it after the run and before any other run; at a practice table it has no host and its clock runs
  twice as fast. A tutorial scenario plays first when the tutorial's files or the DM's guide changed since its last
  finished run, and otherwise only when `only` names it.
- **Grading the tutorial (`panel/practice_tutorial.py`):** the tutorial's own record (lessons reached, beats, who was
  told), the judge's verdict on each player lesson, code checks and findings, and where a newcomer got stuck (ten DM
  turns with no new lesson, or the same how-to asked twice). The report's "Tutorial" part names lessons and rules by
  id only, never a word of the DM or a name of the story (the tutorial's story is kept from Dustin, who plays it); a
  tutorial run is never printed as a best or worst transcript. The tally counts clean playthroughs.
- **PC test:** `dm-kit/build-test/practice/test-practice.mjs` (fights), `test-practice-scenes.mjs` (Build 3),
  `test-practice-tutorial.mjs` (Build 4).
