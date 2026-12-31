---
name: area-of-effect-build
description: Areas by code #178, how Build 1 is made, its state, its PC test, what Build 2 reuses
metadata:
  type: project
---

Spec #178, brief `project-files/briefs/area-of-effect.md` ("Built differently" says where the code parts from it), the survey
and Dustin's answers in [[area-of-effect-survey]]. Three builds.

**BUILD 1 (spells and prayers): CLOUD-DONE 12-30 7:15 AM ET, branch `claude/project-thread-lldavf`, NOT on main.** Coded on
Opus 5.6 at medium (not Fable). 3,142 node tests, the Python suites and the code checker pass; two code reviews, about 20
slips found and fixed. Nothing of it has run in Foundry yet. Main merged in 12-30 7:05 AM ET (with air fights run 1's fixes).

**Its files** (narrator module): `area-engine.js` (pure: shapes, who is inside, time left), `area-rules.js` (the table: a row
only where the spell's item is not enough), `area-ops.js` (what a row does: hit, Condition, Test, push), `area.js` (a cast
lands), `area-lasting.js` (the rings), `map-point.js` (the click on the map, `globalThis.MalusMapPoint`). The DM's part:
`dm-kit/guide/magic/areas.md`; its lines `> Do: area end|move`.

**Traps found:**
- A spell's item says whether its area STAYS: `transferData.area.duration` "instantaneous" (put on those inside at once, no
  ring) or "sustained" (a ring). The spell's own Duration alone does not say it.
- A ring keeps its whole record as a JSON string on its Region's flag; only the table's Gamemaster window writes it.
- A player's window may name everyone they SEE inside, never leave one out for being Undead or tainted: that tells them.
- `game.actors` keeps a linked actor whose token left the map: an area's effects are taken off there too.
- Lines to the DM go to `http://127.0.0.1:30777/round-end`.
- The Lore's own touch ("you may") goes only on foes by code; Life's healing on friends, its harm on the Undead.

**PC test, on Dustin's yes, no player in, silent:** restart the bridge (do_lines.py reads the new line), then
`node dm-kit/build-test/magic/test-areas.mjs`; beside it test-magic-lines, test-pc-casting, test-pc-praying,
fight-rules/test-fight-rules.mjs (the weapon Blast and scatter) and sandbox/test-check. His own look afterwards is in
`project-files/playtest/sandbox-night.md`.

**For Build 2** (creatures and guns): `MalusMagic.areas` is only the spells' door; the finder (`E.inside`, `O.takenIn`) and
`E.strip`, `E.circle` are what Breath, Howl and Spread need. Not started.
**For summoning #176:** `MalusMapPoint.pick({look, colour, turns})` gives back the spot, or null on a right click.
**Merging:** cfm96h, tvjfct, rsefyx, 23att7 and vz6yuz share files with it (magic*.js, panel.js, fight-*.js, do.js): whoever
goes to main later settles it. 6gauve (air fights) is already in.

Related: [[build-queue]], [[scatter-blast-build]], [[magic-build]], [[pc-step]]
