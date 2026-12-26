# The table is told when the DM stops (issue #137)

Item 12 of the project review's second pass, started 2026-12-26 on Dustin's "swarm it" in the project chat (thread "Warn
the table when the DM fails"). Status: **coded on branch
`claude/project-thread-o5uke2`, reviewed, rehearsed whole in the cloud; PC test owed**, Dustin's yes given
(his card, 2026-12-26 03:33Z), in its turn after the MAGI vote's practice night and the lost presses (#135).

## Goal

When the DM cannot answer, everyone at the table reads in chat that it has stopped, why, and when it should be back, and
the status line no longer says "Your move." Dustin sees in Check Malus, before a session, when the Claude plan is nearly
used up.

## What was wrong

A failed turn left one line of role "error" in the panel's log, which is hidden while the table plays through chat. The
status line went back to "Your move." and everyone waited. Claude Code tells the bridge with every answer how much of the
plan is used (`rate_limit_event`) and says when it is trying again (`api_retry`). Nothing read either.

## What Claude Code really sends (seen 2026-12-26: version 2.1.358, against a stand-in for Claude's servers)

| What goes wrong | How long until it says so | How it is known |
| --- | --- | --- |
| 5-hour or weekly limit reached | at once | `rate_limit_event`, status `rejected`, with the reset time; the result has `api_error: usage_limit_reached` |
| Signed out, or the sign-in ran out | at once to 2 s | `api_error: no_credential`, or `api_error_status: 401` |
| Claude's servers overloaded or failing | about 3 minutes, 10 tries | `api_error_status` 529 or 5xx |
| The PC has no way to Claude | about 3 minutes, 10 tries | `api_error: connection_failed` |

Every answer carries both windows' share: `unifiedWindows: {five_hour: {utilization: 0.31, resetsAt}, seven_day: {...}}`.
At 92% the window said `allowed_warning` while the event's own status still said `allowed`, so the windows are read.

## Decisions

1. **One line in chat, from "Table help"**, the name that already answers for the table when it is not the DM speaking. It
   says that the DM has stopped, why, when it is back, and that the last line has to be said again. It has no voice and
   never goes back to the DM. The time shows in each reader's own local time.
2. **Two sorts of stop.** *Lasting*: the plan's limit, signed out. The next line would fail too, so the table is told
   whether or not somebody had just spoken, once, and again after 10 minutes if someone keeps talking to it. *Passing*:
   Claude's servers, no connection, no answer in 15 minutes, the DM's program ended or would not start. The table is told
   each time a line of theirs was lost, never when the DM's own unasked turn (an alert, a nudge) failed. A lasting stop met
   while the DM writes its own notes for a fresh conversation is told too.
3. **The status line** (red) says "The DM has stopped. Back at 8:55 PM." until a turn succeeds. Once that time has passed
   it says "The DM should be back. Say your last line again." While Claude Code tries again (from the third try: the first two
   are over in a second) it says "The DM is having trouble reaching Claude…" instead of "thinking". Six hours after a stop, or
   when the bridge starts again, the status line forgets it; the next line said finds out.
4. **Lines still go to the DM while it is stopped.** They fail at once and cost nothing, and the first that gets through
   ends the stop, so a limit lifted early needs no button. Lost lines are not sent again by themselves.
5. **Check Malus has a row "Claude plan"**: what is used of the 5-hour and the weekly limit and when each resets. Yellow
   from 80% (`plan_warn_percent` in `check-config.json`), or when Claude itself warns; red when a limit is reached. It is
   read from the small test call Check Malus makes anyway. **80% is a first guess**: how much of the plan an evening uses
   is not known. `logs\claude-plan.log` gets a line each time a share moves, so a few evenings will show it.
6. **The MAGI board's emergency line** gives the reason instead of "the DM panel says why". An error of no known sort keeps
   the old wording: the board never shows an error's own text.
7. The fight desk and the roll desk keep handing a failed turn to the DM. Only the DM's own failure is a stop.
8. A whisper the DM wrote with no name on it stays a line in the panel: no turn failed. A turn that "New session" ends is no
   stop either, from the moment the button is pressed (on the PC the DM's process ends well before the new session begins).
9. **A line right behind a failed one is no longer lost.** The failed turn's process used to be ended beside the next
   turn: when it ended late, that turn was over at once, its line gone and nobody told. It is now ended before the turn
   is, and its end counts for its own turn only.

## Out of scope

- Sending lost lines again after the reset.
- A warning in the middle of play before the limit is reached.
- The rules clerk's own failures (it answers the asker already).
- Switching to another model when the plan runs out.

## What it touches

- New: `dm-kit/panel/dm_stopped.py` (pure: which stop it is, its words, the plan's reading), `bridge_stopped.py` (the
  bridge's part), `malus-narrator/dm-stopped.js` (the chat line, the status line, local times).
- `bridge.py`, `bridge_reader.py`, `bridge_turns.py`, `bridge_refresh.py`, `bridge_magi.py`, `bridge_routes.py`
  (`GET /claude-plan`, `POST /dm-stopped`), `table_hand.py` (its calls are read as a stream, for the plan's reading), `check_malus.py`.
- `chat-story.js`, `typing.js`, `panel.js`: a few lines each. #135 changes the imports of the first and the last too.
- No line in the DM's guide: the DM never sees any of this.

## How to check it worked

Cloud: `test_dm_stopped.py`, `test_dm_stopped_bridge.py`, `test_check_malus.py`, `tools/test/dm-stopped.test.mjs`, and the
real bridge with the real Claude Code against the stand-in for Claude's servers, the PC test's own script run on top of it
(kept in the project's files, `dm-stopped-rehearsal/`).

PC test, sandbox only, no plan used for the failures: restart the bridge (`restart-bridge.mjs`), then
`node dm-kit/build-test/dm-stopped/test-dm-stopped.mjs` (it reloads the hidden login itself).
`POST /dm-stopped {mode: "tutorial", fail: "limit", back_in: 90}` makes the sandbox DM's next turn fail without a call.

1. A line said in the sandbox gets one "Table help" line in chat with the reason and the time; the status line says the same.
2. The same failure again within 10 minutes: no second chat line.
3. After the time has passed: "The DM should be back. Say your last line again."
4. The switch off, a line said again: the DM answers, and the status line is "Your move."
5. A passing failure: told each time. (That an unasked turn's failure is not told is proved in the cloud only: nothing on the
   PC makes the DM speak unasked on demand.)
6. Check Malus shows the row "Claude plan" with both shares, off the real plan.
