---
name: spend-reminders-design
description: Fortune and Resolve nudges (design 2026-12-04, spec #99, briefs/spend-reminders.md): what already exists, the four questions asked (no answers yet), what was told not asked; two builds, not placed in the queue
metadata:
  type: project
  modified: 2026-12-04T11:16:28.434Z
---

Thread "Remind players to spend Fortune and Resolve" (Fable design, 2026-12-04). Dustin sent the idea on from
another chat ("Send that one"). Brief `project-files/briefs/spend-reminders.md` (main baacda5), spec issue #99
(`needs-info`). Design only; nothing built.

**Half of it already existed (don't rebuild):** the options note under every failed roll (`options.js`, his answer 9
of 2026-11-18, [[video-findings-design]]); the 15 s / 30 s hold before a hit lands on a PC (fights by code); the DM's
"state the cost and wait" rule. The quiet-table nudges of #54 and Fortune's reset in #90 are different things.

**Rules correction told to him:** Resolve does not shrug off a deadly hit; that is Fate (Core p. 170). Resolve
(p. 171): drop one Condition, ignore Critical Wound penalties for a round, immune to Psychology for a round.

**ASKED 2026-12-04 (4:45 AM ET, a fourth with the brief), NOT ANSWERED yet. The brief is on the recommended answers:**
1. How often: a short line under an ordinary failed roll, the full note only when it matters; each player picks
   All reminders / Only when it matters / Off.
2. Buttons: "Spend 1 Resolve: drop one <Condition>" by the player's own click, no DM turn; never for Fate/Resilience.
3. Queue: Build 1 right after food and water (#80); Build 2 after Psychology (#91).
4. "Give me a moment" on a held hit: stretches that hit's wait to 2 minutes, once.

**Told, not asked (his standing rules):** code writes every reminder as a private whisper to that one player (no DM
or Haiku usage); facts, never advice; never a Dark Deal; Fate and Resilience stay a talk with the DM; only the PC's
own player gets a note or may click; live in campaign and sandbox once the PC step passes.
**My additions (mine; he can veto):** Fortune "Reroll" and "+1 SL" buttons that call the system's own right-click
actions; a DM line `> Do: options <PC>` (`, deadly` adds Fate) to mark a costly failure outside a fight; Fortune's
third use (act when you choose) said once a session at the first fight; Resilience named only where the cost is real.

Two builds: B1 notes, levels, Fortune buttons, Resolve button for Conditions, the Do line, the longer wait (touches
shared `fight.js`, `panel.js`, the DM guide, which is 385 bytes under its cap); B2 the two timed Resolve uses,
blocked by Psychology #91.

Related: [[build-queue]], [[rolls-nudges-alerts-haiku-design]], [[automation-items-design]], [[tutorial-adventure-design]]
