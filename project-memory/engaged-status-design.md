---
name: engaged-status-design
description: Design thread "Automate the Engaged status in melee" (2026-11-27): what already exists, what WFRP4e 10.1.2 does with its Engaged status, round 1 questions asked, no brief yet
metadata:
  type: project
  modified: 2026-11-27T13:15:28.019Z
---

Thread "Automate the Engaged status in melee" (Dustin 2026-11-27: "can melee combat engaged automation work", "yes").
Design on Fable; nothing built. **State: round 1 of five questions asked 2026-11-27 ~13:15 UTC, waiting for Dustin.**
Brief will be `project-files/briefs/engaged-status.md` (not written yet).

**Already live (don't redesign):** NPC movement Build 1 ([[npc-state-movement-design]], d7d5cf2) keeps the book's
Engaged record on the Combat (flag `world.malusEngaged`, `MalusNPC.engagedWith(token)`): a melee attack this Round or
last and still in reach (2 yd between token edges, `npc-rules.js` REACH_YARDS). It holds NPC moves to Disengage/Flee and
tells the DM when a PC leaves a foe's reach. Standing beside a foe is NOT Engaged (Core p. 159); the coordinator's first
summary to Dustin ("in melee reach") was wrong and was corrected in the thread.

**WFRP4e 10.1.2, read from wfrp4e.js (not yet run on the PC):**
- Status `engaged` exists (icon icons/conditions/engaged.png); nothing in the system ever sets it.
- Target has it: a ranged attack gets -20 ("Target engaged in melee"), `context.engagedModifier = -20`; a roll that
  failed only because of it adds ROLL.HitAnotherEngagedTarget to the card. It picks nobody, applies nothing.
- Shooter has it: a non-Pistol ranged weapon's dialog aborts with EFFECT.ShooterEngagedError (Core p. 161); range
  bonuses are dropped (only range penalties count). The abort is the path that threw "reading 'corruption'" in
  fight.js for unloaded weapons ([[fights-by-code-build]]): the build must check before it rolls.
- Dragging a token with it: the ruler shows a "Restricted" warning. GM Toolkit does not clear Advantage for Engaged.
- No module does Engaged for WFRP4e on v14 (two web searches 2026-11-27 plus [[module-search-v14]]).

**Our code that would mistake the status for a Condition (the build must exempt `engaged`):** fight.js
`advantageLoss` (a gained Condition zeroes Advantage), watch.js `onEffect` (every PC condition change goes to the DM's
digest), rounds.js `ticksOf` (keeps the round counter open), npc-rules.js CONDITIONS already lists it.

**Book pages (Core):** Engaged 159; no ranged while Engaged unless Pistol 161; flank/rear +20 161; Shooting into
Melee (optional, ON since 2026-11-27) 162; Outnumbering 162; outnumbered lose 1 Advantage at Round end 164; Charge,
Disengage, Flee 165; Broken cannot rally while Engaged 168; Grappling 163; Relentless 142; Step Aside 145; Size 341.

The "Turn on the Deathblow rule" thread builds Shooting into Melee; it was told these facts 2026-11-27 so the -20 is
not counted twice. **Its seam (its answer 2026-11-27, for the brief):** fight.js `intoMelee(test, targetToken)` runs on
every ranged weapon test after setup, before the roll. If `test.preData.options.engagedModifier` is already set (the
system's status did it) it does nothing; else, when MalusNPC.engagedWith(target) minus the shooter and the defeated is
not empty, it takes 20 off and sets that field itself. The stray hit is read from that same field on the table GM
(random pick among those Engaged with the target, a second unopposed card). The word `group` on a line skips the -20.
Nothing of theirs sets or clears the status, so once the status is on tokens their -20 switches itself off.

Related: [[fight-desk-build]], [[future-fight-rules-test]], [[foundry-automation-map]], [[round-end-design]]
