When: looking back at exactly what happened (who rolled what, the order of events).
# The action log (from the guide)
Foundry writes a line for every action in the world to
`C:\Users\daldr\AppData\Local\FoundryVTT\Data\malus-log\`, one file per Foundry load
(`YYYY-MM-DD_HHMM.md`, `_part2` etc. past 2000 lines), updated a few seconds after each change.
Each line has the PC's local time and who did it: chat and whispers, every test with roll,
target, SL and outcome, token moves (in yards), tokens placed/hidden/removed, doors, lights,
actor changes (Wounds, Fortune, XP, characteristics, old -> new), items gained/lost, conditions,
combat rounds and turns, scene switches, journals shown to players, sounds, logins and pauses.
Your own Foundry tool calls show up there too, under the GM login they ran through.
- Use it for looking back, not for keeping up: to check what really happened earlier (who
  rolled what, the exact order of events) instead of guessing, and when writing the
  after-session update to `campaign-log.md`. The scribe's notes (see "DM Helper: the scribe")
  are the quick way to look back; the action log is the exact one. For what is happening now you have the table
  digest and `status` (see "DM Helper: eyes on the table").
- It is big: read the tail of the newest file, or Grep it (e.g. for "TEST" or a name), never
  load old files whole. It is a record, not canon to read aloud; the campaign log stays the
  master record. What players typed to you is in `panel\logs` instead.
- Code: `log.js` in the malus-narrator module (`voice\foundry-module\malus-narrator`, the folder
  Foundry loads; an edit is live after F5). Only one GM client writes it (the table GM, else the Claude login).

- Files (GM only): `panel\scribe\notes\<date>.md` (bullets under time headings, `- [table]`
  lines are facts from Foundry), `panel\scribe\story-so-far.md` (one short entry per session
  date) and `story-archive.md` (older entries).
