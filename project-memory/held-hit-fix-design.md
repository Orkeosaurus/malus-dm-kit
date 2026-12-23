---
name: held-hit-fix-design
description: Fix for #103 (a held hit applied twice; the system's Fortune card as a player's whisper): brief READY 12-08, the design's readings, what was asked
metadata:
  type: project
---

Thread "Design the held-hit and Fortune whisper fix" (Fable design, 2026-12-08; the coordinator picked #103 on Dustin's
"design something"). Brief `project-files/briefs/held-hit-and-fortune-card.md` (READY, main 85172c6), issue #103
(`ready-for-agent`, brief linked in its body). One build. Design only; nothing built, the PC not touched.

**Not asked of Dustin:** nothing in it changes a rule of his or adds anything at the table, so no grilling round. The
decisions are the design thread's readings of the code. **Asked (decision card, 12-08 about 1:50 AM ET):** where it
goes in the queue; recommended next, because a doubled hit can kill a PC wrongly. **ANSWERED 12-08 4:26 AM ET: "Next
build"** (the card's words: it builds as soon as practice players Build 1 passes, ahead of their Build 2). Don't
re-ask; the order is in [[build-queue]].

**What the code showed (main a74a605):**
- During a hit's wait (15 s, 30 s, 2 min) the engine tells the DM nothing; its line comes only when the hit lands.
- `panel.js` forwards the system's Opposed Result card into the digest for every attack ("Apply Damage" and all).
- `> Damage:` lines run whatever the engine holds; only the card's own button is refused.
- In #99's PC step the engine's line was switched off by the test, so the double was partly the test's making. In a
  real fight it needs a DM turn that starts inside the wait (a player's line after "Give me a moment"). Not seen in play.
- `whispers.js` forwards any player-to-GM whisper that is not a roll or a system card by its HTML; the Fortune card is
  plain HTML. Not known: whether WFRP4e 10.1.2 always whispers that card or follows the window's roll mode (the PC
  step reads `useFortune`).
- The DM guide had 17 bytes left under its cap on 12-08: the fix adds no guide text.

**The design, short:** (A1) the engine's attack cards stay out of the digest while it runs; (A2) a hold line in the
digest, no turn, gone once the hit lands; (A3) a `> Damage:` naming a token whose hit is waiting, or landed after that
reply's turn began, is refused (bridge stamps `began` on DM replies; falls pass); (A4) "could not be finished by code"
carries the card's numbers; (A5) a held hit with no defender left is dropped quietly; (B1) every chat message is
marked `by: typed | code` in the window that makes it; (B2) a `code` whisper rides in the digest as `Card, GM only:`,
never a turn; a `typed` or unmarked whisper goes as today, so no real whisper can be lost; (B3) the public chat door
reads the mark only if the PC step shows the card can be public.

**LIVE, PASSED 12-11 (thread "Build the held-hit and Fortune whisper fix", Opus):** main 1b74e88 (build), e39c388
(test fixes, card text spacing, `owns` test route), f2a8b5b (test). PC test `dm-kit/build-test/held-hit/test-held-hit.mjs`
all checks passed; test-spend.mjs passed again. Note: unasked rolls (a failed test and its Fortune reroll) still each
get a DM roll turn; the Fortune card's line rides on that turn's digest. B3 NOT built: WFRP4e 10.1.2 useFortune always
posts "gmroll" (read in the system's source; the test's check 0 reads the installed copy). New `made-by.js`; test
route `MalusFight.ask("dropHolds")`, called by fight-lib's backToStart.

Shares `fight.js`, `panel.js`, `bridge.py`. Owed after the build: at the first real fight with a held hit, look that
it lands once.

Related: [[spend-reminders-design]], [[build-queue]], [[private-whispers]], [[fights-by-code-build]]
