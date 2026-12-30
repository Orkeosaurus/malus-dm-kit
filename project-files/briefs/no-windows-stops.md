# Build brief: Windows doesn't stop a game night

Thread "Review the whole project for changes" (Opus 5.6, 2026-12-25 ET). Item 23 of the project review; Dustin: "23"
(10:48 PM ET). One small build in the cloud, then one PC step.

**Status: LIVE, PASSED on the PC 2026-12-26 1:05 AM ET (main 5ecd61f0). Check 4 FAILED at the first real sign-in, 12-27
(issue #149); its fix is LIVE and PASSED its PC test 2026-12-30 12:22 AM ET (below, "The sign-in fix"). Owed: one real
sign-in to Windows.**

## Goal

A game with players in it is not cut short by the PC going to sleep or restarting for an update, and after any restart the
game comes back by itself once somebody signs in.

## Why (read on the PC 2026-12-25)

- The PC sleeps after 60 minutes without mouse or keyboard. The bridge kept it awake on practice nights only, and by a
  request that belongs to the thread that makes it: Windows drops it when that thread ends (here, the web request that
  began the night).
- Windows' active hours, in which it does not restart by itself, were 8 AM to 5 PM. By the DM's log nearly all play falls
  between 2 PM and 6 AM, most of it from 10 PM to 1 AM.
- After a restart nothing of the game ran until Start Malus was pressed. There were 8 unexpected stops from 12-10 to 12-17.

## Decisions

1. **Awake while a player is in** (`dm-kit/panel/awake.py`). A player = an active login that is no Gamemaster, on either
   map, by what `hand.js` tells the bridge every 5 s. It lasts 15 minutes past the last player seen (an F5, a dropped
   line). A player's window left open does not hold the PC all night: after 3 hours without a player's line, roll or new
   login it lets go, and the next line takes it up again. The screen may still go dark.
2. **One thread looks and asks Windows**, for players and for practice nights, as long as the bridge runs. `GET /awake` says what
   holds.
3. **Start Malus opens at each sign-in to Windows**, by a scheduled task of the user's own (no file on C:), as
   `tools/start-foundry.mjs` does it: repo sync, world backup, bridge, Foundry, the hidden Claude login. No check page: it
   would open at every sign-in, red because nobody is logged in yet. Nobody is signed in to Windows by it.
4. **Start Malus is safe to run then:** it waits up to 2 minutes for the disks (Foundry is on a USB disk), two starts take
   turns (the second makes no second backup), and its backups keep the newest 10 and also the last one of each of the newest 10 days, so that a day of
   restarts pushes out no good older copy.
5. **The active hours stay as they are**, 8 AM to 5 PM (Dustin 12-25 11:12 PM ET, "i dont want to do that"; don't ask
   again, and nothing reminds him of them). So Windows may still restart in the evening for an update. Check Malus gets a
   row, "Windows restart": yellow only while a restart waits, so that it can be done before the game.

## Out of scope

- Signing in to Windows by itself. Anything that needs a password.
- A crash or a power cut: only what comes after (3).
- World backups during play (item 22).

## What it touches

`awake.py` (new), `bridge.py`, `bridge_say.py`, `bridge_practice.py`, `bridge_routes.py`, `practice.py`, `check_malus.py`,
`check-config.json`, `start-malus.ps1`, `tools/sign-in-start.vbs` and `tools/pc-setup/malus-sign-in-start.xml` (new). Not the
narrator module, not the guide, not the world.

## How to check it

In the cloud: `test_awake.py`, `test_check_malus.py`, `tools/test/sign-in-start.test.mjs`.

On the PC, with no player in the game:

0. The sign-in task names the clone by its C: path, as the sync task does: that is the clone itself until its move to J:
   (brief off-c.md, `--wait`) and a link to it after. The folder on J: is only a copy before that, so no task may name it.
1. Take the push in, `deploy.ps1 -Check` clean, restart the bridge
   (`node dm-kit/build-test/resume-rule/restart-bridge.mjs`).
2. `node dm-kit/build-test/awake/test-awake.mjs`: all PASS; 16 minutes later the same with `--after`.
3. `schtasks /create /tn "Malus start at sign-in" /xml tools\pc-setup\malus-sign-in-start.xml`, then
   `schtasks /run /tn "Malus start at sign-in"` with Malus open: `panel\logs\sign-in.log` ends in PASS and nothing is
   started twice. If Windows refuses to make the task (a sign-in task can want administrator rights), the same start goes
   into the user's own Run list instead, which needs none and is no file on C::
   `reg add HKCU\Software\Microsoft\Windows\CurrentVersion\Run /v "Malus start at sign-in" /t REG_SZ /d "wscript.exe \"C:\Users\daldr\repos\malus-dm-kit\tools\sign-in-start.vbs\""`.
4. The start from nothing: the same `/run` with Foundry and the bridge closed, or the next real sign-in.

## As run (2026-12-26, 12:42 to 1:05 AM ET)

- `test-awake.mjs`: held with a test player in from 12:44:12 on, still held a minute after the player left, let go by itself at 12:59:12
  (`bridge.log`, "awake:" lines). `held` is true only when Windows took the request.
- **Not shown:** the PC going to sleep. Another program asked Windows to stay awake all through the test, so Windows' own
  sum said "awake" before, during and after. Which one takes administrator rights to see (`powercfg /requests`).
- Two starts at once: one waited, one backup made, nothing started twice, no backup removed (11 there).
- The sign-in task was made without administrator rights; run by hand with everything open it ended in PASS after some seconds and
  started nothing twice. Off: `schtasks /change /tn "Malus start at sign-in" /disable`.
- Check Malus: "Windows restart" green, no red row. The panel suite: all 2,266 OK with 10a155f3 in.
- Not run: the start from nothing (check 4). It comes with the next restart of the PC: `panel\logs\sign-in.log` must end in PASS.

## The sign-in fix (issue #149, thread "Fix Malus not opening at sign-in", 2026-12-28, cloud only)

**Cause, shown in the cloud.** `start-foundry.mjs` asked "was I the file node was started with?" by comparing its own
address with the command line. Node gives a script its real path and keeps the command line as typed. The task names the
clone by `C:\Users\daldr\repos\...`, which was the clone itself when the task passed (12-26 1:05 AM) and has been a link
to `J:\Malus\repos\...` since the clone moved (12-26 1:53 PM). Through the link the two no longer match, so the script
did nothing and ended with code 0 and no line: just what the two sign-ins of 12-27 showed. By hand it was run from the J:
folder, where they match. Run through a link in the cloud, the old file prints nothing and exits 0; the new one runs.

**The weekly copy had the same fault.** `sync-hidden.vbs` starts `weekly-copy.mjs` by the C: path too, so no weekly zip
has gone to OneDrive since the clone moved. The same fix covers it.

**What changed.** `tools/run-as-main.mjs` (new) compares both by their real path; the nine tools that asked the old way
use it (`start-foundry`, `weekly-copy`, `lint/lint`, six in `adventure/`), and a test refuses the old way in any tool.
`sign-in-start.vbs` now writes the log's first line itself (the time and its own path), keeps the log of the start before
as `sign-in-before.log`, and adds "node ended, code N" as the last line. The task itself is unchanged, so nothing is
made again in Windows.

**Not changed:** the two tasks still name the C: link. That works with this fix; naming J: would mean making both
tasks again, a lasting Windows change that takes Dustin's typed words.

**Cloud checks:** `tools/test/run-as-main.test.mjs`, `sign-in-start.test.mjs`; the node suite, 2,920 of 2,920.

**PC test (owed, after the power is back and the world compare of pc-unclean-restarts.md):**

Steps 2 and 3 by one script (added 12-30, Dustin's yes and "go" 12-29): `node dm-kit/build-test/sign-in/test-sign-in.mjs`.
It closes Foundry, the bridge and the hidden login the safe way, so his Gamemaster window goes with them.

1. Take the push in. No deploy is needed (tools only).
2. With Foundry, the bridge and the hidden login closed and no player in: `schtasks /run /tn "Malus start at sign-in"`.
   `panel\logs\sign-in.log` begins with the time and "sign-in start", and within 8 minutes ends in a PASS line and
   "node ended, code 0". Malus is open with Claude in.
3. The same `/run` again with everything open: PASS in seconds, nothing started twice, `sign-in-before.log` holds step 2's log.
4. `wscript.exe` cannot be watched for an error box: if the log has a first line and no more after a minute, the `cmd`
   line in the `.vbs` is at fault (its quotes), not node.
5. The weekly copy: after the next sync run, `J:\Malus\MalusRepoSync\weekly-copy.log` has a new line.
6. Still owed after that, by itself: one real sign-in to Windows ends the same way.

**As run (2026-12-30, 12:17 to 12:25 AM ET, main 82021903):** `test-sign-in.mjs`, all PASS. With everything closed the task
opened Malus and logged Claude in within 20 seconds (first line 12:22:12, PASS and "node ended, code 0" after it; new world
backup `malus-2026-12-30_002215`). Run again with everything open: PASS, nothing started twice, the same Foundry and
bridge, `sign-in-before.log` held the first log. The weekly copy's last line was still of 12-23; a new one is owed by a
sync run. Not run: a real sign-in to Windows (step 6); issue #149 stays open for it.
