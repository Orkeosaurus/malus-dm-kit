---
name: game-night-safety-build
description: World copies every 30 min in play + bridge closed to other pages: answers, state, PC step owed
metadata:
  type: project
---

Outage plan item 5 (review items 22, 24). Thread "Keep the world safe during game nights", 12-28. Brief
`project-files/briefs/game-night-safety.md`.

**State: LIVE, PC step PASSED 12-30 12:47 AM ET at main 8280129** (`node dm-kit/build-test/game-night-safety/test-safety.mjs`,
every line a pass; results in the brief's last section). Read on the PC: the database is 51.7 MB, 35,392 documents in
15 databases; a copy takes 1.3 s and opened first try; the scheduled task made its first copy by itself; J: 20.2 GB free
(the full set of 13 copies is about 650 MB). Owed, not blocking: Check Malus's World backup row seen at the next Start
Malus; a look at the copies the morning after a real night; his own Gamemaster window was not typed in (same address as
the window tested, no refusal logged).

**His yes to the PC test: "go" in the thread, 12-29 10:59 PM ET (don't ask again).**

**Dustin's card 12-28 2:09 AM ET, "Recc: all five as recommended" (don't re-ask):**
1. A copy every 30 minutes while Foundry is open and the world has changed (practice nights and his prep too).
2. The database (`data\`) and world.json only; Start Malus keeps its full copy.
3. Keep the newest 8 plus the last of each of the last 5 days.
4. A copy that won't open: two more tries, then dropped (set aside as `.failed`), older ones stay, Check Malus red.
5. Putting one back: a how-to page and a script, only on his word, Foundry closed, the live world moved aside, never deleted.

**As built.** `tools/play-copy.mjs` (started by the "Malus repo sync" task through `sync-hidden.vbs`, no new task) copies to
`J:\Malus Backups\malus-world-play`; due = any database file changed since the last proved copy and that copy is 28+ min
old (no login check). `tools/world-copy/leveldb.mjs` opens each copy as LevelDB does, pure Node, no package on the PC:
manifest, tables, checksums, journal, every document as JSON. `--prove <folder>` opens any copy, Start Malus's too;
`--list`. State: `J:\Malus\MalusRepoSync\play-copy.json`, `play-copy.log`. Put-back: `tools/world-copy/put-back.mjs`
(dry run without `--go`), page `docs/agents/world-put-back.md`; the live database goes to
`B:\Malus\FoundryVTT\set-aside\`; NOT on the PC allow-list, so the PC asks him; needs his TYPED word.
Bridge: `dm-kit/panel/origins.py`; answers Foundry's pages on the PC (localhost, 127.0.0.1, [::1] on `foundry_url`'s
port), its own pages, and programs with no Origin (tests, Check Malus, the MAGI board's curl); others get 403, one line
in `panel\logs\refused-origins.log`.

**Cloud proof:** 683 copies of a real LevelDB being written and compacted all opened (404 also opened by LevelDB
itself, same counts); about 1 in 5 needed a second try, which is normal.
**Not proved until the PC:** Windows file dates of open files, the scheduled start, Foundry's real windows against the
bridge rule (if the Gamemaster window is shut out, `git revert` the bridge commit). A real put-back onto the live world
is never tested; it waits for the day it is needed.
**Trap for later builds:** a new browser page that calls the bridge from anywhere but Foundry on localhost:30000 must be
added in `origins.py`, or it gets 403.

Related: [[world-backups]], [[off-c]], [[outage-work-plan]], [[project-review-pass3]], [[pc-unclean-restarts]]
