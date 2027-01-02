# The sign-in warning, and the small fixes of the January 2 review

Status: CLOUD-DONE 2027-01-02, on branch `claude/project-thread-q93jv5`, NOT on main. The PC test is owed, on Dustin's yes, at its
turn in the line. Thread "Warn before Claude's sign-in ends", on Dustin's "swarm it" (1-2, 3:27 AM ET) to the project review of
January 2 (`project-memory/project-review-jan02.md`, findings 1 and 12). Built on Fable 5.2, medium.

**Goal:** Dustin is told in good time that Claude's sign-in on the PC is about to end, and the small leaks finding 12 names are
closed. Nothing changes for the players, and no line of the DM's guide.

**Touches:** `dm-kit/panel/`: `check_malus.py`, `check-config.json`, the new `sign_in_look.py`, `usage.py`, `usage_report.py`,
`bridge.py`, `bridge_turns.py`, `bridge_reader.py`, `bridge_whispers.py`, `do_lines.py`, `local_model.py`, `local-config.json`,
`start-malus.ps1` (a comment), `README.md` and tests; `dm-kit/foundry/placement.js`; `fight-words.js`, `fight-run.js`, `fight.js`
(BUILD) in the narrator module; `tools/sync-to-repo.ps1`, `tools/start-foundry.mjs`, `tools/sign-in-start.vbs`; the new
`dm-kit/build-test/sign-in-warning/` and `dm-kit/build-test/old-baks/`.

## Finding 1: the sign-in warning

The DM, the desks and every PC step run on Claude Code's sign-in on the PC. It ended unwarned on 2026-12-11 (662 failed tries that
night), because Check Malus warned only 3 days ahead and ran only when Dustin pressed Start Malus.

- **Check Malus's row** warns from 10 days before the end (`check-config.json`, `claude_warn_days`), names the day ("in 4 days",
  "tomorrow", "today") and is red once signed out or past the end. Start Malus opens Check Malus's page, so the warning shows there.
- **The sync job looks once a day** (`sign_in_look.py`, run by `sync-to-repo.ps1` every 15 minutes; it asks Claude Code at most
  once a day, and each hour while the last answer was not "ok", so a new sign-in clears the warning within the hour). Under 10
  days: the words go into the sync status's message (`status.json`, and its new field `signIn`), and a one-row warning page
  (`logs\sign-in-warning.html`) opens once a day, only when no player is in the game. Signed out turns the status yellow. A
  sign-in that only ends soon leaves it green, so a PC step's sync run still ends `Status green`.
- It only looks. Signing in is Dustin's own step: Command Prompt, `claude auth login`.
- **Left out on purpose:** the one-year key (`claude setup-token`). The review leaves that choice to Dustin.

## Finding 12: the small fixes

- **The wait at the table.** The bridge's inbox stamps each line's arrival; a turn notes when its first words reach the table (a
  reply, an early beat or a whisper); each turn's end writes one line to `logs\waits.jsonl` (`usage.wait_record`: `wait_ms` from
  the player's line to the first words, `queued_ms` until its turn began, `first_ms`, `turn_ms`). `usage_report.py` prints the
  night's wait: median, nine in ten, longest, and by kind of turn. The fight desk's turns are timed too. `usage.jsonl` is unchanged.
  Nights before this build have no waits.
- **Failed Do lines by kind.** `usage_report.py` lists them, most first (`do_lines.fail_kind`), and counts by `do_lines.outcome`,
  so a change held on Dustin's card is no longer a failure. Read from the PC's own `do.log` on 1-2 (528 lines of play): 72 failed.
  - **The top kind, 26 of 72, fixed:** a walk that ended where the mover's Walk or Run ends is a walk made (Core p. 165), but when
    Foundry cut the walk's animation short the answer said "walked (finished by a plain move)" and the line was read as failed (a
    fix turn each time, and in a fight the run stopped). `do_lines.SHORT_WALK` and `fight-words.js` `shortWalk` now take it however
    the token got there.
  - **The next kind, 12 of 18, fixed:** "> Move: Goblin to Gundrik" found no token when the token is "Gundrik (Tutorial)".
    `placement.js` now finds a token by its name without its bracket, and by "near <name>"; two that fit are not guessed at.
  - What is left, by kind, after both: a place the map does not name (about 6), a token not on the map (7), the table's window
    slow or answering something else (6), and ones and twos.
- **The local model is set aside.** `local-config.json` has the new `"on_hold": true`: nothing is looked for or started, so no
  "KoboldCpp not found" at every start of the DM. NOT `"enabled": false`: that is the Scribe switch, and it would stop the table
  hand keeping the scribe's notes. Check Malus's row says "On hold". When #104 resumes: `"on_hold": false`, and take
  `test_the_kit_keeps_the_local_model_on_hold` out of `test_scribe.py`.
- **The sign-in start runs Check Malus.** `sign-in-start.vbs` passes `--check` to `start-foundry.mjs`: when the start has ended,
  Check Malus runs without its voice line and opens its page only when a row is red. A PC step's own start leaves it out.
- **Tests that failed now and then:**
  - `test_meaning_bridge`: its tests met the game's real 300 ms limit. Reproduced in the cloud on a loaded machine (3 runs in 6
    failed); now they wait up to 30 s, and the one test of the limit sets its own.
  - `test_do_lines` (early beat and whisper): asked for one order of two log lines that two threads write. Now either order.
  - `test_opening.py` (#224): not reproduced in the cloud. Mended by the issue's own guess: at a test's end its DMs are cut off
    from Claude for good, so a late turn can no longer land in the next test's prompts. #224 closes when the PC has run it
    clean several times.
- **The old `.bak` copies** (about 140, from mid-November, 33 of them old guides): `dm-kit/build-test/old-baks/move-baks.mjs`
  moves them to `J:\Malus Backups\old-bak-copies\<day>\`, each at its own path, with a list. Nothing is deleted or written over.

## Out of scope

The one-year key; the DM's shell (finding 2) and the other findings; the Do line failures that are left; a runner for all PC tests.

## How to check it worked

Cloud (done 1-2): `python3 -m unittest discover -s dm-kit/panel -p "test_*.py"` (2,805 pass), the timeline and adventure suites,
`node --test tools/test/*.test.mjs` (3,948 pass), the linter, a parse of both JSON files.

PC step (`docs/agents/pc-step.md`), with no player in the game:

1. Steps 1 to 3 as always (game off, the sync run ends `Status green`, deploy check `clean`).
2. `node dm-kit/build-test/resume-rule/restart-bridge.mjs` (the bridge must run the new code).
3. `python -m unittest discover -s dm-kit/panel -p "test_*.py"`, three times: all pass each time (the three mended tests).
4. `node dm-kit/build-test/sign-in-warning/test-sign-in-warning.mjs`: all checks pass (about 4 minutes, one short sandbox turn).
5. `node dm-kit/build-test/old-baks/move-baks.mjs` lists what would move; then, on Dustin's yes to the move,
   `node dm-kit/build-test/old-baks/move-baks.mjs --move` ends `PASS ... moved ...; none deleted`, and a second run lists none.
6. `git status` in the clone is clean after it (the `.bak` files were never in git).

Owed after it, by Dustin, no hurry: the next sign-in to Windows opens no page when nothing is red.
