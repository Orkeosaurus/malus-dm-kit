# Build brief: Foundry 14.370 to 14.371

Thread "Review the whole project for changes" (Opus 5.6, 2026-12-22 ET). Suggestion 2 of the project review; Dustin:
"work on 1, 2, 6, 8" (11:54 PM ET). One PC step; no code change expected.

**Status: ready. Waits for Dustin's download of the installer, and for the backups to be off C: (`backups-off-c.md`).**

## Goal

The PC runs Foundry 14.371 with the same world, system and modules, and a way back to 14.370 that was made first.

## Why

[14.371](https://foundryvtt.com/releases/14.371) (2026-11-26) is a security release, "strongly" recommended for a game on a
public address, which this one is (port 30000).

## What the release changes, against what we run

Read 2026-12-23 in the installed WFRP4e 10.1.2, warhammer-lib and our own code.

| Change | Who it touches here | Finding |
| --- | --- | --- |
| A document can't be created with `keepId: true` when that id already exists | `sandbox.js`, `scene-maker.js`, `shop.js`, `import-macros.mjs` | Each creates only what is missing or was just deleted. The Scene Maker's `rebuild` and the sandbox reset are the ones to test |
| same | warhammer-lib's document hooks | It already keeps an id only when the id is free |
| same | warhammer-lib's premium content import | Its folders are made with kept ids and no check, so importing a module's content a SECOND time may fail. Not needed now; try it before the next premium import |
| Script macros written or edited by a player need a GM's approval | none | Our macros are made by the hidden Claude GM login |
| A macro's author is no longer its owner by itself | none | The author is a GM |
| Electron 45, so a full reinstall and no in-app update | the PC | Dustin downloads the installer; only his account can |

## Decisions

1. Same program folder, `G:\foundry\Foundry Virtual Tabletop`: Start Malus starts Foundry from there.
2. The game system and the modules are not updated with it (`wfrp4e-10-2-hold.md`). Nobody presses "Update All".
3. A way back first: a world backup, and a copy of the program folder and of Foundry's `Config` folder on J:.
4. The installer is Dustin's own download from foundryvtt.com, nothing from anywhere else. Its Windows signature is checked
   before it runs.

## Out of scope

WFRP4e 10.2, module updates, how players connect, and passwords (closed decisions).

## The PC step

1. `node tools/game-on.mjs` prints `off`. No other PC test is running. Dustin is at the PC (Windows may ask him to allow the
   installer).
2. The installer is in Downloads: `Get-AuthenticodeSignature` says `Valid`, and its file version is 14.371.
3. Close Foundry by its window (never kill it: the world's database is open). Port 30000 stops answering.
4. World backup to `J:\Malus Backups\malus-world-builds\malus-<date>_<time>-before-foundry-14371`; the program folder and
   `Config` to `J:\Malus Backups\foundry-14.370\`.
5. Run the installer into the same folder.
6. `node tools/start-foundry.mjs`: `PASS`. This also proves Start Malus's own backup lands on J:.
7. Foundry says 14.371, WFRP4e 10.1.2, and the module list is the one from before.

## How to check it worked

- `tools/deploy.ps1 -Check`: clean.
- The sandbox check: no worse than 12-19 (202 ok, 1 fail, 1 info).
- `node dm-kit/build-test/fight-engine/test-table-rules.mjs` and `node dm-kit/build-test/engaged/test-engaged.mjs`: as their
  last runs (37/37, 104/104).
- A Scene Maker `rebuild` of a sandbox map and a sandbox reset: both finish with no error (`keepId`).
- `node tools/world-change.mjs rehearse` of one existing file: World CLI still connects.
- Check Malus: no new red or yellow row.
- Dustin's own window opens and he can log in.

## The way back

Close Foundry, put the program folder back from `J:\Malus Backups\foundry-14.370\`, and the world from step 4 if Foundry says
it was last opened in a newer version.
