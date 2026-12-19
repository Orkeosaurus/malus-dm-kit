# Brief: the future fight test (#79), run 2026-12-19

Thread "Run the group fight test" (Dustin picked it 12-19 from the coordinator's list). Spec: issue #79. This is a
**test, not a build**: it finds out what the game system and fights by code already do with the rules #79 lists, on
sandbox copies in Foundry, and files each gap as its own fix issue for Dustin to place. It changes no game file.

## Goal

One PC run that answers, rule by rule, "does the table do this by the book today?" for: misfires, the off-hand
penalty, thrown weapons (Scatter, Blast), Surprise, the rest of Deathblow and Shooting into Melee, falls in a fight,
and the Engaged group; plus the DM's own side of Surprise and an NPC's Deathblow.

## Dustin's answers to the issue's seven questions (12-19 2:05 AM ET, "recc" to all; don't re-ask)

1. A misfire rolls Oops! too (it is a Fumble).
2. A missed Bomb or Incendiary scatters like any thrown weapon.
3. The scatter diagram's top row (1-3) is past the target, away from the thrower.
4. A scattered Blast does the weapon's Damage with no SL.
5. A free attack's kill gets the Deathblow.
6. A shot that fails only by the -20 of Shooting into Melee and is a double hits the bystander as a Critical, no Oops!.
7. A stray shot's victim gets no shield.

## What the system already does (WFRP4e 10.1.2, read from its code 12-19)

- **Misfire:** a Fumble on an even roll with a Blackpowder, Engineering or Explosives weapon sets `result.misfire` and
  `misfireDamage` (units die + Damage) on the card. Nothing applies it; the gun is not destroyed. Dangerous fumbles on
  any failed roll with a 9 (so 94 misfires).
- **Scatter:** only weapon group Throwing, on a failure: a table on the card, rolled on click (1d10 + 2d10 yards), no
  half-distance cap.
- **Blast:** only a template link on a hit; nobody else takes damage.
- **Off-hand:** -20 in the weapon dialog (also with the dialog skipped); Ambidextrous +10 each, at most +20; none for a
  two-handed weapon or a Defensive weapon's Parry. Dual Wielder's second strike is the system's own.
- **Surprised:** its own dialog script gives +20 to a melee attack on it. fights by code's `attackBonus` adds +20 again,
  and to shots (the book: melee only). Nothing in the narrator module takes Surprised off at the Round's end; a missed
  shot does not take it off either.

## What runs (the PC step, one run, Dustin's yes first)

| Script | What it checks |
| --- | --- |
| `dm-kit/build-test/fight-rules/test-fight-rules.mjs` | Parts m, o, t, s, d, r, f (its header lists each check), sandbox only, dice set, the engine quiet. |
| `dm-kit/build-test/fight-engine/test-table-rules.mjs` | Deathblow and Shooting into Melee's first checks again (37). |
| `dm-kit/build-test/engaged/test-engaged.mjs` | The Engaged group, outnumbering, Swarm and Unstable again (104). |
| `dm-kit/build-test/fight-rules/test-fight-rules-dm.mjs` | Five DM turns, read-only: an ambush on wary PCs (Surprise first), a knife drawn in view (no Surprise), a foe's turn on a Surprised PC, the Surprised PC's own turn, an NPC's Deathblow. Report: `report-dm.md`. |

The first script backs the world up before it changes anything, works only on `Test ...` tokens it casts on a sandbox
scene, and puts the sandbox back at the end. The campaign PCs are checked untouched.

## How to read the results

- **PASS:** the table does it by the book.
- **GAP:** a book rule nothing in the kit does yet (known from the code before the run). Each becomes its own fix
  issue, not placed: Dustin places it.
- **FAIL:** something built that does not do what it should (or a DM slip in the DM-turn script). Each becomes its own
  fix issue too, named as a bug; a FAIL in the test script itself is fixed in the cloud and run again.
- Expected before the run: GAPs for misfire, scatter and Blast handling, the Dual Wielder line, maybe Ambidextrous
  twice; FAILs for Surprise (+20 doubled in melee, +20 on shots, not removed after a missed shot or at the Round's end).

## Out of scope

Up in Arms' special guns and powders, artillery, the Dwarfs book's misfire table, Middenheim's powder, and every
"his look at a sandbox night" still owed (blows #88, Advantage #86, Psychology #91, the move limit's ruler #115):
those need Dustin at the table. No fix is built in this thread.

## How to check it worked

The PC step (`docs/agents/pc-step.md`): `node tools/game-on.mjs` (off), `tools/sync-to-repo.ps1 -Commit -Push`,
`tools/deploy.ps1 -Check` until clean, `node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale`, then the four
scripts above in that order. The run is done when every line is in the thread, each GAP and FAIL has its issue, and
#79 says what was found.

## Results (PC runs 1 to 3, 2026-12-19)

Run 1 at c17cc23 (every part, and the DM's five turns), run 2 at 8698b63 (`--end-counter --only otsr`, then
test-table-rules.mjs and test-engaged.mjs), run 3 at c2c113a (`--only or`, then `test-engaged.mjs --probe`). Runs 2 and 3
fixed only the test's own slips:
- WFRP4e 10.1.2's weapon `_preUpdate` puts a weapon back in the primary hand when an update touches `system.equipped`,
  so equipping and the secondary hand are two updates.
- A Core "Human" fights with a Weapon trait and has no weapon item.
- An unrolled `setupWeapon` test showed a target 20 higher than the line's real shot, so r1 reads the target from a
  first shot's card.
- An aim with an unloaded Crossbow timed out.
- Run 1 released the round counter's hold before the reset, and a Bleeding test NPC left a counter open on the hub. The
  test now holds it until the reset ends, and `--end-counter` ends a leftover one.

PASS: everything listed in the #79 comment of 12-19. test-table-rules 37 of 37; test-engaged 103 of 104.
Fix issues, needs-triage, not placed: #119 misfires, #120 scatter, #121 Blast and Incendiary, #122 two-weapon fighting
(the Dual Wielder line, and the Defensive parry's -20), #123 Surprise slips in fights by code (the +20 counted twice,
+20 on shots, a missed shot and the Round's end don't end it), #124 the guide on a Surprised PC's Turn, #125 Engaged P2.
