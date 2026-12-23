---
name: spend-reminders-design
description: Fortune and Resolve nudges (design 2026-12-04, spec #99, briefs/spend-reminders.md): what already existed, Dustin's four answers ("recc", 12-04 9:15 PM ET), what was told not asked; two builds, QUEUED, brief READY
metadata:
  type: project
  modified: 2026-12-05T02:16:29.460Z
---

Thread "Remind players to spend Fortune and Resolve" (Fable design, 2026-12-04). Dustin sent the idea on from
another chat ("Send that one"). Brief `project-files/briefs/spend-reminders.md` (READY, main 3890ae3), spec issue
#99 (`ready-for-agent`). Design only; nothing built.

**Half of it already existed (don't rebuild):** the options note under every failed roll (`options.js`, his answer 9
of 2026-11-18, [[video-findings-design]]); the 15 s / 30 s hold before a hit lands on a PC (fights by code); the DM's
"state the cost and wait" rule. The quiet-table nudges of #54 and Fortune's reset in #90 are different things.

**Rules correction told to him:** Resolve does not shrug off a deadly hit; that is Fate (Core p. 170). Resolve
(p. 171): drop one Condition, ignore Critical Wound penalties for a round, immune to Psychology for a round.

**DECIDED: Dustin answered "recc" to all four on 2026-12-04, 9:15 PM ET. Don't re-ask:**
1. How often: a short line under an ordinary failed roll, the full note only when it matters (a held hit, a
   Condition, a Critical Wound, a failed Fear/Terror, a death, a failure the DM marks); each player picks
   All reminders / Only when it matters / Off.
2. Buttons: "Spend 1 Resolve: drop one <Condition>" by the player's own click, no DM turn; never for Fate or
   Resilience.
3. Queue: Build 1 right after food and water (#80). Four designs got that same answer on 12-04, so they run in
   the order his answers came: the running weapon ranges #81, tutorial #101 B1-B2 (9:13 PM), then this Build 1
   (9:15 PM), then XP #97, practice players #100, all ahead of #82 (told to him). Build 2 after Psychology (#91).
   The order lives in [[build-queue]]; don't reorder it from here.
4. "Give me a moment" on a held hit: stretches that hit's wait to 2 minutes, once; else 15 s / 30 s as before.

**Told, not asked (his standing rules; no objection with his "recc"):** code writes every reminder as a private
whisper to that one player (no DM or Haiku usage); facts, never advice; never a Dark Deal; Fate and Resilience stay
a talk with the DM; only the PC's own player gets a note or may click; live in campaign and sandbox once the PC
step passes.
**My additions, told to him and left standing:** Fortune "Reroll" and "+1 SL" buttons that call the system's own
right-click actions; a DM line `> Do: options <PC>` (`, deadly` adds Fate) to mark a costly failure outside a fight.
**Readings that are mine:** Fortune's third use (act when you choose) said once a session at the first fight;
Resilience named only where the cost is real; no short note when the PC holds no Fortune.

**BUILD 1 LIVE, PASSED 2026-12-06** (8baaf36; fixes d4767e5, 23cae12; test dm-kit/build-test/spend-reminders/test-spend.mjs).
System facts found: Fortune buttons call `message.system.test.useFortune("reroll"|"addSL")`; +1 SL inside a held hit IS
re-read by the engine (PC step: won by 8 -> 7 SL, 14 damage applied once). Reading `m.system.test` throws on a card
whose actor is gone (910 such cards in the world): always guard it. Found, not fixed (issue #103, not queued): the DM
may apply a held hit itself from the system card in its digest; the system's Fortune card reaches the DM as a whisper.
Two builds: B1 notes, levels, Fortune buttons, Resolve button for Conditions, the Do line, the longer wait (touches
shared `fight.js`, `panel.js`, the DM guide, which was 385 bytes under its cap on 12-04); B2 the two timed Resolve
uses by a button, blocked by Psychology #91.

Related: [[build-queue]], [[rolls-nudges-alerts-haiku-design]], [[automation-items-design]], [[tutorial-adventure-design]]
