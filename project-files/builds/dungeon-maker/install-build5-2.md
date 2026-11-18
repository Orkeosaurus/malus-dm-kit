# Install: dungeon maker build 5.2 (follow-up to the build 5.1 test)

Branch `cloud/dungeon-maker-b5-2` (made from main 159b884). Thread: "Let the DM make maps on the fly".

## What changes (looks only; no DM kit text)
- Open-sided stores: only the cloth part of the FA tarp picture is drawn (`artFit.awning.crop`), so the
  tarp reaches its posts instead of falling short by the picture's transparent margins.
- Tent art drawn at 0.9 of its box (`artFit.tent.fit`), so the captain's pavilion's corners sit inside its wall.
- The camp's cooking pot is a 60% chance by design (themes `kinds.camp.square`), so a camp without one is not a bug.
- Sweep: 972 makes, 0 errors, none slow.

## Steps on the PC
1. Create `%LOCALAPPDATA%\MalusRepoSync\PAUSE`. `git status` must be clean; `git pull`.
2. `git diff 159b884 HEAD -- dm-kit/foundry/scene-maker-dungeon.js dm-kit/foundry/scene-maker-themes.json` must be empty (else stop and report).
3. `git fetch origin cloud/dungeon-maker-b5-2`, then for `scene-maker-dungeon.js` and `scene-maker-themes.json`:
   `git show FETCH_HEAD:project-files/builds/dungeon-maker/src/<file> > dm-kit/foundry/<file>` (UTF-8, LF; no checkout or switch).
   Same way bring over the changed files in `project-files/builds/dungeon-maker/` and `project-memory/`
   (`git diff --name-only HEAD FETCH_HEAD -- project-files/builds/dungeon-maker project-memory`).
4. `tools\deploy.ps1`, then `tools\deploy.ps1 -Check` shows no drift.
5. Test in Foundry with the Claude login only (never Dustin's password, never reload his window), `go: false`, names "ZZ":
   `{place: "ZZ Camp", kind: "camp"}`: the tarp over each open store reaches its four posts, and the captain's
   pavilion sits wholly inside its round wall. Make it two or three times if the first has no open store.
   Time each make, look at each picture, replace `project-files/previews/b5/camp-stores.*` with the new screenshot.
6. Delete only the ZZ scenes and their uploaded pictures made by this test.
7. Commit on main: "Dungeon maker build 5.2: tarp cloth crop, pavilion fit (thread: Let the DM make maps on the fly)",
   push, delete PAUSE. Report timings and anything odd.
