---
name: deathblow-shooting-into-melee
description: Dustin turned ON the optional rules Deathblow (Core p. 160) and Shooting into Melee (Core p. 162) on 2026-11-27; how they are read and built
metadata:
  type: project
  modified: 2026-11-28T06:30:00.000Z
---

**Decision (Dustin, 2026-11-27, don't re-ask):** "yes." to Deathblow ON and "yes" to Shooting into Melee ON at his
table. His reading of Deathblow: "if a character kills a creature in one hit it counts as a deathblow."

**How they are read (written in dm-kit/table-rules.md and dm-kit/CLAUDE.md, "Rules: how we resolve things"):**
- Deathblow: one melee hit takes a foe who had ALL its Wounds to 0 Wounds or dead (a finishing blow on a wounded foe
  does not count; a one-line change in fight.js deathblowWhy if Dustin says otherwise). Asked on a decision card
  2026-11-27 ("0 Wounds counts" recommended, "only a foe that dies", "any killing hit"); built on the recommended. SETTLED 2026-11-28:
  Dustin "ok" to "built on yes, answer only if you want it the other way" (don't re-ask). The attacker may step into the
  fallen one's place and attack another foe in reach, up to Weapon Skill Bonus times in one Turn, never the same
  character twice; a Deathblow attack that does not kill ends it. Swarm (p. 342) and a larger creature (Size, p. 341)
  activate it without a kill. A PC's Deathblow is the player's choice (Rule Zero); an NPC's is the DM's.
- Shooting into Melee: a shot at a target Engaged with someone else (npc.js MalusNPC.engagedWith, the shooter left
  out) gets -20, kept in the test's preData.options.engagedModifier (the WFRP4e system's own field, so never twice).
  A miss the -20 alone made hits one of the others at random: code rolls the system's own attack again on that one,
  same roll, unopposed, no second arrow (context.edited). "group" on an `> Attack:` or PC `> Test for` line =
  Shooting into a Group: no -20, +20/+40/+60 for 3-6/7-12/13+, whom it is at rolled first, a hit only the bonus
  made at +0 SL. A PC's "group" only on the player's word.

**Build (2026-11-27/28): PASSED and LIVE 2026-11-28 at 7fc7557** (fight.js last changed d723487, where
test-fight.mjs passed 58/58; test-table-rules.mjs 37/37 at 7fc7557). fight.js (deathblowWhy/Step/Note, afterSetup,
strayHit, groupShot, TEST_RUNS.look = the engine window's read-only view of a shot), panel.js (the -20 on a PC's sheet
or button roll), unit tests tools/test/fight.test.mjs. Brief project-files/briefs/deathblow-shooting-into-melee.md.
Real-fight checks of both rules are groups in the future fight test #79 ([[future-fight-rules-test]]).

**Learned in its PC step (for any test that places tokens):** a Scene Maker `cast` with hidden:false walks the token in
from a way in, and that walk can go on playing in the Gamemaster's window after a test has moved the token, so the
engine (which runs there) sees it elsewhere for minutes. Cast test tokens hidden, put them down with no animation
(putToken's move), then show them, and check the engine's own view (`MalusFight.ask("look")`). Filed 11-28 as #84 on his card answer, not queued; thread closed on his word 11-28.
Related: [[fights-by-code-build]], [[fight-desk-build]].
