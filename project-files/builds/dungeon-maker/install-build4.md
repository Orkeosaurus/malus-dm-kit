# Install: dungeon maker build 4 (pre-made art first) + greenskin huts

Branch `cloud/dungeon-maker-b4` (made from main 3cf703e). Thread: "Let the DM make maps on the fly".
Dustin's rule (2026-11-18): "dont draw for maps if theres a better pre-made option".

## What changes
- `dm-kit/foundry/scene-maker-dungeon.js`: the painter draws Forgotten Adventures art first
  (themes `art` + `artFit`): trees (leafy, fir, bare), palisades, fences, log bridge, ruin walls,
  rubble, tents, furniture, barrels, crates, carts, wells, statues, bones, hay bedding, cobwebs,
  puddles, refuse, stalagmites. Code drawing stays only where no piece loaded. Lit fire pits and
  braziers get a JB2A moving fire tile and are drawn cold underneath (`fireTiles`).
  Orc, goblin and beastmen places get hide huts (ring walls, a flap door, their own purposes:
  warband, goblin tribe, herd), stakes with skulls, a fighting pit / fire pit / totem ring.
- `dm-kit/foundry/scene-maker-themes.json`: art tables, ground/path/water/roof textures from FA,
  greenskin outdoor makers.
- `dm-kit/foundry/scene-maker.js`: loads the art each made place needs (all at once, cached),
  puts the moving fire tile over a cold pit, answer says how many art files were used.
- DM kit `CLAUDE.md`: two exact replacements in `dm-kit-make-b4.md`.
- Documents: `project-files/workflow-rules/project-instructions.md` (the new rule line),
  `project-memory/` (memory mirror).

All art paths are under `Data\assets\fa-free` (fetched 2026-11-18; 15 leafy trees + 68 pieces
added today) and `modules/JB2A_DnD5e`. List: `art/art-list.txt` and `art/picked.json`.

## Steps on the PC
1. Create `%LOCALAPPDATA%\MalusRepoSync\PAUSE`. `git status` must be clean; `git pull`.
2. `git diff 3cf703e HEAD -- dm-kit/foundry/scene-maker.js dm-kit/foundry/scene-maker-dungeon.js dm-kit/foundry/scene-maker-themes.json` must be empty (else stop and report).
3. `git fetch origin cloud/dungeon-maker-b4`, then for each of the three files:
   `git show FETCH_HEAD:project-files/builds/dungeon-maker/src/<file> > dm-kit/foundry/<file>` (UTF-8, LF; no checkout or switch).
   Same way bring over `project-files/workflow-rules/project-instructions.md`, every changed file under
   `project-memory/` (`git diff --name-only HEAD FETCH_HEAD -- project-memory`), and the folder
   `project-files/builds/dungeon-maker/` files from the branch (install notes, art lists, src).
4. Check every `fa:` path in the themes file exists under `Data\` (report missing ones; the painter falls back to code for them).
5. Apply `dm-kit-make-b4.md` to the DM kit CLAUDE.md (backup `CLAUDE.md.pre-make-b4.bak` first).
6. `tools\deploy.ps1`, then `tools\deploy.ps1 -Check` shows no drift.
7. Test in Foundry with the Claude login only (never Dustin's password, never reload his window),
   every make with `go: false` and names starting "ZZ":
   `{place: "ZZ Hollerdorf", kind: "village"}`, `{place: "ZZ Krasny", kind: "village", land: "kislev"}`,
   `{place: "ZZ Camp", kind: "camp"}`, `{place: "ZZ Warband", kind: "camp", by: "orc"}`,
   `{place: "ZZ Ford", kind: "riverbank"}`, `{place: "ZZ Ruin", kind: "ruin", land: "forest"}`,
   `{place: "ZZ Hold", kind: "dungeon", by: "dwarf", purpose: "hold"}`, `{place: "ZZ Den", kind: "cave", by: "goblin", purpose: "lair"}`.
   For each: time (first and second make of the same look), 0 tokens, walls/doors/lights match,
   the picture shows the art (look at it), the camp and den fires have a moving fire tile, answer text sane.
8. Delete only the ZZ scenes and their uploaded pictures made by this test.
9. Commit on main: "Dungeon maker build 4: pre-made art first, greenskin huts (thread: Let the DM make maps on the fly)",
   push, delete PAUSE. Report timings and anything odd.
