# Nightly run of the Foundry tests

Build brief. Thread "Run the Foundry tests every night", 2027-01-02, on Dustin's "swarm it" for the buildable findings of
the project review of 2027-01-02 (finding 5: 163 `test-*.mjs` scripts in `dm-kit/build-test/`, and nothing runs them all).

**State: coded in the cloud on branch `claude/project-thread-j1kgwt`, SWITCHED OFF, not on `main`. Owed: Dustin's yes for
the PC test, then his standing yes for the nightly run itself (the switch).**

## Goal

One runner that plays the silent, sandbox-only test scripts once a night, when nobody is using the game or the PC, and
says which ones went from green to red since the night before. A build that breaks an older build's test is then seen the
next morning, not weeks later.

## Decisions

Made by the thread, each easy to change; none is Dustin's yet.

1. **Off until his standing yes.** The switch is `"on"` in `tools/nightly/nightly.json`. It is changed only on his word, in
   a cloud commit. While it is off the scheduled start ends at once and does nothing.
2. **No new Windows task.** The task "Malus repo sync" already starts `tools\sync-hidden.vbs` every 15 minutes; one more
   line there starts `tools/nightly-tests.mjs`, which ends at once when nothing is due. When a run is due it looks at
   the PC and, if nothing is in its way, starts the run itself through Windows (`Win32_Process.Create`), so the run is no
   child of that task: Windows ends the task's own children after 10 minutes.
3. **Its hours: it begins between 4:00 and 9:00 AM by the PC's clock**, at the first quiet moment, once a night, for at
   most 120 minutes (`start_hour`, `end_hour`, `night_minutes`). What a night does not reach comes first the next night,
   so the whole list is gone through every few nights. A script gets 25 minutes (`script_minutes`). The run keeps the PC
   awake while it works, but it does NOT wake a sleeping PC: Windows sleeps after an hour with nobody there, so a run
   begins only if the PC went quiet 45 to 60 minutes before a start inside the hours, or is kept awake by something
   else. A night whose hours went by with no run says so in the report the next time the task starts it. Whether the
   task should wake the PC (`WakeToRun`, a lasting Windows change) is Dustin's to say.
4. **It gives way to** (rules in `tools/nightly/engine.mjs`, `giveWay`; each is looked at again before every script, and a
   run stops between two scripts):
   - a game with players: any player logged in;
   - anyone logged in to Foundry but the hidden Claude login (Dustin's Gamemaster window logged in counts: a test in a
     covered window behaves differently; leave Foundry at its login page for a night's run);
   - a fight on the tracker (a stopped fight of his in the sandbox: the tests' resets would clear it);
   - the DM at work, a practice night;
   - the PC test line: a build's test script, world change or deploy running; a Claude Code session in the clone (a PC
     step) that wrote in the last 45 minutes; the line's own hold (`node dm-kit/build-test/nightly/hold.mjs "<build>"`, PC
     step 0, good for 4 hours); a build's `PAUSE` on the repo sync;
   - Dustin at the PC: keyboard or mouse used in the last 45 minutes, or any program keeping the screen awake (a film,
     most games). NOT SURELY SEEN: a game played with a controller that does not keep the screen awake. His rule that PC
     tests pause while he plays stands on those two signs alone; the 4:00 to 9:00 hours are the rest of the answer.
   What it cannot read counts as in the way. A night with no quiet moment writes "it did not run" with the reason.
5. **While it runs** it holds the repo sync off with the sync's own `PAUSE` file (a merge or deploy in the middle would
   spoil a test) and lets it go at the end; a file left by a run that died is taken away by the next start. It takes ONE
   world backup as it begins; the scripts' own `backupWorld` calls reuse it (`MALUS_BACKUP_TAKEN`), so a night does not
   push the five kept backups out. Both sound switches go off for the run and back to what they were; what they were is
   written down first, and every later start puts right what a run that died left (the switches, the sync's `PAUSE`,
   its own `running.json`). Switches that cannot be put back are the report's first line.
6. **Each script is looked at before and after.** Red: it ended with a failed check, ran out of time, or passed but left
   the world changed (more scenes, actors, journals or items outside the build bin; another active scene, which the run
   puts back; a fight or a login left behind). After a script that left the world changed or ran out of time the night
   ends: nothing more is run on top of that. Lines of AI usage logged meanwhile are a note on the script.
7. **The report** is `dm-kit/build-test/nightly/report.md`, with the record of every script in `results.json` beside it;
   the repo sync commits both, so cloud threads and the coordinator read them. It leads with "went from green to red";
   a script that was never green in a nightly run is listed apart and is never called a new break. Each script's whole
   output is on the PC in `J:\Malus\MalusNightly\logs\<night>\`.
8. **The list** (`tools/nightly/nightly.json`, 72 of the 163): scripts whose header and code show them silent, sandbox
   only, with no DM turn and nobody needed at the PC. Left off: everything that sends the DM a line (real usage), the
   practice nights, the sound, music and voice tests, the tests of Windows itself (sign-in, awake, hidden window, local
   model), the ones that need Dustin's Gamemaster window or keep test scenes "until Dustin's OK", and the campaign-side
   ones. The list was made by reading, not by running: the PC test's first runs settle it, and a script that turns out
   unfit is taken off. A unit test keeps any script that can start a DM turn off the list.

## Out of scope

- Mending the scripts the first runs show red, and the flaky ones the review names (`test_opening.py` #224,
  `test_do_lines`, `test_meaning_bridge`: thread "Warn before Claude's sign-in ends").
- The Python unit tests and the node tests: they run in the cloud before every push.
- A Check Malus row and a message to Dustin when something goes red: a follow-up once the report has shown its worth. Until
  then the coordinator reads the report.
- Any change to the allow-list (`.claude/settings.json`): the PC step uses `node dm-kit/build-test/nightly/...`, which the
  list already covers.

## What it touches

New: `tools/nightly-tests.mjs`, `tools/nightly/` (`engine.mjs` rules and report, `night.mjs` one night's loop, `pc.mjs`
the PC's side, `nightly.json` the switch, hours and list), `dm-kit/build-test/nightly/` (`run.mjs`, `hold.mjs`; on the PC
also `report.md`, `results.json`), `tools/test/nightly.test.mjs`, `tools/test/nightly-night.test.mjs`.
Changed: `tools/sync-hidden.vbs` (one start line), `tools/world-cli/pc.mjs` (`backupWorld` reuses the night's backup),
`docs/agents/pc-step.md` (step 0, the runner's paragraph), `CLAUDE.md` (two lines). No shared game file, no guide line.
On the PC: `J:\Malus\MalusNightly\` (state, status, hold, logs).

## How to check it worked

Cloud (done 2027-01-02): `node --test tools/test/*.test.mjs`, 39 new tests (due, hours, every give-way rule, unknown facts,
the list, the order, green to red, the report, one night with a made-up PC: gives way mid-run, time up, world left
changed, time-out, sounds put back or said when they cannot be); `node tools/nightly-tests.mjs --list`; the code checker;
the panel's Python tests. A second reader went through the code; what it found is mended (crash clean-up, the task's 10
minutes, sleep, a build's `PAUSE` never overwritten, tests started outside seen by their real path).
Not provable in the cloud, so the PC test's to show: everything in `tools/nightly/pc.mjs` that asks Windows (idle time,
the screen, the process list, the start through Windows, keeping awake).

PC test (on Dustin's yes, at its turn in the line; silent, sandbox only, no DM turn; about 90 minutes, a guess). Foundry
open at the login page, no player in, after the sync and a clean deploy check:

1. `node dm-kit/build-test/nightly/run.mjs --list`: 72 scripts, "switched off". `node dm-kit/build-test/nightly/run.mjs`:
   "the nightly run is switched off", and nothing else happens.
2. `node dm-kit/build-test/nightly/run.mjs --dry`: every fact is read (no `null`: the idle minutes, `screen`, `dm`,
   `tests`, `pcStep`, the table), and it gives way to the PC step this test is ("a PC step was at work ... ago").
3. `... --dry --ignore pc-step,idle`: "nothing is in its way" (or a true reason: then clear it and ask again).
4. `node dm-kit/build-test/nightly/hold.mjs "nightly test"` prints PASS; step 3's command now gives way to the hold;
   `hold.mjs --release`.
5. A short run: `... --now --ignore pc-step,idle --only code-checker,weight,injury-side --minutes 30`. Then:
   `report.md` and `results.json` are written; the sync's `PAUSE` and `J:\Malus\MalusNightly\running.json` are gone; ONE
   new folder in `J:\Malus Backups\malus-world-change`; both sound switches as they were before.
6. The first slice of the list, started as the night's own run is: `... --now --ignore pc-step,idle --minutes 60 --detached`,
   then `... --watch` now and then. No window shows on the desktop. It is still at work after 10 minutes, and
   `powercfg /requests` (or `python dm-kit/build-test/awake/power.py state`) shows the PC held awake. While it runs,
   `hold.mjs "nightly test"`: it stops after the script it is in and the report says why. `--release`.
6a. A run that dies: start step 5's run again with `--detached`, end its node process in Task Manager's stead with
   `taskkill /PID <its process> /F` (asks Dustin: it is off the allow-list), then `... --dry`: nothing changed; then
   `node dm-kit/build-test/nightly/run.mjs`: it says what it put right, the sync's `PAUSE` is gone, both sound switches
   are as before.
7. Read the report with the cloud thread: each red is a stale script, a real break (an issue), or unfit for the list
   (taken off in the cloud).
8. Last: the sync ends green and has committed `dm-kit/build-test/nightly/report.md`; `deploy.ps1 -Check` is clean.

After his standing yes: `"on": true` in a cloud commit. The first nights go through the rest of the list; the morning
after the first one, read the report, `J:\Malus\MalusNightly\run.log` and the sync's log: the run began from the task
itself, ran past 10 minutes, and the sync and the world copies went on every 15 minutes meanwhile.
