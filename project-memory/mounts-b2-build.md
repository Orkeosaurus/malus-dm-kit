---
name: mounts-b2-build
description: Mounts #111 Build 2 (mounted fights, NPC riders): PASSED 12-19, where it lives, the calls made, what the PC runs taught
---

Thread "Build mounts Build 2" (2026-12-17 to 12-19, Fable medium, started by auto-chain). Brief
`project-files/briefs/mounts.md` ("Mounted fights", "NPC riders"); B1 in [[mounts-build]], answers in
[[mounts-design]], facts in [[mounts-facts]].

**Status: LIVE, PASSED 2026-12-19 (12-18 ET night)** on Dustin's "yes" (12-18 11:05 PM ET). PC run 10 at 1be8b65:
test-mounted-fights.mjs 43 PASS 0 FAIL; sandbox check 203/203 at 47b02a8; campaign PCs unchanged. Main 585503f
(build) to 47b02a8. #111 stays open for B3 (skycraft). PC free from ~05:40Z 12-19. Backup malus-20261219-052521.
PC step: `node dm-kit/build-test/mounts/test-mounted-fights.mjs` then `node dm-kit/build-test/sandbox/test-check.mjs`.

**Where it lives:** malus-narrator `mount-fight.js` (handed a kit by mount.js `initMount`), rules in
`mount-engine.js` (Build 2 section, lines object `F`); seams: combat.js (`addTokens` leaves ridden mounts out),
fight.js (`advantageAfterLoss`; `locationName(key, actor)` names a four-legged sheet's arms as front legs), npc.js
(`box`), practice.js + practice_checks.py (a marked carry is no slip), scene-maker.js (`cast {on}`,
`MalusMount.pair`). Guide part `guide/mounts/fights.md` (event `mount_fight`). Each step of a throw or bolt is
noted in the table window's test log (`MalusTests.ask("state").log`, lines "mount ...").

**Calls made (mine, told to Dustin 12-19):**
- The bolt: a straight run up to the mount's Run away from the nearest visible foe; shorter or aside when blocked;
  never through a wall; no foe on the map = the DM is told to rule it. Jump off = the fall, then it bolts riderless.
- Pool: any Ride advance shares; one misfortune halves once. A rider with no Ride advance shares none.
- Shock Cavalry is read from the moved path through smaller foes; code cannot see a charge, the line says so.
- A hostile NPC's mount's Fear is the DM's `roll`. The mount's own Cool is rolled at the start of its rider's turn.
- A thrown rider's line and the bolt's line ride on the rolled Ride test's own turn to the DM, not the digest.

**What the PC runs taught (apply to other builds):**
- `MalusFight.attack/damage` need whole `> Attack:` / `> Damage:` lines (a bare line parses to null).
- `MalusFight.ask("force", [{roll: N}, ...])` takes objects, in the TABLE window; attacks to be forced must run there
  too (`MalusFight.ask("attack", {line, mode})`). Numbers are ignored without a word.
- A hit on a PC is held (#103) and lands checks later: force a miss, or `ask("dropHolds")`.
- Token x/y read from another window mid-walk are part-way values: wait until two reads agree.
- Owed tests survive a sandbox reset: a stale `mountSeat` answered for the next run. Drop them at the start.
- A digest line with the same words as an older one is not "new"; a fight turn takes the digest with it.
- Giving the sandbox copy a skill item from the hidden login hung (CDP timeout); NPC token actors edit fine.
- reload-gm has no form for the hidden Claude login; fight-lib.mjs `reloadClaude()` does it.
- Sandbox check lines: a deliberate "Refused" needs its own `bad`; "error" is now a whole word (music "terror").
- World CLI was unpaired again on 12-19 (needs Dustin's typed yes to re-pair).
