# Build brief: game night safety (the world copied in play, the bridge closed to other pages)

Thread "Keep the world safe during game nights" (Fable 5.2, 2026-12-28). Items 22 and 24 of the third project review
(`project-memory/project-review-pass3.md`), item 5 of the outage work plan, which Dustin took whole ("Recc: all twelve, as
ranked", 12-28 2:03 AM ET). Built in the cloud during the power cut, on branch `claude/project-thread-06sh63`.

**Status: LIVE, PC step PASSED 2026-12-30 12:47 AM ET at 8280129** (on Dustin's "go", 12-29 10:59 PM ET). Results under
"PC step" at the end. Owed, none of them blocking: Check Malus's row seen at the next Start Malus; a morning-after look
at a real night's copies.

## Goal

1. A crash, a power cut or a disk fault during a night costs at most half an hour of play: the world is copied while
   Foundry runs, to another disk, and each copy is proved to open before it counts.
2. A web page that is not the game can no longer read the DM's bridge or post to it.

## Why

- The world was copied only when Start Malus ran. The PC stopped without a shutdown eight times from 12-10 to 12-17, lost
  power three times on 12-27, and Windows logged a hardware error on the world's own disk on 12-25
  (`project-memory/pc-unclean-restarts.md`). No copy had ever been opened to see that it was good, and no whole-world
  put-back was on record.
- The bridge (port 30777) answered every web origin (`Access-Control-Allow-Origin: *`, no check of who asks). It listens
  on the PC only, but any page open in a browser on the PC could call it: read `/state`, post `/say` as a player.

## Decisions

Dustin's card, 2026-12-28 2:09 AM ET: **"Recc: all five as recommended"**. Do not ask again.

1. **When.** Every 30 minutes while the world has changed since the last copy. Built as: a copy is due when any file of
   the database differs (name, size or date) from what the newest proved copy was made from, and that copy is 28
   minutes old or more. So practice nights and his own prep are covered, an open but idle Foundry makes no copies, and
   the last writes of a night get one more copy after Foundry closes. No check of who is logged in: it needs no hidden
   login and no Foundry answer.
2. **What.** The database (`data\`, one LevelDB folder per kind of document) and `world.json`. Start Malus goes on making
   its full copy of the folder at each start.
3. **Keep.** The newest 8, plus the last one of each of the last 5 days that have one.
4. **A copy that will not open** is copied again, three tries in all (each database folder by itself). After that it is
   set aside as `<name>.failed` (one at most), the older good copies stay, the job tries again on its next run, and Check
   Malus's World backup row is red until a copy opens.
5. **Putting one back.** `tools/world-copy/put-back.mjs` and the page `docs/agents/world-put-back.md`: only on his typed
   word, Foundry closed; the live database is moved to `B:\Malus\FoundryVTT\set-aside\`, never deleted; the world is
   opened in place afterwards and put back as it was if the copy did not arrive whole. The script is NOT on the PC
   step's allow-list (`.claude/settings.json` changes only on his word), so the PC asks him when it runs for real.

Made by the build, from his rules:

6. **Where.** `J:\Malus Backups\malus-world-play` (`play_backups` in `check-config.json`): J:, another disk than the world
   (B:), never C: (`off-c.md`, `backups-off-c.md`). State and log: `J:\Malus\MalusRepoSync\play-copy.json`, `play-copy.log`.
7. **What starts it.** The scheduled task "Malus repo sync", every 15 minutes, through `tools\sync-hidden.vbs`, beside the
   weekly copy. A run with nothing due reads the folder's file sizes and ends. No new task, no Windows change.
8. **What "opens" means.** `tools/world-copy/leveldb.mjs` opens each database the way LevelDB does, with nothing but Node:
   `CURRENT` names the `MANIFEST`, the `MANIFEST` names the live tables and the journal; every table must be there at its
   stated size, every block and every journal record must pass its checksum, the journal the `MANIFEST` counts on must be
   there, and every document must read as JSON. A half-written last journal line is dropped, as LevelDB drops it. A copy
   gets its final name and its `copy.json` (what it holds, by kind) only after that.
   No package is needed on the PC, and Foundry's own files are not leaned on.
9. **A copy taken while Foundry writes.** The files that name the rest are copied first, then the tables, the journal
   last; if LevelDB reorganised the database meanwhile, that folder is copied again. Tried in the cloud against a real
   LevelDB being written and compacted as fast as it goes: 683 copies, every one opened (by this reader, and 404 of them
   by LevelDB itself with the same count); about one in five needed its second try.
10. **Room.** A copy is not started when J: has less than three times the database's size plus 256 MB free; that is a
    red row, not a silent skip.
11. **The bridge answers** (`dm-kit/panel/origins.py`): Foundry's pages on this PC under each of the PC's names for itself
    (`localhost`, `127.0.0.1`, `[::1]`) on the port of `foundry_url` in `check-config.json`; its own two pages; and a
    program that is not a browser page (no `Origin`: the tests, Check Malus, the MAGI board's curl, PC-step scripts).
    Refused with 403, before the request's body is read: any other `Origin`, `null` included; a request a browser marks
    as coming from another site with no `Origin` (a picture or script tag, a form), except a plain link to
    `/sandbox-check-page` or `/practice-page`; and a `Host` that is not this PC (a site's name made to point at
    127.0.0.1). The answer to the game names the game's own origin, never `*`; a refusal carries no CORS header.
12. **A refusal is logged**, one line in `panel\logs\refused-origins.log`, so a window of ours that was wrongly shut
    out shows up in the PC step and not at the table.
13. **A player's window opened by another address** (the public address, on the PC itself) is refused like any other
    site. Its panel then relays through the Gamemaster window, as it does on a player's own computer (`panel.js`: a
    failed direct call switches it to the relay). Every window the kit opens uses `http://localhost:30000`.

## Out of scope

- Proving Start Malus's full copies at each start (the tool can: `node tools/play-copy.mjs --prove <folder>`; the PC
  test proves the newest once).
- Copies off the PC (the weekly OneDrive zip stays as it is, of Start Malus's copies).
- A password or token on the bridge. Programs on the PC can still call it, as before.
- Putting the DM's own records (campaign log, cards) back to the hour of a world copy: git holds those.
- The DM's guide: nothing for the DM here, no line added.

## What it touches

New: `tools/play-copy.mjs`, `tools/world-copy/` (`leveldb.mjs`, `copy.mjs`, `put-back.mjs`), `dm-kit/panel/origins.py`,
`dm-kit/panel/test_origins.py`, `tools/test/world-copy.test.mjs` and its fixture (a small database written by LevelDB
itself), `dm-kit/build-test/game-night-safety/test-safety.mjs`, `docs/agents/world-put-back.md`.
Changed: `dm-kit/panel/bridge.py`, `bridge_routes.py` (every answer goes through `_allowed`), `check_malus.py` and
`check-config.json` (the World backup row), `tools/sync-hidden.vbs`, `test_chat_story.py`, `test_check_malus.py`, `CLAUDE.md`.

## Checked in the cloud

Panel tests, node tests (the code checker among them), `node --check` on each new script. The stress run of decision 9.
Not proved in the cloud: anything on Windows (the scheduled start, NTFS file dates of an open file, a move of a folder
Foundry had open), and the game's real windows against the new rule.

## Review

Two-axis code review before the push (2026-12-28). Fixed: a damaged journal line that was all there passed as "cut
off" and its writes were dropped without a word (now only a line that runs past the file's end is cut off); a folder
reorganised during all three tries could pass on what the last try left; a copy needed the journal its MANIFEST names
"or a later one" (now that very one); a slow copy could be removed as a leftover by the next run; the put-back's way
back could stop half-way without saying where the database was; `--world` pointed at the live world skipped the
"Foundry closed" check; a new rename gets a few tries (virus scans); a table's side blocks are checksummed too; the red
row could hide behind a yellow one, and now comes first; Check Malus names a copy job that has not run for an hour; a
bridge page can no longer be opened in another site's frame; the refusal log stops at 1 MB.
Left as they are: copies are named `malus-...` like Start Malus's own, whatever the world's id; a browser too old to say
where a request came from (no `Sec-Fetch-Site`) can still send a GET it cannot read the answer to.
For the PC step to show: that Foundry lets its open database files be read at all (Start Malus and World CLI copy them
the same way, so it should).

## How to check it worked (the PC step)

Foundry and the bridge running, no player in. Steps 1 to 3 of `docs/agents/pc-step.md`; the bridge must be the new one
(restart it the way the step does for a bridge change), then:

1. `python -m unittest discover -s dm-kit/panel -p "test_origins.py"` and `-p "test_check_malus.py"`: OK.
2. `node dm-kit/build-test/game-night-safety/test-safety.mjs`: ends `PASS game night safety`. It makes one real copy of
   the running world on J: and opens it, counts its actors, scenes, journals and items against Foundry's own, tries the
   put-back on a throwaway world under `J:\Malus\Temp` (never the live one), and asks the bridge as the game, as a
   program and as three other sites. Report its lines whole: how long the copy took and its size matter (decision 3's
   room on J:).
3. **Dustin's Gamemaster window still works**: after its reload (`reload-gm.mjs`), a sandbox line typed there gets the
   DM's answer in chat with its voice, and `panel\logs\refused-origins.log` has no line besides the test's own tries.
   If it has one, that window is shut out: `git revert` the bridge commit, push, and report the line.
4. **The task makes copies by itself**: with Foundry open, change something in the sandbox (move a sandbox token), then
   `schtasks /Run /TN "Malus repo sync"`; within a minute `node tools/play-copy.mjs --list` shows a new copy and no
   window flashed. A second run straight after adds none ("the last copy is 0 min old" in `play-copy.log`).
5. Check Malus's World backup row is green and ends "... made in play, the newest ... ago, each opened".
6. Owed after a real night (not part of the pass): `--list` the morning after shows a copy about every 30 minutes of
   play, and J:'s free room is told to Dustin.

Not tested for real, on purpose: a put-back onto the live world. It waits for the day it is needed, or his word.

## PC step, 2026-12-30 12:46 to 12:48 AM ET, at 8280129

Sync green, deploy clean, bridge restarted, `test_origins.py` (13) and `test_check_malus.py` (99) OK.
`test-safety.mjs`: `PASS game night safety`, every line a pass.
- The world's database is 51.7 MB, 35,392 documents in 15 databases; a copy of it, running, took 1.3 s and opened
  on its first try. Its actors, scenes and journals count the same as Foundry's own (314, 221, 196).
- Start Malus's newest backup opened too (35,348 documents).
- The scheduled task made the first copy by itself 3 seconds after the merge (`malus-2026-12-30_004644`), no window; a
  second run found nothing changed and made none.
- Put-back on a throwaway world: done, the old database set aside whole and opening; refused with Foundry running.
- The bridge: a program 200 with no CORS header; the game's page 200 and named; example.com, localhost:8080 and `null`
  403 on GET and POST; a tag on another site 403; the hidden Claude login's Foundry window still reads `/health` and
  opens `/events`. `refused-origins.log` held the test's ten tries and nothing else.
- Room: J: 20.2 GB free, B: 63.4 GB; the full set of up to 13 copies is about 650 MB.
Not run: a DM answer with voice in Dustin's own Gamemaster window (the same address as the window tested; no refusal
logged); a new Check Malus run for the row.
