---
name: future-fight-rules-test
description: Issue #79 fight rules test (misfires, off-hand, scatter/Blast, Surprise, Deathblow, shooting into melee): book rules, Dustin's answers, scripts, PC run state
metadata:
  type: project
  modified: 2026-11-27T09:59:54.230Z
---

Dustin 2026-11-27 asked "are we using misfires", "are we using the offhand weapon attack debuff (-20)",
"scatter mechanic for thrown weapons should be tested as well", "yes" to adding Surprise, and each time said "file it as future test".
All are in ONE issue, #79 (https://github.com/Orkeosaurus/malus-dm-kit/issues/79). The Deathblow thread
("Turn on the Deathblow rule") adds its Deathblow and Shooting into Melee checks to the same issue.
**Not queued, nothing built**: don't put it in the build queue unless Dustin says so. The filing thread was
closed on his word ("yes", 2026-11-27).

The rules, Core Rulebook (so nobody re-reads them):
- **Misfire, p. 160:** only Blackpowder, Engineering or Explosive weapons, on a Fumble that is also an even
  number (00, 88...): full Damage to the shooter's Primary Arm with the units die as SL, weapon destroyed.
  NOT "any failed roll with a 9": that is the **Dangerous** flaw (p. 299), which only turns such a failure
  into a Fumble. The Pistol is not Dangerous but still misfires. (The coordinator first told Dustin the
  9-rule as the misfire rule; corrected in the thread 2026-11-27.)
- **Off-hand, p. 163:** -20; Ambidextrous p. 132 makes it -10, twice 0; Parry with a Defensive weapon p. 296
  takes no -20; Dual Wielder p. 136 second strike = reversed roll with the off-hand penalty.
- **Scatter, p. 163:** failed Ranged (Throwing): 1d10, 1-8 direction, 2d10 yards capped at half the distance
  to the target, 9 thrower's feet, 10 target's feet. **Blast, p. 297.**
- **Surprise, pp. 156-157:** GM determines it before round 1; Opposed Stealth (worst sneak) vs each Perception;
  unwary = automatic; Resolve point removes it; Combat Aware p. 134. **Surprised, p. 169:** no Move/Action, no
  defence, +20 to hit in MELEE only, ends after the first attack attempt or at round end. +1 Advantage p. 164.

State 2026-11-27 (from the repo): the fight desk (fight.js) names Fumbles and rolls Oops! but has no code for
misfire, scatter or Blast; off-hand -20 is added by WFRP4e (read from code, not measured). Possible gap:
fight.js attackBonus() gives +20 against a Surprised target to shots too (book: melee only); a check in #79, not fixed.
Four open questions for Dustin are in the issue, each with a recommended answer (misfire also rolls Oops!?
missed bombs scatter? which way is up on the diagram? a scattered Blast's SL).

**PICKED UP 2026-12-19** (Dustin chose it from the coordinator's list; thread "Run the group fight test").
**His answers to the issue's 7 questions, 12-19 2:05 AM ET: "recc" to all (don't re-ask):** 1 a misfire rolls
Oops! too; 2 a missed Bomb/Incendiary scatters; 3 diagram top row (1-3) = past the target, away from the thrower;
4 a scattered Blast = weapon Damage, no SL; 5 a free attack's kill gets the Deathblow; 6 a double failing only by
the -20 hits the bystander as a Critical, no Oops!; 7 a stray shot's victim gets no shield.
**WFRP4e 10.1.2 code (read 12-19, wfrp4e.js):** misfire = fumble + even roll + group blackpowder/engineering/
explosives -> result.misfire + misfireDamage (units + Damage), shown on the card, NOT applied, gun NOT destroyed;
Dangerous fumbles on any 9 (so 94 misfires); scatter only for weaponGroup "throwing" on a fail, a card table rolled on
click, no half-distance cap; Blast only a template button on a HIT, no damage to others; off-hand -20 (Ambidextrous
+10 each, max +20; not for a Defensive Parry weapon; two-handed none) in the roll dialog's computeFields; Dual
Wielder reversed roll is the system's own; the 4e Surprised condition has its OWN dialog script +20 for MELEE
attacks on it (so fight.js attackBonus's +20 may double it; and gives +20 to shots, which the book does not).
**Scripts on main 4ef014e (12-19 ~08:30Z), brief `project-files/briefs/fight-rules-test.md`:**
`dm-kit/build-test/fight-rules/test-fight-rules.mjs` (parts m o t s d r f, `--only`, `--keep`; PASS/FAIL/GAP/INFO; GAP =
book rule nothing does yet, each to its own unplaced fix issue) and `test-fight-rules-dm.mjs` (five read-only DM turns
a-e, `--no-turn`, report-dm.md). The PC run also reruns fight-engine/test-table-rules.mjs and engaged/test-engaged.mjs.
PC run: his card "Yes, in its turn" (12-19 18:05Z), right after practice players B4; see [[build-queue]] item 26.

Related: [[fight-desk-build]], [[fights-by-code-build]], [[sandbox-design]]
