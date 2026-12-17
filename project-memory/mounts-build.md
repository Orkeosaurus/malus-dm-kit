---
name: mounts-build
description: Mounts #111 Build 1 (owning and riding a mount): PASSED 12-17, what was built, the calls made, what the PC runs taught
---

Thread "Build mounts Build 1" (2026-12-16/17; ran on Opus 5.5, not Fable). Brief `project-files/briefs/mounts.md`;
design answers in [[mounts-design]], book/system facts in [[mounts-facts]].

**Status: LIVE, PASSED 2026-12-17** (PC run 3 at b7b0ba9: test-mounts.mjs 67 PASS 0 FAIL, sandbox check 197/197,
campaign PCs unchanged). Main c5e53b0 (build), 646ca7c (review fixes), fd6eefc (run 1 fixes), b7b0ba9 (run 2 fixes).
On Dustin's decision card "Run it now" (12-17 08:21Z). #111 stays open for B2 (mounted fights, NPC riders) and B3
(skycraft). Backups: malus-20261217-082455 (run 1), -084121 (run 2), -085507 (run 3 + copy fix).
PC step: `node dm-kit/build-test/mounts/test-mounts.mjs` then `node dm-kit/build-test/sandbox/test-check.mjs`.

**Where it lives:** malus-narrator `mount-engine.js` (pure) and `mount.js` (carry, panel row, arrive on new maps,
paid/sold from shop.js, careDawn from food.js, pace for DM Helper `travel {pace, hours}`, NPC `> Do: mount|dismount`
via do.js). Guide part `guide/mounts/riding.md` (brought by event `mount`; tool `DM Helper/food/care`; words). One
Look-ups row in the guide.

**Calls made in the build (told to Dustin):**
- The carry runs in the table GM window on any scene; a PC rides along only when its own player moved the mount or
  the Gamemaster's own hand did. A GM window's tool can't move a mount a PC rides (preMoveToken, like #110); Scene
  Maker refuses to walk one. A move to the rider's seat (the system's own hook) always passes.
- After its rider moves, a horse within a third of a square but not exact settles exactly onto the seat (never the
  rider): run 1 saw 4 px drift from an arrow key's shift-then-snap.
- A same-size pair: the mount stays where dropped, the rider takes the seat a quarter square up-left.
- An animal code leaves outside an indoor map (state left, `auto`) comes back on the next outdoor map; one the
  player Leaves stays. Left "stabled at ..." = the stable's care.
- A Small animal (a dog) is owned, fed and led, never linked as a mount. A linked NPC horse counts only while ridden.
- Mishap fall height by Up in Arms size (3 yd from a Large horse). Lame = ActiveEffect halving Move.
- Digest lines for Mount/Dismount/Leave/Lead clicks (not for care changes).

**What the PC runs taught (apply to other builds):**
- `game.socket.emit("pullToScene", sceneId, userId)` from the Claude login did NOT move Dustin's own Gamemaster
  window in 20 s (runs 2 and 3); sandbox.js uses the same pull. So "carry while the table GM views another map" was
  proved only in run 1 (the Claude login alone, `scene.view()` itself).
- With his window as the table GM and covered, digest lines came >20 s late (run 2); in front, 0-1 s (run 3).
- DM Helper table results that are only `@UUID[...]` links (EiS Riding Mishaps) now read as the linked name.
- `bin()` renames to "(bin) ..."; read a name before binning if a line needs it.
- Dustin's "why did you change gundrik's icon": the SANDBOX copy "Gundrik (Tutorial)" wore the Core engineer
  picture on 4 tokens (3 named "Stranger") since the #82 fall tests of 12-13; fixed 12-17 by
  `dm-kit/build-test/token-looks/restore-copy-looks.mjs --run` (dry by default; finds a copy's tokens by actor id).
  The real Gundrik was never touched. Dustin watches tests in his own GM window when logged in; tell him to keep
  it in front and not touch anything.
