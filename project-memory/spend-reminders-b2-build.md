---
name: spend-reminders-b2-build
description: Spend reminders #99 Build 2 (timed Resolve buttons) as built 2026-12-14; state, system facts, readings
metadata:
  type: project
---

Thread "Build spend reminders Build 2" (Fable medium). Design: [[spend-reminders-design]]; brief
`project-files/briefs/spend-reminders.md` ("Build 2 as built"). BUILT 12-14 on branch
`claude/project-thread-474kw5` (a1830ec, review fixes 4c04200); cloud checks passed (node 1467, panel 1311);
two-sided code review done and fixed. NOT on main: waits for Dustin's yes, then main and the PC step
`node dm-kit/build-test/spend-reminders/test-timed.mjs` (plus test-spend.mjs and the psychology test as regressions).

**What it does:** two buttons on a PC's options note. "Spend 1 Resolve: immune to Psychology until the end of next
round" and "Spend 1 Resolve: ignore Critical Wound penalties until the start of next round". Each puts a marked
effect on the PC (`resolve-mark.js`, flag `malus-narrator.resolveMark {use, until, off, combatId}`), switches off the
effects it covers, and the round-end pass ends it at the right round and switches them back. A Broken note also
offers the immunity button. No DM guide change (148,982 bytes).

**System facts found (WFRP4e 10.1.2):** a disabled effect keeps only `runIfDisabled` scripts; item effects are
yielded regardless of disabled; the Fear item has ONE effect (dialog -1 SL, immediate, endRound); endRound
scripts run in the PC's player's window; "Immunity to Psychology" is a compendium trait, not system code;
a Critical Wound's `modifier.value` is free text (words only).

**Readings told to him, not asked:** buttons only where rounds are counted (a fight, or the round counter opens
for it); a mark counts only its own encounter's rounds; an encounter deleted with no other taking the PC ends the
mark after 5 s and the DM is told; the immunity spend drops owed Fear/Terror tests; Frenzy, Animosity, Hatred and
Prejudice are told to the DM as a fact; the wound button switches off only effects that modify tests or stats,
and names every wound so the DM waives what is only in words.
