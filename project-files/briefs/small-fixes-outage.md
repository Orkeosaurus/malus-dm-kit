# Small fixes from the outage list (outage item 4)

Status: LIVE, PC step PASSED 2026-12-30 (main 28149cb). Thread "Make the small fixes from the outage list".

PC step, 12-30 8:09 to 8:50 AM ET: the 8 notes copied aside (`J:\Malus Backups\player-notes\2026-12-30_080944`), the
build taken in, all 8 put back unchanged, git holds none of them. Panel tests 2,492 OK; Sandbox check all 216 lines
green with nobody playing (`do-options` green); token placement 29 of 29; NPC movement 39 of 39; tastes and players'
guide pass (the journal's commands page lists `/tastes` and `/food`); spotlight 31 of 31 on a bridge started after the
build came in. Not proved on the PC: the quiet line's second telling (the unit tests hold it, 37 OK there) and #84
with the Gamemaster window covered (the movement tests ran as they are). `keep-notes.mjs` asks git in the clone's top
folder, since `dm-kit` is a link on the PC.

Dustin picked it on the outage plan's card ("Recc: all twelve, as ranked", 12-28). It gathers review items 18, 26
and 28 (the project review of 12-22 and its third pass of 12-25) and the last piece of #84.

## The five fixes

1. **The quiet-player reminder repeats within a night** (review 18). `dm-kit/panel/spotlight.py` `due` told the DM
   once a night that a player "has had little of the table". Now it tells it again each `quiet_window` minutes (30)
   while that player is still under half an even share and has not had their moment. Decision 10 of practice
   players stands: nothing after their moment, nothing in a fight, nothing in their note. `shift` (the PC test's
   clock switch) moves the new `quiet_at` too. The guide part `guide/session/spotlight.md` is unchanged: it is 4
   bytes under its 3,000 cap, and the DM needs no new rule to act on a line it already knows.
2. **The Sandbox check's `do-options` false alarm** (review 28). The check runs only with no player in the game, so
   `> Do: options <copy>` rightly answers "failed: ...'s player is not in the game: nothing was shown". The line's
   `expect` allowed that answer, but every Do line that answers "failed" was red before `expect` was read. The line
   is now `refusal: true` with its own `bad` (not loaded, switched off, no such form), like the Advantage line. The
   rule is a pure helper, `doFault`, in `dm-kit/foundry/sandbox-check.js`.
3. **#84's last piece, `tokenMid`.** `dm-kit/foundry/scene-maker.js` `tokenMid` read where the window draws a token.
   A covered Gamemaster window plays a walk late, so a move's start could be one move behind. It reads the stored
   place (`_source`) now, as `npc.js` `placeOf` and `standMid` do. `fight-blast.js` and `do.js` still read the drawn
   place (named in `project-memory/token-update-traps.md`); they were not on this list.
4. **Taste notes are no longer committed** (review 26). Session zero tells each player their note "is kept on the
   host's PC", but the sync job committed `dm-kit/players/*.md` to GitHub. `.gitignore` and `tools/check-commit.sh`
   now keep out every note and spotlight sheet in `dm-kit/players/` and `dm-kit/players/practice/`; the folder's
   `README.md` and `_template.md` stay. The eight tracked files left the index (`git rm --cached`).
   `dm-kit/build-test/player-notes/keep-notes.mjs` copies the notes aside and puts them back.
5. **The players' guide gains `/tastes` and `/food`** in its commands table (`dm-kit/players-guide.md`).

## Out of scope, and left as it is

- The notes that were committed before stay in the repo's history on GitHub (a private repo). Taking them out
  means rewriting history, which is Dustin's call.
- The notes now have no backup but the `aside` copies. Nothing copies them on a schedule.
- Review 28's other half (findings carry no open or fixed mark).
- A quiet player who has already had their moment gets no line, as decision 10 has it.

## Checked in the cloud

- Panel tests 2,388 green, node tests 2,925 green (run with the note files moved off the clone, as a fresh clone
  has it), timeline and adventure tests green, the four changed scripts lint clean, `check.json` parses.
- New tests: three in `test_spotlight.py` (a second and third telling, none once they talk or have had theirs, an
  old sheet and the moved clock); two in `sandbox-check.test.mjs`; one in `scene-maker-place.test.mjs` (a move
  starts from the stored place); two in `check-commit.test.mjs`; four in `keep-notes.test.mjs`.

## The PC step (in this order; `docs/agents/pc-step.md` for the rest)

The merge of this branch REMOVES the eight tracked note files from the live folder, because git held them. So:

1. `node tools/game-on.mjs` prints `off`.
2. The cloud thread pushes `dm-kit/build-test/player-notes/keep-notes.mjs` alone to main (a new file that nothing
   loads). The PC syncs, which also commits and pushes what the PC wrote:
   `powershell -NoProfile -ExecutionPolicy Bypass -File tools/sync-to-repo.ps1 -Commit -Push`.
3. `node dm-kit/build-test/player-notes/keep-notes.mjs aside` prints how many it copied and where
   (`J:\Malus Backups\player-notes\<date_time>`). Expect 8 or more.
4. The cloud thread rebases this branch on main and pushes it to main. A note the PC changed since 12-27 stays
   out of git in that rebase; the file itself is in step 3's copy.
5. The PC syncs again (takes the build in; git removes the note files). Then
   `node dm-kit/build-test/player-notes/keep-notes.mjs back` (expect step 3's count put back) and `... check`
   (expect both lines `ok`).
6. `tools/deploy.ps1`, then `-Check` until clean; `reload-gm.mjs --if-stale`.
7. The real tests:
   - `python -m unittest discover -s dm-kit/panel -p "test_*.py"`.
   - `node dm-kit/build-test/sandbox/test-check.mjs`: every line green with no Gamemaster window open, `do-options`
     among them (it was the one red line of 215 or 216).
   - `node dm-kit/build-test/practice/test-spotlight.mjs`: as before (it reads the quiet line's first telling; the
     unit tests hold the repeat).
   - `node dm-kit/build-test/npc-movement/test-movement.mjs` and `dm-kit/build-test/token-placement/test-placement.mjs`
     as they are, once with the Gamemaster window covered: every walk ends where its line says (#84's check).
   - `node dm-kit/build-test/tastes/test-tastes.mjs` and `dm-kit/build-test/players-guide/test-guide.mjs`: the notes
     still open, the journal's commands page lists `/tastes` and `/food`.
8. `git status` on the PC shows no note as changed or new after a practice night's start.
