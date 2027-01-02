---
name: battlefields-build
description: Battlefields that remember (#189): LIVE; how it works, its art and why, the PC test's lessons
metadata:
  type: project
---

Thread "Build battlefields that remember" (`cmsg_01KARzM13gEMfH6PzGapfBBV1BdLvBQGsboDg3e37vQmij`), branch
`claude/project-thread-s42kpk`. Brief `project-files/briefs/places-that-age.md`, "Build 2 as built" (the full account).

**LIVE, PASSED 1-1 about 7:40 PM ET, fourth PC run** (on main since d1ccd9d; mended in 50e44ea and 9660c2d; his card "Yes, at
its turn in the line"), #189 closed. 45 checks in Foundry, sandbox check green (220 lines). Owed: his look at a sandbox
night (on `project-files/playtest/sandbox-night.md`).

**What it is:** when a real fight ends, blood (Critical Wounds), scorch (fire, a Blast) and each dead NPC stay on the map.
Time works only when the place is seen again: Scene Maker `open`, DM Helper `pass` on the map that is up, or
`marks {op: "list"}`. Nobody lives there: torn after 1 day, bones after 21, a few bones after 400. Somebody lives there:
cleaned up in a day, a stain for a week. Numbers: `STAGES` in `malus-narrator/marks-engine.js`; pictures: `LOOKS` there.
The DM's word: `marks {op: list | keep | age | clear | clean | door | place}`; guide part `dm-kit/guide/maps/battlefields.md`.

**Non-obvious:**
- A body past fresh: its token is put away (never deleted), a Tile lies there, and it is in the scene's `bodies` list that
  Reanimate reads, flagged `mark: true`. A PC's body is never touched.
- A broken door is only ever the DM's word (`marks door`); code never mends one.
- Peopled or wild is read off the map (`open` writes `peopled` on the scene from the catalogue's tags; a made village or
  farm). A book scene never opened through `open` counts as wild until the DM says `marks {op: "place", people: true}`.
- The one change to the fight's code: `fight-blast.js` calls the hook `malusBlast`.
- Tiles are paired with their marks by the mark id each Tile carries (a PC run once had two off their marks).
- The PC test does not move the game's clock: it makes the marks older instead.

**The art, and why (looked at on the PC, 1-1):** Foundry's `explosion.svg` read as a cartoon star stamped on the map, and the
dead one's own token picture, darkened, as a standing token switched off. So blood, scorch and a torn body are drawn by
code: `malus-narrator/art/blood.svg`, `scorch.svg` (white, the Tile's tint colours them), `body.svg`. A Bestial creature's
torn body still is its own picture darkened. Bones and splinters are the free packs'. To try new art without the PC:
render the SVG on a green grid with Playwright in the cloud; that showed what the PC later confirmed.

**Lessons for a test that takes pictures:** reading the canvas (`renderer.extract`) paints only what is on screen; use the
browser's own screenshot (`cdp ... Page.captureScreenshot`, `effects/fx-lib.mjs`) with `body > :not(#board)` hidden, or
open windows cover the map. A "picture differs from the last" check proves nothing about what is in it: somebody looks.

**#212 (the fresh red splat over old bones in a Gamemaster's window): LIVE, PASSED, closed 1-1** ([[small-bugs-jan2-build]]);
not seen in a player's own window. Small things kept: the splinters are one plank at every age; the drawn body is flatter than the packs' skeletons.

Related: [[ruins-age-build]], [[build-queue]], [[summoning-build]]
