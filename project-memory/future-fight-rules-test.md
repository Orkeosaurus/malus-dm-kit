---
name: future-fight-rules-test
description: Issue #79 fight rules test (misfires, off-hand, scatter/Blast, Surprise, Deathblow, shooting into melee): rules, Dustin's answers, RAN 12-19, results and fix issues
metadata:
  type: project
  modified: 2026-12-19T22:20:00Z
---

Dustin 2026-11-27 asked "are we using misfires", "the offhand -20", scatter, Surprise; all in ONE issue, #79. Picked up
12-19 (thread "Run the group fight test"). **His answers to the 7 questions, 12-19 2:05 AM ET, "recc" to all (don't
re-ask):** 1 a misfire rolls Oops! too; 2 a missed Bomb/Incendiary scatters; 3 diagram top row (1-3) = past the target,
away from the thrower; 4 a scattered Blast = weapon Damage, no SL; 5 a free attack's kill gets the Deathblow; 6 a double
failing only by the -20 hits the bystander as a Critical, no Oops!; 7 a stray shot's victim gets no shield.

Rules (Core): misfire p. 160 (Blackpowder/Engineering/Explosive, Fumble + even roll: full Damage to primary arm, units
die as SL, weapon destroyed; Dangerous p. 299 only makes a 9 a Fumble); off-hand p. 163 (-20; Ambidextrous p. 132 -10,
twice 0; Defensive parry p. 296 no -20; Dual Wielder p. 136 reversed roll); scatter p. 163; Blast p. 297; Incendiary
p. 295 (1+SL Ablaze); Surprise pp. 156-157 (Resolve point removes it), Surprised p. 169 (no Move/Action, no defence,
+20 MELEE only, ends at Round end or after the first attack attempt), +1 Advantage p. 164.

**RAN 12-19, three PC runs** (c17cc23, 8698b63, c2c113a; brief `project-files/briefs/fight-rules-test.md` has a
Results section; #79 comment 12-19 lists every PASS). Scripts: `dm-kit/build-test/fight-rules/test-fight-rules.mjs`
(parts m o t s d r f, `--only`, `--keep`, `--end-counter`) and `test-fight-rules-dm.mjs` (DM turns a-e, report-dm.md).
test-table-rules 37/37, test-engaged 103/104. **Fix issues filed (needs-triage, NOT placed; Dustin places them):**
#119 misfires (not named, not applied, gun kept), #120 scatter (not in the open, no landing spot, no cap, Bombs never),
#121 Blast/Incendiary (no template, nobody around hurt, no Ablaze), #122 two-weapon (Dual Wielder line; Defensive
parry still -20), #123 Surprise FAILs in fight.js (+20 counted twice with the system's own, +20 on shots, a missed shot
and the Round's end don't end it; fix is small), #124 guide on a Surprised PC's Turn (the DM offered "bargain, run or
fight", no Resolve), #125 Engaged P2 (hand-put status not taken off, twice; maybe the hidden Gamemaster window's
throttled timers). #79 CLOSED 12-20 on Dustin's "ok" (thread resolved too); his sandbox-night look still owed.
**#123 Surprise LIVE, PC step PASSED 12-20 (main e0652bc; s1-s8 all PASS, table rules 37/37, round end 35 PASS):**
the melee +20 is the system's alone (once), none on shots; Surprise ends after any first attack (missed shot, free
attack) and at the Round's end (round-end.js, "X no longer Surprised"). The +1 Surprise Advantage is given before the
roll (by design) and counts +10 on the card, so s1/s3/s7/s8 expect base+30/+10/+30/+30. Seen that night: a reload put
both the hidden login and Dustin's GM window on the login page (start-foundry.mjs brought Claude back). **#119 misfires LIVE, PC step PASSED 12-20 (main 83f9d81 + bd8f9db; m and t6 all
PASS; #119 closed; [[misfire-build]]).** **#120 + #121 CODED 12-20 on branch claude/project-thread-sbgk6u (b78e25d);
part t now checks them (t1-t8, the thrower trained); PC step after #125's ([[scatter-blast-build]]).**

**Facts learned (WFRP4e 10.1.2, keep):** a weapon's `_preUpdate` resets `system.offhand.value` whenever an update
touches `system.equipped` (two updates); a Core "Human" fights with a Weapon trait, no weapon item; an unrolled
`setupWeapon` test can show a target 20 above the real shot's (read targets from a rolled card); the system marks
misfire/misfireDamage on the card only, 94 misfires; scatter only for group "throwing", rolled on click; the Bomb
(blast 5) gets no template button; the Core Main Gauche took the off-hand -20 only because the Test Fencer had no
Melee (Parry): untrained, the system drops its Qualities (Core p. 294, right by the book; #122 two-weapon LIVE, PC
step PASSED 12-20, main ef659dd, closed, [[two-weapon-build]]); a fight-combat deleted while `MalusRounds.hold` is false can open a round counter for
a ticking Condition (Bleeding): tests hold it until their reset ends.

Related: [[fight-desk-build]], [[fights-by-code-build]], [[sandbox-design]], [[build-queue]]
