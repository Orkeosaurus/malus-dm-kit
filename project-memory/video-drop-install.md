---
name: video-drop-install
description: "Video-findings builds (accounts, who-has, due, sheet-check, pages, geo, travel stages, downtime) installed and Foundry-tested 2026-11-17; open bugs found"
metadata:
  node_type: memory
  type: project
  originSessionId: c70d7467-f173-45ad-8dff-35d888790f45
  modified: 2026-11-18T04:59:16.212Z
---

Installed 2026-11-17 22:30 (local) from build-test\video-drop (`python deploy_video.py build` then `install`). World backup: FoundryVTT\Backups\malus-world-builds\malus-2026-11-17_2230_pre-video; `.pre-video.bak` beside every replaced file. Nothing committed to the repo yet (brief said wait).

Round 2 (same night): fix1.py applied (backups *.pre-video-fix1.bak beside both dm-helper.js copies and panel\watch.py) and re-tested in Foundry: the four bugs below are FIXED (weather uses the season column, Events key "event", holderCheck searches other tutorial copies, pass takes tutorial:true, injuries print "N days", sheet-check names weightless items). Lambert has no player login, so `sheet-check` and other PC lists skip him. The old build-test\video-drop\test\procedures.test.mjs now fails 4/8 on purpose-changed wording/season (needs updating in the cloud). Modifier audit result: Malus DM\digests\foundry-auto-modifiers.md (sheet dialog and gold button compute identically; differences are only what the player ticks in the dialog).

Round 3 (2026-11-18 ~23:30 local): fix2 applied (gold button passes "+N SB" as successBonus; CLAUDE.md points at the modifier digest; backups *.pre-video-fix2.bak), records 15/15, procedures 9/9. Panel bridge restarted on the new bridge.py/watch.py (huddle/break table state and early beat both verified live in tutorial mode); config backups in build-test\round3-backup. DM rehearsal results: gmcraft-test\r3-rehearsal-summary.md (scenario 7, warning before a hireling goes off alone, FAILED; small Rule Zero slips about coin and positions; lists Fortune under failed rolls despite the new rule).

Round 4 (2026-11-18 ~00:00 local, last round): fix3.py applied with --cap (CLAUDE.md 93,939 bytes; backup CLAUDE.md.pre-video-fix3.bak). The -30/+60 cap is real: Core p. 162 "Combining Difficulties". Re-rehearsal results in gmcraft-test\r4-rehearsal-summary.md (scenario 7 now passes; scenario 1 still has one small reading in a whisper). Repo commit 24e9fb9 pushed (the 15-minute "Malus repo sync" task had already pushed fixes 1-2 and the procedures). Snapshots and restore scripts for this kind of test: build-test\round4-backup (snap4/deep start and end, dmkit-manifest). Open: Ninjo `toggle-token-condition {active:false}` on a WFRP4e Condition ADDS a level (Fatigued 1 -> 3), not yet in the guide; headless DM can run read-only Bash because --allowedTools only pre-approves (smallest block: `--disallowedTools Bash` in bridge.py, not made).

Bugs found in the first real-Foundry test (fixed in round 2):
- travel {stage} hangs: `game.wfrp4e.tables.findTable("weather")` returns a multi-column object over the four EiS seasonal tables (column flags "Autumn"/"Spring"/"Summer"/"Winter", capitalised); its roll() opens a pick-a-table dialog on the Claude client (where Ninjo DM calls run). `findTable("weather", "Autumn")` and Calendaria `api.getCurrentSeason().name` ("Autumn") are the way round it.
- accounts holderCheck never looks at tutorial copies for "elsewhere"; `pass`'s dawn block covers campaign PCs and hirelings only (no tutorial option).
- Core Events table key is "event", not "events" (helper still finds it by the name "Events Table").
- Real PCs Gundrik, Miri and Lambert (and their tutorial copies) have career trappings with empty encumbrance, so WFRP4e shows encumbrance NaN; sheet-check prints "enc NaN/x" and never flags it. Not touched; Dustin's call.

Test-method notes: in v14 the ActiveEffect duration is {value, units, expiry, expired} plus label/remaining; WFRP4e autoCalc lives at system.settings.autoCalc (system.autoCalc is a getter). Every calendar move makes Simple Weather post a public "Today's Weather" card per day (lands in the digest as Table chat) and stack "Overwrite existing forecasts?" dialogs on the Claude client; I restored simple-weather.lastWeatherData/forecasts from the backup's data\settings\*.log (plain JSON records). Creating any actor (even a creature) on the Claude client pops "Add Basic Skills". See [[dm-alerts-design]], [[foundry-bridge-quirks]].
