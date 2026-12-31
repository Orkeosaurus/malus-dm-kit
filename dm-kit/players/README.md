# What each player enjoys (players/)

One short note per player at the table (issue #77, brief `project-files/briefs/player-tastes.md`): which kinds of
play they enjoy, about the person, never the character, so it outlives a dead PC and a new campaign. The sandbox and
the campaign share these notes.

A note's player may tick "Let the practice players play with my tastes" in My tastes (off until they do; issue #100
Build 3). Only then is the note copied, into `practice/`, for a practice night's stand-in; the box's own words say
that Dustin reads how those nights played.

- **Code writes every part** (`panel/tastes.py`): the player's own quiz (`> Table: quiz`, `/quiz`, or `/tastes` at any
  time), their corrections, what they said outright at the table, and the table hand's reading of each finished
  night. The DM never edits these files; stars and wishes still go in the campaign log as before.
- **"Said"** is the player's own marks and words, and wins. **"Seems"** is a guess read from play, never told to
  anyone as fact. Only what a player seemed to enjoy is read; a dislike comes only from the player.
- **Who sees a note:** the DM, and that player their own (their "My tastes" window). Never read out, never shown to
  another player, never put in a journal, a handout, a recap or a chat message. A build thread may open one when a
  fault needs it, and never quotes one in a thread, brief, issue or project memory.
- A limit (a line or a veil) is never kept here: it is sent by private whisper and recorded with no name.
- The file's last line is the data code reads back; don't edit it by hand.
- **The notes and the spotlight sheets stay on the host's PC** (session zero says so to the players): `.gitignore` and
  `tools/check-commit.sh` keep them out of the repo, where only this README and `_template.md` live. A copy before a
  build touches the folder: `node dm-kit/build-test/player-notes/keep-notes.mjs aside` (`back` puts missing ones back).

Shape: `_template.md`. Settings: `panel/tastes-config.json` (the kinds of play, the quiz's wait, how many lines a
night before a player is read, how many nights a "Seems" line lasts unseen). Log: `panel/logs/tastes.log` (never a
note's text).

**Spotlight moments** (issue #100 Build 2, `panel/spotlight.py`): `spotlight-campaign.json` and
`spotlight-tutorial.json` here are code's sheets of who was planned which kind of moment tonight, who had theirs, and
what each had last. Private exactly as the notes are: they go in the DM's prompts only, never in `/state` or a chat message, and a log line holds counts only. A practice night's sheet is kept in `practice/`. Settings: `spotlight`, `remind_minutes`,
`again_minutes`, `quiet_share` and `quiet_window` in `panel/tastes-config.json`.
