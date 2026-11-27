---
name: future-fight-rules-test
description: Issue #79, a FUTURE sandbox fight test (not queued, nothing built) for misfires, off-hand, scatter/Blast, Surprise, plus Deathblow and shooting into melee; the book's rules and pages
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

Related: [[fight-desk-build]], [[fights-by-code-build]], [[sandbox-design]]
