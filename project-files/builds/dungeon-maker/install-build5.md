# Install: dungeon maker build 5 (fixes + ground with levels: plains, hills, passes, mountainsides, the wastes)

Branch `cloud/dungeon-maker-b5` (made from main fa0dffb). Thread: "Let the DM make maps on the fly".
Dustin asked (2026-11-18): "fix" (the build 4 test findings) and "procedural plains, hilly terrain
(like mountain passes, mountainous terrain, etc) chaos wastes".

## What changes
- `dm-kit/foundry/scene-maker-dungeon.js`:
  - Fixes: small pieces (ore, candles, chests, racks, banners) sized by their long side with a
    floor size, so they read; closed tents get round walls and a flap; open-sided stores are a tarp
    on four posts (FA awning cloth, code if it does not load); a mill on a river stands on the bank
    with a water wheel in the stream; reeds along river banks (drawn: no reed art); a ruined tower
    is a broken ring of wall.
  - New: ground with levels (`terrain` in a kind). A height field is cut into levels; where they
    meet is a cliff (walls with move blocked, sight/light/sound open) or a slope (walked). Roads
    always climb by slopes; every big piece of ground is reachable from the way in by a slope.
    Painted with the FA cliff and ridge strips (Elevation/Cliff_Paths, Ridge_and_Slope_Paths) laid
    along each line, light and shade on the slopes, scree at a cliff's foot, rock up high, boulders
    (with walls round them) and long grass.
  - New kinds: plains, hills, pass, mountainside (a switchback track), wastes (craters, sometimes
    a chasm, rock spurs). New land: "chaos wastes" (aliases "chaos", "the wastes"): looks only.
- `dm-kit/foundry/scene-maker-themes.json`: the kinds, the land, art keys cliff, slope, boulder,
  awning; banner/chest/candles/ore sizes.
- `dm-kit/foundry/scene-maker.js`: help text lists the new kinds.
- DM kit `CLAUDE.md`: three exact replacements in `dm-kit-make-b5.md`.

## Steps on the PC
1. Create `%LOCALAPPDATA%\MalusRepoSync\PAUSE`. `git status` must be clean; `git pull`.
2. `git diff fa0dffb HEAD -- dm-kit/foundry/scene-maker.js dm-kit/foundry/scene-maker-dungeon.js dm-kit/foundry/scene-maker-themes.json` must be empty (else stop and report).
3. `git fetch origin cloud/dungeon-maker-b5`, then for each of the three files:
   `git show FETCH_HEAD:project-files/builds/dungeon-maker/src/<file> > dm-kit/foundry/<file>` (UTF-8, LF; no checkout or switch).
   Same way bring over the folder `project-files/builds/dungeon-maker/` files from the branch, and every changed file
   under `project-memory/` (`git diff --name-only HEAD FETCH_HEAD -- project-memory`).
4. Check every `fa:` path in the themes file exists under `Data\` (report missing ones; the painter falls back to code for them).
5. Apply `dm-kit-make-b5.md` to the DM kit CLAUDE.md (backup `CLAUDE.md.pre-make-b5.bak` first).
6. `tools\deploy.ps1`, then `tools\deploy.ps1 -Check` shows no drift.
7. Test in Foundry with the Claude login only (never Dustin's password, never reload his window),
   every make with `go: false` and names starting "ZZ":
   `{place: "ZZ Plains", kind: "plains"}`, `{place: "ZZ Hills", kind: "hills"}`, `{place: "ZZ Pass", kind: "pass"}`,
   `{place: "ZZ Frost Pass", kind: "pass", land: "kislev", season: "winter"}`, `{place: "ZZ Mountainside", kind: "mountainside"}`,
   `{place: "ZZ Wastes", kind: "wastes"}`, `{place: "ZZ Chaos Camp", kind: "camp", by: "beastmen", land: "chaos wastes"}`,
   `{place: "ZZ Camp", kind: "camp"}`, `{place: "ZZ Warband", kind: "camp", by: "orc"}`, `{place: "ZZ Millford", kind: "riverbank"}`,
   `{place: "ZZ Ruin", kind: "ruin", size: "large"}`.
   For each: time, 0 tokens, walls/doors match the answer, look at the picture. Check in particular:
   cliff strips sit on the cliff walls with the rock face on the low side; a token cannot walk through a cliff
   but can see over it; slopes are walkable; the pass road never crosses a cliff; the camp stores show a tarp
   on posts; the mill wheel is in the water; banners, chests and racks are big enough to see.
   Take screenshots of the pass, the hills, the mountainside and the wastes and put them in
   `project-files/previews/b5/` (jpg, under 1 MB each).
8. Delete only the ZZ scenes and their uploaded pictures made by this test.
9. Commit on main: "Dungeon maker build 5: fixes, ground with levels, plains/hills/pass/mountainside/wastes (thread: Let the DM make maps on the fly)",
   push, delete PAUSE. Report timings and anything odd.
