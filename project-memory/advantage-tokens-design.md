---
name: advantage-tokens-design
description: Advantage tokens on the map (design started 2026-11-28): what WFRP4e 10.1.2 and the modules already show, round 1 asked, no answers yet, no brief yet
metadata:
  type: project
  modified: 2026-11-28T10:04:15.230Z
---

Thread "Add Advantage tokens on the map" (design, Fable). Dustin 2026-11-28: "what is advantage exactly but also i
want advantage tokens". Told him the rule (Core p. 164). No brief, no issue yet.

**What shows Advantage today (read from the installed code 2026-11-28, not from the live world):**
- WFRP4e 10.1.2: number on the sheet's combat tab; a floating blue "+N" / "-N" on the token at each change
  (`_onUpdate`, `options.deltaAdv`); a new actor's token bar 2 is `status.advantage`, shown on owner hover; the
  token HUD edits bar 2; the roll dialog has an Advantage field that WRITES the actor; the combat tracker shows
  only Group Advantage pools (off here). Cap: setting `advantagemax` 10; `autoFillAdvantage` on.
- The system ships `systems/wfrp4e/icons/conditions/momentum.png` (chevrons, its 5e "Momentum" status): the
  proposed chip art (art rule: Foundry's own assets first).
- Carousel Combat Tracker 5.0.5 (on in Malus) has a WFRP4e default that puts Wounds and Advantage on each
  portrait; whether players see it there was not read.
- GM Toolkit: Token HUD extensions off; its six Advantage settings are off since round end #75.
- Our code: no `> Do:` form for Advantage (`sheet` takes fortune, fate, resolve, resilience, corruption only);
  the combat banner (combat.js drawBanner) shows no Advantage.

**Round 1 asked 2026-11-28 (no answer yet), each with a recommendation:** 1 look = A, one chip per point over the
token, drawn client-side by our code (mock-up /mnt/project-files/advantage-tokens/advantage-looks.png); 2 everyone
sees every visible fighter's chips, foes too; 3 code and the DM only, a new Do line to give or take, a player's
typed number put back; 4 keep the cap of 10; 5 the count also on the turn-order banner.

**Draft brief (recommended answers, NOT committed):** /mnt/project-files/advantage-tokens/advantage-tokens-brief-draft.md;
it goes to `project-files/briefs/advantage-tokens.md` once he answers. Design choices in it: chips are a container on
the token's own display object in every window (no document made); a new `> Do: advantage <token>, +1|-1|N` line;
a player's window drops a bare update of Advantage in `preUpdateActor` (rules go through the system's `setAdvantage`,
wrapped to mark them); a Gamemaster's hand edit stands. Still to ask: where it goes in the build queue.

**Told, not asked:** Group Advantage stays OFF (his choice 2026-11-15).

Related: [[round-end-design]], [[fights-by-code-build]], [[engaged-status-design]], [[fight-desk-build]], [[build-queue]]
