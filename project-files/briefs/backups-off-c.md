# Build brief: world backups off the C: drive

Thread "Review the whole project for changes" (Opus 5.6, 2026-12-22 ET). Suggestion 1 of the project review; Dustin:
"work on 1, 2, 6, 8" (11:54 PM ET). One small build in the cloud, then one short PC step.

**Status: LIVE, PC step run 2026-12-23 at f02fef87.** Unit tests OK (77), deploy check clean, 46 old copies (2.89 GB) moved
with every file compared, 0 left on C:, C: 3.04 to 5.96 GB free. Owed: checks 6 and 7, a new backup seen landing on J:.

## Goal

A full or broken C: drive can no longer take the live world and all its backups at once, and test backups stop
filling the drive Windows and the world live on.

## Why

Check Malus on 2026-12-22, 10:23 PM ET: C: 2.7 GB free (12.7 GB on 12-10), J: 78.5 GB free. The live world
(`%LOCALAPPDATA%\FoundryVTT\Data\worlds\malus`, about 150 MB) and more than 30 dated copies of it were all on C:.
Read on the PC 12-23, 12:00 AM ET: C: is a 250 GB SATA disk with 3 GB free; J: is another disk (2 TB NVMe). C:'s root holds
only a 5.2 GB page file, so what filled it is in folders (`disk-use.mjs` names them).

## Decisions

1. **World backups go to `J:\Malus Backups\`**, outside the DM kit's folder, in the sets they had: `malus-world` (Start
   Malus, the newest 10), `malus-world-change` (World CLI and the test scripts, the newest 5), `malus-world-builds`
   (copies a PC step makes by hand), and `older\` for the early `pre-...` ones.
2. **No second place on C:.** The DM kit, Start Malus itself and Check Malus are on J: too, so with J: away nothing of the
   game starts; a World CLI run stops at its backup, before it writes anything.
3. **A backup's age comes from the date in its name**, not its creation time, in Start Malus's pruning and in Check Malus: a
   moved copy is "created" on the day it was moved.
4. **The old copies are moved, not dropped:** copied, every file compared by SHA-256, and only then taken off C:. A folder
   that differs, holds a link or was made in the last 10 minutes stays and is named.
5. **Only copies of the world move.** The live world, the installed modules, Foundry's own backups and the two old copies of
   the narrator module (`README.md` names one) stay where they are, and the mover lists what it leaves.

## Out of scope

- Freeing whatever else fills C: (`disk-use.mjs` only reports it; anything that goes is his call).

## The weekly copy off the PC (part 2)

Dustin's card, 2026-12-23 12:18 AM ET: "OneDrive, by itself". `tools/weekly-copy.mjs`: once a week, with no game on, the
newest `malus-world` backup, if Start Malus's log calls it "ok", is zipped on J:, read back, and copied into
`C:\Users\daldr\OneDrive\Malus Backups`; two are kept, and the newest one that uploaded always stays. Each zip is then marked "free up space": OneDrive empties its copy on C: only once the file is safe online, so an
emptied zip is the proof that it uploaded, and Check Malus's World backup row reads that. Read on the PC 12-23: OneDrive
has an account but was not running, so its sign-in and room are not proved. His card, 12-23 3:42 AM ET: "Yes, keep it
running". The scheduled task "Malus repo sync" starts the script every 15 minutes (`tools/sync-hidden.vbs`, a second hidden
run beside the sync); it ends at once when no copy is due. A failed copy is tried again on each run.
Check Malus warns when a copy has not uploaded within a day, and when the last copy is over 9 days old while a newer
backup has waited over 2.

PC check, no Foundry needed:

1. OneDrive runs, is signed in, has room, and starts with Windows (`HKCU\...\CurrentVersion\Run`).
2. The scheduled task makes the first copy by itself (`schtasks /Run /TN "Malus repo sync"`): `malus-....zip` appears in the
   OneDrive folder with no window on the screen. Then `node tools/weekly-copy.mjs --now` prints `idle: ... is already there`.
3. Within the hour the zip has uploaded: it takes no room on the disk (`attrib` shows `O`, or its `0x400000` mark is on;
   `U` alone proves nothing, the script sets that), Node's `blocks` for it is 0, and Check Malus's World backup row says when
   the copy in OneDrive is from.

**PC step, 2026-12-23 4:19 to 4:25 AM ET, at 42c65bc7:** the scheduled task made the first copy by itself
(`malus-2026-12-22_222007.zip`, 105 MB, 10 seconds after the start), nothing left over, a second run says "already there",
Check Malus's row is ok ("the first copy is on its way to OneDrive"). **Open: the upload.** CCleaner 7 holds OneDrive asleep
(its `CCleanerReactivator.exe` is started in OneDrive's place), OneDrive's start with Windows is switched off, its last
sign-in on record is 2026-06-03, and on 2026-03-22 it said something did not fit. Dustin was asked at 4:30 AM ET to wake it,
sign in, turn its start on and look at the free storage; if that is full, his card's other choice was a USB stick.

## What it touches

`dm-kit/panel/start-malus.ps1`, `check_malus.py`, `check-config.json`, `tools/world-cli/pc.mjs`, two docs. New:
`dm-kit/build-test/world-backups/` (`move-backups.mjs`, `mover.mjs`, `disk-use.mjs`), `tools/test/backup-move.test.mjs`.
`check_malus.py` also gets the WFRP4e version pin (brief `wfrp4e-10-2-hold.md`).

## How to check it worked (the PC step)

No Foundry test may be running. Steps 1 to 3 of `docs/agents/pc-step.md`, then:

1. `python -m unittest discover -s dm-kit/panel -p "test_check_malus.py"`: OK.
2. `node dm-kit/build-test/world-backups/disk-use.mjs`: report its output whole.
3. `node dm-kit/build-test/world-backups/move-backups.mjs`: the list is world copies only, no `LINK`; it says what stays.
4. `node dm-kit/build-test/world-backups/move-backups.mjs --move`: ends `PASS`, C: has more room than before.
5. Run it a second time without `--move`: nothing left to move, or only what step 4 named as kept.
6. World CLI's side is proved by the next build's own test: the backup it takes first (`backupWorld`) prints a path under
   `J:\Malus Backups\malus-world-change`.
7. Start Malus's side is proved the next time Foundry is closed and started: `logs\start-malus.log` says
   `backup ok: J:\Malus Backups\malus-world\...`, and Check Malus's World backup row is green.

## Review

Two-axis code review before the push (2026-12-23). Fixed: the mover imported `tools/` by a path relative to itself, which
fails on the PC, where `dm-kit` is a link to J: (now tested with a link); it would have moved every folder in Foundry's
Backups, not only world copies; a delete that failed part-way was called "kept"; a hand-made copy with words after its date
counted as new once moved; a fallback to C: that could never run was taken out.
