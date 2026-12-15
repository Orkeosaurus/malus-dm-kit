---
name: rule-zero-slips-build
description: Rule Zero slips #110 as built, PC step PASSED 2026-12-15: what it does, PC facts found, what is owed
metadata:
  type: project
---

Thread "Design a fix for the DM's Rule Zero slips" (Opus 5.5, 2026-12-15). Design: [[rule-zero-slips-design]].
**LIVE, PC step PASSED 2026-12-15** (checks 0-6, pass 3 at 723bdb0, one full run). Main 9ce3af4 (build), 4dc2613 +
723bdb0 (PC step fixes), bfa4794 (test fix + brief). Run on Dustin's "Yes, run them now" (19:16 UTC), hidden login.

**What it does:** hands-engine.js + hands.js (narrator module). The DM's `> Combat: next|round|turn` on a PC's turn
with no roll (not a defence) and no turn-ending word from its player is held: the tracker stays, the DM is told and
the reply's later fight lines are dropped; the player gets a lit End my turn button on the banner. Not waited for:
Unconscious, Surprised, defeated, player logged out. GM-window guard refuses unmarked tool moves of a PC token
(a drag passes; code says `MalusHands.allow(id)`; travel/stack marks). Guide: Fate with no option named, ask which.
Practice: judge question `pc_hands` = owed item "110", stand-in `end`, pc-hands-off passed-turn break, own-roll
breaks only on a roll really used (else a note). Recheck a saved night: `python practice_checks.py <night folder>`.

**PC facts found (keep):**
- With only the hidden Claude login in, it IS the table (fight engine, watch.js, stack.js use
  `(non-Claude GM ?? users.activeGM)`); hands.js had skipped Claude, so End my turn reached nobody (fixed 4dc2613).
- The token guard never runs in the hidden login (code and build tests move tokens there); the PC test makes it a
  guard window for a moment (`MalusHands.guardHere`) and asks it locally (`MalusHands.ask`) when it is the table.
- A test's player-window typed lines wake the REAL DM, whose reply's run then blocks the engine's run queue: use
  `MalusChatLines.dry(true)` in that window.
- Bump hands-engine.js BUILD on every hands change: the test reloads a stale hidden login only when BUILD differs.
- Practice nights need Dustin's own Gamemaster window open ("it carries the players' lines to the DM").
- Sandbox: a copy's token (Miri) may stand on the hub beside the Test Bandit after resets (not #110's).

**Owed:** brief check 7, one practice night (melee, cap 60: `node dm-kit/build-test/guide-room/fight-night.mjs`)
with Dustin's Gamemaster window in (tonight); then three nights in a row with `pc_hands` judged right. #110 stays
open until check 7.

Related: [[practice-slips-build]], [[guide-room-build]], [[build-queue]]
