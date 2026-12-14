---
name: spend-reminders-b2-build
description: Spend reminders #99 Build 2 (timed Resolve buttons) as built and PASSED 2026-12-14; facts, readings, owed
metadata:
  type: project
---

Thread "Build spend reminders Build 2" (Fable medium). Design: [[spend-reminders-design]]; brief
`project-files/briefs/spend-reminders.md` ("Build 2 as built"). Dustin tapped "Yes, go on main and test now" 12-14.
LIVE on main a1830ec, 4c04200 (memory mirror 838a1d8). PC step PASSED on the first run 12-14:
`node dm-kit/build-test/spend-reminders/test-timed.mjs` (flag `--keep`), with test-spend, test-psychology (59),
test-counter (57), test-fight (58), test-round-end (35) and the panel tests (1311) as regressions.

**What it does:** two buttons on a PC's options note. "Spend 1 Resolve: immune to Psychology until the end of next
round" and "Spend 1 Resolve: ignore Critical Wound penalties until the start of next round". Each puts a marked
effect on the PC (`resolve-mark.js`, flag `malus-narrator.resolveMark {use, until, off, combatId}`), switches off the
effects it covers, and the round-end pass ends it at the right round and switches them back. A Broken note also
offers the immunity button. No DM guide change (148,982 bytes).

**System facts found (WFRP4e 10.1.2):** a disabled effect keeps only `runIfDisabled` scripts; item effects are
yielded regardless of disabled; the Fear item has ONE effect (dialog -1 SL, immediate, endRound); endRound
scripts run in the PC's player's window; a Critical Wound's `modifier.value` is free text (words only).
On the PC: 79 of the core module's 80 Critical Wounds have an effect the button switches off; 10 keep one on
(it does more than modify); Concussive Blow, Cleft Hand and Bleeding Hand keep their roll-window penalty on during
the spend for that reason (filed as issue #107 on his word, "file that as a future fix"; not placed). The core "Immunity to Psychology" trait has no
effects: by name only. test-round-end's repeated "RE Fear: Cannot read properties of undefined (reading 'roll')" is
the system's own Fear script, caught, expected (same as #90's PC step).

**Readings told to him, not asked:** buttons only where rounds are counted (a fight, or the round counter opens
for it); a mark counts only its own encounter's rounds; an encounter deleted with no other taking the PC ends the
mark after 5 s and the DM is told; the immunity spend drops owed Fear/Terror tests; Frenzy, Animosity, Hatred and
Prejudice are told to the DM as a fact; the wound button names every wound so the DM waives what is only in words.

**Owed:** his look at a sandbox night; a real player's window (the test used a headless one).
