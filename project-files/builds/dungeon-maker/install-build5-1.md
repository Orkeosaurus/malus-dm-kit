# Install: dungeon maker build 5.1 (follow-up to the build 5 test)

Branch `cloud/dungeon-maker-b5-1` (made from main b6cd2b2). Thread: "Let the DM make maps on the fly".

## What changes (engine and looks only; no DM kit text)
- Ramps: when high ground is cut off, a slope is opened first on a piece that borders ground feet can
  already reach (the Frost Pass case). Cloud check: 0 of 300 makes (pass, hills, mountainside, wastes,
  plains x 4 lands) leave ground reachable only by climbing; before, 4 of 25 passes did.
- Open-sided stores: the FA tarp is stretched post to post, turned the long way.
- Tent art sized by the average of its box, so a square pavilion stays inside its round wall.
- Nothing (boulders, yard things) is placed under a tree's canopy.
- Banners at least 2.2 squares long, weapon racks 1.6.
- Rock spurs: any place in the "chaos wastes" land gets them (camps too), clear of roads, buildings,
  the square and pits; drawn bigger.
- Sweep: 972 makes, 0 errors.

## Steps on the PC
1. Create `%LOCALAPPDATA%\MalusRepoSync\PAUSE`. `git status` must be clean; `git pull`.
2. `git diff b6cd2b2 HEAD -- dm-kit/foundry/scene-maker-dungeon.js dm-kit/foundry/scene-maker-themes.json` must be empty (else stop and report).
3. `git fetch origin cloud/dungeon-maker-b5-1`, then for `scene-maker-dungeon.js` and `scene-maker-themes.json`:
   `git show FETCH_HEAD:project-files/builds/dungeon-maker/src/<file> > dm-kit/foundry/<file>` (UTF-8, LF; no checkout or switch).
   Same way bring over the changed files in `project-files/builds/dungeon-maker/` and `project-memory/`
   (`git diff --name-only HEAD FETCH_HEAD -- project-files/builds/dungeon-maker project-memory`).
4. `tools\deploy.ps1`, then `tools\deploy.ps1 -Check` shows no drift.
5. Test in Foundry with the Claude login only (never Dustin's password, never reload his window), `go: false`, names "ZZ":
   `{place: "ZZ Frost Pass", kind: "pass", land: "kislev", season: "winter"}` (the answer must not say "reached only by climbing";
   check a token can walk from the road up to the north heights), `{place: "ZZ Camp", kind: "camp"}` (tarp reaches its posts,
   captain's pavilion inside its wall, banner/rack readable), `{place: "ZZ Chaos Camp", kind: "camp", by: "beastmen", land: "chaos wastes"}`
   (rock spurs show), `{place: "ZZ Hills", kind: "hills"}` (no boulder under a tree). Time each, look at each picture.
   Replace the screenshots in `project-files/previews/b5/` where they changed.
6. Delete only the ZZ scenes and their uploaded pictures made by this test.
7. Commit on main: "Dungeon maker build 5.1: ramps to cut-off high ground, tarp, pavilion, spurs (thread: Let the DM make maps on the fly)",
   push, delete PAUSE. Report timings and anything odd.
