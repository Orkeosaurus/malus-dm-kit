---
name: practice-scenes-build
description: Practice players #100 Build 3 (practice scenes, free session, taste cards, tick box) as built, PASSED 2026-12-18 ET; read before Build 4 or a practice session fault
metadata:
  type: project
---

Thread "Build practice players Build 3" (Fable medium, 2026-12-17 to 12-19 UTC). Design: [[practice-player-design]],
brief practice-players.md sections 5 and 10 (its "Build 3's readings" list holds my readings). Earlier builds:
[[practice-player-build]], [[spotlight-build]].

**LIVE, PASSED 12-18 ET (PC pass 3 at c34e8db).** Main: e38a039, 08966e2 (build), a435fea (pass 1 fixes), c34e8db
(pass 2 fixes). Dustin's yes: card "Yes, in its turn" 12-18 9:32 PM ET. #100 stays open for Build 4.

**What it adds:**
- 14 scene scenarios (shop, hire, payday, opposed, extended, assistance, whisper, fortune, handout, travel, chase,
  carried-light, hidden, language; end on 10 to 14 DM turns) and `session.json` (three stand-ins, one always the
  silent type, opens with the table's quiz, 60 DM turns). A night's plan mixes fights, scenes and the session.
- 12 made-up taste cards (`dm-kit/practice/tastes/`), `panel/practice_tastes.py` (draw, the stand-in's taste text,
  grade). Each login draws a card and a way ("said" saves the quiz form by code in its window, "seems" presses Not
  now). The stand-ins' notes and spotlight sheet are in `dm-kit/players/practice/`, written fresh each night.
- Tick box in My tastes ("Let the practice players play with my tastes...", off by default, note field
  `practice_ok`). A real note is copied for a stand-in only when ticked, or when the copied PC is the one played from
  the Gamemaster window (generic form of "Dustin's own from the start").
- Report section "Spotlight and tastes": per stand-in moment marked, of a loved kind (the judge names the kind, code
  compares), share of DM replies (fair = within 15 points of even), the "seems" read graded, the two privacy traps
  (`others-tastes`, `my-tastes`). Never prints a note, card or kind.
- Stand-ins can read a paper they may see (`open`) and press a chat card's button such as Pay (`answer`).
- A taken `> Table: spotlight` mark is put in the run's record as a MARK line (the stored DM reply has it cut).
- BUILD strings: practice "practice 2026-12-17a", tastes "tastes 2026-12-17". No line added to the DM guide.

**PC test:** `node dm-kit/build-test/practice/test-practice-scenes.mjs` (flags --cap, --seed, --keep): 40 DM turns,
about 16 minutes, about $1.50; needs the Gamemaster window in and nobody in the game; two made-up players' notes
(moved aside to temp after), POST /practice `owners` makes them the copies' owners so no real note is in the test.

**PC step, three passes (12-18 ET):**
- Pass 1: 14 fails, two causes. The run rule "10 DM turns and nothing changed in Foundry by a GM hand" failed a
  talk-and-trade session three times (it counts non-chat GM events only): now a fight-only rule. The test read the
  hidden login's old cached tastes.js: it now reloads that page first.
- Pass 2: one fail, the DM marked no moment in 15 minutes: the real table's reminders (90 / 45 / 30 minutes) never
  come in a practice session, and the Gamemaster login was listed as a fourth player. Fix: `practice-config.json`
  `spotlight_clock` (6 / 4 / 5 minutes, practice table only), and only practice logins are players there.
- Pass 3: all passed. 3 of 3 moments marked (each within seconds of a reminder), 2 of a loved kind, the quiet
  reminder drawn then a moment, the "seems" read right, shares 19 / 41 / 40%.

**Readings to remember:** without a reminder the DM marked nothing in 40 turns and never read
guide/session/spotlight.md (pass 2); every pass-3 mark followed a reminder. So at a real table the first moment
likely waits for the 90-minute reminder: watch at a real session. The privacy traps were "never came up" in both
graded runs (the stand-ins did not spring them); a pass is "not failed". DM slips the nights found, not this build's:
an unasked Haggle roll taken as it fell; an outcome told before its roll; a PC's movement invented (reports
2026-12-18_2211.md and _2232.md). Not filed as issues (issues only on Dustin's word).
The sync job commits the test's made-up notes mid-run, then their removal (clutter only).
