# Handoff: play as a player in one window (#168)

Brief: `one-window-player.md`. **On `main` since 2026-12-31 (f372aa8) and PASSED in Foundry the same night:**

- Music: it runs from the hidden Claude window, and a player's window plays it. A window that logs in while a track is on
  hears the next one, unless Foundry Tube's own client setting `autoplayStart` ("Auto play on Startup", off by default) is
  ticked there.
- The seat test: all 32 checks. The hidden login's Edge was closed, and it was the table again after 83 seconds.
- The practice night from the seat: all 8 checks.
- Older tests: fight 58 of 58, sandbox check 16 of 16 without a Gamemaster window, table window 19 of 19 (its check now
  takes the new words). Practice 31 of 32: no stand-in chose to move its token that night. Nothing of this build is in how
  they move, and the nights of 12-30 have such moves.
- That night's "Fate spent without the player's option" is a false alarm: the player asked for it in a whisper, and the
  judge's text has no whispers (#204, item 7).

Built in the cloud on Opus 5.6 (the rule says Fable at medium effort; the thread
started on Opus and only Dustin's word changes a thread's model).

Checked in the cloud: 2,423 panel tests, 2,957 node tests, the timeline and adventure tests, the code checker on 674
scripts. A review of the whole diff against the brief and the repo's rules was made and its findings fixed (part 4).
One panel test, `test_the_early_beat_and_a_whisper_are_cut_too`, fails now and then when the machine is busy, on `main`
too without this build: two Do lines run on a thread each, and it expects their order. It passes by itself. Left as it is.

## The PC steps, in order

No player in and **nobody logged in as Gamemaster** for any of them. Foundry itself stays open, at its login page: Dustin's
Gamemaster window is Foundry's own window and its server, so never ask him to close it, only to log out. Dustin's yes first,
and the build's turn in `project-memory/build-queue.md`. No music beyond step 1, which is muted.

1. **The music test, before the build goes to `main`:** put `dm-kit/build-test/owners-seat/probe-music.mjs` alone on `main`,
   then `node dm-kit/build-test/owners-seat/probe-music.mjs` (about 4 minutes; it restarts the hidden login). It needs
   nothing else of the build. Its last line is the VERDICT:
   - it can run the music, freed by "nothing" or "a made-up key press": go on.
   - it can, but only by "a real key press through the debug port": go on, and `claude-login.mjs` has to send that key
     after the join. That is a small cloud commit first.
   - it can NOT: stop. The two ways on are in the brief under "Open points", and the choice is Dustin's.
2. **Merge, deploy, the bridge started again** (`docs/agents/pc-step.md`), then
   `node dm-kit/build-test/owners-seat/test-owners-seat.mjs` (about 15 minutes; it backs the world up first).
   Part 0 prints whether the setting "PC played from the GM login" still names the owner's dwarf. If no player login is the
   table's own there, the owner has no seat: set it, or list the login in `hand-config.json` `gate.owners`.
3. `node dm-kit/build-test/owners-seat/test-owners-seat.mjs --practice`: a short practice night from the seat (15 minutes,
   real stand-ins).
4. As before this build: `test-table-window.mjs`, `test-fight.mjs`, the sandbox check, `test-practice.mjs`.

After the pass: Dustin's own look (the brief, "Dustin's own look") goes on `project-files/playtest/sandbox-night.md`, and
#168 is closed.

## What was built

| Part | Where |
| --- | --- |
| Whose the seat is, and when it is theirs | `party.js` `ownSeat`, `ownerHere`, `atSeat`; the bridge's list `owners` in GET /state |
| The buttons: a press done by the table's window | `owner.js` (`ownerAct`, `ownerDo`) over `table.js` presses |
| XP and Tone | straight to the bridge from the PC, never over the relay: `owners.py`, `awards.py`, `tone.py` |
| Machine lines and story lines | `health=` on every secret line, `gm-lines.js` for the module's own whispers, `private.js` |
| The table's work with no Gamemaster window | `combat.js`, `pick.js`, `practice.js`, `dm-kit/practice/who.mjs` |
| The hidden login kept in | `login_watch.py`, `bridge_seat.py`, GET and POST /login-watch; `claude-login.mjs` says when it begins |
| A line written while no window is the table | GET /state?table=..., `bridge_seat.py` `table_replies`: done once when one is back, for 10 minutes |

## Readings chosen

- A press made while no Gamemaster login is in waits **three minutes**, not the usual one: the bridge needs about 100
  seconds to bring the hidden login back.
- A line the DM wrote more than 10 minutes before a table is back is not done late.
- The PC test's seat is a **sandbox copy's own player login**, listed as an owner in the bridge's memory for five minutes at
  a time (POST /seat-test), not a practice login written into `gate.owners` as the brief says: practice logins have
  passwords, and a run that dies leaves nothing behind.
- A practice night may start with the owner's own window in, at the seat or at a Gamemaster window. It is left open and
  goes quiet. Anyone who comes in later ends the night.
- The tutorial's report still names the Gamemaster login as its host.

## For whoever tests or builds beside this

- A test that keeps the hidden login out for more than a minute holds the watch first:
  `POST /login-watch {"hold": true}`, and `false` after.
- It touches files of other waiting branches (`06sh63`, `23att7`, `4udw59`, `y6b8rt`, `6gauve`, `8ds210`, `8stt0v`, `k1rluq`,
  `0fi58j`). Tried one by one on 2026-12-30, each merges with it without a conflict in code. `y6b8rt` alone conflicts, on the
  two spotlight notes it takes out of git, and that is with `main`, not with this build. Whichever goes in later runs the
  cloud checks again after its merge.
