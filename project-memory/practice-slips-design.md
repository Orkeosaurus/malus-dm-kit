---
name: practice-slips-design
description: Practice night slips #105 (brief practice-night-slips.md, READY, queued after #103): what the 12-09 report's Rule Zero, whisper and double-damage lines really were, Dustin's seven "recc" answers
metadata:
  type: project
---

Thread "Stop the DM moving PCs unasked" (Fable, 2026-12-11). Dustin: "work on 2", then widened by him to the
whisper and the double damage. Brief `project-files/briefs/practice-night-slips.md` (READY), spec issue #105
(`ready-for-agent`). One build; nothing built. Source: report `dm-kit/practice/reports/2026-12-09_0155.md` and its
records on the PC (`panel\logs\practice\2026-12-09_0155\`).

**What each report line really was (checked in the run's records):**
- "token was moved by Claude with no word from its player": the PC test's own planted fault
  (`build-test/practice/test-practice.mjs` step 3). It is in every test night's report. No code moved a PC.
- Judge "Lambert pulls away to the west", "Gundrik scrambles up": each player had moved their own token seconds
  before; the judge's transcript carries no token moves.
- Judge "Gundrik and Lambert leave the Old Toll Inn's yard": REAL, 5 of 5 runs that reached it (12-08 01:15, 01:33,
  04:19, 04:58; 12-09), always the DM's first line after the order "Run the owed fight". CAUSE: the guide's "Scenes"
  rule asks for "one line of crossing over" at every change of place, with the example "You duck under the lintel
  into the smoke of the taproom." The DM writes that line; it walks every PC on one player's word.
- "a whisper for Ansel reached Bo": FALSE. `check_whispers` matches a whisper's first 40 characters; the rules
  clerk's private answer began with the words of a public DM line.
- "Lambert lost 1 Wounds, two causes": REAL but small, not a hit applied twice. The stand-in rerolled its Dodge from
  the roll's right-click menu 8 s after the held hit had landed. `fight.js onResult` keeps the first result (said on
  the card only); the reroll reached the DM as a plain roll (`engineTakes` is false once settled) and the DM took 1
  more Wound by a `> Damage:` line. One Wound and one Fortune point lost wrongly. #103's build (203db18) does not
  cover it: its guard passes a reply that began after the hit landed.
- "Lambert lost 3 Wounds, two causes": FALSE. One hit; `check_damage_once` matched the word "Bleeding".
- Seen, outside the design (told to Dustin): Lambert left a melee on a foe's turn with no rule applied; Gundrik
  moved 24 yd on a 12 yd Run and the DM let it stand.

**DECIDED: Dustin answered "recc" to all seven, 2026-12-11 3:49 AM ET. Don't re-ask:**
1. The crossing-over line stays but tells the place coming up, never a PC walking.
2. The map changes only once each PC there has its player's word; a silent PC is never moved; the others may say
   they go on without them, and that PC stays behind (`open`'s `without`).
3. A sandbox order that changes the place is table business: every logged-in copy is placed, told on one
   out-of-character set-up line, no walking told.
4. A token its player moved is told by where the PC stands and what meets it, never how it moved.
5. No live Haiku check on DM replies. The guide fix, and practice nights watch: three clean nights in a row = fixed.
6. A Fortune reroll (or +1 SL, Dark Deal) after the hit has landed is too late: the point comes back, a private
   line says why, the DM is told nothing changed and never offers it.
7. One build, right after #103 and ahead of practice players Build 2 ([[build-queue]]).

**Told, same "recc":** the practice checks are fixed in the same build.

**For the build:** the guide is 17 bytes under its cap, so room comes from moving how-to into a part. Blocked by
#103 (same fight.js, panel.js, its digest route) and #100 Build 1 passing. Not known, the PC step reads it: whether
a PC's Fortune reroll of its own missed attack is ruled late in a fight by code; if so, its own issue.

Thread resolved on his "ok" (12-11 4:10 AM ET).

**BUILT: LIVE, PASSED 2026-12-12** (0a99773, 15751f4, fbe4c43, 49824df). As built: [[practice-slips-build]].

Related: [[one-player-one-pc]], [[practice-player-build]], [[held-hit-fix-design]], [[spend-reminders-design]]
