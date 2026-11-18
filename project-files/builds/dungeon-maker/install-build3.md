# Install: dungeon maker build 3 (outdoor places by land, snow) + two build 2 fixes

Branch `cloud/dungeon-maker-b3` (made from main 9229f30). Thread: "Let the DM make maps on the fly".

## What changes
- `dm-kit/foundry/scene-maker-dungeon.js`: outdoor kinds village, farm, camp, clearing, road,
  riverbank, ruin (roads, squares, buildings with walls and one door, palisades, fences that
  block feet not eyes, fields, rivers with a bridge, trees, snow). Build 2 fixes: a fallen roof on
  an exit names the right room; no sump drawn inside a cistern pool.
- `dm-kit/foundry/scene-maker-themes.json`: outdoor looks (lands reikland, kislev, mountains,
  marsh, forest, south; outdoor makers human, dwarf, orc, goblin, beastmen; snow look; new
  code textures).
- `dm-kit/foundry/scene-maker.js`: the make section loads outdoor textures, outdoor scenes are
  not dark/underground (daylight follows the hour through `open`), fence walls keep sight 0,
  help lines list the outdoor kinds and `season`.
- DM kit `CLAUDE.md`: three exact replacements in `dm-kit-make-b3.md`.

## Steps on the PC
1. Create `%LOCALAPPDATA%\MalusRepoSync\PAUSE`. `git status` must be clean; `git pull`.
2. Check main's three files still equal the base: `git diff 9229f30 HEAD -- dm-kit/foundry/scene-maker.js dm-kit/foundry/scene-maker-dungeon.js dm-kit/foundry/scene-maker-themes.json` is empty (else stop and report).
3. `git fetch origin cloud/dungeon-maker-b3`, then for each of the three files:
   `git show FETCH_HEAD:project-files/builds/dungeon-maker/src/<file> > dm-kit/foundry/<file>` (UTF-8, LF; no checkout or switch).
4. Apply `dm-kit-make-b3.md` to the DM kit CLAUDE.md (backup `CLAUDE.md.pre-make-b3.bak` first).
5. `tools\deploy.ps1`, then `tools\deploy.ps1 -Check` shows no drift.
6. Test in Foundry with the Claude login only (never Dustin's password, never reload his window),
   every make with `go: false` and names starting "ZZ":
   - `make {place: "ZZ Hollerdorf", kind: "village", go: false}` and `{place: "ZZ Krasny", kind: "village", land: "kislev", go: false}`,
     `{place: "ZZ Farm", kind: "farm", season: "winter", go: false}`, `{place: "ZZ Camp", kind: "camp", by: "orc", land: "mountains", go: false}`,
     `{place: "ZZ Ford", kind: "riverbank", go: false}`, `{place: "ZZ Ruin", kind: "ruin", go: false}`.
   - One underground make to check build 2 still works, e.g. `{place: "ZZ Drains", kind: "sewer", go: false}`.
   - Check for each: time, 0 tokens, walls/doors/lights match the picture (look at it), darkness 0 and
     global light on for outdoor, fence walls have sight 0, background picture shows.
7. Delete only the ZZ scenes and their uploaded pictures made by this test.
8. Commit on main: "Dungeon maker build 3: outdoor places by land, snow (thread: Let the DM make maps on the fly)",
   push, delete PAUSE. Report timings and anything odd.
