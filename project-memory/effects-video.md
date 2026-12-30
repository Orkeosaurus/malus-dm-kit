---
name: effects-video
description: The video of all 72 map effects (12-30): where it is, how to refilm or recut it
metadata:
  type: project
---

Dustin, 12-30 3:14 AM ET: "create a video showing all of the effects". Made the same night:
`/mnt/project-files/effects-video/every-effect.mp4` (4:34, 1080p, silent: the effects have no sound), 72 captioned shots
in eight parts (chapters in the file). Attached in thread `cmsg_01KARzM13gEMfH6PzGapfBBVEETkM2rwjwqSppkhmLTyXg`; closed on his "ok" (12-30 4:05 AM ET), nothing owed.

**Refilm (PC, about 10 minutes, needs a turn in the PC line):** `node dm-kit/build-test/effects-video/film.mjs` (`--look` stills first,
`--only id,id`). The shot list `shots.mjs` is planned by the game's own code from its own table, so a new effect joins by itself;
`tools/test/effects-video.test.mjs` fails if one is left out. It plays in the hidden Claude login only, with tokens that exist only in that
window, on the sandbox map Kettleford, after its own world backup. Clips land in `J:\warhammer fantasy roleplay\Malus effects video\`
(12-30's good run: `2026-12-30_0330`).

**Recut (cloud, one minute):** copy the clips over, `node project-files/effects-video/cut.mjs <clips> <out.mp4>`.

**Traps:**
- The screen shake moves the player's window, not the map's picture, so a recording of the map never holds it. The cut adds it from the
  game's own numbers (`SHAKE`): Critical Wound, pistol, cannon.
- Fire, Smoke, Glow and the Lore of Light's mark outlast the film's limit; the cut fades them at 5 s. The shot filmed after a long one starts with
  the last one still fading: `START_AT` in the cut.
- The first time a Gamemaster login views a sandbox map, two modules save their default flags on it (Simple Weather, Isometric
  Perspective). Happened 12-30 on Kettleford, The Drip Cave, The Old Hold and The Tusk Camp; no visible effect, left in place.

Related: [[effects-design]], [[effects-build-2]], [[trailer]]
