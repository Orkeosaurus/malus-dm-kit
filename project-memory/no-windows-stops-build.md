---
name: no-windows-stops-build
description: Review item 23, the PC stays awake in a game and Malus opens at sign-in; how it works, what is owed
metadata:
  type: project
---

Dustin 12-25 10:48 PM ET "23"; PC test on the card "Yes, in its turn". Thread "Review the whole project for changes".
Brief `project-files/briefs/no-windows-stops.md`. **LIVE, PASSED 12-26 1:05 AM ET, main 5ecd61f0.**

- `dm-kit/panel/awake.py`: the bridge keeps Windows awake while a player is logged in, 15 minutes past the last one, and lets go
  after 3 hours without a player's line or new login. One lasting thread asks: Windows drops the request with the thread that made
  it (the old practice-night one died with its web request). `GET /awake` says what holds; "awake:" lines in `bridge.log`.
- Windows task **"Malus start at sign-in"** (`tools/pc-setup/malus-sign-in-start.xml`, `tools/sign-in-start.vbs`): Start Malus
  without its check page, then the hidden Claude login, 20 s after each sign-in. Log `panel\logs\sign-in.log`. Off:
  `schtasks /change /tn "Malus start at sign-in" /disable`. Making it needed no administrator rights.
- `start-malus.ps1`: two starts take turns (one backup), waits up to 2 minutes for the disks, keeps the newest 10 backups and the
  last one of each of the newest 10 days.
- Check Malus row "Windows restart": yellow only while a restart waits.

**ACTIVE HOURS (Dustin 12-25 11:12 PM ET, "i dont want to do that"): stay 8 AM to 5 PM; never ask or nag, no reminder anywhere.**

**FAILED at its first real sign-in, 12-27 8:23 PM ET:** the task ran (result 0) but nothing opened and sign-in.log stayed empty.
Issue #149, not placed.

**Owed:** the start from nothing at one real sign-in to Windows (sign-in.log ends in PASS). Not shown: the PC really going to
sleep; another program (unknown, administrator rights needed to see it) also held it awake during the test.

Related: [[project-review-pass3]], [[start-foundry]], [[world-backups]], [[pc-session-approval]]
