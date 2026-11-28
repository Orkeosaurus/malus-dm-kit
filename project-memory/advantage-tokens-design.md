---
name: advantage-tokens-design
description: Advantage tokens on the map (design 2026-11-28): Dustin's five answers ("recc"), brief READY briefs/advantage-tokens.md, spec #86, QUEUED at the end after #85 (his choice), not built
metadata:
  type: project
  modified: 2026-11-28T10:26:44.488Z
---

Thread "Add Advantage tokens on the map" (design, Fable; no build in this thread). Dustin 2026-11-28: "what is
advantage exactly but also i want advantage tokens". Brief `project-files/briefs/advantage-tokens.md`, READY TO
BUILD, on main; spec issue #86; one build. The brief holds the book text (Core p. 164), what shows Advantage
today, the code seams and the PC step.

**Round 1, "recc" to all five (2026-11-28 5:25 AM ET). Don't re-ask:**
1. The look: one chip for each point in a row over the token (six or more = one chip with the number), drawn by
   our own code with the system's `icons/conditions/momentum.png`; nothing added to the world's data. Mock-up he
   chose from: /mnt/project-files/advantage-tokens/advantage-looks.png (look A).
2. Everyone sees the chips of every fighter they can see, foes included; a token a window does not show has none.
3. Code and the DM hand them out: a new `> Do: advantage <token>, +1 | -1 | N` line; a number typed in a player's
   window is not written; a Gamemaster's own hand edit stands.
4. The cap stays the system's 10.
5. Each fighter's count also on the turn-order banner (combat.js drawBanner).

**Queue (Dustin, card, 2026-11-28 5:27 AM ET): "At the end, after Engaged #85".** Don't re-ask ([[build-queue]]).
He was asked whether to resolve the design thread; no answer yet.

**Told, not asked:** what Advantage is by the book; Group Advantage stays OFF (his choice 2026-11-15).

**What shows Advantage today (read from the installed code 2026-11-28, not the live world):** the sheet's combat
tab; a floating blue "+N"/"-N" on the token at each change; a new actor's token bar 2 is `status.advantage`,
shown on owner hover; the token HUD and the roll dialog's Advantage box both WRITE the actor by a bare update;
the combat tracker shows only Group Advantage pools. Carousel Combat Tracker 5.0.5 (on) can show it on portraits.
Rules go through the system's `setAdvantage`/`modifyAdvantage`, which is the seam for decision 3.

Related: [[round-end-design]], [[fights-by-code-build]], [[engaged-status-design]], [[fight-desk-build]]
