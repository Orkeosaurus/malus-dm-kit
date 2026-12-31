---
name: area-of-effect-build
description: Areas by code #178, how Build 1 is made, its state, its PC test, what Build 2 reuses
metadata:
  type: project
---

Spec #178, brief `project-files/briefs/area-of-effect.md` ("Built differently" says where the code parts from it), the survey
and Dustin's answers in [[area-of-effect-survey]]. Three builds. Build 3 (the pictures) is in [[area-pictures-build]].

**BUILD 1 (spells and prayers): LIVE, PASSED on the PC 12-31 about 1:35 AM ET** (main cf9456a9; his yes 12-30 11:45 PM and
12-31 1:19 AM ET). Opus 5.6 at medium, not Fable. Run 3: areas 67 checks, magic lines 32, player casting 54, praying 64, thrown
and Blast 41, effects 505, sandbox check 217 lines, no fail. #178 stays open for Builds 2 and 3.
**Not seen yet:** a ring burning at the Round's end with HIS Gamemaster window in (runs 2 and 3 had it out). Run 1 failed there:
fixed, and proved only by a second window hearing the Round's end. A later PC test with that window in can run test-areas again.

**Its files** (narrator module): `area-engine.js` (pure: shapes, who is inside, time left), `area-rules.js` (the table: a row
only where the spell's item is not enough), `area-ops.js` (what a row does: hit, Condition, Test, push), `area.js` (a cast
lands), `area-lasting.js` (the rings), `map-point.js` (the click on the map, `globalThis.MalusMapPoint`). The DM's part:
`dm-kit/guide/magic/areas.md`; its lines `> Do: area end|move`.

**Traps found:**
- The Round's end runs in the ACTIVE GM's window (often the hidden Claude login), the areas in the TABLE's (his). A hook called
  in one is not heard in the other: round-end.js now sends `malusRoundEnd` to every window.
- Foundry's own window on his desktop is also its server: closing it stops the game for all. "Close your Gamemaster window" made
  him do that mid-test. Ask instead: "leave Foundry open at the login page, not logged in".
- A hireling follows a PC's copy into a test (routineOf, no routine of its own): state `stay: true` holds them.
- A spell's item says whether its area STAYS: `transferData.area.duration` "instantaneous" (no ring) or "sustained" (a ring).
- A ring keeps its whole record as a JSON string on its Region's flag; only the table's window writes it.
- A player's window may name everyone they SEE inside, never leave one out for being Undead or tainted: that tells them.
- A linked actor whose token left the map still holds an area's effects: they are taken off there too.
- The Lore's own touch ("you may") goes only on foes by code; Life's healing on friends, its harm on the Undead.

**PC test:** `node dm-kit/build-test/magic/test-areas.mjs` (12 minutes, silent with background sounds off, no player in; it puts
the sandbox back after a run that was cut off). His own look: `project-files/playtest/sandbox-night.md`.

**For Build 2** (creatures and guns; not started): the finder (`E.inside`, `O.takenIn`) and `E.strip`, `E.circle` are what
Breath, Howl and Spread need.
**For summoning #176:** `MalusMapPoint.pick({look, colour, turns})` gives back the spot, or null on a right click.
**Merging:** cfm96h, tvjfct, rsefyx, 23att7 and vz6yuz share files with it (magic*.js, panel.js, fight-*.js, do.js).

Related: [[build-queue]], [[scatter-blast-build]], [[magic-build]], [[pc-step]]
