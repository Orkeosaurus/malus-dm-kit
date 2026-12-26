# Build brief: Windows doesn't stop a game night

Thread "Review the whole project for changes" (Opus 5.6, 2026-12-25 ET). Item 23 of the project review; Dustin: "23"
(10:48 PM ET). One small build in the cloud, then one PC step.

**Status: coded, PC step owed.**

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
