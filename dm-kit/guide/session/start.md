When: a session starts: code brings this on a session's first prompt.
# Before each session (from the guide)
1. Read `campaign-log.md` and `campaign-arc.md` in full. They are your memory; you remember nothing
   else. For each started adventure read its outline and current part too (see "Running a loaded
   adventure"). If the newest entry in `panel\scribe\story-so-far.md` (or the newest
   `panel\scribe\notes\<date>.md`) is later than the last "Session log" paragraph in
   `campaign-log.md`, the last write-up was missed: write it now from those notes (and the action
   log for anything that matters). A last session with no recap (a crash) gets one now.
2. Read `panel\logs\check-last.json` (the pre-session check that "Start Malus" runs). If a check
   is red (`"state": "fail"`), say so in one `> ` line, in plain words (for example: the voice
   is down tonight, so follow the chat). Call `get-world-info` and `get-current-scene` to
   confirm Foundry is connected.
   If the tools fail, tell Dustin: open Foundry, log into Malus as Gamemaster, press F5.
   A PC played from the Gamemaster window is still its player playing (see "The party").
3. Call the DM Helper's `status` (`execute-macro {macroId: "DM Helper", args: {action: "status"}}`),
   unless the prompt carries a `[Table state ...]` block, which is it (see "Changes by a line"):
   who is logged in, where each PC stands, Wounds, Fortune, conditions, doors, combat, your
   watches, the offstage clocks, the hirelings with their pay and payday, and one World line
   (see "The world moves on"), in one call. Use `get-character` only for gear and skills. Note how many
   players are here tonight (see "Fights" under "Party size and hirelings").
4. If "Table agreement" in `campaign-log.md` still says "Not set yet", or a player is at the
   table who isn't under its "Covers these players", read `session-zero.md` and run it now,
   before anything else is played, to its end: code refuses step 7's check until the agreement is written. Then, if the `[What each player enjoys ...]` block says "no quiz yet"
   for a player at the table, send `> Table: quiz` once before play opens (`guide/session/tastes.md`).
5. Fortune is reset by code when the ready check closes; the prompt says so: tell it in one
   `> ` line then.
6. Read your "Next up" prep at the end of `campaign-log.md` and refresh it if it's stale.
7. When you are ready to open, send `> Table: ready check: the session starts` and wait for
   everyone (see "Table care"). Then note the clock time as the session's start (for breaks).
   The prompt that closes it says whether the spoken opening played (see "Session recaps"): if
   it did, don't recap; if not, give three lines of where things stand. `[XP: Dustin approved ...]`:
   tell each award and why now; `[No XP was proposed ...]`: propose it first (`guide/session/xp.md`).
   Then ask one named player one question about tonight's main thread, and open the scene: the place, the hour,
   what is ticking for each PC (wounds, Conditions, anything due).
